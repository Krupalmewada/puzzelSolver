import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/layout/AppShell";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import PixelText from "../components/ui/PixelText";
import { usePuzzleStore } from "../store/puzzleStore";

function formatTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m ${sec}s`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

export default function CompletePage() {
  const navigate = useNavigate();
  const { pieceCount, startTime, endTime, reset } = usePuzzleStore();
  const [show, setShow] = useState(false);

  useEffect(() => {
    setTimeout(() => setShow(true), 100);
  }, []);

  const duration =
    startTime && endTime ? formatTime(endTime - startTime) : null;

  return (
    <AppShell>
      <div
        className={`flex flex-col items-center gap-8 w-full max-w-md transition-all duration-700 ${show ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}
      >
        <div className="flex flex-col items-center gap-3">
          <div className="text-7xl animate-bounce">🎉</div>
          <PixelText text="COMPLETE!" size="lg" className="text-center" />
        </div>

        <Card className="w-full flex flex-col gap-4 text-center">
          <p className="font-body font-semibold text-sky-700 text-lg">
            Puzzle Solved!
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-sky-50/60 rounded-[16px] p-4 flex flex-col gap-1">
              <p className="font-body text-sky-400 text-xs">Pieces</p>
              <PixelText text={String(pieceCount ?? 0)} size="md" />
            </div>
            <div className="bg-sky-50/60 rounded-[16px] p-4 flex flex-col gap-1">
              <p className="font-body text-sky-400 text-xs">Time</p>
              <p className="font-display text-sky-600 text-sm">
                {duration ?? "--"}
              </p>
            </div>
          </div>
          <Button
            label="🧩 New Puzzle"
            onClick={() => {
              reset();
              navigate("/");
            }}
            className="w-full"
          />
          <button
            onClick={() => navigate("/solving")}
            className="font-body text-sky-400 text-sm hover:text-sky-600"
          >
            ← Back to puzzle
          </button>
        </Card>
      </div>
    </AppShell>
  );
}
