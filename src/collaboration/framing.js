// Length-prefix UTF-8 bytes. QUIC reads can split either the header or a character.
import { MAX_BYTES } from '../model/board.js'
export const MAX_FRAME = MAX_BYTES + 512 * 1024
const encoder = new TextEncoder()
export function frame(text) {
  const data = encoder.encode(text)
  if (data.length > MAX_FRAME) throw Error('Nachricht zu groß')
  const out = new Uint8Array(4 + data.length)
  new DataView(out.buffer).setUint32(0, data.length)
  out.set(data, 4)
  return out
}

export async function receive(reader, onData, onProgress) {
  const decoder = new TextDecoder('utf-8', { fatal: true })
  const head = new Uint8Array(4)
  let buffer = head,
    used = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) {
      if (used || buffer !== head) throw Error('Unvollständige Nachricht')
      return
    }
    let off = 0
    while (off < value.length) {
      const n = Math.min(buffer.length - used, value.length - off)
      buffer.set(value.subarray(off, off + n), used)
      off += n
      used += n
      if (used !== buffer.length) continue
      used = 0
      if (buffer === head) {
        const size = new DataView(head.buffer).getUint32(0)
        if (!size || size > MAX_FRAME) throw Error('Ungültige Nachrichtenlänge')
        buffer = new Uint8Array(size)
      } else {
        onData(decoder.decode(buffer))
        buffer = head
      }
    }
    if (value.length && (used || buffer !== head)) onProgress?.()
  }
}
