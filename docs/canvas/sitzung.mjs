// Optional network test. Only the neutral files that ship with the project are used.
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { launch, page, count, project, same, saved, errors, engine } from '../../tests/support.js'

const asset = (file) => fileURLToPath(new URL(file, import.meta.url))
const example = (mode) => asset('beispiele/' + mode + '.cdraw')
const desktop = await launch()
const name = process.env.GUEST_BROWSER || engine
let mobile = desktop
const click = (tab, id) => tab.locator('#' + id).click()
const clickConnect = async (tab, who) => {
  await tab.locator('#username').fill(who)
  await click(tab, 'connect')
}
try {
  if (name !== engine) mobile = await launch(name)
  const host = await page(desktop)
  await host.locator('#load').setInputFiles(example('Mindmap'))
  await count(host, 25)
  const original = await project(host)
  await click(host, 'share')
  await clickConnect(host, 'Alex')
  const link = await host.locator('#link').inputValue({ timeout: 30000 })
  assert.ok(link.split('.').at(-1).length === 64, 'Test needs both paths')
  await click(host, 'close')
  async function join(relay) {
    const guest = await page(relay ? mobile : desktop, {
      address: link,
      ...(relay ? { touch: true, width: 390, height: 844 } : {}),
    })
    if (relay) await guest.locator('#forceRelay').check()
    await clickConnect(guest, relay ? 'Lea' : 'Tom')
    await count(guest, 25, 40000)
    await guest.locator('#dialog').waitFor({ state: 'hidden' })
    assert.equal(
      await guest.locator('#share').getAttribute('data-route'),
      relay ? 'relay' : 'direct',
    )
    await same(guest, original)
    return guest
  }
  const direct = await join(false)
  const relay = await join(true)
  const tabs = [host, direct, relay]
  async function check(n) {
    await Promise.all(tabs.map((tab) => count(tab, n, 20000)))
    const data = await project(host)
    await same(direct, data)
    await same(relay, data)
    return data
  }
  await host.mouse.move(640, 380)
  await relay.locator('.cursor span').filter({ hasText: 'Alex' }).waitFor()
  const box = await direct.locator('#stage').boundingBox()
  const x = box.x + box.width / 2 + 15,
    y = box.y + box.height / 2
  await direct.mouse.dblclick(x, y)
  const input = direct.locator('#typing')
  await input.waitFor()
  assert.equal(await input.inputValue(), 'Sommerfest')
  await input.fill('Sommerfest am See')
  await input.press('Enter')
  await relay.locator('.cursor span').filter({ hasText: 'Tom' }).waitFor()
  // The next acknowledged edit in this direction follows the rename.
  await direct.locator('#files').setInputFiles(example('Diagramm'))
  const two = await check(50)
  assert.equal(two.items.find((e) => e.id === 'root').text, 'Sommerfest am See')
  console.log(
    engine,
    'and',
    name,
    'opened the example via WebRTC and relay. Text, cursors and diagram matched.',
  )
  await relay.locator('#files').setInputFiles(example('Whiteboard-hoch'))
  const three = await check(75)
  for (let pos = 0; pos < 75; pos += 25) {
    const block = three.items.slice(pos, pos + 25)
    const ids = new Set(block.filter((e) => !e.points).map((e) => e.id))
    assert.equal(block.filter((e) => ids.has(e.from) && ids.has(e.to)).length, 12)
  }
  await host
    .locator('#files')
    .setInputFiles([
      asset('../../public/examples/ablauf.drawio'),
      asset('../../public/examples/skizze.excalidraw'),
    ])
  const mixed = await check(80)
  for (const label of ['Idee', 'Feedback']) assert.ok(mixed.items.some((e) => e.text === label))
  await click(host, 'undo')
  assert.deepEqual(await check(75), three)
  await click(host, 'redo')
  assert.deepEqual(await check(80), mixed)
  console.log(
    'All 36 template connections, both existing imports, undo and redo matched for 80 objects.',
  )
  await relay.locator('#sketch').tap()
  for (const tab of tabs) await tab.locator('#sketch[aria-pressed=true]').waitFor()
  const sketch = await check(80)
  assert.equal(sketch.sketch, true)
  await relay.locator('#undo').tap()
  for (const tab of tabs)
    await tab.locator('#sketch[aria-pressed=true]').waitFor({ state: 'detached' })
  assert.deepEqual(await check(80), mixed)
  for (const guest of [direct, relay]) assert.equal(await saved(guest), null)
  await click(host, 'share')
  await click(host, 'stop')
  for (const guest of [direct, relay])
    await guest.locator('#note[role=alert]').waitFor({ timeout: 24000 })
  assert.deepEqual(errors, [])
  console.log(
    'Guest style change and undo matched, guest storage unchanged, all notified on host stop.',
  )
} finally {
  if (mobile !== desktop) await mobile.close()
  await desktop.close()
}
