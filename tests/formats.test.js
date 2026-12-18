import test from 'node:test'
import assert from 'node:assert/strict'
import { parseFile, readDrawing } from '../src/importers/index.js'

test('Mermaid flowcharts produce standalone nodes and routed labeled arrows', () => {
  const source =
    'flowchart LR\n A([Start]) --> B{Weiter?}\n B -->|Ja| C[(Archiv)]\n B -- Nein --> D((Ende))\n C -.-> D'
  const { board } = parseFile(source, 'Plan.mmd')
  const shapes = board.items.filter((e) => !e.points),
    edges = board.items.filter((e) => e.from)
  assert.equal(shapes.length, 4)
  assert.equal(edges.length, 4)
  assert.deepEqual(
    shapes.map((e) => e.text),
    ['Start', 'Weiter?', 'Archiv', 'Ende'],
  )
  assert.equal(shapes[1].type, 'diamond')
  assert.equal(shapes[2].symbol, 'database')
  assert.equal(shapes[3].type, 'ellipse')
  assert.equal(edges[1].text, 'Ja')
  assert.equal(edges[2].text, 'Nein')
  assert.equal(edges[3].dash, true)
  assert.equal(edges[1].to, shapes[2].id)
  assert.ok(shapes[0].x < shapes[1].x)
  assert.ok(edges.every((e) => e.ortho))
  const cycle = parseFile('graph TD; A["Ort"] --> B(Aufgabe) --> A; B --- C', 'Map.mermaid').board
  assert.equal(cycle.items.filter((e) => e.type === 'line').length, 1)
  assert.equal(cycle.items.length, 6)
})
test('unhandled Mermaid directives fail with line numbers before mutating a board', () => {
  for (const unsupported of [
    'click B "https://example.org"',
    'subgraph Area',
    'style B fill:red',
    '%%{init:{}}%%',
  ]) {
    assert.throws(() => parseFile('flowchart TD\nA-->B\n' + unsupported, 'Test.mmd'), /Zeile 3/)
  }
})
test('Gliffy labels, layers and endpoints, no hidden node or remote image', () => {
  const shape = (id, x, label, more = {}) => ({
    id,
    x,
    y: 5,
    width: 160,
    height: 80,
    graphic: { type: 'Shape', Shape: { tid: 'rectangle', fillColor: '#ffffff' } },
    children: [{ graphic: { type: 'Text', Text: { html: '<p>' + label + '</p>' } } }],
    ...more,
  })
  const edge = {
    id: 5,
    graphic: {
      type: 'Line',
      Line: {
        controlPath: [
          [10, 10],
          [200, 10],
        ],
        endArrow: 1,
      },
    },
    constraints: {
      startConstraint: { StartPositionConstraint: { nodeId: 1 } },
      endConstraint: { EndPositionConstraint: { nodeId: 2 } },
    },
  }
  const json = {
    stage: {
      layers: [{ id: 'secret', visible: false }],
      objects: [
        shape(1, 0, 'A'),
        shape(2, 340, 'B'),
        shape(3, 222, 'PRIVAT', { layerId: 'secret' }),
        shape(4, 77, 'PRIVAT', { hidden: true }),
        edge,
      ],
    },
  }
  const { board, warnings } = parseFile(JSON.stringify(json), 'Probe.gliffy')
  assert.equal(board.items.length, 3)
  assert.ok(warnings.size)
  assert.ok(!JSON.stringify(board).includes('PRIVAT'))
  const path = board.items.find((e) => e.from)
  assert.equal(path.to, board.items.find((e) => e.text === 'B').id)
})
test('unsupported Office files explain local alternatives', async () => {
  await assert.rejects(readDrawing(new File(['file'], 'Plan.docx')), /PDF/)
})
