import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/layout/AppShell";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import PixelText from "../components/ui/PixelText";
import PillSelector from "../components/ui/PillSelector";
import { usePuzzleStore } from "../store/puzzleStore";
import { type PieceCount, getPuzzleMode } from "../types/puzzle";

const PIECE_OPTIONS: PieceCount[] = [25, 100, 250, 500, 1000];

export default function SetupPage() {
  const navigate = useNavigate();
  const { setImage, setPieceCount, setMode, setDimensions, setStatus } =
    usePuzzleStore();

  const [localImage, setLocalImage] = useState<string | null>(null);
  const [localCount, setLocalCount] = useState<PieceCount | null>(null);
  const [widthIn, setWidthIn] = useState(12);
  const [heightIn, setHeightIn] = useState(9);
  const [unit, setUnit] = useState<"in" | "cm">("in");

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) setLocalImage(ev.target.result as string);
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
          {/* Step 1 */}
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
                    tap to browse
                  </p>
                </div>
              )}
            </div>
            {localImage && (
              <button
                onClick={() => setLocalImage(null)}
                className="mt-1 text-xs text-sky-400 hover:text-sky-600 font-body"
              >
                × Remove
              </button>
            )}
          </div>

          {/* Step 2 */}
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

          {/* Step 3 */}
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
