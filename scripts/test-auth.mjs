import { createClient } from '@neon/neon-js/supabase'
import fs from 'node:fs'
import crypto from 'node:crypto'
const c=JSON.parse(fs.readFileSync('../neon-credentials.json','utf8'))
const originalFetch=globalThis.fetch
globalThis.fetch=(url,options={})=>{const headers=new Headers(options.headers);headers.set('Origin','http://localhost:5173');return originalFetch(url,{...options,headers}).then(r=>{console.log('http',new URL(url).pathname,r.status);return r})}
const db=createClient({auth:{url:c.services.auth.base_url},dataApi:{url:c.services.data_api.url}})
const path='../demo-accounts.json'
const accounts=fs.existsSync(path)?JSON.parse(fs.readFileSync(path,'utf8')):{}
const role='vendedor'
if(!accounts[role]) accounts[role]={email:'vendedor@medisur.example.com',password:crypto.randomBytes(18).toString('base64url')}
fs.writeFileSync(path,JSON.stringify(accounts,null,2))
const x=await db.auth.signUp({email:accounts[role].email,password:accounts[role].password,options:{data:{name:'Vendedor MediSur'}}})
console.log('signup',x.error?.message??'ok', x.data?.user?.id??null, Boolean(x.data?.session))
const y=await db.auth.signInWithPassword(accounts[role])
console.log('signin',y.error?.message??'ok',y.data?.user?.id??null,Boolean(y.data?.session))
