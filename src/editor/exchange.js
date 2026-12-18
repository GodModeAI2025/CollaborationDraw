import { $ } from './icons.js'
import { ordered } from '../model/structure.js'
import { outputPages, notices } from '../exporters/scope.js'
import { preview } from './preview.js'
import { exportRows } from '../exporters/outline.js'

export function exchange(ui) {
  const { editor } = ui
  ui.modal(
    'Auswahl und Formate',
    `
 <div id="exchange">
 <div class="line"><label>Format<select id="outputFormat">
  <option value="png">PNG · Bild</option><option value="pdf">PDF · Seiten</option><option value="svg">SVG · Vektorgrafik</option>
  <option value="md">Markdown</option><option value="mm">FreeMind</option><option value="xmind">XMind</option>
  <option value="drawio">draw.io</option><option value="excalidraw">Excalidraw</option>
 </select></label>
 <label>Inhalt<select id="outputRange"><option value="visible">Sichtbares Board</option>
 <option value="selection">Auswahl</option><option value="slides">Alle Abschnitte</option></select></label></div>
 <pre id="treeView" hidden aria-label="Gliederung im Export" tabindex="0"></pre>
 <canvas class="localPreview" id="outputView" width="1440" height="780" role="img" aria-label="Exportvorschau"></canvas>
 <div id="outputNav" class="line"><button class="secondary" id="backPage">Zurück</button><span id="outputPage"></span><button class="secondary" id="nextPage">Weiter</button></div>
 <p id="outputInfo" role="status"></p><p id="lossReport"></p>
 <p class="foot">Kommentare, Chat, Zeiger und unveröffentlichte Ideen entfallen. Für die spätere Bearbeitung das Projekt separat sichern.</p>
 <div class="row"><button id="cancelOutput" class="secondary">Abbrechen</button><div class="flex"></div><button id="saveOutput" class="primary">Herunterladen</button></div>
 </div>`,
  )
  const range = $('outputRange'),
    format = $('outputFormat')
  const save = $('saveOutput'),
    info = $('outputInfo'),
    canvas = $('outputView'),
    report = $('lossReport')
  const tree = $('treeView')
  let pages,
    index,
    stamp,
    sequence = 0,
    busy = false
  const sections = ordered(editor.board, 'section')
  for (const row of sections) range.add(new Option('Abschnitt · ' + row.name, 'section:' + row.id))
  range.options[1].disabled = !editor.visibleSelection.length
  if (!range.options[1].disabled) range.value = 'selection'
  async function view() {
    if (busy) return
    const page = pages[index],
      id = ++sequence
    const outline = ['md', 'mm', 'xmind'].includes(format.value)
    save.disabled = true
    canvas.hidden = tree.hidden = true
    $('outputNav').hidden = pages.length === 1
    $('outputPage').textContent = index + 1 + ' / ' + pages.length + ' · ' + (page.name || 'Board')
    $('backPage').disabled = !index
    $('nextPage').disabled = index >= pages.length - 1
    if (outline) {
      tree.textContent = exportRows(page.items)
        .map(
          ({ item, depth }) =>
            '  '.repeat(depth) + '• ' + (item.text || 'Thema').replace(/\r?\n/g, ' '),
        )
        .join('\n')
      tree.hidden = false
      tree.scrollTop = 0
    } else {
      try {
        await editor.stage.loadImages(page.items)
        if (id !== sequence || !canvas.isConnected || !$('dialog').open) return
        preview(canvas, page.items, editor.stage)
        canvas.hidden = false
      } catch {
        if (id === sequence)
          info.textContent = 'Ein Bild konnte nicht geladen werden. Bitte die Auswahl prüfen.'
        return
      }
    }
    save.disabled = false
  }
  $('backPage').onclick = () => {
    if (index > 0 && !busy) {
      index--
      view()
    }
  }
  $('nextPage').onclick = () => {
    if (index < pages.length - 1 && !busy) {
      index++
      view()
    }
  }
  function update() {
    sequence++
    tree.hidden = true
    range.options[2].disabled = format.value !== 'pdf' || !sections.length
    if (range.value === 'slides' && range.options[2].disabled) range.value = 'visible'
    save.disabled = true
    canvas.hidden = true
    $('outputNav').hidden = true
    report.textContent = ''
    try {
      pages = outputPages(editor, range.value)
      const items = pages.flatMap((p) => p.items)
      report.textContent = notices(items, format.value)
      if (['md', 'mm', 'xmind'].includes(format.value))
        pages[0].items = items.filter((e) => e.topic)
      index = 0
      stamp = editor.board
      info.textContent =
        pages.length > 1
          ? pages.length + ' Seiten in Präsentationsreihenfolge'
          : pages[0].items.length + ' Objekte im Export'
      view()
    } catch (e) {
      info.textContent = e.message
    }
  }
  format.onchange = range.onchange = update
  $('cancelOutput').onclick = ui.closeModal
  save.onclick = async () => {
    if (stamp !== editor.board && JSON.stringify(stamp) !== JSON.stringify(editor.board)) {
      update()
      info.textContent = 'Das Board wurde geändert. Bitte die neue Vorschau prüfen.'
      return
    }
    const ext = format.value,
      items = pages[0].items
    busy = save.disabled = range.disabled = format.disabled = true
    info.textContent = 'Export wird erstellt …'
    try {
      let blob
      if (ext === 'png') blob = await editor.stage.png(items)
      else if (ext === 'pdf')
        blob = await (
          await import('../exporters/pdf.js')
        ).exportPDF(pages, editor.stage, (n, total) => {
          if (!canvas.isConnected || !$('dialog').open) throw Error('Ausgabe abgebrochen.')
          info.textContent = 'Seite ' + n + ' von ' + total
        })
      else if (ext === 'svg') blob = (await import('../exporters/svg.js')).svgFile(items)
      else if (ext === 'excalidraw' || ext === 'drawio') {
        const writer = await import('../exporters/originals.js')
        blob = ext === 'drawio' ? writer.drawioFile(items) : writer.excalidrawFile(items)
      } else blob = (await import('../exporters/outline.js')).outlineFile(items, ext)
      if (!canvas.isConnected || !$('dialog').open) return
      ui.download(blob, ext)
      ui.closeModal()
    } catch (e) {
      info.textContent = e.message || 'Export fehlgeschlagen.'
    } finally {
      busy = save.disabled = range.disabled = format.disabled = false
    }
  }
  update()
}
