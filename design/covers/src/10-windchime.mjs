// 风铃：three glass wind chimes under the eaves on a summer day, their paper strips lifting in the breeze; tall soft
// clouds beyond. The big one in the middle has pale pink goldfish painted on its glass
import { W, H, C, rng, cloud, bank, sparkle, svg, n, id, mix, smooth, wobble } from '../lib.mjs'

function chime(x, top, y, r, { paint = 'fish', strip = C.b200, mark = 'cloud', sway = 1, seed = 1, len = 2.4 } = {}) {
  const k = id('wc'), OL = C.ink3, sw = Math.max(2, r * .022)
  const rr = rng(seed)
  /* the glass bell: a dome with a slightly wavy lip */
  let lip = ''
  for (let i = 0; i <= 8; i++) { const t = i / 8, xx = (-r + t * 2 * r) * .92; lip += `${i ? 'L' : 'M'}${n(xx)} ${n(Math.sin(t * Math.PI * 4) * r * .025)}` }
  const bell = `M${n(-r * .92)} 0C${n(-r * 1.06)} ${n(-r * .7)} ${n(-r * .86)} ${n(-r * 1.42)} 0 ${n(-r * 1.42)}C${n(r * .86)} ${n(-r * 1.42)} ${n(r * 1.06)} ${n(-r * .7)} ${n(r * .92)} 0Q0 ${n(r * .07)} ${n(-r * .92)} 0Z`
  const defs = `<clipPath id="${k}c"><path d="${bell}"/></clipPath>
  <radialGradient id="${k}g" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".55" stop-color="${C.b100}" stop-opacity=".55"/><stop offset="1" stop-color="${C.b300}" stop-opacity=".6"/></radialGradient>`
  /* what is painted on the glass */
  let art = ''
  if (paint === 'fish') {
    const fish = (fx, fy, s, f, a) => `<g transform="translate(${n(fx)} ${n(fy)}) rotate(${a}) scale(${n(f ? -s : s)} ${n(s)})"><path d="M-14 0C-18 -10 -28 -22 -40 -20C-32 -12 -34 -4 -30 0C-34 4 -32 14 -40 22C-28 22 -18 10 -14 0Z" fill="${C.p300}" stroke="${C.pr}" stroke-width="1.6"/><path d="M-16 0C-8 -13 14 -14 24 -2C14 12 -8 13 -16 0Z" fill="${C.pn}" stroke="${C.pr}" stroke-width="1.6"/><path d="M0 -10Q6 -18 10 -10Z" fill="${C.p300}"/><circle cx="14" cy="-4" r="2.4" fill="${C.ink}"/></g>`
    art = fish(-r * .3, -r * .5, r * .013, false, -12) + fish(r * .32, -r * .3, r * .011, true, 8)
    art += `<circle cx="${n(r * .02)}" cy="${n(-r * .84)}" r="${n(r * .045)}" fill="none" stroke="#fff" stroke-width="${n(r * .014)}"/><circle cx="${n(r * .1)}" cy="${n(-r * .98)}" r="${n(r * .028)}" fill="none" stroke="#fff" stroke-width="${n(r * .011)}"/><path d="M${n(-r)} ${n(-r * .14)}q${n(r * .25)} ${n(-r * .08)} ${n(r * .5)} 0t${n(r * .5)} 0t${n(r * .5)} 0t${n(r * .5)} 0" fill="none" stroke="${C.b400}" stroke-width="${n(r * .03)}" opacity=".7"/>`
  } else if (paint === 'wave') {
    for (let j = 0; j < 2; j++) {
      let d = `M${n(-r)} ${n(-r * (.2 + j * .2))}`
      for (let i = 0; i < 6; i++) d += `q${n(r / 6)} ${n(-r * .12)} ${n(r / 3)} 0`
      art += `<path d="${d}" fill="none" stroke="${j ? '#fff' : C.b400}" stroke-width="${n(r * .045)}" stroke-linecap="round"/>`
    }
  } else {
    for (let i = 0; i < 9; i++) {
      const a = rr.r(0, Math.PI), d = rr.r(.25, .85)
      art += `<circle cx="${n(Math.cos(a) * r * d * .9)}" cy="${n(-Math.sin(a) * r * d * .9)}" r="${n(r * rr.r(.04, .08))}" fill="${i % 2 ? C.pn : '#fff'}"/>`
    }
  }
  /* the paper strip below, curled by the wind */
  const L = r * len, sw2 = r * .42, bend = sway * r * .55
  const sTop = y + r * .45
  const strp = `M${n(-sw2 / 2)} ${n(sTop)}C${n(-sw2 / 2 + bend * .3)} ${n(sTop + L * .35)} ${n(-sw2 / 2 + bend)} ${n(sTop + L * .65)} ${n(-sw2 / 2 + bend * 1.3)} ${n(sTop + L)}L${n(sw2 / 2 + bend * 1.45)} ${n(sTop + L * .97)}C${n(sw2 / 2 + bend * 1.1)} ${n(sTop + L * .62)} ${n(sw2 / 2 + bend * .3)} ${n(sTop + L * .33)} ${n(sw2 / 2)} ${n(sTop)}Z`
  let markSvg = ''
  const mx = bend * .75, my = sTop + L * .55
  if (mark === 'cloud') markSvg = `<path d="M${n(mx - 22)} ${n(my + 8)}a12 12 0 0 1 6 -22a16 16 0 0 1 28 -4a12 12 0 0 1 12 26Z" fill="#fff" stroke="${OL}" stroke-width="2"/>`
  else if (mark === 'paw') markSvg = `<g fill="${C.pr}"><ellipse cx="${n(mx)}" cy="${n(my + 6)}" rx="13" ry="11"/><circle cx="${n(mx - 14)}" cy="${n(my - 10)}" r="5"/><circle cx="${n(mx - 4)}" cy="${n(my - 16)}" r="5"/><circle cx="${n(mx + 7)}" cy="${n(my - 15)}" r="5"/><circle cx="${n(mx + 15)}" cy="${n(my - 7)}" r="5"/></g>`
  else markSvg = `<circle cx="${n(mx)}" cy="${n(my)}" r="16" fill="none" stroke="${C.b500}" stroke-width="3.4"/><path d="M${n(mx - 9)} ${n(my - 2)}a10 10 0 0 1 7 -8" fill="none" stroke="${C.b400}" stroke-width="3" stroke-linecap="round"/><circle cx="${n(mx + 15)}" cy="${n(my - 18)}" r="6" fill="none" stroke="${C.b400}" stroke-width="3"/>`
  const body = `<g transform="translate(${n(x)} 0)" filter="url(#wob)" stroke-linejoin="round" stroke-linecap="round">
    <path d="M0 ${n(top)}V${n(y - r * 1.44)}" stroke="${OL}" stroke-width="${n(sw * .8)}" fill="none"/>
    <path d="M0 ${n(y - r * .3)}Q${n(bend * .05)} ${n(y + r * .2)} 0 ${n(sTop)}" stroke="${OL}" stroke-width="${n(sw * .7)}" fill="none"/>
    <path d="${strp}" fill="${strip}" stroke="${OL}" stroke-width="${n(sw * .8)}"/>
    <path d="M${n(-sw2 * .3)} ${n(sTop + 14)}H${n(sw2 * .3)}" stroke="${OL}" stroke-width="${n(sw * .6)}" opacity=".6"/>
    ${markSvg}
    <g transform="translate(0 ${n(y)})">
      <path d="${bell}" fill="url(#${k}g)"/>
      <g clip-path="url(#${k}c)">${art}</g>
      <path d="${bell}" fill="none" stroke="${OL}" stroke-width="${n(sw)}"/>
      <path d="${lip}" fill="none" stroke="#fff" stroke-width="${n(sw * 1.4)}" opacity=".8"/>
      <circle cx="0" cy="${n(r * .12)}" r="${n(r * .11)}" fill="${C.b300}" stroke="${OL}" stroke-width="${n(sw * .8)}"/>
      <path d="M${n(-r * .66)} ${n(-r * .3)}Q${n(-r * .64)} ${n(-r * .96)} ${n(-r * .24)} ${n(-r * 1.2)}" fill="none" stroke="#fff" stroke-width="${n(r * .07)}" opacity=".95"/>
      <rect x="${n(-r * .1)}" y="${n(-r * 1.48)}" width="${n(r * .2)}" height="${n(r * .1)}" rx="${n(r * .04)}" fill="#fff" stroke="${OL}" stroke-width="${n(sw * .8)}"/>
    </g>
  </g>`
  return { defs, body }
}

export default function () {
  const r = rng(1010)
  let defs = '', body = ''
  const add = (o) => { defs += o.defs; body += o.body }
  defs += `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.b400}"/><stop offset=".45" stop-color="${C.b300}"/><stop offset=".75" stop-color="${C.b200}"/><stop offset="1" stop-color="${C.p100}"/></linearGradient>
  <linearGradient id="eave" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9E2E5"/><stop offset="1" stop-color="#F4EFF1"/></linearGradient>
  <linearGradient id="eaveshade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.cs3}" stop-opacity=".55"/><stop offset="1" stop-color="${C.cs3}" stop-opacity="0"/></linearGradient>
  <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3ECEF"/><stop offset="1" stop-color="#EFE7EA"/></linearGradient>
  <filter id="b2"><feGaussianBlur stdDeviation="2"/></filter>
  ${wobble('wob', 3, .022, 81)}`
  body += `<rect width="${W}" height="${H}" fill="url(#sky)"/>`
  /* tall summer clouds beyond */
  add(cloud({ x: 1980, base: 1100, w: 900, h: 380, seed: 101, tone: .12, sky: C.b300, peak: -.3, tower: 3, lean: -.2, warm: .4 }))
  add(cloud({ x: 420, base: 1080, w: 820, h: 300, seed: 102, tone: .2, sky: C.b300, peak: .35, tower: 1, warm: .4 }))
  add(cloud({ x: 1160, base: 460, w: 280, h: 70, seed: 103, tone: .6, sky: C.b400, blur: 1.4 }))
  add(cloud({ x: 1720, base: 300, w: 220, h: 60, seed: 104, tone: .62, sky: C.b400, blur: 1.4 }))
  defs += `<linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.p50}" stop-opacity="0"/><stop offset="1" stop-color="${C.p100}" stop-opacity=".9"/></linearGradient>`
  body += `<rect y="1120" width="${W}" height="480" fill="url(#haze)"/>`
  /* the floor of the veranda at the very bottom */
  body += `<path d="M-20 1468H2420V1620H-20Z" fill="url(#floor)"/><path d="M-20 1468H2420" stroke="${C.line2}" stroke-width="4"/>
    <g stroke="${C.line2}" stroke-width="2.4" opacity=".8">${[1508, 1552, 1596].map((y) => `<path d="M-20 ${y}H2420"/>`).join('')}</g>`
  /* the eaves: a deep beam across the top with rafter ends and the shade under it */
  body += `<rect y="180" width="${W}" height="60" fill="url(#eaveshade)"/>
  <g filter="url(#wob)" stroke="${C.line2}" stroke-width="3" stroke-linejoin="round">
    <path d="M-20 -20H2420V150Q1200 168 -20 150Z" fill="url(#eave)"/>
    <path d="M-20 150Q1200 168 2420 150V190Q1200 206 -20 190Z" fill="#F6F2F4"/>
    ${Array.from({ length: 13 }, (_, i) => { const x = -60 + i * 200; return `<rect x="${x}" y="116" width="64" height="42" rx="6" fill="#F8F5F6"/>` }).join('')}
    <path d="M-20 70Q1200 82 2420 70" fill="none" opacity=".6"/>
  </g>`
  /* the three chimes */
  add(chime(740, 196, 520, 104, { paint: 'dots', strip: C.p200, mark: 'paw', sway: 1.1, seed: 2 }))
  add(chime(1660, 196, 470, 116, { paint: 'wave', strip: '#fff', mark: 'bubble', sway: .9, seed: 3 }))
  add(chime(1200, 196, 590, 168, { paint: 'fish', strip: C.b200, mark: 'cloud', sway: 1, seed: 1, len: 1.85 }))
  for (const [x, y, s] of [[1050, 520, 12], [1340, 470, 9], [880, 400, 8], [1780, 360, 9], [2150, 560, 8]]) body += sparkle(x, y, s, '#fff', .95)
  return svg(defs, body, { grainAmount: .45, grainSeed: 61 })
}
