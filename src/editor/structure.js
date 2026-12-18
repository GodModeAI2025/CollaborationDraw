import { $ } from './icons.js'
import { action, node } from './workspace.js'
import { uid, aligned, visualBounds } from '../model/board.js'
import { ordered } from '../model/structure.js'
import { stylable, restyle } from '../model/style.js'

const alignments = {
  left: 'Links',
  center: 'Zentriert',
  right: 'Rechts',
  top: 'Oben',
  middle: 'Mittig',
  bottom: 'Unten',
  spaceX: 'Horizontal verteilen',
  spaceY: 'Vertikal verteilen',
}
const appearance = [
  'fill',
  'stroke',
  'ink',
  'width',
  'dash',
  'size',
  'bold',
  'align',
  'opacity',
  'rough',
  'hand',
]
function members(board, items) {
  const ids = new Set(items.map((e) => e.id))
  return board.items.filter((e) => ids.has(e.id) || (ids.has(e.from) && ids.has(e.to)))
}
function small(label, title, fn, key, disabled = false) {
  const b = action(label, fn, 'solo')
  b.disabled = disabled
  b.title = title
  b.setAttribute('aria-label', title)
  if (key) b.dataset[key] = ''
  return b
}
export class Structure {
  constructor(ui) {
    this.ui = ui
    this.editor = ui.editor
    this.page = ui.tab(
      'structure',
      'Struktur',
      'Layers',
      `
   <h3>Auswahl bearbeiten</h3>
   <p role="status" id="selectionInfo"></p>
   <div id="alignments" class="grid3"></div>
   <div class="line" id="distribution"></div>
   <div class="line"><button class="secondary" id="group">Gruppieren</button><button class="outline" id="ungroup">Gruppe lösen</button></div>
   <div class="line"><button class="outline" id="pickStyle">Stil aufnehmen</button><button class="secondary" id="applyStyle">Stil übertragen</button></div>
   <div class="line"><button class="outline" id="forward">Nach vorn</button><button class="outline" id="backward">Nach hinten</button></div>
   <h3>Sperre</h3>
   <div class="line"><button class="outline" id="lockPosition">Position</button><button class="outline" id="lockAll">Alles</button><button class="secondary" id="unlock">Entsperren</button></div>
   <p>Sperren schützen vor versehentlicher Bearbeitung. Jede Person kann sie lösen.</p>
   <hr><h3>Ebenen</h3>
   <div id="layerList" class="stack"></div>
   <div class="line"><input id="layerName" maxlength="80" placeholder="Ebenenname" aria-label="Neue Ebene"><button class="secondary" id="addLayer">Ebene anlegen</button></div>
   <p>Neue Ebenen übernehmen die Auswahl. Die Sichtbarkeit gilt nur für dich. Dein Projekt enthält auch ausgeblendete Ebenen.</p>`,
    )
    this.slides = ui.tab(
      'slides',
      'Folien',
      'GalleryVerticalEnd',
      `
   <h3>Abschnitte und Präsentation</h3>
   <p>Wähle die Objekte einer Folie aus. Ein Abschnitt kann sich mit anderen überlappen. Die Reihenfolge gilt auch für den Seitenexport.</p>
   <input id="sectionName" maxlength="90" placeholder="Abschnitt benennen" aria-label="Abschnitt benennen">
   <button id="createSection" class="primary">Auswahl als Abschnitt</button>
   <div class="stack" id="sectionList"></div>
   <label><input id="outlines" type="checkbox">Abschnittsrahmen anzeigen</label>
   <button id="playSlides" class="secondary">Präsentation starten</button>
   <p>Mit ← und → wechseln, mit Esc beenden. Im Raum bietet die Moderation ihren Ausschnitt zum Folgen an.</p>`,
    )
    const editor = this.editor
    for (const [key, label] of Object.entries(alignments)) {
      const b = action(
        label,
        () => {
          const parts = editor.chosen.filter((e) => !e.points || e.group)
          if (parts.length < 2) return
          editor.commit(aligned(parts, key))
        },
        'outline',
      )
      b.id = 'align-' + key
      $(key.startsWith('space') ? 'distribution' : 'alignments').append(b)
    }
    const assign = (props) => editor.commit(editor.chosen.map((e) => ({ ...e, ...props })))
    $('group').onclick = () => assign({ group: uid() })
    $('ungroup').onclick = () => assign({ group: undefined })
    for (const [id, lock] of [
      ['lockPosition', 'position'],
      ['lockAll', 'all'],
      ['unlock', undefined],
    ])
      $(id).onclick = () => assign({ lock })
    $('pickStyle').onclick = () => {
      const e = editor.chosen.find(stylable)
      if (e) {
        this.brush = Object.fromEntries(appearance.map((k) => [k, e[k]]))
        ui.warn('Stil aufgenommen. Wähle die Zielobjekte.')
        this.update()
      }
    }
    $('applyStyle').onclick = () => {
      if (this.brush)
        editor.commit(editor.chosen.filter(stylable).map((e) => restyle(e, this.brush)))
    }
    for (const [id, front] of [
      ['forward', true],
      ['backward', false],
    ]) {
      $(id).onclick = () => {
        const set = editor.chosen
        const base = front ? editor.board.items.length - set.length : 0
        editor.update({ set, slots: Object.fromEntries(set.map((e, i) => [e.id, base + i])) })
      }
    }
    $('addLayer').onclick = () => {
      const layers = ordered(editor.board, 'layer')
      const name = $('layerName').value.trim() || 'Ebene ' + (layers.length + 1)
      const layer = { id: uid(), kind: 'layer', name, order: (layers.at(-1)?.order || 0) + 1 }
      if (
        editor.update({ set: editor.chosen.map((e) => ({ ...e, layer: layer.id })), put: [layer] })
      )
        $('layerName').value = ''
    }
    $('createSection').onclick = () => {
      const sections = ordered(editor.board, 'section')
      const name = $('sectionName').value.trim() || 'Abschnitt ' + (sections.length + 1)
      const part = {
        id: uid(),
        kind: 'section',
        name,
        order: (sections.at(-1)?.order ?? -1) + 1,
        members: members(editor.board, editor.chosen).map((e) => e.id),
      }
      if (part.members.length && editor.update({ put: [part] })) $('sectionName').value = ''
    }
    $('outlines').onchange = () => editor.refresh()
    $('playSlides').onclick = () => this.show(this.available()[0])
    $('stopSlides').onclick = () => this.stop()
    $('nextSlide').onclick = () => this.step(1)
    $('prevSlide').onclick = () => this.step(-1)
    ui.updaters.push(() => this.update())
  }
  reset() {
    this.stop()
    this.brush = null
    this.slidesCache = null
    $('sectionName').value = ''
    $('layerName').value = ''
  }
  available() {
    const visible = new Set(this.editor.scene().map((e) => e.id))
    return ordered(this.editor.board, 'section').filter((r) =>
      r.members.some((id) => visible.has(id)),
    )
  }
  show(section) {
    if (!section) return
    const ids = new Set(section.members)
    const items = this.editor.scene().filter((e) => ids.has(e.id))
    if (!items.length) {
      this.ui.warn('In diesem Abschnitt sind keine Objekte sichtbar.')
      return
    }
    if (!this.slide) {
      const { x, y, zoom } = this.editor.stage
      this.restore = { x, y, zoom }
      this.offered = !!this.ui.room.workshop.view
    }
    this.ui.close(true)
    this.editor.use('select')
    this.slide = section.id
    this.ui.show(items)
    this.ui.workshop.present()
    this.indicator()
  }
  indicator() {
    const slides = this.available()
    const pos = slides.findIndex((s) => s.id === this.slide)
    if (pos < 0) {
      this.stop()
      return
    }
    $('slideshow').hidden = false
    $('slideTitle').textContent = pos + 1 + ' / ' + slides.length + ' · ' + slides[pos].name
    $('nextSlide').disabled = pos >= slides.length - 1
    $('prevSlide').disabled = pos === 0
  }
  step(delta) {
    const parts = this.available()
    this.show(parts[parts.findIndex((e) => e.id === this.slide) + delta])
  }
  stop() {
    if (!this.slide) return
    this.slide = null
    $('slideshow').hidden = true
    if (!this.offered) this.ui.workshop.present(false)
    if (this.restore) Object.assign(this.editor.stage, this.restore)
    this.editor.refresh()
  }
  move(rows, index, delta) {
    const next = rows.slice()
    next.splice(index + delta, 0, next.splice(index, 1)[0])
    this.editor.update({ put: next.map((row, i) => ({ ...row, order: i + 1 })) })
  }
  rename(row) {
    const container = $(row.kind === 'layer' ? 'layerList' : 'sectionList')
    const line = node('form', undefined, 'line')
    const field = node('input')
    field.maxLength = 90
    field.value = row.name
    field.required = true
    field.setAttribute('aria-label', 'Neuer Name')
    const b = node('button', 'Speichern', 'secondary')
    line.append(
      field,
      b,
      action('Abbrechen', () => this.update()),
    )
    line.onsubmit = (event) => {
      event.preventDefault()
      const current = this.editor.board.records?.find((r) => r.id === row.id)
      if (current && field.value.trim())
        this.editor.update({ put: [{ ...current, name: field.value.trim() }] })
    }
    container.prepend(line)
    field.select()
  }
  layers() {
    const editor = this.editor,
      rows = ordered(editor.board, 'layer')
    const data = [{ id: '', name: 'Grundebene' }, ...rows]
    $('layerList').replaceChildren(
      ...data.map((r, i) => {
        const items = editor.board.items.filter((e) => (e.layer || '') === r.id)
        const card = node('div', undefined, 'card')
        const hidden = editor.hiddenLayers.has(r.id)
        const head = node('div', undefined, 'line')
        head.append(
          node('b', r.name + ' · ' + items.length),
          small(
            hidden ? 'Zeigen' : 'Ausblenden',
            r.name + ' lokal ' + (hidden ? 'zeigen' : 'ausblenden'),
            () => {
              if (hidden) editor.hiddenLayers.delete(r.id)
              else editor.hiddenLayers.add(r.id)
              editor.use('select')
              this.update()
            },
            'visibility',
          ),
        )
        const tools = node('div', undefined, 'line')
        tools.append(
          small(
            'Wählen',
            'Inhalt auswählen',
            () => {
              editor.use('select')
              editor.select(items)
            },
            'select',
            !items.length || hidden,
          ),
          small(
            'Hierher',
            'Auswahl verschieben',
            () => editor.commit(editor.chosen.map((e) => ({ ...e, layer: r.id || undefined }))),
            'assign',
            !editor.selected.size || hidden,
          ),
        )
        if (i) {
          tools.append(
            small('↑', 'Ebene nach hinten', () => this.move(rows, i - 1, -1), 'up', i === 1),
            small(
              '↓',
              'Ebene nach vorn',
              () => this.move(rows, i - 1, 1),
              'down',
              i === rows.length,
            ),
          )
        }
        card.append(head, tools)
        if (i) {
          const edit = node('div', undefined, 'line')
          edit.append(
            action('Name ändern', () => this.rename(r), 'secondary'),
            action(
              'Auflösen',
              () => {
                if (
                  editor.update({
                    set: items.map((e) => ({ ...e, layer: undefined })),
                    drop: [r.id],
                  })
                )
                  editor.hiddenLayers.delete(r.id)
              },
              'danger',
            ),
          )
          card.append(edit)
        }
        return card
      }),
    )
  }
  sections() {
    const editor = this.editor,
      rows = ordered(editor.board, 'section')
    const ids = new Set(editor.scene().map((e) => e.id))
    $('createSection').disabled = !editor.selected.size
    $('playSlides').disabled = !this.available().length
    $('sectionList').replaceChildren(
      ...rows.map((r, i) => {
        const card = node('div', undefined, 'card')
        const head = node('div', undefined, 'line')
        const active = r.members.filter((id) => ids.has(id))
        head.append(
          node('b', i + 1 + ' · ' + r.name),
          small('Zeigen', 'Abschnitt zeigen', () => this.show(r), 'show', !active.length),
        )
        const tools = node('div', undefined, 'line')
        const home = small(
          'Start',
          'Beim Öffnen zeigen',
          () => {
            const put = rows
              .filter((s) => s.home || s.id === r.id)
              .map((s) => ({ ...s, home: s.id === r.id && !r.home }))
            editor.update({ put })
          },
          'home',
        )
        home.setAttribute('aria-pressed', String(!!r.home))
        tools.append(
          small('↑', 'Nach oben', () => this.move(rows, i, -1), 'up', !i),
          small('↓', 'Nach unten', () => this.move(rows, i, 1), 'down', i === rows.length - 1),
          home,
          small(
            'Wählen',
            'Abschnitt auswählen',
            () => {
              editor.use('select')
              editor.select(editor.board.items.filter((e) => active.includes(e.id)))
            },
            'select',
            !active.length,
          ),
        )
        const bottom = node('div', undefined, 'line')
        bottom.append(
          action('Name ändern', () => this.rename(r), 'secondary'),
          action('Auflösen', () => editor.update({ drop: [r.id] }), 'danger'),
        )
        card.append(head, tools, bottom)
        return card
      }),
    )
  }
  update() {
    if (!this.page.hidden) {
      const sel = this.editor.chosen
      $('selectionInfo').textContent = sel.length
        ? sel.length + ' ausgewählt · ' + sel.filter((e) => e.lock).length + ' gesperrt'
        : 'Wähle Objekte auf dem Board oder in der Objektliste aus.'
      const blocks = new Set(sel.filter((e) => !e.points || e.group).map((e) => e.group || e.id))
      for (const k of Object.keys(alignments))
        $('align-' + k).disabled = blocks.size < (k.startsWith('space') ? 3 : 2)
      $('group').disabled = sel.length < 2
      $('ungroup').disabled = !sel.some((e) => e.group)
      $('pickStyle').disabled = !sel.some(stylable)
      $('applyStyle').disabled = !this.brush || !sel.some(stylable)
      for (const id of ['lockPosition', 'lockAll', 'forward', 'backward'])
        $(id).disabled = !sel.length
      $('unlock').disabled = !sel.some((e) => e.lock)
      this.layers()
    }
    if (!this.slides.hidden) this.sections()
  }
  frame(scene, changed) {
    if (changed && this.slide) this.indicator()
    const overlay = $('annotations'),
      s = this.editor.stage
    if (changed) this.rows = this.editor.board.records || []
    if (!this.rows?.length) {
      if (overlay.childElementCount) overlay.replaceChildren()
      return
    }
    const children = [],
      byId = new Map(scene.map((e) => [e.id, e]))
    for (const row of this.rows) {
      if (row.kind === 'section' && $('outlines').checked) {
        const items = row.members.map((id) => byId.get(id)).filter(Boolean)
        if (!items.length) continue
        const box = visualBounds(items),
          p = s.point(box),
          frame = node('div', undefined, 'frame')
        frame.append(node('span', row.name))
        Object.assign(frame.style, {
          left: p.x - 16 + 'px',
          top: p.y - 16 + 'px',
          width: box.w * s.zoom + 32 + 'px',
          height: box.h * s.zoom + 32 + 'px',
        })
        children.push(frame)
      }
      if (row.kind === 'thread' && !row.done) {
        const e = byId.get(row.target)
        if (row.target && !e) continue
        const p = s.point(e ? { x: e.x + e.w, y: e.y } : row)
        const pin = node('span', '…', 'pin')
        pin.style.transform = 'translate(' + (p.x - 10) + 'px,' + (p.y - 11) + 'px)'
        children.push(pin)
      }
    }
    if (children.length || overlay.childElementCount) overlay.replaceChildren(...children)
  }
}
