import { $ } from './icons.js'
import { action, node, labelOf } from './workspace.js'
import { uid, center } from '../model/board.js'

export class Discussion {
  constructor(ui) {
    this.ui = ui
    this.editor = ui.editor
    this.room = ui.room
    this.page = ui.tab(
      'discussion',
      'Team',
      'MessageSquareText',
      `
   <h3>Kommentare</h3>
   <p id="commentTarget"></p>
   <textarea id="commentBody" aria-label="Kommentar" maxlength="2000" placeholder="Was möchtest du klären?"></textarea>
   <select id="mention" aria-label="Person erwähnen"></select>
   <div class="line"><button class="primary" id="postComment">Kommentieren</button><button class="outline" id="cancelReply" hidden>Abbrechen</button></div>
   <p>Kommentare werden im Projekt gespeichert. Hinweise zu Erwähnungen erscheinen nur während der Sitzung.</p>
   <div id="threads" class="stack"></div>
   <hr>
   <h3>Raumchat</h3>
   <p id="chatInfo"></p>
   <div id="messages" class="list" role="log" aria-label="Raumchat"></div>
   <form id="chatForm" class="line"><input id="chatBody" placeholder="Nachricht …" aria-label="Chatnachricht" autocomplete="off" maxlength="600" required><button id="sendChat" class="primary solo">Senden</button></form>`,
    )
    $('postComment').onclick = () => {
      if (!this.post($('commentBody').value.trim(), this.reply)) return
      $('commentBody').value = ''
      $('mention').value = ''
      this.reply = null
      this.update()
    }
    $('cancelReply').onclick = () => {
      this.reply = null
      this.update()
    }
    $('chatForm').onsubmit = (event) => {
      event.preventDefault()
      const text = $('chatBody').value.trim()
      if (text && this.room.workshop.command('chat', { text })) $('chatBody').value = ''
    }
    ui.updaters.push(() => this.update())
  }
  reset() {
    this.reply = null
    this.known = null
    $('commentBody').value = ''
    $('mention').value = ''
  }
  post(text, parent = null, message = null) {
    if (!text) {
      $('commentBody').focus()
      return false
    }
    const item = this.editor.visibleSelection[0]
    const { x, y } = item ? center(item) : this.editor.stage
    const row = {
      kind: parent ? 'reply' : 'thread',
      id: uid(),
      text,
      name: message?.name || (this.room.online ? this.room.me.name : 'Lokal'),
      parent,
      target: item?.id,
      x,
      y,
      mention: message ? undefined : $('mention').value,
    }
    return this.editor.update({ put: [row] })
  }
  check(board) {
    const records = board.records || []
    if (this.room.online && this.known) {
      for (const r of records)
        if (r.mention === this.room.me.id && !this.known.has(r.id)) {
          this.ui.warn(r.name + ' hat dich in einem Kommentar erwähnt.')
          $('tab-discussion').classList.add('unread')
        }
    }
    this.known = new Set(records.map((r) => r.id))
  }
  status() {
    const available = this.room.workshop.available
    $('chatForm').hidden = !available
    $('chatInfo').textContent = available
      ? 'Nur in diesem Raum seit deinem Beitritt. Mit + übernimmst du eine Nachricht als Kommentar.'
      : 'Starte für den Chat eine gemeinsame Sitzung.'
    if (!available) {
      $('messages').replaceChildren()
      $('chatBody').value = ''
      $('tab-discussion').classList.remove('unread')
    }
    const select = $('mention'),
      previous = select.value
    const people = this.room.users.filter((u) => u.id !== this.room.me?.id)
    select.hidden = !people.length
    select.replaceChildren(
      new Option('Niemanden erwähnen', ''),
      ...people.map((u, i) => new Option('@' + u.name + ' · Platz ' + (i + 1), u.id)),
    )
    if (people.some((u) => u.id === previous)) select.value = previous
  }
  chat(message) {
    const line = node('div', undefined, 'line message')
    const text = node('span')
    text.append(node('b', message.name + ' · '), message.text)
    const pin = action(
      '+',
      () => {
        if (this.post(message.text, null, message)) this.ui.warn('Als Kommentar übernommen.')
      },
      'secondary solo',
    )
    pin.dataset.pin = message.key
    pin.title = 'Als Kommentar übernehmen'
    pin.setAttribute('aria-label', pin.title)
    const list = $('messages')
    line.append(text, pin)
    list.append(line)
    while (list.children.length > 80) list.firstElementChild.remove()
    list.scrollTop = list.scrollHeight
    if ((this.page.hidden || $('panel').hidden) && message.id !== this.room.me.id) {
      $('tab-discussion').classList.add('unread')
      this.ui.warn('Neue Nachricht von ' + message.name + ' im Raumchat')
    }
  }
  update() {
    if (this.page.hidden) return
    $('tab-discussion').classList.remove('unread')
    const board = this.editor.board
    const records = board.records || [],
      threads = records.filter((r) => r.kind === 'thread')
    const reply = threads.find((r) => r.id === this.reply)
    if (!reply) this.reply = null
    $('commentTarget').textContent = reply
      ? 'Antwort an ' + reply.name
      : this.editor.chosen.length
        ? 'An „' + labelOf(this.editor.chosen[0]) + '“'
        : 'An der Mitte deines Ausschnitts'
    $('cancelReply').hidden = !reply
    $('postComment').textContent = reply ? 'Antworten' : 'Kommentieren'
    const byId = new Map(board.items.map((e) => [e.id, e]))
    const entries = new Map()
    for (const row of records)
      if (row.kind === 'reply') {
        if (!entries.has(row.parent)) entries.set(row.parent, [])
        entries.get(row.parent).push(row)
      }
    $('threads').replaceChildren(
      ...threads.map((r) => {
        const card = node('div', undefined, 'card')
        const e = byId.get(r.target)
        const target = e ? labelOf(e) : r.target ? 'Entfernt' : 'Position auf dem Board'
        const go = action(
          target,
          () => {
            this.ui.close(true)
            this.editor.use('select')
            if (e) {
              this.editor.hiddenLayers.delete(e.layer || '')
              this.editor.select([e])
              this.ui.show([e])
            } else {
              this.editor.stage.x = r.x
              this.editor.stage.y = r.y
              this.editor.refresh()
            }
          },
          'outline',
        )
        card.append(go)
        for (const entry of [r, ...(entries.get(r.id) || [])]) {
          const author = node('b', entry.name)
          const who = this.room.users.find((u) => u.id === entry.mention)
          if (who) author.append(node('span', ' @' + who.name, 'stamp'))
          const body = node('div', undefined, 'comment')
          body.append(author, node('p', entry.text))
          card.append(body)
        }
        const actions = node('div', undefined, 'line')
        const respond = action(
          'Antworten',
          () => {
            this.reply = r.id
            this.update()
            $('commentBody').focus()
          },
          'secondary',
        )
        respond.dataset.reply = r.id
        const resolve = action(
          r.done ? 'Wieder öffnen' : 'Erledigt',
          () => this.editor.update({ put: [{ ...r, done: !r.done }] }),
          'outline',
        )
        resolve.dataset.resolve = r.id
        if (r.done) card.prepend(node('strong', '✓ Erledigt', 'stamp'))
        actions.append(respond, resolve)
        card.append(actions)
        return card
      }),
    )
  }
}
