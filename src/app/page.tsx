"use client";

import { useEffect, useRef, useState } from "react";

interface AssetResponse {
  heads: string[];
  clothes: string[];
}

export default function AvatarPOC() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [assets, setAssets] = useState<AssetResponse | null>(null);
  const [selectedHead, setSelectedHead] = useState<string | null>(null);
  const [selectedClothes, setSelectedClothes] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"head" | "clothes">("head");
  const [loadedImages, setLoadedImages] = useState<
    Record<string, HTMLImageElement>
  >({});

  const [zoomLevel, setZoomLevel] = useState(1.5);
  const [targetZoom, setTargetZoom] = useState(1.5);

  const [isPreview, setIsPreview] = useState(false);

  const fetchAssets = (): Promise<AssetResponse> => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          heads: ["head-1.png", "head-2.png"],
          clothes: ["clothes-0.png", "clothes-1.png", "clothes-2.png"],
        });
      }, 1200);
    });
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
    ctx.translate(0, 0);

    const bg = loadedImages["fitting-room-bg.png"];
    ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);

    const layers = [
      selectedHead || assets.heads[0],
      selectedClothes || assets.clothes[0],
    ];

    layers.forEach((src) => {
      const img = loadedImages[src];
      console.log(img.width, img.height);
      if (img) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      }
    });

    ctx.restore();

    if (isPreview) {
      const jidrid = loadedImages["jidrid.png"];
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

  const handleOptionClick = (type: "head" | "clothes", src: string) => {
    if (type === "head") {
      setSelectedHead(src);
    }

    if (type === "clothes") {
      setSelectedClothes(src);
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

  const getZoomLevel = (tab: "head" | "clothes", isPreview: boolean) => {
    if (isPreview) return 1;
    return tab === "head" ? 1.5 : 1;
  };

  const handleSetActiveTab = (tab: "head" | "clothes") => {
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
          return targetZoom; // stop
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
  }, [selectedHead, selectedClothes, loading, zoomLevel, isPreview]);

  useEffect(() => {
    const init = async () => {
      const apiAssets = await fetchAssets();
      setAssets(apiAssets);
      setSelectedHead(apiAssets.heads[0]);
      setSelectedClothes(apiAssets.clothes[0]);

      const allAssets = [
        ...apiAssets.heads,
        ...apiAssets.clothes,
        "jidrid.png",
        "fitting-room-bg.png",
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
    <div className="flex min-h-screen flex-col py-4">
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

      {!isPreview && (
        <div className="relative flex-1 -top-3 bg-white p-4 rounded-t-xl border-t-3 border-t-orange-300">
          <div className="flex gap-2 mb-4">
            <button
              onClick={() => handleSetActiveTab("head")}
              className={`px-4 py-2 rounded-md ${
                activeTab === "head"
                  ? "bg-blue-600 text-white"
                  : "bg-gray-200 text-gray-700"
              }`}
            >
              Head
            </button>
            <button
              onClick={() => handleSetActiveTab("clothes")}
              className={`px-4 py-2 rounded-md ${
                activeTab === "clothes"
                  ? "bg-blue-600 text-white"
                  : "bg-gray-200 text-gray-700"
              }`}
            >
              Clothes
            </button>
          </div>

          {!!activeTab && (
            <div className="mb-4 w-max rounded">
              {activeTab === "head" && (
                <div className="flex gap-3">
                  {assets?.heads.map((src) => (
                    <img
                      key={src}
                      src={src}
                      onClick={() => handleOptionClick("head", src)}
                      className={`w-16 h-16 object-cover rounded-md cursor-pointer border-2 bg-neutral-200 ${
                        selectedHead === src
                          ? "border-red-500"
                          : "border-transparent"
                      } object-[0_5px]`}
                    />
                  ))}
                </div>
              )}

              {activeTab === "clothes" && (
                <div className="flex gap-3">
                  {assets?.clothes.map((src) => (
                    <img
                      key={src}
                      src={src}
                      onClick={() => handleOptionClick("clothes", src!)}
                      className={`w-16 h-16 object-cover rounded-md cursor-pointer border-2 bg-neutral-200 ${
                        selectedClothes === src
                          ? "border-red-500"
                          : "border-transparent"
                      } ${src?.includes("clothes") ? "object-[0_-35px]" : ""}`}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
