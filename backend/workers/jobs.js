export async function startJobs(store,advance){
 const url=process.env.REDIS_URL
 let queue,worker
 if(url){
  const {Queue,Worker}=await import('bullmq')
  const endpoint=new URL(url)
  const connection={host:endpoint.hostname,port:Number(endpoint.port||6379),password:decodeURIComponent(endpoint.password)||undefined,username:decodeURIComponent(endpoint.username)||undefined,...(endpoint.protocol==='rediss:'?{tls:{}}:{})}
  queue=new Queue('recruitiq',{connection})
  worker=new Worker('recruitiq',async job=>{
   const {org,id}=job.data
   const c=await store.find(org,id)
   if(c&&c.at<=Date.now())await advance(c)
  },{connection,concurrency:4})
  for(const service of [queue,worker])service.on('error',e=>console.error('Queue:',e.message))
 }
 let busy=false
 async function tick(){
  if(busy)return
  busy=true
  try{
   for(const c of await store.due(Date.now())){
    if(queue)await queue.add('advance',{org:c.org,id:c.id},{jobId:[c.id,c.status,c.at].join('-'),attempts:3,backoff:{type:'exponential',delay:2000},removeOnComplete:true,removeOnFail:100})
    else await advance(c)
   }
  }finally{busy=false}
 }
 return tick
}
