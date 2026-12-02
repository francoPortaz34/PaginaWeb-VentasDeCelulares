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

## Producción (un solo servidor)

```bash
cd frontend && npm ci && npm run build
cd ../backend && uv sync --no-dev && uv run uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Las claves van en variables de entorno o en `backend/.env`, nunca en el repositorio.
