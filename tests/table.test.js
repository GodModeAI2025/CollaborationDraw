import test from 'node:test'
import assert from 'node:assert/strict'
import { project, copyGraph, visible } from '../src/model/board.js'
import { parseFile } from '../src/importers/index.js'
import { apply, normalize, inverse } from '../src/model/changes.js'
const csv = 'ID;Stück;Preis;Summe\r\n"A;1";4;2,5;\r\n"B""2";1;10;20'
const grid = () => parseFile(csv, 'Liste.csv').board
test('quoted CSV imports, duplicate identifiers and unsafe row shapes', () => {
  const board = grid()
  assert.equal(board.version, 2)
  assert.equal(board.items.length, 12)
  assert.equal(board.items[4].text, 'A;1')
  assert.equal(board.items[8].text, 'B"2')
  assert.equal(board.items[4].cell.row, board.items[7].cell.row)
  assert.equal(board.items[0].cell.column, board.items[8].cell.column)
  assert.equal(parseFile('Name\tZahl\nA\t2\nB\t10', 'Daten.tsv').board.items.length, 6)
  for (const value of [
    'ID,X\nA,1\nA,2',
    'ID;Z\nA;1;2',
    'ID;ID\nX;Y',
    'A,B\ns,"broken',
    'ID,S\n,3',
    'A,B\ns,1\ns,2',
  ])
    assert.throws(() => parseFile(value, 'Test.csv'))
})
test('CSV preview updates one row by key, retains formula targets and sorts whole rows without changing IDs', async () => {
  const board = grid()
  const { refreshTable, sortTable } = await import('../src/model/tables.js')
  const table = board.items[0].cell.table
  const set = refreshTable(board.items, table, 'ID;Stück;Preis;Summe\n"A;1";5;2,5;')
  assert.deepEqual(
    set.map((e) => e.id),
    [board.items[5].id],
  )
  const next = apply(board, normalize({ set, remove: [] }))
  const sort = normalize({ set: sortTable(next.items, table, 1, false), remove: [] })
  const sorted = apply(next, sort)
  assert.equal(sorted.items[4].text, 'A;1')
  assert.ok(sorted.items[4].y > sorted.items[8].y)
  assert.equal(sorted.items[4].y, sorted.items[5].y)
  assert.deepEqual(apply(sorted, inverse(next, sort)), next)
  const added = refreshTable(next.items, table, 'ID;Stück;Preis;Summe\nNeu;2;3;')
  assert.equal(added.length, 4)
  assert.throws(() => refreshTable(next.items, table, 'ID;Stück;Preis;Summe\nNeu;2;3;\nNeu;3;5;'))
  assert.throws(() => refreshTable(next.items, table, 'ID;Stück\nNeu;2'))
})
test('formula and binding values derive from the same cells, reject cycles and never execute input', () => {
  const board = grid(),
    cells = board.items
  const amount = { ...cells[7], formula: '=B*(C+1)', rule: { min: 12, fill: '#bff1df' } }
  const badge = { type: 'rect', binding: amount.id, text: 'Reserve' }
  const a = project('Demo', [...cells.slice(0, 7), amount, ...cells.slice(8), badge])
  const display = visible(a.items)
  assert.equal(display[7].text, '14')
  assert.equal(display[7].fill, '#bff1df')
  assert.equal(display[12].text, '14')
  const copy = copyGraph(a.items).items
  assert.notEqual(copy[0].cell.table, cells[0].cell.table)
  assert.equal(copy[7].cell.column, copy[3].cell.column)
  assert.equal(copy[12].binding, copy[7].id)
  assert.equal(visible(project('Kopie', copy).items)[12].text, '14')
  const one = copyGraph([display[7]]).items[0]
  assert.equal(one.cell, undefined)
  assert.equal(one.formula, undefined)
  assert.equal(one.text, '14')
  for (const formula of ['=globalThis()', '=D+1', '=Z', '=B/0', '=B*C+'])
    assert.throws(() =>
      project(
        'Kaputt',
        cells.map((e, i) => (i === 7 ? { ...e, formula } : e)),
      ),
    )
  assert.throws(() =>
    project(
      'Kreis',
      cells.map((e, i) => (i === 5 ? { ...e, formula: '=D' } : i === 7 ? amount : e)),
    ),
  )
  const raw = parseFile('ID,B\nQ,=globalThis()', 'Unberechnet.csv').board
  assert.equal(visible(raw.items)[3].text, '=globalThis()')
})

test('a visible badge still displays the derived value when the source table is on a hidden layer', () => {
  const table = grid().items
  table[7].formula = '=B*C'
  const board = project('Demo', [
    ...table,
    { type: 'rect', text: 'Titel', binding: table[7].id, rule: { min: 9, fill: '#cfe6ff' } },
  ])
  const shown = visible(board.items, new Set(table.map((e) => e.id)))
  assert.equal(shown.length, 1)
  assert.equal(shown[0].text, '10')
  assert.equal(shown[0].fill, '#cfe6ff')
  assert.equal(board.items.at(-1).text, 'Titel')
})
