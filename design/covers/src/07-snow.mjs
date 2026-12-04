// 雪日：soft snow falling on rolling hills; a small house with a round window and a curl of smoke on the far crest
// between two snowy firs, a snowman with a blue scarf on the left, a pair of snow rabbits on the right, a line of
// little footprints between them, the near snow smooth for the name
import { W, H, C, rng, cloud, sparkle, svg, n, id, mix, smooth, wobble } from '../lib.mjs'

const fir = (x, y, s, col = mix(C.b300, C.ink3, .22)) => {
  let g = `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s)})" stroke="${C.ink3}" stroke-width="${n(2.4 / s)}" stroke-linejoin="round">`
  g += `<rect x="-8" y="-8" width="16" height="26" fill="${mix(C.ink3, C.w, .35)}"/>`
  for (const [w, h, yy] of [[92, 80, -6], [74, 72, -62], [54, 64, -112], [34, 56, -156]]) {
    g += `<path d="M${-w} ${yy}Q0 ${yy - 22} ${w} ${yy}L0 ${yy - h - 30}Z" fill="${col}"/>`
    g += `<path d="M${-w * .92} ${yy - 4}Q${-w * .5} ${yy - 24} 0 ${yy - 18}Q${w * .5} ${yy - 26} ${w * .92} ${yy - 4}Q${w * .6} ${yy - 40} 0 ${yy - h - 26}Q${-w * .5} ${yy - 46} ${-w * .92} ${yy - 4}Z" fill="#fff" stroke="none" opacity=".92"/>`
  }
  return g + `</g>`
}

export default function () {
  const r = rng(707)
  let defs = '', body = ''
  const add = (o) => { defs += o.defs; body += o.body }
  const OL = C.ink3
  defs += `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CFDDEC"/><stop offset=".35" stop-color="${C.b200}"/><stop offset=".62" stop-color="${C.b100}"/><stop offset="1" stop-color="${C.p100}"/></linearGradient>
  <radialGradient id="glow" cx="1200" cy="760" r="900" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <linearGradient id="hill1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F4F7FB"/><stop offset="1" stop-color="${C.b100}"/></linearGradient>
  <linearGradient id="hill2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#F2F5FA"/></linearGradient>
  <linearGradient id="hill3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#FCFBFD"/><stop offset="1" stop-color="${C.p50}"/></linearGradient>
  <radialGradient id="win" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="${C.p200}"/><stop offset="1" stop-color="${C.pn}"/></radialGradient>
  <filter id="b1"><feGaussianBlur stdDeviation="1.2"/></filter><filter id="b4"><feGaussianBlur stdDeviation="4"/></filter><filter id="b9"><feGaussianBlur stdDeviation="9"/></filter>
  ${wobble('wob', 3.4, .022, 51)}`
  body += `<rect width="${W}" height="${H}" fill="url(#sky)"/><rect width="${W}" height="${H}" fill="url(#glow)"/>`
  /* far flakes, tiny and soft */
  let f0 = ''
  for (let i = 0; i < 140; i++) f0 += `<circle cx="${n(r.r(0, W))}" cy="${n(r.r(0, 1000))}" r="${n(r.r(2, 4.5))}" fill="#fff" opacity="${n(r.r(.5, .9))}"/>`
  body += `<g filter="url(#b1)">${f0}</g>`
  /* far ridge, pale blue, a few tiny firs on it */
  body += `<path d="M-20 760Q300 640 620 700Q900 750 1200 660Q1500 580 1800 650Q2100 720 2420 640V1000H-20Z" fill="${C.b200}" opacity=".9"/>`
  for (const [x, y, s] of [[260, 700, .32], [330, 694, .26], [1980, 676, .3], [2060, 690, .24], [2250, 670, .28]]) body += `<g opacity=".55">${fir(x, y, s, C.b300)}</g>`
  /* the crest with the house */
  body += `<path d="M-20 900Q360 780 760 820Q1000 846 1200 790Q1420 730 1700 790Q2050 860 2420 800V1100H-20Z" fill="url(#hill1)"/>`
  body += `<path d="M-20 900Q360 780 760 820Q1000 846 1200 790Q1420 730 1700 790Q2050 860 2420 800" fill="none" stroke="#fff" stroke-width="6" opacity=".9"/>`
  /* the house */
  body += `<g transform="translate(1200 800) scale(1.32) translate(-1200 -800)">`
  {
    const x = 1200, y = 790
    body += `<g filter="url(#wob)" stroke="${OL}" stroke-width="3" stroke-linejoin="round">
      <rect x="${x + 50}" y="${y - 236}" width="34" height="70" fill="${C.p200}"/><path d="M${x + 44} ${y - 238}Q${x + 67} ${y - 256} ${x + 90} ${y - 238}V${y - 228}H${x + 44}Z" fill="#fff"/>
      <path d="M${x - 110} ${y + 4}V${y - 130}H${x + 110}V${y + 4}Z" fill="${C.p100}"/>
      <path d="M${x - 136} ${y - 120}L${x} ${y - 230}L${x + 136} ${y - 120}Z" fill="${C.b300}"/>
      <path d="M${x - 150} ${y - 112}Q${x - 156} ${y - 132} ${x - 128} ${y - 140}L${x} ${y - 246}L${x + 128} ${y - 140}Q${x + 156} ${y - 132} ${x + 150} ${y - 112}Q${x + 120} ${y - 100} ${x + 96} ${y - 118}Q${x + 70} ${y - 98} ${x + 46} ${y - 116}L${x} ${y - 150}L${x - 50} ${y - 114}Q${x - 76} ${y - 100} ${x - 100} ${y - 116}Q${x - 124} ${y - 100} ${x - 150} ${y - 112}Z" fill="#fff"/>
      <circle cx="${x}" cy="${y - 170}" r="22" fill="url(#win)"/><path d="M${x - 22} ${y - 170}H${x + 22}M${x} ${y - 192}V${y - 148}" stroke-width="2.4"/>
      <rect x="${x - 82}" y="${y - 98}" width="58" height="58" rx="6" fill="url(#win)"/><path d="M${x - 82} ${y - 69}H${x - 24}M${x - 53} ${y - 98}V${y - 40}" stroke-width="2.4"/>
      <path d="M${x + 22} ${y + 4}V${y - 74}Q${x + 50} ${y - 98} ${x + 78} ${y - 74}V${y + 4}Z" fill="${C.b200}"/><circle cx="${x + 66}" cy="${y - 34}" r="4" fill="${C.ink3}" stroke="none"/>
      <path d="M${x - 126} ${y + 6}Q${x} ${y - 14} ${x + 126} ${y + 6}Q${x + 90} ${y + 26} ${x} ${y + 22}Q${x - 90} ${y + 26} ${x - 126} ${y + 6}Z" fill="#fff" stroke="none"/>
    </g>
    <path d="M${x + 67} ${y - 262}C${x + 50} ${y - 300} ${x + 96} ${y - 320} ${x + 80} ${y - 360}C${x + 70} ${y - 390} ${x + 112} ${y - 410} ${x + 106} ${y - 446}" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" opacity=".85" filter="url(#b4)"/>`
    body += fir(x - 270, y + 10, .95) + fir(x + 280, y + 4, .8) + fir(x + 360, y + 22, .55)
  }
  body += `</g>`
  /* the middle hill on each side */
  body += `<path d="M-20 1060Q260 930 600 960Q760 976 900 1040Q600 1120 -20 1140Z" fill="url(#hill2)"/>
    <path d="M2420 1040Q2140 930 1820 950Q1640 962 1480 1040Q1860 1120 2420 1130Z" fill="url(#hill2)"/>
    <path d="M-20 1060Q260 930 600 960Q760 976 900 1040M2420 1040Q2140 930 1820 950Q1640 962 1480 1040" fill="none" stroke="${C.cs1}" stroke-width="4"/>`
  /* the snowman */
  {
    const x = 520, y = 968
    body += `<g filter="url(#wob)" stroke="${OL}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">
      <path d="M${x - 70} ${y - 110}L${x - 150} ${y - 170}M${x - 120} ${y - 148}l-8 -26M${x + 70} ${y - 112}L${x + 148} ${y - 160}M${x + 122} ${y - 144}l18 -18" fill="none" stroke="${C.ink2}" stroke-width="5"/>
      <ellipse cx="${x}" cy="${y - 64}" rx="104" ry="92" fill="#fff"/>
      <path d="M${x - 96} ${y - 40}Q${x - 70} ${y + 20} ${x} ${y + 26}Q${x - 50} ${y - 10} ${x - 60} ${y - 80}Z" fill="${C.cs1}" stroke="none"/>
      <circle cx="${x}" cy="${y - 196}" r="68" fill="#fff"/>
      <path d="M${x - 66} ${y - 150}Q${x} ${y - 120} ${x + 66} ${y - 150}L${x + 70} ${y - 128}Q${x} ${y - 96} ${x - 70} ${y - 128}Z" fill="${C.b400}"/>
      <path d="M${x + 30} ${y - 128}L${x + 46} ${y - 60}L${x + 72} ${y - 70}L${x + 56} ${y - 132}Z" fill="${C.b400}"/>
      <path d="M${x + 46} ${y - 60}l4 12M${x + 58} ${y - 64}l6 12M${x + 70} ${y - 68}l6 10" fill="none" stroke-width="2.6"/>
      <path d="M${x - 56} ${y - 236}Q${x} ${y - 330} ${x + 56} ${y - 236}Q${x} ${y - 250} ${x - 56} ${y - 236}Z" fill="${C.p300}"/>
      <circle cx="${x + 4}" cy="${y - 300}" r="14" fill="#fff"/>
      <circle cx="${x - 22}" cy="${y - 200}" r="7" fill="${C.ink}" stroke="none"/><circle cx="${x + 20}" cy="${y - 200}" r="7" fill="${C.ink}" stroke="none"/>
      <ellipse cx="${x - 40}" cy="${y - 180}" rx="11" ry="6" fill="${C.pn}" stroke="none"/><ellipse cx="${x + 40}" cy="${y - 180}" rx="11" ry="6" fill="${C.pn}" stroke="none"/>
      <path d="M${x - 2} ${y - 186}L${x + 32} ${y - 178}L${x - 2} ${y - 174}Z" fill="${C.pr}" stroke-width="2.4"/>
      <path d="M${x - 12} ${y - 168}Q${x} ${y - 160} ${x + 12} ${y - 168}" fill="none" stroke-width="2.6"/>
      <circle cx="${x}" cy="${y - 88}" r="7" fill="${C.ink3}" stroke="none"/><circle cx="${x + 2}" cy="${y - 48}" r="7" fill="${C.ink3}" stroke="none"/>
    </g>`
  }
  /* two snow rabbits */
  const bunny = (x, y, s, flip) => `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})" filter="url(#wob)" stroke="${OL}" stroke-width="3" stroke-linejoin="round">
      <path d="M-20 -60C-40 -120 -10 -150 6 -110C10 -96 4 -76 -4 -62Z" fill="${C.b300}"/><path d="M-12 -70C-20 -104 -6 -122 2 -100" fill="none" stroke-width="2" opacity=".7"/>
      <path d="M14 -62C10 -126 46 -146 50 -104C52 -90 40 -72 28 -60Z" fill="${C.b300}"/><path d="M22 -70C22 -110 40 -120 42 -100" fill="none" stroke-width="2" opacity=".7"/>
      <path d="M-86 0C-96 -46 -50 -78 10 -76C70 -74 98 -40 90 0Z" fill="#fff"/>
      <path d="M-80 0C-74 -20 -40 -26 -10 -14C-30 -6 -60 -2 -80 0Z" fill="${C.cs1}" stroke="none"/>
      <circle cx="-30" cy="-44" r="8" fill="${C.pr}"/><circle cx="-33" cy="-47" r="2.4" fill="#fff" stroke="none"/>
      <ellipse cx="-52" cy="-28" rx="10" ry="6" fill="${C.pn}" stroke="none"/>
    </g>`
  body += bunny(1860, 1004, 1.3, false) + bunny(2060, 1016, 1.05, true)
  /* little footprints from the snowman toward the rabbits */
  let fp = ''
  for (let k = 0; k < 9; k++) {
    const t = k / 8, x = 700 + t * 980, y = 1010 + Math.sin(t * Math.PI) * 40 + (k % 2 ? 12 : -12)
    if (x > 860 && x < 1540) continue
    fp += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="9" ry="5" fill="${C.cs2}"/><ellipse cx="${n(x + 12)}" cy="${n(y - 6)}" rx="3.5" ry="2.5" fill="${C.cs2}"/>`
  }
  body += `<g opacity=".8">${fp}</g>`
  /* the near snow */
  body += `<path d="M-20 1120Q600 1040 1200 1070Q1800 1100 2420 1040V1620H-20Z" fill="url(#hill3)"/>
    <path d="M-20 1120Q600 1040 1200 1070Q1800 1100 2420 1040" fill="none" stroke="${C.cs1}" stroke-width="4"/>
    <path d="M200 1300Q600 1260 1000 1290M1500 1340Q1900 1300 2300 1320" fill="none" stroke="${C.cs1}" stroke-width="5" stroke-linecap="round" opacity=".7"/>`
  /* falling snow: middle and near, a few big soft ones, a few crystals */
  let f1 = '', f2 = '', f3 = ''
  for (let i = 0; i < 120; i++) f1 += `<circle cx="${n(r.r(0, W))}" cy="${n(r.r(0, 1500))}" r="${n(r.r(5, 9))}" fill="#fff" opacity="${n(r.r(.75, 1))}"/>`
  for (let i = 0; i < 14; i++) {
    const x = r.r(0, W), y = r.r(0, 1300)
    if (Math.abs(x - 1200) < 500 && y > 950) continue
    f2 += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r.r(16, 30))}" fill="#fff" opacity="${n(r.r(.5, .8))}"/>`
  }
  for (const [x, y, s] of [[760, 240, 26], [1640, 160, 22], [2140, 420, 30], [360, 380, 20], [1420, 470, 16]]) {
    let p = ''
    for (let k = 0; k < 6; k++) p += `<path d="M0 0V-${s}M0 -${s * .6}l-${s * .25} -${s * .25}M0 -${s * .6}l${s * .25} -${s * .25}" transform="rotate(${k * 60})"/>`
    f3 += `<g transform="translate(${x} ${y})" stroke="#fff" stroke-width="3.4" stroke-linecap="round" fill="none">${p}</g>`
  }
  body += `<g filter="url(#b1)" stroke="${C.b300}" stroke-width=".8">${f1}</g><g filter="url(#b9)">${f2}</g>${f3}`
  return svg(defs, body, { grainAmount: .4, grainSeed: 37 })
}
