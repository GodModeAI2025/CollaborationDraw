import { suggest } from '../model/tree.js'
import { $ } from './icons.js'
import { visible, element } from '../model/board.js'
import { node, action, overview } from './workspace.js'

const examples = import.meta.glob('/docs/canvas/beispiele/*.cdraw', {
  query: '?raw',
  import: 'default',
  eager: true,
})
export function templatePanel(ui) {
  const page = ui.tab(
    'templates',
    'Vorlagen',
    'LayoutTemplate',
    `
 <h3>Sommerfest planen</h3>
 <p>Füge eine bearbeitbare Vorlage ein. Der erste Import ersetzt das unveränderte Beispielboard.</p>
 <label><input id="portrait" type="checkbox">Hochformat für kleine Bildschirme</label>
 <div id="examples" class="sub"></div>
 <hr><h3>Eigene Vorlagen</h3>
 <p>Speichere dein Board als Projektdatei. Beim Einfügen bekommt jede Kopie eigene Verbindungen.</p>
 <div class="line"><button class="secondary" id="ownTemplate">Vorlage laden</button>
 <button class="outline" id="saveTemplate">Board speichern</button></div>
 <input hidden id="chooseTemplate" type="file" accept=".cdraw,.json">`,
  )
  const list = $('examples')
  const show = () => {
    const suffix = $('portrait').checked ? '-hoch' : ''
    const choices = [
      ['Whiteboard', 'Ideen sammeln'],
      ['Diagramm', 'Aufgaben zuordnen'],
      ['Mindmap', 'Themen gliedern'],
    ]
    list.replaceChildren(
      ...choices.map(([name, description]) => {
        const filename = name + suffix + '.cdraw'
        const raw = examples['/docs/canvas/beispiele/' + filename]
        const b = action(
          '',
          async () => {
            b.disabled = true
            try {
              let source = raw
              if (name === 'Mindmap') {
                const data = JSON.parse(raw)
                const nodes = new Map(suggest(data.items, 'root').map((e) => [e.id, e]))
                data.items = data.items.map((e) => nodes.get(e.id) || e)
                data.version = 2
                source = JSON.stringify(data)
              }
              await ui.ingest([new File([source], filename, { type: 'application/json' })])
            } finally {
              b.disabled = false
            }
          },
          'previewTemplate',
        )
        b.id = 'template-' + name.toLowerCase()
        const canvas = node('canvas')
        canvas.width = 210
        canvas.height = 130
        overview(canvas, visible(JSON.parse(raw).items.map(element)))
        const text = node('span', name)
        text.append(node('small', description))
        b.append(canvas, text)
        return b
      }),
    )
  }
  $('portrait').checked = innerWidth < 680 && innerHeight > innerWidth
  $('portrait').onchange = show
  $('saveTemplate').onclick = ui.saveProject
  $('ownTemplate').onclick = () => $('chooseTemplate').click()
  $('chooseTemplate').onchange = (e) => {
    ui.ingest([...e.target.files])
    e.target.value = ''
  }
  show()
  return page
}
