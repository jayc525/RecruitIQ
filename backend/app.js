import express from 'express'
import { storage } from './db/storage.js'
import { startJobs } from './workers/jobs.js'
import { buildSync } from 'esbuild'
import { enabled } from './providers/callkaro.js'
import { interviews } from './services/interviews.js'
import { authRoutes } from './routes/auth.js'
import { callRoutes } from './routes/calls.js'
import { aiRoutes } from './routes/ai.js'
import { interviewRoutes } from './routes/interviews.js'

buildSync({ entryPoints: ['frontend/main.jsx'], bundle: true, outfile: 'public/app.js', minify: true, define: { 'process.env.NODE_ENV': '"production"' } })

export async function create(file = 'hireflow.db', url = file === ':memory:' ? null : process.env.DATABASE_URL, generateRequest = fetch) {
    const store = await storage(file, url)
    const { db, list } = store
    const listeners = new Map()
    function notify(org) { for (const client of listeners.get(org) || []) client.write('data: refresh\n\n') }
    const { candidate, advance } = await interviews(store, notify)
    const tick = file === ':memory:' ? async () => { for (const c of await store.due(Date.now())) await advance(c) } : await startJobs(store, advance)
    const app = express()
    const route = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next)
    const post = (path, fn) => app.post(path, route(fn))
    app.use(express.json({ limit: '96kb' }))
    app.use(express.static('public'))

    const context = { app, route, post, store, notify }
    const calls = callRoutes(context)
    calls.webhook()
    authRoutes(context)
    calls.authenticated()
    aiRoutes({ ...context, generateRequest })
    interviewRoutes({ ...context, candidate })

    app.get('/api/data', route(async (req, res) => res.json({ phase:2, testNumber:req.user.role==='admin'&&enabled(req.user.org)?process.env.CALLKARO_TEST_NUMBER:null, user: req.user, items: await list(req.user.org), groq: !!(process.env.GROQ_API_KEY && process.env.GROQ_MODEL) })))
    app.get('/api/events', (req, res) => {
        const { org, exp } = req.user
        res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
        res.write(': connected\n\n')
        if (!listeners.has(org)) listeners.set(org, new Set())
        listeners.get(org).add(res)
        const timer = setTimeout(() => res.end(), Math.max(1, exp * 1000 - Date.now()))
        res.on('close', () => { clearTimeout(timer); listeners.get(org).delete(res) })
    })
    app.use((e, req, res, next) => {
        console.error(e.message)
        res.status(e.status || 500).send(e.status === 413 ? 'File too large' : 'Unable to process request')
    })
    return { app, db, tick }
}
