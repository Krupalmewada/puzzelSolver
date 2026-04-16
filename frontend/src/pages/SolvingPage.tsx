import { useState, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import ProgressBar from "../components/ui/ProgressBar";
import PixelText from "../components/ui/PixelText";
import { usePuzzleStore } from "../store/puzzleStore";
import { matchPiece } from "../utils/api";

export default function SolvingPage() {
  const navigate = useNavigate();
  const {
    pieces,
    placedPieceIds,
    markPlaced,
    setStatus,
    setEndTime,
    setStartTime,
    puzzleId,
    mode,
  } = usePuzzleStore();

  const [matches, setMatches] = useState<any[]>([]);
  const [scanning, setScanning] = useState(false);
  const [uploadedPiece, setUploadedPiece] = useState<string | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [scanMode, setScanMode] = useState<"camera" | "upload">("upload");
  const [cameraActive, setCameraActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [candidatesSearched, setCandidatesSearched] = useState<number | null>(null);
  const pieceInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const placed = placedPieceIds.size;
  const total = pieces.length;
  const progress = total > 0 ? Math.round((placed / total) * 100) : 0;

  const handleMatch = useCallback(
    async (imageBase64: string) => {
      if (!puzzleId) return;
      setScanning(true);
      setMatches([]);
      setError(null);
      setConfidence(null);
      setCandidatesSearched(null);

      try {
        const result = await matchPiece(
          imageBase64,
          puzzleId,
          [...placedPieceIds]
        );
        setMatches(result.matches || []);
        setConfidence(result.confidence ?? null);
        setCandidatesSearched(result.candidatesSearched ?? null);
        if (result.matches?.[0]) {
          setHighlightId(result.matches[0].piece.id);
        }
      } catch (err) {
        setError("Matching failed. Try again.");
      } finally {
        setScanning(false);
      }
    },
    [puzzleId, placedPieceIds],
  );

  const handlePieceUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) {
        setUploadedPiece(ev.target.result as string);
        setMatches([]);
        setHighlightId(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleStartCamera = async () => {
    try {
      // Request highest available camera resolution
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "environment",
          width: { ideal: 4096 },
          height: { ideal: 3072 },
        },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        setCameraActive(true);
      }
    } catch {
      setError("Camera access denied.");
    }
  };

  const handleCameraCapture = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    // Crop center 50% of the frame at NATIVE resolution
    const vw = videoRef.current.videoWidth;
    const vh = videoRef.current.videoHeight;
    const cropSize = Math.min(vw, vh) * 0.5;
    const startX = (vw - cropSize) / 2;
    const startY = (vh - cropSize) / 2;
    // Keep native crop resolution (no downscale)
    const outSize = Math.round(cropSize);
    canvas.width = outSize;
    canvas.height = outSize;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(
      videoRef.current,
      startX,
      startY,
      cropSize,
      cropSize,
      0,
      0,
      outSize,
      outSize,
    );
    const dataUrl = canvas.toDataURL("image/png");
    setUploadedPiece(dataUrl);
    handleMatch(dataUrl);
  };

  const handleConfirm = (pieceId: string) => {
    if (placed === 0) setStartTime(Date.now());
    markPlaced(pieceId);
    setMatches([]);
    setHighlightId(null);
    setUploadedPiece(null);
    setConfidence(null);
    setCandidatesSearched(null);

    if (placedPieceIds.size + 1 >= total) {
      setEndTime(Date.now());
      setStatus("complete");
      navigate("/complete");
    }
  };

  const maxCol =
    pieces.length > 0 ? Math.max(...pieces.map((p) => p.col)) + 1 : 0;
  const maxRow =
    pieces.length > 0 ? Math.max(...pieces.map((p) => p.row)) + 1 : 0;
  const cellSize = Math.max(4, Math.min(20, Math.floor(280 / maxCol)));

  return (
    <div
      className="min-h-screen w-full px-4 py-6"
      style={{
        background:
          "linear-gradient(135deg, #DBEAFE 0%, #EFF8FF 50%, #BAE6FD 100%)",
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4 max-w-5xl mx-auto">
        <PixelText text="SOLVING" size="sm" />
        <div className="flex items-center gap-3">
          <span className="font-body text-sky-500 text-xs">
            {placed}/{total}
          </span>
          <span className="font-body text-sky-400 text-xs px-2 py-0.5 rounded-full bg-sky-100">
            {mode === "hard" ? "🔴 Hard" : "🟢 Easy"}
          </span>
          <button
            onClick={() => {
              if (confirm("Quit?")) navigate("/");
            }}
            className="font-body text-sky-400 text-xs hover:text-sky-600"
          >
            Quit
          </button>
        </div>
      </div>

      <div className="max-w-5xl mx-auto mb-4">
        <ProgressBar value={progress} />
      </div>

      <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Left — puzzle grid */}
        <Card className="flex flex-col gap-3 items-center">
          <p className="font-body font-semibold text-sky-700 text-xs uppercase tracking-wide self-start">
            Puzzle Board — {maxCol}×{maxRow}
          </p>

          <div
            className="overflow-hidden border border-sky-200/60 bg-sky-50/40"
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${maxCol}, ${cellSize}px)`,
              width: maxCol * cellSize,
            }}
          >
            {pieces.map((piece) => {
              const isPlaced = placedPieceIds.has(piece.id);
              const isHighlighted = highlightId === piece.id;
              return (
                <div
                  key={piece.id}
                  onClick={() => handleConfirm(piece.id)}
                  title={`Row ${piece.row + 1}, Col ${piece.col + 1}`}
                  style={{ width: cellSize, height: cellSize }}
                  className={`
                    border-[0.5px] cursor-pointer transition-colors
                    ${isHighlighted ? "bg-sky-400 border-sky-600" : ""}
                    ${isPlaced && !isHighlighted ? "bg-green-300/70 border-green-400/50" : ""}
                    ${!isPlaced && !isHighlighted ? "bg-sky-100/30 border-sky-200/40 hover:bg-sky-200/50" : ""}
                  `}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-sky-400 rounded-sm" />
              <p className="font-body text-sky-400 text-xs">match</p>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-green-300/70 rounded-sm" />
              <p className="font-body text-sky-400 text-xs">placed</p>
            </div>
          </div>
        </Card>

        {/* Right — scan + results */}
        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-3">
            {/* Mode toggle */}
            <div className="flex gap-1 bg-sky-100/60 rounded-full p-1">
              {(["upload", "camera"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setScanMode(m)}
                  className={`flex-1 py-1.5 rounded-full font-body text-xs font-semibold transition-all
                    ${scanMode === m ? "bg-sky-400 text-white" : "text-sky-500 hover:text-sky-700"}`}
                >
                  {m === "upload" ? "🖼️ Upload" : "📷 Camera"}
                </button>
              ))}
            </div>

            {/* Upload mode */}
            {scanMode === "upload" && (
              <>
                <div
                  onClick={() => pieceInputRef.current?.click()}
                  className="w-full rounded-[16px] border-2 border-dashed border-sky-300/70
                    bg-sky-50/40 hover:bg-sky-100/40 hover:border-sky-400
                    transition-all cursor-pointer flex items-center justify-center overflow-hidden"
                  style={{ aspectRatio: "4/3" }}
                >
                  <input
                    ref={pieceInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePieceUpload}
                  />
                  {uploadedPiece ? (
                    <img
                      src={uploadedPiece}
                      className="w-full h-full object-contain bg-white"
                      alt="piece"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 p-4 text-center">
                      <p className="text-3xl">🧩</p>
                      <p className="font-body text-sky-500 text-sm font-semibold">
                        Upload piece photo
                      </p>
                      <p className="font-body text-sky-400 text-xs">
                        tap to browse
                      </p>
                    </div>
                  )}
                </div>
                <Button
                  label={scanning ? "Matching..." : "🔍 Match This Piece"}
                  onClick={() => uploadedPiece && handleMatch(uploadedPiece)}
                  disabled={scanning || !uploadedPiece}
                  className="w-full"
                />
                {uploadedPiece && (
                  <button
                    onClick={() => {
                      setUploadedPiece(null);
                      setMatches([]);
                    }}
                    className="font-body text-sky-400 text-xs text-center"
                  >
                    × Clear
                  </button>
                )}
              </>
            )}

            {/* Camera mode */}
            {scanMode === "camera" && (
              <>
                <div
                  className="relative w-full rounded-[20px] overflow-hidden bg-sky-100/40 border border-sky-200/60"
                  style={{ aspectRatio: "4/3" }}
                >
                  <video
                    ref={videoRef}
                    className="w-full h-full object-cover"
                    autoPlay
                    muted
                    playsInline
                  />
                  {cameraActive && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div
                        className="w-1/2 border-2 border-sky-400"
                        style={{
                          aspectRatio: "1/1",
                          boxShadow: "0 0 0 9999px rgba(0,0,0,0.35)",
                        }}
                      />
                    </div>
                  )}
                  {!cameraActive && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <button
                        onClick={handleStartCamera}
                        className="bg-sky-400 text-white font-body text-sm px-4 py-2 rounded-full"
                      >
                        Start Camera
                      </button>
                    </div>
                  )}
                </div>
                <Button
                  label={scanning ? "Matching..." : "📸 Capture & Match"}
                  onClick={handleCameraCapture}
                  disabled={scanning || !cameraActive}
                  className="w-full"
                />
              </>
            )}

            {error && (
              <p className="font-body text-red-400 text-xs text-center">
                {error}
              </p>
            )}
          </Card>

          {/* Matches */}
          {matches.length > 0 && (
            <Card className="flex flex-col gap-3">
              <p className="font-body font-semibold text-sky-700 text-xs uppercase tracking-wide">
                Top Matches — tap to place
              </p>
              {/* Confidence indicator */}
          {confidence !== null && (
            <div className={`flex items-center gap-2 p-2 rounded-[12px] border ${
              confidence >= 70
                ? 'bg-green-50/60 border-green-200'
                : confidence >= 40
                ? 'bg-amber-50/60 border-amber-200'
                : 'bg-red-50/60 border-red-200'
            }`}>
              <span className="text-sm">
                {confidence >= 70 ? '✅' : confidence >= 40 ? '⚠️' : '❌'}
              </span>
              <div className="flex-1">
                <p className={`font-body font-semibold text-xs ${
                  confidence >= 70 ? 'text-green-600' : confidence >= 40 ? 'text-amber-600' : 'text-red-500'
                }`}>
                  {confidence}% confidence
                </p>
                {candidatesSearched !== null && (
                  <p className="font-body text-sky-400 text-xs">
                    Searched {candidatesSearched} candidates
                  </p>
                )}
              </div>
            </div>
          )}

          {matches.map((m: any, i: number) => (
                <button
                  key={m.piece.id}
                  onClick={() => handleConfirm(m.piece.id)}
                  className="flex items-center gap-3 p-2 rounded-[12px] border border-sky-200
                    hover:bg-sky-100/60 hover:border-sky-400 transition-all text-left"
                >
                  <img
                    src={m.piece.imageDataUrl}
                    className="w-14 h-14 border border-sky-200 object-cover flex-shrink-0"
                    style={{ borderRadius: 0 }}
                    alt={`match ${i + 1}`}
                  />
                  <div className="flex flex-col gap-1 flex-1">
                    <p className="font-body font-semibold text-sky-700 text-sm">
                      Row {m.piece.row + 1}, Col {m.piece.col + 1}
                    </p>
                    <span
                      className={`font-body text-xs px-2 py-0.5 rounded-full w-fit
                      ${m.piece.isCorner ? "bg-amber-100 text-amber-600" : ""}
                      ${m.piece.isBorder && !m.piece.isCorner ? "bg-sky-100 text-sky-600" : ""}
                      ${!m.piece.isCorner && !m.piece.isBorder ? "bg-gray-100 text-gray-500" : ""}
                    `}
                    >
                      {m.piece.isCorner
                        ? "📐 Corner"
                        : m.piece.isBorder
                          ? "📏 Border"
                          : "🔲 Inner"}
                    </span>
                    <div className="flex gap-2">
                      <p className="font-body text-sky-400 text-xs">
                        Shape: {m.shapeScore}%
                      </p>
                      <p className="font-body text-sky-400 text-xs">
                        Image: {m.imageScore}%
                      </p>
                      <p className="font-body font-semibold text-sky-600 text-xs">
                        {m.combinedScore}% match
                      </p>
                    </div>
                  </div>
                  <div className="text-sky-300 text-lg">→</div>
                </button>
              ))}
            </Card>
          )}

          {scanning && (
            <Card className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
              <p className="font-body text-sky-400 text-xs">
                Analysing piece...
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
