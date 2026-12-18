import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { deflateSync, crc32 } from 'node:zlib'
import {
  engine,
  launch,
  page,
  errors,
  project,
  png,
  count,
  same,
  menu,
  payload,
  clean,
} from './support.js'

const xml = await readFile('public/examples/ablauf.drawio', 'utf8')
const exc = JSON.parse(await readFile('public/examples/skizze.excalidraw', 'utf8'))
const picture = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
)
const pngWith = (name, body, compressed = false) => {
  const data = Buffer.concat([
    Buffer.from(name + '\0'),
    compressed ? Buffer.from([0]) : Buffer.alloc(0),
    compressed ? deflateSync(body) : Buffer.from(body, 'latin1'),
  ])
  const chunk = Buffer.alloc(data.length + 12)
  chunk.writeUInt32BE(data.length)
  chunk.write(compressed ? 'zTXt' : 'tEXt', 4)
  data.copy(chunk, 8)
  chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4)
  return Buffer.concat([picture.subarray(0, -12), chunk, picture.subarray(-12)])
}
const wrapped = JSON.stringify({
  encoding: 'bstring',
  version: '1',
  compressed: true,
  encoded: deflateSync(JSON.stringify(exc)).toString('latin1'),
})
const diagramPng = pngWith('mxGraphModel', encodeURIComponent(xml), true)
const exPng = pngWith('application/vnd.excalidraw+json', wrapped)
const exSvg =
  '<svg xmlns="http://www.w3.org/2000/svg"><metadata><!-- payload-type:application/vnd.excalidraw+json --><!-- payload-version:2 --><!-- payload-start -->' +
  Buffer.from(wrapped, 'latin1').toString('base64') +
  '<!-- payload-end --></metadata></svg>'
const diagramSvg =
  '<svg xmlns="http://www.w3.org/2000/svg" content="' +
  xml.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;') +
  '"></svg>'
const input = (name, buffer, mimeType = 'image/png') => ({ name, mimeType, buffer })
const testXML =
  '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="hidden" parent="0" visible="0"/>' +
  '<mxCell id="g" parent="1" style="group;" vertex="1"><mxGeometry x="100" y="50" width="300" height="180"/></mxCell>' +
  '<object label="Plan &amp;amp; Ziel" id="a"><mxCell style="rounded=1;fontStyle=1;dashed=1;" vertex="1" parent="g"><mxGeometry x="15" y="30" width="70" height="44"/></mxCell></object>' +
  '<mxCell id="b" value="Frage" style="rhombus;" vertex="1" parent="g"><mxGeometry x="176" y="30" width="88" height="44"/></mxCell>' +
  '<mxCell id="h1" value="Privat" vertex="1" parent="hidden"><mxGeometry x="1" y="2"/></mxCell>' +
  '<mxCell id="h2" value="Privat" vertex="1" parent="h1"><mxGeometry x="1" y="2"/></mxCell>' +
  '<mxCell id="c" edge="1" parent="g" source="a" target="b" style="startArrow=classic;endArrow=block;sketch=1;"><mxGeometry relative="1"><Array as="points"><mxPoint x="130" y="80"/></Array></mxGeometry></mxCell>' +
  '<mxCell id="d" parent="c" vertex="1" style="edgeLabel;" value="Weiter"><mxGeometry relative="1"/></mxCell>' +
  '<mxCell id="e" parent="1" vertex="1" style="shape=image;image=https://example.invalid/never.png;"><mxGeometry x="400" y="0"/></mxCell>' +
  '<mxCell id="f" parent="1" vertex="1" style="shape=image;image=data:image/png;' +
  picture.toString('base64') +
  ';"><mxGeometry x="500" y="0"/></mxCell>' +
  '</root></mxGraphModel>'
const b = await launch()
try {
  const p = await page(b)
  if (process.env.DEBUG_IMPORTS) {
    p.on('console', (m) => {
      if (m.text().startsWith('Import:')) console.log(m.text().slice(0, 200))
    })
    await p.evaluate(() =>
      new MutationObserver(() =>
        console.log('Import:', document.querySelector('#toast').textContent),
      ).observe(document.querySelector('#toast'), { childList: true }),
    )
  }
  let requests = 0
  await p.route('https://example.invalid/**', (r) => {
    requests++
    return r.abort()
  })
  const upload = (...files) => p.locator('#files').setInputFiles(files)
  await upload(payload('Test.xml', testXML, 'application/xml'))
  await p.locator('#toast').waitFor()
  const data = await project(p)
  assert.equal(
    data.items.filter((e) => e.text === 'Privat').length,
    0,
    'Hidden layer leaked into the flattened project',
  )
  assert.deepEqual(
    data.items.map((e) => e.type),
    ['arrow', 'rect', 'diamond', 'rect', 'image'],
  )
  const [edge, a, t] = data.items
  assert.ok(
    a.group && a.group === t.group && edge.group === a.group,
    'Visible draw.io group survives',
  )
  assert.equal(a.text, 'Plan & Ziel')
  assert.deepEqual([a.x, a.y, a.bold, a.dash], [115, 80, true, true])
  assert.deepEqual(
    [edge.from, edge.to, edge.text, edge.points.length, edge.start, edge.rough],
    [a.id, t.id, 'Weiter', 3, true, true],
  )
  assert.ok((await png(p)).length > 200)
  await p.keyboard.press('Control+z')
  await count(p, 37)
  await p.keyboard.press('Control+y')
  await same(p, data)
  console.log(
    'Layer visibility, nested offsets, labels, waypoints, embedded images and remote placeholders',
  )
  await clean(p)
  const exData = {
    type: 'excalidraw',
    elements: [
      { type: 'ellipse', id: 's', x: 0, y: 0, width: 100, height: 100 },
      { type: 'diamond', id: 'z', x: 300, y: 0, width: 100, height: 100 },
      {
        type: 'arrow',
        id: 'link',
        x: 50,
        y: 50,
        points: [
          [0, 0],
          [300, 0],
        ],
        startBinding: { elementId: 's' },
        endBinding: { elementId: 'z' },
        startArrowhead: 'arrow',
      },
      { type: 'text', id: 'title', containerId: 'link', text: 'Größe', fontFamily: 1 },
      { type: 'image', id: 'im', x: 500, y: 0, fileId: 'a', width: 80, height: 80 },
      { type: 'image', id: 'vector', x: 620, y: 0, fileId: 'b', width: 80, height: 80 },
      { type: 'rectangle', id: 'skip', isDeleted: true },
      { type: 'unknown', id: 'q' },
    ],
    files: {
      a: { dataURL: 'data:image/png;base64,' + picture.toString('base64') },
      b: { dataURL: 'https://example.invalid/private.svg' },
    },
  }
  await upload(payload('Ex.excalidraw', exData))
  await count(p, 5)
  const ex = await project(p)
  assert.equal(ex.items[2].from, ex.items[0].id)
  assert.equal(ex.items[2].to, ex.items[1].id)
  assert.equal(ex.items[2].text, 'Größe')
  assert.equal(ex.items[3].type, 'image')
  assert.equal(ex.items[4].text, 'Bild')
  assert.equal(requests, 0)
  console.log(
    'Excalidraw bindings, deleted elements, embedded raster, unsupported elements and image fallback',
  )
  await upload(
    payload('first.excalidraw', exc),
    payload('broken.xml', '<mxGraphModel><root>', 'application/xml'),
  )
  await p.locator('#toast').filter({ hasText: 'XML-Datei' }).waitFor()
  await same(p, ex)
  await upload(payload('unknown.cdraw', { type: 'CollaborationDraw', version: 999, items: [] }))
  await p.locator('#toast').filter({ hasText: 'Projektversion' }).waitFor()
  await same(p, ex)
  await upload(payload('dup.cdraw', { ...ex, items: [ex.items[0], ex.items[0]] }))
  await p.locator('#toast').filter({ hasText: 'Doppelte' }).waitFor()
  await same(p, ex)
  await upload(payload('invalid.json', '{'))
  await p.locator('#toast').filter({ hasText: 'Dateiformat' }).waitFor()
  await same(p, ex)
  await p.locator('#load').setInputFiles(payload('wrong.json', exc))
  await p.locator('#toast').filter({ hasText: 'Importieren' }).waitFor()
  await same(p, ex)
  const dt = await p.evaluateHandle(
    ([xml, exc]) => {
      const d = new DataTransfer()
      d.items.add(new File([xml], 'ablauf.drawio', { type: 'application/xml' }))
      d.items.add(
        new File([JSON.stringify(exc)], 'skizze.excalidraw', { type: 'application/json' }),
      )
      return d
    },
    [xml, exc],
  )
  await p.locator('#stage').dispatchEvent('dragover', { dataTransfer: dt })
  await p.locator('#stage.drop').waitFor()
  await p.locator('#stage').dispatchEvent('drop', { dataTransfer: dt })
  await count(p, 10)
  await p.keyboard.press('Control+z')
  await same(p, ex)
  console.log(
    'Atomic multi-file failure, malformed files, version and ID checks, drag/drop, mixed undo',
  )
  await clean(p)
  await upload(
    input('flow.drawio.png', diagramPng),
    input('sketch.excalidraw.png', exPng),
    payload('flow.drawio.svg', diagramSvg, 'image/svg+xml'),
    payload('sketch.excalidraw.svg', exSvg, 'image/svg+xml'),
  )
  await count(p, 10)
  const embedded = await project(p)
  const expected = ['arrow', 'rect', 'ellipse', 'rect', 'pen']
  assert.deepEqual(
    embedded.items.map((e) => e.type),
    [...expected, ...expected],
  )
  assert.equal(embedded.items[8].text, 'Feedback')
  assert.equal(embedded.items[5].to, embedded.items[7].id)
  await upload(input('plain.png', picture))
  await count(p, 11)
  const plusImage = await project(p)
  assert.equal(plusImage.items.at(-1).type, 'image')
  await upload(
    payload(
      'external.svg',
      '<svg><image href="https://example.invalid/test"/></svg>',
      'image/svg+xml',
    ),
  )
  await p.locator('#toast').filter({ hasText: 'SVG' }).waitFor()
  await same(p, plusImage)
  assert.equal(requests, 0)
  assert.ok((await png(p)).length > 200)
  console.log(engine, 'Editable diagram PNG/SVG, raster import, no external image loading')
  const chooser = p.waitForEvent('filechooser')
  await menu(p, 'Dateien importieren')
  assert.ok((await chooser).isMultiple())
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
