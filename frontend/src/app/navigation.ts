import {
  BanknoteArrowDown,
  ChartLine,
  House,
  Receipt,
  ShieldCheck,
  Smartphone,
  Truck,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { Me } from '../auth/context'

export interface NavItem {
  path: string
  label: string
  icon: LucideIcon
}

const BUSINESS_ITEMS: readonly NavItem[] = [
  { path: '/', label: 'Inicio', icon: House },
  { path: '/stock', label: 'Stock', icon: Smartphone },
  { path: '/ventas', label: 'Ventas', icon: Receipt },
  { path: '/gastos', label: 'Gastos', icon: BanknoteArrowDown },
  { path: '/ganancias', label: 'Ganancias', icon: ChartLine },
  { path: '/clientes', label: 'Clientes', icon: Users },
  { path: '/proveedores', label: 'Proveedores', icon: Truck },
]

const ADMIN_ITEM: NavItem = { path: '/admin', label: 'Admin', icon: ShieldCheck }

/** Secciones visibles para el usuario: las del negocio y, si es administrador, el panel. */
export function navItemsFor(me: Me): readonly NavItem[] {
  const business = me.business?.status === 'active' ? BUSINESS_ITEMS : []
  return me.is_admin ? [...business, ADMIN_ITEM] : business
}
