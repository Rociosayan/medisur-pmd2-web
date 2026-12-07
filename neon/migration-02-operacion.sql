-- MediSur PMD2 · Migración 02: operación completa (DML, stock y datos sensibles)
-- Alinea la aplicación con el sílabo 2026-II: semana 9 (INSERT/UPDATE/DELETE y
-- transacciones), semana 11 (columnas sensibles en el catálogo de metadatos),
-- semana 13 (reglas de calidad aplicadas antes de grabar) y semana 14 (permisos
-- por rol comprobados en la base de datos).
-- Ejecutar una sola vez sobre el proyecto Neon de MediSur.

begin;

-- 1. Semana 9: stock en el catálogo de productos -----------------------------
alter table public.products add column if not exists stock integer not null default 0;
alter table public.products drop constraint if exists products_stock_check;
alter table public.products add constraint products_stock_check check (stock >= 0);
update public.products set stock = 40 where stock = 0;

-- 2. Semana 11 y 14: datos personales del cliente ----------------------------
alter table public.customers add column if not exists document_number text;
alter table public.customers add column if not exists email text;
alter table public.customers add column if not exists phone text;
alter table public.customers add column if not exists created_at timestamptz not null default now();
create unique index if not exists customers_document_number_key
  on public.customers (document_number) where document_number is not null;

update public.customers set document_number = lpad((40000000 + id)::text, 8, '0'),
       email = lower(replace(split_part(name, ' ', 1), 'í', 'i')) || id::text || '@correo.pe',
       phone = '9' || lpad((11000000 + id * 7)::text, 8, '0')
 where document_number is null;

-- El directorio queda visible para todos los roles: no expone datos sensibles.
drop view if exists public.customer_directory;
create view public.customer_directory as
  select id, code, name, district from public.customers;
grant select on public.customer_directory to authenticated;

-- La tabla completa (DNI, correo, teléfono) queda restringida por rol.
drop policy if exists customers_read on public.customers;
create policy customers_read on public.customers for select to authenticated
  using (exists (select 1 from public.profiles p
                  where p.id = (select (select auth.user_id())::uuid)
                    and p.role in ('auditor','data_owner','administrador')));

-- 3. Reglas de calidad reutilizables (semana 13) ------------------------------
create or replace function public.check_customer_fields(
  p_name text, p_document text, p_email text, p_phone text, p_district text)
returns text language plpgsql immutable set search_path = public, pg_temp as $$
begin
  if p_name is null or length(btrim(p_name)) < 3 then
    return 'El nombre debe tener al menos 3 caracteres.';
  end if;
  if p_name !~ '^[A-Za-zÁÉÍÓÚÑáéíóúñ'' .]+$' then
    return 'El nombre solo admite letras, espacios y tildes.';
  end if;
  if p_document is null or p_document !~ '^[0-9]{8}$' then
    return 'El DNI debe tener exactamente 8 dígitos.';
  end if;
  if p_email is null or p_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[A-Za-z]{2,}$' then
    return 'El correo no tiene un formato válido.';
  end if;
  if p_phone is null or p_phone !~ '^9[0-9]{8}$' then
    return 'El teléfono debe tener 9 dígitos y empezar con 9.';
  end if;
  if p_district is null or length(btrim(p_district)) < 3 then
    return 'El distrito es obligatorio.';
  end if;
  return null;
end $$;

-- 4. Semana 9: alta de cliente (INSERT) --------------------------------------
create or replace function public.add_customer(
  p_name text, p_document text, p_email text, p_phone text, p_district text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_actor uuid := (select auth.user_id())::uuid; v_role text; v_error text;
        v_id integer; v_code text;
begin
  select role into v_role from public.profiles where id = v_actor;
  if v_actor is null or v_role is null or v_role not in ('vendedor','data_owner','administrador') then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,coalesce(v_role,'sin_rol'),'add_customer','DENEGADO','Rol sin permiso de alta');
    return 'DENEGADO: tu rol no puede registrar clientes';
  end if;
  v_error := public.check_customer_fields(p_name,p_document,p_email,p_phone,p_district);
  if v_error is not null then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'add_customer','RECHAZADO',v_error);
    return 'RECHAZADO: ' || v_error;
  end if;
  if exists (select 1 from public.customers where document_number = p_document) then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'add_customer','RECHAZADO','DNI duplicado: ' || p_document);
    return 'RECHAZADO: ya existe un cliente con el DNI ' || p_document;
  end if;
  select coalesce(max(id),0) + 1 into v_id from public.customers;
  v_code := 'C' || lpad(v_id::text, 5, '0');
  insert into public.customers(id,code,name,district,document_number,email,phone)
    values (v_id,v_code,btrim(p_name),btrim(p_district),p_document,lower(btrim(p_email)),p_phone);
  insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
    values (v_actor,v_role,'add_customer','OK',v_code || ' · ' || btrim(p_name));
  return v_code;
end $$;

-- 5. Semana 9: actualización de cliente (UPDATE) ------------------------------
create or replace function public.update_customer(
  p_id integer, p_email text, p_phone text, p_district text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_actor uuid := (select auth.user_id())::uuid; v_role text;
        v_customer public.customers%rowtype; v_error text;
begin
  select role into v_role from public.profiles where id = v_actor;
  if v_actor is null or v_role is null or v_role not in ('cajero','data_owner','administrador') then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,coalesce(v_role,'sin_rol'),'update_customer','DENEGADO','Rol sin permiso de edición');
    return 'DENEGADO: tu rol no puede actualizar clientes';
  end if;
  select * into v_customer from public.customers where id = p_id for update;
  if not found then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'update_customer','RECHAZADO','Cliente inexistente');
    return 'RECHAZADO: el cliente no existe';
  end if;
  v_error := public.check_customer_fields(v_customer.name, v_customer.document_number,
                                          p_email, p_phone, p_district);
  if v_error is not null then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'update_customer','RECHAZADO',v_error);
    return 'RECHAZADO: ' || v_error;
  end if;
  update public.customers
     set email = lower(btrim(p_email)), phone = p_phone, district = btrim(p_district)
   where id = p_id;
  insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
    values (v_actor,v_role,'update_customer','OK',v_customer.code);
  return v_customer.code;
end $$;

-- 6. Semana 9: baja de cliente (DELETE) ---------------------------------------
create or replace function public.delete_customer(p_id integer)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_actor uuid := (select auth.user_id())::uuid; v_role text;
        v_customer public.customers%rowtype;
begin
  select role into v_role from public.profiles where id = v_actor;
  if v_actor is null or v_role is null or v_role not in ('data_owner','administrador') then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,coalesce(v_role,'sin_rol'),'delete_customer','DENEGADO','Rol sin permiso de baja');
    return 'DENEGADO: tu rol no puede eliminar clientes';
  end if;
  select * into v_customer from public.customers where id = p_id for update;
  if not found then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'delete_customer','RECHAZADO','Cliente inexistente');
    return 'RECHAZADO: el cliente no existe';
  end if;
  if exists (select 1 from public.sales where customer_id = p_id) then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'delete_customer','RECHAZADO','Cliente con ventas registradas');
    return 'RECHAZADO: el cliente tiene ventas y no puede eliminarse (integridad referencial)';
  end if;
  delete from public.customers where id = p_id;
  insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
    values (v_actor,v_role,'delete_customer','OK',v_customer.code || ' · ' || v_customer.name);
  return v_customer.code;
end $$;

-- 7. Semana 9: alta de producto y control de stock -----------------------------
create or replace function public.add_product(
  p_name text, p_category text, p_price numeric, p_stock integer)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_actor uuid := (select auth.user_id())::uuid; v_role text; v_id integer; v_code text;
begin
  select role into v_role from public.profiles where id = v_actor;
  if v_actor is null or v_role is null or v_role not in ('data_owner','administrador') then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,coalesce(v_role,'sin_rol'),'add_product','DENEGADO','Rol sin permiso de catálogo');
    return 'DENEGADO: tu rol no puede agregar productos';
  end if;
  if p_name is null or length(btrim(p_name)) < 3 then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'add_product','RECHAZADO','Nombre inválido');
    return 'RECHAZADO: el nombre del producto debe tener al menos 3 caracteres';
  end if;
  if p_category is null or length(btrim(p_category)) < 3 then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'add_product','RECHAZADO','Categoría inválida');
    return 'RECHAZADO: indica la categoría del producto';
  end if;
  if p_price is null or p_price <= 0 or p_price > 100000 then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'add_product','RECHAZADO','Precio fuera de rango');
    return 'RECHAZADO: el precio debe ser mayor que cero';
  end if;
  if p_stock is null or p_stock < 0 then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'add_product','RECHAZADO','Stock inválido');
    return 'RECHAZADO: el stock no puede ser negativo';
  end if;
  if exists (select 1 from public.products where lower(name) = lower(btrim(p_name))) then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'add_product','RECHAZADO','Producto duplicado');
    return 'RECHAZADO: ya existe un producto con ese nombre';
  end if;
  select coalesce(max(id),0) + 1 into v_id from public.products;
  v_code := 'MS' || lpad(v_id::text, 4, '0');
  insert into public.products(id,code,name,category,price,active,stock)
    values (v_id,v_code,btrim(p_name),btrim(p_category),round(p_price,2),true,p_stock);
  insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
    values (v_actor,v_role,'add_product','OK',v_code || ' · ' || btrim(p_name));
  return v_code;
end $$;

create or replace function public.update_stock(p_id integer, p_stock integer)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_actor uuid := (select auth.user_id())::uuid; v_role text; v_product public.products%rowtype;
begin
  select role into v_role from public.profiles where id = v_actor;
  if v_actor is null or v_role is null or v_role not in ('data_owner','administrador') then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,coalesce(v_role,'sin_rol'),'update_stock','DENEGADO','Rol sin permiso de catálogo');
    return 'DENEGADO: tu rol no puede modificar el stock';
  end if;
  if p_stock is null or p_stock < 0 then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'update_stock','RECHAZADO','Stock inválido');
    return 'RECHAZADO: el stock no puede ser negativo';
  end if;
  select * into v_product from public.products where id = p_id for update;
  if not found then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'update_stock','RECHAZADO','Producto inexistente');
    return 'RECHAZADO: el producto no existe';
  end if;
  update public.products set stock = p_stock, active = (p_stock > 0 or active) where id = p_id;
  insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
    values (v_actor,v_role,'update_stock','OK',v_product.code || ' → ' || p_stock);
  return v_product.code;
end $$;

-- 8. La venta descuenta stock (semana 9: transacción completa) -----------------
create or replace function public.create_sale(
  p_customer_id integer, p_product_id integer, p_quantity integer)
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
  select * into v_product from public.products where id = p_product_id and active for update;
  if not found then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'create_sale','RECHAZADO','Producto no disponible');
    return 'RECHAZADO: producto no disponible';
  end if;
  if v_product.stock < p_quantity then
    insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
      values (v_actor,v_role,'create_sale','RECHAZADO',
              'Stock insuficiente de ' || v_product.name || ' (' || v_product.stock || ')');
    return 'RECHAZADO: solo quedan ' || v_product.stock || ' unidades de ' || v_product.name;
  end if;
  v_total := v_product.price * p_quantity;
  insert into public.sales(customer_id,total,created_by)
    values (p_customer_id,v_total,v_actor) returning id into v_id;
  v_code := 'V' || lpad(v_id::text, 6, '0');
  update public.sales set code = v_code where id = v_id;
  insert into public.sale_items(sale_id,product_id,quantity,unit_price,subtotal)
    values (v_id,p_product_id,p_quantity,v_product.price,v_total);
  update public.products set stock = stock - p_quantity,
         active = case when stock - p_quantity <= 0 then false else active end
   where id = p_product_id;
  insert into public.audit_events(actor_id,actor_role,action,outcome,detail)
    values (v_actor,v_role,'create_sale','OK',v_code);
  return v_code;
end $$;

-- 9. Permisos de ejecución -----------------------------------------------------
revoke all on function public.add_customer(text,text,text,text,text) from public;
revoke all on function public.update_customer(integer,text,text,text) from public;
revoke all on function public.delete_customer(integer) from public;
revoke all on function public.add_product(text,text,numeric,integer) from public;
revoke all on function public.update_stock(integer,integer) from public;
grant execute on function public.add_customer(text,text,text,text,text) to authenticated;
grant execute on function public.update_customer(integer,text,text,text) to authenticated;
grant execute on function public.delete_customer(integer) to authenticated;
grant execute on function public.add_product(text,text,numeric,integer) to authenticated;
grant execute on function public.update_stock(integer,integer) to authenticated;

-- 10. Semana 11: los campos nuevos entran al catálogo de metadatos -------------
delete from public.metadata_catalog
 where table_name = 'customers' and column_name in ('document_number','email','phone')
    or table_name = 'products' and column_name = 'stock';
insert into public.metadata_catalog(table_name,column_name,description,sensitivity,source) values
  ('customers','document_number','Documento nacional de identidad del cliente.','Sensible','Registro en mostrador'),
  ('customers','email','Correo de contacto para comprobantes.','Confidencial','Registro en mostrador'),
  ('customers','phone','Teléfono de contacto del cliente.','Confidencial','Registro en mostrador'),
  ('products','stock','Unidades disponibles en la sede.','Interno','Inventario de la farmacia');

commit;
