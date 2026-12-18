import assert from 'node:assert/strict'
import {
  launch,
  engine,
  page,
  errors,
  count,
  tick,
  drag,
  project,
  same,
  clean,
  png,
} from './support.js'

const b = await launch()
try {
  const p = await page(b)
  const key = (k) => p.keyboard.press(k)
  const draw = async (k, x, y, u, v) => {
    await key(k)
    if (u === undefined) await p.mouse.click(x, y)
    else await drag(p, x, y, u, v)
    await tick(p)
  }
  const undo = async () => {
    await key('Control+z')
    await tick(p)
  }
  await p.locator('#empty').click()
  await count(p, 0)
  await draw('r', 260, 320)
  await draw('o', 640, 320)
  await draw('d', 980, 320)
  const shapes = await project(p)
  await draw('e', 260, 320, 980, 320)
  await count(p, 0)
  await undo()
  await same(p, shapes)
  await key('e')
  await p.mouse.move(260, 320)
  await p.mouse.down()
  await p.mouse.move(650, 320, { steps: 10 })
  await key('Escape')
  await p.mouse.up()
  await same(p, shapes)
  console.log('Eraser uses a single reversible transaction per stroke and respects Escape')
  await draw('a', 260, 320, 640, 320)
  const linked = await project(p)
  const ids = linked.items.map((e) => e.id)
  assert.equal(linked.items[3].from, ids[0])
  assert.equal(linked.items[3].to, ids[1])
  await p.locator('#overlay .selection i').first().waitFor()
  await drag(p, 560, 320, 980, 320)
  const reconnected = await project(p)
  assert.equal(reconnected.items[3].to, ids[2])
  assert.equal(reconnected.items[3].from, ids[0])
  await undo()
  await same(p, linked)
  await p.mouse.click(460, 320)
  await drag(p, 340, 320, 340, 550)
  const free = (await project(p)).items[3]
  assert.equal(free.from, undefined)
  assert.equal(free.to, ids[1])
  assert.equal(free.h, 230)
  await draw('l', 170, 600, 390, 600)
  await drag(p, 390, 600, 460, 470)
  const line = (await project(p)).items[4]
  assert.deepEqual(line.points, [
    [0, 130],
    [290, 0],
  ])
  await undo()
  assert.equal((await project(p)).items[4].h, 0)
  console.log('Line handles, bound arrow detach, reattach and undo')
  await clean(p)
  await draw('p', 300, 450)
  await count(p, 1)
  await draw('p', 400, 450, 650, 510)
  const pen = await project(p)
  const points = pen.items[1].points
  assert.notDeepEqual(points.at(-2), points.at(-1))
  await draw('r', 220, 250, 390, 250)
  await draw('o', 660, 230, 660, 370)
  const thin = await project(p)
  assert.ok(thin.items[2].h > 0 && thin.items[3].w > 0)
  await draw('l', 810, 490)
  await draw('a', 810, 550)
  await count(p, 6)
  await draw('n', 1070, 365)
  await p.locator('#typing').fill('Abbruch')
  await key('Escape')
  assert.equal((await project(p)).items.at(-1).text, '')
  await key('v')
  await p.mouse.click(1070, 365)
  await p.locator('#palette').click()
  assert.equal(await p.locator('#menu button[aria-label=transparent]').isVisible(), false)
  await key('Escape')
  console.log(
    'Pen dots, distinct final samples, click creation, minimum geometry and visible notes',
  )
  await clean(p)
  await draw('r', 270, 330)
  await draw('r', 650, 330)
  await draw('a', 270, 330, 650, 330)
  await key('v')
  await drag(p, 650, 330, 880, 330)
  await p.mouse.click(540, 330)
  await p.locator('#duplicate').click()
  const copy = await project(p)
  const duplicate = copy.items.at(-1)
  assert.equal(duplicate.type, 'arrow')
  assert.equal(duplicate.to, undefined)
  assert.equal(duplicate.from, undefined)
  assert.equal(duplicate.w, 450)
  await key('Control+a')
  await key('Control+d')
  await count(p, 8)
  const many = await project(p)
  assert.equal(many.items[6].from, many.items[4].id)
  assert.equal(many.items[6].to, many.items[5].id)
  console.log(
    'A duplicated connector retains its visible length and grouped copies get their own anchors',
  )
  const all = await page(b)
  await all.locator('#precise').click()
  await tick(all)
  const precise = await png(all)
  const sample = await project(all)
  assert.ok(sample.items.filter((e) => e.type !== 'illustration').every((e) => !e.rough && !e.hand))
  await all.locator('#sketch').click()
  await tick(all)
  const sketch = await project(all)
  assert.equal(sketch.sketch, true)
  assert.ok(sketch.items.filter((e) => e.type !== 'illustration').every((e) => e.rough && e.hand))
  assert.ok(!precise.equals(await png(all)))
  await all.locator('#undo').click()
  await same(all, sample)
  assert.ok(precise.equals(await png(all)))
  console.log(engine, 'Both style modes and undo verified on the full sample')
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
