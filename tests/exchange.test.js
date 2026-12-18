import assert from 'node:assert/strict'
import { test } from 'node:test'
import { element, project, visible } from '../src/model/board.js'
import { readDrawing, parseFile } from '../src/importers/index.js'

test('exchange scopes follow the local view, selection and presentation order and drop non-graphic records', async () => {
  const { outputPages } = await import('../src/exporters/scope.js')
  const board = project(
    'Demo',
    [
      { type: 'rect', id: 'a', text: 'Form A' },
      { type: 'note', id: 'b', text: 'Notiz B' },
      { type: 'ellipse', id: 'c', text: 'Invisible' },
    ],
    false,
    [
      { id: 'c1', kind: 'thread', text: 'PRIVATE COMMENT', target: 'a' },
      { id: 's1', kind: 'section', order: 2, name: 'A', members: ['a', 'c'] },
      { id: 's2', kind: 'section', order: 1, name: 'B', members: ['b'] },
    ],
  )
  const scope = {
    board,
    scene: () => visible(board.items.slice(0, 2)),
    selected: new Set(['a', 'c']),
  }
  const all = outputPages(scope, 'slides')
  assert.deepEqual(
    all.map((s) => s.items.map((e) => e.id)),
    [['b'], ['a']],
  )
  assert.deepEqual(
    outputPages(scope, 'selection')[0].items.map((e) => e.id),
    ['a'],
  )
  assert.equal(outputPages(scope, 'section:s2')[0].items[0].id, 'b')
  assert.ok(!JSON.stringify(all).includes('PRIVATE COMMENT'))
  assert.throws(() => outputPages({ ...scope, selected: new Set() }, 'selection'))
})
test('selected PDF pages are bounded, ordered and explicit', async () => {
  const { range } = await import('../src/importers/pages.js')
  assert.deepEqual(range('2, 4-6, 4', 6), [2, 4, 5, 6])
  for (const source of ['', '0', '*', '2-1', '1,2.4', '3,9', '5-500000'])
    assert.throws(() => range(source, 6))
})
test('Markdown, FreeMind and XMind use the same tree and omit unselected ancestors', async () => {
  const { outlineFile } = await import('../src/exporters/outline.js')
  const data = parseFile('Fest\n  Ort & Anfahrt\n    Park\n  Musik', 'Fest.txt').board
  const branch = data.items.filter((e) => ['Ort & Anfahrt', 'Park'].includes(e.text))
  const md = await outlineFile(branch, 'md').text()
  assert.equal(md.trimEnd(), '- Ort & Anfahrt\n  - Park')
  assert.equal(parseFile(md, 'Ast.md').board.items.filter((e) => e.topic).length, 2)
  const xml = await outlineFile(branch, 'mm').text()
  assert.match(xml, /Ort &amp; Anfahrt/)
  assert.ok(!xml.includes('Fest'))
  const xmind = await readDrawing(new File([outlineFile(branch, 'xmind')], 'Ast.xmind'))
  assert.deepEqual(
    xmind.board.items.filter((e) => e.topic).map((e) => e.text),
    ['Ort & Anfahrt', 'Park'],
  )
})
test('basic Excalidraw shapes, text and bound arrows round-trip without the original document', async () => {
  const { excalidrawFile } = await import('../src/exporters/originals.js')
  const source = visible([
    element({ id: 'alpha', type: 'ellipse', text: 'Ort' }),
    element({ id: 'beta', type: 'diamond', text: 'Wohin?', x: 330 }),
    element({
      type: 'arrow',
      id: 'ab',
      from: 'alpha',
      to: 'beta',
      text: 'Weg',
      points: [
        [0, 0],
        [150, 15],
      ],
    }),
  ])
  const blob = excalidrawFile(source)
  const restored = parseFile(await blob.text(), 'Test.excalidraw').board
  assert.deepEqual(
    restored.items.map((e) => e.text),
    ['Ort', 'Wohin?', 'Weg'],
  )
  assert.equal(restored.items[2].from, restored.items[0].id)
  assert.equal(restored.items[2].to, restored.items[1].id)
  const partial = JSON.parse(await excalidrawFile([source[2]]).text())
  assert.equal(partial.elements[0].startBinding, null)
  assert.equal(partial.elements[0].endBinding, null)
})
test('PDF offsets point at the right object bytes even with binary images', async () => {
  const { pdfFile } = await import('../src/exporters/pdf.js')
  const pdf = pdfFile([
    { width: 12, height: 10, bytes: Uint8Array.of(255, 216, 123, 128, 255, 217) },
  ])
  const text = new TextDecoder('latin1').decode(await pdf.arrayBuffer())
  assert.match(text, /^%PDF-1\./)
  const index = Number(text.match(/startxref\s+(\d+)/)[1])
  assert.equal(text.slice(index, index + 4), 'xref')
  const rows = text.slice(index).split('\n')
  const n = Number(rows[1].split(' ')[1])
  for (let i = 1; i < n; i++)
    assert.ok(text.slice(Number(rows[2 + i].slice(0, 10))).startsWith(i + ' 0 obj'))
})

test('a topic with Markdown delimiters still has its original text after a file exchange', async () => {
  const { outlineFile } = await import('../src/exporters/outline.js')
  const text = 'Plan [A] <Test> *ja* \\ _B_'
  const board = parseFile(text, 'input.txt').board
  const md = await outlineFile(board.items, 'md').text()
  assert.ok(!md.includes('<Test>'))
  assert.equal(parseFile(md, 'output.md').board.items[0].text, text)
})
test('new sections append in their own order, without replacing an existing home section', async () => {
  const { mergeFiles } = await import('../src/importers/index.js')
  const board = project('Live', [{ id: 'a', type: 'rect' }], false, [
    { id: 'p', kind: 'section', name: 'Bisher', order: 17, home: true, members: ['a'] },
  ])
  const file = new File(
    [
      JSON.stringify(
        project('Import', [{ id: 'x', type: 'note' }], false, [
          { id: 'one', kind: 'section', name: 'Erste', order: 0, home: true, members: ['x'] },
          { id: 'two', kind: 'section', name: 'Zweite', order: 1, members: ['x'] },
        ]),
      ),
    ],
    'Test.cdraw',
  )
  const { records } = await mergeFiles([file, file], board)
  assert.deepEqual(
    records.sort((a, b) => a.order - b.order).map((r) => [r.order, r.name]),
    [
      [18, 'Erste'],
      [19, 'Zweite'],
      [20, 'Erste'],
      [21, 'Zweite'],
    ],
  )
  assert.ok(!records.some((r) => r.home))
})
test('cancelled PDF import discards even already prepared files, including their sections', async () => {
  const { mergeFiles } = await import('../src/importers/index.js')
  const board = project('Live')
  let prior
  const result = await mergeFiles(
    [new File(['Map'], 'topic.txt'), new File(['%PDF-'], 'paper.pdf')],
    board,
    async (_file, partial) => {
      prior = partial
      return null
    },
  )
  assert.equal(result, null)
  assert.equal(board.items.length, 0)
  assert.equal(prior.items.length, 1)
})
test('an Excalidraw arrow label is centered on its path even with unequal orthogonal legs', async () => {
  const { excalidrawFile } = await import('../src/exporters/originals.js')
  const { line } = await import('../src/model/board.js')
  const path = line(
    [
      [0, 0],
      [18, 0],
      [18, 48],
      [150, 48],
    ],
    { type: 'arrow', text: 'Weiter' },
  )
  const { elements } = JSON.parse(await excalidrawFile([element(path)]).text())
  const points = elements[0].points
  assert.equal(points.length % 2, 1)
  assert.deepEqual(points[(points.length - 1) / 2], [51, 48])
  assert.deepEqual(points.at(-1), [150, 48])
})

test('only chosen PDF page pixels reach the drawing, with a lower-resolution retry before changing it', async () => {
  const { pageSet } = await import('../src/importers/pages.js')
  const board = project('Live')
  const page = {
    number: 2,
    src: 'data:image/jpeg;base64,ABCD',
    width: 1200,
    height: 600,
    source: 'UNSENT',
  }
  const imported = pageSet([page], board)
  assert.deepEqual(
    imported.items.map((e) => [e.type, e.w, e.h, e.lock]),
    [['image', 960, 480, 'position']],
  )
  assert.ok(!JSON.stringify(imported).includes('UNSENT'))
  assert.deepEqual(imported.records[0].members, [imported.items[0].id])
  const full = project('L', [
    { type: 'image', src: 'data:image/png;base64,' + 'a'.repeat(8 * 1024 * 1024 - 700) },
  ])
  assert.throws(() => pageSet([page], full), /Auflösung/)
  assert.equal(full.items.length, 1)
})

test('draw.io reads embedded raster styles with a comma separator, without a second style token', async () => {
  const { drawioFile } = await import('../src/exporters/originals.js')
  const png = element({ type: 'image', src: 'data:image/png;base64,ABCD+/==' })
  const file = await drawioFile([png]).text()
  assert.ok(file.includes('shape=image;image=data:image/png,ABCD+/==;'))
})
