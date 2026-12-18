import { uid } from '../model/board.js'

// Only the host keeps individual ballots. Each guest receives totals and their
// remaining budget, never another person's return ticket.
const point = (p) => [p?.x, p?.y].every((n) => Number.isFinite(n) && Math.abs(n) <= 2e6)
const area = (p) => point(p) && [p.w, p.h].every((n) => Number.isFinite(n) && n > 0 && n <= 2e6)
const nonce = (s) => typeof s === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(s)
const validTime = (n) => Number.isFinite(n) && n >= 0 && n <= 86400000
const packet = (action, data) => ({ ...data, type: 'workshop', action })

export class Workshop {
  constructor(room, send) {
    this.room = room
    this.send = send
    this.reset()
  }
  reset() {
    this.seats = new Map()
    this.clock = null
    this.view = null
    this.poll = null
    this.ballot = null
    this.hostCapable = false
    this.revision = 0
    this.lastBeam = new Map()
    this.messages = []
  }
  get available() {
    return this.room.online && (!this.room.guest || this.hostCapable)
  }
  get host() {
    return this.room.online && !this.room.guest
  }
  get remaining() {
    if (!this.clock) return 0
    const elapsed = this.clock.running ? performance.now() - this.clock.at : 0
    return Math.max(0, Math.ceil(this.clock.ms - elapsed))
  }
  add(c, previous) {
    const reuse = this.ballot?.seats.has(previous) && ![...this.seats.values()].includes(previous)
    const ticket = reuse ? previous : uid()
    this.seats.set(c, ticket)
    return ticket
  }
  remove(c) {
    this.lastBeam.delete(c)
    this.seats.delete(c)
  }
  notify(action, data) {
    this.room.events.workshop?.(action, data)
  }
  emit(action, data, except) {
    const m = packet(action, data)
    for (const c of this.seats.keys()) if (c !== except) this.send(c, m)
  }
  clockPacket() {
    const { round, running } = this.clock
    const ms = this.remaining
    return packet('clock', { round, ms, running: running && ms > 0, revision: ++this.revision })
  }
  pollPacket(ticket) {
    const { round, budget, totals, seats, open } = this.ballot
    const votes = seats.get(ticket)
    return packet('poll', {
      round,
      budget,
      open,
      eligible: !!votes,
      left: votes ? budget - votes.size : 0,
      targets: [...totals].map(([id, votes]) => ({ id, votes })),
    })
  }
  sync(c) {
    if (!this.seats.has(c)) return
    if (this.clock) this.send(c, this.clockPacket())
    if (this.view) this.send(c, packet('view', { area: this.view }))
    if (this.ballot) this.send(c, this.pollPacket(this.seats.get(c)))
  }
  sharePoll() {
    this.poll = this.pollPacket('host')
    for (const [c, seat] of this.seats) this.send(c, this.pollPacket(seat))
    this.notify('poll', this.poll)
  }
  command(action, data = {}) {
    if (!this.available) return false
    if (this.room.guest) {
      if (!['vote', 'laser', 'sync', 'chat'].includes(action)) return false
      this.send(this.room.host, packet(action, data))
      return true
    }
    return this.handle(null, packet(action, data))
  }
  handle(c, m) {
    if (!this.host || (c && !this.seats.has(c))) return false
    const host = !c
    const action = m.action
    if (action === 'chat') {
      const user = host ? this.room.me : this.room.connections.get(c)
      if (typeof m.text !== 'string' || !m.text.trim() || m.text.length > 600) return false
      const message = { key: uid(), id: user.id, name: user.name, text: m.text.trim() }
      this.emit('chat', message)
      this.addMessage(message)
      return true
    }
    if (action === 'sync' && c) {
      this.sync(c)
      return true
    }
    if (action === 'laser') {
      const now = performance.now()
      if (!point(m) || now - (this.lastBeam.get(c) ?? -Infinity) < 18) return false
      this.lastBeam.set(c, now)
      const beam = { x: m.x, y: m.y, id: host ? this.room.me.id : this.room.connections.get(c).id }
      this.emit('laser', beam, c)
      if (!host) this.notify('laser', beam)
      return true
    }
    if (action === 'vote') {
      const b = this.ballot
      const votes = b?.seats.get(host ? 'host' : this.seats.get(c))
      if (
        !b?.open ||
        b.round !== m.round ||
        !votes ||
        votes.size >= b.budget ||
        !nonce(m.nonce) ||
        votes.has(m.nonce) ||
        !b.totals.has(m.target) ||
        !this.room.events.get().items.some((e) => e.id === m.target)
      )
        return false
      votes.add(m.nonce)
      b.totals.set(m.target, b.totals.get(m.target) + 1)
      this.sharePoll()
      return true
    }
    if (!host) return false
    if (action === 'open') {
      if (
        this.ballot?.open ||
        !Number.isInteger(m.budget) ||
        m.budget < 1 ||
        m.budget > 20 ||
        !Array.isArray(m.targets) ||
        !m.targets.length ||
        m.targets.length > 100
      )
        return false
      const ids = new Set(this.room.events.get().items.map((e) => e.id))
      if (!m.targets.every((id) => ids.has(id))) return false
      this.ballot = {
        round: uid(),
        budget: m.budget,
        open: true,
        totals: new Map(m.targets.map((id) => [id, 0])),
        seats: new Map(['host', ...this.seats.values()].map((id) => [id, new Set()])),
      }
      this.sharePoll()
      return true
    }
    if (action === 'admit' && this.ballot?.open) {
      const guest = [...this.seats].find(([c]) => this.room.connections.get(c).id === m.id)
      if (!guest || this.ballot.seats.has(guest[1]) || this.ballot.seats.size >= 8) return false
      this.ballot.seats.set(guest[1], new Set())
      this.sharePoll()
      return true
    }
    if (action === 'close' && this.ballot?.open) {
      this.ballot.open = false
      this.sharePoll()
      return true
    }
    if (action === 'view' || action === 'hide') {
      if (action === 'view' && !area(m)) return false
      this.view = action === 'hide' ? null : { x: m.x, y: m.y, w: m.w, h: m.h }
      this.emit('view', { area: this.view })
      this.notify('view', this.view)
      return true
    }
    if (action === 'start') {
      if (!validTime(m.ms) || m.ms < 1000) return false
      this.clock = { round: uid(), ms: Math.round(m.ms), running: true, at: performance.now() }
    } else if (['pause', 'resume', 'end', 'tick'].includes(action) && this.clock) {
      const ms = action === 'end' ? 0 : this.remaining
      const running = ms > 0 && (action === 'resume' || (action === 'tick' && this.clock.running))
      this.clock = { ...this.clock, ms, running, at: performance.now() }
    } else return false
    this.emit('clock', this.clockPacket())
    this.notify('clock', this.clock)
    return true
  }
  addMessage(message) {
    this.messages.push(message)
    if (this.messages.length > 80) this.messages.shift()
    this.notify('chat', message)
  }
  receive(m) {
    if (!this.available || !this.room.guest) return
    if (
      m.action === 'chat' &&
      nonce(m.key) &&
      nonce(m.id) &&
      typeof m.name === 'string' &&
      typeof m.text === 'string' &&
      m.text.length <= 600
    ) {
      this.addMessage({ key: m.key, id: m.id, name: m.name.slice(0, 24), text: m.text })
      return
    }
    if (
      m.action === 'clock' &&
      nonce(m.round) &&
      validTime(m.ms) &&
      Number.isSafeInteger(m.revision) &&
      m.revision > this.revision
    ) {
      this.revision = m.revision
      this.clock = { round: m.round, ms: m.ms, running: m.running === true, at: performance.now() }
      this.notify('clock', this.clock)
    } else if (m.action === 'view' && (m.area === null || area(m.area))) {
      this.view = m.area
      this.notify('view', this.view)
    } else if (m.action === 'laser' && point(m) && this.room.users.some((u) => u.id === m.id)) {
      this.notify('laser', { id: m.id, x: m.x, y: m.y })
    } else if (
      m.action === 'poll' &&
      nonce(m.round) &&
      Number.isInteger(m.left) &&
      m.left >= 0 &&
      m.left <= 20 &&
      Array.isArray(m.targets) &&
      m.targets.length <= 100 &&
      m.targets.every(
        (t) => nonce(t?.id) && Number.isInteger(t.votes) && t.votes >= 0 && t.votes <= 160,
      )
    ) {
      this.poll = m
      this.notify('poll', m)
    }
  }
}
