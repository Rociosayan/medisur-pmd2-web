import fs from 'node:fs'
const c=JSON.parse(fs.readFileSync('../neon-credentials.json','utf8'))
const a=JSON.parse(fs.readFileSync('../demo-accounts.json','utf8'))
for(const role of ['vendedor','cajero','auditor','data_owner','administrador']){
 const login=await fetch(c.services.auth.base_url+'/sign-in/email',{method:'POST',headers:{Origin:'http://localhost:5173','Content-Type':'application/json'},body:JSON.stringify({email:a[role].email,password:a[role].password})})
 const j=await login.json(); if(!login.ok) throw Error(role+': '+j.message)
 const cookie=login.headers.getSetCookie().map(x=>x.split(';')[0]).join('; ')
 const t=await fetch(c.services.auth.base_url+'/token',{headers:{Origin:'http://localhost:5173',Cookie:cookie}})
 const {token}=await t.json()
 const headers={Authorization:`Bearer ${token}`,Origin:'http://localhost:5173'}
 for(const table of ['profiles','products','metadata_catalog']){
  const r=await fetch(c.services.data_api.url+`/${table}?select=*&limit=2`,{headers})
  const x=await r.json(); console.log(role,table,r.status,Array.isArray(x)?x.length:x.message)
 }
}
