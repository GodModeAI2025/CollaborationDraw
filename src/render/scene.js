import {
  Scene,
  OrthographicCamera,
  WebGLRenderer,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  CanvasTexture,
  SRGBColorSpace,
  LinearFilter,
} from 'three'
import { paint, exportCanvas } from './paint.js'
import { bounds, visualBounds, clamp } from '../model/board.js'

// The camera and pointer share the same world units. Textures are cached per
// visible shape, so panning or moving a node doesn't re-rasterize its label.
export class Stage {
  constructor(root, refresh) {
    this.root = root
    this.refresh = refresh
    this.canvas = document.createElement('canvas')
    root.prepend(this.canvas)
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
    this.scene = new Scene()
    this.plane = new PlaneGeometry(1, 1)
    this.cache = new Map()
    this.images = new Map()
    this.x = 0
    this.y = 0
    this.zoom = 1
    const gl = this.canvas.getContext('webgl2', { alpha: true, antialias: true })
    if (gl) {
      this.renderer = new WebGLRenderer({
        canvas: this.canvas,
        context: gl,
        alpha: true,
        antialias: true,
      })
      this.canvas.addEventListener('webglcontextrestored', () => this.refresh())
    } else this.ctx = this.canvas.getContext('2d')
    this.canvas.dataset.renderer = gl ? 'three' : 'canvas'
    this.resize()
    document.fonts.ready.then(() => {
      this.clear()
      this.refresh()
    })
  }
  resize() {
    this.w = this.root.clientWidth
    this.h = this.root.clientHeight
    this.dpr = Math.min(2, devicePixelRatio)
    if (this.renderer) {
      this.renderer.setPixelRatio(this.dpr)
      this.renderer.setSize(this.w, this.h, false)
    } else {
      this.canvas.width = this.w * this.dpr
      this.canvas.height = this.h * this.dpr
    }
  }
  world(x, y) {
    return { x: (x - this.w / 2) / this.zoom + this.x, y: (y - this.h / 2) / this.zoom + this.y }
  }
  point({ x, y }) {
    return { x: (x - this.x) * this.zoom + this.w / 2, y: (y - this.y) * this.zoom + this.h / 2 }
  }
  zoomAt(z, p = { x: this.w / 2, y: this.h / 2 }) {
    const before = this.world(p.x, p.y)
    this.zoom = clamp(z, 0.02, 8)
    const after = this.world(p.x, p.y)
    this.x += before.x - after.x
    this.y += before.y - after.y
    this.refresh()
  }
  fit(items, right = 0) {
    const b = visualBounds(items),
      mobile = this.w <= 720 || this.h < 540
    this.y = b.y + b.h / 2
    this.zoom = items.length
      ? clamp(
          Math.min(
            (this.w - right - (mobile ? 36 : 178)) / Math.max(1, b.w),
            (this.h - (mobile ? 220 : 196)) / Math.max(1, b.h),
            1.25,
          ),
          0.02,
          8,
        )
      : 1
    this.x = b.x + b.w / 2 + (right / 2 - (mobile ? 0 : 15)) / this.zoom
    this.y += (mobile ? 24 : 0) / this.zoom
    this.refresh()
    return b
  }
  drop(id) {
    const mesh = this.cache.get(id)
    if (!mesh) return
    this.scene.remove(mesh)
    mesh.material.map.dispose()
    mesh.material.dispose()
    this.cache.delete(id)
  }
  clear() {
    for (const id of this.cache.keys()) this.drop(id)
  }
  image(e) {
    if (!e.src) return
    if (!this.images.has(e.src)) {
      const img = new Image()
      img.onload = () => {
        this.clear()
        this.refresh()
      }
      this.images.set(e.src, img)
      img.src = e.src
    }
    return this.images.get(e.src)
  }
  render(items) {
    const { w, h, x, y, zoom: z, ctx, camera } = this
    const base = this.grid || 22
    const grid =
      base *
      z *
      Math.pow(
        2,
        this.grid ? Math.max(0, Math.ceil(Math.log2(10 / (base * z)))) : -Math.floor(Math.log2(z)),
      )
    this.root.style.backgroundSize = grid + 'px ' + grid + 'px'
    this.root.style.backgroundPosition =
      w / 2 - x * z - grid / 2 + 'px ' + (h / 2 - y * z - grid / 2) + 'px'
    camera.left = -w / 2
    camera.right = w / 2
    camera.top = h / 2
    camera.bottom = -h / 2
    camera.zoom = z
    camera.position.set(x, -y, 10)
    camera.updateProjectionMatrix()
    if (ctx) {
      ctx.resetTransform()
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
      ctx.scale(this.dpr, this.dpr)
      ctx.translate(w / 2, h / 2)
      ctx.scale(z, z)
      ctx.translate(-x, -y)
    }
    const shown = new Set(),
      sources = new Set(items.map((e) => e.src))
    for (const src of this.images.keys()) if (!sources.has(src)) this.images.delete(src)
    for (const e of items) {
      const b = bounds([e]),
        pad = e.points && e.text ? Math.ceil(Math.hypot(150, e.size * 0.72)) + 6 : 26
      if (
        (b.x + b.w + pad - x) * z < -w / 2 ||
        (b.x - pad - x) * z > w / 2 ||
        (b.y + b.h + pad - y) * z < -h / 2 ||
        (b.y - pad - y) * z > h / 2
      )
        continue
      const image = this.image(e)
      if (ctx) {
        paint(ctx, e, image)
        continue
      }
      shown.add(e.id)
      const W = b.w + 2 * pad,
        H = b.h + 2 * pad
      const res = Math.min(
        z <= 1.45 ? 2 : z < 3 ? 3 : 5,
        2048 / Math.max(W, H),
        Math.sqrt(10000000 / Math.max(10, items.length) / (W * H)),
      )
      const key = JSON.stringify({ ...e, x: 0, y: 0, src: undefined, res })
      let m = this.cache.get(e.id)
      if (!m || m.userData.key !== key || m.userData.src !== e.src) {
        this.drop(e.id)
        const c = document.createElement('canvas')
        c.width = Math.ceil(W * res)
        c.height = Math.ceil(H * res)
        const g = c.getContext('2d')
        g.scale(c.width / W, c.height / H)
        g.translate(pad - b.x, pad - b.y)
        paint(g, e, image)
        const map = new CanvasTexture(c)
        map.colorSpace = SRGBColorSpace
        map.generateMipmaps = false
        map.minFilter = LinearFilter
        m = new Mesh(
          this.plane,
          new MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false }),
        )
        m.scale.set(W, H, 1)
        m.userData = { key, src: e.src }
        this.scene.add(m)
        this.cache.set(e.id, m)
      }
      m.position.set(e.x + e.w / 2, -e.y - e.h / 2, 0)
      m.renderOrder = shown.size
    }
    for (const id of this.cache.keys()) if (!shown.has(id)) this.drop(id)
    if (this.renderer) this.renderer.render(this.scene, camera)
  }
  async loadImages(items) {
    await Promise.all(items.filter((e) => e.src).map((e) => this.image(e).decode()))
  }
  async snapshot(items, limit) {
    await this.loadImages(items)
    return exportCanvas(items, this.images, limit)
  }
  async png(items) {
    const canvas = await this.snapshot(items)
    return new Promise((resolve, reject) =>
      canvas.toBlob((blob) =>
        blob ? resolve(blob) : reject(Error('PNG konnte nicht erstellt werden.')),
      ),
    )
  }
}
