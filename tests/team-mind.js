import assert from 'node:assert/strict'
import { same, tick, project } from './support.js'
export async function teamMind({ host, direct, mobile, click, fill, close, check }) {
  const all = [host, direct, mobile]
  const tree = (p) => p.locator('#outline [role=treeitem]')
  for (const p of all) {
    await click(p, 'workspace')
    await click(p, 'mode-mindmap')
  }
  await fill(host, 'outlineText', 'Fest\n  Ort\n    Park\n  Musik')
  await click(host, 'readOutline')
  const treeBoard = await check(32)
  await tree(mobile).first().click()
  await click(mobile, 'collapse')
  await mobile.locator('#stage[data-shown="26"]').waitFor()
  await host.locator('#stage[data-shown="32"]').waitFor()
  await tree(host).first().click()
  await click(host, 'previewLayout')
  await host.locator('#acceptLayout:enabled').waitFor()
  await same(direct, treeBoard)
  await tree(direct).nth(1).click()
  await fill(direct, 'topicName', 'Halle')
  await click(direct, 'renameTopic')
  await tree(host).filter({ hasText: 'Halle' }).waitFor()
  await click(host, 'acceptLayout')
  await host.locator('#previewInfo').filter({ hasText: 'geändert' }).waitFor()
  await click(host, 'cancelPreview')
  await click(host, 'previewLayout')
  await host.locator('#acceptLayout:enabled').waitFor()
  await click(mobile, 'mode-whiteboard')
  await click(mobile, 'tab-templates')
  await click(mobile, 'template-diagramm')
  await host.locator('#stage[data-count="57"]').waitFor()
  await click(host, 'acceptLayout')
  await host.locator('#dialog').waitFor({ state: 'hidden' })
  const already = treeBoard.items.find((e) => e.text === 'Park')
  for (const p of [mobile, direct]) {
    await p.waitForFunction(() => document.querySelector('#stage').dataset.count === '57')
    await tick(p)
  }
  const waitForSync = async (p, x) => {
    for (let i = 0; i < 20; i++) {
      const data = await project(p)
      if (data.items.find((e) => e.id === already.id).x === x) return
      await tick(p)
    }
    assert.fail('New tree position not received')
  }

  const shifted = (await project(host)).items.find((e) => e.id === already.id)
  assert.notEqual(shifted.x, already.x)
  for (const p of [mobile, direct]) await waitForSync(p, shifted.x)
  const done = await check(57)
  assert.ok(done.items.some((e) => e.topic && e.text === 'Halle'))
  await click(host, 'undo')
  for (const p of [mobile, direct]) await waitForSync(p, already.x)
  const original = await check(57)
  assert.ok(original.items.some((e) => e.topic && e.text === 'Halle'))
  for (const p of all) await close(p)
  console.log(
    'Private folding and preview, stale changes rejected, unrelated parallel insertion survives layout and undo',
  )
}
