import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import puzzleRoutes from './routes/puzzle'
import matchRoutes from './routes/match'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 3001

app.use(cors({ origin: 'http://localhost:5173' }))
app.use(express.json({ limit: '200mb' }))
app.use(express.urlencoded({ extended: true, limit: '200mb' }))

app.use('/api/puzzle', puzzleRoutes)
app.use('/api/match', matchRoutes)

app.get('/health', (req, res) => {
  res.json({ status: 'ok' })
})

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`)
})

export default app