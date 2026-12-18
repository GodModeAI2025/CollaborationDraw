import test from 'node:test'
import assert from 'node:assert/strict'
import { invitation, inviteHash, pastedInvite } from '../src/collaboration/invitation.js'
import { receive, frame, MAX_FRAME } from '../src/collaboration/framing.js'
import { Room, colors } from '../src/collaboration/room.js'
import { project, element } from '../src/model/board.js'

const base = { room: 'a'.repeat(32), key: 'b'.repeat(32) }
const auto = { ...base, endpoint: '0'.repeat(64), relayOnly: false }
test('legacy, automatic and relay-only invitations survive encoding and paste', () => {
  for (const join of [base, auto, { ...auto, relayOnly: true }]) {
    const hash = inviteHash(join)
    assert.deepEqual(invitation(hash), join)
    assert.deepEqual(pastedInvite(' https://example.org/path/' + hash + ' '), join)
    assert.deepEqual(invitation(encodeURIComponent(hash)), join)
  }
  for (const s of [
    '#join=',
    '%zz',
    inviteHash(auto).slice(0, -1),
    inviteHash(base) + '~',
    inviteHash(auto) + '?server=example.org',
    inviteHash(base) + '.https://example.org',
  ]) {
    assert.equal(invitation(s), null)
    assert.equal(pastedInvite(s), null)
  }
})

function reader(chunks) {
  return new ReadableStream({
    start(c) {
      for (const chunk of chunks) c.enqueue(chunk)
      c.close()
    },
  }).getReader()
}
test('relay receives complete UTF-8 messages across arbitrary header and payload cuts', async () => {
  const texts = [
    'Äöß 🚲',
    JSON.stringify({ name: 'Tester', text: '回'.repeat(22222) }),
    '{"type":"ping"}',
  ]
  const all = Buffer.concat(texts.map(frame)),
    chunks = []
  for (let i = 0; i < all.length;) {
    const n = i < 24 ? 1 : 131
    chunks.push(all.subarray(i, i + n))
    i += n
  }
  for (const frames of [[all], chunks]) {
    const results = []
    let partial = 0
    await receive(
      reader(frames),
      (x) => results.push(x),
      () => partial++,
    )
    assert.equal(partial > 0, frames.length > 1)
    assert.deepEqual(results, texts)
  }
})
test('invalid, oversized or truncated frames never produce partial changes', async () => {
  const over = new Uint8Array(4)
  new DataView(over.buffer).setUint32(0, MAX_FRAME + 1)
  for (const bad of [
    over,
    new Uint8Array(4),
    frame('hi').slice(0, 1),
    frame('abc').slice(0, -1),
    Uint8Array.of(0, 0, 0, 1, 255),
  ]) {
    let delivered = false
    await assert.rejects(
      receive(reader([bad]), () => {
        delivered = true
      }),
    )
    assert.equal(delivered, false)
  }
  assert.throws(() => frame('a'.repeat(MAX_FRAME + 1)), /groß/)
})
class Channel {
  open = true
  sent = []
  handlers = {}
  on(t, f) {
    ;(this.handlers[t] ??= []).push(f)
  }
  emit(t, msg) {
    for (const f of this.handlers[t] ?? []) f(msg)
  }
  send(s) {
    this.sent.push(JSON.parse(s))
  }
  receive(msg) {
    this.emit('data', JSON.stringify(msg))
  }
  close() {
    if (this.open) {
      this.open = false
      this.emit('close')
    }
  }
}
function host() {
  let board = project('Demo', [element({ id: 's', type: 'text', text: 'Test' })], true)
  const r = new Room({
    get: () => board,
    set: (b) => {
      board = b
    },
    status() {},
    warn() {},
    cursor() {},
  })
  r.me = { id: 'host', name: 'Alex', color: colors[0] }
  r.key = base.key
  r.state = 'ready'
  r.users = [r.me]
  return r
}
function guest(r, name = 'Gast', key = base.key) {
  const c = new Channel()
  r.accept(c)
  c.receive({ type: 'hello', key, name })
  return c
}
test('invalid keys receive no data and eight seats include the host', () => {
  const r = host()
  try {
    const wrong = guest(r, 'Mira', 'wrong')
    assert.deepEqual(wrong.sent, [{ type: 'denied', reason: 'key' }])
    wrong.receive({ type: 'hello', key: base.key })
    assert.equal(r.users.length, 1)
    const group = Array.from({ length: 7 }, (_, i) => guest(r, 'Gast ' + i))
    assert.equal(r.users.length, 8)
    assert.equal(new Set(r.users.map((u) => u.color)).size, 8)
    assert.equal(group.at(-1).sent[0].users.length, 8)
    assert.equal(group[0].sent[0].board.sketch, true)
    assert.deepEqual(guest(r).sent, [{ type: 'denied', reason: 'full' }])
    group[3].close()
    assert.equal(r.users.length, 7)
    assert.equal(guest(r).sent[0].type, 'welcome')
  } finally {
    r.stop()
  }
})
test('host confirms edits by connection identity and isolates invalid messages', () => {
  const r = host()
  try {
    const a = guest(r, 'A'),
      b = guest(r, 'B')
    const me = a.sent[0].me
    a.receive({
      type: 'edit',
      id: 'host',
      seq: 1,
      tx: { set: [], remove: [], sketch: false, title: 'Neu' },
    })
    assert.equal(r.events.get().sketch, false)
    assert.equal(b.sent.at(-1).id, me.id)
    assert.deepEqual(a.sent.at(-1), b.sent.at(-1))
    a.receive({ type: 'cursor', id: 'host', x: 3, y: 9 })
    assert.equal(b.sent.at(-1).id, me.id)
    const n = b.sent.length
    a.receive({ type: 'cursor', x: 3e7, y: 9 })
    assert.equal(b.sent.length, n)
    a.receive({ type: 'edit', tx: { set: [{ type: 'unknown' }], remove: [] } })
    assert.equal(a.open, false)
    assert.equal(r.users.length, 2)
    assert.equal(b.open, true)
    assert.equal(r.events.get().title, 'Neu')
  } finally {
    r.stop()
  }
})

for (const route of ['direct', 'relay']) {
  test(route + ' remains live while receiving fragments and times out on real silence', (t) => {
    t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] })
    const server = host()
    const client = host()
    const tx = new Channel(),
      rx = new Channel()
    tx.route = rx.route = route
    if (route === 'direct') rx.dataChannel = new EventTarget()
    client.join = auto
    client.usingRelay = route === 'relay'
    try {
      server.accept(tx)
      client.wireGuest(rx, client.attempt)
      tx.receive(rx.sent.shift())
      const welcome = tx.sent.shift()
      assert.equal(welcome.type, 'welcome')
      const fragment = () => {
        // Only one direction is busy. The receiver can still send keepalives.
        if (route === 'direct') rx.dataChannel.dispatchEvent(new Event('message'))
        else rx.emit('progress')
        t.mock.timers.tick(3500)
        for (const m of rx.sent.splice(0)) tx.receive(m)
        assert.ok(tx.open && rx.open, 'An active transfer must keep both peers connected')
      }
      for (let i = 0; i < 17; i++) fragment()
      assert.equal(client.online, false)
      rx.receive(welcome)
      assert.equal(client.online, true)
      assert.deepEqual(client.events.get(), server.events.get())
      for (let i = 0; i < 8; i++) fragment()
      for (let i = 0; i < 6; i++) t.mock.timers.tick(3500)
      assert.equal(server.users.length, 1)
      assert.equal(client.state, 'error')
      assert.equal(rx.open, false)
    } finally {
      client.stop()
      server.stop()
    }
  })
}

function participant(r, ticket) {
  const c = new Channel()
  r.accept(c)
  c.receive({ type: 'hello', key: base.key, name: 'Gast', canvas: 2, ticket })
  return c
}
const packets = (c, action) => c.sent.filter((m) => m.type === 'workshop' && m.action === action)

test('a late guest gets the paused clock while an older client still edits version one', () => {
  const r = host()
  try {
    const old = guest(r)
    const a = participant(r)
    assert.equal(a.sent[0].canvas, 2)
    r.workshop.command('start', { ms: 120000 })
    const round = packets(a, 'clock').at(-1).round
    a.receive({ type: 'workshop', action: 'end' })
    assert.equal(r.workshop.clock.running, true)
    r.workshop.command('pause')
    const b = participant(r)
    const paused = packets(b, 'clock').at(-1)
    assert.equal(paused.running, false)
    assert.equal(paused.round, round)
    assert.ok(paused.ms > 119000 && paused.ms <= 120000)
    assert.equal(packets(old, 'clock').length, 0)
    old.receive({ type: 'edit', tx: { set: [], remove: [], title: 'Weiter' } })
    assert.equal(r.events.get().title, 'Weiter')
    assert.equal(r.workshop.command('start', { ms: Infinity }), false)
  } finally {
    r.stop()
  }
})
test('votes stay bound to the approved seat after retry, never to the chosen display name', () => {
  const r = host()
  try {
    const a = participant(r)
    const { ticket } = a.sent[0]
    assert.ok(ticket)
    const before = r.events.get()
    r.workshop.command('open', { targets: ['s'], budget: 2 })
    const { round } = packets(a, 'poll').at(-1)
    const vote = { type: 'workshop', action: 'vote', round, target: 's', nonce: 'point1' }
    a.receive({ ...vote, target: 'missing' })
    a.receive(vote)
    a.receive(vote)
    assert.equal(packets(a, 'poll').at(-1).left, 1)
    a.close()
    const b = participant(r, ticket)
    assert.equal(packets(b, 'poll').at(-1).left, 1)
    const other = participant(r)
    assert.equal(packets(other, 'poll').at(-1).eligible, false)
    assert.ok(!JSON.stringify(other.sent).includes(ticket))
    other.receive({ ...vote, nonce: 'point2', ticket })
    b.receive({ ...vote, nonce: 'point2' })
    b.receive({ ...vote, nonce: 'point3' })
    assert.equal(packets(b, 'poll').at(-1).left, 0)
    r.workshop.command('close')
    assert.equal(packets(other, 'poll').at(-1).targets[0].votes, 2)
    assert.deepEqual(r.events.get(), before)
  } finally {
    r.stop()
  }
})
test('camera and laser packets use validated coordinates and the actual sender', () => {
  const r = host()
  try {
    const a = participant(r),
      b = participant(r)
    assert.ok(r.workshop, 'Workshop channel available')
    const view = { x: 22, y: 7, w: 1500, h: 700 }
    r.workshop.command('view', view)
    assert.deepEqual(packets(b, 'view').at(-1).area, view)
    a.receive({ type: 'workshop', action: 'view', id: 'host', area: null })
    a.receive({ type: 'workshop', action: 'laser', x: 1e9, y: 2 })
    a.receive({ type: 'workshop', action: 'laser', x: 4, y: 3, id: 'host' })
    assert.deepEqual(packets(b, 'view').at(-1).area, view)
    assert.equal(packets(b, 'laser').length, 1)
    assert.equal(packets(b, 'laser')[0].id, a.sent[0].me.id)
    assert.equal(r.events.get().items.length, 1)
    r.workshop.command('hide')
    assert.equal(packets(b, 'view').at(-1).area, null)
  } finally {
    r.stop()
  }
})

test('an older peer can keep drawing but cannot silently flatten a structured board', () => {
  const r = host()
  try {
    const fresh = participant(r)
    const old = guest(r)
    const tx = {
      set: [],
      remove: [],
      put: [{ kind: 'layer', id: 'l', name: 'Neue Ebene', order: 1 }],
    }
    fresh.receive({ type: 'edit', tx, seq: 7 })
    assert.equal(fresh.sent.at(-1).type, 'reject')
    assert.equal(r.events.get().version, 1)
    old.close()
    fresh.receive({ type: 'edit', tx, seq: 8 })
    assert.equal(r.events.get().version, 2)
    assert.deepEqual(guest(r).sent[0], { type: 'denied', reason: 'version' })
    assert.equal(participant(r).sent[0].board.records[0].id, 'l')
  } finally {
    r.stop()
  }
})
test('chat is transient, bound to the connection and bounded independently of the drawing', () => {
  const r = host()
  try {
    const a = participant(r),
      b = participant(r)
    const before = r.events.get()
    for (const text of ['', 'z'.repeat(601), 'Hallo <i>Team</i>'])
      a.receive({ type: 'workshop', action: 'chat', name: 'Host', text })
    assert.equal(packets(b, 'chat').length, 1)
    assert.equal(packets(b, 'chat')[0].name, 'Gast')
    assert.equal(packets(b, 'chat')[0].text, 'Hallo <i>Team</i>')
    assert.deepEqual(r.events.get(), before)
  } finally {
    r.stop()
  }
  assert.deepEqual(r.workshop.messages, [])
})

test('a concurrent guest edit to the same item cannot silently revert a newer change', () => {
  const r = host()
  try {
    const c = participant(r)
    const base = c.sent[0].revision
    const old = r.events.get().items[0]
    r.edit({ set: [{ ...old, text: 'Neu' }], remove: [] })
    c.receive({ type: 'edit', base, seq: 4, tx: { set: [{ ...old, x: 13 }], remove: [] } })
    assert.equal(c.sent.at(-1).type, 'reject')
    assert.equal(c.sent.at(-1).reason, 'conflict')
    c.receive({
      type: 'edit',
      base,
      seq: 5,
      tx: { set: [{ ...old, id: 'unrelated' }], remove: [] },
    })
    assert.equal(c.sent.at(-1).type, 'edit')
  } finally {
    r.stop()
  }
})

test('tree-aware peers cannot flatten topics when a previous branch build is present', () => {
  const r = host()
  try {
    const c = participant(r)
    const board = project('Demo', [{ id: 'a', type: 'text', topic: { order: 0 } }])
    assert.equal(r.compatible(board), false)
    c.close()
    assert.equal(r.compatible(board), true)
    r.events.set(board)
    assert.deepEqual(participant(r).sent[0], { type: 'denied', reason: 'version' })
    const fresh = new Channel()
    r.accept(fresh)
    fresh.receive({ type: 'hello', key: base.key, name: 'Gast', canvas: 2, model: 3 })
    assert.equal(fresh.sent[0].board.items[0].topic.order, 0)
  } finally {
    r.stop()
  }
})
test('the host rejects a delayed guest layout whose fixed root gained a branch', () => {
  const r = host()
  try {
    const c = new Channel()
    r.accept(c)
    c.receive({ type: 'hello', key: base.key, name: 'Gast', canvas: 2, model: 3 })
    const baseRevision = c.sent[0].revision
    const root = { type: 'rect', id: 'a', topic: { order: 0 } }
    const moved = { type: 'rect', id: 'b', topic: { parent: 'a', link: 'ab', order: 0 } }
    const ab = {
      id: 'ab',
      type: 'line',
      points: [
        [0, 0],
        [2, 2],
      ],
      from: 'a',
      to: 'b',
    }
    const other = { ...moved, id: 'c', topic: { parent: 'a', link: 'ac', order: 1 } }
    const ac = { ...ab, id: 'ac', to: 'c' }
    r.events.set(project('Map', [root, moved, ab, other, ac]))
    r.edit({ set: [other, ac], remove: [] })
    c.receive({
      type: 'edit',
      base: baseRevision,
      seq: 7,
      tx: { set: [{ ...moved, x: 904 }], remove: [], watch: ['a', 'b'] },
    })
    assert.equal(c.sent.at(-1).reason, 'conflict')
    assert.equal(r.events.get().items[1].x, 0)
  } finally {
    r.stop()
  }
})

test('a guest can retract a newly inserted locked background but cannot delete another participant’s pinned page', () => {
  const r = host()
  const modern = () => {
    const c = new Channel()
    r.accept(c)
    c.receive({ type: 'hello', key: base.key, name: 'Gast', canvas: 2, model: 5 })
    return c
  }
  try {
    const a = modern(),
      b = modern()
    const page = {
      id: 'lockedImage',
      type: 'image',
      src: 'data:image/png;base64,QQ==',
      lock: 'position',
    }
    a.receive({ type: 'edit', seq: 1, tx: { set: [page], remove: [] } })
    assert.ok(r.events.get().items.some((e) => e.id === page.id))
    const retract = { set: [], remove: [page.id], retract: [page.id] }
    b.receive({ type: 'edit', seq: 1, tx: retract })
    assert.equal(b.sent.at(-1).type, 'reject')
    a.receive({ type: 'edit', seq: 2, tx: { set: [], remove: [page.id] } })
    assert.equal(a.sent.at(-1).type, 'reject')
    a.receive({ type: 'edit', seq: 3, tx: retract })
    assert.equal(a.sent.at(-1).type, 'edit')
    assert.equal(r.events.get().items.length, 1)
  } finally {
    r.stop()
  }
})
