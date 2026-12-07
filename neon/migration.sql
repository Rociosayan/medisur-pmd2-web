-- MediSur PMD2: demo independiente de la base oficial de GitHub.
-- Ejecutar en un proyecto Neon nuevo. Las cuentas se crean con Auth y se vinculan en profiles.

create table public.profiles (
  id uuid primary key references neon_auth."user"(id) on delete cascade,
  name text not null,
  role text not null check (role in ('vendedor','cajero','auditor','data_owner','administrador'))
);

create table public.products (
  id integer primary key,
  code text not null unique,
  name text not null,
  category text not null,
  price numeric(12,2) not null check (price >= 0),
  active boolean not null default true
);

create table public.customers (
  id integer primary key,
  code text not null unique,
  name text not null,
  district text not null
);

create view public.customer_directory with (security_invoker = true) as
  select id, code, name, district from public.customers;

create table public.sales (
  id bigint generated always as identity primary key,
  code text unique,
  customer_id integer not null references public.customers(id),
  total numeric(12,2) not null check (total >= 0),
  status text not null default 'Pendiente' check (status in ('Pendiente','Pagada')),
  created_by uuid not null references neon_auth."user"(id),
  created_at timestamptz not null default now()
);

create table public.sale_items (
  id bigint generated always as identity primary key,
  sale_id bigint not null references public.sales(id),
  product_id integer not null references public.products(id),
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null,
  subtotal numeric(12,2) not null
);

create table public.payments (
  id bigint generated always as identity primary key,
  sale_id bigint not null unique references public.sales(id),
  method text not null check (method in ('Efectivo','Tarjeta','Yape','Plin')),
  amount numeric(12,2) not null check (amount > 0),
  cashier_id uuid not null references neon_auth."user"(id),
  created_at timestamptz not null default now()
);

create table public.audit_events (
  id bigint generated always as identity primary key,
  actor_id uuid references neon_auth."user"(id),
  actor_role text not null,
  action text not null,
  outcome text not null check (outcome in ('OK','DENEGADO','RECHAZADO')),
  detail text not null default '',
  created_at timestamptz not null default now()
);

create table public.metadata_catalog (
  id bigint generated always as identity primary key,
  table_name text not null,
  column_name text not null,
  description text not null,
  sensitivity text not null,
  source text not null,
  unique (table_name, column_name)
);

create table public.quality_metrics (
  id bigint generated always as identity primary key,
  dimension text not null,
  metric text not null,
  value numeric(5,1) not null,
  target numeric(5,1) not null,
  owner text not null,
  source_snapshot text not null default 'Base oficial MediSur',
  unique (dimension, metric)
);

create table public.governance_matrix (
  id bigint generated always as identity primary key,
  dataset text not null unique,
  owner_role text not null,
  steward_role text not null,
  access_rule text not null
);

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.customers enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.payments enable row level security;
alter table public.audit_events enable row level security;
alter table public.metadata_catalog enable row level security;
alter table public.quality_metrics enable row level security;
alter table public.governance_matrix enable row level security;

revoke all on public.profiles, public.products, public.customers, public.sales,
  public.sale_items, public.payments, public.audit_events, public.metadata_catalog,
  public.quality_metrics, public.governance_matrix from authenticated;
grant select on public.profiles, public.products, public.customers, public.sales,
  public.sale_items, public.payments, public.audit_events, public.metadata_catalog,
  public.quality_metrics, public.governance_matrix to authenticated;
grant select on public.customer_directory to authenticated;

create policy profiles_read_self on public.profiles for select to authenticated
  using (id = (select (select auth.user_id())::uuid));
create policy products_read on public.products for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select (select auth.user_id())::uuid)));
create policy customers_read on public.customers for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select (select auth.user_id())::uuid)));
create policy sales_read on public.sales for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select (select auth.user_id())::uuid)));
create policy sale_items_read on public.sale_items for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select (select auth.user_id())::uuid)));
create policy payments_read on public.payments for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select (select auth.user_id())::uuid)));
create policy audit_read on public.audit_events for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select (select auth.user_id())::uuid)
    and p.role in ('auditor','data_owner','administrador')));
create policy metadata_read on public.metadata_catalog for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select (select auth.user_id())::uuid)
    and p.role in ('auditor','data_owner','administrador')));
create policy quality_read on public.quality_metrics for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select (select auth.user_id())::uuid)
    and p.role in ('auditor','data_owner','administrador')));
create policy governance_read on public.governance_matrix for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select (select auth.user_id())::uuid)
    and p.role in ('auditor','data_owner','administrador')));

create function public.create_sale(p_customer_id integer, p_product_id integer, p_quantity integer)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_actor uuid := (select auth.user_id())::uuid; v_role text; v_product public.products%rowtype;
  v_id bigint; v_code text; v_total numeric(12,2);
begin
  select role into v_role from public.profiles where id = v_actor;
  if v_actor is null or v_role is null or v_role not in ('vendedor','data_owner','administrador') then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,coalesce(v_role,'sin_rol'),'create_sale','DENEGADO','Rol sin permiso');
    return 'DENEGADO: rol sin permiso para vender';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 100 or
     not exists (select 1 from public.customers where id = p_customer_id) then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'create_sale','RECHAZADO','Cantidad o cliente inválido');
    return 'RECHAZADO: revisa la cantidad y el cliente';
  end if;
  select * into v_product from public.products where id = p_product_id and active;
  if not found then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'create_sale','RECHAZADO','Producto no disponible');
    return 'RECHAZADO: producto no disponible';
  end if;
  v_total := v_product.price * p_quantity;
  insert into public.sales(customer_id,total,created_by)
    values (p_customer_id,v_total,v_actor) returning id into v_id;
  v_code := 'V' || lpad(v_id::text, 6, '0');
  update public.sales set code = v_code where id = v_id;
  insert into public.sale_items(sale_id,product_id,quantity,unit_price,subtotal)
    values (v_id,p_product_id,p_quantity,v_product.price,v_total);
  insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
    values (v_actor,v_role,'create_sale','OK',v_code);
  return v_code;
end $$;

create function public.settle_sale(p_sale_id bigint, p_method text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_actor uuid := (select auth.user_id())::uuid; v_role text; v_sale public.sales%rowtype;
begin
  select role into v_role from public.profiles where id = v_actor;
  if v_actor is null or v_role is null or v_role not in ('cajero','administrador') then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,coalesce(v_role,'sin_rol'),'settle_sale','DENEGADO','Rol sin permiso');
    return 'DENEGADO: rol sin permiso para cobrar';
  end if;
  if p_method not in ('Efectivo','Tarjeta','Yape','Plin') or p_method is null then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'settle_sale','RECHAZADO','Medio de pago inválido');
    return 'RECHAZADO: medio de pago inválido';
  end if;
  select * into v_sale from public.sales where id = p_sale_id for update;
  if not found or v_sale.status <> 'Pendiente' then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'settle_sale','RECHAZADO','Venta no disponible');
    return 'RECHAZADO: venta no disponible para cobro';
  end if;
  insert into public.payments(sale_id,method,amount,cashier_id)
    values (p_sale_id,p_method,v_sale.total,v_actor);
  update public.sales set status = 'Pagada' where id = p_sale_id;
  insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
    values (v_actor,v_role,'settle_sale','OK',v_sale.code);
  return v_sale.code;
end $$;

revoke all on function public.create_sale(integer,integer,integer) from public;
revoke all on function public.settle_sale(bigint,text) from public;
grant execute on function public.create_sale(integer,integer,integer) to authenticated;
grant execute on function public.settle_sale(bigint,text) to authenticated;

insert into public.customers(id,code,name,district) values
  (1,'C-DEMO-01','Ana Ejemplo','Cercado de Lima'),
  (2,'C-DEMO-02','Luis Demostración','Miraflores'),
  (3,'C-DEMO-03','María Prueba','Surco'),
  (4,'C-DEMO-04','José Referencia','San Miguel');

insert into public.governance_matrix(dataset,owner_role,steward_role,access_rule) values
  ('Productos','Data owner','Administrador','Lectura para todos los roles; edición administrativa'),
  ('Clientes de demostración','Data owner','Administrador','Directorio mínimo visible para los roles autenticados'),
  ('Ventas','Data owner','Vendedor','Vendedor registra; cajero cobra; auditor consulta'),
  ('Bitácora','Data owner','Auditor','Lectura para auditor, data owner y administrador');
