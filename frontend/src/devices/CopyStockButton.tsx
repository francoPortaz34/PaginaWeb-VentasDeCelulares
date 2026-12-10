import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '../auth/context'
import { Button } from '../components/Button'
import { copyText } from '../lib/clipboard'
import { listDevices } from './api'
import { stockShareText } from './shareList'

type Status = 'idle' | 'copying' | 'copied' | 'empty' | 'error'

const MESSAGES: Partial<Record<Status, string>> = {
  copied: 'Lista copiada: pegala en el chat con el cliente.',
  empty: 'No hay equipos disponibles con precio para copiar.',
  error: 'No se pudo copiar la lista. Probá de nuevo.',
}

/**
 * Copia la lista de equipos a la venta para mandársela a un cliente. Siempre usa
 * los disponibles con precio, sin importar el filtro o la búsqueda de la pantalla.
 */
export function CopyStockButton() {
  const auth = useAuth()
  const businessName = auth.status === 'signed-in' ? (auth.me.business?.name ?? null) : null
  const [status, setStatus] = useState<Status>('idle')

  // El aviso se va solo después de unos segundos.
  useEffect(() => {
    if (status === 'idle' || status === 'copying') return
    const timer = setTimeout(() => setStatus('idle'), 4000)
    return () => clearTimeout(timer)
  }, [status])

  const copy = async () => {
    setStatus('copying')
    try {
      const text = stockShareText(await listDevices({ status: 'available' }), businessName)
      if (text === null) {
        setStatus('empty')
        return
      }
      await copyText(text)
      setStatus('copied')
    } catch {
      setStatus('error')
    }
  }

  const message = MESSAGES[status]
  return (
    <div className="mt-6 flex flex-col items-center gap-2 pb-4">
      <Button variant="secondary" onClick={copy} disabled={status === 'copying'}>
        {status === 'copied' ? (
          <Check className="text-accent size-4" aria-hidden />
        ) : (
          <Copy className="size-4" aria-hidden />
        )}
        {status === 'copying' ? 'Copiando…' : 'Copiar lista'}
      </Button>
      <p
        aria-live="polite"
        className={`min-h-5 text-center text-sm ${status === 'error' ? 'text-danger' : 'text-fg-muted'}`}
      >
        {message ?? 'Los equipos disponibles con su precio, para mandarle a un cliente.'}
      </p>
    </div>
  )
}
