import { Router, Request, Response } from 'express'
import { base64ToBuffer } from '../utils/imageUtils'
import { divideIntoGrid } from '../services/gridDivision'
import { segmentPieces } from '../services/segmentation'
import { extractContour } from '../services/contour'
import { findCorners } from '../services/corners'
import { extractSides } from '../services/sides'
import { computeImageEmbedding } from '../services/imageEmbedding'
import sharp from 'sharp'
import { v4 as uuid } from 'uuid'

const router = Router()

const puzzleStore = new Map<string, any>()

router.post('/process', async (req: Request, res: Response) => {
  try {
    const { image, pieceCount, widthIn, heightIn } = req.body
    if (!image) { res.status(400).json({ error: 'No image' }); return }

    const mode = pieceCount >= 500 ? 'hard' : 'easy'
    const puzzleId = uuid()

    const imageBuffer = await base64ToBuffer(image)
    const meta = await sharp(imageBuffer).metadata()
    const imgW = meta.width!
    const imgH = meta.height!

    console.log(`Mode: ${mode}, pieces: ${pieceCount}, image: ${imgW}x${imgH}`)

    const ratio = widthIn / heightIn
    const cols = Math.round(Math.sqrt(pieceCount * ratio))
    const rows = Math.round(pieceCount / cols)
    const grid = { rows, cols }

    console.log(`Grid: ${cols}x${rows}`)

    const pieces = await divideIntoGrid(imageBuffer, grid, imgW, imgH)

    // ─── Pre-compute embeddings for all pieces ──────────────────
    console.log(`Pre-computing embeddings for ${pieces.length} pieces...`)
    const startEmbed = Date.now()

    for (const piece of pieces) {
      try {
        const pieceImgBuffer = Buffer.from(
          piece.imageDataUrl.split(',')[1], 'base64'
        )
        ;(piece as any).embedding = await computeImageEmbedding(pieceImgBuffer)
      } catch (err) {
        console.warn(`Failed to embed piece ${piece.id}:`, err)
        ;(piece as any).embedding = null
      }
    }

    const embedTime = Date.now() - startEmbed
    console.log(`Embeddings computed in ${embedTime}ms (${Math.round(embedTime / pieces.length)}ms/piece)`)

    puzzleStore.set(puzzleId, {
      puzzleId,
      mode,
      pieces,
      grid,
      imageBuffer,
    })

    res.json({
      success: true,
      puzzleId,
      mode,
      grid,
      totalPieces: pieces.length,
      pieces: pieces.map((p: any) => ({
        id: p.id,
        row: p.row,
        col: p.col,
        imageDataUrl: p.imageDataUrl,
        sides: p.sides,
        corners: p.corners,
        isCorner: p.isCorner,
        isBorder: p.isBorder,
      }))
    })

  } catch (err) {
    console.error(err)
    res.status(500).json({ error: String(err) })
  }
})

router.post('/border', async (req: Request, res: Response) => {
  try {
    const { borderImage, puzzleId } = req.body
    if (!borderImage || !puzzleId) {
      res.status(400).json({ error: 'Missing data' })
      return
    }

    const puzzle = puzzleStore.get(puzzleId)
    if (!puzzle) { res.status(404).json({ error: 'Puzzle not found' }); return }

    const borderBuffer = await base64ToBuffer(borderImage)
    const regions = await segmentPieces(borderBuffer)
    console.log(`Found ${regions.length} border piece regions`)

    const borderPieces = []

    for (let i = 0; i < regions.length; i++) {
      const region = regions[i]
      const meta = await sharp(borderBuffer).metadata()
      const contour = extractContour(region, meta.width!)
      const center = { x: region.centerX, y: region.centerY }
      const corners = findCorners(contour, center)
      if (corners.length !== 4) continue
      const sides = extractSides(contour, corners, center)
      const straightCount = sides.filter((s: any) => s.isStraight).length
      if (straightCount === 0) continue

      borderPieces.push({
        id: `border-${i}`,
        corners,
        sides,
        isCorner: straightCount === 2,
        isBorder: straightCount === 1,
        centerX: region.centerX,
        centerY: region.centerY,
      })
    }

    // Mark border grid cells as placed in puzzle state
    const borderGridIds: string[] = []
    const grid = puzzle.grid
    for (let r = 0; r < grid.rows; r++) {
      for (let c = 0; c < grid.cols; c++) {
        if (r === 0 || r === grid.rows - 1 || c === 0 || c === grid.cols - 1) {
          borderGridIds.push(`${r}-${c}`)
        }
      }
    }

    puzzleStore.set(puzzleId, {
      ...puzzle,
      borderPieces,
      borderProcessed: true,
      borderGridIds,
    })

    res.json({
      success: true,
      borderPiecesFound: borderPieces.length,
      corners: borderPieces.filter((p: any) => p.isCorner).length,
      edges: borderPieces.filter((p: any) => p.isBorder).length,
      borderGridIds,
    })

  } catch (err) {
    console.error(err)
    res.status(500).json({ error: String(err) })
  }
})

export { puzzleStore }
export default router
