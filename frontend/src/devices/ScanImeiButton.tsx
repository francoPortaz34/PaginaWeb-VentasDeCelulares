import { Camera } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { createPortal } from 'react-dom'

// El lector (y su librería) se descarga recién al abrir la cámara.
const ImeiScanner = lazy(() => import('./ImeiScanner'))

const canUseCamera = () =>
  typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

/** Botón con una cámara que abre el lector y completa el IMEI al leerlo. */
export function ScanImeiButton({ onScan }: { onScan: (imei: string) => void }) {
  const [open, setOpen] = useState(false)
  if (!canUseCamera()) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Escanear el IMEI con la cámara"
        title="Escanear con la cámara"
        className="border-line bg-surface-raised text-accent hover:border-accent/60 flex size-12 shrink-0 items-center justify-center rounded-xl border transition-colors"
      >
        <Camera className="size-5" aria-hidden />
      </button>
      {open && (
        <Suspense
          fallback={createPortal(<div className="fixed inset-0 z-50 bg-black" />, document.body)}
        >
          <ImeiScanner
            onClose={() => setOpen(false)}
            onDetected={(imei) => {
              setOpen(false)
              onScan(imei)
            }}
          />
        </Suspense>
      )}
    </>
  )
}
