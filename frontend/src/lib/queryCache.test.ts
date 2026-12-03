import { beforeEach, describe, expect, it } from 'vitest'
import { cacheGeneration, clearCache, readCache, writeCache } from './queryCache'

describe('queryCache', () => {
  beforeEach(clearCache)

  it('guarda y devuelve datos por clave', () => {
    writeCache('ventas|', [1, 2], cacheGeneration())
    expect(readCache('ventas|')).toEqual([1, 2])
    expect(readCache('gastos|')).toBeUndefined()
  })

  it('al vaciarse descarta todo', () => {
    writeCache('ventas|', [1], cacheGeneration())
    clearCache()
    expect(readCache('ventas|')).toBeUndefined()
  })

  it('no guarda respuestas pedidas antes de un cambio', () => {
    const since = cacheGeneration()
    clearCache() // por ejemplo, se registró una venta mientras llegaba la lista
    writeCache('ventas|', ['vieja'], since)
    expect(readCache('ventas|')).toBeUndefined()
  })
})
