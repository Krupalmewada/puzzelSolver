import { Router, Request, Response } from 'express'
import { base64ToBuffer } from '../utils/imageUtils'
import { extractContour } from '../services/contour'
import { findCorners } from '../services/corners'
import { extractSides } from '../services/sides'
import { compareSides } from '../services/matcher'
import {
  computeImageEmbedding,
  computeMultiFeatureSimilarity,
} from '../services/imageEmbedding'
import {
  findFrontier,
  contextBoost,
  calibrateConfidence,
} from '../services/regionNarrowing'
import { segmentPieces } from '../services/segmentation'
import { puzzleStore } from './puzzle'
import sharp from 'sharp'

const router = Router()

router.post('/', async (req: Request, res: Response) => {
  try {
    const { pieceImage, puzzleId, placedPieceIds: clientPlacedIds } = req.body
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

    // ─── Step 1: Extract shape of scanned piece ──────────────────
    const regions = await segmentPieces(pieceBuffer)
    let scannedSides: any[] = []

    if (regions.length > 0) {
      const region = regions[0]
      const meta = await sharp(pieceBuffer).metadata()
      const contour = extractContour(region, meta.width!)
      const center = { x: region.centerX, y: region.centerY }
      const corners = findCorners(contour, center)
      if (corners.length === 4) {
        scannedSides = extractSides(contour, corners, center)
      }
    }

    // ─── Step 2: Compute embedding of scanned piece ──────────────
    const scannedEmbedding = await computeImageEmbedding(pieceBuffer)

    // ─── Step 3: Build frontier map (hard mode context boost) ────
    //     Always search ALL unplaced pieces.
    //     Frontier pieces get a score boost from contextBoost().
    const placedIds = new Set<string>(clientPlacedIds || [])
    const candidates = puzzle.pieces.filter((p: any) => !placedIds.has(p.id))
    let frontierMap = new Map<string, number>()

    if (puzzle.mode === 'hard' && placedIds.size > 0) {
      const frontier = findFrontier(puzzle.grid, placedIds)
      if (frontier.length > 0) {
        frontierMap = new Map(frontier.map((f: any) => [f.id, f.neighborCount]))
        console.log(`Hard mode: ${frontier.length} frontier cells get context boost (searching ${candidates.length} total)`)
      }
    }

    // ─── Step 4: Score all candidates ────────────────────────────
    const scored = await Promise.all(
      candidates.map(async (piece: any) => {
        // Image similarity (multi-feature)
        let imageScore: number

        if (piece.embedding) {
          imageScore = computeMultiFeatureSimilarity(
            scannedEmbedding, piece.embedding, puzzle.mode
          )
        } else {
          const pieceImgBuffer = Buffer.from(
            piece.imageDataUrl.split(',')[1], 'base64'
          )
          const pieceEmbedding = await computeImageEmbedding(pieceImgBuffer)
          imageScore = computeMultiFeatureSimilarity(
            scannedEmbedding, pieceEmbedding, puzzle.mode
          )
        }

        // Shape similarity
        let shapeScore = 0
        if (scannedSides.length === 4 && piece.sides?.length === 4) {
          const sideScores = scannedSides.map((scannedSide: any, i: number) =>
            compareSides(scannedSide, piece.sides[i])
          )
          shapeScore = sideScores.reduce((a: number, b: number) => a + b, 0) / 4
        }

        // Combined score
        let combinedScore: number
        if (puzzle.mode === 'easy') {
          // Easy mode: image features reliable, shape less so
          combinedScore = (imageScore * 0.70) + (shapeScore * 0.30)
        } else {
          // Hard mode: base score + context boost for frontier pieces
          const baseScore = (imageScore * 0.55) + (shapeScore * 0.45)
          const neighborCount = frontierMap.get(piece.id) || 0
          combinedScore = baseScore * contextBoost(neighborCount)
        }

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
          isFrontier: frontierMap.has(piece.id),
        }
      })
    )

    // ─── Step 5: Sort and return top matches ─────────────────────
    const sorted = scored.sort((a, b) => b.combinedScore - a.combinedScore)
    const matches = sorted.slice(0, 5)

    const allScores = sorted.map((s) => s.combinedScore / 100)
    const { confidence, isReliable } = calibrateConfidence(allScores, candidates.length)

    res.json({
      matches,
      confidence: Math.round(confidence * 100),
      isReliable,
      candidatesSearched: candidates.length,
      totalPieces: puzzle.pieces.length,
    })

  } catch (err) {
    console.error(err)
    res.status(500).json({ error: String(err) })
  }
})

export default router
