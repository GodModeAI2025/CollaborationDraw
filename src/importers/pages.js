import { element, MAX_BYTES, project, uid } from '../model/board.js'

export function range(source, total) {
  const pages = new Set()
  const fail = () => {
    throw Error('Bitte vorhandene Seiten zwischen 1 und ' + total + ' wählen.')
  }
  for (const token of source.split(',')) {
    const m = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(token.trim())
    if (!m) fail()
    const first = Number(m[1]),
      last = Number(m[2] || m[1])
    if (!Number.isSafeInteger(last) || first < 1 || last > total || first > last) fail()
    for (let page = first; page <= last; page++) {
      pages.add(page)
      if (pages.size > 40) throw Error('Bitte höchstens 40 Seiten auf einmal auswählen.')
    }
  }
  return [...pages]
}

// Keep the document itself, its filename and metadata out of the model.
export function pageSet(pages, current) {
  const items = [],
    records = []
  let x = 0
  for (const { number, src, width, height } of pages) {
    const scale = 960 / Math.max(width, height)
    const image = element({
      type: 'image',
      src,
      w: width * scale,
      h: height * scale,
      x,
      lock: 'position',
      stroke: 'transparent',
    })
    items.push(image)
    records.push({
      id: uid(),
      kind: 'section',
      name: 'Seite ' + number,
      order: records.length,
      members: [image.id],
    })
    x += image.w + 80
  }
  const bytes = new Blob([JSON.stringify(current), JSON.stringify(items), JSON.stringify(records)])
    .size
  if (bytes > MAX_BYTES - 128)
    throw Error(
      'Das Projekt würde 8 MB überschreiten. Bitte eine kleinere Auflösung oder weniger Seiten wählen.',
    )
  return project('PDF-Seiten', items, false, records)
}
