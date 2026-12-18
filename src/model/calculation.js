// Arithmetic over columns of this row only. Imported values always remain text.
export function numeric(value) {
  const s = String(value).trim().replace(',', '.')
  if (!s || !Number.isFinite(Number(s)))
    throw Error('Die Formel benötigt Zahlen in den angegebenen Spalten.')
  return Number(s)
}
export function calculate(formula, column) {
  if (typeof formula !== 'string' || formula.length > 200 || !formula.startsWith('='))
    throw Error('Ungültige Formel')
  const tokens = formula.slice(1).match(/\d+(?:[.,]\d+)?|[^\s]/g) || []
  let i = 0
  function atom() {
    const token = tokens[i++]
    if (token === '-') return -atom()
    if (token === '+') return atom()
    if (token === '(') {
      const value = sum()
      if (tokens[i++] !== ')') throw Error('Schließende Klammer fehlt')
      return value
    }
    if (/^[a-z]$/i.test(token)) return numeric(column(token.toUpperCase().charCodeAt(0) - 65))
    if (/^\d/.test(token)) return numeric(token)
    throw Error('Formel mit Spalten A bis Z, Zahlen und + − × / eingeben.')
  }
  function product() {
    let value = atom()
    while (tokens[i] === '*' || tokens[i] === '/') {
      const op = tokens[i++],
        right = atom()
      if (op === '/' && !right) throw Error('Division durch null')
      value = op === '*' ? value * right : value / right
    }
    return value
  }
  function sum() {
    let value = product()
    while (tokens[i] === '+' || tokens[i] === '-') {
      const op = tokens[i++],
        right = product()
      value = op === '+' ? value + right : value - right
    }
    return value
  }
  const result = sum()
  if (i !== tokens.length || !Number.isFinite(result)) throw Error('Ungültige Formel')
  return String(Number(result.toPrecision(14)))
}
