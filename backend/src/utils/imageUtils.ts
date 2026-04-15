import sharp from 'sharp'

export async function base64ToBuffer(base64: string): Promise<Buffer> {
  const data = base64.replace(/^data:image\/\w+;base64,/, '')
  return Buffer.from(data, 'base64')
}

export async function bufferToBase64(
  buffer: Buffer,
  mime = 'image/png'
): Promise<string> {
  return `data:${mime};base64,${buffer.toString('base64')}`
}

export async function preprocessImage(buffer: Buffer): Promise<{
  grayBuffer: Buffer
  width: number
  height: number
}> {
  const { data, info } = await sharp(buffer)
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true })

  return {
    grayBuffer: data,
    width: info.width,
    height: info.height,
  }
}

export async function getImageDimensions(buffer: Buffer): Promise<{
  width: number
  height: number
}> {
  const meta = await sharp(buffer).metadata()
  return {
    width: meta.width ?? 0,
    height: meta.height ?? 0,
  }
}

export async function cropRegion(
  buffer: Buffer,
  left: number,
  top: number,
  width: number,
  height: number
): Promise<Buffer> {
  return sharp(buffer)
    .extract({ left, top, width, height })
    .png()
    .toBuffer()
}