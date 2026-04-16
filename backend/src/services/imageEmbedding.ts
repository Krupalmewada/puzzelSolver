import sharp from 'sharp'

// ─── Feature dimensions ────────────────────────────────────────────
// Color histogram (HSV):  8H × 4S × 4V = 128 dims
// Spatial color layout:   4×4 grid × 3 RGB = 48 dims
// Edge density map:       4×4 grid = 16 dims
// Dominant colors:        3 colors × 4 (R,G,B,freq) = 12 dims
// ─── Total: 204 dims ──────────────────────────────────────────────

const H_BINS = 8
const S_BINS = 4
const V_BINS = 4
const HIST_SIZE = H_BINS * S_BINS * V_BINS  // 128
const GRID = 4
const SPATIAL_SIZE = GRID * GRID * 3         // 48
const EDGE_SIZE = GRID * GRID                // 16
const DOMINANT_SIZE = 3 * 4                  // 12
const EMBED_SIZE = HIST_SIZE + SPATIAL_SIZE + EDGE_SIZE + DOMINANT_SIZE // 204

// ─── Main embedding function ───────────────────────────────────────

export async function computeImageEmbedding(imageBuffer: Buffer): Promise<number[]> {
  // Resize to consistent size for feature extraction
  const SIZE = 64
  const { data } = await sharp(imageBuffer)
    .resize(SIZE, SIZE, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const pixels = new Uint8Array(data)
  const w = SIZE, h = SIZE

  // Extract all features
  const colorHist = extractColorHistogram(pixels, w, h)
  const spatialLayout = extractSpatialLayout(pixels, w, h)
  const edgeDensity = extractEdgeDensity(pixels, w, h)
  const dominantColors = extractDominantColors(pixels, w, h)

  return [...colorHist, ...spatialLayout, ...edgeDensity, ...dominantColors]
}

// ─── Color Histogram (HSV space) ───────────────────────────────────

function extractColorHistogram(pixels: Uint8Array, w: number, h: number): number[] {
  const hist = new Float64Array(HIST_SIZE)
  const total = w * h

  for (let i = 0; i < pixels.length; i += 3) {
    const r = pixels[i] / 255
    const g = pixels[i + 1] / 255
    const b = pixels[i + 2] / 255

    const [hue, sat, val] = rgbToHsv(r, g, b)

    const hBin = Math.min(Math.floor(hue * H_BINS), H_BINS - 1)
    const sBin = Math.min(Math.floor(sat * S_BINS), S_BINS - 1)
    const vBin = Math.min(Math.floor(val * V_BINS), V_BINS - 1)

    const idx = hBin * (S_BINS * V_BINS) + sBin * V_BINS + vBin
    hist[idx]++
  }

  // L1 normalize
  for (let i = 0; i < hist.length; i++) {
    hist[i] /= total
  }

  return Array.from(hist)
}

// ─── Spatial Color Layout (4×4 grid average RGB) ───────────────────

function extractSpatialLayout(pixels: Uint8Array, w: number, h: number): number[] {
  const layout = new Float64Array(SPATIAL_SIZE)
  const cellW = Math.floor(w / GRID)
  const cellH = Math.floor(h / GRID)

  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      let sumR = 0, sumG = 0, sumB = 0, count = 0
      const y0 = gy * cellH
      const x0 = gx * cellW
      const y1 = Math.min(y0 + cellH, h)
      const x1 = Math.min(x0 + cellW, w)

      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const idx = (y * w + x) * 3
          sumR += pixels[idx]
          sumG += pixels[idx + 1]
          sumB += pixels[idx + 2]
          count++
        }
      }

      const base = (gy * GRID + gx) * 3
      layout[base] = (sumR / count) / 255
      layout[base + 1] = (sumG / count) / 255
      layout[base + 2] = (sumB / count) / 255
    }
  }

  return Array.from(layout)
}

// ─── Edge Density (Sobel-like gradient magnitude, 4×4 grid) ───────

function extractEdgeDensity(pixels: Uint8Array, w: number, h: number): number[] {
  // Convert to grayscale first
  const gray = new Float64Array(w * h)
  for (let i = 0; i < w * h; i++) {
    gray[i] = (pixels[i * 3] * 0.299 + pixels[i * 3 + 1] * 0.587 + pixels[i * 3 + 2] * 0.114) / 255
  }

  // Compute gradient magnitude (Sobel approximation)
  const gradMag = new Float64Array(w * h)
  let maxGrad = 0

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      // Sobel horizontal
      const gx =
        -gray[(y - 1) * w + (x - 1)] + gray[(y - 1) * w + (x + 1)]
        - 2 * gray[y * w + (x - 1)] + 2 * gray[y * w + (x + 1)]
        - gray[(y + 1) * w + (x - 1)] + gray[(y + 1) * w + (x + 1)]

      // Sobel vertical
      const gy =
        -gray[(y - 1) * w + (x - 1)] - 2 * gray[(y - 1) * w + x] - gray[(y - 1) * w + (x + 1)]
        + gray[(y + 1) * w + (x - 1)] + 2 * gray[(y + 1) * w + x] + gray[(y + 1) * w + (x + 1)]

      const mag = Math.sqrt(gx * gx + gy * gy)
      gradMag[y * w + x] = mag
      if (mag > maxGrad) maxGrad = mag
    }
  }

  // Average edge density in each 4×4 grid cell
  const density = new Float64Array(EDGE_SIZE)
  const cellW = Math.floor(w / GRID)
  const cellH = Math.floor(h / GRID)

  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      let sum = 0, count = 0
      const y0 = gy * cellH
      const x0 = gx * cellW

      for (let y = y0; y < Math.min(y0 + cellH, h); y++) {
        for (let x = x0; x < Math.min(x0 + cellW, w); x++) {
          sum += gradMag[y * w + x]
          count++
        }
      }

      density[gy * GRID + gx] = maxGrad > 0 ? (sum / count) / maxGrad : 0
    }
  }

  return Array.from(density)
}

// ─── Dominant Colors (top-3 quantized colors) ──────────────────────

function extractDominantColors(pixels: Uint8Array, w: number, h: number): number[] {
  // Quantize to reduced color space (4 levels per channel = 64 colors)
  const QUANT = 4
  const colorCounts = new Map<number, { r: number; g: number; b: number; count: number }>()

  for (let i = 0; i < pixels.length; i += 3) {
    const qr = Math.floor(pixels[i] / (256 / QUANT))
    const qg = Math.floor(pixels[i + 1] / (256 / QUANT))
    const qb = Math.floor(pixels[i + 2] / (256 / QUANT))
    const key = qr * QUANT * QUANT + qg * QUANT + qb

    const existing = colorCounts.get(key)
    if (existing) {
      existing.r += pixels[i]
      existing.g += pixels[i + 1]
      existing.b += pixels[i + 2]
      existing.count++
    } else {
      colorCounts.set(key, { r: pixels[i], g: pixels[i + 1], b: pixels[i + 2], count: 1 })
    }
  }

  // Sort by frequency
  const sorted = [...colorCounts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)

  const totalPixels = w * h
  const result = new Float64Array(DOMINANT_SIZE)

  for (let i = 0; i < 3; i++) {
    if (i < sorted.length) {
      const c = sorted[i]
      result[i * 4] = (c.r / c.count) / 255
      result[i * 4 + 1] = (c.g / c.count) / 255
      result[i * 4 + 2] = (c.b / c.count) / 255
      result[i * 4 + 3] = c.count / totalPixels
    }
  }

  return Array.from(result)
}

// ─── Similarity Functions ──────────────────────────────────────────

/** Cosine similarity on full embedding vectors */
export function imageCosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0

  let dot = 0, normA = 0, normB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  if (normA === 0 || normB === 0) return 0
  return dot / (Math.sqrt(normA) * Math.sqrt(normB))
}

/** Chi-squared distance on histogram portion (first 128 dims) */
export function colorHistogramDistance(a: number[], b: number[]): number {
  let dist = 0
  const len = Math.min(HIST_SIZE, a.length, b.length)
  for (let i = 0; i < len; i++) {
    const sum = a[i] + b[i]
    if (sum > 0) {
      dist += ((a[i] - b[i]) ** 2) / sum
    }
  }
  return dist / 2  // normalize to [0, 1] range
}

/** Spatial layout distance (dims 128-175) — weighted L2 */
export function spatialLayoutDistance(a: number[], b: number[]): number {
  let sum = 0
  const start = HIST_SIZE
  const end = start + SPATIAL_SIZE
  for (let i = start; i < end && i < a.length && i < b.length; i++) {
    sum += (a[i] - b[i]) ** 2
  }
  return Math.sqrt(sum / SPATIAL_SIZE)
}

/** Edge density distance (dims 176-191) */
export function edgeDensityDistance(a: number[], b: number[]): number {
  let sum = 0
  const start = HIST_SIZE + SPATIAL_SIZE
  const end = start + EDGE_SIZE
  for (let i = start; i < end && i < a.length && i < b.length; i++) {
    sum += (a[i] - b[i]) ** 2
  }
  return Math.sqrt(sum / EDGE_SIZE)
}

/**
 * Combined multi-feature similarity score (0 to 1, higher = better match)
 * Properly weights each feature channel
 */
export function computeMultiFeatureSimilarity(
  a: number[],
  b: number[],
  mode: 'easy' | 'hard'
): number {
  // Chi-squared on histogram → convert to similarity
  const chiSq = colorHistogramDistance(a, b)
  const histSim = Math.exp(-chiSq * 3) // Gaussian kernel

  // Cosine on spatial layout
  const spatialA = a.slice(HIST_SIZE, HIST_SIZE + SPATIAL_SIZE)
  const spatialB = b.slice(HIST_SIZE, HIST_SIZE + SPATIAL_SIZE)
  const spatialSim = cosineSimSubvec(spatialA, spatialB)

  // Cosine on edge density
  const edgeA = a.slice(HIST_SIZE + SPATIAL_SIZE, HIST_SIZE + SPATIAL_SIZE + EDGE_SIZE)
  const edgeB = b.slice(HIST_SIZE + SPATIAL_SIZE, HIST_SIZE + SPATIAL_SIZE + EDGE_SIZE)
  const edgeSim = cosineSimSubvec(edgeA, edgeB)

  // Dominant color similarity
  const domA = a.slice(HIST_SIZE + SPATIAL_SIZE + EDGE_SIZE)
  const domB = b.slice(HIST_SIZE + SPATIAL_SIZE + EDGE_SIZE)
  const domSim = dominantColorSimilarity(domA, domB)

  // Mode-specific weighting
  if (mode === 'easy') {
    // Easy mode: image features are reliable
    return histSim * 0.35 + spatialSim * 0.30 + edgeSim * 0.15 + domSim * 0.20
  } else {
    // Hard mode: spatial layout matters more (comparing small region)
    return histSim * 0.25 + spatialSim * 0.40 + edgeSim * 0.20 + domSim * 0.15
  }
}

// ─── Helpers ───────────────────────────────────────────────────────

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min

  let h = 0
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + 6) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h /= 6
  }

  const s = max === 0 ? 0 : d / max
  const v = max

  return [h, s, v]
}

function cosineSimSubvec(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  if (na === 0 || nb === 0) return 0
  return dot / (Math.sqrt(na) * Math.sqrt(nb))
}

function dominantColorSimilarity(a: number[], b: number[]): number {
  // Compare top-3 dominant colors with best-match pairing
  let totalSim = 0

  for (let i = 0; i < 3; i++) {
    let bestSim = 0
    const ar = a[i * 4], ag = a[i * 4 + 1], ab = a[i * 4 + 2], af = a[i * 4 + 3]
    if (af === 0) continue

    for (let j = 0; j < 3; j++) {
      const br = b[j * 4], bg = b[j * 4 + 1], bb = b[j * 4 + 2], bf = b[j * 4 + 3]
      if (bf === 0) continue

      const colorDist = Math.sqrt((ar - br) ** 2 + (ag - bg) ** 2 + (ab - bb) ** 2)
      const colorSim = Math.exp(-colorDist * 5)
      const freqSim = 1 - Math.abs(af - bf)
      const sim = colorSim * 0.7 + freqSim * 0.3

      if (sim > bestSim) bestSim = sim
    }

    totalSim += bestSim * af // weight by frequency
  }

  return Math.min(1, totalSim)
}

// ─── Exports for use in scorer ─────────────────────────────────────

export const EMBEDDING_DIMS = {
  HIST_SIZE,
  SPATIAL_SIZE,
  EDGE_SIZE,
  DOMINANT_SIZE,
  EMBED_SIZE,
}
