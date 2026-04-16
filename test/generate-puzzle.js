/**
 * Generate a 1000-piece test puzzle image and sample piece crops.
 *
 * Creates:
 *   test/puzzle-box-art.png  — A colourful 4000×3000 (12 MP) "box art"
 *   test/pieces/piece-RR-CC.png — 10 random single-piece crops
 *   test/test-manifest.json  — metadata (grid, piece locations)
 *
 * The box art is a procedurally-generated scene with:
 *   - gradient sky (blue → orange)
 *   - green hills with sine waves
 *   - random coloured circles / rectangles (houses, trees, sun)
 *   - enough variety that each grid cell looks different
 */

const sharp = require('sharp')
const path  = require('path')
const fs    = require('fs')

const WIDTH  = 4000
const HEIGHT = 3000
const CHANNELS = 3

// ── helpers ────────────────────────────────────────────────────────
function clamp(v) { return Math.max(0, Math.min(255, Math.round(v))) }
function rand(lo, hi) { return Math.random() * (hi - lo) + lo }
function randInt(lo, hi) { return Math.floor(rand(lo, hi)) }

// ── procedural scene renderer ──────────────────────────────────────
function renderScene(buf, w, h) {
  // 1) Sky gradient  blue-top → orange-bottom
  for (let y = 0; y < h; y++) {
    const t = y / h
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * CHANNELS
      // horizontal wave tint
      const wave = Math.sin(x / 200) * 15
      buf[i]     = clamp(135 - t * 100 + wave)      // R
      buf[i + 1] = clamp(206 - t * 120 + wave * 0.5) // G
      buf[i + 2] = clamp(235 - t * 60)               // B
    }
  }

  // 2) Sun
  const sunX = w * 0.75, sunY = h * 0.15, sunR = 140
  fillCircle(buf, w, h, sunX, sunY, sunR, [255, 220, 60])
  fillCircle(buf, w, h, sunX, sunY, sunR * 0.85, [255, 240, 100])

  // 3) Clouds
  for (let c = 0; c < 8; c++) {
    const cx = rand(100, w - 100), cy = rand(50, h * 0.3)
    for (let j = 0; j < 5; j++) {
      fillCircle(buf, w, h,
        cx + rand(-60, 60), cy + rand(-20, 20), rand(30, 70),
        [240 + randInt(-10,10), 240 + randInt(-10,10), 245 + randInt(-5,5)])
    }
  }

  // 4) Mountains / hills
  const hillBase = h * 0.55
  for (let x = 0; x < w; x++) {
    const hillY = hillBase
      + Math.sin(x / 300) * 80
      + Math.sin(x / 120) * 40
      + Math.sin(x / 50) * 15
    for (let y = Math.floor(hillY); y < h; y++) {
      const i = (y * w + x) * CHANNELS
      const depth = (y - hillY) / (h - hillY)
      buf[i]     = clamp(34 + depth * 40 + Math.sin(x / 80) * 15)
      buf[i + 1] = clamp(120 + depth * 30 + Math.sin(x / 60 + 1) * 20)
      buf[i + 2] = clamp(34 + depth * 20)
    }
  }

  // 5) River across the middle
  for (let x = 0; x < w; x++) {
    const riverCenterY = h * 0.68 + Math.sin(x / 250) * 40
    const riverW = 35 + Math.sin(x / 400) * 15
    for (let dy = -riverW; dy <= riverW; dy++) {
      const y = Math.round(riverCenterY + dy)
      if (y < 0 || y >= h) continue
      const i = (y * w + x) * CHANNELS
      const t = Math.abs(dy) / riverW
      buf[i]     = clamp(60 + t * 20)
      buf[i + 1] = clamp(130 + t * 30 + Math.sin(x / 30) * 8)
      buf[i + 2] = clamp(190 + t * 30)
    }
  }

  // 6) Trees (triangles + trunks)
  for (let t = 0; t < 50; t++) {
    const tx = randInt(50, w - 50)
    const baseY = h * 0.55 + Math.sin(tx / 300) * 80 + Math.sin(tx / 120) * 40
    const ty = baseY + rand(-10, 60)
    if (ty > h * 0.9) continue
    const treeH = randInt(40, 100)
    const treeW = randInt(25, 50)
    // Trunk
    fillRect(buf, w, h, tx - 4, ty - 5, 8, 15, [100, 70, 40])
    // Canopy
    fillTriangle(buf, w, h, tx, ty - treeH, tx - treeW, ty, tx + treeW, ty,
      [randInt(20,60), randInt(100,180), randInt(20,60)])
  }

  // 7) Houses
  for (let hh = 0; hh < 12; hh++) {
    const hx = randInt(100, w - 100)
    const baseY = h * 0.55 + Math.sin(hx / 300) * 80 + Math.sin(hx / 120) * 40 + rand(20, 80)
    if (baseY > h * 0.88) continue
    const hw = randInt(30, 60), hht = randInt(25, 45)
    // walls
    fillRect(buf, w, h, hx - hw/2, baseY - hht, hw, hht,
      [randInt(180,240), randInt(160,220), randInt(130,200)])
    // roof
    fillTriangle(buf, w, h, hx, baseY - hht - 25, hx - hw/2 - 5, baseY - hht, hx + hw/2 + 5, baseY - hht,
      [randInt(150,200), randInt(50,100), randInt(40,80)])
    // door
    fillRect(buf, w, h, hx - 5, baseY - 18, 10, 18, [80, 50, 30])
  }

  // 8) Random coloured circles (flowers, objects) for variety
  for (let c = 0; c < 80; c++) {
    const cx = randInt(0, w), cy = randInt(h * 0.5, h)
    fillCircle(buf, w, h, cx, cy, randInt(5, 18),
      [randInt(100,255), randInt(50,255), randInt(50,255)])
  }

  // 9) Foreground grass texture
  for (let y = Math.floor(h * 0.85); y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * CHANNELS
      const noise = Math.sin(x * 0.8 + y * 0.6) * 10 + Math.sin(x * 2.3) * 5
      buf[i]     = clamp(buf[i] + noise)
      buf[i + 1] = clamp(buf[i + 1] + noise * 0.5 + 10)
      buf[i + 2] = clamp(buf[i + 2] + noise * 0.3)
    }
  }
}

// ── drawing primitives ─────────────────────────────────────────────
function fillCircle(buf, w, h, cx, cy, r, rgb) {
  const r2 = r * r
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx*dx + dy*dy > r2) continue
      const px = Math.round(cx + dx), py = Math.round(cy + dy)
      if (px < 0 || px >= w || py < 0 || py >= h) continue
      const i = (py * w + px) * CHANNELS
      buf[i] = rgb[0]; buf[i+1] = rgb[1]; buf[i+2] = rgb[2]
    }
  }
}

function fillRect(buf, w, h, x0, y0, rw, rh, rgb) {
  for (let dy = 0; dy < rh; dy++) {
    for (let dx = 0; dx < rw; dx++) {
      const px = Math.round(x0 + dx), py = Math.round(y0 + dy)
      if (px < 0 || px >= w || py < 0 || py >= h) continue
      const i = (py * w + px) * CHANNELS
      buf[i] = rgb[0]; buf[i+1] = rgb[1]; buf[i+2] = rgb[2]
    }
  }
}

function fillTriangle(buf, w, h, x1,y1, x2,y2, x3,y3, rgb) {
  const minY = Math.max(0, Math.floor(Math.min(y1,y2,y3)))
  const maxY = Math.min(h-1, Math.ceil(Math.max(y1,y2,y3)))
  for (let y = minY; y <= maxY; y++) {
    const xs = []
    const edges = [[x1,y1,x2,y2],[x2,y2,x3,y3],[x3,y3,x1,y1]]
    for (const [ax,ay,bx,by] of edges) {
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        xs.push(ax + (y - ay) / (by - ay) * (bx - ax))
      }
    }
    if (xs.length >= 2) {
      xs.sort((a,b) => a-b)
      for (let x = Math.max(0, Math.floor(xs[0])); x <= Math.min(w-1, Math.ceil(xs[xs.length-1])); x++) {
        const i = (y * w + x) * CHANNELS
        buf[i] = rgb[0]; buf[i+1] = rgb[1]; buf[i+2] = rgb[2]
      }
    }
  }
}

// ── main ───────────────────────────────────────────────────────────
async function main() {
  console.log(`Generating ${WIDTH}×${HEIGHT} puzzle box art...`)
  const buf = Buffer.alloc(WIDTH * HEIGHT * CHANNELS)

  renderScene(buf, WIDTH, HEIGHT)

  const outDir = path.join(__dirname)
  const piecesDir = path.join(outDir, 'pieces')
  fs.mkdirSync(piecesDir, { recursive: true })

  // Save full box art
  const boxPath = path.join(outDir, 'puzzle-box-art.png')
  await sharp(buf, { raw: { width: WIDTH, height: HEIGHT, channels: CHANNELS } })
    .png({ compressionLevel: 6 })
    .toFile(boxPath)
  const stat = fs.statSync(boxPath)
  console.log(`Box art saved: ${boxPath} (${(stat.size/1024/1024).toFixed(1)} MB)`)
  console.log(`Resolution: ${WIDTH}×${HEIGHT} = ${(WIDTH*HEIGHT/1e6).toFixed(1)} MP`)

  // Compute grid (matching backend logic)
  const PIECE_COUNT = 1000
  const PUZZLE_WIDTH_IN = 27  // inches
  const PUZZLE_HEIGHT_IN = 20
  const ratio = PUZZLE_WIDTH_IN / PUZZLE_HEIGHT_IN
  const cols = Math.round(Math.sqrt(PIECE_COUNT * ratio))
  const rows = Math.round(PIECE_COUNT / cols)
  const cellW = Math.floor(WIDTH / cols)
  const cellH = Math.floor(HEIGHT / rows)

  console.log(`Grid: ${cols}×${rows} = ${cols*rows} cells`)
  console.log(`Cell size: ${cellW}×${cellH} px`)

  // Pick 10 random cells and save as "scanned piece" images
  // (cropped from the box art — simulates a perfect scan)
  const testPieces = []
  const picked = new Set()
  while (testPieces.length < 10) {
    const r = randInt(0, rows)
    const c = randInt(0, cols)
    const key = `${r}-${c}`
    if (picked.has(key)) continue
    picked.add(key)

    const x = c * cellW
    const y = r * cellH
    const w = Math.min(cellW, WIDTH - x)
    const h = Math.min(cellH, HEIGHT - y)

    const piecePath = path.join(piecesDir, `piece-${String(r).padStart(2,'0')}-${String(c).padStart(2,'0')}.png`)
    await sharp(buf, { raw: { width: WIDTH, height: HEIGHT, channels: CHANNELS } })
      .extract({ left: x, top: y, width: w, height: h })
      .png()
      .toFile(piecePath)

    testPieces.push({ id: key, row: r, col: c, file: piecePath })
    console.log(`  Piece ${key} (row ${r}, col ${c}) → ${w}×${h} px`)
  }

  // Save manifest
  const manifest = {
    boxArt: boxPath,
    resolution: { width: WIDTH, height: HEIGHT, megapixels: (WIDTH*HEIGHT/1e6) },
    grid: { rows, cols, cellW, cellH },
    pieceCount: PIECE_COUNT,
    puzzleDimensions: { widthIn: PUZZLE_WIDTH_IN, heightIn: PUZZLE_HEIGHT_IN },
    testPieces,
  }
  const manifestPath = path.join(outDir, 'test-manifest.json')
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2))
  console.log(`\nManifest: ${manifestPath}`)
  console.log('\nDone! Ready for testing.')
}

main().catch(console.error)
