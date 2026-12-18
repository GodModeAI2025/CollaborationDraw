import { $ } from './icons.js'
import flow from '../../public/examples/plan.mmd?raw'
import sample from '../../public/examples/freigabe.bpmn?raw'

export function codePanel(ui) {
  $('codeTools').innerHTML = `
 <hr><details><summary id="code">Mermaid und BPMN</summary>
 <div class="sub">
 <p>Flussdiagramme mit flowchart oder graph. Rechteck, Raute, Kreis, Datenbank und beschriftete Pfeile werden zu einzelnen Objekten.</p>
 <textarea id="mermaid" aria-label="Mermaid-Code" rows="6" placeholder="flowchart LR&#10;A[Start] --&gt; B{OK?}"></textarea>
 <div class="line"><button class="outline" id="sampleMermaid">Beispiel laden</button><button class="primary" id="makeFlow">Einfügen</button></div>
 <p>BPMN-Dateien brauchen eine Diagrammebene mit Koordinaten. Das Beispiel zeigt eine Entscheidung und beide Ausgänge.</p>
 <button class="secondary" id="exampleBpmn">BPMN-Beispiel einfügen</button>
 <button class="outline" id="diagramImport">Zeichnung laden</button></div></details>
 <p id="importReport" class="callout" aria-live="polite"></p>`
  $('sampleMermaid').onclick = () => {
    $('mermaid').value = flow
    $('mermaid').focus()
  }
  $('makeFlow').onclick = () => ui.ingest([new File([$('mermaid').value], 'Ablauf.mmd')])
  $('exampleBpmn').onclick = () => ui.ingest([new File([sample], 'Freigabe.bpmn')])
  $('diagramImport').onclick = () => $('files').click()
}
