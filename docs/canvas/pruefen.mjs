// Optional checks for the proposal only. The normal application build stays untouched.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { parseFile } from '../../src/importers/index.js'
import { visible, visualBounds } from '../../src/model/board.js'
import {
  launch,
  page,
  count,
  same,
  png,
  project,
  settled,
  errors,
  tick,
  file,
  engine,
} from '../../tests/support.js'

const asset = (path) => new URL(path, import.meta.url)
const update = process.argv.includes('--aktualisieren')
const editor = process.argv.includes('--editor')
const matrix = (await readFile(asset('UMFANG.md'), 'utf8'))
  .split('\n')
  .filter((line) => /^\| [0-9][0-9] \|/.test(line))
  .map((line) =>
    line
      .split('|')
      .slice(1, -1)
      .map((s) => s.trim()),
  )
assert.equal(matrix.length, 30)
matrix.forEach((row, i) => {
  assert.equal(row.length, 7)
  assert.ok(row.every(Boolean))
  assert.equal(row[0], String(i + 1).padStart(2, '0'))
})
const html = asset('Vorschlag.html')
if (update) {
  const source = await readFile(html, 'utf8')
  const json = JSON.stringify(matrix, null, 2).replaceAll('<', '\\u003c').replace(/^/gm, '      ')
  const target = source.replace(
    /<script id="data" type="application\/json">[\s\S]*?<\/script>/,
    () => '<script id="data" type="application/json">\n' + json + '\n    </script>',
  )
  await writeFile(html, target)
  await mkdir(asset('beispiele/'), { recursive: true })
}
const browser = await launch()
const states = ['Whiteboard', 'Diagramm', 'Mindmap']
const files = []
const click = (p, id) => p.locator('#' + id).click()
const mode = (p, name) => p.locator('[data-mode="' + name + '"]').click()
const download = async (p) => file(p, () => click(p, 'download'))
try {
  const p = await browser.newPage({ viewport: { width: 1290, height: 940 } })
  p.setDefaultTimeout(7500)
  const requests = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url())
  })
  await p.goto(html.href)
  assert.deepEqual(await p.locator('#data').evaluate((n) => JSON.parse(n.textContent)), matrix)
  assert.equal(await p.locator('.entry').count(), 30)
  let relationships
  for (const compact of [false, true]) {
    await p.setViewportSize({ width: compact ? 390 : 1290, height: compact ? 844 : 940 })
    for (const name of states) {
      await mode(p, name)
      if (!compact && update && name === 'Mindmap')
        await p.locator('#example').screenshot({ path: fileURLToPath(asset('Vorschau.png')) })
      const { name: filename, buffer } = await download(p)
      const scene = parseFile(buffer.toString(), filename).board
      const box = visualBounds(visible(scene.items))
      assert.equal(box.h > box.w, compact, 'The downloaded orientation must match the preview')
      assert.equal(filename, name + (compact ? '-hoch' : '') + '.cdraw')
      const lines = visible(scene.items).filter((e) => e.points)
      const topics = scene.items.filter((e) => !e.points)
      assert.equal(lines.length, 12)
      assert.equal(topics.length, 13)
      assert.ok(
        lines.every(
          (e) => topics.some((t) => t.id === e.from) && topics.some((t) => t.id === e.to),
        ),
      )
      const shape = scene.items.map(({ id, text, from, to }) => [id, text, from, to])
      relationships ??= shape
      assert.deepEqual(shape, relationships)
      const path = asset('beispiele/' + filename)
      if (update) await writeFile(path, JSON.stringify(JSON.parse(buffer), null, 2) + '\n')
      assert.deepEqual(JSON.parse(await readFile(path)), JSON.parse(buffer))
      files.push({ path, scene, compact })
    }
  }
  console.log(
    engine,
    'Three editable views in portrait and landscape, identical topic IDs, labels and bindings.',
  )
  for (const width of [320, 390, 480, 651, 768, 1080, 1366]) {
    await p.setViewportSize({ width, height: 844 })
    for (const name of states) {
      await mode(p, name)
      await tick(p)
      const fit = await p.evaluate(() => {
        const nodes = [...document.querySelectorAll('#board button')]
        const boxes = nodes.map((n) => n.getBoundingClientRect())
        return (
          nodes.length === 13 &&
          document.documentElement.scrollWidth <= innerWidth &&
          nodes.every(
            (n) => n.scrollWidth <= n.clientWidth + 1 && n.scrollHeight <= n.clientHeight + 1,
          ) &&
          boxes.every((a, i) =>
            boxes
              .slice(i + 1)
              .every(
                (b) =>
                  a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top,
              ),
          )
        )
      })
      assert.ok(fit, name + ' at ' + width + 'px')
    }
  }
  console.log('21 mode and viewport combinations fit.')
  await p.setViewportSize({ width: 390, height: 844 })
  const card = p.locator('button[data-key=first0]')
  await card.click()
  const sample = 'Plan <A> & "B"'
  await p.locator('#rename').fill(sample)
  for (const name of states) {
    await mode(p, name)
    assert.equal(await card.textContent(), sample)
    const { buffer } = await download(p)
    assert.equal(JSON.parse(buffer).items.find((x) => x.id === 'first0').text, sample)
  }
  await click(p, 'reset')
  assert.equal(await card.textContent(), 'Hof reservieren')
  assert.equal(await p.locator('#rows input:checked').count(), 5)
  for (const [scope, n] of Object.entries({ Kern: 15, Ausbau: 10, Gesondert: 4, Web: 1 })) {
    await p.locator('#scope').selectOption(scope)
    assert.equal(await p.locator('.entry:visible').count(), n)
    assert.equal(await p.locator('#rows input:checked').count(), 5)
  }
  await p.locator('#scope').selectOption('')
  await p.locator('#phase').selectOption('Mindmap')
  assert.equal(await p.locator('.entry:visible').count(), 3)
  await p.locator('#scope').selectOption('Ausbau')
  assert.equal(await p.locator('.entry:visible').count(), 1)
  await p.locator('#q').fill('FreeMind')
  const row = p.locator('.entry:visible')
  assert.equal(await row.count(), 1)
  await row.locator('summary').click()
  assert.equal(await row.locator('.description p:visible').count(), 3)
  await row.locator('input').check()
  const selected = await file(p, () => click(p, 'save'))
  const markdown = selected.buffer.toString()
  assert.equal(markdown.match(/^## /gm)?.length, 6)
  assert.ok(markdown.includes('FreeMind') && !markdown.includes(sample))
  assert.ok(markdown.includes('Ausbau · 3 · Mindmap'))
  await click(p, 'suggested')
  assert.equal(await p.locator('#scope').inputValue(), '')
  assert.equal(await p.locator('.entry:visible').count(), 5)
  assert.equal(await p.locator('#rows input:checked').count(), 5)
  for (let n = 0; n < 5; n++) await p.locator('.entry:visible input').first().uncheck()
  assert.ok(await p.locator('#save').isDisabled())
  assert.ok(await p.locator('#empty').isVisible())
  assert.deepEqual(requests, [])
  await p.close()
  console.log(
    'Renaming, file download, search, selection, plan export and no HTTP requests in the preview.',
  )
  if (editor) {
    for (const { path, scene, compact } of files) {
      const tab = await page(browser, compact ? { width: 390, height: 844, touch: true } : {})
      await tab.locator('#load').setInputFiles(fileURLToPath(path))
      await count(tab, 25)
      await same(tab, scene)
      const image = await png(tab)
      assert.ok(image.length > 10000)
      if (engine === 'chromium') {
        const fallback = await page(browser, { noGL: true, touch: true, width: 390, height: 844 })
        await fallback.locator('#load').setInputFiles(fileURLToPath(path))
        await count(fallback, 25)
        await same(fallback, scene)
        assert.equal(
          await fallback.locator('#stage canvas').getAttribute('data-renderer'),
          'canvas',
        )
        assert.ok(image.equals(await png(fallback)), 'Both rendering paths must yield the same PNG')
        await fallback.close()
      }
      await click(tab, 'sketch')
      assert.ok(!image.equals(await png(tab)))
      await click(tab, 'undo')
      await same(tab, scene)
      await tab.locator('#files').setInputFiles([fileURLToPath(path), fileURLToPath(path)])
      await count(tab, 75)
      const after = await project(tab)
      for (let i = 0; i < 75; i += 25) {
        const entries = after.items.slice(i, i + 25)
        const ids = new Set(entries.filter((e) => !e.points).map((e) => e.id))
        assert.equal(entries.filter((e) => e.points && ids.has(e.from) && ids.has(e.to)).length, 12)
      }
      await click(tab, 'undo')
      await same(tab, scene)
      await settled(tab)
      await tab.reload()
      await count(tab, 25)
      await same(tab, scene)
      console.log(
        scene.title,
        compact ? 'portrait' : 'landscape',
        'editor roundtrip, PNG, style change, 2 imports, undo and reload.',
      )
      await tab.close()
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
