// 热气球：hot-air balloons in pale stripes rising over a bank of cloud, near and far, some half behind clouds; in the
// basket of the big one in the middle a white cat looks over the rim
import { W, H, C, rng, cloud, bank, sparkle, svg, n, id, mix, smooth, wobble } from '../lib.mjs'

/* the right half of an envelope, from the crown down to the mouth, as points (R = its radius) */
function half(R, steps = 36) {
  const seg = [
    [[0, -R], [R * .56, -R], [R, -R * .56], [R, 0]],
    [[R, 0], [R, R * .48], [R * .42, R * .92], [R * .17, R * 1.24]],
  ]
  const pts = []
  for (const [a, b, c, d] of seg) for (let i = 0; i < steps / 2; i++) {
    const t = i / (steps / 2), u = 1 - t
    pts.push([u ** 3 * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t ** 3 * d[0], u ** 3 * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t ** 3 * d[1]])
  }
  pts.push([R * .17, R * 1.24])
  return pts
}
function balloon(x, y, R, cols, { gores = 8, depth = 0, cat = false, tilt = 0, seed = 1, bs = 1, band = true } = {}) {
  const k = id('bl'), P = half(R), OL = C.ink3, sw = Math.max(1.6, R * .014)
  const outline = 'M' + [...P, ...P.slice().reverse().map(([a, b]) => [-a, b])].map(([a, b]) => `${n(a)} ${n(b)}`).join('L') + 'Z'
  let g = ''
  for (let i = 0; i < gores; i++) {
    const f1 = -1 + 2 * i / gores, f2 = -1 + 2 * (i + 1) / gores
    /* a meridian bends with the sine of its place, so the stripes look round */
    const m = (f) => Math.sin(f * Math.PI / 2)
    const pts = [...P.map(([a, b]) => [a * m(f2), b]), ...P.slice().reverse().map(([a, b]) => [a * m(f1), b])]
    g += `<path d="M${pts.map(([a, b]) => `${n(a)} ${n(b)}`).join('L')}Z" fill="${cols[i % cols.length]}"/>`
  }
  /* a band of a third colour round the middle, like a ribbon */
  const defs = `<clipPath id="${k}c"><path d="${outline}"/></clipPath>
  <radialGradient id="${k}h" cx="${n(-R * .38)}" cy="${n(-R * .45)}" r="${n(R * 1.1)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".45" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <linearGradient id="${k}s" x1="${n(-R)}" y1="0" x2="${n(R)}" y2="0" gradientUnits="userSpaceOnUse"><stop offset=".45" stop-color="${C.cs3}" stop-opacity="0"/><stop offset="1" stop-color="${C.cs3}" stop-opacity=".55"/></linearGradient>`
  const a = 1 - depth * .45
  const by = R * (1.5 + (bs - 1) * .12), bw = R * .36 * bs, bh = R * .26 * bs
  let basket = `<g stroke="${OL}" stroke-width="${n(sw)}" stroke-linecap="round">
    <path d="M${n(-R * .17)} ${n(R * 1.24)}L${n(-bw / 2)} ${n(by)}M${n(R * .17)} ${n(R * 1.24)}L${n(bw / 2)} ${n(by)}M${n(-R * .06)} ${n(R * 1.24)}L${n(-bw * .18)} ${n(by)}M${n(R * .06)} ${n(R * 1.24)}L${n(bw * .18)} ${n(by)}" fill="none"/>
    <rect x="${n(-R * .19)}" y="${n(R * 1.2)}" width="${n(R * .38)}" height="${n(R * .07)}" rx="${n(R * .03)}" fill="${cols[1] || cols[0]}"/>`
  if (cat) {
    /* the cat over the rim: ears, a round head, eyes, cheeks, two paws on the edge */
    const s = R * .0034 * bs
    basket += `<g transform="translate(0 ${n(by + 2)}) scale(${n(s)})">
      <path d="M-46 -40L-40 -86L-14 -58Z" fill="#fff"/><path d="M46 -40L40 -86L14 -58Z" fill="#fff"/>
      <path d="M-40 -48L-37 -74L-22 -58Z" fill="${C.pn}" stroke="none"/><path d="M40 -48L37 -74L22 -58Z" fill="${C.pn}" stroke="none"/>
      <path d="M-52 4C-58 -40 -30 -66 0 -66C30 -66 58 -40 52 4Z" fill="#fff"/>
      <circle cx="-18" cy="-26" r="5.6" fill="${C.ink}" stroke="none"/><circle cx="18" cy="-26" r="5.6" fill="${C.ink}" stroke="none"/>
      <circle cx="-16" cy="-28" r="1.8" fill="#fff" stroke="none"/><circle cx="20" cy="-28" r="1.8" fill="#fff" stroke="none"/>
      <ellipse cx="-32" cy="-12" rx="8" ry="5" fill="${C.pn}" stroke="none"/><ellipse cx="32" cy="-12" rx="8" ry="5" fill="${C.pn}" stroke="none"/>
      <path d="M-4 -16Q0 -12 4 -16M0 -14Q-4 -8 -9 -10M0 -14Q4 -8 9 -10" fill="none" stroke-width="2.6"/>
    </g>`
  }
  basket += `<path d="M${n(-bw / 2)} ${n(by)}H${n(bw / 2)}L${n(bw * .42)} ${n(by + bh)}H${n(-bw * .42)}Z" fill="#F1E9EB"/>
    <path d="M${n(-bw * .47)} ${n(by + bh * .36)}H${n(bw * .47)}M${n(-bw * .44)} ${n(by + bh * .7)}H${n(bw * .44)}" fill="none" stroke-width="${n(sw * .7)}" opacity=".7"/>
    <rect x="${n(-bw / 2 - R * .02)}" y="${n(by - R * .03)}" width="${n(bw + R * .04)}" height="${n(R * .05)}" rx="${n(R * .025)}" fill="#F7F1F3"/>`
  if (cat) basket += `<g transform="translate(0 ${n(by + 2)}) scale(${n(R * .0034 * bs)})"><ellipse cx="-30" cy="-2" rx="14" ry="10" fill="#fff"/><ellipse cx="30" cy="-2" rx="14" ry="10" fill="#fff"/></g>`
  basket += `</g>`
  const body = `<g transform="translate(${n(x)} ${n(y)}) rotate(${tilt})" opacity="${n(a)}" filter="url(#wob)">
    ${basket}
    <g clip-path="url(#${k}c)">${g}${band ? `<path d="M${n(-R)} ${n(R * .46)}Q0 ${n(R * .56)} ${n(R)} ${n(R * .46)}V${n(R * .53)}Q0 ${n(R * .63)} ${n(-R)} ${n(R * .53)}Z" fill="#fff" opacity=".85"/>` : ''}<rect x="${n(-R)}" y="${n(-R)}" width="${n(R * 2)}" height="${n(R * 2.3)}" fill="url(#${k}s)"/><rect x="${n(-R)}" y="${n(-R)}" width="${n(R * 2)}" height="${n(R * 2.3)}" fill="url(#${k}h)"/></g>
    <path d="${outline}" fill="none" stroke="${OL}" stroke-width="${n(sw)}" stroke-linejoin="round"/>
    <path d="M${n(-R * .62)} ${n(-R * .42)}Q${n(-R * .5)} ${n(-R * .75)} ${n(-R * .2)} ${n(-R * .86)}" fill="none" stroke="#fff" stroke-width="${n(R * .05)}" stroke-linecap="round" opacity=".85"/>
  </g>`
  return { defs, body }
}

export default function () {
  let defs = '', body = ''
  const add = (o) => { defs += o.defs; body += o.body }
  defs += `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.b400}"/><stop offset=".4" stop-color="${C.b300}"/><stop offset=".7" stop-color="${C.b200}"/><stop offset="1" stop-color="${C.p100}"/></linearGradient>
  <radialGradient id="sun" cx="2100" cy="80" r="900" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".25" stop-color="#fff" stop-opacity=".4"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <filter id="b2"><feGaussianBlur stdDeviation="2"/></filter>
  ${wobble('wob', 3.2, .022, 71)}`
  body += `<rect width="${W}" height="${H}" fill="url(#sky)"/><rect width="${W}" height="${H}" fill="url(#sun)"/>`
  const B = C.b300, P = C.p300, Wt = '#fff'
  /* far ones, small and soft */
  body += `<g filter="url(#b2)">`
  add(balloon(180, 300, 50, [Wt, P, B], { depth: .8, tilt: -3 }))
  add(balloon(830, 250, 62, [B, Wt, P], { depth: .75, tilt: 2 }))
  add(balloon(1640, 760, 70, [P, Wt, B], { depth: .7, tilt: -2 }))
  add(balloon(2270, 640, 56, [Wt, B, P], { depth: .75, tilt: 3 }))
  body += `</g>`
  add(cloud({ x: 1700, base: 880, w: 640, h: 200, seed: 91, tone: .3, sky: C.b200, peak: .2 }))
  add(cloud({ x: 380, base: 560, w: 420, h: 120, seed: 92, tone: .45, sky: C.b300 }))
  /* the middle ones */
  add(balloon(460, 640, 130, [Wt, C.b200, C.pn], { depth: .25, tilt: -4, gores: 8 }))
  add(balloon(1930, 330, 150, [C.p200, Wt, C.b300], { depth: .2, tilt: 3, gores: 10 }))
  add(cloud({ x: 2050, base: 560, w: 560, h: 170, seed: 93, tone: .2, sky: C.b300, peak: -.3 }))
  /* the big one with the cat */
  add(balloon(1190, 440, 230, [Wt, C.b300, C.pn], { gores: 10, cat: true, tilt: -2, bs: 1.45 }))
  /* the bank below, for the name */
  add(bank({ y: 1260, seed: 94, h: 170, step: 300, tone: .35, sky: C.b200, under: C.cs1, fold: .6 }))
  defs += `<linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.p50}" stop-opacity="0"/><stop offset=".5" stop-color="${C.p50}" stop-opacity=".5"/><stop offset="1" stop-color="${C.p100}" stop-opacity=".9"/></linearGradient>`
  body += `<rect y="1100" width="${W}" height="500" fill="url(#haze)"/>`
  for (const [x, y, s] of [[2100, 90, 26], [1990, 210, 10], [1460, 200, 10], [700, 420, 8], [1020, 120, 9]]) body += sparkle(x, y, s, '#fff', .9)
  return svg(defs, body, { grainAmount: .45, grainSeed: 53 })
}
