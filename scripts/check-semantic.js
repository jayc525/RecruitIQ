import { semantic, retrieve, modelRuntime } from '../backend/services/resume.js'
import pg from 'pg'
import { mkdir, access, constants } from 'node:fs/promises'

const text = [
  'Created a new logo and selected typography for a clothing brand.',
  'Organized weekly basketball practices and coached a school team.',
  'Reduced SQL query latency by adding indexes to PostgreSQL tables.',
  'Edited video footage for a documentary on wildlife.'
].join('\n')
const query = 'Improve relational database performance'
let step = 'Configuration'
let pool
try {
  if (process.env.SEMANTIC_SEARCH !== '1') throw Error('SEMANTIC_SEARCH is not 1')
  if (!process.env.DATABASE_URL) throw Error('Missing DATABASE_URL')
  console.log('Semantic search enabled')
  step = 'PostgreSQL'
  pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 8000 })
  const { rows } = await pool.query("SELECT extversion FROM pg_extension WHERE extname='vector'")
  if (!rows.length) throw Error('pgvector missing')
  console.log('pgvector:', rows[0].extversion)
  step = 'Model cache'
  const { env } = await modelRuntime()
  await mkdir(env.cacheDir, { recursive: true })
  await access(env.cacheDir, constants.W_OK)
  console.log('Writable cache:', env.cacheDir)
  if (process.env.MODEL_OFFLINE === '1') console.log('Model downloads disabled')
  console.log('Keyword matches:', retrieve(text, query).length)
  console.log('Loading MiniLM and ranking four passages...')
  step = 'Model loading or inference'
  const ranked = await semantic({
    query(sql, args) {
      step = 'Vector search'
      const size = JSON.parse(args[2]).length
      console.log('Embedding dimensions:', size)
      if (size !== 384) throw Error('Unexpected embedding dimensions')
      return pool.query(sql, args)
    }
  }, text, query)
  console.log('Best match:', ranked[0])
  if (ranked.length !== 3 || !ranked[0].includes('PostgreSQL')) throw Error('Unexpected ranking')
  console.log('Semantic retrieval passed')
} catch (err) {
  console.error(step, err.cause?.code || err.code || '', err.message.replace(/postgres(?:ql)?:\/\/\S+/gi, '[redacted]'))
  process.exitCode = 1
} finally {
  await pool?.end()
}
