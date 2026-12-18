import { element, line, center, uid, fills, inks, clamp } from './board.js'

export function topic(text, order, parent, { x = 0, y = 0, tint = 1, sketch = false } = {}) {
  const root = !parent
  const item = element({
    type: 'rect',
    x,
    y,
    w: clamp(54 + text.length * 10, root ? 210 : 155, 380),
    h: clamp(Math.ceil(text.length / 30) * 26 + 26, root ? 78 : 60, 360),
    text,
    stroke: root ? inks[1] : inks[tint],
    fill: root ? inks[1] : fills[tint],
    ink: root ? '#ffffff' : inks[0],
    size: root ? 22 : 18,
    bold: root,
    radius: 16,
    rough: sketch,
    hand: sketch,
    layer: parent?.layer,
    topic: root ? { order } : { parent: parent.id, link: uid(), order },
  })
  return { item, link: root ? null : topicLink(parent, item) }
}
export function topicLink(parent, item) {
  const p = center(parent),
    q = center(item)
  return element(
    line(
      [
        [p.x, p.y],
        [q.x, q.y],
      ],
      {
        id: item.topic.link,
        from: parent.id,
        to: item.id,
        type: 'line',
        stroke: item.stroke,
        width: 2.4,
        rough: item.rough,
        layer: item.layer,
      },
    ),
  )
}
export function nextOrder(items, parent) {
  return items.reduce(
    (n, e) => (e.topic && e.topic.parent === parent ? Math.max(n, e.topic.order + 1) : n),
    0,
  )
}
