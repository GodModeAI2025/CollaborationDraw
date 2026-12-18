import { drawio } from './drawio.js'
import { excalidraw } from './excalidraw.js'
import { project, MAX_BYTES, bounds, copy, visible } from '../model/board.js'

export function parseFile(source, name) {
  const text = source.trim(),
    warnings = new Set()
  if (text.startsWith('{')) {
    const data = JSON.parse(text)
    if (data.type === 'CollaborationDraw') {
      if (data.version !== 1) throw Error('Unbekannte Projektversion')
      if (!Array.isArray(data.items)) throw Error('Die Projektdatei enthält keine Objektliste')
      return { native: true, board: project(data.title, data.items, data.sketch), warnings }
    }
    if (data.type && data.type !== 'excalidraw' && data.type !== 'excalidraw/clipboard')
      throw Error('Unbekanntes JSON-Format')
    return result(excalidraw(data, warnings))
  }
  if (text.startsWith('<')) return result(drawio(text, warnings))
  throw Error('Bitte eine .drawio-, .xml-, .excalidraw- oder .cdraw-Datei wählen')
  function result(items) {
    if (!items.length) throw Error('Keine importierbaren Objekte')
    return { board: project(name.replace(/\.[^.]+$/, ''), items), warnings }
  }
}
export async function mergeFiles(files, current) {
  let added = [],
    warnings = new Set(),
    title = current.title
  for (const file of files) {
    if (file.size > MAX_BYTES) throw Error('Datei ist größer als 8 MB')
    const data = parseFile(await file.text(), file.name)
    for (const w of data.warnings) warnings.add(w)
    const items = data.board.items,
      existing = [...current.items, ...added]
    const a = bounds(visible(existing)),
      b = bounds(visible(items))
    if (!existing.length) title = data.board.title
    const next = existing.length ? copy(items, a.x + a.w + 100 - b.x, a.y - b.y) : copy(items, 0, 0)
    added.push(...next)
    project(title, [...existing, ...next])
  }
  return { added, title, warnings: [...warnings] }
}
