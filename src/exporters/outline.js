import { zipSync, strToU8 } from 'fflate'
import { uid } from '../model/board.js'
import { outlineRows } from '../model/tree.js'
import { xml } from './xml.js'

export function exportRows(items) {
  const ids = new Set(items.filter((e) => e.topic).map((e) => e.id))
  const topics = items
    .filter((e) => e.topic)
    .map((e) => (ids.has(e.topic.parent) ? e : { ...e, topic: { order: e.topic.order } }))
  return outlineRows(topics)
}
export function outlineFile(items, format) {
  const rows = exportRows(items)
  if (!rows.length) throw Error('Keine Themen ausgewählt.')
  if (format === 'md') {
    const lines = rows.map(
      ({ item, depth }) =>
        '  '.repeat(depth) +
        '- ' +
        (item.text || 'Thema').replace(/\r?\n/g, ' ').replace(/([\\\[\]<>*_~\x60])/g, '\\$1'),
    )
    return new Blob([lines.join('\n') + '\n'], { type: 'text/markdown;charset=utf-8' })
  }
  const roots = [],
    path = []
  for (const { item, depth } of rows) {
    const topic = { id: uid(), title: item.text || 'Thema', class: 'topic' }
    if (!depth) roots.push(topic)
    else {
      const parent = path[depth - 1]
      parent.children ??= { attached: [] }
      parent.children.attached.push(topic)
    }
    path[depth] = topic
  }
  if (format === 'mm') {
    function write(n) {
      return (
        '<node TEXT="' +
        xml(n.title) +
        '" ID="ID_' +
        n.id +
        '">' +
        (n.children?.attached || []).map(write).join('') +
        '</node>'
      )
    }
    const main =
      roots.length === 1
        ? roots[0]
        : { id: uid(), title: 'Übersicht', children: { attached: roots } }
    return new Blob(['<map version="1.0.1">' + write(main) + '</map>'], { type: 'application/xml' })
  }
  if (format !== 'xmind') throw Error('Unbekanntes Format.')
  const sheets = roots.map((rootTopic) => ({
    id: uid(),
    class: 'sheet',
    title: rootTopic.title,
    rootTopic,
  }))
  const json = (value) => strToU8(JSON.stringify(value))
  const zip = zipSync({
    'content.json': json(sheets),
    'metadata.json': json({ creator: { name: 'CollaborationDraw' }, activeSheetId: sheets[0].id }),
    'manifest.json': json({ 'file-entries': { 'content.json': {}, 'metadata.json': {} } }),
  })
  return new Blob([zip], { type: 'application/zip' })
}
