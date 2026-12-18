export const directions = { east: [1, 0], west: [-1, 0], south: [0, 1], north: [0, -1] }
function direction(a, b) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1]
  return Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'east' : 'west') : dy >= 0 ? 'south' : 'north'
}
const shift = (p, dir, len = 18) => p.map((v, i) => v + directions[dir][i] * len)
const middle = (e, fallback) => (e ? [e.x + e.w / 2, e.y + e.h / 2] : fallback)
export function port(e, side, anchor) {
  const [x, y] = shift(middle(e), side, 100000)
  return anchor(e, { x, y })
}
const flat = (p, q, r, k) =>
  p[k] === q[k] && q[k] === r[k] && (r[1 - k] - q[1 - k]) * (q[1 - k] - p[1 - k]) >= 0
function simplify(points) {
  const out = []
  for (const p of points) {
    const q = out.at(-1),
      r = out.at(-2)
    if (q && p[0] === q[0] && p[1] === q[1]) continue
    if (r && (flat(r, q, p, 0) || flat(r, q, p, 1))) out.pop()
    out.push(p)
  }
  return out.length > 1 ? out : [out[0], out[0]]
}
// Pick a short Manhattan path, avoiding re-entry through the endpoint boxes.
function cost(points, boxes) {
  let score = points.length * 7
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1],
      q = points[i]
    score += Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1])
    for (const b of boxes) {
      const eps = 0.01
      if (
        Math.max(p[0], q[0]) > b.x + eps &&
        Math.min(p[0], q[0]) < b.x + b.w - eps &&
        Math.max(p[1], q[1]) > b.y + eps &&
        Math.min(p[1], q[1]) < b.y + b.h - eps
      )
        score += 1e7
    }
  }
  return score
}
export function orthogonal(e, a, b, points, anchor) {
  const ca = middle(a, points[0]),
    cb = middle(b, points.at(-1))
  const exit = e.exit || direction(ca, cb),
    entry = e.entry || direction(cb, ca)
  const start = a ? port(a, exit, anchor) : ca,
    end = b ? port(b, entry, anchor) : cb
  const p = a ? shift(start, exit) : start,
    q = b ? shift(end, entry) : end
  const boxes = [a, b].filter(Boolean)
  const x = [
    (p[0] + q[0]) / 2,
    Math.min(p[0], q[0], ...boxes.map((v) => v.x)) - 24,
    Math.max(p[0], q[0], ...boxes.map((v) => v.x + v.w)) + 24,
  ]
  const y = [
    (p[1] + q[1]) / 2,
    Math.min(p[1], q[1], ...boxes.map((v) => v.y)) - 24,
    Math.max(p[1], q[1], ...boxes.map((v) => v.y + v.h)) + 24,
  ]
  const routes = [
    [[p[0], q[1]]],
    [[q[0], p[1]]],
    ...x.map((m) => [
      [m, p[1]],
      [m, q[1]],
    ]),
    ...y.map((m) => [
      [p[0], m],
      [q[0], m],
    ]),
  ]
  let best,
    score = Infinity
  for (const middle of routes) {
    const path = simplify([p, ...middle, q])
    const distance = cost(path, boxes)
    if (distance < score) {
      score = distance
      best = path
    }
  }
  return simplify([start, ...best, end])
}
export const roundGrid = (n, unit) => (unit ? Math.round(n / unit) * unit : n)
export function snapDelta(box, delta, obstacles, zoom, grid) {
  const result = {}
  for (const [axis, span, guide] of [
    ['x', 'w', 'guideX'],
    ['y', 'h', 'guideY'],
  ]) {
    const value = box[axis] + delta[axis]
    result[axis] = roundGrid(value, grid) - box[axis]
    let nearest = 6 / zoom
    for (const e of obstacles) {
      for (const i of [0, 0.5, 1])
        for (const j of [0, 0.5, 1]) {
          const marker = e[axis] + e[span] * i
          const offset = marker - (value + box[span] * j)
          if (Math.abs(offset) < nearest) {
            nearest = Math.abs(offset)
            result[axis] = delta[axis] + offset
            result[guide] = marker
          }
        }
    }
  }
  return result
}
