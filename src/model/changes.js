import { project, element, MAX_ITEMS } from './board.js'
import { recordsOf, validId, checkLocks } from './structure.js'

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
  const slots =
    tx.slots && typeof tx.slots === 'object'
      ? Object.fromEntries(
          set.flatMap(({ id }) =>
            Number.isSafeInteger(tx.slots[id]) && tx.slots[id] >= 0 ? [[id, tx.slots[id]]] : [],
          ),
        )
      : undefined
  const retract = tx.retract ?? []
  if (!Array.isArray(retract) || retract.length > MAX_ITEMS || !retract.every(validId))
    throw Error('Ungültige Rücknahme')
  if (retract.length) {
    const removed = new Set(remove)
    const updated = new Set(set.map((e) => e.id))
    if (retract.some((id) => !removed.has(id) || updated.has(id)))
      throw Error('Ungültige Rücknahme')
  }
  const watch = tx.watch ?? []
  if (!Array.isArray(watch) || watch.length > MAX_ITEMS || !watch.every(validId))
    throw Error('Ungültige Änderungsvoraussetzungen')
  const put = recordsOf(tx.put ?? [])
  const drop = tx.drop ?? []
  if (!Array.isArray(drop) || drop.length > MAX_ITEMS || !drop.every(validId))
    throw Error('Ungültige Einträge')
  return {
    set,
    remove,
    ...(put.length ? { put } : {}),
    ...(drop.length ? { drop } : {}),
    ...(retract.length ? { retract: [...new Set(retract)] } : {}),
    ...(watch.length ? { watch: [...new Set(watch)] } : {}),
    ...(typeof tx.title === 'string'
      ? { title: tx.title.trim().slice(0, 80) || 'Ohne Titel' }
      : {}),
    ...(typeof tx.sketch === 'boolean' ? { sketch: tx.sketch } : {}),
    ...(slots && Object.keys(slots).length ? { slots } : {}),
  }
}
export function apply(board, tx) {
  if (board.version === 2) checkLocks(board, { ...tx, set: tx.set.map(element) })
  const map = new Map(board.items.map((e) => [e.id, e]))
  for (const id of tx.remove) map.delete(id)
  for (const e of tx.set) map.set(e.id, e)
  // Restoring a deleted object also restores its original position in the stack.
  const positioned = tx.slots ? Object.entries(tx.slots).sort((a, b) => a[1] - b[1]) : []
  const inserted = positioned.map(([id, n]) => [map.get(id), n])
  for (const [id] of positioned) map.delete(id)
  const items = [...map.values()]
  for (const [item, n] of inserted) if (item) items.splice(n, 0, item)
  const records = new Map(board.records?.map((r) => [r.id, r]))
  for (const id of tx.drop || []) records.delete(id)
  for (const row of tx.put || []) records.set(row.id, row)
  return project(tx.title ?? board.title, items, tx.sketch ?? board.sketch, [...records.values()])
}
export function inverse(board, tx) {
  const ids = new Set([...tx.remove, ...tx.set.map((e) => e.id)])
  const set = board.items.filter((e) => ids.has(e.id))
  for (const e of set) ids.delete(e.id)
  const retract = tx.set.filter((e) => e.lock && ids.has(e.id)).map((e) => e.id)
  const deleted = new Set(tx.remove)
  const newIds = new Set([...(tx.drop || []), ...(tx.put || []).map((r) => r.id)])
  const put = (board.records || []).filter((r) => newIds.has(r.id))
  for (const r of put) newIds.delete(r.id)
  const slots = Object.fromEntries(
    board.items.flatMap((e, i) => (deleted.has(e.id) ? [[e.id, i]] : [])),
  )
  return {
    set,
    remove: [...ids],
    ...(retract.length ? { retract } : {}),
    ...(put.length ? { put } : {}),
    ...(newIds.size ? { drop: [...newIds] } : {}),
    ...('title' in tx ? { title: board.title } : {}),
    ...('sketch' in tx ? { sketch: board.sketch } : {}),
    ...(Object.keys(slots).length ? { slots } : {}),
  }
}
// Undo only changes whose result has not subsequently been replaced by a peer.
export function conditional(board, expected, undo) {
  const now = new Map(board.items.map((e) => [e.id, JSON.stringify(e)]))
  const match = new Set(expected.remove.filter((id) => !now.has(id)))
  for (const e of expected.set) if (now.get(e.id) === JSON.stringify(e)) match.add(e.id)
  const byId = new Map(board.records?.map((r) => [r.id, JSON.stringify(r)]))
  const unchanged = new Set((expected.drop || []).filter((id) => !byId.has(id)))
  for (const r of expected.put || []) if (byId.get(r.id) === JSON.stringify(r)) unchanged.add(r.id)
  const put = (undo.put || []).filter((r) => unchanged.has(r.id))
  const drop = (undo.drop || []).filter((id) => unchanged.has(id))
  return {
    set: undo.set.filter((e) => match.has(e.id)),
    remove: undo.remove.filter((id) => match.has(id)),
    ...(undo.retract ? { retract: undo.retract.filter((id) => match.has(id)) } : {}),
    ...(put.length ? { put } : {}),
    ...(drop.length ? { drop } : {}),
    ...(expected.title === board.title && undo.title ? { title: undo.title } : {}),
    ...(expected.sketch === board.sketch && 'sketch' in undo ? { sketch: undo.sketch } : {}),
    ...(undo.slots
      ? { slots: Object.fromEntries(Object.entries(undo.slots).filter(([id]) => match.has(id))) }
      : {}),
  }
}
