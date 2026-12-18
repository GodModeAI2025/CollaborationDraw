import { Graph } from './graph.js'
import { color, inks } from '../model/board.js'

function label(e) {
  const source =
    e.graphic?.Text?.html ||
    e.children?.find((c) => !c.hidden && c.graphic?.Text)?.graphic?.Text?.html ||
    e.text ||
    ''
  return String(source)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
}
export function gliffy(data, warnings) {
  const stage = data.stage
  if (!Array.isArray(stage?.objects)) throw Error('Keine unterstützte Gliffy-Zeichnung')
  const hidden = new Set(
    (stage.layers || []).filter((l) => l.hidden || l.visible === false).map((l) => l.id),
  )
  const graph = new Graph(),
    links = []
  let count = 0
  const shown = (e) => !!e && !e.hidden && e.visible !== false && !hidden.has(e.layerId)
  function add(list, dx, dy, depth) {
    if (depth > 32 || !Array.isArray(list)) throw Error('Ungültige Gliffy-Gruppe')
    for (const e of list) {
      if (++count > 6000) throw Error('Zu viele Gliffy-Einträge')
      if (!shown(e)) continue
      const x = Number(e.x || 0) + dx,
        y = Number(e.y || 0) + dy
      const g = e.graphic
      if (!g && e.children) {
        add(e.children, x, y, depth + 1)
        continue
      }
      if (g?.Line) {
        links.push(e)
        continue
      }
      const s = g?.Shape || {}
      const kind = s.tid || e.uid || ''
      const type = /ellipse|circle/i.test(kind)
        ? 'ellipse'
        : /diamond|rhombus/i.test(kind)
          ? 'diamond'
          : g?.Text
            ? 'text'
            : 'rect'
      graph.add(e.id, {
        type,
        x,
        y,
        w: e.width,
        h: e.height,
        text: label({ ...e, children: e.children?.filter(shown) }),
        angle: ((e.rotation || 0) * Math.PI) / 180,
        fill: color(s.fillColor, type === 'text' ? 'transparent' : '#ffffff'),
        stroke: color(s.strokeColor, inks[0]),
        width: s.strokeWidth,
        opacity: s.opacity,
      })
    }
  }
  add(stage.objects, 0, 0, 0)
  for (const e of links) {
    const a = e.constraints?.startConstraint?.StartPositionConstraint?.nodeId
    const b = e.constraints?.endConstraint?.EndPositionConstraint?.nodeId
    const s = e.graphic.Line
    if (
      !graph.connect(a, b, {
        type: s.endArrow ? 'arrow' : 'line',
        text: label(e),
        stroke: color(s.strokeColor, inks[0]),
        width: s.strokeWidth,
      })
    )
      warnings.add('Ungebundene Linien ausgelassen.')
  }
  warnings.add(
    'Gliffy · Grundformen, einfache Texte und gebundene Linien. Gruppen, Bilder und Stile vereinfacht.',
  )
  return graph.items()
}
