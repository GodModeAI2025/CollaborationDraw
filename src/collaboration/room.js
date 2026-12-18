import { uid, project, MAX_BYTES, element } from '../model/board.js'
import { normalize, apply } from '../model/changes.js'
import { inviteHash } from './invitation.js'
import { Workshop } from './workshop.js'
export { invitation } from './invitation.js'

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

function deadline(promise, ms, reason) {
  let timer
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error(reason)), ms)
  })
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer))
}
const directIssue =
  'Die Direktverbindung kommt nicht zustande. Bei WLAN und Mobilfunk kann ein Relay helfen.'
const relayIssue =
  'Der verschlüsselte Ersatzweg ist nicht erreichbar. Halte den Gastgeber-Tab offen und prüfe den Link oder versuche es erneut.'
const relayDownloadIssue =
  'Das Relay-Modul konnte nicht geladen werden. Prüfe den Internetzugang. Wenn das Problem bleibt, sichere deinen Stand und lade die Seite neu.'
// A cold browser must download and compile the WASM bundle first. Only start
// the connection deadline once that step has completed, even on a slow link.
async function loadRelay(signal) {
  const module = await deadline(import('./relay.js'), 60000, relayDownloadIssue).catch(() => {
    throw Error(relayDownloadIssue)
  })
  signal.throwIfAborted()
  return module
}
const noHost =
  'Dieser Raum ist nicht erreichbar. Bitte die Sitzung auf dem anderen Gerät offen lassen und den aktuellen Einladungslink verwenden.'
const send = (c, m) => {
  if (c.open) {
    try {
      c.send(JSON.stringify(m))
    } catch {
      c.close()
    }
  }
}
// A closed tab may disappear before the RTC channel emits a close event.
// Count unanswered probes instead of measuring wall time while a tab sleeps.
function monitor(c, lost, loading = () => false) {
  let misses = 0
  const activity = () => {
    misses = 0
  }
  // Both transports assemble large messages before emitting data. Bytes can
  // still be arriving while a ping is queued behind a board or image.
  const rtc = c.dataChannel
  rtc?.addEventListener('message', activity)
  if (c.route === 'relay') c.on('progress', activity)
  c.on('data', activity)
  const timer = setInterval(() => {
    if (!c.open || misses >= (loading() ? 12 : 4)) {
      stop()
      lost()
      c.close()
      return
    }
    misses++
    send(c, { type: 'ping' })
  }, 3500)
  const stop = () => {
    clearInterval(timer)
    rtc?.removeEventListener('message', activity)
  }
  c.on('close', stop)
  c.on('error', stop)
}
function isProbe(c, m) {
  if (m.type === 'ping') send(c, { type: 'pong' })
  return m.type === 'ping' || m.type === 'pong'
}
function read(data) {
  if (typeof data !== 'string' || data.length > MAX_BYTES + 512 * 1024)
    throw Error('Ungültige Nachricht')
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
// Separate file version and editing capabilities. A client with layers may
// still be too old for the topic hierarchy within the same project.
const model = 5
function supported(peer) {
  return peer?.canvas === 2 ? (Number.isSafeInteger(peer.model) ? peer.model : 2) : 1
}
function required(board) {
  if (board.items.some((e) => e.lock)) return 5
  if (
    board.items.some(
      (e) => e.ortho || e.entry || e.exit || e.symbol || e.binding || e.cell || e.rule,
    )
  )
    return 4
  if (board.items.some((e) => e.topic)) return 3
  return board.version
}
function touched(tx) {
  return [
    ...tx.set.map((e) => e.id),
    ...tx.remove,
    ...(tx.put || []).map((r) => '@' + r.id),
    ...(tx.drop || []).map((id) => '@' + id),
    ...('title' in tx ? ['$title'] : []),
    ...('sketch' in tx ? ['$sketch'] : []),
  ]
}
export class Room {
  constructor(events) {
    this.events = events
    this.state = 'idle'
    this.connections = new Map()
    this.users = []
    this.pending = []
    this.seq = 0
    this.workshop = new Workshop(this, send)
    this.revision = 0
    this.recent = new Map()
    this.watermark = 0
  }
  compatible(board) {
    if (board.version === 1 || !this.online) return true
    const needed = required(board)
    return this.guest
      ? this.hostModel >= needed && this.users.slice(1).every((u) => supported(u) >= needed)
      : [...this.connections.values()].every((u) => supported(u) >= needed)
  }
  publish(m, createdLocked) {
    m.revision = ++this.revision
    const parents = m.tx.set.flatMap((e) => (e.topic?.parent ? ['branch:' + e.topic.parent] : []))
    for (const key of [...touched(m.tx), ...parents]) {
      this.recent.delete(key)
      this.recent.set(key, {
        revision: this.revision,
        id: m.id,
        createdLocked: createdLocked?.has(key),
      })
    }
    while (this.recent.size > 12000) {
      const key = this.recent.keys().next().value
      this.watermark = this.recent.get(key).revision
      this.recent.delete(key)
    }
    this.broadcast(m)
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
  progress(note) {
    this.update('connecting', note)
  }
  async start(name, join = null, { automatic = true, forceRelay = false } = {}) {
    this.stop(false)
    this.automatic = automatic
    this.forceRelay = forceRelay
    this.join = join
    this.room = join?.room || token()
    this.key = join?.key || token()
    this.me = { id: token(), name: nameOf(name), color: colors[0] }
    this.users = [this.me]
    const attempt = this.attempt
    const relayController = (this.relayController = new AbortController())
    if (join) {
      if (join.endpoint && (forceRelay || join.relayOnly || !window.RTCPeerConnection))
        return this.fallback(attempt)
      this.progress('Der Browser sucht den Gastgeber über PeerJS …')
      try {
        const peer = await deadline(this.openPeer(attempt), join.endpoint ? 6500 : 12000, noHost)
        if (this.attempt !== attempt || this.usingRelay) return
        this.progress('Direktverbindung zum Gastgeber wird aufgebaut …')
        this.connect(peer, join, attempt)
      } catch (err) {
        if (this.attempt === attempt) this.directFailed(attempt, err.message || directIssue)
      }
      return
    }

    this.progress(
      automatic
        ? 'Direktverbindung wird vorbereitet und Relay-Modul geladen. Bei schwachem Empfang kann das etwas dauern …'
        : 'Der Browser meldet den Raum bei PeerJS an …',
    )
    const direct = deadline(this.openPeer(attempt), 10000, directIssue)
    const relay = automatic
      ? loadRelay(relayController.signal).then(({ prepare }) => {
          this.progress('Der Browser meldet den Raum beim verschlüsselten Relay an …')
          return deadline(
            prepare(relayController.signal, (c) => {
              if (this.attempt !== attempt || !this.online) {
                c.close()
                return
              }
              this.accept(c)
            }),
            12000,
            relayIssue,
          )
        })
      : Promise.resolve(null)
    const [rtcResult, relayResult] = await Promise.allSettled([direct, relay])
    if (this.attempt !== attempt) return
    const rtc = rtcResult.value?.open
    const endpoint = relayResult.value?.id
    if (!rtc) this.stopPeer()
    if (!endpoint) relayController.abort()
    const downloadFailed = relayResult.reason?.message === relayDownloadIssue
    if (!rtc && downloadFailed) return this.fail(relayDownloadIssue)
    if (!rtc && !endpoint)
      return this.fail(
        automatic
          ? 'PeerJS und Relay sind nicht erreichbar. Prüfe Internetzugang und Netzfreigaben.'
          : 'PeerJS oder WebRTC ist nicht verfügbar. Probiere den automatischen Modus.',
      )
    this.endpoint = endpoint
    this.url =
      location.origin +
      location.pathname +
      inviteHash({ room: this.room, key: this.key, endpoint, relayOnly: !rtc })
    this.update(
      'ready',
      !rtc
        ? 'Nur das Relay ist erreichbar.'
        : downloadFailed
          ? 'Dieser Link funktioniert nur direkt. ' + relayDownloadIssue
          : automatic && !endpoint
            ? 'Relay nicht verfügbar. Dieser Link unterstützt nur direkte Verbindungen.'
            : '',
    )
  }
  async openPeer(attempt) {
    if (!window.RTCPeerConnection) throw Error('Dieser Browser bietet kein WebRTC an.')
    const { Peer } = await import('peerjs')
    if (attempt !== this.attempt || this.usingRelay || this.directClosed) throw Error('Abgebrochen')
    return new Promise((resolve, reject) => {
      const peer = (this.peer = new Peer('cd-' + (this.guest ? this.me.id : this.room), {
        secure: true,
        debug: 0,
        config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] },
      }))
      let opened = false
      const current = () => peer === this.peer && attempt === this.attempt
      peer.on('open', () => {
        if (!current()) return
        if (opened && this.online) this.update('ready')
        opened = true
        resolve(peer)
      })
      peer.on('connection', (c) => {
        if (!current() || this.guest || !this.online) {
          c.close()
          return
        }
        this.accept(c)
      })
      peer.on('disconnected', () => {
        if (!current() || this.guest) return
        if (this.online)
          this.update('ready', 'Vermittlung unterbrochen. Bestehende Verbindungen bleiben aktiv.')
        clearTimeout(this.retry)
        this.retry = setTimeout(() => {
          if (current() && !peer.destroyed && peer.disconnected) {
            try {
              peer.reconnect()
            } catch {
              this.events.warn('PeerJS ist nicht erreichbar.')
            }
          }
        }, 3000)
      })
      peer.on('error', (err) => {
        if (!current()) return
        const msg = err.type === 'peer-unavailable' ? noHost : directIssue
        if (!opened) {
          reject(Error(msg))
          return
        }
        if (this.guest && !this.online) this.directFailed(attempt, msg)
        else if (this.online)
          this.update('ready', 'Eine Direktverbindung ist gestört. Prüfe die Teilnehmerliste.')
      })
    })
  }
  stopPeer() {
    const peer = this.peer
    this.peer = null
    this.directClosed = true
    peer?.destroy()
  }
  directFailed(attempt, reason) {
    if (attempt !== this.attempt || this.online || this.usingRelay) return
    if (this.join?.endpoint) this.fallback(attempt)
    else this.fail(reason)
  }
  async fallback(attempt) {
    if (this.usingRelay || attempt !== this.attempt) return
    this.usingRelay = true
    const { signal } = this.relayController
    this.host = null
    this.stopPeer()
    clearTimeout(this.timeout)
    this.progress('Der Browser lädt das Relay-Modul. Bei schwachem Empfang kann das etwas dauern …')
    try {
      const { dial } = await loadRelay(signal)
      this.progress('Verbindung über das verschlüsselte Relay wird aufgebaut …')
      const channel = await deadline(dial(signal, this.join.endpoint), 15000, relayIssue)
      if (this.attempt !== attempt) {
        channel.close()
        return
      }
      this.wireGuest(channel, attempt)
      channel.listen()
    } catch (error) {
      if (this.attempt === attempt)
        this.fail(error?.message === relayDownloadIssue ? relayDownloadIssue : relayIssue)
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
    let closed = false
    const attempt = this.attempt
    const timer = setTimeout(() => {
      if (!this.connections.has(c)) c.close()
    }, 12000)
    const leave = () => {
      closed = true
      clearTimeout(timer)
      this.workshop.remove(c)
      if (this.connections.delete(c)) this.announce()
    }
    c.on('close', leave)
    c.on('error', leave)
    c.on('data', (data) => {
      try {
        if (closed || attempt !== this.attempt || !this.online || this.guest || !c.open) return
        const m = read(data)
        if (!this.connections.has(c)) {
          if (m.type !== 'hello' || m.key !== this.key || this.users.length >= colors.length) {
            closed = true
            clearTimeout(timer)
            send(c, {
              type: 'denied',
              reason: m.type === 'hello' && m.key === this.key ? 'full' : 'key',
            })
            setTimeout(() => c.close(), 350)
            return
          }
          clearTimeout(timer)
          if (supported(m) < required(this.events.get())) {
            closed = true
            send(c, { type: 'denied', reason: 'version' })
            setTimeout(() => c.close(), 350)
            return
          }
          const user = {
            id: token(),
            ...(m.canvas === 2 ? { canvas: 2, model: supported(m) } : {}),
            name: nameOf(m.name),
            route: c.route === 'relay' ? 'relay' : 'direct',
            color: colors.find((color) => !this.users.some((u) => u.color === color)),
          }
          this.connections.set(c, user)
          monitor(c, leave)
          const features =
            m.canvas === 2 ? { canvas: 2, model, ticket: this.workshop.add(c, m.ticket) } : {}
          send(c, {
            type: 'welcome',
            revision: this.revision,
            ...features,
            me: user,
            users: [this.me, ...this.connections.values()],
            board: this.events.get(),
          })
          this.workshop.sync(c)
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
        if (m.type === 'workshop') {
          if (data.length <= 4096) this.workshop.handle(c, m)
        } else if (m.type === 'edit') {
          const tx = normalize(m.tx)
          if (
            Number.isSafeInteger(m.base) &&
            (m.base < this.watermark ||
              [...touched(tx), ...(tx.watch || []).flatMap((id) => [id, 'branch:' + id])].some(
                (key) => {
                  const last = this.recent.get(key)
                  return last && last.id !== id && last.revision > m.base
                },
              ))
          ) {
            send(c, { type: 'reject', reason: 'conflict', seq: m.seq })
            return
          }
          // Only the author may undo the insertion of an untouched locked
          // object. Normal deletion still requires an explicit unlock first.
          if (
            tx.retract?.some((key) => {
              const last = this.recent.get(key)
              return !last?.createdLocked || last.id !== id
            })
          ) {
            send(c, { type: 'reject', seq: m.seq })
            return
          }
          const createdLocked = new Set()
          try {
            const before = this.events.get()
            const existing = new Set(before.items.map((e) => e.id))
            for (const e of tx.set) if (e.lock && !existing.has(e.id)) createdLocked.add(e.id)
            const next = apply(before, tx)
            if (!this.compatible(next)) {
              send(c, { type: 'reject', reason: 'version', seq: m.seq })
              return
            }
            this.events.set(next)
          } catch {
            send(c, { type: 'reject', seq: m.seq })
            return
          }
          this.publish({ type: 'edit', tx, id, seq: m.seq }, createdLocked)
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
  connect(peer, join, attempt) {
    const c = peer.connect('cd-' + join.room, { reliable: true, serialization: 'binary' })
    this.wireGuest(c, attempt)
  }
  wireGuest(c, attempt) {
    this.host = c
    const active = () => c === this.host && attempt === this.attempt
    const hello = () => {
      if (!active()) return
      clearTimeout(this.timeout)
      this.progress('Verbindung steht. Das Board wird geladen …')
      // Keep the host informed even before the complete welcome arrives.
      monitor(c, lost, () => !this.online)
      const ticket =
        this.returning && this.returning.room === this.room ? this.returning.ticket : undefined
      send(c, { type: 'hello', key: this.key, name: this.me.name, canvas: 2, model, ticket })
    }
    const lost = () => {
      if (!active()) return
      if (!this.online && !this.usingRelay) return this.directFailed(attempt, directIssue)
      this.fail(
        this.online
          ? 'Verbindung verloren. Du kannst den letzten Stand sichern und erneut beitreten.'
          : relayIssue,
      )
    }
    c.on('close', lost)
    c.on('error', lost)
    c.on('data', (data) => {
      if (c !== this.host) return
      try {
        const m = read(data)
        if (m.type === 'denied' && !this.online) {
          this.fail(
            m.reason === 'version'
              ? 'Dieses Projekt benötigt eine neuere Editorversion. Bitte aktualisieren.'
              : m.reason === 'full'
                ? 'Der Raum ist voll. Es können bis zu acht Personen teilnehmen.'
                : 'Der Einladungslink ist ungültig. Bitte einen neuen Link anfordern.',
          )
          return
        }
        if (m.type === 'welcome' && !this.online) {
          this.me = m.me
          this.users = m.users || [this.me]
          this.workshop.hostCapable = m.canvas === 2
          this.hostModel = supported(m)
          if (this.workshop.hostCapable) this.returning = { room: this.room, ticket: m.ticket }
          if (![1, 2].includes(m.board.version)) throw Error('Unbekannte Projektversion')
          this.revision = m.revision || 0
          this.canonical = project(m.board.title, m.board.items, m.board.sketch, m.board.records)
          this.update('ready')
          this.events.set(this.canonical, true)
        } else if (this.online) {
          if (isProbe(c, m)) return
          if (m.type === 'end')
            return this.fail(
              'Die Sitzung wurde beendet. Du kannst den letzten Stand als Kopie sichern.',
            )
          if (m.type === 'workshop') {
            if (data.length <= 64000) this.workshop.receive(m)
          } else if (m.type === 'users') {
            this.users = m.users
            this.events.status()
          } else if (m.type === 'cursor') {
            const p = pointer(m)
            if (p) this.events.cursor(m.id, p)
          } else if (m.type === 'edit' || m.type === 'reject') {
            if (m.type === 'edit') {
              this.canonical = apply(this.canonical, normalize(m.tx))
              this.revision = m.revision || this.revision
            } else {
              this.events.rejected?.(this.pending.find((e) => e.seq === m.seq)?.tx)
              this.events.warn(
                m.reason === 'conflict'
                  ? 'Das Objekt wurde parallel geändert. Bitte prüfe den Stand und wiederhole deine Änderung.'
                  : m.reason === 'version'
                    ? 'Alle Teilnehmenden benötigen die aktualisierte Version.'
                    : 'Änderung gesperrt oder zu groß. Sie wurde zurückgenommen.',
              )
            }
            if (m.id === this.me.id || m.type === 'reject')
              this.pending = this.pending.filter((e) => e.seq !== m.seq)
            // An unconfirmed edit can temporarily conflict with a lock or
            // removal that the host has just accepted. Await its decision.
            let shown = this.canonical
            for (const e of this.pending) {
              try {
                shown = apply(shown, e.tx)
              } catch {
                /* host acknowledges or rejects */
              }
            }
            this.events.set(shown)
          }
        }
      } catch {
        this.fail('Die Sitzung konnte nicht synchronisiert werden.')
      }
    })
    if (c.open) hello()
    else {
      this.timeout = setTimeout(
        () => {
          if (active()) this.directFailed(attempt, directIssue)
        },
        this.join.endpoint ? 4100 : 17000,
      )
      c.on('open', hello)
    }
  }
  edit(tx) {
    if (!this.online) return
    const m = { type: 'edit', id: this.me.id, seq: ++this.seq, tx }
    if (this.guest) {
      m.base = this.revision
      this.pending.push(m)
      send(this.host, m)
    } else this.publish(m)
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
  stop(notify = true) {
    if (this.online) {
      if (this.host) send(this.host, { type: 'leave' })
      else this.broadcast({ type: 'end' })
    }
    this.attempt = token()
    clearTimeout(this.timeout)
    clearTimeout(this.retry)
    const channels = [...this.connections.keys(), this.host]
    this.host = null
    this.connections.clear()
    this.workshop.reset()
    this.recent.clear()
    this.watermark = this.revision = 0
    this.stopPeer()
    this.relayController?.abort()
    for (const c of channels) c?.close()
    this.endpoint = null
    this.usingRelay = false
    this.directClosed = false
    this.users = []
    this.pending = []
    this.url = ''
    this.join = null
    this.state = 'idle'
    this.note = ''
    if (notify) this.events.status()
  }
  fail(message) {
    const join = this.join
    this.stop(false)
    this.join = join
    this.update('error', message)
  }
}
