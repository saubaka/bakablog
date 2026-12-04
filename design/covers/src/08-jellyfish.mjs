// 水母：under a bright surface, light falling in long soft rays; moon jellies drifting (a clear bell, four pink rings,
// frilled arms, long fine threads), the big one in the middle, others nearer and further; a little line of fish and
// bubbles going up
import { W, H, C, rng, svg, n, id, mix, smooth, wobble, taper, sparkle } from '../lib.mjs'

function jelly(x, y, w, { depth = 0, tint = C.p200, seed = 1, sway = 1, rings = true } = {}) {
  const r = rng(seed), k = id('jf')
  const h = w * .5, a = 1 - depth * .5
  /* the bell: a dome with a softly scalloped rim */
  let d = `M${n(x - w / 2)} ${n(y)}C${n(x - w / 2)} ${n(y - h * 1.32)} ${n(x + w / 2)} ${n(y - h * 1.32)} ${n(x + w / 2)} ${n(y)}`
  const sc = 9
  for (let i = sc; i > 0; i--) {
    const x0 = x + w / 2 - (sc - i + 1) * w / sc, xm = x0 + w / sc / 2
    d += `Q${n(xm)} ${n(y + w * .045)} ${n(x0)} ${n(y)}`
  }
  d += 'Z'
  let defs = `<radialGradient id="${k}g" cx=".5" cy=".18" r=".75"><stop offset="0" stop-color="#fff" stop-opacity="${n(.9 * a)}"/><stop offset=".45" stop-color="${tint}" stop-opacity="${n(.55 * a)}"/><stop offset="1" stop-color="${tint}" stop-opacity="${n(.3 * a)}"/></radialGradient>`
  let g = ''
  /* threads from the rim, drifting with the water */
  let th = ''
  for (let i = 0; i <= 16; i++) {
    const tx = x - w / 2 * .96 + i * w * .96 / 16, len = w * r.r(1.1, 1.9)
    const pts = []
    for (let s = 0; s <= 6; s++) { const t = s / 6; pts.push([tx + Math.sin(t * 3.2 + i * .7) * w * .05 * t + sway * t * t * w * .22, y + w * .02 + t * len]) }
    th += `<path d="${smooth(pts, false)}"/>`
  }
  g += `<g fill="none" stroke="#fff" stroke-width="${n(Math.max(1.4, w * .006))}" stroke-linecap="round" opacity="${n(.75 * a)}">${th}</g>`
  /* four frilled arms */
  let arms = ''
  for (let i = 0; i < 4; i++) {
    const ox = x + (i - 1.5) * w * .07, len = w * r.r(.75, 1.05), pts = []
    for (let s = 0; s <= 8; s++) { const t = s / 8; pts.push([ox + Math.sin(t * 5 + i) * w * .045 + sway * t * t * w * .16, y - w * .02 + t * len]) }
    arms += `<path d="${taper(pts, w * .085, w * .02, 40, .35, seed + i)}"/>`
  }
  g += `<g fill="${tint}" fill-opacity="${n(.5 * a)}" stroke="#fff" stroke-opacity="${n(.85 * a)}" stroke-width="${n(Math.max(1.2, w * .005))}">${arms}</g>`
  /* the bell over them, the four rings inside it, a shine on top */
  g += `<path d="${d}" fill="url(#${k}g)" stroke="#fff" stroke-width="${n(Math.max(1.6, w * .01))}" stroke-opacity="${n(.95 * a)}"/>`
  if (rings) {
    for (const [dx, dy, s] of [[-.17, -.2, 1], [.17, -.2, 1], [-.07, -.38, .82], [.07, -.38, .82]]) {
      g += `<ellipse cx="${n(x + dx * w)}" cy="${n(y + dy * h * 1.3)}" rx="${n(w * .075 * s)}" ry="${n(w * .05 * s)}" fill="none" stroke="${C.pn}" stroke-width="${n(w * .022 * s)}" opacity="${n(.9 * a)}"/>`
    }
  }
  g += `<path d="M${n(x - w * .3)} ${n(y - h * .7)}Q${n(x - w * .12)} ${n(y - h * .98)} ${n(x + w * .06)} ${n(y - h * .97)}" fill="none" stroke="#fff" stroke-width="${n(w * .03)}" stroke-linecap="round" opacity="${n(.85 * a)}"/>`
  g += `<path d="M${n(x - w * .46)} ${n(y - h * .05)}Q${n(x)} ${n(y + w * .03)} ${n(x + w * .46)} ${n(y - h * .05)}" fill="none" stroke="${tint}" stroke-width="${n(w * .02)}" opacity="${n(.7 * a)}"/>`
  return { defs, body: g }
}

export default function () {
  const r = rng(808)
  let defs = '', body = ''
  const add = (o) => { defs += o.defs; body += o.body }
  defs += `<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.b100}"/><stop offset=".22" stop-color="${C.b200}"/><stop offset=".62" stop-color="${C.b300}"/><stop offset="1" stop-color="${mix(C.b300, C.b400, .55)}"/></linearGradient>
  <radialGradient id="pinkdeep" cx="1900" cy="1500" r="1100" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.p300}" stop-opacity=".55"/><stop offset="1" stop-color="${C.p300}" stop-opacity="0"/></radialGradient>
  <linearGradient id="ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".7" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <filter id="r30" x="-30%" y="-10%" width="160%" height="120%"><feGaussianBlur stdDeviation="30"/></filter>
  <filter id="b2"><feGaussianBlur stdDeviation="2"/></filter><filter id="b5" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
  <filter id="caus" x="0" y="0" width="100%" height="100%"><feTurbulence type="turbulence" baseFrequency=".006 .018" numOctaves="2" seed="4" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -9 3.2"/><feGaussianBlur stdDeviation="1.4"/></filter>
  <linearGradient id="causfade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <mask id="causm"><rect width="${W}" height="420" fill="url(#causfade)"/></mask>
  ${wobble('wob', 3, .02, 61)}`
  body += `<rect width="${W}" height="${H}" fill="url(#sea)"/><rect width="${W}" height="${H}" fill="url(#pinkdeep)"/>`
  /* the bright, rippled surface far above */
  body += `<g mask="url(#causm)" opacity=".32"><rect width="${W}" height="420" filter="url(#caus)"/></g>`
  /* long rays of light */
  body += `<g filter="url(#r30)" opacity=".75">`
  for (const [x0, wd, sk] of [[180, 140, 380], [560, 90, 330], [880, 200, 300], [1320, 120, 260], [1640, 220, 220], [2060, 110, 180]]) {
    body += `<path d="M${x0} -60h${wd}l${sk + wd * .8} 1500h-${wd * 2.6}Z" fill="url(#ray)"/>`
  }
  body += `</g>`
  /* far jellies, small and soft */
  body += `<g filter="url(#b5)">`
  for (const [x, y, w, t] of [[820, 230, 120, C.p200], [1720, 760, 130, C.b100], [2260, 980, 100, C.p200], [300, 1060, 110, C.b100], [1540, 180, 90, C.p200]]) add(jelly(x, y, w, { depth: .8, tint: t, seed: x, sway: .6 }))
  body += `</g>`
  /* middle */
  body += `<g filter="url(#b2)">`
  add(jelly(470, 620, 250, { depth: .35, tint: C.b100, seed: 3, sway: .8 }))
  add(jelly(1960, 360, 300, { depth: .25, tint: C.p200, seed: 4, sway: .9 }))
  body += `</g>`
  /* the big one */
  add(jelly(1200, 500, 440, { depth: 0, tint: C.p200, seed: 7, sway: .7 }))

  /* a little line of fish, white with blue fins, going right */
  const fish = (x, y, s) => `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s)})" stroke="${C.ink3}" stroke-width="2.4" stroke-linejoin="round" filter="url(#wob)">
    <path d="M-44 0Q-56 -18 -66 -20Q-62 0 -66 20Q-56 18 -44 0Z" fill="${C.b300}"/>
    <path d="M-48 0C-36 -26 20 -30 40 -6Q46 0 40 6C20 30 -36 26 -48 0Z" fill="#fff"/>
    <path d="M-6 -22Q4 -36 14 -22Z" fill="${C.b300}"/><path d="M-4 6Q6 18 0 22" fill="none" stroke="${C.b400}"/>
    <circle cx="24" cy="-4" r="4.2" fill="${C.ink}" stroke="none"/><circle cx="25.4" cy="-5.4" r="1.3" fill="#fff" stroke="none"/>
    <ellipse cx="16" cy="6" rx="6" ry="3.6" fill="${C.pn}" stroke="none"/></g>`
  body += fish(1000, 760, 1) + fish(900, 712, .85) + fish(840, 770, .72)
  /* bubbles going up */
  let bb = ''
  for (let i = 0; i < 60; i++) {
    const x = r() < .5 ? r.r(1380, 1560) : r.r(0, W), y = r.r(60, 1450), s = r.r(4, 16)
    if (Math.abs(x - 1200) < 620 && y > 980 && y < 1380) continue
    bb += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(s)}" fill="#fff" fill-opacity=".18" stroke="#fff" stroke-width="${n(Math.max(1.6, s * .18))}" opacity=".85"/>`
    if (s > 9) bb += `<path d="M${n(x - s * .5)} ${n(y - s * .1)}A${n(s * .55)} ${n(s * .55)} 0 0 1 ${n(x - s * .1)} ${n(y - s * .5)}" fill="none" stroke="#fff" stroke-width="${n(s * .18)}" stroke-linecap="round"/>`
  }
  body += bb
  /* sand far below, pale, with a soft light on it */
  body += `<path d="M-20 1500Q400 1440 900 1470Q1400 1500 1900 1452Q2200 1430 2420 1460V1620H-20Z" fill="${C.p100}" opacity=".7" filter="url(#b2)"/>`
  for (const [x, y, s] of [[1050, 300, 12], [1380, 260, 9], [700, 520, 8], [2000, 200, 9]]) body += sparkle(x, y, s, '#fff', .9)
  return svg(defs, body, { grainAmount: .4, grainSeed: 43 })
}
