# Gestión de Celulares

Aplicación web para que un comercio de celulares gestione stock (por IMEI), ventas, ganancias y clientes.

- **backend/** — API en Python con FastAPI. SQL directo con parámetros, sin ORM. Base y autenticación en Supabase.
- **frontend/** — SPA en React + Vite + TypeScript + Tailwind.

En producción, FastAPI sirve el build del frontend desde el mismo servidor.

## Requisitos

- Python 3.12 y [uv](https://docs.astral.sh/uv/)
- Node.js 24 y npm
- Docker (Postgres local para desarrollo y tests)

## Desarrollo

```bash
# Base de datos local (127.0.0.1:5433)
docker compose up -d

# API (http://127.0.0.1:8000)
cd backend
cp .env.example .env
uv sync
uv run python -m app.migrate
uv run python -m app.seed      # negocio de prueba con equipos de ejemplo
uv run uvicorn app.main:app --reload --reload-dir app
# En carpetas de OneDrive la recarga automática necesita sondeo:
#   WATCHFILES_FORCE_POLLING=true uv run uvicorn app.main:app --reload --reload-dir app

# Frontend (http://localhost:5173, redirige /api a la API)
cd frontend
npm install
npm run dev
```

## Calidad

```bash
cd backend  && uv run ruff check . && uv run ruff format --check . && uv run pytest
cd frontend && npm run lint && npm run format:check && npm run build
```

## Supabase

La base y la autenticación de producción están en Supabase. Las credenciales van en `backend/.env.supabase`, que Git ignora:

```bash
# Conexión de administrador (Connect → Session pooler, puerto 5432): solo para migrar.
MIGRATIONS_DATABASE_URL=postgresql://postgres.<proyecto>:<clave>@<host>.pooler.supabase.com:5432/postgres
# Conexión de la API: usuario 'api', miembro de app_api (sujeto a RLS).
DATABASE_URL=postgresql://api.<proyecto>:<clave>@<host>.pooler.supabase.com:5432/postgres
```

Puesta en marcha de un proyecto nuevo:

1. Desactivar el registro público: Authentication → Sign In / Providers → "Allow new users to sign up".
2. Aplicar las migraciones: `uv run --env-file .env.supabase python -m app.migrate`
3. Crear el usuario de la API, una sola vez y con una clave aleatoria:
   `CREATE ROLE api LOGIN PASSWORD '...' IN ROLE app_api;`
   Al pasar por el pooler, el usuario se escribe `api.<proyecto>`.

## Producción (un solo servidor)

```bash
cd frontend && npm ci && npm run build
cd ../backend && uv sync --no-dev && uv run uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Las claves van en variables de entorno o en `backend/.env`, nunca en el repositorio.

Los backups diarios de la base (cifrados, a Google Drive) se instalan con [deploy/backup](deploy/backup/README.md).
