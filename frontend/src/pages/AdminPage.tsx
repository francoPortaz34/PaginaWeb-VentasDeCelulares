import { Ban, Play, Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import {
  createBusiness,
  listBusinesses,
  reactivateBusiness,
  suspendBusiness,
  type Business,
  type BusinessInput,
} from '../admin/api'
import { BILLING_LABELS, type BillingState } from '../account/format'
import { BillingControls } from '../admin/BillingControls'
import { PaymentSettingsCard } from '../admin/PaymentSettingsCard'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { EmptyState } from '../components/EmptyState'
import { Field, INPUT_CLASS } from '../components/Field'
import { PageHeader } from '../components/PageHeader'
import { formatIsoDate, formatMoney } from '../lib/format'
import { useAsync } from '../lib/useAsync'

export function AdminPage() {
  const { state, reload } = useAsync(listBusinesses, 'businesses')

  return (
    <>
      <PageHeader
        title="Administración"
        description="Comercios con acceso al sistema. Solo vos ves esta sección."
      />

      <NewBusinessForm onCreated={reload} />
      <PaymentSettingsCard />

      <h2 className="mt-10 mb-4 text-lg font-semibold">Comercios</h2>
      {state.status === 'loading' && <div className="bg-surface h-32 animate-pulse rounded-2xl" />}
      {state.status === 'error' && <EmptyState message="No se pudieron cargar los comercios." />}
      {state.status === 'ready' &&
        (state.data.length === 0 ? (
          <EmptyState message="Todavía no hay comercios dados de alta." />
        ) : (
          <ul className="stagger flex flex-col gap-3">
            {sortByBilling(state.data).map((business) => (
              <BusinessRow key={business.id} business={business} onChange={reload} />
            ))}
          </ul>
        ))}
    </>
  )
}

// Primero los que deben, para cobrar sin buscar.
const BILLING_ORDER: Record<BillingState, number> = { overdue: 0, due: 1, paid: 2 }

const sortByBilling = (businesses: Business[]) =>
  [...businesses].sort((a, b) => BILLING_ORDER[a.billing.state] - BILLING_ORDER[b.billing.state])

const BILLING_STYLES: Record<BillingState, string> = {
  paid: 'border-success/30 text-success',
  due: 'border-accent/35 text-accent',
  overdue: 'border-danger/40 text-danger',
}

const EMPTY: BusinessInput = { business_name: '', owner_name: '', owner_email: '' }

function NewBusinessForm({ onCreated }: { onCreated: () => void }) {
  const [values, setValues] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const complete = Object.values(values).every((v) => v.trim())

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      const created = await createBusiness(values)
      setValues(EMPTY)
      setMessage({ ok: true, text: `Invitación enviada a ${created.owner_email}.` })
      onCreated()
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : 'No se pudo crear' })
    } finally {
      setBusy(false)
    }
  }

  const input = (field: keyof BusinessInput, label: string, type = 'text') => (
    <Field label={label}>
      {({ id, describedBy }) => (
        <input
          id={id}
          type={type}
          value={values[field]}
          onChange={(e) => setValues((current) => ({ ...current, [field]: e.target.value }))}
          aria-describedby={describedBy}
          autoComplete="off"
          className={INPUT_CLASS}
        />
      )}
    </Field>
  )

  return (
    <Card>
      <h2 className="font-semibold">Alta de comercio</h2>
      <p className="text-fg-muted mt-1 mb-5 text-sm">
        El dueño recibe un correo para definir su contraseña y entrar.
      </p>
      <form onSubmit={handleSubmit} className="grid gap-x-4 md:grid-cols-3">
        {input('business_name', 'Nombre del comercio')}
        {input('owner_name', 'Nombre del dueño')}
        {input('owner_email', 'Correo del dueño', 'email')}
        <div className="flex flex-col gap-3 md:col-span-3 md:flex-row md:items-center">
          <Button type="submit" disabled={busy || !complete}>
            <Send className="size-4" aria-hidden />
            {busy ? 'Enviando…' : 'Crear e invitar'}
          </Button>
          {message && (
            <p role="status" className={`text-sm ${message.ok ? 'text-success' : 'text-danger'}`}>
              {message.text}
            </p>
          )}
        </div>
      </form>
    </Card>
  )
}

function BusinessRow({ business, onChange }: { business: Business; onChange: () => void }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const suspended = business.status === 'suspended'

  const run = async (action: (id: string) => Promise<Business>) => {
    setBusy(true)
    try {
      await action(business.id)
      onChange()
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  return (
    <li className="border-line bg-surface flex flex-col gap-4 rounded-2xl border p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">{business.name}</p>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                suspended ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success'
              }`}
            >
              {suspended ? 'Suspendido' : 'Activo'}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${BILLING_STYLES[business.billing.state]}`}
            >
              <span className="size-1.5 rounded-full bg-current" aria-hidden />
              {BILLING_LABELS[business.billing.state]}
            </span>
          </div>
          <p className="text-fg-muted mt-1 truncate text-sm">
            {business.owner_name ?? 'Sin dueño'}
            {business.owner_email ? ` · ${business.owner_email}` : ''} · alta el{' '}
            {new Date(business.created_at).toLocaleDateString('es-AR')}
          </p>
          <p className="text-fg-muted mt-1 text-sm">
            Cuota:{' '}
            <span className="text-fg tabular-nums">
              {business.monthly_fee
                ? formatMoney(business.monthly_fee, business.fee_currency)
                : 'a definir'}
            </span>
            {' · '}
            {business.paid_through
              ? `pagado hasta el ${formatIsoDate(business.paid_through)}`
              : 'sin pagos'}
          </p>
        </div>

        <div className="flex shrink-0 gap-2">
          {suspended ? (
            <Button variant="secondary" onClick={() => run(reactivateBusiness)} disabled={busy}>
              <Play className="size-4" aria-hidden />
              Reactivar
            </Button>
          ) : confirming ? (
            <>
              <Button variant="ghost" onClick={() => setConfirming(false)} disabled={busy}>
                Cancelar
              </Button>
              <Button variant="danger" onClick={() => run(suspendBusiness)} disabled={busy}>
                Confirmar suspensión
              </Button>
            </>
          ) : (
            <Button variant="danger" onClick={() => setConfirming(true)}>
              <Ban className="size-4" aria-hidden />
              Suspender
            </Button>
          )}
        </div>
      </div>
      <BillingControls business={business} onChange={onChange} />
    </li>
  )
}
