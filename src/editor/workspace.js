import './workspace.css'
import { $, icon } from './icons.js'
import { computed } from '../model/tables.js'
import { visualBounds, center, clamp } from '../model/board.js'
import { WorkshopPanel } from './workshop.js'
import { templatePanel } from './templates.js'
import { Structure } from './structure.js'
import { Diagram } from './diagram.js'
import { Mind } from './mind.js'
import { Discussion } from './discussion.js'

export function node(tag, text, className) {
  const n = document.createElement(tag)
  if (text !== undefined) n.textContent = text
  if (className) n.className = className
  return n
}
export function action(label, fn, style = '') {
  const b = node('button', label, style)
  b.type = 'button'
  b.onclick = fn
  return b
}
export const typeNames = {
  rect: 'Rechteck',
  ellipse: 'Ellipse',
  diamond: 'Raute',
  note: 'Notiz',
  text: 'Text',
  line: 'Linie',
  arrow: 'Pfeil',
  pen: 'Freihand',
  image: 'Bild',
  illustration: 'Illustration',
}
export const labelOf = (e) => e?.text?.trim().slice(0, 100) || typeNames[e?.type] || 'Objekt'

function objects(ui) {
  const { editor } = ui
  const el = ui.tab(
    'objects',
    'Objekte',
    'List',
    `
  <h3>Objekte finden</h3>
  <input id="objectSearch" type="search" aria-label="Objekte durchsuchen" placeholder="Text oder Form suchen">
  <p id="found" role="status"></p>
  <div class="list" id="objectList" role="group" aria-label="Objekte"></div>
  <button id="moreObjects" hidden>Weitere anzeigen</button>
  <button class="primary" id="showObject">Auswahl zeigen</button>
  <p>Mit den Pfeiltasten verschieben. Eingabe zum Beschriften. Mit der Umschalttaste mehrere Objekte wählen.</p>
  <p id="contrastInfo" class="callout"></p>`,
  )
  let limit = 60
  $('objectSearch').oninput = () => {
    limit = 60
    update(true)
  }
  $('moreObjects').onclick = () => {
    limit += 60
    update(true)
  }
  $('showObject').onclick = () => {
    ui.close(true)
    ui.show(editor.visibleSelection)
  }
  const luminosity = (color) => {
    let value = color.slice(1)
    if (value.length === 3) value = [...value].map((c) => c + c).join('')
    if (value.length !== 6) return null
    return [0.2126, 0.7152, 0.0722].reduce((sum, w, i) => {
      const s = parseInt(value.slice(i * 2, i * 2 + 2), 16) / 255
      return sum + w * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4)
    }, 0)
  }
  function update(changed) {
    if (el.hidden) return
    const list = $('objectList')
    const displayed = computed(editor.board.items)
    const selection = displayed.filter((e) => editor.selected.has(e.id))
    if (changed) {
      const q = $('objectSearch').value.toLocaleLowerCase('de')
      const rows = displayed.filter((e) =>
        (e.text + ' ' + typeNames[e.type]).toLocaleLowerCase('de').includes(q),
      )
      $('found').textContent = rows.length + ' Treffer'
      const active = document.activeElement?.dataset.item
      list.replaceChildren(
        ...rows.slice(0, limit).map((e, i) => {
          const b = action('', (ev) => {
            const items = editor.board.items.filter(
              (o) => o.id === e.id || (ev.shiftKey && editor.selected.has(o.id)),
            )
            ui.mind.reveal(items)
            editor.use('select')
            editor.select(items)
          })
          b.dataset.item = e.id
          b.append(node('span', labelOf(e)), node('small', typeNames[e.type] + ' ' + (i + 1)))
          return b
        }),
      )
      if (active)
        Array.from(list.children)
          .find((b) => b.dataset.item === active)
          ?.focus({ preventScroll: true })
      $('moreObjects').hidden = rows.length <= limit
    }
    for (const b of list.children)
      b.setAttribute('aria-pressed', String(editor.selected.has(b.dataset.item)))
    $('showObject').disabled = !selection.length
    const e = selection[0]
    let contrast = ''
    if (e?.text) {
      const a = luminosity(e.ink),
        b = luminosity(e.fill === 'transparent' ? '#ffffff' : e.fill)
      if (a !== null && b !== null && e.opacity === 1) {
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
        contrast =
          'Textkontrast ' +
          ratio.toFixed(1) +
          ' zu 1 · ' +
          (ratio < 4.5 ? 'Für kleinen Text besser erhöhen.' : 'Für normalen Text ausreichend.') +
          (e.fill === 'transparent' ? ' Auf Weiß berechnet.' : '')
      } else contrast = 'Transparenz prüfen. Der Kontrast hängt vom Hintergrund ab.'
    }
    $('contrastInfo').textContent = contrast
  }
  return update
}

// The overview only reads world objects and the camera. It never writes to the project.
export function overview(canvas, scene, stage) {
  const ctx = canvas.getContext('2d')
  const b = visualBounds(scene)
  const pad = 14
  const z = Math.min(
    (canvas.width - 2 * pad) / Math.max(1, b.w),
    (canvas.height - 2 * pad) / Math.max(1, b.h),
    3,
  )
  const x = canvas.width / 2 - (b.x + b.w / 2) * z,
    y = canvas.height / 2 - (b.y + b.h / 2) * z
  ctx.resetTransform()
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.translate(x, y)
  ctx.scale(z, z)
  for (const e of scene) {
    ctx.strokeStyle = e.stroke === 'transparent' ? '#8f88ae' : e.stroke
    ctx.lineWidth = 1.6 / z
    if (e.points) {
      ctx.beginPath()
      for (const [a, b] of e.points) ctx.lineTo(e.x + a, e.y + b)
      ctx.stroke()
    } else {
      ctx.fillStyle = e.fill === 'transparent' || e.fill === '#ffffff' ? '#e7e2ff' : e.fill
      ctx.fillRect(e.x, e.y, e.w, e.h)
      if (e.width) ctx.strokeRect(e.x, e.y, e.w, e.h)
    }
  }
  if (stage) {
    const { w, h, zoom } = stage
    const r = [stage.x - w / 2 / zoom, stage.y - h / 2 / zoom, w / zoom, h / zoom]
    ctx.lineWidth = 4 / z
    ctx.fillStyle = '#7048df14'
    ctx.strokeStyle = '#7146e5'
    ctx.fillRect(...r)
    ctx.strokeRect(...r)
  }
  return { x, y, z }
}
export class Workspace {
  constructor(context) {
    Object.assign(this, context)
    this.pages = new Map()
    this.updaters = []
    this.workshop = new WorkshopPanel(this)
    this.updaters.push(objects(this))
    templatePanel(this)
    this.structure = new Structure(this)
    this.discussion = new Discussion(this)
    this.active = 'workshop'
    this.mode = 'whiteboard'
    this.modePage('whiteboard', 'Whiteboard')
    this.mind = new Mind(this)
    this.diagram = new Diagram(this)
    $('workspace').onclick = () => ($('panel').hidden ? this.open() : this.close())
    $('closePanel').onclick = () => this.close()
    $('mapBox').onclick = (e) => {
      const s = this.editor.stage
      if (!e.detail) {
        this.editor.fit()
        return
      }
      const r = $('minimap').getBoundingClientRect()
      const { x, y, z } = this.transform
      s.x = (((e.clientX - r.left) * $('minimap').width) / r.width - x) / z
      s.y = (((e.clientY - r.top) * $('minimap').height) / r.height - y) / z
      this.editor.refresh()
    }
    window.addEventListener(
      'keydown',
      (e) => {
        if (
          $('dialog').open ||
          e.isComposing ||
          e.ctrlKey ||
          e.metaKey ||
          e.altKey ||
          e.defaultPrevented
        )
          return
        if (e.key === 'Escape') {
          if (!$('panel').hidden) {
            this.close(true)
            e.preventDefault()
            return
          }
          this.workshop.follow(false)
          if (!$('slideshow').hidden) {
            this.structure.stop()
            e.preventDefault()
            return
          }
        }
        if (e.target.matches('input,textarea,select,[contenteditable=true]')) return
        if (!$('slideshow').hidden && ['ArrowRight', 'ArrowLeft'].includes(e.key)) {
          $(e.key === 'ArrowRight' ? 'nextSlide' : 'prevSlide').click()
          e.preventDefault()
          return
        }
        if (e.key.toLowerCase() === 'm') this.toggleMap()
        else if (e.key.toLowerCase() === 'w') $('workspace').click()
        else return
        e.preventDefault()
      },
      true,
    )
  }
  toggleMap() {
    $('mapBox').hidden = !$('mapBox').hidden
    $('toggleMap').setAttribute('aria-pressed', String(!$('mapBox').hidden))
    if (!$('mapBox').hidden) this.close(true)
    this.editor.refresh()
  }
  tab(id, title, symbol, html) {
    const page = node('section')
    page.id = 'page-' + id
    page.hidden = true
    page.setAttribute('aria-label', title)
    // All tab structures are static application strings. Board labels use textContent.
    page.innerHTML = html
    const button = action('', () => this.open(id))
    button.append(icon(symbol), title)
    button.id = 'tab-' + id
    button.setAttribute('aria-controls', page.id)
    $('sections').append(button)
    $('pages').append(page)
    this.pages.set(id, { page, button })
    return page
  }
  modePage(id, title, html) {
    const button = action(title, () => {
      this.mode = document.body.dataset.mode = id
      $('modeName').textContent = title
      if (id !== 'mindmap') this.mind.reset()
      this.diagram.settings()
      this.open(id === 'whiteboard' ? 'workshop' : id)
    })
    button.id = 'mode-' + id
    button.setAttribute('aria-pressed', String(this.mode === id))
    button.setAttribute('aria-controls', 'page-' + (id === 'whiteboard' ? 'workshop' : id))
    $('modes').hidden = false
    $('modes').append(button)
    if (!html) return
    const page = node('section')
    page.id = 'page-' + id
    page.hidden = true
    page.setAttribute('aria-label', title)
    page.innerHTML = html
    $('pages').append(page)
    this.pages.set(id, { page, button })
    return page
  }
  gutter() {
    if ($('panel').hidden || innerWidth <= 720 || innerHeight <= 595) return 0
    return Math.max(0, this.editor.stage.w - $('panel').getBoundingClientRect().left)
  }
  // Adapt an already fitted overview, never an intentional pan, custom
  // zoom, shared presentation or a guest's view of the host.
  reframe() {
    if (this.structure.slide || this.workshop.following || this.room.workshop.view) return
    if (!this.editor.isFitted() || this.editor.fitted.right === this.gutter()) return
    // Drawing after the previous fit can change the extent while leaving
    // the camera unchanged. Changing tools must not recenter that drawing.
    if (!$('panel').hidden) {
      const area = visualBounds(this.editor.scene())
      if (['x', 'y', 'w', 'h'].some((key) => area[key] !== this.editor.fitted.area[key])) return
    }
    this.editor.fit()
  }
  open(id = this.active) {
    this.active = id
    $('menu').hidden = true
    $('panel').hidden = false
    $('workspace').setAttribute('aria-expanded', 'true')
    for (const [key, { page, button }] of this.pages) {
      page.hidden = key !== id
      button.setAttribute('aria-pressed', String(!page.hidden))
    }
    for (const button of $('modes').children)
      button.setAttribute('aria-pressed', String(button.id === 'mode-' + this.mode))
    $('panel').scrollTop = 0
    this.pages.get(id).button.focus({ preventScroll: true })
    this.status()
    this.reframe()
  }
  close(canvas = false) {
    $('panel').hidden = true
    $('workspace').setAttribute('aria-expanded', 'false')
    this.reframe()
    $(canvas ? 'stage' : 'workspace').focus({ preventScroll: true })
  }
  show(items) {
    if (!items.length) return
    const s = this.editor.stage
    const b = visualBounds(items)
    const c = center(b)
    if (this.gutter()) {
      s.fit(items, this.gutter())
      return
    }
    s.x = c.x
    s.y = c.y
    s.zoom = clamp(
      Math.min((s.w - 60) / Math.max(b.w, 1), Math.max(110, s.h - 225) / Math.max(b.h, 1), 1.3),
      0.02,
      8,
    )
    this.editor.refresh()
  }
  reset() {
    this.mind.reset()
    this.structure.reset()
    this.discussion.reset()
  }
  message(action, data) {
    if (action === 'chat') this.discussion.chat(data)
    else this.workshop.event(action, data)
  }
  status() {
    this.workshop.update()
    this.discussion.status()
    if (!$('panel').hidden) for (const update of this.updaters) update(true)
  }
  frame(scene) {
    if (!$('mapBox').hidden) this.transform = overview($('minimap'), scene, this.editor.stage)
    const { board, selected } = this.editor
    const changed = board !== this.lastBoard
    if (changed) {
      $('version').hidden = board.version === 1
      this.discussion.check(board)
    }
    this.structure.frame(scene, changed)
    const key = [...selected].join('.')
    this.workshop.frame(changed, key !== this.selection)
    if ((changed || key !== this.selection) && !$('panel').hidden)
      for (const update of this.updaters) update(changed)
    this.lastBoard = board
    this.selection = key
  }
}
