import test from 'node:test'
import assert from 'node:assert/strict'
import * as board from '../src/model/board.js'
import { normalize, apply, inverse, conditional } from '../src/model/changes.js'
import { parseFile, mergeFiles } from '../src/importers/index.js'

const a = { id: 'a', type: 'rect', text: 'Entwurf', x: 10, w: 100, y: 12, h: 40 }
const b = { ...a, id: 'b', text: 'Umsetzung', x: 225, y: 42 }
const e = {
  id: 'ab',
  type: 'arrow',
  from: 'a',
  to: 'b',
  points: [
    [0, 0],
    [215, 30],
  ],
}
const base = board.project('Plan', [a, b, e])
const section = {
  kind: 'section',
  id: 's',
  name: 'Start',
  order: 0,
  members: ['a', 'b', 'ab'],
  home: true,
}
const thread = {
  kind: 'thread',
  id: 'c',
  target: 'a',
  x: 20,
  y: 10,
  name: 'Kim',
  text: 'Klärung',
  mention: 'z',
}
const reply = { kind: 'reply', id: 'r', parent: 'c', name: 'Tom', text: 'Ja!' }
const layer = { kind: 'layer', id: 'l', order: 1, name: 'Details' }
const full = () =>
  board.project('Plan', [{ ...a, group: 'grp', layer: 'l' }, { ...b, group: 'grp' }, e], false, [
    section,
    thread,
    reply,
    layer,
  ])
test('imported Excalidraw frames create movable sections around their contents', () => {
  const src = {
    type: 'excalidraw',
    elements: [
      { id: 'fr', type: 'frame', name: 'Phase 1' },
      { id: 'a', type: 'rectangle', groupIds: ['group'], frameId: 'fr' },
      { id: 'b', type: 'diamond', groupIds: ['group'], frameId: 'fr' },
    ],
  }
  const data = parseFile(JSON.stringify(src), 'Board.excalidraw').board
  assert.equal(data.version, 2)
  assert.equal(data.records[0].name, 'Phase 1')
  assert.equal(data.records[0].members.length, 3)
  assert.ok(data.items[1].group && data.items[1].group === data.items[2].group)
})

test('plain projects stay readable while structural data survives a native round trip', () => {
  assert.equal(base.version, 1)
  assert.equal(full().version, 2)
  const copy = parseFile(JSON.stringify(full()), 'Plan.cdraw').board
  assert.equal(copy.items[0].group, 'grp')
  assert.equal(copy.items[0].layer, 'l')
  assert.deepEqual(copy, full())
  assert.equal(copy.records.find((r) => r.id === 'c').mention, 'z')
  assert.throws(() => board.project('bad', [a], false, [thread, thread]))
  assert.throws(() => board.project('bad', [a], false, [{ id: 'foo', kind: 'code' }]))
  assert.throws(() => board.project('bad', [a], false, [reply]))
})
test('section creation is a single undo step; unrelated discussion changes survive', () => {
  const tx = normalize({ set: [], remove: [], put: [section] })
  const edited = apply(base, tx)
  assert.equal(edited.version, 2)
  const back = inverse(base, tx)
  assert.deepEqual(apply(edited, back), base)
  const remote = apply(edited, normalize({ set: [], remove: [], put: [thread, reply] }))
  const after = apply(remote, conditional(remote, tx, back))
  assert.deepEqual(
    after.records.map((r) => r.id),
    ['c', 'r'],
  )
  assert.deepEqual(apply(after, { set: [], remove: ['a', 'ab'] }).records, after.records)
  const newer = apply(
    edited,
    normalize({ set: [], remove: [], put: [{ ...section, name: 'Geändert' }] }),
  )
  assert.deepEqual(apply(newer, conditional(newer, tx, back)), newer)
})
test('merging the same graph twice rewrites section, layer, group, reply and edge references', async () => {
  const file = new File([JSON.stringify(full())], 'Plan.cdraw')
  const { added, records } = await mergeFiles([file, file], board.project(''))
  assert.equal(records?.length, 8)
  const result = board.project('result', added, false, records)
  assert.equal(result.version, 2)
  const ids = new Set()
  for (let n = 0; n < 6; n += 3) {
    const [x, y, edge] = added.slice(n, n + 3)
    assert.equal(edge.from, x.id)
    assert.equal(edge.to, y.id)
    assert.equal(x.group, y.group)
    assert.ok(!ids.has(x.group) && x.group !== 'grp')
    ids.add(x.group)
    assert.equal(records.find((r) => r.id === x.layer).name, 'Details')
    const discussion = records.find((r) => r.target === x.id)
    assert.equal(records.find((r) => r.parent === discussion.id).text, 'Ja!')
    assert.deepEqual(records.find((r) => r.members?.includes(x.id)).members, [x.id, y.id, edge.id])
  }
})
test('locks also apply to remote transactions and indirect changes of bound connectors', () => {
  const pinned = board.project('Test', [{ ...a, lock: 'position' }])
  assert.throws(() => apply(pinned, { set: [{ ...a, x: 44 }], remove: [] }), /gesperrt/)
  assert.throws(() => apply(pinned, { set: [], remove: ['a'] }), /gesperrt/)
  assert.equal(
    apply(pinned, { set: [{ ...pinned.items[0], text: 'Neu' }], remove: [] }).items[0].text,
    'Neu',
  )
  const locked = board.project('Test', [{ ...a, lock: 'all' }])
  assert.throws(() => apply(locked, { set: [{ ...a, text: 'Neu' }], remove: [] }), /gesperrt/)
  const free = apply(locked, { set: [a], remove: [] })
  assert.equal(free.version, 1)
  const edge = board.project('Test', [a, b, { ...e, lock: 'position' }])
  assert.throws(() => apply(edge, { set: [{ ...a, x: 55 }], remove: [] }), /gesperrt/)
})
test('group alignment moves a group as one block and distributes the gaps', () => {
  assert.ok(board.aligned, 'Alignment command available')
  const items = board.project('Test', [
    { ...a, group: 'g' },
    { ...b, group: 'g' },
    { ...a, id: 'd', x: 430, y: 132 },
    { ...b, id: 'f', x: 600, y: 222 },
  ]).items
  const top = board.aligned(items, 'top')
  assert.deepEqual(
    top.map((o) => o.y),
    [12, 42, 12, 12],
  )
  const horizontal = board.aligned(items, 'spaceX')
  assert.deepEqual(
    horizontal.map((o) => o.x),
    [10, 225, 412.5, 600],
  )
})

test('the original insertion of a locked image can be undone and redone without unlocking any other object', () => {
  const page = {
    id: 'lockedImage',
    type: 'image',
    src: 'data:image/png;base64,QQ==',
    lock: 'position',
  }
  const before = board.project('Demo', [{ ...a, lock: 'all' }])
  const add = normalize({ set: [page], remove: [] })
  const after = apply(before, add)
  assert.throws(() => apply(after, normalize({ set: [], remove: [page.id] })))
  const undo = normalize(conditional(after, add, inverse(before, add)))
  assert.deepEqual(apply(after, undo), before)
  assert.deepEqual(apply(before, inverse(after, undo)), after)
})
