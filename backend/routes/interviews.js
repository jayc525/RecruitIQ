import express from 'express'
import { extract, parseFile, retrieve, semantic } from '../services/resume.js'

export function interviewRoutes({ app, route, post, store, notify, candidate }) {
    const { db, find, update } = store
    app.post('/api/resume', express.raw({ type: 'application/octet-stream', limit: '2mb' }), route(async (req, res) => {
        if (req.user.role !== 'admin' || req.user.org === 'demo') return res.sendStatus(403)
        try {
            const text = await parseFile(req.body, req.query.kind)
            if (!text) return res.status(422).send('No text found. Paste the résumé instead.')
            res.json({ text, ...extract(text) })
        } catch (e) { res.status(422).send(e.code === 'ERR_MODULE_NOT_FOUND' ? 'Document packages unavailable. Paste text or upload TXT.' : 'Cannot read this document. Paste the résumé text instead.') }
    }))
    post('/api/interviews', async (req, res) => {
        if (req.user.role !== 'admin') return res.sendStatus(403)
        const fields = ['name', 'role', 'skills'].map(k => String(req.body[k] || '').trim())
        if (fields.some(x => !x || x.length > 200)) return res.status(400).send('Fill in each field using up to 200 characters.')
        const resume = String(req.body.resume || '').slice(0, 12000)
        if (resume && req.user.org === 'demo') return res.status(403).send('Create a private workspace for résumé processing.')
        const description = String(req.body.description || '').trim().slice(0, 1500)
        const query = fields.slice(1).join(' ') + ' ' + description
        const evidence = store.pg && process.env.SEMANTIC_SEARCH === '1' ? await semantic(db, resume, query) : retrieve(resume, query)
        const c = await candidate(req.user.org, ...fields, 'Ready', null, evidence, description)
        notify(c.org); res.json(c)
    })
    post('/api/interviews/:id', async (req, res) => {
        const c = await find(req.user.org, req.params.id)
        const before = structuredClone(c)
        if (!c) return res.sendStatus(404)
        const { action, at, notes, questions: qs } = req.body
        if (action === 'review' && c.status === 'Completed') c.notes = String(notes || '').slice(0, 3000)
        else {
            if (req.user.role !== 'admin') return res.sendStatus(403)
            if (!['Ready', 'Scheduled'].includes(c.status)) return res.status(409).send('Interview already started')
            if (action === 'schedule' && Number.isSafeInteger(at) && at > Date.now() && at < 8640000000000000) Object.assign(c, { status: 'Scheduled', at })
            else if (action === 'cancel') Object.assign(c, { status: 'Ready', at: null })
            else if (action === 'run') Object.assign(c, { status: 'Running', at: Date.now() + 3500 })
            else if (action === 'edit' && Array.isArray(qs) && qs.length === 4 && qs.every(q => typeof q === 'string' && q.trim() && q.length <= 500)) c.questions = qs
            else return res.status(400).send('Check the questions or choose a future time.')
        }
        if (!await update(before, c)) return res.status(409).send('Interview changed. Refresh and try again.')
        notify(c.org); res.json(c)
    })
}
