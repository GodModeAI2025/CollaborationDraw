import rough from 'roughjs/bundled/rough.esm.js'
import { symbolShape } from './symbols.js'
import { illustration } from './art.js'
import { samples, labelBox } from '../model/path.js'
import { visualBounds, clamp } from '../model/board.js'

export function labelLayout(ctx, e, x, y, w, h) {
  if (!e.text || w <= 0 || h <= 0) return
  const size = e.size,
    family = e.hand ? 'Caveat' : 'DM Sans'
  ctx.font = (e.bold ? 700 : e.hand ? 550 : 450) + ' ' + size + 'px "' + family + '", sans-serif'
  ctx.textBaseline = 'middle'
  ctx.textAlign = e.align
  const lines = []
  for (const row of e.text.split('\n')) {
    let run = ''
    for (const word of row.split(' ')) {
      const s = run ? run + ' ' + word : word
      if (run && ctx.measureText(s).width > w) {
        lines.push(run)
        run = word
      } else run = s
    }
    lines.push(run)
  }
  const lh = size * (e.hand ? 1.12 : 1.22)
  const widest = lines.reduce((m, l) => Math.max(m, ctx.measureText(l).width), 1)
  const scale = Math.min(1, h / (lines.length * lh), w / widest)
  return {
    x: x + (e.align === 'left' ? 0 : e.align === 'right' ? w : w / 2),
    y: y + h / 2,
    scale,
    lines: lines.map((s, i) => ({ text: s, dy: (i - (lines.length - 1) / 2) * lh + size * 0.045 })),
  }
}
function text(ctx, e, x, y, w, h) {
  const layout = labelLayout(ctx, e, x, y, w, h)
  if (!layout) return
  ctx.save()
  ctx.translate(layout.x, layout.y)
  ctx.scale(layout.scale, layout.scale)
  ctx.fillStyle = e.ink
  layout.lines.forEach((row) => ctx.fillText(row.text, 0, row.dy))
  ctx.restore()
}
function tip(c, a, b, width) {
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]),
    r = clamp(width * 4.5, 8, 24)
  c.beginPath()
  c.moveTo(b[0] - r * Math.cos(t - 0.52), b[1] - r * Math.sin(t - 0.52))
  c.lineTo(...b)
  c.lineTo(b[0] - r * Math.cos(t + 0.52), b[1] - r * Math.sin(t + 0.52))
  c.stroke()
}
function path(c, e) {
  const p = samples(e)
  if (e.rough && p.length === 2) {
    const r = rough.canvas(c.canvas)
    r.line(...p[0], ...p[1], {
      seed: 74,
      stroke: e.stroke,
      strokeWidth: e.width,
      roughness: 1.55,
      strokeLineDash: e.dash ? [6, 6] : undefined,
      preserveVertices: true,
    })
  } else {
    // Keep the original stroke and endpoints intact. A second fine pencil pass
    // uses distance along the curve, so changing zoom never changes the marks.
    const width = c.lineWidth
    for (let pass = 0; pass < (e.rough ? 2 : 1); pass++) {
      c.beginPath()
      c.moveTo(...p[0])
      let d = 0
      for (let i = 1; i < p.length; i++) {
        const [x, y] = p[i]
        if (!e.rough) {
          c.lineTo(x, y)
          continue
        }
        const [a, b] = p[i - 1],
          len = Math.hypot(x - a, y - b)
        const n = Math.max(1, Math.min(100, Math.ceil(len / 9)))
        for (let j = 1; j <= n; j++) {
          const t = j / n
          d += len / n
          const k = i === p.length - 1 && j === n ? 0 : Math.min(1, d / 12)
          const offset =
            k * (pass ? 1.7 : 0.8) * (Math.sin(0.064 * d + pass * 4) + 0.41 * Math.cos(0.175 * d))
          c.lineTo(
            a + (x - a) * t - ((y - b) / (len || 1)) * offset,
            b + (y - b) * t + ((x - a) / (len || 1)) * offset,
          )
        }
      }
      if (!pass && e.type === 'line' && e.fill !== 'transparent') c.fill()
      c.lineWidth = pass ? width * 0.55 : width
      c.stroke()
    }
    c.lineWidth = width
  }
  c.setLineDash([])
  if (e.type === 'arrow') tip(c, p.at(-2), p.at(-1), e.width)
  if (e.start) tip(c, p[1], p[0], e.width)
  if (e.text) {
    const b = labelBox(e, p)
    c.fillStyle = '#ffffff'
    c.fillRect(b.x, b.y, b.w, b.h)
    text(c, e, b.x, b.y, b.w, b.h)
  }
}
export function paint(ctx, e, image) {
  const { w, h, type } = e
  ctx.save()
  ctx.translate(e.x + w / 2, e.y + h / 2)
  ctx.rotate(e.angle)
  ctx.translate(-w / 2, -h / 2)
  ctx.globalAlpha = e.opacity
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.fillStyle = e.fill
  ctx.strokeStyle = e.stroke
  ctx.lineWidth = e.width || 0.01
  if (e.dash) ctx.setLineDash([6, 6])
  const symbol = e.symbol && symbolShape(e)
  if (symbol) {
    if (e.rough) {
      const r = rough.canvas(ctx.canvas)
      const opts = {
        stroke: e.stroke,
        strokeWidth: e.width,
        roughness: 1.04,
        seed: 53,
        strokeLineDash: e.dash ? [6, 6] : undefined,
      }
      r.path(symbol.outline, { ...opts, fillStyle: 'solid', fill: e.fill })
      if (symbol.details) r.path(symbol.details, opts)
    } else {
      const path = new Path2D(symbol.outline)
      ctx.fill(path)
      if (e.width) {
        ctx.stroke(path)
        if (symbol.details) ctx.stroke(new Path2D(symbol.details))
      }
    }
    text(ctx, e, ...symbol.label)
  } else if (e.points) path(ctx, e)
  else if (type === 'illustration') illustration(ctx, e.art, w, h)
  else if (type === 'image') {
    if (image?.naturalWidth) ctx.drawImage(image, 0, 0, w, h)
    else ctx.strokeRect(0, 0, w, h)
  } else {
    if (type === 'note') {
      ctx.save()
      ctx.shadowColor = '#20203422'
      ctx.shadowBlur = 14
      ctx.shadowOffsetY = 6
      if (e.rough) {
        rough.canvas(ctx.canvas).rectangle(0, 0, w, h, {
          seed: 94,
          roughness: 1.3,
          fillStyle: 'solid',
          fill: e.fill,
          stroke: '#36304a60',
          strokeWidth: 1.2,
        })
      } else {
        ctx.beginPath()
        ctx.roundRect(0, 0, w, h, 2)
        ctx.fill()
      }
      ctx.restore()
    } else if (type === 'text') {
      if (e.fill !== 'transparent') ctx.fillRect(0, 0, w, h)
    } else {
      const diamond = [
        [w / 2, 0],
        [w, h / 2],
        [w / 2, h],
        [0, h / 2],
      ]
      if (e.rough && w > 2 && h > 2) {
        const r = rough.canvas(ctx.canvas),
          o = {
            seed: 73,
            roughness: 1.15,
            fill: e.fill,
            fillStyle: 'solid',
            stroke: e.stroke,
            strokeWidth: e.width,
            strokeLineDash: e.dash ? [6, 6] : undefined,
          }
        if (type === 'ellipse') r.ellipse(w / 2, h / 2, w, h, o)
        else if (type === 'diamond') r.polygon(diamond, o)
        else r.rectangle(0, 0, w, h, o)
      } else {
        ctx.beginPath()
        if (type === 'ellipse') ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2)
        else if (type === 'diamond') {
          diamond.forEach((p) => ctx.lineTo(...p))
          ctx.closePath()
        } else ctx.roundRect(0, 0, w, h, e.radius)
        ctx.fill()
        if (e.width) ctx.stroke()
      }
    }
    const pad = type === 'text' ? 0 : type === 'diamond' ? w * 0.2 : Math.min(w / 8, 9)
    text(ctx, e, pad, 0, w - 2 * pad, h)
  }
  ctx.restore()
}
export function exportCanvas(items, images, limit = 6000) {
  const b = visualBounds(items),
    c = document.createElement('canvas'),
    scale = Math.min(limit === 6000 ? 2 : 4, limit / (b.w + 100), limit / (b.h + 100))
  c.width = Math.max(1, (b.w + 100) * scale)
  c.height = Math.max(1, (b.h + 100) * scale)
  const ctx = c.getContext('2d')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.scale(scale, scale)
  ctx.translate(50 - b.x, 50 - b.y)
  items.forEach((e) => paint(ctx, e, images.get(e.src)))
  return c
}
