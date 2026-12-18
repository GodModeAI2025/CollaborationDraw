import { codePanel } from './code.js'
import { tables } from './data.js'
import { library } from './library.js'
import { $ } from './icons.js'
import { node, labelOf } from './workspace.js'
import { bounds, element, line, center, pathPoints, isEdge } from '../model/board.js'
import { roundGrid, snapDelta } from '../model/routing.js'

const sides = `<option value="">Automatisch</option><option value="north">Oben</option><option value="east">Rechts</option><option value="south">Unten</option><option value="west">Links</option>`
const panel = `
 <h3>Einrasten</h3>
 <div class="line"><label>Raster<select id="grid"><option value="0">Aus</option><option value="10">10</option><option value="20" selected>20</option><option value="40">40</option></select></label>
 <label><input id="guides" type="checkbox" checked>Hilfslinien</label></div>
 <p>Mit Alt frei bewegen. Einrasten und Hilfslinien gelten nur in deiner Diagrammansicht.</p>
 <div id="library"></div>
 <h3>Verbinden</h3>
 <label><input id="orthogonal" type="checkbox" checked>Neue Verbinder rechtwinklig</label>
 <div class="line"><label>Ausgang<select id="fromSide">${sides}</select></label><label>Eingang<select id="toSide">${sides}</select></label></div>
 <div id="routing" class="line"><button id="useRoute" class="secondary">Rechtwinklig</button><button id="straight" class="outline">Gerade</button></div>
 <p id="connectorHint"></p>
 <div class="line"><button id="drawLink" class="outline">Pfeil ziehen</button><button id="linkNodes" class="primary">Verbinden</button></div>
 <div id="dataTools"></div>
 <div id="codeTools"></div>`
const side = (id) => $(id).value || undefined
function coords(nodes) {
  return nodes.map((e) => {
    const c = center(e)
    return [c.x, c.y]
  })
}

export class Diagram {
  constructor(ui) {
    this.ui = ui
    this.editor = ui.editor
    this.page = ui.modePage('diagram', 'Diagramm', panel)
    this.editor.diagram = this
    library(ui)
    tables(ui)
    codePanel(ui)
    $('grid').onchange = () => this.settings()
    $('drawLink').onclick = () => {
      this.editor.use('arrow')
      ui.close(true)
    }
    $('linkNodes').onclick = () => {
      const ids = [...this.editor.selected]
      const pair = ids.map((id) => this.editor.chosen.find((e) => e.id === id))
      if (pair.length !== 2 || pair.some((e) => !e || e.points)) return
      const edge = element(
        line(coords(pair), {
          ...this.editor.pen,
          ...this.route(),
          type: 'arrow',
          from: pair[0].id,
          to: pair[1].id,
          fill: 'transparent',
        }),
      )
      if (this.editor.commit([edge])) this.editor.select([edge])
    }
    $('useRoute').onclick = () => this.changeRoute(true)
    $('straight').onclick = () => this.changeRoute(false)
    ui.updaters.push(() => {
      if (!this.page.hidden) this.render()
    })
  }
  get active() {
    return this.ui.mode === 'diagram'
  }
  settings() {
    this.editor.stage.grid = this.active ? Number($('grid').value) : 0
    this.editor.refresh()
  }
  point(p, ev) {
    const grid = this.editor.stage.grid
    if (!grid || ev.altKey) return p
    return { x: roundGrid(p.x, grid), y: roundGrid(p.y, grid) }
  }
  delta(d, q, ev) {
    const shift = { x: q.x - d.p.x, y: q.y - d.p.y }
    d.guides = null
    if (!this.active || ev.altKey || !d.items.some((e) => !e.points)) return shift
    if (!d.targets) {
      const moving = new Set(d.items.map((e) => e.id))
      d.targets = $('guides').checked
        ? this.editor
            .scene()
            .filter((e) => !e.points && !moving.has(e.id))
            .map((e) => bounds([e]))
        : []
      d.bounds = bounds(d.items.filter((e) => !e.points))
    }
    const stage = this.editor.stage
    d.guides = snapDelta(d.bounds, shift, d.targets, stage.zoom, stage.grid)
    return d.guides
  }
  drawGuides(overlay) {
    const lines = this.editor.drag?.guides
    if (!lines) return
    const p = this.editor.stage.point({ x: lines.guideX, y: lines.guideY })
    for (const key of ['x', 'y'])
      if (Number.isFinite(p[key])) {
        const guide = node('div', '', 'guide ' + key)
        guide.style[key === 'x' ? 'left' : 'top'] = p[key] + 'px'
        overlay.append(guide)
      }
  }
  route(ortho = $('orthogonal').checked) {
    return this.active ? { ortho, exit: side('fromSide'), entry: side('toSide') } : {}
  }
  changeRoute(ortho) {
    const edges = this.editor.visibleSelection.filter(isEdge)
    const set = edges.map((e) => {
      const p = pathPoints(e)
      return element(
        line(
          [
            [p[0].x, p[0].y],
            [p.at(-1).x, p.at(-1).y],
          ],
          { ...e, curve: false, angle: 0, ...this.route(ortho) },
        ),
      )
    })
    if (set.length) this.editor.commit(set)
  }
  render() {
    const selected = this.editor.chosen,
      edges = selected.filter(isEdge)
    const pair = selected.length === 2 && !selected.some((e) => e.points)
    $('routing').hidden = !edges.length
    $('linkNodes').disabled = !pair
    if (edges.length && this.edge !== edges[0].id) {
      $('fromSide').value = edges[0].exit || ''
      $('toSide').value = edges[0].entry || ''
    }
    this.edge = edges[0]?.id
    const order = pair
      ? [...this.editor.selected].map((id) => selected.find((e) => e.id === id))
      : []
    $('connectorHint').textContent = edges.length
      ? 'Neue Führung ersetzt die Wegpunkte. Ziehe einen Knick für eine freie Linie.'
      : pair
        ? labelOf(order[0]) + ' → ' + labelOf(order[1])
        : 'Zwei Formen nacheinander mit Umschalt auswählen oder einen Pfeil von Form zu Form ziehen.'
  }
}
