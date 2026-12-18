import { tableCopy, computed } from './tables.js'
import { orthogonal, port } from './routing.js'
import { samples, labelBox } from './path.js'
import {
  attributes,
  extended,
  recordsOf,
  validateStructure,
  remapRecords,
  validId as idOK,
} from './structure.js'
export const uid = () => crypto.randomUUID()
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n))
export const pathTypes = ['pen', 'arrow', 'line']
export const shapes = [
  'rect',
  'diamond',
  'ellipse',
  'note',
  'text',
  ...pathTypes,
  'image',
  'illustration',
]
export const MAX_ITEMS = 3000
export const MAX_BYTES = 8 * 1024 * 1024
export const inks = ['#28273e', '#6d50da', '#2271bb', '#08866e', '#dc524f', '#d58318', '#ffffff']
export const fills = [
  'transparent',
  '#e5dcff',
  '#cfe6ff',
  '#bff1df',
  '#ffd5de',
  '#ffed9f',
  '#ffffff',
]
export const color = (v, backup = 'transparent') =>
  /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v) ? v : backup
export const length = (p, q) => Math.hypot(p.x - q.x, p.y - q.y)
export const center = (e) => ({ x: e.x + e.w / 2, y: e.y + e.h / 2 })
export function bounds(items) {
  let x = Infinity,
    y = Infinity,
    r = -Infinity,
    b = -Infinity
  for (const e of items) {
    const c = center(e),
      ca = Math.abs(Math.cos(e.angle || 0)),
      sa = Math.abs(Math.sin(e.angle || 0))
    const w = (ca * e.w + sa * e.h) / 2,
      h = (sa * e.w + ca * e.h) / 2
    x = Math.min(x, c.x - w)
    y = Math.min(y, c.y - h)
    r = Math.max(r, c.x + w)
    b = Math.max(b, c.y + h)
  }
  return items.length ? { x, y, w: r - x, h: b - y } : { x: 0, y: 0, w: 0, h: 0 }
}
export function line(points, extra = {}) {
  const b = bounds(points.map(([x, y]) => ({ x, y, w: 0, h: 0 })))
  return { ...extra, ...b, points: points.map(([x, y]) => [x - b.x, y - b.y]) }
}
export function rotate(p, c, a = 0) {
  const x = p.x - c.x,
    y = p.y - c.y
  return { x: c.x + x * Math.cos(a) - y * Math.sin(a), y: c.y + x * Math.sin(a) + y * Math.cos(a) }
}
function anchor(e, t) {
  const c = center(e),
    p = rotate(t, c, -e.angle),
    x = p.x - c.x,
    y = p.y - c.y
  const u = Math.abs(x) / Math.max(1, e.w / 2),
    v = Math.abs(y) / Math.max(1, e.h / 2)
  const f =
    1 /
    ((e.type === 'ellipse' ? Math.hypot(u, v) : e.type === 'diamond' ? u + v : Math.max(u, v)) || 1)
  const q = rotate({ x: c.x + x * f, y: c.y + y * f }, c, e.angle)
  return [q.x, q.y]
}
export function resolve(e, map) {
  if (!e.points || (!e.from && !e.to && !e.ortho)) return e
  const p = e.points.map(([x, y]) => [e.x + x, e.y + y])
  const a = map.get(e.from),
    b = map.get(e.to)
  const at = (i) => ({ x: p.at(i)[0], y: p.at(i)[1] })
  if (e.ortho) return line(orthogonal(e, a, b, p, anchor), { ...e, angle: 0 })
  if (a)
    p[0] = e.exit ? port(a, e.exit, anchor) : anchor(a, p.length === 2 && b ? center(b) : at(1))
  if (b)
    p[p.length - 1] = e.entry
      ? port(b, e.entry, anchor)
      : anchor(b, p.length === 2 && a ? center(a) : at(-2))
  return line(p, e)
}
export const isEdge = (e) => e.type === 'arrow' || e.type === 'line'

export function edgeLabel(e) {
  const b = labelBox(e)
  const p = rotate({ x: e.x + b.x + b.w / 2, y: e.y + b.y + b.h / 2 }, center(e), e.angle)
  return { x: p.x - b.w / 2, y: p.y - b.h / 2, w: b.w, h: b.h, angle: e.angle }
}
export function visualBounds(items) {
  return bounds([...items, ...items.filter((e) => e.points && e.text).map(edgeLabel)])
}
export function resizeBox(anchor, q, angle = 0) {
  const local = rotate(q, anchor, -angle)
  const dx = local.x - anchor.x,
    dy = local.y - anchor.y
  const w = Math.max(3, Math.abs(dx)),
    h = Math.max(3, Math.abs(dy))
  const mid = rotate(
    { x: anchor.x + ((dx < 0 ? -1 : 1) * w) / 2, y: anchor.y + ((dy < 0 ? -1 : 1) * h) / 2 },
    anchor,
    angle,
  )
  return { x: mid.x - w / 2, y: mid.y - h / 2, w, h }
}

// Grip and duplicate positions must use the visible border intersections.
export function pathPoints(e) {
  const c = center(e)
  return e.points.map(([x, y]) => rotate({ x: x + e.x, y: y + e.y }, c, e.angle))
}
export function editPoint(e, index, q, target) {
  const points = pathPoints(e)
  const last = points.length - 1
  points[index] = q
  const from = index === 0 ? (target === e.to ? undefined : target) : e.from
  const to = index === last ? (target === e.from ? undefined : target) : e.to
  return element(
    line(
      points.map((p) => [p.x, p.y]),
      {
        ...e,
        from,
        to,
        angle: 0,
        ortho: e.ortho && (index === 0 || index === last),
        exit: index === 0 ? undefined : e.exit,
        entry: index === last ? undefined : e.entry,
      },
    ),
  )
}
export function hit(e, pt, pad = 5) {
  const q = rotate(pt, center(e), -(e.angle || 0)),
    x = q.x - e.x,
    y = q.y - e.y
  if (e.points && e.text) {
    const b = labelBox(e)
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return true
  }
  const margin = pad + (e.width || 0) / 2
  if (x < -margin || x > e.w + margin || y < -margin || y > e.h + margin) return false
  if (e.points) {
    const p = samples(e)
    return p.slice(1).some(([x2, y2], i) => {
      const [a, b] = p[i],
        dx = x2 - a,
        dy = y2 - b
      const t = clamp(((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1), 0, 1)
      return Math.hypot(a + dx * t - x, b + dy * t - y) <= margin
    })
  }
  const dx = Math.abs((x - e.w / 2) / (e.w / 2 + pad)),
    dy = Math.abs((y - e.h / 2) / (e.h / 2 + pad))
  return e.type === 'ellipse' ? dx * dx + dy * dy <= 1 : e.type === 'diamond' ? dx + dy <= 1 : true
}
export function resize(e, box) {
  const o = { ...e, ...box }
  if (e.points)
    o.points = e.points.map(([x, y]) => [(x * o.w) / (e.w || 1), (y * o.h) / (e.h || 1)])
  if (e.type === 'text') o.size = clamp((e.size * o.h) / (e.h || 1), 6, 240)
  return o
}
const num = (n, backup, min = -1e6, max = 1e6) => (Number.isFinite(n) ? clamp(n, min, max) : backup)
export function element(o) {
  if (!o || !shapes.includes(o.type)) throw Error('Unbekannter Objekttyp')
  const e = {
    id: idOK(o.id) ? o.id : uid(),
    type: o.type,
    x: num(o.x, 0),
    y: num(o.y, 0),
    w: num(o.w, 160, 0, 50000),
    h: num(o.h, 88, 0, 50000),
    text: typeof o.text === 'string' ? o.text.slice(0, 8000) : '',
    stroke: color(o.stroke, o.stroke === 'transparent' ? 'transparent' : inks[0]),
    fill: color(o.fill),
    ink: color(o.ink, inks[0]),
    width: num(o.width, 2, 0, 30),
    size: num(o.size, 20, 6, 240),
    angle: num(o.angle, 0, -100, 100),
    radius: num(o.radius, 0, 0, 400),
    opacity: num(o.opacity, 1, 0, 1),
    rough: !!o.rough,
    hand: !!o.hand,
    bold: !!o.bold,
    dash: !!o.dash,
    align: ['left', 'right'].includes(o.align) ? o.align : 'center',
  }
  if (pathTypes.includes(e.type)) {
    if (!Array.isArray(o.points) || o.points.length < 2 || o.points.length > 12000)
      throw Error('Pfad fehlt oder ist zu lang')
    e.points = o.points.map((p) => [num(p[0], 0, -50000, 50000), num(p[1], 0, -50000, 50000)])
    if (idOK(o.from)) e.from = o.from
    if (idOK(o.to)) e.to = o.to
    if (o.start) e.start = true
    if (o.curve) e.curve = true
  }
  if (e.type === 'image') {
    if (!/^data:image\/(jpeg|jpg|png|webp|gif);base64,[a-z0-9+/=]+$/i.test(o.src))
      throw Error('Nicht unterstütztes Bild')
    e.src = o.src
  }
  if (e.type === 'illustration') e.art = String(o.art).slice(0, 24)
  attributes(o, e)
  return e
}
export function project(title, items = [], sketch = false, records = []) {
  if (!Array.isArray(items) || items.length > MAX_ITEMS)
    throw Error('Maximal 3.000 Objekte pro Board')
  const board = {
    type: 'CollaborationDraw',
    version: 1,
    sketch: sketch === true,
    title:
      String(title || 'Ohne Titel')
        .trim()
        .slice(0, 80) || 'Ohne Titel',
    items: items.map(element),
  }
  if (new Set(board.items.map((e) => e.id)).size !== items.length)
    throw Error('Doppelte Objektkennung')
  const rows = recordsOf(records)
  if (rows.length || board.items.some(extended)) {
    validateStructure(board.items, rows)
    board.version = 2
    // Canonical record order also makes deletion and undo round-trip exactly.
    if (rows.length) board.records = rows.sort((a, b) => (a.id < b.id ? -1 : 1))
  }
  if (new Blob([JSON.stringify(board)]).size > MAX_BYTES)
    throw Error('Projekt zu groß (maximal 8 MB)')
  return board
}
export function copy(items, dx, dy) {
  return copyGraph(items, [], dx, dy).items
}
export function copyGraph(items, records = [], dx = 0, dy = 0) {
  const ids = new Map([...items, ...records].map((e) => [e.id, uid()]))
  const groups = new Map()
  for (const item of items) if (item.group && !groups.has(item.group)) groups.set(item.group, uid())
  const remap = tableCopy(items, ids)
  const next = items.map((e) =>
    element({
      ...e,
      ...remap(e),
      id: ids.get(e.id),
      x: e.x + dx,
      y: e.y + dy,
      from: ids.get(e.from),
      to: ids.get(e.to),
      group: groups.get(e.group),
      layer: ids.get(e.layer),
      topic:
        e.topic &&
        (ids.has(e.topic.link) && ids.has(e.topic.parent)
          ? { parent: ids.get(e.topic.parent), link: ids.get(e.topic.link), order: e.topic.order }
          : { order: e.topic.order }),
    }),
  )
  return { items: next, records: remapRecords(records, ids, dx, dy) }
}
export function aligned(items, how) {
  const result = new Map(),
    groups = new Map()
  for (const item of items) {
    const key = item.group || item.id
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(item)
  }
  const blocks = [...groups.values()].map((parts) => ({ parts, ...bounds(parts) }))
  const all = bounds(items)
  const vertical = ['top', 'middle', 'bottom', 'spaceY'].includes(how)
  const axis = vertical ? 'y' : 'x',
    span = vertical ? 'h' : 'w'
  const spacing = how === 'spaceX' || how === 'spaceY'
  const factor = ['right', 'bottom'].includes(how)
    ? 1
    : ['center', 'middle'].includes(how)
      ? 0.5
      : 0
  if (spacing) blocks.sort((a, b) => a[axis] - b[axis])
  let next = all[axis]
  const gap =
    (all[span] - blocks.reduce((sum, b) => sum + b[span], 0)) / Math.max(1, blocks.length - 1)
  for (const block of blocks) {
    const target = spacing ? next : all[axis] + factor * (all[span] - block[span])
    for (const e of block.parts) result.set(e.id, { ...e, [axis]: e[axis] + target - block[axis] })
    next += gap + block[span]
  }
  return items.map((e) => result.get(e.id))
}
export function visible(items, hidden) {
  // A local visibility change must not change formula inputs. A visible
  // bound shape deliberately shows its value, even if its raw data is hidden.
  items = computed(items)
  if (hidden?.size)
    items = items.filter((e) => !hidden.has(e.id) && !hidden.has(e.from) && !hidden.has(e.to))
  const map = new Map(items.map((e) => [e.id, e]))
  return items.map((e) => resolve(e, map))
}
