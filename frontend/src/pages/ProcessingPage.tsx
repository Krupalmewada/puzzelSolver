import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/layout/AppShell";
import Card from "../components/ui/Card";
import PixelText from "../components/ui/PixelText";
import ProgressBar from "../components/ui/ProgressBar";
import { usePuzzleStore } from "../store/puzzleStore";
import { processPuzzle } from "../utils/api";

export default function ProcessingPage() {
  const navigate = useNavigate();
  const {
    originalImage,
    pieceCount,
    widthIn,
    heightIn,
    setPieces,
    setPuzzleId,
    setGrid,
    setStatus,
    mode,
  } = usePuzzleStore();
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("Sending to server...");
  const hasStarted = useRef(false);

  useEffect(() => {
    if (!originalImage || !pieceCount) {
      navigate("/");
      return;
    }
    if (hasStarted.current) return;
    hasStarted.current = true;

    const run = async () => {
      try {
        setProgress(10);
        setMessage("Dividing puzzle into pieces...");

        const result = await processPuzzle(
          originalImage,
          pieceCount,
          widthIn,
          heightIn,
        );

        setProgress(70);
        setMessage("Processing shapes...");

        setPuzzleId(result.puzzleId);
        setGrid(result.grid);
        setPieces(result.pieces);

        setProgress(100);
        setMessage("Ready!");

        setTimeout(() => {
          if (mode === "hard") {
            setStatus("border_photo");
            navigate("/border");
          } else {
            setStatus("solving");
            navigate("/solving");
          }
        }, 500);
      } catch (err) {
        console.error(err);
        setMessage("Error processing puzzle. Please try again.");
      }
    };

    run();
  }, []);

  return (
    <AppShell>
      <Card className="w-full max-w-sm flex flex-col items-center gap-8 text-center">
        <div className="text-6xl animate-bounce">🧩</div>
        <div className="flex flex-col gap-2 w-full">
          <PixelText text={`${progress}%`} size="lg" />
          <p className="font-body text-sky-500 text-sm">{message}</p>
        </div>
        <div className="w-full flex flex-col gap-2">
          <ProgressBar value={progress} />
          <p className="font-body text-sky-400 text-xs">
            This only happens once per puzzle
          </p>
        </div>
      </Card>
    </AppShell>
  );
}
