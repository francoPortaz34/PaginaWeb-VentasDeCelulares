import { ChartLine, House, Receipt, Smartphone, Users, type LucideIcon } from 'lucide-react'

export interface NavItem {
  path: string
  label: string
  icon: LucideIcon
}

/** Única fuente de las secciones: la usan el menú lateral y el inferior. */
export const NAV_ITEMS: readonly NavItem[] = [
  { path: '/', label: 'Inicio', icon: House },
  { path: '/stock', label: 'Stock', icon: Smartphone },
  { path: '/ventas', label: 'Ventas', icon: Receipt },
  { path: '/ganancias', label: 'Ganancias', icon: ChartLine },
  { path: '/clientes', label: 'Clientes', icon: Users },
]
