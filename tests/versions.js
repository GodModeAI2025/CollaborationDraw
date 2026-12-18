// Optional: two independent production previews, only example data.
// Never print links or invitation tokens from the temporary rooms.
import assert from 'node:assert/strict'
import { launch, page, count, project, same, payload, url, errors } from './support.js'

const previous = process.env.PREVIOUS_BOARD_URL
if (!previous || previous === url) throw Error('Provide a separate PREVIOUS_BOARD_URL')
const browser = await launch()
const open = async (address) => {
  const client = await page(browser, { address })
  client.setDefaultTimeout(28000)
  return client
}
async function start(host) {
  await count(host, 37)
  await host.locator('#share').click()
  await host.locator('#username').fill('Alex')
  await host.locator('#automatic').uncheck()
  await host.locator('#connect').click()
  const link = await host.locator('#link').inputValue()
  await host.locator('#close').click()
  return new URL(link).hash
}
async function enter(address, hash, n) {
  const client = await open(address + hash)
  await client.locator('#username').fill('Mira')
  await client.locator('#connect').click()
  if (n) {
    await client.locator('#dialog').waitFor({ state: 'hidden' })
    await count(client, n)
  } else {
    await client.locator('#note').waitFor()
    await count(client, 0)
    assert.equal(await client.locator('#dialog').isVisible(), true)
  }
  return client
}
async function extend(client) {
  await client
    .locator('#files')
    .setInputFiles(payload('tree.txt', 'Sommerfest\n  Einladungen', 'text/plain'))
}
async function mixed(hostURL, guestURL) {
  const host = await open(hostURL)
  const hash = await start(host)
  const guest = await enter(guestURL, hash, 37)
  const current = hostURL === url ? host : guest
  const older = hostURL === url ? guest : host
  await current.locator('#modes').waitFor({ state: 'attached' })
  assert.equal(await older.locator('#modes').count(), 0)
  await guest.keyboard.press('Control+a')
  await guest.keyboard.press('Control+d')
  await count(host, 74)
  const shared = await project(host)
  assert.equal(shared.version, 1)
  await same(guest, shared)
  await extend(current)
  await current.locator('#toast').filter({ hasText: 'aktualisieren' }).waitFor()
  await same(host, shared)
  await same(guest, shared)
  console.log(
    host === current ? 'Current host with earlier guest' : 'Earlier host with current guest',
    'edited the version one document, refused incompatible import',
  )
  await guest.close()
  await host.waitForFunction(() => document.querySelectorAll('#people .avatar').length === 1)
  if (host === current) {
    await extend(host)
    await count(host, 77)
    const advanced = await project(host)
    assert.equal(advanced.version, 2)
    const refused = await enter(previous, hash, 0)
    await refused.close()
    const newer = await enter(url, hash, 77)
    await same(newer, advanced)
    await newer.close()
    console.log(
      'After upgrade the old client received no content, an updated guest received all 77 objects',
    )
  }
  await host.close()
}
try {
  await mixed(url, previous)
  await mixed(previous, url)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
