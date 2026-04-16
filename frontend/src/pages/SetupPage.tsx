import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/layout/AppShell";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import PixelText from "../components/ui/PixelText";
import PillSelector from "../components/ui/PillSelector";
import { usePuzzleStore } from "../store/puzzleStore";
import { type PieceCount, getPuzzleMode } from "../types/puzzle";

const PIECE_OPTIONS: PieceCount[] = [25, 100, 250, 500, 1000];

interface ImageInfo {
  width: number;
  height: number;
  megapixels: number;
  fileSize: number; // bytes
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getGridCellQuality(
  imgWidth: number,
  imgHeight: number,
  pieceCount: number,
  widthIn: number,
  heightIn: number,
): { cellW: number; cellH: number; rating: "excellent" | "good" | "poor" | "bad" } {
  const ratio = widthIn / heightIn;
  const cols = Math.round(Math.sqrt(pieceCount * ratio));
  const rows = Math.round(pieceCount / cols);
  const cellW = Math.floor(imgWidth / cols);
  const cellH = Math.floor(imgHeight / rows);
  const minDim = Math.min(cellW, cellH);

  let rating: "excellent" | "good" | "poor" | "bad";
  if (minDim >= 150) rating = "excellent";
  else if (minDim >= 80) rating = "good";
  else if (minDim >= 40) rating = "poor";
  else rating = "bad";

  return { cellW, cellH, rating };
}

export default function SetupPage() {
  const navigate = useNavigate();
  const { setImage, setPieceCount, setMode, setDimensions, setStatus } =
    usePuzzleStore();

  const [localImage, setLocalImage] = useState<string | null>(null);
  const [imageInfo, setImageInfo] = useState<ImageInfo | null>(null);
  const [localCount, setLocalCount] = useState<PieceCount | null>(null);
  const [widthIn, setWidthIn] = useState(12);
  const [heightIn, setHeightIn] = useState(9);
  const [unit, setUnit] = useState<"in" | "cm">("in");

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fileSize = file.size;

    // Read full resolution — no compression
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (!ev.target?.result) return;
      const dataUrl = ev.target.result as string;

      // Measure actual pixel dimensions
      const img = new Image();
      img.onload = () => {
        setImageInfo({
          width: img.naturalWidth,
          height: img.naturalHeight,
          megapixels: (img.naturalWidth * img.naturalHeight) / 1_000_000,
          fileSize,
        });
        setLocalImage(dataUrl);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleUnitToggle = (newUnit: "in" | "cm") => {
    if (newUnit === unit) return;
    if (newUnit === "cm") {
      setWidthIn(Math.round(widthIn * 2.54));
      setHeightIn(Math.round(heightIn * 2.54));
    } else {
      setWidthIn(Math.round((widthIn / 2.54) * 10) / 10);
      setHeightIn(Math.round((heightIn / 2.54) * 10) / 10);
    }
    setUnit(newUnit);
  };

  // Compute grid cell quality whenever image or piece count changes
  const cellQuality = useMemo(() => {
    if (!imageInfo || !localCount) return null;
    return getGridCellQuality(
      imageInfo.width,
      imageInfo.height,
      localCount,
      widthIn,
      heightIn,
    );
  }, [imageInfo, localCount, widthIn, heightIn]);

  const mode = localCount ? getPuzzleMode(localCount) : null;
  const canProceed = localImage && localCount && widthIn > 0 && heightIn > 0;

  const handleStart = () => {
    if (!localImage || !localCount) return;
    setImage(localImage);
    setPieceCount(localCount);
    setMode(getPuzzleMode(localCount));
    setDimensions(widthIn, heightIn);
    setStatus("processing");
    navigate("/processing");
  };

  return (
    <AppShell>
      <div className="flex flex-col items-center gap-6 w-full max-w-lg">
        <button
          onClick={() => navigate("/")}
          className="text-sky-400 font-body text-sm hover:text-sky-600 self-start"
        >
          ← Back
        </button>

        <PixelText text="SETUP" size="md" />

        <Card className="w-full flex flex-col gap-6">
          {/* Step 1 — Image Upload */}
          <div>
            <p className="font-body font-semibold text-sky-700 text-sm mb-3">
              1. Upload puzzle box image
            </p>
            <div
              onClick={() => document.getElementById("imgInput")?.click()}
              className="w-full rounded-[16px] border-2 border-dashed border-sky-300/70 bg-sky-50/40
                hover:bg-sky-100/40 hover:border-sky-400 transition-all cursor-pointer
                flex items-center justify-center overflow-hidden"
              style={{ minHeight: localImage ? 200 : 140 }}
            >
              <input
                id="imgInput"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageUpload}
              />
              {localImage ? (
                <img
                  src={localImage}
                  className="w-full h-full object-contain bg-white"
                  alt="puzzle"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 p-4 text-center">
                  <p className="text-3xl">🖼️</p>
                  <p className="font-body text-sky-500 text-sm font-semibold">
                    Drop puzzle image here
                  </p>
                  <p className="font-body text-sky-400 text-xs">
                    Use the highest resolution available for best accuracy
                  </p>
                </div>
              )}
            </div>

            {/* Image resolution info */}
            {localImage && imageInfo && (
              <div className="mt-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-block w-2 h-2 rounded-full ${
                      imageInfo.megapixels >= 8
                        ? "bg-green-400"
                        : imageInfo.megapixels >= 3
                          ? "bg-amber-400"
                          : "bg-red-400"
                    }`}
                  />
                  <p className="font-body text-sky-600 text-xs font-semibold">
                    {imageInfo.width} × {imageInfo.height}
                    <span className="text-sky-400 font-normal ml-1">
                      ({imageInfo.megapixels.toFixed(1)} MP · {formatFileSize(imageInfo.fileSize)})
                    </span>
                  </p>
                </div>
                <button
                  onClick={() => {
                    setLocalImage(null);
                    setImageInfo(null);
                  }}
                  className="text-xs text-sky-400 hover:text-sky-600 font-body"
                >
                  × Remove
                </button>
              </div>
            )}

            {/* Resolution warning */}
            {imageInfo && imageInfo.megapixels < 3 && (
              <div className="mt-2 bg-amber-50/60 border border-amber-200/60 rounded-[12px] p-3">
                <p className="font-body text-amber-600 text-xs font-semibold">
                  ⚠️ Low resolution image
                </p>
                <p className="font-body text-amber-500 text-xs">
                  For better accuracy, use a higher resolution photo (8MP+).
                  Try photographing the box lid up close or scanning it.
                </p>
              </div>
            )}
          </div>

          {/* Step 2 — Dimensions */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="font-body font-semibold text-sky-700 text-sm">
                2. Puzzle dimensions
              </p>
              <div className="flex gap-1 bg-sky-100/60 rounded-full p-0.5">
                {(["in", "cm"] as const).map((u) => (
                  <button
                    key={u}
                    onClick={() => handleUnitToggle(u)}
                    className={`px-3 py-1 rounded-full font-body text-xs font-semibold transition-all
                      ${unit === u ? "bg-sky-400 text-white" : "text-sky-500"}`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex flex-col gap-1 flex-1">
                <label className="font-body text-sky-500 text-xs">
                  Width ({unit})
                </label>
                <input
                  type="number"
                  value={widthIn}
                  min={1}
                  step={unit === "in" ? 0.5 : 1}
                  onChange={(e) => setWidthIn(Number(e.target.value))}
                  className="border border-sky-200 rounded-[12px] px-3 py-2 font-body text-sky-700 text-sm bg-white/60 focus:outline-none focus:border-sky-400"
                />
              </div>
              <span className="font-body text-sky-400 text-lg mt-4">×</span>
              <div className="flex flex-col gap-1 flex-1">
                <label className="font-body text-sky-500 text-xs">
                  Height ({unit})
                </label>
                <input
                  type="number"
                  value={heightIn}
                  min={1}
                  step={unit === "in" ? 0.5 : 1}
                  onChange={(e) => setHeightIn(Number(e.target.value))}
                  className="border border-sky-200 rounded-[12px] px-3 py-2 font-body text-sky-700 text-sm bg-white/60 focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>
            <p className="font-body text-sky-400 text-xs mt-1">
              Check the back of your puzzle box
            </p>
          </div>

          {/* Step 3 — Piece Count */}
          <div>
            <p className="font-body font-semibold text-sky-700 text-sm mb-3">
              3. How many pieces?
            </p>
            <PillSelector
              options={PIECE_OPTIONS}
              selected={localCount}
              onSelect={setLocalCount}
            />
          </div>

          {/* Grid cell quality indicator */}
          {cellQuality && imageInfo && (
            <div
              className={`rounded-[16px] p-4 border ${
                cellQuality.rating === "excellent"
                  ? "bg-green-50/60 border-green-200/60"
                  : cellQuality.rating === "good"
                    ? "bg-sky-50/60 border-sky-200/60"
                    : cellQuality.rating === "poor"
                      ? "bg-amber-50/60 border-amber-200/60"
                      : "bg-red-50/60 border-red-200/60"
              }`}
            >
              <div className="flex items-start gap-3">
                <span className="text-lg">
                  {cellQuality.rating === "excellent"
                    ? "🟢"
                    : cellQuality.rating === "good"
                      ? "🔵"
                      : cellQuality.rating === "poor"
                        ? "🟡"
                        : "🔴"}
                </span>
                <div className="flex flex-col gap-1 flex-1">
                  <p
                    className={`font-body font-semibold text-xs ${
                      cellQuality.rating === "excellent"
                        ? "text-green-600"
                        : cellQuality.rating === "good"
                          ? "text-sky-600"
                          : cellQuality.rating === "poor"
                            ? "text-amber-600"
                            : "text-red-600"
                    }`}
                  >
                    {cellQuality.rating === "excellent"
                      ? "Excellent match quality"
                      : cellQuality.rating === "good"
                        ? "Good match quality"
                        : cellQuality.rating === "poor"
                          ? "Low match quality"
                          : "Very low match quality"}
                  </p>
                  <p className="font-body text-sky-500 text-xs">
                    Each grid cell: {cellQuality.cellW} × {cellQuality.cellH} px
                  </p>
                  {(cellQuality.rating === "poor" ||
                    cellQuality.rating === "bad") && (
                    <p className="font-body text-amber-500 text-xs">
                      Upload a higher resolution image for better accuracy.
                      {localCount && localCount >= 500
                        ? " At 500+ pieces, aim for 8MP or higher."
                        : " Try using at least a 3MP image."}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Mode indicator */}
          {mode && (
            <div
              className={`rounded-[16px] p-4 text-center border ${
                mode === "hard"
                  ? "bg-amber-50/60 border-amber-200/60"
                  : "bg-sky-50/60 border-sky-200/60"
              }`}
            >
              {mode === "hard" ? (
                <div className="flex flex-col gap-1">
                  <p className="font-body font-semibold text-amber-600 text-xs">
                    ⚠️ Hard Mode (500+ pieces)
                  </p>
                  <p className="font-body text-amber-500 text-xs">
                    You'll need to separate border pieces first for better
                    accuracy
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  <p className="font-body font-semibold text-sky-600 text-xs">
                    ✅ Easy Mode
                  </p>
                  <p className="font-body text-sky-400 text-xs">
                    Shape + image matching will find your pieces
                  </p>
                </div>
              )}
            </div>
          )}

          <Button
            label="Analyse Puzzle →"
            onClick={handleStart}
            disabled={!canProceed}
            className="w-full"
          />
        </Card>
      </div>
    </AppShell>
  );
}
