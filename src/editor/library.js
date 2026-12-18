import { $ } from './icons.js'
import { action, node } from './workspace.js'
import { element, bounds, inks, fills } from '../model/board.js'
import { paint } from '../render/paint.js'
import { roundGrid } from '../model/routing.js'

const packs = import.meta.glob('./packs/*.js', { import: 'default' })
export function library(ui) {
  const editor = ui.editor
  $('library').innerHTML =
    `<hr><label>Formbibliothek<select id="pack"><option value="flow">Ablauf</option><option value="uml">UML</option><option value="erd">ER-Modell</option><option value="cloud">Cloud und Infrastruktur</option><option value="bpmn">BPMN</option></select></label>
 <div id="stencils" role="group" aria-label="Symbole"></div>`
  let selected
  function place(shape) {
    const stage = editor.stage
    const grid = stage.grid || 1
    const x = roundGrid(stage.x - shape.w / 2 - (stage.w > 900 ? 150 / stage.zoom : 0), grid)
    let y = roundGrid(stage.y - shape.h / 2, grid)
    const boxes = editor.board.items
      .filter((e) => !e.points)
      .map((e) => bounds([e]))
      .sort((a, b) => a.y - b.y)
    for (const b of boxes) {
      if (
        b.x + b.w + 10 > x &&
        b.x < x + shape.w + 10 &&
        b.y < y + shape.h + 10 &&
        b.y + b.h + 10 > y
      )
        y = Math.ceil((b.y + b.h + 18) / grid) * grid
    }
    const item = element({
      ...shape,
      id: undefined,
      x,
      y,
      rough: editor.pen.rough,
      hand: editor.pen.hand,
    })
    if (editor.commit([item])) {
      editor.use('select')
      editor.select([item])
      const p = stage.point(item)
      if (p.y < 50 || p.y + item.h * stage.zoom > stage.h - 100) ui.show([item])
      if (stage.w <= 720) ui.close(true)
    }
  }
  async function show() {
    const key = $('pack').value
    if (selected === key) return
    selected = key
    $('stencils').replaceChildren()
    try {
      const entries = await packs['./packs/' + key + '.js']()
      if (selected !== key) return
      const color = 1 + ($('pack').selectedIndex % 4)
      for (const [symbol, text, type, w, h, radius] of entries) {
        const shape = element({
          symbol,
          type,
          w,
          h,
          radius,
          text,
          stroke: inks[color],
          fill: fills[color],
          width: symbol === 'end' ? 5 : 2,
          size: 16,
          bold: type === 'diamond',
          dash: symbol === 'derived',
        })
        const button = action('', () => place(shape), 'outline')
        button.dataset.symbol = symbol
        const canvas = node('canvas')
        canvas.width = 152
        canvas.height = 78
        const ctx = canvas.getContext('2d')
        const z = Math.min(138 / w, 68 / h)
        ctx.translate((canvas.width - w * z) / 2, (canvas.height - h * z) / 2)
        ctx.scale(z, z)
        paint(ctx, { ...shape, text: '', width: Math.max(3, shape.width) })
        button.append(canvas, node('span', text))
        $('stencils').append(button)
      }
    } catch {
      selected = undefined
      $('stencils').textContent = 'Paket nicht geladen. Die vorhandenen Objekte bleiben editierbar.'
    }
  }
  $('pack').onchange = show
  ui.updaters.push(() => {
    if (!$('page-diagram').hidden) show()
  })
}
