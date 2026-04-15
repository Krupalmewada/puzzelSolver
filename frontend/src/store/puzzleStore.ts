import { create } from 'zustand'
import type {
    AppState, PieceCount, PuzzlePiece,
    GridConfig, PuzzleStatus, PuzzleMode
} from '../types/puzzle'

interface PuzzleStore extends AppState {
  setImage: (url: string) => void
  setBorderImage: (url: string) => void
  setPieceCount: (count: PieceCount) => void
  setMode: (mode: PuzzleMode) => void
  setGrid: (grid: GridConfig) => void
  setPieces: (pieces: PuzzlePiece[]) => void
  markPlaced: (id: string) => void
  setStatus: (status: PuzzleStatus) => void
  setStartTime: (time: number) => void
  setEndTime: (time: number) => void
  setPuzzleId: (id: string) => void
  setDimensions: (w: number, h: number) => void
  reset: () => void
}

const initial: AppState = {
  status: 'idle',
  mode: 'easy',
  puzzleId: null,
  originalImage: null,
  borderImage: null,
  pieceCount: null,
  grid: null,
  pieces: [],
  placedPieceIds: new Set(),
  startTime: null,
  endTime: null,
  widthIn: 12,
  heightIn: 9,
}

export const usePuzzleStore = create<PuzzleStore>((set) => ({
  ...initial,
  setImage: (url) => set({ originalImage: url }),
  setBorderImage: (url) => set({ borderImage: url }),
  setPieceCount: (count) => set({ pieceCount: count }),
  setMode: (mode) => set({ mode }),
  setGrid: (grid) => set({ grid }),
  setPieces: (pieces) => set({ pieces }),
  markPlaced: (id) => set((s) => ({
    placedPieceIds: new Set([...s.placedPieceIds, id])
  })),
  setStatus: (status) => set({ status }),
  setStartTime: (time) => set({ startTime: time }),
  setEndTime: (time) => set({ endTime: time }),
  setPuzzleId: (id) => set({ puzzleId: id }),
  setDimensions: (w, h) => set({ widthIn: w, heightIn: h }),
  reset: () => set({ ...initial, placedPieceIds: new Set() }),
}))