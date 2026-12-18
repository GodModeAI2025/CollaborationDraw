import assert from 'node:assert/strict'
import jsQR from 'jsqr'
import { launch, page, errors, url, engine, project, same } from './support.js'
const browser = await launch()
const open = (address, mobile = false) =>
  page(browser, { address, ...(mobile ? { width: 390, height: 844, touch: true } : {}) })
const count = (p, n) => p.waitForSelector('#stage[data-count="' + n + '"]')
let host, guest
try {
  host = await open(url)
  host.setDefaultTimeout(28000)
  await host.locator('#empty').click()
  await host
    .locator('#files')
    .setInputFiles(['public/examples/ablauf.drawio', 'public/examples/skizze.excalidraw'])
  await count(host, 5)
  await host.locator('#share').click()
  await host.locator('#username').fill('Alex')
  await host.getByText('Sitzung starten').click()
  const link = await host.locator('#link').inputValue()
  await host.waitForFunction(() => document.querySelector('#qr')?.width === 400)
  const code = await host.locator('#qr').evaluate((node) => {
    const c = document.createElement('canvas')
    const size = (c.width = c.height = Math.round(node.getBoundingClientRect().width))
    const ctx = c.getContext('2d')
    ctx.drawImage(node, 0, 0, size, size)
    return { size, pixels: Array.from(ctx.getImageData(0, 0, size, size).data) }
  })
  const scan = jsQR(new Uint8ClampedArray(code.pixels), code.size, code.size)
  assert.ok(scan?.data === link, 'Decoded QR must match the complete invitation')
  await host.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text) => {
          window.testCopied = text
        },
      },
      configurable: true,
    })
  })
  await host.locator('#copy').click()
  await host.getByText('Kopiert', { exact: true }).waitFor()
  assert.ok(await host.evaluate(() => window.testCopied === document.querySelector('#link').value))
  await host.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw new Error('Denied')
    }
  })
  await host.locator('#copy').click()
  await host.getByText('Markiert', { exact: true }).waitFor()
  assert.ok(
    await host
      .locator('#link')
      .evaluate((n) => n.selectionStart === 0 && n.selectionEnd === n.value.length),
  )
  console.log(engine, 'Host ready, QR decoded, clipboard action and fallback checked')
  await host.locator('#close').click()
  guest = await open(link, true)
  guest.setDefaultTimeout(28000)
  await guest.locator('#username').fill('Mira')
  await guest.getByText('Beitreten', { exact: true }).last().click()
  await count(guest, 5)
  await guest.locator('#dialog').waitFor({ state: 'hidden' })
  console.log('First guest route', await guest.locator('#share').getAttribute('data-route'))
  for (const client of [host, guest]) {
    await client.locator('#project').click()
    assert.ok(await client.locator('#menu').getByText('Neues Board', { exact: true }).isDisabled())
    assert.ok(
      await client.locator('#menu').getByText('Projekt öffnen', { exact: true }).isDisabled(),
    )
    await client.keyboard.press('Escape')
    await client.keyboard.press('Control+o')
    await client.locator('#toast').filter({ hasText: 'gesperrt' }).waitFor()
  }
  await host.waitForSelector('#people .avatar:nth-child(2)')
  await same(guest, await project(host))
  console.log('Mixed board arrived in isolated mobile context')
  await host.mouse.move(400, 270)
  await guest.getByText('Alex', { exact: true }).waitFor()
  await guest.locator('[data-tool=ellipse]').tap()
  await guest.touchscreen.tap(205, 240)
  await count(host, 6)
  await host.locator('.cursor span').filter({ hasText: 'Mira' }).waitFor()
  console.log('Both cursors visible, mobile edit received')
  await Promise.all([
    host.locator('[data-tool=rect]').click(),
    guest.locator('[data-tool=diamond]').tap(),
  ])
  await Promise.all([host.mouse.click(1000, 220), guest.touchscreen.tap(95, 530)])
  await Promise.all([count(host, 8), count(guest, 8)])
  await same(guest, await project(host))
  await guest.locator('#undo').tap()
  await count(host, 7)
  await same(guest, await project(host))
  assert.equal(await guest.evaluate(() => localStorage.getItem('collaborationdraw:v1')), null)
  console.log('Simultaneous edits and guest undo converged')
  const third = await open(link)
  third.setDefaultTimeout(28000)
  await third.locator('#username').fill('Tom')
  await third.locator('#forceRelay').check()
  await third.locator('#content form button').click()
  await count(third, 7)
  await third.locator('#dialog').waitFor({ state: 'hidden' })
  assert.equal(await third.locator('#share').getAttribute('data-route'), 'relay')
  await guest.waitForSelector('#people .avatar:nth-child(3)', { state: 'attached' })
  await third.locator('#files').setInputFiles('public/examples/skizze.excalidraw')
  await Promise.all([count(host, 9), count(guest, 9)])
  await same(guest, await project(third))
  await third.locator('#sketch').click()
  await host.waitForSelector('#sketch.active')
  await guest.waitForSelector('#sketch.active')
  await same(host, await project(third))
  await third.locator('#undo').click()
  await guest.waitForSelector('#sketch.active', { state: 'detached' })
  await same(guest, await project(third))
  console.log('Relay, shared sketch style and undo match on all clients')
  await third.close()
  await guest.waitForFunction(() => document.querySelector('#people').children.length === 2)
  console.log('Guest-to-guest import matched, closing guest tab removed participant')
  await host.locator('#share').click()
  await host.locator('#stop').click()
  await guest.getByText('Beitreten', { exact: true }).first().waitFor({ state: 'attached' })
  await guest.waitForFunction(() => document.querySelector('#people').children.length === 1)
  await host.context().setOffline(true)
  await host.locator('[data-tool=ellipse]').click()
  await host.mouse.click(830, 555)
  await count(host, 10)
  assert.equal((await project(host)).items.length, 10)
  console.log('Local edits and project download work offline after the session')
  assert.deepEqual(errors, [])
  console.log('Session closed, local guest draft unaffected')
} catch (err) {
  for (const p of [host, guest])
    if (p)
      console.log(
        await p
          .locator('#note')
          .textContent({ timeout: 500 })
          .catch(() => ''),
        await p.locator('#share').textContent(),
      )
  console.log(errors)
  throw err
} finally {
  await browser.close()
}
