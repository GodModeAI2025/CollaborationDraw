import { $ } from './icons.js'
import { tablesOf, refreshTable, sortTable, computed } from '../model/tables.js'
import { apply, normalize } from '../model/changes.js'
import { MAX_BYTES } from '../model/board.js'
import { localPreview, preview } from './preview.js'

const letter = (i) => String.fromCharCode(65 + i)
function choices(select, options, selected = select.value) {
  select.replaceChildren(...options.map(([id, label]) => new Option(label, id)))
  if (options.some(([id]) => String(id) === selected)) select.value = selected
}
export function tables(ui) {
  const editor = ui.editor
  $('dataTools').innerHTML = `
 <hr><details><summary id="tables">Tabellen und Datenbindung</summary><div class="sub">
 <p>Erste Zeile mit Spaltennamen, erste Spalte mit eindeutigen Schlüsseln. CSV oder kopierte Tabellenwerte verwenden. Maximal 500 Datenzeilen und 1.500 Zellen pro Import.</p>
 <textarea rows="4" id="dataText" aria-label="CSV oder TSV" placeholder="ID;Menge;Preis;Summe&#10;A;4;3;0&#10;B;1;2;0"></textarea>
 <div class="line"><button class="outline" id="loadCSV">Datei lesen</button><button class="secondary" id="makeTable">Neu einfügen</button></div>
 <input id="csvFile" type="file" accept=".csv,.tsv" hidden>
 <div class="sub" id="activeTable">
 <label>Zieltabelle<select id="tableName"></select></label>
 <div class="line"><button id="wholeTable" class="outline">Tabelle wählen</button><button class="secondary" id="refreshTable">Änderungen prüfen</button></div>
 <p>Aktualisieren ergänzt neue Zeilen. Unbekannte oder fehlende Schlüssel löschen keine vorhandenen Werte. Formeln bleiben erhalten.</p>
 <label>Nach Spalte sortieren<select id="sortField"></select></label>
 <div class="line"><button id="sortTable" class="outline">Aufsteigend</button><button id="sortDesc" class="outline">Absteigend</button></div>
 <label>Datenquelle<select id="dataCell"></select></label>
 <div class="line"><button class="outline" id="chooseCell">Zelle wählen</button><button class="outline" id="chooseRow">Zeile wählen</button></div>
 <button class="secondary" id="bindCell">Auswahl mit Zelle verbinden</button>
 <button class="outline" id="unbindCell">Datenbindung lösen</button>
 </div>
 <div id="fieldTools" class="sub">
 <p id="cellName" class="callout"></p>
 <div class="line" id="valueTools"><input id="cellText" aria-label="Zellenwert" maxlength="8000"><button id="saveCell" class="secondary solo">Wert ändern</button></div>
 <label id="formulaLabel">Formel für diese Zeile<input id="formula" placeholder="=B*C" autocomplete="off" maxlength="200"></label>
 <p id="formulaHelp">Spalten A bis Z, Zahlen, +, −, * und /. Formeln entstehen nur über dieses Feld. Leer lassen zum Entfernen.</p>
 <div class="line"><label>Färben ab<input type="number" step="any" id="threshold" placeholder="Aus"></label>
 <label>Farbe<input id="ruleColor" type="color" value="#bff1df"></label></div>
 <button id="setFormula" class="secondary">Formel und Farbe anwenden</button>
 </div>
 </div></details>`
  const source = () => $('dataText').value
  const one = () => (editor.selected.size === 1 ? editor.chosen[0] : null)
  const active = () => tablesOf(editor.board.items).get($('tableName').value)
  const cell = () => editor.board.items.find((e) => e.id === $('dataCell').value)
  const pick = (items) => {
    if (!items.length) return
    ui.mind.reveal(items)
    editor.use('select')
    editor.select(items)
    render()
  }
  const safely = (fn) => async () => {
    try {
      await fn()
    } catch (err) {
      ui.warn(err.message)
    }
  }
  $('loadCSV').onclick = () => $('csvFile').click()
  $('csvFile').onchange = safely(async () => {
    const file = $('csvFile').files[0]
    $('csvFile').value = ''
    if (!file) return
    if (file.size > MAX_BYTES) throw Error('Datei ist größer als 8 MB')
    $('dataText').value = await file.text()
  })
  $('makeTable').onclick = async () => {
    const before = editor.board
    await ui.ingest([new File([source()], 'Tabelle.csv')])
    if (before !== editor.board) render(editor.board.items.at(-1)?.cell?.table)
  }
  $('tableName').onchange = () => render($('tableName').value)
  $('chooseCell').onclick = () => {
    editing = null
    pick([cell()].filter(Boolean))
  }
  $('wholeTable').onclick = () => pick(active()?.items || [])
  $('chooseRow').onclick = () => {
    const row = cell()?.cell.row
    pick(active()?.items.filter((e) => e.cell.row === row) || [])
  }
  $('bindCell').onclick = () => {
    const e = one()
    if (!e || !cell()) return
    editor.commit([{ ...e, binding: cell().id }])
  }
  $('unbindCell').onclick = () => {
    const e = one()
    if (e?.binding) editor.commit([{ ...e, binding: undefined }])
  }
  $('refreshTable').onclick = safely(() => {
    const table = active()
    if (!table) return
    const set = refreshTable(editor.board.items, table.id, source())
    const tx = normalize({ set, remove: [], watch: table.items.map((e) => e.id) })
    const next = apply(editor.board, tx)
    const scope = () => editor.board.items.filter((e) => e.cell?.table === table.id)
    const before = JSON.stringify(scope())
    const {
      canvas,
      info,
      apply: accept,
    } = localPreview(ui, 'Änderungen an der Tabelle', 'acceptTable')
    preview(canvas, computed(next.items.filter((e) => e.cell?.table === table.id)), editor.stage)
    info.textContent = set.length
      ? set.length + ' Zellen werden ergänzt oder geändert. Fehlende Zeilen bleiben erhalten.'
      : 'Keine Änderungen gefunden.'
    accept.disabled = !set.length
    accept.onclick = () => {
      if (before !== JSON.stringify(scope())) {
        info.textContent = 'Die Tabelle wurde inzwischen geändert. Bitte erneut prüfen.'
        accept.disabled = true
        return
      }
      ui.closeModal()
      editor.update(tx)
    }
  })
  const sort = (reverse) =>
    safely(() => {
      const table = active()
      if (!table) return
      const set = sortTable(editor.board.items, table.id, Number($('sortField').value), reverse)
      if (!set.length) return ui.warn('Schon in dieser Reihenfolge.')
      editor.update({ set, watch: table.items.map((e) => e.id) })
    })
  $('sortTable').onclick = sort(false)
  $('sortDesc').onclick = sort(true)
  let editing,
    dirty = false
  $('fieldTools').oninput = () => {
    dirty = true
  }
  const current = () => {
    const e = one()
    if (!e || editing !== JSON.stringify(e)) {
      ui.warn('Die Zelle wurde inzwischen geändert. Bitte neu auswählen.')
      return
    }
    return e
  }
  $('saveCell').onclick = () => {
    const e = current()
    if (e?.cell && editor.commit([{ ...e, text: $('cellText').value }])) {
      editing = null
      render()
    }
  }
  $('setFormula').onclick = () => {
    const e = current()
    if (!e) return
    const value = $('threshold').value.trim()
    const rule = value ? { min: Number(value), fill: $('ruleColor').value } : undefined
    const formula = $('formula').value.trim() || undefined
    if (editor.commit([{ ...e, formula, rule }])) {
      editing = null
      render()
    }
  }
  function render(force) {
    const tables = [...tablesOf(editor.board.items).values()]
    const e = one()
    $('activeTable').hidden = !tables.length
    choices(
      $('tableName'),
      tables.map((table, i) => [
        table.id,
        i + 1 + ' · ' + table.headers.map((e) => e.text.slice(0, 40)).join(' / '),
      ]),
      force || e?.cell?.table || $('tableName').value,
    )
    const table = tables.find((t) => t.id === $('tableName').value)
    const view = new Map(computed(editor.board.items).map((e) => [e.id, e.text]))
    if (table) {
      choices(
        $('sortField'),
        table.headers.map((v, i) => [i, letter(i) + ' · ' + v.text]),
      )
      const cells = table.data.flatMap((row) =>
        row.map((v, i) => [
          v.id,
          row[0].text + ' · ' + letter(i) + ' ' + table.headers[i].text + ' · ' + view.get(v.id),
        ]),
      )
      choices($('dataCell'), cells, (e?.cell ? e.id : e?.binding) || $('dataCell').value)
    }
    $('bindCell').disabled =
      !e || e.cell || e.topic || e.points || ['image', 'illustration'].includes(e?.type)
    $('unbindCell').hidden = !e?.binding
    $('fieldTools').hidden = !e?.cell && !e?.binding
    if (!e?.cell && !e?.binding) {
      editing = null
      return
    }
    const formulaAllowed = e.cell?.col && !e.cell.head
    $('cellName').textContent = (e.cell ? letter(e.cell.col) : 'Verknüpft') + ' · ' + view.get(e.id)
    $('valueTools').hidden = !e.cell || !!e.formula
    $('formulaLabel').hidden = $('formulaHelp').hidden = !formulaAllowed
    $('setFormula').textContent = formulaAllowed ? 'Formel und Farbe anwenden' : 'Farbe anwenden'
    if (!editing || JSON.parse(editing).id !== e.id || (!dirty && editing !== JSON.stringify(e))) {
      dirty = false
      editing = JSON.stringify(e)
      $('cellText').value = e.text
      $('formula').value = e.formula || ''
      $('threshold').value = e.rule?.min ?? ''
      $('ruleColor').value = e.rule?.fill || '#bff1df'
    }
  }
  ui.updaters.push(() => {
    if (!$('page-diagram').hidden) render()
  })
}
