/** El negocio vende solo iPhone: la marca es fija y no se pregunta al cargar. */
export const IPHONE_BRAND = 'Apple'

/**
 * Sugerencias para el campo Modelo, del más nuevo al más viejo. Es solo una
 * ayuda: el campo acepta cualquier texto, así un modelo nuevo se carga igual.
 */
export const IPHONE_MODELS = [
  'iPhone 17 Pro Max',
  'iPhone 17 Pro',
  'iPhone Air',
  'iPhone 17',
  'iPhone 16e',
  'iPhone 16 Pro Max',
  'iPhone 16 Pro',
  'iPhone 16 Plus',
  'iPhone 16',
  'iPhone 15 Pro Max',
  'iPhone 15 Pro',
  'iPhone 15 Plus',
  'iPhone 15',
  'iPhone 14 Pro Max',
  'iPhone 14 Pro',
  'iPhone 14 Plus',
  'iPhone 14',
  'iPhone 13 Pro Max',
  'iPhone 13 Pro',
  'iPhone 13',
  'iPhone 13 mini',
  'iPhone SE (3ª generación)',
  'iPhone 12 Pro Max',
  'iPhone 12 Pro',
  'iPhone 12',
  'iPhone 12 mini',
  'iPhone SE (2ª generación)',
  'iPhone 11 Pro Max',
  'iPhone 11 Pro',
  'iPhone 11',
] as const

/** Capacidades de los iPhone de los últimos años. */
export const IPHONE_STORAGE_GB = [64, 128, 256, 512, 1024]
