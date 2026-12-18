import './style.css'
import { project, visible, inks, fills, MAX_BYTES } from './model/board.js'
import { example } from './model/sample.js'
import { mergeFiles, parseFile } from './importers/index.js'
import { Room, invitation } from './collaboration/room.js'
import { Editor } from './editor/editor.js'
import { mount, icon, $ } from './editor/icons.js'

mount()
const key = 'collaborationdraw:v1',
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
    const saved = localStorage.getItem(key)
    if (saved) {
      const data = JSON.parse(saved)
      initial = project(data.title, data.items)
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
  if (join || sample) return
  try {
    localStorage.setItem(key, JSON.stringify(editor.board))
    $('status').title = 'Lokal gespeichert'
    $('status').replaceChildren(icon('CloudCheck'))
    $('status').classList.remove('warn')
  } catch {
    $('status').title = 'Bitte Projektdatei speichern'
    $('status').replaceChildren(icon('CloudOff'))
    $('status').classList.add('warn')
    warn('Lokaler Speicher nicht verfügbar oder voll. Bitte als Datei sichern.')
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
const room = new Room({
  status: () => status(),
  get: () => editor.board,
  set: (board, first) => {
    const empty = !editor.board.items.length
    editor.replace(board, first)
    if (empty && board.items.length) editor.fit()
  },
  cursor: (id, m) =>
    editor.cursor(
      id,
      m,
      room.users.find((u) => u.id === id),
    ),
  warn,
})
const editor = new Editor(initial, {
  changed,
  edit: (tx) => room.edit(tx),
  move: (p, preview) => room.move(p, preview),
  save: saveProject,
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
  if (room.peer) room.stop()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && saveTimer) saveLocal()
})

function download(blob, ext) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(blob)
  a.download = editor.board.title.replace(/[^\p{L}\d _-]/gu, '_') + '.' + ext
  a.href = url
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 20000)
}
function saveProject() {
  download(new Blob([JSON.stringify(editor.board)], { type: 'application/json' }), 'cdraw')
}
async function png() {
  try {
    download(await editor.stage.png(visible(editor.board.items)), 'png')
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
  if (sample || !editor.board.items.length) blank()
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
    const { added, title, warnings } = await mergeFiles(files, sample ? project('') : old)
    if (!added.length) throw Error('Keine Objekte zum Hinzufügen')
    if (editor.board !== old) throw Error('Das Board hat sich geändert. Bitte erneut importieren.')
    const remove = sample ? old.items.map((e) => e.id) : []
    if (editor.commit(added, remove, title === old.title ? undefined : title)) {
      editor.use('select')
      editor.fit()
      warn(
        added.length +
          ' Objekte importiert' +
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
  if (!file || room.online || join) return
  try {
    if (file.size > MAX_BYTES) throw Error('Datei ist größer als 8 MB')
    const data = parseFile(await file.text(), file.name)
    if (!data.native) throw Error('Zum Hinzufügen einer Zeichnung bitte Importieren verwenden')
    const open = () => editor.replace(data.board, true)
    if (!editor.board.items.length || sample) open()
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
    ['FilePlus', 'Neues Board', reset, room.state !== 'idle' || join],
    ['PencilLine', 'Umbenennen', rename],
    ['FolderOpen', 'Projekt öffnen', () => $('load').click(), room.state !== 'idle' || join],
    ['Save', 'Projekt speichern', saveProject],
    '-',
    ['FileUp', 'Dateien importieren', () => $('files').click()],
    ['FileImage', 'Als PNG exportieren', png],
    '-',
    ['Info', 'Hilfe und Beispiele', help],
  ])
$('export').onclick = () =>
  showMenu($('export'), [
    ['Save', 'Projekt speichern (.cdraw)', saveProject],
    ['FileImage', 'PNG exportieren', png],
  ])
$('palette').onclick = () => {
  const el = editor.chosen[0] || editor.pen
  const div = document.createElement('div')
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
  group(
    'Linie und Text',
    inks.map((c) => [c, { stroke: c, ink: c }, c === el.stroke, c]),
  )
  group(
    'Füllung',
    fills.map((c) => [c, { fill: c }, c === el.fill, c]),
  )
  group(
    'Linienstärke',
    [1, 2.4, 4, 7].map((n, i) => [
      ['Fein', 'Mittel', 'Dick', 'Fett'][i],
      { width: n },
      el.width === n,
    ]),
  )
  group(
    'Schriftgröße',
    [14, 18, 22, 32, 48].map((n) => [n, { size: n }, el.size === n]),
  )
  showMenu($('palette'), [
    div,
    ['Line', el.dash ? 'Durchgezogen' : 'Gestrichelt', () => editor.style({ dash: !el.dash })],
  ])
}
function help() {
  modal(
    'So geht’s',
    '<p><b>Zeichnen</b> · Wähle eine Form und ziehe sie auf. Doppelklick oder Doppeltipp zum Beschriften. Mit gedrückter Umschalttaste wählst du mehrere Objekte aus.</p><p><b>Verbinden</b> · Ziehe einen Pfeil von einer Form zur nächsten. Beim Verschieben bleibt er verbunden.</p><p><b>Ansicht</b> · Leertaste und Ziehen verschiebt die Fläche. Zwei Finger bewegen und zoomen. Mit F passt alles ins Bild.</p><p><b>Importieren</b> · Wähle eine oder mehrere Dateien. Der erste Import ersetzt das unberührte Beispiel. Weitere Zeichnungen landen daneben.</p><p><a download href="./examples/ablauf.drawio">draw.io-Beispiel</a> · <a download href="./examples/skizze.excalidraw">Excalidraw-Beispiel</a></p><p><b>Speichern</b> · Strg/⌘ + S lädt eine bearbeitbare Projektdatei herunter. Der Browser merkt sich einen lokalen Entwurf. Gastprojekte werden nur auf Wunsch heruntergeladen.</p><a href="./licenses.txt" target="_blank" rel="noopener">Lizenzen</a>',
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
    room.online ? 'Live-Sitzung' : join ? 'Beitreten' : 'Einladen',
  )
  $('status').hidden = !!join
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
        : '<canvas id="qr"></canvas><div class="row"><input id="link" aria-label="Einladungslink" readonly><button class="primary" id="copy">Kopieren</button></div><p class="foot">Wer den Link hat, kann das gesamte Board sehen, ändern und speichern. Lass diesen Tab während der Sitzung geöffnet.</p>') +
        '<div id="members"></div><p id="note" class="foot"></p><button class="wide danger" id="stop">' +
        (join ? 'Sitzung verlassen' : 'Sitzung beenden') +
        '</button>',
      true,
    )
    $('note').textContent = room.note || 'Bis zu acht Personen einschließlich Gastgeber.'
    for (const u of room.users) {
      const tag = document.createElement('span')
      tag.append(avatar(u), u.name + (u.id === room.me.id ? ' (du)' : ''))
      $('members').append(tag)
    }
    if (!join) {
      const url = room.url,
        canvas = $('qr')
      $('link').value = url
      import('qrcode')
        .then(({ default: q }) =>
          q.toCanvas(canvas, url, {
            margin: 2,
            width: 400,
            errorCorrectionLevel: 'M',
            color: { dark: '#211d37' },
          }),
        )
        .catch(() => (canvas.hidden = true))
      $('copy').onclick = async () => {
        try {
          await navigator.clipboard.writeText(url)
          $('copy').textContent = 'Kopiert'
        } catch {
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
      '<p>Der Browser verbindet sich über WebRTC …</p><button id="abort" class="secondary wide">Abbrechen</button>',
      true,
    )
    $('abort').onclick = () => {
      room.stop()
      session()
    }
  } else {
    modal(
      join ? 'Board beitreten' : 'Gemeinsam zeichnen',
      '<p id="note"></p><form><label for="username">Dein Anzeigename</label><input id="username" required maxlength="24" autocomplete="off"><p>' +
        (join
          ? 'Du kannst das freigegebene Board ansehen und bearbeiten.'
          : 'Teile dein aktuelles Board per Link oder QR-Code. Alle mit Link können mitzeichnen. Die Sitzung endet, wenn du diesen Tab schließt.') +
        '</p><p class="foot">Für den Verbindungsaufbau nutzen wir PeerJS Cloud und Google STUN. Die Zeichnung wird direkt zwischen Browsern übertragen. In restriktiven Netzwerken kann die Verbindung scheitern.</p><button class="primary wide">' +
        (join ? 'Beitreten' : 'Sitzung starten') +
        '</button></form>' +
        (join ? '<button class="wide" id="home">Zum eigenen Board</button>' : ''),
      true,
    )
    $('note').textContent = room.note
    $('username').value = room.me?.name || (join ? 'Gast' : 'Host')
    $('username').form.onsubmit = (e) => {
      e.preventDefault()
      if (!join && sample) changed()
      room.start($('username').value, join)
    }
    if (join) $('home').onclick = leave
  }
}
function leave() {
  room.stop()
  location.replace(location.origin + location.pathname)
  location.reload()
}
$('share').onclick = session
$('people').onclick = session
status()
if (join) session()
