import { unzipSync } from 'fflate'
import { MAX_BYTES } from '../model/board.js'

// Only read the requested XML or JSON in memory. Never unpack files to disk.
export function unpack(bytes, wanted) {
  if (bytes.length > MAX_BYTES) throw Error('Archiv ist größer als 8 MB')
  let size = 0,
    count = 0
  const names = new Set()
  let entries
  try {
    entries = unzipSync(bytes, {
      filter: (entry) => {
        if (++count > 4096) throw Error()
        if (!wanted.test(entry.name)) return false
        size += entry.originalSize
        if (size > MAX_BYTES || names.has(entry.name)) throw Error()
        names.add(entry.name)
        return true
      },
    })
  } catch {
    throw Error('Ungültiges oder zu großes Archiv')
  }
  if (!names.size) throw Error('Keine unterstützten Daten im Archiv')
  const output = new Map()
  for (const name of names) {
    const body = entries[name]
    if (!body?.length || body.length > MAX_BYTES) throw Error('Ungültiger Archiveintrag')
    output.set(name, new TextDecoder('utf-8', { fatal: true }).decode(body))
  }
  return output
}
export function xmlTree(text) {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error('XML mit Dokumenttyp wird nicht unterstützt')
  const xml = new DOMParser().parseFromString(text, 'application/xml')
  if (xml.querySelector('parsererror')) throw Error('Ungültige XML-Datei')
  return xml.documentElement
}
export const children = (el, tag) =>
  Array.from(el?.children || []).filter((n) => n.localName === tag)
export const child = (el, tag) => children(el, tag)[0]
