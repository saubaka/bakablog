/* saubaka BLOG · 前台交互：灵动岛、换页转场、搜索、阅读进度、动效。页面本身由服务端渲染，这里只做增强。 */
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
  const view = $('#view')
  const preview = view.dataset.preview === '1'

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

  /* ---- entrance: in view → 50 ms apart, up to 8; the rest when they come into view ---------------------------------
     The rest are checked in the scroll frame, not with an IntersectionObserver: while an observer has anything to watch,
     Chrome runs the main thread every frame for as long as any animation plays (the cover, the drifting light), only
     to keep its answers fresh. Same line as before: the top edge above 92% of the screen. */
  const pending = new Set()
  function reveal(scope) {
    const els = $$('[data-in]:not(.in)', scope)
    let i = 0
    /* measure them all, then start them: measuring between starts would lay the page out once per element */
    const vh = innerHeight, seen = els.map((el) => { const b = el.getBoundingClientRect(); return b.top < vh * .95 && b.bottom > 0 })
    els.forEach((el, j) => {
      if (seen[j]) { el.style.setProperty('--d', Math.min(i++, 8) * 50 + 'ms'); el.classList.add('in') } else pending.add(el)
    })
  }
  onFrame(() => {
    if (!pending.size) return
    const vh = innerHeight, now = []
    pending.forEach((el) => {
      if (!el.isConnected || el.classList.contains('in')) { pending.delete(el); return }
      const b = el.getBoundingClientRect()
      if (b.top < vh * .92 && b.bottom > 0) now.push(el)
    })
    if (now.length) return () => now.forEach((el) => { pending.delete(el); el.style.setProperty('--d', '0ms'); el.classList.add('in') })
  }, false)
  /* the page can also grow or shrink without a scroll (more posts, a fold opened, fonts arriving): look again then */
  if ('ResizeObserver' in window) new ResizeObserver(askFrame).observe(view)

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

  /* ---- navigation: the old page fades out on the live page while the next one loads, then the next one rises in ------
     Not a view transition: in Safari its picture of the old page was cut away at once instead of fading, the new page
     under it was redrawn only every few frames until the end, and a card's picture flying into the post stuttered and
     doubled. A card's picture still flies into its post, and back into its card: a copy of it, moved here by hand. */
  const onScreen = (b) => b.width > 0 && b.bottom > 0 && b.top < innerHeight
  function lift(el) {
    const img = el && $('img', el)
    if (!img || !img.complete || !img.naturalWidth) return null
    const b = el.getBoundingClientRect()
    if (!onScreen(b)) return null
    const g = document.createElement('div'), c = document.createElement('img')
    g.className = 'fly'
    g.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px;border-radius:${getComputedStyle(el).borderRadius}`
    c.alt = ''; c.decoding = 'sync'; c.src = img.currentSrc || img.src; c.style.objectPosition = img.style.objectPosition
    g.append(c)
    document.body.append(g)
    el.style.visibility = 'hidden'
    return g
  }
  const drop = (g) => { if (!g) return; g.classList.add('out'); setTimeout(() => g.remove(), 300) }
  /* to where the picture sits on the new page; it shows there once the copy has arrived and its own image is ready */
  function land(g, el) {
    const b = el && el.getBoundingClientRect()
    if (!b || !onScreen(b)) { if (el) delete el.dataset.land; drop(g); return }
    el.style.visibility = 'hidden'
    const to = { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px', borderRadius: getComputedStyle(el).borderRadius }
    const from = { left: g.style.left, top: g.style.top, width: g.style.width, height: g.style.height, borderRadius: g.style.borderRadius }
    const ease = getComputedStyle(root).getPropertyValue('--spring-soft').trim() || 'ease-out'
    const flight = g.animate([from, to], { duration: 620, easing: ease, fill: 'forwards' }).finished
    const img = $('img', el)
    const ready = img ? (img.complete ? Promise.resolve() : new Promise((r) => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); setTimeout(r, 2000) })).then(() => img.decode().catch(() => {})) : null
    Promise.all([flight, ready]).then(() => { el.style.visibility = ''; delete el.dataset.land; g.remove() }, () => g.remove())
  }
  /* the next page starts loading when the pointer rests on a link, so it is usually there by the time the old page has
     faded out */
  const early = new Map()
  const getPage = (url) => {
    const hit = early.get(url)
    early.delete(url)
    if (hit && Date.now() - hit.at < 15000) return hit.p
    return fetch(url, { headers: { 'X-Requested-With': 'fetch' } }).then(async (r) => ({ url: r.url, html: await r.text() }))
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
  let navSeq = 0, flying = null
  /* art: the picture of the card that was clicked */
  async function go(url, push = true, art = null) {
    const seq = ++navSeq
    const leaving = curKey, leftAt = scrollY
    const from = view.dataset.page === 'post' ? $('.post', view)?.dataset.slug : null
    const toPost = /^\/post\//.test(new URL(url, location.href).pathname)
    drop(flying); flying = null
    const page = getPage(url)
    let gone = Promise.resolve()
    if (!calm) {
      /* the picture that flies: the card's, into its post; or the post's own, leaving it for a page with its card */
      flying = lift(art || (from && !toPost ? $('.post__head .cover-hero', view) : null))
      $('.back', view)?.classList.add('out')
      view.classList.add('v-leave')
      gone = new Promise((r) => {
        const t = setTimeout(r, 260)
        view.addEventListener('animationend', function end(e) { if (e.target === view) { clearTimeout(t); view.removeEventListener('animationend', end); r() } })
      })
    }
    let res
    try { res = await page } catch (e) { location.href = url; return }
    if (seq !== navSeq) return
    const doc = new DOMParser().parseFromString(res.html, 'text/html')
    const next = doc.querySelector('#view')
    if (!next) { location.href = url; return }
    await gone
    if (seq !== navSeq) return
    closeSearch(true)
    stopPage()
    view.innerHTML = next.innerHTML
    view.dataset.page = next.dataset.page
    document.title = doc.title
    const d = doc.querySelector('meta[name="description"]'), cur = $('meta[name="description"]')
    if (d && cur) cur.setAttribute('content', d.getAttribute('content'))
    scrolls.set(leaving, leftAt)
    root.classList.remove('lb-open')
    if (push) { curKey = newKey(); history.pushState({ k: curKey, inSite: true }, '', res.url); scrollTo(0, 0) } else { curKey = keyOf(); if (view.dataset.page === 'blog') { putBack(); layoutPref() } scrollTo(0, scrolls.get(curKey) || 0) }
    /* where it lands: the post's picture, or the card of the post just left (only a card in sight, see land) */
    let spot = null
    if (flying) spot = view.dataset.page === 'post' ? (art ? $('.post__head .cover-hero', view) : null) : (from ? $(`[data-post="${CSS.escape(from)}"] [data-art]`, view) : null)
    if (spot) spot.dataset.land = ''
    init()
    /* going back, what was on screen just fades in: rising in again, the list went blank for a moment */
    if (!push) $$('[data-in].in', view).forEach((el) => el.classList.add('seen'))
    view.classList.remove('v-leave')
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
    const p = fetch(a.href, { headers: { 'X-Requested-With': 'fetch' } }).then(async (r) => ({ url: r.url, html: await r.text() }))
    p.catch(() => early.delete(a.href))
    early.set(a.href, { p, at: Date.now() })
    if (early.size > 12) early.delete(early.keys().next().value)
  }
  document.addEventListener('pointerover', warm, { passive: true })
  document.addEventListener('touchstart', warm, { passive: true })

  /* ---- pages --------------------------------------------------------------------------------------------------- */
  function init() {
    const page = view.dataset.page
    setNav(page === 'post' ? 'blog' : page)
    ;({ home: initHome, blog: initBlog, post: initPost, search: initSearch, lost: initLost }[page] || (() => {}))()
    reveal(view)
    pointerFx(view)
    changed()
  }

  function initHome() {
    const name = $('.name', view), hero = $('.hero', view), glow = $('.glow', view)
    initCover()
    stack()
    if (!name) return
    /* drawn again in the editor's preview: the name is there at once (see the preview below) */
    if (view.classList.contains('again')) name.classList.add('done')
    else {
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
    if (hover && !calm && !lite && glow) {
      hero.addEventListener('pointermove', (e) => { const b = glow.getBoundingClientRect(); setVar(glow, '--gx', e.clientX - b.left + 'px'); setVar(glow, '--gy', e.clientY - b.top + 'px'); setVar(glow, '--go', '1') })
      hero.addEventListener('pointerleave', () => setVar(glow, '--go', '0'))
    }
  }
  /* the big cover: parallax while scrolling, danmaku across the top */
  function initCover() {
    const cover = $('.hero--cover', view)
    if (!cover) return
    const px = $('.cover__px', cover), down = $('.cover__down', cover)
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
  const openDelay = () => {
    if (!root.matches('[data-fx~="boot"]:not(.booted)')) return 0
    const b = $('.boot')
    return b && b.dataset.sp === 's' ? 750 : b && b.dataset.sp === 'l' ? 1450 : 1050
  }
  const nameTime = (name) => (name.closest('.hero--cover') ? 380 + openDelay() : 80) + $$('.ch', name).length * 60 + 1500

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
    pill()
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
    /* load more: the button folds into a spinning ring, placeholders rise in one after another, then the posts take
       their places and float up in turn; the button unfolds again, or shrinks away when there is nothing left */
    more.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act="more"]'); if (!b || b.disabled) return
      const key = curKey, w = b.offsetWidth
      b.disabled = true; b.setAttribute('aria-busy', 'true')
      b.style.width = w + 'px'; void b.offsetWidth
      b.classList.add('loading'); b.style.width = b.offsetHeight + 'px'
      const offset = Number(more.dataset.offset || 0), years = $$('.year', list), after = years.length ? years[years.length - 1].dataset.year : ''
      const sk = [0, 1, 2].map((i) => `<div class="skel-card" aria-hidden="true" style="--d:${i * 90}ms"><div><div class="skel t"></div><div class="skel p"></div><div class="skel m"></div></div><div class="skel a"></div></div>`).join('')
      const [res] = await Promise.all([fetch(`/blog/more?offset=${offset}&after=${encodeURIComponent(after)}`), wait(calm ? 0 : 260).then(() => list.insertAdjacentHTML('beforeend', sk))])
      const html = await res.text()
      await wait(calm ? 0 : 520)
      const sks = $$('.skel-card', list)
      sks.forEach((s) => s.classList.add('out'))
      await wait(calm ? 0 : 200)
      const tmp = document.createElement('div'); tmp.innerHTML = html
      const nodes = [...tmp.children]
      sks.forEach((s, i) => { if (nodes[i]) s.replaceWith(nodes[i]); else s.remove() })
      nodes.slice(sks.length).forEach((n) => list.appendChild(n))
      more.dataset.offset = offset + nodes.filter((n) => n.classList.contains('card')).length
      const hasMore = res.headers.get('X-More') === '1', kept = extras.get(key)
      extras.set(key, { html: (kept ? kept.html : '') + html, offset: more.dataset.offset, done: !hasMore })
      reveal(list); pointerFx(list)
      b.removeAttribute('aria-busy')
      if (hasMore) {
        /* keeps turning while it fades out */
        b.classList.remove('loading'); b.classList.add('settle'); b.style.width = w + 'px'
        later(() => { b.style.width = ''; b.disabled = false; b.classList.remove('settle') }, calm ? 0 : 520)
      } else {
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
        if (!(await viaApi)) { const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy') } catch (err) { /* nothing more to try */ } t.remove() }
        c.classList.add('done'); $('.cp', c).setAttribute('hidden', ''); $('.chk', c).removeAttribute('hidden'); $('span', c).textContent = '已复制'
        setTimeout(() => { c.classList.remove('done'); $('.cp', c).removeAttribute('hidden'); $('.chk', c).setAttribute('hidden', ''); $('span', c).textContent = '复制' }, 1800)
      }
      const z = e.target.closest('[data-zoom]')
      if (z) zoom(z)
    })
  }

  /* a picture opened large: the backdrop fades in and the picture grows from its place in the text to the middle, and
     back as it closes; the island steps aside meanwhile. Moved by hand, not a view transition: in Safari the backdrop of
     one came and went in a single frame */
  function zoom(el) {
    const box = document.createElement('div')
    box.className = 'lightbox'
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '图片')
    const img = $('img', el)
    box.innerHTML = `<i class="lightbox__bg" aria-hidden="true"></i><div class="art pic"><img src="${img.currentSrc || img.src}" alt="${esc(img.alt)}"></div>`
    const art = $('.art', box), bg = $('.lightbox__bg', box)
    document.body.appendChild(box); root.classList.add('lb-open'); changed()
    const ease = getComputedStyle(root).getPropertyValue('--spring-soft').trim() || 'ease-out'
    /* the big picture moved and scaled over the small one */
    const over = () => {
      const a = el.getBoundingClientRect(), b = art.getBoundingClientRect()
      return `translate(${(a.left + a.width / 2 - b.left - b.width / 2).toFixed(1)}px, ${(a.top + a.height / 2 - b.top - b.height / 2).toFixed(1)}px) scale(${(a.width / b.width).toFixed(4)})`
    }
    if (!calm) {
      el.style.visibility = 'hidden'
      art.animate([{ transform: over() }, { transform: 'none' }], { duration: 560, easing: ease })
      bg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' })
    }
    let shut = false
    const close = () => {
      if (shut) return
      shut = true
      removeEventListener('keydown', key)
      root.classList.remove('lb-open'); changed()
      const done = () => { box.remove(); el.style.visibility = '' }
      if (calm) { done(); return }
      box.style.pointerEvents = 'none'
      bg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-out', fill: 'forwards' })
      art.animate([{ transform: 'none' }, { transform: over() }], { duration: 480, easing: ease, fill: 'forwards' }).finished.then(done, done)
    }
    const key = (e) => { if (e.key === 'Escape') close() }
    box.addEventListener('click', close); addEventListener('keydown', key)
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
  const faces = { nav: $('.face-nav'), read: $('.face-read'), search: $('.face-search') }
  let reading = false, pinnedNav = false, islandHover = false
  function sizeTo(name) {
    const f = faces[name]
    if (name === 'search') f.style.setProperty('--sw', Math.min(560, innerWidth - 24) + 'px')
    island.style.setProperty('--iw', f.offsetWidth + 'px')
    island.style.setProperty('--ih', f.offsetHeight + 'px')
  }
  function setFace(name) {
    island.dataset.face = name
    Object.entries(faces).forEach(([k, f]) => { f.setAttribute('aria-hidden', String(k !== name)); f.inert = k !== name })
    sizeTo(name)
  }
  function setNav(name) {
    $$('[data-nav]', island).forEach((a) => { if (a.dataset.nav === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current') })
    const on = $('[aria-current]', island), p = $('.nav-pill')
    if (on) { p.style.opacity = '1'; p.style.setProperty('--px', on.offsetLeft + 'px'); p.style.setProperty('--pw', on.offsetWidth + 'px') } else p.style.opacity = '0'
  }
  island.style.transition = 'none'
  faces.read.inert = true; faces.search.inert = true
  sizeTo('nav')
  requestAnimationFrame(() => requestAnimationFrame(() => { island.style.transition = '' }))
  addEventListener('resize', () => { sizeTo(island.dataset.face); setNav(view.dataset.page === 'post' ? 'blog' : view.dataset.page) })
  if (hover) {
    island.addEventListener('pointerenter', () => { islandHover = true; if (island.dataset.face === 'read') setFace('nav') })
    island.addEventListener('pointerleave', () => { islandHover = false; if (reading && island.dataset.face === 'nav') setFace('read') })
  }
  faces.read.addEventListener('click', () => { pinnedNav = true; setFace('nav'); setTimeout(() => { pinnedNav = false }, 2500) })
  island.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]')
    if (!b) return
    if (b.dataset.act === 'search') openSearch()
  })

  /* search inside the island */
  const sform = $('.sbox'), input = $('input', sform), res = $('.sres')
  let active = -1, hits = [], typer = 0, seq = 0, timer = 0
  function openSearch() {
    if (!faces.search || island.dataset.face === 'search') return
    setFace('search')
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
      const data = await r.json()
      if (my === seq) draw(q, data.items || [])
    } catch (e) { /* offline: keep what is there */ }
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
  if (FX.includes('petals') && !calm && !lite && !preview) {
    const box = document.createElement('div')
    box.className = 'petals'; box.setAttribute('aria-hidden', 'true')
    const n = innerWidth <= 640 ? 10 : 18
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span')
      p.className = 'petal'
      p.style.cssText = `--x:${Math.random() * 100}%;--t:${9 + Math.random() * 7}s;--dl:${-Math.random() * 16}s;--s:${12 + Math.random() * 10}px;--pk:var(${['--a3', '--a3', '--a1', '--p-soft'][i % 4]})`
      p.innerHTML = `<i>${i % 3 ? '✿' : '❀'}</i>`
      box.appendChild(p)
    }
    document.body.appendChild(box)
  }

  window.BB = { toast: (text) => {
    const t = document.createElement('div')
    t.className = 'toast'; t.setAttribute('role', 'status')
    t.innerHTML = `<span class="ok"><svg class="i" viewBox="0 0 24 24">${CHECK}</svg></span>${esc(text)}`
    $('.toasts').appendChild(t)
    setTimeout(() => { t.classList.add('out'); t.addEventListener('animationend', () => t.remove(), { once: true }) }, 2200)
  } }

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
})()
