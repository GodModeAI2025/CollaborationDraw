import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const url = process.env.BOARD_URL || 'http://127.0.0.1:4173/'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const errors = []
async function open(url, mobile = false) {
  const p = await browser.newPage(
    mobile
      ? { isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } }
      : { viewport: { width: 1280, height: 800 } },
  )
  p.setDefaultTimeout(28000)
  p.on('pageerror', (err) => errors.push(err.message))
  p.on('requestfailed', (r) =>
    console.log('Request failed', new URL(r.url()).hostname, r.failure().errorText),
  )
  p.on('websocket', (ws) => {
    console.log('Signalling', new URL(ws.url()).hostname)
    ws.on('socketerror', (e) => console.log(String(e).split('?')[0]))
  })
  await p.goto(url)
  return p
}
async function project(p) {
  const download = p.waitForEvent('download')
  await p.locator('#project').click()
  await p.getByText('Projekt speichern', { exact: true }).click()
  return JSON.parse(await readFile(await (await download).path(), 'utf8'))
}
const count = (p, n) => p.waitForSelector('#stage[data-count="' + n + '"]')
let host, guest
try {
  host = await open(url)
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
  console.log('Host ready, QR rendered')
  await host.locator('#close').click()
  guest = await open(link, true)
  await guest.locator('#username').fill('Mira')
  await guest.getByText('Beitreten', { exact: true }).last().click()
  await count(guest, 5)
  await guest.locator('#close').click()
  await host.waitForSelector('#people .avatar:nth-child(2)')
  assert.deepEqual(await project(guest), await project(host))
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
  assert.deepEqual(await project(guest), await project(host))
  await guest.locator('#undo').tap()
  await count(host, 7)
  assert.deepEqual(await project(guest), await project(host))
  assert.equal(await guest.evaluate(() => localStorage.getItem('collaborationdraw:v1')), null)
  console.log('Simultaneous edits and guest undo converged')
  const third = await open(link)
  await third.locator('#username').fill('Tom')
  await third.locator('form button').click()
  await count(third, 7)
  await third.locator('#close').click()
  await guest.waitForSelector('#people .avatar:nth-child(3)', { state: 'attached' })
  await third.locator('#files').setInputFiles('public/examples/skizze.excalidraw')
  await Promise.all([count(host, 9), count(guest, 9)])
  assert.deepEqual(await project(guest), await project(third))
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
