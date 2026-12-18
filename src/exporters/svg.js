import { visualBounds, clamp } from '../model/board.js'
import { labelBox, samples } from '../model/path.js'
import { paint, labelLayout } from '../render/paint.js'
import { symbolShape } from '../render/symbols.js'
import { xml } from './xml.js'

const number = (n) => Number(n.toFixed(5))
function label(ctx, e, area) {
  const layout = labelLayout(ctx, e, ...area)
  if (!layout) return ''
  const align = { center: 'middle', left: 'start', right: 'end' }[e.align]
  return (
    '<g transform="translate(' +
    layout.x +
    ' ' +
    layout.y +
    ') scale(' +
    layout.scale +
    ')" fill="' +
    e.ink +
    '" stroke="none" text-anchor="' +
    align +
    '" font-size="' +
    e.size +
    '" font-family="' +
    (e.hand ? 'Caveat, cursive' : 'DM Sans, sans-serif') +
    '" font-weight="' +
    (e.bold ? 700 : e.hand ? 550 : 450) +
    '" xml:space="preserve">' +
    layout.lines
      .map(
        (row) =>
          '<text x="0" y="' + row.dy + '" dominant-baseline="central">' + xml(row.text) + '</text>',
      )
      .join('') +
    '</g>'
  )
}
const path = (d, style = '') => '<path d="' + d + '" ' + style + '/>'
const trace = (points) => 'M' + points.map((p) => p.map(number).join(' ')).join(' L')
function tip(a, b, width) {
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]),
    r = clamp(width * 4.5, 8, 24)
  const end = (angle) => [b[0] - r * Math.cos(angle), b[1] - r * Math.sin(angle)]
  return path(trace([end(t - 0.52), b, end(t + 0.52)]), 'fill="none"')
}
function raster(e) {
  if (e.src) return e.src
  const canvas = document.createElement('canvas')
  const scale = Math.min(3, 1200 / Math.max(1, e.w, e.h))
  canvas.width = Math.max(1, e.w * scale)
  canvas.height = Math.max(1, e.h * scale)
  const c = canvas.getContext('2d')
  c.scale(scale, scale)
  paint(c, { ...e, x: 0, y: 0, angle: 0, opacity: 1 })
  return canvas.toDataURL()
}
function shape(ctx, e) {
  const { w, h, type } = e
  const size = 'width="' + w + '" height="' + h + '"'
  if (type === 'image' || type === 'illustration')
    return '<image ' + size + ' preserveAspectRatio="none" href="' + xml(raster(e)) + '"/>'
  if (e.points) {
    const points = samples(e)
    let body = path(trace(points), type === 'line' ? '' : 'fill="none"')
    if (type === 'arrow') body += tip(points.at(-2), points.at(-1), e.width)
    if (e.start) body += tip(points[1], points[0], e.width)
    if (e.text) {
      const b = labelBox(e, points)
      body +=
        '<rect stroke="none" fill="#ffffff" x="' +
        b.x +
        '" y="' +
        b.y +
        '" width="' +
        b.w +
        '" height="' +
        b.h +
        '"/>'
      body += label(ctx, e, [b.x, b.y, b.w, b.h])
    }
    return body
  }
  const symbol = e.symbol && symbolShape(e)
  if (symbol)
    return (
      path(symbol.outline) +
      (symbol.details ? path(symbol.details, 'fill="none"') : '') +
      label(ctx, e, symbol.label)
    )
  const pad = type === 'text' ? 0 : type === 'diamond' ? w * 0.2 : Math.min(w / 8, 9)
  let form
  if (type === 'diamond')
    form = path(
      trace([
        [w / 2, 0],
        [w, h / 2],
        [w / 2, h],
        [0, h / 2],
      ]) + 'Z',
    )
  else if (type === 'ellipse')
    form = '<ellipse cx="' + w / 2 + '" cy="' + h / 2 + '" rx="' + w / 2 + '" ry="' + h / 2 + '"/>'
  else
    form =
      '<rect ' +
      size +
      ' rx="' +
      e.radius +
      '"' +
      (['text', 'note'].includes(type) ? ' stroke="none"' : '') +
      '/>'
  return form + label(ctx, e, [pad, 0, w - 2 * pad, h])
}
export function svgFile(items) {
  const ctx = document.createElement('canvas').getContext('2d')
  const bounds = visualBounds(items)
  const w = Math.ceil(bounds.w + 80),
    h = Math.ceil(bounds.h + 80)
  const body = items
    .map((e) => {
      const transform =
        'translate(' +
        (e.x - bounds.x + 40) +
        ' ' +
        (e.y - bounds.y + 40) +
        ') rotate(' +
        number((e.angle * 180) / Math.PI) +
        ' ' +
        e.w / 2 +
        ' ' +
        e.h / 2 +
        ')'
      return (
        '<g transform="' +
        transform +
        '" stroke="' +
        e.stroke +
        '" fill="' +
        e.fill +
        '" opacity="' +
        e.opacity +
        '" stroke-width="' +
        e.width +
        '"' +
        (e.dash ? ' stroke-dasharray="6 6"' : '') +
        '>' +
        shape(ctx, e) +
        '</g>'
      )
    })
    .join('\n')
  return new Blob(
    [
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        w +
        '" height="' +
        h +
        '" viewBox="0 0 ' +
        w +
        ' ' +
        h +
        '" stroke-linecap="round" stroke-linejoin="round"><rect width="100%" height="100%" fill="white"/>\n',
      body,
      '\n</svg>',
    ],
    { type: 'image/svg+xml' },
  )
}
