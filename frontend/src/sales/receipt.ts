import { getReceipt, type Sale } from './api'

export const receiptFileName = (sale: Pick<Sale, 'number'>) =>
  `comprobante-${String(sale.number).padStart(4, '0')}.pdf`

export async function receiptFile(sale: Sale): Promise<File> {
  const blob = await getReceipt(sale.id)
  return new File([blob], receiptFileName(sale), { type: 'application/pdf' })
}

/** Si el dispositivo puede compartir archivos (celulares, sobre todo). */
export function canShareFiles(): boolean {
  if (typeof navigator.canShare !== 'function') return false
  const probe = new File([''], 'comprobante.pdf', { type: 'application/pdf' })
  return navigator.canShare({ files: [probe] })
}

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  URL.revokeObjectURL(url)
}
