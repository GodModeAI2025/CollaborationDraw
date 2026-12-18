import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'))
let licenses =
  'CollaborationDraw · Apache License 2.0\n' +
  readFileSync('LICENSE', 'utf8') +
  '\n\nThird-party packages (including runtime dependencies)\n'
for (const [dir, meta] of Object.entries(lock.packages)) {
  if (!dir || meta.dev) continue
  const file = dir.endsWith('/@daviroo/iroh-web')
    ? 'LICENSE-MIT'
    : readdirSync(dir).find((f) => /^licen[cs]e(\.|-|$)/i.test(f))
  if (!file) throw Error('Missing license in ' + dir)
  licenses +=
    '\n\n----- ' +
    dir.split('node_modules/').pop() +
    ' ' +
    meta.version +
    ' -----\n' +
    readFileSync(dir + '/' + file, 'utf8')
}
writeFileSync('public/licenses.txt', licenses.replace(/[ \t\r]+$/gm, '').trimEnd() + '\n')
