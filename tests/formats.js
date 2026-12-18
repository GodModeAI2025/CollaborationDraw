import assert from 'node:assert/strict'
import { zipSync, strToU8 } from 'fflate'
import { launch, page, count, clean, project, same, errors, payload, engine } from './support.js'
const b = await launch()
try {
  const p = await page(b, { noGL: true })
  const click = (id) => p.locator('#' + id).click()
  const upload = (...files) => p.locator('#files').setInputFiles(files)
  assert.equal(await p.locator('#mermaid').count(), 1)
  await click('workspace')
  await click('mode-diagram')
  await click('code')
  await click('sampleMermaid')
  await click('makeFlow')
  await count(p, 8)
  const flow = await project(p)
  assert.equal(flow.items.filter((e) => e.from).length, 4)
  await p.locator('#mermaid').fill('flowchart TD\nA --> B\nclick B "http://example.invalid/"')
  await click('makeFlow')
  await p.locator('#toast').filter({ hasText: 'Zeile 3' }).waitFor()
  await same(p, flow)
  await click('exampleBpmn')
  await count(p, flow.items.length + 9)
  const both = await project(p)
  assert.equal(both.items.filter((e) => e.symbol === 'gateway').length, 1)
  assert.ok(both.items.some((e) => e.text === 'Prüfen' && e.symbol === 'task'))
  await click('closePanel')
  await clean(p)
  const xml =
    '<definitions xmlns="urn:process"><process id="p"><task id="t" name="Test"/></process></definitions>'
  await upload(payload('Test.bpmn', xml, 'text/xml'))
  await p
    .locator('#toast')
    .filter({ hasText: /Koordinaten|BPMN/ })
    .waitFor()
  await count(p, 0)
  const body =
    '<PageContents xmlns="http://schemas.microsoft.com/office/visio/2012/main"><Shapes>' +
    [1, 2, 3]
      .map(
        (id) =>
          '<Shape ID="' +
          id +
          '" Type="Shape"><Cell N="PinX" V="' +
          id * 3 +
          '"/><Cell N="PinY" V="1"/><Cell N="Width" V="2"/><Cell N="Height" V="1"/>' +
          (id === 3 ? '<Cell N="LayerMember" V="0"/>' : '') +
          '<Text>' +
          (id === 3 ? 'PRIVAT' : 'Box ' + id) +
          '</Text></Shape>',
      )
      .join('') +
    '<Shape ID="4"><Cell N="BeginX" V="1"/><Cell N="EndX" V="3"/></Shape></Shapes><Connects><Connect FromSheet="4" FromCell="BeginX" ToSheet="1"/><Connect FromSheet="4" FromCell="EndX" ToSheet="2"/></Connects></PageContents>'
  const pages =
    '<Pages><Page ID="0" Name="Seite A"><PageSheet><Cell N="PageHeight" V="8"/><Section N="Layer"><Row IX="0"><Cell N="Visible" V="0"/></Row></Section></PageSheet></Page></Pages>'
  const pack = zipSync({
    'visio/pages/pages.xml': strToU8(pages),
    'visio/pages/page1.xml': strToU8(body),
  })
  const vsdx = { name: 'Test.vsdx', mimeType: 'application/zip', buffer: Buffer.from(pack) }
  await upload(vsdx)
  await count(p, 3)
  const boxes = await project(p)
  assert.ok(!JSON.stringify(boxes).includes('PRIVAT'))
  assert.equal(boxes.items.find((e) => e.from).to, boxes.items.find((e) => e.text === 'Box 2').id)
  await click('workspace')
  await click('mode-diagram')
  await p.locator('#importReport').filter({ hasText: 'Visio' }).waitFor()
  await upload(payload('Gültig.mmd', 'graph LR;A-->B'), payload('Ungültig.bpmn', xml, 'text/xml'))
  await p
    .locator('#toast')
    .filter({ hasText: /Koordinaten|BPMN/ })
    .waitFor()
  await same(p, boxes)
  assert.deepEqual(errors, [])
  console.log(engine, 'Mermaid, BPMN-DI, limited Visio page, import report and atomic failure')
} finally {
  await b.close()
}
