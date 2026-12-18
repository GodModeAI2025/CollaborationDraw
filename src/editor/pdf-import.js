import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist/build/pdf.mjs'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { MAX_BYTES } from '../model/board.js'
import { pageSet, range } from '../importers/pages.js'
import { $ } from './icons.js'

GlobalWorkerOptions.workerSrc = worker

async function pageCanvas(pdf, number, limit) {
  const page = await pdf.getPage(number)
  try {
    const { width, height } = page.getViewport({ scale: 1 })
    if (!Number.isFinite(width + height) || Math.min(width, height) <= 0)
      throw Error('Ungültige Seitengröße.')
    const viewport = page.getViewport({ scale: limit / Math.max(width, height) })
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(viewport.width))
    canvas.height = Math.max(1, Math.round(viewport.height))
    await page.render({ canvas, viewport, background: '#fff' }).promise
    return canvas
  } finally {
    page.cleanup()
  }
}
export async function choosePdf(ui, file, current) {
  if (file.size > 48 * 1024 * 1024)
    throw Error('Bitte eine PDF-Datei bis 48 MB wählen oder die Datei vorher teilen.')
  const assets = new URL('pdfjs/', document.baseURI).href
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: assets + 'cmaps/',
    standardFontDataUrl: assets + 'standard_fonts/',
    iccUrl: assets + 'iccs/',
    wasmUrl: assets + 'wasm/',
    useSystemFonts: false,
    stopAtErrors: true,
    maxImageSize: 24000000,
    canvasMaxAreaInBytes: 64 * 1024 * 1024,
  })
  try {
    const pdf = await task.promise
    if (!pdf.numPages) throw Error('Leere PDF.')
    return await selectPages(ui, pdf, current)
  } catch (e) {
    throw Error(
      e.name === 'PasswordException'
        ? 'Bitte eine PDF-Datei ohne Passwort wählen.'
        : 'PDF konnte nicht gelesen werden. Bitte eine gültige Datei ohne Passwort wählen.',
    )
  } finally {
    await task.destroy()
  }
}
function selectPages(ui, pdf, current) {
  ui.modal(
    'PDF-Seiten auswählen',
    '<div id="pdfImport">' +
      '<p id="pdfSummary"></p>' +
      '<div class="line"><label>Seiten<input id="pageRange" value="1" autocomplete="off" placeholder="z. B. 2, 4-6" maxlength="240" aria-describedby="pdfSummary"></label>' +
      '<label>Auflösung<select id="pageResolution">' +
      '<option value="600">600 px</option><option value="900">900 px</option><option value="1200" selected>1.200 px</option><option value="1800">1.800 px</option><option value="2400">2.400 px</option>' +
      '</select></label></div>' +
      '<canvas id="pdfThumb" class="localPreview" role="img" hidden></canvas>' +
      '<p id="pdfHint" role="status"></p>' +
      '<p class="foot">Jede ausgewählte Seite wird als Bild in einem eigenen Abschnitt fixiert. Im Raum sehen alle diese Bilder. Die PDF-Datei bleibt auf diesem Gerät.</p>' +
      '<div class="row"><button id="cancelPdf" class="secondary">Abbrechen</button><div class="flex"></div><button id="insertPages" class="primary">Einfügen</button></div>' +
      '</div>',
  )
  const input = $('pageRange'),
    size = $('pageResolution'),
    insert = $('insertPages')
  const dialog = $('dialog'),
    root = $('pdfImport'),
    hint = $('pdfHint'),
    preview = $('pdfThumb')
  $('pdfSummary').textContent =
    pdf.numPages +
    ' ' +
    (pdf.numPages === 1 ? 'Seite' : 'Seiten') +
    (pdf.numPages > 1
      ? ' · Zum Beispiel ' + (pdf.numPages >= 5 ? '1, 3-5' : '1-' + pdf.numPages) + '.'
      : '.') +
    ' Die Auflösung gilt für die lange Bildkante.'
  const active = () => dialog.open && root.isConnected
  return new Promise((resolve) => {
    let chosen = null,
      busy = false,
      timer,
      sequence = 0
    function close() {
      if (active()) return
      clearTimeout(timer)
      dialog.removeEventListener('close', close)
      root.remove()
      resolve(chosen)
    }
    dialog.addEventListener('close', close)
    $('cancelPdf').onclick = ui.closeModal
    function update() {
      const stamp = ++sequence
      clearTimeout(timer)
      preview.hidden = true
      let pages
      try {
        pages = range(input.value, pdf.numPages)
      } catch (e) {
        hint.textContent = e.message
        return
      }
      const label = 'Vorschau der Seite ' + pages[0]
      hint.textContent = label + ' · ' + pages.length + ' ausgewählt'
      timer = setTimeout(async () => {
        try {
          const pic = await pageCanvas(pdf, pages[0], 550)
          if (!active() || stamp !== sequence || busy) return
          preview.width = pic.width
          preview.height = pic.height
          preview.getContext('2d').drawImage(pic, 0, 0)
          preview.setAttribute('aria-label', label)
          preview.hidden = false
        } catch {
          if (active() && stamp === sequence && !busy)
            hint.textContent = 'Vorschau der Seite konnte nicht geladen werden.'
        }
      }, 180)
    }
    input.oninput = update
    insert.onclick = async () => {
      if (busy) return
      clearTimeout(timer)
      sequence++
      busy = input.disabled = size.disabled = insert.disabled = true
      try {
        const pages = range(input.value, pdf.numPages)
        const images = []
        let bytes = 0
        for (const number of pages) {
          hint.textContent = 'Seite ' + number + ' wird vorbereitet …'
          const canvas = await pageCanvas(pdf, number, +size.value)
          if (!active()) return
          const src = canvas.toDataURL('image/jpeg', 0.9)
          if (!src.startsWith('data:image/jpeg;base64,'))
            throw Error('Seite konnte nicht als Bild gespeichert werden.')
          images.push({ number, src, width: canvas.width, height: canvas.height })
          canvas.width = canvas.height = 1
          bytes += src.length
          if (bytes > MAX_BYTES)
            throw Error('8 MB überschritten. Bitte Auflösung oder Seitenzahl verringern.')
        }
        const board = pageSet(images, current)
        chosen = {
          board,
          warnings: new Set(['Ausgewählte PDF-Seiten als fixierte Bilder eingefügt']),
        }
        ui.closeModal()
      } catch (e) {
        if (!active()) return
        hint.textContent = /Seit|Auflösung|Projekt|Einträge/.test(e.message)
          ? e.message
          : 'Die Seite konnte nicht gelesen werden. Bitte eine andere wählen.'
        if (e.message.includes('Auflösung') && size.selectedIndex > 0) {
          size.selectedIndex--
          hint.textContent += ' Eine kleinere Auflösung ist vorausgewählt.'
        }
      } finally {
        busy = input.disabled = size.disabled = insert.disabled = false
      }
    }
    update()
    input.select()
  })
}
