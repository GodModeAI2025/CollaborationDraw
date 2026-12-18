import assert from 'node:assert/strict'
import {
  launch,
  page,
  project,
  errors,
  tick,
  clean,
  count,
  same,
  engine,
  file,
  menu,
  drag,
} from './support.js'
import { visible } from '../src/model/board.js'
const browser = await launch()
try {
  const p = await page(browser, { noGL: true })
  const click = (id) => p.locator('#' + id).click()
  const fill = (id, value) => p.locator('#' + id).fill(value)
  const open = async () => {
    if (!(await p.locator('#panel').isVisible())) await click('workspace')
    await click('mode-diagram')
  }
  assert.equal(await p.locator('#dataText').count(), 1)
  await open()
  await click('tables')
  await fill('dataText', 'ID;Anzahl;Preis;Wert\nA;4;3;0\nB;1;2;0')
  await click('makeTable')
  await count(p, 12)
  const first = await project(p)
  await p.locator('#dataCell').selectOption({ value: first.items[7].id })
  await click('chooseCell')
  await fill('formula', '=B*C')
  await fill('threshold', '10')
  await click('setFormula')
  await tick(p)
  const calculated = await project(p)
  assert.equal(visible(calculated.items)[7].text, '12')
  assert.equal(visible(calculated.items)[7].fill, '#bff1df')
  await fill('dataText', 'ID;Anzahl;Preis;Wert\nA;2;3;0')
  await click('refreshTable')
  await p.locator('#acceptTable:enabled').waitFor()
  await click('cancelPreview')
  await same(p, calculated)
  await click('refreshTable')
  await click('acceptTable')
  const next = await project(p)
  assert.equal(visible(next.items)[7].text, '6')
  await p.locator('#sortField').selectOption('1')
  await click('sortTable')
  const sorted = await project(p)
  assert.ok(sorted.items[4].y > sorted.items[8].y)
  await click('undo')
  await same(p, next)
  await click('closePanel')
  await p.keyboard.press('r')
  await p.mouse.click(250, 260)
  await count(p, 13)
  await open()
  await p.locator('#dataCell').selectOption(next.items[7].id)
  await click('bindCell')
  await tick(p)
  await fill('threshold', '3')
  await click('setFormula')
  await tick(p)
  assert.equal(visible((await project(p)).items).at(-1).fill, '#bff1df')
  const linked = await project(p)
  assert.equal(visible(linked.items).at(-1).text, '6')
  await click('closePanel')
  await tick(p)
  const handle = await p.locator('#overlay .selection i').nth(2).boundingBox()
  assert.ok(handle)
  await drag(
    p,
    handle.x + handle.width / 2,
    handle.y + handle.height / 2,
    handle.x + 81,
    handle.y + 62,
  )
  const resized = (await project(p)).items.at(-1)
  assert.notEqual(resized.w, linked.items.at(-1).w)
  assert.equal(resized.text, linked.items.at(-1).text, 'A resize must preserve the original label')
  assert.equal(resized.fill, linked.items.at(-1).fill, 'A resize must preserve the original fill')
  await click('undo')
  await same(p, linked)
  await p.reload()
  await count(p, 13)
  await same(p, linked)
  await open()
  await click('tables')
  await click('wholeTable')
  await click('tab-structure')
  await fill('layerName', 'Datenquelle')
  await click('addLayer')
  await p
    .locator('#layerList .card')
    .filter({ hasText: 'Datenquelle' })
    .locator('[data-visibility]')
    .click()
  await p.locator('#stage[data-shown="1"]').waitFor()
  await click('closePanel')
  await menu(p, 'Auswahl und Formate …')
  await p.locator('#outputFormat').selectOption('svg')
  const onlyResult = (await file(p, () => click('saveOutput'))).buffer.toString()
  assert.match(onlyResult, />6<\/text>/)
  assert.ok(onlyResult.includes('#bff1df'))
  assert.ok(!onlyResult.includes('Anzahl'))
  await click('workspace')
  await click('tab-objects')
  await fill('objectSearch', '6')
  await tick(p)
  assert.equal(
    await p.locator('#objectList button').count(),
    2,
    'Search finds the formula result and its bound display',
  )
  await click('closePanel')
  await clean(p)
  await open()
  await click('closePanel')
  await p.evaluate(() => {
    const v = new DataTransfer()
    v.setData('text/plain', 'Name\tFarbe\nA\tRot\nB\tBlau')
    const ev = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(ev, 'clipboardData', { value: v })
    document.querySelector('#stage').dispatchEvent(ev)
  })
  await count(p, 6)
  const pasted = await project(p)
  assert.equal(pasted.items[4].text, 'B')
  assert.deepEqual(errors, [])
  console.log(
    engine,
    'table, formula, preview before CSV update, stable row order, binding and TSV paste',
  )
} finally {
  await browser.close()
}
