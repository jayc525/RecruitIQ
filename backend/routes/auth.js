import { randomUUID, randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

const secret = randomBytes(32)

export function authRoutes({ app, post, store }) {
    const { getUser, addUser } = store
    post('/api/session', async (req, res) => {
        const { action, password, email: raw } = req.body || {}
        const email = action === 'demo' ? 'demo@hireflow.local' : String(raw || '').trim().toLowerCase()
        if (action !== 'demo' && (!/^\S+@\S+\.\S+$/.test(email) || typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72)) return res.status(400).send('Use an email and password of 8–72 bytes.')
        if (action === 'register') {
            const hash = await bcrypt.hash(password, 10)
            if (!await addUser(email, hash, randomUUID(), 'admin')) return res.status(409).send('Email already registered')
        }
        const user = await getUser(email)
        if (!user || (action !== 'demo' && (!user.hash || !await bcrypt.compare(password, user.hash)))) return res.status(401).send('Invalid credentials')
        res.cookie('session', jwt.sign({ email, org: user.org, role: user.role }, secret, { expiresIn: '8h' }), { httpOnly: true, sameSite: 'strict' }).json({ ok: true })
    })
    app.use('/api', (req, res, next) => {
        try { req.user = jwt.verify(req.headers.cookie?.match(/(?:^|; )session=([^;]+)/)?.[1], secret) } catch { return res.status(401).send('Sign in') }
        next()
    })
    post('/api/logout', (_, res) => res.clearCookie('session').json({ ok: true }))
    post('/api/team', async (req, res) => {
        const { email, password } = req.body
        if (req.user.role !== 'admin' || req.user.org === 'demo') return res.sendStatus(403)
        if (!/^\S+@\S+\.\S+$/.test(email) || typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) return res.status(400).send('Check email and password')
        if (!await addUser(email.toLowerCase(), await bcrypt.hash(password, 10), req.user.org, 'reviewer')) return res.sendStatus(409)
        res.json({ ok: true })
    })
}
