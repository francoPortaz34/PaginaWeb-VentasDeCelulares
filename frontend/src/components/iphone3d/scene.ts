import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { drawWallpaper } from './wallpaper'

/**
 * Escena 3D del iPhone blanco de la pantalla de ingreso: modelo hecho con
 * geometría propia (sin logo de Apple), materiales físicos y reflejos de un
 * entorno de estudio. El canvas cubre toda la ventana; el iPhone se ubica
 * sobre el rectángulo de `anchor`, así puede entrar desde abajo de la pantalla.
 */

// Medidas en centímetros, como un iPhone Pro.
const W = 7.06
const H = 14.66
const D = 0.83
const R = 1.05
const BEVEL = 0.16
const BEZEL = 0.17

const ENTRANCE_MS = 2600
const FINAL = { x: 0.06, y: -0.38, z: 0.04 }

const materials = {
  titanium: new THREE.MeshPhysicalMaterial({
    color: '#e4e1da',
    metalness: 1,
    roughness: 0.28,
    clearcoat: 0.3,
    clearcoatRoughness: 0.2,
  }),
  backGlass: new THREE.MeshPhysicalMaterial({
    color: '#f2f0eb',
    roughness: 0.42,
    clearcoat: 0.5,
    clearcoatRoughness: 0.35,
  }),
  frontGlass: new THREE.MeshPhysicalMaterial({
    color: '#020203',
    roughness: 0.05,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
  }),
  lensBlack: new THREE.MeshPhysicalMaterial({ color: '#050506', roughness: 0.3 }),
  lensGlass: new THREE.MeshPhysicalMaterial({
    color: '#070a16',
    roughness: 0.02,
    clearcoat: 1,
    iridescence: 1,
    iridescenceIOR: 1.7,
    iridescenceThicknessRange: [200, 600],
  }),
  lensCore: new THREE.MeshPhysicalMaterial({ color: '#16203f', metalness: 0.6, roughness: 0.15 }),
  flash: new THREE.MeshPhysicalMaterial({
    color: '#f6f1e2',
    roughness: 0.2,
    transmission: 0.3,
    clearcoat: 1,
  }),
}

/** Rectángulo redondeado centrado, como contorno de las piezas planas. */
function roundedRect(width: number, height: number, radius: number): THREE.Shape {
  const x = -width / 2
  const y = -height / 2
  const shape = new THREE.Shape()
  shape.moveTo(x + radius, y)
  shape.lineTo(x + width - radius, y)
  shape.quadraticCurveTo(x + width, y, x + width, y + radius)
  shape.lineTo(x + width, y + height - radius)
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height)
  shape.lineTo(x + radius, y + height)
  shape.quadraticCurveTo(x, y + height, x, y + height - radius)
  shape.lineTo(x, y + radius)
  shape.quadraticCurveTo(x, y, x + radius, y)
  return shape
}

/** Pieza plana con UV de 0 a 1, para poder aplicarle una textura entera. */
function flatPanel(width: number, height: number, radius: number): THREE.ShapeGeometry {
  const geometry = new THREE.ShapeGeometry(roundedRect(width, height, radius), 48)
  const pos = geometry.attributes.position
  const uv = geometry.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / width + 0.5, pos.getY(i) / height + 0.5)
  }
  return geometry
}

/** Cilindro mirando hacia +z (hacia afuera de la cara donde se apoya). */
function disc(radius: number, depth: number, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, depth, 64), material)
  mesh.rotation.x = Math.PI / 2
  return mesh
}

function buildBody(): THREE.Mesh {
  const depth = D - 2 * BEVEL
  const geometry = new THREE.ExtrudeGeometry(roundedRect(W - 2 * BEVEL, H - 2 * BEVEL, R - BEVEL), {
    depth,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelSegments: 12,
    curveSegments: 48,
  })
  geometry.translate(0, 0, -depth / 2)
  return new THREE.Mesh(geometry, materials.titanium)
}

function buildButtons(): THREE.Group {
  const group = new THREE.Group()
  const add = (x: number, y: number, height: number) => {
    const mesh = new THREE.Mesh(
      new RoundedBoxGeometry(0.16, height, 0.36, 4, 0.06),
      materials.titanium,
    )
    mesh.position.set(x, y, 0)
    group.add(mesh)
  }
  const left = -W / 2 - 0.02
  add(left, 3.9, 0.8) // acción
  add(left, 2.3, 1.45) // volumen +
  add(left, 0.55, 1.45) // volumen −
  add(W / 2 + 0.02, 1.9, 2.3) // encendido
  return group
}

function buildFront(screen: THREE.Texture): THREE.Group {
  const group = new THREE.Group()
  group.position.z = D / 2
  const glassW = W - 2 * BEVEL
  const glassH = H - 2 * BEVEL
  const glass = new THREE.Mesh(flatPanel(glassW, glassH, R - BEVEL), materials.frontGlass)
  glass.position.z = 0.002
  group.add(glass)

  const display = new THREE.Mesh(
    flatPanel(glassW - 2 * BEZEL, glassH - 2 * BEZEL, R - BEVEL - BEZEL),
    new THREE.MeshPhysicalMaterial({
      color: '#000',
      emissive: '#fff',
      emissiveMap: screen,
      roughness: 0.08,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
    }),
  )
  display.position.z = 0.004
  group.add(display)

  const island = new THREE.Mesh(
    flatPanel(2.0, 0.58, 0.29),
    new THREE.MeshBasicMaterial({ color: '#000' }),
  )
  island.position.set(0, H / 2 - BEVEL - BEZEL - 0.62, 0.006)
  group.add(island)
  return group
}

function buildBack(): THREE.Group {
  // Grupo girado: visto desde atrás, +x es la derecha de quien mira el dorso.
  const group = new THREE.Group()
  group.rotation.y = Math.PI
  group.position.z = -D / 2
  const back = new THREE.Mesh(
    flatPanel(W - 2 * BEVEL, H - 2 * BEVEL, R - BEVEL),
    materials.backGlass,
  )
  back.position.z = 0.002
  group.add(back)

  // Módulo de cámaras arriba a la izquierda.
  const bumpW = 3.6
  const bumpH = 3.75
  const bump = new THREE.Group()
  bump.position.set(-W / 2 + 0.32 + bumpW / 2, H / 2 - 0.32 - bumpH / 2, 0)
  group.add(bump)

  const plateauDepth = 0.1
  const plateau = new THREE.Mesh(
    new THREE.ExtrudeGeometry(roundedRect(bumpW - 0.1, bumpH - 0.1, 0.85), {
      depth: plateauDepth,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: 6,
      curveSegments: 32,
    }),
    materials.backGlass,
  )
  bump.add(plateau)
  const top = plateauDepth + 0.05

  const lens = (x: number, y: number) => {
    const lensGroup = new THREE.Group()
    lensGroup.position.set(x, y, top)
    const ring = disc(0.74, 0.36, materials.titanium)
    ring.position.z = 0.1
    const inner = disc(0.63, 0.38, materials.lensBlack)
    inner.position.z = 0.1
    const glass = disc(0.5, 0.4, materials.lensGlass)
    glass.position.z = 0.1
    const core = disc(0.2, 0.41, materials.lensCore)
    core.position.z = 0.1
    lensGroup.add(ring, inner, glass, core)
    bump.add(lensGroup)
  }
  lens(-0.82, 0.86)
  lens(-0.82, -0.86)
  lens(0.88, 0)

  const flash = disc(0.27, 0.06, materials.flash)
  flash.position.set(0.88, 1.12, top + 0.02)
  const lidar = disc(0.26, 0.06, materials.lensBlack)
  lidar.position.set(0.88, -1.12, top + 0.02)
  const mic = disc(0.06, 0.03, materials.lensBlack)
  mic.position.set(1.45, 0, top + 0.01)
  bump.add(flash, lidar, mic)
  return group
}

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3
const easeOutQuart = (t: number) => 1 - (1 - t) ** 4

/** Arma la escena y la anima. Devuelve la función que la libera. */
export function createIphoneScene(
  canvas: HTMLCanvasElement,
  anchor: HTMLElement,
  { reducedMotion }: { reducedMotion: boolean },
): () => void {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = environment

  const key = new THREE.DirectionalLight('#fff4e0', 1.6)
  key.position.set(-6, 10, 12)
  const rim = new THREE.DirectionalLight('#d4b26a', 4)
  rim.position.set(10, 3, -8)
  scene.add(key, rim)

  const camera = new THREE.PerspectiveCamera(30, 1, 1, 200)
  camera.position.z = 60

  // Pantalla: textura dibujada en un canvas, con la hora actual.
  const wallpaper = document.createElement('canvas')
  wallpaper.width = 1024
  wallpaper.height = Math.round((1024 * (H - 2 * BEVEL - 2 * BEZEL)) / (W - 2 * BEVEL - 2 * BEZEL))
  const screen = new THREE.CanvasTexture(wallpaper)
  screen.colorSpace = THREE.SRGBColorSpace
  screen.anisotropy = renderer.capabilities.getMaxAnisotropy()
  let shownMinute = -1
  const refreshScreen = () => {
    const now = new Date()
    if (now.getMinutes() === shownMinute) return
    shownMinute = now.getMinutes()
    drawWallpaper(wallpaper, now)
    screen.needsUpdate = true
  }
  refreshScreen()
  // Redibuja cuando termina de cargar la tipografía de la app.
  document.fonts.load('600 100px "Inter Variable"').then(() => {
    shownMinute = -1
    refreshScreen()
  })

  const phone = new THREE.Group()
  phone.add(buildBody(), buildButtons(), buildFront(screen), buildBack())
  scene.add(phone)

  // Inclinación suave siguiendo el puntero.
  const pointer = { x: 0, y: 0 }
  const tilt = { x: 0, y: 0 }
  const onPointerMove = (event: PointerEvent) => {
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1
    pointer.y = (event.clientY / window.innerHeight) * 2 - 1
  }
  window.addEventListener('pointermove', onPointerMove)

  const start = performance.now()
  renderer.setAnimationLoop((now) => {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (canvas.width !== Math.floor(width * renderer.getPixelRatio())) {
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
    }

    // Ubica y escala el iPhone sobre el rectángulo de referencia.
    const rect = anchor.getBoundingClientRect()
    const unitsPerPx =
      (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z) / height
    const scale = (rect.height * unitsPerPx) / H
    const targetX = (rect.left + rect.width / 2 - width / 2) * unitsPerPx
    const targetY = -(rect.top + rect.height / 2 - height / 2) * unitsPerPx

    const elapsed = now - start
    const t = reducedMotion ? 1 : Math.min(elapsed / ENTRANCE_MS, 1)
    const rise = easeOutCubic(t)
    const spin = easeOutQuart(t)
    const startY = -(height / 2) * unitsPerPx - H * scale
    const settled = reducedMotion ? 0 : Math.max(0, elapsed - ENTRANCE_MS) / 1000
    const float = Math.sin(settled * 1.05) * 0.012 * H * scale * Math.min(settled, 1)

    tilt.x += (pointer.y * 0.12 - tilt.x) * 0.04
    tilt.y += (pointer.x * 0.25 - tilt.y) * 0.04

    phone.scale.setScalar(scale * (0.85 + 0.15 * rise))
    phone.position.set(targetX, startY + (targetY - startY) * rise + float, 0)
    phone.rotation.set(
      FINAL.x + (reducedMotion ? 0 : tilt.x + Math.sin(settled * 0.7) * 0.03),
      FINAL.y -
        (1 - spin) * Math.PI * 3 +
        (reducedMotion ? 0 : tilt.y + Math.sin(settled * 0.5) * 0.05),
      FINAL.z - (1 - spin) * 0.45,
    )

    refreshScreen()
    renderer.render(scene, camera)
  })

  return () => {
    renderer.setAnimationLoop(null)
    window.removeEventListener('pointermove', onPointerMove)
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose()
        if (!Object.values(materials).includes(object.material)) object.material.dispose()
      }
    })
    screen.dispose()
    environment.dispose()
    pmrem.dispose()
    renderer.dispose()
  }
}
