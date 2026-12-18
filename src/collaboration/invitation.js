export function invitation(hash) {
  if (typeof hash !== 'string') return null
  let value
  try {
    value = decodeURIComponent(hash.trim())
  } catch {
    return null
  }
  const match = /^#join=([a-f0-9]{32})\.([a-f0-9]{32})(?:\.([a-f0-9]{64})(~)?)?$/.exec(value)
  if (!match) return null
  const [, room, key, endpoint, only] = match
  return { room, key, ...(endpoint ? { endpoint, relayOnly: !!only } : {}) }
}

export function inviteHash({ room, key, endpoint, relayOnly }) {
  return '#join=' + room + '.' + key + (endpoint ? '.' + endpoint + (relayOnly ? '~' : '') : '')
}

// A pasted invitation never controls where the user's browser navigates.
export function pastedInvite(text) {
  const value = text.trim()
  const pos = value.indexOf('#')
  return pos === -1 ? null : invitation(value.slice(pos))
}
