import { Graph } from './graph.js'
import { fills } from '../model/board.js'
const forms = [
  ['([', '])', { radius: 40, symbol: 'terminal' }],
  ['[(', ')]', { symbol: 'database' }],
  ['((', '))', { type: 'ellipse', w: 112, h: 112 }],
  ['[', ']', {}],
  ['(', ')', { radius: 14 }],
  ['{', '}', { type: 'diamond', h: 112, fill: fills[5] }],
]
const clean = (s) =>
  s
    .trim()
    .replace(/^"(.*)"$/, '$1')
    .replace(/<br\s*\/?>/gi, '\n')
// Intentionally a parser for a small flowchart subset. No HTML renderer,
// link activation, instructions, imports or executable script are evaluated.
export function mermaid(source) {
  let direction,
    number = 0
  const definitions = new Map(),
    edges = []
  const fail = () => {
    throw Error('Mermaid · Zeile ' + number + ' wird nicht unterstützt.')
  }
  for (const raw of source.split(/\r\n?|\n/)) {
    number++
    if (raw.trim().startsWith('%%') && !raw.trim().startsWith('%%{')) continue
    if (raw.length > 16000) fail()
    for (let rest of raw.split(';')) {
      rest = rest.trim()
      if (!rest) continue
      if (!direction) {
        const header = /^(?:flowchart|graph)\s+(TD|TB|LR|RL|BT)$/i.exec(rest)
        if (!header) fail()
        direction = header[1].toUpperCase()
        continue
      }
      function read() {
        const id = /^[\p{L}\d_]+(?:-[\p{L}\d_]+)*/u.exec(rest)?.[0]
        if (!id || /^(?:click|style|class|classDef|end|subgraph|linkStyle|direction)$/.test(id))
          fail()
        rest = rest.slice(id.length).trim()
        let spec
        for (const [open, close, attrs] of forms)
          if (rest.startsWith(open)) {
            const end = rest.indexOf(close, open.length)
            if (end < 0 || end > 8000) fail()
            spec = { text: clean(rest.slice(open.length, end)), ...attrs }
            rest = rest.slice(end + close.length).trim()
            break
          }
        if (!definitions.has(id)) definitions.set(id, { text: id })
        if (spec) definitions.set(id, spec)
        if (definitions.size + edges.length > 3000) fail()
        return id
      }
      let from = read()
      while (rest) {
        const arrow = /^(-->|---|-\.->|==>|--\s+(.+?)\s+-->)/.exec(rest)
        if (!arrow) fail()
        rest = rest.slice(arrow[0].length).trim()
        let text = arrow[2] || ''
        if (rest.startsWith('|')) {
          const end = rest.indexOf('|', 1)
          if (end < 0) fail()
          text = rest.slice(1, end)
          rest = rest.slice(end + 1).trim()
        }
        const to = read()
        edges.push({ from, to, text: clean(text), mark: arrow[1] })
        from = to
      }
    }
  }
  if (!direction || !definitions.size) fail()
  const graph = new Graph()
  const parents = new Map(),
    next = new Map(),
    level = new Map()
  for (const id of definitions.keys()) {
    parents.set(id, 0)
    next.set(id, [])
  }
  for (const { from, to } of edges) {
    next.get(from).push(to)
    parents.set(to, parents.get(to) + 1)
  }
  const queue = [...definitions.keys()].filter((key) => !parents.get(key))
  const seen = new Set()
  function visit(id) {
    if (seen.has(id)) return
    seen.add(id)
    const depth = level.get(id) || 0
    for (const to of next.get(id))
      if (!seen.has(to)) {
        level.set(to, Math.max(level.get(to) || 0, depth + 1))
        parents.set(to, parents.get(to) - 1)
        if (!parents.get(to)) queue.push(to)
      }
  }
  for (const id of queue) visit(id)
  for (const id of definitions.keys()) visit(id)
  const across = ['LR', 'RL'].includes(direction),
    reverse = ['BT', 'RL'].includes(direction)
  const slots = new Map(),
    totals = new Map()
  for (const id of definitions.keys()) {
    const d = level.get(id) || 0
    slots.set(id, totals.get(d) || 0)
    totals.set(d, slots.get(id) + 1)
  }
  for (const [id, spec] of definitions) {
    const d = level.get(id) || 0
    const column = d * (reverse ? -1 : 1)
    const row = slots.get(id) - (totals.get(d) - 1) / 2
    graph.add(id, {
      w: 166,
      h: 82,
      fill: fills[2],
      ...spec,
      x: (across ? column : row) * 255,
      y: (across ? row : column) * 188,
    })
  }
  for (const { from, to, text, mark } of edges)
    graph.connect(from, to, {
      type: mark === '---' ? 'line' : 'arrow',
      text,
      dash: mark === '-.->',
      width: mark === '==>' ? 4 : 2,
    })
  return graph.items()
}
