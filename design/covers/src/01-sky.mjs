// 晴空：a tall soft cloud in the middle, a paper plane looping out of it, a low bank of clouds for the name to rest on
import { W, H, C, rng, cloud, bank, sparkle, svg, n, wobble } from '../lib.mjs'

export default function () {
  const r = rng(101)
  let defs = '', body = ''
  const add = (o) => { defs += o.defs; body += o.body }

  defs += `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${C.b400}"/><stop offset=".34" stop-color="${C.b300}"/><stop offset=".6" stop-color="${C.b200}"/>
    <stop offset=".8" stop-color="#EEF3FA"/><stop offset="1" stop-color="${C.p100}"/></linearGradient>
  <radialGradient id="sun" cx="1960" cy="120" r="820" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".18" stop-color="#fff" stop-opacity=".55"/><stop offset=".5" stop-color="${C.p100}" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <filter id="wisp" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="10"/></filter>
  ${wobble('wob', 4, .02, 5)}`
  body += `<rect width="${W}" height="${H}" fill="url(#sky)"/><rect width="${W}" height="${H}" fill="url(#sun)"/>`

  /* high thin wisps, drawn with the wind */
  body += `<g filter="url(#wisp)" fill="#fff" opacity=".55">`
  for (const [x, y, l, t, a] of [[180, 230, 760, 26, -7], [520, 300, 520, 16, -6], [1520, 210, 640, 20, -5], [1760, 520, 420, 14, -4], [120, 470, 380, 12, -8]]) {
    body += `<ellipse cx="${x + l / 2}" cy="${y}" rx="${l / 2}" ry="${t}" transform="rotate(${a} ${x + l / 2} ${y})"/>`
  }
  body += `</g>`

  /* far small clouds */
  add(cloud({ x: 560, base: 640, w: 300, h: 84, seed: 7, tone: .7, sky: C.b300, blur: 1.6 }))
  add(cloud({ x: 1880, base: 470, w: 240, h: 66, seed: 12, tone: .72, sky: C.b300, blur: 1.6 }))
  add(cloud({ x: 2260, base: 760, w: 300, h: 90, seed: 3, tone: .6, sky: C.b200, blur: 1.2 }))
  /* middle clouds either side */
  add(cloud({ x: 330, base: 990, w: 720, h: 230, seed: 21, tone: .32, sky: C.b200 }))
  add(cloud({ x: 2060, base: 960, w: 640, h: 210, seed: 33, tone: .36, sky: C.b200 }))
  /* the tall one in the middle */
  add(cloud({ x: 1170, base: 1120, w: 1100, h: 360, seed: 48, tone: .06, sky: C.b300, under: C.cs2, tower: 3, lean: .35, warm: .35 }))

  /* the paper plane's loop: dots from the lower left, one turn, up to the plane */
  const trail = `M-40 820C260 760 520 700 700 600C860 510 980 520 960 610C940 690 820 690 800 600C780 500 900 430 1060 420`
  body += `<path d="${trail}" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-dasharray="0.1 22" opacity=".9"/>`
  /* the plane: two wings and a keel, folded paper, flying up to the right */
  const px = 1090, py = 404, a = -14
  body += `<g transform="translate(${px} ${py}) rotate(${a}) scale(1.25)" stroke-linejoin="round">
    <path d="M150 0L-40 -58L8 2Z" fill="#fff"/>
    <path d="M150 0L8 2L-26 40Z" fill="${C.b100}"/>
    <path d="M150 0L-26 40L-14 18L8 2Z" fill="${C.cs2}"/>
    <path d="M150 0L-40 -58L8 2" fill="none" stroke="${C.b400}" stroke-width="2.4" opacity=".7"/>
    <path d="M8 2L-26 40" fill="none" stroke="${C.b400}" stroke-width="2" opacity=".55"/>
  </g>`

  /* two small birds far off */
  body += `<g fill="none" stroke="${C.ink3}" stroke-width="3.2" stroke-linecap="round" opacity=".55" filter="url(#wob)">
    <path d="M1610 330q14 -12 26 0q12 -13 26 -2"/><path d="M1680 372q10 -9 19 0q9 -10 19 -1"/></g>`

  /* low far clouds on the horizon, a pale haze, and a soft near bank at the very bottom */
  add(bank({ y: 1250, seed: 5, h: 120, step: 260, tone: .55, sky: C.b200, under: C.cs1, detail: .6 }))
  defs += `<linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.p50}" stop-opacity="0"/><stop offset=".5" stop-color="${C.p50}" stop-opacity=".55"/><stop offset="1" stop-color="${C.p100}" stop-opacity=".9"/></linearGradient>`
  body += `<rect y="1120" width="${W}" height="480" fill="url(#haze)"/>`
  add(bank({ y: 1640, seed: 9, h: 230, step: 420, tone: 0, sky: C.p100, under: '#ECEEF5', warm: .5 }))
  /* a few glints near the sun and the plane */
  for (const [x, y, s] of [[1980, 150, 26], [1840, 260, 12], [2100, 330, 9], [1290, 330, 14], [1010, 520, 9], [760, 380, 8], [1500, 560, 7]]) body += sparkle(x, y, s, '#fff', .9)
  return svg(defs, body, { grainAmount: .45 })
}
