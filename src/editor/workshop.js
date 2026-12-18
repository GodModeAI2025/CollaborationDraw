import { $, icon } from './icons.js'
import { element, uid, clamp } from '../model/board.js'
import { action, node, labelOf } from './workspace.js'

const heading = (sec) =>
  String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0')
function camera(stage) {
  return { x: stage.x, y: stage.y, w: stage.w / stage.zoom, h: stage.h / stage.zoom }
}
const different = (a, b) =>
  !a || !b || ['x', 'y', 'w', 'h'].some((key) => Math.abs(a[key] - b[key]) > 0.0001)

export class WorkshopPanel {
  constructor(ui) {
    this.ui = ui
    this.editor = ui.editor
    this.session = ui.room.workshop
    this.ideas = []
    this.page = ui.tab(
      'workshop',
      'Workshop',
      'Timer',
      `
   <h3>Zeigen und markieren</h3>
   <div class="line"><button class="outline" id="laserTool">Laser</button><button class="outline" id="highlighter">Marker</button><button class="outline" id="toggleMap" title="Minikarte (M)" aria-pressed="false">Karte</button></div>
   <button id="inviteTeam" class="primary">Zum Workshop einladen</button>
   <p class="help" id="hostHint"></p>
   <button hidden id="present" class="secondary"></button>
   <div id="clockControls" hidden>
     <label for="seconds">Timer in Sekunden</label>
     <div class="line"><input id="seconds" type="number" min="1" max="86400" value="300">
     <button id="startClock" class="primary">Start</button></div>
     <div id="clockActions" class="line"><button id="pauseClock" class="secondary">Pause</button><button class="outline" id="endClock">Beenden</button></div>
   </div>
   <p id="clockInfo" role="status"></p>
   <hr>
   <h3>Stille Ideen</h3>
   <p>Nur in diesem Tab sichtbar. Teile ausgewählte Ideen als Notizen oder verwerfe sie vor dem Schließen.</p>
   <textarea id="idea" autocomplete="off" maxlength="1000" placeholder="Meine Idee …" aria-label="Private Idee"></textarea>
   <button id="keepIdea" class="secondary">Privat vormerken</button>
   <div class="list" id="privateList"></div>
   <button id="publishIdeas" class="primary" hidden>Auswahl veröffentlichen</button>
   <hr>
   <h3>Punktabstimmung</h3>
   <p id="pollInfo" role="status"></p>
   <div id="voteControls" class="line">
    <label>Punkte pro Platz<input id="budget" type="number" min="1" max="20" value="3"></label>
    <button class="primary" id="openVote">Runde starten</button>
   </div>
   <div class="list" id="ballot"></div>
   <div id="latecomers" class="list"></div>
   <button class="secondary" id="closeVote" hidden>Abstimmung beenden</button>
   <button class="outline" id="saveVote" hidden>Ergebnis als Notiz übernehmen</button>`,
    )
    for (const [id, symbol] of [
      ['laserTool', 'Target'],
      ['highlighter', 'Highlighter'],
      ['toggleMap', 'Map'],
    ])
      $(id).prepend(icon(symbol))
    $('toggleMap').onclick = () => ui.toggleMap()
    $('inviteTeam').onclick = () => {
      ui.close()
      ui.session()
    }
    $('clockChip').onclick = () => ui.open('workshop')
    $('startClock').onclick = () => {
      if (
        $('seconds').reportValidity() &&
        !this.session.command('start', { ms: $('seconds').valueAsNumber * 1000 })
      )
        ui.warn('Bitte 1 bis 86.400 Sekunden eingeben.')
    }
    $('pauseClock').onclick = () =>
      this.session.command(this.session.clock.running ? 'pause' : 'resume')
    $('endClock').onclick = () => this.session.command('end')
    $('present').onclick = () => {
      if (this.session.host) this.present(!this.session.view)
      else this.follow(!this.following)
    }
    $('followChip').onclick = () => {
      if (this.session.host) this.present(false)
      else this.follow(!this.following)
    }
    $('toolChip').onclick = () => this.editor.use('select')
    for (const [button, tool] of [
      ['laserTool', 'laser'],
      ['highlighter', 'marker'],
    ]) {
      $(button).onclick = () => {
        this.editor.use(this.editor.tool === tool ? 'select' : tool)
        ui.close(true)
      }
    }
    $('keepIdea').onclick = () => {
      const value = $('idea').value.trim()
      if (!value) {
        $('idea').focus()
        return
      }
      if (this.ideas.length >= 100) {
        ui.warn('Bis zu 100 Ideen gleichzeitig vormerken.')
        return
      }
      this.ideas.push({ value, checked: true })
      $('idea').value = ''
      this.drafts()
    }
    $('publishIdeas').onclick = () => {
      if (this.publish(this.ideas.filter((i) => i.checked).map((i) => i.value))) {
        this.ideas = this.ideas.filter((i) => !i.checked)
        this.drafts()
      }
    }
    addEventListener('beforeunload', (event) => {
      if (this.ideas.length || $('idea').value.trim()) {
        event.preventDefault()
        event.returnValue = true
      }
    })
    $('openVote').onclick = () => {
      if (!$('budget').reportValidity()) return
      if (
        !this.session.command('open', {
          targets: this.choices().map((e) => e.id),
          budget: $('budget').valueAsNumber,
        })
      )
        ui.warn('Bitte 1 bis 100 Formen und 1 bis 20 Punkte wählen.')
    }
    $('closeVote').onclick = () => this.session.command('close')
    $('saveVote').onclick = () => {
      const result = this.session.poll.targets.slice().sort((a, b) => b.votes - a.votes)
      const byId = new Map(this.editor.board.items.map((e) => [e.id, e]))
      const rows = result.map(
        (t) =>
          t.votes + ' · ' + (byId.has(t.id) ? labelOf(byId.get(t.id)).slice(0, 60) : 'Entfernt'),
      )
      this.publish(['Abstimmung\n' + rows.join('\n')])
    }
    this.lastSync = performance.now()
    setInterval(() => this.tick(), 250)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return
      if (this.session.host && this.session.clock) this.session.command('tick')
      else if (this.session.available) this.session.command('sync')
    })
  }
  drafts() {
    $('privateList').replaceChildren(
      ...this.ideas.map((idea) => {
        const row = node('div', undefined, 'private')
        const label = node('label')
        const box = node('input')
        box.type = 'checkbox'
        box.checked = idea.checked
        box.onchange = () => {
          idea.checked = box.checked
          $('publishIdeas').disabled = !this.ideas.some((i) => i.checked)
        }
        label.append(box, idea.value)
        const discard = action('', () => {
          this.ideas = this.ideas.filter((i) => i !== idea)
          this.drafts()
        })
        discard.setAttribute('aria-label', 'Idee verwerfen')
        discard.append(icon('Trash2'))
        row.append(label, discard)
        return row
      }),
    )
    $('publishIdeas').hidden = !this.ideas.length
    $('publishIdeas').disabled = !this.ideas.some((i) => i.checked)
  }
  publish(values) {
    const s = this.editor.stage
    const cols = Math.min(4, Math.ceil(Math.sqrt(values.length)))
    const set = values.map((text, i) =>
      element({
        type: 'note',
        text,
        x: s.x - 100 + ((i % cols) - (cols - 1) / 2) * 220,
        y: s.y - 72 + Math.floor(i / cols) * 170,
        w: 200,
        h: 144,
        size: 18,
        fill: '#fff1ad',
        rough: this.editor.board.sketch,
        hand: this.editor.board.sketch,
      }),
    )
    if (!set.length || !this.editor.commit(set)) return false
    this.editor.use('select')
    this.editor.select(set)
    this.ui.warn(set.length === 1 ? 'Notiz geteilt' : 'Notizen geteilt')
    return true
  }
  choices() {
    const items = this.editor.selected.size ? this.editor.chosen : this.editor.board.items
    const shapes = items.filter((e) => !e.points)
    const notes = shapes.filter((e) => e.type === 'note')
    return this.editor.selected.size || !notes.length ? shapes : notes
  }
  vote() {
    const a = this.session,
      p = a.poll,
      open = p?.open
    const eligible = this.choices()
    $('voteControls').hidden = !a.host || !!open
    $('openVote').disabled = !eligible.length || eligible.length > 100
    $('closeVote').hidden = !a.host || !open
    $('saveVote').hidden = !a.host || !p || open
    $('latecomers').replaceChildren()
    if (a.host && open) {
      for (const [c, seat] of a.seats)
        if (!a.ballot.seats.has(seat)) {
          const user = this.ui.room.connections.get(c)
          const button = action(
            user.name + ' zulassen',
            () => a.command('admit', { id: user.id }),
            'outline',
          )
          button.disabled = a.ballot.seats.size >= 8
          $('latecomers').append(button)
        }
    }
    $('pollInfo').textContent = open
      ? p.eligible
        ? p.left + ' von ' + p.budget + ' Punkten übrig. Wähle eine Zeile.'
        : 'Warte auf die Zulassung durch die Moderation.'
      : (p ? 'Runde beendet. ' : '') +
        (a.host
          ? 'Abstimmen über ' +
            eligible.length +
            ' Ziele. Wähle bis zu 100 Formen aus. Ohne Auswahl zählen zunächst Notizen.'
          : a.available
            ? 'Die Moderation startet die Runde.'
            : 'Verfügbar in einer gemeinsamen Sitzung.')
    const list = $('ballot')
    const board = new Map(this.editor.board.items.map((e) => [e.id, e]))
    const active = document.activeElement?.dataset.vote
    list.replaceChildren(
      ...(p?.targets || []).map((t) => {
        const e = board.get(t.id)
        const b = action(
          '',
          () => a.command('vote', { round: p.round, target: t.id, nonce: uid() }),
          'outline',
        )
        b.dataset.vote = t.id
        b.disabled = !p.open || !p.eligible || p.left === 0 || !e
        b.append(node('span', e ? labelOf(e) : 'Entfernt'), node('small', t.votes, 'stamp'))
        return b
      }),
    )
    if (active)
      Array.from(list.children)
        .find((b) => b.dataset.vote === active)
        ?.focus({ preventScroll: true })
  }
  tick() {
    const a = this.session,
      c = a.clock
    if (!c) {
      $('clockChip').hidden = true
      return
    }
    const ms = a.remaining
    if (a.host && c.running && (ms === 0 || performance.now() - this.lastSync > 6000)) {
      this.lastSync = performance.now()
      a.command('tick')
      return
    }
    if (ms === 0 && this.finished !== c.round) {
      this.finished = c.round
      this.ui.warn('Timer beendet.')
    }
    const chip = $('clockChip')
    chip.hidden = ms === 0
    chip.dataset.running = String(c.running)
    const text = (c.running ? '' : 'Ⅱ ') + heading(Math.ceil(ms / 1000))
    if (chip.textContent !== text) {
      chip.textContent = text
      chip.setAttribute('aria-label', text + ' · Timer' + (c.running ? '' : ' pausiert'))
    }
  }
  viewControls() {
    const a = this.session
    const label = a.host
      ? a.view
        ? 'Teilen beenden'
        : 'Ausschnitt zeigen'
      : this.following
        ? 'Nicht mehr folgen'
        : 'Ansicht folgen'
    $('present').hidden = !a.available || (!a.host && !a.view)
    $('present').textContent = label
    $('followChip').hidden = !a.view
    $('followChip').textContent = a.host
      ? 'Zeige Ansicht ×'
      : this.following
        ? 'Folge · Stopp'
        : 'Folgen'
    $('followChip').setAttribute('aria-pressed', String(a.host ? !!a.view : !!this.following))
  }
  present(value = true) {
    if (!this.session.host) return
    this.session.command(value ? 'view' : 'hide', camera(this.editor.stage))
  }
  follow(on) {
    this.following = !!on && !!this.session.view && !this.session.host
    if (this.following) {
      const { stage } = this.editor,
        v = this.session.view
      stage.zoom = clamp(Math.min(stage.w / v.w, stage.h / v.h), 0.02, 8)
      stage.x = v.x
      stage.y = v.y
      this.followed = camera(stage)
      this.editor.refresh()
    }
    this.viewControls()
  }
  beam(p, remote = false) {
    const holder = $('beams')
    while (holder.childElementCount > 100) holder.firstElementChild.remove()
    const n = node('i', undefined, 'laser-dot')
    const user = this.ui.room.users.find((u) => u.id === p.id)
    n.style.color = user?.color || this.ui.room.me?.color || '#e82d62'
    n.location = { x: p.x, y: p.y }
    holder.append(n)
    this.drawBeam(n)
    setTimeout(() => n.remove(), 800)
    if (!remote) this.session.command('laser', { x: p.x, y: p.y })
  }
  drawBeam(n) {
    const { x, y } = this.editor.stage.point(n.location)
    n.style.transform = 'translate(' + (x - 6) + 'px,' + (y - 6) + 'px)'
  }
  event(action, data) {
    if (action === 'laser') this.beam(data, true)
    else if (action === 'view') this.follow(this.following)
    else if (action === 'clock') this.updateClock()
    else if (action === 'poll') {
      if (data.open && this.announced !== data.round) {
        this.announced = data.round
        this.ui.warn('Abstimmung im Workshop geöffnet.')
      }
      this.vote()
    }
  }
  updateClock() {
    const c = this.session.clock
    $('clockActions').hidden = !c?.ms
    $('pauseClock').textContent = c?.running ? 'Pause' : 'Fortsetzen'
    $('clockInfo').textContent = !c
      ? ''
      : !c.ms
        ? 'Timer beendet.'
        : c.running
          ? 'Die Zeit läuft.'
          : 'Timer pausiert.'
    this.tick()
  }
  update() {
    const a = this.session
    $('inviteTeam').hidden = this.ui.room.online
    $('clockControls').hidden = !a.host
    $('hostHint').textContent = !a.available
      ? this.ui.room.online
        ? 'Für Workshop-Funktionen bitte alle Browser aktualisieren.'
        : 'Starte eine Sitzung für Timer, Abstimmung und gemeinsames Präsentieren.'
      : a.host
        ? 'Gäste können deinem Ausschnitt freiwillig folgen.'
        : 'Timer und Präsentation steuert die Moderation.'
    if (!a.view) this.following = false
    if (!this.ui.room.online) $('beams').replaceChildren()
    this.viewControls()
    this.updateClock()
    this.vote()
  }
  frame(changed, selection) {
    const tool = this.editor.tool
    if (this.tool !== tool) {
      this.tool = tool
      $('toolChip').hidden = !['marker', 'laser'].includes(tool)
      $('toolChip').textContent = tool === 'laser' ? 'Laser ×' : 'Marker ×'
      $('laserTool').setAttribute('aria-pressed', String(tool === 'laser'))
      $('highlighter').setAttribute('aria-pressed', String(tool === 'marker'))
    }
    if ((changed || selection) && !this.page.hidden) this.vote()
    for (const n of $('beams').children) this.drawBeam(n)
    const v = camera(this.editor.stage)
    if (this.following && different(v, this.followed)) this.follow(false)
    if (
      this.session.host &&
      this.session.view &&
      different(v, this.session.view) &&
      !this.viewPending
    ) {
      this.viewPending = setTimeout(() => {
        this.viewPending = null
        if (this.session.view) this.present()
      }, 80)
    }
  }
}
