import { Router, Request, Response } from 'express'
import { base64ToBuffer } from '../utils/imageUtils'
import { extractContour } from '../services/contour'
import { findCorners } from '../services/corners'
import { extractSides } from '../services/sides'
import { compareSides } from '../services/matcher'
import { computeImageEmbedding, imageCosineSimilarity } from '../services/imageEmbedding'
import { segmentPieces } from '../services/segmentation'
import { puzzleStore } from './puzzle'
import sharp from 'sharp'

const router = Router()

router.post('/', async (req: Request, res: Response) => {
  try {
    const { pieceImage, puzzleId } = req.body
    if (!pieceImage || !puzzleId) {
      res.status(400).json({ error: 'Missing data' })
      return
    }

    const puzzle = puzzleStore.get(puzzleId)
    if (!puzzle) {
      res.status(404).json({ error: 'Puzzle not found' })
      return
    }

    const pieceBuffer = await base64ToBuffer(pieceImage)

    // Step 1 — extract shape of scanned piece
    const regions = await segmentPieces(pieceBuffer)
    if (regions.length === 0) {
      res.json({ matches: [], error: 'No piece detected' })
      return
    }

    const region = regions[0] // take largest region
    const meta = await sharp(pieceBuffer).metadata()
    const contour = extractContour(region, meta.width!)
    const center = { x: region.centerX, y: region.centerY }
    const corners = findCorners(contour, center)
    const scannedSides = corners.length === 4
      ? extractSides(contour, corners, center)
      : []

    // Step 2 — compute image embedding of scanned piece
    const scannedEmbedding = await computeImageEmbedding(pieceBuffer)

    // Step 3 — score all pieces
    const scored = await Promise.all(
      puzzle.pieces.map(async (piece: any) => {
        // image similarity
        const pieceImgBuffer = Buffer.from(
          piece.imageDataUrl.split(',')[1], 'base64'
        )
        const pieceEmbedding = await computeImageEmbedding(pieceImgBuffer)
        const imageScore = imageCosineSimilarity(scannedEmbedding, pieceEmbedding)

        // shape similarity
        let shapeScore = 0
        if (scannedSides.length === 4 && piece.sides.length === 4) {
          const sideScores = scannedSides.map((scannedSide: any, i: number) =>
            compareSides(scannedSide, piece.sides[i])
          )
          shapeScore = sideScores.reduce((a: number, b: number) => a + b, 0) / 4
        }

        // combined score based on mode
        const combinedScore = puzzle.mode === 'easy'
          ? (shapeScore * 0.4) + (imageScore * 0.6)
          : (shapeScore * 0.6) + (imageScore * 0.4)

        return {
          piece: {
            id: piece.id,
            row: piece.row,
            col: piece.col,
            imageDataUrl: piece.imageDataUrl,
            isCorner: piece.isCorner,
            isBorder: piece.isBorder,
            sides: piece.sides,
          },
          shapeScore: Math.round(shapeScore * 100),
          imageScore: Math.round(imageScore * 100),
          combinedScore: Math.round(combinedScore * 100),
        }
      })
    )

    // Step 4 — sort and return top matches
    const matches = scored
      .sort((a: any, b: any) => b.combinedScore - a.combinedScore)
      .slice(0, 5)

    res.json({ matches })

  } catch (err) {
    console.error(err)
    res.status(500).json({ error: String(err) })
  }
})

export default router