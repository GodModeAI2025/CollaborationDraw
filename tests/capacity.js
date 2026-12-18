import assert from 'node:assert/strict'
import { launch, page, count, errors, project, same, file } from './support.js'
// Opt-in real WebRTC session. Every participant has a separate browser context.
// Use the 2D renderer to limit GPU load when running nine tabs on one machine.
const browser = await launch('chromium')
function watchChannels() {
  const Native = window.RTCPeerConnection
  const connections = new Set()
  window.RTCPeerConnection = class extends Native {
    constructor(...args) {
      super(...args)
      connections.add(this)
    }
  }
  window.dropConnections = () => {
    for (const connection of connections) connection.close()
    connections.clear()
  }
}
const seats = (p, n) =>
  p.waitForFunction((n) => document.getElementById('people').childElementCount === n, n, {
    timeout: 24000,
  })
const start = async (p, n) => {
  await p.locator('#username').fill('Test ' + n)
  await p.locator('#connect').click()
}
const join = async (p, n) => {
  await start(p, n)
  await p.locator('#share[data-route=direct]').waitFor({ timeout: 26000 })
  await p.locator('#dialog').waitFor({ state: 'hidden' })
}
try {
  const host = await page(browser, { noGL: true })
  const all = [host]
  await host.locator('#empty').click()
  await host.locator('#share').click()
  await host.locator('#automatic').uncheck()
  await start(host, 1)
  const link = await host.locator('#link').inputValue({ timeout: 20000 })
  await host.locator('#close').click()
  const make = () =>
    page(browser, { address: link, noGL: true, width: 844, height: 540, init: watchChannels })
  for (let n = 2; n <= 8; n++) {
    const p = await make()
    await join(p, n)
    await seats(host, n)
    all.push(p)
  }
  await Promise.all(all.map((p) => seats(p, 8)))
  console.log('8 participants connected directly')
  const ninth = await make()
  await start(ninth, 9)
  await ninth.locator('#note[role=alert]').waitFor({ timeout: 26000 })
  assert.match(await ninth.locator('#note').innerText(), /voll/)
  await seats(host, 8)
  console.log('9th participant saw room-full error')
  const stopped = all.pop()
  await stopped.close()
  await Promise.all(all.map((p) => seats(p, 7)))
  await join(ninth, 9)
  all.push(ninth)
  await Promise.all(all.map((p) => seats(p, 8)))
  console.log('Slot released, 9th participant joined with retry')
  await Promise.all(
    all.map(async (p, n) => {
      const colors = await p
        .locator('#people .avatar')
        .evaluateAll((nodes) => nodes.map((e) => e.style.backgroundColor))
      assert.equal(new Set(colors).size, 8)
      await p.locator('[data-tool=rect]').click()
      await p.mouse.click(180 + (n % 4) * 120, 220 + Math.floor(n / 4) * 110)
    }),
  )
  await Promise.all(all.map((p) => count(p, 8, 20000)))
  const data = await project(host)
  assert.equal(new Set(data.items.map((e) => e.id)).size, 8)
  await Promise.all(all.slice(1).map((p) => same(p, data)))
  console.log('Distinct colors, eight concurrent edits, all project downloads match')
  await ninth.evaluate(() => window.dropConnections())
  await seats(host, 7)
  await ninth.locator('#note[role=alert]').waitFor({ timeout: 24000 })
  const copy = await file(ninth, () => ninth.locator('#rescue').click())
  assert.deepEqual(JSON.parse(copy.buffer), data)
  await host.locator('[data-tool=ellipse]').click()
  await host.mouse.click(830, 430)
  await count(host, 9)
  await join(ninth, 9)
  await Promise.all(all.map((p) => seats(p, 8)))
  await count(ninth, 9)
  await same(ninth, await project(host))
  console.log('Dropped guest could save the last state and rejoin with new host edits')
  await host.locator('#share').click()
  await host.locator('#stop').click()
  await Promise.all(
    all.slice(1).map((p) => p.locator('#note[role=alert]').waitFor({ timeout: 23000 })),
  )
  assert.deepEqual(errors, [])
  console.log('Host shut down, all seven guests notified')
} finally {
  await browser.close()
}
