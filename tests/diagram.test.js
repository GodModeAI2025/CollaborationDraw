import test from 'node:test'
import assert from 'node:assert/strict'
import {
  project,
  element,
  line,
  visible,
  copyGraph,
  pathPoints,
  editPoint,
  hit,
} from '../src/model/board.js'
const a = element({ id: 'a', type: 'rect', x: 0, y: 0, w: 100, h: 60 })
const b = element({ id: 'b', type: 'ellipse', x: 400, y: 220, w: 120, h: 80 })
const link = (custom = {}) =>
  element(
    line(
      [
        [50, 30],
        [460, 260],
      ],
      { id: 'ab', type: 'arrow', from: 'a', to: 'b', ortho: true, ...custom },
    ),
  )
function checkCorners(item) {
  const path = pathPoints(item)
  for (let i = 1; i < path.length; i++) {
    const prev = path[i - 1],
      q = path[i]
    assert.ok(Math.abs(q.x - prev.x) < 1e-6 || Math.abs(q.y - prev.y) < 1e-6, JSON.stringify(path))
    assert.ok(hit(item, { x: (prev.x + q.x) / 2, y: (prev.y + q.y) / 2 }))
  }
  return path
}
test('orthogonal routing uses named ports after move, resize and copy', () => {
  const board = project('Plan', [a, b, link({ exit: 'east', entry: 'north' })])
  assert.equal(board.version, 2)
  const path = checkCorners(visible(board.items)[2])
  assert.deepEqual(path[0], { x: 100, y: 30 })
  assert.deepEqual(path.at(-1), { x: 460, y: 220 })
  const copy = copyGraph(board.items, [], 12, 27).items
  copy[1].x = -400
  copy[1].h = 120
  const changed = visible(copy)[2]
  const second = checkCorners(changed)
  assert.deepEqual(second.at(-1), { x: -340, y: 247 })
  assert.equal(changed.from, copy[0].id)
  assert.equal(changed.to, copy[1].id)
  assert.equal(changed.exit, 'east')
  assert.equal(changed.entry, 'north')
  const manual = editPoint(changed, 1, { x: 220, y: 30 })
  assert.ok(!manual.ortho)
  assert.equal(manual.from, copy[0].id)
  assert.throws(() => link({ entry: 'other' }))
})
test('automatic directions remain orthogonal for all relative positions including rotated shapes', () => {
  for (const x of [-500, 0, 45, 300])
    for (const y of [-360, 0, 15, 305])
      for (const exit of [undefined, 'west', 'north', 'south', 'east']) {
        const e = visible([{ ...a, angle: 0.5 }, { ...b, x, y }, link({ exit })])[2]
        assert.equal(e.ortho, true)
        checkCorners(e)
      }
})
test('guides use screen tolerance, exclude the moving group and preserve the group offset', async () => {
  const { snapDelta } = await import('../src/model/routing.js')
  const target = { ...a, id: 'moving', x: 133, y: 46, w: 50, h: 30 }
  const move = snapDelta(target, { x: 5, y: -12 }, [a], 1, 0)
  assert.equal(move.y, -16)
  assert.equal(move.x, 5)
  assert.equal(move.guideY, 30)
  assert.equal(snapDelta(target, { x: 5, y: -12 }, [a], 4, 0).y, -12)
  assert.deepEqual(snapDelta(target, { x: 5, y: -12 }, [], 1, 20), { x: 7, y: -6 })
})

test('library and unknown symbols retain the editable fallback through copies', async () => {
  const item = { ...a, symbol: 'database', text: 'Speicher' }
  const board = project('Demo', [item, { ...b, symbol: 'otherStencil' }])
  assert.equal(board.version, 2)
  const copy = copyGraph(board.items).items
  assert.equal(copy[0].symbol, 'database')
  assert.equal(copy[1].symbol, 'otherStencil')
  assert.equal(copy[1].type, 'ellipse')
  assert.throws(() => element({ ...a, symbol: '<path>' }))
  const { symbolShape } = await import('../src/render/symbols.js')
  assert.ok(symbolShape(item).outline)
  assert.equal(symbolShape(copy[1]), undefined)
})
