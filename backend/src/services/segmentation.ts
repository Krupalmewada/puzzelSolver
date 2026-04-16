import sharp from 'sharp'
import { PixelRegion } from '../types/puzzle'

export async function segmentPieces(
  imageBuffer: Buffer,
  threshold?: number
): Promise<PixelRegion[]> {
  const { data, info } = await sharp(imageBuffer)
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const { width, height } = info
  const pixels = new Uint8Array(data)

  // Use Otsu's method for automatic threshold if not specified
  const t = threshold ?? otsuThreshold(pixels)
  console.log(`Segmentation threshold: ${t}`)

  const binary = new Uint8Array(width * height)
  for (let i = 0; i < pixels.length; i++) {
    binary[i] = pixels[i] > t ? 1 : 0
  }

  const visited = new Uint8Array(width * height)
  const regions: PixelRegion[] = []

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x
      if (binary[idx] === 1 && visited[idx] === 0) {
        const region = floodFill(binary, visited, x, y, width, height)
        if (region) regions.push(region)
      }
    }
  }

  // Filter out noise (very small regions)
  const minArea = Math.max(500, (width * height) * 0.001)
  return regions
    .filter(r => r.pixels.length > minArea)
    .sort((a, b) => b.pixels.length - a.pixels.length) // largest first
}

/**
 * Otsu's method — finds the optimal threshold that minimizes
 * intra-class variance (separates foreground from background)
 */
function otsuThreshold(pixels: Uint8Array): number {
  const hist = new Float64Array(256)
  for (let i = 0; i < pixels.length; i++) {
    hist[pixels[i]]++
  }

  const total = pixels.length
  let sumAll = 0
  for (let i = 0; i < 256; i++) sumAll += i * hist[i]

  let sumBg = 0
  let weightBg = 0
  let maxVariance = 0
  let bestThreshold = 128

  for (let t = 0; t < 256; t++) {
    weightBg += hist[t]
    if (weightBg === 0) continue

    const weightFg = total - weightBg
    if (weightFg === 0) break

    sumBg += t * hist[t]

    const meanBg = sumBg / weightBg
    const meanFg = (sumAll - sumBg) / weightFg

    const variance = weightBg * weightFg * (meanBg - meanFg) ** 2

    if (variance > maxVariance) {
      maxVariance = variance
      bestThreshold = t
    }
  }

  return bestThreshold
}

function floodFill(
  binary: Uint8Array,
  visited: Uint8Array,
  startX: number,
  startY: number,
  width: number,
  height: number
): PixelRegion | null {
  const stack: Array<{ x: number; y: number }> = [{ x: startX, y: startY }]
  const pixels: Array<{ x: number; y: number }> = []

  let minX = startX, maxX = startX
  let minY = startY, maxY = startY

  while (stack.length > 0) {
    const { x, y } = stack.pop()!
    const idx = y * width + x

    if (
      x < 0 || x >= width ||
      y < 0 || y >= height ||
      binary[idx] === 0 ||
      visited[idx] === 1
    ) continue

    visited[idx] = 1
    pixels.push({ x, y })

    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y

    stack.push(
      { x: x + 1, y },
      { x: x - 1, y },
      { x, y: y + 1 },
      { x, y: y - 1 }
    )
  }

  if (pixels.length === 0) return null

  const centerX = Math.round(pixels.reduce((s, p) => s + p.x, 0) / pixels.length)
  const centerY = Math.round(pixels.reduce((s, p) => s + p.y, 0) / pixels.length)

  return { minX, minY, maxX, maxY, pixels, centerX, centerY }
}
