// Real, temporary sessions with example data. No invitation URL is logged.
import assert from 'node:assert/strict'
import {
  url,
  engine,
  launch,
  page,
  errors,
  count,
  menu,
  project,
  same,
  saved,
  settled,
  file,
} from './support.js'

const hostBrowser = await launch()
const guestName = process.env.GUEST_BROWSER || engine
const guestBrowser = guestName === engine ? hostBrowser : await launch(guestName)
const blocked = () => {
  // Simulate NATs where no direct ICE candidate pair works. No TURN configured.
  const Native = window.RTCPeerConnection
  if (Native)
    window.RTCPeerConnection = class extends Native {
      constructor(config, ...args) {
        super({ ...config, iceTransportPolicy: 'relay' }, ...args)
      }
    }
}
const withoutRTC = () => {
  Object.defineProperty(window, 'RTCPeerConnection', { value: undefined, configurable: true })
}
const click = (p, id) => p.locator('#' + id).click()
const connected = async (p, n) => {
  await count(p, n, 50000)
  await p.locator('#dialog').waitFor({ state: 'hidden' })
  await p.locator('#share[data-route=relay]').waitFor()
}
async function start(p, auto = true) {
  await click(p, 'share')
  await p.locator('#username').fill('Alex')
  await p.locator('#automatic').setChecked(auto)
  await click(p, 'connect')
  await p.locator('#link').waitFor({ timeout: 22000 })
  const link = await p.locator('#link').inputValue()
  await click(p, 'close')
  return link
}
try {
  const host = await page(hostBrowser)
  await host.keyboard.press('Control+a')
  await host.keyboard.press('Control+d')
  await count(host, 74)
  const data = await project(host)
  assert.ok(JSON.stringify(data).length > 16000, 'Exercise chunked project transport')
  const link = await start(host)
  assert.equal(link.split('.').at(-1).length, 64, 'Automatic fallback must be available')
  const g = await page(guestBrowser, { width: 390, height: 844, touch: true, init: blocked })
  await click(g, 'empty')
  await g.locator('[data-tool=diamond]').tap()
  await g.touchscreen.tap(155, 350)
  await count(g, 1)
  await settled(g)
  const original = await saved(g)
  await click(g, 'share')
  await click(g, 'pasteInvite')
  await g.locator('#invitation').fill('#join=incomplete')
  await g.locator('#content form button').click()
  await g.locator('#invalid').waitFor()
  await g.locator('#invitation').fill(link)
  await g.locator('#content form button').click()
  await g.locator('#username').fill('Mira')
  await click(g, 'connect')
  await g.locator('#phase').waitFor()
  await click(g, 'abort')
  await g.locator('#connect').waitFor()
  assert.equal(await g.locator('#username').inputValue(), 'Mira')
  assert.equal(await g.locator('#forceRelay').isChecked(), false)
  const before = Date.now()
  await click(g, 'connect')
  await connected(g, data.items.length)
  console.log(
    engine,
    '→',
    guestName,
    'automatic fallback in',
    Date.now() - before,
    'ms, paste validation, cancel and retry',
  )
  await same(g, data)
  await g.locator('[data-tool=rect]').tap()
  await g.touchscreen.tap(170, 330)
  await count(host, data.items.length + 1)
  await same(host, await project(g))
  await click(g, 'share')
  await click(g, 'stop')
  const backup = await file(g, () => click(g, 'backup'))
  assert.equal(JSON.parse(backup.buffer).items.length, data.items.length + 1)
  await click(g, 'confirm')
  await count(g, 1)
  await same(g, original)
  await host.waitForFunction(() => document.querySelector('#people').children.length === 1, null, {
    timeout: 23000,
  })
  console.log('Relay edits, guest backup, original draft restored and seat released')
  await g.close()
  if (!process.env.JOIN_SMOKE) {
    const wrong = link.replace(
      /(#join=[^.]+\.)([a-f0-9])/,
      (_, prefix, c) => prefix + (c === 'a' ? 'b' : 'a'),
    )
    const bad = await page(guestBrowser, { address: wrong })
    await bad.locator('#forceRelay').check()
    await click(bad, 'connect')
    await bad.locator('#note[role=alert]').waitFor({ timeout: 21000 })
    assert.match(await bad.locator('#note').innerText(), /ungültig/)
    assert.equal(await bad.locator('#forceRelay').isChecked(), true)
    await count(bad, 0)
    await bad.close()
    await click(host, 'share')
    await click(host, 'stop')
    const direct = await start(host, false)
    assert.equal(direct.split('#join=').at(-1).length, 65)
    if (hostBrowser.browserType().name() === 'chromium') {
      const peer = await page(hostBrowser, { address: direct })
      await click(peer, 'connect')
      await count(peer, data.items.length + 1, 25000)
      await peer.locator('#share[data-route=direct]').waitFor()
      await peer.locator('#dialog').waitFor({ state: 'hidden' })
      await same(peer, await project(host))
      await peer.close()
      await host.waitForFunction(
        () => document.querySelector('#people').children.length === 1,
        null,
        { timeout: 23000 },
      )
      console.log('Direct-only WebRTC loaded the large project and released its seat')
    }
    const unavailable = await page(guestBrowser, { address: direct, init: withoutRTC })
    await click(unavailable, 'connect')
    await unavailable.locator('#note[role=alert]').waitFor()
    assert.match(await unavailable.locator('#note').innerText(), /WebRTC/)
    assert.equal(await unavailable.locator('#forceRelay').count(), 0)
    await unavailable.close()
    const old = await page(guestBrowser, { address: direct })
    await click(host, 'share')
    await click(host, 'stop')
    await click(old, 'connect')
    await old.locator('#note[role=alert]').waitFor({ timeout: 25000 })
    assert.match(await old.locator('#note').innerText(), /erreichbar|Direktverbindung/)
    assert.equal(await old.locator('#connect').innerText(), 'Erneut versuchen')
    await count(old, 0)
    await old.close()
    console.log(
      'Wrong key, unsupported direct connection and stale direct invitation show persistent errors',
    )
    const relayHost = await page(hostBrowser, { init: withoutRTC })
    const small = await project(relayHost)
    const only = await start(relayHost)
    assert.ok(only.endsWith('~'))
    const guest = await page(guestBrowser, { address: only, init: withoutRTC })
    await click(guest, 'connect')
    await connected(guest, small.items.length)
    await menu(guest, 'Umbenennen')
    await guest.locator('#name').fill('Gast-Test')
    await guest.locator('#name').press('Enter')
    await hostTitle(relayHost, 'Gast-Test')
    await click(relayHost, 'share')
    await click(relayHost, 'stop')
    await guest.locator('#note[role=alert]').waitFor({ timeout: 23000 })
    assert.match(await guest.locator('#note').innerText(), /beendet|verloren/)
    const last = await file(guest, () => click(guest, 'rescue'))
    assert.equal(JSON.parse(last.buffer).title, 'Gast-Test')
    assert.equal(await saved(guest), null)
    console.log('Both sides without WebRTC, shared rename, session end and guest rescue')
  }
  assert.deepEqual(errors, [])
} finally {
  if (guestBrowser !== hostBrowser) await guestBrowser.close()
  await hostBrowser.close()
}
async function hostTitle(p, title) {
  await p.waitForFunction((t) => document.querySelector('#title').textContent === t, title)
}
