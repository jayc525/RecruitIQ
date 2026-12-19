import { randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const sample = {
  name: 'Fictional Candidate',
  role: 'Backend engineer',
  skills: 'PostgreSQL, SQL, Redis',
  description: 'Improve relational database performance and prevent duplicate orders.',
  resume: [
    'Built a PostgreSQL order service with a unique constraint for each request ID.',
    'Reduced SQL query latency by adding indexes to PostgreSQL tables.',
    'Cached product listings in Redis and tested cache invalidation.',
    'Painted watercolour landscapes for the school art exhibition.',
    'Organized a local basketball tournament.'
  ].join('\n')
}

export async function checkRag(base, verify, log = console.log) {
  let cookie
  async function post(route, body) {
    const response = await fetch(base + '/api/' + route, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(180000),
      headers: { 'Content-Type': 'application/json', ...(cookie ? {cookie} : {}) },
      body: JSON.stringify(body)
    })
    if (!response.ok) {
      const message = route === 'generate' ? (await response.text()).slice(0, 120) : ''
      throw Error(route + ' HTTP ' + response.status + ' ' + message)
    }
    if (!cookie) cookie = response.headers.get('set-cookie').split(';')[0]
    return response.json()
  }
  await post('session', {action:'register', email:verify.email, password:randomUUID()})
  const c = await post('interviews', sample)
  assert.equal(c.description, sample.description, 'Update the app image first')
  assert.equal(c.evidence.length, 3)
  assert.ok(c.evidence.some(line=>line.includes('PostgreSQL')))
  log('Retrieved passages:', c.evidence)
  const result = await post('generate', {id:c.id})
  assert.equal(new Set(result.questions).size, 4)
  assert.notDeepEqual(result.questions, c.questions)
  const saved = await verify.read(c.id)
  assert.deepEqual(saved.questions, result.questions)
  assert.deepEqual(saved.evidence, c.evidence)
  assert.equal(saved.status, 'Ready')
  log('Four questions verified in storage:', saved.questions)
  return saved
}

async function live() {
  for (const key of ['DATABASE_URL','GROQ_MODEL','GROQ_API_KEY','MODEL_CACHE_DIR']) {
    if (!process.env[key]) throw Error('Missing ' + key)
  }
  if (process.env.SEMANTIC_SEARCH !== '1') throw Error('Semantic search disabled')
  const pg = (await import('pg')).default
  const pool = new pg.Pool({connectionString:process.env.DATABASE_URL})
  const email = 'rag-check-' + randomUUID() + '@example.invalid'
  try {
    await checkRag('http://127.0.0.1:4173', {
      email,
      async read(id) {
        const result = await pool.query('SELECT i.data FROM interviews i JOIN users u ON i.org=u.org WHERE u.email=$1 AND i.id=$2',[email,id])
        return JSON.parse(result.rows[0].data)
      }
    })
    console.log('PostgreSQL readback passed')
  } finally {
    try {
      await pool.query('WITH removed AS (DELETE FROM users WHERE email=$1 RETURNING org) DELETE FROM interviews WHERE org IN (SELECT org FROM removed)',[email])
    } finally { await pool.end() }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  live().catch(error=>{console.error(error.message);process.exitCode=1})
}
