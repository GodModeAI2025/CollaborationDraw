// Optional external test with neutral boards only. Observes the wire before
// framing, so a private draft sent over either transport would fail the test.
import { teamExchange } from './team-exchange.js'
import { teamDiagram } from './team-diagram.js'
import { teamMind } from './team-mind.js'
import assert from 'node:assert/strict'
import { launch, page, count, project, same, errors, engine, saved, drag, file } from './support.js'
const browser = await launch()
let other = browser
const click = (p, id) => p.locator('#' + id).click()
const fill = (p, id, value) => p.locator('#' + id).fill(String(value))
const show = async (p, id = 'workshop') => {
  if (!(await p.locator('#panel').isVisible())) await click(p, 'workspace')
  await click(p, 'tab-' + id)
}
const close = async (p) => {
  if (await p.locator('#panel').isVisible()) await click(p, 'closePanel')
}
const inspect = () => {
  const stringify = JSON.stringify
  window.exposures = []
  JSON.stringify = function (value, ...args) {
    const output = stringify(value, ...args)
    if (typeof output === 'string' && output.includes('NEVER_SEND_DRAFT'))
      window.exposures.push(output.length)
    return output
  }
}
try {
  if (process.env.GUEST_BROWSER && process.env.GUEST_BROWSER !== engine)
    other = await launch(process.env.GUEST_BROWSER)
  const host = await page(browser, { init: inspect })
  await click(host, 'empty')
  assert.equal(await host.locator('#workspace').count(), 1, 'Host can open the workshop')
  await show(host, 'templates')
  await click(host, 'template-whiteboard')
  await count(host, 25)
  await close(host)
  await click(host, 'share')
  await fill(host, 'username', 'Jule')
  await click(host, 'connect')
  const link = await host.locator('#link').inputValue({ timeout: 80000 })
  assert.equal(link.split('.').at(-1).length, 64, 'Test requires both direct and relay paths')
  await click(host, 'close')
  async function join(relay) {
    const p = await page(relay ? other : browser, {
      address: link,
      init: inspect,
      ...(relay ? { touch: true, width: 390, height: 844, noGL: true } : {}),
    })
    if (relay) await p.locator('#forceRelay').check()
    await fill(p, 'username', relay ? 'Kai' : 'Kim')
    await click(p, 'connect')
    await count(p, 25, 60000)
    await p.locator('#dialog').waitFor({ state: 'hidden' })
    assert.equal(await p.locator('#share').getAttribute('data-route'), relay ? 'relay' : 'direct')
    return p
  }
  const direct = await join(false)
  const before = await project(host)
  await show(host)
  await fill(host, 'seconds', 90)
  await click(host, 'startClock')
  await direct.locator('#clockChip').waitFor()
  await click(host, 'pauseClock')
  await direct.locator('#clockChip[data-running=false]').waitFor()
  await click(host, 'present')
  const mobile = await join(true)
  const all = [host, direct, mobile]
  async function check(n) {
    await Promise.all(all.map((p) => count(p, n, 25000)))
    const expected = await project(host)
    for (const p of [direct, mobile]) await same(p, expected)
    return expected
  }
  assert.equal(
    await mobile.locator('#clockChip').textContent(),
    await host.locator('#clockChip').textContent(),
  )
  await mobile.locator('#followChip').waitFor()
  await click(mobile, 'followChip')
  await click(host, 'in')
  await mobile.locator('#followChip[aria-pressed=true]').waitFor()
  await click(mobile, 'out')
  await mobile.locator('#followChip[aria-pressed=false]').waitFor()
  await click(host, 'pauseClock')
  await mobile.locator('#clockChip[data-running=true]').waitFor()
  await click(host, 'endClock')
  await direct.locator('#clockChip').waitFor({ state: 'hidden' })
  await click(host, 'present')
  await click(host, 'laserTool')
  await drag(host, 310, 350, 490, 450)
  await Promise.all([mobile, direct].map((p) => p.locator('.laser-dot').first().waitFor()))
  await host.keyboard.press('Escape')
  for (const p of all) {
    await show(p)
    await fill(p, 'idea', 'NEVER_SEND_DRAFT')
    await click(p, 'keepIdea')
    await same(p, before)
    await p.locator('#privateList button').first().click()
    assert.deepEqual(await p.evaluate(() => window.exposures), [])
  }
  await fill(host, 'budget', 2)
  await click(host, 'openVote')
  await Promise.all(all.map((p) => p.locator('#ballot button').first().waitFor()))
  await click(direct, 'tab-workshop')
  await direct.locator('#ballot button').first().click()
  await mobile.locator('#ballot button').first().click()
  await host.locator('#ballot button').first().filter({ hasText: '2' }).waitFor()
  await click(host, 'closeVote')
  await mobile.locator('#ballot button:enabled').first().waitFor({ state: 'hidden' })
  for (const p of all) await same(p, before)
  await fill(mobile, 'idea', 'Neue Idee')
  await click(mobile, 'keepIdea')
  await click(mobile, 'publishIdeas')
  await check(26)
  await click(mobile, 'undo')
  assert.deepEqual(await check(25), before)
  console.log(
    'Clock and voluntary follow after late join, laser, private drafts, one shared vote and guest undo across both transports',
  )
  for (const p of all) await close(p)
  assert.equal(await host.locator('#tab-discussion').count(), 1, 'Team discussion available')
  for (const p of all) await show(p, 'discussion')
  await fill(mobile, 'chatBody', 'Nur im Raum')
  await click(mobile, 'sendChat')
  await direct.locator('#messages').filter({ hasText: 'Nur im Raum' }).waitFor()
  await same(host, before)
  await fill(host, 'commentBody', 'Protokoll')
  await host.locator('#mention').selectOption({ index: 1 })
  await click(host, 'postComment')
  for (const p of [direct, mobile])
    await p.locator('#threads').filter({ hasText: 'Protokoll' }).waitFor()
  for (const p of [direct, mobile]) await p.locator('#threads [data-reply]').first().click()
  await fill(direct, 'commentBody', 'Von Kim')
  await fill(mobile, 'commentBody', 'Von Kai')
  await Promise.all([click(direct, 'postComment'), click(mobile, 'postComment')])
  for (const p of all)
    await p
      .locator('#threads')
      .filter({ hasText: 'Von Kim' })
      .filter({ hasText: 'Von Kai' })
      .waitFor()
  const documented = await check(25)
  assert.equal(documented.records.length, 3)
  assert.equal(documented.version, 2)
  assert.ok(!JSON.stringify(documented).includes('Nur im Raum'))
  await click(direct, 'undo')
  await host.locator('#threads').filter({ hasText: 'Von Kim' }).waitFor({ state: 'hidden' })
  await mobile.locator('#threads').filter({ hasText: 'Von Kim' }).waitFor({ state: 'hidden' })
  const minusOne = await check(25)
  assert.ok(minusOne.records.some((r) => r.text === 'Von Kai'))
  await mobile.locator('#messages [data-pin]').first().click()
  for (const p of all) await p.locator('#threads').filter({ hasText: 'Nur im Raum' }).waitFor()
  const pinned = await check(25)
  assert.ok(pinned.records.some((r) => r.text === 'Nur im Raum'))
  for (const p of all) await close(p)
  const late = await join(false)
  await same(late, pinned)
  await show(late, 'discussion')
  assert.equal(await late.locator('#messages').innerText(), '')
  await late.close()
  console.log('Concurrent replies, guest undo, chat, pinned decisions and late join of version two')
  await teamMind({ host, direct, mobile, click, fill, close, check })
  await teamDiagram({ host, direct, mobile, click, fill, close, check })
  await teamExchange({ host, direct, mobile, click, check })
  for (const p of [direct, mobile]) assert.equal(await saved(p), null)
  const beforeEnd = await check(86)
  await click(host, 'share')
  await click(host, 'stop')
  for (const p of [direct, mobile]) await p.locator('#note[role=alert]').waitFor({ timeout: 24000 })
  for (const p of [direct, mobile]) {
    const backup = await file(p, () => click(p, 'rescue'))
    assert.deepEqual(JSON.parse(backup.buffer), beforeEnd)
    assert.equal(await saved(p), null)
    assert.deepEqual(await p.evaluate(() => window.exposures), [])
  }
  console.log(
    'Both guests saved identical advanced projects after disconnection. No local guest draft.',
  )
  assert.deepEqual(errors, [])
} finally {
  if (other !== browser) await other.close()
  await browser.close()
}
