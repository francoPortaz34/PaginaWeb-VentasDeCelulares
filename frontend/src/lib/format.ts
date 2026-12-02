const ars = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' })

export function formatArs(amount: number): string {
  return ars.format(amount)
}

/** Fecha ISO (AAAA-MM-DD) a DD/MM/AAAA, sin pasar por zonas horarias. */
export function formatIsoDate(iso: string): string {
  const [year, month, day] = iso.split('-')
  return `${day}/${month}/${year}`
}
