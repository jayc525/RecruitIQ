import test from 'node:test'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'
test('renders loading, signed-out and dashboard states',()=>{
 const js=buildSync({entryPoints:['frontend/App.jsx'],platform:'node',packages:'external',bundle:true,write:false,format:'cjs'}).outputFiles[0].text
 const mod={exports:{}}
 new Function('module','require',js)(mod,createRequire(import.meta.url))
 const render=initialData=>renderToStaticMarkup(React.createElement(mod.exports.default,{initialData}))
 assert.match(render(null),/Loading workspace/)
 assert.match(render(false),/RecruitIQ/)
 assert.match(render(false),/Explore demo workspace/)
 assert.match(render({user:{email:'demo@hireflow.local',role:'admin',org:'demo'},items:[]}),/Voice interviews/)
})
import assert from 'node:assert/strict'
import {create} from '../backend/app.js'
import {extract,retrieve} from '../backend/services/resume.js'
import {evaluation} from '../backend/services/evaluation.js'
import {storage} from '../backend/db/storage.js'

test('extracts skills and retrieves role-specific excerpts without contact lines',()=>{
 const resume='Sam Rivera\nsam@redis.example.org\nBuilt Redis caching for dispatch\nDesigned a mobile landing page'
 assert.equal(extract(resume).name,'Sam Rivera')
 assert.match(extract(resume).skills,/Redis/i)
 assert.deepEqual(retrieve(resume,'Redis caching'),['Built Redis caching for dispatch'])
 assert.deepEqual(retrieve(resume,'Kubernetes'),[])
})
test('AI observations require an actual quote from the answers',async()=>{
 const c={role:'Engineer',transcript:[{a:'I used Redis'}]}
 const stub=quote=>async()=>({ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({findings:[{quote,observation:'Mentions caching',followUp:'What expired?'}]})}}]})})
 assert.equal((await evaluation(c,stub('used Redis')))[0].quote,'used Redis')
 await assert.rejects(evaluation(c,stub('Kafka')),/Unsupported/)
})
test('a due interview starts and completes on separate scheduler ticks',async t=>{
 const {db,tick}=await create(':memory:')
 t.after(()=>db.close())
 const id=db.prepare("SELECT id FROM interviews WHERE json_extract(data,'$.status')='Scheduled' LIMIT 1").get().id
 const expire=()=>db.prepare("UPDATE interviews SET data=json_set(data,'$.at',0) WHERE id=?").run(id)
 const current=()=>JSON.parse(db.prepare('SELECT data FROM interviews WHERE id=?').get(id).data)
 expire()
 await tick()
 assert.equal(current().status,'Running')
 expire()
 await tick()
 assert.equal(current().status,'Completed')
 assert.equal(current().transcript.length,4)
})
test('stale queue jobs cannot overwrite a rescheduled interview',async t=>{
 const repo=await storage(':memory:')
 t.after(()=>repo.db.close())
 const original={id:'i',org:'o',status:'Scheduled',at:1}
 await repo.insert(original)
 const later={...original,at:Date.now()+60000}
 assert.equal(await repo.update(original,later),1)
 assert.equal(await repo.update(original,{...original,status:'Running'}),0)
 assert.deepEqual(await repo.due(Date.now()),[])
})
import {preview,readCallEnded} from '../shared/callkaro.js'
test('offline CallKaro request and completion mapping',()=>{
 const {metadata}=preview({id:'abc',role:'Engineer',questions:['Explain caching']}).body
 assert.equal(metadata.question1,'Explain caching')
 assert.throws(()=>readCallEnded({}))
 const result=readCallEnded({event:'call_ended',data:{callSid:'sid',call_metadata:metadata,transcription:'hello'}})
 assert.equal(result.interviewId,'abc')
 assert.equal(result.transcript,'hello')
})
test('workspace boundaries, permissions and simulated interview lifecycle',async t=>{
 const {app,db,tick}=await create(':memory:')
 const server=app.listen(0,'127.0.0.1')
 await new Promise(resolve=>server.once("listening",resolve))
 t.after(()=>{server.close();db.close()})
 const client=()=>{
 let cookie=''
 return async(path,body,status=200)=>{
 const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{headers:{cookie,'content-type':'application/json'},method:body?'POST':'GET',body:body?JSON.stringify(body):undefined})
 cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie
 assert.equal(r.status,status,path)
 if(r.ok)return r.json()
 }}
 const a=client(),b=client(),v=client()
 for(const asset of ['/','/app.js','/style.css']){
 const r=await fetch('http://127.0.0.1:'+server.address().port+asset)
 assert.equal(r.status,200)
 assert.ok((await r.text()).length>150)
 }
 await a('data',null,401)
 const password='local-pass'
 await a('session',{action:'register',email:'a@example.org',password})
 await a('interviews',{name:'Lee',role:'Backend',skills:'Redis',resume:'Lee\nBuilt Redis caching for dispatch'})
 const imported=(await a('data')).items[0]
 assert.match(imported.questions[0],/Built Redis caching/)
 const event={event:'call_ended',data:{callSid:'call1',transcription:'Used Redis',call_metadata:{interview_id:imported.id}}}
 const target='results/'+imported.id
 await a('hooks/callkaro',event,403)
 await a(target,{event:{}},422)
 await a(target,{event})
 assert.equal((await a(target,{event})).duplicate,true)
 assert.equal((await a('data')).items[0].transcript[0].a,'Used Redis')
 await b('session',{action:'demo'})
 await b(target,{event},403)
 await b('interviews',{name:'Lee',role:'Backend',skills:'Redis',resume:'private'},403)
 await a('team',{email:'v@example.org',password})
 await v('session',{email:'v@example.org',password})
 await v(target,{event},403)
 const fields={name:'Alex',role:'Engineer',skills:'SQL'}
 const c=await a('interviews',fields)
 const path='interviews/'+c.id
 await b(path,{action:'run'},404)
 await v('interviews',fields,403)
 await a(path,{action:'schedule',at:0},400)
 await a(path,{action:'schedule',at:Date.now()+50000})
 await a(path,{action:'cancel'})
 await a(path,{action:'run'})
 await a(path,{action:'run'},409)
 db.exec("UPDATE interviews SET data=json_set(data,'$.at',0) WHERE org!='demo'")
 await tick();await tick()
 assert.equal((await v('data')).items[0].transcript.length,4)
 await v(path,{action:'review',notes:'check baseline'})
 assert.equal((await a('data')).items[0].notes,'check baseline')
 assert.equal(db.prepare('select count(*) n from events').get().n,2)
})



import {dial} from '../backend/providers/callkaro.js'
test('outbound calls default off and only use a configured test destination',async()=>{
 const c={org:'one',status:'Ready',name:'Sam',id:'i',role:'QA',questions:['Testing?'],phone:'ignored'}
 const env={CALLKARO_ORG:'one',CALLKARO_TEST_ENABLED:'1',CALLKARO_AGENT_ID:'agent',CALLKARO_API_KEY:'dummy',CALLKARO_TEST_NUMBER:'+12025550100',CALLKARO_CREDIT_ONLY_CONFIRMED:'1'}
 let sent=0
 const mock=async(url,options)=>{
  sent++
  assert.equal(JSON.parse(options.body).to_number,env.CALLKARO_TEST_NUMBER)
  return {ok:true}
 }
 await assert.rejects(dial(c,{},mock))
 await assert.rejects(dial({...c,org:'demo'},env,mock))
 await assert.rejects(dial({...c,status:'Submitted'},env,mock))
 await dial(c,env,mock)
 assert.equal(sent,1)
})

import {checkRag} from '../scripts/check-rag.js'
test('private interview retrieves evidence, sends job requirements and saves generated questions', async t=>{
 const old={key:process.env.GROQ_API_KEY,model:process.env.GROQ_MODEL}
 process.env.GROQ_API_KEY='test'
 process.env.GROQ_MODEL='test'
 t.after(()=>{
  for(const [k,v] of [['GROQ_API_KEY',old.key],['GROQ_MODEL',old.model]]){
   if(v===undefined)delete process.env[k]
   else process.env[k]=v
  }
 })
 let input
 const fake=async(url,options)=>{
  input=JSON.parse(JSON.parse(options.body).messages[1].content)
  const questions=['How did you index PostgreSQL?','How did you verify the query plan?','How did you prevent duplicate orders?','How did you invalidate Redis?']
  return Response.json({choices:[{message:{content:JSON.stringify({questions})}}]})
 }
 const {app,db}=await create(':memory:',null,fake)
 const server=app.listen(0,'127.0.0.1')
 await new Promise(resolve=>server.once('listening',resolve))
 t.after(()=>{server.close();db.close()})
 const record=await checkRag('http://127.0.0.1:'+server.address().port,{
  email:'rag@example.invalid',
  read:id=>JSON.parse(db.prepare('SELECT data FROM interviews WHERE id=?').get(id).data)
 },()=>{})
 assert.deepEqual(input.resumeEvidence,record.evidence)
 assert.equal(input.jobRequirements,record.description)
 assert.ok(!JSON.stringify(input).includes('basketball'))
 assert.ok(!('name' in input))
})
