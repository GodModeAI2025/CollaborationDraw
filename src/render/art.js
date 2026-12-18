// Small original vector drawings for the editable example, in a 100 × 100 view box.
export function illustration(ctx, art, w, h) {
  ctx.scale(w / 100, h / 100)
  const ink = '#28273e',
    violet = '#7650da',
    yellow = '#ffce55',
    white = '#ffffff'
  function path(d, fill, stroke = ink, width = 3) {
    const p = new Path2D(d)
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill(p)
    }
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = width
      ctx.stroke(p)
    }
  }
  switch (art) {
    case 'rocket':
      path('M39 61 Q20 58 11 87 Q38 83 44 66Z', '#ff884c')
      path('M29 70 L22 79 L35 74', null, yellow, 4)
      path('M28 52 Q15 50 6 55 Q12 34 47 30 M48 68 Q54 83 44 94 Q69 89 71 52', '#a789fa')
      path('M25 51 Q50 7 94 6 Q92 50 48 73Z', white)
      path('M64 13 Q80 6 94 6 Q93 23 87 36 Q72 32 64 13', '#ff8a64')
      path('M25 50 L49 74 L43 79 L20 57Z', '#b099fc')
      path('M68 39 A10 10 0 1 1 48 39 A10 10 0 1 1 68 39', '#9cdbfc')
      path('M54 38 L58 34', null, white)
      path('M6 74 L14 67 M31 96 L38 87 M9 94 L18 88', null, violet, 2.7)
      break
    case 'bulb':
      path('M34 66 C33 55 18 55 20 34 C24 4 76 6 77 36 C78 51 65 54 62 66 Z', yellow, ink, 3.7)
      path(
        'M42 65 L38 42 L49 50 L58 40 L54 65 M35 72 L61 71 M38 79 L59 78 M42 85 Q48 93 55 85',
        null,
        ink,
        3.6,
      )
      path(
        'M11 42 L2 45 M15 20 L8 15 M47 6 L47 1 M80 15 L88 9 M87 37 L97 37 M81 56 L91 62',
        null,
        ink,
        3.5,
      )
      path('M30 33 Q32 25 40 23', null, white, 5)
      break
    case 'team':
      ctx.scale(1, 1.6)
      path('M2 54 Q3 36 23 36 Q40 36 42 57Z', '#ffd569', ink, 1.7)
      path('M58 54 Q60 31 79 35 Q99 35 98 57Z', '#ffb9cf', ink, 1.7)
      path('M27 60 Q30 34 50 34 Q72 34 73 60Z', '#bbabff', ink, 1.7)
      for (const [x, y, hair] of [
        [22, 27, '#f99e72'],
        [79, 24, '#38324f'],
        [50, 19, '#7551cf'],
      ]) {
        ctx.save()
        ctx.translate(x, y)
        path('M-11 0 C-11 -16 11 -16 11 0 C11 16 -11 16 -11 0', '#fff2dd', ink, 1.6)
        path('M-11 -1 Q-14 -14 -2 -13 Q13 -16 11 0 Q1 -2 -3 -7 Q-5 -3 -11 -1', hair, ink, 1.6)
        path('M-4 0 v1 M4 0 v1 M-3 5 Q0 8 4 4', null, ink, 1.3)
        ctx.restore()
      }
      path(
        'M12 46 L11 54 M87 47 L87 55 M38 49 L38 59 M61 49 L62 59 M4 20 L0 16 M92 10 L97 6',
        null,
        ink,
        1.5,
      )
      break
    case 'stars':
      path('M35 5 Q38 38 68 42 Q38 45 34 76 Q31 47 2 43 Q30 38 35 5Z', yellow, ink, 4)
      path('M78 56 Q80 74 97 76 Q82 78 79 96 Q75 79 60 77 Q75 74 78 56Z', yellow, ink, 4)
      break
    case 'rays':
      path('M7 43 L21 6 M29 60 L63 21 M50 82 L93 64', null, violet, 6)
      break
    case 'tick':
      path('M5 45 L35 75 L84 9 M43 91 L95 22', null, '#239f79', 6)
      break
    case 'tape':
      path(
        'M1 0 L99 0 L96 14 L100 30 L97 52 L100 76 L98 100 H0 L3 77 L0 59 L4 35 L0 23Z',
        '#d4c8edbb',
        null,
      )
      break
  }
}
