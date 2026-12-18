import rough from 'roughjs/bundled/rough.esm.js'
import { illustration } from './art.js'
import { bounds, clamp } from '../model/board.js'

function text(ctx, e, x, y, w, h) {
  if (!e.text) return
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
  ctx.save()
  ctx.translate(x + (e.align === 'left' ? 0 : e.align === 'right' ? w : w / 2), y + h / 2)
  if (lines.length * lh > h) ctx.scale(1, h / (lines.length * lh))
  ctx.fillStyle = e.ink
  lines.forEach((s, i) =>
    ctx.fillText(s, 0, (i - (lines.length - 1) / 2) * lh + size * 0.045, Math.max(w, 1)),
  )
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
  const p = e.points,
    smooth = (e.curve || e.type === 'pen') && p.length > 2
  c.beginPath()
  c.moveTo(...p[0])
  if (e.curve && p.length === 4) c.bezierCurveTo(...p[1], ...p[2], ...p[3])
  else if (smooth) {
    for (let i = 1; i < p.length - 1; i++) {
      const [x, y] = p[i],
        [u, v] = p[i + 1]
      c.quadraticCurveTo(x, y, (x + u) / 2, (y + v) / 2)
    }
    c.lineTo(...p.at(-1))
  } else for (let i = 1; i < p.length; i++) c.lineTo(...p[i])
  if (e.type === 'line' && e.fill !== 'transparent') c.fill()
  c.stroke()
  c.setLineDash([])
  if (e.type === 'arrow') tip(c, p.at(-2), p.at(-1), e.width)
  if (e.start) tip(c, p[1], p[0], e.width)
  if (e.text) {
    const w = Math.min(300, e.text.length * e.size * 0.68 + 12)
    c.fillStyle = '#ffffff'
    c.fillRect((e.w - w) / 2, e.h / 2 - e.size * 0.72, w, e.size * 1.44)
    text(c, e, (e.w - w) / 2, e.h / 2 - e.size * 0.7, w, e.size * 1.4)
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
  if (e.points) path(ctx, e)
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
      ctx.beginPath()
      ctx.roundRect(0, 0, w, h, 2)
      ctx.fill()
      ctx.restore()
    } else if (type !== 'text') {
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
            roughness: 0.85,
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
export function exportImage(items, images) {
  const b = bounds(items),
    c = document.createElement('canvas'),
    scale = Math.min(2, 6000 / (b.w + 100), 6000 / (b.h + 100))
  c.width = (b.w + 100) * scale
  c.height = (b.h + 100) * scale
  const ctx = c.getContext('2d')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.scale(scale, scale)
  ctx.translate(50 - b.x, 50 - b.y)
  items.forEach((e) => paint(ctx, e, images.get(e.src)))
  return new Promise((resolve) => c.toBlob(resolve))
}
