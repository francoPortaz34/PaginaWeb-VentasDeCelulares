import { Plus, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ButtonLink } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { INPUT_CLASS } from '../components/Field'
import { PageHeader } from '../components/PageHeader'
import { Segmented } from '../components/Segmented'
import { listDevices, type Device, type DeviceStatus } from '../devices/api'
import { deviceSpecs } from '../devices/format'
import { StatusBadge } from '../devices/StatusBadge'
import { formatIsoDate, formatMoney } from '../lib/format'
import { useAsync } from '../lib/useAsync'

type StatusFilter = DeviceStatus | 'all'

const FILTERS = [
  { value: 'available', label: 'Disponibles' },
  { value: 'sold', label: 'Vendidos' },
  { value: 'retired', label: 'De baja' },
  { value: 'all', label: 'Todos' },
] as const satisfies readonly { value: StatusFilter; label: string }[]

const SEARCH_DELAY_MS = 250

export function StockPage() {
  const [params, setParams] = useSearchParams()
  const status = (params.get('estado') ?? 'available') as StatusFilter
  const query = params.get('q') ?? ''
  const [search, setSearch] = useState(query)

  // El filtro vive en la URL: se puede volver atrás o compartir el enlace.
  useEffect(() => {
    const timer = setTimeout(() => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          if (search.trim()) next.set('q', search.trim())
          else next.delete('q')
          return next
        },
        { replace: true },
      )
    }, SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [search, setParams])

  const setStatus = (value: StatusFilter) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.set('estado', value)
      return next
    })

  const { state } = useAsync(
    () => listDevices({ status: status === 'all' ? undefined : status, q: query || undefined }),
    `${status}|${query}`,
  )

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader title="Stock" description="Equipos cargados en el negocio." />
        <div className="hidden md:block">
          <ButtonLink to="/stock/nuevo">
            <Plus className="size-5" aria-hidden />
            Nuevo equipo
          </ButtonLink>
        </div>
      </div>

      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Buscar</span>
          <Search
            className="text-fg-muted pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2"
            aria-hidden
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por IMEI, modelo o proveedor"
            className={`${INPUT_CLASS} pl-12`}
          />
        </label>
        <Segmented label="Estado" options={FILTERS} value={status} onChange={setStatus} />
      </div>

      {state.status === 'loading' && <ListSkeleton />}
      {state.status === 'error' && <EmptyState message="No se pudo cargar el stock." />}
      {state.status === 'ready' &&
        (state.data.length === 0 ? (
          <EmptyState
            message={query ? 'No hay equipos que coincidan.' : 'No hay equipos en este estado.'}
          />
        ) : (
          <>
            <p className="text-fg-muted mb-3 text-sm">
              {state.data.length} {state.data.length === 1 ? 'equipo' : 'equipos'}
            </p>
            <DeviceTable devices={state.data} />
            <DeviceCards devices={state.data} />
          </>
        ))}

      {/* En celular, el alta queda siempre a mano sobre el menú inferior. */}
      <ButtonLink
        to="/stock/nuevo"
        aria-label="Nuevo equipo"
        className="fixed right-4 bottom-24 z-10 size-14 rounded-full !px-0 shadow-lg shadow-black/40 md:hidden"
      >
        <Plus className="size-6" aria-hidden />
      </ButtonLink>
    </>
  )
}

function DeviceTable({ devices }: { devices: Device[] }) {
  const navigate = useNavigate()

  return (
    <div className="border-line hidden overflow-hidden rounded-2xl border md:block">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface text-fg-muted text-xs tracking-wide uppercase">
          <tr>
            <th className="px-5 py-3 font-medium">Equipo</th>
            <th className="px-5 py-3 font-medium">IMEI</th>
            <th className="px-5 py-3 text-right font-medium">Costo</th>
            <th className="px-5 py-3 text-right font-medium">Precio</th>
            <th className="px-5 py-3 font-medium">Ingreso</th>
            <th className="px-5 py-3 font-medium">Estado</th>
          </tr>
        </thead>
        <tbody className="divide-line divide-y">
          {devices.map((device) => (
            <tr
              key={device.id}
              onClick={() => navigate(`/stock/${device.id}`)}
              className="hover:bg-surface cursor-pointer transition-colors"
            >
              <td className="px-5 py-4">
                <Link
                  to={`/stock/${device.id}`}
                  className="font-medium"
                  onClick={(event) => event.stopPropagation()}
                >
                  {device.brand}
                </Link>
                <p className="text-fg-muted text-xs">{deviceSpecs(device)}</p>
              </td>
              <td className="text-fg-muted px-5 py-4 font-mono text-xs">{device.imei}</td>
              <td className="text-fg-muted px-5 py-4 text-right tabular-nums">
                {formatMoney(device.cost, device.cost_currency)}
              </td>
              <td className="px-5 py-4 text-right font-medium tabular-nums">
                {formatMoney(device.price, device.price_currency)}
              </td>
              <td className="text-fg-muted px-5 py-4">{formatIsoDate(device.received_on)}</td>
              <td className="px-5 py-4">
                <StatusBadge status={device.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function DeviceCards({ devices }: { devices: Device[] }) {
  return (
    <ul className="flex flex-col gap-3 md:hidden">
      {devices.map((device) => (
        <li key={device.id}>
          <Link
            to={`/stock/${device.id}`}
            className="border-line bg-surface active:bg-surface-raised block rounded-2xl border p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">{device.brand}</p>
                <p className="text-fg-muted truncate text-sm">{deviceSpecs(device)}</p>
              </div>
              <StatusBadge status={device.status} />
            </div>
            <div className="mt-4 flex items-end justify-between gap-3">
              <p className="text-fg-muted font-mono text-xs">{device.imei}</p>
              <p className="text-accent text-lg font-semibold tabular-nums">
                {formatMoney(device.price, device.price_currency)}
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-label="Cargando">
      {[0, 1, 2].map((i) => (
        <div key={i} className="bg-surface h-20 animate-pulse rounded-2xl" />
      ))}
    </div>
  )
}
