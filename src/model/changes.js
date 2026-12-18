import { project, element, MAX_ITEMS } from './board.js'

// Each transaction touches only its own objects. Peers replay the host's ordered
// transactions, then reapply any local changes still awaiting acknowledgement.
export function normalize(tx) {
  if (
    !Array.isArray(tx.set) ||
    !Array.isArray(tx.remove) ||
    tx.set.length + tx.remove.length > MAX_ITEMS * 2
  )
    throw Error('Ungültige Änderung')
  const set = tx.set.map(element),
    remove = tx.remove.filter((id) => typeof id === 'string' && id.length <= 80)
  return { set, remove, ...(typeof tx.title === 'string' ? { title: tx.title.slice(0, 80) } : {}) }
}
export function apply(board, tx) {
  const map = new Map(board.items.map((e) => [e.id, e]))
  for (const id of tx.remove) map.delete(id)
  for (const e of tx.set) map.set(e.id, e)
  return project(tx.title ?? board.title, [...map.values()])
}
export function inverse(board, tx) {
  const ids = new Set([...tx.remove, ...tx.set.map((e) => e.id)])
  const set = board.items.filter((e) => ids.has(e.id))
  for (const e of set) ids.delete(e.id)
  return { set, remove: [...ids], ...('title' in tx ? { title: board.title } : {}) }
}
// Undo only changes whose result has not subsequently been replaced by a peer.
export function conditional(board, expected, undo) {
  const now = new Map(board.items.map((e) => [e.id, JSON.stringify(e)]))
  const match = new Set(expected.remove.filter((id) => !now.has(id)))
  for (const e of expected.set) if (now.get(e.id) === JSON.stringify(e)) match.add(e.id)
  return {
    set: undo.set.filter((e) => match.has(e.id)),
    remove: undo.remove.filter((id) => match.has(id)),
    ...(expected.title === board.title && undo.title ? { title: undo.title } : {}),
  }
}
