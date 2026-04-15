import { Point } from '../types/puzzle'

export function findCorners(contour: Point[], center: Point): Point[] {
  if (contour.length < 4) return []

  const scores = contour.map((point, i) => {
    const score = cornerScore(contour, i, center)
    return { point, score, index: i }
  })

  const candidates = scores
    .sort((a, b) => b.score - a.score)
    .slice(0, 20)
    .sort((a, b) => a.index - b.index)

  return findBestFourCorners(candidates.map(c => c.point), center)
}

function cornerScore(contour: Point[], i: number, center: Point): number {
  const len = contour.length
  const window = Math.floor(len * 0.05)

  const prev = contour[(i - window + len) % len]
  const curr = contour[i]
  const next = contour[(i + window) % len]

  const v1 = { x: curr.x - prev.x, y: curr.y - prev.y }
  const v2 = { x: next.x - curr.x, y: next.y - curr.y }

  const cross = Math.abs(v1.x * v2.y - v1.y * v2.x)
  const mag1 = Math.sqrt(v1.x * v1.x + v1.y * v1.y) || 1
  const mag2 = Math.sqrt(v2.x * v2.x + v2.y * v2.y) || 1

  const sharpness = cross / (mag1 * mag2)

  const toCenterX = center.x - curr.x
  const toCenterY = center.y - curr.y
  const midAngleX = (v1.x / mag1 + v2.x / mag2) / 2
  const midAngleY = (v1.y / mag1 + v2.y / mag2) / 2

  const dot = toCenterX * midAngleX + toCenterY * midAngleY
  const centerScore = dot > 0 ? 1 : 0

  return sharpness * (1 + centerScore)
}

function findBestFourCorners(candidates: Point[], center: Point): Point[] {
  if (candidates.length < 4) return candidates

  let bestCorners: Point[] = []
  let bestScore = -Infinity

  for (let a = 0; a < candidates.length - 3; a++) {
    for (let b = a + 1; b < candidates.length - 2; b++) {
      for (let c = b + 1; c < candidates.length - 1; c++) {
        for (let d = c + 1; d < candidates.length; d++) {
          const four = [candidates[a], candidates[b], candidates[c], candidates[d]]
          const score = scoreCornerSet(four, center)
          if (score > bestScore) {
            bestScore = score
            bestCorners = four
          }
        }
      }
    }
  }

  return bestCorners
}

function scoreCornerSet(corners: Point[], center: Point): number {
  const angles = corners.map(c =>
    Math.atan2(c.y - center.y, c.x - center.x)
  ).sort((a, b) => a - b)

  let spreadScore = 0
  for (let i = 0; i < 4; i++) {
    const gap = angles[(i + 1) % 4] - angles[i]
    const normalizedGap = gap < 0 ? gap + Math.PI * 2 : gap
    spreadScore -= Math.abs(normalizedGap - Math.PI / 2)
  }

  return spreadScore
}