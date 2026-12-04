// Shared pieces for the home cover illustrations: the site's palette, a seeded random, clouds, grain and a hand wobble.
// Every cover is 2400 x 1600 (the media library keeps 2400 on the long side). The phone shows only the middle ~29% of
// the width, the desktop nearly all of it, and the site's name sits over roughly 55-85% of the height: the subject goes
// in the middle column above that band, the band itself stays calm.
export const W = 2400, H = 1600

export const C = {
  b50: '#F6FAFE', b100: '#EAF4FC', b200: '#D9ECFA', b300: '#C1DFF6', b400: '#A8D2F3', b500: '#8CC2EE',
  p50: '#FDF8F9', p100: '#FBF0F3', p200: '#FAEAEF', p300: '#F5DDE5', pn: '#FAD6E0', pr: '#EFBCCA',
  ink: '#5A5458', ink2: '#8A8387', ink3: '#A29BA0', soft: '#ABA4A8', line: '#ECE8EA', line2: '#E1DCDF', bg: '#F8F6F7', w: '#FFFFFF',
  /* cloud undersides: the sky's blue greyed a little toward the warm grey */
  cs1: '#E3ECF5', cs2: '#D5E2EF', cs3: '#C9D9EA',
}

export function rng(seed) {
  let a = seed >>> 0
  const f = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  f.r = (lo, hi) => lo + (hi - lo) * f()
  f.i = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f())
  f.pick = (arr) => arr[Math.floor(f() * arr.length)]
  return f
}

let uid = 0
export const id = (p = 'x') => `${p}${++uid}`
export const n = (v) => Math.round(v * 10) / 10

/* a smooth closed path through points (Catmull-Rom turned into cubic Béziers) */
export function smooth(pts, closed = true, k = 1) {
  const P = pts, L = P.length
  const at = (i) => closed ? P[(i + L) % L] : P[Math.max(0, Math.min(L - 1, i))]
  let d = `M${n(P[0][0])} ${n(P[0][1])}`
  const end = closed ? L : L - 1
  for (let i = 0; i < end; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2)
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6 * k, p1[1] + (p2[1] - p0[1]) / 6 * k]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6 * k, p2[1] - (p3[1] - p1[1]) / 6 * k]
    d += `C${n(c1[0])} ${n(c1[1])} ${n(c2[0])} ${n(c2[1])} ${n(p2[0])} ${n(p2[1])}`
  }
  return d + (closed ? 'Z' : '')
}

/* a soft cumulus: a body, a dome of puffs on top, small cauliflower puffs on their upper edges, a flat base. White
   where the light comes from the upper right, a cool soft underside. x, base: middle of the bottom edge; w, h: size;
   tone: 0 (near, crisp) .. 1 (far, faint); tower: puffs stacked up from the middle (lean: drift to the right) */
export function mix(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16))
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
export function cloud({ x, base, w, h, seed = 1, tone = 0, sky = C.b300, top = C.w, under = C.cs2, tower = 0, lean = 0, blur = 0, warm = 0, detail = 1, peak = 0, fold = 1 }) {
  const r = rng(seed)
  const body = [], dome = [], small = []
  /* the body along the base, so nothing shows through */
  for (let u = .2; u <= .8; u += .15) body.push([x + (u - .5) * w * .8, base - h * .22, h * .32])
  /* the dome: tallest at peak (-1 left .. 1 right), puffs a little uneven */
  const N = Math.max(5, Math.round(w / h * 3))
  const ex = Math.pow(2, -peak * .9)
  for (let k = 0; k <= N; k++) {
    const u = Math.min(1, Math.max(0, k / N + r.r(-.25, .25) / N))
    const hp = Math.pow(Math.sin(Math.PI * Math.pow(u, ex)), .85) * r.r(.72, 1.12)
    const rr = h * (.13 + .27 * hp) * r.r(.8, 1.18)
    dome.push([x + (u - .5) * w * .92, base - h * .06 - hp * h * .62 + rr * .3, rr])
  }
  /* the tower: rising from the dome, a little narrower each step, bulging out to one side then the other */
  let tx = x + peak * w * .12, ty = base - h * .5
  for (let k = 0; k < tower; k++) {
    const f = (k + 1) / tower
    const rr = h * (.42 - .14 * f) * r.r(.9, 1.08)
    tx += lean * h * .28 + r.r(-h * .04, h * .04); ty -= rr * r.r(.78, .92)
    const side = k % 2 ? 1 : -1
    dome.push([tx + side * rr * .18, ty, rr], [tx - rr * r.r(.75, .95), ty + rr * r.r(.35, .6), rr * r.r(.55, .72)], [tx + rr * r.r(.75, .95), ty + rr * r.r(.4, .65), rr * r.r(.52, .7)])
  }
  /* cauliflower: small puffs on the upper edges of the bigger ones */
  for (const [px, py, rr] of dome) {
    if (rr < h * .12) continue
    const m = Math.round(r.r(.6, 2.8) * detail)
    for (let j = 0; j < m; j++) {
      const a = -Math.PI * r.r(.15, .85)
      small.push([px + Math.cos(a) * rr * .82, py + Math.sin(a) * rr * .82, rr * r.r(.24, .44)])
    }
  }
  const puffs = [...body, ...dome, ...small]
  const cid = id('cl'), gid = id('cg'), fid = id('cf'), sid = id('cs'), bid = id('cb')
  const circ = ([cx, cy, rr], k = 0) => `<circle cx="${n(cx + rr * .08 * k)}" cy="${n(cy - rr * .17 * k)}" r="${n(rr)}"/>`
  const all = puffs.map((p) => circ(p)).join('')
  const lit = puffs.map((p) => circ(p, 1)).join('')
  /* folds: a few of the big upper puffs show their own shaded lower edge over the cloud */
  const folds = []
  for (const p of dome.filter((q) => q[2] > h * .2).sort((a, b) => b[2] - a[2])) {
    if (folds.length >= Math.round(4 * fold)) break
    if (folds.every((q) => Math.abs(q[0] - p[0]) > (q[2] + p[2]) * .55)) folds.push(p)
  }
  folds.sort((a, b) => b[1] - a[1])
  const topY = Math.min(...puffs.map((p) => p[1] - p[2]))
  const left = Math.min(...puffs.map((p) => p[0] - p[2])), right = Math.max(...puffs.map((p) => p[0] + p[2]))
  const T = mix(top, sky, tone * .5), U = mix(under, sky, tone * .62), F = mix(T, U, .42)
  let defs = `<clipPath id="${cid}">${all}</clipPath>
  <clipPath id="${bid}"><rect x="${n(left - 10)}" y="${n(topY - 10)}" width="${n(right - left + 20)}" height="${n(base - topY + 10)}"/></clipPath>
  <filter id="${sid}" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="${n(Math.max(1, h * .006))}"/></filter>
  <linearGradient id="${gid}" x1="0" y1="${n(topY)}" x2="0" y2="${n(base)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${U}" stop-opacity="0"/><stop offset=".5" stop-color="${U}" stop-opacity=".06"/><stop offset=".84" stop-color="${U}" stop-opacity=".5"/><stop offset="1" stop-color="${warm ? mix(U, C.p300, warm) : U}" stop-opacity=".85"/></linearGradient>`
  if (blur) defs += `<filter id="${fid}" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="${blur}"/></filter>`
  const box = `x="${n(left - 10)}" y="${n(topY - 10)}" width="${n(right - left + 20)}" height="${n(base - topY + 20)}"`
  const foldSvg = folds.map((p) => `<g fill="${F}">${circ(p)}</g><g fill="${T}">${circ(p, 1)}</g>`).join('')
  const svgBody = `<g clip-path="url(#${bid})"${blur ? ` filter="url(#${fid})"` : ''}><g clip-path="url(#${cid})"><rect ${box} fill="${U}"/><g filter="url(#${sid})"><g fill="${T}">${lit}</g>${foldSvg}</g><rect ${box} fill="url(#${gid})"/></g></g>`
  return { defs, body: svgBody, top: topY, puffs }
}

/* a cloud bank: a long row of clouds standing on one line, for the bottom of a sky */
export function bank({ y, seed = 1, from = -200, to = W + 200, h = 260, step = 330, ...o }) {
  const r = rng(seed)
  let defs = '', body = ''
  for (let x = from; x < to; x += step * r.r(.75, 1.2)) {
    const c = cloud({ x, base: y + r.r(-20, 20), w: step * r.r(1.3, 1.9), h: h * r.r(.75, 1.2), seed: r.i(1, 1e6), ...o })
    defs += c.defs; body += c.body
  }
  return { defs, body }
}

/* fine paper grain over the whole picture (also keeps the soft gradients from banding) */
export function grain(seed = 3, amount = .5) {
  return {
    defs: `<filter id="grain" x="0" y="0" width="100%" height="100%" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="${seed}" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  .9 .9 .9 0 -.95"/></filter>`,
    body: `<rect width="${W}" height="${H}" filter="url(#grain)" opacity="${amount}" style="mix-blend-mode:soft-light"/>`,
  }
}

/* a small hand tremble for drawn lines */
export function wobble(idName = 'wob', scale = 5, freq = .018, seed = 7) {
  return `<filter id="${idName}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="${seed}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/></filter>`
}

/* a four-point twinkle */
export function sparkle(x, y, s, fill = C.w, op = 1) {
  const a = s * .2
  return `<path d="M${n(x)} ${n(y - s)}Q${n(x + a)} ${n(y - a)} ${n(x + s)} ${n(y)}Q${n(x + a)} ${n(y + a)} ${n(x)} ${n(y + s)}Q${n(x - a)} ${n(y + a)} ${n(x - s)} ${n(y)}Q${n(x - a)} ${n(y - a)} ${n(x)} ${n(y - s)}Z" fill="${fill}" opacity="${op}"/>`
}

export function svg(defs, body, { grainAmount = .5, grainSeed = 3 } = {}) {
  const g = grain(grainSeed, grainAmount)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}${g.defs}</defs>${body}${grainAmount ? g.body : ''}</svg>`
}

/* a round white cat sitting, seen from behind and a little to the side, looking up to the left. x, y: the middle of
   where it sits; s: scale (1 = about 300 px tall); fur: its colour; patch: a soft grey patch on the back (or none) */
export function cat(x, y, s = 1, { fur = C.w, line = C.ink3, patch = '#E7E9EF', flip = false, look = 0, tail = 1 } = {}) {
  const k = id('cat')
  const P = (pts) => smooth(pts.map(([a, b]) => [a, b]))
  const bodyP = P([[-78, 0], [-90, -58], [-70, -118], [-30, -150], [22, -146], [62, -110], [82, -52], [76, 0]])
  const head = P([[-88, -196], [-82, -236], [-44, -258], [6, -252], [36, -222], [38, -184], [14, -154], [-38, -146], [-76, -162]])
  const earL = `M-82 -226Q-104 -292 -96 -300Q-76 -298 -40 -254Z`
  const earR = `M-8 -254Q12 -306 24 -306Q38 -280 34 -216Z`
  const inL = `M-82 -236Q-96 -280 -92 -286Q-78 -282 -56 -254Z`
  const inR = `M2 -252Q16 -288 22 -290Q30 -270 30 -228Z`
  const tp = tail === 'hang' ? 'M34 -10C52 18 30 46 40 70C46 88 68 92 80 80' : 'M64 -14C150 -8 178 -70 150 -122C140 -140 120 -146 108 -136'
  const tailSvg = `<path d="${tp}" fill="none" stroke="${line}" stroke-width="34" stroke-linecap="round" opacity=".9"/><path d="${tp}" fill="none" stroke="${fur}" stroke-width="27" stroke-linecap="round"/>`
  const tl = tail && tail !== 'hang' ? tailSvg : ''
  const defs = `<clipPath id="${k}b"><path d="${bodyP}"/></clipPath>`
  const g = `<g transform="translate(${n(x)} ${n(y)}) scale(${flip ? -s : s} ${s}) rotate(${look})" stroke-linejoin="round" filter="url(#wob)">
    ${tl}
    <path d="${bodyP}" fill="${fur}" stroke="${line}" stroke-width="3.6"/>
    ${patch ? `<g clip-path="url(#${k}b)"><path d="M-20 -150C30 -160 70 -120 78 -70C50 -86 20 -96 -8 -118Z" fill="${patch}"/></g>` : ''}
    <path d="M-60 -20Q-58 -2 -40 0M36 -2Q54 -2 56 -20" fill="none" stroke="${line}" stroke-width="3" stroke-linecap="round" opacity=".7"/>
    <path d="${earL}" fill="${fur}" stroke="${line}" stroke-width="3.6"/><path d="${earR}" fill="${fur}" stroke="${line}" stroke-width="3.6"/>
    <path d="${inL}" fill="${C.pn}"/><path d="${inR}" fill="${C.pn}"/>
    <path d="${head}" fill="${fur}" stroke="${line}" stroke-width="3.6"/>
    ${patch ? `<path d="M-8 -252C20 -250 38 -226 36 -200C18 -214 0 -226 -14 -246Z" fill="${patch}"/>` : ''}
    <path d="M-92 -186l-34 -8M-92 -178l-32 4" stroke="${line}" stroke-width="2.4" stroke-linecap="round" opacity=".65"/>
    <ellipse cx="-74" cy="-178" rx="10" ry="6" fill="${C.pn}" opacity=".9"/>
    ${tail === 'hang' ? tailSvg : ''}
  </g>`
  return { defs, body: g }
}

/* a point on a Catmull-Rom curve through pts, t in 0..1 over the whole curve, and a tapered stroke along it as a
   filled outline (a branch, a stem, a tail): w0 wide at the start, w1 at the end */
export function along(pts, t) {
  const L = pts.length - 1, f = Math.min(L - 1e-6, Math.max(0, t * L)), i = Math.floor(f), u = f - i
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(L, i + 2)]
  const q = (a, b, c, d) => .5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u)
  return [q(p0[0], p1[0], p2[0], p3[0]), q(p0[1], p1[1], p2[1], p3[1])]
}
export function taper(pts, w0, w1, steps = 48, bump = 0, seed = 1) {
  const r = rng(seed), L = [], R = []
  for (let k = 0; k <= steps; k++) {
    const t = k / steps, p = along(pts, t), q = along(pts, Math.min(1, t + .002)), o = along(pts, Math.max(0, t - .002))
    const dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1
    const w = (w0 + (w1 - w0) * Math.pow(t, .8)) / 2 * (1 + (bump ? r.r(-bump, bump) : 0))
    L.push([p[0] - dy / l * w, p[1] + dx / l * w]); R.push([p[0] + dy / l * w, p[1] - dx / l * w])
  }
  const pts2 = [...L, ...R.reverse()]
  return smooth(pts2, true, .9)
}
