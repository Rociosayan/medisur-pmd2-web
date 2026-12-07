import fs from 'node:fs'
import crypto from 'node:crypto'
const c=JSON.parse(fs.readFileSync('../neon-credentials.json','utf8'))
const file='../demo-accounts.json'
const accounts=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{}
const roles={vendedor:'Vendedor MediSur',cajero:'Cajero MediSur',auditor:'Auditor MediSur',data_owner:'Data owner MediSur',administrador:'Administrador MediSur'}
const base=c.services.auth.base_url
const headers={'Origin':'http://localhost:5173','Content-Type':'application/json'}
for(const [role,name] of Object.entries(roles)){
 if(!accounts[role]) accounts[role]={email:`${role}@medisur.example.com`,password:crypto.randomBytes(18).toString('base64url')}
 fs.writeFileSync(file,JSON.stringify(accounts,null,2))
 const a=accounts[role]
 if(!a.id){
  const r=await fetch(base+'/sign-up/email',{method:'POST',headers,body:JSON.stringify({email:a.email,password:a.password,name})})
  const j=await r.json()
  if(!r.ok && !String(j?.message).includes('already exists')) throw Error(`${role}: ${r.status} ${j?.message}`)
  a.id=j.user?.id
 }
 if(!a.id){
  const r=await fetch(base+'/sign-in/email',{method:'POST',headers,body:JSON.stringify(a)})
  const j=await r.json()
  if(!r.ok) throw Error(`${role} sign-in: ${r.status} ${j?.message}`)
  a.id=j.user?.id
 }
 fs.writeFileSync(file,JSON.stringify(accounts,null,2))
 console.log(role,Boolean(a.id))
}
