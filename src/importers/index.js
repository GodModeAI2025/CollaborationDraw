import { ordered } from '../model/structure.js'
import { mermaid } from './mermaid.js'
import { bpmn } from './bpmn.js'
import { gliffy } from './gliffy.js'
import { visio } from './visio.js'
import { createTable } from '../model/tables.js'
import { mindFile } from './mind.js'
import { unpack } from './archive.js'
import { drawio } from './drawio.js'
import { excalidraw } from './excalidraw.js'
import { embeddedPng, embeddedSvg, raster } from './images.js'
import { project, MAX_BYTES, bounds, copyGraph, visible } from '../model/board.js'

export function parseFile(source, name) {
  const text = source.trim(),
    warnings = new Set()
  const records = []
  const ext = name.split('.').at(-1).toLowerCase()
  if (ext === 'mmd' || ext === 'mermaid') return result(mermaid(text))
  if (
    ext === 'bpmn' ||
    ext === 'bpmn2' ||
    (text.startsWith('<') && /<(?:\w+:)?BPMNPlane\b/.test(text))
  )
    return result(bpmn(text, warnings))
  if (ext === 'csv' || ext === 'tsv')
    return result(createTable(source, ext === 'tsv' ? '\t' : undefined))
  if (['txt', 'md', 'rtf', 'xmind', 'mmap', 'mm'].includes(ext))
    return result(mindFile(['txt', 'md'].includes(ext) ? source : text, ext, warnings))
  if (text.startsWith('{')) {
    const data = JSON.parse(text)
    if (ext === 'gliffy' || data?.stage?.objects) return result(gliffy(data, warnings))
    if (data.type === 'CollaborationDraw') {
      if (![1, 2].includes(data.version)) throw Error('Unbekannte Projektversion')
      if (!Array.isArray(data.items)) throw Error('Die Projektdatei enthält keine Objektliste')
      return {
        native: true,
        board: project(data.title, data.items, data.sketch, data.records),
        warnings,
      }
    }
    if (data.type && data.type !== 'excalidraw' && data.type !== 'excalidraw/clipboard')
      throw Error('Unbekanntes JSON-Format')
    return result(excalidraw(data, warnings, records))
  }
  if (text.startsWith('<')) return result(drawio(text, warnings, records))
  throw Error('Bitte eine .drawio-, .xml-, .excalidraw- oder .cdraw-Datei wählen')
  function result(items) {
    if (!items.length) throw Error('Keine importierbaren Objekte')
    return { board: project(name.replace(/\.[^.]+$/, ''), items, false, records), warnings }
  }
}
export async function readDrawing(file) {
  if (file.size > MAX_BYTES) throw Error('Datei ist größer als 8 MB')
  if (/\.(?:docx?|pptx?|xlsx?|odt|odp|ods|vsd)$/i.test(file.name))
    throw Error('Bitte als PDF oder Bild speichern. Für Tabellen CSV oder TSV verwenden.')
  if (/\.vsdx$/i.test(file.name)) return visio(new Uint8Array(await file.arrayBuffer()), file.name)
  const name = file.name.replace(/\.(drawio|excalidraw)\.(png|svg)$/i, '.$2')
  if (/\.(png|jpe?g|gif|webp)$/i.test(name)) {
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (/\.png$/i.test(name)) {
      const source = embeddedPng(bytes)
      if (source) return parseFile(source, name)
    } else {
      const header = String.fromCharCode(...bytes.subarray(0, 12))
      if (!/^\xff\xd8\xff|^GIF8[79]a|^RIFF....WEBP/s.test(header))
        throw Error('Ungültiges Bildformat')
    }
    return {
      board: project(name.replace(/\.[^.]+$/, ''), [await raster(file)]),
      warnings: new Set(['Als Rasterbild eingefügt']),
    }
  }
  if (/\.(xmind|mmap)$/i.test(name)) {
    const mmap = /\.mmap$/i.test(name)
    const files = unpack(
      new Uint8Array(await file.arrayBuffer()),
      mmap ? /^Document\.xml$/ : /^content\.(json|xml)$/,
    )
    return parseFile(
      files.get(mmap ? 'Document.xml' : 'content.json') ?? files.get('content.xml'),
      name,
    )
  }
  const text = await file.text()
  return parseFile(/\.svg$/i.test(name) ? embeddedSvg(text) : text, name)
}
export async function mergeFiles(files, current, choosePdf) {
  let partial = current
  let added = [],
    records = [],
    warnings = new Set(),
    title = current.title,
    sketch = current.sketch
  for (const file of files) {
    const data =
      choosePdf && (/\.pdf$/i.test(file.name) || file.type === 'application/pdf')
        ? await choosePdf(file, partial)
        : await readDrawing(file)
    if (!data) return null
    for (const w of data.warnings) warnings.add(w)
    const items = data.board.items,
      existing = [...current.items, ...added]
    const a = bounds(visible(existing)),
      b = bounds(visible(items))
    if (!existing.length) {
      title = data.board.title
      if (data.native) sketch = data.board.sketch
    }
    const next = copyGraph(
      items,
      data.board.records,
      existing.length ? a.x + a.w + 100 - b.x : 0,
      existing.length ? a.y - b.y : 0,
    )
    // Keep a multi-file drop in the same order as the import, even when
    // different source files number their slides from zero.
    const prior = ordered(partial, 'section')
    if (prior.length) {
      let last = prior.at(-1).order
      for (const row of ordered(next, 'section')) {
        row.order = ++last
        if (!Number.isSafeInteger(last))
          throw Error('Bitte die vorhandenen Abschnitte zuerst neu ordnen.')
        delete row.home
      }
    }
    added.push(...next.items)
    records.push(...next.records)
    partial = project(title, [...existing, ...next.items], sketch, [
      ...(current.records || []),
      ...records,
    ])
  }
  return { added, records, title, sketch, warnings: [...warnings] }
}
