import assert from 'node:assert/strict'
import { project, tick } from './support.js'
import { visible, pathPoints } from '../src/model/board.js'
export async function teamDiagram({ host, direct, mobile, click, fill, close, check }) {
  const all = [host, direct, mobile]
  const wait = async (p, id, value) => {
    await p.waitForFunction(
      ([id, value]) => {
        const cell = [...document.querySelectorAll('#dataCell option')].find((o) => o.value === id)
        return cell?.textContent.endsWith(' · ' + value)
      },
      [id, value],
    )
  }
  const pick = async (p, id) => {
    await p.locator('#dataCell').selectOption({ value: id })
    await click(p, 'chooseCell')
  }
  for (const p of all) {
    await click(p, 'workspace')
    await click(p, 'mode-diagram')
  }
  await click(host, 'code')
  await click(host, 'sampleMermaid')
  await click(host, 'makeFlow')
  const initial = await check(65)
  const gateway = initial.items.find((e) => e.text === 'Freigabe?')
  assert.ok(gateway)
  await click(direct, 'tab-objects')
  await fill(direct, 'objectSearch', 'Freigabe?')
  await direct.locator('#objectList button').first().click()
  await close(direct)
  await direct.keyboard.press('Shift+ArrowDown')
  async function moved(p) {
    for (let i = 0; i < 20; i++) {
      const board = await project(p)
      const current = board.items.find((e) => e.id === gateway.id)
      if (current.y === gateway.y + 10) {
        const paths = visible(board.items).filter((e) => e.from === gateway.id)
        assert.equal(paths.length, 2)
        for (const edge of paths) {
          const path = pathPoints(edge)
          for (let j = 1; j < path.length; j++)
            assert.ok(path[j].x === path[j - 1].x || path[j].y === path[j - 1].y)
        }
        return
      }
      await tick(p)
    }
    assert.fail('Guest move missing')
  }
  await moved(host)
  await moved(mobile)
  await click(direct, 'workspace')
  await click(direct, 'mode-diagram')
  for (const p of all) await click(p, 'tables')
  await fill(host, 'dataText', 'ID;Anzahl;Preis;Wert\nA;4;3;0\nB;1;2;0')
  await click(host, 'makeTable')
  const board = await check(77)
  const cells = board.items.filter((e) => e.cell)
  const [x, y, z] = cells.slice(5, 8).map((e) => e.id)
  await pick(host, z)
  await fill(host, 'formula', '=B*C')
  await click(host, 'setFormula')
  await Promise.all(all.map((p) => wait(p, z, '12')))
  await pick(direct, x)
  await pick(mobile, y)
  await fill(direct, 'cellText', '5')
  await fill(mobile, 'cellText', '6')
  await Promise.all([click(direct, 'saveCell'), click(mobile, 'saveCell')])
  await Promise.all(all.map((p) => wait(p, z, '30')))
  await check(77)
  await click(direct, 'undo')
  await Promise.all(all.map((p) => wait(p, z, '24')))
  await check(77)
  await host.locator('#sortField').selectOption('1')
  await click(host, 'sortTable')
  await click(host, 'exampleBpmn')
  const sorted = await check(86)
  const value = sorted.items.find((e) => e.id === y)
  assert.equal(value.text, '6')
  assert.ok(value.y > sorted.items.find((e) => e.id === cells[9].id).y)
  for (const p of all) await close(p)
  console.log(
    'Orthogonal guest move, parallel table edits and derived values, selective undo, sorting, BPMN in all clients',
  )
}
