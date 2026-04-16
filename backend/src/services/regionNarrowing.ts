/**
 * Region Narrowing for Hard Mode
 *
 * After border pieces are placed, inner pieces are only compared
 * against a small region of the puzzle image (not the whole thing).
 * This massively boosts accuracy because:
 *   - Fewer candidates to compare against
 *   - Region context gives positional hints
 *   - Color features become reliable within a small area
 */

/**
 * Find frontier cells — unplaced cells adjacent to at least one placed cell.
 * These are the only candidates we need to compare against.
 */
export function findFrontier(
  grid: { rows: number; cols: number },
  placedIds: Set<string>
): Array<{ row: number; col: number; id: string; neighborCount: number }> {
  const frontier: Array<{ row: number; col: number; id: string; neighborCount: number }> = []

  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      const id = `${r}-${c}`
      if (placedIds.has(id)) continue

      const neighbors = [
        { r: r - 1, c }, { r: r + 1, c },
        { r, c: c - 1 }, { r, c: c + 1 },
      ]

      let neighborCount = 0
      for (const n of neighbors) {
        if (n.r >= 0 && n.r < grid.rows && n.c >= 0 && n.c < grid.cols) {
          if (placedIds.has(`${n.r}-${n.c}`)) {
            neighborCount++
          }
        }
      }

      if (neighborCount > 0) {
        frontier.push({ row: r, col: c, id, neighborCount })
      }
    }
  }

  return frontier.sort((a, b) => b.neighborCount - a.neighborCount)
}

/**
 * Apply context boost based on how many placed neighbors a candidate has.
 * More placed neighbors = higher confidence in the match.
 *
 * Returns a multiplier (1.0 to 1.5) to apply to the base score.
 */
export function contextBoost(neighborCount: number): number {
  return 1 + Math.min(neighborCount * 0.15, 0.5)
}

/**
 * Compute confidence calibration based on score distribution.
 * High confidence when:
 *   1. Top score is high
 *   2. Clear separation from second-best
 *   3. Few candidates to choose from
 */
export function calibrateConfidence(
  scores: number[],
  totalCandidates: number
): { confidence: number; isReliable: boolean } {
  if (scores.length === 0) return { confidence: 0, isReliable: false }
  if (scores.length === 1) return { confidence: Math.min(0.95, scores[0] + 0.2), isReliable: scores[0] > 0.5 }

  const sorted = [...scores].sort((a, b) => b - a)
  const topScore = sorted[0]
  const separation = sorted[0] - sorted[1]

  const candidatePenalty = Math.log(1 + totalCandidates) / Math.log(100)

  const confidence = Math.max(0.1, Math.min(0.98,
    topScore * (1 + separation) * (1 - 0.5 * candidatePenalty)
  ))

  const isReliable = confidence > 0.6 && separation > 0.1

  return { confidence, isReliable }
}
