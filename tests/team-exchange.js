import assert from 'node:assert/strict'
import { file, menu, project, payload, count, tick } from './support.js'
export async function teamExchange({ host, direct, mobile, click, check }) {
  const all = [host, direct, mobile]
  const make = async (p) => {
    await menu(p, 'Auswahl und Formate …', '#export')
    await p.locator('#outputFormat').selectOption('svg')
    await p.locator('#outputRange').selectOption('visible')
    return (await file(p, () => click(p, 'saveOutput'))).buffer
  }
  const before = await check(86)
  for (const p of all) {
    const vector = await make(p)
    for (const s of ['NEVER_SEND_DRAFT', 'Nur im Raum', 'Von Kai', 'Protokoll', '#join='])
      assert.ok(!vector.includes(s))
    assert.ok(vector.includes('Halle'))
    assert.ok(vector.includes('Prüfen'))
  }
  const sections = [
    { kind: 'section', id: 's', name: 'Erste', order: 0, members: ['a'] },
    { kind: 'section', id: 't', name: 'Zweite', order: 1, members: ['b'] },
  ]
  const items = [
    { id: 'a', type: 'rect', text: 'Exclude', fill: '#ff0044', w: 180, h: 130 },
    { id: 'b', type: 'ellipse', text: 'OK', fill: '#11aa33', x: 290, w: 170, h: 120 },
  ]
  await host
    .locator('#files')
    .setInputFiles(
      payload('Neutral.cdraw', { type: 'CollaborationDraw', version: 2, items, records: sections }),
    )
  await check(88)
  await menu(direct, 'Auswahl und Formate …', '#export')
  await direct.locator('#outputFormat').selectOption('pdf')
  await direct.locator('#outputRange').selectOption('slides')
  const pdf = (await file(direct, () => click(direct, 'saveOutput'))).buffer
  const sheet = { name: 'Sitzung.pdf', mimeType: 'application/pdf', buffer: pdf }
  await mobile.locator('#files').setInputFiles(sheet)
  await mobile.locator('#pageRange').waitFor({ timeout: 30000 })
  await checkWithoutMobile()
  async function checkWithoutMobile() {
    await count(host, 88)
    assert.equal((await project(direct)).items.length, 88)
  }
  await mobile.locator('#pageRange').fill('2')
  await mobile.locator('#pageResolution').selectOption('900')
  await click(mobile, 'insertPages')
  const added = await check(89)
  assert.equal(added.items.at(-1).type, 'image')
  assert.equal(added.records.filter((e) => e.kind === 'section').length, 3)
  await click(mobile, 'undo')
  await check(88)
  await click(host, 'undo')
  await tick(host)
  assert.deepEqual(await check(86), before)
  console.log(
    'Private export in three browsers, only one PDF page shared by the relay guest, undo for guest and host',
  )
}
