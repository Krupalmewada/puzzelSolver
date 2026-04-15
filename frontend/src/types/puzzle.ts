export type PieceCount = 25 | 100 | 250 | 500 | 1000

export type PuzzleMode = 'easy' | 'hard'

export function getPuzzleMode(pieceCount: PieceCount): PuzzleMode {
  return pieceCount >= 500 ? 'hard' : 'easy'
}

export interface GridConfig {
  rows: number
  cols: number
}

export interface Point {
  x: number
  y: number
}

export interface Side {
  points: Point[]
  isStraight: boolean
  direction: 'top' | 'right' | 'bottom' | 'left'
  length: number
}

export interface PuzzlePiece {
  id: string
  row: number
  col: number
  imageDataUrl: string
  corners: Point[]
  sides: Side[]
  isCorner: boolean
  isBorder: boolean
  embedding?: number[]
}

export interface Match {
  piece: PuzzlePiece
  shapeScore: number
  imageScore: number
  combinedScore: number
}

export type PuzzleStatus =
  | 'idle'
  | 'setup'
  | 'border_photo'    // hard mode only
  | 'processing'
  | 'solving'
  | 'complete'

export interface AppState {
  status: PuzzleStatus
  mode: PuzzleMode
  puzzleId: string | null
  originalImage: string | null
  borderImage: string | null   // hard mode only
  pieceCount: PieceCount | null
  grid: GridConfig | null
  pieces: PuzzlePiece[]
  placedPieceIds: Set<string>
  startTime: number | null
  endTime: number | null
  widthIn: number
  heightIn: number
}