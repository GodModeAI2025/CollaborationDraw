import assert from 'node:assert/strict'
import { launch, page, tick, count, project, engine, errors } from './support.js'

const sizes = [
  [320, 568],
  [360, 720],
  [375, 812],
  [390, 844],
  [391, 850],
  [412, 860],
  [430, 900],
  [455, 850],
  [456, 850],
  [540, 720],
  [660, 720],
  [720, 900],
  [721, 800],
  [768, 1024],
  [820, 1180],
  [1024, 768],
  [1160, 700],
  [1280, 720],
  [1440, 900],
  [568, 320],
  [667, 375],
  [844, 390],
  [932, 430],
  [920, 600],
  [721, 596],
  [821, 611],
  [1024, 640],
  [980, 700],
]
const b = await launch()
try {
  const p = await page(b, { touch: true, width: 390, height: 844, noGL: true })
  const problems = []
  for (const mode of ['sample', 'selected', 'selected-live']) {
    if (mode === 'selected') {
      await p.setViewportSize({ width: 390, height: 844 })
      await p.locator('#empty').tap()
      await p.locator('[data-tool=rect]').tap()
      await p.touchscreen.tap(155, 350)
      await p.locator('#actions').waitFor()
    }
    if (mode === 'selected-live')
      await p.evaluate(() => {
        document.querySelector('#title').textContent =
          'Test einer langen Bezeichnung über mehrere Wörter'
        const people = document.querySelector('#people')
        for (let i = 0; i < 7; i++) people.append(people.firstElementChild.cloneNode(true))
        document.querySelector('#share span').textContent = 'Live · 8'
      })
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height })
      await tick(p)
      const findings = await p.evaluate(() => {
        const blocks = [...document.querySelectorAll('header,.bar:not(#menu)')].filter(
          (e) => e.getBoundingClientRect().width > 0,
        )
        const errs = []
        for (const e of blocks) {
          const r = e.getBoundingClientRect()
          if (
            r.x < -0.5 ||
            r.y < -0.5 ||
            r.right > innerWidth + 0.5 ||
            r.bottom > innerHeight + 0.5 ||
            e.scrollWidth - e.clientWidth > 1 ||
            e.scrollHeight - e.clientHeight > 1
          )
            errs.push([
              e.id || e.tagName,
              'overflow',
              e.scrollWidth - e.clientWidth,
              e.scrollHeight - e.clientHeight,
            ])
          for (const other of blocks.slice(blocks.indexOf(e) + 1)) {
            const s = other.getBoundingClientRect(),
              x = Math.min(r.right, s.right) - Math.max(r.left, s.left),
              y = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top)
            if (x > 0.5 && y > 0.5) errs.push([e.id, other.id, Math.round(x), Math.round(y)])
          }
        }
        return errs
      })
      if (findings.length) problems.push([mode, width, height, findings])
    }
  }
  assert.deepEqual(problems.slice(0, 8), [])
  console.log(engine, sizes.length, 'window sizes, sample, selection and 8-avatar toolbar layout')
  await p.close()
  const m = await page(b, { touch: true, width: 390, height: 844 })
  await m.locator('#empty').tap()
  await m.locator('[data-tool=rect]').tap()
  await m.touchscreen.tap(185, 350)
  await count(m, 1)
  await m.locator('#sketch').tap()
  assert.equal((await project(m)).items[0].rough, true)
  await m.locator('#precise').tap()
  assert.equal((await project(m)).items[0].rough, false)
  await m.locator('[data-tool=select]').tap()
  await m.touchscreen.tap(185, 350)
  await m.touchscreen.tap(185, 350)
  await m.locator('#typing').fill('Mobil')
  await m.keyboard.press('Enter')
  assert.equal((await project(m)).items[0].text, 'Mobil')
  await m.locator('#duplicate').tap()
  await count(m, 2)
  await m.locator('#delete').tap()
  await count(m, 1)
  await m.locator('#undo').tap()
  await count(m, 2)
  await m.locator('#redo').tap()
  await count(m, 1)
  await m.locator('[data-tool=select]').tap()
  await m.locator('#sketch').tap()
  assert.equal((await project(m)).sketch, true)
  await m.locator('#palette').tap()
  await m.locator('#menu button[aria-label="#2271bb"]').tap()
  await m.locator('[data-tool=ellipse]').tap()
  await m.touchscreen.tap(160, 545)
  await count(m, 2)
  assert.equal((await project(m)).items[1].stroke, '#2271bb')
  await m.locator('#share').tap()
  const duplicates = await m.evaluate(() => {
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id)
    return ids.filter((id, i) => ids.indexOf(id) !== i)
  })
  assert.deepEqual(duplicates, [], 'Invitation controls must have their own IDs')
  await m.locator('#username').fill('Mira')
  await m.locator('#automatic').uncheck()
  await m.locator('#routeHint').filter({ hasText: 'Nur direkt' }).waitFor()
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
    [844, 390],
  ]) {
    await m.setViewportSize({ width, height })
    await tick(m)
    assert.ok(
      await m
        .locator('#dialog')
        .evaluate(
          (n) =>
            n.scrollWidth <= n.clientWidth + 1 &&
            n.getBoundingClientRect().bottom <= innerHeight + 1,
        ),
    )
    await m.locator('#connect').scrollIntoViewIfNeeded()
    assert.ok(
      await m.locator('#connect').evaluate((n) => {
        const r = n.getBoundingClientRect()
        return r.top >= 0 && r.bottom <= innerHeight + 1
      }),
    )
  }
  await m.locator('#close').tap()
  await m.setViewportSize({ width: 390, height: 844 })
  await tick(m)
  console.log(
    'Touch styles, double tap label, editing, history, portrait and landscape session dialog',
  )
  if (b.browserType().name() === 'chromium') {
    const session = await m.context().newCDPSession(m)
    const touch = (type, coords) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: coords.map(([x, y], id) => ({ x, y, id })),
      })
    await m.locator('#percent').tap()
    await tick(m)
    for (const tool of ['eraser', 'rect', 'text']) {
      await m.locator('[data-tool=' + tool + ']').tap()
      const before = await project(m)
      await touch('touchStart', [
        [185, 350],
        [240, 350],
      ])
      await touch('touchMove', [
        [135, 350],
        [290, 350],
      ])
      await touch('touchEnd', [])
      await tick(m)
      await m.locator('#typing').waitFor({ state: 'hidden' })
      assert.ok(parseInt(await m.locator('#percent').innerText()) > 180)
      assert.ok(
        JSON.stringify(await project(m)) === JSON.stringify(before),
        'Pinching with ' + tool + ' changed objects',
      )
      await m.locator('#percent').tap()
      await tick(m)
    }
    console.log('Two-finger zoom preserves objects with eraser, text and rectangle active')
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
