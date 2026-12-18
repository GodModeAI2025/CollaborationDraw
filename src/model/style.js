import { element } from './board.js'

export const stylable = (e) => !['image', 'illustration'].includes(e.type)
export const hasStroke = (e) => !['note', 'text', 'image', 'illustration'].includes(e.type)
export const hasText = (e) => !['pen', 'image', 'illustration'].includes(e.type)
export const hasFill = (e) =>
  !['pen', 'arrow', 'image', 'illustration'].includes(e.type) &&
  (e.type !== 'line' || e.points.length > 2)

export function modeOf(e) {
  if (!stylable(e)) return null
  if (e.type === 'text') return !!e.hand
  if (e.text && e.hand !== e.rough) return 'mixed'
  return !!e.rough
}
export function modeFor(items, pen) {
  const modes = new Set(items.map(modeOf).filter((x) => x !== null))
  if (modes.size > 1) return 'mixed'
  return modes.size ? modes.values().next().value : pen.rough
}

export function textBox(text, size) {
  const lines = text.split('\n')
  return {
    w: Math.max(
      60,
      Math.min(2400, Math.max(...lines.map((l) => [...l].length)) * size * 0.62 + 10),
    ),
    h: Math.min(50000, Math.max(size * 1.35, lines.length * size * 1.35)),
  }
}
export function restyle(e, values) {
  if (!stylable(e)) return e
  const style = { ...values }
  if (!hasStroke(e)) {
    delete style.stroke
    delete style.width
    delete style.dash
  }
  if (!hasFill(e)) delete style.fill
  if (!hasText(e)) {
    delete style.size
    delete style.ink
  }
  if (e.type === 'text' && style.size !== undefined) {
    const f = style.size / e.size
    style.w = e.w * f
    style.h = e.h * f
  }
  return element({ ...e, ...style })
}
