import { Check, Copy, FileSpreadsheet, MessageCircle, Save, ShieldAlert } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import {
  downloadExport,
  getAccount,
  renameBusiness,
  type Account,
  type PaymentSettings,
} from '../account/api'
import {
  billingLabel,
  exportFileName,
  whatsappLink,
  type Billing,
  type BillingState,
} from '../account/format'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { EmptyState } from '../components/EmptyState'
import { Field, INPUT_CLASS } from '../components/Field'
import { Money } from '../components/Money'
import { PageHeader } from '../components/PageHeader'
import { formatIsoDate, formatMoney, todayIso } from '../lib/format'
import { downloadFile } from '../sales/receipt'
import { useAsync } from '../lib/useAsync'

const STATE_STYLES: Record<BillingState, string> = {
  paid: 'border-success/30 text-success',
  due: 'border-accent/35 text-accent',
  overdue: 'border-danger/40 text-danger',
}

export function AccountPage() {
  const { state } = useAsync(getAccount, 'account', 'mi-cuenta')

  return (
    <>
      <PageHeader title="Mi cuenta" description="Tu suscripción y cómo pagarla." />
      {state.status === 'loading' && <div className="bg-surface h-48 animate-pulse rounded-2xl" />}
      {state.status === 'error' && <EmptyState message="No se pudo cargar tu cuenta." />}
      {state.status === 'ready' && <AccountDetails account={state.data} />}
    </>
  )
}

function AccountDetails({ account }: { account: Account }) {
  const { billing } = account
  // Se actualiza al guardarlo, sin volver a cargar la pantalla.
  const [businessName, setBusinessName] = useState(account.business_name)

  return (
    <div className="flex flex-col gap-4">
      {account.status === 'suspended' && (
        <Card className="border-danger/40">
          <p className="text-danger flex items-center gap-2 font-semibold">
            <ShieldAlert className="size-5" aria-hidden />
            Cuenta suspendida
          </p>
          <p className="text-fg-muted mt-2 text-sm">
            Tus datos se conservan. Cuando se registre el pago, la cuenta se reactiva y volvés a
            usar todo como antes.
          </p>
        </Card>
      )}

      <BusinessNameForm name={businessName} onSaved={setBusinessName} />

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-fg-muted text-sm">{businessName}</p>
            <h2 className="mt-1 text-lg font-semibold">Suscripción mensual</h2>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${STATE_STYLES[billing.state]}`}
          >
            <span className="size-1.5 rounded-full bg-current" aria-hidden />
            {billingLabel(billing)}
          </span>
        </div>

        <dl className="mt-5 grid gap-4 sm:grid-cols-2">
          <Item label="Cuota mensual">
            {account.monthly_fee ? (
              <Money amount={account.monthly_fee} currency={account.fee_currency} />
            ) : (
              <span className="text-fg-muted">A definir</span>
            )}
          </Item>
          <Item label={dueLabel(billing)}>
            <span className={billing.state === 'overdue' ? 'text-danger' : ''}>
              {formatIsoDate(billing.due_date)}
            </span>
          </Item>
        </dl>

        <p className="text-fg-muted mt-5 text-sm">
          {billing.trial ? 'Después de la prueba, la cuota' : 'La cuota'} vence todos los meses el
          día {dueDay(billing.due_date)}. Si el pago no se registra a tiempo, la cuenta queda
          suspendida temporalmente.
        </p>
      </Card>

      <HowToPay
        settings={account.payment_settings}
        businessName={businessName}
        dueDate={billing.due_date}
      />

      <ExportCard businessName={businessName} />

      <Card>
        <h2 className="font-semibold">Pagos registrados</h2>
        {account.payments.length === 0 ? (
          <p className="text-fg-muted mt-3 text-sm">Todavía no hay pagos registrados.</p>
        ) : (
          <ul className="divide-line mt-3 divide-y">
            {account.payments.map((payment) => (
              <li key={payment.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">Cuota del {formatIsoDate(payment.covers_from)}</p>
                  <p className="text-fg-muted text-xs">
                    Pagado el {formatIsoDate(payment.paid_on)}
                  </p>
                </div>
                <p className="font-semibold tabular-nums">
                  {formatMoney(payment.amount, payment.currency)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

function dueLabel({ state, trial }: Billing): string {
  if (trial) return 'Prueba gratis hasta el'
  return state === 'overdue' ? 'Venció el' : 'Próximo vencimiento'
}

/** "2027-01-31" → "31 (o el último día del mes, si es más corto)" */
function dueDay(dueDate: string): string {
  const day = Number(dueDate.slice(8, 10))
  return day > 28 ? `${day} (o el último día del mes, si es más corto)` : String(day)
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-line bg-canvas/40 rounded-xl border px-4 py-3">
      <dt className="text-fg-muted text-xs font-medium">{label}</dt>
      <dd className="mt-1 text-lg font-semibold">{children}</dd>
    </div>
  )
}

interface HowToPayProps {
  settings: PaymentSettings
  businessName: string
  dueDate: string
}

function HowToPay({ settings, businessName, dueDate }: HowToPayProps) {
  const { alias, cbu, holder, whatsapp } = settings
  const configured = alias || cbu

  return (
    <Card>
      <h2 className="font-semibold">Cómo pagar</h2>
      {configured ? (
        <>
          <p className="text-fg-muted mt-1 text-sm">Transferí la cuota a esta cuenta.</p>
          <dl className="mt-4 flex flex-col gap-3">
            {alias && <CopyRow label="Alias" value={alias} />}
            {cbu && <CopyRow label="CBU" value={cbu} mono />}
            {holder && (
              <div>
                <dt className="text-fg-muted text-xs font-medium">Titular</dt>
                <dd className="mt-1">{holder}</dd>
              </div>
            )}
          </dl>
        </>
      ) : (
        <p className="text-fg-muted mt-2 text-sm">
          Consultá al administrador cómo pagar la suscripción.
        </p>
      )}
      {whatsapp && (
        <a
          href={whatsappLink(whatsapp, businessName, dueDate)}
          target="_blank"
          rel="noreferrer"
          className="bg-accent text-accent-fg hover:bg-accent-hover mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition-colors"
        >
          <MessageCircle className="size-4" aria-hidden />
          Ya pagué, enviar comprobante
        </a>
      )}
    </Card>
  )
}

function CopyRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    await navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="border-line flex items-center justify-between gap-3 rounded-xl border px-4 py-3">
      <div className="min-w-0">
        <dt className="text-fg-muted text-xs font-medium">{label}</dt>
        <dd className={`mt-1 font-semibold break-all ${mono ? 'font-mono text-sm' : ''}`}>
          {value}
        </dd>
      </div>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copiar ${label}`}
        className="text-accent hover:bg-surface-raised flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium"
      >
        {copied ? (
          <Check className="size-4" aria-hidden />
        ) : (
          <Copy className="size-4" aria-hidden />
        )}
        {copied ? 'Copiado' : 'Copiar'}
      </button>
    </div>
  )
}

function ExportCard({ businessName }: { businessName: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  const handleDownload = async () => {
    setBusy(true)
    setError(false)
    try {
      const blob = await downloadExport()
      downloadFile(new File([blob], exportFileName(businessName, todayIso()), { type: blob.type }))
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <h2 className="font-semibold">Tus datos</h2>
      <p className="text-fg-muted mt-1 text-sm">
        Descargá todo lo que cargaste en un Excel: stock, ventas, gastos y clientes.
      </p>
      <Button type="button" onClick={handleDownload} disabled={busy} className="mt-4">
        <FileSpreadsheet className="size-4" aria-hidden />
        {busy ? 'Preparando…' : 'Descargar mis datos (Excel)'}
      </Button>
      {error && (
        <p role="alert" className="text-danger mt-3 text-sm">
          No se pudo descargar. Probá de nuevo en un momento.
        </p>
      )}
    </Card>
  )
}

function BusinessNameForm({ name, onSaved }: { name: string; onSaved: (name: string) => void }) {
  const [value, setValue] = useState(name)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const changed = value.trim() !== name

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      const saved = await renameBusiness(value.trim())
      setValue(saved.name)
      onSaved(saved.name)
      setMessage({ ok: true, text: 'Nombre guardado.' })
    } catch {
      setMessage({ ok: false, text: 'No se pudo guardar el nombre.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-1 md:flex-row md:items-start md:gap-3"
      >
        <div className="flex-1">
          <Field
            label="Nombre de tu negocio"
            error={message && !message.ok ? message.text : null}
            hint={message?.ok ? message.text : undefined}
          >
            {({ id, describedBy }) => (
              <input
                id={id}
                value={value}
                maxLength={80}
                onChange={(e) => setValue(e.target.value)}
                aria-describedby={describedBy}
                autoComplete="organization"
                className={INPUT_CLASS}
              />
            )}
          </Field>
        </div>
        <Button type="submit" disabled={busy || !value.trim() || !changed} className="md:mt-7">
          <Save className="size-4" aria-hidden />
          {busy ? 'Guardando…' : 'Guardar'}
        </Button>
      </form>
    </Card>
  )
}
