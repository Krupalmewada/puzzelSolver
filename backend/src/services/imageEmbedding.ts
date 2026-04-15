import sharp from 'sharp'

const SIZE = 16

export async function computeImageEmbedding(imageBuffer: Buffer): Promise<number[]> {
  const { data } = await sharp(imageBuffer)
    .resize(SIZE, SIZE, { fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true })

  const result: number[] = []
  for (let i = 0; i < data.length; i += 3) {
    result.push(data[i] / 255)       // R
    result.push(data[i + 1] / 255)   // G
    result.push(data[i + 2] / 255)   // B
  }
  return result
}

export function imageCosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, normA = 0, normB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  if (normA === 0 || normB === 0) return 0
  return dot / (Math.sqrt(normA) * Math.sqrt(normB))
}