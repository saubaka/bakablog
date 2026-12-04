// 春樱：a cherry branch reaching across the top from the left, a smaller one from the right, petals on the wind, a
// soft far row of blossom low down; a long-tailed tit (シマエナガ), a round white bird, resting on the branch
import { W, H, C, rng, cloud, bank, sparkle, svg, n, id, mix, smooth, wobble, along, taper } from '../lib.mjs'

/* a five-petal blossom, each petal notched at the tip, white at the heart and pink toward the edge */
function blossom(x, y, s, a, { squash = 1, deep = false } = {}) {
  const petal = `M0 0C-15 -6 -21 -27 -11 -41Q-6 -45 0 -37Q6 -45 11 -41C21 -27 15 -6 0 0Z`
  let p = ''
  for (let k = 0; k < 5; k++) p += `<path d="${petal}" transform="rotate(${k * 72})"/>`
  let st = ''
  for (let k = 0; k < 9; k++) {
    const t = k / 9 * Math.PI * 2 + .3, l = 14 + (k % 3) * 3
    st += `<path d="M0 0L${n(Math.cos(t) * l)} ${n(Math.sin(t) * l)}"/><circle cx="${n(Math.cos(t) * l)}" cy="${n(Math.sin(t) * l)}" r="2.3" fill="${C.pr}" stroke="none"/>`
  }
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(a)}) scale(${n(s)} ${n(s * squash)})">
    <g fill="${deep ? C.pn : C.p300}" stroke="${C.pr}" stroke-width="${n(1.8 / s)}" stroke-linejoin="round">${p}</g>
    <g fill="#fff" opacity=".85" transform="scale(.62)">${p}</g>
    <circle r="7" fill="${C.pr}" opacity=".7"/>
    <g stroke="${C.pr}" stroke-width="${n(1.4 / s)}" stroke-linecap="round" fill="none">${st}</g></g>`
}
const bud = (x, y, s, a) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(a)}) scale(${n(s)})"><path d="M0 0C-12 -10 -12 -30 0 -38C12 -30 12 -10 0 0Z" fill="${C.pn}" stroke="${C.pr}" stroke-width="1.6"/><path d="M0 0C-8 -4 -10 -12 -8 -16L0 -8L8 -16C10 -12 8 -4 0 0Z" fill="${C.ink3}" opacity=".8"/></g>`
const petalDrift = (x, y, s, a, op = 1) => `<path d="M0 0C-10 -4 -13 -18 -7 -26Q-3 -28 0 -23Q3 -28 7 -26C13 -18 10 -4 0 0Z" transform="translate(${n(x)} ${n(y)}) rotate(${n(a)}) scale(${n(s)} ${n(s * .8)})" fill="${C.pn}" stroke="${C.pr}" stroke-width="1.4" opacity="${n(op)}"/>`

export default function () {
  const r = rng(606)
  let defs = '', body = ''
  const add = (o) => { defs += o.defs; body += o.body }
  defs += `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.b300}"/><stop offset=".42" stop-color="${C.b200}"/><stop offset=".72" stop-color="#F3F0F7"/><stop offset="1" stop-color="${C.p100}"/></linearGradient>
  <radialGradient id="sun" cx="1900" cy="40" r="900" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".3" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <filter id="far" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="16"/></filter>
  <filter id="mid" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>
  <linearGradient id="bark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(C.ink3, C.ink2, .2)}"/><stop offset="1" stop-color="${C.ink2}"/></linearGradient>
  ${wobble('wob', 3.2, .025, 41)}`
  body += `<rect width="${W}" height="${H}" fill="url(#sky)"/><rect width="${W}" height="${H}" fill="url(#sun)"/>`
  add(cloud({ x: 560, base: 760, w: 520, h: 140, seed: 71, tone: .5, sky: C.b200, blur: 2, fold: .4 }))
  add(cloud({ x: 1980, base: 820, w: 600, h: 160, seed: 72, tone: .5, sky: C.b200, blur: 2, fold: .4 }))

  /* far blossom trees low down: a soft bank of pale pink crowns */
  add(bank({ y: 1300, seed: 77, h: 230, step: 300, top: '#FDF7F9', under: C.p300, sky: C.p100, tone: .25, fold: .6, blur: 3 }))
  add(bank({ y: 1420, seed: 78, h: 200, step: 260, top: '#FFFAFB', under: C.p200, sky: C.p100, tone: .1, fold: .6, blur: 1.5 }))
  defs += `<linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.p50}" stop-opacity="0"/><stop offset=".5" stop-color="${C.p50}" stop-opacity=".6"/><stop offset="1" stop-color="${C.p100}" stop-opacity=".95"/></linearGradient>`
  body += `<rect y="1080" width="${W}" height="520" fill="url(#haze)"/>`

  /* petals far off, soft */
  let pf = ''
  for (let i = 0; i < 40; i++) pf += petalDrift(r.r(0, W), r.r(120, 1100), r.r(.5, .9), r.r(0, 360), .55)
  body += `<g filter="url(#mid)">${pf}</g>`

  /* branches */
  const main = [[-80, 330], [260, 380], [620, 356], [930, 440], [1210, 506], [1470, 488], [1700, 420]]
  const subs = [
    [[620, 356], [720, 270], [820, 190]], [[260, 380], [320, 470], [380, 560]], [[930, 440], [990, 540], [1030, 630]],
    [[1210, 506], [1250, 590], [1262, 680]], [[1470, 488], [1560, 540], [1620, 620]], [[1470, 488], [1540, 400], [1600, 330]],
  ]
  const right = [[2470, 220], [2260, 290], [2060, 356], [1910, 430], [1820, 500]]
  const rsubs = [[[2060, 356], [2090, 460], [2120, 550]], [[2260, 290], [2230, 200], [2250, 120]]]
  let br = `<g filter="url(#wob)" fill="url(#bark)" stroke="${C.ink2}" stroke-width="2.4" stroke-linejoin="round">`
  br += `<path d="${taper(main, 64, 6, 60, .06, 1)}"/>`
  subs.forEach((s, i) => { br += `<path d="${taper(s, 20 - i * 1.5, 4, 24, .05, i + 2)}"/>` })
  br += `<path d="${taper(right, 44, 6, 48, .06, 9)}"/>`
  rsubs.forEach((s, i) => { br += `<path d="${taper(s, 16, 4, 24, .05, i + 12)}"/>` })
  br += `</g>`
  /* a lighter streak along the top of the big branch */
  const hl = []
  for (let k = 0; k <= 30; k++) { const p = along(main, k / 30 * .8); hl.push([p[0], p[1] - (64 - 50 * Math.pow(k / 30 * .8, .8)) * .22]) }
  br += `<path d="${smooth(hl, false)}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".35"/>`
  body += br

  /* clusters of flowers along the branches */
  const spots = []
  const cl = (pts, ts) => ts.forEach((t) => spots.push(along(pts, t)))
  cl(main, [.1, .22, .36, .48, .6, .7, .8, .9, 1])
  subs.forEach((s) => cl(s, [.55, 1]))
  cl(right, [.15, .35, .55, .78, 1]); rsubs.forEach((s) => cl(s, [1]))
  let fl = ''
  spots.forEach(([x, y], i) => {
    const m = r.i(3, 6)
    for (let k = 0; k < m; k++) {
      const a = r.r(0, Math.PI * 2), d = r.r(10, 60)
      const fx = x + Math.cos(a) * d, fy = y + Math.sin(a) * d * .8 + 14
      if (r() < .18) fl += bud(fx, fy, r.r(.7, 1), r.r(-40, 40) + 180)
      else fl += blossom(fx, fy, r.r(.95, 1.45), r.r(0, 72), { squash: r() < .35 ? r.r(.62, .8) : 1, deep: r() < .3 })
    }
  })
  body += `<g filter="url(#wob)">${fl}</g>`

  /* the long-tailed tit on the main branch, round and white, facing left */
  {
    const [bx, by0] = along(main, .655), by = by0 - 50
    body += `<g transform="translate(${n(bx)} ${n(by)}) scale(1.2)" filter="url(#wob)" stroke="${C.ink3}" stroke-linejoin="round" stroke-linecap="round">
      <path d="M36 6C90 10 140 22 176 44C140 36 92 30 40 24Z" fill="${C.ink3}" stroke-width="2.4"/>
      <path d="M40 14C92 18 132 26 168 40" fill="none" stroke="#fff" stroke-width="3" opacity=".8"/>
      <ellipse cx="0" cy="0" rx="58" ry="52" fill="#fff" stroke-width="3.4"/>
      <path d="M20 -30C46 -26 58 -2 54 22C40 12 26 0 16 -12Z" fill="${C.line2}" stroke="none"/>
      <path d="M28 -16C44 -10 50 6 48 18" fill="none" stroke="${C.ink3}" stroke-width="2.6" opacity=".7"/>
      <circle cx="-26" cy="-12" r="5.4" fill="${C.ink}" stroke="none"/><circle cx="-4" cy="-14" r="5.4" fill="${C.ink}" stroke="none"/>
      <path d="M-18 -4L-12 1L-6 -4Z" fill="${C.ink2}" stroke="none"/>
      <ellipse cx="-36" cy="4" rx="9" ry="5.5" fill="${C.pn}" stroke="none"/><ellipse cx="8" cy="4" rx="9" ry="5.5" fill="${C.pn}" stroke="none"/>
      <path d="M-10 50v14M8 50v14" stroke="${C.ink2}" stroke-width="4"/>
    </g>`
  }

  /* petals on the wind, near and crisp */
  let pn = ''
  for (let i = 0; i < 46; i++) {
    let x = r.r(-20, W + 20), y = r.r(560, 1500)
    if (Math.abs(x - 1200) < 650 && y > 980 && y < 1360 && r() < .8) continue
    pn += petalDrift(x, y, r.r(.8, 1.4), r.r(0, 360), r.r(.8, 1))
  }
  body += `<g filter="url(#wob)">${pn}</g>`
  for (const [x, y, s] of [[1880, 90, 22], [2020, 210, 9], [1700, 120, 8], [560, 520, 8]]) body += sparkle(x, y, s, '#fff', .9)
  return svg(defs, body, { grainAmount: .45, grainSeed: 29 })
}
