import test from 'node:test'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {buildSync} from 'esbuild'
import {createRequire} from 'node:module'
test('renders loading, signed-out and dashboard states',()=>{
 const js=buildSync({entryPoints:['ui.jsx'],platform:'node',packages:'external',bundle:true,write:false,format:'cjs'}).outputFiles[0].text
 const mod={exports:{}}
 new Function('module','require',js)(mod,createRequire(import.meta.url))
 const render=initialData=>renderToStaticMarkup(React.createElement(mod.exports.default,{initialData}))
 assert.match(render(null),/Loading workspace/)
 assert.match(render(false),/RecruitIQ/)
 assert.match(render(false),/Explore demo workspace/)
 assert.match(render({user:{email:'demo@hireflow.local',role:'admin',org:'demo'},items:[]}),/Voice interviews/)
})
import assert from 'node:assert/strict'
import {create} from './server.js'
import {preview,readCallEnded} from './callkaro.js'
test('offline CallKaro request and completion mapping',()=>{
 const {metadata}=preview({id:'abc',role:'Engineer',questions:['Explain caching']}).body
 assert.equal(metadata.question1,'Explain caching')
 assert.throws(()=>readCallEnded({}))
 const result=readCallEnded({event:'call_ended',data:{callSid:'sid',call_metadata:metadata,transcription:'hello'}})
 assert.equal(result.interviewId,'abc')
 assert.equal(result.transcript,'hello')
})
test('workspace boundaries, permissions and simulated interview lifecycle',async t=>{
 const {app,db,tick}=create(':memory:')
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
 await b('session',{action:'demo'})
 await a('team',{email:'v@example.org',password})
 await v('session',{email:'v@example.org',password})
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
 tick();tick()
 assert.equal((await v('data')).items[0].transcript.length,4)
 await v(path,{action:'review',notes:'check baseline'})
 assert.equal((await a('data')).items[0].notes,'check baseline')
 assert.equal(db.prepare('select count(*) n from events').get().n,1)
})



