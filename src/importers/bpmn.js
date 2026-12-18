import { Graph } from './graph.js'
import { xmlTree, children, child } from './archive.js'
import { fills, inks } from '../model/board.js'
function coordinates(n, keys) {
  return keys.map((k) => {
    const value = n?.getAttribute(k)
    if (!value?.trim() || !Number.isFinite(+value)) throw Error('Fehlende BPMN-Koordinaten.')
    return Number(value)
  })
}
function kind(type, warnings) {
  if (type === 'startEvent' || type === 'endEvent')
    return {
      type: 'ellipse',
      symbol: type === 'endEvent' ? 'end' : 'start',
      width: type === 'endEvent' ? 4 : 2,
      fill: type === 'endEvent' ? fills[4] : fills[3],
      stroke: type === 'endEvent' ? inks[4] : inks[3],
    }
  if (type.endsWith('Event')) return { type: 'ellipse', fill: fills[1] }
  if (type.endsWith('Gateway'))
    return {
      type: 'diamond',
      symbol:
        type === 'parallelGateway'
          ? 'parallel'
          : type === 'exclusiveGateway'
            ? 'gateway'
            : undefined,
      fill: fills[5],
    }
  if (/task$|activity$|subProcess/i.test(type))
    return { symbol: /send|receive/i.test(type) ? 'message' : 'task', radius: 12, fill: fills[2] }
  if (type === 'participant' || type === 'lane')
    return { fill: 'transparent', stroke: '#9a9bb4', align: 'left' }
  if (type === 'dataStoreReference') return { symbol: 'database' }
  if (type === 'dataObjectReference') return { symbol: 'document' }
  warnings.add('Einzelne BPMN-Symbole wurden vereinfacht.')
  return {}
}
export function bpmn(source, warnings) {
  const xml = xmlTree(source)
  const lookup = new Map()
  const graph = new Graph()
  const all = [...xml.getElementsByTagName('*')]
  const plane = all.find((n) => n.localName === 'BPMNPlane')
  if (!plane) throw Error('BPMN benötigt eine Diagrammebene mit Koordinaten.')
  for (const el of all)
    if (el.hasAttribute('id')) {
      const id = el.getAttribute('id')
      if (lookup.has(id)) throw Error('Doppelte BPMN-Kennung')
      lookup.set(id, el)
    }
  const model = (el) => lookup.get(el.getAttribute('bpmnElement')?.split(':').at(-1))
  const ref = (el) => el.getAttribute('id')
  for (const n of children(plane, 'BPMNShape')) {
    const original = model(n)
    if (!original || n.getAttribute('isVisible') === 'false') continue
    const [x, y, w, h] = coordinates(child(n, 'Bounds'), ['x', 'y', 'width', 'height'])
    if (w <= 0 || h <= 0) throw Error('Ungültige BPMN-Größe.')
    graph.add(ref(original), {
      ...kind(original.localName, warnings),
      x,
      y,
      w,
      h,
      text: original.getAttribute('name') || child(original, 'text')?.textContent || '',
    })
  }
  if (!graph.nodes.size) throw Error('Keine BPMN-Formen mit Koordinaten gefunden.')
  for (const n of children(plane, 'BPMNEdge')) {
    const original = model(n)
    if (!original || n.getAttribute('isVisible') === 'false') continue
    const points = children(n, 'waypoint').map((p) => coordinates(p, ['x', 'y']))
    const join = graph.connect(
      original.getAttribute('sourceRef'),
      original.getAttribute('targetRef'),
      {
        text: original.getAttribute('name') || '',
        dash: original.localName !== 'sequenceFlow',
        type: original.localName === 'association' ? 'line' : 'arrow',
      },
      points.slice(1, -1),
    )
    if (!join) warnings.add('Fehlende BPMN-Anschlüsse übersprungen.')
  }
  warnings.add(
    'BPMN · Erste Diagrammebene als Zeichnung. Ausführungslogik, Marker und weitere Ebenen entfallen.',
  )
  return graph.items()
}
