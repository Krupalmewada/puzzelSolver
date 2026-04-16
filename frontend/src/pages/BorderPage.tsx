import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/layout/AppShell";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import PixelText from "../components/ui/PixelText";
import { usePuzzleStore } from "../store/puzzleStore";

export default function BorderPage() {
  const navigate = useNavigate();
  const { puzzleId, setBorderImage, setStatus, markPlaced } = usePuzzleStore();
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) setImage(ev.target.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleProcess = async () => {
    if (!image || !puzzleId) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/puzzle/border", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ borderImage: image, puzzleId }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error);

      setResult(data);
      setBorderImage(image);

      // Mark all border grid cells as placed (for region narrowing)
      if (data.borderGridIds) {
        for (const id of data.borderGridIds) {
          markPlaced(id);
        }
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleContinue = () => {
    setStatus("solving");
    navigate("/solving");
  };

  return (
    <AppShell>
      <div className="flex flex-col items-center gap-6 w-full max-w-lg">
        <button
          onClick={() => navigate("/setup")}
          className="text-sky-400 font-body text-sm hover:text-sky-600 self-start"
        >
          ← Back
        </button>

        <PixelText text="BORDER PIECES" size="md" />

        <Card className="w-full flex flex-col gap-5">
          {/* Instructions */}
          <div className="bg-amber-50/60 border border-amber-200/60 rounded-[16px] p-4">
            <p className="font-body font-semibold text-amber-600 text-sm mb-2">
              Before we start:
            </p>
            <div className="flex flex-col gap-1">
              {[
                "Find all pieces with at least one straight edge",
                "Lay them face up on a dark background",
                "Make sure no pieces are touching",
                "Take a clear photo and upload it below",
              ].map((tip, i) => (
                <p key={i} className="font-body text-amber-500 text-xs">
                  {i + 1}. {tip}
                </p>
              ))}
            </div>
          </div>

          {/* Upload */}
          <div>
            <p className="font-body font-semibold text-sky-700 text-sm mb-3">
              Upload border pieces photo
            </p>
            <div
              onClick={() => document.getElementById("borderInput")?.click()}
              className="w-full rounded-[16px] border-2 border-dashed border-sky-300/70
                bg-sky-50/40 hover:bg-sky-100/40 hover:border-sky-400
                transition-all cursor-pointer flex items-center justify-center overflow-hidden"
              style={{ minHeight: image ? 200 : 140 }}
            >
              <input
                id="borderInput"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleUpload}
              />
              {image ? (
                <img
                  src={image}
                  className="w-full h-full object-contain bg-white"
                  alt="border pieces"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 p-4 text-center">
                  <p className="text-3xl">📷</p>
                  <p className="font-body text-sky-500 text-sm font-semibold">
                    Upload border pieces photo
                  </p>
                  <p className="font-body text-sky-400 text-xs">
                    dark background · pieces not touching
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Result */}
          {result && (
            <div className="bg-green-50/60 border border-green-200/60 rounded-[16px] p-4">
              <p className="font-body font-semibold text-green-600 text-sm mb-2">
                ✅ Border pieces detected!
              </p>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-white/60 rounded-[12px] p-2">
                  <p className="font-body text-green-600 font-semibold text-lg">
                    {result.borderPiecesFound}
                  </p>
                  <p className="font-body text-green-400 text-xs">total</p>
                </div>
                <div className="bg-white/60 rounded-[12px] p-2">
                  <p className="font-body text-green-600 font-semibold text-lg">
                    {result.corners}
                  </p>
                  <p className="font-body text-green-400 text-xs">corners</p>
                </div>
                <div className="bg-white/60 rounded-[12px] p-2">
                  <p className="font-body text-green-600 font-semibold text-lg">
                    {result.edges}
                  </p>
                  <p className="font-body text-green-400 text-xs">edges</p>
                </div>
              </div>
            </div>
          )}

          {error && (
            <p className="font-body text-red-400 text-xs text-center">
              {error}
            </p>
          )}

          {!result ? (
            <Button
              label={loading ? "Processing..." : "Process Border Pieces →"}
              onClick={handleProcess}
              disabled={!image || loading}
              className="w-full"
            />
          ) : (
            <Button
              label="Start Solving →"
              onClick={handleContinue}
              className="w-full"
            />
          )}

          <button
            onClick={handleContinue}
            className="font-body text-sky-400 text-xs text-center hover:text-sky-600"
          >
            Skip border step →
          </button>
        </Card>
      </div>
    </AppShell>
  );
}
