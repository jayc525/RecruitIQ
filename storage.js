import { DatabaseSync } from 'node:sqlite'

export async function storage(file, url) {
    const pg = Boolean(url)
    const db = pg ? new (await import('pg')).default.Pool({ connectionString: url }) : new DatabaseSync(file)
    const schema = `CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY, hash TEXT, org TEXT, role TEXT);
 CREATE TABLE IF NOT EXISTS interviews(id TEXT PRIMARY KEY, org TEXT, data TEXT${pg ? ',created BIGSERIAL' : ''});
 CREATE INDEX IF NOT EXISTS by_org ON interviews(org);
 CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY);`
    if (pg) await db.query(schema + 'CREATE EXTENSION IF NOT EXISTS vector;')
    else db.exec(schema)
    async function query(sql, args = [], read = false, client = db) {
        if (pg) {
            let n = 0
            const result = await client.query(sql.replaceAll('?', () => '$' + (++n)), args)
            return read ? result.rows : result.rowCount
        }
        const stmt = db.prepare(sql)
        return read ? stmt.all(...args) : stmt.run(...args).changes
    }
    const getUser = async email => (await query('SELECT * FROM users WHERE email=?', [email], true))[0]
    const addUser = (...args) => query('INSERT INTO users VALUES(?,?,?,?) ON CONFLICT(email) DO NOTHING', args)
    const insert = c => query('INSERT INTO interviews(id,org,data) VALUES(?,?,?)', [c.id, c.org, JSON.stringify(c)])
    const list = async org => (await query('SELECT data FROM interviews WHERE org=? ORDER BY ' + (pg ? 'created' : 'rowid') + ' DESC', [org], true)).map(r => JSON.parse(r.data))
    const find = async (org, id) => {
        const row = (await query('SELECT data FROM interviews WHERE org=? AND id=?', [org, id], true))[0]
        return row ? JSON.parse(row.data) : null
    }
    const due = async now => {
        const predicate = pg ? "data::jsonb->>'status' IN ('Scheduled','Running') AND (data::jsonb->>'at')::bigint<=?" : "json_extract(data,'$.status') IN ('Scheduled','Running') AND json_extract(data,'$.at')<=?"
        return (await query('SELECT data FROM interviews WHERE ' + predicate, [now], true)).map(r => JSON.parse(r.data))
    }
    // Only the process holding the original snapshot may advance the interview.
    const update = (before, next, client = db) => query('UPDATE interviews SET data=? WHERE org=? AND id=? AND data=?', [JSON.stringify(next), before.org, before.id, JSON.stringify(before)], false, client)
    async function complete(before, next) {
        if (!pg) {
            db.exec('BEGIN IMMEDIATE')
            try {
                const changed = db.prepare('UPDATE interviews SET data=? WHERE org=? AND id=? AND data=?').run(JSON.stringify(next), before.org, before.id, JSON.stringify(before)).changes
                if (changed) db.prepare('INSERT INTO events VALUES(?)').run(before.id)
                db.exec('COMMIT')
                return changed
            } catch (e) { db.exec('ROLLBACK'); throw e }
        }
        const client = await db.connect()
        try {
            await client.query('BEGIN')
            const changed = await update(before, next, client)
            if (changed) await client.query('INSERT INTO events VALUES($1)', [before.id])
            await client.query('COMMIT')
            return changed
        } catch (e) { await client.query('ROLLBACK'); throw e }
        finally { client.release() }
    }
    return { db, getUser, addUser, insert, list, find, due, update, complete, pg }
}
