// 海边：a calm sea under a tall summer cloud, a small sail on the horizon, two gulls, a lighthouse on a rock far to
// the left, light glittering on the water to the right, and a white seal pup peeking out of the sea
import { W, H, C, rng, cloud, bank, sparkle, svg, n, id, mix, smooth, wobble } from '../lib.mjs'

export default function () {
  const r = rng(505)
  let defs = '', body = ''
  const add = (o) => { defs += o.defs; body += o.body }
  const OL = C.ink3, HZ = 900
  defs += `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="${HZ}" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="${C.b400}"/><stop offset=".45" stop-color="${C.b300}"/><stop offset=".82" stop-color="${C.b200}"/><stop offset="1" stop-color="#F3EEF5"/></linearGradient>
  <linearGradient id="sea" x1="0" y1="${HZ}" x2="0" y2="${H}" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="${mix(C.b400, C.b300, .3)}"/><stop offset=".12" stop-color="${C.b300}"/><stop offset=".5" stop-color="${C.b200}"/><stop offset="1" stop-color="${C.b100}"/></linearGradient>
  <radialGradient id="sun" cx="2060" cy="200" r="760" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".2" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <radialGradient id="glit" cx="2060" cy="${HZ + 40}" r="520" gradientTransform="translate(2060 ${HZ + 40}) scale(.55 1.6) translate(-2060 -${HZ + 40})" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <linearGradient id="sand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F8EFF1"/><stop offset="1" stop-color="#F4E8EC"/></linearGradient>
  ${wobble('wob', 3.6, .022, 31)}`
  body += `<rect width="${W}" height="${HZ + 2}" fill="url(#sky)"/><rect width="${W}" height="${HZ}" fill="url(#sun)"/>`
  /* clouds: a tall one on the right, low ones on the horizon, a few small high ones */
  add(cloud({ x: 1250, base: 260, w: 300, h: 76, seed: 51, tone: .6, sky: C.b400, blur: 1.4 }))
  add(cloud({ x: 560, base: 360, w: 240, h: 62, seed: 52, tone: .62, sky: C.b300, blur: 1.4 }))
  add(cloud({ x: 1860, base: HZ + 4, w: 860, h: 360, seed: 53, tone: .1, sky: C.b300, peak: -.2, tower: 3, lean: -.3, warm: .4 }))
  add(cloud({ x: 380, base: HZ + 4, w: 700, h: 180, seed: 54, tone: .3, sky: C.b200, peak: .3, warm: .4 }))
  add(bank({ y: HZ + 4, seed: 55, from: 700, to: 1500, h: 90, step: 220, tone: .45, sky: C.b200, under: C.cs1, warm: .5, fold: .4 }))

  /* the sea */
  body += `<rect y="${HZ}" width="${W}" height="${H - HZ}" fill="url(#sea)"/>`
  body += `<rect x="0" y="${HZ}" width="${W}" height="3" fill="#fff" opacity=".7"/>`
  body += `<rect x="1500" y="${HZ}" width="900" height="${H - HZ}" fill="url(#glit)"/>`
  /* glints on the water: short strokes, thicker and further apart toward us; denser under the sun */
  let gl = ''
  for (let i = 0; i < 260; i++) {
    const t = Math.pow(r(), 1.6), y = HZ + 14 + t * (H - HZ - 60)
    const sun = r() < .45
    const x = sun ? 2060 + (r() - .5) * (200 + t * 700) : r.r(-50, W + 50)
    const l = 10 + t * 70 * r.r(.5, 1.2), th = 2 + t * 4
    const op = sun ? r.r(.6, .95) : r.r(.25, .55)
    if (!sun && Math.abs(x - 1200) < 700 && y > 1000 && y < 1380) continue
    gl += `<rect x="${n(x - l / 2)}" y="${n(y)}" width="${n(l)}" height="${n(th)}" rx="${n(th / 2)}" fill="#fff" opacity="${n(op)}"/>`
  }
  body += gl
  /* soft swells, a few long curved lines */
  body += `<g fill="none" stroke="#fff" stroke-linecap="round" opacity=".55" filter="url(#wob)">
    <path d="M80 1010q60 -14 120 0t120 0" stroke-width="4"/><path d="M1820 1060q70 -16 140 0t140 0" stroke-width="4.5"/>
    <path d="M200 1240q90 -20 180 0t180 0" stroke-width="5.5"/><path d="M1900 1300q90 -20 180 0t180 0" stroke-width="5.5"/>
    <path d="M520 1120q60 -12 120 0" stroke-width="4"/><path d="M1680 1180q70 -14 140 0" stroke-width="4"/></g>`

  /* the lighthouse on its rock, far left */
  body += `<g filter="url(#wob)" stroke-linejoin="round" stroke="${OL}" stroke-width="2.6">
    <path d="M200 ${HZ + 6}Q220 ${HZ - 40} 270 ${HZ - 52}Q330 ${HZ - 66} 370 ${HZ - 40}Q420 ${HZ - 20} 450 ${HZ + 6}Z" fill="${mix(C.b300, C.ink3, .25)}"/>
    <path d="M298 ${HZ - 58}L310 ${HZ - 210}H350L362 ${HZ - 58}Z" fill="#fff"/>
    <path d="M305 ${HZ - 150}H355L357 ${HZ - 120}H303Z" fill="${C.b400}"/><path d="M301 ${HZ - 96}H359L361 ${HZ - 70}H299Z" fill="${C.b400}"/>
    <rect x="312" y="${HZ - 238}" width="36" height="28" fill="${C.b50}"/>
    <path d="M304 ${HZ - 238}L330 ${HZ - 270}L356 ${HZ - 238}Z" fill="${C.pr}"/>
    <path d="M300 ${HZ - 210}H360" stroke-width="3.2"/>
  </g>`
  /* the sail */
  body += `<g filter="url(#wob)" stroke="${OL}" stroke-width="2.6" stroke-linejoin="round">
    <path d="M940 ${HZ - 6}H1030L1018 ${HZ + 8}H952Z" fill="#fff"/>
    <path d="M984 ${HZ - 8}V${HZ - 110}" stroke-width="3"/>
    <path d="M988 ${HZ - 106}Q1030 ${HZ - 60} 1028 ${HZ - 14}H988Z" fill="${C.p200}"/>
    <path d="M980 ${HZ - 96}Q952 ${HZ - 52} 948 ${HZ - 16}H980Z" fill="#fff"/>
  </g>
  <path d="M930 ${HZ + 14}q30 -6 60 0t60 0" stroke="#fff" stroke-width="3" fill="none" opacity=".8"/>`
  /* gulls */
  body += `<g fill="none" stroke="${C.ink2}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" opacity=".6" filter="url(#wob)">
    <path d="M1130 520q22 -24 44 -4q20 -22 46 0"/><path d="M1240 452q16 -17 32 -3q15 -16 33 0"/><path d="M700 600q12 -12 24 -2q11 -12 24 0"/></g>`

  /* the seal pup, peeking out: white, round, two dark eyes, pink cheeks, a few whiskers, rings in the water */
  {
    const x = 1320, y = 980
    body += `<g fill="none" stroke="#fff" stroke-linecap="round" opacity=".9">
      <ellipse cx="${x}" cy="${y + 34}" rx="118" ry="16" stroke-width="5"/><ellipse cx="${x}" cy="${y + 40}" rx="170" ry="24" stroke-width="3.5" opacity=".6"/></g>
    <g filter="url(#wob)" stroke="${OL}" stroke-linejoin="round">
      <path d="M${x - 70} ${y + 34}C${x - 82} ${y - 40} ${x - 50} ${y - 96} ${x} ${y - 98}C${x + 52} ${y - 98} ${x + 82} ${y - 40} ${x + 72} ${y + 34}Z" fill="#fff" stroke-width="3.6"/>
      <path d="M${x - 70} ${y + 34}Q${x} ${y + 44} ${x + 72} ${y + 34}" fill="${C.b200}" stroke="none"/>
      <circle cx="${x - 24}" cy="${y - 44}" r="8.5" fill="${C.ink}" stroke="none"/><circle cx="${x + 26}" cy="${y - 44}" r="8.5" fill="${C.ink}" stroke="none"/>
      <circle cx="${x - 21}" cy="${y - 47}" r="2.6" fill="#fff" stroke="none"/><circle cx="${x + 29}" cy="${y - 47}" r="2.6" fill="#fff" stroke="none"/>
      <ellipse cx="${x - 44}" cy="${y - 22}" rx="12" ry="7" fill="${C.pn}" stroke="none"/><ellipse cx="${x + 46}" cy="${y - 22}" rx="12" ry="7" fill="${C.pn}" stroke="none"/>
      <path d="M${x - 6} ${y - 30}Q${x + 1} ${y - 25} ${x + 8} ${y - 30}" fill="${C.ink2}" stroke-width="2.4"/>
      <path d="M${x} ${y - 26}Q${x - 6} ${y - 16} ${x - 14} ${y - 18}M${x} ${y - 26}Q${x + 6} ${y - 16} ${x + 14} ${y - 18}" fill="none" stroke-width="2.6"/>
      <path d="M${x - 22} ${y - 24}l-30 -4M${x - 22} ${y - 18}l-28 6M${x + 22} ${y - 24}l30 -4M${x + 22} ${y - 18}l28 6" fill="none" stroke-width="2" opacity=".6"/>
    </g>`
  }

  /* a strip of sand at the very bottom, a lace of foam, a small shell and a starfish */
  body += `<path d="M-20 1500Q300 1468 640 1490Q1000 1514 1360 1486Q1760 1458 2100 1484Q2300 1498 2420 1480V1620H-20Z" fill="url(#sand)"/>
  <path d="M-20 1500Q300 1468 640 1490Q1000 1514 1360 1486Q1760 1458 2100 1484Q2300 1498 2420 1480" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" opacity=".95" filter="url(#wob)"/>
  <g filter="url(#wob)" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round">
    <path d="M300 1560l12 -26l14 24l28 2l-22 16l8 26l-26 -14l-24 14l8 -26l-22 -16Z" fill="${C.pn}"/>
    <path d="M2080 1580C2060 1546 2080 1520 2110 1518C2140 1520 2160 1546 2140 1580Z" fill="#fff"/><path d="M2110 1520V1578M2094 1528L2100 1578M2126 1528L2120 1578" fill="none" stroke-width="1.8" opacity=".7"/>
  </g>`
  for (const [x, y, s] of [[2060, 200, 30], [1960, 330, 10], [2160, 300, 8], [1060, 380, 9], [1520, 600, 8]]) body += sparkle(x, y, s, '#fff', .9)
  return svg(defs, body, { grainAmount: .45, grainSeed: 23 })
}
