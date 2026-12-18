import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'

// PDF.js loads these files by their original names. Expose the same small
// allowlist under the app's relative path in Vite development and dist.
// No document URL, external service, scripting sandbox or native library.
export function pdfAssets() {
  const root = dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'))
  const assets = new Map()
  for (const dir of ['standard_fonts', 'cmaps', 'iccs', 'wasm']) {
    for (const name of readdirSync(join(root, dir))) {
      if (name.toLowerCase().includes('quickjs')) continue
      if (!/^(?:LICENSE.*|[\w.-]+\.(?:pfb|ttf|bcmap|icc|wasm)|\w+_nowasm_fallback\.js)$/.test(name))
        continue
      assets.set(dir + '/' + name, join(root, dir, name))
    }
  }
  return {
    name: 'local-pdf-assets',
    configureServer(server) {
      server.middlewares.use('/pdfjs', (req, res, next) => {
        const file = assets.get(req.url.split('?')[0].slice(1))
        if (!file || !['GET', 'HEAD'].includes(req.method)) return next()
        res.setHeader(
          'Content-Type',
          file.endsWith('.wasm')
            ? 'application/wasm'
            : file.endsWith('.js')
              ? 'text/javascript'
              : 'application/octet-stream',
        )
        res.end(req.method === 'HEAD' ? undefined : readFileSync(file))
      })
    },
    generateBundle() {
      for (const [name, path] of assets)
        this.emitFile({ type: 'asset', fileName: 'pdfjs/' + name, source: readFileSync(path) })
    },
  }
}
