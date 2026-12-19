import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
const url = 'http://127.0.0.1:4174/api/'
let session
for (let i = 0; i < 45; i++) {
    try {
        const r = await fetch(url + 'session', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'demo' }) })
        if (r.ok) { session = r.headers.get('set-cookie').split(';')[0]; break }
    } catch { }
    await wait(1000)
}
assert.ok(session, 'Docker workspace did not start')
async function api(path, body) {
    const r = await fetch(url + path, { method: body ? 'POST' : 'GET', headers: { cookie: session, 'content-type': 'application/json' }, body: body && JSON.stringify(body) })
    assert.ok(r.ok, path)
    return r.json()
}
const c = await api('interviews', { name: 'Queue test', role: 'Engineer', skills: 'SQL' })
await api('interviews/' + c.id, { action: 'schedule', at: Date.now() + 2000 })
let done
for (let i = 0; i < 30 && !done; i++) {
    await wait(1000)
    done = (await api('data')).items.find(x => x.id === c.id && x.status === 'Completed')
}
assert.equal(done?.transcript.length, 4)
console.log('Postgres and Redis simulation completed')
