import assert from 'node:assert/strict'
import {
  launch,
  page,
  count,
  project,
  same,
  errors,
  tick,
  engine,
  menu,
  payload,
  file,
  clean,
} from './support.js'
const browser = await launch()
try {
  for (const touch of [false, true]) {
    const p = await page(browser, touch ? { width: 390, height: 844, touch: true, noGL: true } : {})
    const click = (id) => p.locator('#' + id).click()
    const key = (k) => p.keyboard.press(k)
    const field = (id, text) => p.locator('#' + id).fill(text)
    const open = async (tab) => {
      if (!(await p.locator('#panel').isVisible())) await click('workspace')
      await click('tab-' + tab)
    }
    const close = () => click('closePanel')
    const selectAll = async () => {
      await p.locator('#stage').focus()
      await key('Control+a')
      await tick(p)
    }
    await click('empty')
    const items = [
      { id: 'one', type: 'rect', x: -260, y: 0, text: 'Alpha', fill: '#bff1df' },
      { id: 'two', type: 'ellipse', x: 10, y: 30, text: 'Beta' },
      { id: 'three', type: 'rect', x: 200, y: 65, text: 'Gamma' },
    ]
    const load = (value) => p.locator('#load').setInputFiles(payload('Plan.cdraw', value))
    await load({ type: 'CollaborationDraw', version: 1, title: 'Plan', items })
    await count(p, 3)
    const initial = await project(p)
    assert.equal(await p.locator('#tab-structure').count(), 1, 'Structure tools are available')
    await selectAll()
    await open('structure')
    await click('align-top')
    assert.deepEqual(
      (await project(p)).items.map((e) => e.y),
      [0, 0, 0],
    )
    await click('align-spaceX')
    assert.equal((await project(p)).items[1].x, -30)
    await click('group')
    const grouped = await project(p)
    assert.equal(grouped.version, 2)
    assert.equal(new Set(grouped.items.map((e) => e.group)).size, 1)
    await click('lockPosition')
    await close()
    await p.locator('#stage').focus()
    await key('ArrowDown')
    await key('Delete')
    assert.equal((await project(p)).items[1].lock, 'position')
    assert.deepEqual(
      (await project(p)).items.map((e) => e.y),
      [0, 0, 0],
    )
    await selectAll()
    await open('structure')
    await click('unlock')
    await click('ungroup')
    await field('layerName', 'Prüfen')
    await click('addLayer')
    const visibility = p
      .locator('#layerList .card')
      .filter({ hasText: 'Prüfen' })
      .locator('[data-visibility]')
    await visibility.click()
    await tick(p)
    assert.equal(await p.locator('#stage').getAttribute('data-shown'), '0')
    await visibility.click()
    await p.locator('#stage[data-shown="3"]').waitFor()
    await close()
    const choose = async (name) => {
      await open('objects')
      await field('objectSearch', name)
      await p.locator('#objectList button').first().click()
      await click('showObject')
    }
    await choose('Alpha')
    await open('structure')
    await click('pickStyle')
    await close()
    await choose('Beta')
    await open('structure')
    await click('applyStyle')
    assert.equal((await project(p)).items[1].fill, '#bff1df')
    await close()
    await selectAll()
    await open('slides')
    await field('sectionName', 'Alle')
    await click('createSection')
    await close()
    await choose('Beta')
    await open('slides')
    await field('sectionName', 'Einzeln')
    await click('createSection')
    await p.locator('#sectionList [data-up]').last().click()
    await field('sectionName', 'Dritte')
    await click('createSection')
    const afterSort = (await project(p)).records.filter((r) => r.kind === 'section')
    assert.ok(
      afterSort.find((r) => r.name === 'Dritte').order >
        afterSort.find((r) => r.name === 'Alle').order,
    )
    await click('undo')
    await p.locator('#sectionList [data-home]').first().click()
    await p.locator('#sectionList [data-show]').first().click()
    await click('nextSlide')
    await click('stopSlides')
    await choose('Beta')
    await open('discussion')
    await field('commentBody', 'Welche Abfolge?')
    await click('postComment')
    await p.locator('#threads [data-reply]').first().click()
    await field('commentBody', 'Klären wir später')
    await click('postComment')
    await p.locator('#threads [data-resolve]').first().click()
    const structured = await project(p)
    assert.equal(structured.version, 2)
    const records = structured.records
    assert.equal(records.find((r) => r.kind === 'thread').done, true)
    assert.equal(records.find((r) => r.kind === 'thread').target, 'two')
    assert.equal(records.find((r) => r.kind === 'reply').text, 'Klären wir später')
    assert.equal(records.find((r) => r.home).name, 'Einzeln')
    assert.ok(records.find((r) => r.home).order < records.find((r) => r.name === 'Alle').order)
    await close()
    await p.waitForFunction(() =>
      JSON.parse(localStorage.getItem('collaborationdraw:v2'))?.records?.some((r) => r.done),
    )
    await p.reload()
    await count(p, 3)
    await same(p, structured)
    await menu(p, 'Kopie für Version 1')
    const { buffer } = await file(p, () => click('saveLegacy'))
    assert.equal(JSON.parse(buffer).version, 1)
    assert.equal(JSON.parse(buffer).items.length, 3)
    assert.ok(!buffer.toString().includes('Klären wir'))
    await same(p, structured)
    await clean(p)
    await load(structured)
    await count(p, 3)
    await same(p, structured)
    await choose('Beta')
    await key('Delete')
    await count(p, 2)
    await open('discussion')
    await p.locator('#threads').filter({ hasText: 'Entfernt' }).waitFor()
    await close()
    await click('undo')
    await same(p, structured)
    await p.locator('#files').setInputFiles(payload('Weitere.cdraw', structured))
    await count(p, 6)
    const combined = await project(p)
    assert.equal(combined.records.length, 10)
    await click('undo')
    await same(p, structured)
    assert.equal(initial.version, 1)
    console.log(
      engine,
      touch ? 'mobile' : 'desktop',
      'alignment, groups, locks, layer visibility, style, slides, discussion, project v2, legacy copy and undo',
    )
    await p.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
