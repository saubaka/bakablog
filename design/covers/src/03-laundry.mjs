// 晾衣日：a washing line across a fine morning, the wind from the left. A striped towel, a T-shirt with a small の,
// a pair of socks, a sailor blouse on a hanger, a dotted handkerchief, a big sheet filling with wind, and a white
// Java sparrow resting on the line between them
import { W, H, C, rng, cloud, bank, sparkle, svg, n, id, mix, smooth, wobble } from '../lib.mjs'

const L = { x0: -40, y0: 236, cx: 1200, cy: 640, x1: 2440, y1: 214 }
function onLine(x) {
  let lo = 0, hi = 1
  for (let i = 0; i < 40; i++) {
    const t = (lo + hi) / 2, xt = (1 - t) ** 2 * L.x0 + 2 * (1 - t) * t * L.cx + t * t * L.x1
    if (xt < x) lo = t; else hi = t
  }
  const t = lo
  const y = (1 - t) ** 2 * L.y0 + 2 * (1 - t) * t * L.cy + t * t * L.y1
  const dx = 2 * (1 - t) * (L.cx - L.x0) + 2 * t * (L.x1 - L.cx), dy = 2 * (1 - t) * (L.cy - L.y0) + 2 * t * (L.y1 - L.cy)
  return [y, Math.atan2(dy, dx) * 180 / Math.PI]
}
const OL = C.ink3, SW = 3.6
const pin = (x, col, a = 0) => {
  const [y, ang] = onLine(x)
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(ang + a)})"><rect x="-9" y="-16" width="18" height="44" rx="6" fill="${col}" stroke="${OL}" stroke-width="2.8"/><path d="M-9 4h18" stroke="${OL}" stroke-width="2" opacity=".6"/></g>`
}

export default function () {
  let defs = '', body = ''
  const add = (o) => { defs += o.defs; body += o.body }
  defs += `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${C.b300}"/><stop offset=".45" stop-color="${C.b200}"/><stop offset=".78" stop-color="#F0F3FA"/><stop offset="1" stop-color="${C.p100}"/></linearGradient>
  <radialGradient id="sun" cx="260" cy="40" r="900" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".25" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <linearGradient id="sheet" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="${C.cs1}"/></linearGradient>
  <linearGradient id="shade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.cs2}" stop-opacity=".55"/><stop offset=".4" stop-color="${C.cs2}" stop-opacity="0"/></linearGradient>
  ${wobble('wob', 4.5, .022, 3)}`
  body += `<rect width="${W}" height="${H}" fill="url(#sky)"/><rect width="${W}" height="${H}" fill="url(#sun)"/>`

  /* clouds behind */
  add(cloud({ x: 560, base: 1120, w: 880, h: 300, seed: 61, tone: .3, sky: C.b200, peak: -.3, fold: .7 }))
  add(cloud({ x: 1900, base: 1080, w: 820, h: 330, seed: 62, tone: .28, sky: C.b200, peak: .4, tower: 1, fold: .7 }))
  add(cloud({ x: 1300, base: 300, w: 260, h: 70, seed: 63, tone: .7, sky: C.b300, blur: 1.4 }))
  add(cloud({ x: 2150, base: 140, w: 220, h: 60, seed: 64, tone: .72, sky: C.b300, blur: 1.4 }))
  add(bank({ y: 1310, seed: 65, h: 130, step: 280, tone: .5, sky: C.b100, under: C.cs1, fold: .5 }))
  defs += `<linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.p50}" stop-opacity="0"/><stop offset="1" stop-color="${C.p100}" stop-opacity=".9"/></linearGradient>`
  body += `<rect y="1150" width="${W}" height="450" fill="url(#haze)"/>`

  /* the balcony rail, low and pale: a hand rail, two thin bars, a post now and then */
  body += `<g opacity=".85" stroke="${C.line2}" stroke-width="2.6">`
  for (let x = 120; x < W; x += 560) body += `<rect x="${x}" y="1430" width="16" height="190" fill="#fff"/>`
  body += `<rect x="-10" y="1500" width="${W + 20}" height="9" rx="4" fill="#fff"/><rect x="-10" y="1556" width="${W + 20}" height="9" rx="4" fill="#fff"/>
    <rect x="-10" y="1414" width="${W + 20}" height="24" rx="10" fill="#fff"/></g>`

  /* the line */
  body += `<path d="M${L.x0} ${L.y0}Q${L.cx} ${L.cy} ${L.x1} ${L.y1}" fill="none" stroke="${C.ink3}" stroke-width="4.5" stroke-linecap="round" opacity=".85" filter="url(#wob)"/>`

  let g = `<g filter="url(#wob)" stroke-linejoin="round" stroke-linecap="round">`
  /* towel: pale blue, white bands near the hem, a short fringe */
  {
    const x = 230, [y, a] = onLine(x)
    g += `<g transform="translate(${x} ${y}) rotate(${n(a + 2.5)})">
      <path d="M-150 -4L150 -4L158 430Q100 452 30 438Q-50 424 -110 446Q-136 452 -150 440Z" fill="${C.b300}" stroke="${OL}" stroke-width="${SW}"/>
      <path d="M-150 -4L-150 440Q-136 452 -110 446L-104 -4Z" fill="${C.b400}" opacity=".35"/>
      <path d="M-151 330Q0 318 156 332L157 360Q0 346 -151 358Z" fill="#fff"/>
      <path d="M-151 376Q0 364 157 378L157 390Q0 376 -151 388Z" fill="#fff" opacity=".9"/>
      <path d="M-140 446v18M-110 448v18M-80 444v18M-50 438v18M-20 434v18M10 434v18M40 436v18M70 440v18M100 444v18M130 444v18" stroke="${C.b400}" stroke-width="3"/>
    </g>`
    body += ''
  }
  /* T-shirt, pale pink, a small blue の on the chest */
  {
    const x = 610, [y, a] = onLine(x)
    g += `<g transform="translate(${x} ${y}) rotate(${n(a + 4)})">
      <path d="M-48 0Q0 38 48 0L130 10L204 104Q176 132 140 140L138 360Q60 372 0 364Q-70 372 -136 360L-136 140Q-176 132 -204 104L-130 10Z" fill="${C.p200}" stroke="${OL}" stroke-width="${SW}"/>
      <path d="M-48 0Q0 38 48 0" fill="none" stroke="${OL}" stroke-width="${SW}"/><path d="M-40 8Q0 36 40 8" fill="none" stroke="${C.pr}" stroke-width="5" opacity=".6"/>
      <path d="M-136 140L-136 360Q-108 366 -84 366L-90 150Z" fill="${C.pr}" opacity=".25"/>
      <text x="56" y="128" font-family="Hiragino Maru Gothic ProN, Hiragino Sans, sans-serif" font-weight="700" font-size="74" fill="${C.b400}" stroke="none">の</text>
    </g>`
  }
  /* socks */
  for (const [x, col, deep, tilt] of [[860, C.p300, C.pr, 5], [962, C.b300, C.b400, 8]]) {
    const [y, a] = onLine(x)
    g += `<g transform="translate(${x} ${y}) rotate(${n(a + tilt)})">
      <path d="M-36 -2L36 -2L36 150Q38 194 84 198L118 202Q152 210 146 238Q140 262 108 262L20 258Q-40 256 -40 196Z" fill="${col}" stroke="${OL}" stroke-width="${SW}"/>
      <path d="M-37 22h73M-37 38h73" stroke="${deep}" stroke-width="3"/>
      <path d="M108 262Q140 262 146 238Q152 210 118 202Q104 230 108 262Z" fill="#fff" opacity=".85"/>
      <path d="M-40 196Q-40 250 10 257Q-8 226 4 196Z" fill="#fff" opacity=".85"/>
    </g>`
    g += ''
  }
  /* sailor blouse on a hanger */
  {
    const x = 1196, [y, a] = onLine(x)
    g += `<g transform="translate(${x} ${y}) rotate(${n(a + 3)})">
      <path d="M0 4C-2 -22 22 -26 24 -8C26 6 10 10 4 18L4 34" fill="none" stroke="${C.ink3}" stroke-width="6"/>
      <path d="M0 34L-170 96Q-180 104 -168 108L168 108Q180 104 170 96Z" fill="${C.p300}" stroke="${OL}" stroke-width="${SW}"/>
      <path d="M-58 52L-160 92L-232 214Q-200 246 -160 250L-156 470Q-60 488 0 480Q70 488 156 470L160 250Q200 246 232 214L160 92L58 52Q0 150 -58 52Z" fill="#fff" stroke="${OL}" stroke-width="${SW}"/>
      <path d="M-156 250L-156 470Q-130 476 -104 478L-110 262Z" fill="${C.cs1}" opacity=".9"/>
      <path d="M-232 214Q-200 246 -160 250L-166 226Q-196 222 -220 196Z" fill="${C.b300}" stroke="${OL}" stroke-width="2.6"/>
      <path d="M232 214Q200 246 160 250L166 226Q196 222 220 196Z" fill="${C.b300}" stroke="${OL}" stroke-width="2.6"/>
      <path d="M-58 52L-150 92L-118 174L0 240L118 174L150 92L58 52Q0 150 -58 52Z" fill="${C.b300}" stroke="${OL}" stroke-width="${SW}"/>
      <path d="M-134 98L-108 160L0 222L108 160L134 98" fill="none" stroke="#fff" stroke-width="7"/>
      <path d="M-26 206Q-70 186 -84 214Q-88 240 -40 230L-8 220Z" fill="${C.pn}" stroke="${OL}" stroke-width="2.8"/>
      <path d="M26 206Q70 186 84 214Q88 240 40 230L8 220Z" fill="${C.pn}" stroke="${OL}" stroke-width="2.8"/>
      <path d="M-14 222L-40 310L-20 300L-6 316L0 232Z" fill="${C.pn}" stroke="${OL}" stroke-width="2.6"/>
      <path d="M14 222L40 300L22 296L10 312L2 232Z" fill="${C.pn}" stroke="${OL}" stroke-width="2.6"/>
      <ellipse cx="0" cy="220" rx="20" ry="17" fill="${C.pr}" stroke="${OL}" stroke-width="2.8"/>
    </g>`
  }
  /* handkerchief, pink with white dots and a scalloped edge */
  {
    const x = 1520, [y, a] = onLine(x)
    const dots = []
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2 === 0) dots.push(`<circle cx="${-88 + i * 44}" cy="${34 + j * 44}" r="8"/>`)
    defs += `<clipPath id="hk"><path d="M-120 0Q0 26 120 0L128 250Q0 236 -112 262Z"/></clipPath>`
    g += `<g transform="translate(${x} ${y}) rotate(${n(a + 6)})">
      <path d="M-120 0Q0 26 120 0L128 250Q0 236 -112 262Z" fill="${C.p300}" stroke="${OL}" stroke-width="${SW}"/>
      <g clip-path="url(#hk)" fill="#fff" opacity=".95" stroke="none">${dots.join('')}</g>
      <path d="M-112 262Q-96 276 -82 260Q-68 274 -54 256Q-40 270 -26 252Q-12 266 2 250Q16 262 30 248Q44 260 58 246Q72 258 86 246Q100 258 114 248Q124 254 128 250" fill="none" stroke="#fff" stroke-width="7"/>
    </g>`
  }
  /* the big sheet, filling with wind */
  {
    const xa = 1790, xb = 2440
    const [ya] = onLine(xa), [yb] = onLine(xb)
    const p = `M${xa} ${n(ya)}Q2110 ${n((ya + yb) / 2 + 20)} ${xb} ${n(yb)}L2460 880Q2380 930 2300 900Q2220 868 2140 912Q2040 960 1960 900Q1900 856 1880 800Q1900 600 1840 470Q1810 400 ${xa} ${n(ya)}Z`
    g += `<path d="${p}" fill="url(#sheet)" stroke="${OL}" stroke-width="${SW}"/>
      <path d="M1880 360Q1930 560 1900 790M2040 330Q2080 560 2060 860M2220 300Q2250 520 2230 820" fill="none" stroke="${C.cs2}" stroke-width="10" opacity=".7"/>
      <path d="${p}" fill="url(#shade)" stroke="none"/>`
  }
  /* pins */
  g += pin(130, C.pr) + pin(330, C.b400) + pin(500, C.b400) + pin(720, C.pr) + pin(860, '#fff') + pin(962, '#fff') + pin(1410, C.b400) + pin(1630, C.pr) + pin(1850, C.b400) + pin(2120, C.pr)
  /* a white Java sparrow on the line, facing left */
  {
    const x = 1345, [y, a] = onLine(x)
    g += `<g transform="translate(${x} ${n(y - 4)}) rotate(${n(a * .6)})">
      <path d="M58 -40Q118 -40 136 -10Q110 -12 96 -4Z" fill="${C.ink3}" opacity=".55" stroke="${OL}" stroke-width="2.6"/>
      <path d="M-34 -46C-34 -96 30 -104 56 -64C76 -36 70 -6 30 2C-12 8 -36 -12 -34 -46Z" fill="#fff" stroke="${OL}" stroke-width="3.2"/>
      <path d="M20 -58C46 -62 64 -40 60 -18C44 -30 30 -40 20 -58Z" fill="${C.line}"/>
      <path d="M-34 -62Q-62 -60 -66 -50Q-58 -40 -32 -42Z" fill="${C.pr}" stroke="${OL}" stroke-width="2.4"/>
      <circle cx="-14" cy="-62" r="9" fill="${C.pn}"/><circle cx="-14" cy="-62" r="5" fill="${C.ink}"/><circle cx="-12" cy="-64" r="1.6" fill="#fff"/>
      <ellipse cx="-8" cy="-40" rx="9" ry="6" fill="${C.pn}" opacity=".8"/>
      <path d="M4 0v12M18 0v12" stroke="${C.pr}" stroke-width="4"/>
    </g>`
  }
  g += `</g>`
  body += g
  for (const [x, y, s] of [[340, 120, 22], [520, 210, 10], [190, 300, 9], [1010, 160, 9]]) body += sparkle(x, y, s, '#fff', .9)
  return svg(defs, body, { grainAmount: .45, grainSeed: 13 })
}
