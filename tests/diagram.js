import assert from 'node:assert/strict'
import { launch, page, tick, count, project, same, errors, drag, engine, clean } from './support.js'
import { visible, pathPoints } from '../src/model/board.js'
const b = await launch()
try {
  const p = await page(b)
  const click = (id) => p.locator('#' + id).click()
  const select = (id, value) => p.locator('#' + id).selectOption(value)
  const open = async () => {
    if (!(await p.locator('#panel').isVisible())) await click('workspace')
    await click('mode-diagram')
  }
  assert.equal(await p.locator('#mode-diagram').count(), 1)
  await click('empty')
  const initial = await project(p)
  await open()
  await same(p, initial)
  await click('closePanel')
  await p.keyboard.press('r')
  await drag(p, 235, 239, 421, 342)
  await p.keyboard.press('o')
  await drag(p, 684, 447, 857, 600)
  await count(p, 2)
  const shapes = await project(p)
  assert.equal(shapes.items[0].type, 'rect')
  assert.equal(shapes.items[1].type, 'ellipse')
  for (const e of shapes.items)
    for (const k of ['x', 'y', 'w', 'h']) assert.equal(Math.abs(e[k] % 20), 0)
  await p.keyboard.press('a')
  await drag(p, 310, 290, 764, 517)
  await count(p, 3)
  const data = await project(p)
  const edge = data.items[2]
  assert.equal(edge.ortho, true)
  assert.equal(edge.from, data.items[0].id)
  assert.equal(edge.to, data.items[1].id)
  const camera = () =>
    p.locator('#stage').evaluate((n) => [n.style.backgroundPosition, n.style.backgroundSize])
  const placed = await camera()
  await open()
  await select('fromSide', 'north')
  await select('toSide', 'west')
  await click('useRoute')
  await click('closePanel')
  await tick(p)
  assert.deepEqual(
    await camera(),
    placed,
    'Editing connector properties must preserve manual placement',
  )
  const routed = await project(p)
  assert.equal(routed.items[2].entry, 'west')
  assert.equal(routed.items[2].exit, 'north')
  await drag(p, 764, 517, 732, 329)
  const moved = await project(p)
  assert.notEqual(moved.items[1].y, routed.items[1].y)
  const points = pathPoints(visible(moved.items)[2])
  for (let i = 1; i < points.length; i++)
    assert.ok(points[i - 1].x === points[i].x || points[i - 1].y === points[i].y)
  await click('undo')
  await same(p, routed)
  await open()
  await click('mode-whiteboard')
  await same(p, routed)
  await click('closePanel')
  await clean(p)
  await open()
  await tick(p)
  assert.ok(await p.locator('#stencils').count())
  let number = 0
  for (const [pack, shape] of [
    ['flow', 'database'],
    ['uml', 'class'],
    ['erd', 'entity'],
    ['cloud', 'cloud'],
    ['bpmn', 'message'],
  ]) {
    await select('pack', pack)
    await p.locator('[data-symbol="' + shape + '"]').click()
    await count(p, ++number)
    assert.equal((await project(p)).items.at(-1).symbol, shape)
  }
  await click('tab-objects')
  const rows = p.locator('#objectList button')
  await rows.first().click()
  await rows.nth(1).click({ modifiers: ['Shift'] })
  await click('mode-diagram')
  await click('linkNodes')
  await count(p, 6)
  const diagram = await project(p)
  assert.equal(diagram.items[5].from, diagram.items[0].id)
  assert.equal(diagram.items[5].to, diagram.items[1].id)
  await p.reload()
  await count(p, 6)
  await same(p, diagram)
  await clean(p)
  await open()
  assert.deepEqual(errors, [])
  console.log(engine, 'grid, automatic connector, explicit named ports, moving, undo, local switch')
} finally {
  await b.close()
}
