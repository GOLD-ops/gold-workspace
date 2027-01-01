import { OrthographicCamera, SRGBColorSpace, Vector3, WebGLRenderTarget } from 'three'
import { height, waypoints, storefronts } from './layout.js'

const aspect = 3 / 2

// Face north independently of the player's orbit. Use the same projection for
// the terrain and the three walking destinations, including the bridge deck.
export function guideView() {
  const camera = new OrthographicCamera(-41, 41, 41 / aspect, -41 / aspect, .1, 100)
  camera.position.set(10, 24, 24.5)
  camera.lookAt(10, 0, 6.5)
  camera.updateMatrixWorld()
  function pin(x,z) {
    const p = new Vector3(x, height(x, z), z).project(camera)
    return { left: (1 + p.x) * 50 + '%', top: (1 - p.y) * 50 + '%' }
  }
  const pins = Object.fromEntries(Object.entries(waypoints).map(([id, point])=>[id, pin(...point)]))
  const plots = Object.fromEntries(storefronts.map(([id,x,z])=>[id,pin(x,z)]))
  return { camera, pins, plots }
}

export function createGuide(renderer, scene, traveler, destination, lite, syncLight) {
  const { camera, pins, plots } = guideView()
  const width = lite ? 900 : 1320, height = width / aspect
  const cache = new Map()

  // Keep the walking camera's distance fog and moving objects out of the map.
  // Restore everything synchronously, before waiting for the GPU.
  function render(target) {
    const previous = renderer.getRenderTarget()
    const showTraveler = traveler.visible, showDestination = destination.visible
    const near = scene.fog.near
    try {
      traveler.visible = destination.visible = false
      scene.fog.near = camera.far
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
    } finally {
      renderer.setRenderTarget(previous)
      scene.fog.near = near
      traveler.visible = showTraveler
      destination.visible = showDestination
    }
  }

  async function capture() {
    const target = new WebGLRenderTarget(width, height, { colorSpace: SRGBColorSpace })
    try {
      render(target)
      const pixels = new Uint8ClampedArray(width * height * 4)
      await renderer.readRenderTargetPixelsAsync(target, 0, 0, width, height, new Uint8Array(pixels.buffer))
      return pixels
    } finally {
      target.dispose()
    }
  }

  function picture() {
    const dark = syncLight()
    if (!cache.has(dark)) {
      cache.set(dark, capture().catch(error => {
        cache.delete(dark)
        throw error
      }))
    }
    return cache.get(dark)
  }
  return { width, height, pins, plots, picture, invalidate: () => cache.clear() }
}
