import React,{useState} from 'react'
import {extract} from '../../shared/extract.js'
export function Intake({demo}){
 const [text,setText]=useState(''),[name,setName]=useState(''),[skills,setSkills]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
 function fill(value){
  const parsed=extract(value)
  if(parsed.name)setName(parsed.name)
  if(parsed.skills)setSkills(parsed.skills.slice(0,200))
  setMessage('Check the suggested name and skills before saving.')
 }
 async function load(e){
  const file=e.target.files[0]
  if(!file)return
  setBusy(true)
  try{
   if(file.size>2097152)throw Error('Choose a file under 2 MB.')
   const kind=file.name.split('.').pop().toLowerCase()
   let value
   if(kind==='txt')value=await file.text()
   else{
    const r=await fetch('/api/resume?kind='+encodeURIComponent(kind),{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file})
    if(!r.ok)throw Error(await r.text())
    value=(await r.json()).text
   }
   value=value.slice(0,12000)
   setText(value);fill(value)
  }catch(err){setMessage(err.message)}
  finally{setBusy(false)}
 }
 return <>
 {demo?<p>Use fictional data here. Create a private workspace to import résumés.</p>:<>
 <h3>Résumé · optional</h3>
 <input type="file" aria-label="Upload résumé" accept=".txt,.pdf,.docx" onChange={load}/>
 <textarea aria-label="Résumé text" name="resume" value={text} onChange={e=>setText(e.target.value)} maxLength={12000} placeholder="Or paste résumé text · up to 12,000 characters"/>
 <button type="button" disabled={!text||busy} className="demo" onClick={()=>fill(text)}>Extract name and skills</button>
 <small role="status">{busy?'Reading document…':message}</small>
 <p>Up to three relevant excerpts are saved with the interview. Remove private details first.</p></>}
 Candidate name<input aria-label="Candidate name" name="name" value={name} onChange={e=>setName(e.target.value)} required placeholder="Priya Jain"/>
 Position<input aria-label="Position" name="role" required placeholder="Backend Engineer"/>
 Project or skills<textarea aria-label="Project or skills" name="skills" value={skills} onChange={e=>setSkills(e.target.value)} maxLength={200} required placeholder="Redis caching in a ride booking app"/>
 {!demo&&<>Job requirements<textarea aria-label="Job requirements" name="description" maxLength={1500} placeholder="Optional keywords for finding relevant résumé excerpts"/></>}
 <button disabled={busy} className="primary">Create interview →</button></>
}
export function ImportResult({c,act}){
 const [error,set]=useState('')
 return <details><summary>Import CallKaro result</summary>
 <p>Use a call_ended JSON payload with interview ID {c.id}. This will complete the interview using its transcript.</p>
 <form onSubmit={e=>{
 e.preventDefault()
 try{const event=JSON.parse(e.target.elements.payload.value);set('');act('results/'+c.id,{event},c.id)}
 catch{set('Enter valid JSON.')}
 }}><textarea name="payload" required placeholder="Paste CallKaro event JSON"/><em>{error}</em><button className="demo">Import transcript</button></form></details>
}
