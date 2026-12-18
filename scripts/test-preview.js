// Run browser checks against exactly the built static files, on a private
// ephemeral port. No public signalling or relay is used in this suite.
import { preview } from 'vite'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const server = await preview({
  preview: { host: '127.0.0.1', port: 0 },
  logLevel: 'error',
})
try {
  const { port } = server.httpServer.address()
  for (const script of ['test:browser', 'test:workspace', 'test:accessibility']) {
    const child = spawn(process.execPath, [process.env.npm_execpath, 'run', script], {
      stdio: 'inherit',
      env: { ...process.env, BOARD_URL: 'http://127.0.0.1:' + port + '/' },
    })
    const [code] = await once(child, 'exit')
    if (code !== 0) {
      process.exitCode = code ?? 1
      break
    }
  }
} finally {
  await server.close()
}
