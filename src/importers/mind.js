import { MAX_ITEMS } from '../model/board.js'
import { geometry, layout, MAX_DEPTH } from '../model/tree.js'
import { topic, topicLink } from '../model/topic.js'
import { xmlTree, children, child } from './archive.js'

const max = Math.floor(MAX_ITEMS / 2)
function fromText(text, markdown) {
  const levels = []
  let unit = 0
  for (const line of text.split(/\r\n?|\n/)) {
    if (!line.trim()) continue
    if (levels.length >= max) throw Error('Maximal 1.500 Themen')
    const marks = markdown && /^(#+)\s+/.exec(line)
    const whitespace = line.match(/^[\t ]*/)[0].replace(/\t/g, '  ').length
    if (whitespace && !unit) unit = whitespace
    const depth = marks ? marks[1].length - 1 : whitespace / (unit || 1)
    const title = (
      marks ? line.slice(marks[0].length) : line.trim().replace(/^(?:[-*+]|\d+[.)])\s+/, '')
    ).trim()
    levels.push({ depth, title: markdown ? title.replace(/\\([\\\[\]<>*_~\x60])/g, '$1') : title })
  }
  return levels
}
// Text and indentation only. Embedded objects, metadata, destinations and
// field instructions are skipped, never interpreted or inserted as HTML.
function rtf(text) {
  if (!text.startsWith('{\\rtf')) throw Error('Ungültige RTF-Datei')
  const stack = [],
    rows = []
  let state = { hide: false, level: 0, skip: 1 },
    line = '',
    skip = 0
  const ansi = new TextDecoder('windows-1252')
  function flush() {
    if (line.trim())
      rows.push({ depth: state.level + line.match(/^\t*/)[0].length, title: line.trim() })
    line = ''
    if (rows.length > max) throw Error('Maximal 1.500 Themen')
  }
  for (const m of text.matchAll(
    /\\(?:([a-z]+)(-?\d{1,8})? ?|'([0-9a-f]{2})|(.))|[{}]|[^\\{}\r\n]+/gi,
  )) {
    const [s, cmd, num, hex, escape] = m
    if (s === '{') {
      if (stack.length > 120) throw Error('RTF zu tief verschachtelt')
      stack.push(state)
      state = { ...state }
      continue
    }
    if (s === '}') {
      if (!stack.length) throw Error('Ungültige RTF-Datei')
      if (stack.length === 1) flush()
      state = stack.pop()
      continue
    }
    if (
      escape === '*' ||
      /^(?:fonttbl|colortbl|stylesheet|info|pict|object|header|footer|listtable|fldinst|generator|filetbl|datastore|themedata)$/.test(
        cmd,
      )
    )
      state.hide = true
    if (state.hide) continue
    if (cmd === 'par' || cmd === 'line') {
      flush()
      continue
    }
    if (cmd === 'uc') {
      state.skip = Math.min(10, Math.max(0, +num || 0))
      continue
    }
    if (cmd === 'u') {
      line += String.fromCharCode(+num)
      skip = state.skip
      continue
    }
    if (cmd === 'pard') {
      state.level = 0
      continue
    }
    if (cmd === 'outlinelevel') {
      state.level = +num === 9 ? 0 : +num
      continue
    }
    if (cmd === 'li') {
      state.level = Math.max(0, Math.round(+num / 360))
      continue
    }
    if (cmd && !['tab', 'emdash', 'endash'].includes(cmd)) continue
    const part = hex
      ? ansi.decode(new Uint8Array([parseInt(hex, 16)]))
      : escape || (cmd === 'tab' ? '\t' : cmd ? '-' : s)
    line += part.slice(skip)
    skip = Math.max(0, skip - part.length)
  }
  if (stack.length) throw Error('Unvollständige RTF-Datei')
  return rows
}
function structured(source, ext) {
  const rows = []
  function walk(n, depth, title, descendants) {
    if (!n || depth > MAX_DEPTH || rows.length >= max)
      throw Error('Ungültige oder zu große Mindmap')
    rows.push({ depth, title: title(n) || 'Thema' })
    const list = descendants(n)
    if (!Array.isArray(list)) throw Error('Ungültige Mindmap')
    for (const c of list) walk(c, depth + 1, title, descendants)
  }
  if (ext === 'xmind' && source.startsWith('[')) {
    const sheets = JSON.parse(source)
    for (const s of sheets)
      walk(
        s.rootTopic,
        0,
        (n) => n.title,
        (n) => n.children?.attached ?? [],
      )
  } else {
    const xml = xmlTree(source)
    if (ext === 'mm') {
      if (xml.localName !== 'map') throw Error('Ungültige FreeMind-Datei')
      for (const n of children(xml, 'node'))
        walk(
          n,
          0,
          (n) =>
            n.getAttribute('TEXT') ||
            children(n, 'richcontent').find((v) => v.getAttribute('TYPE') === 'NODE')?.textContent,
          (n) => children(n, 'node'),
        )
    } else if (ext === 'mmap') {
      for (const n of children(xml, 'OneTopic'))
        walk(
          child(n, 'Topic'),
          0,
          (n) => child(n, 'Text')?.getAttribute('PlainText'),
          (n) => children(child(n, 'SubTopics'), 'Topic'),
        )
    } else {
      for (const n of children(xml, 'sheet'))
        walk(
          child(n, 'topic'),
          0,
          (n) => child(n, 'title')?.textContent,
          (n) =>
            children(child(n, 'children'), 'topics')
              .filter((v) => !v.hasAttribute('type') || v.getAttribute('type') === 'attached')
              .flatMap((v) => children(v, 'topic')),
        )
    }
  }
  return rows
}
export function mindFile(source, ext, warnings) {
  const rows = ['md', 'txt'].includes(ext)
    ? fromText(source, ext === 'md')
    : ext === 'rtf'
      ? rtf(source)
      : structured(source, ext)
  if (!rows.length) throw Error('Keine Themen in der Datei')
  const path = [],
    items = [],
    order = new Map()
  let tint = 1
  for (const { title, depth } of rows) {
    if (!Number.isInteger(depth) || depth > MAX_DEPTH || depth > path.length || depth < 0)
      throw Error('Einrückung bitte ohne Sprünge und mit einheitlichen Schritten verwenden.')
    if (typeof title !== 'string' || !title.trim() || title.length > 8000)
      throw Error('Thementitel fehlt oder ist zu lang')
    path.length = depth
    const parent = path.at(-1),
      no = order.get(parent) || 0
    order.set(parent, no + 1)
    if (depth === 1) tint = (no % 5) + 1
    const { item } = topic(title.trim(), no, parent, { tint })
    items.push(item)
    path.push(item)
  }
  const positions = layout(geometry(items), 'branches')
  const index = new Map()
  items.forEach((e, i) => index.set(e.id, Object.assign(e, positions[i])))
  const links = items
    .filter((e) => e.topic.parent)
    .map((e) => topicLink(index.get(e.topic.parent), e))
  if (!['md', 'txt'].includes(ext))
    warnings.add(
      'Themen und Reihenfolge übernommen. Formatierung, Querverweise und Anhänge entfallen.',
    )
  return [...links, ...items]
}
