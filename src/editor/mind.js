import { $ } from './icons.js'
import { node, action, labelOf } from './workspace.js'
import { suggest, filterTopics, geometry, outlineRows } from '../model/tree.js'
import { visible, uid, bounds } from '../model/board.js'
import { topic, topicLink, nextOrder } from '../model/topic.js'
import { textBox } from '../model/style.js'
import { localPreview, preview } from './preview.js'

const panel = `
 <div class="line"><h3>Gliederung</h3><button class="secondary" id="addRoot">+ Wurzel</button></div>
 <div id="outline" class="list" role="tree" aria-label="Themen"></div>
 <p id="mindInfo"></p>
 <div class="line" id="branchControls"><button class="outline" id="collapse">Einklappen</button><button class="outline" id="focusBranch">Ast fokussieren</button></div>
 <div class="line" id="topicEditor"><input aria-label="Thema beschriften" id="topicName" maxlength="8000"><button class="secondary solo" id="renameTopic">Ändern</button></div>
 <div class="line" id="topicActions"><button class="primary" id="addChild">+ Unterthema</button><button class="secondary" id="addSibling">+ Nachbar</button></div>
 <div class="line" id="moveControls"><button id="topicUp" class="outline">Nach oben</button><button id="topicDown" class="outline">Nach unten</button></div>
 <div class="line" id="parentControls"><select id="parentTopic" aria-label="Oberthema"></select><button class="outline solo" id="moveTopic">Umhängen</button></div>
 <div class="line" id="quickControls"><label><input id="quick" type="checkbox">Schnellmodus</label><button id="useQuick" class="secondary">Zur Fläche</button></div>
 <p id="quickHint">Im Schnellmodus fügt Tab ein Unterthema ein, Eingabe einen Nachbarn. Esc beendet ihn.</p>
 <h3 id="layoutTitle">Ausgewählten Ast anordnen</h3>
 <div class="line" id="layoutControls"><select id="layout" aria-label="Anordnung"><option value="radial">Radial</option><option value="list">Liste</option><option value="org">Organigramm</option><option value="branches">Nach rechts</option></select>
 <button class="secondary solo" id="previewLayout">Vorschau</button></div>
 <button class="secondary" id="analyze">Auswahl als Wurzel prüfen</button>
 <div id="conversion" hidden>
 <p>Wähle die Äste für den Baum. Weitere Pfeile bleiben frei.</p><div class="list" id="candidates"></div>
 <button class="primary" id="convert">Als Mindmap übernehmen</button></div>
 <hr><h3>Gliederung einfügen</h3>
 <p>Je Zeile ein Thema. Für jede Ebene gleich viele Leerzeichen oder einen Tab verwenden.</p>
 <textarea id="outlineText" aria-label="Eingerückter Text" rows="4" placeholder="Sommerfest&#10;  Musik&#10;    Bühne&#10;  Ort"></textarea>
 <div class="line"><button class="secondary" id="readOutline">Text einfügen</button><button id="mindImport" class="outline">Datei laden</button></div>
 <p>Text, Markdown, FreeMind, XMind, MindManager oder RTF. Beim Import zählen Titel und Gliederung.</p>`
export class Mind {
  constructor(ui) {
    this.ui = ui
    this.editor = ui.editor
    this.page = ui.modePage('mindmap', 'Mindmap', panel)
    this.collapsed = new Set()
    this.editor.filter = (items, hidden) => {
      if (this.focus && !items.some((e) => e.id === this.focus && e.topic)) this.focus = undefined
      filterTopics(items, hidden, this.focus, this.collapsed)
    }
    $('mindImport').onclick = () => $('files').click()
    $('readOutline').onclick = async () => {
      const source = $('outlineText').value
      if (!source.trim()) return ui.warn('Bitte eine Gliederung einfügen.')
      const before = this.editor.board
      await ui.ingest([new File([source], 'Mindmap.txt', { type: 'text/plain' })])
      if (before !== this.editor.board) {
        this.reset()
        const known = new Set(before.items.map((e) => e.id))
        const root = this.items.find((e) => e.topic && !known.has(e.id))
        if (root) this.choose(root)
        this.editor.fit()
      }
    }
    $('addRoot').onclick = () => this.insert('root')
    $('addChild').onclick = () => this.insert('child')
    $('addSibling').onclick = () => this.insert('sibling')
    $('useQuick').onclick = () => ui.close(true)
    $('topicUp').onclick = () => this.shift(-1)
    $('topicDown').onclick = () => this.shift(1)
    $('moveTopic').onclick = () => this.move()
    $('previewLayout').onclick = () => this.arrange()
    $('analyze').onclick = () => this.analyze()
    $('collapse').onclick = () => this.collapse(this.current)
    $('focusBranch').onclick = () => {
      this.focus = this.focus ? undefined : this.current?.id
      this.refresh()
      this.editor.fit()
    }
    $('renameTopic').onclick = () => {
      const e = this.current,
        text = $('topicName').value
      if (!e || !text.trim() || e.text === text) return
      if (e.text !== this.label)
        return ui.warn('Die Beschriftung hat sich geändert. Bitte erneut auswählen.')
      this.editing = false
      this.editor.commit([{ ...e, text, ...(e.type === 'text' ? textBox(text, e.size) : {}) }])
    }
    $('topicName').onkeydown = (ev) => {
      if (ev.key === 'Enter' && !ev.isComposing) $('renameTopic').click()
    }
    window.addEventListener(
      'keydown',
      (ev) => {
        if (
          !$('quick').checked ||
          ev.altKey ||
          ev.ctrlKey ||
          ev.shiftKey ||
          ev.metaKey ||
          ev.isComposing ||
          $('dialog').open ||
          ev.defaultPrevented
        )
          return
        if (ev.key === 'Escape') {
          $('quick').checked = false
          ev.preventDefault()
        } else if (
          (ev.key === 'Tab' || ev.key === 'Enter') &&
          this.current &&
          (ev.target === $('stage') || ev.target === document.body)
        ) {
          ev.preventDefault()
          this.insert(ev.key === 'Enter' ? 'sibling' : 'child', true)
        }
      },
      true,
    )
    ui.updaters.push((changed) => {
      if (!this.page.hidden) this.render(changed)
    })
  }
  get items() {
    return this.editor.board.items
  }
  get current() {
    const chosen = this.editor.chosen
    return chosen.length === 1 && chosen[0].topic ? chosen[0] : null
  }
  reset() {
    this.collapsed.clear()
    this.focus = undefined
    $('quick').checked = false
    $('conversion').hidden = true
    this.editor.refresh()
  }
  reveal(items) {
    for (const e of items) this.editor.hiddenLayers.delete(e.layer || '')
    if (this.collapsed.size || this.focus) {
      this.focus = undefined
      this.collapsed.clear()
      this.editor.refresh()
    }
  }
  refresh() {
    const visible = new Set(this.editor.scene().map((e) => e.id))
    this.editor.select(this.editor.chosen.filter((e) => visible.has(e.id)))
    this.render(true)
  }
  choose(e) {
    this.editor.hiddenLayers.delete(e.layer || '')
    this.editing = false
    this.editor.use('select')
    this.editor.select([e])
    if (!this.page.hidden) this.render(false)
  }
  collapse(e) {
    if (!e) return
    if (this.collapsed.has(e.id)) this.collapsed.delete(e.id)
    else this.collapsed.add(e.id)
    this.choose(e)
    this.refresh()
  }
  insert(kind, fast = false) {
    const current = this.current
    const parent =
      kind === 'root'
        ? null
        : kind === 'child'
          ? current
          : this.items.find((e) => e.id === current?.topic.parent)
    const { stage } = this.editor
    const order = nextOrder(this.items, parent?.id)
    const { item } = topic(parent ? 'Thema' : 'Hauptthema', order, parent, {
      x: parent ? parent.x + parent.w + 84 : stage.x - 105,
      y: parent ? parent.y : stage.y - 39,
      tint: 1 + (order % 5),
      sketch: this.editor.pen.rough,
    })
    const obstacles = this.items
      .filter((e) => !e.points)
      .map((e) => bounds([e]))
      .sort((a, b) => a.y - b.y)
    for (const e of obstacles)
      if (
        e.x + e.w + 12 > item.x &&
        e.x < item.x + item.w + 12 &&
        e.y < item.y + item.h + 12 &&
        e.y + e.h + 12 > item.y
      )
        item.y = e.y + e.h + 26
    if (!this.editor.commit(parent ? [topicLink(parent, item), item] : [item])) return
    if (parent) this.collapsed.delete(parent.id)
    if (!parent || (this.focus === current?.id && kind === 'sibling')) this.focus = undefined
    this.choose(item)
    if (fast) {
      this.ui.show([item])
      $('stage').focus()
    } else {
      this.render(true)
      $('topicName').focus()
      $('topicName').select()
    }
  }
  shift(offset) {
    const cur = this.current
    if (!cur) return
    const siblings = this.items
      .filter((e) => e.topic && e.topic.parent === cur.topic.parent)
      .sort((a, b) => a.topic.order - b.topic.order)
    const i = siblings.findIndex((e) => e.id === cur.id)
    if (!siblings[i + offset]) return
    siblings.splice(i, 1)
    siblings.splice(i + offset, 0, cur)
    this.editor.commit(
      siblings.flatMap((e, order) =>
        order === e.topic.order ? [] : [{ ...e, topic: { ...e.topic, order } }],
      ),
    )
  }
  move() {
    const e = this.current
    if (!e) return
    const p = this.items.find((it) => it.id === $('parentTopic').value)
    if (p?.id === e.topic.parent) return
    const order = nextOrder(this.items, p?.id)
    const link = e.topic.link
    let ok
    if (!p) ok = this.editor.commit([{ ...e, topic: { order } }], link ? [link] : [])
    else {
      const child = { ...e, topic: { order, parent: p.id, link: link || uid() } }
      const edge = this.items.find((v) => v.id === link)
      const next = edge
        ? { ...edge, ...(edge.to === e.id ? { from: p.id } : { to: p.id }) }
        : topicLink(p, child)
      ok = this.editor.commit([next, child])
    }
    if (ok) {
      this.reveal([e])
      this.refresh()
    }
  }
  analyze() {
    const root = this.editor.chosen[0]
    if (!root) return
    try {
      const proposed = suggest(
        this.items.filter((e) => !this.editor.hiddenLayers.has(e.layer || '')),
        root.id,
      )
      const fields = new Map()
      const container = $('candidates')
      const names = new Map(proposed.map((e) => [e.id, labelOf(e)]))
      container.replaceChildren(
        ...proposed.map((e) => {
          const row = node('label')
          const box = node('input')
          box.type = 'checkbox'
          box.checked = true
          box.disabled = e.id === root.id
          row.append(
            box,
            (e.topic.parent ? names.get(e.topic.parent) + ' → ' : 'Wurzel · ') + labelOf(e),
          )
          fields.set(e.id, box)
          return row
        }),
      )
      $('conversion').hidden = false
      $('convert').onclick = () => {
        const selected = new Set()
        const set = proposed.filter((e) => {
          if (!fields.get(e.id).checked || (e.topic.parent && !selected.has(e.topic.parent)))
            return false
          selected.add(e.id)
          return true
        })
        if (this.editor.commit(set)) {
          $('conversion').hidden = true
          this.choose(set[0])
        }
      }
    } catch (err) {
      this.ui.warn(err.message)
    }
  }

  arrange() {
    const root = this.current
    if (!root) return
    const branch = geometry(this.items, root.id)
    const ids = new Set(branch.nodes.map((n) => n.id))
    const scoped = () =>
      this.items.filter(
        (e) => ids.has(e.id) || ids.has(e.topic?.parent) || ids.has(e.from) || ids.has(e.to),
      )
    const old = JSON.stringify(scoped())
    const { canvas, info, apply } = localPreview(
      this.ui,
      'Vorschau · ' + labelOf(root),
      'acceptLayout',
    )
    const invalid = () => {
      info.textContent = 'Der Ast wurde inzwischen geändert. Bitte die Vorschau neu berechnen.'
      apply.disabled = true
    }
    const stale = () => old !== JSON.stringify(scoped())
    const fail = (msg) => {
      info.textContent = msg
      apply.disabled = true
    }
    const render = ({ positions, error }) => {
      if (!canvas.isConnected || !$('dialog').open) return
      if (error) return fail(error)
      if (stale()) return invalid()
      const byId = new Map(positions.map((e) => [e.id, e]))
      const items = scoped().filter((e) => ids.has(e.id) || (ids.has(e.from) && ids.has(e.to)))
      const next = items.map((e) => (byId.has(e.id) ? { ...e, ...byId.get(e.id) } : e))
      const set = next.filter((e, i) => e.x !== items[i].x || e.y !== items[i].y)
      preview(canvas, visible(next), this.editor.stage)
      info.textContent = set.length
        ? set.length + ' Themen werden verschoben. Gesperrte und gruppierte Formen bleiben stehen.'
        : 'Die Themen bleiben an ihrer Position.'
      apply.disabled = !set.length
      apply.onclick = () => {
        if (stale()) return invalid()
        this.ui.closeModal()
        if (this.editor.update({ set, watch: scoped().map((e) => e.id) })) {
          this.ui.show(visible(next))
          this.ui.open('mindmap')
        }
      }
    }
    try {
      const worker = new Worker(new URL('../model/layout.worker.js', import.meta.url), {
        type: 'module',
      })
      const stop = () => worker.terminate()
      $('dialog').addEventListener('close', stop, { once: true })
      worker.onmessage = ({ data }) => {
        stop()
        render(data)
      }
      worker.onerror = () => {
        stop()
        fail('Die Vorschau lässt sich nicht berechnen.')
      }
      worker.postMessage({ geometry: branch, kind: $('layout').value })
    } catch {
      fail('Lokale Layoutberechnung nicht verfügbar.')
    }
  }
  showTree(rows, cur) {
    const list = $('outline')
    const active = document.activeElement?.dataset.topic
    const buttons = rows.map(({ item, depth, hasChildren }, i) => {
      const b = action('', () => this.choose(item))
      b.dataset.topic = item.id
      b.setAttribute('role', 'treeitem')
      b.setAttribute('aria-level', depth + 1)
      b.setAttribute('aria-selected', String(cur?.id === item.id))
      b.setAttribute('aria-label', labelOf(item))
      b.style.paddingLeft = 6 + Math.min(7, depth) * 15 + 'px'
      if (hasChildren) b.setAttribute('aria-expanded', String(!this.collapsed.has(item.id)))
      const marker = node('small', hasChildren ? (this.collapsed.has(item.id) ? '▸' : '▾') : '·')
      marker.setAttribute('aria-hidden', 'true')
      if (hasChildren)
        marker.onclick = (ev) => {
          ev.stopPropagation()
          this.collapse(item)
        }
      b.append(marker, node('span', labelOf(item)))
      b.tabIndex = (cur ? cur.id === item.id : !i) ? 0 : -1
      b.onkeydown = (ev) => {
        let target
        const folded = this.collapsed.has(item.id)
        if (ev.key === 'ArrowDown') target = i + 1
        else if (ev.key === 'ArrowUp') target = i - 1
        else if (ev.key === 'Home') target = 0
        else if (ev.key === 'End') target = rows.length - 1
        else if (ev.key === 'ArrowRight') {
          if (hasChildren && folded) this.collapse(item)
          else if (hasChildren) target = i + 1
        } else if (ev.key === 'ArrowLeft') {
          if (hasChildren && !folded) this.collapse(item)
          else target = rows.findIndex((r) => r.item.id === item.topic.parent)
        } else if (ev.key === 'Enter' || ev.key === ' ') {
          this.choose(item)
        } else return
        ev.preventDefault()
        if (buttons[target]) {
          b.tabIndex = -1
          buttons[target].tabIndex = 0
          buttons[target].focus()
        }
      }
      return b
    })
    list.replaceChildren(...buttons)
    if (active) buttons.find((b) => b.dataset.topic === active)?.focus({ preventScroll: true })
  }
  render(changed) {
    const cur = this.current
    const rows = outlineRows(this.items, this.focus, this.collapsed)
    if (changed || this.last !== cur?.id) $('conversion').hidden = true
    const all = outlineRows(this.items)
    $('mindInfo').textContent = cur
      ? ''
      : all.length
        ? 'Ein Thema in der Gliederung oder auf der Fläche wählen.'
        : 'Neue Wurzel anlegen, eine Form auf der Fläche auswählen oder unten Text einfügen.'
    $('analyze').hidden =
      this.editor.chosen.length !== 1 || !!cur || !!this.editor.chosen[0]?.points
    this.showTree(rows, cur)
    for (const id of [
      'topicEditor',
      'topicActions',
      'moveControls',
      'parentControls',
      'layoutTitle',
      'layoutControls',
      'quickControls',
      'quickHint',
    ])
      $(id).hidden = !cur
    $('branchControls').hidden = !cur && !this.focus
    $('focusBranch').textContent = this.focus ? 'Alle zeigen' : 'Ast fokussieren'
    $('collapse').hidden = !cur || !rows.some((r) => r.item.id === cur.id && r.hasChildren)
    $('collapse').textContent = this.collapsed.has(cur?.id) ? 'Aufklappen' : 'Einklappen'
    if (cur) {
      const siblings = all.filter((r) => r.item.topic.parent === cur.topic.parent)
      $('topicUp').disabled = siblings[0]?.item === cur
      $('topicDown').disabled = siblings.at(-1)?.item === cur
      if (this.last !== cur.id || (document.activeElement !== $('topicName') && !this.editing)) {
        $('topicName').value = this.label = cur.text
      }
      $('topicName').oninput = () => {
        this.editing = true
      }
      const below = new Set(outlineRows(this.items, cur.id).map((r) => r.item.id))
      const parent = $('parentTopic')
      const prev =
        this.last === cur.id && this.lastParent === cur.topic.parent
          ? parent.value
          : cur.topic.parent || ''
      this.lastParent = cur.topic.parent
      parent.replaceChildren(
        new Option('Eigene Wurzel', ''),
        ...all
          .filter((r) => !below.has(r.item.id))
          .map((r) => new Option(labelOf(r.item), r.item.id)),
      )
      parent.value = prev
      if (parent.selectedIndex < 0) parent.value = cur.topic.parent || ''
    }
    if (this.last !== cur?.id) this.editing = false
    this.last = cur?.id
  }
}
