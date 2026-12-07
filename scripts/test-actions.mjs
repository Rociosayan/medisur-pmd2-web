import fs from 'node:fs'
const c=JSON.parse(fs.readFileSync('../neon-credentials.json','utf8'))
const a=JSON.parse(fs.readFileSync('../demo-accounts.json','utf8'))
async function token(role){const x=await fetch(c.services.auth.base_url+'/sign-in/email',{method:'POST',headers:{Origin:'http://localhost:5173','Content-Type':'application/json'},body:JSON.stringify({email:a[role].email,password:a[role].password})});const cookie=x.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ');const y=await fetch(c.services.auth.base_url+'/token',{headers:{Origin:'http://localhost:5173',Cookie:cookie}});return (await y.json()).token}
async function rpc(role,name,body){const t=await token(role);const r=await fetch(c.services.data_api.url+'/rpc/'+name,{method:'POST',headers:{Origin:'http://localhost:5173',Authorization:`Bearer ${t}`,'Content-Type':'application/json'},body:JSON.stringify(body)});return [r.status,await r.json()]}
console.log('cashier create',await rpc('cajero','create_sale',{p_customer_id:1,p_product_id:1,p_quantity:1}))
console.log('seller create',await rpc('vendedor','create_sale',{p_customer_id:1,p_product_id:1,p_quantity:2}))
console.log('seller settle',await rpc('vendedor','settle_sale',{p_sale_id:1,p_method:'Efectivo'}))
console.log('cashier settle',await rpc('cajero','settle_sale',{p_sale_id:1,p_method:'Efectivo'}))
