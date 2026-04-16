/**
 * E2E Test #2: Hard mode with region narrowing
 *
 * Simulates placing all border pieces first, then matching
 * inner pieces — the system should narrow to frontier cells only.
 */

const fs   = require('fs')
const path = require('path')

const BASE = 'http://localhost:3001'
const manifest = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'test-manifest.json'), 'utf8')
)

async function main() {
  console.log('═══════════════════════════════════════════')
  console.log('  E2E TEST #2 — Hard Mode + Region Narrowing')
  console.log('═══════════════════════════════════════════')
  console.log()

  // ─── Step 1: Process puzzle ──────────────────────────────────
  console.log('Step 1: Processing puzzle...')
  const boxArtBase64 = 'data:image/png;base64,' +
    fs.readFileSync(manifest.boxArt).toString('base64')

  const processRes = await fetch(`${BASE}/api/puzzle/process`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      image: boxArtBase64,
      pieceCount: manifest.pieceCount,
      widthIn: manifest.puzzleDimensions.widthIn,
      heightIn: manifest.puzzleDimensions.heightIn,
    }),
  })
  const processData = await processRes.json()
  console.log(`  ✅ Puzzle ID: ${processData.puzzleId}`)
  console.log(`  Grid: ${processData.grid.cols}×${processData.grid.rows}`)
  console.log()

  // ─── Step 2: Simulate border placement ───────────────────────
  const { rows, cols } = processData.grid
  const borderIds = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r === 0 || r === rows - 1 || c === 0 || c === cols - 1) {
        borderIds.push(`${r}-${c}`)
      }
    }
  }
  console.log(`Step 2: Simulating ${borderIds.length} border pieces placed`)
  console.log()

  // ─── Step 3: Match test pieces WITH placed border context ────
  // Filter to only inner test pieces (border pieces will auto-match)
  const innerPieces = manifest.testPieces.filter(p => {
    return p.row > 0 && p.row < rows - 1 && p.col > 0 && p.col < cols - 1
  })

  console.log(`Step 3: Matching ${innerPieces.length} inner test pieces (with border context)`)
  console.log('─────────────────────────────────────────')

  let top1 = 0, top5 = 0

  // Also test WITHOUT narrowing for comparison
  let top1NoNarrow = 0, top5NoNarrow = 0

  for (const piece of innerPieces) {
    const pieceBase64 = 'data:image/png;base64,' +
      fs.readFileSync(piece.file).toString('base64')

    // WITH region narrowing (send placedPieceIds)
    const withRes = await fetch(`${BASE}/api/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pieceImage: pieceBase64,
        puzzleId: processData.puzzleId,
        placedPieceIds: borderIds,
      }),
    })
    const withData = await withRes.json()
    const withMatches = withData.matches || []
    const withTop1 = withMatches[0]?.piece?.id === piece.id
    const withTop5 = withMatches.some(m => m.piece.id === piece.id)
    if (withTop1) top1++
    if (withTop5) top5++

    // WITHOUT region narrowing (no placed pieces)
    const noRes = await fetch(`${BASE}/api/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pieceImage: pieceBase64,
        puzzleId: processData.puzzleId,
        placedPieceIds: [],
      }),
    })
    const noData = await noRes.json()
    const noMatches = noData.matches || []
    const noTop1 = noMatches[0]?.piece?.id === piece.id
    const noTop5 = noMatches.some(m => m.piece.id === piece.id)
    if (noTop1) top1NoNarrow++
    if (noTop5) top5NoNarrow++

    const wIcon = withTop1 ? '🎯' : withTop5 ? '🔵' : '❌'
    const nIcon = noTop1 ? '🎯' : noTop5 ? '🔵' : '❌'

    const correctW = withMatches.find(m => m.piece.id === piece.id)
    const correctN = noMatches.find(m => m.piece.id === piece.id)

    console.log(
      `  ${piece.id.padEnd(6)} | ` +
      `WITH narrowing: ${wIcon} searched ${String(withData.candidatesSearched).padStart(3)} conf ${String(withData.confidence).padStart(2)}% ` +
      `top1=${(withMatches[0]?.piece?.id || '?').padEnd(6)} | ` +
      `WITHOUT: ${nIcon} searched ${String(noData.candidatesSearched).padStart(3)} ` +
      `top1=${(noMatches[0]?.piece?.id || '?').padEnd(6)}`
    )
  }

  console.log()
  console.log('═══════════════════════════════════════════')
  console.log('  COMPARISON')
  console.log('═══════════════════════════════════════════')
  console.log(`                  WITH narrowing    WITHOUT narrowing`)
  console.log(`  Top-1:          ${top1}/${innerPieces.length} (${(top1/innerPieces.length*100).toFixed(0)}%)            ${top1NoNarrow}/${innerPieces.length} (${(top1NoNarrow/innerPieces.length*100).toFixed(0)}%)`)
  console.log(`  Top-5:          ${top5}/${innerPieces.length} (${(top5/innerPieces.length*100).toFixed(0)}%)            ${top5NoNarrow}/${innerPieces.length} (${(top5NoNarrow/innerPieces.length*100).toFixed(0)}%)`)
  console.log('═══════════════════════════════════════════')
}

main().catch(console.error)
