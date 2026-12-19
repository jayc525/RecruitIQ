import {Intake,ImportResult} from './components/Intake.jsx'
import React,{useEffect,useState} from 'react'
import {preview} from '../shared/callkaro.js'
const states=['All interviews','Ready','Scheduled','Running','Completed','Submitted']
const paths={
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6',
 Interviews:'M5 4h14v13H9l-4 4z M9 9h6 M9 13h3',
 Schedule:'M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4',
 Review:'M6 3h12v18H6z M9 12l2 2 4-5',
 plus:'M12 5v14 M5 12h14', arrow:'M9 6l6 6-6 6',sort:'M7 4v16l-4-4 M17 20V4l4 4',
 sound:'M3 11v2 M7 7v10 M11 3v18 M15 8v8 M19 10v4',
 down:'M6 9l6 6 6-6'
}
function Icon({i}){return <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={paths[i]}/></svg>}
function Brand(){return <h2><svg width="33" height="32" viewBox="0 0 32 32" fill="currentColor"><path d="M0 26 9 5h7L7 26zm10 0L19 5h7l-9 21zm10 0 6-14h6l-6 14z"/></svg>RecruitIQ</h2>}
async function api(path,body){
 const r=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 if(!r.ok)throw Error(await r.text())
 return r.json()
}
const date=t=>t?new Date(t).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'Unscheduled'
export default function App({initialData=null}){
 const [data,set]=useState(initialData),[filter,select]=useState(0),[search,find]=useState(''),[panel,open]=useState(''),[err,error]=useState(''),[register,toggle]=useState(false)
 const [view,page]=useState('Interviews'),[role,setRole]=useState(''),[sort,order]=useState(''),[menu,expand]=useState(false)
 const reload=()=>api('data').then(set)
 useEffect(()=>{reload().catch(()=>set(false))},[])
 useEffect(()=>{if(!data)return
 const source=new EventSource('/api/events')
 source.onmessage=()=>reload().catch(()=>set(false))
 return ()=>source.close()
 },[data?.user?.email])
 async function act(path,body,next=''){
 try{error('');const r=await api(path,body);await reload();open(next==='detail'?r.id:next)}
 catch(e){error(e.message)}
 }
 const form=fn=>e=>{e.preventDefault();fn(Object.fromEntries(new FormData(e.currentTarget)))}
 if(data===null)return <section className="login"><Brand/> Loading workspace…</section>
 if(!data)return <section className="login"><div className="intro"><Brand/><div>Voice interviews<span>for hiring teams.</span></div></div><form onSubmit={form(v=>act('session',{...v,action:register?'register':'login'}))}><h1>{register?'Create workspace':'Welcome back'}</h1><input required name="email" type="email" placeholder="Work email"/><input required minLength="8" name="password" type="password" placeholder="Password · 8+ characters"/><button className="primary">{register?'Create workspace':'Sign in'}</button><button type="button" onClick={()=>toggle(!register)}>{register?'Back to sign in':'Create workspace'}</button><hr/><button type="button" className="demo" onClick={()=>act('session',{action:'demo'})}>Explore demo workspace →</button><em>{err}</em></form></section>
 const {items,user}=data,admin=user.role==='admin',demo=user.org==='demo'
 const roles=[...new Set(items.map(x=>x.role))].sort()
 const matches=items.filter(x=>(!role||x.role===role)&&(x.name+' '+x.role+' '+x.skills).toLowerCase().includes(search.trim().toLowerCase()))
 const count=i=>matches.filter(x=>!i||x.status===states[i]).length
 const shown=matches.filter(x=>!filter||x.status===states[filter])
 if(sort==='name')shown.sort((a,b)=>a.name.localeCompare(b.name))
 if(sort==='time'||(!sort&&view==='Schedule'))shown.sort((a,b)=>(a.at??Infinity)-(b.at??Infinity))
 if(sort==='recent'||(!sort&&view==='Review'))shown.sort((a,b)=>b.at-a.at)
 function go(v){page(v);select(v==='Schedule'?2:v==='Review'?4:0);find('');setRole('');order('');expand(false)}
 const c=items.find(x=>x.id===panel)
 const change=(action,body={})=>act('interviews/'+c.id,{action,...body},action==='review'?'':c.id)
 const show=id=>{error('');open(id)}
 return <div onClick={()=>expand(false)}>
 <header><nav><Brand/><div className="tabs">{['Interviews','Schedule','Review'].map(v=><button key={v} className={view===v?'active':''} onClick={()=>go(v)}><Icon i={v}/>{v}</button>)}</div>
 <div className="account"><span className="sim"><Icon i="sound"/>{data.testNumber?'Test calling enabled':'Simulation mode'}</span><button aria-label="Workspace menu" aria-expanded={menu} onClick={e=>{e.stopPropagation();expand(!menu)}}><b>{demo?'DW':user.email.slice(0,2).toUpperCase()}</b><Icon i="down"/></button>
 {menu&&<div className="popup"><strong>{demo?'Demo workspace':user.email}</strong>{admin&&!demo&&<button onClick={()=>show('team')}>Add reviewer</button>}<button onClick={async()=>{await api('logout',{});location.reload()}}>Sign out</button></div>}</div></nav></header>
 <main>
 <div className="bar title"><div><small>{demo?'Demo workspace':'Hiring workspace'}　 /　 {view}</small><h1>{view==='Interviews'?'Voice interviews':view==='Schedule'?'Upcoming interviews':'Interview review'}</h1></div>
 {admin&&<button className="primary" onClick={()=>show('new')}><Icon i="plus"/>New interview</button>}</div>
 {view==='Interviews'&&<div className="filters">{states.map((v,i)=><button key={v} onClick={()=>select(i)} className={filter===i?'current':''}>{v}<span>{count(i)}</span></button>)}</div>}
 <div className="bar tools"><div className="search"><Icon i="search"/><input aria-label="Search interviews" placeholder="Search candidates, roles or skills" value={search} onChange={e=>find(e.target.value)}/></div>
 <select aria-label="Position" value={role} onChange={e=>setRole(e.target.value)}><option value="">All positions</option>{roles.map(r=><option key={r}>{r}</option>)}</select>
 <div className="sort"><Icon i="sort"/><select aria-label="Sort interviews" value={sort} onChange={e=>order(e.target.value)}><option value="">{view==='Schedule'?'Earliest first':view==='Review'?'Latest first':'Sort by'}</option><option value="name">Name A–Z</option><option value="time">Time ↑</option><option value="recent">Time ↓</option></select></div></div>
 <section className="list">
 <div className="row head"><span>Candidate</span><span>Position</span><span>Interview time</span><span>Status</span><span>Review</span></div>
 {shown.map(x=><button key={x.id} className="row" onClick={()=>show(x.id)}><strong><b style={{background:['#f8decb','#d5e8dd','#e8e1f3','#e3eacb','#dae6f6'][x.name.charCodeAt(0)%5]}}>{x.name.split(/\s+/).map(w=>w[0]).join('').slice(0,2)}</b>{x.name}</strong><span>{x.role}</span><span>{x.at?date(x.at):'—'}</span><label className={x.status}>{x.status}</label><span>{x.transcript?(x.notes?'Reviewed':'View report'):'—'}</span><Icon i="arrow"/></button>)}
 {!shown.length&&<div className="empty"><h3>{items.length?'No matching interviews':'No interviews yet'}</h3><button onClick={()=>go('Interviews')}>Show all interviews</button></div>}</section>
 <footer>{shown.length} of {items.length} interviews <span>Times shown in {Intl.DateTimeFormat().resolvedOptions().timeZone}</span></footer></main>
 {panel&&<div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&show('')}><section className="drawer"><button className="close" onClick={()=>show('')}>✕</button>
 {panel==='new'?<form onSubmit={form(v=>{go('Interviews');act('interviews',v,'detail')})}><h1>New interview</h1><p>No phone call will be placed.</p>
 {!data.phase&&<p role="alert">Restart the server with node server.js to enable résumé imports.</p>}<Intake demo={demo||!data.phase}/></form>
 :panel==='team'?<form onSubmit={form(v=>act('team',v))}><h1>Add reviewer</h1><p>Reviewers can view interviews and save notes.</p><input required type="email" name="email" placeholder="Email"/><input required minLength="8" name="password" type="password" placeholder="Password"/><button className="primary">Create reviewer</button></form>
 :c&&<><small>{c.status==='Submitted'?'CHECK CALLKARO HISTORY':c.provider?'CALLKARO · IMPORTED':'SIMULATED INTERVIEW'}</small><h1>{c.name}</h1><p>{c.role} · {c.status}</p>
 {c.description&&<details><summary>Job requirements</summary><p>{c.description}</p></details>}
 {c.evidence?.length>0&&<details><summary>Résumé evidence · {c.evidence.length}</summary>{c.evidence.map(t=><p key={t}>{t}</p>)}</details>}
 {admin&&!demo&&data.phase===2&&['Ready','Submitted'].includes(c.status)&&<ImportResult c={c} act={act}/>}
 {data.testNumber&&c.status==='Ready'&&<button onClick={()=>{if(window.confirm('Place one real CallKaro call to '+data.testNumber+'? This sends the name, role and questions and consumes credits. Confirm permission and free eligibility first.'))act('test-call/'+c.id,{confirm:data.testNumber},c.id)}}>Call verified test number</button>}
 {c.transcript?<><h3>{c.provider?'Call review':'Sample review'}</h3><p className="demo">{c.report}</p>{admin&&!demo&&data.groq&&<button className="demo" onClick={()=>act('evaluate/'+c.id,{},c.id)}>Send transcript and role to Groq for analysis</button>}
 {c.findings?.map((f,i)=><section key={i}><h3>AI observation {i+1}</h3><blockquote>{f.quote}</blockquote><p>{f.observation}</p><p>{f.followUp}</p></section>)}
 <h3>{c.provider?'Imported transcript':'Simulated transcript'}</h3>{c.transcript.map(({q,a},i)=><div key={i}><strong>{i+1}. {q}</strong><p style={{whiteSpace:"pre-wrap"}}>{a}</p></div>)}<h3>Reviewer notes</h3><form onSubmit={form(v=>change('review',v))}><textarea name="notes" defaultValue={c.notes} maxLength="3000"/><button className="primary">Save notes</button><button type="button" onClick={()=>window.print()}>Print / Save PDF</button></form></>:c.status==='Submitted'?<p>Check CallKaro history before importing the result. No automatic retries.</p>:c.status==='Running'?<p>Simulating conversation… No call will be placed.</p>:<>
 {admin&&<><button className="primary" onClick={()=>change('run')}>▶　Run simulation now</button><form onSubmit={form(v=>change('schedule',{at:new Date(v.time).getTime()}))}><h3>{c.at?'Scheduled for '+date(c.at):'Schedule for later'}</h3><input type="datetime-local" name="time" required/><button className="demo">{c.at?'Reschedule':'Schedule simulation'}</button>{c.at&&<button type="button" onClick={()=>change('cancel')}>Cancel schedule</button>}</form></>}
 <h3>Interview questions</h3>{admin&&!demo&&data.groq&&c.status==='Ready'&&<button onClick={()=>act('generate',{id:c.id},c.id)}>Send role, requirements, skills and selected résumé excerpts to Groq to replace questions</button>}<form key={JSON.stringify(c.questions)} onSubmit={form(v=>change('edit',{questions:Object.values(v)}))}>{c.questions.map((q,i)=><textarea key={i} disabled={!admin} name={'q'+i} required defaultValue={q}/>)}{admin&&<button className="demo">Save questions</button>}</form></>}
 <details><summary>CallKaro request preview · offline</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(preview(c),null,2)}</pre></details></>}
 <em>{err}</em></section></div>}</div>
}
