import { project, element, bounds, copyGraph, MAX_BYTES } from '../model/board.js'
import { textBox } from '../model/style.js'
import { related } from '../model/structure.js'
import { $ } from './icons.js'

const clipboardType = 'CollaborationDraw/clipboard'
const ignore = (e) =>
  !e.clipboardData ||
  $('dialog').open ||
  !$('typing').hidden ||
  e.target.matches?.('input,textarea,select,[contenteditable=true]')

// Use only the clipboard event initiated by the user. No background reads.
export function enableClipboard(editor, ingest, invitation) {
  const copy = (e) => {
    if (ignore(e) || !editor.selected.size) return
    const text = JSON.stringify({
      type: clipboardType,
      ...copyGraph(editor.visibleSelection, related(editor.board, editor.chosen)),
    })
    e.clipboardData.setData('text/plain', text)
    e.preventDefault()
    if (e.type === 'cut') editor.remove()
  }
  document.addEventListener('copy', copy)
  document.addEventListener('cut', copy)
  document.addEventListener('paste', (e) => {
    if (ignore(e)) return
    if (editor.drag || editor.pinch || editor.middlePan) {
      e.preventDefault()
      return
    }
    const text = e.clipboardData.getData('text/plain')
    const files = [...e.clipboardData.files]
    if (!text && !files.length) return
    e.preventDefault()
    try {
      if (files.length) {
        ingest(files)
        return
      }
      if (new Blob([text]).size > MAX_BYTES) throw Error('Zwischenablage zu groß')
      const value = text.trim()
      if (!value) return
      if (/^(?:https?:\/\/\S*)?#join=/i.test(value)) {
        invitation(value)
        return
      }
      let data
      if (value.startsWith('{')) {
        try {
          data = JSON.parse(value)
        } catch {
          /* Plain text starting with a brace. */
        }
      }
      if (data?.type === clipboardType) {
        const { items, records } = project('Kopie', data.items, false, data.records)
        const { stage } = editor,
          box = bounds(items)
        const center = stage.point({ x: box.x + box.w / 2, y: box.y + box.h / 2 })
        if (center.x < 0 || center.x > stage.w || center.y < 0 || center.y > stage.h) {
          editor.insert(items, stage.x - box.x - box.w / 2, stage.y - box.y - box.h / 2, records)
        } else editor.insert(items, 28, 28, records)
        return
      }
      if (['excalidraw', 'excalidraw/clipboard', 'CollaborationDraw'].includes(data?.type)) {
        ingest([new File([value], 'Zwischenablage.json')])
        return
      }
      if (/^(?:<|%3c)(mxGraphModel|mxfile)\b/i.test(value)) {
        ingest([
          new File(
            [value.startsWith('%') ? decodeURIComponent(value) : value],
            'Zwischenablage.drawio',
          ),
        ])
        return
      }
      if (editor.diagram?.active && text.includes('\t') && /[\r\n]/.test(value)) {
        ingest([new File([text], 'Tabelle.tsv')])
        return
      }
      if (text.length > 8000) throw Error('Text zu lang (maximal 8.000 Zeichen)')
      const box = textBox(text, editor.pen.size)
      editor.insert(
        [
          element({
            ...editor.pen,
            ...box,
            type: 'text',
            text,
            align: 'left',
            x: editor.stage.x - box.w / 2,
            y: editor.stage.y - box.h / 2,
            ink: editor.pen.stroke,
          }),
        ],
        0,
        0,
      )
    } catch (error) {
      editor.events.warn(error.message)
    }
  })
}
