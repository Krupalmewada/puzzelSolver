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

export interface PixelRegion {
  minX: number
  minY: number
  maxX: number
  maxY: number
  pixels: Array<{ x: number; y: number }>
  centerX: number
  centerY: number
}