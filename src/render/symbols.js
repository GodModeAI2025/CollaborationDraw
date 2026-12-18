// Original diagram stencils, normalized to a 100 × 100 view box. Text,
// hit target and connections remain properties of the underlying basic shape.
const box = 'M0 0 L100 0 L100 100 L0 100 Z'
const disc = 'M0 13 C0 -4 100 -4 100 13 L100 87 C100 104 0 104 0 87 Z'
const rim = 'M0 13 C0 30 100 30 100 13'
const diamond = 'M50 0 L100 50 L50 100 L0 50 Z'
const frame = 'M0 7 Q0 0 7 0 L93 0 Q100 0 100 7 L100 93 Q100 100 93 100 L7 100 Q0 100 0 93 Z'
const specs = {
  data: ['M14 0 L100 0 L86 100 L0 100 Z', '', [17, 12, 66, 76]],
  document: ['M0 0 L100 0 L100 88 C68 61 38 116 0 88 Z', '', [6, 5, 88, 68]],
  database: [disc, rim, [7, 25, 86, 60]],
  class: [box, 'M0 33 L100 33 M0 68 L100 68', [5, 3, 90, 27]],
  component: [
    box,
    'M80 10 L94 10 L94 36 L80 36 Z M77 14 L84 14 L84 20 L77 20 Z M77 26 L84 26 L84 32 L77 32 Z',
    [5, 32, 90, 58],
  ],
  actor: [
    'M50 3 C75 3 75 24 50 24 C25 24 25 3 50 3 Z',
    'M50 24 L50 55 M15 35 L85 35 M19 76 L50 55 L81 76',
    [1, 78, 98, 22],
  ],
  package: ['M0 0 L37 0 L47 16 L100 16 L100 100 L0 100 Z', 'M0 16 L47 16', [6, 24, 88, 67]],
  entity: [box, 'M0 34 L100 34 M24 34 L24 100', [5, 3, 90, 28]],
  weak: [box, 'M4 8 L96 8 L96 92 L4 92 Z', [9, 14, 82, 72]],
  key: ['M0 50 C0 -16 100 -16 100 50 C100 116 0 116 0 50 Z', 'M24 70 L76 70', [16, 15, 68, 55]],
  cloud: [
    'M18 91 C-4 90 -6 47 15 43 C10 17 30 5 41 16 C51 -7 78 1 77 30 C103 22 110 89 83 91 Z',
    '',
    [12, 35, 76, 45],
  ],
  server: [
    frame,
    'M0 28 L100 28 M0 58 L100 58 M12 14 L19 14 M12 43 L19 43 M73 14 L88 14 M73 43 L88 43',
    [6, 60, 88, 38],
  ],
  storage: [disc, rim + ' M0 71 C0 88 100 88 100 71', [7, 26, 86, 45]],
  network: [
    frame,
    'M50 10 L59 20 L50 30 L41 20 Z M16 46 L32 46 L32 59 L16 59 Z M68 46 L84 46 L84 59 L68 59 Z M24 46 L24 37 L76 37 L76 46 M50 30 L50 37',
    [4, 63, 92, 34],
  ],
  service: ['M22 0 L78 0 L100 50 L78 100 L22 100 L0 50 Z', '', [18, 17, 64, 66]],
  client: ['M0 0 L100 0 L100 74 L0 74 Z', 'M50 74 L50 96 M28 96 L72 96', [6, 6, 88, 60]],
  gateway: [diamond, 'M40 23 L60 43 M40 43 L60 23', [16, 47, 68, 24]],
  parallel: [diamond, 'M50 21 L50 44 M38 33 L62 33', [16, 47, 68, 24]],
  message: [frame, 'M7 9 L26 9 L26 29 L7 29 Z M7 9 L16 20 L26 9', [6, 29, 88, 55]],
}
export function symbolShape(e) {
  if (!Object.hasOwn(specs, e.symbol)) return
  const [outline, details, label] = specs[e.symbol]
  function scale(path) {
    let i = 0
    return path.replace(/-?\d+/g, (n) => String((Number(n) * (i++ % 2 ? e.h : e.w)) / 100))
  }
  return {
    outline: scale(outline),
    details: scale(details),
    label: label.map((n, i) => (n * (i % 2 ? e.h : e.w)) / 100),
  }
}
