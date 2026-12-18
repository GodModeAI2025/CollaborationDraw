import './style.css'
import { project, visible, inks, fills, MAX_BYTES } from './model/board.js'
import { stack } from './model/structure.js'
import { hasFill, hasStroke, hasText, stylable } from './model/style.js'
import { example } from './model/sample.js'
import { mergeFiles, parseFile } from './importers/index.js'
import { Room } from './collaboration/room.js'
import { invitation, inviteHash, pastedInvite } from './collaboration/invitation.js'
import { Editor } from './editor/editor.js'
import { enableClipboard } from './editor/clipboard.js'
import { exchange } from './editor/exchange.js'
import { Workspace } from './editor/workspace.js'
import { mount, icon, $ } from './editor/icons.js'

mount()
const key = 'collaborationdraw:v1',
  newKey = 'collaborationdraw:v2',
  join = invitation(location.hash)
let initial = example(innerWidth < 680 && innerHeight > innerWidth),
  sample = true,
  toastTimer,
  saveTimer,
  sessionDialog = false
function warn(message) {
  clearTimeout(toastTimer)
  $('toast').hidden = false
  $('toast').textContent = message
  toastTimer = setTimeout(() => ($('toast').hidden = true), 4800)
}
if (!join) {
  try {
    const saved = localStorage.getItem(newKey) || localStorage.getItem(key)
    if (saved) {
      const data = JSON.parse(saved)
      initial = project(data.title, data.items, data.sketch, data.records)
      sample = false
    }
  } catch {
    warn('Lokaler Entwurf nicht verfügbar.')
  }
} else {
  initial = project('Live-Sitzung')
  sample = false
}
function saveLocal() {
  clearTimeout(saveTimer)
  saveTimer = null
  if (join || sample) return true
  try {
    const advanced = editor.board.version === 2
    localStorage.setItem(advanced ? newKey : key, JSON.stringify(editor.board))
    if (!advanced && localStorage.getItem(newKey)) localStorage.removeItem(newKey)
    $('status').title = 'Lokal gespeichert'
    $('status').replaceChildren(icon('CloudCheck'))
    $('status').classList.remove('warn')
    return true
  } catch {
    $('status').title = 'Bitte Projektdatei speichern'
    $('status').replaceChildren(icon('CloudOff'))
    $('status').classList.add('warn')
    warn('Lokaler Speicher nicht verfügbar oder voll. Bitte als Datei sichern.')
    return false
  }
}
function changed() {
  sample = false
  $('sample').hidden = true
  if (!join) {
    clearTimeout(saveTimer)
    saveTimer = setTimeout(saveLocal, 220)
  }
}
let workspace
const room = new Room({
  workshop: (action, data) => workspace?.message(action, data),
  rejected: (tx) => {
    for (const history of [editor.undo, editor.redo]) {
      const i = history.findIndex((record) => record.tx === tx)
      if (i >= 0) history.splice(i, 1)
    }
  },
  status: () => status(),
  get: () => editor.board,
  set: (board, first) => {
    const empty = !editor.board.items.length
    editor.replace(board, first)
    if (empty && board.items.length) editor.fit()
    if (first) {
      if (sessionDialog) close()
      warn('Verbunden · ' + (room.usingRelay ? 'Verschlüsseltes Relay' : 'WebRTC direkt'))
    }
  },
  cursor: (id, m) =>
    editor.cursor(
      id,
      m,
      room.users.find((u) => u.id === id),
    ),
  warn,
})
const locked = () => !!join || room.online || room.state === 'connecting'
const editor = new Editor(initial, {
  changed,
  frame: (scene) => workspace?.frame(scene),
  compatible: (board) => room.compatible(board),
  reset: () => workspace?.reset(),
  gutter: () => workspace?.gutter(),
  beam: (p) => workspace?.workshop.beam(p),
  edit: (tx) => room.edit(tx),
  move: (p, preview) => room.move(p, preview),
  save: saveProject,
  open: () => {
    if (!locked()) $('load').click()
    else warn('Öffnen ist während der Sitzung gesperrt. Du kannst Dateien importieren.')
  },
  allowed: () => {
    if (join && !room.online) {
      warn('Keine Verbindung. Bitte der Sitzung erneut beitreten.')
      return false
    }
    return true
  },
  warn,
})
$('sample').hidden = !sample
window.addEventListener('pagehide', () => {
  if (saveTimer) saveLocal()
  if (room.online || room.state === 'connecting') room.stop(false)
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && saveTimer) saveLocal()
})

function download(blob, ext) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(blob)
  a.download = editor.board.title.normalize('NFC').replace(/[^\p{L}\p{M}\d _-]/gu, '_') + '.' + ext
  a.href = url
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 20000)
}
function saveProject() {
  download(new Blob([JSON.stringify(editor.board)], { type: 'application/json' }), 'cdraw')
}
function legacy() {
  modal(
    'Kopie für Version 1',
    '<p>Die Kopie enthält alle Ebenen als flache Zeichnung. Gruppen, Sperren, Abschnitte, Diskussionen, Gliederung und weitere Struktur gehen in der Kopie verloren. Das aktuelle Projekt bleibt erhalten.</p><button class="primary wide" id="saveLegacy">Vereinfachte Kopie speichern</button>',
  )
  $('saveLegacy').onclick = () => {
    const { title, items, sketch, records } = editor.board
    const flat = visible(stack(items, records)).map(
      ({
        group,
        layer,
        lock,
        topic,
        symbol,
        cell,
        formula,
        binding,
        rule,
        ortho,
        exit,
        entry,
        ...item
      }) => item,
    )
    download(
      new Blob([JSON.stringify(project(title, flat, sketch))], { type: 'application/json' }),
      'v1.cdraw',
    )
    close()
  }
}
async function png() {
  try {
    download(await editor.stage.png(editor.scene()), 'png')
  } catch {
    warn('Bildexport fehlgeschlagen. Bitte die eingebetteten Bilder prüfen.')
  }
}
function modal(title, html, session = false) {
  sessionDialog = session
  $('menu').hidden = true
  $('heading').textContent = title
  $('content').innerHTML = html
  if (!$('dialog').open) $('dialog').showModal()
}
const close = () => $('dialog').close()
$('close').onclick = close
$('dialog').onclose = () => {
  sessionDialog = false
}
$('dialog').onclick = (e) => {
  if (e.target === $('dialog') && !join) $('dialog').close()
}
function confirm(title, description, button, action) {
  modal(
    title,
    '<p></p><div class="row"><button id="backup" class="secondary">Kopie sichern</button><div class="flex"></div><button id="confirm" class="primary"></button></div>',
  )
  $('content').querySelector('p').textContent = description
  $('backup').onclick = saveProject
  $('confirm').textContent = button
  $('confirm').onclick = () => {
    close()
    action()
  }
}
function blank() {
  editor.replace(project('Ohne Titel'), true)
}
function reset() {
  if (sample || (!editor.board.items.length && !editor.board.records?.length)) blank()
  else
    confirm(
      'Neues Board',
      'Dein lokaler Entwurf wird ersetzt. Du kannst ihn vorher als Projektdatei sichern.',
      'Leer starten',
      blank,
    )
}
$('empty').onclick = blank
$('dismiss').onclick = () => {
  $('sample').hidden = true
}
function rename() {
  modal(
    'Board umbenennen',
    '<form class="row"><input id="name" aria-label="Boardname" maxlength="80" required><button class="primary">Speichern</button></form>',
  )
  $('name').value = editor.board.title
  $('name').select()
  $('name').form.onsubmit = (e) => {
    e.preventDefault()
    editor.commit([], [], $('name').value.trim() || 'Ohne Titel')
    close()
  }
}

async function ingest(files) {
  if (!files.length) return
  try {
    const old = editor.board
    const replacingSample = sample
    const result = await mergeFiles(files, sample ? project('') : old, async (file, partial) =>
      (await import('./editor/pdf-import.js')).choosePdf(workspace, file, partial),
    )
    if (!result) return
    const { added, records, title, sketch, warnings } = result
    if (!added.length) throw Error('Keine Objekte zum Hinzufügen')
    // Applying a guest's own acknowledgement can materialize a new object
    // with identical content while File.text() is still resolving.
    if (
      sample !== replacingSample ||
      (editor.board !== old && JSON.stringify(editor.board) !== JSON.stringify(old))
    )
      throw Error('Das Board hat sich geändert. Bitte erneut importieren.')
    const remove = sample ? old.items.map((e) => e.id) : []
    if (
      editor.commit(added, remove, title === old.title ? undefined : title, editor.undo, {
        put: records,
        ...(sketch !== old.sketch ? { sketch } : {}),
      })
    ) {
      editor.use('select')
      editor.fit()
      $('importReport').textContent = [
        'Letzter Import · ' + added.length + ' Objekte',
        ...warnings,
      ].join(' · ')
      warn(
        (added.length === 1 ? '1 Objekt importiert' : added.length + ' Objekte importiert') +
          (warnings.length ? ' · ' + warnings.join(' · ') : ''),
      )
    }
  } catch (e) {
    warn(e instanceof SyntaxError ? 'Fehlerhaftes Dateiformat' : e.message)
  }
}
$('import').onclick = () => $('files').click()
$('files').onchange = (e) => {
  ingest([...e.target.files])
  e.target.value = ''
}
$('load').onchange = async (e) => {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file || locked()) return
  try {
    if (file.size > MAX_BYTES) throw Error('Datei ist größer als 8 MB')
    const data = parseFile(await file.text(), file.name)
    if (!data.native) throw Error('Zum Hinzufügen einer Zeichnung bitte Importieren verwenden')
    if (locked()) return
    const open = () => editor.replace(data.board, true)
    if ((!editor.board.items.length && !editor.board.records?.length) || sample) open()
    else
      confirm(
        'Projekt öffnen',
        'Beim Öffnen ersetzt die Projektdatei deinen lokalen Entwurf.',
        'Öffnen',
        open,
      )
  } catch (e) {
    warn(e.message)
  }
}
$('stage').ondragover = (e) => {
  e.preventDefault()
  $('stage').classList.add('drop')
}
$('stage').ondragleave = () => $('stage').classList.remove('drop')
$('stage').ondrop = (e) => {
  e.preventDefault()
  $('stage').classList.remove('drop')
  ingest([...e.dataTransfer.files])
}
const menu = $('menu')
function showMenu(button, entries) {
  if (!menu.hidden && menu.anchor === button) {
    menu.hidden = true
    return
  }
  menu.anchor = button
  menu.hidden = false
  menu.replaceChildren()
  for (const entry of entries) {
    if (!entry) continue
    if (entry === '-') {
      menu.append(document.createElement('hr'))
      continue
    }
    if (entry instanceof HTMLElement) {
      menu.append(entry)
      continue
    }
    const [symbol, label, run, disabled] = entry,
      b = document.createElement('button')
    b.append(icon(symbol), label)
    b.disabled = !!disabled
    b.onclick = () => {
      menu.hidden = true
      run()
    }
    menu.append(b)
  }
  const r = button.getBoundingClientRect()
  menu.style.left = Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, r.left)) + 'px'
  menu.style.top = r.bottom + 8 + 'px'
}
document.addEventListener('pointerdown', (e) => {
  if (!menu.contains(e.target) && !menu.anchor?.contains(e.target)) menu.hidden = true
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') menu.hidden = true
})
$('project').onclick = () =>
  showMenu($('project'), [
    ['FilePlus', 'Neues Board', reset, locked()],
    ['PencilLine', 'Umbenennen', rename],
    ['FolderOpen', 'Projekt öffnen', editor.events.open, locked()],
    ['Save', 'Projekt speichern', saveProject],
    editor.board.version === 2 && ['Download', 'Kopie für Version 1', legacy],
    ['PanelRight', 'Arbeitsbereich', () => workspace.open()],
    '-',
    ['FileUp', 'Dateien importieren', () => $('files').click()],
    ['FileImage', 'Als PNG exportieren', png],
    ['Download', 'Auswahl und Formate …', () => exchange(workspace)],
    '-',
    ['Info', 'Hilfe und Beispiele', help],
  ])
$('export').onclick = () =>
  showMenu($('export'), [
    ['Save', 'Projekt speichern (.cdraw)', saveProject],
    ['FileImage', 'PNG exportieren', png],
    ['Download', 'Auswahl und Formate …', () => exchange(workspace)],
  ])
$('palette').onclick = () => {
  const chosen = editor.chosen.filter(stylable)
  const targets = chosen.length
    ? chosen
    : [{ ...editor.pen, type: editor.scope === 'Neu' ? editor.tool : undefined, points: [] }]
  const strokes = targets.filter(hasStroke),
    text = targets.filter(hasText),
    filled = targets.filter(hasFill)
  const dashed = strokes.length && strokes.every((e) => e.dash)
  const div = document.createElement('div')
  const caption = document.createElement('p')
  caption.textContent = chosen.length ? 'Stil der Auswahl' : 'Stil für neue Objekte'
  caption.className = 'paletteTitle'
  div.append(caption)
  function group(label, choices) {
    const h = document.createElement('h4'),
      row = document.createElement('div')
    h.textContent = label
    row.className = 'row'
    for (const [name, style, selected, dot] of choices) {
      const b = document.createElement('button')
      if (dot) {
        b.style.setProperty('--dot', dot)
        b.className = 'dot' + (selected ? ' chosen' : '')
        b.title = dot
        b.setAttribute('aria-label', name)
      } else {
        b.textContent = name
        b.classList.toggle('active', selected)
      }
      b.onclick = () => {
        editor.style(style)
        menu.hidden = true
      }
      row.append(b)
    }
    div.append(h, row)
  }
  if (strokes.length || text.length)
    group(
      strokes.length && text.length ? 'Linie und Text' : strokes.length ? 'Linie' : 'Text',
      inks.map((c) => [
        c,
        { stroke: c, ink: c },
        strokes.every((e) => e.stroke === c) && text.every((e) => e.ink === c),
        c,
      ]),
    )
  if (filled.length)
    group(
      'Füllung',
      fills
        .filter((c) => c !== 'transparent' || !filled.some((e) => e.type === 'note' && !e.text))
        .map((c) => [c, { fill: c }, filled.every((e) => e.fill === c), c]),
    )
  if (strokes.length)
    group(
      'Linienstärke',
      [1, 2.4, 4, 7].map((n, i) => [
        ['Fein', 'Mittel', 'Dick', 'Fett'][i],
        { width: n },
        strokes.every((e) => e.width === n),
      ]),
    )
  if (text.length)
    group(
      'Schriftgröße',
      [14, 18, 22, 32, 48].map((n) => [n, { size: n }, text.every((e) => e.size === n)]),
    )
  showMenu($('palette'), [
    div,
    strokes.length && [
      'Line',
      dashed ? 'Durchgezogen' : 'Gestrichelt',
      () => editor.style({ dash: !dashed }),
    ],
  ])
}
function help() {
  const keys = [
    ['Auswahl und Hand', 'V / H'],
    ['Rechteck, Raute und Ellipse', 'R / D / O'],
    ['Pfeil, Linie und Freihand', 'A / L / P'],
    ['Text, Notiz und Radierer', 'T / N / E'],
    ['Ansicht bewegen', 'Leertaste + Ziehen'],
    ['Zoom und alles anzeigen', '+ / − / F'],
    ['Arbeitsbereich und Minikarte', 'W / M'],
    ['Beschriften und neue Zeile', 'Enter / ⇧ Enter'],
    ['Auswahl verschieben', 'Pfeiltasten, ⇧ für 10'],
    ['Abbrechen und abwählen', 'Esc'],
    ['Alles auswählen, duplizieren', 'Strg/⌘ + A / D'],
    ['Kopieren, ausschneiden, einfügen', 'Strg/⌘ + C / X / V'],
    ['Rückgängig, wiederholen', 'Strg/⌘ + Z / ⇧ Z'],
    ['Projekt öffnen, speichern', 'Strg/⌘ + O / S'],
  ]
  modal(
    'So geht’s',
    `
    <p><b>Zeichnen</b> · Wähle eine Form und ziehe sie auf oder tippe auf die Fläche. Doppelklick oder Doppeltipp zum Beschriften. Ziehe einen Auswahlrahmen oder halte die Umschalttaste für mehrere Objekte gedrückt.</p>
    <p><b>Präzise und Skizze</b> · Mit Auswahl änderst du nur die markierten Objekte. Mit aktivem Zeichenwerkzeug legst du den Stil für neue Objekte fest. Drücke Esc oder wähle den Auswahlpfeil für das ganze Board. Bilder behalten ihr Aussehen.</p>
    <p><b>Verbinden</b> · Ziehe einen Pfeil von einer Form zur nächsten. Beim Verschieben bleibt er verbunden. Wähle den Pfeil und ziehe einen Endpunkt, um ihn neu zu verbinden.</p>
    <p><b>Ansicht</b> · Mit zwei Fingern oder mit der Hand bewegst du die Fläche. Die Taste neben dem Zoom passt alles ins Bild.</p>
    <details><summary>Tastenkürzel</summary><dl>${keys.map(([task, shortcut]) => '<dt>' + task + '</dt><dd>' + shortcut + '</dd>').join('')}</dl></details>
    <details><summary>Import und Beispiele</summary>
      <p>Wähle Dateien zusammen aus oder ziehe sie auf das Board. Der erste Import ersetzt das unveränderte Beispiel. Weitere Zeichnungen landen daneben. Du kannst auch Objekte oder Text einfügen.</p>
      <p>Aus draw.io und Excalidraw werden bearbeitbare Objekte. Bei PNG und SVG sind dafür eingebettete Projektdaten erforderlich. Ausgeblendete draw.io-Inhalte werden ausgelassen. Prüfe das Ergebnis vor dem Teilen und behalte die Originale.</p>
      <p>PDF-Seiten werden erst nach deiner Auswahl als fixierte Bilder eingefügt. Eingerückter Text, FreeMind, XMind, MindManager und einfache RTF-Gliederungen liefern Themen. CSV und TSV ergeben Tabellen. Weitere Formate und Beispiele findest du unter Diagramm.</p>
      <p><a download href="./examples/ablauf.drawio">draw.io-Beispiel</a> · <a download href="./examples/skizze.excalidraw">Excalidraw-Beispiel</a></p>
    </details>
    <details><summary>Arbeitsbereich und Ansichten</summary><p>W oder die Schaltfläche neben dem Projektnamen öffnet den Arbeitsbereich. Whiteboard, Mindmap und Diagramm zeigen dasselbe Projekt. In der Mindmap gelten Fokus und eingeklappte Äste nur für dich. Erst „Übernehmen“ verschiebt die Formen auf dem Board. M schaltet die Minikarte ein und aus.</p><p>Unter Workshop findest du Laser, Timer und Abstimmung. Stille Ideen bleiben bis zur Freigabe in diesem Tab. Team enthält den flüchtigen Chat und die im Projekt gespeicherten Kommentare.</p></details>
    <details><summary>Zusammenarbeiten</summary><p>Aktiviere beim Einladen „Automatisch verbinden“ und lasse den Gastgeber-Tab geöffnet. Alle mit Link dürfen das ganze Board bearbeiten und sichern. Zwischen WLAN und Mobilfunk kann der Gast über das verschlüsselte Test-Relay beitreten. Nutze dafür einen aktuellen Link.</p></details>
    <details><summary>Speichern und Export</summary><p>Strg/⌘ + S lädt eine bearbeitbare .cdraw-Datei herunter. Der Browser merkt sich einen lokalen Entwurf, soweit Platz vorhanden ist. Gastprojekte werden nur auf Wunsch heruntergeladen. PNG exportiert ein Bild ohne Bearbeitungsdaten.</p><p>Unter „Auswahl und Formate …“ im Projektmenü wählst du den sichtbaren Inhalt, eine Auswahl oder einen Abschnitt. Alle Abschnitte zusammen ergeben ein mehrseitiges PDF. Für SVG, Markdown, FreeMind, XMind, draw.io und Excalidraw nennt die Vorschau mögliche Verluste. Sichere das Original als Projekt.</p></details>
    <p><a href="./licenses.txt" target="_blank" rel="noopener">Lizenzen</a></p>`,
  )
}
$('help').onclick = help
function avatar(u) {
  const a = document.createElement('span')
  a.className = 'avatar'
  a.textContent = u.name.slice(0, 1).toUpperCase()
  a.title = u.name
  if (u.color) {
    a.style.backgroundColor = u.color
    a.style.color = '#fff'
  }
  return a
}
function status() {
  workspace?.status()
  if (room.online && !join && sample) changed()
  editor.members(room.users)
  $('people').replaceChildren(...(room.users.length ? room.users : [{ name: 'Du' }]).map(avatar))
  $('share').querySelector('span').textContent = room.online
    ? 'Live · ' + room.users.length
    : room.state === 'connecting'
      ? 'Verbindet …'
      : join
        ? 'Beitreten'
        : 'Einladen'
  $('share').setAttribute(
    'aria-label',
    $('share').querySelector('span').textContent + (room.online ? ' · Sitzung' : ''),
  )
  $('status').hidden = !!join
  $('share').dataset.route = room.online
    ? join
      ? room.me.route || 'direct'
      : room.endpoint
        ? 'auto'
        : 'direct'
    : room.state
  $('share').classList.toggle('failed', room.state === 'error')
  if (room.state === 'error' && !$('dialog').open) {
    session()
    return
  }
  if (sessionDialog && $('dialog').open) session()
  else if (room.note) warn(room.note)
}
function session() {
  const live = room.online
  if (live) {
    modal(
      join ? 'Gemeinsam zeichnen' : 'Zum Board einladen',
      (join
        ? ''
        : '<canvas id="qr" aria-label="QR-Code zum Beitreten"></canvas><div class="row"><input id="link" aria-label="Einladungslink" readonly><button class="primary" id="copy">Kopieren</button></div><p class="foot">Wer den Link hat, kann das gesamte Board sehen, ändern und speichern. Lass diesen Tab während der Sitzung geöffnet.</p>') +
        '<div id="members"></div><p id="note" class="foot"></p><button class="wide danger" id="stop">' +
        (join ? 'Sitzung verlassen' : 'Sitzung beenden') +
        '</button>',
      true,
    )
    $('note').textContent =
      room.note ||
      (join
        ? room.usingRelay
          ? 'Verbindung über das verschlüsselte Relay.'
          : 'Direkte WebRTC-Verbindung.'
        : (room.endpoint ? 'Automatisch · Relay verfügbar' : 'Nur direkte Verbindungen') +
          ' · ' +
          room.users.length +
          ' von 8 Plätzen')
    $('members').setAttribute('aria-label', 'Teilnehmende')
    for (const u of room.users) {
      const tag = document.createElement('span')
      tag.append(avatar(u), u.name + (u.id === room.me.id ? ' (du)' : ''))
      const route = document.createElement('small')
      route.textContent = u.route === 'relay' ? 'Relay' : u.route === 'direct' ? 'Direkt' : 'Host'
      tag.append(route)
      $('members').append(tag)
    }
    if (!join) {
      const url = room.url,
        canvas = $('qr')
      $('link').value = url
      import('qrcode')
        .then(({ default: q }) =>
          q.toCanvas(canvas, url, {
            margin: 4,
            width: 400,
            errorCorrectionLevel: 'M',
            color: { dark: '#211d37' },
          }),
        )
        .catch(() => (canvas.hidden = true))
      $('copy').onclick = async () => {
        try {
          await navigator.clipboard.writeText(url)
          if ($('copy')) $('copy').textContent = 'Kopiert'
        } catch {
          if (!$('link')) return
          $('link').select()
          $('copy').textContent = 'Markiert'
        }
      }
    }
    $('stop').onclick = () => {
      if (join)
        confirm(
          'Sitzung verlassen',
          'Sichere eine Kopie, wenn du später allein weiterarbeiten möchtest.',
          'Verlassen',
          leave,
        )
      else {
        close()
        room.stop()
        warn('Sitzung beendet. Der Einladungslink ist abgelaufen.')
      }
    }
  } else if (room.state === 'connecting') {
    modal(
      'Verbindung wird aufgebaut',
      '<div class="statusline" role="status"><i class="spinner"></i><p id="phase"></p></div><button id="abort" class="secondary wide">Abbrechen</button>',
      true,
    )
    $('phase').textContent = room.note
    $('abort').onclick = () => room.stop()
  } else {
    const failed = room.state === 'error'
    const canRelay = join ? !!join.endpoint : true
    const option = join
      ? join.relayOnly
        ? '<p class="foot">Diese Einladung nutzt das verschlüsselte iroh-Relay.</p>'
        : canRelay
          ? '<label class="choice"><input id="forceRelay" type="checkbox">Direkt über das Relay beitreten</label>'
          : '<p class="foot">Nur WebRTC. Bei Problemen bitte den Gastgeber um einen neuen Link im automatischen Modus.</p>'
      : '<label class="choice"><input id="automatic" type="checkbox" checked>Automatisch verbinden <small>Beta</small></label><p class="foot" id="routeHint"></p>'
    modal(
      join ? 'Board beitreten' : 'Gemeinsam zeichnen',
      '<p id="note" role="alert" hidden></p><form><label for="username">Dein Anzeigename</label><input id="username" required maxlength="24" autocomplete="off"><p>' +
        (join
          ? 'Du kannst das freigegebene Board ansehen, speichern und bearbeiten.'
          : 'Lade bis zu sieben Gäste per Link oder QR-Code ein. Alle mit Link können das Board bearbeiten und speichern. Lass diesen Tab geöffnet.') +
        '</p>' +
        option +
        '<p class="foot" id="privacy"></p><button id="connect" type="submit" class="primary wide">' +
        (failed ? 'Erneut versuchen' : join ? 'Beitreten' : 'Sitzung starten') +
        '</button></form>' +
        (join
          ? (failed && editor.board.items.length
              ? '<button class="wide secondary" id="rescue">Letzten Stand sichern</button>'
              : '') + '<button class="wide" id="home">Zum eigenen Board</button>'
          : '<button class="wide" id="pasteInvite">Einladungslink einfügen</button>'),
      true,
    )
    $('note').hidden = !failed
    $('note').textContent = room.note
    $('username').value = room.me?.name || (join ? 'Gast' : 'Host')
    if ($('rescue')) $('rescue').onclick = saveProject
    const update = () => {
      const auto = join ? canRelay : $('automatic').checked
      if (!join)
        $('routeHint').textContent = auto
          ? 'Für WLAN und Mobilfunk. Falls die direkte Verbindung scheitert, wechselt der Gast zum verschlüsselten Relay.'
          : 'Nur direkt über WebRTC. In unterschiedlichen Netzen kann der Beitritt scheitern.'
      $('privacy').textContent =
        (join?.relayOnly || $('forceRelay')?.checked
          ? ''
          : 'WebRTC nutzt PeerJS und Google STUN für den Verbindungsaufbau. ') +
        (auto
          ? 'Das öffentliche iroh-Relay von n0 vermittelt verschlüsselte Daten und sieht Verbindungsdaten wie die IP-Adresse. Der Testdienst hat Kapazitätsgrenzen.'
          : '')
    }
    const optionBox = $('automatic') || $('forceRelay')
    if (optionBox) {
      optionBox.checked = join ? !!room.forceRelay : room.automatic !== false
      optionBox.onchange = update
    }
    update()
    $('username').form.onsubmit = (e) => {
      e.preventDefault()
      const name = $('username').value.trim()
      if (!name) {
        $('username').focus()
        return
      }
      room.start(name, join, {
        automatic: $('automatic')?.checked,
        forceRelay: $('forceRelay')?.checked,
      })
    }
    if (join) $('home').onclick = leave
    else $('pasteInvite').onclick = () => pasteDialog()
  }
}
function pasteDialog(value = '') {
  modal(
    'Einladung öffnen',
    '<form><label for="invitation">Einladungslink</label><input type="text" autocomplete="off" id="invitation" placeholder="https://…/#join=…" required><p class="foot">Dein lokales Board bleibt in diesem Browser gespeichert.</p><p id="invalid" role="alert" hidden></p><button class="primary wide">Weiter</button></form>',
  )
  const field = $('invitation')
  field.value = value
  if (value && !pastedInvite(value)) {
    $('invalid').hidden = false
    $('invalid').textContent =
      'Der Link ist unvollständig. Bitte den gesamten Link aus „Einladen“ kopieren.'
  }
  field.focus()
  field.form.onsubmit = (e) => {
    e.preventDefault()
    const parsed = pastedInvite(field.value)
    if (parsed && saveLocal()) {
      location.hash = inviteHash(parsed)
    } else {
      $('invalid').hidden = false
      $('invalid').textContent = parsed
        ? 'Bitte den lokalen Entwurf zuerst sichern.'
        : 'Der Link ist unvollständig. Bitte den gesamten Link aus „Einladen“ kopieren.'
    }
  }
}
function leave() {
  room.stop(false)
  history.replaceState(null, '', location.pathname)
  location.reload()
}
$('share').onclick = session
$('people').onclick = session
window.addEventListener('hashchange', () => {
  const next = invitation(location.hash)
  const restore = () =>
    history.replaceState(null, '', location.pathname + (join ? inviteHash(join) : ''))
  if (room.online || room.state === 'connecting') {
    restore()
    warn('Du bist schon in einer Sitzung. Öffne den Link in einem neuen Tab.')
    return
  }
  if (!next && location.hash) {
    const hash = location.hash
    restore()
    pasteDialog(hash)
    return
  }
  if (!saveLocal()) {
    restore()
    return
  }
  location.reload()
})
enableClipboard(editor, ingest, (link) => {
  if (locked()) warn('Du bist schon in einer Sitzung. Öffne den Link in einem neuen Tab.')
  else pasteDialog(link)
})
workspace = new Workspace({
  editor,
  room,
  warn,
  ingest,
  download,
  session,
  locked,
  saveProject,
  modal,
  closeModal: close,
})
editor.home()
status()
if (join) session()
else if (location.hash.startsWith('#join')) {
  const hash = location.hash
  history.replaceState(null, '', location.pathname)
  pasteDialog(hash)
}
