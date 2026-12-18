// The link supplies a public endpoint ID, never a server URL. Configuring
// relayUrls explicitly also turns off publication to the global address book.
import { Endpoint, EndpointAddr } from '@daviroo/iroh-web'
import { frame, receive, MAX_FRAME } from './framing.js'

const ALPN = 'collaborationdraw/board/1'
const relay = new URL(import.meta.env.VITE_IROH_RELAY_URL || 'https://euc1-1.relay.n0.iroh.link/')
if (relay.protocol !== 'https:' || relay.username || relay.password || relay.search || relay.hash)
  throw Error('Ungültige Relay-Konfiguration')
const relayUrls = [relay.href]

class RelayChannel {
  constructor(connection, stream) {
    this.connection = connection
    this.stream = stream
    this.writer = stream.writable.getWriter()
    this.events = new EventTarget()
    this.open = true
    this.route = 'relay'
    this.queued = 0
    connection.closed.then(() => this.close())
  }
  on(type, fn) {
    this.events.addEventListener(type, (ev) => fn(ev.detail))
  }
  listen() {
    receive(
      this.stream.readable.getReader(),
      (data) => {
        if (this.open) this.events.dispatchEvent(new CustomEvent('data', { detail: data }))
      },
      () => {
        if (this.open) this.events.dispatchEvent(new Event('progress'))
      },
    ).then(
      () => this.close(),
      () => this.close(),
    )
  }
  send(data) {
    if (!this.open) return
    if (this.queued > 64000 && data.startsWith('{"type":"cursor"')) return
    if (this.queued > 2 * MAX_FRAME) {
      this.close()
      return
    }
    const bytes = frame(data)
    this.queued += bytes.length
    this.writer.write(bytes).then(
      () => {
        this.queued -= bytes.length
      },
      () => this.close(),
    )
  }
  close() {
    if (!this.open) return
    this.open = false
    this.connection.close()
    this.events.dispatchEvent(new Event('close'))
  }
}
async function incoming(conn, accept) {
  const timer = setTimeout(() => conn.close(), 12000)
  try {
    const channel = new RelayChannel(conn, await conn.acceptBi())
    accept(channel)
    if (channel.open) channel.listen()
  } catch {
    conn.close()
  } finally {
    clearTimeout(timer)
  }
}
export async function prepare(signal, accept) {
  signal.throwIfAborted()
  const endpoint = await Endpoint.bind({ relayUrls, alpns: accept ? [ALPN] : [] })
  const close = () => endpoint.close().catch(() => {})
  if (signal.aborted) {
    close()
    signal.throwIfAborted()
  }
  signal.addEventListener('abort', close, { once: true })
  await endpoint.online()
  signal.throwIfAborted()
  if (accept) {
    const listen = async () => {
      for await (const conn of endpoint.incoming()) {
        if (signal.aborted) {
          conn.close()
          break
        }
        void incoming(conn, accept)
      }
    }
    listen().catch(close)
  }
  return endpoint
}

export async function dial(signal, id) {
  const endpoint = await prepare(signal)
  const connection = await endpoint.connect(new EndpointAddr(id, relayUrls), ALPN)
  signal.throwIfAborted()
  return new RelayChannel(connection, await connection.openBi())
}
