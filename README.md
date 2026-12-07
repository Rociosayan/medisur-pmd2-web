# MediSur · Prototipo web del PMD2

Aplicación de demostración del caso **Farmacia MediSur** (Proyecto de Medio Desempeño 2,
curso Fundamentos de Gestión de Datos, TECSUP 2026-II). Recorre en una sola interfaz lo que
el curso trabaja entre las semanas 9 y 15: operación transaccional, migración con ETL,
catálogo de metadatos, arquitectura, calidad de datos, gobierno de accesos y auditoría.

Los datos son ficticios. Las cuentas son de demostración y no corresponden a la base
oficial entregada a los estudiantes.

## Qué demuestra

Cada cuenta abre una vista distinta del mismo caso. El control de acceso no está simulado en
la interfaz: se aplica en la base de datos mediante **RLS** (*Row-Level Security*, seguridad
a nivel de fila), de modo que un rol sin permiso no recibe los registros aunque modifique el
código del navegador.

| Rol | Puede ver | Puede hacer |
|---|---|---|
| Vendedor | Catálogo, clientes, ventas | Registrar ventas |
| Cajero | Lo anterior y cobros | Cobrar ventas registradas |
| Auditor | Todo, en modo lectura | Revisar bitácora e indicadores |
| Data owner | Todo, más catálogo de datos y gobierno | Responder por los datos de su dominio |
| Administrador | Todo | Operar y administrar |

Las operaciones de negocio (`create_sale`, `settle_sale`) son funciones en la base de datos:
el intento no autorizado queda registrado en la bitácora de auditoría en lugar de ejecutarse.

## Dos formas de entrar

**Modo demostración (público, sin credenciales).** En la pantalla de acceso hay un botón por
cada rol. Abre el sistema con datos de ejemplo incluidos en la propia página: el menú, los
módulos visibles y las acciones permitidas cambian igual que con una cuenta real, pero nada
se lee ni se escribe en la base de datos. Las ventas y cobros registrados así viven solo en
la pantalla y se pierden al salir. Sirve para mostrar el caso en clase sin repartir
contraseñas.

**Acceso con cuenta (real).** Valida correo y contraseña contra Neon Auth y aplica los
permisos en la base de datos. Es el modo que demuestra el control de accesos de verdad.

## Qué se puede hacer en el sistema

| Pantalla | Lectura | Escritura |
|---|---|---|
| Catálogo | Precios, categorías y stock | Alta de producto y ajuste de stock (responsable de datos, administrador) |
| Clientes | Directorio; documento, correo y teléfono solo para roles autorizados | Alta (vendedor), actualización de contacto (cajero), baja (responsable de datos, administrador), descarga en CSV |
| Ventas | Historial de operaciones | Registro de venta, que descuenta stock (vendedor) |
| Cobros | Ventas pendientes | Confirmación del cobro (cajero, administrador) |
| Reportes | Indicadores, ventas por día, productos más vendidos y stock por reponer | — |
| Catálogo de datos | Diccionario con sensibilidad y fuente de cada campo | — |
| Calidad y ETL | Las cinco dimensiones medidas contra su meta | — |
| Gobierno | Matriz de gobierno y matriz de permisos por rol | — |
| Auditoría | Bitácora, intentos bloqueados, ventas pendientes, pilares del DQM y checklist | — |

Las reglas de calidad se aplican antes de grabar: nombre de al menos tres caracteres,
documento de ocho dígitos y único, correo y teléfono con formato válido, distrito obligatorio.
Un rechazo o una denegación quedan en la bitácora igual que una operación válida.

## Arquitectura

- **Interfaz**: React 19 con Vite y TypeScript. Una sola página, sin servidor propio.
- **Base de datos**: Postgres en Neon.
- **Autenticación**: Neon Auth. Las credenciales nunca pasan por la interfaz: se validan en
  el servicio de autenticación, que devuelve un token firmado (JWT).
- **Acceso a datos**: Neon Data API, una capa REST sobre Postgres que respeta el token y las
  políticas RLS.

```
Navegador  ->  Neon Auth  ->  token JWT
           ->  Neon Data API  ->  Postgres (RLS + funciones)
```

## Estructura

| Ruta | Contenido |
|---|---|
| `src/main.tsx` | Interfaz completa: acceso, menú por rol y módulos |
| `src/style.css` | Hoja de estilos |
| `neon/migration.sql`, `supabase/` | Esquema, políticas RLS, funciones y datos de ejemplo |
| `scripts/` | Verificaciones de autenticación, permisos y operaciones |
| `.env.example` | Nombres de las variables requeridas |

## Ejecutar en local

```bash
npm install
cp .env.example .env.local   # completar con las URL del proyecto Neon
npm run dev                  # http://localhost:5173
npm run build && npm run preview   # versión compilada, http://localhost:4173
```

Las variables `VITE_NEON_AUTH_URL` y `VITE_NEON_DATA_API_URL` se obtienen del proyecto Neon.
No se versionan: `.env.local` está excluido del repositorio.

## Publicación

El sitio es estático: se compila con `npm run build` y se publica la carpeta `dist`.
Despliegue actual: https://medisur-pmd2.vercel.app

**Requisito para que el acceso funcione fuera de `localhost`.** Neon Auth solo acepta
peticiones de orígenes autorizados. El dominio público debe añadirse a los orígenes de
confianza del proyecto en la consola de Neon; mientras no esté, el inicio de sesión responde
`403 Invalid origin` y la página queda únicamente como vista previa.

## Verificaciones

```bash
node scripts/test-rls.mjs       # cada rol entra y ve solo lo que le corresponde
node scripts/test-actions.mjs   # permisos sobre las operaciones (escribe datos de prueba)
```

Requieren un archivo `neon-credentials.json` con las URL del proyecto y `demo-accounts.json`
con las cuentas de prueba, ambos fuera del repositorio.
