import { ArrowLeft, Ban } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { EmptyState } from '../components/EmptyState'
import { Field, INPUT_CLASS } from '../components/Field'
import { PageHeader } from '../components/PageHeader'
import { BatteryIndicator } from '../devices/BatteryIndicator'
import { deviceDetails, deviceName, deviceSpecs } from '../devices/format'
import { ImeiText } from '../devices/ImeiText'
import { formatIsoDate, formatMoney } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { getSale, voidSale, type Sale } from '../sales/api'
import { formatSaleNumber, isVoided, paymentDescription, profitIn } from '../sales/format'
import { ReceiptActions } from '../sales/ReceiptActions'

export function SaleDetailPage() {
  const { id = '' } = useParams()
  const { state, reload } = useAsync(() => getSale(id), id, 'venta')

  return (
    <>
      <Link
        to="/ventas"
        className="text-fg-muted hover:text-fg mb-4 inline-flex items-center gap-2 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Volver a ventas
      </Link>

      {state.status === 'loading' && <div className="bg-surface h-64 animate-pulse rounded-2xl" />}
      {state.status === 'error' && <EmptyState message="No se encontró la venta." />}
      {state.status === 'ready' && <SaleDetail sale={state.data} onVoided={reload} />}
    </>
  )
}

function SaleDetail({ sale, onVoided }: { sale: Sale; onVoided: () => void }) {
  const voided = isVoided(sale)
  const otherCurrency = sale.currency === 'USD' ? 'ARS' : 'USD'

  return (
    <div className="max-w-2xl">
      <PageHeader
        title={`Venta ${formatSaleNumber(sale.number)}`}
        description={`${formatIsoDate(sale.sold_on)} · ${deviceName(sale.device)} · ${deviceDetails(sale.device)}`}
      />

      {voided && (
        <p className="border-danger/30 bg-danger/5 text-danger mb-6 rounded-xl border px-4 py-3 text-sm">
          Venta anulada el {new Date(sale.voided_at!).toLocaleDateString('es-AR')}
          {sale.void_reason ? `: ${sale.void_reason}.` : '.'} No cuenta en las ganancias.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <p className="text-fg-muted text-sm">Precio final</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums">
            {formatMoney(sale.price, sale.currency)}
          </p>
          <p className="text-fg-muted mt-1 text-sm">
            {sale.trade_in
              ? `Saldo ${formatMoney(sale.amount_paid, sale.currency)} · ${paymentDescription(sale)}`
              : paymentDescription(sale)}
          </p>
        </Card>
        <Card>
          <p className="text-fg-muted text-sm">Ganancia</p>
          <p
            className={`mt-2 text-3xl font-semibold tabular-nums ${voided ? 'text-fg-muted line-through' : 'text-accent'}`}
          >
            {formatMoney(sale.profit, sale.currency)}
          </p>
          <p className="text-fg-muted mt-1 text-sm tabular-nums">
            ≈ {formatMoney(profitIn(sale, otherCurrency), otherCurrency)}
          </p>
        </Card>
      </div>

      <Card className="mt-4">
        <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
          <Item label="Cliente">
            <Link
              to={`/clientes/${sale.customer.id}`}
              className="text-accent hover:text-accent-hover"
            >
              {sale.customer.full_name}
            </Link>
            {sale.customer.phone && <span className="text-fg-muted"> · {sale.customer.phone}</span>}
          </Item>
          <Item label="Equipo">
            <Link to={`/stock/${sale.device.id}`} className="text-accent hover:text-accent-hover">
              {deviceName(sale.device)}
            </Link>
            <ImeiText value={sale.device.imei} className="text-fg-muted block" />
          </Item>
          {sale.trade_in && (
            <Item label="Parte de pago">
              <Link
                to={`/stock/${sale.trade_in.device_id}`}
                className="text-accent hover:text-accent-hover"
              >
                {deviceName(sale.trade_in)}
              </Link>
              <span className="text-fg-muted"> · {deviceSpecs(sale.trade_in)}</span>
              {sale.trade_in.battery_health && (
                <span className="ml-2">
                  <BatteryIndicator percent={sale.trade_in.battery_health} />
                </span>
              )}
              <span className="block tabular-nums">
                Valor reconocido: {formatMoney(sale.trade_in.value, sale.currency)}
              </span>
              <ImeiText value={sale.trade_in.imei} className="text-fg-muted block" />
            </Item>
          )}
          <Item label="Costo del equipo">{formatMoney(sale.cost, sale.cost_currency)}</Item>
          <Item label="Cotización del dólar usada">{formatMoney(sale.exchange_rate, 'ARS')}</Item>
          <Item label="Garantía">
            {sale.warranty_months
              ? `${sale.warranty_months} ${sale.warranty_months === 1 ? 'mes' : 'meses'}`
              : 'Sin garantía'}
          </Item>
          {sale.notes && <Item label="Notas">{sale.notes}</Item>}
        </dl>
      </Card>

      {!voided && <ReceiptActions sale={sale} />}

      {!voided && <VoidSale saleId={sale.id} hasTradeIn={!!sale.trade_in} onVoided={onVoided} />}
    </div>
  )
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-fg-muted text-xs tracking-wide uppercase">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  )
}

function VoidSale({
  saleId,
  hasTradeIn,
  onVoided,
}: {
  saleId: string
  hasTradeIn: boolean
  onVoided: () => void
}) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!open) {
    return (
      <Button variant="danger" onClick={() => setOpen(true)} className="mt-6">
        <Ban className="size-4" aria-hidden />
        Anular venta
      </Button>
    )
  }

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await voidSale(saleId, reason.trim() || null)
      onVoided()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo anular la venta')
      setBusy(false)
    }
  }

  return (
    <Card className="border-danger/30 mt-6">
      <h2 className="font-semibold">Anular venta</h2>
      <p className="text-fg-muted mt-1 mb-4 text-sm">
        La venta queda registrada como anulada, deja de contar en las ganancias y el equipo vuelve a
        estar disponible.
        {hasTradeIn &&
          ' El iPhone que entregó el cliente se da de baja del stock (se le devuelve).'}
      </p>
      <Field label="Motivo (opcional)" error={error}>
        {({ id, describedBy }) => (
          <input
            id={id}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            aria-describedby={describedBy}
            placeholder="Ej.: devolución, carga por error"
            maxLength={500}
            autoFocus
            className={INPUT_CLASS}
          />
        )}
      </Field>
      <div className="flex gap-3">
        <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
          Cancelar
        </Button>
        <Button variant="danger" onClick={confirm} disabled={busy}>
          {busy ? 'Anulando…' : 'Confirmar anulación'}
        </Button>
      </div>
    </Card>
  )
}
