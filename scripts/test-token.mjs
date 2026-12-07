import fs from 'node:fs'
const c=JSON.parse(fs.readFileSync('../neon-credentials.json','utf8'))
const a=JSON.parse(fs.readFileSync('../demo-accounts.json','utf8')).vendedor
const base=c.services.auth.base_url
const h={'Origin':'http://localhost:5173','Content-Type':'application/json'}
const r=await fetch(base+'/sign-in/email',{method:'POST',headers:h,body:JSON.stringify({email:a.email,password:a.password})})
const cookie=r.headers.getSetCookie().map(x=>x.split(';')[0]).join('; ')
const q=await fetch(base+'/token',{method:'GET',headers:{Origin:'http://localhost:5173',Cookie:cookie}})
const j=await q.json()
console.log(q.status,Object.keys(j),j.message,typeof j.token==='string'?j.token.split('.').length:null)
