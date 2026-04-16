/**
 * Full accuracy test: 50 random pieces from the 999-cell grid
 */
const fs = require('fs')
const path = require('path')
const sharp = require('sharp')

const BASE = 'http://localhost:3001'
const manifest = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'test-manifest.json'), 'utf8')
)

function randInt(lo, hi) { return Math.floor(Math.random() * (hi - lo) + lo) }

async function main() {
  console.log('═══════════════════════════════════════')
  console.log('  FULL ACCURACY TEST — 50 random pieces')
  console.log('═══════════════════════════════════════')

  // Process puzzle
  const boxArt64 = 'data:image/png;base64,' +
    fs.readFileSync(manifest.boxArt).toString('base64')

  const pRes = await fetch(`${BASE}/api/puzzle/process`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      image: boxArt64,
      pieceCount: manifest.pieceCount,
      widthIn: manifest.puzzleDimensions.widthIn,
      heightIn: manifest.puzzleDimensions.heightIn,
    }),
  })
  const pData = await pRes.json()
  console.log(`Processed: ${pData.grid.cols}×${pData.grid.rows} grid, ID: ${pData.puzzleId}`)

  const { rows, cols } = pData.grid
  const cellW = Math.floor(4000 / cols)
  const cellH = Math.floor(3000 / rows)

  // Generate 50 random piece crops on the fly
  const boxBuf = fs.readFileSync(manifest.boxArt)
  const NUM = 50
  const picked = new Set()
  const testPieces = []

  while (testPieces.length < NUM) {
    const r = randInt(0, rows)
    const c = randInt(0, cols)
    const key = `${r}-${c}`
    if (picked.has(key)) continue
    picked.add(key)

    const x = c * cellW
    const y = r * cellH
    const w = Math.min(cellW, 4000 - x)
    const h = Math.min(cellH, 3000 - y)

    const crop = await sharp(boxBuf)
      .extract({ left: x, top: y, width: w, height: h })
      .png()
      .toBuffer()

    testPieces.push({
      id: key, row: r, col: c,
      base64: 'data:image/png;base64,' + crop.toString('base64'),
      isBorder: r === 0 || r === rows-1 || c === 0 || c === cols-1,
    })
  }

  // Categorize
  const skyPieces = testPieces.filter(p => p.row < rows * 0.35)
  const greenPieces = testPieces.filter(p => p.row >= rows * 0.35)
  const borderPieces = testPieces.filter(p => p.isBorder)
  const innerPieces = testPieces.filter(p => !p.isBorder)

  console.log(`Testing: ${skyPieces.length} sky, ${greenPieces.length} ground, ${borderPieces.length} border, ${innerPieces.length} inner`)
  console.log()

  let top1 = 0, top5 = 0
  let skyTop1 = 0, greenTop1 = 0
  let borderTop1 = 0, innerTop1 = 0
  const times = []

  for (let i = 0; i < testPieces.length; i++) {
    const p = testPieces[i]
    const t0 = Date.now()
    const mRes = await fetch(`${BASE}/api/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pieceImage: p.base64,
        puzzleId: pData.puzzleId,
        placedPieceIds: [],
      }),
    })
    const mData = await mRes.json()
    const dt = Date.now() - t0
    times.push(dt)

    const matches = mData.matches || []
    const isTop1 = matches[0]?.piece?.id === p.id
    const isTop5 = matches.some(m => m.piece.id === p.id)

    if (isTop1) {
      top1++
      if (p.row < rows * 0.35) skyTop1++
      else greenTop1++
      if (p.isBorder) borderTop1++
      else innerTop1++
    }
    if (isTop5) top5++

    const icon = isTop1 ? '🎯' : isTop5 ? '🔵' : '❌'
    if (!isTop1) {
      const correctMatch = matches.find(m => m.piece.id === p.id)
      const rank = correctMatch ? matches.indexOf(correctMatch) + 1 : '>5'
      process.stdout.write(`${icon}`)
    } else {
      process.stdout.write(`${icon}`)
    }
  }

  console.log()
  console.log()
  console.log('═══════════════════════════════════════')
  console.log('  RESULTS (50 pieces, 999-cell grid)')
  console.log('═══════════════════════════════════════')
  console.log(`  Top-1 accuracy:  ${top1}/50 (${(top1/50*100).toFixed(0)}%)`)
  console.log(`  Top-5 accuracy:  ${top5}/50 (${(top5/50*100).toFixed(0)}%)`)
  console.log()
  console.log('  By region:')
  console.log(`    Sky pieces:    ${skyTop1}/${skyPieces.length} top-1 (${skyPieces.length > 0 ? (skyTop1/skyPieces.length*100).toFixed(0) : 0}%)`)
  console.log(`    Ground pieces: ${greenTop1}/${greenPieces.length} top-1 (${greenPieces.length > 0 ? (greenTop1/greenPieces.length*100).toFixed(0) : 0}%)`)
  console.log()
  console.log('  By position:')
  console.log(`    Border pieces: ${borderTop1}/${borderPieces.length} top-1 (${borderPieces.length > 0 ? (borderTop1/borderPieces.length*100).toFixed(0) : 0}%)`)
  console.log(`    Inner pieces:  ${innerTop1}/${innerPieces.length} top-1 (${innerPieces.length > 0 ? (innerTop1/innerPieces.length*100).toFixed(0) : 0}%)`)
  console.log()
  console.log(`  Avg match time:  ${(times.reduce((a,b)=>a+b,0)/times.length).toFixed(0)}ms`)
  console.log('═══════════════════════════════════════')
}

main().catch(console.error)
