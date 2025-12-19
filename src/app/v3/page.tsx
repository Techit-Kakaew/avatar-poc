"use client";

import { useEffect, useRef, useState } from "react";

type AvatarElement =
  | "cap"
  | "face"
  | "body"
  | "eye"
  | "glasses"
  | "nose"
  | "mouth"
  | "hair"
  | "shirt"
  | "pant"
  | "shoes"
  | "background";

type ColorableElement = Extract<AvatarElement, "hair" | "eye" | "face">;
type SkinToneElement = Extract<AvatarElement, "body" | "nose">;
type AccessoryElement = Extract<AvatarElement, "cap" | "glasses">;
type FaceElements = Extract<
  AvatarElement,
  "face" | "eye" | "glasses" | "nose" | "mouth"
>;
type HairAndCapElement = Extract<AvatarElement, "hair" | "cap">;

interface AvatarItem {
  id: string;
  name: string;
  path: string;
}

type AvatarData = Record<AvatarElement, AvatarItem[]>;

interface ElementCategories {
  colorable: ColorableElement[];
  skinTone: SkinToneElement[];
  accessories: AccessoryElement[];
  faces: FaceElements[];
  hairAndCap: HairAndCapElement[];
}

const CANVAS_CONFIG = {
  scale: 0.6,
  faceOffsetRatio: 220 / 576,
  hairOffsetRatio: 223 / 576,
  zoomLevels: {
    normal: 1,
    faceZoom: 1.5,
  },
  animation: {
    speed: 0.1,
    threshold: 0.01,
  },
} as const;

const RENDER_LAYERS: AvatarElement[] = [
  "body",
  "face",
  "eye",
  "nose",
  "mouth",
  "hair",
  "glasses",
  "cap",
  "shirt",
  "pant",
  "shoes",
];

const ELEMENT_CATEGORIES: ElementCategories = {
  colorable: ["hair", "eye", "face"],
  skinTone: ["body", "nose"],
  accessories: ["cap", "glasses"],
  faces: ["face", "eye", "glasses", "nose", "mouth"],
  hairAndCap: ["hair", "cap"],
};

const AVATAR_COLORS: Record<ColorableElement, string[]> = {
  hair: ["#512f20", "#03A9F4", "#673AB7"],
  eye: ["#42210b", "#03A9F4", "#673AB7"],
  face: ["#fcd0c9", "#F7BCA3", "#FFE3C4", "#FFD09D"],
};

/**
 * แปลงค่าสีจาก hex เป็น RGB array เช่น "#ff00aa" → [255, 0, 170]
 */
function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "").trim();
  if (h.length === 3) {
    return [
      parseInt(h[0] + h[0], 16),
      parseInt(h[1] + h[1], 16),
      parseInt(h[2] + h[2], 16),
    ];
  }
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

/**
 * แปลง RGB array กลับเป็น hex string เช่น [255, 0, 170] → "#ff00aa"
 */
function rgbToHex([r, g, b]: [number, number, number]): string {
  const pad = (v: number) => v.toString(16).padStart(2, "0");
  return `#${pad(r)}${pad(g)}${pad(b)}`;
}

/**
 * คำนวณผลลัพธ์ของ mix-blend-mode: color-burn
 * @param backdropHex สีพื้นหลัง (เช่น "#808080")
 * @param blendHex สีของ element ที่ซ้อนอยู่ด้านบน (เช่น "#404040")
 * @returns สีที่ได้หลัง blend ในรูปแบบ hex (เช่น "#000000")
 */
export function colorBurnBlendHex(
  backdropHex: string,
  blendHex: string
): string {
  const backdrop = hexToRgb(backdropHex);
  const blend = hexToRgb(blendHex);

  const result: [number, number, number] = [0, 0, 0].map((_, i) => {
    const A = backdrop[i] / 255; // normalize backdrop
    const B = blend[i] / 255; // normalize blend
    if (B === 0) return 0; // หลีกเลี่ยงหารด้วยศูนย์

    const v = 1 - Math.min(1, (1 - A) / B);
    return Math.round(Math.max(0, Math.min(1, v)) * 255);
  }) as [number, number, number];

  return rgbToHex(result);
}

const changeColor = (
  svgText: string,
  color: string,
  blendColor?: string
): string => {
  const parser = new DOMParser();
  const svgDoc = parser.parseFromString(svgText, "image/svg+xml");
  const base = svgDoc.querySelector('[id$="_base"]');
  const shadow = svgDoc.querySelector('[id$="_shadow"]');

  if (base) {
    base.querySelectorAll("path").forEach((path) => (path.style.fill = color));
  }

  if (shadow && blendColor) {
    shadow
      .querySelectorAll("path")
      .forEach(
        (path) => (path.style.fill = colorBurnBlendHex(blendColor, "#605a70"))
      );
  }

  const serializer = new XMLSerializer();
  return serializer.serializeToString(svgDoc);
};

const loadSVGFile = async (path: string): Promise<string> => {
  const response = await fetch(path);
  return response.text();
};

const fetchAssets = async (): Promise<AvatarData> => {
  const res = await fetch("/v3/avatarElements.json");
  return res.json();
};

const useZoomAnimation = (targetZoom: number) => {
  const [zoomLevel, setZoomLevel] = useState(1);

  useEffect(() => {
    let animationFrame = 0;

    const animate = () => {
      let shouldContinue = true;

      setZoomLevel((prev) => {
        const diff = targetZoom - prev;
        if (Math.abs(diff) < CANVAS_CONFIG.animation.threshold) {
          shouldContinue = false;
          return targetZoom;
        }
        return prev + diff * CANVAS_CONFIG.animation.speed;
      });

      if (shouldContinue) {
        animationFrame = requestAnimationFrame(animate);
      }
    };

    animate();
    return () => cancelAnimationFrame(animationFrame);
  }, [targetZoom]);

  return zoomLevel;
};

export default function AvatarPOC() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [assets, setAssets] = useState<AvatarData | null>(null);
  const [selected, setSelected] = useState<Record<AvatarElement, string>>({
    face: "",
    body: "",
    eye: "",
    glasses: "",
    cap: "",
    nose: "",
    mouth: "",
    hair: "",
    shirt: "",
    pant: "",
    shoes: "",
    background: "",
  });
  const [colorSelected, setColorSelected] = useState<
    Record<ColorableElement, string>
  >({
    hair: AVATAR_COLORS.hair[0],
    eye: AVATAR_COLORS.eye[0],
    face: AVATAR_COLORS.face[0],
  });

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AvatarElement>("face");
  const [loadedImages, setLoadedImages] = useState<
    Record<string, HTMLImageElement>
  >({});

  const [targetZoom, setTargetZoom] = useState(1);
  const [isPreview, setIsPreview] = useState(false);

  const zoomLevel = useZoomAnimation(targetZoom);

  const preloadImage = async (src: string) => {
    let svgText = "";
    const img = new Image();

    if (src.toLowerCase().endsWith(".svg")) {
      svgText = await loadSVGFile(src);
      img.src = "data:image/svg+xml;base64," + btoa(svgText);
    } else {
      img.src = src;
    }

    await new Promise<void>((resolve) => {
      img.onload = () => {
        setLoadedImages((prev) => ({ ...prev, [src]: img }));
        resolve();
      };
    });
  };

  const preload = async (srcList: string[]) => {
    for (const src of srcList) {
      await preloadImage(src);
    }
  };

  const loadColorImage = async (
    src: string,
    color: string,
    type: ColorableElement | SkinToneElement,
    blendColor?: string
  ) => {
    const svgText = await loadSVGFile(src);
    const coloredSVG = changeColor(svgText, color, blendColor);
    const blob = new Blob([coloredSVG], { type: "image/svg+xml" });
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    img.onload = () => {
      setLoadedImages((prev) => ({ ...prev, [src]: img }));
      setSelected((prev) => ({ ...prev, [type]: src }));
      URL.revokeObjectURL(img.src);
    };
  };

  const renderAvatar = () => {
    const canvas = canvasRef.current;
    if (!canvas || !assets) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // --- High Quality Rendering Fix Start ---
    const dpr = window.devicePixelRatio || 1;

    // Get the size the canvas is displayed at in CSS pixels
    const rect = canvas.getBoundingClientRect();
    const cssWidth = rect.width;
    const cssHeight = rect.height;

    // Set the actual canvas buffer size in device pixels
    canvas.width = cssWidth * dpr;
    canvas.height = cssHeight * dpr;

    // Scale the context so all existing drawing operations continue to use CSS pixels
    ctx.scale(dpr, dpr);
    // --- High Quality Rendering Fix End ---

    // The rest of your existing drawing logic uses the CSS pixel values
    const canvasWidth = cssWidth;
    const canvasHeight = cssHeight;

    ctx.clearRect(0, 0, canvas.width, canvas.height); // Note: clearRect should use the actual canvas size before ctx.scale is called, or adjust after to use CSS size. Using CSS size here for consistency.
    ctx.save();

    const panX = (canvasWidth - canvasWidth * zoomLevel) / 2;
    ctx.translate(panX, 0);
    ctx.scale(zoomLevel, zoomLevel);

    const bg = loadedImages[selected.background];
    if (bg) ctx.drawImage(bg, 0, 0, canvasWidth, canvasHeight);

    RENDER_LAYERS.forEach((layer) => {
      const src = selected[layer];
      const img = loadedImages[src];
      let dw = canvasWidth * CANVAS_CONFIG.scale;
      let dh = canvasHeight * CANVAS_CONFIG.scale;
      let dx = (canvasWidth - dw) / 2;
      let dy = canvasHeight - dh;

      if (ELEMENT_CATEGORIES.faces.includes(layer as FaceElements)) {
        dy -= canvasHeight * CANVAS_CONFIG.faceOffsetRatio;
      }

      if (layer === "hair" || layer === "cap") {
        dy -= canvasHeight * CANVAS_CONFIG.hairOffsetRatio;
      }

      if (img) {
        ctx.drawImage(img, dx, dy, dw, dh);
      }
    });

    ctx.restore();

    if (isPreview) {
      const jidrid = loadedImages["/jidrid.png"];
      if (jidrid) {
        const w = 100;
        const h = 100;
        const margin = 20;
        const x = canvasWidth - w - margin;
        const y = canvasHeight - h - margin;
        ctx.drawImage(jidrid, x, y, w, h);
      }
    }
  };

  const handleOptionClick = async (type: AvatarElement, src: string) => {
    if (
      ELEMENT_CATEGORIES.colorable.includes(type as ColorableElement) ||
      ELEMENT_CATEGORIES.skinTone.includes(type as SkinToneElement)
    ) {
      loadColorImage(
        src,
        type === "nose"
          ? colorBurnBlendHex(colorSelected.face, "#605a70")
          : colorSelected[type as ColorableElement],
        type as ColorableElement,
        type === "eye" ? colorSelected.face : undefined
      );
    } else {
      setSelected((prev) => ({
        ...prev,
        [type]:
          src === selected[type] &&
          ELEMENT_CATEGORIES.accessories.includes(type as AccessoryElement)
            ? ""
            : src,
      }));
    }
  };

  const handleColorClick = async (color: string) => {
    if (activeTab === "face") {
      setColorSelected((prev) => ({ ...prev, face: color }));

      loadColorImage(selected.face, color, "face");

      ELEMENT_CATEGORIES.skinTone.forEach((skin) => {
        loadColorImage(selected[skin], color, skin as SkinToneElement);
      });

      // Cross-element blend
      loadColorImage(selected.eye, colorSelected.eye, "eye", color);
      loadColorImage(
        selected.nose,
        colorBurnBlendHex(color, "#605a70"),
        "nose"
      );
    } else {
      setColorSelected((prev) => ({ ...prev, [activeTab]: color }));
      loadColorImage(
        selected[activeTab],
        color,
        activeTab as ColorableElement,
        colorSelected.face
      );
    }
  };

  const downloadAvatar = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = "avatar.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const getZoomLevel = (tab: AvatarElement, isPreview: boolean) => {
    if (isPreview) return CANVAS_CONFIG.zoomLevels.normal;

    return ["face", "glasses", "hair", "cap", "mouth", "nose", "eye"].includes(
      tab
    )
      ? CANVAS_CONFIG.zoomLevels.faceZoom
      : CANVAS_CONFIG.zoomLevels.normal;
  };

  const handleSetActiveTab = (tab: AvatarElement) => {
    setActiveTab(tab);
    setTargetZoom(getZoomLevel(tab, isPreview));
  };

  useEffect(() => {
    setTargetZoom(getZoomLevel(activeTab, isPreview));
  }, [isPreview, activeTab]);

  useEffect(() => {
    renderAvatar();
  }, [selected, loading, zoomLevel, isPreview]);

  useEffect(() => {
    const init = async () => {
      const apiAssets = await fetchAssets();
      setAssets(apiAssets);

      const defaultSelected = Object.keys(apiAssets).reduce((acc, key) => {
        const k = key as AvatarElement;
        acc[k] = apiAssets[k][0].path;
        return acc;
      }, {} as Record<AvatarElement, string>);

      setSelected(defaultSelected);

      const allAssets = [
        "/jidrid.png",
        ...Object.values(apiAssets)
          .flat()
          .map((i) => i.path),
      ];
      await preload(allAssets);

      loadColorImage(defaultSelected.hair, colorSelected.hair, "hair");

      loadColorImage(defaultSelected.face, colorSelected.face, "face");

      loadColorImage(
        defaultSelected.eye,
        colorSelected.eye,
        "eye",
        colorSelected.face
      );

      loadColorImage(
        defaultSelected.nose,
        colorBurnBlendHex(colorSelected.face, "#605a70"),
        "nose"
      );

      setLoading(false);
      renderAvatar();
    };
    init();
  }, []);

  if (loading)
    return <div className="p-6 text-center">Loading avatar assets...</div>;

  return (
    <div className="flex min-h-screen flex-col pt-4">
      <h2 className="text-xl font-semibold mb-4 text-center">Avatar (POC)</h2>

      <div className="flex items-center gap-2 px-4 mb-4">
        <button
          onClick={() => setIsPreview(!isPreview)}
          className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition"
        >
          Toggle Preview
        </button>
        {isPreview && (
          <button
            onClick={downloadAvatar}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition"
          >
            Download Avatar
          </button>
        )}
      </div>

      <canvas
        ref={canvasRef}
        height={300}
        className="w-full max-w-2xl mx-auto"
      />

      {!isPreview && assets && (
        <div className="relative flex-1 bg-white p-4 rounded-t-xl border-t-4 border-t-orange-300 space-y-4">
          <div className="flex gap-2 overflow-x-auto mb-2">
            {(Object.keys(assets) as AvatarElement[]).map((tab) => (
              <button
                key={tab}
                onClick={() => handleSetActiveTab(tab)}
                className={`px-4 py-2 rounded-md capitalize ${
                  activeTab === tab
                    ? "bg-blue-600 text-white"
                    : "bg-gray-200 text-gray-700"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 mb-2">
            {AVATAR_COLORS[activeTab as ColorableElement]?.map((color) => (
              <div
                key={color}
                className={`w-7 h-7 rounded-full cursor-pointer border-2 ${
                  colorSelected[activeTab as ColorableElement] === color
                    ? "border-red-500"
                    : "border-gray-300"
                }`}
                style={{ backgroundColor: color }}
                onClick={() => handleColorClick(color)}
              />
            ))}
          </div>

          <div className="flex gap-3 flex-wrap">
            {assets[activeTab].map((item) => (
              <img
                key={item.id}
                src={item.path}
                onClick={() => handleOptionClick(activeTab, item.path)}
                className={`w-16 h-16 object-contain rounded-md cursor-pointer border-2 bg-neutral-200 ${
                  selected[activeTab] === item.path
                    ? "border-red-500"
                    : "border-transparent"
                }`}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
