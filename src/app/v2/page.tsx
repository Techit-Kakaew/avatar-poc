"use client";

import { useEffect, useRef, useState } from "react";

type AvatarElement =
  | "skin"
  | "eye"
  | "nose"
  | "mouth"
  | "hair"
  | "outfit"
  | "background";

interface AvatarItem {
  id: string;
  name: string;
  path: string;
}

type AvatarData = Record<AvatarElement, AvatarItem[]>;

export default function AvatarPOC() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [assets, setAssets] = useState<AvatarData | null>(null);
  const [selected, setSelected] = useState<Record<AvatarElement, string>>({
    skin: "",
    eye: "",
    nose: "",
    mouth: "",
    hair: "",
    outfit: "",
    background: "",
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AvatarElement>("skin");
  const [loadedImages, setLoadedImages] = useState<
    Record<string, HTMLImageElement>
  >({});

  const [zoomLevel, setZoomLevel] = useState(1);
  const [targetZoom, setTargetZoom] = useState(1);

  const [isPreview, setIsPreview] = useState(false);

  const fetchAssets = async (): Promise<AvatarData> => {
    const res = await fetch("/avatar-element/avatarElements.json");
    return res.json();
  };

  const preload = async (srcList: string[]) => {
    return Promise.all(
      srcList.map(
        (src) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.src = src;
            img.onload = () => {
              setLoadedImages((prev) => ({
                ...prev,
                [src]: img,
              }));
              resolve();
            };
          })
      )
    );
  };

  const renderAvatar = () => {
    const canvas = canvasRef.current;
    if (!canvas || !assets) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();

    const panX = (canvas.width - canvas.width * zoomLevel) / 2;

    ctx.translate(panX, 0);
    ctx.scale(zoomLevel, zoomLevel);

    const bg = loadedImages[selected.background];
    if (bg) ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);

    const layers: AvatarElement[] = [
      "outfit",
      "skin",
      "eye",
      "nose",
      "mouth",
      "hair",
    ];

    const scale = 0.6;
    const faces = ["skin", "eye", "nose", "mouth"];

    layers.forEach((layer) => {
      const src = selected[layer];
      const img = loadedImages[src];
      let dw = canvas.width * scale;
      let dh = canvas.height * scale;
      let dx = (canvas.width - dw) / 2;
      let dy = canvas.height - dh;

      if (faces.includes(layer)) {
        dy -= 125;
      }

      if (layer === "hair") {
        dy -= 135;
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
        const x = canvas.width - w - margin;
        const y = canvas.height - h - margin;
        ctx.drawImage(jidrid, x, y, w, h);
      }
    }
  };

  const handleOptionClick = (type: AvatarElement, src: string) => {
    setSelected((prev) => ({ ...prev, [type]: src }));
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
    if (isPreview) return 1;
    return ["hair", "mouth", "nose", "eye"].includes(tab) ? 1.5 : 1;
  };

  const handleSetActiveTab = (tab: AvatarElement) => {
    setActiveTab(tab);
    setTargetZoom(getZoomLevel(tab, isPreview));
  };

  useEffect(() => {
    setTargetZoom(getZoomLevel(activeTab, isPreview));
  }, [isPreview, activeTab]);

  useEffect(() => {
    let animationFrame = 0;

    const animate = () => {
      let shouldContinue = true;

      setZoomLevel((prev) => {
        const diff = targetZoom - prev;
        if (Math.abs(diff) < 0.01) {
          shouldContinue = false;
          return targetZoom;
        }
        return prev + diff * 0.1;
      });

      if (shouldContinue) {
        animationFrame = requestAnimationFrame(animate);
      }
    };

    animate();

    return () => cancelAnimationFrame(animationFrame);
  }, [targetZoom]);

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
      setLoading(false);
      renderAvatar();
    };
    init();
  }, []);

  if (loading) {
    return (
      <div className="p-6">
        <h2 className="text-xl font-semibold mb-4">Avatar (POC)</h2>
        <p className="text-gray-500">Loading assets...</p>
      </div>
    );
  }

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

      <canvas ref={canvasRef} height={300} className="w-full max-w-2xl" />

      {!isPreview && assets && (
        <div className="relative flex-1 bg-white p-4 rounded-t-xl border-t-4 border-t-orange-300">
          <div className="flex gap-2 mb-4 overflow-x-auto">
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
