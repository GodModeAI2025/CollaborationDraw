import test from 'node:test'
import assert from 'node:assert/strict'
import {
  element,
  line,
  center,
  visible,
  pathPoints,
  editPoint,
  rotate,
  visualBounds,
  edgeLabel,
  resizeBox,
  hit,
  project,
  MAX_BYTES,
} from '../src/model/board.js'
import { embeddedPng } from '../src/importers/images.js'
import { deflateSync } from 'node:zlib'
const a = element({ type: 'rect', id: 'a', x: 0, y: 0, w: 100, h: 60 })
const b = element({ ...a, id: 'b', x: 300 })
const arrow = element(
  line(
    [
      [50, 30],
      [350, 30],
    ],
    { type: 'arrow', from: 'a', to: 'b' },
  ),
)
test('visible grips and rebinding start from the displayed endpoints', () => {
  const edge = visible([a, b, arrow])[2]
  assert.deepEqual(pathPoints(edge), [
    { x: 100, y: 30 },
    { x: 300, y: 30 },
  ])
  const free = editPoint(edge, 0, { x: 300, y: 230 })
  assert.equal(free.from, undefined)
  assert.equal(free.to, b.id)
  assert.equal(free.h, 200)
  const back = editPoint(free, 0, { x: 50, y: 30 }, a.id)
  assert.deepEqual(visible([a, b, back])[2], edge)
})
test('fit and image export include labels on short or vertical arrows', () => {
  const e = element(
    line(
      [
        [0, 0],
        [0, 20],
      ],
      { type: 'arrow', text: 'Mehr als fünfzig Zeichen und ein langer Titel im Projekt', size: 32 },
    ),
  )
  const area = visualBounds([e])
  assert.equal(area.w, 300)
  assert.equal(area.x, -150)
  assert.equal(edgeLabel(e).h, 32 * 1.44)
  const rotated = { ...e, angle: Math.PI / 2 }
  assert.equal(Math.round(visualBounds([rotated]).h), 300)
  assert.ok(hit(rotated, { x: 0, y: 100 }))
})
test('resizing a rotated object preserves the opposite world corner', () => {
  for (const angle of [0, Math.PI / 4, Math.PI / 2, -0.12]) {
    const anchor = { x: 100, y: 115 }
    const q = rotate({ x: 280, y: 170 }, anchor, angle)
    const box = resizeBox(anchor, q, angle)
    assert.ok(Math.abs(box.w - 180) < 1e-6 && Math.abs(box.h - 55) < 1e-6)
    const origin = rotate(box, center(box), angle)
    assert.ok(Math.hypot(origin.x - anchor.x, origin.y - anchor.y) < 1e-6)
  }
})
test('malformed PNG and oversized embedded diagrams are rejected', () => {
  assert.throws(() => embeddedPng(Uint8Array.of(0, 1, 2)), /PNG/)
  const header = Buffer.from('89504e470d0a1a0a', 'hex')
  assert.throws(() => embeddedPng(Buffer.concat([header, Buffer.alloc(12, 255)])), /Unvollständig/)
  const oversized = deflateSync(Buffer.alloc(MAX_BYTES + 1, 65))
  const body = Buffer.concat([Buffer.from('mxGraphModel\0\0'), oversized])
  const length = Buffer.alloc(4)
  length.writeUInt32BE(body.length)
  assert.throws(
    () => embeddedPng(Buffer.concat([header, length, Buffer.from('zTXt'), body, Buffer.alloc(4)])),
    /groß/,
  )
})
test('UTF-8 byte limit holds independently of item count', () => {
  const values = Array.from({ length: 390 }, (_, id) => ({
    type: 'text',
    id: 'o' + id,
    text: '緑'.repeat(8000),
  }))
  assert.throws(() => project('Daten', values), /zu groß/)
})
