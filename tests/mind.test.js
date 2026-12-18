import test from 'node:test'
import assert from 'node:assert/strict'
import { project, copyGraph, visible } from '../src/model/board.js'
import { parseFile, readDrawing } from '../src/importers/index.js'
import { zipSync, strToU8 } from 'fflate'
const outline = 'Fest\n  Ort\n    Park\n    Garten\n  Musik\n    Bühne'
const tree = () => parseFile(outline, 'Gliederung.txt').board
test('an indented outline preserves the tree through a copy and a partial selection', () => {
  const board = tree()
  assert.equal(board.version, 2)
  const topics = board.items.filter((e) => e.topic)
  const titles = topics.map((e) => e.text)
  assert.deepEqual(titles, ['Fest', 'Ort', 'Park', 'Garten', 'Musik', 'Bühne'])
  assert.equal(topics[2].topic.parent, topics[1].id)
  assert.equal(topics[3].topic.order, 1)
  const { items } = copyGraph(board.items, [], 120, 70)
  const reloaded = project('Kopie', items)
  const ids = new Set(items.map((e) => e.id))
  for (const e of reloaded.items.filter((e) => e.topic?.parent)) {
    assert.ok(ids.has(e.topic.link) && ids.has(e.topic.parent))
    assert.ok(!board.items.some((a) => a.id === e.topic.parent))
  }
  assert.ok(!copyGraph([topics[2]]).items[0].topic.parent)
})
test('cycles, bad links and indentation jumps do not make a half tree', () => {
  const a = { id: 'a', type: 'rect', topic: { parent: 'b', link: 'ab', order: 0 } }
  const b = { id: 'b', type: 'rect', topic: { parent: 'a', link: 'ab', order: 0 } }
  const ab = {
    id: 'ab',
    type: 'line',
    points: [
      [0, 0],
      [10, 10],
    ],
    from: 'a',
    to: 'b',
  }
  assert.throws(() => project('Zyklus', [a, b, ab]))
  assert.throws(() => project('Falsch', [a, { ...b, topic: { order: 0 } }]))
  assert.throws(() => parseFile('A\n  B\n       C', 'Plan.txt'))
  assert.throws(() => parseFile('A\n' + '  Kind\n'.repeat(1600), 'Plan.txt'))
})
test('XMind JSON and RTF outlines become individually editable topics', async () => {
  const rows = [
    {
      rootTopic: { title: 'Fest', children: { attached: [{ title: 'Musik' }, { title: 'Ort' }] } },
    },
  ]
  const zip = zipSync({ 'content.json': strToU8(JSON.stringify(rows)) })
  const x = (await readDrawing(new File([zip], 'Test.xmind'))).board
  assert.deepEqual(
    x.items.filter((e) => e.topic).map((e) => e.text),
    ['Fest', 'Musik', 'Ort'],
  )
  assert.equal(x.items.filter((e) => e.from && e.to).length, 2)
  const rtf = String.raw`{\rtf1\ansi\outlinelevel0 Fest\par\outlinelevel1 B\u252?hne\par}`
  const r = parseFile(rtf, 'Plan.rtf').board
  assert.deepEqual(
    r.items.filter((e) => e.topic).map((e) => e.text),
    ['Fest', 'Bühne'],
  )
  assert.equal(visible(r.items).filter((e) => e.from && e.to).length, 1)
  await assert.rejects(readDrawing(new File([zip.slice(0, 40)], 'broken.xmind')))
})

test('layout moves just the chosen branch, avoids a pinned obstacle and respects cross links', async () => {
  const board = tree(),
    issues = board.items.filter((e) => e.topic)
  const { layout, outlineRows, geometry } = await import('../src/model/tree.js')
  const view = outlineRows(board.items)
  assert.deepEqual(
    view.map((v) => v.depth),
    [0, 1, 2, 2, 1, 2],
  )
  assert.deepEqual(
    outlineRows(board.items, issues[1].id, new Set([issues[1].id])).map((n) => n.item.text),
    ['Ort'],
  )
  const work = geometry(board.items, issues[1].id)
  assert.deepEqual(
    work.nodes.map((e) => e.id),
    issues.slice(1, 4).map((e) => e.id),
  )
  assert.ok(!JSON.stringify(work).includes('Park'))
  for (const kind of ['org', 'list', 'radial']) {
    const next = layout(work, kind)
    assert.equal(next.length, 3)
    assert.deepEqual(next, layout(work, kind))
    const pin = { ...work.nodes[1], ...next[1], id: 'barrier' }
    const fixed = layout({ ...work, obstacles: [pin] }, kind)
    assert.notDeepEqual(next[1], fixed[1])
  }
})
test('converting a graph requires an explicit root and keeps unrelated cross links out', async () => {
  const { suggest, detachBroken } = await import('../src/model/tree.js')
  const items = [
    { id: 'a', type: 'rect' },
    { id: 'b', type: 'note' },
    { id: 'c', type: 'ellipse' },
    ...['ab', 'bc', 'ca'].map((id) => ({
      id,
      type: 'line',
      points: [
        [0, 0],
        [1, 1],
      ],
      from: id[0],
      to: id[1],
    })),
  ]
  const changes = suggest(items, 'a')
  assert.equal(changes.length, 3)
  assert.equal(changes[1].topic.parent, 'a')
  assert.equal(changes[2].topic.parent, 'a')
  const board = project('Fest', [...items.slice(3), ...changes])
  assert.equal(board.items.find((e) => e.id === 'bc').to, 'c')
  const keep = detachBroken(board.items, [], ['ab'])
  assert.equal(keep.length, 1)
  assert.equal(keep[0].id, 'b')
  assert.equal(keep[0].topic.parent, undefined)
})
