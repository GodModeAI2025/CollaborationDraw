import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {
  launch,
  page,
  count,
  engine,
  menu,
  tick,
  project,
  payload,
  same,
  errors,
  clean,
  url,
} from './support.js'

const b = await launch()
try {
  const p = await page(b)
  const key = (k) => p.keyboard.press(k)
  const click = (id) => p.locator('#' + id).click()
  // Synthetic events avoid changing the machine's clipboard.
  async function clipboard(type, text = '') {
    return p.evaluate(
      ([type, text]) => {
        const items = new DataTransfer()
        if (text) items.setData('text/plain', text)
        const e = new Event(type, { bubbles: true, cancelable: true })
        Object.defineProperty(e, 'clipboardData', { value: items })
        document.activeElement.dispatchEvent(e)
        return { handled: e.defaultPrevented, text: items.getData('text/plain') }
      },
      [type, text],
    )
  }
  await click('empty')
  await click('sketch')
  await key('r')
  await p.mouse.click(330, 310)
  await count(p, 1)
  const archived = await project(p)
  assert.equal(archived.sketch, true)
  await clean(p)
  await p.locator('#files').setInputFiles(payload('Vorlage.cdraw', archived))
  await count(p, 1)
  assert.equal(
    (await project(p)).sketch,
    true,
    'Import into an empty project preserves its default style',
  )
  await key('p')
  await key('Control+a')
  await p.locator('[data-tool=select].active').waitFor()
  const source = await project(p)
  // Linux can dispatch primary selection paste alongside a middle-button pan.
  await p.mouse.move(380, 310)
  await p.mouse.down({ button: 'middle' })
  await p.mouse.move(410, 340)
  await clipboard('paste', 'Primary selection')
  await p.mouse.up({ button: 'middle' })
  await tick(p)
  await same(p, source)
  const copied = await clipboard('copy')
  assert.ok(copied.handled)
  await clipboard('paste', copied.text)
  await count(p, 2)
  const two = await project(p)
  assert.ok(two.items[0].id !== two.items[1].id)
  assert.equal(two.items[0].x + 28, two.items[1].x)
  await key('Shift+ArrowLeft')
  await key('ArrowUp')
  const moved = await project(p)
  assert.equal(moved.items[1].x, two.items[1].x - 10)
  assert.equal(moved.items[1].y, two.items[1].y - 1)
  const cut = await clipboard('cut')
  assert.ok(cut.handled)
  await count(p, 1)
  await same(p, source)
  await key('Control+z')
  await same(p, moved)
  await clipboard('paste', 'Plain Text\nÄÖÜ')
  await count(p, 3)
  assert.equal((await project(p)).items[2].text, 'Plain Text\nÄÖÜ')
  await click('write')
  assert.equal((await clipboard('copy')).handled, false)
  await key('Escape')
  const data = JSON.parse(await readFile('public/examples/skizze.excalidraw', 'utf8'))
  data.type = 'excalidraw/clipboard'
  await clipboard('paste', JSON.stringify(data))
  await count(p, 5)
  const xml = await readFile('public/examples/ablauf.drawio', 'utf8')
  await clipboard('paste', encodeURIComponent(xml))
  await count(p, 8)
  const combined = await project(p)
  assert.equal(combined.items.at(-3).from, combined.items.at(-2).id)
  assert.equal(combined.items.at(-3).to, combined.items.at(-1).id)
  await clipboard('paste', url + '#join=' + 'a'.repeat(32) + '.' + 'b'.repeat(32))
  await p.locator('#invitation').waitFor()
  await click('close')
  await same(p, combined)
  console.log(
    engine,
    'Default style import, selection keys, copy, cut, paste, text focus, both source formats and invitation handling',
  )
  const mobile = await page(b, { touch: true, width: 390, height: 844 })
  const zoom = await mobile.locator('#percent').innerText()
  await mobile.setViewportSize({ width: 844, height: 390 })
  await tick(mobile)
  const initial = await mobile.locator('#percent').innerText()
  await mobile.locator('#fit').tap()
  await tick(mobile)
  assert.equal(
    initial,
    await mobile.locator('#percent').innerText(),
    'Fitted view must survive a change of orientation',
  )
  assert.notEqual(zoom, initial)
  await mobile.locator('#percent').tap()
  await mobile.setViewportSize({ width: 390, height: 844 })
  await tick(mobile)
  assert.equal(
    await mobile.locator('#percent').innerText(),
    '100 %',
    'Manual zoom should be respected after resizing',
  )
  const invalid = await page(b, { address: url + '#join=abc' })
  await invalid.locator('#invitation').waitFor()
  await invalid.locator('#invalid').waitFor()
  await invalid.locator('#close').click()
  await count(invalid, 37)
  const storage = await page(b, {
    init: () => {
      Storage.prototype.setItem = () => {
        throw new DOMException('Full', 'QuotaExceededError')
      }
    },
  })
  await storage.locator('#empty').click()
  await storage.locator('[data-tool=rect]').click()
  await storage.mouse.click(300, 300)
  await count(storage, 1)
  await storage.locator('#status.warn').waitFor({ state: 'attached' })
  await storage.locator('#toast').filter({ hasText: 'Speicher' }).waitFor()
  assert.equal((await project(storage)).items.length, 1)
  const blocked = await page(b, {
    init: () => {
      Object.defineProperty(window, 'RTCPeerConnection', { value: undefined, configurable: true })
    },
  })
  await blocked.locator('#share').click()
  await blocked.locator('#automatic').uncheck()
  await blocked.locator('#connect').click()
  await blocked.locator('#note[role=alert]').waitFor()
  assert.equal(await blocked.locator('#automatic').isChecked(), false)
  await blocked.locator('#close').click()
  await menu(blocked, 'Neues Board')
  await count(blocked, 0)
  console.log(
    'Auto-fit orientation, preserved manual zoom, malformed invite, full local storage, direct-only failure and local editing',
  )
  // Hold back only the app's local WASM download. No live services are needed.
  const invite = '#join=' + 'a'.repeat(32) + '.' + 'b'.repeat(32) + '.' + '0'.repeat(64) + '~'
  for (const guest of [true, false]) {
    const cold = await page(b, {
      address: guest ? url + invite : url,
      init: () => {
        Object.defineProperty(window, 'RTCPeerConnection', { value: undefined, configurable: true })
      },
    })
    await cold.clock.install()
    if (!guest) await cold.locator('#share').click()
    const pending = Promise.withResolvers()
    await cold.route('**/*.wasm', (route) => pending.resolve(route), { times: 1 })
    const timer = setTimeout(() => pending.reject(Error('Missing WASM request')), 15000)
    const [stalled] = await Promise.all([
      pending.promise,
      cold.locator('#connect').click(),
    ]).finally(() => clearTimeout(timer))
    await cold.clock.fastForward(19000)
    await tick(cold)
    assert.equal(
      await cold.locator('#share').getAttribute('data-route'),
      'connecting',
      'Slow download must not exhaust the connection deadline',
    )
    if (guest) {
      await cold.locator('#abort').click()
      await stalled.fulfill({ status: 503, body: 'Unavailable' })
      await cold.locator('#connect').waitFor()
      assert.equal(await cold.locator('#share').getAttribute('data-route'), 'idle')
    } else {
      await stalled.fulfill({ status: 503, body: 'Unavailable' })
      await cold.locator('#note[role=alert]').waitFor()
      assert.match(await cold.locator('#note').innerText(), /Relay-Modul/)
    }
    await cold.close()
  }
  console.log(
    'Cold relay download has its own deadline, supports cancellation and shows download errors',
  )
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
