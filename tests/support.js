import { chromium, firefox, webkit } from 'playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

export const url = process.env.BOARD_URL || 'http://127.0.0.1:4173/'
export const engine = process.env.BROWSER || 'chromium'

export function launch(name = engine) {
  if (name === 'webkit') return webkit.launch()
  if (name === 'firefox') return firefox.launch()
  if (!['chromium', 'chrome', 'msedge'].includes(name)) throw Error('Unknown browser')
  return chromium.launch({
    channel: name === 'chromium' ? undefined : name,
    args: ['--enable-unsafe-swiftshader'],
  })
}

export const blocked = () => {
  // Simulate NATs where no direct ICE candidate pair works. No TURN configured.
  const Native = window.RTCPeerConnection
  if (Native)
    window.RTCPeerConnection = class extends Native {
      constructor(config, ...args) {
        super({ ...config, iceTransportPolicy: 'relay' }, ...args)
      }
    }
}

export const errors = []
export async function page(
  browser,
  { address = url, width = 1366, height = 850, touch = false, noGL = false, init } = {},
) {
  const p = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch && browser.browserType().name() !== 'firefox',
  })
  p.setDefaultTimeout(11000)
  p.on('pageerror', (err) => errors.push(err.message.slice(0, 200).split('#join=')[0]))
  if (noGL)
    await p.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === 'webgl2' ? null : get.call(this, type, ...args)
      }
    })
  if (init) await p.addInitScript(init)
  await p.goto(address, { timeout: 35000, waitUntil: 'domcontentloaded' })
  await p.locator('#stage[data-count]').waitFor()
  await p.evaluate(() => document.fonts.ready)
  return p
}
export const count = (p, n, timeout = 11000) =>
  p.locator('#stage[data-count="' + n + '"]').waitFor({ timeout })
export const tick = (p) =>
  p.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  )
export const drag = async (p, x, y, u, v, steps = 6, button = 'left') => {
  await p.mouse.move(x, y)
  await p.mouse.down({ button })
  await p.mouse.move(u, v, { steps })
  await p.mouse.up({ button })
  await tick(p)
}
export async function file(p, action) {
  const event = p.waitForEvent('download')
  await action()
  const d = await event
  return { name: d.suggestedFilename(), buffer: await readFile(await d.path()) }
}
export const menu = async (p, label, id = '#project') => {
  await p.locator(id).click()
  await p.locator('#menu').getByText(label, { exact: true }).click()
}
export async function project(p) {
  const { buffer } = await file(p, () => menu(p, 'Projekt speichern'))
  return JSON.parse(buffer)
}
export const png = async (p) => (await file(p, () => menu(p, 'Als PNG exportieren'))).buffer
export const payload = (name, body, mimeType = 'application/json') => ({
  name,
  mimeType,
  buffer: Buffer.from(typeof body === 'string' ? body : JSON.stringify(body)),
})
export async function same(p, expected) {
  const data = await project(p)
  assert.ok(
    JSON.stringify(data) === JSON.stringify(expected),
    'Different projects: ' + data.items.length + ' vs ' + expected.items.length + ' objects',
  )
}
export const saved = (p) =>
  p.evaluate(() =>
    JSON.parse(
      localStorage.getItem('collaborationdraw:v2') || localStorage.getItem('collaborationdraw:v1'),
    ),
  )
export async function clean(p) {
  await menu(p, 'Neues Board')
  if (await p.locator('#dialog').isVisible()) await p.locator('#confirm').click()
  await count(p, 0)
}
export async function settled(p) {
  await p.waitForFunction(() => {
    const data =
      localStorage.getItem('collaborationdraw:v2') || localStorage.getItem('collaborationdraw:v1')
    return (
      data &&
      JSON.parse(data).items.length === Number(document.querySelector('#stage').dataset.count)
    )
  })
}
