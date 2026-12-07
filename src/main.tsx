import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createClient } from '@neon/neon-js/supabase'
import { Activity, ArrowRight, BarChart3, Boxes, BookOpen, CheckCircle2, ClipboardList, CreditCard, Database, FileClock, LayoutDashboard, LogOut, Package, Plus, Search, ShieldCheck, ShoppingBag, Users } from 'lucide-react'
import demoData from './demo-data.json'
import './style.css'

const authUrl = import.meta.env.VITE_NEON_AUTH_URL as string | undefined
const dataApiUrl = import.meta.env.VITE_NEON_DATA_API_URL as string | undefined
const db = authUrl && dataApiUrl ? createClient({ auth: { url: authUrl }, dataApi: { url: dataApiUrl } }) : null
type Session = NonNullable<Awaited<ReturnType<NonNullable<typeof db>['auth']['getSession']>>['data']['session']>
type Role = 'vendedor' | 'cajero' | 'auditor' | 'data_owner' | 'administrador'
type Profile = { id: string; name: string; role: Role }
type Product = { id: number; code: string; name: string; category: string; price: number; active: boolean; stock: number }
type CustomerFull = { id: number; code: string; name: string; district: string; document_number: string | null; email: string | null; phone: string | null }
type Customer = { id: number; code: string; name: string; district: string }
type Sale = { id: number; code: string; customer_id: number; total: number; status: string; created_at: string }
type Audit = { id: number; action: string; outcome: string; actor_role: string; created_at: string }
type Item2 = { product_id: number; quantity: number; subtotal: number }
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
  { id: 'reportes', label: 'Reportes', icon: BarChart3, roles: all, tag: 'Tablero' },
  { id: 'metadatos', label: 'Catálogo de datos', icon: Database, roles: ['auditor', 'data_owner', 'administrador'], tag: 'Metadatos' },
  { id: 'arquitectura', label: 'Arquitectura', icon: Boxes, roles: ['auditor', 'data_owner', 'administrador'], tag: 'Diseño' },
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
const lpad = (n: number) => String(n).padStart(8, '0')
const permissionMatrix: string[][] = [
  ['Consultar catálogo y ventas', 'Sí', 'Sí', 'Sí', 'Sí', 'Sí'],
  ['Registrar venta (INSERT)', 'Sí', 'No', 'No', 'Sí', 'Sí'],
  ['Cobrar venta (UPDATE)', 'No', 'Sí', 'No', 'No', 'Sí'],
  ['Agregar cliente (INSERT)', 'Sí', 'No', 'No', 'Sí', 'Sí'],
  ['Actualizar cliente (UPDATE)', 'No', 'Sí', 'No', 'Sí', 'Sí'],
  ['Eliminar cliente (DELETE)', 'No', 'No', 'No', 'Sí', 'Sí'],
  ['Agregar producto y ajustar stock', 'No', 'No', 'No', 'Sí', 'Sí'],
  ['Ver documento, correo y teléfono', 'No', 'No', 'Sí', 'Sí', 'Sí'],
  ['Leer catálogo de datos y bitácora', 'No', 'No', 'Sí', 'Sí', 'Sí'],
]
const lakeComparison: string[][] = [
  ['Data Warehouse', 'Datos ya limpios y modelados', 'Reportes y tableros de gestión', 'Rígido ante datos nuevos'],
  ['Data Lake', 'Datos crudos, tal como llegan', 'Exploración y ciencia de datos', 'Se vuelve un pantano sin catálogo'],
  ['Data Lakehouse', 'Zonas bronce, plata y oro sobre un mismo almacén', 'Operación, análisis y modelos a la vez', 'Exige gobierno desde el primer día'],
]
const architectureToday: [string, string, string][] = [
  ['ING', 'Ingesta', 'Registro en mostrador, archivos CSV por sede y la base heredada.'],
  ['ALM', 'Almacenamiento', 'Una base relacional en la nube, con el catálogo de metadatos al lado.'],
  ['PRO', 'Procesamiento', 'Reglas de calidad aplicadas al grabar y un proceso de migración por lotes.'],
  ['CON', 'Consumo', 'Menú por rol, reportes de la operación y bitácora para auditoría.'],
]
const architectureFuture: [string, string, string][] = [
  ['ING', 'Ingesta', 'Cuarenta sedes con punto de venta, recetas digitalizadas y sensores de la cadena de frío.'],
  ['BRO', 'Zona bronce', 'El dato crudo, tal como llegó, sin transformar y con su fecha de llegada.'],
  ['PLA', 'Zona plata', 'El dato limpio y validado, con las reglas de calidad ya aplicadas.'],
  ['ORO', 'Zona oro', 'Tablas listas para el negocio: ventas por sede, rotación, quiebres de stock.'],
  ['CAT', 'Catálogo de metadatos', 'Lo que impide que el lago se convierta en un pantano.'],
  ['CON', 'Consumo', 'Tableros de gestión, alertas de temperatura, auditoría y ciencia de datos.'],
]
const dqmPillars: [string, string][] = [
  ['Personas', 'Cada conjunto de datos tiene un responsable y un custodio con nombre propio.'],
  ['Procesos', 'Las altas y las bajas pasan por reglas escritas que se aplican antes de grabar.'],
  ['Tecnología', 'Los permisos viven en la base de datos, no en la interfaz que los muestra.'],
  ['Métricas', 'La calidad se mide en cinco dimensiones y se compara contra una meta.'],
  ['Cultura', 'La bitácora es visible: lo que se intenta y se bloquea también queda escrito.'],
]
const auditChecklist: [string, string][] = [
  ['¿Los datos sensibles están identificados?', 'El catálogo de datos marca el documento como sensible y el correo como confidencial.'],
  ['¿Cada dato tiene un responsable?', 'La matriz de gobierno asigna data owner y custodio por conjunto.'],
  ['¿El acceso está restringido por rol?', 'La base entrega el documento solo a auditor, responsable de datos y administrador.'],
  ['¿Existe bitácora de acciones?', 'Cada alta, baja, venta y cobro deja un registro con rol, resultado y fecha.'],
  ['¿Se registran los intentos bloqueados?', 'Los rechazos y las denegaciones se guardan igual que las operaciones válidas.'],
  ['¿Las reglas de calidad están documentadas?', 'Las cinco dimensiones y sus metas figuran en la pantalla de calidad.'],
  ['¿Se puede trazar el origen del dato?', 'El catálogo de datos indica la fuente de cada campo.'],
]
const accionPara = (metric: string) => {
  const m = metric.toLowerCase()
  if (m.includes('correo') || m.includes('contacto') || m.includes('teléfono')) return 'Pedir el correo y el teléfono al cobrar, y completar los registros antiguos desde mostrador.'
  if (m.includes('fecha') || m.includes('iso')) return 'Forzar el formato ISO en el punto de venta y revisar las cargas históricas.'
  if (m.includes('document') || m.includes('únic') || m.includes('unic') || m.includes('duplic')) return 'Revisar los documentos repetidos y conservar un solo registro por cliente.'
  if (m.includes('catálogo') || m.includes('catalogo') || m.includes('metadato')) return 'Completar las descripciones de negocio que faltan en el catálogo de datos.'
  if (m.includes('cliente existente') || m.includes('referencial') || m.includes('integridad')) return 'Bloquear en el punto de venta las operaciones sin cliente válido y depurar las existentes.'
  if (m.includes('stock') || m.includes('inventario')) return 'Conciliar el inventario físico con el registrado y corregir las diferencias.'
  if (m.includes('cobr') || m.includes('pend')) return 'Revisar las ventas pendientes y cerrarlas o anularlas con el responsable de caja.'
  if (m.includes('sensible') || m.includes('acceso')) return 'Revisar el control de acceso de las columnas sensibles y dejar constancia en la bitácora.'
  return 'Definir la acción con el responsable del dato y fijar fecha de revisión.'
}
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
  const [sensitive, setSensitive] = useState<CustomerFull[]>([])
  const [items, setItems] = useState<Item2[]>([])
  const [form, setForm] = useState({ name: '', document: '', email: '', phone: '', district: '' })
  const [editId, setEditId] = useState('')
  const [editForm, setEditForm] = useState({ email: '', phone: '', district: '' })
  const [productForm, setProductForm] = useState({ name: '', category: '', price: '', stock: '' })
  const [stockId, setStockId] = useState('')
  const [stockValue, setStockValue] = useState('')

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
    setItems([{ product_id: 6, quantity: 2, subtotal: 70 }, { product_id: 1, quantity: 2, subtotal: 16 }])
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
      setProducts((demoData.products as Omit<Product, 'stock'>[]).map((x, i) => ({ ...x, stock: 12 + (i % 7) * 6 })) as Product[])
      setCustomers(demoData.customers as Customer[])
      setSensitive(open ? (demoData.customers as Customer[]).map(x => ({ ...x, document_number: lpad(40000000 + x.id), email: `cliente${x.id}@correo.pe`, phone: '9' + lpad(11000000 + x.id * 7) })) : [])
      setMetadata(open ? (demoData.metadata as Record<string, string>[]) : [])
      setQuality(open ? (demoData.quality as Record<string, string | number>[]) : [])
      setGovernance(open ? (demoData.governance as Record<string, string>[]) : [])
      return
    }
    if (!db) return
    const [p, c, s, a, m, q, g] = await Promise.all([
      db.from('products').select('id,code,name,category,price,active,stock').order('name'),
      db.from('customer_directory').select('id,code,name,district').order('id').limit(100),
      db.from('sales').select('id,code,customer_id,total,status,created_at').order('id', { ascending: false }).limit(100),
      db.from('audit_events').select('id,action,outcome,actor_role,created_at').order('id', { ascending: false }).limit(100),
      db.from('metadata_catalog').select('table_name,column_name,description,sensitivity,source').order('table_name'),
      db.from('quality_metrics').select('dimension,metric,value,target,owner').order('dimension'),
      db.from('governance_matrix').select('dataset,owner_role,steward_role,access_rule').order('dataset'),
    ])
    setProducts((p.data ?? []) as Product[]); setCustomers((c.data ?? []) as Customer[])
    const full = await db.from('customers').select('id,code,name,district,document_number,email,phone').order('id')
    setSensitive((full.data ?? []) as CustomerFull[])
    const it = await db.from('sale_items').select('product_id,quantity,subtotal').limit(500)
    setItems((it.data ?? []) as Item2[])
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
      setItems([...items, { product_id: chosen.id, quantity: Number(quantity), subtotal: Number(chosen.price) * Number(quantity) }])
      setProducts(products.map(p => p.id === chosen.id ? { ...p, stock: Math.max(0, p.stock - Number(quantity)) } : p))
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

  function logDemo(action: string, outcome: string, detail: string) {
    if (!profile) return
    setAudits(prev => [{ id: prev.reduce((n, a) => Math.max(n, a.id), 0) + 1, action: `${action} · ${detail}`, outcome, actor_role: profile.role, created_at: demoNow() }, ...prev])
  }
  function validateCustomer(f: { name: string; document: string; email: string; phone: string; district: string }) {
    if (f.name.trim().length < 3) return 'El nombre debe tener al menos 3 caracteres.'
    if (!/^[A-Za-zÁÉÍÓÚÑáéíóúñ' .]+$/.test(f.name.trim())) return 'El nombre solo admite letras, espacios y tildes.'
    if (!/^[0-9]{8}$/.test(f.document)) return 'El DNI debe tener exactamente 8 dígitos.'
    if (!/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(f.email)) return 'El correo no tiene un formato válido.'
    if (!/^9[0-9]{8}$/.test(f.phone)) return 'El teléfono debe tener 9 dígitos y empezar con 9.'
    if (f.district.trim().length < 3) return 'El distrito es obligatorio.'
    return null
  }
  async function runRpc(name: string, args: Record<string, unknown>, ok: (code: string) => string) {
    if (!db) return
    setBusy(true); setNotice('')
    const { data, error: rpcError } = await db.rpc(name, args)
    setBusy(false)
    if (rpcError) { setNotice(`No se pudo completar la operación: ${rpcError.message}`); return }
    const answer = String(data ?? '')
    setNotice(/^(DENEGADO|RECHAZADO)/.test(answer) ? answer : ok(answer))
    void refresh()
  }
  async function addCustomer(e: React.FormEvent) {
    e.preventDefault(); if (!profile) return
    if (!['vendedor', 'data_owner', 'administrador'].includes(profile.role)) { setNotice('DENEGADO: tu rol no puede registrar clientes'); return }
    const problem = validateCustomer(form)
    if (demoRole) {
      if (problem) { logDemo('Alta de cliente', 'RECHAZADO', problem); setNotice('RECHAZADO: ' + problem); return }
      if (customers.some(c => c.code.endsWith(form.document.slice(-4)) && sensitive.some(x => x.document_number === form.document))) { setNotice('RECHAZADO: DNI duplicado'); return }
      const id = customers.reduce((n, c) => Math.max(n, c.id), 0) + 1
      const code = 'C' + String(id).padStart(5, '0')
      setCustomers([...customers, { id, code, name: form.name.trim(), district: form.district.trim() }])
      setSensitive([...sensitive, { id, code, name: form.name.trim(), district: form.district.trim(), document_number: form.document, email: form.email, phone: form.phone }])
      logDemo('Alta de cliente', 'OK', code)
      setNotice(`Cliente ${code} registrado en el modo demostración.`)
      setForm({ name: '', document: '', email: '', phone: '', district: '' })
      return
    }
    if (problem) { setNotice('RECHAZADO: ' + problem); return }
    await runRpc('add_customer', { p_name: form.name, p_document: form.document, p_email: form.email, p_phone: form.phone, p_district: form.district },
      code => { setForm({ name: '', document: '', email: '', phone: '', district: '' }); return `Cliente ${code} registrado.` })
  }
  async function saveCustomer(e: React.FormEvent) {
    e.preventDefault(); if (!profile) return
    if (demoRole) {
      const id = Number(editId)
      setSensitive(sensitive.map(c => c.id === id ? { ...c, email: editForm.email, phone: editForm.phone, district: editForm.district } : c))
      setCustomers(customers.map(c => c.id === id ? { ...c, district: editForm.district } : c))
      logDemo('Actualización de cliente', 'OK', String(editId))
      setNotice('Datos del cliente actualizados en el modo demostración.'); return
    }
    await runRpc('update_customer', { p_id: Number(editId), p_email: editForm.email, p_phone: editForm.phone, p_district: editForm.district },
      code => `Cliente ${code} actualizado.`)
  }
  async function removeCustomer(id: number, code: string) {
    if (!profile) return
    if (demoRole) {
      if (sales.some(v => v.customer_id === id)) { logDemo('Baja de cliente', 'RECHAZADO', code); setNotice('RECHAZADO: el cliente tiene ventas registradas'); return }
      setCustomers(customers.filter(c => c.id !== id)); setSensitive(sensitive.filter(c => c.id !== id))
      logDemo('Baja de cliente', 'OK', code); setNotice(`Cliente ${code} eliminado en el modo demostración.`); return
    }
    await runRpc('delete_customer', { p_id: id }, c => `Cliente ${c} eliminado.`)
  }
  async function addProduct(e: React.FormEvent) {
    e.preventDefault(); if (!profile) return
    if (!['data_owner', 'administrador'].includes(profile.role)) { setNotice('DENEGADO: tu rol no puede agregar productos'); return }
    if (demoRole) {
      const id = products.reduce((n, p) => Math.max(n, p.id), 0) + 1
      const code = 'MS' + String(id).padStart(4, '0')
      setProducts([...products, { id, code, name: productForm.name.trim(), category: productForm.category.trim(), price: Number(productForm.price), active: true, stock: Number(productForm.stock) }])
      logDemo('Alta de producto', 'OK', code)
      setNotice(`Producto ${code} agregado en el modo demostración.`)
      setProductForm({ name: '', category: '', price: '', stock: '' }); return
    }
    await runRpc('add_product', { p_name: productForm.name, p_category: productForm.category, p_price: Number(productForm.price), p_stock: Number(productForm.stock) },
      code => { setProductForm({ name: '', category: '', price: '', stock: '' }); return `Producto ${code} agregado al catálogo.` })
  }
  async function saveStock(e: React.FormEvent) {
    e.preventDefault(); if (!profile) return
    if (demoRole) {
      const id = Number(stockId)
      setProducts(products.map(p => p.id === id ? { ...p, stock: Number(stockValue), active: Number(stockValue) > 0 } : p))
      logDemo('Ajuste de stock', 'OK', `${stockId} → ${stockValue}`)
      setNotice('Stock actualizado en el modo demostración.'); return
    }
    await runRpc('update_stock', { p_id: Number(stockId), p_stock: Number(stockValue) }, code => `Stock de ${code} actualizado.`)
  }
  function exportCustomers() {
    const rows = sensitive.length ? sensitive : customers.map(c => ({ ...c, document_number: '', email: '', phone: '' }))
    const head = 'codigo,nombre,distrito,dni,correo,telefono'
    const body = rows.map(r => [r.code, r.name, r.district, r.document_number ?? '', r.email ?? '', r.phone ?? ''].join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([head + '\n' + body], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = 'clientes_medisur.csv'; a.click(); URL.revokeObjectURL(url)
    if (demoRole) logDemo('Exportación de clientes', 'OK', `${rows.length} filas`)
    setNotice(`Se descargaron ${rows.length} clientes en CSV.`)
  }

  const allowed = useMemo(() => nav.filter(item => profile && item.roles.includes(profile.role)), [profile])
  const active = allowed.find(item => item.id === section) ?? allowed[0]
  const filtered = products.filter(p => `${p.name} ${p.category} ${p.code}`.toLowerCase().includes(search.toLowerCase()))
  const openSales = sales.filter(s => s.status === 'Pendiente')
  const last7 = useMemo(() => {
    const out: { label: string; total: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i)
      const key = d.toISOString().slice(0, 10)
      out.push({ label: d.toLocaleDateString('es-PE', { weekday: 'short' }).replace('.', ''),
                 total: sales.filter(v => String(v.created_at).slice(0, 10) === key).reduce((n, v) => n + Number(v.total), 0) })
    }
    return out
  }, [sales])
  const maxDay = Math.max(1, ...last7.map(d => d.total))
  const topProducts = useMemo(() => {
    const map = new Map<number, number>()
    items.forEach(i => map.set(i.product_id, (map.get(i.product_id) ?? 0) + Number(i.quantity)))
    return [...map.entries()].map(([id, qty]) => ({ name: products.find(p => p.id === id)?.name ?? `Producto ${id}`, qty }))
      .sort((a, b) => b.qty - a.qty).slice(0, 5)
  }, [items, products])
  const blocked = audits.filter(a => a.outcome !== 'OK')
  const remediation = useMemo(() => quality
    .map(q => ({ metric: String(q.metric), dimension: String(q.dimension), owner: String(q.owner),
                 gap: Number(q.target) - Number(q.value) }))
    .filter(q => q.gap > 0)
    .sort((a, b) => b.gap - a.gap)
    .map(q => ({ ...q,
      priority: q.gap > 10 ? 'ALTA' : 'MEDIA',
      deadline: q.gap > 10 ? '30 días' : '90 días',
      action: accionPara(q.metric) })), [quality])
  const etlSteps: [string, string, string][] = [
    ['Extracción', `${customers.length} clientes, ${products.length} productos y ${sales.length} operaciones leídos del origen.`, 'La fuente no se modifica: se lee y se deja intacta.'],
    ['Transformación', 'Nombres normalizados, correos validados contra su patrón, teléfonos completados, montos negativos llevados a cero y documentos repetidos descartados.', 'Cada regla es verificable y se puede repetir.'],
    ['Carga', `${customers.length + products.length + sales.length} filas escritas en el destino, con el catálogo de metadatos actualizado.`, 'El destino queda listo para la operación diaria.'],
  ]
  const revenue = sales.filter(s => s.status === 'Pagada').reduce((n, s) => n + Number(s.total), 0)

  if (loading) return <div className="loading">Preparando MediSur…</div>
  if (!db && !demoRole) return <div className="setup"><div className="brand large"><span className="brand-mark">✳</span><span>MediSur</span></div><h1>La aplicación está preparada.</h1><p>Falta conectar el proyecto Neon. Las variables de entorno de Vercel son <code>VITE_NEON_AUTH_URL</code> y <code>VITE_NEON_DATA_API_URL</code>.</p></div>
  if (!profile) return <main className="login-page"><div className="login-intro"><div className="brand"><span className="brand-mark">✳</span><span>MediSur</span></div><div><p className="intro-kicker">Sistema de gestión de farmacia</p><h1>Una farmacia.<br />Un sistema completo.<br />Del dato a la decisión.</h1><p>Del catálogo y las transacciones a la calidad, los permisos y los indicadores. Cada cuenta abre una vista distinta del mismo caso.</p></div><div className="login-footer">MediSur · Entorno de demostración con datos ficticios</div></div><div className="login-panel"><div className="login-card"><span className="panel-symbol"><ShieldCheck size={26} /></span><h2>Ingresar al sistema</h2><p>Elige el rol con el que vas a trabajar.</p><div className="role-access"><div className="demo-roles">{all.map(r => <button key={r} type="button" className="ghost" onClick={() => enterDemo(r)}><span><strong>{roleIntro[r]}</strong><small>{roleErrand[r]}</small></span><ArrowRight size={17} /></button>)}</div><p className="role-note">Cada rol abre un escritorio distinto, con los datos de ejemplo de la farmacia.</p><span className="demo-divider">o ingresa con una cuenta del sistema</span></div><form onSubmit={login}><label>Correo de prueba<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="vendedor@medisur.example.com" required /></label><label>Contraseña<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Tu contraseña" required /></label>{error && <div className="error" role="alert">{error}</div>}<button className="primary" disabled={busy}>{busy ? 'Ingresando…' : 'Ingresar'} <ArrowRight size={17} /></button></form><div className="login-hint">Los permisos se comprueban en la base de datos. Cambiar el nombre del rol en la pantalla no cambia lo que una cuenta puede hacer.</div></div></div></main>
  return <div className="shell">
    <aside className="sidebar"><div className="brand"><span className="brand-mark">✳</span><span>MediSur</span></div><p className="sidebar-caption">Gestión de la farmacia</p><nav aria-label="Módulos">{allowed.map(item => <button key={item.id} className={`nav-item ${active?.id === item.id ? 'current' : ''}`} onClick={() => { setSection(item.id); setNotice('') }}><item.icon size={18} strokeWidth={1.8} /><span>{item.label}</span><small>{item.tag}</small></button>)}</nav><div className="sidebar-bottom"><div className="user-avatar">{profile.name.slice(0, 1)}</div><div className="user-meta"><strong>{profile.name}</strong><span>{roleNames[profile.role]}</span></div><button aria-label="Salir y cambiar de rol" title="Salir y cambiar de rol" className="icon-button" onClick={switchRole}><LogOut size={18} /></button></div></aside>
    <div className="workspace"><header className="topbar"><div><span className="crumb">MediSur / {active?.label}</span><p>Farmacia de demostración · datos ficticios{demoRole ? ' · modo demostración, sin base de datos' : ''}</p></div><div className="topbar-right"><div className="role-chip"><span className="status-dot" /> {roleNames[profile.role]}</div><button className="switch-role" onClick={switchRole}><Users size={16} /> Cambiar de rol</button></div></header><main className="content">
      {notice && <div className="notice" role="status"><CheckCircle2 size={18} /> {notice}</div>}
      {active?.id === 'resumen' && <><div className="hero"><div><p>Del mostrador al tablero de control</p><h1>Del dato de origen a una decisión confiable.</h1><span>Recorre la farmacia según tu rol. Las acciones permitidas y los datos visibles cambian con la cuenta que usas.</span><button onClick={() => setSection('ruta')}>Ver el ciclo del dato <ArrowRight size={17} /></button></div><div className="hero-art"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="cross">✳</div><div className="art-label">DATOS PARA CUIDAR MEJOR</div></div></div><div className="stats"><div><span>Productos activos</span><strong>{products.filter(p => p.active).length}</strong><small>Catálogo de MediSur</small></div><div><span>Ventas visibles</span><strong>{sales.length}</strong><small>Operaciones de ejemplo</small></div><div><span>Cobros pendientes</span><strong>{openSales.length}</strong><small>Seguimiento del cajero</small></div><div><span>Acciones auditadas</span><strong>{audits.length}</strong><small>Últimos eventos visibles</small></div></div><div className="section-heading"><h2>Tu espacio de trabajo</h2><p>Accesos disponibles para {roleNames[profile.role].toLowerCase()}.</p></div><div className="feature-grid">{allowed.filter(x => x.id !== 'resumen').slice(0, 6).map(item => <button className="feature" key={item.id} onClick={() => setSection(item.id)}><item.icon size={23} strokeWidth={1.7} /><strong>{item.label}</strong><span>{item.tag}</span><ArrowRight className="feature-arrow" size={17} /></button>)}</div></>}
      {active?.id === 'catalogo' && <><PageHeading title="Catálogo de productos" subtitle="Precios, categorías y unidades disponibles en la sede." tag="Operación" />{['data_owner','administrador'].includes(profile.role) && <><form className="action-panel" onSubmit={addProduct}><div><span className="panel-symbol"><Plus size={22} /></span><h2>Nuevo producto</h2><p>El alta queda registrada en la bitácora con tu rol.</p></div><div className="form-grid"><label>Nombre<input value={productForm.name} onChange={e => setProductForm({ ...productForm, name: e.target.value })} placeholder="Paracetamol 500 mg x 20" required /></label><label>Categoría<input value={productForm.category} onChange={e => setProductForm({ ...productForm, category: e.target.value })} placeholder="Genérico" required /></label><label>Precio (S/)<input type="number" step="0.01" min="0.01" value={productForm.price} onChange={e => setProductForm({ ...productForm, price: e.target.value })} required /></label><label>Stock inicial<input type="number" min="0" value={productForm.stock} onChange={e => setProductForm({ ...productForm, stock: e.target.value })} required /></label><button className="primary" disabled={busy}>Agregar al catálogo <ArrowRight size={17} /></button></div></form><form className="action-panel compact" onSubmit={saveStock}><div><span className="panel-symbol"><Package size={22} /></span><h2>Ajustar stock</h2><p>Reponer o corregir las unidades disponibles.</p></div><div className="form-grid"><label>Producto<select value={stockId} onChange={e => { setStockId(e.target.value); setStockValue(String(products.find(p => p.id === Number(e.target.value))?.stock ?? '')) }} required><option value="">Seleccionar producto</option>{products.map(p => <option key={p.id} value={p.id}>{p.name} · {p.stock} u.</option>)}</select></label><label>Unidades<input type="number" min="0" value={stockValue} onChange={e => setStockValue(e.target.value)} required /></label><button className="primary" disabled={busy}>Guardar stock <ArrowRight size={17} /></button></div></form></>}<div className="toolbar"><div className="search"><Search size={18} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar producto o categoría" /></div><span>{filtered.length} productos</span></div><div className="product-grid">{filtered.map(p => <article className="product" key={p.id}><div className="product-icon"><Package size={26} strokeWidth={1.4} /></div><div><small>{p.category} · {p.code}</small><h3>{p.name}</h3></div><div className="product-foot"><strong>{money(Number(p.price))}</strong><span className={p.stock > 5 ? 'pill' : p.stock > 0 ? 'pill warn' : 'pill muted'}>{p.stock > 0 ? `${p.stock} en stock` : 'Sin stock'}</span></div></article>)}</div></>}
      {active?.id === 'clientes' && <><PageHeading title="Clientes" subtitle={sensitive.length ? 'Tu rol ve también los campos sensibles: documento, correo y teléfono.' : 'Directorio de trabajo. Los campos sensibles no son visibles para tu rol.'} tag="Directorio" />{['vendedor','data_owner','administrador'].includes(profile.role) && <form className="action-panel" onSubmit={addCustomer}><div><span className="panel-symbol"><Plus size={22} /></span><h2>Nuevo cliente</h2><p>Las reglas de calidad se comprueban antes de guardar: DNI de 8 dígitos y único, correo y teléfono válidos.</p></div><div className="form-grid"><label>Nombre completo<input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Rosa Quispe Flores" required /></label><label>DNI<input value={form.document} onChange={e => setForm({ ...form, document: e.target.value })} placeholder="71234567" maxLength={8} required /></label><label>Correo<input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="rosa@correo.pe" required /></label><label>Teléfono<input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="987654321" maxLength={9} required /></label><label>Distrito<input value={form.district} onChange={e => setForm({ ...form, district: e.target.value })} placeholder="Comas" required /></label><button className="primary" disabled={busy}>Registrar cliente <ArrowRight size={17} /></button></div></form>}{['cajero','data_owner','administrador'].includes(profile.role) && <form className="action-panel compact" onSubmit={saveCustomer}><div><span className="panel-symbol"><ClipboardList size={22} /></span><h2>Actualizar contacto</h2><p>El DNI y el nombre no se editan: son el identificador del cliente.</p></div><div className="form-grid"><label>Cliente<select value={editId} onChange={e => { setEditId(e.target.value); const c = sensitive.find(x => x.id === Number(e.target.value)); setEditForm({ email: c?.email ?? '', phone: c?.phone ?? '', district: c?.district ?? customers.find(x => x.id === Number(e.target.value))?.district ?? '' }) }} required><option value="">Seleccionar cliente</option>{customers.map(c => <option key={c.id} value={c.id}>{c.name} · {c.code}</option>)}</select></label><label>Correo<input type="email" value={editForm.email} onChange={e => setEditForm({ ...editForm, email: e.target.value })} required /></label><label>Teléfono<input value={editForm.phone} onChange={e => setEditForm({ ...editForm, phone: e.target.value })} maxLength={9} required /></label><label>Distrito<input value={editForm.district} onChange={e => setEditForm({ ...editForm, district: e.target.value })} required /></label><button className="primary" disabled={busy}>Guardar cambios <ArrowRight size={17} /></button></div></form>}<div className="toolbar"><span>{customers.length} clientes</span><button className="switch-role" onClick={exportCustomers}>Descargar CSV</button></div><div className="table-wrap"><table><thead><tr><th>Código</th><th>Cliente</th><th>Distrito</th>{sensitive.length > 0 && <><th>DNI</th><th>Correo</th><th>Teléfono</th></>}{['data_owner','administrador'].includes(profile.role) && <th>Baja</th>}</tr></thead><tbody>{customers.map(c => { const s = sensitive.find(x => x.id === c.id); return <tr key={c.id}><td>{c.code}</td><td>{c.name}</td><td>{c.district}</td>{sensitive.length > 0 && <><td>{s?.document_number ?? '—'}</td><td>{s?.email ?? '—'}</td><td>{s?.phone ?? '—'}</td></>}{['data_owner','administrador'].includes(profile.role) && <td><button className="link-danger" onClick={() => removeCustomer(c.id, c.code)} disabled={busy}>Eliminar</button></td>}</tr> })}</tbody></table></div>{sensitive.length === 0 && <div className="permission-banner"><ShieldCheck size={25} /><p>El documento, el correo y el teléfono están clasificados como datos sensibles y confidenciales. La base de datos no los entrega a tu rol: la restricción no depende de esta pantalla.</p></div>}</>}
      {active?.id === 'ventas' && <><PageHeading title="Ventas" subtitle="El vendedor registra una operación pendiente; el cajero confirma el cobro." tag="Mostrador" />{['vendedor','data_owner','administrador'].includes(profile.role) && <form className="action-panel" onSubmit={sale}><div><span className="panel-symbol"><Plus size={22} /></span><h2>Nueva venta</h2><p>La operación se guarda como pendiente y deja una entrada en la bitácora.</p></div><div className="form-grid"><label>Cliente<select value={customerId} onChange={e => setCustomerId(e.target.value)} required><option value="">Seleccionar cliente</option>{customers.map(c => <option key={c.id} value={c.id}>{c.name} · {c.code}</option>)}</select></label><label>Producto<select value={productId} onChange={e => setProductId(e.target.value)} required><option value="">Seleccionar producto</option>{products.filter(p => p.active).map(p => <option key={p.id} value={p.id}>{p.name} · {money(Number(p.price))}</option>)}</select></label><label>Cantidad<input type="number" min="1" max="100" value={quantity} onChange={e => setQuantity(e.target.value)} required /></label><button className="primary" disabled={busy}>Registrar venta <ArrowRight size={17} /></button></div></form>}<DataTable headers={['Venta', 'Cliente', 'Total', 'Estado', 'Fecha']} rows={sales.map(s => [s.code, customers.find(c => c.id === s.customer_id)?.name ?? `Cliente ${s.customer_id}`, money(Number(s.total)), s.status, new Date(s.created_at).toLocaleDateString('es-PE')])} /></>}
      {active?.id === 'cobros' && <><PageHeading title="Cobros" subtitle="Solo el cajero y los responsables autorizados pueden confirmar pagos." tag="Caja" />{['cajero','administrador'].includes(profile.role) && <form className="action-panel compact" onSubmit={pay}><div><span className="panel-symbol"><CreditCard size={22} /></span><h2>Confirmar cobro</h2><p>Selecciona una venta pendiente y el medio de pago.</p></div><div className="form-grid"><label>Venta<select value={paySaleId} onChange={e => setPaySaleId(e.target.value)} required><option value="">Seleccionar venta</option>{openSales.map(s => <option key={s.id} value={s.id}>{s.code} · {money(Number(s.total))}</option>)}</select></label><label>Medio<select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}><option>Efectivo</option><option>Tarjeta</option><option>Yape</option><option>Plin</option></select></label><button className="primary" disabled={busy}>Confirmar cobro <ArrowRight size={17} /></button></div></form>}<DataTable headers={['Venta', 'Total', 'Estado']} rows={sales.map(s => [s.code, money(Number(s.total)), s.status])} /></>}
      {active?.id === 'reportes' && <><PageHeading title="Reportes" subtitle="Indicadores de la operación, del cobro y del inventario." tag="Tablero" />
        <div className="stats"><div><span>Ingresos confirmados</span><strong>{money(revenue)}</strong><small>Ventas ya cobradas</small></div>
        <div><span>Ticket promedio</span><strong>{money(sales.length ? sales.reduce((n, v) => n + Number(v.total), 0) / sales.length : 0)}</strong><small>Por operación registrada</small></div>
        <div><span>Cobertura de cobro</span><strong>{sales.length ? Math.round((sales.filter(v => v.status === 'Pagada').length / sales.length) * 100) : 0}%</strong><small>Cobradas sobre registradas</small></div>
        <div><span>Unidades en stock</span><strong>{products.reduce((n, p) => n + Number(p.stock), 0)}</strong><small>{products.filter(p => Number(p.stock) === 0).length} productos agotados</small></div></div>
        <div className="section-heading"><h2>Ventas de los últimos siete días</h2><p>Monto registrado cada día.</p></div>
        <div className="chart">{last7.map((d, i) => <div className="chart-col" key={i}><div className="chart-track"><div className="chart-bar" style={{ height: `${Math.round((d.total / maxDay) * 100)}%` }} /></div><span>{d.label}</span><small>{d.total ? money(d.total) : '—'}</small></div>)}</div>
        <div className="section-heading"><h2>Productos más vendidos</h2><p>Unidades acumuladas en las operaciones visibles.</p></div>
        <DataTable headers={['Producto', 'Unidades']} rows={topProducts.map(t => [t.name, String(t.qty)])} />
        <div className="section-heading"><h2>Stock por reponer</h2><p>Los seis productos con menos unidades.</p></div>
        <DataTable headers={['Producto', 'Categoría', 'Stock']} rows={[...products].sort((a, b) => Number(a.stock) - Number(b.stock)).slice(0, 6).map(p => [p.name, p.category, String(p.stock)])} /></>}
      {active?.id === 'metadatos' && <><PageHeading title="Catálogo de datos" subtitle="Nombre, significado, sensibilidad y fuente de los campos." tag="Metadatos" /><DataTable headers={['Tabla', 'Columna', 'Descripción', 'Sensibilidad', 'Fuente']} rows={metadata.map(m => [m.table_name, m.column_name, m.description, m.sensitivity, m.source])} /></>}
      {active?.id === 'arquitectura' && <><PageHeading title="Arquitectura de datos" subtitle="Dónde vive el dato hoy y cómo escala cuando la farmacia crece." tag="Diseño" />
        <div className="section-heading"><h2>Hoy · una sede, una base relacional</h2><p>El tamaño actual se resuelve con un almacén ordenado y reglas al escribir.</p></div>
        <div className="timeline">{architectureToday.map(([k, t, b]) => <div className="timeline-item" key={k}><span>{k}</span><div><h2>{t}</h2><p>{b}</p></div></div>)}</div>
        <div className="section-heading"><h2>A tres años · cuarenta sedes, un lakehouse</h2><p>Con sensores, recetas digitalizadas y volúmenes mil veces mayores, el diseño cambia de forma.</p></div>
        <div className="timeline">{architectureFuture.map(([k, t, b]) => <div className="timeline-item" key={k}><span>{k}</span><div><h2>{t}</h2><p>{b}</p></div></div>)}</div>
        <div className="section-heading"><h2>Las tres formas de almacenar</h2><p>Ninguna es mejor en abstracto: depende de qué se va a hacer con el dato.</p></div>
        <DataTable headers={['Enfoque', 'Qué guarda', 'Para qué sirve', 'Su riesgo']} rows={lakeComparison} />
        <div className="permission-banner"><Database size={25} /><p>Sin catálogo de metadatos, un lago de datos se convierte en un pantano: nadie sabe qué significa cada campo, de dónde vino ni quién responde por él.</p></div></>}
      {active?.id === 'calidad' && <><PageHeading title="Calidad y ETL" subtitle="Métricas de la copia de trabajo, medidas antes y después de la transformación." tag="Calidad" /><div className="architecture"><div>Base oficial <span>Origen</span></div><ArrowRight size={20} /><div>Reglas de limpieza <span>Transformación</span></div><ArrowRight size={20} /><div>Base de la demo <span>Destino</span></div></div><div className="section-heading"><h2>El proceso de migración, paso a paso</h2><p>Lo que hace cada etapa y con cuántas filas trabaja ahora mismo.</p></div><div className="timeline">{etlSteps.map(([t, b, note]) => <div className="timeline-item" key={t}><span>{t.slice(0, 3).toUpperCase()}</span><div><h2>{t}</h2><p>{b}</p><p className="muted-note">{note}</p></div></div>)}</div><div className="section-heading"><h2>Las cinco dimensiones medidas</h2><p>Cada indicador se compara contra su meta.</p></div><DataTable headers={['Dimensión', 'Indicador', 'Valor', 'Meta', 'Responsable']} rows={quality.map(q => [String(q.dimension), String(q.metric), `${q.value}%`, `${q.target}%`, String(q.owner)])} /></>}
      {active?.id === 'gobierno' && <><PageHeading title="Gobierno de datos" subtitle="Responsables y reglas de acceso por conjunto de datos." tag="Accesos" /><div className="permission-banner"><ShieldCheck size={25} /><p>Los permisos se comprueban en la base de datos. El menú muestra solo los módulos de tu rol, y una llamada directa tampoco debe permitir acciones no autorizadas.</p></div><DataTable headers={['Conjunto', 'Data owner', 'Data steward', 'Regla de acceso']} rows={governance.map(g => [g.dataset, g.owner_role, g.steward_role, g.access_rule])} /><div className="section-heading"><h2>Matriz de permisos por rol</h2><p>Qué puede hacer cada cuenta. La base de datos aplica esta tabla; la pantalla solo la refleja.</p></div><DataTable headers={['Acción', 'Vendedor', 'Cajero', 'Auditor', 'Resp. de datos', 'Administrador']} rows={permissionMatrix} /><div className="permission-banner"><Users size={25} /><p>Marco DAMA-DMBOK: el data owner responde por el conjunto de datos y el custodio lo mantiene. El tratamiento del documento y del correo se rige por la Ley 29733 de protección de datos personales.</p></div></>}
      {active?.id === 'auditoria' && <><PageHeading title="Auditoría y KPI" subtitle="Acciones registradas, seguimiento de cobros y evidencia para el plan DQM." tag="Control" /><div className="stats audit-stats"><div><span>Ingresos confirmados</span><strong>{money(revenue)}</strong></div><div><span>Ventas pendientes</span><strong>{openSales.length}</strong></div><div><span>Eventos recientes</span><strong>{audits.length}</strong></div></div><DataTable headers={['Acción', 'Resultado', 'Rol', 'Fecha']} rows={audits.map(a => [a.action, a.outcome, a.actor_role, new Date(a.created_at).toLocaleString('es-PE')])} /><div className="section-heading"><h2>Intentos bloqueados</h2><p>Lo que el sistema impidió también es evidencia de control.</p></div><DataTable headers={['Acción', 'Resultado', 'Rol', 'Fecha']} rows={blocked.map(a => [a.action, a.outcome, a.actor_role, new Date(a.created_at).toLocaleString('es-PE')])} /><div className="section-heading"><h2>Ventas pendientes de cobro</h2><p>Operaciones registradas que todavía no pasaron por caja.</p></div><DataTable headers={['Venta', 'Total', 'Registrada']} rows={openSales.map(v => [v.code, money(Number(v.total)), new Date(v.created_at).toLocaleString('es-PE')])} /><div className="section-heading"><h2>Los cinco pilares del DQM</h2><p>Gestión de la calidad de datos aplicada a la farmacia.</p></div><div className="timeline">{dqmPillars.map(([t, b]) => <div className="timeline-item" key={t}><span>{t.slice(0, 3).toUpperCase()}</span><div><h2>{t}</h2><p>{b}</p></div></div>)}</div><div className="section-heading"><h2>Checklist de auditoría</h2><p>Cada control, con la evidencia que lo respalda en este sistema.</p></div><DataTable headers={['Control', 'Evidencia']} rows={auditChecklist.map(([q, a]) => [q, a])} /><div className="section-heading"><h2>Plan de remediación</h2><p>No es una lista de buenas intenciones: sale de los indicadores que no llegan a su meta. Cada acción tiene responsable y plazo.</p></div>{remediation.length ? <DataTable headers={['Prioridad', 'Indicador', 'Brecha', 'Acción propuesta', 'Responsable', 'Plazo']} rows={remediation.map(r => [r.priority, r.metric, `${r.gap.toFixed(1)} puntos`, r.action, r.owner, r.deadline])} /> : <div className="permission-banner"><CheckCircle2 size={25} /><p>Todos los indicadores alcanzan su meta. Corresponde mantener el monitoreo mensual.</p></div>}</>}
      {active?.id === 'ruta' && <><PageHeading title="Ciclo del dato" subtitle="Las siete etapas que recorre la información, del mostrador a la decisión." tag="Visión general" /><div className="timeline">{stages.map(([step, title, body]) => <div className="timeline-item" key={step}><span>{step}</span><div><h2>{title}</h2><p>{body}</p></div></div>)}</div><div className="permission-banner"><ClipboardList size={25} /><p>Esta web trabaja sobre una copia de demostración: las ventas y los cobros de prueba no alteran los datos oficiales de la farmacia.</p></div></>}
    </main></div>
  </div>
}

function PageHeading({ title, subtitle, tag }: { title: string; subtitle: string; tag: string }) { return <div className="page-heading"><div><span>{tag}</span><h1>{title}</h1><p>{subtitle}</p></div><div className="heading-decoration">✳</div></div> }
function DataTable({ headers, rows }: { headers: string[]; rows: string[][] }) { return <div className="table-wrap"><table><thead><tr>{headers.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.length ? rows.map((row, i) => <tr key={i}>{row.map((v, j) => <td key={j}>{v}</td>)}</tr>) : <tr><td colSpan={headers.length} className="empty">Aún no hay registros visibles para esta cuenta.</td></tr>}</tbody></table></div> }

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
