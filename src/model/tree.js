// A topic points to one ordinary connector. Extra arrows remain drawing objects.
// No DOM, fonts or project strings are needed in the layout worker.
const joins = (edge, a, b) =>
  edge &&
  ['line', 'arrow'].includes(edge.type) &&
  ((edge.from === a && edge.to === b) || (edge.from === b && edge.to === a))
export const MAX_DEPTH = 80
export function checkTree(items) {
  const index = new Map(items.map((e) => [e.id, e]))
  for (const e of items) {
    if (!e.topic) continue
    if (e.points) throw Error('Eine Verbindung kann kein Thema sein.')
    const { parent, link } = e.topic
    if (parent && !joins(index.get(link), parent, e.id))
      throw Error('Verbindung zum Oberthema fehlt.')
    let p = e
    for (let n = 0; p.topic.parent; n++) {
      p = index.get(p.topic.parent)
      if (!p?.topic) throw Error('Oberthema fehlt.')
      if (p === e || n >= MAX_DEPTH) throw Error('Kreis oder zu große Tiefe in der Mindmap.')
    }
  }
}
// A detached branch becomes a separate tree in the same undoable operation.
export function detachBroken(items, set, remove) {
  const deleted = new Set(remove)
  const next = new Map(set.map((e) => [e.id, e]))
  for (const old of items) {
    const e = next.get(old.id) || old
    if (!e.topic?.parent || deleted.has(e.id)) continue
    const { parent, link, order } = e.topic
    if (
      deleted.has(parent) ||
      deleted.has(link) ||
      (next.has(link) && !joins(next.get(link), parent, e.id)) ||
      (next.has(parent) && !next.get(parent).topic)
    )
      next.set(e.id, { ...e, topic: { order } })
  }
  return [...next.values()]
}
export function suggest(items, root) {
  const available = new Map(
    items
      .filter((e) => !e.points && !e.topic && !e.cell && !e.binding && !e.group && !e.lock)
      .map((e) => [e.id, e]),
  )
  if (!available.has(root)) throw Error('Bitte eine einzelne freie Form als Wurzel auswählen.')
  const neighbors = new Map()
  for (const edge of items) {
    if (!available.has(edge.from) || !available.has(edge.to) || !joins(edge, edge.from, edge.to))
      continue
    for (const [a, b] of [
      [edge.from, edge.to],
      [edge.to, edge.from],
    ]) {
      if (!neighbors.has(a)) neighbors.set(a, [])
      neighbors.get(a).push([b, edge.id])
    }
  }
  const set = [
    {
      ...available.get(root),
      topic: { order: items.filter((e) => e.topic && !e.topic.parent).length },
    },
  ]
  available.delete(root)
  for (const { id } of set) {
    let order = 0
    for (const [child, link] of neighbors.get(id) || [])
      if (available.has(child)) {
        set.push({ ...available.get(child), topic: { parent: id, link, order: order++ } })
        available.delete(child)
      }
  }
  return set
}
export function outlineRows(items, focus, collapsed = new Set()) {
  const children = new Map()
  for (const item of items)
    if (item.topic) {
      const p = item.topic.parent
      if (!children.has(p)) children.set(p, [])
      children.get(p).push(item)
    }
  const rows = []
  function visit(item, depth) {
    const group = children.get(item.id)
    rows.push({ item, depth, hasChildren: !!group })
    if (group && !collapsed.has(item.id) && depth < MAX_DEPTH)
      for (const child of sort(group)) visit(child, depth + 1)
  }
  const sort = (list) => list.sort((a, b) => a.topic.order - b.topic.order)
  const root = focus && items.find((e) => e.id === focus && e.topic)
  for (const item of root ? [root] : sort(children.get(undefined) || [])) visit(item, 0)
  return rows
}
export function filterTopics(items, hidden, focus, collapsed) {
  if (!focus && !collapsed.size) return
  const shown = new Set(outlineRows(items, focus, collapsed).map((r) => r.item.id))
  for (const e of items) {
    if (shown.has(e.id)) continue
    if (e.topic || (focus && !(shown.has(e.from) && shown.has(e.to)))) hidden.add(e.id)
  }
}
function box(e) {
  const s = Math.abs(Math.sin(e.angle || 0)),
    c = Math.abs(Math.cos(e.angle || 0))
  const w = c * e.w + s * e.h,
    h = s * e.w + c * e.h
  return { id: e.id, x: e.x, y: e.y, w: e.w, h: e.h, bw: w, bh: h }
}
export function geometry(items, root) {
  const anchored = new Set(items.flatMap((e) => (e.lock ? [e.id, e.from, e.to] : [])))
  const nodes = outlineRows(items, root).map(({ item: e, depth }) => ({
    ...box(e),
    parent: e.topic.parent,
    depth,
    fixed: !!e.group || anchored.has(e.id),
  }))
  const own = new Set(nodes.map((e) => e.id))
  const obstacles = items.filter((e) => !e.points && !own.has(e.id)).map(box)
  return { nodes, obstacles }
}
const cx = (n) => n.x + n.w / 2,
  cy = (n) => n.y + n.h / 2
export function layout({ nodes, obstacles = [] }, kind) {
  if (!nodes.length) return []
  if (!['list', 'radial', 'org', 'branches'].includes(kind)) throw Error('Unbekannte Anordnung')
  const indexed = new Map(nodes.map((n) => [n.id, { ...n, children: [], leaves: 1 }]))
  const roots = []
  const heights = [],
    widths = [],
    diameters = []
  for (const n of indexed.values()) {
    const p = indexed.get(n.parent)
    if (p) p.children.push(n)
    else roots.push(n)
    const d = n.depth
    heights[d] = Math.max(heights[d] || 0, n.bh)
    widths[d] = Math.max(widths[d] || 0, n.bw)
    diameters[d] = Math.max(diameters[d] || 0, Math.hypot(n.bw, n.bh))
  }
  const sum = (arr, key) => arr.reduce((s, n) => s + n[key], 0)
  for (const n of [...indexed.values()].reverse()) {
    if (n.children.length) n.leaves = sum(n.children, 'leaves')
    n.width = Math.max(n.bw + 36, sum(n.children, 'width'))
    n.height = Math.max(n.bh + 30, sum(n.children, 'height'))
  }
  const offsets = (sizes, gap) => {
    const out = [0]
    for (let i = 1; i < sizes.length; i++)
      out.push(out[i - 1] + (sizes[i - 1] + sizes[i]) / 2 + gap)
    return out
  }
  const xs = offsets(widths, 90),
    ys = offsets(heights, 80)
  const placed = [...obstacles, ...nodes.filter((n) => n.fixed)]
  function place(n, x, y) {
    if (n.fixed) return
    n.x = Math.round(x - n.w / 2)
    n.y = Math.round(y - n.h / 2)
    // Sorting only intersecting intervals keeps large ordinary trees responsive.
    const bands = []
    for (const b of placed) {
      if (Math.abs(cx(b) - cx(n)) < (n.bw + b.bw) / 2 + 12) {
        const half = (n.bh + b.bh) / 2 + 12
        bands.push([cy(b) - half, cy(b) + half])
      }
    }
    for (const [start, end] of bands.sort((a, b) => a[0] - b[0])) {
      if (cy(n) > start && cy(n) < end) n.y = Math.ceil(end - n.h / 2)
    }
    if (Math.abs(n.x) > 1e6 || Math.abs(n.y) > 1e6)
      throw Error('Die Anordnung ist zu groß. Bitte einen Teilzweig wählen.')
    placed.push(n)
  }
  let top = nodes[0].y
  for (const root of roots) {
    const x = cx(nodes[0]),
      y = top + root.h / 2
    const circle = offsets(diameters, 68)
    for (let d = 1; d < circle.length; d++) {
      const arc =
        (diameters[d] + 36) / Math.max(0.0001, 2 * Math.sin(Math.PI / Math.max(2, root.leaves)))
      circle[d] = Math.max(
        arc,
        circle[d],
        circle[d - 1] + (diameters[d - 1] + diameters[d]) / 2 + 68,
      )
    }
    let bottom = top
    function visit(n, mid, start, span) {
      const d = n.depth
      const angle = start + span / 2
      if (kind === 'org') place(n, mid, y + ys[d])
      if (kind === 'branches') place(n, x + xs[d], mid)
      if (kind === 'list') place(n, x + 50 * d, top + n.bh / 2)
      if (kind === 'radial')
        place(n, x + Math.cos(angle) * circle[d], y + Math.sin(angle) * circle[d])
      bottom = Math.max(bottom, cy(n) + n.bh / 2)
      if (kind === 'list') top = bottom + 24
      const size = kind === 'org' ? 'width' : 'height'
      let edge = mid - sum(n.children, size) / 2
      for (const c of n.children) {
        const step = (span * c.leaves) / n.leaves
        visit(c, edge + c[size] / 2, start, step)
        start += step
        edge += c[size]
      }
    }
    visit(root, kind === 'org' ? x : y, -Math.PI, 2 * Math.PI)
    top = bottom + 90
  }
  return Array.from(indexed.values(), ({ id, x, y }) => ({ id, x, y }))
}
