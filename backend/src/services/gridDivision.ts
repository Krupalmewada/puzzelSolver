import sharp from 'sharp'
import { bufferToBase64 } from '../utils/imageUtils'
import { Point, Side } from '../types/puzzle'

interface GridPiece {
  id: string
  row: number
  col: number
  imageDataUrl: string
  corners: Point[]
  sides: Side[]
  isCorner: boolean
  isBorder: boolean
}

export async function divideIntoGrid(
  imageBuffer: Buffer,
  grid: { rows: number; cols: number },
  imgW: number,
  imgH: number
): Promise<GridPiece[]> {
  const pieceW = Math.floor(imgW / grid.cols)
  const pieceH = Math.floor(imgH / grid.rows)
  const pieces: GridPiece[] = []

  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      const x = col * pieceW
      const y = row * pieceH

      const w = Math.min(pieceW, imgW - x)
      const h = Math.min(pieceH, imgH - y)

      if (w <= 0 || h <= 0) continue

      const cropped = await sharp(imageBuffer)
        .extract({ left: x, top: y, width: w, height: h })
        .png()
        .toBuffer()

      const imageDataUrl = await bufferToBase64(cropped)

      const corners: Point[] = [
        { x: 0, y: 0 },
        { x: w, y: 0 },
        { x: w, y: h },
        { x: 0, y: h },
      ]

      const isCornerPiece = (
        (row === 0 || row === grid.rows - 1) &&
        (col === 0 || col === grid.cols - 1)
      )

      const isBorderPiece = !isCornerPiece && (
        row === 0 || row === grid.rows - 1 ||
        col === 0 || col === grid.cols - 1
      )

      const sides: Side[] = [
        {
          direction: 'top',
          isStraight: row === 0,
          points: [{ x: 0, y: 0 }, { x: w, y: 0 }],
          length: w,
        },
        {
          direction: 'right',
          isStraight: col === grid.cols - 1,
          points: [{ x: w, y: 0 }, { x: w, y: h }],
          length: h,
        },
        {
          direction: 'bottom',
          isStraight: row === grid.rows - 1,
          points: [{ x: w, y: h }, { x: 0, y: h }],
          length: w,
        },
        {
          direction: 'left',
          isStraight: col === 0,
          points: [{ x: 0, y: h }, { x: 0, y: 0 }],
          length: h,
        },
      ]

      pieces.push({
        id: `${row}-${col}`,
        row,
        col,
        imageDataUrl,
        corners,
        sides,
        isCorner: isCornerPiece,
        isBorder: isBorderPiece,
      })
    }
  }

  return pieces
}