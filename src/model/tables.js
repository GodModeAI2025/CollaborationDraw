import { parseCSV } from '../importers/csv.js'
import { calculate } from './calculation.js'
const uid = () => crypto.randomUUID()

export function tableAttributes(input, e, id) {
  const c = input.cell
  if (c != null) {
    if (
      e.type !== 'rect' ||
      !Number.isInteger(c.col) ||
      c.col < 0 ||
      c.col >= 26 ||
      input.topic ||
      input.binding
    )
      throw Error('Ungültige Tabellenzelle')
    e.cell = {
      table: id(c.table),
      row: id(c.row),
      column: id(c.column),
      col: c.col,
      ...(c.head ? { head: true } : {}),
    }
  }
  if (input.binding != null) {
    if (!['rect', 'ellipse', 'diamond', 'note', 'text'].includes(e.type) || input.topic)
      throw Error('Ungeeignetes Datenziel')
    e.binding = id(input.binding)
  }
  if (input.formula != null) {
    if (
      typeof input.formula !== 'string' ||
      input.formula.length > 200 ||
      !input.formula.startsWith('=') ||
      !e.cell?.col ||
      e.cell.head
    )
      throw Error('Formeln nur für Werte ab Spalte B verwenden.')
    e.formula = input.formula
  }
  if (input.rule != null) {
    const { fill, min } = input.rule
    if (
      !Number.isFinite(min) ||
      typeof fill !== 'string' ||
      !/^#[0-9a-f]{6}$/i.test(fill) ||
      e.points
    )
      throw Error('Ungültige Farbregel')
    e.rule = { min, fill }
  }
}
function makeRow(values, table, headers, y, head = false) {
  const row = uid()
  let x = 0
  return values.map((value, col) => {
    const prior = headers?.[col]
    const w = prior?.w || 156
    const cell = {
      id: uid(),
      type: 'rect',
      x: prior?.x ?? x,
      y,
      w,
      h: 44,
      layer: prior?.layer,
      text: value,
      align: 'left',
      size: 16,
      width: 1,
      stroke: '#b6b5d2',
      fill: head ? '#ede7ff' : '#ffffff',
      ink: '#302749',
      bold: head,
      cell: { table, row, column: prior?.cell.column || uid(), col, head },
    }
    x += w
    return cell
  })
}
export function createTable(text, separator) {
  const [head, ...data] = parseCSV(text, separator)
  const table = uid()
  const header = makeRow(head, table, null, 0, true)
  return [...header, ...data.flatMap((row, i) => makeRow(row, table, header, (i + 1) * 44))]
}
export function tablesOf(items) {
  const tables = new Map()
  for (const e of items) {
    if (!e.cell) continue
    const { table, row } = e.cell
    if (!tables.has(table)) tables.set(table, new Map())
    const rows = tables.get(table)
    if (!rows.has(row)) rows.set(row, [])
    rows.get(row).push(e)
  }
  const out = new Map()
  for (const [id, rows] of tables) {
    const ordered = Array.from(rows.values(), (r) => r.sort((a, b) => a.cell.col - b.cell.col))
    const headers = ordered.find((r) => r[0].cell.head)
    const data = ordered.filter((r) => r !== headers).sort((a, b) => a[0].y - b[0].y)
    out.set(id, { id, headers, data, items: ordered.flat() })
  }
  return out
}
function validTable({ headers, data }) {
  if (
    !headers ||
    headers.length < 2 ||
    !data.length ||
    headers.some((e, i) => !e.cell.head || e.cell.col !== i || !e.text.trim())
  )
    return false
  for (const property of [(e) => e.cell.column, (e) => e.text.trim()])
    if (new Set(headers.map(property)).size !== headers.length) return false
  const keys = new Set()
  for (const row of data) {
    const key = row[0].text.trim()
    if (
      !key ||
      keys.has(key) ||
      row.length !== headers.length ||
      row.some(
        (e, i) => e.cell.head || e.cell.col !== i || e.cell.column !== headers[i].cell.column,
      )
    )
      return false
    keys.add(key)
  }
  return true
}
function values(items, strict) {
  const mapped = new Map()
  for (const table of tablesOf(items).values()) {
    if (strict && !validTable(table))
      throw Error(
        'Eindeutige Zeilen und vollständige Spalten erforderlich. Zum Entfernen die ganze Zeile oder Tabelle auswählen.',
      )
    for (const row of table.data) {
      const columns = new Map(row.map((e) => [e.cell.col, e]))
      const visiting = new Set()
      function value(e) {
        if (!e) throw Error('Spalte fehlt in der Formel.')
        if (mapped.has(e.id)) return mapped.get(e.id)
        if (visiting.has(e.id)) throw Error('Zirkelbezug in der Formel.')
        visiting.add(e.id)
        let text = e.text
        if (e.formula) text = calculate(e.formula, (col) => value(columns.get(col)))
        visiting.delete(e.id)
        mapped.set(e.id, text)
        return text
      }
      for (const e of row)
        try {
          value(e)
        } catch (err) {
          if (strict) throw err
        }
    }
  }
  return mapped
}
export function checkTables(items) {
  if (!items.some((e) => e.cell || e.binding)) return
  const lookup = values(items, true)
  if (items.some((e) => e.binding && !lookup.has(e.binding)))
    throw Error('Verknüpfte Zelle fehlt. Bitte zuerst die Datenbindung lösen.')
}
export function computed(items) {
  if (!items.some((e) => e.formula || e.binding || e.rule)) return items
  const lookup = values(items, false)
  return items.map((e) => {
    if (!e.rule && !e.binding && !e.formula) return e
    const text = lookup.get(e.binding || e.id) ?? e.text
    const num = Number(text.replace(',', '.'))
    const fill =
      e.rule && text.trim() && Number.isFinite(num) && num >= e.rule.min ? e.rule.fill : e.fill
    return { ...e, text, fill }
  })
}
export function tableCopy(items, ids) {
  const remap = new Map()
  function key(value) {
    if (!remap.has(value)) remap.set(value, uid())
    return remap.get(value)
  }
  const kept = new Set(),
    cells = new Set()
  for (const table of tablesOf(items).values())
    if (validTable(table)) {
      kept.add(table.id)
      for (const e of table.items) cells.add(e.id)
    }
  return (e) => {
    const c = e.cell
    if (c)
      return kept.has(c.table)
        ? { cell: { ...c, table: key(c.table), column: key(c.column), row: key(c.row) } }
        : { cell: undefined, formula: undefined, rule: undefined }
    if (e.binding) return { binding: cells.has(e.binding) ? ids.get(e.binding) : undefined }
    return {}
  }
}
export function refreshTable(items, id, text) {
  const table = tablesOf(items).get(id)
  if (!table) throw Error('Tabelle fehlt.')
  const [headers, ...rows] = parseCSV(text)
  if (
    headers.length !== table.headers.length ||
    headers.some((v, i) => v.trim() !== table.headers[i].text.trim())
  )
    throw Error('Die Spalten müssen mit der Zieltabelle übereinstimmen.')
  const byKey = new Map(table.data.map((row) => [row[0].text.trim(), row]))
  let y = Math.max(...table.items.map((e) => e.y + e.h))
  const set = []
  for (const row of rows) {
    const old = byKey.get(row[0].trim())
    if (!old) {
      set.push(...makeRow(row, id, table.headers, y))
      y += 44
      continue
    }
    old.forEach((e, i) => {
      if (!e.formula && e.text !== row[i]) set.push({ ...e, text: row[i] })
    })
  }
  return set
}
export function sortTable(items, id, col, reverse) {
  const table = tablesOf(items).get(id)
  if (!table || !table.headers[col]) throw Error('Spalte fehlt.')
  const labels = new Map(computed(items).map((e) => [e.id, e.text]))
  const sorted = table.data.slice().sort((a, b) => {
    const x = labels.get(a[col].id),
      y = labels.get(b[col].id)
    const n = Number(x.replace(',', '.')),
      m = Number(y.replace(',', '.'))
    const cmp =
      Number.isFinite(n) && Number.isFinite(m) ? n - m : x.localeCompare(y, 'de', { numeric: true })
    return cmp * (reverse ? -1 : 1)
  })
  const set = []
  let y = Math.max(...table.headers.map((e) => e.y + e.h))
  for (const row of sorted) {
    for (const e of row) if (e.y !== y) set.push({ ...e, y })
    y += Math.max(...row.map((e) => e.h))
  }
  return set
}
