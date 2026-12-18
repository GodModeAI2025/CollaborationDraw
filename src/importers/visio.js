import { xmlTree, children, child, unpack } from './archive.js'
import { Graph } from './graph.js'
import { bounds, uid, project, visible, MAX_ITEMS } from '../model/board.js'

function cells(element) {
  return new Map(children(element, 'Cell').map((c) => [c.getAttribute('N'), c.getAttribute('V')]))
}
function pageShapes(xml, settings, warnings) {
  const sheet = child(settings, 'PageSheet')
  const layers = children(sheet, 'Section').find((el) => el.getAttribute('N') === 'Layer')
  const hidden = new Set(
    children(layers, 'Row')
      .filter((row) => ['0', 'false'].includes(cells(row).get('Visible')))
      .map((row) => row.getAttribute('IX')),
  )
  const pageHeight = Number(cells(sheet).get('PageHeight')) || 11
  const graph = new Graph()
  const terminals = new Map()
  for (const c of children(child(xml, 'Connects'), 'Connect')) {
    const id = c.getAttribute('FromSheet')
    if (!terminals.has(id)) terminals.set(id, {})
    const name = c.getAttribute('FromCell') || ''
    if (/^(Begin|End)[XY]$/.test(name))
      terminals.get(id)[name.startsWith('Begin') ? 'from' : 'to'] = c.getAttribute('ToSheet')
  }
  const links = []
  for (const n of children(child(xml, 'Shapes'), 'Shape')) {
    const values = cells(n)
    const id = n.getAttribute('ID')
    if (
      n.getAttribute('Del') === '1' ||
      values.get('NoShow') === '1' ||
      values.get('Visible') === '0' ||
      (values.get('LayerMember') || '').split(/[;,]/).some((v) => hidden.has(v.trim()))
    )
      continue
    const text = child(n, 'Text')?.textContent?.trim() || ''
    if (terminals.has(id) || values.has('BeginX')) {
      links.push({ id, text })
      continue
    }
    const x = Number(values.get('PinX')),
      y = Number(values.get('PinY'))
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      warnings.add('Formen ohne Position ausgelassen.')
      continue
    }
    const w = (Number(values.get('Width')) || 1.5) * 96,
      h = (Number(values.get('Height')) || 0.8) * 96
    const name = n.getAttribute('NameU') || ''
    const type = /Ellipse|Circle/i.test(name)
      ? 'ellipse'
      : /Decision|Diamond/i.test(name)
        ? 'diamond'
        : 'rect'
    graph.add(id, {
      type,
      x: x * 96 - w / 2,
      y: (pageHeight - y) * 96 - h / 2,
      w,
      h,
      text,
      angle: -(Number(values.get('Angle')) || 0),
    })
  }
  for (const { id, text } of links) {
    const { from, to } = terminals.get(id) || {}
    if (!graph.connect(from, to, { text })) warnings.add('Lose Visio-Verbindung ausgelassen.')
  }
  return graph.items()
}
export function visio(bytes, name) {
  const files = unpack(bytes, /^visio\/pages\/(?:pages\.xml|page\d+\.xml|_rels\/pages\.xml\.rels)$/)
  const meta = files.get('visio/pages/pages.xml'),
    rels = files.get('visio/pages/_rels/pages.xml.rels')
  if (!meta) throw Error('Visio-Seitenliste fehlt.')
  const targets = new Map(
    rels
      ? children(xmlTree(rels), 'Relationship').map((r) => [
          r.getAttribute('Id'),
          r.getAttribute('Target'),
        ])
      : [],
  )
  const pages = children(xmlTree(meta), 'Page')
  if (!pages.length || pages.length > 120) throw Error('Ungültige Visio-Seitenzahl.')
  const warnings = new Set([
    'Visio · Einfache Seiten, Texte und Endpunkte. Schablonen, Gruppeninhalte, Formeln und Stile entfallen.',
  ])
  const records = [],
    items = []
  let left = 0
  for (const [index, page] of pages.entries()) {
    if (['1', 'true'].includes(page.getAttribute('Background'))) continue
    const rel = child(page, 'Rel')?.getAttributeNS(
      'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
      'id',
    )
    const path = targets.get(rel) || 'page' + (index + 1) + '.xml'
    const doc = files.get('visio/pages/' + path)
    if (!doc) throw Error('Visio-Seite fehlt.')
    const entries = pageShapes(xmlTree(doc), page, warnings)
    if (!entries.length) continue
    if (entries.length + items.length > MAX_ITEMS) throw Error('Zu viele Visio-Formen.')
    const area = bounds(visible(entries))
    for (const e of entries) {
      e.x += left - area.x
      e.y -= area.y
    }
    left += area.w + 100
    items.push(...entries)
    records.push({
      id: uid(),
      kind: 'section',
      order: index,
      name: page.getAttribute('Name') || 'Seite ' + (index + 1),
      members: entries.map((e) => e.id),
    })
  }
  if (!items.length) throw Error('Keine unterstützten Visio-Objekte.')
  return { board: project(name.replace(/\.vsdx$/i, ''), items, false, records), warnings }
}
