import { layout } from './tree.js'
self.onmessage = ({ data }) => {
  try {
    self.postMessage({ positions: layout(data.geometry, data.kind) })
  } catch (e) {
    self.postMessage({ error: e.message })
  }
}
