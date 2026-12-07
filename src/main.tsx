import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createClient } from '@neon/neon-js/supabase'
import { Activity, ArrowRight, BookOpen, CheckCircle2, ClipboardList, CreditCard, Database, FileClock, LayoutDashboard, LogOut, Package, Plus, Search, ShieldCheck, ShoppingBag, Users } from 'lucide-react'
import demoData from './demo-data.json'
import './style.css'

const authUrl = import.meta.env.VITE_NEON_AUTH_URL as string | undefined
const dataApiUrl = import.meta.env.VITE_NEON_DATA_API_URL as string | undefined
const db = authUrl && dataApiUrl ? createClient({ auth: { url: authUrl }, dataApi: { url: dataApiUrl } }) : null
type Session = NonNullable<Awaited<ReturnType<NonNullable<typeof db>['auth']['getSession']>>['data']['session']>
type Role = 'vendedor' | 'cajero' | 'auditor' | 'data_owner' | 'administrador'
type Profile = { id: string; name: string; role: Role }
type Product = { id: number; code: string; name: string; category: string; price: number; active: boolean }
type Customer = { id: number; code: string; name: string; district: string }
type Sale = { id: number; code: string; customer_id: number; total: number; status: string; created_at: string }
type Audit = { id: number; action: string; outcome: string; actor_role: string; created_at: string }
type Item = { id: string; label: string; icon: React.ComponentType<{ size?: number; strokeWidth?: number }>; roles: Role[]; tag: string }

const all: Role[] = ['vendedor', 'cajero', 'auditor', 'data_owner', 'administrador']
const roleNames: Record<Role, string> = { vendedor: 'Vendedor', cajero: 'Cajero', auditor: 'Auditor', data_owner: 'Data owner', administrador: 'Administrador' }
const roleIntro: Record<Role, string> = { vendedor: 'Soy el vendedor', cajero: 'Soy el cajero', auditor: 'Soy el auditor', data_owner: 'Soy el responsable de datos', administrador: 'Soy el administrador' }
const roleErrand: Record<Role, string> = { vendedor: 'Atiendo y registro las ventas', cajero: 'Cobro las ventas pendientes', auditor: 'Reviso la bitácora y los indicadores', data_owner: 'Respondo por los datos y su calidad', administrador: 'Administro todo el sistema' }
const nav: Item[] = [
  { id: 'resumen', label: 'Resumen', icon: LayoutDashboard, roles: all, tag: 'Indicadores' },
  { id: 'catalogo', label: 'Catálogo', icon: Package, roles: all, tag: 'Productos' },
  { id: 'clientes', label: 'Clientes', icon: Users, roles: ['vendedor', 'cajero', 'auditor', 'data_owner', 'administrador'], tag: 'Directorio' },
  { id: 'ventas', label: 'Ventas', icon: ShoppingBag, roles: ['vendedor', 'cajero', 'auditor', 'data_owner', 'administrador'], tag: 'Mostrador' },
  { id: 'cobros', label: 'Cobros', icon: CreditCard, roles: ['cajero', 'auditor', 'data_owner', 'administrador'], tag: 'Caja' },
  { id: 'metadatos', label: 'Catálogo de datos', icon: Database, roles: ['auditor', 'data_owner', 'administrador'], tag: 'Metadatos' },
  { id: 'calidad', label: 'Calidad y ETL', icon: Activity, roles: ['auditor', 'data_owner', 'administrador'], tag: 'Procesos' },
  { id: 'gobierno', label: 'Gobierno', icon: ShieldCheck, roles: ['auditor', 'data_owner', 'administrador'], tag: 'Accesos' },
  { id: 'auditoria', label: 'Auditoría', icon: FileClock, roles: ['auditor', 'data_owner', 'administrador'], tag: 'Bitácora' },
  { id: 'ruta', label: 'Ciclo del dato', icon: BookOpen, roles: all, tag: 'Visión general' },
]
const stages = [
  ['01', 'Registrar y operar', 'Catálogo, ventas y cobros con transacciones que se pueden auditar.'],
  ['02', 'Migrar con ETL', 'Datos de origen, transformaciones verificables y carga al destino.'],
  ['03', 'Describir el dato', 'Diccionario, sensibilidad, reglas y trazabilidad del origen.'],
  ['04', 'Diseñar la arquitectura', 'De la fuente al servicio, y del servicio a los reportes.'],
  ['05', 'Medir la calidad', 'Completitud, unicidad, consistencia, exactitud y oportunidad.'],
  ['06', 'Gobernar los accesos', 'Cuentas, permisos por rol y un responsable por cada dato.'],
  ['07', 'Auditar y mejorar', 'Bitácora, indicadores, checklist y plan de mejora continua.'],
]
const money = (n: number) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(n)

const privileged: Role[] = ['auditor', 'data_owner', 'administrador']
const demoNow = () => new Date().toISOString()
const demoSeedSales = (): Sale[] => [
  { id: 1, code: 'V-DEMO-001', customer_id: 1, total: 24, status: 'Pagada', created_at: demoNow() },
  { id: 2, code: 'V-DEMO-002', customer_id: 2, total: 16, status: 'Pendiente', created_at: demoNow() },
]
const demoSeedAudits = (): Audit[] => [
  { id: 3, action: 'Lectura del catálogo de datos', outcome: 'Denegado', actor_role: 'vendedor', created_at: demoNow() },
  { id: 2, action: 'Cobro de la venta V-DEMO-001', outcome: 'Permitido', actor_role: 'cajero', created_at: demoNow() },
  { id: 1, action: 'Registro de la venta V-DEMO-001', outcome: 'Permitido', actor_role: 'vendedor', created_at: demoNow() },
]

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [section, setSection] = useState('resumen')
  const [products, setProducts] = useState<Product[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [sales, setSales] = useState<Sale[]>([])
  const [audits, setAudits] = useState<Audit[]>([])
  const [metadata, setMetadata] = useState<Record<string, string>[]>([])
  const [quality, setQuality] = useState<Record<string, string | number>[]>([])
  const [governance, setGovernance] = useState<Record<string, string>[]>([])
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')
  const [customerId, setCustomerId] = useState('')
  const [productId, setProductId] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [paySaleId, setPaySaleId] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('Efectivo')
  const [busy, setBusy] = useState(false)
  const [demoRole, setDemoRole] = useState<Role | null>(null)

  useEffect(() => {
    if (!db) { setLoading(false); return }
    db.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false) })
    const { data: listener } = db.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!db || !session) { setProfile(null); return }
    db.from('profiles').select('id,name,role').eq('id', session.user.id).single().then(({ data, error: e }) => {
      if (e || !data || !all.includes(data.role as Role)) { setError('Tu cuenta no tiene un rol asignado. Consulta al administrador.'); setProfile(null); return }
      setError(''); setProfile(data as Profile)
    })
  }, [session])

  function enterDemo(role: Role) {
    setError(''); setNotice(''); setSection('resumen')
    setSales(demoSeedSales()); setAudits(demoSeedAudits())
    setDemoRole(role)
    setProfile({ id: `demo-${role}`, name: `${roleNames[role]} MediSur`, role })
  }
  async function switchRole() {
    if (demoRole) { leaveDemo(); return }
    await db?.auth.signOut()
    setSession(null); setProfile(null)
    setSales([]); setAudits([]); setNotice(''); setEmail(''); setPassword(''); setSection('resumen')
  }
  function leaveDemo() {
    setDemoRole(null); setProfile(null); setSession(null)
    setSales([]); setAudits([]); setNotice(''); setEmail(''); setPassword('')
  }

  async function refresh() {
    if (!profile) return
    if (demoRole) {
      const open = privileged.includes(profile.role)
      setProducts(demoData.products as Product[])
      setCustomers(demoData.customers as Customer[])
      setMetadata(open ? (demoData.metadata as Record<string, string>[]) : [])
      setQuality(open ? (demoData.quality as Record<string, string | number>[]) : [])
      setGovernance(open ? (demoData.governance as Record<string, string>[]) : [])
      return
    }
    if (!db) return
    const [p, c, s, a, m, q, g] = await Promise.all([
      db.from('products').select('id,code,name,category,price,active').order('name'),
      db.from('customer_directory').select('id,code,name,district').order('id').limit(100),
      db.from('sales').select('id,code,customer_id,total,status,created_at').order('id', { ascending: false }).limit(100),
      db.from('audit_events').select('id,action,outcome,actor_role,created_at').order('id', { ascending: false }).limit(100),
      db.from('metadata_catalog').select('table_name,column_name,description,sensitivity,source').order('table_name'),
      db.from('quality_metrics').select('dimension,metric,value,target,owner').order('dimension'),
      db.from('governance_matrix').select('dataset,owner_role,steward_role,access_rule').order('dataset'),
    ])
    setProducts((p.data ?? []) as Product[]); setCustomers((c.data ?? []) as Customer[])
    setSales((s.data ?? []) as Sale[]); setAudits((a.data ?? []) as Audit[])
    setMetadata((m.data ?? []) as Record<string, string>[])
    setQuality((q.data ?? []) as Record<string, string | number>[])
    setGovernance((g.data ?? []) as Record<string, string>[])
  }
  useEffect(() => { void refresh() }, [profile])

  async function login(e: React.FormEvent) {
    e.preventDefault(); setError('')
    if (!db) return
    setBusy(true)
    const { error: authError } = await db.auth.signInWithPassword({ email, password })
    if (authError) { setBusy(false); setError('No se pudo ingresar. Revisa el correo y la contraseña de prueba.'); return }
    const { data: current } = await db.auth.getSession()
    setSession(current.session)
    setBusy(false)
    if (!current.session) setError('No se pudo abrir la sesión. Vuelve a intentarlo.')
  }
  async function sale(e: React.FormEvent) {
    e.preventDefault(); if (!profile) return
    if (demoRole) {
      const chosen = products.find(p => p.id === Number(productId))
      if (!chosen) return
      const id = sales.reduce((n, s) => Math.max(n, s.id), 0) + 1
      const code = `V-DEMO-${String(id).padStart(3, '0')}`
      const created = demoNow()
      setSales([{ id, code, customer_id: Number(customerId), total: Number(chosen.price) * Number(quantity), status: 'Pendiente', created_at: created }, ...sales])
      setAudits([{ id: audits.reduce((n, a) => Math.max(n, a.id), 0) + 1, action: `Registro de la venta ${code}`, outcome: 'Permitido', actor_role: profile.role, created_at: created }, ...audits])
      setNotice(`Venta ${code} registrada en el modo demostración. El cajero puede cobrarla.`)
      return
    }
    if (!db) return
    setBusy(true); setNotice('')
    const { data, error: actionError } = await db.rpc('create_sale', { p_customer_id: Number(customerId), p_product_id: Number(productId), p_quantity: Number(quantity) })
    const rejected = typeof data === 'string' && /^(DENEGADO|RECHAZADO):/.test(data)
    setBusy(false); setNotice(actionError ? `No se registró la venta: ${actionError.message}` : rejected ? data : `Venta ${data} registrada. El cajero puede cobrarla.`)
    if (!actionError) void refresh()
  }
  async function pay(e: React.FormEvent) {
    e.preventDefault(); if (!profile) return
    if (demoRole) {
      const target = sales.find(s => s.id === Number(paySaleId))
      if (!target) return
      const created = demoNow()
      setSales(sales.map(s => s.id === target.id ? { ...s, status: 'Pagada' } : s))
      setAudits([{ id: audits.reduce((n, a) => Math.max(n, a.id), 0) + 1, action: `Cobro de la venta ${target.code} · ${paymentMethod}`, outcome: 'Permitido', actor_role: profile.role, created_at: created }, ...audits])
      setNotice(`Cobro de ${target.code} registrado en el modo demostración.`)
      return
    }
    if (!db) return
    setBusy(true); setNotice('')
    const { data, error: actionError } = await db.rpc('settle_sale', { p_sale_id: Number(paySaleId), p_method: paymentMethod })
    const rejected = typeof data === 'string' && /^(DENEGADO|RECHAZADO):/.test(data)
    setBusy(false); setNotice(actionError ? `No se registró el cobro: ${actionError.message}` : rejected ? data : 'Cobro registrado con éxito.')
    if (!actionError) void refresh()
  }

  const allowed = useMemo(() => nav.filter(item => profile && item.roles.includes(profile.role)), [profile])
  const active = allowed.find(item => item.id === section) ?? allowed[0]
  const filtered = products.filter(p => `${p.name} ${p.category} ${p.code}`.toLowerCase().includes(search.toLowerCase()))
  const openSales = sales.filter(s => s.status === 'Pendiente')
  const revenue = sales.filter(s => s.status === 'Pagada').reduce((n, s) => n + Number(s.total), 0)

  if (loading) return <div className="loading">Preparando MediSur…</div>
  if (!db && !demoRole) return <div className="setup"><div className="brand large"><span className="brand-mark">✳</span><span>MediSur</span></div><h1>La aplicación está preparada.</h1><p>Falta conectar el proyecto Neon. Las variables de entorno de Vercel son <code>VITE_NEON_AUTH_URL</code> y <code>VITE_NEON_DATA_API_URL</code>.</p></div>
  if (!profile) return <main className="login-page"><div className="login-intro"><div className="brand"><span className="brand-mark">✳</span><span>MediSur</span></div><div><p className="intro-kicker">Sistema de gestión de farmacia</p><h1>Una farmacia.<br />Un sistema completo.<br />Del dato a la decisión.</h1><p>Del catálogo y las transacciones a la calidad, los permisos y los indicadores. Cada cuenta abre una vista distinta del mismo caso.</p></div><div className="login-footer">MediSur · Entorno de demostración con datos ficticios</div></div><div className="login-panel"><div className="login-card"><span className="panel-symbol"><ShieldCheck size={26} /></span><h2>Ingresar al sistema</h2><p>Elige el rol con el que vas a trabajar.</p><div className="role-access"><div className="demo-roles">{all.map(r => <button key={r} type="button" className="ghost" onClick={() => enterDemo(r)}><span><strong>{roleIntro[r]}</strong><small>{roleErrand[r]}</small></span><ArrowRight size={17} /></button>)}</div><p className="role-note">Cada rol abre un escritorio distinto, con los datos de ejemplo de la farmacia.</p><span className="demo-divider">o ingresa con una cuenta del sistema</span></div><form onSubmit={login}><label>Correo de prueba<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="vendedor@medisur.example.com" required /></label><label>Contraseña<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Tu contraseña" required /></label>{error && <div className="error" role="alert">{error}</div>}<button className="primary" disabled={busy}>{busy ? 'Ingresando…' : 'Ingresar'} <ArrowRight size={17} /></button></form><div className="login-hint">Los permisos se comprueban en la base de datos. Cambiar el nombre del rol en la pantalla no cambia lo que una cuenta puede hacer.</div></div></div></main>
  return <div className="shell">
    <aside className="sidebar"><div className="brand"><span className="brand-mark">✳</span><span>MediSur</span></div><p className="sidebar-caption">Gestión de la farmacia</p><nav aria-label="Módulos">{allowed.map(item => <button key={item.id} className={`nav-item ${active?.id === item.id ? 'current' : ''}`} onClick={() => { setSection(item.id); setNotice('') }}><item.icon size={18} strokeWidth={1.8} /><span>{item.label}</span><small>{item.tag}</small></button>)}</nav><div className="sidebar-bottom"><div className="user-avatar">{profile.name.slice(0, 1)}</div><div className="user-meta"><strong>{profile.name}</strong><span>{roleNames[profile.role]}</span></div><button aria-label="Salir y cambiar de rol" title="Salir y cambiar de rol" className="icon-button" onClick={switchRole}><LogOut size={18} /></button></div></aside>
    <div className="workspace"><header className="topbar"><div><span className="crumb">MediSur / {active?.label}</span><p>Farmacia de demostración · datos ficticios{demoRole ? ' · modo demostración, sin base de datos' : ''}</p></div><div className="topbar-right"><div className="role-chip"><span className="status-dot" /> {roleNames[profile.role]}</div><button className="switch-role" onClick={switchRole}><Users size={16} /> Cambiar de rol</button></div></header><main className="content">
      {notice && <div className="notice" role="status"><CheckCircle2 size={18} /> {notice}</div>}
      {active?.id === 'resumen' && <><div className="hero"><div><p>Del mostrador al tablero de control</p><h1>Del dato de origen a una decisión confiable.</h1><span>Recorre la farmacia según tu rol. Las acciones permitidas y los datos visibles cambian con la cuenta que usas.</span><button onClick={() => setSection('ruta')}>Ver el ciclo del dato <ArrowRight size={17} /></button></div><div className="hero-art"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="cross">✳</div><div className="art-label">DATOS PARA CUIDAR MEJOR</div></div></div><div className="stats"><div><span>Productos activos</span><strong>{products.filter(p => p.active).length}</strong><small>Catálogo de MediSur</small></div><div><span>Ventas visibles</span><strong>{sales.length}</strong><small>Operaciones de ejemplo</small></div><div><span>Cobros pendientes</span><strong>{openSales.length}</strong><small>Seguimiento del cajero</small></div><div><span>Acciones auditadas</span><strong>{audits.length}</strong><small>Últimos eventos visibles</small></div></div><div className="section-heading"><h2>Tu espacio de trabajo</h2><p>Accesos disponibles para {roleNames[profile.role].toLowerCase()}.</p></div><div className="feature-grid">{allowed.filter(x => x.id !== 'resumen').slice(0, 6).map(item => <button className="feature" key={item.id} onClick={() => setSection(item.id)}><item.icon size={23} strokeWidth={1.7} /><strong>{item.label}</strong><span>{item.tag}</span><ArrowRight className="feature-arrow" size={17} /></button>)}</div></>}
      {active?.id === 'catalogo' && <><PageHeading title="Catálogo de productos" subtitle="Consulta precios y categorías antes de registrar una venta." tag="Operación" /><div className="toolbar"><div className="search"><Search size={18} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar producto o categoría" /></div><span>{filtered.length} productos</span></div><div className="product-grid">{filtered.map(p => <article className="product" key={p.id}><div className="product-icon"><Package size={26} strokeWidth={1.4} /></div><div><small>{p.category} · {p.code}</small><h3>{p.name}</h3></div><div className="product-foot"><strong>{money(Number(p.price))}</strong><span className={p.active ? 'pill' : 'pill muted'}>{p.active ? 'Disponible' : 'Inactivo'}</span></div></article>)}</div></>}
      {active?.id === 'clientes' && <><PageHeading title="Clientes" subtitle="Directorio de trabajo. Los campos sensibles no están en esta vista." tag="Directorio" /><DataTable headers={['Código', 'Cliente', 'Distrito']} rows={customers.map(c => [c.code, c.name, c.district])} /></>}
      {active?.id === 'ventas' && <><PageHeading title="Ventas" subtitle="El vendedor registra una operación pendiente; el cajero confirma el cobro." tag="Mostrador" />{['vendedor','data_owner','administrador'].includes(profile.role) && <form className="action-panel" onSubmit={sale}><div><span className="panel-symbol"><Plus size={22} /></span><h2>Nueva venta</h2><p>La operación se guarda como pendiente y deja una entrada en la bitácora.</p></div><div className="form-grid"><label>Cliente<select value={customerId} onChange={e => setCustomerId(e.target.value)} required><option value="">Seleccionar cliente</option>{customers.map(c => <option key={c.id} value={c.id}>{c.name} · {c.code}</option>)}</select></label><label>Producto<select value={productId} onChange={e => setProductId(e.target.value)} required><option value="">Seleccionar producto</option>{products.filter(p => p.active).map(p => <option key={p.id} value={p.id}>{p.name} · {money(Number(p.price))}</option>)}</select></label><label>Cantidad<input type="number" min="1" max="100" value={quantity} onChange={e => setQuantity(e.target.value)} required /></label><button className="primary" disabled={busy}>Registrar venta <ArrowRight size={17} /></button></div></form>}<DataTable headers={['Venta', 'Cliente', 'Total', 'Estado', 'Fecha']} rows={sales.map(s => [s.code, customers.find(c => c.id === s.customer_id)?.name ?? `Cliente ${s.customer_id}`, money(Number(s.total)), s.status, new Date(s.created_at).toLocaleDateString('es-PE')])} /></>}
      {active?.id === 'cobros' && <><PageHeading title="Cobros" subtitle="Solo el cajero y los responsables autorizados pueden confirmar pagos." tag="Caja" />{['cajero','administrador'].includes(profile.role) && <form className="action-panel compact" onSubmit={pay}><div><span className="panel-symbol"><CreditCard size={22} /></span><h2>Confirmar cobro</h2><p>Selecciona una venta pendiente y el medio de pago.</p></div><div className="form-grid"><label>Venta<select value={paySaleId} onChange={e => setPaySaleId(e.target.value)} required><option value="">Seleccionar venta</option>{openSales.map(s => <option key={s.id} value={s.id}>{s.code} · {money(Number(s.total))}</option>)}</select></label><label>Medio<select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}><option>Efectivo</option><option>Tarjeta</option><option>Yape</option><option>Plin</option></select></label><button className="primary" disabled={busy}>Confirmar cobro <ArrowRight size={17} /></button></div></form>}<DataTable headers={['Venta', 'Total', 'Estado']} rows={sales.map(s => [s.code, money(Number(s.total)), s.status])} /></>}
      {active?.id === 'metadatos' && <><PageHeading title="Catálogo de datos" subtitle="Nombre, significado, sensibilidad y fuente de los campos." tag="Metadatos" /><DataTable headers={['Tabla', 'Columna', 'Descripción', 'Sensibilidad', 'Fuente']} rows={metadata.map(m => [m.table_name, m.column_name, m.description, m.sensitivity, m.source])} /></>}
      {active?.id === 'calidad' && <><PageHeading title="Calidad y ETL" subtitle="Métricas de la copia de trabajo, medidas antes y después de la transformación." tag="Calidad" /><div className="architecture"><div>SQLite oficial <span>Origen</span></div><ArrowRight size={20} /><div>Pandas + reglas <span>Transformación</span></div><ArrowRight size={20} /><div>Neon <span>Servicio de ejemplo</span></div></div><DataTable headers={['Dimensión', 'Indicador', 'Valor', 'Meta', 'Responsable']} rows={quality.map(q => [String(q.dimension), String(q.metric), `${q.value}%`, `${q.target}%`, String(q.owner)])} /></>}
      {active?.id === 'gobierno' && <><PageHeading title="Gobierno de datos" subtitle="Responsables y reglas de acceso por conjunto de datos." tag="Accesos" /><div className="permission-banner"><ShieldCheck size={25} /><p>Los permisos se comprueban en la base de datos. El menú muestra solo los módulos de tu rol, y una llamada directa tampoco debe permitir acciones no autorizadas.</p></div><DataTable headers={['Conjunto', 'Data owner', 'Data steward', 'Regla de acceso']} rows={governance.map(g => [g.dataset, g.owner_role, g.steward_role, g.access_rule])} /></>}
      {active?.id === 'auditoria' && <><PageHeading title="Auditoría y KPI" subtitle="Acciones registradas, seguimiento de cobros y evidencia para el plan DQM." tag="Control" /><div className="stats audit-stats"><div><span>Ingresos confirmados</span><strong>{money(revenue)}</strong></div><div><span>Ventas pendientes</span><strong>{openSales.length}</strong></div><div><span>Eventos recientes</span><strong>{audits.length}</strong></div></div><DataTable headers={['Acción', 'Resultado', 'Rol', 'Fecha']} rows={audits.map(a => [a.action, a.outcome, a.actor_role, new Date(a.created_at).toLocaleString('es-PE')])} /></>}
      {active?.id === 'ruta' && <><PageHeading title="Ciclo del dato" subtitle="Las siete etapas que recorre la información, del mostrador a la decisión." tag="Visión general" /><div className="timeline">{stages.map(([step, title, body]) => <div className="timeline-item" key={step}><span>{step}</span><div><h2>{title}</h2><p>{body}</p></div></div>)}</div><div className="permission-banner"><ClipboardList size={25} /><p>Esta web trabaja sobre una copia de demostración: las ventas y los cobros de prueba no alteran los datos oficiales de la farmacia.</p></div></>}
    </main></div>
  </div>
}

function PageHeading({ title, subtitle, tag }: { title: string; subtitle: string; tag: string }) { return <div className="page-heading"><div><span>{tag}</span><h1>{title}</h1><p>{subtitle}</p></div><div className="heading-decoration">✳</div></div> }
function DataTable({ headers, rows }: { headers: string[]; rows: string[][] }) { return <div className="table-wrap"><table><thead><tr>{headers.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.length ? rows.map((row, i) => <tr key={i}>{row.map((v, j) => <td key={j}>{v}</td>)}</tr>) : <tr><td colSpan={headers.length} className="empty">Aún no hay registros visibles para esta cuenta.</td></tr>}</tbody></table></div> }

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
