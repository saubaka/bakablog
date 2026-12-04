// 窗边：a sliding window half open on a fine day, the curtains lifting, a white cat on the sill looking out at the
// clouds over the roofs; a small bottle with two flowers on one side, a cup of tea on the other. The wall below the
// sill is calm for the name
import { W, H, C, rng, cloud, sparkle, svg, n, id, mix, smooth, wobble, cat } from '../lib.mjs'

export default function () {
  const r = rng(404)
  let defs = '', body = ''
  const add = (o) => { defs += o.defs; body += o.body }
  const OL = C.ink3
  const X0 = 640, Y0 = 110, X1 = 1760, SILL = 900
  defs += `<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7F2F4"/><stop offset="1" stop-color="#F2ECEF"/></linearGradient>
  <linearGradient id="sky" x1="0" y1="${Y0}" x2="0" y2="${SILL}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.b400}"/><stop offset=".55" stop-color="${C.b300}"/><stop offset="1" stop-color="${C.b100}"/></linearGradient>
  <clipPath id="open"><rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${SILL - Y0}"/></clipPath>
  <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".5" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity=".22"/></linearGradient>
  <linearGradient id="sillshade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.line2}" stop-opacity=".9"/><stop offset="1" stop-color="${C.line2}" stop-opacity="0"/></linearGradient>
  <linearGradient id="sunpatch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="cur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.p200}"/><stop offset="1" stop-color="${C.p100}"/></linearGradient>
  <filter id="soft"><feGaussianBlur stdDeviation="18"/></filter>
  ${wobble('wob', 3.6, .02, 21)}`
  body += `<rect width="${W}" height="${H}" fill="url(#wall)"/><g transform="translate(0 -46)">`
  /* a soft patch of sun on the wall below the window */
  body += `<path d="M760 990L1820 990L2040 1560L980 1560Z" fill="url(#sunpatch)" filter="url(#soft)" opacity=".8"/>`

  /* outside: the sky, clouds, the roofs far off */
  let out = `<rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${SILL - Y0}" fill="url(#sky)"/>`
  const cl = [
    cloud({ x: 1480, base: 760, w: 700, h: 270, seed: 41, tone: .12, sky: C.b300, peak: .3, tower: 2, lean: .2 }),
    cloud({ x: 820, base: 640, w: 380, h: 110, seed: 42, tone: .35, sky: C.b300 }),
    cloud({ x: 1060, base: 300, w: 260, h: 70, seed: 43, tone: .55, sky: C.b400, blur: 1.2 }),
    cloud({ x: 1640, base: 230, w: 200, h: 56, seed: 44, tone: .6, sky: C.b400, blur: 1.2 }),
  ]
  for (const c of cl) { defs += c.defs; out += c.body }
  /* roofs: two pale layers */
  let roofs = `<path d="M${X0} 860`
  let x = X0
  const rr = rng(9)
  while (x < X1) {
    const w = rr.r(60, 140), h = rr.r(20, 60)
    if (rr() < .3) roofs += `L${n(x)} ${n(820 - h)}L${n(x + w)} ${n(820 - h)}`
    else roofs += `L${n(x)} ${n(830 - h * .4)}L${n(x + w / 2)} ${n(800 - h)}L${n(x + w)} ${n(830 - h * .4)}`
    x += w + rr.r(0, 20)
  }
  roofs += `L${X1} 900L${X0} 900Z"`
  out += `<path d="${roofs.slice(3, -1)}" fill="${C.b200}"/>`
  out += `<path d="M${X0} 900L${X0} 870Q760 850 860 866Q980 846 1100 868L1220 862Q1320 842 1420 868Q1560 850 1700 868L${X1} 860L${X1} 900Z" fill="${mix(C.b300, C.b200, .4)}"/>`
  out += `<g fill="none" stroke="${C.ink3}" stroke-width="3" stroke-linecap="round" opacity=".5"><path d="M1290 380q12 -10 22 0q10 -11 22 -1"/><path d="M1350 410q9 -8 17 0q8 -9 17 -1"/></g>`
  body += `<g clip-path="url(#open)">${out}</g>`

  /* the window: the casing, the left sash closed with its glass, the right side slid open */
  body += `<g filter="url(#wob)" stroke-linejoin="round">
    <path d="M${X0 - 46} ${Y0 - 46}H${X1 + 46}V${SILL}H${X1}V${Y0}H${X0}V${SILL}H${X0 - 46}Z" fill="#fff" stroke="${C.line2}" stroke-width="3"/>
    <rect x="${X0 + 8}" y="${Y0 + 8}" width="${560}" height="${SILL - Y0 - 8}" fill="url(#glass)"/>
    <path d="M${X0 + 120} ${Y0 + 60}L${X0 + 300} ${Y0 + 240}M${X0 + 170} ${Y0 + 60}L${X0 + 280} ${Y0 + 170}M${X0 + 340} ${Y0 + 470}L${X0 + 470} ${Y0 + 600}" stroke="#fff" stroke-width="14" stroke-linecap="round" opacity=".5"/>
    <rect x="${X0}" y="${Y0}" width="584" height="${SILL - Y0}" fill="none" stroke="#fff" stroke-width="26"/>
    <rect x="${X0 - 13}" y="${Y0 - 13}" width="610" height="${SILL - Y0 + 13}" fill="none" stroke="${C.line2}" stroke-width="2.6"/>
    <rect x="${X0 + 13}" y="${Y0 + 13}" width="558" height="${SILL - Y0 - 26}" fill="none" stroke="${C.line2}" stroke-width="2.6"/>
    <rect x="${X0 + 560}" y="${Y0 + 340}" width="10" height="56" rx="5" fill="${C.line2}"/>
    <path d="M${X0} ${Y0}H${X1}" stroke="${C.line2}" stroke-width="3"/>
  </g>`

  /* the sill, with the shade it throws on the wall */
  body += `<rect x="540" y="${SILL + 60}" width="1320" height="60" fill="url(#sillshade)"/>
  <g filter="url(#wob)"><rect x="560" y="${SILL - 6}" width="1280" height="30" rx="6" fill="#fff" stroke="${C.line2}" stroke-width="3"/>
  <rect x="546" y="${SILL + 22}" width="1308" height="40" rx="8" fill="#FBF9FA" stroke="${C.line2}" stroke-width="3"/></g>`

  /* the curtain rod and two sheer curtains, lifted in by the breeze */
  body += `<g filter="url(#wob)" stroke-linejoin="round">
    <rect x="470" y="40" width="1460" height="16" rx="8" fill="#fff" stroke="${C.line2}" stroke-width="3"/>
    <circle cx="466" cy="48" r="18" fill="#fff" stroke="${C.line2}" stroke-width="3"/><circle cx="1934" cy="48" r="18" fill="#fff" stroke="${C.line2}" stroke-width="3"/>
    <g opacity=".86">
      <path d="M500 54C540 54 700 50 790 54C800 220 770 420 720 560C700 610 716 660 760 760C800 860 840 960 880 1040C780 1050 640 1040 520 1030C470 900 486 760 520 640C540 560 520 420 500 54Z" fill="url(#cur)" stroke="${C.pr}" stroke-width="3"/>
      <path d="M560 70C570 250 556 420 580 600C600 760 640 900 700 1030M650 64C660 230 650 400 650 560C660 720 720 880 790 1040M730 60C726 220 712 400 700 540" fill="none" stroke="${C.pr}" stroke-width="3" opacity=".5"/>
      <path d="M1900 54C1860 54 1700 50 1612 54C1600 230 1640 420 1700 560C1740 640 1720 700 1640 790C1560 880 1500 960 1460 1030C1580 1050 1740 1050 1880 1030C1930 900 1916 760 1884 640C1860 560 1880 420 1900 54Z" fill="url(#cur)" stroke="${C.pr}" stroke-width="3"/>
      <path d="M1840 70C1830 250 1846 420 1820 600C1800 760 1720 900 1640 1030M1750 64C1740 230 1754 400 1760 560C1750 720 1660 880 1560 1036M1670 60C1676 220 1690 400 1710 540" fill="none" stroke="${C.pr}" stroke-width="3" opacity=".5"/>
    </g>
    <path d="M700 560C680 580 690 610 720 600C740 594 744 566 722 556Z" fill="${C.pn}" stroke="${OL}" stroke-width="2.8"/>
    <path d="M1700 560C1720 580 1710 610 1680 600C1660 594 1656 566 1678 556Z" fill="${C.pn}" stroke="${OL}" stroke-width="2.8"/>
  </g>`

  /* on the sill: a small glass bottle with two flowers, the cat, a cup of tea */
  const flower = (fx, fy, s, a) => {
    let p = ''
    for (let k = 0; k < 6; k++) p += `<ellipse cx="0" cy="-15" rx="9" ry="16" transform="rotate(${k * 60 + a})" fill="${C.pn}" stroke="${OL}" stroke-width="2"/>`
    return `<g transform="translate(${fx} ${fy}) scale(${s})">${p}<circle r="8" fill="#fff" stroke="${OL}" stroke-width="2"/><circle r="3.5" fill="${C.pr}"/></g>`
  }
  body += `<g filter="url(#wob)" stroke-linejoin="round" stroke-linecap="round">
    <path d="M846 760C852 700 834 660 810 628M846 760C850 690 876 660 900 646" fill="none" stroke="${C.ink3}" stroke-width="3.2"/>
    <path d="M834 700Q808 690 806 706Q822 716 838 708Z" fill="${C.b300}" stroke="${OL}" stroke-width="2.2"/>
    ${flower(808, 626, 1.05, 10)}${flower(902, 644, .85, 30)}
    <path d="M834 752H858V790C892 800 902 828 896 856C890 886 866 896 846 896C826 896 802 886 796 856C790 828 800 800 834 790Z" fill="${C.b200}" fill-opacity=".75" stroke="${OL}" stroke-width="3"/>
    <path d="M800 840C820 834 870 834 892 840C894 870 880 892 846 892C812 892 798 870 800 840Z" fill="${C.b300}" opacity=".6"/>
    <path d="M808 812Q812 800 822 796" stroke="#fff" stroke-width="5" fill="none" opacity=".9"/>
    <ellipse cx="1590" cy="894" rx="76" ry="12" fill="#fff" stroke="${OL}" stroke-width="3"/>
    <path d="M1538 832H1642C1642 868 1622 890 1590 890C1558 890 1538 868 1538 832Z" fill="#fff" stroke="${OL}" stroke-width="3"/>
    <path d="M1642 846C1672 842 1676 876 1640 872" fill="none" stroke="${OL}" stroke-width="3"/>
    <path d="M1540 846H1640" stroke="${C.b400}" stroke-width="5"/>
    <ellipse cx="1590" cy="832" rx="52" ry="8" fill="${C.p200}" stroke="${OL}" stroke-width="2.6"/>
    <path d="M1572 812C1556 790 1586 776 1570 752M1606 808C1592 788 1620 770 1604 746" fill="none" stroke="#fff" stroke-width="5" opacity=".9"/>
  </g>`
  add(cat(1220, SILL - 2, 1.22, { flip: true, tail: 'hang', look: -3 }))

  /* the wall: a small framed drawing on the left, a round clock on the right, a skirting board at the bottom */
  body += `<g filter="url(#wob)" stroke-linejoin="round">
    <rect x="190" y="330" width="230" height="270" rx="6" fill="#fff" stroke="${C.line2}" stroke-width="3"/>
    <rect x="214" y="354" width="182" height="222" fill="${C.b50}" stroke="${C.line2}" stroke-width="2"/>
    <circle cx="296" cy="478" r="54" fill="none" stroke="${C.b500}" stroke-width="5"/><path d="M262 470A36 36 0 0 1 286 440" fill="none" stroke="${C.b400}" stroke-width="5" stroke-linecap="round"/>
    <circle cx="352" cy="410" r="20" fill="none" stroke="${C.b400}" stroke-width="5"/><circle cx="356" cy="530" r="8" fill="${C.b500}"/>
    <path d="M305 330L305 296" stroke="${C.ink3}" stroke-width="2.4"/><circle cx="305" cy="292" r="5" fill="${C.ink3}"/>
    <circle cx="2140" cy="430" r="96" fill="#fff" stroke="${C.line2}" stroke-width="4"/><circle cx="2140" cy="430" r="80" fill="none" stroke="${C.p300}" stroke-width="4"/>
    <path d="M2140 430V378M2140 430L2178 450" stroke="${C.ink3}" stroke-width="5" stroke-linecap="round"/><circle cx="2140" cy="430" r="6" fill="${C.pr}"/>
    ${[0, 1, 2, 3].map((k) => `<circle cx="${n(2140 + Math.cos(k * Math.PI / 2) * 66)}" cy="${n(430 + Math.sin(k * Math.PI / 2) * 66)}" r="5" fill="${C.b400}"/>`).join('')}
  </g>
  </g><rect x="-10" y="1540" width="${W + 20}" height="70" fill="#FBF9FA" stroke="${C.line2}" stroke-width="3"/>`
  for (const [x, y, s] of [[1000, 210, 12], [1560, 150, 9], [880, 420, 8]]) body += sparkle(x, y, s, '#fff', .9)
  return svg(defs, body, { grainAmount: .5, grainSeed: 17 })
}
