const tokens = text => new Set(text.toLowerCase().match(/[a-z0-9][a-z0-9+#.-]*/g)?.map(t => t.replace(/\.$/, '')).filter(t => t.length > 1 && !['and', 'for', 'with', 'the', 'from', 'using', 'role', 'experience'].includes(t)) || [])
export { extract } from '../../shared/extract.js'
export function passages(text) {
    return [...new Set(text.split(/[\n\r]+|(?<=\.)\s+/).map(s => s.trim()).filter(s => s.length > 12 && !/@|\d[\d ()+-]{8,}\d/.test(s)).flatMap(s => s.match(/.{1,350}/gu) || []))].slice(0, 80)
}
export function retrieve(text, query) {
    const keys = tokens(query)
    return passages(text).map(line => {
        const words = tokens(line)
        const hits = [...keys].filter(k => words.has(k)).length
        return { line, score: hits / Math.sqrt(words.size || 1) }
    }).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 3).map(x => x.line)
}
let pipeline
export async function modelRuntime() {
    const runtime = await import('@huggingface/transformers')
    if (process.env.MODEL_CACHE_DIR) runtime.env.cacheDir = process.env.MODEL_CACHE_DIR
    return runtime
}
export async function semantic(db, text, query) {
    const chunks = passages(text)
    if (!chunks.length) return []
    pipeline ??= modelRuntime().then(m => m.pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
        dtype: 'fp32',
        local_files_only: process.env.MODEL_OFFLINE === '1'
    })).catch(error => {
        pipeline = undefined
        throw error
    })
    const vectors = (await (await pipeline)([query, ...chunks], { pooling: 'mean', normalize: true })).tolist()
    const target = JSON.stringify(vectors.shift())
    const result = await db.query('SELECT passage FROM unnest($1::text[], $2::text[]) AS r(passage,embedding) ORDER BY embedding::vector <=> $3::vector LIMIT 3', [chunks, vectors.map(v => JSON.stringify(v)), target])
    return result.rows.map(r => r.passage)
}
export async function parseFile(buffer, kind) {
    if (!buffer?.length) throw Error('Empty file')
    let text
    if (kind === 'pdf' && buffer.subarray(0, 5).toString() === '%PDF-') {
        const { PDFParse } = await import('pdf-parse')
        const parser = new PDFParse({ data: buffer })
        try { text = (await parser.getText()).text } finally { await parser.destroy() }
    } else if (kind === 'docx' && buffer.subarray(0, 2).toString() === 'PK') {
        text = (await (await import('mammoth')).default.extractRawText({ buffer })).value
    } else throw Error('Unknown file')
    return text.trim().slice(0, 12000)
}
