import { element, line, uid, color, inks } from '../model/board.js'

const types = new Map(
  Object.entries({
    rectangle: 'rect',
    diamond: 'diamond',
    ellipse: 'ellipse',
    line: 'line',
    arrow: 'arrow',
    freedraw: 'pen',
    draw: 'pen',
    text: 'text',
    stickynote: 'note',
    frame: 'rect',
    image: 'image',
  }),
)
export function excalidraw(data, warnings, records = []) {
  if (!Array.isArray(data.elements)) throw Error('Keine Excalidraw-Elemente gefunden')
  const all = data.elements.filter((e) => e && !e.isDeleted)
  const ids = new Map()
  for (const e of all) {
    if (!e.id) continue
    if (ids.has(e.id)) throw Error('Doppelte Objektkennung in der Excalidraw-Datei')
    ids.set(e.id, uid())
  }
  const labels = new Map(),
    containers = new Set(
      all
        .filter((e) =>
          ['rectangle', 'diamond', 'ellipse', 'arrow', 'line', 'stickynote'].includes(e.type),
        )
        .map((e) => e.id),
    )
  for (const e of all)
    if (e.type === 'text' && e.containerId && containers.has(e.containerId))
      labels.set(e.containerId, e)
  const items = []
  const groups = new Map()
  for (const e of all) {
    if (e.containerId && labels.get(e.containerId) === e) continue
    const type = types.get(e.type)
    if (!type) {
      warnings.add('Unbekannte Objekte übersprungen')
      continue
    }
    const text = labels.get(e.id) || e
    const group = Array.isArray(e.groupIds) && e.groupIds.at(-1)
    if (group && !groups.has(group)) groups.set(group, uid())
    const o = {
      id: ids.get(e.id),
      group: groups.get(group),
      type,
      x: e.x || 0,
      y: e.y || 0,
      w: e.width,
      h: e.height,
      text: text.originalText || text.text || e.name || '',
      fill: color(e.backgroundColor, type === 'note' ? '#ffed9f' : 'transparent'),
      stroke: e.strokeColor,
      ink: color(text.strokeColor, inks[0]),
      width: e.strokeWidth,
      size: text.fontSize,
      hand: [1, 5, 6, 7].includes(text.fontFamily),
      align: text.textAlign,
      rough: e.roughness !== 0,
      angle: e.angle,
      dash: ['dotted', 'dashed'].includes(e.strokeStyle),
      radius: e.roundness ? 12 : 0,
      opacity: (e.opacity ?? 100) / 100,
    }
    if (type === 'image') {
      o.src = data.files?.[e.fileId]?.dataURL
      if (!/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(o.src)) {
        warnings.add('Fehlende Bilder und SVG als Platzhalter')
        o.type = 'rect'
        o.text = 'Bild'
        o.dash = true
      }
    }
    if (['pen', 'arrow', 'line'].includes(type)) {
      let points = (e.points || []).map(([x, y]) => [x + o.x, y + o.y])
      if (!points.length) points = [[o.x, o.y]]
      if (points.length === 1) points.push([o.x + 0.1, o.y + 0.1])
      if (type !== 'pen') {
        o.from = ids.get(e.startBinding?.elementId)
        o.to = ids.get(e.endBinding?.elementId)
      }
      o.start = !!e.startArrowhead
      o.curve = !!e.roundness && !e.elbowed
      if (type === 'arrow' && e.endArrowhead === null) o.type = 'line'
      items.push(element(line(points, o)))
    } else items.push(element(o))
  }
  const bindable = new Set(items.filter((e) => !e.points).map((e) => e.id))
  for (const e of items)
    for (const edge of ['from', 'to']) {
      if (e[edge] && !bindable.has(e[edge])) {
        delete e[edge]
        warnings.add('Einzelne Verbindung gelöst')
      }
    }
  const included = new Set(items.map((item) => item.id))
  const frames = all.filter((e) => e.type === 'frame' && ids.has(e.id))
  if (frames.length > 300) throw Error('Zu viele Frames')
  for (const [order, frame] of frames.entries()) {
    const members = all
      .filter((e) => e.id === frame.id || e.frameId === frame.id)
      .map((e) => ids.get(e.id))
      .filter((id) => included.has(id))
    records.push({
      id: uid(),
      kind: 'section',
      name: frame.name || 'Frame ' + (order + 1),
      order,
      members,
    })
  }
  return items
}
