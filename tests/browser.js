import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import { deflateRawSync } from 'node:zlib'
import assert from 'node:assert/strict'
const url = process.env.BOARD_URL || 'http://127.0.0.1:4173/'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const errors = []
async function open(mobile = false) {
  const p = await browser.newPage(
    mobile
      ? { isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } }
      : { viewport: { width: 1366, height: 850 } },
  )
  p.on('pageerror', (err) => errors.push(err.message))
  p.setDefaultTimeout(9000)
  await p.goto(url)
  await p.locator('#empty').waitFor()
  return p
}
async function download(p, id, text) {
  const event = p.waitForEvent('download')
  await p.locator(id).click()
  await p.getByText(text, { exact: true }).click()
  return readFile(await (await event).path())
}
const count = (p, n) => p.waitForSelector('#stage[data-count="' + n + '"]')
const upload = (p, name, data) =>
  p
    .locator('#files')
    .setInputFiles({ name, mimeType: 'application/xml', buffer: Buffer.from(data) })
const exported = async (p) => JSON.parse(await download(p, '#project', 'Projekt speichern'))
try {
  const p = await open()
  console.log('Renderer', await p.locator('#stage canvas').getAttribute('data-renderer'))
  await p
    .locator('#files')
    .setInputFiles(['public/examples/ablauf.drawio', 'public/examples/skizze.excalidraw'])
  await count(p, 5)
  const mixed = await exported(p)
  assert.equal(mixed.items[0].from, mixed.items[1].id)
  assert.deepEqual(
    mixed.items.map((e) => e.type),
    ['arrow', 'rect', 'ellipse', 'rect', 'pen'],
  )
  assert.equal(mixed.items[3].text, 'Feedback')
  assert.ok(mixed.items[3].x > mixed.items[2].x + mixed.items[2].w)
  await p.locator('#undo').click()
  await count(p, 37)
  await p.locator('#redo').click()
  await count(p, 5)
  assert.deepEqual(await exported(p), mixed)
  const png = await download(p, '#export', 'PNG exportieren')
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a')
  console.log('Mixed import, undo, redo, project and PNG downloads')
  const xml = await readFile('public/examples/ablauf.drawio', 'utf8')
  const model = xml.match(/<mxGraphModel>[\s\S]*<\/mxGraphModel>/)[0]
  const data = deflateRawSync(encodeURIComponent(model)).toString('base64')
  await upload(
    p,
    'multi.drawio',
    '<mxfile><diagram>' + data + '</diagram><diagram>' + model + '</diagram></mxfile>',
  )
  await count(p, 11)
  const merged = await exported(p)
  assert.equal(new Set(merged.items.map((e) => e.id)).size, 11)
  await upload(p, 'bad.xml', '<!DOCTYPE x><mxGraphModel/>')
  await p.getByText('XML mit Dokumenttyp', { exact: false }).waitFor()
  assert.deepEqual(await exported(p), merged)
  await p.reload()
  await count(p, 11)
  await p
    .locator('#load')
    .setInputFiles({
      name: 'demo.cdraw',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(mixed)),
    })
  await p.locator('#confirm').click()
  await count(p, 5)
  assert.deepEqual(await exported(p), mixed)
  console.log('Compressed and multiple pages, malformed input, autosave and native roundtrip')
  await p.locator('#project').click()
  await p.getByText('Neues Board', { exact: true }).click()
  await p.locator('#confirm').click()
  await count(p, 0)
  const draw = async (tool, x, y, u, v) => {
    await p.locator('[data-tool="' + tool + '"]').click()
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(u, v, { steps: 6 })
    await p.mouse.up()
  }
  await draw('rect', 230, 260, 440, 360)
  await p.mouse.dblclick(310, 320)
  await p.locator('#typing').fill('Start')
  await p.keyboard.press('Enter')
  await draw('ellipse', 690, 260, 860, 360)
  await draw('arrow', 320, 310, 765, 320)
  await draw('pen', 800, 480, 1000, 530)
  await count(p, 4)
  const drawn = await exported(p)
  assert.equal(drawn.items[0].text, 'Start')
  assert.equal(drawn.items[2].from, drawn.items[0].id)
  assert.equal(drawn.items[2].to, drawn.items[1].id)
  assert.ok(drawn.items[3].points.length > 3)
  await draw('select', 290, 305, 290, 425)
  await p.locator('#sketch').click()
  assert.equal((await exported(p)).items[0].rough, true)
  console.log('Drawing, labels, connected arrows, pen strokes and style changes')
  const mobile = await open(true)
  await mobile.locator('#empty').tap()
  await mobile.locator('[data-tool=note]').tap()
  await mobile.touchscreen.tap(155, 350)
  await mobile.locator('#typing').fill('Mobil')
  await mobile.keyboard.press('Enter')
  await count(mobile, 1)
  assert.equal((await exported(mobile)).items[0].text, 'Mobil')
  const overflow = await mobile.locator('#tools').evaluate((n) => n.scrollWidth - n.clientWidth)
  assert.ok(overflow <= 1, 'Werkzeugleiste zu breit ' + overflow)
  console.log('Touch creation, editing and toolbar on narrow screen')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
