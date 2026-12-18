import test from 'node:test'
import assert from 'node:assert/strict'
import {
  project,
  copy,
  element,
  line,
  visible,
  hit,
  resize,
  MAX_ITEMS,
} from '../src/model/board.js'
import { normalize, inverse, apply, conditional } from '../src/model/changes.js'
import { example } from '../src/model/sample.js'
import { invitation } from '../src/collaboration/room.js'
import { excalidraw } from '../src/importers/excalidraw.js'
import { readFileSync } from 'node:fs'

const node = element({ type: 'rect', id: 'a', x: 0, y: 0, w: 100, h: 60 })
const target = element({ ...node, id: 'b', x: 200 })
const arrow = element(
  line(
    [
      [50, 30],
      [250, 30],
    ],
    { type: 'arrow', from: 'a', to: 'b' },
  ),
)
const board = project('Demo', [node, target, arrow])
test('edges track both borders when a node moves', () => {
  const e = visible(board.items)[2]
  assert.equal(e.x, 100)
  assert.equal(e.w, 100)
  const moved = visible([node, { ...target, x: 350 }, arrow])[2]
  assert.equal(moved.w, 250)
})
test('copies point to new IDs exclusively', () => {
  const [a, b, c] = copy(board.items, 100, 30)
  assert.equal(a.id, c.from)
  assert.equal(b.id, c.to)
  assert.notEqual(node.id, c.from)
  assert.equal(copy([arrow], 0, 0)[0].from, undefined)
})
test('path editing preserves local coordinates', () => {
  const p = line(
    [
      [30, 20],
      [60, 50],
    ],
    { type: 'pen', width: 1 },
  )
  assert.ok(hit(p, { x: 40, y: 30 }))
  assert.ok(!hit(p, { x: 30, y: 50 }))
  assert.deepEqual(resize(p, { w: 60, h: 90 }).points[1], [60, 90])
})
test('undo leaves remote edits intact', () => {
  const tx = normalize({ set: [{ ...node, text: 'local' }], remove: [] })
  const undo = inverse(board, tx)
  const after = apply(board, tx)
  assert.deepEqual(apply(after, conditional(after, tx, undo)), board)
  const remote = apply(after, { set: [{ ...node, text: 'remote' }], remove: [] })
  assert.deepEqual(apply(remote, conditional(remote, tx, undo)), remote)
})
test('ordered concurrent additions and a pending replay converge', () => {
  const a = { set: [element({ type: 'note' })], remove: [] }
  const b = { set: [element({ type: 'text' })], remove: [] }
  assert.deepEqual(apply(apply(board, a), b), apply(apply(apply(board, a), b), b))
})
test('Excalidraw bound text and a pen stroke', () => {
  const data = JSON.parse(readFileSync('public/examples/skizze.excalidraw', 'utf8'))
  data.elements.push({ type: 'rect', isDeleted: true })
  const parts = excalidraw(data, new Set())
  assert.equal(parts.length, 2)
  assert.equal(parts[0].text, 'Feedback')
  assert.equal(parts[1].type, 'pen')
})
test('sample project is stable when reopened', () => {
  for (const portrait of [false, true]) {
    const b = example(portrait)
    assert.deepEqual(project(b.title, JSON.parse(JSON.stringify(b.items))), b)
  }
})
test('Excalidraw sticky notes retain their paper color, bound text and arrow', () => {
  const warnings = new Set()
  const [note, edge] = excalidraw(
    {
      elements: [
        {
          id: 'todo',
          type: 'stickynote',
          angle: -0.05,
          backgroundColor: '#ffec99',
          width: 134,
          height: 134,
        },
        { id: 't', type: 'text', containerId: 'todo', fontFamily: 5, text: 'Prüfen' },
        {
          id: 'a',
          type: 'arrow',
          points: [
            [10, 10],
            [210, 25],
          ],
          startBinding: { elementId: 'todo' },
        },
      ],
    },
    warnings,
  )
  assert.equal(warnings.size, 0)
  assert.deepEqual(
    [note.type, note.text, note.fill, note.hand, note.angle],
    ['note', 'Prüfen', '#ffec99', true, -0.05],
  )
  assert.equal(edge.from, note.id)
})
test('unknown content, duplicate IDs and external images are refused', () => {
  assert.throws(() => element({ type: 'image', src: 'https://example.com/image.jpg' }))
  assert.throws(() => project('x', [node, node]))
  assert.throws(() => project('x', Array(MAX_ITEMS + 1)))
  assert.throws(() => element({ type: 'script' }))
})
test('invite needs a room and independent key', () => {
  const room = '0'.repeat(32),
    key = 'a'.repeat(32)
  assert.deepEqual(invitation('#join=' + room + '.' + key), { room, key })
  assert.equal(invitation('#join=' + room), null)
  assert.equal(invitation('#join=' + room + '.' + key + 'bad'), null)
})
