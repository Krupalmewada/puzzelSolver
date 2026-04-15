import { Point, Side } from '../types/puzzle'

export function extractSides(
  contour: Point[],
  corners: Point[],
  center: Point
): Side[] {
  if (corners.length !== 4) return []

  const cornerIndices = corners.map(corner => {
    let minDist = Infinity
    let minIdx = 0
    contour.forEach((p, i) => {
      const d = dist(p, corner)
      if (d < minDist) { minDist = d; minIdx = i }
    })
    return minIdx
  }).sort((a, b) => a - b)

  const sides: Side[] = []

  for (let i = 0; i < 4; i++) {
    const start = cornerIndices[i]
    const end = cornerIndices[(i + 1) % 4]

    let points: Point[]
    if (end > start) {
      points = contour.slice(start, end + 1)
    } else {
      points = [...contour.slice(start), ...contour.slice(0, end + 1)]
    }

    const isStraight = checkIfStraight(points)
    const direction = getSideDirection(points, center)

    sides.push({ points, isStraight, direction, length: points.length })
  }

  return sides
}

function dist(a: Point, b: Point): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2)
}

function checkIfStraight(points: Point[], tolerance: number = 3): boolean {
  if (points.length < 2) return true

  const start = points[0]
  const end = points[points.length - 1]
  const dx = end.x - start.x
  const dy = end.y - start.y
  const len = Math.sqrt(dx * dx + dy * dy) || 1

  let maxDev = 0
  for (const p of points) {
    const dev = Math.abs((p.x - start.x) * dy - (p.y - start.y) * dx) / len
    if (dev > maxDev) maxDev = dev
  }

  return maxDev < tolerance
}

function getSideDirection(points: Point[], center: Point): 'top' | 'right' | 'bottom' | 'left' {
  const midX = points.reduce((s, p) => s + p.x, 0) / points.length
  const midY = points.reduce((s, p) => s + p.y, 0) / points.length

  const dx = midX - center.x
  const dy = midY - center.y

  if (Math.abs(dx) > Math.abs(dy)) {
    return dx > 0 ? 'right' : 'left'
  }
  return dy > 0 ? 'bottom' : 'top'
}