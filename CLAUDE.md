# Gestión de iPhone: guía del proyecto

Aplicación web para comercios que venden **solo iPhone**: stock por IMEI, ventas (con parte de pago), gastos, ganancias y clientes. La interfaz está en español rioplatense y los montos en ARS o USD. Cómo levantarla y los comandos de calidad están en `README.md`.

## Forma de trabajo

- Hablar con el usuario en español. Preguntar antes de tomar decisiones de diseño, de negocio o de seguridad.
- Hacer commits chicos y por partes, solo cuando el usuario los pida. Hacer push solo si lo pide.
- **Migraciones en Supabase:** preguntar siempre antes de aplicar una. Se aplican con `uv run --env-file .env.supabase python -m app.migrate` (desde `backend/`).
- Nunca leer ni mostrar los secretos de `backend/.env.supabase`.
- Antes de commitear, correr los tests y las verificaciones:
  - Backend: requiere Docker (`docker compose up -d`). Correr `uv run pytest`, `uv run ruff check .` y `uv run ruff format .`.
  - Frontend: `npm test`, `npx tsc -b`, `npm run lint` y `npm run format`.
- Después de cambiar el frontend, correr `npm run build`. La API en `:8000` sirve `frontend/dist`, que queda desactualizado si no se recompila.
- El proyecto está en OneDrive y la recarga automática de uvicorn y Vite falla: reiniciarlos a mano.

## Lógica de negocio

**Negocios y acceso**
- Cada comercio solo ve sus datos: hay RLS en Postgres y además cada consulta filtra por `business_id`.
- No hay registro público. Las cuentas se crean desde el panel Admin (alta, suspensión y reactivación); los administradores salen de `ADMIN_EMAILS`.
- Un comercio suspendido no puede operar. La sesión se cierra tras 30 minutos de inactividad.

**Monedas**
- Los montos van en ARS o USD. Se convierten con el **dólar blue (venta)** de ArgentinaDatos. El oficial del BCRA también se descarga, pero solo se muestra como referencia. Ambos se actualizan solos; en feriados y fines de semana se usa la del último día con cotización.
- Cada venta y cada gasto guarda la cotización de su fecha, así los números históricos no cambian.

**Stock** (`devices`)
- La marca es siempre Apple. El IMEI tiene 15 dígitos con dígito verificador y es **único para siempre** en el negocio: si un equipo vuelve, se reabre el mismo registro.
- Estados: `available` → `sold`, y `available` ↔ `retired`. La baja es lógica: nunca se borra.
- La batería (1 a 100 %) es opcional. El precio de venta también: un equipo **sin precio no se puede vender**.
- Propiedad: `own` (propio, por defecto) o `consignment` (de un tercero que lo deja para vender). Es solo una marca: el costo es lo que hay que pagarle al dueño. No aparece en la lista que se copia para el cliente.

**Ventas** (`sales`)
- Se vende un equipo disponible y con precio, a un cliente registrado o a uno nuevo que se crea en la misma operación.
- Formas de pago: efectivo, transferencia, Mercado Pago y tarjeta (con cuotas). La garantía en meses es opcional.
- Se copia el costo del equipo y la cotización del día. Ganancia = precio − costo, convertido si las monedas difieren.
- Las ventas tienen número correlativo por negocio (Nº 0001…), asignado por un trigger con advisory lock.
- **Parte de pago:**
  - El iPhone que entrega el cliente entra al stock **sin precio**, con costo = valor reconocido (en la moneda de la venta) y proveedor = el cliente.
  - El valor no puede superar el precio. Saldo abonado = precio − valor.
- **Anulación:** la venta queda marcada y deja de contar en las ganancias.
  - El equipo vendido vuelve a estar disponible.
  - El usado recibido pasa a `retired`. Si ya se vendió, primero hay que anular esa otra venta.
- **Comprobante PDF:** formato A4, con nombre del negocio, número, cliente, equipo, IMEI, forma de pago, total, parte de pago y saldo, garantía y notas. Las ventas anuladas no tienen comprobante.

**Suscripción** (`businesses.next_due_on`, `subscription_payments`)
- Cada comercio tiene su propio vencimiento. Al darlo de alta, el administrador elige el fin de la prueba gratis (por defecto, hoy + 7 días): es el primer vencimiento.
- Cada pago cubre el vencimiento actual y lo corre un mes (mismo día; si el mes no lo tiene, el último). El administrador también puede cambiar la fecha.
- Estados: al día, pendiente (aviso desde 5 días antes) y "suspendida temporalmente" desde el día siguiente al vencimiento. Es solo una marca: la suspensión real la hace el administrador.
- Hasta el primer pago se muestra "Prueba gratis" (`in_trial`).

**Gastos** (`expenses`)
- Sin categorías. Se pueden editar y anular; un gasto anulado no se edita.

**Ganancias** (`profits`)
- Para el período: ventas, facturación, ganancia bruta, gastos y **ganancia neta** (bruta − gastos).
- Balance diario: lo invertido en equipos que ingresaron contra lo cobrado por ventas.

**Proveedores** (`suppliers`, `supplier_debts`)
- Nombre, teléfono y notas opcionales. Se editan; la baja es lógica y solo se permite sin deudas pendientes.
- Deudas: una por pedido (monto, moneda, fecha y detalle opcional), al dar de alta el proveedor o después. Una pendiente se edita o se quita (anulación lógica); el total pendiente se muestra por moneda, sin convertir.
- **Una deuda no es un gasto.** Al marcarla como pagada (siempre completa) se puede registrar un gasto con la fecha de pago, y recién ahí cuenta en las ganancias. Es opcional porque, si la deuda es por equipos cargados en Stock con su costo, ese costo ya se descuenta al venderlos.

## Índice del código

### Backend: `backend/app/` (FastAPI, SQL directo con psycopg 3, sin ORM)

En cada módulo: `models.py` define los datos (Pydantic), `repository.py` tiene el SQL, `service.py` las reglas de negocio y `router.py` los endpoints.

| Ruta | Función |
|---|---|
| `main.py` | Crea la app y registra los routers |
| `config.py`, `db.py` | Configuración y pool de conexiones |
| `tenancy.py` | Usuario y negocio de cada request: una conexión y `set_config` para RLS |
| `types.py` | Tipos `Money`, `Currency`, textos y `convert()` |
| `migrate.py`, `../migrations/0001…0016` | Migraciones SQL en orden (tabla `schema_migrations`) |
| `seed.py` | Negocio de prueba (solo desarrollo) |
| `demo_data.py` | Datos de ejemplo para mostrar la app: carga un negocio vacío creado desde Admin (`--business`, `--dry-run`) |
| `frontend.py` | Sirve `frontend/dist` |
| `auth/` | `GET /me` y validación del token de Supabase |
| `admin/` | Alta, suspensión y reactivación de comercios |
| `devices/` | Stock: CRUD, `retire`/`restore`, validación de IMEI (`imei.py`), `IPHONE_BRAND` |
| `sales/` | Registrar y anular ventas, parte de pago (`service.py`), comprobante PDF con fpdf2 (`receipt.py`) |
| `customers/` | Clientes, historial y cantidad de compras |
| `expenses/` | Gastos: alta, edición y anulación |
| `exchange_rates/` | Dólar blue (`argentina_datos.py`, se usa para convertir) y oficial (`bcra.py`, informativo): tarea periódica (`scheduler.py`) y `GET /latest` |
| `profits/` | `GET /profits/balance` |
| `suppliers/` | Proveedores y sus deudas; pagar una deuda puede registrar el gasto (`service.py`) |
| `subscriptions/` | Suscripción: vencimiento y estado de pago (`billing.py`), Mi cuenta, pagos, cuota y datos para cobrar |
| `exports/` | `GET /account/export.xlsx`: Excel con stock, ventas, gastos y clientes (openpyxl) |
| `api/health.py` | `GET /api/health`: la app y la base responden (lo consulta UptimeRobot) |

Los tests están en `backend/tests/`, uno por módulo, y corren contra el Postgres de Docker en `127.0.0.1:5433`.

### Frontend: `frontend/src/` (React 19, Vite, TypeScript, Tailwind 4)

| Ruta | Función |
|---|---|
| `app/` | Rutas (`router.tsx`) y menú (`navigation.ts`) |
| `pages/` | Una pantalla por archivo (Inicio, Stock, Ventas, Gastos, Ganancias, Clientes, Proveedores, Admin, Ingreso, …) |
| `layout/` | Menú lateral (PC), barra inferior (celular), saludo y cerrar sesión |
| `auth/` | Sesión de Supabase, cierre por inactividad (`idle.ts`) y `RequireAuth` |
| `api/client.ts` | `fetch` con la sesión; al guardar (POST/PUT) limpia la caché |
| `lib/` | Formato de montos y fechas, `queryCache` + `useAsync` (muestra datos guardados al instante y los refresca) |
| `components/` | Piezas comunes: `Button`, `Field`, `MoneyField`, `Segmented`, `StepIndicator`, `IphoneMark` (símbolo de la app) |
| `devices/` | `DeviceForm` (4 pasos), `IphoneFields` (también lo usa la parte de pago), IMEI, modelos de iPhone, lector del código de barras del IMEI con la cámara (`ImeiScanner`, ZXing, se carga al abrirlo) |
| `sales/` | `SaleForm` (Equipo → Cliente → Pago, con parte de pago), lista y comprobante (compartir/descargar) |
| `expenses/`, `customers/`, `profits/`, `exchange-rates/`, `suppliers/` | API y componentes de cada sección |

Las validaciones de cada formulario están en su `form.ts`. Los tests son los `*.test.ts` (vitest); deben ser módulos puros, sin importar el cliente de Supabase.

## Estilo visual

- Tema oscuro: negro y grises, con dorado como color de acento.
- El símbolo de la app es la silueta de un iPhone (`IphoneMark`). Nunca usar el logo de Apple.
- Debe verse bien en el celular desde 360 px de ancho.
