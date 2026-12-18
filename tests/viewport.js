import assert from 'node:assert/strict'
import {
  launch,
  page,
  count,
  menu,
  tick,
  project,
  same,
  payload,
  engine,
  errors,
} from './support.js'

const b = await launch()
try {
  const p = await page(b, { width: 1340, height: 840, noGL: true })
  const click = (id) => p.locator('#' + id).click()
  const camera = () =>
    p.locator('#stage').evaluate((n) => [n.style.backgroundPosition, n.style.backgroundSize])
  const checkFit = async () => {
    await tick(p)
    const { right, limit } = await p.evaluate(() => {
      const canvas = document.querySelector('#stage canvas[data-renderer="canvas"]')
      const ctx = canvas.getContext('2d')
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
      let right = 0
      for (let i = 3; i < data.length; i += 4)
        if (data[i]) right = Math.max(right, ((i - 3) / 4) % canvas.width)
      return {
        right: (right / canvas.width) * canvas.clientWidth,
        limit: document.querySelector('#panel').getBoundingClientRect().left,
      }
    })
    assert.ok(
      right > limit / 2 && right < limit - 8,
      'Fitted content reaches ' + right + ' with panel at ' + limit,
    )
  }
  await click('workspace')
  await click('tab-templates')
  await click('template-mindmap')
  await count(p, 25)
  const board = await project(p)
  await checkFit()
  await click('mode-mindmap')
  await click('fit')
  await checkFit()
  const fitted = await camera()
  await click('mode-diagram')
  await click('mode-mindmap')
  await tick(p)
  assert.deepEqual(await camera(), fitted, 'Mode switch preserves camera')
  await click('closePanel')
  await tick(p)
  assert.notDeepEqual(await camera(), fitted, 'Fitted drawing can use the whole screen again')
  await same(p, board)
  await menu(p, 'Auswahl und Formate …')
  await p.locator('#outputFormat').selectOption('md')
  assert.ok(await p.locator('#treeView').isVisible(), 'The preview includes the exported outline')
  assert.match(
    await p.locator('#treeView').textContent(),
    /Sommerfest\n +[-•] Ort und Zeit\n +[-•] Hof reservieren/,
  )
  await click('close')
  await click('in')
  await tick(p)
  const manual = await camera()
  await click('workspace')
  await click('closePanel')
  await tick(p)
  assert.deepEqual(await camera(), manual, 'Manual navigation is never overridden')

  const images = await p.evaluate(() =>
    ['#ff0000', '#0000ff'].map((color, i) => {
      const c = document.createElement('canvas')
      c.width = c.height = 64
      const ctx = c.getContext('2d')
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 64, 64)
      return { type: 'image', id: 'image' + i, x: 5000 * i, w: 400, h: 400, src: c.toDataURL() }
    }),
  )
  const data = {
    type: 'CollaborationDraw',
    version: 2,
    items: images,
    records: images.map((item, i) => ({
      id: 's' + i,
      kind: 'section',
      name: i ? 'Blau' : 'Rot',
      home: !i,
      order: i,
      members: [item.id],
    })),
  }
  await p.locator('#load').setInputFiles(payload('Bilder.cdraw', data))
  await click('confirm')
  await count(p, 2)
  await menu(p, 'Auswahl und Formate …')
  await p.locator('#outputRange').selectOption({ label: 'Abschnitt · Blau' })
  await tick(p)
  await p.locator('#saveOutput:enabled').waitFor()
  const previewBlue = await p
    .locator('#outputView')
    .evaluate((c) => c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data[0])
  assert.ok(previewBlue < 30, 'Off-screen images must be visible in the selected export preview')
  await click('close')
  await p.setViewportSize({ width: 320, height: 568 })
  await menu(p, 'Auswahl und Formate …')
  await tick(p)
  const room = await p.locator('#outputRange').evaluate((n) => {
    const ctx = document.createElement('canvas').getContext('2d')
    ctx.font = getComputedStyle(n).font
    return n.clientWidth - ctx.measureText(n.selectedOptions[0].textContent).width
  })
  assert.ok(room >= 24, 'Enough width to read dropdown value and arrow, free width ' + room)
  await click('close')
  assert.deepEqual(errors, [])
  console.log(
    engine,
    'panel-aware fit, manual camera preserved, complete export preview, compact menu',
  )
} finally {
  await b.close()
}
