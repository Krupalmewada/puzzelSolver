import { Side, Point } from '../types/puzzle'

export function compareSides(sideA: Side, sideB: Side): number {
  if (sideA.isStraight !== sideB.isStraight) return 0
  if (sideA.isStraight && sideB.isStraight) return 1

  const normalA = normalizeSide(sideA.points)
  const normalB = normalizeSide(sideB.points)

  let totalError = 0
  const steps = 50

  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1)
    const pA = interpolate(normalA, t)
    const pB = interpolate(normalB, t)
    totalError += Math.abs(pA.x - (1 - pB.x)) + Math.abs(pA.y + pB.y)
  }

  const avgError = totalError / steps
  return Math.max(0, 1 - avgError / 10)
}

function normalizeSide(points: Point[]): Point[] {
  if (points.length === 0) return []

  const start = points[0]
  const end = points[points.length - 1]
  const totalLen = Math.sqrt((end.x - start.x) ** 2 + (end.y - start.y) ** 2) || 1

  return points.map(p => ({
    x: (p.x - start.x) / totalLen,
    y: (p.y - start.y) / totalLen,
  }))
}

function interpolate(points: Point[], t: number): Point {
  if (points.length === 0) return { x: 0, y: 0 }
  if (points.length === 1) return points[0]

  const idx = t * (points.length - 1)
  const i = Math.floor(idx)
  const frac = idx - i

  if (i >= points.length - 1) return points[points.length - 1]

  return {
    x: points[i].x + frac * (points[i + 1].x - points[i].x),
    y: points[i].y + frac * (points[i + 1].y - points[i].y),
  }
}