import { visualBounds } from '../model/board.js'
import { paint } from '../render/paint.js'
import { $ } from './icons.js'

// Separate canvas inside a modal. No change to the editor camera, outgoing
// pointer messages, undo stack, autosave, presentation, or exported objects.
export function preview(canvas, scene, stage) {
  const bounds = visualBounds(scene)
  const ctx = canvas.getContext('2d')
  ctx.resetTransform()
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const scale = Math.min(
    5,
    (canvas.width - 72) / Math.max(1, bounds.w),
    (canvas.height - 72) / Math.max(1, bounds.h),
  )
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.scale(scale, scale)
  ctx.translate(-bounds.x - bounds.w / 2, -bounds.y - bounds.h / 2)
  for (const e of scene) paint(ctx, e, stage.images.get(e.src))
}
export function localPreview(ui, title, id) {
  ui.modal(
    title,
    `<canvas class="localPreview" width="1600" height="920" role="img"></canvas>
 <p id="previewInfo" role="status">Berechne Vorschau …</p>
 <div class="row"><button id="cancelPreview" class="secondary">Abbrechen</button><div class="flex"></div>
 <button class="primary" id="${id}" disabled>Übernehmen</button></div>`,
  )
  $('cancelPreview').onclick = ui.closeModal
  const canvas = document.querySelector('#content canvas.localPreview')
  canvas.setAttribute('aria-label', title)
  return { canvas, info: $('previewInfo'), apply: $(id) }
}
