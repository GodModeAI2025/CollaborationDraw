import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  launch,
  page,
  count,
  clean,
  project,
  same,
  errors,
  payload,
  engine,
  file,
  menu,
  tick,
} from './support.js'

// A small vector PDF using a standard font, independent of the app writer.
function textDocument() {
  const content = 'BT /F1 48 Tf 16 82 Td (Browser) Tj ET\n'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 270 186] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream',
  ]
  let file = '%PDF-1.4\n'
  const offsets = []
  for (const [i, obj] of objects.entries()) {
    offsets.push(file.length)
    file += i + 1 + ' 0 obj\n' + obj + '\nendobj\n'
  }
  const xref = file.length
  file += 'xref\n0 6\n0000000000 65535 f \n'
  for (const off of offsets) file += String(off).padStart(10, '0') + ' 00000 n \n'
  file += 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n'
  return {
    name: 'PDF_SOURCE_NOT_SHARED.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(file),
  }
}

const b = await launch()
try {
  const p = await page(b, { noGL: process.env.NO_GL === '1' })
  const click = (id) => p.locator('#' + id).click()
  const select = (id, value) => p.locator('#' + id).selectOption(value)
  const upload = (...entries) => p.locator('#files').setInputFiles(entries)
  const open = () => menu(p, 'Auswahl und Formate …', '#export')
  const result = async (format, range, report) => {
    await open()
    await select('outputFormat', format)
    await select('outputRange', range)
    if (report) await p.locator('#lossReport').filter({ hasText: report }).waitFor()
    const { name, buffer } = await file(p, () => click('saveOutput'))
    assert.ok(name.endsWith('.' + format))
    assert.ok(buffer.length > 20)
    if (process.env.EXCHANGE_DIR)
      await writeFile(
        join(
          process.env.EXCHANGE_DIR,
          (range.startsWith('section:') ? 'reference' : range) + '.' + format,
        ),
        buffer,
      )
    return buffer
  }
  await click('export')
  assert.equal(await p.locator('#menu').getByText('Auswahl und Formate …').count(), 1)
  await p.keyboard.press('Escape')
  const items = [
    { id: 'a', type: 'rect', text: 'Start & Ziel', fill: '#ff0044', x: 10, y: 15, w: 170, h: 84 },
    { id: 'b', type: 'ellipse', text: 'Ziel', fill: '#e5dcff', x: 330, y: 60, w: 145, h: 90 },
    {
      id: 'edge',
      type: 'arrow',
      from: 'a',
      to: 'b',
      points: [
        [0, 0],
        [150, 60],
      ],
      text: 'Weiter',
      ortho: true,
    },
    {
      id: 'c',
      type: 'diamond',
      text: 'Privat? <script>1</script>',
      fill: '#2255dd',
      x: 700,
      w: 200,
      h: 114,
    },
    { id: 'd', type: 'rect', text: 'Dritte', fill: '#009966', x: 990, w: 140, h: 100 },
  ]
  const records = [
    { id: 's1', kind: 'section', name: 'Rot', order: 2, members: ['a', 'b', 'edge'] },
    { id: 's2', kind: 'section', name: 'Blau', order: 1, members: ['c'] },
    { id: 's3', kind: 'section', name: 'Grün', order: 3, members: ['d'] },
    { id: 'thread', kind: 'thread', target: 'a', text: 'NEVER_EXPORT_COMMENT' },
  ]
  await upload(
    payload('Test.cdraw', { type: 'CollaborationDraw', version: 2, title: 'Test', items, records }),
  )
  await count(p, 5)
  const initial = await project(p)
  const red = initial.records.find((r) => r.name === 'Rot')
  await click('workspace')
  await click('tab-workshop')
  await p.locator('#idea').fill('NEVER_EXPORT_DRAFT')
  await click('keepIdea')
  await click('tab-objects')
  await p.locator('#objectList button').first().click()
  await click('closePanel')
  const png = await result('png', 'selection')
  const bytes = await result('png', 'visible')
  assert.ok(png.readUInt32BE(16) < bytes.readUInt32BE(16))
  const svg = await result('svg', 'selection')
  assert.match(String(svg), /Start &amp; Ziel/)
  assert.ok(!String(svg).includes('Privat?'))
  const all = await result('svg', 'visible')
  assert.match(String(all), /<path/)
  assert.ok(!String(all).includes('<script>'))
  const pdf = await result('pdf', 'slides')
  assert.equal(String(pdf.subarray(0, 5)), '%PDF-')
  assert.equal((pdf.toString('latin1').match(/\/Type \/Page\b/g) || []).length, 3)
  const mx = await result('drawio', 'section:' + red.id, /Grundformen/)
  const ex = await result('excalidraw', 'section:' + red.id, /Grundformen/)
  for (const buffer of [png, bytes, svg, all, pdf, mx, ex]) {
    assert.ok(!buffer.includes('NEVER_EXPORT'))
    assert.ok(!buffer.includes('#join='))
  }
  await same(p, initial)
  await clean(p)
  await upload(
    { name: 'Test.drawio', mimeType: 'application/xml', buffer: mx },
    { name: 'Test.excalidraw', mimeType: 'application/json', buffer: ex },
  )
  await count(p, 6)
  const compared = await project(p)
  for (const name of ['Start & Ziel', 'Ziel', 'Weiter'])
    assert.equal(compared.items.filter((e) => e.text === name).length, 2)
  for (const edge of compared.items.filter((e) => e.points)) {
    assert.equal(compared.items.find((e) => e.id === edge.from).text, 'Start & Ziel')
    assert.equal(compared.items.find((e) => e.id === edge.to).text, 'Ziel')
  }
  await clean(p)
  await upload(payload('Ideen.txt', 'Fest\n  Ort & Anfahrt\n    Park\n  Musik', 'text/plain'))
  await count(p, 7)
  const md = await result('md', 'visible')
  assert.match(String(md), /- Fest\n  - Ort & Anfahrt\n    - Park/)
  const mm = await result('mm', 'visible')
  const archive = await result('xmind', 'visible')
  await clean(p)
  await upload(
    { name: 'Test.mm', mimeType: 'text/xml', buffer: mm },
    { name: 'Test.xmind', mimeType: 'application/zip', buffer: archive },
  )
  await count(p, 14)
  const drawings = await project(p)
  assert.equal(drawings.items.filter((e) => e.text === 'Ort & Anfahrt').length, 2)
  await clean(p)
  await upload({ name: 'Bild.png', mimeType: 'image/png', buffer: png })
  await count(p, 1)
  const pixel = (await project(p)).items[0].src
  const mxImage = await result('drawio', 'visible')
  const exImage = await result('excalidraw', 'visible')
  await clean(p)
  await upload(
    { name: 'Bild.drawio', mimeType: 'application/xml', buffer: mxImage },
    { name: 'Bild.excalidraw', mimeType: 'application/json', buffer: exImage },
  )
  await count(p, 2)
  assert.deepEqual(
    (await project(p)).items.map((e) => e.src),
    [pixel, pixel],
  )
  await clean(p)
  // Check a document with actual text, not just our raster writer.
  const requests = []
  const observe = (req) => {
    if (/^https?:/.test(req.url())) requests.push([req.method(), req.url()])
  }
  p.on('request', observe)
  await upload(textDocument())
  await p.locator('#pdfThumb').waitFor({ timeout: 30000 })
  const ink = await p.locator('#pdfThumb').evaluate((c) => {
    const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    return data.reduce((n, value, i) => n + (i % 4 === 0 && value < 70 ? 1 : 0), 0)
  })
  assert.ok(ink > 1800, 'Bundled fallback font renders the letters')
  await click('insertPages')
  await count(p, 1)
  p.off('request', observe)
  assert.ok(!JSON.stringify(await project(p)).includes('PDF_SOURCE_NOT_SHARED'))
  const base = new URL('./', p.url()).href
  assert.ok(requests.every(([m, address]) => m === 'GET' && address.startsWith(base)))
  if (engine === 'chromium')
    assert.ok(requests.some(([, s]) => s.includes('/pdfjs/standard_fonts/')))
  await click('undo')
  await count(p, 0)
  const document = { name: 'Test.pdf', mimeType: 'application/pdf', buffer: pdf }
  await upload(document)
  await p.locator('#pageRange').waitFor({ timeout: 30000 })
  await p.locator('#pageRange').fill('4')
  await click('insertPages')
  await p.locator('#pdfHint').filter({ hasText: /Seit/ }).waitFor()
  await click('close')
  await count(p, 0)
  await upload(document)
  await p.locator('#pageRange').fill('2')
  await select('pageResolution', '1200')
  await click('insertPages')
  await count(p, 1, 30000)
  const added = await project(p)
  assert.ok(!JSON.stringify(added).includes('Test.pdf'))
  assert.equal(added.items[0].type, 'image')
  assert.equal(added.items[0].lock, 'position')
  assert.equal(added.records.length, 1)
  assert.match(added.records[0].name, /2/)
  const color = await p.evaluate(async (src) => {
    const i = new Image()
    i.src = src
    await i.decode()
    const c = document.createElement('canvas')
    c.width = 100
    c.height = 100
    const ctx = c.getContext('2d')
    ctx.drawImage(i, 0, 0, 100, 100)
    const pix = ctx.getImageData(0, 0, 100, 100).data
    let red = 0,
      blue = 0
    for (let n = 0; n < pix.length; n += 4) {
      if (pix[n] - pix[n + 2] > 90) red++
      if (pix[n + 2] - pix[n] > 90) blue++
    }
    return { red, blue }
  }, added.items[0].src)
  assert.ok(color.red > 250 && color.blue < 25, JSON.stringify(color))
  await click('undo')
  await count(p, 0)
  await p.setViewportSize({ width: 320, height: 568 })
  await upload(payload('Ideen.txt', 'Mobil\n  Test', 'text/plain'))
  await count(p, 3)
  // Narrow phones offer the download entry via the board title.
  await menu(p, 'Auswahl und Formate …')
  assert.ok(await p.locator('#dialog').evaluate((n) => n.scrollWidth <= n.clientWidth + 1))
  await click('close')
  await upload(document)
  await p.locator('#pageRange').fill('3, 1')
  await p.locator('#pdfThumb[aria-label="Vorschau der Seite 3"]').waitFor()
  assert.ok(await p.locator('#dialog').evaluate((n) => n.scrollWidth <= n.clientWidth + 1))
  await click('insertPages')
  await count(p, 5, 30000)
  const ordered = (await project(p)).records
    .filter((r) => r.kind === 'section')
    .sort((a, b) => a.order - b.order)
  assert.deepEqual(
    ordered.map((r) => r.name),
    ['Seite 3', 'Seite 1'],
  )
  await click('undo')
  await count(p, 3)
  await click('redo')
  await count(p, 5)
  await click('undo')
  await count(p, 3)
  await upload(payload('Defekt.pdf', '%PDF-1.6 incomplete', 'application/pdf'))
  await p
    .locator('#toast')
    .filter({ hasText: /PDF.*Datei/ })
    .waitFor()
  await count(p, 3)
  assert.deepEqual(errors, [])
  console.log(
    engine,
    'selection, safe vector output, section order in PDF, page selection, 2 editable source formats, mind map interchange',
  )
} finally {
  await b.close()
}
