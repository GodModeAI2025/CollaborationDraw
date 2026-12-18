// A small image-only PDF. Write byte offsets, including binary DCT streams,
// directly. No source file, room metadata or attachments are embedded.
export function pdfFile(pages) {
  if (!pages.length) throw Error('Keine Seiten für den PDF-Export.')
  const pieces = [],
    offsets = []
  const encoder = new TextEncoder()
  let size = 0
  function add(data) {
    const piece = typeof data === 'string' ? encoder.encode(data) : data
    pieces.push(piece)
    size += piece.byteLength
  }
  function object(id, ...parts) {
    offsets[id] = size
    add(id + ' 0 obj\n')
    parts.forEach(add)
    add('\nendobj\n')
  }
  add('%PDF-1.4\n%âãÏÓ\n')
  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  object(
    2,
    '<< /Type /Pages /Count ' +
      pages.length +
      ' /Kids [' +
      pages.map((_, i) => i * 3 + 3 + ' 0 R').join(' ') +
      '] >>',
  )
  for (const [i, page] of pages.entries()) {
    const id = i * 3 + 3
    const { width, height, bytes } = page
    const w = width > height ? 842 : 595,
      h = width > height ? 595 : 842
    const scale = Math.min((w - 24) / width, (h - 24) / height)
    const x = width * scale,
      y = height * scale
    const content =
      'q\n' + x + ' 0 0 ' + y + ' ' + (w - x) / 2 + ' ' + (h - y) / 2 + ' cm\n/Board Do\nQ\n'
    object(
      id,
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' +
        w +
        ' ' +
        h +
        '] /Resources << /XObject << /Board ' +
        (id + 1) +
        ' 0 R >> >> /Contents ' +
        (id + 2) +
        ' 0 R >>',
    )
    object(
      id + 1,
      '<< /Type /XObject /Subtype /Image /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Width ' +
        width +
        ' /Height ' +
        height +
        ' /Length ' +
        bytes.byteLength +
        ' >>\nstream\n',
      bytes,
      '\nendstream',
    )
    object(id + 2, '<< /Length ' + content.length + ' >>\nstream\n', content, 'endstream')
  }
  const xref = size
  add('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n')
  for (let i = 1; i < offsets.length; i++) add(String(offsets[i]).padStart(10, '0') + ' 00000 n \n')
  add('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n')
  return new Blob(pieces, { type: 'application/pdf' })
}
export async function exportPDF(pages, stage, progress) {
  const encoded = []
  let total = 0
  for (const [index, page] of pages.entries()) {
    progress(index + 1, pages.length)
    const canvas = await stage.snapshot(
      page.items,
      Math.max(900, Math.min(2800, Math.sqrt(100000000 / pages.length))),
    )
    const { width, height } = canvas
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.94))
    canvas.width = canvas.height = 1
    if (!blob || blob.type !== 'image/jpeg') throw Error('Bildseite konnte nicht erzeugt werden.')
    total += blob.size
    if (total > 90 * 1024 * 1024) throw Error('PDF zu groß. Bitte einzelne Abschnitte exportieren.')
    encoded.push({ width, height, bytes: new Uint8Array(await blob.arrayBuffer()) })
  }
  return pdfFile(encoded)
}
