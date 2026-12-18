import assert from 'node:assert/strict'
import { launch, page, count, errors, project, same, png, payload, blocked } from './support.js'
import { project as board } from '../src/model/board.js'

// Only the selected profile has a throttled, uncached relay download.
// This emulates bandwidth and latency, not a physical mobile connection.
const network = async (p) => {
  const devtools = await p.context().newCDPSession(p)
  await devtools.send('Network.enable')
  await devtools.send('Network.setCacheDisabled', { cacheDisabled: true })
  await devtools.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: 64000,
    uploadThroughput: 64000,
    connectionType: 'cellular3g',
  })
  p.on('response', (resp) => {
    if (resp.url().includes('.wasm'))
      console.log(
        'wasm',
        resp.status(),
        resp.headers()['content-encoding'],
        resp.headers()['content-length'],
      )
  })
}

async function coldStart(b, hostslow) {
  const host = await page(b)
  if (hostslow) await network(host)
  await host.locator('#share').click()
  const t0 = Date.now()
  await host.locator('#connect').click()
  await host.locator('#link, #note[role=alert]').first().waitFor({ timeout: 75000 })
  console.log('host', Date.now() - t0, await host.locator('#note').innerText())
  if (!(await host.locator('#link').count())) throw Error('Host failed')
  const link = await host.locator('#link').inputValue()
  await host.locator('#close').click()
  assert.ok(link.split('.').at(-1).length >= 64, 'missing relay')
  const guest = await page(b, {
    address: link,
    init: blocked,
    width: 390,
    height: 844,
    touch: true,
  })
  if (!hostslow) await network(guest)
  const started = Date.now()
  await guest.locator('#connect').tap()
  await guest
    .locator('#share[data-route=relay], #note[role=alert]')
    .first()
    .waitFor({ timeout: 90000 })
  console.log(
    'guest',
    Date.now() - started,
    await guest.locator('#share').getAttribute('data-route'),
  )
  if (await guest.locator('#note[role=alert]').count())
    console.log(await guest.locator('#note').innerText())
  assert.equal(await guest.locator('#share').getAttribute('data-route'), 'relay')
  await count(guest, 37)
  await same(guest, await project(host))
  await guest.locator('[data-tool=ellipse]').tap()
  await guest.touchscreen.tap(155, 350)
  await count(host, 38)
  await same(host, await project(guest))
  assert.deepEqual(errors, [])
  console.log('All 37 objects, edit, both project downloads match')

  await guest.close()
  await host.close()
}

// Pace the host's data channel without reordering chunks or delaying the
// guest's keepalives. The PNG is made from the built-in sample board.
function throttle() {
  const send = RTCDataChannel.prototype.send
  const queue = new WeakMap()
  window.parts = 0
  RTCDataChannel.prototype.send = function (data) {
    const len = data.byteLength || data.size || data.length || 1
    const now = performance.now()
    const time = Math.max(queue.get(this) || 0, now) + len / (window.rate || 20)
    queue.set(this, time)
    setTimeout(() => {
      if (this.readyState === 'open') {
        window.parts++
        send.call(this, data)
      }
    }, time - now)
  }
}

async function largeBoard(browser) {
  const host = await page(browser, { init: throttle })
  const pic = await png(host)
  const scene = board('Bildtransfer', [
    { type: 'image', w: 840, h: 450, src: 'data:image/png;base64,' + pic.toString('base64') },
  ])
  const size = JSON.stringify(scene).length
  const seconds = 52
  await host.evaluate(
    (rate) => {
      window.rate = rate
    },
    size / (seconds * 1000),
  )
  await host.locator('#load').setInputFiles(payload('Bildtransfer.cdraw', scene))
  await count(host, 1)
  await same(host, scene)
  await host.locator('#share').click()
  await host.locator('#automatic').uncheck()
  await host.locator('#connect').click()
  const link = await host.locator('#link').inputValue({ timeout: 18000 })
  await host.locator('#close').click()
  console.log('Board bytes', size, 'minimum delay', seconds)
  const g = await page(browser, { address: link })
  const start = Date.now()
  await g.locator('#connect').click()
  await g
    .locator('#share[data-route=direct], #note[role=alert]')
    .first()
    .waitFor({ timeout: 90000 })
  console.log(
    'guest',
    Date.now() - start,
    await g.locator('#share').getAttribute('data-route'),
    'parts sent',
    await host.evaluate(() => window.parts),
  )
  if (await g.locator('#note[role=alert]').count())
    console.log(await g.locator('#note').innerText())
  assert.ok(await host.evaluate(() => window.parts > 1))
  assert.ok(Date.now() - start >= seconds * 1000)
  assert.equal(await g.locator('#share').getAttribute('data-route'), 'direct')
  await count(g, 1)
  await same(g, scene)
  await g.locator('[data-tool=ellipse]').click()
  await g.mouse.click(180, 340)
  await count(host, 2)
  await same(g, await project(host))
  assert.deepEqual(errors, [])
  console.log('Image and subsequent edit match exactly')
}

const browser = await launch('chromium')
try {
  await coldStart(browser, process.env.SLOW_HOST === '1')
  await largeBoard(browser)
} finally {
  await browser.close()
}
