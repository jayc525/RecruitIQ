export function extract(text){
 const lines=text.split(/[\r\n]+/).map(s=>s.trim()).filter(Boolean)
 const skills=[...new Set(text.match(/\b(?:JavaScript|React(?:\.js)?|Node\.?js|Express|Kafka|Redis|SQL|PostgreSQL|MongoDB|Python|Java|Docker|AWS|Figma|TypeScript|REST|GraphQL|Go|Rust|Kubernetes|Next\.js|Tailwind|HTML|CSS)\b/gi)||[])]
 return {name:lines[0]?.match(/^[\p{L} .'-]{2,70}$/u)?.[0]||'',skills:skills.join(', ')}
}
