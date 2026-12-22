export const APP_NAME = 'Gestión de Celulares'

/**
 * Título de la pestaña: "Sección · Gestión de Celulares". React lo sube al
 * <head> y, al salir de la pantalla, vuelve el de index.html.
 */
export function DocumentTitle({ title }: { title: string }) {
  return <title>{`${title} · ${APP_NAME}`}</title>
}
