import {
  BanknoteArrowDown,
  ChartLine,
  CircleUser,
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
  { path: '/mi-cuenta', label: 'Mi cuenta', icon: CircleUser },
]

/** Lo único que ve un comercio suspendido: cuánto debe y cómo pagar. */
export const ACCOUNT_PATH = '/mi-cuenta'
const ACCOUNT_ITEM = BUSINESS_ITEMS.find((item) => item.path === ACCOUNT_PATH)!

const ADMIN_ITEM: NavItem = { path: '/admin', label: 'Admin', icon: ShieldCheck }

/** Secciones visibles para el usuario: las del negocio y, si es administrador, el panel. */
export function navItemsFor(me: Me): readonly NavItem[] {
  const status = me.business?.status
  const business =
    status === 'active' ? BUSINESS_ITEMS : status === 'suspended' ? [ACCOUNT_ITEM] : []
  return me.is_admin ? [...business, ADMIN_ITEM] : business
}

/** Secciones fijas en la barra del celular; el resto va en "Más". */
const MOBILE_PRIMARY_PATHS = ['/', '/stock', '/ventas']

/** Reparte las secciones del celular entre la barra y el menú "Más". */
export function splitMobileNav(items: readonly NavItem[]): {
  primary: NavItem[]
  more: NavItem[]
} {
  return {
    primary: items.filter((item) => MOBILE_PRIMARY_PATHS.includes(item.path)),
    more: items.filter((item) => !MOBILE_PRIMARY_PATHS.includes(item.path)),
  }
}

/** Altas que se ofrecen desde el botón central del celular. */
export const CREATE_ACTIONS: readonly NavItem[] = [
  { path: '/ventas/nueva', label: 'Nueva venta', icon: Receipt },
  { path: '/stock/nuevo', label: 'Cargar equipo', icon: Smartphone },
  { path: '/gastos/nuevo', label: 'Registrar gasto', icon: BanknoteArrowDown },
]
