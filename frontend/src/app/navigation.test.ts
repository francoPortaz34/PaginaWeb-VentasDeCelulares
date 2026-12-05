import { describe, expect, it } from 'vitest'
import type { Me } from '../auth/context'
import { navItemsFor, splitMobileNav } from './navigation'

const owner: Me = {
  email: 'local@example.com',
  name: 'Local',
  is_admin: false,
  business: {
    name: 'Local',
    status: 'active',
    billing: { state: 'paid', next_month: '2027-01-01', due_date: '2027-01-05' },
  },
}

describe('splitMobileNav', () => {
  it('deja Inicio, Stock y Ventas en la barra y el resto en "Más"', () => {
    const { primary, more } = splitMobileNav(navItemsFor(owner))
    expect(primary.map((item) => item.label)).toEqual(['Inicio', 'Stock', 'Ventas'])
    expect(more.map((item) => item.label)).toEqual([
      'Gastos',
      'Ganancias',
      'Clientes',
      'Proveedores',
      'Mi cuenta',
    ])
  })

  it('un comercio suspendido solo ve "Mi cuenta"', () => {
    const suspended: Me = { ...owner, business: { ...owner.business!, status: 'suspended' } }
    expect(navItemsFor(suspended).map((item) => item.label)).toEqual(['Mi cuenta'])
  })

  it('un administrador sin negocio solo tiene el panel', () => {
    const admin: Me = { ...owner, is_admin: true, business: null }
    const { primary, more } = splitMobileNav(navItemsFor(admin))
    expect(primary).toEqual([])
    expect(more.map((item) => item.label)).toEqual(['Admin'])
  })
})
