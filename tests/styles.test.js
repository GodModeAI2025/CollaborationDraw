import test from 'node:test'
import assert from 'node:assert/strict'
import { element, line, project, visible, hit } from '../src/model/board.js'
import { apply, normalize, inverse, conditional } from '../src/model/changes.js'
import { restyle, modeFor, modeOf, textBox, hasFill } from '../src/model/style.js'
import { samples, midPoint, labelBox } from '../src/model/path.js'

const a = element({ type: 'rect', id: 'a', text: 'Farbe' }),
  b = element({ type: 'note', id: 'b', x: 200 })
const c = element({ type: 'ellipse', id: 'c' }),
  d = element({ type: 'text', id: 'd', hand: true })
const board = project('Demo', [a, b, c, d])
const pen = element(
  line(
    [
      [0, 0],
      [10, 10],
    ],
    { type: 'pen' },
  ),
)
test('style state distinguishes mixed, empty, text and illustration-only selections', () => {
  assert.equal(modeFor([a, b, c], pen), false)
  assert.equal(modeFor([a, d], pen), 'mixed')
  assert.equal(modeFor([d], pen), true)
  assert.equal(modeFor([{ type: 'illustration' }], pen), false)
  assert.equal(modeFor([], { rough: true }), true)
  assert.equal(modeOf({ ...a, rough: true }), 'mixed')
})
test('restyling applies only to relevant properties and keeps text readable', () => {
  const values = { ink: '#2271bb', stroke: '#2271bb', dash: true, width: 7, size: 32, fill: '#fff' }
  assert.equal(restyle(pen, values).size, pen.size)
  assert.equal(restyle(pen, values).fill, pen.fill)
  assert.equal(restyle(pen, values).stroke, values.stroke)
  assert.equal(restyle(b, values).stroke, b.stroke)
  assert.equal(restyle(b, values).ink, values.ink)
  assert.equal(restyle(d, values).w, (d.w * 32) / d.size)
  assert.equal(restyle(d, values).h, (d.h * 32) / d.size)
  assert.equal(restyle(d, values).dash, false)
  assert.equal(hasFill({ ...pen, type: 'line' }), false)
  assert.equal(
    hasFill({
      ...pen,
      type: 'line',
      points: [
        [0, 0],
        [30, 90],
        [80, 40],
      ],
    }),
    true,
  )
  assert.ok(textBox('A\nB', 22).h > textBox('A', 22).h)
})
test('undo restores the board default and exact stack order even for nonadjacent items', () => {
  const tx = normalize({
    set: [{ ...b, rough: true, hand: true }],
    remove: ['a', 'c'],
    sketch: true,
    title: 'Neuer Titel',
  })
  const result = apply(board, tx)
  assert.equal(result.sketch, true)
  const undo = normalize(conditional(result, tx, inverse(board, tx)))
  const original = apply(result, undo)
  assert.deepEqual(original, board)
  assert.deepEqual(
    apply(original, normalize(conditional(original, undo, inverse(result, undo)))),
    result,
  )
  const external = apply(result, {
    set: [{ ...b, text: 'Anderer Gast' }],
    remove: [],
    title: 'Remote',
  })
  const restored = apply(external, normalize(conditional(external, tx, inverse(board, tx))))
  assert.equal(restored.title, 'Remote')
  assert.equal(restored.items[1].text, 'Anderer Gast')
  assert.equal(restored.sketch, false)
  assert.deepEqual(
    restored.items.map((e) => e.id),
    ['a', 'b', 'c', 'd'],
  )
})
test('picking follows the rendered cubic curve and its label, including outside path bounds', () => {
  const curve = element(
    line(
      [
        [10, 10],
        [10, 110],
        [110, 110],
        [110, 10],
      ],
      { type: 'arrow', curve: true },
    ),
  )
  assert.deepEqual(midPoint(samples(curve)).map(Math.round), [50, 75])
  assert.ok(hit(curve, { x: 60, y: 85 }, 2))
  assert.ok(!hit(curve, { x: 60, y: 110 }, 2))
  const edge = { ...curve, text: 'Lange Kante' }
  const box = labelBox(edge)
  assert.ok(hit(edge, { x: box.x + edge.x + 2, y: box.y + edge.y + 5 }, 2))
  assert.deepEqual(visible([edge])[0], edge)
})
