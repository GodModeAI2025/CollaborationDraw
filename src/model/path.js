// The renderer, pointer picking and edge labels use the same path geometry.
export function samples(e) {
  const p = e.points
  if (p.length <= 2 || (!e.curve && e.type !== 'pen')) return p
  const result = [p[0]]
  if (e.curve && p.length === 4) {
    for (let i = 1; i <= 32; i++) {
      const t = i / 32,
        s = 1 - t
      result.push(
        [0, 1].map(
          (j) =>
            s * s * s * p[0][j] +
            3 * s * s * t * p[1][j] +
            3 * s * t * t * p[2][j] +
            t * t * t * p[3][j],
        ),
      )
    }
    return result
  }
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b] = result.at(-1),
      [x, y] = p[i],
      [u, v] = p[i + 1]
    const steps = Math.max(1, Math.min(16, Math.ceil(Math.hypot(u - x, v - y) / 4)))
    for (let k = 1; k <= steps; k++) {
      const t = k / steps,
        s = 1 - t
      result.push([
        s * s * a + 2 * s * t * x + (t * t * (x + u)) / 2,
        s * s * b + 2 * s * t * y + (t * t * (y + v)) / 2,
      ])
    }
  }
  result.push(p.at(-1))
  return result
}
export function midPoint(p) {
  let total = 0
  const distances = p.map(([x, y], i) => {
    if (i) total += Math.hypot(x - p[i - 1][0], y - p[i - 1][1])
    return total
  })
  if (!total) return p[0]
  const i = distances.findIndex((d) => d >= total / 2)
  const t = (total / 2 - distances[i - 1]) / (distances[i] - distances[i - 1])
  return p[i].map((x, j) => p[i - 1][j] + (x - p[i - 1][j]) * t)
}
export function labelBox(e, p = samples(e)) {
  const [x, y] = midPoint(p),
    w = Math.min(300, e.text.length * e.size * 0.68 + 12),
    h = e.size * 1.44
  return { x: x - w / 2, y: y - h / 2, w, h }
}
