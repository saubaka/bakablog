/* sauのblog · 前台交互：灵动岛、换页转场、搜索、阅读进度、动效。页面本身由服务端渲染，这里只做增强。 */
(() => {
  'use strict'
  const root = document.documentElement
  root.classList.add('js')
  const motionOff = root.dataset.motion === 'off'
  const lite = root.dataset.motion === 'lite'
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || motionOff
  const hover = matchMedia('(hover: hover) and (pointer: fine)').matches
  const $ = (s, r = document) => r.querySelector(s)
  const $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const save = (k, v) => { try { localStorage.setItem(k, v) } catch (e) { /* private mode */ } }
  const load = (k) => { try { return localStorage.getItem(k) } catch (e) { return null } }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const CFG = JSON.parse(($('#site-cfg') || {}).textContent || '{}')
  const SUGGEST = CFG.suggest || []
  const TILT = [-4, 3, -2, 5, -3, 2, -5, 4]
  const STAR = '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.3l6-.7z"/>'
  const CHECK = '<path d="M5 12.5l4.5 4.5L19 7.5"/>'
  const CROSS = '<path d="M7 7l10 10M17 7L7 17"/>'
  /* the page's own box; a page change puts a fresh one in its place while the old one fades (pinOld, in go) */
  let view = $('#view')
  const preview = view.dataset.preview === '1'

  /* the connection: said once as it goes, once as it comes back (say, in "the island"); then the pictures that could
     not come while it was gone are asked for again (see "pictures") */
  addEventListener('offline', () => say('网络断开了', true))
  addEventListener('online', () => { say('网络恢复了'); retryPics() })

  /* ---- page-scoped timers and listeners ------------------------------------------------------------------------- */
  let cleanups = []
  const later = (fn, ms) => { const id = setTimeout(fn, ms); cleanups.push(() => clearTimeout(id)); return id }
  const every = (fn, ms) => { const id = setInterval(fn, ms); cleanups.push(() => clearInterval(id)) }
  const stopPage = () => { cleanups.forEach((f) => f()); cleanups = [] }

  /* ---- one frame of work per scroll: every handler measures first, then all of them write, so the page is laid out
     once per frame instead of once per handler (reading after a write forces the browser to lay out again) ---------- */
  const readers = new Set()
  let scrollQueued = false
  const scrollFrame = () => {
    scrollQueued = false
    const writes = []
    readers.forEach((r) => { const w = r(); if (w) writes.push(w) })
    writes.forEach((w) => w())
  }
  const askFrame = () => { if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(scrollFrame) } }
  addEventListener('scroll', askFrame, { passive: true })
  addEventListener('resize', askFrame)
  /* a reader returns the write it wants, or nothing; page readers go away with the page */
  const onFrame = (read, page = true) => { readers.add(read); if (page) cleanups.push(() => readers.delete(read)) }

  /* ---- entrance (site.css "rise"; the cover and the stacked cards of the home page have their own) -----------------
     Every block keeps the theme's own way in: it rises 22 px out of a 6 px blur, a little smaller, in 0.9 s. What is
     decided here is only when, in reading order:
     - blocks side by side (a row of the grid, the contents beside a post) are a band: the one on the right comes 70 ms
       after the one on its left; a band comes 50 ms after the band above it (35 ms from the 9th on), and not before
       the band above has begun its last row of parts (so the page is read down in one sweep, not a row of bare cards
       first). Before, the blocks went by their order in the page, 50 ms apart up to the 8th: the rest came in at once,
       and the contents beside a post after paragraphs below them
     - a block made of several parts (a card: its picture, title, excerpt, date; the head of the blog: the title, the
       count, the switch) lets them rise after it has started (110 ms), row by row 70 ms apart and left to right 25 ms
       apart (a wide row ends before the next begins; 35 ms from the page's 9th row on); a small box (a field, a row of
       chips) 90 ms before its own parts. They rise as the fields of the login page do (rise, 0.8 s), without a blur of
       their own: the block's is over them. Each to its own resting look (a part faded on purpose stays faded)
     - what is below the screen comes in as it is scrolled to: with 滚动动效 on, by the scroll as before; else in the
       scroll frame, as before (no IntersectionObserver: while an observer has anything to watch, Chrome runs the main
       thread every frame for as long as any animation plays; same line as before, the top edge above 92% of the screen)
     With 滚动动效 on, a block on screen is the scroll's at once (.sv) and its timed rise is played over that by script,
     from hidden to whatever the scroll gives it, live: the end of the animation is left open, and the browsers take the
     value under it there. A block low on the screen ends part way in, as the scroll shows it, scrolling meanwhile is
     followed, and there is no moment where the block is handed over (handed over once its rise was done, a block low
     on the screen dropped from whole to its place in the band in one frame) */
  const pending = new Set()
  const BAND_STEP = 50, BAND_FAST = 35, FAST_AFTER = 8, SIDE_LAG = 70, PARTS_START = 110, BOX_LEAD = 90
  const ROW_STEP = 70, ROW_FAST = 35, SAME_ROW = 25, AFTER_WIDE = 45, BAND_LEAD = 40, MAX_PARTS = 48
  const EASE = 'cubic-bezier(.22, 1, .36, 1)'
  /* rise and rise-f of site.css, for the script: the end left open */
  const RISE = [{ offset: 0, opacity: 0, translate: '0 22px', scale: '.97' }]
  const RISE_F = [{ filter: 'blur(6px)' }, { offset: .6, filter: 'blur(0px)' }, { filter: 'none' }]
  const FADE = [{ offset: 0, opacity: 0 }]
  /* the parts of a block, in the order they are read. A block that is itself text (a paragraph, a title, a block of
     the post) has none, nor one whose parts have a way in of their own (the heads of the home page's sections) */
  const PART = 'h1, h2, h3, h4, p, label, small, time, b, strong, button, input, textarea, select, li, img, svg, pre, blockquote, figure, table, .btn, .chip, .seg, .art, .tcov, .kao, .meta, .around a'
  const NO_PARTS = '.sec__head--ic, .hero, .name, .cap, .prose *, .row, .year'
  const textIn = (el) => { for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) return true; return false }
  const boxed = (cs) => !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.backgroundColor) || cs.boxShadow !== 'none' || (cs.backdropFilter && cs.backdropFilter !== 'none')
    || ['Top', 'Right', 'Bottom', 'Left'].some((s) => parseFloat(cs['border' + s + 'Width']) > 0 && cs['border' + s + 'Style'] !== 'none')
  function partsOf(block) {
    if (/^(P|H[1-6]|LI|PRE|BLOCKQUOTE|FIGURE|TABLE|UL|OL|IMG)$/.test(block.tagName) || textIn(block) || block.matches(NO_PARTS) || block.closest('.prose')) return []
    const out = []
    const visit = (el, owner) => {
      for (const c of el.children) {
        if (out.length >= MAX_PARTS) return
        if (c.matches('[data-in], script, template, .sr, .vh')) continue
        const cs = getComputedStyle(c)
        if (cs.display === 'contents') { visit(c, owner); continue }
        /* nothing laid out, faded on purpose (an arrow shown on hover), or laid over the rest (a tag, a light): left as it is */
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < .05 || cs.position === 'absolute' || cs.position === 'fixed') continue
        /* its resting look, copied now: the style object is live, and read again after a part has been started it
           would make the browser work the styles out once more for each part */
        const p = { el: c, owner, to: { opacity: +cs.opacity, transform: cs.transform } }
        if (c.matches(PART) || textIn(c)) { out.push(p); continue }
        /* an empty element is a part only if it is drawn (a check box made of a border) */
        if (!c.children.length) { if (boxed(cs)) out.push(p); continue }
        /* a container with a look of its own (a field, a row of chips on a tint) comes in before what is in it */
        if (boxed(cs)) { p.box = true; out.push(p); visit(c, p); continue }
        visit(c, owner)
      }
    }
    visit(block, null)
    return out.length >= 2 ? out : []
  }
  /* inside a block: row by row (an element is in a row if its middle is within the span of the row's first element or
     its top is level with it, so a button beside a title is in the title's row), left to right in a row */
  function sweep(rects, rowsBefore) {
    const order = rects.map((r, i) => ({ r, i })).sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left)
    const rows = []
    for (const e of order) {
      const mid = (e.r.top + e.r.bottom) / 2, row = rows.slice(-2).find((x) => (mid >= x.top && mid <= x.bottom) || Math.abs(e.r.top - x.top) < 12)
      if (row) row.items.push(e); else rows.push({ top: e.r.top, bottom: Math.max(e.r.bottom, e.r.top + 1), items: [e] })
    }
    const at = new Array(rects.length).fill(0)
    let start = 0, last = 0
    rows.forEach((row, n) => {
      if (n) {
        const fast = rowsBefore + n >= FAST_AFTER, wide = (rows[n - 1].items.length - 1) * SAME_ROW
        start += Math.max(fast ? ROW_FAST : ROW_STEP, wide + (fast ? ROW_FAST : AFTER_WIDE))
      }
      row.items.sort((a, b) => a.r.left - b.r.left).forEach((e, k) => { at[e.i] = start + k * SAME_ROW; last = Math.max(last, at[e.i]) })
    })
    return { at, rows: rows.length, last }
  }
  /* when each of these blocks (all on screen) and each of their parts starts, from now. Everything is measured here, before
     anything is started: a measure between two starts would lay the page out again */
  function plan(blocks) {
    const vh = innerHeight
    const items = blocks.map((el) => ({ el, r: el.getBoundingClientRect(), float: /^(absolute|fixed|sticky)$/.test(getComputedStyle(el).position), parts: partsOf(el) }))
    for (const it of items) for (const p of it.parts) p.r = p.el.getBoundingClientRect()
    const bands = []
    for (const it of items.filter((x) => !x.float).sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left)) {
      const last = bands[bands.length - 1]
      if (!last || it.r.top >= last.bottom - 8) bands.push({ top: it.r.top, bottom: Math.min(it.r.bottom, vh), items: [it] })
      else { last.items.push(it); last.bottom = Math.max(last.bottom, Math.min(it.r.bottom, vh)) }
    }
    /* what floats beside the flow (the contents of a post) joins the band it starts beside, without stretching it */
    for (const it of items.filter((x) => x.float)) {
      let band = null
      for (const b of bands) if (b.top <= it.r.top + 8) band = b
      if (band) band.items.push(it); else bands.unshift({ top: it.r.top, bottom: it.r.top, items: [it] })
    }
    const at = new Map()
    let start = 0, end = 0, rows = 0
    bands.forEach((band, n) => {
      if (n) start = Math.max(start + (n >= FAST_AFTER ? BAND_FAST : BAND_STEP), end - BAND_LEAD)
      end = start
      let most = 0
      /* left to right by columns; a block under another one in the same column of the band waits until that one has
         begun its last row (关于: the backup under the numbers; the right column of the dashboard) */
      const done = []
      band.items.sort((a, b) => a.r.left - b.r.left || a.r.top - b.r.top).forEach((it) => {
        const left = done.filter((d) => d.it.r.right <= it.r.left + 8)
        const cols = new Set(left.map((d) => Math.round(d.it.r.left))).size
        const above = done.filter((d) => d.it.r.bottom <= it.r.top + 8 && d.it.r.left < it.r.right - 8 && d.it.r.right > it.r.left + 8)
        const t = Math.max(start + cols * SIDE_LAG, ...above.map((d) => d.last - BAND_LEAD))
        const mine = { it, last: t }
        done.push(mine)
        at.set(it.el, t)
        if (!it.float) end = Math.max(end, t)
        const leaves = it.parts.filter((p) => !p.box && p.r.width > 0 && p.r.top < vh && p.r.bottom > 0)
        if (!leaves.length) return
        const first = t + PARTS_START, s = sweep(leaves.map((p) => p.r), rows)
        leaves.forEach((p, j) => at.set(p.el, first + s.at[j]))
        /* a box comes just before its first part, the innermost first */
        const depth = (p) => (p.owner ? depth(p.owner) + 1 : 0)
        it.parts.filter((p) => p.box).sort((a, b) => depth(b) - depth(a)).forEach((box) => {
          const kids = it.parts.filter((p) => p.owner === box && at.has(p.el)).map((p) => at.get(p.el))
          if (kids.length) at.set(box.el, Math.max(t + 20, Math.min(...kids) - BOX_LEAD))
        })
        most = Math.max(most, s.rows)
        /* a block floating beside the flow does not hold up the flow under it */
        mine.last = first + s.last
        if (!it.float) end = Math.max(end, first + s.last)
      })
      rows += Math.max(1, most)
    })
    return { at, items }
  }
  /* a part rises from below into its own resting look (read in plan), so one shown faded or moved stays so after */
  const risePart = (p, delay) => p.el.animate([{ opacity: 0, transform: `translateY(22px) scale(.97)${p.to.transform === 'none' ? '' : ' ' + p.to.transform}` }, p.to], { duration: 800, delay, easing: EASE, fill: 'backwards' })
  /* A part is started a frame before its time, held hidden until then (its way in starts from nothing anyway): all
     started at once, each with its own wait, they all became layers of their own in the page's first frame, and Safari
     drew that frame late (the admin's 首页 had two more long frames for it) */
  const partQ = []
  let partTick = 0
  function queuePart(p, when) {
    p.was = p.el.style.opacity
    p.el.style.opacity = '0'
    partQ.push([when, p])
    if (!partTick) partTick = requestAnimationFrame(runParts)
  }
  function runParts(now) {
    partTick = 0
    for (let i = partQ.length - 1; i >= 0; i--) {
      const [when, p] = partQ[i]
      if (when > now + 34) continue
      partQ.splice(i, 1)
      p.el.style.opacity = p.was
      risePart(p, Math.max(0, when - now))
    }
    if (partQ.length) partTick = requestAnimationFrame(runParts)
  }
  const partsIn = (items, at, base) => {
    const t0 = document.timeline.currentTime ?? performance.now()
    for (const it of items) for (const p of it.parts) if (at.has(p.el)) queuePart(p, t0 + base + at.get(p.el))
  }
  /* base: the next page waits this long for the page before to be on its way out (go) */
  function reveal(scope, { base = 0, back = false } = {}) {
    const els = $$('[data-in]:not(.in)', scope)
    if (!els.length) return
    const vh = innerHeight, fits = els.map((el) => sfxOn && sfxFits(el) && !el.dataset.in), rects = els.map((el) => el.getBoundingClientRect())
    const on = rects.map((b, j) => b.bottom > 0 && b.top < (fits[j] ? vh : vh * .95))
    const now = els.filter((el, j) => on[j])
    /* with less motion (or coming back, a plain fade) all of it is there at once: no parts timed by script, which the
       reduced-motion rule of site.css does not reach */
    const { at, items } = back || calm ? { at: new Map(), items: [] } : plan(now)
    /* a block that can never leave the top band (a title at the very top of the page, on a phone): its way out ends at
       the top of the page, so it is whole while the page is at the top (it stayed at 0.93) */
    const band = sfxOn ? sfxBand() : 0, tops = els.map((el, j) => fits[j] && rects[j].bottom + scrollY < band ? Math.max(1, rects[j].bottom + scrollY - 1) : 0)
    /* writes from here on */
    els.forEach((el, j) => {
      if (tops[j]) el.style.setProperty('--sfx-x', tops[j] + 'px')
      if (!on[j]) { if (fits[j]) el.classList.add('in', 'sv'); else pending.add(el); return }
      const d = base + (at.get(el) || 0)
      if (fits[j]) {
        el.classList.add('in', 'sv')
        if (back) el.animate(FADE, { duration: 260, delay: base, easing: 'cubic-bezier(.4, 0, .6, 1)', fill: 'backwards' })
        else {
          el.animate(RISE, { duration: 900, delay: d, easing: EASE, fill: 'backwards' })
          el.animate(RISE_F, { duration: 900, delay: d, easing: EASE, fill: 'backwards' })
        }
      } else {
        el.style.setProperty('--d', d + 'ms')
        el.classList.add('in')
        if (back) el.classList.add('seen')
      }
    })
    partsIn(items, at, base)
  }

  /* ---- scrolling in and out (theme → 滚动动效; site.css "scrolling in and out") ----------------------------------
     A block rises out of a fade as it comes up at the bottom of the screen and lifts away as it leaves at the top, each
     time, either way; CSS scroll-driven animations do it, so no script runs while scrolling. Blocks on screen when a page
     opens rise in as before and hand over (.sv) once that is over. Left out: what has its own scroll motion (the cover,
     the stacked cards, anything sticky) and what sits in a box of its own that scrolls or clips, where the timeline
     would follow that box instead of the screen; those keep the one-time entrance. */
  const SFX = root.dataset.sfx || 'both'
  const sfxOn = SFX !== 'off' && !calm && !!(window.CSS && CSS.supports('animation-timeline: view()'))
  if (sfxOn) root.classList.add('sfx')
  /* the band at either edge where a block is on its way in or out: --sfx-d in site.css */
  const sfxBand = () => { const [part, most] = { s: [.16, 120], l: [.28, 220] }[root.dataset.sfxAmp] || [.22, 170]; return Math.min(innerHeight * part, most) }
  const boxes = new WeakMap()
  const sfxFits = (el) => {
    if (el.closest('.hero, .toc, .nc-stack')) return false
    const pos = getComputedStyle(el).position
    if (pos === 'sticky' || pos === 'fixed') return false
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      let box = boxes.get(a)
      if (box === undefined) { const cs = getComputedStyle(a); box = /auto|scroll|hidden/.test(cs.overflowX + ' ' + cs.overflowY); boxes.set(a, box) }
      if (box) return false
    }
    return true
  }
  /* below the screen (and not the scroll's): in the scroll frame as they come up, in the same reading order among them */
  onFrame(() => {
    if (!pending.size) return
    const vh = innerHeight, now = []
    pending.forEach((el) => {
      if (!el.isConnected || el.classList.contains('in')) { pending.delete(el); return }
      const b = el.getBoundingClientRect()
      if (b.top < vh * .92 && b.bottom > 0) now.push(el)
    })
    if (!now.length) return
    const { at, items } = calm ? { at: new Map(), items: [] } : plan(now)
    return () => {
      now.forEach((el) => { pending.delete(el); el.style.setProperty('--d', (at.get(el) || 0) + 'ms'); el.classList.add('in') })
      partsIn(items, at, 0)
    }
  }, false)
  /* the page can also grow or shrink without a scroll (more posts, a fold opened, fonts arriving): look again then */
  const grows = 'ResizeObserver' in window ? new ResizeObserver(askFrame) : null
  if (grows) grows.observe(view)

  /* ---- pointer effects: a soft light follows the pointer across article cards; buttons lean toward it --------------- */
  const GLOW = '.pku, .nc-card, .card, .feature'
  /* pointer moves arrive once per frame, before the hover styles are updated, so the box is measured right there;
     a value that did not change is not written again */
  const setVar = (el, k, v) => { if (el.style.getPropertyValue(k) !== v) el.style.setProperty(k, v) }
  if (hover && !calm && !lite) {
    document.addEventListener('pointermove', (e) => {
      const el = e.target.closest && e.target.closest(GLOW)
      if (!el) return
      const b = el.getBoundingClientRect()
      setVar(el, '--gx', ((e.clientX - b.left) / b.width * 100).toFixed(1) + '%')
      setVar(el, '--gy', ((e.clientY - b.top) / b.height * 100).toFixed(1) + '%')
    }, { passive: true })
  }
  /* the page under a resting pointer changed without the pointer moving (cursor.js looks again) */
  const changed = () => dispatchEvent(new Event('bb:page'))
  function pointerFx(scope) {
    if (!hover || calm || lite) return
    $$('[data-magnet]', scope).forEach((el) => {
      if (el.dataset.fx) return
      el.dataset.fx = '1'
      el.addEventListener('pointermove', (e) => { const b = el.getBoundingClientRect(); setVar(el, '--mx', ((e.clientX - b.left - b.width / 2) * .3).toFixed(1) + 'px'); setVar(el, '--my', ((e.clientY - b.top - b.height / 2) * .4).toFixed(1) + 'px') })
      el.addEventListener('pointerleave', () => { setVar(el, '--mx', '0px'); setVar(el, '--my', '0px') })
    })
  }

  /* ---- pictures (site.css "pictures on their way") ------------------------------------------------------------------
     Every picture in a frame (.art), the home cover's aside, which has an entrance of its own. One already at hand shows
     as it is. One still coming keeps a pale blue in its place; the light passing over the blue runs only while the frame
     is on screen (checked in the scroll frame, see reveal: no observer), and starts in step with the others. When the
     picture has come, it is measured with the rest in the next scroll frame: in sight, it is decoded and fades up out of
     the blue as it settles in; out of sight, it just shows, without an entrance nobody would see (while the home cover
     opened, pictures settling below it left holes in the cover for a frame or two).
     Pictures that came are held on to (a few dozen), so a page drawn again with them, say going back, has them
     complete the moment it is put in instead of waiting a moment behind the blue. The files themselves stay in the
     browser's cache for good: a picture never changes under its address (a replaced one gets a new one), so the server
     says they never go stale */
  const SWEEP = 2400
  const held = new Map(), waiting = new Map(), ready = new Map()
  const holdPic = (im) => {
    const s = im.currentSrc || im.src
    if (!s || !im.naturalWidth || held.has(s)) return
    held.set(s, im)
    if (held.size > 60) held.delete(held.keys().next().value)
  }
  const inStep = (el) => el.style.setProperty('--ph', -Math.round(performance.now() % SWEEP) + 'ms')
  function came(im) {
    const box = im.parentElement, since = box && waiting.get(box)
    if (since === undefined) return
    waiting.delete(box)
    if (!im.naturalWidth) { box.classList.remove('lzw', 'lzv'); box.classList.add('lze'); return }
    holdPic(im)
    /* a card's picture flying in takes this one's place: it is hidden until the copy lands (land), and must be whole
       by then, not still under the blue for a frame */
    if ('land' in box.dataset) { settle(box, false, since); return }
    ready.set(box, [since, im])
    askFrame()
  }
  function settle(box, on, since) {
    box.classList.remove('lzw', 'lzv')
    if (!on || !box.isConnected || 'land' in box.dataset) return
    const k = calm || performance.now() - since < 260 ? 'lzq' : 'lzi'
    box.classList.add(k)
    setTimeout(() => box.classList.remove(k), k === 'lzq' ? 340 : 1000)
  }
  const watchPic = (im) => {
    const box = im.parentElement
    box.classList.remove('lze')
    box.classList.add('lzw')
    waiting.set(box, performance.now())
    im.addEventListener('load', () => came(im), { once: true })
    im.addEventListener('error', () => came(im), { once: true })
  }
  function pics(scope) {
    let more = false
    $$('.art > img', scope).forEach((im) => {
      if (im.classList.contains('lz') || im.closest('.hero')) return
      im.classList.add('lz')
      const box = im.parentElement
      if (im.complete) { if (im.naturalWidth) holdPic(im); else box.classList.add('lze'); return }
      watchPic(im)
      more = true
    })
    if (more) askFrame()
  }
  /* the connection came back: every picture that could not come (.lze) is asked for again, under the same address
     (setting it again starts a new request; a new address would only put a second copy in the cache) */
  function retryPics() {
    const broken = $$('.lze > img.lz')
    broken.forEach((im) => {
      watchPic(im)
      const set = im.getAttribute('srcset')
      if (set) im.setAttribute('srcset', set)
      im.setAttribute('src', im.getAttribute('src'))
    })
    if (broken.length) askFrame()
  }
  onFrame(() => {
    if (!waiting.size && !ready.size) return
    const vh = innerHeight, flip = [], come = []
    const seen = (box) => { const b = box.getBoundingClientRect(); return b.width > 0 && b.bottom > 0 && b.top < vh }
    waiting.forEach((t, box) => {
      if (!box.isConnected) { waiting.delete(box); return }
      const on = seen(box)
      if (on !== box.classList.contains('lzv')) flip.push([box, on])
    })
    ready.forEach(([since, im], box) => come.push([box, box.isConnected && seen(box), since, im]))
    ready.clear()
    /* one in sight is decoded before the blue lifts, so it never shows half drawn; one out of sight is left for the
       browser to decode when it is needed, as before: decoding them all at once took the raster threads away from the
       home cover while it opened, and it showed holes for a frame or two */
    if (flip.length || come.length) return () => {
      flip.forEach(([box, on]) => { if (on) inStep(box); box.classList.toggle('lzv', on) })
      come.forEach(([box, on, since, im]) => {
        if (!on || !im.decode) { settle(box, on, since); return }
        const done = () => settle(box, true, since)
        im.decode().then(done, done)
      })
    }
  }, false)

  /* ---- navigation: the old page fades out on the live page while the next one loads, then the next one rises in ------
     Not a view transition: in Safari its picture of the old page was cut away at once instead of fading, the new page
     under it was redrawn only every few frames until the end, and a card's picture flying into the post stuttered and
     doubled. A card's picture still flies into its post, and back into its card: a copy of it, moved here by hand. */
  const onScreen = (b) => b.width > 0 && b.bottom > 0 && b.top < innerHeight
  /* --ease-out, cubic-bezier(.22, 1, .36, 1), as a function: for pictures moved frame by frame (land, zoom) */
  const glideEase = (x) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    const bz = (t, a, b) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t
    let lo = 0, hi = 1, t = x
    for (let i = 0; i < 24; i++) { const v = bz(t, .22, .36); if (Math.abs(v - x) < 1e-5) break; if (v < x) lo = t; else hi = t; t = (lo + hi) / 2 }
    return bz(t, 1, 1)
  }
  /* the time a picture moved frame by frame has been on its way, for its easing. A frame that came late moves it on
     by about a frame and a half, not by all the time that went by: in Safari the first frame after a picture is opened
     or closed large, or a new page is put in, can take 40 to 80 ms (the blur of the backdrop and the veil drawn
     again), and the picture jumped a good part of its way at once. A screen that is slow all along still gets its
     whole time (gap follows the usual frame) */
  const pace = () => {
    let at = 0, last = 0, gap = 1000 / 60
    return (t) => {
      if (last) { const d = t - last; at += Math.min(d, gap * 1.5); gap += (Math.min(d, 50) - gap) * .2 }
      last = t
      return at
    }
  }
  function lift(el) {
    const img = el && $('img', el)
    if (!img || !img.complete || !img.naturalWidth) return null
    const b = el.getBoundingClientRect()
    if (!onScreen(b)) return null
    const g = document.createElement('div'), c = document.createElement('img')
    g.className = 'fly'
    /* placed on the page, not the screen: scrolled while the old page fades, it goes along with the picture */
    g.style.cssText = `left:${b.left + scrollX}px;top:${b.top + scrollY}px;width:${b.width}px;height:${b.height}px;border-radius:${getComputedStyle(el).borderRadius}`
    c.alt = ''; c.decoding = 'sync'; c.src = img.currentSrc || img.src; c.style.objectPosition = img.style.objectPosition
    g.append(c)
    document.body.append(g)
    el.style.visibility = 'hidden'
    return g
  }
  /* a copy that is not landing fades where it is on the page */
  const drop = (g) => {
    if (!g) return
    g.classList.add('out'); setTimeout(() => g.remove(), 300)
  }
  /* the copy stays where it is on the screen while the page under it is swapped and scrolled: read before, put after */
  const hold = (g) => {
    if (!g) return () => {}
    const b = g.getBoundingClientRect()
    return () => { g.style.left = b.left + scrollX + 'px'; g.style.top = b.top + scrollY + 'px' }
  }
  /* to where the picture sits on the new page; it shows there once the copy has arrived and its own image is ready.
     Moved frame by frame toward where the picture is in that frame, not where it was when the flight began: a card may
     still be rising in (the copy landed where the card was, and the picture appeared a little further, a jump at the
     end). On the page, not the screen: scrolled on the way, copy and picture go up together (fixed to the screen, the
     copy stayed behind while the picture went on). An ease-out that does not overshoot: the spring went past the
     picture and came back, which read as a roll back */
  function land(g, el) {
    const b0 = el && el.getBoundingClientRect()
    if (!b0 || !onScreen(b0)) { if (el) delete el.dataset.land; drop(g); return }
    el.style.visibility = 'hidden'
    const from = { x: parseFloat(g.style.left), y: parseFloat(g.style.top), w: parseFloat(g.style.width), h: parseFloat(g.style.height), r: parseFloat(g.style.borderRadius) || 0 }
    const toR = parseFloat(getComputedStyle(el).borderRadius) || 0
    const img = $('img', el)
    let ready = !img
    if (img) (img.complete ? Promise.resolve() : new Promise((r) => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); setTimeout(r, 2000) })).then(() => img.decode().catch(() => {})).then(() => { ready = true })
    const clock = pace(), D = 640
    const step = (now) => {
      if (!g.isConnected) { el.style.visibility = ''; delete el.dataset.land; return }
      const k = Math.min(1, clock(now) / D), p = glideEase(k), b = el.getBoundingClientRect()
      g.style.left = from.x + (b.left + scrollX - from.x) * p + 'px'
      g.style.top = from.y + (b.top + scrollY - from.y) * p + 'px'
      g.style.width = from.w + (b.width - from.w) * p + 'px'
      g.style.height = from.h + (b.height - from.h) * p + 'px'
      g.style.borderRadius = from.r + (toR - from.r) * p + 'px'
      if (k < 1 || !ready) { requestAnimationFrame(step); return }
      el.style.visibility = ''; delete el.dataset.land; g.remove()
    }
    requestAnimationFrame(step)
  }
  /* the next page starts loading when the pointer rests on a link, so it is usually there by the time the old page has
     faded out */
  const early = new Map()
  /* a page asked for: its address after any redirect, whether the server answered well, and its HTML */
  const fetchPage = (url) => fetch(url, { headers: { 'X-Requested-With': 'fetch' } }).then(async (r) => ({ url: r.url, ok: r.ok, html: await r.text() }))
  const getPage = (url) => {
    const hit = early.get(url)
    early.delete(url)
    if (hit && Date.now() - hit.at < 15000) return hit.p
    return fetchPage(url)
  }
  const SKIP = /^\/(admin|media|og|static|sitemap\.xml|robots\.txt|api)(\/|$)/
  function intercept(a, e) {
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false
    if (a.target || a.hasAttribute('download') || a.origin !== location.origin || SKIP.test(a.pathname)) return false
    if (a.pathname === location.pathname && a.search === location.search && a.hash) return false
    return !preview
  }
  /* every history entry gets a key; the scroll of a page is remembered under its key when we leave it, so going back
     (the arrow on a post, or the browser's back) lands where the reader was */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  const keyOf = () => (history.state && history.state.k) || ''
  const newKey = () => 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
  if (!keyOf()) history.replaceState({ ...(history.state || {}), k: newKey() }, '')
  let curKey = keyOf()
  /* the address of the page on screen (going back, the address bar already shows the next one) */
  let shownAt = location.href
  const scrolls = new Map()
  /* posts added with "load more" are kept per entry too, and put back before the scroll is restored */
  const extras = new Map()
  const putBack = () => {
    const x = extras.get(curKey), list = $('#list', view), more = $('.more', view)
    if (!x || !list || !more) return
    list.insertAdjacentHTML('beforeend', x.html)
    more.dataset.offset = x.offset
    if (x.done) $('.more__btn', more)?.remove()
  }
  /* the pages of this visit as the server sent them, by history entry: going back or forward draws the page from here
     at once, as the browser's own back does, instead of a blank screen while it is asked for again. Kept for 10
     minutes; the first page is the one in the document, taken before it was set up (init) */
  const kept = new Map()
  const keep = (k, res) => { kept.delete(k); kept.set(k, { res, at: Date.now() }); if (kept.size > 24) kept.delete(kept.keys().next().value) }
  const bare = (u) => String(u).split('#')[0]
  if (!preview) keep(curKey, { url: location.href, ok: true, html: '<!doctype html>' + document.documentElement.outerHTML })
  /* the island's item for a page, so its pill moves at the click rather than once the page is there */
  const navOf = (u) => { const p = new URL(u, location.href).pathname; return p === '/' ? 'home' : /^\/(blog|post)(\/|$)/.test(p) ? 'blog' : 'search' }
  /* a light blue ring in the middle of the screen, the admin's: only when the next page takes more than 300 ms, and
     gone the moment it is there (the content is never held back for it) */
  let ring = null, ringT = 0, ringOut = null
  function waitRing(on) {
    if (on) {
      if (!ring) {
        ring = document.createElement('div')
        ring.className = 'v-load'; ring.hidden = true; ring.setAttribute('aria-hidden', 'true')
        ring.innerHTML = '<span class="v-load__ring"><svg class="v-load__track" viewBox="0 0 48 48"><circle cx="24" cy="24" r="19"/></svg><span class="v-load__a"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="19" pathLength="100"/></svg></span><span class="v-load__b"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="19" pathLength="100"/></svg></span></span>'
        document.body.append(ring)
      }
      clearTimeout(ringT); if (ringOut) { ringOut.cancel(); ringOut = null }
      ring.hidden = false; ring.classList.remove('out'); void ring.offsetWidth; ring.classList.add('in')
      return
    }
    if (!ring || ring.hidden || ring.classList.contains('out')) return
    /* it goes from where its way in has got to: shown a moment before the page came, its way out started from whole
       and it flashed up before it went */
    const r = $('.v-load__ring', ring), cs = getComputedStyle(r)
    ringOut = r.animate([{ opacity: +cs.opacity, scale: cs.scale }, { opacity: 0, scale: .7 }], { duration: 260, easing: 'cubic-bezier(.55, 0, .7, .2)', fill: 'forwards' })
    ring.classList.remove('in'); ring.classList.add('out')
    ringT = setTimeout(() => { ring.hidden = true; ring.classList.remove('out'); if (ringOut) { ringOut.cancel(); ringOut = null } }, 280)
  }
  /* The page on screen stays as it is while the next one loads (inert and out of the pointer's way): past 300 ms it
     dims and the ring shows; past 1.2 s it fades out as pages always did, leaving the ring. When the next page is there
     the old one, if still there, is pinned where it is on the screen and fades out with its own fade (v-leave, 180 ms)
     over a fresh #view, in which the next page comes in 90 ms later: each page goes once and comes once. Before, the old
     page faded at the click and the next one waited for the fade (or, in v0.3.39, came in over a page already gone).
     The pinned page keeps the id for the moment, so its own styles (#view[data-page]) still hold for it; the fresh one
     comes first, so #view finds it. Its fade starts here, from the start: restarted part way, Safari showed a frame of
     it darker */
  const DIM_AFTER = 300, HOLD_CAP = 1200, AFTER_LEAVE = 90
  const foot = $('.site > .foot')
  function pinOld() {
    const old = view, r = old.getBoundingClientRect(), fresh = old.cloneNode(false)
    fresh.classList.remove('v-leave', 'v-hold', 'v-wait'); fresh.removeAttribute('style'); fresh.removeAttribute('inert'); fresh.removeAttribute('aria-hidden')
    /* the footer under a short page is on screen: a copy of it goes with the old page, the footer itself comes back
       under the next page once that is in (it jumped from the middle of the screen to the bottom of the next page) */
    const fr = foot && foot.getBoundingClientRect()
    let copy = null
    if (fr && fr.bottom > 0 && fr.top < innerHeight) {
      copy = foot.cloneNode(true)
      copy.setAttribute('aria-hidden', 'true')
      Object.assign(copy.style, { position: 'fixed', left: fr.left + 'px', top: fr.top + 'px', width: fr.width + 'px', margin: '0', zIndex: '1', pointerEvents: 'none', transition: 'none' })
    }
    old.before(fresh)
    Object.assign(old.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: '0', zIndex: '1' })
    old.inert = true; old.setAttribute('aria-hidden', 'true')
    if (copy) document.body.append(copy)
    /* its fade starts with the first frame drawn after the next page is put in. Started here, the drawing of the next
       page (a long frame in Safari, longer for the homepage's cover) used up part of its 180 ms before it was first
       shown: the old page went from whole to half, or to nothing, in one frame */
    requestAnimationFrame(() => {
      old.classList.add('v-leave')
      if (copy) copy.animate([{ opacity: 0 }], { duration: 180, easing: 'cubic-bezier(.4, 0, .6, 1)', fill: 'forwards' })
    })
    const end = () => { old.remove(); if (copy) copy.remove() }
    old.addEventListener('animationend', (e) => { if (e.target === old) end() })
    setTimeout(end, 400)
    if (grows) { grows.unobserve(old); grows.observe(fresh) }
    view = fresh
  }
  /* the footer, hidden while the next page goes in, comes back under it (site.css .v-foot) */
  const footBack = () => { if (!foot) return; foot.classList.add('v-foot'); void foot.offsetWidth; requestAnimationFrame(() => foot.classList.remove('v-foot')) }
  let navSeq = 0, flying = null
  /* art: the picture of the card that was clicked. The next page is asked for at once (or taken from the pages already
     seen); the island's pill moves at the click */
  async function go(url, push = true, art = null) {
    const seq = ++navSeq
    const leaving = curKey, leftAt = scrollY
    const from = view.dataset.page === 'post' ? $('.post', view)?.dataset.slug : null
    const dest = new URL(url, location.href), toPost = /^\/post\//.test(dest.pathname)
    drop(flying); flying = null
    const hit = !push && kept.get(keyOf())
    const page = hit && Date.now() - hit.at < 600000 && bare(hit.res.url) === bare(dest.href) ? Promise.resolve(hit.res) : getPage(url)
    const was = view.dataset.page === 'post' ? 'blog' : view.dataset.page
    setNav(navOf(dest.href))
    /* the picture that flies: the card's, into its post; or the post's own, leaving it for a page that may have its
       card (home, the blog); to any other page it only floated alone over the page and faded */
    const cards = dest.pathname === '/' || dest.pathname === '/blog'
    const src = calm ? null : art || (from && !toPost && cards ? $('.post__head .cover-hero', view) : null)
    const v = view
    if (!calm) { flying = lift(src); $('.back', v)?.classList.add('out') }
    v.inert = true; v.classList.add('v-hold')
    const dimAt = setTimeout(() => { if (seq === navSeq && v.isConnected) { v.classList.add('v-wait'); waitRing(true) } }, DIM_AFTER)
    const capAt = calm ? 0 : setTimeout(() => { if (seq === navSeq && v === view) { v.classList.add('v-leave'); root.classList.add('v-going') } }, HOLD_CAP)
    /* the click is on screen before the next page is drawn: in Safari a page there at once (kept, or asked for before)
       went in before the first frame after the click, which then came late, a jump. One frame at most */
    const shown = calm ? null : new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    /* no answer within 15 s counts as none */
    let res = null
    try { res = await Promise.race([page, wait(15000).then(() => null)]) } catch (e) { res = null }
    clearTimeout(dimAt); clearTimeout(capAt)
    if (shown) await shown
    if (seq !== navSeq) return
    waitRing(false)
    const doc = res && new DOMParser().parseFromString(res.html, 'text/html')
    const next = doc && doc.querySelector('#view')
    if (!next) {
      /* an answer that is not one of the site's pages: open it as it is */
      if (res && res.ok) { location.href = url; return }
      /* nothing came (the network, or the server down behind Cloudflare): stay on this page, which comes back as it
         was, and say so. Going back, the address bar already shows the other page: it shows this one again */
      setNav(was)
      drop(flying); flying = null
      if (src) src.style.visibility = ''
      $('.back', view)?.classList.remove('out')
      root.classList.remove('v-going')
      view.inert = false; view.classList.remove('v-hold', 'v-wait')
      if (view.classList.contains('v-leave')) {
        view.classList.remove('v-leave')
        view.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.22, 1, .36, 1)' })
      }
      if (!push) history.pushState({ k: curKey, inSite: true }, '', shownAt)
      say('页面没打开', true)
      return
    }
    closeSearch(true)
    stopPage()
    if (lbShut) lbShut(true)
    const put = hold(flying)
    /* still there (not gone at 1.2 s): it goes now, and the next page comes in as it goes */
    let base = 0, pinned = false
    if (!calm && !view.classList.contains('v-leave')) { pinOld(); pinned = true; base = push ? AFTER_LEAVE : 0 }
    view.classList.remove('v-leave', 'v-hold', 'v-wait'); view.inert = false
    view.innerHTML = next.innerHTML
    view.dataset.page = next.dataset.page
    document.title = doc.title
    const d = doc.querySelector('meta[name="description"]'), cur = $('meta[name="description"]')
    if (d && cur) cur.setAttribute('content', d.getAttribute('content'))
    scrolls.set(leaving, leftAt)
    root.classList.remove('lb-open')
    if (push) { curKey = newKey(); history.pushState({ k: curKey, inSite: true }, '', res.url); scrollTo(0, 0) } else { curKey = keyOf(); if (view.dataset.page === 'blog') { putBack(); layoutPref() } scrollTo(0, scrolls.get(curKey) || 0) }
    if (res !== (hit && hit.res)) keep(curKey, { url: res.url, ok: res.ok, html: res.html })
    put()
    shownAt = location.href
    /* where it lands: the post's picture, or the card of the post just left (only a card in sight, see land) */
    let spot = null
    if (flying) spot = view.dataset.page === 'post' ? (art ? $('.post__head .cover-hero', view) : null) : (from ? $(`[data-post="${CSS.escape(from)}"] [data-art]`, view) : null)
    if (spot) spot.dataset.land = ''
    /* going back, what was on screen just fades in (reveal, back): rising in again, the list went blank for a moment */
    enterBase = base
    init({ base, back: !push })
    enterBase = 0
    if (pinned) footBack()
    root.classList.remove('v-going')
    if (flying) { land(flying, spot); flying = null }
    view.focus({ preventScroll: true })
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a')
    if (preview && a) { e.preventDefault(); return }
    /* the arrow on a post goes back to where the reader came from; opened straight from outside, it goes to the blog */
    if (a && a.hasAttribute('data-back') && history.state && history.state.inSite && !e.metaKey && !e.ctrlKey) { e.preventDefault(); history.back(); return }
    if (!intercept(a, e)) return
    e.preventDefault()
    go(a.href, true, a.dataset.post ? $('[data-art]', a) : null)
  })
  addEventListener('popstate', () => go(location.href, false))
  const warm = (e) => {
    const a = e.target.closest && e.target.closest('a[href]')
    if (!a || preview || a.target || a.hasAttribute('download') || a.origin !== location.origin || SKIP.test(a.pathname)) return
    if ((a.pathname === location.pathname && a.search === location.search) || early.has(a.href)) return
    const p = fetchPage(a.href)
    p.catch(() => early.delete(a.href))
    early.set(a.href, { p, at: Date.now() })
    if (early.size > 12) early.delete(early.keys().next().value)
  }
  document.addEventListener('pointerover', warm, { passive: true })
  document.addEventListener('touchstart', warm, { passive: true })

  /* ---- pages --------------------------------------------------------------------------------------------------- */
  /* base: how long after now the page's way in starts (go: the page before is on its way out); the home page's opening
     waits as long (openDelay) */
  let enterBase = 0
  function init(opts = {}) {
    const page = view.dataset.page
    setNav(page === 'post' ? 'blog' : page)
    ;({ home: initHome, blog: initBlog, post: initPost, search: initSearch, lost: initLost }[page] || (() => {}))()
    pics(view)
    reveal(view, opts)
    pointerFx(view)
    changed()
  }

  function initHome() {
    const name = $('.name', view)
    initCover()
    stack()
    if (!name) return
    /* drawn again in the editor's preview: the name is there at once (see the preview below) */
    if (view.classList.contains('again')) name.classList.add('done')
    else {
      /* the name without a cover waits too, as the cover's does through --o */
      if (enterBase && !name.closest('.hero--cover')) name.style.setProperty('--nd', 80 + enterBase + 'ms')
      requestAnimationFrame(() => name.classList.add('in'))
      later(() => { name.classList.remove('in'); name.classList.add('done') }, calm || name.classList.contains('enter-none') ? 0 : nameTime(name))
    }
    let taps = [], waving = false
    const hv = hoverOf(name)
    name.addEventListener('pointerenter', () => {
      if (hv !== 'wave' || !name.classList.contains('done') || waving || calm) return
      waving = true; name.classList.add('wave')
      later(() => { name.classList.remove('wave'); waving = false }, 900)
    })
    /* jelly and swing play once through for each letter the pointer comes onto */
    if (hv === 'jelly' || hv === 'swing') name.addEventListener('pointerover', (e) => {
      const ch = e.target.closest('.ch')
      if (!ch || calm || !name.classList.contains('done') || ch.classList.contains('hv')) return
      ch.classList.add('hv')
      later(() => ch.classList.remove('hv'), hv === 'jelly' ? 800 : 940)
    })
    name.addEventListener('click', (e) => {
      const now = Date.now()
      taps = taps.filter((t) => now - t < 2200).concat(now)
      if (taps.length >= 5) { taps = []; confetti(e.clientX, e.clientY, 90) }
    })
  }
  /* the big cover: parallax while scrolling, danmaku across the top */
  function initCover() {
    const cover = $('.hero--cover', view)
    if (!cover) return
    if (enterBase) cover.style.setProperty('--o', enterBase + 'ms')
    const px = $('.cover__px', cover), down = $('.cover__down', cover)
    /* the picture not there yet: kept out of sight (site.css .cv-wait) until it has come and is decoded, so it never
       shows in one frame or half drawn. In time for the opening (within 0.45 s of its start) it just fades in on the
       way; later, its entrance plays from then (.cv-late) */
    const bg = $('.cover__bg', cover), im = px && $('img', px)
    if (bg && im && !im.complete && !calm) {
      const opens = performance.now() + openDelay()
      bg.classList.add('cv-wait')
      const come = () => {
        if (!bg.isConnected) return
        if (performance.now() - opens > 450) bg.classList.add('cv-late')
        bg.classList.remove('cv-wait')
      }
      im.addEventListener('load', () => (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(come), { once: true })
      im.addEventListener('error', () => bg.classList.remove('cv-wait'), { once: true })
    }
    if (down) down.addEventListener('click', () => scrollTo({ top: cover.offsetTop + cover.offsetHeight - 24, behavior: calm ? 'auto' : 'smooth' }))
    if (!calm && !lite) {
      onFrame(() => { const y = scrollY; if (y < cover.offsetHeight + 200) { const v = (y * .35).toFixed(1) + 'px'; return () => setVar(px, '--py', v) } })
    }
    const layer = $('.dm', cover), tog = $('.dm-tog', cover)
    if (!layer) return
    let words = []
    try { words = JSON.parse(layer.dataset.dm || '[]') } catch (e) { words = [] }
    const off = load('bb-dm') === 'off'
    layer.classList.toggle('off', off); tog.setAttribute('aria-pressed', String(!off))
    tog.addEventListener('click', () => { const on = tog.getAttribute('aria-pressed') !== 'true'; tog.setAttribute('aria-pressed', String(on)); layer.classList.toggle('off', !on); save('bb-dm', on ? 'on' : 'off') })
    if (!words.length || calm) return
    const speed = [104, 92, 112, 98], free = [0, 0, 0, 0]
    /* is the cover on screen? asked once per shot rather than kept by an observer (see reveal) */
    const seen = () => { const r = cover.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight }
    const shoot = () => {
      if (document.hidden || layer.classList.contains('off') || !seen()) return
      const lanes = innerWidth <= 640 ? 3 : 4, now = performance.now()
      const open = [...Array(lanes).keys()].filter((l) => free[l] <= now)
      if (!open.length) return
      const lane = open[Math.floor(Math.random() * open.length)], r = Math.random()
      const el = document.createElement('span')
      el.className = 'dm__p' + (r < .14 ? ' dm__p--hi' : r < .24 ? ' dm__p--y' : r < .32 ? ' dm__p--pk' : '')
      el.textContent = words[Math.floor(Math.random() * words.length)]
      el.style.setProperty('--lane', lane)
      layer.appendChild(el)
      const w = el.offsetWidth, W = cover.offsetWidth, v = speed[lane]
      free[lane] = now + (w + 60 + Math.random() * 160) / v * 1000
      const gone = () => el.remove()
      el.animate([{ transform: `translateX(${W}px)` }, { transform: `translateX(${-w - 10}px)` }], { duration: (W + w) / v * 1000, easing: 'linear' }).finished.then(gone, gone)
    }
    const start = 1700 + openDelay()
    for (let i = 0; i < 3; i++) later(shoot, start + i * 450)
    later(() => every(shoot, 1100), start)
  }
  const hoverOf = (name) => (name.className.match(/\bhv-(\w+)/) || [])[1] || 'wave'
  /* the editor shows a new hover effect once, letter by letter, as if the pointer ran along the name */
  function showHover(name) {
    const hv = hoverOf(name)
    if (hv === 'none' || calm) return
    if (hv === 'wave') { name.classList.add('wave'); later(() => name.classList.remove('wave'), 900); return }
    const hold = hv === 'jelly' ? 800 : hv === 'swing' ? 940 : 420
    $$('.ch', name).forEach((ch, i) => later(() => { ch.classList.add('hv'); later(() => ch.classList.remove('hv'), hold) }, i * 110))
  }
  /* the opening waits for the loading screen the first time; the name settles after its last letter lands */
  /* coming from another page of the site, the opening waits for that page to be on its way out (enterBase, go); the
     cover's own animations wait through --o (initCover) */
  const openDelay = () => {
    if (!root.matches('[data-fx~="boot"]:not(.booted)')) return enterBase
    const b = $('.boot')
    return b && b.dataset.sp === 's' ? 750 : b && b.dataset.sp === 'l' ? 1450 : 1050
  }
  const nameTime = (name) => (name.closest('.hero--cover') ? 380 + openDelay() : 80 + enterBase) + $$('.ch', name).length * 60 + 1500

  /* NEW ARRIVAL: each card sticks a little lower than the one before; the ones underneath shrink and fade back */
  function stack() {
    const list = $('.nc-stack', view)
    if (!list || calm || lite) return
    const cards = $$('.nc-card', list)
    /* only cards whose value changed are touched: a new --k restyles the whole card */
    const ks = cards.map(() => '')
    const read = () => {
      const r = cards.map((c) => c.getBoundingClientRect())
      const next = cards.map((c, i) => {
        let k = 0
        for (let j = i + 1; j < cards.length; j++) k += Math.min(1, Math.max(0, (r[i].bottom - r[j].top) / r[i].height))
        return Math.min(k, 3).toFixed(3)
      })
      if (next.every((v, i) => v === ks[i])) return
      return () => next.forEach((v, i) => { if (v !== ks[i]) { ks[i] = v; cards[i].style.setProperty('--k', v) } })
    }
    onFrame(read)
    const w = read(); if (w) w()
  }

  const nameHTML = (n) => [...n].map((c, i) => `<span class="ch${/[ぁ-ヿ]/.test(c) ? ' k' : ''}" aria-hidden="true" style="--i:${i};--r:${TILT[i % 8] * .6}deg">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('')

  /* the reader's list / grid choice; applied before a scroll is restored, since it changes the page height */
  function layoutPref() {
    const seg = $('.seg', view), list = $('#list', view), want = load('bb-view')
    if (!seg || !list || !want || want === (list.classList.contains('grid') ? 'grid' : 'list')) return
    list.classList.toggle('grid', want === 'grid')
    $$('[data-layout]', seg).forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.layout === want)))
  }
  function initBlog() {
    const seg = $('.seg', view), list = $('#list', view), more = $('.more', view)
    const pill = () => { const on = $('[aria-pressed="true"]', seg); seg.style.setProperty('--px', on.offsetLeft - 3 + 'px') }
    layoutPref()
    /* the pill is put under the pressed button straight away, not slid there: it starts at the left, so with the grid
       as the default it slid across every time the page opened */
    const knob = $('.seg__pill', seg)
    knob.style.transition = 'none'; pill(); void knob.offsetWidth; knob.style.transition = ''
    /* list ↔ grid, on the live page: the posts in sight fade up and away, the list takes its other shape, and they rise
       in again one after another (as pages do, see go). Not a view transition: Safari cut its picture of the old list
       away at once and showed the new one in steps. A quicker click wins */
    let shaping = 0
    const inSight = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight }
    seg.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-layout]'); if (!b || b.getAttribute('aria-pressed') === 'true') return
      $$('[data-layout]', seg).forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
      pill(); save('bb-view', b.dataset.layout)
      const grid = b.dataset.layout === 'grid', my = ++shaping
      if (calm) { list.classList.toggle('grid', grid); return }
      const parts = () => $$(':scope > .card, :scope > .year', list)
      await Promise.all(parts().filter(inSight).map((el) => el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-8px)' }], { duration: 180, easing: 'cubic-bezier(.4, 0, .6, 1)', fill: 'forwards' }).finished.catch(() => {})))
      if (my !== shaping) return
      list.classList.toggle('grid', grid)
      parts().forEach((el) => el.getAnimations().forEach((a) => { if (!(a instanceof CSSAnimation)) a.cancel() }))
      let n = 0
      parts().filter(inSight).forEach((el) => el.animate([{ opacity: 0, transform: 'translateY(18px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 560, delay: Math.min(n++, 8) * 55, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }))
    })
    /* load more, as it always went: the button folds into a spinning ring at the click, placeholders rise in one after
       another (if the posts are not there within 0.26 s, the moment they always came), the posts take their places
       and the button unfolds again, or shrinks away when there is nothing left. Nothing is held for show: the posts go
       in when they are there (it used to wait 0.52 s more, and 0.2 s for the placeholders to go). A post taking a
       placeholder's place does not come in a second time: it goes on with the placeholder's own way in where that is
       at, and the two cross-fade in place; posts with no placeholder rise in by their place (reveal) */
    more.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act="more"]'); if (!b || b.disabled) return
      const key = curKey, w = b.offsetWidth
      b.disabled = true; b.setAttribute('aria-busy', 'true')
      b.style.width = w + 'px'; void b.offsetWidth
      b.classList.add('loading'); b.style.width = b.offsetHeight + 'px'
      const offset = Number(more.dataset.offset || 0), years = $$('.year', list), after = years.length ? years[years.length - 1].dataset.year : ''
      const sk = [0, 1, 2].map((i) => `<div class="skel-card" aria-hidden="true" style="--d:${i * 90}ms"><div><div class="skel t"></div><div class="skel p"></div><div class="skel m"></div></div><div class="skel a"></div></div>`).join('')
      /* nothing back (the network, an error page, no answer in 15 s): the stand-ins go, the button comes back and can
         be pressed again. It used to keep turning for good, or put the error page into the list as if it were posts */
      let failed = false
      const req = Promise.race([
        fetch(`/blog/more?offset=${offset}&after=${encodeURIComponent(after)}`).then((r) => r.ok ? r.text().then((html) => ({ html, more: r.headers.get('X-More') === '1' })) : null),
        wait(15000).then(() => null),
      ]).catch(() => null).then((got) => { if (!got) failed = true; return got })
      const skAt = setTimeout(() => { if (!failed) { list.insertAdjacentHTML('beforeend', sk); $$('.skel-card', list).forEach(inStep) } }, calm ? 0 : 260)
      const got = await req
      clearTimeout(skAt)
      const sks = $$('.skel-card', list)
      const unfold = () => {
        b.removeAttribute('aria-busy')
        b.classList.remove('loading'); b.classList.add('settle'); b.style.width = w + 'px'
        later(() => { b.style.width = ''; b.disabled = false; b.classList.remove('settle') }, calm ? 0 : 520)
      }
      if (!got) {
        sks.forEach((s) => s.classList.add('out'))
        later(() => sks.forEach((s) => s.remove()), calm ? 0 : 200)
        unfold()
        say('没加载出来', true)
        return
      }
      const html = got.html
      const tmp = document.createElement('div'); tmp.innerHTML = html
      const nodes = [...tmp.children], cards = nodes.filter((n) => n.classList.contains('card'))
      /* read first: where each placeholder is (#list is their offset parent) and how far its way in has got */
      const was = sks.map((s) => {
        const a = s.getAnimations().find((x) => x.animationName === 'skel-in')
        return { s, l: s.offsetLeft, t: s.offsetTop, w: s.offsetWidth, h: s.offsetHeight, a: a && a.playState === 'running' ? a.currentTime : null, d: a ? a.effect.getTiming().delay : 0 }
      })
      nodes.forEach((n) => list.insertBefore(n, sks[0] || null))
      const fits = cards.map((c) => sfxOn && sfxFits(c))
      const fade = (el, k) => [...el.children].forEach((ch) => ch.animate(k ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], { duration: calm ? 0 : 280, easing: EASE, fill: k ? 'backwards' : 'forwards' }))
      was.forEach((x, i) => {
        const c = cards[i]
        Object.assign(x.s.style, { position: 'absolute', left: x.l + 'px', top: x.t + 'px', width: x.w + 'px', height: x.h + 'px', margin: '0', pointerEvents: 'none' })
        if (c) {
          /* the post is in with no way in of its own: the scroll's, as any block on screen, or simply there */
          c.classList.add('in')
          if (fits[i]) c.classList.add('sv'); else c.style.animation = 'none'
          if (x.a !== null && !calm) {
            const on = c.animate([{ offset: 0, opacity: 0, translate: '0 16px' }], { duration: 500, delay: x.d, easing: EASE, fill: 'backwards' })
            on.currentTime = x.a
          }
          fade(c, true)
        }
        fade(x.s, false)
        later(() => x.s.remove(), calm ? 0 : 300)
      })
      more.dataset.offset = offset + cards.length
      const hasMore = got.more, had = extras.get(key)
      extras.set(key, { html: (had ? had.html : '') + html, offset: more.dataset.offset, done: !hasMore })
      pics(list); reveal(list); pointerFx(list)
      if (hasMore) unfold()
      else {
        b.removeAttribute('aria-busy')
        b.classList.add('gone')
        later(() => b.remove(), calm ? 0 : 520)
      }
    })
  }

  function initPost() {
    const art = $('.post', view)
    /* the body comes in too, a paragraph at a time, not only the title and the picture */
    $$('.prose > *, .toc, .around', view).forEach((el) => el.setAttribute('data-in', ''))
    /* so do the picture and the title; the picture stays put when a card's picture is flying in to take its place */
    $$('.post__head > .art, .post__head > h1', view).forEach((el) => { if (!('land' in el.dataset)) el.setAttribute('data-in', '') })
    $('.read-title').textContent = art.dataset.title
    const h1 = $('h1', view), prose = $('.prose', view), toc = $('.toc__in', view)
    const bar = $('.ring__bar'), pct = $('.read-pct')
    let done = false
    const heads = $$('.prose h2', view), tocLinks = toc ? $$('a', toc) : [], ring = $('.ring')
    /* measure everything first, then write only what changed */
    let tocOn = -1
    const read = () => {
      const y = scrollY, vh = innerHeight
      const top = prose.getBoundingClientRect().top + y, end = top + prose.offsetHeight - vh * .6
      const atEnd = y >= document.documentElement.scrollHeight - vh - 4
      const k = atEnd ? 1 : Math.max(0, Math.min(1, (y - top + vh * .4) / (end - top + vh * .4)))
      const off = (62.83 * (1 - k)).toFixed(2), text = Math.round(k * 100) + '%'
      let burst = null
      if (k > .995 && !done && y > 200) { done = true; const b = ring.getBoundingClientRect(); if (b.width) burst = [b.left + b.width / 2, b.top + b.height / 2] }
      let on = -1, by = '', bh = ''
      if (toc) {
        on = 0
        heads.forEach((h, j) => { if (h.getBoundingClientRect().top < vh * .35) on = j })
        const a = tocLinks[on]
        if (a) { by = a.offsetTop + 'px'; bh = a.offsetHeight + 'px' }
      }
      return () => {
        setVar(bar, '--off', off)
        if (pct.textContent !== text) pct.textContent = text
        if (burst) stars(burst[0], burst[1], 10)
        if (toc) {
          /* the bold active link can change its own height: look again next frame */
          if (on !== tocOn) { tocOn = on; tocLinks.forEach((a, j) => a.classList.toggle('on', j === on)); askFrame() }
          if (by) { setVar(toc, '--by', by); setVar(toc, '--bh', bh) }
        }
        if (island.dataset.face === 'nav' && reading && !pinnedNav && !islandHover) setFace('read')
      }
    }
    onFrame(read)
    read()()
    const ob = new IntersectionObserver(([e]) => { reading = !e.isIntersecting && e.boundingClientRect.top < 0; pinnedNav = false; if (island.dataset.face !== 'search') setFace(reading && !islandHover ? 'read' : 'nav') })
    ob.observe(h1)
    cleanups.push(() => { ob.disconnect(); reading = false; if (island.dataset.face === 'read') setFace('nav') })
    if (toc) toc.addEventListener('click', (e) => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); document.getElementById(a.dataset.h).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }) })
    prose.addEventListener('click', async (e) => {
      const c = e.target.closest('.copy')
      if (c) {
        const text = $('code', c.parentNode).textContent
        const viaApi = navigator.clipboard ? Promise.race([navigator.clipboard.writeText(text).then(() => true), wait(800).then(() => false)]).catch(() => false) : Promise.resolve(false)
        let copied = await viaApi
        if (!copied) { const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); try { copied = document.execCommand('copy') } catch (err) { copied = false } t.remove() }
        /* neither way worked: the button does not claim it did */
        if (!copied) { say('没复制上', true); return }
        c.classList.add('done'); $('.cp', c).setAttribute('hidden', ''); $('.chk', c).removeAttribute('hidden'); $('span', c).textContent = '已复制'
        setTimeout(() => { c.classList.remove('done'); $('.cp', c).removeAttribute('hidden'); $('.chk', c).setAttribute('hidden', ''); $('span', c).textContent = '复制' }, 1800)
      }
      const z = e.target.closest('[data-zoom]')
      if (z) zoom(z)
    })
  }

  /* the largest file a picture has (the last width in its srcset), else the one it shows */
  function largest(im) {
    let best = '', bw = 0
    for (const part of (im.getAttribute('srcset') || '').split(',')) {
      const [u, d] = part.trim().split(/\s+/)
      const n = parseInt(d, 10)
      if (u && n > bw) { bw = n; best = u }
    }
    return best ? new URL(best, location.href).href : (im.currentSrc || im.src)
  }
  /* --spring-soft as a function (its linear() points, evenly spaced): the big picture's way in, moved frame by frame */
  let springPts = null
  const springEase = (x) => {
    if (!springPts) {
      const m = getComputedStyle(root).getPropertyValue('--spring-soft').match(/linear\(([^)]*)\)/)
      springPts = m ? m[1].split(',').map((v) => parseFloat(v)).filter((v) => !isNaN(v)) : []
      if (springPts.length < 2) springPts = [0, 1]
    }
    if (x <= 0) return 0
    if (x >= 1) return 1
    const n = springPts.length - 1, i = Math.min(n - 1, Math.floor(x * n)), f = x * n - i
    return springPts[i] + (springPts[i + 1] - springPts[i]) * f
  }
  /* a picture open large closes at once when the page changes under it (the browser's back) */
  let lbShut = null
  /* a picture opened large: the backdrop fades in and the picture grows from its place in the text to the middle, and
     back as it closes. Moved by hand frame by frame, not a view transition (in Safari the backdrop of one came and went
     in a single frame) and not a fixed animation either:
     - the way back goes to where the picture is in each frame, and on the page, not the screen: scrolled meanwhile, it
       goes along instead of landing where the picture was and jumping
     - the shadow is its own layer (.lb-shade) that fades out on the way back: on the picture itself it stayed to the
       end and went at once, and Safari cut it off while the picture moved and drew it whole only once it stopped
     - the whole picture is moved and scaled, and only the part the page shows is let through: a gallery tile shows the
       middle of it cut square, so the picture grows out of the square instead of squashing
     - it lies under the veil, the arrow, the petals and the island (site.css .lightbox): they step aside while it is
       open and come back over it as it goes back into the page */
  const LB_PAD = 64
  function zoom(el) {
    const img = $('img', el)
    if (!img || lbShut) return
    const box = document.createElement('div')
    box.className = 'lightbox'
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '图片')
    /* the picture in its own shape (site.css .lb-pic .art), first as it is on the page (at hand at once), then the
       largest file there is once it has come: a small picture on the page has a 640px copy, which went blurry large */
    const now = img.currentSrc || img.src, full = largest(img)
    const w = img.naturalWidth || +img.getAttribute('width') || 3, h = img.naturalHeight || +img.getAttribute('height') || 2
    /* the backdrop (it takes the clicks) and the picture are two layers side by side: on its way back the picture is
       put on the page (fixed → absolute) while the backdrop stays on the screen. Moved into another element instead,
       Safari decoded the large file again before the next frame and the picture stood still a quarter of a second */
    box.innerHTML = '<i class="lightbox__bg" aria-hidden="true"></i>'
    const pic = document.createElement('div')
    pic.className = 'lb-pic'
    pic.style.setProperty('--lbw', root.clientWidth + 'px')
    pic.innerHTML = `<i class="lb-shade" aria-hidden="true"></i><div class="art pic" style="--ar:${(w / h).toFixed(4)}"><img src="${esc(now)}" alt="${esc(img.alt)}"></div>`
    const shade = $('.lb-shade', pic), art = $('.art', pic), bg = $('.lightbox__bg', box)
    if (full !== now) {
      const hi = new Image()
      hi.src = full
      const swap = () => { if (pic.isConnected && hi.naturalWidth) $('img', art).src = full }
      hi.decode ? hi.decode().then(swap, () => {}) : hi.addEventListener('load', swap, { once: true })
    }
    /* the lane keeps the picture within the page on its way back (site.css .lb-lane); it is in it from the start */
    const lane = document.createElement('div')
    lane.className = 'lb-lane'
    lane.append(pic)
    document.body.append(box, lane); root.classList.add('lb-open'); changed()
    pics(pic)

    /* a place is where the whole picture is (c), the part of it that shows (v) and how round its corners are (r), on
       the screen; sh is the shadow's strength */
    const cover = getComputedStyle(img).objectFit === 'cover', rPage = parseFloat(getComputedStyle(el).borderRadius) || 0
    const onPage = () => {
      const a = el.getBoundingClientRect(), i = img.getBoundingClientRect()
      const k = cover ? Math.max(i.width / w, i.height / h) : Math.min(i.width / w, i.height / h)
      const c = { x: i.left + (i.width - w * k) / 2, y: i.top + (i.height - h * k) / 2, w: w * k, h: h * k }
      const x = Math.max(c.x, a.left), y = Math.max(c.y, a.top)
      const v = { x, y, w: Math.min(c.x + c.w, a.right) - x, h: Math.min(c.y + c.h, a.bottom) - y }
      /* the frame's round corners only where the picture reaches them (a tall one shown narrower than the text is not) */
      return { c, v, r: v.w >= a.width - 1 && v.h >= a.height - 1 ? rPage : 0, sh: 0 }
    }
    /* where it sits large, untransformed */
    const measure = () => {
      const t = pic.style.transform
      pic.style.transform = 'none'
      const b = art.getBoundingClientRect()
      pic.style.transform = t
      return { x: b.left, y: b.top, w: b.width, h: b.height }
    }
    const rBig = parseFloat(getComputedStyle(art).borderRadius) || 0
    const large = (b) => ({ c: { ...b }, v: { ...b }, r: rBig, sh: 1 })
    const lerp = (a, b, p) => a + (b - a) * p
    const mixR = (a, b, p) => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), w: lerp(a.w, b.w, p), h: lerp(a.h, b.h, p) })
    const mix = (a, b, p) => ({ c: mixR(a.c, b.c, p), v: mixR(a.v, b.v, p), r: lerp(a.r, b.r, p), sh: a.sh })
    const shift = (s, dx, dy) => ({ ...s, c: { ...s.c, x: s.c.x + dx, y: s.c.y + dy }, v: { ...s.v, x: s.v.x + dx, y: s.v.y + dy } })
    /* a place drawn with the picture laid out at b (both in the same frame: the screen, or the page) */
    const put = (s, b) => {
      const k = s.c.w / b.w
      pic.style.transform = `translate(${(s.c.x - b.x).toFixed(2)}px, ${(s.c.y - b.y).toFixed(2)}px) scale(${k.toFixed(5)})`
      const t = Math.max(0, (s.v.y - s.c.y) / k), l = Math.max(0, (s.v.x - s.c.x) / k)
      const r = Math.max(0, (s.c.x + s.c.w - s.v.x - s.v.w) / k), bt = Math.max(0, (s.c.y + s.c.h - s.v.y - s.v.h) / k)
      const rad = Math.max(0, s.r / k).toFixed(2) + 'px'
      art.style.clipPath = t + l + r + bt > .5 ? `inset(${t.toFixed(2)}px ${r.toFixed(2)}px ${bt.toFixed(2)}px ${l.toFixed(2)}px round ${rad})` : ''
      art.style.borderRadius = rad
      shade.style.inset = `${(LB_PAD + t).toFixed(2)}px ${(LB_PAD + r).toFixed(2)}px ${(LB_PAD + bt).toFixed(2)}px ${(LB_PAD + l).toFixed(2)}px`
      shade.style.borderRadius = rad
      shade.style.opacity = s.sh.toFixed(3)
    }
    const still = () => { pic.style.transform = ''; art.style.clipPath = ''; art.style.borderRadius = ''; shade.style.cssText = ''; bg.style.removeProperty('--lbk') }

    /* the way in: from where it is on the page (read again each frame) to the middle, with the soft spring */
    let cur = null, raf = 0, base = null
    if (!calm) {
      el.style.visibility = 'hidden'
      base = measure()
      cur = onPage()
      put(cur, base); bg.style.setProperty('--lbk', '0')
      const clock = pace()
      const step = (t) => {
        const ms = clock(t), k = Math.min(1, ms / 560)
        cur = mix(onPage(), large(base), springEase(k)); cur.sh = glideEase(Math.min(1, k * 1.6))
        put(cur, base)
        bg.style.setProperty('--lbk', glideEase(Math.min(1, ms / 260)).toFixed(3))
        if (k < 1) { raf = requestAnimationFrame(step); return }
        cur = null; raf = 0; still()
      }
      raf = requestAnimationFrame(step)
    }

    let shut = false
    const close = (instant = false) => {
      if (shut) return
      shut = true
      lbShut = null
      cancelAnimationFrame(raf)
      removeEventListener('keydown', key)
      root.classList.remove('lb-open'); changed()
      const done = () => { box.remove(); lane.remove(); el.style.visibility = '' }
      if (calm || instant) { done(); return }
      box.style.pointerEvents = 'none'
      /* from where it is now (still on its way in, or large), taken off the screen onto the page */
      const b = measure(), from = cur || large(b), lk = parseFloat(bg.style.getPropertyValue('--lbk')), bg0 = isNaN(lk) ? 1 : lk
      const sx = scrollX, sy = scrollY, bd = { x: b.x + sx, y: b.y + sy, w: b.w, h: b.h }, s0 = shift(from, sx, sy)
      art.style.width = b.w + 'px'; art.style.height = b.h + 'px'
      lane.style.height = root.scrollHeight + 'px'
      pic.style.left = bd.x - LB_PAD + 'px'; pic.style.top = bd.y - LB_PAD + 'px'
      pic.classList.add('lb-back')
      put(s0, bd)
      /* back into its place, or (scrolled out of sight meanwhile) fading where it is */
      const home = onScreen(el.getBoundingClientRect())
      const clock = pace(), D = home ? 520 : 300
      const step = (t) => {
        const ms = clock(t), k = Math.min(1, ms / D), p = glideEase(k)
        /* the backdrop goes evenly, along with the picture: with the picture's ease-out half of its blur went in the
           first frame or two, and the page came back sharp at once */
        const q = Math.min(1, ms / 380)
        bg.style.setProperty('--lbk', (bg0 * (1 - q * (2 - q))).toFixed(3))
        let s
        if (home) {
          s = mix(s0, shift(onPage(), scrollX, scrollY), p)
          /* the shadow is gone well before it arrives */
          s.sh = s0.sh * (1 - glideEase(Math.min(1, k / .55)))
        } else {
          const z = 1 - .05 * p, c = s0.c, v = s0.v
          const at = (q) => ({ x: c.x + c.w / 2 + (q.x - c.x - c.w / 2) * z, y: c.y + c.h / 2 + (q.y - c.y - c.h / 2) * z, w: q.w * z, h: q.h * z })
          s = { c: at(c), v: at(v), r: s0.r * z, sh: s0.sh * (1 - p) }
          pic.style.opacity = (1 - p).toFixed(3)
        }
        put(s, bd)
        if (k < 1) { raf = requestAnimationFrame(step); return }
        /* arrived: the page's own picture shows under it, and the copy fades off it (the larger file it may show, and
           the frame round the picture where it is narrower than the text, go over softly) */
        el.style.visibility = ''
        box.remove()
        if (!home) { lane.remove(); return }
        pic.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-out', fill: 'forwards' }).finished.then(() => lane.remove(), () => lane.remove())
      }
      raf = requestAnimationFrame(step)
    }
    lbShut = close
    const key = (e) => { if (e.key === 'Escape') close() }
    box.addEventListener('click', () => close()); addEventListener('keydown', key)
  }

  function initSearch() {
    const form = $('.search-page', view), input = $('input', form), q = input.value.trim()
    if (q) $$('[data-mark]', view).forEach((el) => { el.innerHTML = mark(el.textContent, q) })
    form.addEventListener('submit', (e) => { e.preventDefault(); const v = input.value.trim(); go('/search' + (v ? '?q=' + encodeURIComponent(v) : '')) })
    if (!q && !('ontouchstart' in window)) input.focus({ preventScroll: true })
  }

  function initLost() {
    const k = $('.kao', view), face = k ? k.dataset.kao : ''
    const closed = face.replace(/[•·°oO]/g, '-')
    if (closed !== face) every(() => { k.textContent = closed; later(() => { k.textContent = face }, 160) }, 2800)
  }

  /* ---- the island ---------------------------------------------------------------------------------------------- */
  const island = $('.island')
  const faces = { nav: $('.face-nav'), read: $('.face-read'), search: $('.face-search'), 'note-a': $('.face-note--a'), 'note-b': $('.face-note--b') }
  let reading = false, pinnedNav = false, islandHover = false
  function sizeTo(name) {
    const f = faces[name]
    if (name === 'search') f.style.setProperty('--sw', Math.min(560, innerWidth - 24) + 'px')
    island.style.setProperty('--iw', f.offsetWidth + 'px')
    island.style.setProperty('--ih', f.offsetHeight + 'px')
  }
  function face(name) {
    island.dataset.face = name
    Object.entries(faces).forEach(([k, f]) => { f.setAttribute('aria-hidden', String(k !== name)); f.inert = k !== name })
    sizeTo(name)
  }
  const noting = () => /^note/.test(island.dataset.face)
  /* while words show, the island keeps them: the other changes (the reading ring as the page scrolls) wait, and the
     words go back to whichever face is right then. Opening the search ends them at once */
  function setFace(name) {
    if (noting() && name !== 'search') return
    if (name === 'search') endNote(false)
    face(name)
  }

  /* ---- words from the site, in the island (say) ------------------------------------------------------------------
     Something did not work, or the connection went and came back. The island becomes the words the way it becomes the
     reading ring: it takes their size with a spring while they come in out of a blur, and goes back the same way.
     New words take the other of the two faces, so they come in over the old ones in one move instead of one capsule
     leaving as another arrives. The same words again within a few seconds are not said twice. While searching they
     show under the search box instead. Pointing at them, or a tap, ends them early. Short words only; not in the
     admin's preview of the home page. A screen reader hears them from #say */
  let noteT = 0, lastWords = '', lastAt = 0
  const restFace = () => (reading && !islandHover && !pinnedNav ? 'read' : 'nav')
  function endNote(back = true) {
    clearTimeout(noteT)
    island.classList.remove('is-bad')
    if (!back || !noting()) return
    face(restFace())
  }
  function say(words, bad = false) {
    if (preview) return
    const now = Date.now()
    if (words === lastWords && now - lastAt < 4000) return
    lastWords = words; lastAt = now
    const live = $('#say')
    if (live) { live.textContent = ''; requestAnimationFrame(() => { live.textContent = words }) }
    const mark = `<svg class="i" viewBox="0 0 24 24">${bad ? CROSS : CHECK}</svg>`
    if (island.dataset.face === 'search') { searchNote(words, mark, bad); return }
    const name = noting() && island.dataset.face === 'note-a' ? 'note-b' : 'note-a'
    const f = faces[name]
    f.classList.toggle('bad', bad)
    f.innerHTML = `<span class="ok"><i>${mark}</i></span><b>${esc(words)}</b>`
    island.classList.toggle('is-bad', bad)
    face(name)
    clearTimeout(noteT)
    noteT = setTimeout(endNote, bad ? 3600 : 2600)
  }
  let sNoteT = 0
  function searchNote(words, mark, bad) {
    $('.s-note', res)?.remove()
    const n = document.createElement('div')
    n.className = 's-note' + (bad ? ' bad' : '')
    n.innerHTML = `<i>${mark}</i>${esc(words)}`
    if (matchMedia('(max-width: 640px)').matches) res.append(n); else res.prepend(n)
    sizeTo('search')
    if (!calm) n.animate([{ opacity: 0, transform: 'translateY(6px)', filter: 'blur(4px)' }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: 420, easing: 'cubic-bezier(.22, 1, .36, 1)' })
    clearTimeout(sNoteT)
    sNoteT = setTimeout(() => {
      if (!n.isConnected) return
      const gone = () => { n.remove(); if (island.dataset.face === 'search') sizeTo('search') }
      if (calm) { gone(); return }
      n.animate([{ opacity: 1, filter: 'none' }, { opacity: 0, filter: 'blur(4px)' }], { duration: 320, easing: 'cubic-bezier(.4, 0, .6, 1)', fill: 'forwards' }).finished.then(gone, gone)
    }, 3600)
  }
  function setNav(name) {
    $$('[data-nav]', island).forEach((a) => { if (a.dataset.nav === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current') })
    const on = $('[aria-current]', island), p = $('.nav-pill')
    if (!on) { p.style.opacity = '0'; return }
    /* the first time it is simply there under its item: from nothing it slid over from the left (0.7 s) as the page
       opened on anything but the home page */
    const first = !p.style.getPropertyValue('--pw')
    if (first) p.style.transition = 'none'
    p.style.opacity = '1'; p.style.setProperty('--px', on.offsetLeft + 'px'); p.style.setProperty('--pw', on.offsetWidth + 'px')
    if (first) { void p.offsetWidth; p.style.transition = '' }
  }
  island.style.transition = 'none'
  faces.read.inert = true; faces.search.inert = true; faces['note-a'].inert = true; faces['note-b'].inert = true
  sizeTo('nav')
  requestAnimationFrame(() => requestAnimationFrame(() => { island.style.transition = '' }))
  addEventListener('resize', () => { sizeTo(island.dataset.face); setNav(view.dataset.page === 'post' ? 'blog' : view.dataset.page) })
  if (hover) {
    island.addEventListener('pointerenter', () => { islandHover = true; if (noting()) endNote(); else if (island.dataset.face === 'read') setFace('nav') })
    island.addEventListener('pointerleave', () => { islandHover = false; if (reading && island.dataset.face === 'nav') setFace('read') })
  }
  faces.read.addEventListener('click', () => { pinnedNav = true; setFace('nav'); setTimeout(() => { pinnedNav = false }, 2500) })
  island.addEventListener('click', (e) => {
    if (e.target.closest('.face-note')) { endNote(); return }
    const b = e.target.closest('[data-act]')
    if (!b) return
    if (b.dataset.act === 'search') openSearch()
  })

  /* search inside the island */
  const sform = $('.sbox'), input = $('input', sform), res = $('.sres')
  let active = -1, hits = [], typer = 0, seq = 0, timer = 0
  /* a search that could not reach the site is said once while the search stays open, not at every key */
  let warned = false
  function openSearch() {
    if (!faces.search || island.dataset.face === 'search') return
    setFace('search')
    warned = false
    setTimeout(() => input.focus({ preventScroll: true }), 80)
    typeLoop()
  }
  function closeSearch(silent) {
    if (island.dataset.face !== 'search') return
    clearTimeout(typer); input.value = ''; res.innerHTML = ''; hits = []; active = -1
    setFace(reading ? 'read' : 'nav')
    if (!silent) input.blur()
  }
  function typeLoop() {
    if (!SUGGEST.length) return
    if (calm) { input.placeholder = SUGGEST[0]; return }
    let w = 0, n = 0, dir = 1
    const step = () => {
      if (island.dataset.face !== 'search') return
      const word = SUGGEST[w]
      n += dir
      input.placeholder = [...word].slice(0, n).join('')
      let ms = dir > 0 ? 130 : 60
      if (dir > 0 && n === [...word].length) { dir = -1; ms = 1400 } else if (dir < 0 && n === 0) { dir = 1; w = (w + 1) % SUGGEST.length; ms = 300 }
      typer = setTimeout(step, ms)
    }
    input.placeholder = ''
    typer = setTimeout(step, 360)
  }
  const mark = (s, q) => { if (!q) return esc(s); const i = s.toLowerCase().indexOf(q.toLowerCase()); return i < 0 ? esc(s) : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length)) }
  async function find() {
    const q = input.value.trim(), my = ++seq
    if (!q) { draw(q, []); return }
    try {
      const r = await fetch('/api/search?q=' + encodeURIComponent(q))
      if (!r.ok) throw new Error(r.status)
      const data = await r.json()
      warned = false
      if (my === seq) draw(q, data.items || [])
    } catch (e) {
      /* offline or an error: what is there stays */
      if (my === seq && !warned) { warned = true; say('搜索没连上', true) }
    }
  }
  function draw(q, items) {
    const before = new Map($$('.hit', res).map((el) => [el.dataset.id, el.getBoundingClientRect()]))
    hits = items
    active = hits.length ? 0 : -1
    if (!q) res.innerHTML = ''
    else if (!hits.length) { if (!$('.s-empty', res)) res.innerHTML = `<div class="s-empty"><div class="kao" aria-hidden="true">${esc(CFG.kao || '(・・?)')}</div>${SUGGEST.length ? `<div class="chips">${SUGGEST.map((w, i) => `<button type="button" class="chip k${i % 3}" style="--tilt:${TILT[i % 8]}deg" data-q="${esc(w)}">${esc(w)}</button>`).join('')}</div>` : ''}</div>` }
    else res.innerHTML = hits.map((p, i) => `<a class="hit ${i === active ? 'on' : ''}" role="option" data-id="${esc(p.slug)}" href="/post/${encodeURIComponent(p.slug)}"><b>${mark(p.title, q)}</b><small>${esc(p.date)} · ${mark(p.excerpt, q)}</small></a>`).join('')
    if (!calm) $$('.hit', res).forEach((el, i) => {
      const old = before.get(el.dataset.id)
      if (old) { const dy = old.top - el.getBoundingClientRect().top; if (dy) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' }) }
      else el.animate([{ opacity: 0, transform: 'translateY(6px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: i * 30, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' })
    })
    sizeTo('search')
  }
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(find, 110) })
  res.addEventListener('click', (e) => { const c = e.target.closest('[data-q]'); if (c) { input.value = c.dataset.q; find(); input.focus() } })
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); if (!hits.length) return
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length
      $$('.hit', res).forEach((el, i) => el.classList.toggle('on', i === active))
    }
  })
  sform.addEventListener('submit', (e) => {
    e.preventDefault()
    const q = input.value.trim()
    if (hits[active]) go('/post/' + encodeURIComponent(hits[active].slug))
    else if (q) go('/search?q=' + encodeURIComponent(q))
  })
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSearch()
    const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable
    if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing)) { e.preventDefault(); openSearch() }
  })
  addEventListener('pointerdown', (e) => { if (island.dataset.face === 'search' && !island.contains(e.target)) closeSearch() })

  /* ---- particles ------------------------------------------------------------------------------------------------ */
  let cv = null, cx = null, parts = [], raf = 0
  const colors = () => { const s = getComputedStyle(root); return ['--primary', '--a1', '--a2', '--btn'].map((k) => s.getPropertyValue(k).trim()) }
  function confetti(x, y, n = 70) {
    if (calm || lite) return
    if (!cv) { cv = document.createElement('canvas'); cv.className = 'fx-canvas'; document.body.appendChild(cv); cx = cv.getContext('2d') }
    const dpr = devicePixelRatio || 1
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const c = colors()
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.2, v = 5 + Math.random() * 8; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - .5) * .35, s: 5 + Math.random() * 6, c: c[i % c.length], k: i % 3, t: 0 }) }
    if (!raf) raf = requestAnimationFrame(tick)
  }
  function tick() {
    cx.clearRect(0, 0, innerWidth, innerHeight)
    parts = parts.filter((p) => p.t < 150 && p.y < innerHeight + 30)
    for (const p of parts) {
      p.t++; p.vy += .28; p.vx *= .985; p.vy *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.globalAlpha = Math.min(1, (150 - p.t) / 40); cx.fillStyle = p.c
      if (p.k === 0) cx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66)
      else if (p.k === 1) { cx.beginPath(); cx.arc(0, 0, p.s / 2.4, 0, Math.PI * 2); cx.fill() }
      else { cx.beginPath(); for (let j = 0; j < 8; j++) { const rr = j % 2 ? p.s * .3 : p.s * .75, aa = j * Math.PI / 4; cx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr) } cx.fill() }
      cx.restore()
    }
    raf = parts.length ? requestAnimationFrame(tick) : 0
    if (!raf) cx.clearRect(0, 0, innerWidth, innerHeight)
  }
  function stars(x, y, n = 8) {
    if (calm || lite) return
    const c = colors()
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span')
      s.className = 'star'
      s.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor">${STAR}</svg>`
      s.style.left = x - 6 + 'px'; s.style.top = y - 6 + 'px'; s.style.color = c[i % 3]
      document.body.appendChild(s)
      const a = (i / n) * Math.PI * 2 + Math.random() * .4, d = 28 + Math.random() * 26
      s.animate([{ transform: 'translate(0,0) scale(.2) rotate(0deg)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) scale(1) rotate(90deg)`, opacity: 1, offset: .6 }, { transform: `translate(${Math.cos(a) * d * 1.2}px, ${Math.sin(a) * d * 1.2 + 10}px) scale(.6) rotate(140deg)`, opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.22,1,.36,1)' }).finished.then(() => s.remove())
    }
  }
  /* effects chosen in the admin: little hearts where you click, petals drifting down */
  const FX = (root.dataset.fx || '').split(' ')
  if (FX.includes('hearts') && !calm && !lite) {
    document.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('input, textarea, [contenteditable], .island')) return
      const c = colors().concat(getComputedStyle(root).getPropertyValue('--a3').trim())
      for (let i = 0; i < 5; i++) {
        const s = document.createElement('span')
        s.className = 'pfx'; s.textContent = ['♡', '✦', '✧', '♡', '★'][i]
        s.style.setProperty('--c', c[(i + Math.floor(Math.random() * 4)) % c.length]); s.style.setProperty('--s', 12 + Math.random() * 8 + 'px')
        document.body.appendChild(s)
        const a = Math.random() * Math.PI * 2, d = 34 + Math.random() * 36, gone = () => s.remove()
        s.animate([{ transform: `translate(${e.clientX - 8}px, ${e.clientY - 8}px) scale(.4)`, opacity: 1 }, { transform: `translate(${e.clientX - 8 + Math.cos(a) * d}px, ${e.clientY - 8 + Math.sin(a) * d - 18}px) scale(1) rotate(${Math.random() * 80 - 40}deg)`, opacity: 0 }], { duration: 650 + Math.random() * 250, easing: 'cubic-bezier(.22,1,.36,1)' }).finished.then(gone, gone)
      }
    })
  }
  if (FX.includes('petals') && !calm && !lite && !preview) petals()

  /* ---- falling petals (theme → 全站特效 → 落樱) ----------------------------------------------------------------------
     A petal's whole fall is worked out once when it sets off, from a small model of a light plate in moving air, and
     then played as one compositor animation of its transform; nothing runs per frame on the page. In the model:
     - most petals rock like a falling leaf: they swing from side to side along a shallow arc, banking into each swing,
       slowing at the end of it and sometimes lifting a little before they turn back; some tumble over and over and slide
       off to one side as they go; a whole blossom now and then, heavier, spins as it drops;
     - each one hangs at its own tilt and slowly turns about the vertical, so it shows its paler back now and then;
     - the air: a breeze that comes and goes, now and then a gust that is a little stronger higher up, sweeps petals along
       and makes them flutter faster; a petal takes a moment to catch up with it (lighter ones sooner) and leans into it
       meanwhile; the air is a function of the clock, so every petal on screen feels the same gust at the same time;
     - nearer petals are larger, quicker and clearer. */
  function petals() {
    const R = (a, b) => a + Math.random() * (b - a), pick = (xs) => xs[Math.floor(Math.random() * xs.length)]
    const D = Math.PI / 180, CAM = -20
    /* shapes: a notched petal, a slim curled one, a round one (20 × 24, base at the bottom) and a small blossom */
    const SHAPE = {
      a: ['M10 23.5C6.2 21.4 2.2 16.6 1.6 11.2 1.1 6.6 3.4 2.6 7 1.6 8.1 1.3 9 1.9 10 3.6 11 1.9 11.9 1.3 13 1.6 16.6 2.6 18.9 6.6 18.4 11.2 17.8 16.6 13.8 21.4 10 23.5Z', 'M10 21.6C9.8 16 9.9 10.6 10 6.2'],
      b: ['M9 23.5C6 20.5 3.6 15.4 3.8 10.4 4 5.8 6.6 2.2 10.2 1.4 11.3 1.2 12 1.9 12.6 3.4 13.4 2.2 14.3 1.9 15.2 2.4 17.4 4.6 17.2 10 15.4 14.6 13.8 18.8 11.4 22 9 23.5Z', 'M9.3 21.6C10.4 16 11.6 10.2 12.3 5.8'],
      c: ['M10 23.5C5 21.8 1 17.6.8 12 .6 6.4 3.6 2.2 8 1.8 8.9 1.7 9.5 2.1 10 2.9 10.5 2.1 11.1 1.7 12 1.8 16.4 2.2 19.4 6.4 19.2 12 19 17.6 15 21.8 10 23.5Z', 'M10 21.6C9.9 16.4 10 11 10 5.4'],
    }
    const ONE = 'M0-.4C-3.4-1.6-5.8-5-5.4-8.2-5.1-10.6-3.2-11.8-1.3-11.6-.5-11.5-.1-11 0-10.2 .1-11 .5-11.5 1.3-11.6 3.2-11.8 5.1-10.6 5.4-8.2 5.8-5 3.4-1.6 0-.4Z'
    const FLOWER = [0, 72, 144, 216, 288].map((r) => `<path d="${ONE}" transform="rotate(${r})"/>`).join('')
    const face = (k, tone, back) => k === 'f'
      ? `<svg viewBox="-12 -12 24 24"><g fill="url(#pt-${back ? 'k' : 'r'})">${FLOWER}</g><circle r="2" fill="url(#pt-o)"/></svg>`
      : `<svg viewBox="0 0 20 24"><path d="${SHAPE[k][0]}" fill="url(#pt-${back ? 'k' : tone})"/>${back ? '' : `<path class="petal__v" d="${SHAPE[k][1]}"/>`}</svg>`
    const box = document.createElement('div')
    box.className = 'petals'; box.setAttribute('aria-hidden', 'true')
    const stop = (o, v) => `<stop offset="${o}" stop-color="var(--pink-${v})"/>`
    box.innerHTML = `<svg class="petals__defs" width="0" height="0" focusable="false"><defs>
      <linearGradient id="pt-a" x1="0" y1="1" x2="0" y2="0">${stop(0, 300)}${stop(.7, 300)}${stop(1, 200)}</linearGradient>
      <linearGradient id="pt-b" x1="0" y1="1" x2="0" y2="0">${stop(0, 300)}${stop(.45, 200)}${stop(1, 200)}</linearGradient>
      <linearGradient id="pt-k" x1="0" y1="1" x2="0" y2="0">${stop(0, 300)}${stop(1, 100)}</linearGradient>
      <radialGradient id="pt-r">${stop(.2, 300)}${stop(.75, 300)}${stop(1, 200)}</radialGradient>
      <radialGradient id="pt-o">${stop(0, 50)}${stop(1, 100)}</radialGradient></defs></svg>`

    /* the air, in px/s across the screen, at a time on the petals' own clock and a height on the screen */
    const dir = Math.random() < .5 ? -1 : 1, ph = [R(0, 6.3), R(0, 6.3), R(0, 6.3)], seed = R(0, 1000)
    const hash = (n) => { const v = Math.sin(n * 127.1 + seed) * 43758.5453; return v - Math.floor(v) }
    const GL = 9
    const gust = (T) => {
      let g = 0
      for (let k = Math.floor(T / GL) - 1; k <= Math.floor(T / GL); k++) {
        if (hash(k) > .5) continue
        const s = k * GL + hash(k + .3) * (GL - 4), d = 2.5 + hash(k + .7) * 2, u = (T - s) / d
        if (u <= 0 || u >= 1) continue
        g += dir * (28 + 40 * hash(k + .9)) * (u < .35 ? Math.sin(Math.PI * u / .7) ** 2 : Math.cos(Math.PI * (u - .35) / 1.3) ** 2)
      }
      return g
    }
    const breeze = (T) => dir * (12 + 8 * Math.sin(T * 2 * Math.PI / 47 + ph[0])) + 9 * Math.sin(T * 2 * Math.PI / 15.7 + ph[1]) + 4 * Math.sin(T * 2 * Math.PI / 6.1 + ph[2])

    /* the clock stops while the page is out of sight, and the petals with it, so they do not all set off again together */
    let away = 0, hidAt = 0
    const clock = () => (performance.now() - away) / 1000
    const all = []
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { hidAt = performance.now(); all.forEach((x) => x.a && x.a.pause()) }
      else { away += performance.now() - hidAt; all.forEach((x) => x.a && x.a.play()) }
    })

    function fall(el, first) {
      const W = innerWidth, H = innerHeight, z = Math.random() ** 1.4
      const kind = Math.random() < .1 ? 'flower' : Math.random() < .22 ? 'tumble' : 'rock'
      const shape = kind === 'flower' ? 'f' : pick(['a', 'a', 'b', 'c'])
      const w = kind === 'flower' ? (14 + 9 * z) * R(.9, 1.1) : (11 + 11 * z) * R(.88, 1.12), h = kind === 'flower' ? w : w * 1.2
      el.style.cssText = `--w:${w.toFixed(1)}px;--h:${h.toFixed(1)}px;--o:${(.78 + .22 * z).toFixed(2)}`
      el.innerHTML = face(shape, Math.random() < .65 ? 'a' : 'b') + face(shape, '', true)
      const vm = (40 + 36 * z) * R(.9, 1.12) * (kind === 'flower' ? 1.3 : kind === 'tumble' ? 1.12 : 1)
      const al = R(-75, 75) * D, ca = Math.cos(al)
      const om = kind === 'tumble' ? pick([-1, 1]) * R(2.6, 4.2) : kind === 'flower' ? R(2.6, 3.4) : R(2.3, 3.6)
      const amp = kind === 'flower' ? R(4, 9) : (18 + 26 * z) * R(.7, 1.2)
      const lift = kind === 'flower' ? 0 : vm * R(.35, .85) / om
      const bm = kind === 'flower' ? R(6, 12) : R(22, 42), pitch = kind === 'flower' ? R(40, 62) : R(32, 64)
      const yaw = pick([-1, 1]) * (kind === 'flower' ? R(60, 140) : R(6, 30)), gm = R(0, 360)
      const drift = kind === 'tumble' ? Math.sign(om) * R(.35, .6) * vm * ca : 0, tau = kind === 'flower' ? 1.1 : R(.45, .9), q = R(0, 6.3)
      let x = R(-.08, 1.08) * W, y = first ? R(-.05, .9) * H : -h - R(10, 50)
      /* start upwind, so the breeze carries it across the screen rather than off it */
      if (!first) x -= dir * R(0, Math.min(W * .3, 260))
      const T0 = clock(), dt = 1 / 60, keys = []
      let t = 0, ax = breeze(T0) + gust(T0), ay = 0, f = R(0, 6.3), yw = R(0, 360)
      for (let i = 0; i < 60 * 70; i++, t += dt) {
        const T = T0 + t, g = gust(T), hx = 1 + .3 * (1 - Math.min(1, Math.max(0, y / H))), wx = (breeze(T) + g) * hx
        ax += (wx - ax) * dt / tau
        ay += (-.15 * Math.abs(g) - ay) * dt / tau
        const o = om * (1 + Math.min(.6, Math.abs(wx - ax) / 80 + Math.abs(g) / 200))
        f += o * dt
        let dx, dy, bank
        if (kind === 'tumble') {
          bank = f / D
          dx = ax + drift * (1 + .3 * Math.sin(2 * f)); dy = vm * (1 + .22 * Math.cos(2 * f)) + ay
        } else {
          const a = amp * (.8 + .2 * Math.sin(.31 * T + q))
          bank = -bm * Math.sin(f)
          dx = ax + a * ca * Math.cos(f) * o; dy = vm + ay - lift * o * Math.sin(2 * f)
        }
        bank += Math.max(-20, Math.min(20, (wx - ax) * .35))
        x += dx * dt; y += dy * dt; yw += yaw * dt
        if (i % 5 === 0) keys.push({ transform: `translate(${(x - w / 2).toFixed(1)}px,${(y - h / 2).toFixed(1)}px) rotateX(${CAM}deg) rotateY(${(al / D).toFixed(1)}deg) rotateZ(${bank.toFixed(1)}deg) rotateY(${(yw - al / D).toFixed(1)}deg) rotateX(${pitch.toFixed(1)}deg) rotateZ(${gm.toFixed(1)}deg)` })
        if (y > H + h + 20 || (x < -w - 140 && dx < 0) || (x > W + w + 140 && dx > 0)) break
      }
      const rec = all.find((r) => r.el === el)
      if (keys.length < 2) { setTimeout(() => fall(el, false), 1000); return }
      if (rec.a) rec.a.cancel()
      const an = el.animate(keys, { duration: (keys.length - 1) * 5000 / 60, easing: 'linear', fill: 'forwards' })
      if (document.hidden) an.pause()
      rec.a = an
      an.onfinish = () => fall(el, false)
    }
    const n = innerWidth > 1100 ? 20 : innerWidth > 640 ? 14 : 10
    for (let i = 0; i < n; i++) {
      const el = document.createElement('span')
      el.className = 'petal'
      box.appendChild(el)
      all.push({ el, a: null })
    }
    document.body.appendChild(box)
    /* one petal per task, so working out their falls never holds up a frame of the opening */
    all.forEach((r, i) => setTimeout(() => fall(r.el, true), 120 + i * 40))
  }

  window.BB = { toast: (text, bad) => say(text, bad) }

  /* ---- live preview inside the admin home editor -------------------------------------------------------------------- */
  if (preview) {
    let pvSeq = 0
    addEventListener('message', async (e) => {
      if (e.origin !== location.origin || !e.data) return
      const d = e.data
      if (d.type === 'home-text') {
        const name = $('.name', view), tag = $('.cap__t', view) || $('.tagline', view)
        if (name && d.name !== undefined) { name.setAttribute('aria-label', d.name); name.innerHTML = nameHTML(d.name); name.classList.remove('done', 'in'); void name.offsetWidth; name.classList.add('in'); later(() => { name.classList.remove('in'); name.classList.add('done') }, nameTime(name)) }
        if (tag && d.tagline !== undefined) tag.textContent = d.tagline
      }
      if (d.type === 'home-title' && d.title) {
        const t = d.title, name = $('.name', view), cap = $('.cap', view)
        if (name) {
          const ts = t.style === 'sticker' || !t.style ? 'rim' : t.style
          name.classList.remove('nt-rim', 'nt-solid', 'nt-thin', 'nt-halo', 'ng-none', 'ng-s', 'ng-m', 'ng-l', 'nr-s', 'nr-m', 'nr-l', 'nt-mono', 'nt-custom')
          name.classList.add(`nt-${ts}`, `ng-${t.glow || 'm'}`, `nr-${t.rim_w || 'm'}`)
          if (t.kana === false) name.classList.add('nt-mono')
          if (t.fill || t.rim || t.kana_fill || t.kana_rim || t.hover_color) name.classList.add('nt-custom')
          const vars = [['--nt-fill', t.fill], ['--nt-rim', t.rim], ['--nt-kfill', t.kana_fill], ['--nt-krim', t.kana_rim], ['--nt-hv', t.hover_color]]
          vars.forEach(([k, v]) => { if (v) name.style.setProperty(k, v); else name.style.removeProperty(k) })
        }
        if (cap) {
          cap.classList.remove('cap--glass', 'cap--tint')
          if (t.cap === 'glass' || t.cap === 'tint') cap.classList.add(`cap--${t.cap}`)
          const capc = (t.style === 'sticker' || t.style === 'thin') && t.rim ? t.rim : t.fill
          if (t.cap === 'tint' && capc) cap.style.setProperty('--nt-cap', capc); else cap.style.removeProperty('--nt-cap')
        }
      }
      const focus = (key) => { const b = key && $(`[data-block="${CSS.escape(key)}"]`, view); if (b) b.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }) }
      if (d.type === 'home-focus') focus(d.focus)
      if (d.type === 'home-reload') {
        const my = ++pvSeq
        const r = await fetch(location.href, { headers: { 'X-Requested-With': 'fetch' } })
        const html = await r.text()
        if (my !== pvSeq) return
        if (!calm) await view.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px)' }], { duration: 170, easing: 'cubic-bezier(.4, 0, .6, 1)', fill: 'forwards' }).finished.catch(() => {})
        if (my !== pvSeq) return
        const doc = new DOMParser().parseFromString(html, 'text/html')
        stopPage()
        view.classList.remove('again')
        view.getAnimations().forEach((a) => { if (!(a instanceof CSSAnimation)) a.cancel() })
        view.innerHTML = doc.querySelector('#view').innerHTML
        if (!d.focus || d.focus === 'hero') scrollTo(0, 0)
        init()
        if (d.focus && d.focus !== 'hero') focus(d.focus)
        const nm = $('.name', view)
        if (d.demo === 'hover' && nm) later(() => showHover(nm), nameTime(nm))
      }
    })
    parent.postMessage({ type: 'preview-ready' }, location.origin)
  }

  /* the veil at the top of the screen grows in over the first 56 px of scrolling; the value lives on the veil itself,
     since a variable changed on the root restyles every element on the page */
  let veilAt = -1
  const veilEl = $('.veil')
  const veil = () => { const v = Math.round(Math.min(1, Math.max(0, scrollY) / 56) * 100) / 100; if (v !== veilAt && veilEl) return () => { veilAt = v; veilEl.style.setProperty('--sp', v) } }
  onFrame(veil, false)
  const vw = veil(); if (vw) vw()
  if (root.matches('[data-fx~="boot"]:not(.booted)')) setTimeout(() => root.classList.add('booted'), 5000)

  init()
  /* the post's own parts (its picture, title, text, contents) are given their entrance here (initPost); until then
     site.css keeps them out of sight, or Chrome showed them whole for a frame or two and then made them rise in */
  root.classList.add('site-ready')
})()
