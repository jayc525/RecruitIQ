import { pathToFileURL } from 'node:url'
import { create } from './backend/app.js'
export { create }
export { questions } from './backend/services/interviews.js'

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    try { process.loadEnvFile() } catch (error) { if (error.code !== 'ENOENT') throw error }
    const { app, tick } = await create()
    setInterval(() => tick().catch(e => console.error(e.message)), 1000)
    app.listen(4173, process.env.CONTAINER_MODE==='1'?'0.0.0.0':'127.0.0.1', () => console.log('RecruitIQ http://127.0.0.1:4173'))
}
