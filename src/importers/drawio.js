import { inflateSync } from 'fflate'
import {
  uid,
  element,
  line,
  center,
  bounds,
  inks,
  MAX_BYTES,
  MAX_ITEMS,
  color,
} from '../model/board.js'

function parse(text) {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error('XML mit Dokumenttyp wird nicht unterstützt')
  const xml = new DOMParser().parseFromString(text, 'application/xml')
  if (xml.querySelector('parsererror')) throw Error('Die XML-Datei lässt sich nicht lesen')
  return xml.documentElement
}
function unpack(s) {
  if (s.startsWith('<')) return s
  const packed = Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
  const result = inflateSync(packed, { out: new Uint8Array(MAX_BYTES) })
  if (result.length >= MAX_BYTES) throw Error('Entpackte Seite zu groß')
  return decodeURIComponent(new TextDecoder().decode(result))
}
// Never insert labels or external resources into the DOM.
function label(s) {
  return (s || '')
    .replace(/<br\s*\/?>|<\/(?:div|p)>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(amp|quot|apos|nbsp|lt|gt|#\d+|#x[\da-f]+);/gi, (_, t) =>
      t[0] === '#'
        ? String.fromCodePoint(
            Math.min(
              0x10ffff,
              parseInt(t[1] === 'x' ? t.slice(2) : t.slice(1), t[1] === 'x' ? 16 : 10) || 32,
            ),
          )
        : { amp: '&', lt: '<', gt: '>', nbsp: ' ', quot: '"', apos: "'" }[t] || '',
    )
    .trim()
}
const number = (n, d = 0) => (Number.isFinite(parseFloat(n)) ? parseFloat(n) : d)
const attr = (n, k, d) => number(n?.getAttribute(k), d)
function page(root, warnings, records) {
  if (root.nodeName !== 'mxGraphModel') throw Error('Kein draw.io-Modell gefunden')
  const cells = Array.from(root.querySelectorAll('mxCell'))
  if (cells.length > MAX_ITEMS * 3) throw Error('Zu viele Zellen')
  const ids = new Map(),
    data = new Map(),
    items = []
  for (const n of cells) {
    const outer = n.parentElement
    const id = n.getAttribute('id') || outer?.getAttribute('id') || uid()
    const s = Object.fromEntries(
      (n.getAttribute('style') || '')
        .split(';')
        .filter(Boolean)
        .map((part) => {
          const i = part.indexOf('=')
          return i < 0 ? [part, '1'] : [part.slice(0, i), part.slice(i + 1)]
        }),
    )
    const g = n.querySelector('mxGeometry')
    const image = n
      .getAttribute('style')
      ?.match(
        /(?:^|;)image=(data:image\/(?:png|jpeg|jpg|gif|webp)(?:,|;(?:base64,)?)[\w+/=]+)(?:;|$)/i,
      )
    if (image) s.image = image[1].replace(/^(data:image\/\w+)(?:,|;(?:base64,)?)/i, '$1;base64,')
    const d = {
      n,
      g,
      s,
      id,
      parent: n.getAttribute('parent'),
      text: label(n.getAttribute('value') || outer?.getAttribute('label')),
      x: attr(g, 'x'),
      y: attr(g, 'y'),
      w: attr(g, 'width', 100),
      h: attr(g, 'height', 60),
    }
    if (ids.has(id)) throw Error('Doppelte Zellkennung im draw.io-Diagramm')
    ids.set(id, uid())
    data.set(id, d)
  }
  // Flattening must never turn invisible layers or folded groups into content.
  const hidden = new Set()
  for (const d of data.values()) {
    let node = d,
      depth = 0
    while (node) {
      if (++depth > 65) throw Error('Ungültige Gruppe')
      if (
        node.n.getAttribute('visible') === '0' ||
        (node !== d && node.n.getAttribute('collapsed') === '1')
      ) {
        hidden.add(d.id)
        break
      }
      node = data.get(node.parent)
    }
  }
  if (hidden.size) warnings.add('Ausgeblendete Inhalte übersprungen')
  const layers = new Map()
  function structure(d) {
    let parent = data.get(d.parent),
      group,
      layer
    while (parent) {
      if (parent.s.group) group = ids.get(parent.id)
      if (parent.parent === '0' && !parent.g && parent.text) {
        layer = ids.get(parent.id)
        if (!layers.has(layer))
          layers.set(layer, { id: layer, kind: 'layer', name: parent.text, order: layers.size + 1 })
      }
      parent = data.get(parent.parent)
    }
    return { group, layer }
  }
  function offset(d) {
    let x = 0,
      y = 0,
      par = data.get(d.parent),
      depth = 0
    while (par && par.g) {
      if (++depth > 64) throw Error('Ungültige Gruppe')
      x += par.x
      y += par.y
      par = data.get(par.parent)
    }
    return { x, y }
  }
  const nodes = new Map()
  for (const d of data.values()) {
    const { n, g, s, id, text, w, h } = d
    if (!g || n.getAttribute('vertex') !== '1' || s.group || s.edgeLabel || hidden.has(id)) continue
    const off = offset(d),
      par = data.get(d.parent)
    const rel = g.getAttribute('relative') === '1'
    const shift = g.querySelector('mxPoint[as="offset"]')
    const x = off.x + d.x * (rel && par ? par.w : 1) + attr(shift, 'x'),
      y = off.y + d.y * (rel && par ? par.h : 1) + attr(shift, 'y')
    let type =
      s.ellipse || s.shape === 'ellipse'
        ? 'ellipse'
        : s.rhombus || s.shape === 'rhombus'
          ? 'diamond'
          : s.text || s.shape === 'text'
            ? 'text'
            : 'rect'
    if (s.shape === 'note') type = 'note'
    if (s.image || s.shape === 'image') {
      if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(s.image || '')) type = 'image'
      else warnings.add('Externe Bilder als Rahmen')
    } else if (s.shape && !['note', 'rectangle', 'ellipse', 'rhombus', 'text'].includes(s.shape))
      warnings.add('Spezialformen vereinfacht')
    const e = element({
      id: ids.get(id),
      ...structure(d),
      type,
      x,
      y,
      w,
      h,
      text,
      src: s.image,
      fill:
        s.fillColor === 'none'
          ? 'transparent'
          : color(s.fillColor, type === 'text' ? 'transparent' : '#ffffff'),
      stroke:
        s.strokeColor === 'none' || type === 'text'
          ? 'transparent'
          : color(s.strokeColor, '#333333'),
      ink: color(s.fontColor, inks[0]),
      align: s.align,
      width: number(s.strokeWidth, 1.5),
      size: number(s.fontSize, 13),
      radius: s.rounded === '1' ? 12 : 0,
      bold: !!(number(s.fontStyle) & 1),
      dash: s.dashed === '1',
      angle: (number(s.rotation) * Math.PI) / 180,
      opacity: number(s.opacity, 100) / 100,
      rough: s.sketch === '1',
    })
    nodes.set(id, e)
    items.push(e)
  }
  const edges = []
  for (const d of data.values()) {
    const { n, g, s, id, text } = d
    if (
      n.getAttribute('edge') !== '1' ||
      hidden.has(id) ||
      hidden.has(n.getAttribute('source')) ||
      hidden.has(n.getAttribute('target'))
    )
      continue
    const a = nodes.get(n.getAttribute('source')),
      b = nodes.get(n.getAttribute('target')),
      off = offset(d)
    const point = (p) => [attr(p, 'x') + off.x, attr(p, 'y') + off.y]
    const end = (node, key) => {
      if (node) {
        const c = center(node)
        return [c.x, c.y]
      }
      const p = g?.querySelector('mxPoint[as="' + key + 'Point"]')
      return p ? point(p) : null
    }
    const p = end(a, 'source'),
      q = end(b, 'target')
    if (!p || !q) {
      warnings.add('Unvollständige Verbindung übersprungen')
      continue
    }
    const bends = Array.from(g?.querySelectorAll('Array[as="points"] mxPoint') || [], point)
    const autoRoute = !bends.length && s.curved !== '1' && s.edgeStyle?.includes('orthogonal')
    if (autoRoute && Math.abs(q[1] - p[1]) > 5 && Math.abs(q[0] - p[0]) > 5) {
      const mx = (p[0] + q[0]) / 2
      bends.push([mx, p[1]], [mx, q[1]])
    }
    const edgeLabel = [...data.values()].find(
      (c) => c.parent === id && c.s.edgeLabel && !hidden.has(c.id),
    )
    edges.push(
      element(
        line([p, ...bends, q], {
          type: s.endArrow === 'none' ? 'line' : 'arrow',
          id: ids.get(id),
          ...structure(d),
          from: a?.id,
          to: b?.id,
          start: !!s.startArrow && s.startArrow !== 'none',
          stroke: color(s.strokeColor, inks[0]),
          width: number(s.strokeWidth, 1.6),
          size: number(s.fontSize, 13),
          text: text || edgeLabel?.text,
          ink: color(s.fontColor, inks[0]),
          dash: s.dashed === '1',
          curve: s.curved === '1',
          ortho: autoRoute,
          rough: s.sketch === '1',
          hand: s.sketch === '1',
          opacity: number(s.opacity, 100) / 100,
          bold: !!(number(s.fontStyle) & 1),
        }),
      ),
    )
  }
  records.push(...layers.values())
  return [...edges, ...items]
}
export function drawio(text, warnings, records = []) {
  const doc = parse(text)
  const pages = doc.nodeName === 'mxGraphModel' ? [doc] : [...doc.querySelectorAll('diagram')]
  if (pages.length > 50) throw Error('Maximal 50 Seiten')
  const all = []
  let total = 0
  for (const d of pages) {
    let model = d.nodeName === 'mxGraphModel' ? d : d.querySelector('mxGraphModel')
    if (!model) {
      const xml = unpack(d.textContent.trim())
      total += xml.length
      if (total > MAX_BYTES) throw Error('Zu viele entpackte Daten')
      model = parse(xml)
    }
    const parts = page(model, warnings, records)
    if (!parts.length) continue
    if (pages.length > 1) {
      const order = records.filter((r) => r.kind === 'section').length
      records.push({
        id: uid(),
        kind: 'section',
        name: d.getAttribute('name') || 'Seite ' + (order + 1),
        order,
        members: parts.map((e) => e.id),
      })
    }
    const a = bounds(all),
      b = bounds(parts)
    if (all.length)
      for (const e of parts) {
        e.x += a.x + a.w + 120 - b.x
        e.y += a.y - b.y
      }
    all.push(...parts)
    if (all.length > MAX_ITEMS) throw Error('Zu viele Objekte')
  }
  if (pages.length > 1) warnings.add('Seiten nebeneinander angeordnet')
  return all
}
