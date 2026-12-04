// 泡泡：soap bubbles drifting up through a pale sky; the three in the middle sit like the logo (a big one with a
// highlight, a middle one up to the right, a small one below it)
import { W, H, C, rng, cloud, sparkle, svg, n, id, mix, cat, wobble } from '../lib.mjs'

/* a soap bubble: nearly clear, a brighter rim, a pink and a blue sheen on opposite sides, a curved window of light
   up on the left and a small glint down on the right */
function bubble(x, y, r, { tilt = 0, depth = 0, seed = 1 } = {}) {
  const k = id('bb'), rr = rng(seed)
  const a = 1 - depth * .55
  const sw = Math.max(1.6, r * .014)
  const hl = (a0, a1, rad, wdt, op) => {
    const p0 = [x + Math.cos(a0) * rad, y + Math.sin(a0) * rad], p1 = [x + Math.cos(a1) * rad, y + Math.sin(a1) * rad]
    return `<path d="M${n(p0[0])} ${n(p0[1])}A${n(rad)} ${n(rad)} 0 0 1 ${n(p1[0])} ${n(p1[1])}" fill="none" stroke="#fff" stroke-width="${n(wdt)}" stroke-linecap="round" opacity="${op}"/>`
  }
  const t = tilt + rr.r(-.15, .15), h0 = rr.r(-.08, .08), hl1 = rr.r(.24, .34)
  const defs = `<radialGradient id="${k}f" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity="${.05 * a}"/><stop offset=".72" stop-color="#fff" stop-opacity="${.12 * a}"/><stop offset=".92" stop-color="#fff" stop-opacity="${.42 * a}"/><stop offset="1" stop-color="#fff" stop-opacity="${.7 * a}"/></radialGradient>
  <linearGradient id="${k}s" x1="${n(.15 + t * .2)}" y1=".95" x2="${n(.85 - t * .2)}" y2=".05"><stop offset="0" stop-color="${C.pn}" stop-opacity="${.95 * a}"/><stop offset=".38" stop-color="${C.p200}" stop-opacity="0"/><stop offset=".62" stop-color="${C.b300}" stop-opacity="0"/><stop offset="1" stop-color="${C.b400}" stop-opacity="${.9 * a}"/></linearGradient>
  <filter id="${k}b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${n(Math.max(.8, r * .018))}"/></filter>
  <filter id="${k}w" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${n(r * .05)}"/></filter>
  <clipPath id="${k}c"><circle cx="${n(x)}" cy="${n(y)}" r="${n(r * .97)}"/></clipPath>`
  const body = `<g>
    <circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="url(#${k}f)"/>
    <circle cx="${n(x)}" cy="${n(y)}" r="${n(r * .9)}" fill="none" stroke="url(#${k}s)" stroke-width="${n(r * .13)}" filter="url(#${k}b)"/>
    <circle cx="${n(x)}" cy="${n(y)}" r="${n(r - sw / 2)}" fill="none" stroke="${C.b500}" stroke-width="${n(sw)}" opacity="${n(.42 * a)}"/>
    ${r > 90 ? `<g clip-path="url(#${k}c)" filter="url(#${k}w)" opacity="${n(.3 * a)}">${[0, 1].map((j) => `<ellipse cx="${n(x + rr.r(-.2, .2) * r)}" cy="${n(y + rr.r(.1, .45) * r)}" rx="${n(r * rr.r(.7, 1.05))}" ry="${n(r * rr.r(.25, .45))}" transform="rotate(${n(rr.r(-25, 25))} ${n(x)} ${n(y)})" fill="none" stroke="${j % 2 ? C.b300 : C.pn}" stroke-width="${n(r * rr.r(.03, .06))}"/>`).join('')}</g>` : ''}
    ${hl(Math.PI * (1.06 + h0), Math.PI * (1.06 + h0 + hl1), r * .74, r * .085, n(.95 * a))}
    ${r > 60 ? hl(Math.PI * (1.12 + h0 + hl1), Math.PI * (1.18 + h0 + hl1), r * .74, r * .085, n(.95 * a)) : ''}
    ${hl(Math.PI * .1, Math.PI * .3, r * .8, r * .05, n(.7 * a))}
  </g>`
  return { defs, body }
}

export default function () {
  const r = rng(202)
  let defs = '', body = ''
  const add = (o) => { defs += o.defs; body += o.body }
  defs += `<linearGradient id="sky" x1="0" y1="0" x2=".25" y2="1">
    <stop offset="0" stop-color="${C.b300}"/><stop offset=".42" stop-color="${C.b200}"/><stop offset=".78" stop-color="#F1F2F9"/><stop offset="1" stop-color="${C.p100}"/></linearGradient>
  <radialGradient id="glow" cx="420" cy="-60" r="1100" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".4" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <radialGradient id="pinkglow" cx="2050" cy="1500" r="900" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.p200}" stop-opacity=".9"/><stop offset="1" stop-color="${C.p200}" stop-opacity="0"/></radialGradient>
  <linearGradient id="ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="44"/></filter>
  ${wobble('wob', 4, .03, 11)}`
  body += `<rect width="${W}" height="${H}" fill="url(#sky)"/><rect width="${W}" height="${H}" fill="url(#pinkglow)"/><rect width="${W}" height="${H}" fill="url(#glow)"/>`
  /* slanting light from the upper left */
  body += `<g filter="url(#soft)" opacity=".5">`
  for (const [x0, wd, len] of [[260, 120, 1500], [560, 70, 1300], [760, 160, 1700], [1180, 60, 1100]]) {
    body += `<path d="M${x0} -80l${wd} 0l${n(len * .42)} ${len}l-${wd * 2.2} 0Z" fill="url(#ray)"/>`
  }
  body += `</g>`
  /* far, soft clouds low down */
  add(cloud({ x: 380, base: 1330, w: 820, h: 210, seed: 4, tone: .55, sky: C.b100, under: C.cs1, blur: 6, fold: .4 }))
  add(cloud({ x: 2120, base: 1250, w: 700, h: 170, seed: 8, tone: .6, sky: C.b100, under: C.cs1, blur: 6, fold: .4 }))
  add(cloud({ x: 1240, base: 1420, w: 980, h: 200, seed: 15, tone: .5, sky: C.p100, under: '#ECEEF5', blur: 8, fold: .3, warm: .5 }))
  defs += `<linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.p50}" stop-opacity="0"/><stop offset="1" stop-color="${C.p50}" stop-opacity=".8"/></linearGradient>`
  body += `<rect y="1180" width="${W}" height="420" fill="url(#haze)"/>`

  /* far bubbles: small, faint, a little blurred */
  defs += `<filter id="far" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2"/></filter>`
  body += `<g filter="url(#far)">`
  for (const [x, y, s] of [[150, 260, 38], [820, 180, 26], [1690, 120, 30], [2310, 470, 44], [990, 980, 30], [1950, 1080, 26], [330, 1040, 34], [2140, 820, 22], [1120, 120, 18], [610, 600, 20]]) {
    const b = bubble(x, y, s, { depth: .8, seed: x }); defs += b.defs; body += b.body
  }
  body += `</g>`
  /* the middle three, like the logo */
  for (const [x, y, s, t] of [[1170, 560, 300, 0], [1490, 270, 112, .2], [1480, 790, 40, -.2]]) {
    const b = bubble(x, y, s, { tilt: t, seed: s }); defs += b.defs; body += b.body
  }
  /* the rest, drifting up on both sides */
  for (const [x, y, s, d] of [[470, 440, 170, .15], [700, 860, 86, .25], [250, 760, 58, .35], [1960, 620, 196, .1], [2230, 300, 74, .3], [1800, 1010, 56, .3], [2300, 1000, 36, .4], [880, 300, 46, .3], [1700, 520, 28, .4], [560, 1110, 26, .45], [1340, 1000, 22, .5]]) {
    const b = bubble(x, y, s, { depth: d, seed: x + y }); defs += b.defs; body += b.body
  }
  /* a white cat on the cloud down on the right, looking up at them */
  add(cloud({ x: 2185, base: 1388, w: 420, h: 120, seed: 31, tone: .12, sky: C.p100, under: '#E6EBF3', warm: .4, fold: .5 }))
  add(cat(2170, 1352, .78, { look: -4 }))
  /* one just popped: a ring of droplets where it was */
  const [px, py] = [1800, 330]
  for (let k = 0; k < 9; k++) {
    const a = k / 9 * Math.PI * 2 + .3, d = 46 + (k % 3) * 9
    body += `<circle cx="${n(px + Math.cos(a) * d)}" cy="${n(py + Math.sin(a) * d)}" r="${k % 2 ? 4 : 6}" fill="#fff" opacity=".85"/>`
  }
  body += sparkle(px, py, 16, '#fff', .9)
  for (const [x, y, s] of [[1010, 330, 12], [1385, 455, 9], [640, 300, 10], [2050, 420, 8], [1560, 640, 7]]) body += sparkle(x, y, s, '#fff', .95)
  return svg(defs, body, { grainAmount: .45, grainSeed: 9 })
}
