const BASE = '/api'

export async function processPuzzle(
  imageBase64: string,
  pieceCount: number,
  widthIn: number,
  heightIn: number
) {
  const res = await fetch(`${BASE}/puzzle/process`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: imageBase64, pieceCount, widthIn, heightIn }),
  })
  if (!res.ok) throw new Error('Processing failed')
  return res.json()
}

export async function matchPiece(pieceBase64: string, puzzleId: string) {
  const res = await fetch(`${BASE}/match`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pieceImage: pieceBase64, puzzleId }),
  })
  if (!res.ok) throw new Error('Match failed')
  return res.json()
}