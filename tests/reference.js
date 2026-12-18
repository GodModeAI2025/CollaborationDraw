// Optional, local-only import checks with exports from the original projects.
// The fixture directory is supplied by the tester. No source artwork is bundled.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { engine, launch, page, project, png, count, same, clean, errors } from './support.js'

const folder = process.env.REFERENCE_DIR
if (!folder) throw Error('Set REFERENCE_DIR as described in docs/TESTS.md')
const fixture = (name) => join(folder, name)
const b = await launch()
try {
  const p = await page(b)
  const upload = async (...names) => p.locator('#files').setInputFiles(names.map(fixture))
  await upload('ablauf.drawio.png', 'ablauf.drawio.svg')
  await count(p, 6)
  const sample = await project(p)
  assert.deepEqual(
    sample.items.map((e) => e.text),
    ['', 'Idee', 'Test', '', 'Idee', 'Test'],
  )
  for (const i of [0, 3]) {
    assert.equal(sample.items[i].from, sample.items[i + 1].id)
    assert.equal(sample.items[i].to, sample.items[i + 2].id)
  }
  console.log(engine, 'Both real draw.io exports match including endpoints')
  await clean(p)
  for (const name of ['test_embedded_v1', 'smiley_embedded_v2']) {
    await upload(name + '.png', name + '.svg')
    await count(p, 2)
    const { items } = await project(p)
    assert.ok(items[0].text && items[0].text === items[1].text)
    assert.ok(items.every((item) => item.type === 'text'))
    await clean(p)
    console.log(name, 'PNG and SVG agree, editable text')
  }
  const raw = JSON.parse(await readFile(fixture('scene.excalidraw'), 'utf8'))
  const present = raw.elements.filter((e) => !e.isDeleted)
  const labels = present.filter((e) => e.type === 'text' && e.containerId)
  await upload('scene.excalidraw')
  await count(p, present.length - labels.length)
  const scene = await project(p)
  const notes = scene.items.filter((e) => e.type === 'note')
  assert.equal(notes.length, 2, 'Sticky note shapes should not be lost')
  assert.ok(notes.every((e) => e.text && e.fill !== 'transparent'))
  assert.equal(scene.items.filter((e) => e.type === 'arrow' && e.from && e.to).length, 7)
  for (const e of present.filter((e) => e.type === 'text'))
    assert.ok(scene.items.some((item) => item.text === (e.originalText || e.text)))
  for (const e of scene.items)
    for (const id of [e.from, e.to]) if (id) assert.ok(scene.items.some((item) => item.id === id))
  assert.ok((await png(p)).length > 2000)
  await p.reload()
  await count(p, scene.items.length)
  await same(p, scene)
  console.log(
    'Excalidraw scene:',
    present.length,
    'source entries,',
    labels.length,
    'bound labels,',
    scene.items.length,
    'editable objects, both sticky notes and seven bound arrows',
  )
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
