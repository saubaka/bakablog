/* saubaka BLOG · 自定义鼠标画布引擎：支持全站模式与后台实时沙盒预览，静止零重绘。 */
(() => {
  'use strict'
  const root = document.documentElement
  const fine = matchMedia('(hover: hover) and (pointer: fine)')
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const TAU = Math.PI * 2
  const R = 17, DOT = 3.5
  const STEP = 1 / 240
  const RIPPLE_MS = 640, SPARK_MS = 560

  const DEFAULTS = {
    ring_on: true, ring_style: 'disc', ring_size: 'm', ring_alpha: 'm', ring_width: 'm',
    stretch: true, feel: 'smooth',
    dot_on: true, dot_shape: 'circle', dot_size: 'm', dot_glow: true,
    trail_on: true, trail_style: 'ribbon', trail_len: 'm',
    ripple: true, sparks: 'auto', morph: true,
    color_ring: '#F9DAE2', color_accent: '#D6AEA8', color_dot: '#FFF7F9', color_trail: '',
  }
  const SIZE_S = { s: .78, m: 1, l: 1.26 }
  const ALPHA_S = { s: .65, m: 1, l: 1.3 }
  const WIDTH_S = { s: 1.4, m: 2.1, l: 3.2 }
  const DOT_S = { s: .75, m: 1, l: 1.35 }
  const TRAIL_S = { s: 120, m: 190, l: 300 }
  const FEELS = { snappy: [960, 54], smooth: [560, 34], float: [300, 20] }

  const LOOK = {
    none: { r: R, fill: .62, dot: 1, bar: 0, h: 0, v: 0 },
    link: { r: 25, fill: .5, dot: .55, bar: 0, h: 0, v: 0 },
    card: { r: 21, fill: .46, dot: .8, bar: 0, h: 0, v: 0 },
    zoom: { r: 25, fill: .5, dot: 0, bar: 0, h: 1, v: 1, lens: 1 },
    out: { r: 25, fill: .5, dot: 0, bar: 0, h: 1, v: 0, lens: 1 },
    text: { r: 8, fill: 0, dot: 1, bar: 1, h: 0, v: 0 },
  }
  const TEXT = 'input:not([type]), input[type="text"], input[type="search"], input[type="email"], input[type="url"], input[type="number"], input[type="password"], textarea, [contenteditable=""], [contenteditable="true"]'
  const LINK = 'a[href], button, [role="button"], select, summary, label[for], input[type="checkbox"], input[type="radio"], input[type="submit"], input[type="button"], input[type="range"]'
  const CARD = '.card, .pku, .nc-card, .feature, .cur-demo-card'
  const kindOf = (el, host) => {
    if (!el || !el.closest) return 'none'
    if (host && !host.contains(el)) return 'hide'
    if (el.closest('iframe, embed, object')) return 'hide'
    if (el.closest(TEXT)) return 'text'
    if (el.closest('.lightbox')) return 'out'
    if (el.closest('[data-zoom]')) return 'zoom'
    const a = el.closest(LINK)
    if (!a || a.disabled || a.getAttribute('aria-disabled') === 'true') return 'none'
    return a.matches(CARD) ? 'card' : 'link'
  }

  const probe = document.createElement('canvas').getContext('2d')
  const parse = (s, fb) => {
    probe.fillStyle = fb; probe.fillStyle = (s || '').trim() || fb
    const v = probe.fillStyle, hex = /^#([0-9a-f]{6})$/i.exec(v), fn = /^rgba?\(([^)]+)\)/.exec(v)
    if (hex) { const n = parseInt(hex[1], 16); return [n >> 16, (n >> 8) & 255, n & 255] }
    if (fn) return fn[1].split(',').slice(0, 3).map((x) => +x)
    return s === fb ? [0, 0, 0] : parse(fb, fb)
  }
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t].map(Math.round)

  function createCursor(opts = {}) {
    const host = opts.host || null
    const isBox = !!host
    if (!window.PointerEvent || !window.requestAnimationFrame) return null
    const motion = root.dataset.motion
    if (!isBox && (motion === 'off' || motion === 'lite')) return null
    const allowed = () => fine.matches && !calm.matches
    const hearts = !isBox && (root.dataset.fx || '').split(' ').includes('hearts')
    const curTarget = host || root

    let cfg = { ...DEFAULTS, ...(opts.config || {}) }
    const trailMs = () => TRAIL_S[cfg.trail_len] || 190
    const feelKC = () => FEELS[cfg.feel] || FEELS.smooth

    const spring = (x, k, c, eps) => ({ x, v: 0, to: x, k, c, eps })
    const [fk, fc] = feelKC()
    const px = spring(0, fk, fc, .03), py = spring(0, fk, fc, .03)
    const rad = spring(0, 420, 19, .02), dot = spring(1, 520, 22, .002)
    const fill = spring(LOOK.none.fill, 320, 36, .001)
    const bar = spring(0, 320, 36, .001), sh = spring(0, 320, 36, .001), sv = spring(0, 320, 36, .001), lens = spring(0, 320, 36, .001)
    const vis = spring(0, 260, 32.2, .002)
    const springs = [px, py, rad, dot, fill, bar, sh, sv, lens, vis]
    const advance = (s, h) => { s.v += (s.k * (s.to - s.x) - s.c * s.v) * h; s.x += s.v * h }
    const resting = (s) => Math.abs(s.to - s.x) < s.eps && Math.abs(s.v) < s.eps * 20

    let mx = 0, my = 0, kind = 'none', down = false, shown = false, active = false, dashAng = 0
    const aim = () => {
      const k = (cfg.morph !== false) ? LOOK[kind === 'hide' ? 'none' : kind] : LOOK.none
      const press = down && !(cfg.morph !== false && kind === 'text')
      const rS = SIZE_S[cfg.ring_size] || 1
      const aS = ALPHA_S[cfg.ring_alpha] || 1
      const dS = DOT_S[cfg.dot_size] || 1
      px.to = mx; py.to = my
      rad.to = k.r * rS * (press ? .76 : 1)
      dot.to = k.dot * dS * (press ? 1.45 : 1)
      fill.to = Math.min(1, (k.fill + (press ? .1 : 0)) * aS)
      bar.to = k.bar; sh.to = k.h; sv.to = k.v; lens.to = k.lens || 0
      vis.to = shown && kind !== 'hide' ? 1 : 0
    }

    const C = {}
    const readColours = () => {
      const s = getComputedStyle(root), get = (k, fb) => parse(s.getPropertyValue(k), fb)
      C.ring = parse(cfg.color_ring, get('--cursor-pink', '#F9DAE2'))
      C.accent = parse(cfg.color_accent, get('--cursor-rose', '#D6AEA8'))
      C.dot = parse(cfg.color_dot, get('--cursor-dot', '#FFF7F9'))
      C.trail = cfg.color_trail ? parse(cfg.color_trail, cfg.color_ring || '#F9DAE2') : C.ring
      C.white = [255, 255, 255]
    }

    let cv = null, cx = null, vw = 0, vh = 0, dpr = 1
    let box = null, was = null
    const mark = (x, y, r) => {
      if (!box) box = [x - r, y - r, x + r, y + r]
      else { box[0] = Math.min(box[0], x - r); box[1] = Math.min(box[1], y - r); box[2] = Math.max(box[2], x + r); box[3] = Math.max(box[3], y + r) }
    }
    function fit() {
      dpr = Math.min(devicePixelRatio || 1, 2)
      vw = isBox ? host.clientWidth : root.clientWidth
      vh = isBox ? host.clientHeight : root.clientHeight
      if (!vw || !vh) return
      cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr)
      cx.setTransform(dpr, 0, 0, dpr, 0, 0)
      was = null
    }
    function mount() {
      cv = document.createElement('canvas')
      cv.className = isBox ? 'cursor-cv cursor-cv--box' : 'cursor-cv'
      cv.setAttribute('aria-hidden', 'true')
      ;(host || document.body).appendChild(cv)
      cx = cv.getContext('2d')
      readColours(); fit()
    }

    const pts = [], tstars = [], rips = [], sparks = []
    let lastStarX = 0, lastStarY = 0
    function follow(x, y, t) {
      const p = pts[pts.length - 1]
      if (p) {
        const d = Math.hypot(x - p.x, y - p.y)
        dashAng += d * .014
        if (d < 2.5) { p.x = x; p.y = y; p.t = t; return }
      }
      pts.push({ x, y, t })
      if (pts.length > 48) pts.shift()
      if (cfg.trail_on !== false && cfg.trail_style === 'stars' && Math.hypot(x - lastStarX, y - lastStarY) >= 11) {
        lastStarX = x; lastStarY = y
        const a = Math.random() * TAU, sp = 14 + Math.random() * 18
        tstars.push({ x, y, t, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 2.6 + Math.random() * 2.2, c: tstars.length % 2 ? C.trail : C.accent })
        if (tstars.length > 28) tstars.shift()
      }
    }

    function drawStarShape(x, y, r) {
      const ri = r * .34
      cx.beginPath()
      cx.moveTo(x, y - r)
      cx.quadraticCurveTo(x + ri, y - ri, x + r, y)
      cx.quadraticCurveTo(x + ri, y + ri, x, y + r)
      cx.quadraticCurveTo(x - ri, y + ri, x - r, y)
      cx.quadraticCurveTo(x - ri, y - ri, x, y - r)
      cx.closePath()
    }

    function drawTrail(now, fade) {
      const ms = trailMs()
      while (pts.length && now - pts[0].t > ms) pts.shift()
      for (let i = tstars.length - 1; i >= 0; i--) if (now - tstars[i].t > ms * 1.4) tstars.splice(i, 1)
      if (cfg.trail_on === false) { pts.length = 0; tstars.length = 0; return }
      if (fade < .01) return

      const st = cfg.trail_style || 'ribbon'
      if (st === 'stars') {
        for (const s of tstars) {
          const dt = (now - s.t) / 1000, p = (now - s.t) / (ms * 1.4)
          if (p >= 1) continue
          const x = s.x + s.vx * dt, y = s.y + s.vy * dt, r = s.r * (1 - p * .65)
          if (r <= .3) continue
          drawStarShape(x, y, r)
          cx.fillStyle = rgba(s.c, (1 - p) * .85 * fade); cx.fill()
          mark(x, y, r + 3)
        }
        return
      }
      const n = pts.length
      if (n < 2) return
      if (st === 'dots') {
        for (let j = 0; j < n - 1; j++) {
          const p = pts[j], t = Math.max(0, 1 - (now - p.t) / ms)
          if (t <= 0) continue
          const r = 3.8 * t
          cx.beginPath(); cx.arc(p.x, p.y, r, 0, TAU)
          cx.fillStyle = rgba(j % 2 ? C.trail : C.accent, .68 * t * fade); cx.fill()
          mark(p.x, p.y, r + 2)
        }
        return
      }
      const mid = (a, b) => [(a.x + b.x) / 2, (a.y + b.y) / 2]
      const passes = st === 'line'
        ? [[1.25, .78, cfg.color_trail ? C.trail : C.accent]]
        : [[3.2, .55, C.trail], [1, .6, C.accent]]
      cx.lineCap = 'butt'
      for (const [wide, alpha, col] of passes) {
        for (let j = 0; j < n - 1; j++) {
          const t = Math.max(0, 1 - (now - pts[j + 1].t) / ms)
          if (t <= 0) continue
          const a = j === 0 ? [pts[0].x, pts[0].y] : mid(pts[j - 1], pts[j])
          const b = j === n - 2 ? [pts[n - 1].x, pts[n - 1].y] : mid(pts[j], pts[j + 1])
          const w = 5 * t * wide
          cx.beginPath(); cx.moveTo(a[0], a[1])
          if (j === 0) cx.lineTo(b[0], b[1]); else cx.quadraticCurveTo(pts[j].x, pts[j].y, b[0], b[1])
          cx.lineWidth = w; cx.strokeStyle = rgba(col, alpha * t * fade); cx.stroke()
          mark(pts[j].x, pts[j].y, w / 2 + 2)
          if (j === n - 2) {
            const ang = Math.atan2(b[1] - a[1], b[0] - a[0])
            cx.beginPath(); cx.arc(b[0], b[1], w / 2, ang - Math.PI / 2, ang + Math.PI / 2); cx.closePath()
            cx.fillStyle = cx.strokeStyle; cx.fill()
          }
        }
      }
      cx.lineCap = 'round'
      mark(pts[n - 1].x, pts[n - 1].y, 10)
    }

    function burst(x, y) {
      const t = performance.now()
      if (cfg.ripple !== false) rips.push({ x, y, t, r: Math.max(rad.x, 8) })
      const showSparks = cfg.sparks === 'on' || (cfg.sparks !== 'off' && !hearts)
      if (!showSparks) return
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + Math.random() * .7, s = 150 + Math.random() * 120
        sparks.push({ x, y, t, vx: Math.cos(a) * s, vy: Math.sin(a) * s, c: i % 2 ? C.trail : C.accent, r: 1.4 + Math.random() * .9 })
      }
    }
    function drawBursts(now) {
      for (let i = rips.length - 1; i >= 0; i--) {
        const q = rips[i], p = (now - q.t) / RIPPLE_MS
        if (p >= 1) { rips.splice(i, 1); continue }
        const e = 1 - Math.pow(1 - p, 3)
        const r1 = q.r * .7 + 30 * e
        if (p < .5) { cx.beginPath(); cx.arc(q.x, q.y, r1 * .92, 0, TAU); cx.fillStyle = rgba(C.ring, .75 * Math.pow(1 - p * 2, 2)); cx.fill() }
        cx.beginPath(); cx.arc(q.x, q.y, r1, 0, TAU); cx.lineWidth = 2 * (1 - p) + .4; cx.strokeStyle = rgba(C.accent, .55 * (1 - p)); cx.stroke()
        const p2 = (now - q.t - 80) / RIPPLE_MS
        if (p2 > 0) {
          const e2 = 1 - Math.pow(1 - p2, 3), r2 = q.r * .45 + 22 * e2
          cx.beginPath(); cx.arc(q.x, q.y, r2, 0, TAU); cx.lineWidth = 1.6 * (1 - p2) + .3; cx.strokeStyle = rgba(C.ring, (1 - p2)); cx.stroke()
        }
        mark(q.x, q.y, r1 + 4)
        if (p2 < 1) mark(q.x, q.y, q.r * .45 + 26)
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i], t = (now - s.t) / 1000, p = t * 1000 / SPARK_MS
        if (p >= 1) { sparks.splice(i, 1); continue }
        const k = (1 - Math.exp(-7 * t)) / 7, x = s.x + s.vx * k, y = s.y + s.vy * k + 30 * t * t
        cx.beginPath(); cx.arc(x, y, s.r * (1 - p * .7), 0, TAU); cx.fillStyle = rgba(s.c, 1 - p); cx.fill()
        mark(x, y, s.r + 3)
      }
    }

    function pill(x, y, w, h) {
      const r = Math.min(w, h) / 2, l = x - w / 2, t = y - h / 2
      cx.beginPath(); cx.moveTo(l + r, t)
      cx.arcTo(l + w, t, l + w, t + h, r); cx.arcTo(l + w, t + h, l, t + h, r); cx.arcTo(l, t + h, l, t, r); cx.arcTo(l, t, l + w, t, r)
      cx.closePath()
    }

    function drawRing(a) {
      const r = Math.max(0, rad.x)
      if (cfg.ring_on === false || r <= .3 || fill.x <= .002) return
      const speed = Math.hypot(px.v, py.v)
      const st = (cfg.stretch !== false) ? Math.min(speed / 2400, .55) * (kind === 'none' ? 1 : .5) : 0
      const ang = st ? Math.atan2(py.v, px.v) : 0, rx = r * (1 + st * .75), ry = r / (1 + st * .45)
      const lx = Math.max(0, Math.min(1, lens.x))
      const col = mix(C.ring, C.white, lx)
      const acc = mix(C.accent, C.white, lx * .65)
      const fa = fill.x * a
      const rs = cfg.ring_style || 'disc'
      const lw = WIDTH_S[cfg.ring_width] || 2.1

      if (rs === 'disc') {
        cx.beginPath(); cx.ellipse(px.x, py.x, rx, ry, ang, 0, TAU)
        cx.fillStyle = rgba(col, fa); cx.fill()
        mark(px.x, py.x, rx + 2)
      } else if (rs === 'ring') {
        cx.beginPath(); cx.ellipse(px.x, py.x, rx, ry, ang, 0, TAU)
        cx.fillStyle = rgba(col, fa * .18); cx.fill()
        cx.lineWidth = lw; cx.strokeStyle = rgba(acc, Math.min(1, fa * 1.25 + .15 * a)); cx.stroke()
        mark(px.x, py.x, rx + lw + 2)
      } else if (rs === 'halo') {
        const hr = rx * 1.45
        cx.save(); cx.translate(px.x, py.x); cx.rotate(ang); cx.scale(1, ry / rx)
        const g = cx.createRadialGradient(0, 0, 0, 0, 0, hr)
        g.addColorStop(0, rgba(col, Math.min(1, fa * .95)))
        g.addColorStop(.5, rgba(col, Math.min(1, fa * .42)))
        g.addColorStop(1, rgba(col, 0))
        cx.beginPath(); cx.arc(0, 0, hr, 0, TAU); cx.fillStyle = g; cx.fill()
        cx.restore()
        mark(px.x, py.x, hr + 3)
      } else if (rs === 'dash') {
        cx.save(); cx.translate(px.x, py.x); cx.rotate(ang + dashAng); cx.scale(1, ry / rx)
        cx.beginPath(); cx.arc(0, 0, rx, 0, TAU)
        cx.fillStyle = rgba(col, fa * .12); cx.fill()
        cx.setLineDash([Math.max(4, rx * .36), Math.max(4, rx * .26)])
        cx.lineCap = 'round'; cx.lineWidth = lw; cx.strokeStyle = rgba(acc, Math.min(1, fa * 1.3 + .15 * a)); cx.stroke()
        cx.restore()
        mark(px.x, py.x, rx + lw + 3)
      }
    }

    function drawDot(a) {
      if (cfg.dot_on === false && cfg.ring_on !== false) return
      const d = 2 * DOT * Math.max(0, dot.x), b = Math.max(0, Math.min(1, bar.x))
      const w = d + (2 - d) * b, h = d + (19 - d) * b
      if (w <= .2 || h <= .2) return
      cx.save()
      if (cfg.dot_glow !== false) { cx.shadowColor = rgba(C.accent, .75 * (1 - b) * a); cx.shadowBlur = 5 * dpr }
      const shape = cfg.dot_shape || 'circle'
      if (b > .25 || shape === 'circle') {
        pill(mx, my, w, h); cx.fillStyle = rgba(mix(C.dot, C.accent, b), a); cx.fill()
      } else if (shape === 'ring') {
        const r = Math.max(1.2, w * .48), lw = Math.max(1.4, w * .24)
        cx.beginPath(); cx.arc(mx, my, r, 0, TAU); cx.lineWidth = lw; cx.strokeStyle = rgba(C.dot, a); cx.stroke()
      } else if (shape === 'diamond') {
        const r = w * .56, cr = r * .28
        cx.translate(mx, my); cx.rotate(Math.PI / 4)
        cx.beginPath()
        if (cx.roundRect) cx.roundRect(-r, -r, r * 2, r * 2, cr); else cx.rect(-r, -r, r * 2, r * 2)
        cx.fillStyle = rgba(C.dot, a); cx.fill()
      } else if (shape === 'star') {
        drawStarShape(mx, my, w * .85)
        cx.fillStyle = rgba(C.dot, a); cx.fill()
      }
      cx.restore()
      mark(mx, my, Math.max(w, h) + 10)
    }

    function draw(now) {
      if (was) cx.clearRect(was[0], was[1], was[2] - was[0], was[3] - was[1])
      box = null
      const a = Math.max(0, Math.min(1, vis.x))
      if (a > .003) {
        drawTrail(now, a * (1 - bar.x))
        drawRing(a)
        if (sh.x > .01) {
          const l = 5 * Math.min(1, sh.x), lv = 5 * Math.max(0, Math.min(1, sv.x))
          cx.lineCap = 'round'; cx.lineWidth = 2; cx.strokeStyle = rgba(C.accent, Math.min(1, sh.x) * a)
          cx.beginPath(); cx.moveTo(px.x - l, py.x); cx.lineTo(px.x + l, py.x)
          if (lv > .05) { cx.moveTo(px.x, py.x - lv); cx.lineTo(px.x, py.x + lv) }
          cx.stroke()
          mark(px.x, py.x, Math.max(l, lv) + 4)
        }
        drawBursts(now)
        drawDot(a)
      } else { pts.length = 0; tstars.length = 0; rips.length = 0; sparks.length = 0 }
      was = box && [Math.floor(box[0]) - 1, Math.floor(box[1]) - 1, Math.ceil(box[2]) + 1, Math.ceil(box[3]) + 1]
    }

    let raf = 0, last = 0, broken = false
    const wake = () => { if (!raf && cv && !broken) { last = performance.now(); raf = requestAnimationFrame(frame) } }
    function frame(now) {
      raf = 0
      try {
        let dt = (now - last) / 1000
        last = now
        if (!(dt > 0)) dt = 0
        if (dt > .05) dt = .05
        const n = Math.ceil(dt / STEP), h = n ? dt / n : 0
        for (let i = 0; i < n; i++) for (const s of springs) advance(s, h)
        const ms = trailMs()
        const still = springs.every(resting) && !rips.length && !sparks.length && !tstars.length && (!pts.length || now - pts[pts.length - 1].t > ms)
        if (still) springs.forEach((s) => { s.x = s.to; s.v = 0 })
        draw(now)
        if (!still) raf = requestAnimationFrame(frame)
      } catch (err) {
        broken = true
        curTarget.classList.remove('cur-on'); if (cv) cv.remove()
        throw err
      }
    }

    function start() {
      if (broken) return
      if (!cv) mount()
      active = true
      curTarget.classList.add('cur-on')
    }
    function quit() {
      active = false; shown = false; down = false
      curTarget.classList.remove('cur-on')
      aim(); wake()
    }
    function appear() {
      if (shown) return
      shown = true
      px.x = mx; py.x = my; px.v = py.v = 0
      rad.x = 0; rad.v = 0
      pts.length = 0; tstars.length = 0
    }

    const toLocal = (cx0, cy0) => {
      if (!isBox) return [cx0, cy0]
      const b = host.getBoundingClientRect()
      return [cx0 - b.left, cy0 - b.top]
    }
    const onMove = (e) => {
      if (e.pointerType !== 'mouse') return
      if (!allowed()) { if (active) quit(); return }
      if (!active) { start(); kind = kindOf(e.target, host) }
      if (!active) return
      const [lx, ly] = toLocal(e.clientX, e.clientY)
      mx = lx; my = ly
      const list = e.getCoalescedEvents ? e.getCoalescedEvents() : []
      for (const c of list.length ? list : [e]) { const [cx1, cy1] = toLocal(c.clientX, c.clientY); follow(cx1, cy1, c.timeStamp) }
      if (down && !e.buttons) down = false
      if (mx < 0 || my < 0 || mx >= vw || my >= vh) { if (shown) shown = false } else appear()
      aim(); wake()
    }
    const onOver = (e) => {
      if (e.pointerType !== 'mouse' || !active) return
      const k = kindOf(e.target, host)
      if (k !== kind) { kind = k; aim(); wake() }
    }
    const onOut = (e) => {
      if (e.pointerType !== 'mouse' || !active) return
      if (isBox ? (!e.relatedTarget || !host.contains(e.relatedTarget)) : !e.relatedTarget) { shown = false; aim(); wake() }
    }
    const onDown = (e) => {
      if (e.pointerType !== 'mouse') { if (active) quit(); return }
      if (!active) return
      down = true
      if (e.button === 0 && !(cfg.morph !== false && kind === 'text') && kind !== 'hide') {
        const [lx, ly] = toLocal(e.clientX, e.clientY)
        burst(lx, ly)
      }
      aim(); wake()
    }
    const release = () => { if (down) { down = false; aim(); wake() } }
    const onDrag = () => { if (active) { shown = false; down = false; aim(); wake() } }
    const onResize = () => { if (cv) { fit(); wake() } }
    const recheck = () => { if (!allowed() && active) quit() }
    const onPage = () => {
      if (!active || !shown) return
      const [cx0, cy0] = isBox ? (() => { const b = host.getBoundingClientRect(); return [mx + b.left, my + b.top] })() : [mx, my]
      const k = kindOf(document.elementFromPoint(cx0, cy0), host)
      if (k !== kind) { kind = k; aim(); wake() }
    }

    const scope = host || window
    const overScope = host || document
    scope.addEventListener('pointermove', onMove, { passive: true })
    overScope.addEventListener('pointerover', onOver, { passive: true })
    overScope.addEventListener('pointerout', onOut, { passive: true })
    scope.addEventListener('pointerdown', onDown, { passive: true })
    addEventListener('pointerup', release, { passive: true })
    addEventListener('pointercancel', release, { passive: true })
    addEventListener('blur', release)
    addEventListener('dragstart', onDrag)
    addEventListener('resize', onResize)
    if (fine.addEventListener) { fine.addEventListener('change', recheck); calm.addEventListener('change', recheck) }
    if (!isBox) addEventListener('bb:page', onPage)
    let ro = null
    if (isBox && 'ResizeObserver' in window) { ro = new ResizeObserver(onResize); ro.observe(host) }

    return {
      setConfig(next) {
        cfg = { ...DEFAULTS, ...(next || {}) }
        const [k, c] = feelKC()
        px.k = k; px.c = c; py.k = k; py.c = c
        if (cv) { readColours(); was = null; cx.clearRect(0, 0, vw, vh) }
        aim(); wake()
      },
      destroy() {
        if (raf) { cancelAnimationFrame(raf); raf = 0 }
        scope.removeEventListener('pointermove', onMove)
        overScope.removeEventListener('pointerover', onOver)
        overScope.removeEventListener('pointerout', onOut)
        scope.removeEventListener('pointerdown', onDown)
        removeEventListener('pointerup', release)
        removeEventListener('pointercancel', release)
        removeEventListener('blur', release)
        removeEventListener('dragstart', onDrag)
        removeEventListener('resize', onResize)
        if (fine.removeEventListener) { fine.removeEventListener('change', recheck); calm.removeEventListener('change', recheck) }
        if (!isBox) removeEventListener('bb:page', onPage)
        if (ro) ro.disconnect()
        curTarget.classList.remove('cur-on')
        if (cv) { cv.remove(); cv = null; cx = null }
      },
    }
  }

  window.BBCursor = createCursor
  if (document.body && document.body.classList.contains('site')) {
    let curCfg = {}
    try { curCfg = JSON.parse((document.getElementById('site-cfg') || {}).textContent || '{}').cursor || {} } catch (e) { /* ignore */ }
    createCursor({ config: curCfg })
  }
})()
