/** Fondo de pantalla del iPhone 3D: negro con ondas doradas y la hora. */
export function drawWallpaper(canvas: HTMLCanvasElement, now: Date) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { width: w, height: h } = canvas

  ctx.fillStyle = '#070708'
  ctx.fillRect(0, 0, w, h)

  const glow = (x: number, y: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, 'rgb(0 0 0 / 0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }
  glow(w * 0.72, h * 0.3, w * 0.8, 'rgb(212 178 106 / 0.5)')
  glow(w * 0.1, h * 0.88, w * 0.75, 'rgb(138 106 44 / 0.6)')

  const wave = (y: number, amp: number, alpha: number) => {
    const g = ctx.createLinearGradient(0, y - amp, 0, h)
    g.addColorStop(0, `rgb(224 196 134 / ${alpha})`)
    g.addColorStop(1, 'rgb(212 178 106 / 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.bezierCurveTo(w * 0.3, y - amp, w * 0.65, y + amp * 1.3, w, y - amp * 0.3)
    ctx.lineTo(w, h)
    ctx.lineTo(0, h)
    ctx.closePath()
    ctx.fill()
  }
  wave(h * 0.62, h * 0.06, 0.38)
  wave(h * 0.74, h * 0.05, 0.3)

  const font = '"Inter Variable", system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = 'rgb(250 250 250 / 0.94)'
  ctx.font = `600 ${Math.round(w * 0.27)}px ${font}`
  const time = now.toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  ctx.fillText(time, w / 2, h * 0.23)

  ctx.fillStyle = '#d4b26a'
  ctx.font = `500 ${Math.round(w * 0.045)}px ${font}`
  ctx.letterSpacing = `${Math.round(w * 0.008)}px`
  ctx.fillText('GESTIÓN DE IPHONE', w / 2, h * 0.27)
  ctx.letterSpacing = '0px'
}
