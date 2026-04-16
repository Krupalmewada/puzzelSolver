/**
 * End-to-end test: 1000-piece puzzle
 *
 * 1. POST /api/puzzle/process with box art (12MP)
 * 2. POST /api/match for each of the 10 test pieces
 * 3. Check if the correct grid cell appears in top-1 and top-5
 */

const fs   = require('fs')
const path = require('path')

const BASE = 'http://localhost:3001'

const manifest = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'test-manifest.json'), 'utf8')
)

async function main() {
  console.log('═══════════════════════════════════════════')
  console.log('  E2E TEST — 1000-piece Puzzle Solver')
  console.log('═══════════════════════════════════════════')
  console.log(`Box art: ${manifest.resolution.width}×${manifest.resolution.height} (${manifest.resolution.megapixels} MP)`)
  console.log(`Grid: ${manifest.grid.cols}×${manifest.grid.rows} = ${manifest.grid.cols * manifest.grid.rows} cells`)
  console.log(`Cell size: ${manifest.grid.cellW}×${manifest.grid.cellH} px`)
  console.log(`Test pieces: ${manifest.testPieces.length}`)
  console.log()

  // ─── Step 1: Process puzzle ──────────────────────────────────
  console.log('Step 1: Processing puzzle...')
  const boxArtBase64 = 'data:image/png;base64,' +
    fs.readFileSync(manifest.boxArt).toString('base64')

  const t0 = Date.now()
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

  if (!processRes.ok) {
    console.error('Process failed:', await processRes.text())
    process.exit(1)
  }

  const processData = await processRes.json()
  const processTime = Date.now() - t0

  console.log(`  ✅ Processed in ${(processTime/1000).toFixed(1)}s`)
  console.log(`  Mode: ${processData.mode}`)
  console.log(`  Grid: ${processData.grid.cols}×${processData.grid.rows}`)
  console.log(`  Total pieces: ${processData.totalPieces}`)
  console.log(`  Puzzle ID: ${processData.puzzleId}`)
  console.log()

  // ─── Step 2: Match each test piece ───────────────────────────
  console.log('Step 2: Matching test pieces...')
  console.log('─────────────────────────────────────────')

  let top1Correct = 0
  let top5Correct = 0
  const results = []

  for (const piece of manifest.testPieces) {
    const pieceBase64 = 'data:image/png;base64,' +
      fs.readFileSync(piece.file).toString('base64')

    const t1 = Date.now()
    const matchRes = await fetch(`${BASE}/api/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pieceImage: pieceBase64,
        puzzleId: processData.puzzleId,
        placedPieceIds: [],
      }),
    })

    if (!matchRes.ok) {
      console.error(`  ❌ Match failed for ${piece.id}:`, await matchRes.text())
      continue
    }

    const matchData = await matchRes.json()
    const matchTime = Date.now() - t1

    const matches = matchData.matches || []
    const top1 = matches[0]
    const top5Ids = matches.map(m => m.piece.id)

    const isTop1 = top1?.piece?.id === piece.id
    const isTop5 = top5Ids.includes(piece.id)

    if (isTop1) top1Correct++
    if (isTop5) top5Correct++

    const top1Score = top1 ? `${top1.combinedScore}%` : '?'
    const icon = isTop1 ? '🎯' : isTop5 ? '🔵' : '❌'

    const correctMatch = matches.find(m => m.piece.id === piece.id)
    const correctRank = correctMatch
      ? matches.indexOf(correctMatch) + 1
      : '—'

    console.log(
      `  ${icon} Piece ${piece.id.padEnd(6)} → ` +
      `top-1: ${(top1?.piece?.id || '?').padEnd(6)} (${top1Score}) | ` +
      `correct rank: ${String(correctRank).padEnd(3)} | ` +
      `${matchTime}ms | ` +
      `conf: ${matchData.confidence ?? '?'}% | ` +
      `searched: ${matchData.candidatesSearched ?? '?'}`
    )

    results.push({
      piece: piece.id,
      top1: top1?.piece?.id,
      top1Score: top1?.combinedScore,
      correctRank,
      isTop1,
      isTop5,
      matchTime,
      confidence: matchData.confidence,
      candidatesSearched: matchData.candidatesSearched,
      imageScore: correctMatch?.imageScore,
      shapeScore: correctMatch?.shapeScore,
      combinedScore: correctMatch?.combinedScore,
    })
  }

  // ─── Step 3: Summary ─────────────────────────────────────────
  console.log()
  console.log('═══════════════════════════════════════════')
  console.log('  RESULTS')
  console.log('═══════════════════════════════════════════')
  console.log(`  Total pieces tested: ${manifest.testPieces.length}`)
  console.log(`  Top-1 accuracy:      ${top1Correct}/${manifest.testPieces.length} (${(top1Correct/manifest.testPieces.length*100).toFixed(0)}%)`)
  console.log(`  Top-5 accuracy:      ${top5Correct}/${manifest.testPieces.length} (${(top5Correct/manifest.testPieces.length*100).toFixed(0)}%)`)
  console.log(`  Process time:        ${(processTime/1000).toFixed(1)}s`)

  const avgMatch = results.reduce((s,r) => s + r.matchTime, 0) / results.length
  console.log(`  Avg match time:      ${avgMatch.toFixed(0)}ms`)

  const avgConf = results.reduce((s,r) => s + (r.confidence || 0), 0) / results.length
  console.log(`  Avg confidence:      ${avgConf.toFixed(0)}%`)

  // Score distribution of correct matches
  const correctScores = results.filter(r => r.combinedScore != null).map(r => r.combinedScore)
  if (correctScores.length > 0) {
    console.log(`  Correct match scores: min=${Math.min(...correctScores)}% max=${Math.max(...correctScores)}% avg=${(correctScores.reduce((a,b)=>a+b,0)/correctScores.length).toFixed(0)}%`)
  }

  console.log()
  console.log('  Note: This test uses PERFECT crops from the box art.')
  console.log('  Real-world accuracy with phone photos will be lower')
  console.log('  due to lighting, rotation, shadows, and background.')
  console.log('═══════════════════════════════════════════')
}

main().catch(console.error)
