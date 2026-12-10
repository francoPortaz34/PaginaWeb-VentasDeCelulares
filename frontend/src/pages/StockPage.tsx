import { Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ButtonLink } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { SearchInput } from '../components/SearchInput'
import { Segmented } from '../components/Segmented'
import { listDevices, type Device, type DeviceStatus } from '../devices/api'
import { Money } from '../components/Money'
import { BatteryIndicator } from '../devices/BatteryIndicator'
import { ConsignmentTag } from '../devices/ConsignmentTag'
import { CopyStockButton } from '../devices/CopyStockButton'
import { DeviceThumb } from '../devices/DeviceThumb'
import {
  DEFAULT_ORDER,
  DEVICE_ORDERS,
  parseOrder,
  sortDevices,
  type DeviceOrder,
} from '../devices/sort'
import { useLatestRate } from '../exchange-rates/useLatestRate'
import { INPUT_CLASS } from '../components/Field'
import { deviceName, deviceSpecs } from '../devices/format'
import { ImeiText } from '../devices/ImeiText'
import { StatusBadge } from '../devices/StatusBadge'
import { formatIsoDate } from '../lib/format'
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
  const order = parseOrder(params.get('orden'))
  const [search, setSearch] = useState(query)
  const rate = useLatestRate()
  const usdRate = rate.status === 'ready' ? Number(rate.rates.blue.rate) : null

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

  const setOrder = (value: DeviceOrder) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value === DEFAULT_ORDER) next.delete('orden')
        else next.set('orden', value)
        return next
      },
      { replace: true },
    )

  const { state } = useAsync(
    () => listDevices({ status: status === 'all' ? undefined : status, q: query || undefined }),
    `${status}|${query}`,
    'stock',
  )
  const devices = useMemo(
    () => (state.status === 'ready' ? sortDevices(state.data, order, usdRate) : []),
    [state, order, usdRate],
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

      <div className="mb-6 flex flex-col gap-4">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Buscar por IMEI, modelo o proveedor"
        />
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <Segmented label="Estado" options={FILTERS} value={status} onChange={setStatus} />
          <label className="flex items-center gap-2 text-sm">
            <span className="text-fg-muted shrink-0">Ordenar</span>
            <select
              value={order}
              onChange={(e) => setOrder(e.target.value as DeviceOrder)}
              className={`${INPUT_CLASS} min-h-11 cursor-pointer [color-scheme:dark] lg:w-56`}
            >
              {DEVICE_ORDERS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {state.status === 'loading' && <ListSkeleton />}
      {state.status === 'error' && <EmptyState message="No se pudo cargar el stock." />}
      {state.status === 'ready' &&
        (state.data.length === 0 ? (
          <EmptyState
            message={query ? 'No hay equipos que coincidan.' : 'No hay equipos en este estado.'}
            action={
              !query && status === 'available'
                ? { to: '/stock/nuevo', label: 'Cargar equipo' }
                : undefined
            }
          />
        ) : (
          <>
            <p className="text-fg-muted mb-3 text-sm">
              {state.data.length} {state.data.length === 1 ? 'equipo' : 'equipos'}
            </p>
            <DeviceTable devices={devices} />
            <DeviceCards devices={devices} />
          </>
        ))}
      {state.status !== 'loading' && <CopyStockButton />}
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
        <tbody className="stagger divide-line divide-y">
          {devices.map((device) => (
            <tr
              key={device.id}
              onClick={() => navigate(`/stock/${device.id}`)}
              className="hover:bg-surface cursor-pointer transition-colors"
            >
              <td className="px-5 py-4">
                <div className="flex items-center gap-3">
                  <DeviceThumb color={device.color} />
                  <div>
                    <Link
                      to={`/stock/${device.id}`}
                      className="font-medium"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {deviceName(device)}
                    </Link>
                    <p className="text-fg-muted flex items-center gap-2 text-xs">
                      {deviceSpecs(device)}
                      {device.battery_health && (
                        <BatteryIndicator percent={device.battery_health} />
                      )}
                      {device.ownership === 'consignment' && <ConsignmentTag />}
                    </p>
                  </div>
                </div>
              </td>
              <td className="text-fg-muted px-5 py-4">
                <ImeiText value={device.imei} />
              </td>
              <td className="text-fg-muted px-5 py-4 text-right">
                <Money amount={device.cost} currency={device.cost_currency} />
              </td>
              <td className="px-5 py-4 text-right font-medium">
                <Price device={device} />
              </td>
              <td className="text-fg-muted px-5 py-4">{formatIsoDate(device.received_on)}</td>
              <td className="px-5 py-4">
                <StatusBadge status={device.status} unpriced={!device.price} />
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
    <ul className="stagger flex flex-col gap-3 md:hidden">
      {devices.map((device) => (
        <li key={device.id}>
          <Link
            to={`/stock/${device.id}`}
            className="border-line bg-surface active:bg-surface-raised block rounded-2xl border p-4"
          >
            <div className="flex items-start gap-3">
              <DeviceThumb color={device.color} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{deviceName(device)}</p>
                <p className="text-fg-muted flex flex-wrap items-center gap-x-2 text-sm">
                  {deviceSpecs(device)}
                  {device.battery_health && <BatteryIndicator percent={device.battery_health} />}
                  {device.ownership === 'consignment' && <ConsignmentTag />}
                </p>
              </div>
              <StatusBadge status={device.status} unpriced={!device.price} />
            </div>
            <div className="mt-4 flex items-end justify-between gap-3">
              <ImeiText value={device.imei} className="text-fg-muted" />
              <p className="text-accent text-lg font-semibold">
                <Price device={device} />
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Precio de venta, o un guion si todavía no tiene (el estado ya lo avisa). */
function Price({ device }: { device: Device }) {
  return device.price && device.price_currency ? (
    <Money amount={device.price} currency={device.price_currency} />
  ) : (
    <span className="text-fg-muted">—</span>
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
