// Optional, local checks. Axe cannot evaluate real assistive technology or
// all of the moving canvas. Check both the board and its alternative controls.
import { launch, page, tick, count, menu, engine, errors } from './support.js'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const path = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const b = await launch()
try {
  const seen = new Set()
  let checks = 0
  for (const width of [1340, 390, 320]) {
    const p = await page(b, {
      width,
      height: width === 320 ? 568 : 844,
      touch: width < 600,
      noGL: true,
    })
    await p.addScriptTag({ path })
    const click = (id) => p.locator('#' + id).click()
    const audit = async (name) => {
      await tick(p)
      // Measure settled styles, after finite color transitions have ended.
      await p.evaluate(() =>
        Promise.allSettled(
          document
            .getAnimations()
            .filter(
              (a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity,
            )
            .map((a) => a.finished),
        ),
      )
      const issues = await p.evaluate(async () => {
        const report = await window.axe.run(document, {
          runOnly: {
            type: 'tag',
            values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
          },
        })
        return report.violations.flatMap((v) =>
          v.nodes.map((n) => [v.id, n.target.join(' '), n.failureSummary]),
        )
      })
      for (const [kind, target, summary] of issues) {
        const signature = JSON.stringify([kind, target, summary])
        if (seen.has(signature)) continue
        seen.add(signature)
        console.log(width, name, kind, target, summary.replace(/\s+/g, ' ').slice(0, 250))
      }
      checks++
    }
    await audit('start')
    await click('workspace')
    for (const id of ['workshop', 'objects', 'templates']) {
      await click('tab-' + id)
      await audit(id)
    }
    await click('template-mindmap')
    await count(p, 25)
    await click('mode-mindmap')
    await p.locator('#outline [role=treeitem]').first().click()
    await audit('mindmap')
    for (const id of ['structure', 'slides', 'discussion']) {
      await click('tab-' + id)
      await audit(id)
    }
    await click('mode-diagram')
    await p.locator('#stencils button').first().waitFor()
    await audit('diagram')
    await click('closePanel')
    await menu(p, 'Auswahl und Formate …')
    await audit('output')
    await click('close')
    await click('share')
    await audit('share')
    await click('close')
    await p.close()
  }
  console.log(engine, checks, 'automated accessibility checks,', seen.size, 'distinct issues')
  assert.deepEqual(errors, [])
  assert.equal(seen.size, 0)
} finally {
  await b.close()
}
