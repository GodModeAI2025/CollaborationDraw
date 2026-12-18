import { project, line } from './board.js'

// A normal editable board. The first file import replaces this untouched example.
export function example(portrait = false) {
  const items = [],
    purple = '#7650da',
    navy = '#28273e'
  const add = (type, x, y, w, h, style) => items.push({ type, x, y, w, h, ...style })
  function label(x, y, w, h, text, size, style = {}) {
    add('text', x, y, w, h, { text, hand: true, bold: true, size, ...style })
  }
  function art(art, x, y, w, h, angle = 0) {
    add('illustration', x, y, w, h, { art, angle })
  }
  function stroke(points, stroke = purple, width = 3, type = 'pen', other = {}) {
    items.push(line(points, { type, stroke, width, curve: true, ...other }))
  }
  // Four curved arrows and offset marker highlights
  if (portrait) {
    stroke(
      [
        [203, 318],
        [142, 274],
        [120, 309],
        [108, 232],
      ],
      purple,
      3,
      'arrow',
    )
    stroke(
      [
        [391, 317],
        [463, 291],
        [464, 292],
        [469, 224],
      ],
      purple,
      3,
      'arrow',
    )
    stroke(
      [
        [206, 464],
        [139, 488],
        [157, 508],
        [120, 560],
      ],
      purple,
      3,
      'arrow',
    )
    stroke(
      [
        [378, 463],
        [427, 494],
        [435, 478],
        [449, 521],
      ],
      purple,
      3,
      'arrow',
    )
  } else {
    stroke(
      [
        [392, 210],
        [349, 195],
        [345, 125],
        [277, 118],
      ],
      purple,
      3,
      'arrow',
    )
    stroke(
      [
        [394, 317],
        [347, 329],
        [348, 415],
        [278, 418],
      ],
      purple,
      3,
      'arrow',
    )
    stroke(
      [
        [629, 212],
        [688, 204],
        [681, 116],
        [743, 115],
      ],
      purple,
      3,
      'arrow',
    )
    stroke(
      [
        [631, 312],
        [690, 326],
        [676, 407],
        [741, 402],
      ],
      purple,
      3,
      'arrow',
    )
  }
  const hub = items.length
  add('ellipse', 367, 177, 291, 173, { rough: true, width: 3, stroke: purple, fill: '#ece4ff' })
  art('rocket', 464, 186, 92, 85, -0.06)
  label(387, 262, 250, 59, 'Projektstart', 48)
  stroke(
    [
      [427, 321],
      [491, 318],
      [555, 317],
      [598, 321],
    ],
    purple,
    3.8,
  )
  art('rays', 640, 154, 54, 49)
  art('stars', 334, 258, 41, 46, 0.18)

  const idea = items.length
  add('note', 31, 13, 215, 193, {
    fill: '#ffec99',
    angle: -0.077,
    hand: true,
    size: 28,
    text: 'Die Idee\n\nEin Ort für alle\nunsere Skizzen.',
    bold: true,
  })
  art('bulb', 204, 12, 65, 75, 0.22)
  stroke(
    [
      [70, 85],
      [130, 78],
      [193, 76],
    ],
    '#da963a',
    2.4,
  )
  art('tape', 85, 0, 89, 29, -0.15)

  const flow = items.length
  label(743, 31, 297, 54, 'Unser Ablauf', 36)
  stroke(
    [
      [805, 80],
      [859, 78],
      [939, 76],
      [980, 80],
    ],
    '#66d6ba',
    5,
  )
  const stages = ['Skizze', 'Design', 'Test']
  for (let i = 0; i < 3; i++) {
    const x = 741 + i * 110
    add('rect', x, 112, 86, 52, {
      id: 'stage' + i,
      fill: ['#d4ecff', '#e9dfff', '#c8f5e1'][i],
      stroke: ['#4b91c9', purple, '#33a982'][i],
      radius: 13,
      width: 2,
      text: stages[i],
      size: 17,
      bold: true,
    })
    if (i)
      stroke(
        [
          [x - 24, 138],
          [x, 138],
        ],
        navy,
        1.8,
        'arrow',
        { from: 'stage' + (i - 1), to: 'stage' + i, curve: false },
      )
  }
  art('tick', 1021, 71, 41, 42, 0.14)
  const team = items.length
  art('team', 57, 311, 177, 105)
  label(5, 417, 285, 49, 'Wer ist dabei?', 35)
  stroke(
    [
      [44, 465],
      [122, 461],
      [190, 463],
      [246, 459],
    ],
    '#ffac8c',
    5,
  )
  label(0, 472, 294, 43, 'Design + Entwicklung', 25, { bold: false })

  const list = items.length
  add('note', 757, 317, 261, 197, { angle: 0.047, fill: '#ffd7e5' })
  art('tape', 845, 305, 85, 26, 0.17)
  label(765, 331, 244, 49, 'Nächste Schritte', 31, { angle: 0.047 })
  ;['Ideen sammeln', 'Prototyp bauen', 'Feedback holen'].forEach((text, i) => {
    const y = 390 + i * 35
    add('rect', 786 - i * 1.6, y, 18, 18, { rough: true, width: 1.6, angle: 0.047 })
    label(819 - i * 1.6, y - 5, 190, 32, text, 23, { angle: 0.047, bold: false, align: 'left' })
  })
  stroke(
    [
      [786, 396],
      [795, 405],
      [811, 383],
    ],
    '#139974',
    3.3,
  )
  art('stars', 1025, 435, 39, 47, 0.22)
  if (portrait) {
    function move(a, b, x, y) {
      for (const e of items.slice(a, b)) {
        e.x += x
        e.y += y
      }
    }
    move(hub, idea, -212, 128)
    move(flow, team, -741, 542)
    move(team, list, 313, -307)
    move(list, items.length, -410, 229)
  }
  return project('Launch-Workshop', items)
}
