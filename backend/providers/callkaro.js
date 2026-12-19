import {preview} from '../../shared/callkaro.js'

export function enabled(org,env=process.env){
 return org!=='demo'&&org===env.CALLKARO_ORG&&env.CALLKARO_TEST_ENABLED==='1'&&
 env.CALLKARO_CREDIT_ONLY_CONFIRMED==='1'&&!!env.CALLKARO_AGENT_ID&&!!env.CALLKARO_API_KEY&&
 /^\+[1-9]\d{7,14}$/.test(env.CALLKARO_TEST_NUMBER||'')
}

export async function dial(c,env=process.env,request=fetch){
 if(!enabled(c.org,env)||c.status!=='Ready')throw Error('Test calls disabled')
 const {url,body}=preview(c)
 body.to_number=env.CALLKARO_TEST_NUMBER
 body.agent_id=env.CALLKARO_AGENT_ID
 body.metadata.name=c.name
 const response=await request(url,{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
  headers:{'Content-Type':'application/json','X-API-KEY':env.CALLKARO_API_KEY},
  body:JSON.stringify(body)
 })
 if(!response.ok)throw Error('Check provider history')
}
