import { Download, Share2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../components/Button'
import type { Sale } from './api'
import { formatSaleNumber } from './format'
import { canShareFiles, downloadFile, receiptFile } from './receipt'

/** Descargar el comprobante en PDF o, en el celular, compartirlo (WhatsApp, correo...). */
export function ReceiptActions({ sale }: { sale: Sale }) {
  const [busy, setBusy] = useState<'download' | 'share' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const shareable = canShareFiles()

  const run = async (kind: 'download' | 'share') => {
    setBusy(kind)
    setError(null)
    try {
      const file = await receiptFile(sale)
      if (kind === 'download') {
        downloadFile(file)
      } else {
        await navigator.share({
          files: [file],
          title: `Comprobante ${formatSaleNumber(sale.number)}`,
        })
      }
    } catch (e) {
      // Cerrar el menú de compartir no es un error.
      if (!(e instanceof DOMException && e.name === 'AbortError')) {
        setError(e instanceof Error ? e.message : 'No se pudo generar el comprobante')
      }
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap gap-3">
        {shareable && (
          <Button onClick={() => run('share')} disabled={busy !== null}>
            <Share2 className="size-4" aria-hidden />
            {busy === 'share' ? 'Preparando…' : 'Compartir comprobante'}
          </Button>
        )}
        <Button
          variant={shareable ? 'secondary' : 'primary'}
          onClick={() => run('download')}
          disabled={busy !== null}
        >
          <Download className="size-4" aria-hidden />
          {busy === 'download' ? 'Generando…' : 'Descargar comprobante'}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-danger mt-2 text-sm">
          {error}
        </p>
      )}
    </div>
  )
}
