import fs from 'node:fs'
const c=JSON.parse(fs.readFileSync('../neon-credentials.json','utf8'))
const a=JSON.parse(fs.readFileSync('../demo-accounts.json','utf8')).vendedor
const base=c.services.auth.base_url
const headers={'Origin':'http://localhost:5173','Content-Type':'application/json'}
const r=await fetch(base+'/sign-in/email',{method:'POST',headers,body:JSON.stringify(a)})
const j=await r.json()
console.log('signin',r.status,Object.keys(j),'cookie names',r.headers.getSetCookie().map(x=>x.split('=')[0]))
const cookies=r.headers.getSetCookie().map(x=>x.split(';')[0]).join('; ')
const q=await fetch(base+'/get-session',{headers:{Origin:'http://localhost:5173',Cookie:cookies}})
const k=await q.json()
console.log('session',q.status,Object.keys(k??{}),Boolean(k?.user?.id))
