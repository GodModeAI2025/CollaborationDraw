import assert from 'node:assert/strict'
import {
  launch,
  page,
  count,
  project,
  same,
  errors,
  payload,
  tick,
  clean,
  engine,
} from './support.js'
import { zipSync, strToU8 } from 'fflate'
const b = await launch()
try {
  const p = await page(b, { noGL: true })
  const click = (id) => p.locator('#' + id).click()
  const set = (id, content) => p.locator('#' + id).fill(content)
  const open = async () => {
    if (!(await p.locator('#panel').isVisible())) await click('workspace')
    await click('mode-mindmap')
  }
  const upload = async (...files) => p.locator('#files').setInputFiles(files)
  const outline = p.locator('#outline [role=treeitem]')
  assert.equal(await p.locator('#mode-mindmap').count(), 1)
  await open()
  await set('outlineText', 'Fest\n  Ort\n    Park\n    Garten\n  Musik\n    Bühne')
  await click('readOutline')
  await count(p, 11)
  await outline.nth(1).click()
  await click('collapse')
  await p.locator('#stage[data-shown="7"]').waitFor()
  const initial = await project(p)
  await click('focusBranch')
  await p.locator('#stage[data-shown="1"]').waitFor()
  await click('mode-whiteboard')
  await p.locator('#stage[data-shown="11"]').waitFor()
  await same(p, initial)
  await open()
  await outline.nth(1).focus()
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('Enter')
  await set('topicName', 'See')
  await click('renameTopic')
  await outline.filter({ hasText: 'See' }).waitFor()
  await p.evaluate(() => {
    const clipboardData = new DataTransfer()
    for (const name of ['copy', 'paste']) {
      const event = new Event(name, { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'clipboardData', { value: clipboardData })
      document.querySelector('#stage').dispatchEvent(event)
    }
  })
  await count(p, 12)
  assert.ok(!(await project(p)).items.at(-1).topic.parent)
  await click('undo')
  await count(p, 11)
  await outline.filter({ hasText: 'See' }).click()
  await click('addSibling')
  await count(p, 13)
  await set('topicName', 'Strand')
  await click('renameTopic')
  const renamed = await project(p)
  assert.equal(
    renamed.items.find((e) => e.text === 'Strand').topic.parent,
    initial.items.find((e) => e.text === 'Ort').id,
  )
  await click('addChild')
  await count(p, 15)
  await set('topicName', 'Grillplatz')
  await click('renameTopic')
  await click('quick')
  await click('useQuick')
  await p.keyboard.press('Tab')
  await count(p, 17)
  await p.keyboard.press('Enter')
  await count(p, 19)
  await p.keyboard.press('Escape')
  await open()
  assert.ok(!(await p.locator('#quick').isChecked()))
  await outline.first().click()
  const before = await project(p)
  for (const kind of ['radial', 'org', 'list']) {
    await p.locator('#layout').selectOption(kind)
    await click('previewLayout')
    await p.locator('#acceptLayout:enabled').waitFor()
    await p.keyboard.press('Escape')
    await same(p, before)
    await click('previewLayout')
    await click('acceptLayout')
    await tick(p)
    assert.notDeepEqual(await project(p), before)
    await click('undo')
    await same(p, before)
    await outline.first().click()
  }
  await outline.nth(1).click()
  await p.locator('#parentTopic').selectOption({ label: 'Musik' })
  // Another panel refresh before confirming must preserve the proposed parent.
  await p.locator('#mode-mindmap').focus()
  await tick(p)
  await click('mode-mindmap')
  assert.equal(await p.locator('#parentTopic option:checked').innerText(), 'Musik')
  await click('moveTopic')
  await tick(p)
  const moved = await project(p)
  assert.equal(
    moved.items.find((e) => e.text === 'Ort').topic.parent,
    moved.items.find((e) => e.text === 'Musik').id,
  )
  await click('closePanel')
  await p.keyboard.press('Delete')
  // Only the selected parent and its incident links disappear.
  const removed = moved.items.find((e) => e.text === 'Ort').id
  const survivors = moved.items.filter((e) => ![e.id, e.from, e.to].includes(removed))
  await count(p, survivors.length)
  assert.ok(!(await project(p)).items.find((e) => e.text === 'See').topic.parent)
  await click('undo')
  await same(p, moved)
  await clean(p)
  await upload(
    payload(
      'Test.mm',
      '<map version="1.0.1"><node TEXT="A"><node TEXT="B"/><node TEXT="C"/></node></map>',
      'text/xml',
    ),
  )
  await count(p, 5)
  const xml = await project(p)
  assert.equal(xml.items.filter((e) => e.topic).length, 3)
  await upload(payload('Test.mm', '<map><node TEXT="broken">', 'text/xml'))
  await p
    .locator('#toast')
    .filter({ hasText: /ungültig|fehler/i })
    .waitFor()
  await same(p, xml)
  const pack = (name, key, s) => ({
    name,
    mimeType: 'application/zip',
    buffer: Buffer.from(zipSync({ [key]: strToU8(s) })),
  })
  await upload(
    pack(
      'Map.xmind',
      'content.xml',
      '<xmap-content xmlns="urn:xmind:xmap:xmlns:content:2.0"><sheet><topic><title>Apfel</title><children><topics type="attached"><topic><title>Birne</title></topic></topics></children></topic></sheet></xmap-content>',
    ),
    pack(
      'Plan.mmap',
      'Document.xml',
      '<Map><OneTopic><Topic><Text PlainText="Wurzel"/><SubTopics><Topic><Text PlainText="Zweig"/></Topic></SubTopics></Topic></OneTopic></Map>',
    ),
  )
  await count(p, 11)
  assert.deepEqual(
    (await project(p)).items.filter((e) => e.topic).map((e) => e.text),
    ['A', 'B', 'C', 'Apfel', 'Birne', 'Wurzel', 'Zweig'],
  )
  await clean(p)
  await upload(
    payload('Graph.cdraw', {
      type: 'CollaborationDraw',
      version: 1,
      items: [
        { id: 'a', type: 'rect', text: 'Start' },
        { id: 'b', type: 'rect', text: 'Ziel', x: 200 },
        {
          id: 'link',
          type: 'arrow',
          from: 'a',
          to: 'b',
          points: [
            [0, 0],
            [100, 0],
          ],
        },
      ],
    }),
  )
  await count(p, 3)
  await click('workspace')
  await click('tab-objects')
  await p.locator('#objectList button').first().click()
  await click('mode-mindmap')
  await click('analyze')
  assert.equal((await project(p)).version, 1)
  await click('convert')
  await tick(p)
  assert.equal((await project(p)).items.filter((e) => e.topic).length, 2)
  await clean(p)
  await p.setViewportSize({ width: 360, height: 700 })
  if (!(await p.locator('#panel').isVisible())) await click('workspace')
  await click('tab-templates')
  await click('template-mindmap')
  await count(p, 25)
  await click('mode-mindmap')
  assert.equal(await outline.count(), 13)
  await outline.first().click()
  await click('collapse')
  await p.locator('#stage[data-shown="1"]').waitFor()
  await click('collapse')
  await p.locator('#stage[data-shown="25"]').waitFor()
  assert.deepEqual(errors, [])
  console.log(
    engine,
    'tree, keyboard and touch-size actions, conversion, XML and archives, three private previews, undo',
  )
} finally {
  await b.close()
}
