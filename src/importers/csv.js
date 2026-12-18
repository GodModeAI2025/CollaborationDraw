export function parseCSV(source, separator) {
  const text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const first = text.split('\n', 1)[0].replace(/"(?:[^"]|"")*"/g, '')
  const sep = separator || (first.includes('\t') ? '\t' : first.includes(';') ? ';' : ',')
  const rows = []
  let row = [],
    value = '',
    quoted = false,
    closed = false
  for (let i = 0; i <= text.length; i++) {
    const ch = i === text.length ? '\n' : text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        value += '"'
        i++
      } else if (ch === '"') {
        closed = true
        quoted = false
      } else value += ch
    } else if (ch === sep || ch === '\n') {
      if (value.length > 8000 || row.length >= 26)
        throw Error('Zu viele Spalten oder zu lange Zelle')
      row.push(value)
      value = ''
      closed = false
      if (ch === '\n') {
        if (row.length > 1 || row[0].trim()) rows.push(row)
        row = []
        if (rows.length > 501) throw Error('Maximal 500 Datenzeilen')
      }
    } else if (ch === '"' && !value && !closed) quoted = true
    else if (closed || ch === '"') throw Error('Anführungszeichen in der Tabelle prüfen.')
    else value += ch
  }
  if (
    quoted ||
    rows.length < 2 ||
    rows[0].length < 2 ||
    rows.some((r) => r.length !== rows[0].length)
  )
    throw Error('Bitte Kopfzeile und Werte mit gleich vielen Spalten einfügen.')
  if (rows.length * rows[0].length > 1500) throw Error('Maximal 1.500 Zellen pro Import')
  const names = rows[0].map((s) => s.trim())
  const ids = rows.slice(1).map((r) => r[0].trim())
  if (names.some((v) => !v) || new Set(names).size !== names.length)
    throw Error('Eindeutige Spaltennamen angeben.')
  if (ids.some((v) => !v) || new Set(ids).size !== ids.length)
    throw Error('Die erste Spalte benötigt eindeutige Schlüssel.')
  return rows
}
