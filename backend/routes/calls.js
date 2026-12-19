import { enabled, dial } from '../providers/callkaro.js'
import { mapResult } from '../providers/transcript.js'

export function callRoutes({ post, store, notify }) {
    const { find, update } = store
    async function receive(org, id, event, res) {
        let result
        try { result = mapResult(event) } catch { return res.status(422).send('Expected a call_ended event with a transcript and interview metadata.') }
        if (event.data.call_metadata.interview_id !== id) return res.status(409).send('Interview ID mismatch')
        const c = await find(org, id)
        if (!c) return res.sendStatus(404)
        if (c.callId === result.callId) return res.json({ id, duplicate: true })
        if (!['Ready','Submitted'].includes(c.status)) return res.status(409).send('Import requires a ready or submitted interview.')
        const next = { ...c, ...result, status: 'Completed', at: Date.now() }
        if (!await store.complete(c, next)) return res.sendStatus(409)
        notify(org)
        res.json({ id })
    }
    return {
        webhook() {
            post('/api/hooks/callkaro', async (req, res) => {
                const { CALLKARO_WEBHOOK_TOKEN: token, CALLKARO_ORG: org } = process.env
                if (!token || token.length < 32 || !org || org === 'demo' || req.get('authorization') !== 'Bearer ' + token) return res.sendStatus(403)
                const event = req.body
                await receive(org, event?.data?.call_metadata?.interview_id || '', event, res)
            })
        },
        authenticated() {
            post('/api/test-call/:id', async (req,res) => {
                const {org,role}=req.user
                if(role!=='admin'||!enabled(org)||req.body.confirm!==process.env.CALLKARO_TEST_NUMBER)return res.sendStatus(403)
                const c=await find(org,req.params.id)
                if(!c||c.status!=='Ready'||!await update(c,{...c,status:'Submitted',at:Date.now()}))return res.sendStatus(409)
                notify(org)
                try{
                    await dial(c)
                    res.json({id:c.id})
                }catch{
                    res.status(502).send('Call outcome unknown. Check CallKaro history. No retry will be attempted.')
                }
            })
            post('/api/results/:id', async (req, res) => {
                if (req.user.role !== 'admin' || req.user.org === 'demo') return res.sendStatus(403)
                await receive(req.user.org, req.params.id, req.body.event, res)
            })
        }
    }
}
