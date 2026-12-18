import { uid, element, center, line, MAX_ITEMS, inks } from '../model/board.js'

// Interchange files keep their source identifiers inside the adapter only.
export class Graph {
  constructor() {
    this.nodes = new Map()
    this.links = []
  }
  check() {
    if (this.nodes.size + this.links.length >= MAX_ITEMS) throw Error('Zu viele Diagrammobjekte')
  }
  add(id, object) {
    this.check()
    if (id == null || this.nodes.has(id)) throw Error('Fehlende oder doppelte Formkennung')
    const shape = element({
      id: uid(),
      type: 'rect',
      fill: '#ffffff',
      size: 16,
      stroke: inks[2],
      ...object,
    })
    this.nodes.set(id, shape)
    return shape
  }
  connect(source, target, style = {}, bends = []) {
    this.check()
    const a = this.nodes.get(source),
      b = this.nodes.get(target)
    if (!a || !b) return false
    const begin = center(a),
      end = center(b)
    this.links.push(
      element(
        line([[begin.x, begin.y], ...bends, [end.x, end.y]], {
          type: 'arrow',
          from: a.id,
          to: b.id,
          stroke: inks[0],
          size: 15,
          ortho: !bends.length,
          ...style,
        }),
      ),
    )
    return true
  }
  items() {
    return [...this.links, ...this.nodes.values()]
  }
}
