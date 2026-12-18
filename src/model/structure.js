import { tableAttributes, checkTables } from './tables.js'
import { directions } from './routing.js'
import { checkTree } from './tree.js'
export const validId = (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(id)
const id = (value) => {
  if (!validId(value)) throw Error('Ungültiger Objektverweis')
  return value
}
const short = (value, limit) => (typeof value === 'string' ? value.trim().slice(0, limit) : '')
const coord = (value) => (Number.isFinite(value) ? Math.min(1e6, Math.max(-1e6, value)) : 0)
export const extended = (e) =>
  !!(
    e.group ||
    e.lock ||
    e.layer ||
    e.topic ||
    e.cell ||
    e.binding ||
    e.rule ||
    e.symbol ||
    e.ortho ||
    e.exit ||
    e.entry
  )
export function attributes(input, result) {
  tableAttributes(input, result, id)
  for (const prop of ['group', 'layer']) if (input[prop] != null) result[prop] = id(input[prop])
  if (input.symbol != null) {
    if (!['rect', 'ellipse', 'diamond'].includes(result.type)) throw Error('Ungültige Symbolform')
    result.symbol = id(input.symbol)
  }
  if (input.ortho || input.exit || input.entry) {
    if (!['arrow', 'line'].includes(result.type) || (result.curve && input.ortho))
      throw Error('Ungültiger Verbinder')
    if (input.ortho) result.ortho = true
    for (const key of ['exit', 'entry'])
      if (input[key]) {
        if (typeof input[key] !== 'string' || !Object.hasOwn(directions, input[key]))
          throw Error('Unbekannter Anschluss')
        result[key] = input[key]
      }
  }
  if (input.topic != null) {
    const { parent, link, order } = input.topic
    if (!Number.isSafeInteger(order) || order < 0 || order > 1e8)
      throw Error('Ungültige Themenfolge')
    result.topic =
      parent != null || link != null ? { parent: id(parent), link: id(link), order } : { order }
  }
  if (input.lock != null) {
    if (!['position', 'all'].includes(input.lock)) throw Error('Unbekannte Sperre')
    result.lock = input.lock
  }
}
export function normalizeRecord(r) {
  const item = { id: id(r?.id), kind: r.kind }
  if (r.kind === 'section' || r.kind === 'layer') {
    item.name = short(r.name, 100) || (r.kind === 'section' ? 'Abschnitt' : 'Ebene')
    item.order = Number.isSafeInteger(r.order) ? r.order : 0
    if (r.kind === 'section') {
      if (!Array.isArray(r.members) || r.members.length > 3000) throw Error('Ungültiger Abschnitt')
      item.members = [...new Set(r.members.map(id))]
      if (r.home === true) item.home = true
    }
  } else if (r.kind === 'thread' || r.kind === 'reply') {
    item.name = short(r.name, 24) || 'Lokal'
    item.text = short(r.text, 2000)
    if (!item.text) throw Error('Leerer Kommentar')
    if (r.mention) item.mention = id(r.mention)
    if (r.kind === 'thread') {
      if (r.target) item.target = id(r.target)
      item.x = coord(r.x)
      item.y = coord(r.y)
      if (r.done === true) item.done = true
    } else item.parent = id(r.parent)
  } else throw Error('Unbekannte Zusatzdaten')
  return item
}
export function recordsOf(values) {
  if (!Array.isArray(values) || values.length > 3000) throw Error('Zu viele Einträge im Projekt')
  const rows = values.map(normalizeRecord)
  if (new Set(rows.map((r) => r.id)).size !== rows.length) throw Error('Doppelte Eintragskennung')
  return rows
}
export function validateStructure(items, records) {
  if (items.some((e) => e.topic)) checkTree(items)
  checkTables(items)
  const byId = new Map(records.map((r) => [r.id, r]))
  for (const row of records) {
    if (row.kind === 'reply' && byId.get(row.parent)?.kind !== 'thread')
      throw Error('Kommentar zu einer Antwort fehlt')
  }
  for (const item of items) {
    if (byId.has(item.id)) throw Error('Doppelte Eintragskennung')
    if (item.layer && byId.get(item.layer)?.kind !== 'layer') throw Error('Ebene fehlt')
  }
}
export function ordered(board, kind) {
  return (board.records || []).filter((r) => r.kind === kind).sort((a, b) => a.order - b.order)
}
export function stack(items, records = []) {
  if (!records.length) return items
  const ranks = new Map(records.filter((r) => r.kind === 'layer').map((r) => [r.id, r.order]))
  return ranks.size
    ? items.slice().sort((a, b) => (ranks.get(a.layer) || 0) - (ranks.get(b.layer) || 0))
    : items
}
export function related(board, items, discussion = true) {
  const ids = new Set(items.map((e) => e.id))
  const layers = new Set(items.map((e) => e.layer).filter(Boolean))
  const rows = board.records || []
  const threads = new Set(
    discussion ? rows.filter((r) => r.kind === 'thread' && ids.has(r.target)).map((r) => r.id) : [],
  )
  return rows.filter(
    (r) =>
      layers.has(r.id) ||
      threads.has(r.id) ||
      threads.has(r.parent) ||
      (r.kind === 'section' && r.members.length && r.members.every((id) => ids.has(id))),
  )
}
export function remapRecords(records, ids, dx, dy) {
  return records.map((r) => {
    const copy = { ...r, id: ids.get(r.id) }
    if (r.kind === 'section') copy.members = r.members.map((i) => ids.get(i)).filter(Boolean)
    if (r.kind === 'thread') {
      copy.x += dx
      copy.y += dy
      if (r.target) copy.target = ids.get(r.target) || ids.get(r.id)
    }
    if (r.kind === 'reply') copy.parent = ids.get(r.parent)
    return copy
  })
}
const placement = [
  'x',
  'y',
  'w',
  'h',
  'angle',
  'points',
  'from',
  'to',
  'curve',
  'exit',
  'entry',
  'ortho',
  'layer',
  'group',
]
const changed = (a, b, keys) => keys.some((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))
export function checkLocks(board, tx) {
  const locked = board.items.filter((e) => e.lock)
  if (!locked.length) return
  const updates = new Map(tx.set.map((e) => [e.id, e]))
  const removed = new Set(tx.remove)
  const retract = new Set(tx.retract)
  const current = new Map(board.items.map((e) => [e.id, e]))
  const moved = (id) =>
    removed.has(id) ||
    (updates.has(id) && current.has(id) && changed(current.get(id), updates.get(id), placement))
  for (const item of locked) {
    const next = updates.get(item.id)
    if (!next && removed.has(item.id) && retract.has(item.id)) continue
    const keys = next && Object.keys({ ...item, ...next }).filter((k) => k !== 'lock')
    if (
      moved(item.id) ||
      moved(item.from) ||
      moved(item.to) ||
      tx.slots?.[item.id] !== undefined ||
      (next && (item.lock === 'all' || item.lock !== next.lock) && changed(item, next, keys))
    )
      throw Error('Auswahl ist gesperrt. Bitte zuerst entsperren.')
  }
}
