import { uid, center, edgeLabel, pathPoints, visualBounds } from '../model/board.js'
import { xml } from './xml.js'

export function drawioFile(items) {
  const ids = new Map(items.map((e, i) => [e.id, String(i + 2)]))
  const color = (s) => (s === 'transparent' ? 'none' : s.slice(0, 7))
  const area = visualBounds(items)
  const dx = 40 - area.x,
    dy = 40 - area.y
  const point = (p, as) =>
    '<mxPoint x="' + (p.x + dx) + '" y="' + (p.y + dy) + '"' + (as ? ' as="' + as + '"' : '') + '/>'
  const rows = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>']
  for (const e of items) {
    const label = xml(
      xml(e.text || (e.type === 'illustration' ? 'Illustration' : '')).replaceAll('&#10;', '<br>'),
    )
    const style = [
      'html=1',
      'whiteSpace=wrap',
      'align=' + e.align,
      'fontSize=' + e.size,
      'fontColor=' + color(e.ink),
      'strokeColor=' + color(e.stroke),
      'strokeWidth=' + e.width,
      'fillColor=' + color(e.fill),
      'opacity=' + Math.round(e.opacity * 100),
      'fontStyle=' + (e.bold ? 1 : 0),
      'dashed=' + (e.dash ? 1 : 0),
      'sketch=' + (e.rough ? 1 : 0),
    ]
    let attrs, geometry
    if (e.points) {
      const path = pathPoints(e)
      const from = ids.get(e.from),
        to = ids.get(e.to)
      attrs =
        'edge="1"' + (from ? ' source="' + from + '"' : '') + (to ? ' target="' + to + '"' : '')
      style.push(
        'endArrow=' + (e.type === 'arrow' ? 'classic' : 'none'),
        'startArrow=' + (e.start ? 'classic' : 'none'),
      )
      style.push(e.ortho ? 'edgeStyle=orthogonalEdgeStyle' : 'edgeStyle=none')
      if (e.curve) style.push('curved=1')
      const side = { west: [0, 0.5], east: [1, 0.5], north: [0.5, 0], south: [0.5, 1] }
      for (const key of ['exit', 'entry'])
        if (e[key]) style.push(key + 'X=' + side[e[key]][0], key + 'Y=' + side[e[key]][1])
      const waypoints =
        path.length > 2
          ? '<Array as="points">' +
            path
              .slice(1, -1)
              .map((p) => point(p))
              .join('') +
            '</Array>'
          : ''
      geometry =
        '<mxGeometry relative="1" as="geometry">' +
        (!from ? point(path[0], 'sourcePoint') : '') +
        (!to ? point(path.at(-1), 'targetPoint') : '') +
        waypoints +
        '</mxGeometry>'
    } else {
      attrs = 'vertex="1"'
      if (e.type === 'ellipse') style.unshift('ellipse')
      if (e.type === 'diamond') style.unshift('rhombus')
      if (e.type === 'text') style.unshift('text')
      if (e.type === 'note') style.push('shape=note')
      if (e.type === 'image') style.push('shape=image', 'image=' + e.src.replace(';base64,', ','))
      if (e.radius) style.push('rounded=1')
      if (e.angle) style.push('rotation=' + (e.angle * 180) / Math.PI)
      geometry =
        '<mxGeometry x="' +
        (e.x + dx) +
        '" y="' +
        (e.y + dy) +
        '" width="' +
        e.w +
        '" height="' +
        e.h +
        '" as="geometry"/>'
    }
    rows.push(
      '<mxCell id="' +
        ids.get(e.id) +
        '" value="' +
        label +
        '" style="' +
        xml(style.join(';') + ';') +
        '" parent="1" ' +
        attrs +
        '>' +
        geometry +
        '</mxCell>',
    )
  }
  const content =
    '<mxfile compressed="false"><diagram id="view" name="Board"><mxGraphModel grid="1" page="0"><root>' +
    rows.join('') +
    '</root></mxGraphModel></diagram></mxfile>'
  return new Blob([content], { type: 'application/xml' })
}
// Excalidraw places labels at the middle point by index. Put one at
// half the path length and subdivide a straight segment on the shorter
// list of bends so the label follows the visible line, not a corner.
function labelPoints(points) {
  if (points.length < 3 || points.length > 32) return points
  const lengths = points.map(([x, y], i) =>
    i ? Math.hypot(x - points[i - 1][0], y - points[i - 1][1]) : 0,
  )
  let distance = lengths.reduce((sum, n) => sum + n, 0) / 2
  if (!distance) return points
  let i = 1
  while (i < points.length - 1 && distance > lengths[i]) distance -= lengths[i++]
  const at = distance / lengths[i]
  const left = points.slice(0, i),
    right = points.slice(i)
  const center = left.at(-1).map((v, n) => v + (right[0][n] - v) * at)
  if (at === 1) right.shift()
  function extend(side, length) {
    if (side.length >= length) return
    const a = side[0],
      b = side[1] || center,
      count = length - side.length
    const extra = Array.from({ length: count }, (_, j) =>
      a.map((v, n) => v + ((b[n] - v) * (j + 1)) / (count + 1)),
    )
    side.splice(1, 0, ...extra)
  }
  extend(left, right.length)
  extend(right.reverse(), left.length)
  return [...left, center, ...right.reverse()]
}
const formats = {
  rect: 'rectangle',
  diamond: 'diamond',
  ellipse: 'ellipse',
  image: 'image',
  pen: 'freedraw',
  text: 'text',
  line: 'line',
  arrow: 'arrow',
}
export function excalidrawFile(items) {
  const targets = new Set(items.filter((e) => !e.points).map((e) => e.id))
  const ids = new Map(items.map((e) => [e.id, uid()]))
  const files = {},
    elements = [],
    bound = new Map()
  const now = Date.now()
  const key = () => Math.floor(Math.random() * 2000000000) + 1
  function binding(target, e) {
    if (!targets.has(target)) return null
    const id = ids.get(target)
    if (!bound.has(id)) bound.set(id, [])
    bound.get(id).push({ type: 'arrow', id: ids.get(e.id) })
    return { elementId: id, focus: 0, gap: 1 }
  }
  for (const e of items) {
    const type =
      e.type === 'line' && (e.from || e.to || e.text) ? 'arrow' : formats[e.type] || 'rectangle'
    const obj = {
      id: ids.get(e.id),
      type,
      x: e.x,
      y: e.y,
      width: e.w,
      height: e.h,
      angle: e.angle,
      strokeColor: e.stroke,
      backgroundColor: e.fill,
      fillStyle: 'solid',
      strokeWidth: e.width || 1,
      strokeStyle: e.dash ? 'dashed' : 'solid',
      roughness: e.rough ? 1 : 0,
      opacity: Math.round(e.opacity * 100),
      groupIds: [],
      frameId: null,
      roundness: e.radius ? { type: 3 } : null,
      seed: key(),
      version: 1,
      versionNonce: key(),
      isDeleted: false,
      boundElements: [],
      updated: now,
      link: null,
      locked: false,
    }
    if (e.points) {
      const first = e.points[0]
      obj.x += first[0]
      obj.y += first[1]
      obj.points = e.points.map(([x, y]) => [x - first[0], y - first[1]])
      if (type === 'arrow' && e.text && !e.curve) obj.points = labelPoints(obj.points)
      obj.lastCommittedPoint = null
      if (e.type === 'pen') Object.assign(obj, { pressures: [], simulatePressure: true })
      else
        Object.assign(obj, {
          startBinding: binding(e.from, e),
          endBinding: binding(e.to, e),
          startArrowhead: e.start ? 'arrow' : null,
          endArrowhead: e.type === 'arrow' ? 'arrow' : null,
          elbowed: false,
          roundness: e.curve ? { type: 2 } : null,
        })
    }
    if (e.type === 'image') {
      const fileId = uid().replaceAll('-', '')
      files[fileId] = {
        id: fileId,
        mimeType: e.src.slice(5, e.src.indexOf(';')),
        dataURL: e.src,
        created: now,
      }
      Object.assign(obj, { fileId, scale: [1, 1], crop: null, status: 'saved' })
    }
    elements.push(obj)
    const text = e.text || (e.type === 'illustration' ? 'Illustration' : '')
    if ((text || e.type === 'text') && !['pen', 'image'].includes(e.type)) {
      const plain = e.type === 'text'
      const label = plain
        ? obj
        : { ...obj, id: uid(), type: 'text', seed: key(), versionNonce: key(), boundElements: [] }
      const c = center(e.points ? edgeLabel(e) : e)
      if (!plain) {
        for (const key of [
          'points',
          'lastCommittedPoint',
          'startBinding',
          'endBinding',
          'startArrowhead',
          'endArrowhead',
          'elbowed',
        ])
          delete label[key]
        label.width = Math.max(
          16,
          Math.max(...text.split('\n').map((l) => l.length)) * e.size * 0.6,
        )
        label.height = e.size * 1.25 * text.split('\n').length
        label.x = c.x - label.width / 2
        label.y = c.y - label.height / 2
        obj.boundElements.push({ type: 'text', id: label.id })
        elements.push(label)
      }
      Object.assign(label, {
        text,
        originalText: text,
        fontSize: e.size,
        fontFamily: e.hand ? 1 : 2,
        strokeColor: e.ink,
        backgroundColor: 'transparent',
        textAlign: e.align,
        verticalAlign: 'middle',
        containerId: plain ? null : obj.id,
        lineHeight: 1.25,
        autoResize: true,
        roundness: null,
      })
    }
  }
  for (const e of elements) if (bound.has(e.id)) e.boundElements.push(...bound.get(e.id))
  const data = {
    type: 'excalidraw',
    version: 2,
    source: 'CollaborationDraw',
    elements,
    appState: { viewBackgroundColor: '#ffffff', gridSize: null },
    files,
  }
  return new Blob([JSON.stringify(data)], { type: 'application/json' })
}
