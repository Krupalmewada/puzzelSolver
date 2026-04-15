import { Point, PixelRegion } from '../types/puzzle'

export function extractContour(
  region: PixelRegion,
  width: number
): Point[] {
  const pixelSet = new Set(region.pixels.map(p => `${p.x},${p.y}`))
  const contour: Point[] = []

  for (const { x, y } of region.pixels) {
    const neighbors = [
      { x: x+1, y }, { x: x-1, y },
      { x, y: y+1 }, { x, y: y-1 }
    ]
    const isBorder = neighbors.some(n => !pixelSet.has(`${n.x},${n.y}`))
    if (isBorder) contour.push({ x, y })
  }

  return orderContour(contour, region)
}

function orderContour(points: Point[], region: PixelRegion): Point[] {
  if (points.length === 0) return []

  const pointSet = new Set(points.map(p => `${p.x},${p.y}`))
  const ordered: Point[] = []
  const visited = new Set<string>()

  let current = points.reduce((best, p) =>
    p.y < best.y || (p.y === best.y && p.x < best.x) ? p : best
  )

  const directions = [
    { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: -1, y: 1 },
    { x: -1, y: 0 }, { x: -1, y: -1 }, { x: 0, y: -1 }, { x: 1, y: -1 }
  ]

  while (true) {
    const key = `${current.x},${current.y}`
    if (visited.has(key)) break
    visited.add(key)
    ordered.push(current)

    let found = false
    for (const dir of directions) {
      const next = { x: current.x + dir.x, y: current.y + dir.y }
      const nextKey = `${next.x},${next.y}`
      if (pointSet.has(nextKey) && !visited.has(nextKey)) {
        current = next
        found = true
        break
      }
    }
    if (!found) break
  }

  const step = Math.max(1, Math.floor(ordered.length / 400))
  return ordered.filter((_, i) => i % step === 0)
}