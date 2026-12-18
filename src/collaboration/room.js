import { uid, project, MAX_BYTES, element } from '../model/board.js'
import { normalize, apply } from '../model/changes.js'

export const colors = [
  '#7048df',
  '#dc4866',
  '#058c78',
  '#1675d4',
  '#c66b16',
  '#ae42bd',
  '#4d7b1c',
  '#834d36',
]
const nameOf = (s) =>
  String(s || 'Gast')
    .trim()
    .slice(0, 24) || 'Gast'
const token = () => uid().replaceAll('-', '')
export function invitation(hash) {
  const match = /^#join=([a-f0-9]{32})\.([a-f0-9]{32})$/.exec(hash)
  return match ? { room: match[1], key: match[2] } : null
}
const send = (c, m) => {
  if (c.open) c.send(JSON.stringify(m))
}
// A closed tab may disappear before the RTC channel emits a close event.
// Count unanswered probes instead of measuring wall time while a tab sleeps.
function monitor(c, lost) {
  let misses = 0
  const timer = setInterval(() => {
    if (!c.open || misses >= 4) {
      clearInterval(timer)
      lost()
      c.close()
      return
    }
    misses++
    send(c, { type: 'ping' })
  }, 3500)
  c.on('data', () => {
    misses = 0
  })
  const stop = () => clearInterval(timer)
  c.on('close', stop)
  c.on('error', stop)
}
function isProbe(c, m) {
  if (m.type === 'ping') send(c, { type: 'pong' })
  return m.type === 'ping' || m.type === 'pong'
}
function read(data) {
  if (typeof data !== 'string' || data.length > MAX_BYTES + 4096) throw Error('Ungültige Nachricht')
  return JSON.parse(data)
}
function pointer(m) {
  if (
    !Number.isFinite(m.x) ||
    !Number.isFinite(m.y) ||
    Math.max(Math.abs(m.x), Math.abs(m.y)) > 2e6
  )
    return
  return {
    type: 'cursor',
    x: m.x,
    y: m.y,
    preview: m.preview && !m.preview.src ? element(m.preview) : null,
  }
}
export class Room {
  constructor(events) {
    this.events = events
    this.state = 'idle'
    this.connections = new Map()
    this.users = []
    this.pending = []
    this.seq = 0
  }
  get guest() {
    return !!this.join
  }
  get online() {
    return this.state === 'ready'
  }
  update(state, note = '') {
    this.state = state
    this.note = note
    this.events.status()
  }
  async start(name, join = null) {
    this.stop()
    this.join = join
    this.room = join?.room || token()
    this.key = join?.key || token()
    this.me = { id: token(), name: nameOf(name), color: colors[0] }
    this.users = [this.me]
    const attempt = this.attempt
    this.update('connecting')
    this.timeout = setTimeout(
      () => this.fail('Keine Verbindung. Prüfe das Netz und den Einladungslink.'),
      22000,
    )
    try {
      const { Peer } = await import('peerjs')
      if (this.attempt !== attempt) return
      const peer = (this.peer = new Peer('cd-' + (join ? this.me.id : this.room), {
        secure: true,
        debug: 0,
        config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] },
      }))
      peer.on('open', () => {
        if (peer !== this.peer) return
        if (!join) {
          clearTimeout(this.timeout)
          this.url = location.origin + location.pathname + '#join=' + this.room + '.' + this.key
          this.update('ready')
        } else if (!this.host) this.connect(peer, join)
      })
      peer.on('connection', (c) => {
        if (peer !== this.peer || join || this.connections.size >= colors.length - 1) {
          c.close()
          return
        }
        this.accept(c)
      })
      peer.on('disconnected', () => {
        if (peer !== this.peer) return
        this.update(this.state, 'Vermittlung unterbrochen. Bestehende Verbindungen bleiben aktiv.')
        this.retry = setTimeout(() => {
          if (peer === this.peer && !peer.destroyed && peer.disconnected) peer.reconnect()
        }, 3000)
      })
      peer.on('error', (err) => {
        if (peer !== this.peer) return
        if (err.type === 'peer-unavailable')
          this.fail('Der Raum ist nicht erreichbar. Ist der Gastgeber noch online?')
        else if (!this.online || peer.destroyed)
          this.fail('Verbindung fehlgeschlagen. Prüfe Internet und WebRTC.')
        else this.update('ready', 'Eine Verbindung ist gestört. Prüfe die Teilnehmerliste.')
      })
    } catch {
      if (this.attempt === attempt) this.fail('WebRTC ist gerade nicht verfügbar.')
    }
  }
  announce() {
    this.users = [this.me, ...[...this.connections.values()]]
    this.broadcast({ type: 'users', users: this.users })
    this.events.status()
  }
  broadcast(m, skip) {
    for (const c of this.connections.keys()) if (c !== skip) send(c, m)
  }
  accept(c) {
    const timer = setTimeout(() => {
      if (!this.connections.has(c)) c.close()
    }, 12000)
    const leave = () => {
      clearTimeout(timer)
      if (this.connections.delete(c)) this.announce()
    }
    c.on('close', leave)
    c.on('error', leave)
    c.on('data', (data) => {
      try {
        if (!this.online || this.guest) return
        const m = read(data)
        if (!this.connections.has(c)) {
          if (m.type !== 'hello' || m.key !== this.key || this.users.length >= colors.length) {
            c.close()
            return
          }
          clearTimeout(timer)
          const user = {
            id: token(),
            name: nameOf(m.name),
            color: colors.find((color) => !this.users.some((u) => u.color === color)),
          }
          this.connections.set(c, user)
          monitor(c, leave)
          send(c, { type: 'welcome', me: user, board: this.events.get() })
          this.announce()
          return
        }
        if (isProbe(c, m)) return
        if (m.type === 'leave') {
          leave()
          c.close()
          return
        }
        const { id } = this.connections.get(c)
        if (m.type === 'edit') {
          const tx = normalize(m.tx)
          try {
            this.events.set(apply(this.events.get(), tx))
          } catch {
            send(c, { type: 'reject', seq: m.seq })
            return
          }
          this.broadcast({ type: 'edit', tx, id, seq: m.seq })
        } else if (m.type === 'cursor') {
          const p = pointer(m)
          if (!p) return
          this.events.cursor(id, p)
          this.broadcast({ ...p, id }, c)
        }
      } catch {
        c.close()
        leave()
      }
    })
  }
  connect(peer, join) {
    const c = (this.host = peer.connect('cd-' + join.room, {
      reliable: true,
      serialization: 'binary',
    }))
    c.on('open', () => send(c, { type: 'hello', key: join.key, name: this.me.name }))
    const lost = () => {
      if (this.host === c)
        this.fail('Sitzung beendet oder Verbindung verloren. Du kannst eine Kopie sichern.')
    }
    c.on('close', lost)
    c.on('error', lost)
    c.on('data', (data) => {
      if (c !== this.host) return
      try {
        const m = read(data)
        if (m.type === 'welcome' && !this.online) {
          clearTimeout(this.timeout)
          monitor(c, lost)
          this.me = m.me
          this.canonical = project(m.board.title, m.board.items)
          this.update('ready')
          this.events.set(this.canonical, true)
        } else if (this.online) {
          if (isProbe(c, m)) return
          if (m.type === 'end') return lost()
          if (m.type === 'users') {
            this.users = m.users
            this.events.status()
          } else if (m.type === 'cursor') {
            const p = pointer(m)
            if (p) this.events.cursor(m.id, p)
          } else if (m.type === 'edit' || m.type === 'reject') {
            if (m.type === 'edit') this.canonical = apply(this.canonical, normalize(m.tx))
            else this.events.warn('Änderung zu groß. Sie wurde zurückgenommen.')
            if (m.id === this.me.id || m.type === 'reject')
              this.pending = this.pending.filter((e) => e.seq !== m.seq)
            this.events.set(this.pending.reduce((b, e) => apply(b, e.tx), this.canonical))
          }
        }
      } catch {
        this.fail('Die Sitzung konnte nicht synchronisiert werden.')
      }
    })
  }
  edit(tx) {
    if (!this.online) return
    const m = { type: 'edit', id: this.me.id, seq: ++this.seq, tx }
    if (this.guest) {
      this.pending.push(m)
      send(this.host, m)
    } else this.broadcast(m)
  }
  move(p, preview = null) {
    if (!this.online || (!this.guest && !this.connections.size)) return
    const m = {
      type: 'cursor',
      id: this.me.id,
      ...p,
      preview:
        preview && !preview.src && (!preview.points || preview.points.length < 900)
          ? preview
          : null,
    }
    if (this.guest) send(this.host, m)
    else this.broadcast(m)
  }
  stop() {
    if (this.online) {
      if (this.host) send(this.host, { type: 'leave' })
      else this.broadcast({ type: 'end' })
    }
    this.attempt = token()
    clearTimeout(this.timeout)
    clearTimeout(this.retry)
    const peer = this.peer
    this.peer = null
    this.host = null
    this.connections.clear()
    this.users = []
    this.pending = []
    this.url = ''
    this.join = null
    peer?.destroy()
    this.update('idle')
  }
  fail(message) {
    const join = this.join
    this.stop()
    this.join = join
    this.update('error', message)
  }
}
