import { unzlibSync } from 'fflate'
import { MAX_BYTES, element } from '../model/board.js'

const utf8 = new TextDecoder('utf-8', { fatal: true })
const excalidrawMime = 'application/vnd.excalidraw+json'
function binaryText(bytes) {
  let result = ''
  for (let i = 0; i < bytes.length; i += 8192)
    result += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return result
}
function decompress(bytes) {
  const decoded = unzlibSync(bytes, { out: new Uint8Array(MAX_BYTES + 1) })
  if (decoded.length > MAX_BYTES) throw Error('Eingebettetes Diagramm zu groß')
  return decoded
}
function excalidrawText(text) {
  const data = JSON.parse(text)
  if (data.type === 'excalidraw') return text
  if (data.encoding !== 'bstring' || typeof data.encoded !== 'string')
    throw Error('Unbekannte eingebettete Excalidraw-Version')
  const bytes = Uint8Array.from(data.encoded, (ch) => ch.charCodeAt(0))
  const scene = utf8.decode(data.compressed ? decompress(bytes) : bytes)
  if (JSON.parse(scene).type !== 'excalidraw') throw Error('Keine gültige Excalidraw-Zeichnung')
  return scene
}
function xmlText(value) {
  const text = value.trim().startsWith('%') ? decodeURIComponent(value.trim()) : value.trim()
  if (!/^<(?:mxfile|mxGraphModel)\b/.test(text)) throw Error('Keine gültige draw.io-Zeichnung')
  return text
}
// Extract only the diagram metadata. Never insert an SVG, its scripts, its
// enclosed images, or the document's DTD into the page.
export function embeddedSvg(source) {
  if (/<!ENTITY/i.test(source)) throw Error('Ungültige SVG-Metadaten')
  const tag = source.match(/<svg\b(?:[^"'>]|"[^"]*"|'[^']*')*>/i)?.[0]
  if (!tag) throw Error('Fehlerhaftes SVG')
  const encoded = tag.match(/\scontent\s*=\s*("[^"]*"|'[^']*')/i)?.[1]
  if (encoded) {
    const xml = new DOMParser().parseFromString(
      '<diagram content=' + encoded + '/>',
      'application/xml',
    )
    return xmlText(xml.documentElement.getAttribute('content') || '')
  }
  if (source.includes('payload-type:' + excalidrawMime)) {
    const payload = source.match(
      /<!--\s*payload-start\s*-->([\s\S]*?)<!--\s*payload-end\s*-->/,
    )?.[1]
    if (payload) {
      const bytes = atob(payload.trim())
      return excalidrawText(
        source.includes('payload-version:2')
          ? bytes
          : utf8.decode(Uint8Array.from(bytes, (c) => c.charCodeAt(0))),
      )
    }
  }
  throw Error('SVG ohne eingebettete Zeichnung. Bitte die Projektdatei oder ein PNG verwenden.')
}
const signature = [137, 80, 78, 71, 13, 10, 26, 10]
export function embeddedPng(bytes) {
  if (!signature.every((n, i) => bytes[i] === n)) throw Error('Ungültige PNG-Datei')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  for (let i = 8; i + 12 <= bytes.length;) {
    const length = view.getUint32(i)
    const type = binaryText(bytes.subarray(i + 4, i + 8))
    const start = i + 8,
      end = start + length
    i = end + 4
    if (i > bytes.length) throw Error('Unvollständige PNG-Datei')
    if (type === 'IEND') break
    if (type !== 'zTXt' && type !== 'tEXt') continue
    const chunk = bytes.subarray(start, end)
    const sep = chunk.indexOf(0)
    if (sep < 1 || sep > 79) continue
    const name = binaryText(chunk.subarray(0, sep))
    if (name !== 'mxGraphModel' && name !== excalidrawMime) continue
    if (type === 'zTXt' && chunk[sep + 1] !== 0) throw Error('Unbekannte PNG-Kompression')
    const body = type === 'zTXt' ? decompress(chunk.subarray(sep + 2)) : chunk.subarray(sep + 1)
    return name === 'mxGraphModel' ? xmlText(utf8.decode(body)) : excalidrawText(binaryText(body))
  }
  return null
}
// Copy visible pixels only, never ancillary metadata from a dropped photo.
export async function raster(file) {
  const img = new Image()
  const url = URL.createObjectURL(file)
  try {
    img.src = url
    await img.decode()
    const { naturalWidth: w, naturalHeight: h } = img
    if (!w || !h) throw Error()
    const scale = Math.min(1, 3072 / Math.max(w, h))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w * scale))
    canvas.height = Math.max(1, Math.round(h * scale))
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
    const src = canvas.toDataURL(/\.jpe?g$/i.test(file.name) ? 'image/jpeg' : 'image/png', 0.92)
    const fit = Math.min(1, 960 / Math.max(w, h))
    return element({ type: 'image', src, w: w * fit, h: h * fit })
  } catch {
    throw Error('Bild konnte nicht gelesen werden')
  } finally {
    URL.revokeObjectURL(url)
  }
}
