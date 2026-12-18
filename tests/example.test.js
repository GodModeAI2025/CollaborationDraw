import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { project, visible } from '../src/model/board.js'
import { ordered } from '../src/model/structure.js'
import { test } from 'node:test'
import { parseFile } from '../src/importers/index.js'

test('the public team example opens with three slides, a working tree, linked drawings and calculated quantities', async () => {
  const source = await readFile(
    new URL('../public/examples/sommerfest.cdraw', import.meta.url),
    'utf8',
  )
  const { board } = parseFile(source, 'sommerfest.cdraw')
  assert.deepEqual(board, JSON.parse(source))
  const sections = ordered(board, 'section')
  assert.equal(sections.length, 3)
  assert.ok(sections[0].home)
  assert.deepEqual(
    new Set(sections.flatMap((s) => s.members)),
    new Set(board.items.map((e) => e.id)),
  )
  assert.equal(board.items.filter((i) => i.topic).length, 13)
  assert.equal(board.items.filter((i) => i.type === 'note').length, 3)
  const byText = new Map(board.items.filter((i) => i.text).map((i) => [i.text, i.id]))
  for (const [from, to] of [
    ['Idee', 'Test'],
    ['Test', 'Feedback'],
  ]) {
    assert.ok(byText.has(from) && byText.has(to))
    assert.ok(
      board.items.some(
        (e) => e.type === 'arrow' && e.from === byText.get(from) && e.to === byText.get(to),
      ),
    )
  }
  assert.ok(board.items.some((e) => e.type === 'pen'))
  const badge = (items) => visible(items).find((i) => i.binding).text
  assert.equal(badge(board.items), '72')
  const changed = board.items.map((i) =>
    i.cell?.col === 1 && i.text === '6' ? { ...i, text: '8' } : i,
  )
  assert.equal(badge(project(board.title, changed, board.sketch, board.records).items), '96')
})
