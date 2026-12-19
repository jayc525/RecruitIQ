import {readCallEnded} from '../../shared/callkaro.js'
export function mapResult(event){
 const result=readCallEnded(event)
 const raw=result.transcript
 if(typeof result.providerId!=='string'||typeof result.interviewId!=='string'||!result.providerId.trim())throw Error('Missing identifiers')
 const text=Array.isArray(raw)?raw.map(m=>[m.role||m.speaker,m.content||m.text].filter(Boolean).join(': ')).join('\n'):raw
 if(typeof text!=='string'||!text.trim()||text.length>40000)throw Error('Missing or oversized transcript')
 return {provider:'CallKaro',callId:result.providerId,transcript:[{q:'Call transcript',a:text.trim()}],report:'Imported transcript. Check technical terms and speaker attribution before reviewing.',reason:typeof result.reason==='string'?result.reason:''}
}
