import {
  uid,
  element,
  line,
  visible,
  hit,
  resize,
  copyGraph,
  length,
  bounds,
  isEdge,
  pathPoints,
  editPoint,
  rotate,
  center,
  resizeBox,
  edgeLabel,
  pathTypes,
  inks,
  clamp,
} from '../model/board.js'
import { apply, normalize, inverse, conditional } from '../model/changes.js'
import { detachBroken } from '../model/tree.js'
import { related, stack } from '../model/structure.js'
import { modeFor, stylable, restyle, textBox } from '../model/style.js'
import { Stage } from '../render/scene.js'
import { icon, $, tools } from './icons.js'

function rect(p, q) {
  return {
    x: Math.min(p.x, q.x),
    y: Math.min(p.y, q.y),
    w: Math.abs(p.x - q.x),
    h: Math.abs(p.y - q.y),
  }
}
const corners = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
]
const corner = (e, i) =>
  rotate({ x: e.x + corners[i][0] * e.w, y: e.y + corners[i][1] * e.h }, center(e), e.angle)

export class Editor {
  constructor(board, events) {
    this.board = board
    this.events = events
    this.selected = new Set()
    this.hiddenLayers = new Set()
    this.undo = []
    this.redo = []
    this.cursors = new Map()
    this.preview = []
    this.touches = new Map()
    this.pen = {
      stroke: inks[0],
      ink: inks[0],
      fill: 'transparent',
      size: 22,
      width: 2.4,
      rough: board.sketch,
      hand: board.sketch,
    }
    this.root = $('stage')
    this.stage = new Stage(this.root, () => this.refresh())
    for (const [id, symbol, name, key] of tools) {
      if (['rect', 'pen', 'eraser'].includes(id)) {
        const sep = document.createElement('i')
        sep.className = 'sep'
        $('tools').append(sep)
      }
      const b = document.createElement('button')
      b.append(icon(symbol))
      b.dataset.tool = id
      b.setAttribute('aria-label', name + ' (' + key + ')')
      b.onclick = () => this.use(id)
      $('tools').append(b)
    }
    this.use('select')
    this.bind()
    this.fit()
    new ResizeObserver(() => {
      const refit = this.isFitted()
      this.stage.resize()
      if (refit) this.fit()
      this.refresh()
    }).observe(this.root)
    Promise.all([
      document.fonts.load('550 24px Caveat'),
      document.fonts.load('700 18px "DM Sans"'),
    ]).then(() => {
      this.stage.clear()
      this.refresh()
    })
  }
  use(tool) {
    this.tool = tool
    this.selected.clear()
    this.cancel()
    this.root.style.cursor =
      tool === 'pan'
        ? 'grab'
        : tool === 'select'
          ? 'default'
          : tool === 'text'
            ? 'text'
            : 'crosshair'
    for (const b of $('tools').querySelectorAll('button')) {
      const active = b.dataset.tool === tool
      b.classList.toggle('active', active)
      b.setAttribute('aria-pressed', active)
    }
    this.refresh()
  }
  cancel() {
    if (this.drag && this.preview.length) this.events.move(this.drag.p, null)
    this.drag = null
    this.preview = []
    this.refresh()
  }
  replace(board, fit = false) {
    if (fit || this.board.sketch !== board.sketch) {
      Object.assign(this.pen, { rough: board.sketch, hand: board.sketch })
    }
    this.board = board
    const present = new Set(board.items.map((e) => e.id))
    for (const id of this.selected) if (!present.has(id)) this.selected.delete(id)
    if (fit) {
      this.hiddenLayers.clear()
      this.events.reset?.()
      this.undo = []
      this.redo = []
      this.use('select')
      this.fit()
      this.home()
    }
    this.refresh()
    this.events.changed(board)
  }
  commit(set = [], remove = [], title, stack = this.undo, meta = {}) {
    if (!this.events.allowed()) return false
    try {
      const tx = normalize({
        set: this.board.version === 2 ? detachBroken(this.board.items, set, remove) : set,
        remove,
        title,
        sketch: meta.sketch,
        slots: meta.slots,
        watch: meta.watch,
        retract: meta.history ? meta.retract : undefined,
        put: meta.put,
        drop: meta.drop,
      })
      if (
        !tx.set.length &&
        !tx.remove.length &&
        !tx.put &&
        !tx.drop &&
        !('title' in tx) &&
        !('sketch' in tx)
      )
        return false
      const board = apply(this.board, tx)
      if (this.events.compatible && !this.events.compatible(board))
        throw Error('Für diese Funktion müssen alle Teilnehmenden den Editor aktualisieren.')
      const record = { tx, inverse: inverse(this.board, tx) }
      if (stack) {
        stack.push(record)
        if (stack.length > 75) stack.shift()
      }
      if (stack === this.undo && !meta.history) this.redo = []
      this.replace(board)
      this.events.edit(tx)
      return true
    } catch (e) {
      this.events.warn(e.message)
      return false
    }
  }
  history(redo = false) {
    if (!this.events.allowed()) return
    const from = redo ? this.redo : this.undo,
      to = redo ? this.undo : this.redo
    const record = from.pop()
    if (!record) return
    const tx = conditional(this.board, record.tx, record.inverse)
    if (!this.commit(tx.set, tx.remove, tx.title, to, { ...tx, history: true }))
      this.events.warn('Diese Änderung wurde bereits überschrieben.')
    this.use('select')
  }
  update({ set = [], remove = [], title, ...meta }) {
    return this.commit(set, remove, title, this.undo, meta)
  }
  home() {
    const section = this.board.records?.find((r) => r.kind === 'section' && r.home)
    if (!section) return
    const ids = new Set(section.members)
    const items = this.scene().filter((e) => ids.has(e.id))
    if (items.length) this.stage.fit(items, this.events.gutter?.())
  }
  scene(items = this.board.items) {
    const sorted = stack(items, this.board.records)
    const hidden = new Set()
    if (this.hiddenLayers.size)
      for (const e of sorted) if (this.hiddenLayers.has(e.layer || '')) hidden.add(e.id)
    this.filter?.(sorted, hidden)
    return visible(sorted, hidden)
  }
  isFitted() {
    const { x, y, zoom } = this.stage
    return this.fitted && x === this.fitted.x && y === this.fitted.y && zoom === this.fitted.zoom
  }
  fit() {
    const right = this.events.gutter?.() || 0
    const area = this.stage.fit(this.scene(), right)
    const { x, y, zoom } = this.stage
    this.fitted = { x, y, zoom, right, area }
  }
  get chosen() {
    return this.board.items.filter((e) => this.selected.has(e.id))
  }
  select(items) {
    this.selected = new Set(items.map((e) => e.id))
    const groups = new Set(items.map((e) => e.group).filter(Boolean))
    if (groups.size) for (const e of this.scene()) if (groups.has(e.group)) this.selected.add(e.id)
    this.refresh()
  }
  get scope() {
    if (this.selected.size) return 'Auswahl'
    return ['select', 'pan', 'eraser'].includes(this.tool) ? 'Board' : 'Neu'
  }
  mode(sketch) {
    const scope = this.scope
    const changes = { rough: sketch, hand: sketch }
    if (scope === 'Neu') {
      Object.assign(this.pen, changes)
      this.refresh()
    } else {
      const changed = (scope === 'Board' ? this.board.items : this.chosen)
        .filter((e) => e.lock !== 'all' && stylable(e) && (e.rough !== sketch || e.hand !== sketch))
        .map((e) => ({ ...e, ...changes }))
      const meta = scope === 'Board' && this.board.sketch !== sketch ? { sketch } : {}
      if (
        (changed.length || 'sketch' in meta) &&
        !this.commit(changed, [], undefined, this.undo, meta)
      )
        return
      if (scope === 'Board') Object.assign(this.pen, changes)
      this.refresh()
    }
    this.events.warn(
      (scope === 'Neu' ? 'Neue Objekte' : scope) + ' · ' + (sketch ? 'Skizze' : 'Präzise'),
    )
  }
  style(values) {
    if (this.selected.size) {
      const changed = []
      for (const e of this.chosen) {
        const updated = restyle(e, values)
        if (JSON.stringify(e) !== JSON.stringify(updated)) changed.push(updated)
      }
      if (changed.length) this.commit(changed)
    } else Object.assign(this.pen, values)
    this.refresh()
  }
  removing(ids) {
    const remove = new Set(ids)
    for (const e of this.board.items) if (remove.has(e.from) || remove.has(e.to)) remove.add(e.id)
    return remove
  }
  remove(ids = this.selected) {
    const remove = this.removing(ids)
    if (remove.size) this.commit([], Array.from(remove))
    this.selected.clear()
    this.refresh()
  }
  duplicate() {
    if (!this.chosen.length) return
    this.insert(this.visibleSelection, 28, 28, related(this.board, this.chosen))
  }
  insert(items, dx = 28, dy = 28, records = []) {
    const { items: set, records: put } = copyGraph(items, records, dx, dy)
    this.use('select')
    if (this.update({ set, put })) this.select(set)
  }
  get visibleSelection() {
    return this.scene().filter((e) => this.selected.has(e.id))
  }
  refresh() {
    if (this.frame) return
    this.frame = requestAnimationFrame(() => {
      this.frame = null
      this.draw()
    })
  }
  draw() {
    const s = this.stage,
      items = new Map(this.board.items.map((e) => [e.id, e]))
    for (const c of this.cursors.values()) {
      const p = s.point(c)
      c.node.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px)'
      if (c.preview) items.set(c.preview.id, c.preview)
    }
    for (const e of this.preview) items.set(e.id, e)
    if (this.drag?.erase) for (const id of this.removing(this.drag.erase)) items.delete(id)
    const scene = this.scene([...items.values()])
    this.root.dataset.shown = scene.length
    s.render(scene)
    const overlay = $('overlay')
    overlay.replaceChildren()
    this.diagram?.drawGuides(overlay)
    const box = (e, handles, item) => {
      const p = s.point(e),
        r = document.createElement('div')
      r.className = 'selection' + (handles ? '' : ' multi')
      Object.assign(r.style, {
        left: p.x - 3 + 'px',
        top: p.y - 3 + 'px',
        width: e.w * s.zoom + 6 + 'px',
        height: e.h * s.zoom + 6 + 'px',
      })
      if (handles) {
        const edge = isEdge(item)
        const points = edge ? pathPoints(item) : corners.map((_, i) => corner(item, i))
        for (const point of points) {
          const handle = document.createElement('i')
          if (edge) handle.className = 'endpoint'
          handle.style.left = (point.x - e.x) * s.zoom + 3 + 'px'
          handle.style.top = (point.y - e.y) * s.zoom + 3 + 'px'
          r.append(handle)
        }
      }
      overlay.append(r)
    }
    for (const e of scene)
      if (this.selected.has(e.id)) box(bounds([e]), this.selected.size === 1 && !e.lock, e)
    if (this.drag?.type === 'marquee') box(this.drag.box, false)
    const percentage = Math.round(s.zoom * 100) + ' %'
    $('percent').textContent = percentage
    $('percent').setAttribute('aria-label', percentage + ' · Auf 100 % setzen')
    $('undo').disabled = !this.undo.length
    $('redo').disabled = !this.redo.length
    const chosen = this.chosen,
      e = chosen[0] || this.pen
    $('actions').hidden = !chosen.length
    $('write').disabled =
      chosen.length !== 1 || e.lock === 'all' || ['pen', 'illustration', 'image'].includes(e.type)
    $('color').style.backgroundColor =
      e.type === 'text' ? e.ink : e.type === 'note' ? e.fill : e.stroke
    const scope = this.scope
    const styledItems = scope === 'Board' ? this.board.items : chosen
    const mode = modeFor(styledItems, this.pen)
    const disabled = chosen.length > 0 && !chosen.some(stylable)
    $('scope').textContent = scope
    $('scope').title =
      scope === 'Board'
        ? 'Alle Objekte und neue Formen'
        : scope === 'Neu'
          ? 'Nur neue Objekte'
          : 'Nur ausgewählte Objekte'
    $('palette').disabled = disabled
    for (const [id, value, label] of [
      ['sketch', true, 'Skizze'],
      ['precise', false, 'Präzise'],
    ]) {
      const b = $(id)
      b.disabled = disabled
      b.classList.toggle('active', !disabled && mode === value)
      b.setAttribute(
        'aria-pressed',
        mode === 'mixed' ? 'mixed' : String(!disabled && mode === value),
      )
      b.title = label + ' · ' + $('scope').title + (disabled ? ' · Bild bleibt unverändert' : '')
    }
    $('title').textContent = this.board.title
    document.title = this.board.title + ' · CollaborationDraw'
    this.root.dataset.count = this.board.items.length
    this.events.frame?.(scene)
  }
  cursor(id, m, user) {
    if (!user) return
    let c = this.cursors.get(id)
    if (!c) {
      const node = document.createElement('div'),
        b = document.createElement('b'),
        span = document.createElement('span')
      node.className = 'cursor'
      node.style.color = user.color
      span.textContent = user.name
      b.append(span)
      node.append(icon('MousePointer2'), b)
      $('cursors').append(node)
      c = { node }
      this.cursors.set(id, c)
    }
    clearTimeout(c.timer)
    Object.assign(c, m)
    c.timer = setTimeout(() => {
      c.node.remove()
      this.cursors.delete(id)
      this.refresh()
    }, 12000)
    this.refresh()
  }
  members(users) {
    for (const [id, c] of this.cursors)
      if (!users.find((u) => u.id === id)) {
        clearTimeout(c.timer)
        c.node.remove()
        this.cursors.delete(id)
      }
    this.refresh()
  }
  at(p, onlyShapes = false) {
    return this.scene()
      .reverse()
      .find((e) => (!onlyShapes || !e.points) && hit(e, p, Math.min(18, 6 / this.stage.zoom)))
  }
  editText(e = this.chosen[0], fresh = false) {
    if (e?.binding || e?.formula) {
      this.events.warn('Bitte die Datenbindung oder Formel unter Diagramm → Tabellen ändern.')
      return
    }
    if (
      !e ||
      e.lock === 'all' ||
      ['image', 'pen', 'illustration'].includes(e.type) ||
      !this.events.allowed()
    )
      return
    const anchor = isEdge(e)
      ? edgeLabel(visible(this.board.items).find((o) => o.id === e.id) || e)
      : e
    const a = $('typing'),
      p = this.stage.point(anchor),
      z = this.stage.zoom
    const w = clamp(anchor.w * z, 155, this.stage.w - 16),
      h = clamp(anchor.h * z, 58, Math.max(58, this.stage.h / 2))
    if (isEdge(e)) {
      p.x -= (w - anchor.w * z) / 2
      p.y -= (h - anchor.h * z) / 2
    }
    a.value = e.text
    a.hidden = false
    Object.assign(a.style, {
      left: clamp(p.x, 6, this.stage.w - w - 6) + 'px',
      top: clamp(p.y, 6, this.stage.h - h - 6) + 'px',
      width: w + 'px',
      height: h + 'px',
      fontSize: clamp(e.size * z, 16, 48) + 'px',
      fontFamily: e.hand ? 'Caveat' : 'DM Sans',
      textAlign: e.align,
    })
    let cancel = false
    a.onkeydown = (ev) => {
      if (ev.key === 'Escape') {
        cancel = true
        a.blur()
      }
      if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) {
        ev.preventDefault()
        a.blur()
      }
    }
    a.onblur = () => {
      a.hidden = true
      if (cancel || (!fresh && e.text === a.value)) return
      if (fresh && !a.value && e.type === 'text') return
      const latest = fresh ? e : this.board.items.find((o) => o.id === e.id)
      if (!latest) return
      const updated = { ...latest, text: a.value }
      if (e.type === 'text') {
        if (!a.value.trim()) {
          if (!fresh) this.remove([e.id])
          return
        }
        Object.assign(updated, textBox(a.value, latest.size))
      }
      if (this.commit([updated])) this.select([updated])
    }
    a.focus()
    a.select()
  }
  coords(e) {
    const r = this.root.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  down(ev) {
    this.middlePan = ev.button === 1 && ev.target !== $('typing')
    if (ev.target === $('typing') || ev.button > 1) return
    if (!$('typing').hidden) {
      $('typing').blur()
      return
    }
    ev.preventDefault()
    this.root.focus({ preventScroll: true })
    this.root.setPointerCapture(ev.pointerId)
    const s = this.stage,
      screen = this.coords(ev),
      p = s.world(screen.x, screen.y)
    this.touches.set(ev.pointerId, screen)
    if (this.touches.size > 1) {
      this.cancel()
      const [a, b] = this.touches.values()
      this.pinch = {
        distance: length(a, b) || 1,
        z: s.zoom,
        anchor: s.world((a.x + b.x) / 2, (a.y + b.y) / 2),
      }
      return
    }
    const d = (this.drag = {
      p,
      screen,
      pid: ev.pointerId,
      type: this.tool === 'marker' ? 'pen' : this.tool,
    })
    if (ev.button === 1 || this.space || this.tool === 'pan') {
      d.type = 'pan'
      d.x = s.x
      d.y = s.y
      return
    }
    if (d.type === 'laser') {
      this.events.beam(p)
      return
    }
    const target = this.at(p)
    if (this.tool === 'select') {
      const item = this.selected.size === 1 ? this.visibleSelection[0] : null
      if (item && !item.lock) {
        const b = item
        const edge = isEdge(item)
        const points = edge ? pathPoints(item) : corners.map((_, i) => corner(b, i))
        let i = -1,
          nearest = ev.pointerType === 'touch' ? 18 : 10
        for (const [j, point] of points.entries()) {
          const dist = length(p, point) * s.zoom
          if (dist < nearest) {
            i = j
            nearest = dist
          }
        }
        if (i >= 0) {
          d.type = edge ? 'point' : 'resize'
          if (edge) d.index = i
          else d.start = corner(b, (i + 2) % 4)
          d.item = item
          return
        }
      }
      if (target) {
        if (ev.shiftKey && this.selected.has(target.id)) {
          this.selected.delete(target.id)
          if (target.group)
            for (const e of this.chosen) if (e.group === target.group) this.selected.delete(e.id)
          this.cancel()
          return
        }
        if (!this.selected.has(target.id)) {
          if (!ev.shiftKey) this.selected.clear()
          this.selected.add(target.id)
          if (target.group) this.select(this.chosen)
        }
        if (this.chosen.some((e) => e.lock)) {
          this.events.warn('Position gesperrt. Im Arbeitsbereich unter Struktur entsperren.')
          this.cancel()
          return
        }
        d.type = 'move'
        d.items = this.chosen
        d.target = target
      } else {
        this.selected.clear()
        d.type = 'marquee'
        d.box = rect(p, p)
      }
    } else if (d.type === 'eraser') {
      d.erase = new Set(target ? [target.id] : [])
    } else {
      if (['rect', 'diamond', 'ellipse', 'note'].includes(d.type))
        Object.assign(p, this.diagram.point(p, ev))
      d.id = uid()
      d.points = [[p.x, p.y]]
      if (['arrow', 'line'].includes(d.type)) d.from = this.at(p, true)?.id
    }
    this.refresh()
  }
  move(ev) {
    const s = this.stage,
      screen = this.coords(ev),
      q = s.world(screen.x, screen.y),
      d = this.drag
    if (this.touches.has(ev.pointerId)) this.touches.set(ev.pointerId, screen)
    if (this.pinch) {
      if (this.touches.size >= 2) {
        const [a, b] = this.touches.values(),
          g = this.pinch
        s.zoom = clamp((g.z * length(a, b)) / g.distance, 0.02, 8)
        s.x = g.anchor.x - ((a.x + b.x) / 2 - s.w / 2) / s.zoom
        s.y = g.anchor.y - ((a.y + b.y) / 2 - s.h / 2) / s.zoom
        this.refresh()
      }
      return
    }
    if (d && d.pid === ev.pointerId) {
      const { p, type } = d
      if (!d.moved && length(screen, d.screen) < 3) return
      d.moved = true
      if (type === 'laser') {
        this.events.beam(q)
        return
      }
      if (type === 'pan') {
        s.x = d.x - (screen.x - d.screen.x) / s.zoom
        s.y = d.y - (screen.y - d.screen.y) / s.zoom
      } else if (type === 'move') {
        const e = d.target
        if (d.items.length === 1 && isEdge(e) && e.from && e.to && e.points.length === 2) {
          const [a, b] = pathPoints(e)
          this.preview = [
            element(
              line(
                [
                  [a.x, a.y],
                  [q.x, q.y],
                  [b.x, b.y],
                ],
                { ...e, angle: 0, ortho: false },
              ),
            ),
          ]
          d.bend = true
        } else {
          const delta = this.diagram.delta(d, q, ev)
          this.preview = d.items.map((e) => ({ ...e, x: e.x + delta.x, y: e.y + delta.y }))
        }
      } else if (type === 'point') {
        this.preview = [editPoint(d.item, d.index, q, this.at(q, true)?.id)]
      } else if (type === 'text') {
        return
      } else if (type === 'resize') {
        const b = resizeBox(d.start, this.diagram.point(q, ev), d.item.angle)
        this.preview = [resize(d.item, b)]
      } else if (type === 'marquee') {
        d.box = rect(p, q)
        const b = d.box
        this.select(
          this.scene().filter((item) => {
            const e = bounds([item])
            return e.x >= b.x && e.x + e.w <= b.x + b.w && e.y >= b.y && e.y + e.h <= b.y + b.h
          }),
        )
      } else if (type === 'eraser') {
        const t = this.at(q)
        if (t) d.erase.add(t.id)
      } else {
        const style = { ...this.strokeStyle(), id: d.id, type, ink: this.pen.stroke }
        if (pathTypes.includes(type)) {
          if (
            type === 'pen' &&
            d.points.length < 12000 &&
            (d.points.at(-1)[0] !== q.x || d.points.at(-1)[1] !== q.y)
          )
            d.points.push([q.x, q.y])
          const to = type === 'pen' ? undefined : this.at(q, true)?.id
          this.preview = [
            element(
              line(type === 'pen' ? d.points : [...d.points, [q.x, q.y]], {
                ...style,
                ...(type === 'pen' ? {} : this.diagram.route()),
                from: d.from,
                to: to === d.from ? undefined : to,
                fill: 'transparent',
              }),
            ),
          ]
        } else {
          Object.assign(q, this.diagram.point(q, ev))
          if (ev.shiftKey) q.y = p.y + Math.sign(q.y - p.y || 1) * Math.abs(q.x - p.x)
          this.preview = [this.shape(type, d.id, rect(p, q))]
        }
      }
      this.refresh()
    }
    if (!this.lastMove || performance.now() - this.lastMove > 45) {
      this.events.move(q, this.preview[0])
      this.lastMove = performance.now()
    }
  }
  strokeStyle() {
    return this.tool === 'marker'
      ? { ...this.pen, stroke: '#ffca24', width: 23, opacity: 0.43, rough: false }
      : this.pen
  }
  shape(type, id, b) {
    const note = type === 'note'
    return element({
      ...this.pen,
      id,
      type,
      ...b,
      w: Math.max(3, b.w),
      h: Math.max(3, b.h),
      radius: type === 'rect' ? 10 : 0,
      ink: this.pen.stroke,
      fill: note && this.pen.fill === 'transparent' ? '#ffed9f' : this.pen.fill,
      hand: this.pen.hand,
    })
  }
  up(ev) {
    this.touches.delete(ev.pointerId)
    if (this.touches.size < 2) this.pinch = null
    const d = this.drag
    if (!d || d.pid !== ev.pointerId) return
    const { p, type } = d,
      screen = this.coords(ev)
    const q = this.stage.world(screen.x, screen.y)
    this.events.move(q, null)
    if (type === 'eraser') {
      this.cancel()
      if (d.erase.size) this.remove(d.erase)
      return
    }
    if (type === 'text') {
      this.use('select')
      this.editText(
        element({
          ...this.pen,
          type: 'text',
          x: p.x,
          y: p.y,
          w: 200,
          h: 44,
          ink: this.pen.stroke,
          align: 'left',
        }),
        true,
      )
      return
    }
    if (!d.moved && pathTypes.includes(type)) {
      const end = type === 'pen' ? [p.x + 0.1, p.y + 0.1] : [p.x + 140, p.y]
      this.preview = [
        element(
          line([[p.x, p.y], end], {
            ...this.strokeStyle(),
            id: d.id,
            type,
            ...(type === 'pen' ? {} : this.diagram.route()),
            from: d.from,
            ink: this.pen.stroke,
            fill: 'transparent',
          }),
        ),
      ]
    }
    if (!d.moved && ['rect', 'diamond', 'ellipse', 'note'].includes(type)) {
      this.preview = [
        this.shape(type, d.id, {
          x: p.x - 80,
          y: p.y - (type === 'note' ? 74 : 50),
          w: 160,
          h: type === 'note' ? 148 : 100,
        }),
      ]
    }
    if (!d.moved && type === 'move' && ev.pointerType === 'touch') {
      if (this.tap?.id === d.target.id && performance.now() - this.tap.t < 460)
        this.editText(d.target)
      this.tap = { id: d.target.id, t: performance.now() }
    }
    const objects = this.preview
    this.preview = []
    this.cancel()
    if (!objects.length) return
    if (d.items || d.item) {
      const current = new Map(this.board.items.map((e) => [e.id, e]))
      const changed = objects.flatMap((e) => {
        const now = current.get(e.id)
        if (!now) return []
        if (type === 'point' || d.bend) {
          const { x, y, w, h, angle, points, from, to, ortho, exit, entry } = e
          return [{ ...now, x, y, w, h, angle, points, from, to, ortho, exit, entry }]
        }
        return [
          d.item ? resize(now, { x: e.x, y: e.y, w: e.w, h: e.h }) : { ...now, x: e.x, y: e.y },
        ]
      })
      this.commit(changed)
      return
    }
    if (!this.commit(objects)) return
    if (type !== 'pen') {
      this.use('select')
      this.select(objects)
      if (type === 'note') this.editText(objects[0])
    }
  }
  bind() {
    // Middle-button navigation must not additionally paste the Linux primary
    // selection. Some browsers dispatch paste on release, after pointerup.
    const preventMiddle = (e) => {
      if (e.button === 1 && e.target !== $('typing')) e.preventDefault()
    }
    this.root.onmousedown = preventMiddle
    this.root.onmouseup = preventMiddle
    this.root.onauxclick = preventMiddle
    this.root.onpointerdown = (e) => this.down(e)
    this.root.onpointermove = (e) => this.move(e)
    this.root.onpointerup = (e) => {
      preventMiddle(e)
      this.up(e)
      if (e.button === 1)
        requestAnimationFrame(() => {
          if (!this.touches.has(e.pointerId)) this.middlePan = false
        })
    }
    this.root.onpointercancel = (e) => {
      this.middlePan = false
      this.touches.delete(e.pointerId)
      this.pinch = null
      this.cancel()
    }
    this.root.ondblclick = (e) => {
      if (e.target === $('typing') || this.tool !== 'select') return
      const p = this.coords(e)
      this.editText(this.at(this.stage.world(p.x, p.y)))
    }
    this.root.onwheel = (e) => {
      if (e.target === $('typing')) return
      e.preventDefault()
      const s = this.stage
      if (e.ctrlKey || e.metaKey || (Math.abs(e.deltaY) >= 60 && e.deltaX === 0))
        s.zoomAt(s.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.009 : 0.002)), this.coords(e))
      else {
        s.x += e.deltaX / s.zoom
        s.y += e.deltaY / s.zoom
        this.refresh()
      }
    }
    window.addEventListener('keydown', (e) => {
      this.middlePan = false
      if (
        $('dialog').open ||
        e.defaultPrevented ||
        e.target.matches('input,textarea,select,[contenteditable=true]')
      )
        return
      const mod = e.metaKey || e.ctrlKey,
        k = e.key.toUpperCase()
      if (mod) {
        if (k === 'Z') this.history(e.shiftKey)
        else if (k === 'Y') this.history(true)
        else if (k === 'D') this.duplicate()
        else if (k === 'A') {
          this.use('select')
          this.select(this.scene())
        } else if (k === 'S') this.events.save()
        else if (k === 'O') this.events.open()
        else return
        e.preventDefault()
        return
      }
      if (e.altKey) return
      if (
        e.target.matches('button') &&
        (k === 'ENTER' || k === ' ') &&
        e.target.matches(':focus-visible')
      )
        return
      const arrow = { ARROWLEFT: [-1, 0], ARROWRIGHT: [1, 0], ARROWUP: [0, -1], ARROWDOWN: [0, 1] }[
        k
      ]
      if (arrow && this.selected.size) {
        const step = e.shiftKey ? 10 : 1
        this.commit(
          this.chosen
            .filter((item) => !item.from || !item.to || item.points.length > 2)
            .map((item) => ({ ...item, x: item.x + arrow[0] * step, y: item.y + arrow[1] * step })),
        )
        e.preventDefault()
        return
      }
      if (k === ' ') {
        this.space = true
        e.preventDefault()
      }
      if (k === 'ESCAPE') this.use('select')
      if (k === 'BACKSPACE' || k === 'DELETE') {
        this.remove()
        e.preventDefault()
      }
      if (k === 'ENTER' && this.selected.size === 1) {
        e.preventDefault()
        this.editText()
      }
      if (k === 'F') this.fit()
      if (k === '+' || k === '-') this.stage.zoomAt(this.stage.zoom * (k === '+' ? 1.2 : 1 / 1.2))
      const t = tools.find((t) => t[3] === k)
      if (t) this.use(t[0])
    })
    window.addEventListener('keyup', (e) => {
      if (e.key === ' ') this.space = false
    })
    window.addEventListener('blur', () => {
      this.space = false
    })
    $('fit').onclick = () => this.fit()
    $('out').onclick = () => this.stage.zoomAt(this.stage.zoom / 1.2)
    $('in').onclick = () => this.stage.zoomAt(this.stage.zoom * 1.2)
    $('percent').onclick = () => this.stage.zoomAt(1)
    $('undo').onclick = () => this.history()
    $('redo').onclick = () => this.history(true)
    $('duplicate').onclick = () => this.duplicate()
    $('delete').onclick = () => this.remove()
    $('write').onclick = () => this.editText()
    $('precise').onclick = () => this.mode(false)
    $('sketch').onclick = () => this.mode(true)
  }
}
