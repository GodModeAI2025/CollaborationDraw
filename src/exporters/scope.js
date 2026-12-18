import { ordered } from '../model/structure.js'

// Capture the scene once, using exactly the local visibility of the editor.
// No session or discussion state is passed to the format writers.
export function outputPages(editor, range) {
  const scene = editor.scene()
  let pages
  if (range === 'selection') pages = [{ items: scene.filter((e) => editor.selected.has(e.id)) }]
  else if (range === 'visible') pages = [{ items: scene }]
  else {
    pages = ordered(editor.board, 'section')
      .filter((r) => range === 'slides' || range === 'section:' + r.id)
      .map((r) => {
        const ids = new Set(r.members)
        return { name: r.name, items: scene.filter((e) => ids.has(e.id)) }
      })
  }
  if (!pages.length) throw Error('Keine Abschnitte vorhanden.')
  if (pages.some((s) => !s.items.length))
    throw Error(
      range === 'selection'
        ? 'Bitte zuerst sichtbare Objekte auswählen.'
        : range === 'visible'
          ? 'Keine sichtbaren Objekte.'
          : 'Mindestens ein Abschnitt ist leer oder ausgeblendet. Bitte die Ansicht prüfen.',
    )
  return pages
}
export function notices(items, format) {
  const notices = []
  if (['drawio', 'excalidraw'].includes(format)) {
    notices.push(
      'Grundformen, Texte und gebundene Pfeile bleiben bearbeitbar. Stil und Abstände können abweichen.',
    )
    if (items.some((e) => e.symbol || ['illustration', 'note'].includes(e.type)))
      notices.push('Spezialsymbole und Notizen werden als Grundformen ausgegeben.')
    if (items.some((e) => e.topic || e.cell || e.binding || e.lock || e.layer || e.group))
      notices.push(
        'Gliederung, Sperren, Ebenen und Tabellenlogik entfallen. Sichtbare Werte bleiben.',
      )
    if (items.some((e) => e.points))
      notices.push('Führung, Stift und Pfeilspitzen können abweichen.')
  } else if (['md', 'mm', 'xmind'].includes(format)) {
    const count = items.filter((e) => e.topic).length
    if (!count) throw Error('Bitte zuerst eine Mindmap anlegen oder die passenden Themen wählen.')
    notices.push(
      count +
        ' Themen. Nur Titel und Hierarchie werden ausgegeben. Querverbindungen und andere Formen entfallen.',
    )
    if (format === 'mm') notices.push('Mehrere Wurzeln erhalten eine gemeinsame Überschrift.')
  } else if (format === 'svg')
    notices.push(
      'Vektorgrafik mit Text und Pfaden. Skizzenlinien werden geglättet. Fotos und Illustrationen bleiben Rasterbilder.',
    )
  else if (format === 'pdf')
    notices.push('Eine Bildseite pro Ansicht oder Abschnitt. Der Text ist gerastert.')
  else notices.push('Rasterbild mit weißem Hintergrund.')
  return notices.join(' ')
}
