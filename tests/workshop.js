import assert from 'node:assert/strict'
import {
  launch,
  page,
  count,
  project,
  same,
  errors,
  tick,
  engine,
  saved,
  drag,
  settled,
} from './support.js'
const browser = await launch()
try {
  for (const touch of [false, true]) {
    const p = await page(browser, touch ? { width: 390, height: 844, touch: true, noGL: true } : {})
    const click = (id) => p.locator('#' + id).click()
    assert.equal(
      await p.locator('#workspace').count(),
      1,
      'Workspace available on both screen sizes',
    )
    await click('empty')
    await click('workspace')
    await click('tab-templates')
    for (const thumbnail of await p.locator('.previewTemplate canvas').all()) {
      const painted = await thumbnail.evaluate((c) => {
        const pixels = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
        let visible = 0
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) visible++
        return visible
      })
      assert.ok(painted > 1000, 'Template overview must render cards and connections')
    }
    await click('template-whiteboard')
    await count(p, 25)
    const first = await project(p)
    assert.equal(first.items.filter((e) => e.from && e.to).length, 12)
    if (!touch) {
      // Replaying the same board (e.g. an acknowledgement in a live room)
      // while File.text resolves must not discard an otherwise valid import.
      for (const restore of [false, true]) {
        await p.evaluate(async (scene) => {
          const pending = new File([JSON.stringify(scene)], 'Kopie.cdraw')
          const files = new DataTransfer()
          files.items.add(pending)
          const input = document.querySelector('#files')
          input.files = files.files
          const original = input.files[0].text.bind(input.files[0])
          input.files[0].text = async () => {
            await new Promise((resolve) => (window.continueRead = resolve))
            return original()
          }
          input.dispatchEvent(new Event('change'))
        }, first)
        await click('sketch')
        if (restore) await click('undo')
        await p.evaluate(() => window.continueRead())
        await p.waitForFunction(
          () =>
            document.querySelector('#stage').dataset.count === '50' ||
            document.querySelector('#toast').innerText.includes('erneut importieren'),
        )
        assert.equal(
          (await project(p)).items.length,
          restore ? 50 : 25,
          'Only a meaningful board change cancels the import',
        )
        await click('undo')
        await same(p, first)
      }
    }
    await click('template-whiteboard')
    await count(p, 50)
    const second = await project(p)
    assert.equal(new Set(second.items.map((e) => e.id)).size, 50)
    await click('undo')
    await same(p, first)
    await click('tab-objects')
    await p.locator('#objectSearch').fill('Programm')
    await p.locator('#objectList button').first().click()
    await click('showObject')
    await p.keyboard.press('ArrowDown')
    await tick(p)
    const shifted = await project(p)
    assert.equal(
      shifted.items.find((e) => e.text === 'Programm').y,
      first.items.find((e) => e.text === 'Programm').y + 1,
    )
    await click('write')
    await p.locator('#typing').fill('Bühne')
    await p.keyboard.press('Enter')
    assert.ok((await project(p)).items.some((e) => e.text === 'Bühne'))
    await click('undo')
    await click('undo')
    await same(p, first)
    await p.locator('#stage').focus()
    await p.keyboard.press('m')
    await p.locator('#minimap').waitFor()
    await p.locator('#minimap').click({ position: { x: 30, y: 20 } })
    await same(p, first)
    await p.locator('#stage').focus()
    await p.keyboard.press('m')
    await p.locator('#minimap').waitFor({ state: 'hidden' })
    await click('workspace')
    await click('tab-workshop')
    await p.locator('#idea').fill('Noch privat')
    await click('keepIdea')
    await settled(p)
    assert.ok(!JSON.stringify(await saved(p)).includes('Noch privat'))
    await same(p, first)
    await click('publishIdeas')
    await count(p, 26)
    assert.equal((await project(p)).items.at(-1).text, 'Noch privat')
    await click('undo')
    await same(p, first)
    await click('laserTool')
    await drag(p, 170, 215, 220, 265)
    await p.locator('.laser-dot').first().waitFor()
    await p.locator('.laser-dot').first().waitFor({ state: 'hidden' })
    await p.keyboard.press('Escape')
    await same(p, first)
    await click('workspace')
    await click('tab-workshop')
    await click('highlighter')
    await drag(p, 170, 215, 220, 265)
    await count(p, 26)
    const pen = (await project(p)).items.at(-1)
    assert.equal(pen.type, 'pen')
    assert.ok(pen.opacity < 1 && pen.width > 10)
    await p.keyboard.press('Escape')
    await click('undo')
    await same(p, first)
    await p.close()
    console.log(
      engine,
      touch ? 'mobile' : 'desktop',
      'templates, keyboard object list, minimap, private notes, laser and marker',
    )
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
