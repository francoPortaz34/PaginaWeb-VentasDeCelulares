import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser'
import { BarcodeFormat, DecodeHintType } from '@zxing/library'
import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { imeiFromBarcode } from './imei'

interface ImeiScannerProps {
  onDetected: (imei: string) => void
  onClose: () => void
}

// Las etiquetas de las cajas usan Code 128; algunas traen QR o Code 39.
const HINTS = new Map<DecodeHintType, unknown>([
  [
    DecodeHintType.POSSIBLE_FORMATS,
    [BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.QR_CODE],
  ],
  [DecodeHintType.TRY_HARDER, true],
])

// Cámara trasera y buena resolución: las barras del IMEI son finas.
const CONSTRAINTS: MediaStreamConstraints = {
  audio: false,
  video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
}

function cameraError(error: unknown): string {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'No hay permiso para usar la cámara. Habilitalo en la configuración del navegador y probá de nuevo.'
  if (name === 'NotFoundError' || name === 'OverconstrainedError')
    return 'No se encontró una cámara en este dispositivo.'
  if (name === 'NotReadableError') return 'La cámara está en uso por otra aplicación.'
  return 'No se pudo abrir la cámara.'
}

/**
 * Lector del código de barras del IMEI con la cámara. Ignora los demás códigos de
 * la etiqueta (serie, EID, UPC) y se cierra solo al leer un IMEI válido.
 */
export default function ImeiScanner({ onDetected, onClose }: ImeiScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [wrongCode, setWrongCode] = useState(false)
  // Siempre las últimas funciones, sin reiniciar la cámara si cambian.
  const handlers = useRef({ onDetected, onClose })
  useEffect(() => {
    handlers.current = { onDetected, onClose }
  })

  useEffect(() => {
    let controls: IScannerControls | null = null
    let done = false
    const reader = new BrowserMultiFormatReader(HINTS, { delayBetweenScanAttempts: 150 })

    const start = () =>
      reader
        .decodeFromConstraints(CONSTRAINTS, videoRef.current!, (result, _error, ctrl) => {
          if (!result || done) return
          const imei = imeiFromBarcode(result.getText())
          if (!imei) {
            setWrongCode(true)
            return
          }
          done = true
          ctrl.stop()
          navigator.vibrate?.(80)
          handlers.current.onDetected(imei)
        })
        .then((started) => {
          // Si se cerró mientras se pedía permiso, se apaga enseguida.
          if (done) started.stop()
          else controls = started
        })
        .catch((e: unknown) => !done && setError(cameraError(e)))

    // Arranca un instante después: si el componente se desmonta enseguida (React lo
    // hace en desarrollo), la cámara ni se abre y no le pisa el video al siguiente.
    const timer = setTimeout(start, 0)

    return () => {
      done = true
      clearTimeout(timer)
      controls?.stop()
    }
  }, [])

  // Escape cierra, como cualquier ventana.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && handlers.current.onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // En body: dentro del formulario, la animación de los pasos (transform) lo
  // encerraría en la tarjeta en vez de cubrir la pantalla.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Escanear IMEI"
      className="fixed inset-0 z-50 flex flex-col bg-black"
    >
      <div className="flex items-center justify-between gap-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
        <h2 className="font-semibold">Escanear IMEI</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar cámara"
          className="text-fg hover:bg-surface-raised flex size-11 items-center justify-center rounded-full"
        >
          <X className="size-6" aria-hidden />
        </button>
      </div>

      <div className="relative flex-1 overflow-hidden">
        <video
          ref={videoRef}
          muted
          playsInline
          className="absolute inset-0 size-full object-cover"
        />
        {!error && (
          // Recuadro guía: el resto se oscurece para marcar dónde apuntar.
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="border-accent relative h-28 w-[85%] max-w-md rounded-2xl border-2 shadow-[0_0_0_100vmax_rgba(0,0,0,0.55)]">
              <div className="bg-accent/80 absolute inset-x-4 top-1/2 h-0.5 animate-pulse" />
            </div>
          </div>
        )}
      </div>

      <div className="px-6 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center text-sm">
        {error ? (
          <p role="alert" className="text-danger">
            {error}
          </p>
        ) : (
          <>
            <p>Apuntá al código de barras que dice IMEI en la etiqueta de la caja.</p>
            <p aria-live="polite" className="text-fg-muted mt-1 min-h-5">
              {wrongCode ? 'Ese código no es un IMEI: probá con el que dice IMEI.' : ''}
            </p>
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}
