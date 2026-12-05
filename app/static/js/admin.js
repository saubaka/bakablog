/* sauのblog · 后台：仪表盘、文章、编辑器、媒体、首页、页面、主题、SEO、关于。所有数据走 /admin/api。 */
(() => {
  'use strict'
  const root = document.documentElement
  root.classList.add('js')
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || root.dataset.motion === 'off'
  const hover = matchMedia('(hover: hover) and (pointer: fine)').matches
  const $ = (s, r = document) => r.querySelector(s)
  const $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const ease = 'cubic-bezier(.22,1,.36,1)'
  const css = (k) => getComputedStyle(root).getPropertyValue(k).trim()
  const CSRF = $('meta[name="csrf"]').content
  /* the page's box; a page change puts a fresh one in its place while the old one waits and fades (holdView) */
  let av = $('#av')
  const body = document.body
  const narrow = () => matchMedia('(max-width: 860px)').matches

  /* ---- icons ---------------------------------------------------------------------------------------------------- */
  const P = {
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
    home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>', layout: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 9h16M10 9v11"/>',
    globe: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.5 2.5 2.5 13.5 0 16M12 4c-2.5 2.5-2.5 13.5 0 16"/>', info: '<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8h.01"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M4 4l16 16M10 6c.6-.1 1.3-.2 2-.2 6 0 9.5 6.2 9.5 6.2a16 16 0 0 1-2.6 3.3M6.4 7.6A15 15 0 0 0 2.5 12S6 18.5 12 18.5c1.4 0 2.6-.3 3.7-.8"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="3"/><path d="M11 18h2"/>', desktop: '<rect x="3" y="4" width="18" height="12" rx="2.5"/><path d="M9 20h6M12 16v4"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
    history: '<path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4"/><path d="M12 8v4l3 2"/>', grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>',
    image: '<rect x="4" y="5" width="16" height="14" rx="3"/><circle cx="9" cy="10" r="1.5"/><path d="M20 16l-5-5-8 8"/>',
    gallery: '<rect x="3" y="5" width="8" height="8" rx="2"/><rect x="13" y="5" width="8" height="8" rx="2"/><rect x="3" y="15" width="18" height="5" rx="2"/>',
    code: '<path d="M9 8l-4 4 4 4M15 8l4 4-4 4"/>', quote: '<path d="M6 17c-1-1-1.5-2.3-1.5-4 0-3 2-5.5 5-6.5M14 17c-1-1-1.5-2.3-1.5-4 0-3 2-5.5 5-6.5"/>',
    list: '<path d="M9 7h11M9 12h11M9 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01"/>', olist: '<path d="M10 7h10M10 12h10M10 17h10M4 6h1v4M4 17h2l-2 -2.5c1-.8 2-1 2-2"/>',
    todo: '<rect x="4" y="5" width="6" height="6" rx="2"/><path d="M5.6 8l1.1 1.1L8.6 7M13 8h7M4 16h6M13 16h7"/>', heading: '<path d="M6 5v14M16 5v14M6 12h10"/>',
    h3: '<path d="M5 5v14M13 5v14M5 12h8M17 9h3l-2 3a2.5 2.5 0 1 1-2 4"/>', para: '<path d="M5 6V5h14v1M12 5v14M9 19h6"/>', divider: '<path d="M4 12h3M10.5 12h3M17 12h3"/>',
    table: '<rect x="4" y="5" width="16" height="14" rx="2.5"/><path d="M4 10h16M10 10v9"/>', fold: '<path d="M9 6l6 6-6 6"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="3"/><path d="M16 10l5-3v10l-5-3"/>',
    link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
    bold: '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/>', italic: '<path d="M11 5h7M6 19h7M14 5l-4 14"/>',
    underline: '<path d="M7 5v6a5 5 0 0 0 10 0V5M5 20h14"/>', strike: '<path d="M5 12h14M16 7.5a4 3 0 0 0-4-2.5c-2.5 0-4 1.3-4 3M8 16.5a4 3 0 0 0 4 2.5c2.5 0 4-1.3 4-3"/>',
    marker: '<path d="M15 4l5 5-9 9H6v-5z"/><path d="M4 21h16"/>', clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>', pin: '<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>', takedown: '<path d="M12 4v10M7 9l5 5 5-5M5 20h14"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    restore: '<path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4"/>', logout: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>', external: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>', bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    replay: '<path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4"/>', focus: '<circle cx="12" cy="12" r="3"/><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/>',
    alignL: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>', alignC: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>', scroll: '<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 7.5v3"/>', spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
    text: '<path d="M4 7V5h16v2M12 5v14M9 19h6"/>', down: '<path d="M6 9l6 6 6-6"/>', save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>', download: '<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>',
    media: '<rect x="3" y="7" width="14" height="13" rx="3"/><path d="M7 4h11a3 3 0 0 1 3 3v10"/><circle cx="8.5" cy="12" r="1.5"/><path d="M17 17l-4-4-7 7"/>',
    crop: '<path d="M7 3v14h14M3 7h14v14"/>', alignR: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
    wrapL: '<rect x="4" y="5" width="7" height="7" rx="1.5"/><path d="M14 6h6M14 10h6M4 15h16M4 19h11"/>', wrapR: '<rect x="13" y="5" width="7" height="7" rx="1.5"/><path d="M4 6h6M4 10h6M4 15h16M4 19h11"/>',
    wide: '<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>', up: '<path d="M6 15l6-6 6 6"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    okc: '<circle cx="12" cy="12" r="8"/><path d="M8.5 12.2l2.4 2.4 4.6-4.8"/>', warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
    left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>', eraser: '<path d="M8 20h12M5 15l9-9 5 5-8 8H8z"/>', toc: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
    unlink: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-5.6-5.7M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 5.6 5.7M4 4l16 16"/>',
    palette: '<path d="M12 3a9 9 0 0 0 0 18c1.4 0 2-.8 2-1.8 0-.5-.2-.9-.5-1.2-.3-.4-.4-.8-.4-1.3 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11.5" r="1"/><circle cx="10" cy="7.5" r="1"/><circle cx="14.5" cy="7.5" r="1"/><circle cx="16.5" cy="11.5" r="1"/>',
    cursor: '<path d="M5 3l6.5 17 2.5-6.5L20.5 11z"/>',
    dash: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  }
  const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`

  /* ---- api ------------------------------------------------------------------------------------------------------ */
  async function api(method, url, data) {
    const opt = { method, headers: { 'X-CSRF-Token': CSRF } }
    if (data instanceof FormData) opt.body = data
    else if (data !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(data) }
    let r
    try { r = await fetch('/admin/api' + url, opt) } catch (e) { throw new Error('连不上服务器') }
    let j = {}
    try { j = await r.json() } catch (e) { /* not json */ }
    if (r.status === 401) { location.href = '/admin/login?next=/admin/'; throw new Error('请先登录') }
    if (!r.ok) throw Object.assign(new Error(j.error || '出了点问题'), { status: r.status })
    return j
  }
  function upload(file, onProgress) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest(), fd = new FormData()
      fd.append('file', file)
      x.open('POST', '/admin/api/media'); x.setRequestHeader('X-CSRF-Token', CSRF)
      x.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total) }
      x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText) } catch (e) { /* ignore */ } if (x.status < 300) resolve(j); else reject(new Error(j.error || '上传失败')) }
      x.onerror = () => reject(new Error('上传失败'))
      x.send(fd)
    })
  }
  const pickFile = (multiple = false) => new Promise((resolve) => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = multiple
    i.onchange = () => resolve([...i.files]); i.click()
  })

  /* ---- shared bits ------------------------------------------------------------------------------------------------ */
  let cleanups = []
  const later = (fn, ms) => { const id = setTimeout(fn, ms); cleanups.push(() => clearTimeout(id)); return id }
  const listen = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); cleanups.push(() => t.removeEventListener(ev, fn, o)) }
  const sgHTML = (name, opts, val) => `<div class="sg" data-sg="${name}" role="group"><span class="sg__pill" aria-hidden="true"></span>${opts.map(([v, l, ic, aria]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${v === val}"${aria ? ` aria-label="${aria}"` : ''}>${ic ? icon(ic) : ''}${l}</button>`).join('')}</div>`
  /* the first time a pill is placed (its control just drawn with the page) it is simply there under its button: from
     nothing it grew out of the left edge for 0.7 s, still moving after the rest of the page had come in */
  const sgPill = (sg) => {
    const on = $('[aria-pressed="true"]', sg)
    if (!on || !on.offsetWidth) return
    const pill = $('.sg__pill', sg), first = pill && !sg.style.getPropertyValue('--pw')
    if (first) pill.style.transition = 'none'
    sg.style.setProperty('--px', on.offsetLeft + 'px'); sg.style.setProperty('--pw', on.offsetWidth + 'px')
    if (first) { void pill.offsetWidth; pill.style.transition = '' }
  }
  const sw = (name, on, label) => `<button class="sw-t" type="button" role="switch" data-name="${name}" aria-checked="${!!on}" aria-label="${label}"></button>`
  const step = (name, v, min = 1, max = 12) => `<div class="step" data-step="${name}" data-min="${min}" data-max="${max}"><button type="button" data-d="-1" aria-label="减少">${icon('minus')}</button><b>${v}</b><button type="button" data-d="1" aria-label="增加">${icon('plus')}</button></div>`
  const pick = (el, name, v) => el.dispatchEvent(new CustomEvent('pick', { bubbles: true, detail: { name, v } }))
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.sg button')
    if (b) { const sg = b.parentNode; if (b.getAttribute('aria-pressed') === 'true') return; $$('button', sg).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); sgPill(sg); pick(sg, sg.dataset.sg, b.dataset.v) }
    const s = e.target.closest('.sw-t[data-name]')
    if (s) { const v = s.getAttribute('aria-checked') !== 'true'; s.setAttribute('aria-checked', String(v)); pick(s, s.dataset.name, v) }
    const st = e.target.closest('.step button')
    if (st) {
      const box = st.parentNode, b2 = $('b', box), v = Math.max(+box.dataset.min, Math.min(+box.dataset.max, Number(b2.textContent) + Number(st.dataset.d)))
      if (v === Number(b2.textContent)) return
      b2.textContent = v; b2.animate([{ transform: `translateY(${st.dataset.d > 0 ? 8 : -8}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 360, easing: css('--spring-bouncy') })
      pick(box, box.dataset.step, v)
    }
  })
  /* ---- the way in (site.css "rise", the same as on the site) ---------------------------------------------------------
     Every block keeps the theme's rise (0.9 s, 22 px, out of a 6 px blur) and a page changed to its fade-in
     (av-enter); only when is decided here, in reading order, as on the site (site.js reveal):
     - blocks side by side are a band: the one on the right 70 ms after the one on its left (the numbers of the
       dashboard 120 ms); a band 45 ms after the band above (35 ms from the 9th on), and not before that band has
       begun its last row of parts (one sweep down the page, not a row of bare cards first)
     - a block made of parts (a card: its heading, its rows, its fields) lets them rise after it has started (110 ms),
       row by row 70 ms apart, left to right 25 ms apart (a wide row ends before the next begins; 35 ms from the
       page's 9th row on); a box (a group with a look of its own) 90 ms before its own parts. They rise as the fields
       of the login page do (rise, 0.8 s) without a blur of their own (the block's is over them), each to its own
       resting look
     Before, the blocks went by their order in the page, 45 ms apart up to the 8th: the 9th on came in at once, and the
     right column of 关于 after the left one below it. Below the screen they wait until they are scrolled to and come in
     then (an observer: the admin may have one); a bb:in event on a block tells a number in it to count */
  const BAND_STEP = 45, BAND_FAST = 35, FAST_AFTER = 8, SIDE_LAG = 70, STAT_LAG = 120, PARTS_START = 110, BOX_LEAD = 90
  const ROW_STEP = 70, ROW_FAST = 35, SAME_ROW = 25, AFTER_WIDE = 45, BAND_LEAD = 40, MAX_PARTS = 48
  const PART = 'h1, h2, h3, h4, p, label, small, time, b, strong, button, input, textarea, select, li, img, svg, pre, table, iframe, .btn, .ibtn, .chip, .sg, .sw-t, .step, .chk, .thumb, .st, .count, .fld, .searchbox, .ic, .ml-t, .seo-r, .linkrow, .h-b, .frame, .meter, .art, .kao, .swatches, .cpick, .sfx-demo, .veil-demo, .boot--demo, .cur-stage, .dash-media, .dash-kpi__h, .dash-post, .dash-q, .dash-item, .row2, .f, .stat, .cfield, .nav-items > div, .hist > div, .log > div, .about-info > div'
  /* rows of a list are units of their own, as table rows are (and inside a block: a list row, a field, a line with a
     switch, a number with its label are each one part, PART) */
  const NO_PARTS = '.p-row, .h-b, .linkrow, .ml-t, .seo-r'
  const CONTROL = 'button, a[href], input, select, textarea'
  const textIn = (el) => { for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) return true; return false }
  const boxed = (cs) => !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.backgroundColor) || cs.boxShadow !== 'none' || (cs.backdropFilter && cs.backdropFilter !== 'none')
    || ['Top', 'Right', 'Bottom', 'Left'].some((k) => parseFloat(cs['border' + k + 'Width']) > 0 && cs['border' + k + 'Style'] !== 'none')
  function partsOf(block) {
    if (/^(P|H[1-6]|LI|PRE|UL|OL|IMG)$/.test(block.tagName) || textIn(block) || block.matches(NO_PARTS)) return []
    const out = []
    const visit = (el, owner) => {
      for (const c of el.children) {
        if (out.length >= MAX_PARTS) return
        if (c.matches('[data-in], script, template, datalist, .sr')) continue
        const cs = getComputedStyle(c)
        if (cs.display === 'contents') { visit(c, owner); continue }
        /* nothing laid out, faded on purpose, or laid over the rest (a badge, a light, a placeholder's shimmer): left as
           it is. A bar of buttons laid over a demo (主题 → 重播) is content, and comes in by its place: left as it was,
           it was there with its box, before the row above the box */
        if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < .05) continue
        if ((cs.position === 'absolute' || cs.position === 'fixed') && (c.getAttribute('aria-hidden') === 'true' || !(c.matches(CONTROL) || c.querySelector(CONTROL)))) continue
        /* its resting look, copied now: the style object is live, and read again after a part has been started it
           would make the browser work the styles out once more for each part */
        const q = { el: c, owner, to: { opacity: +cs.opacity, transform: cs.transform } }
        if (c.matches(PART) || textIn(c)) { out.push(q); continue }
        if (!c.children.length) { if (boxed(cs)) out.push(q); continue }
        if (boxed(cs)) { q.box = true; out.push(q); visit(c, q); continue }
        visit(c, owner)
      }
    }
    visit(block, null)
    return out.length >= 2 ? out : []
  }
  /* inside a block: row by row (an element is in a row if its middle is within the span of the row's first element or
     its top is level with it: a tall field beside a short one), left to right in a row */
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
  /* when each of these blocks (all on screen) and each of their parts starts, from now; all measured before anything starts */
  function plan(blocks) {
    const vh = innerHeight
    const items = blocks.map((el) => ({ el, r: el.getBoundingClientRect(), float: /^(absolute|fixed|sticky)$/.test(getComputedStyle(el).position), parts: partsOf(el) }))
    for (const it of items) for (const q of it.parts) q.r = q.el.getBoundingClientRect()
    const bands = []
    for (const it of items.filter((x) => !x.float).sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left)) {
      const last = bands[bands.length - 1]
      if (!last || it.r.top >= last.bottom - 8) bands.push({ top: it.r.top, bottom: Math.min(it.r.bottom, vh), items: [it] })
      else { last.items.push(it); last.bottom = Math.max(last.bottom, Math.min(it.r.bottom, vh)) }
    }
    /* what floats beside the flow (the blocks list of the home editor) joins the band it starts beside */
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
        const t = Math.max(start + cols * (it.el.matches('.stat') ? STAT_LAG : SIDE_LAG), ...above.map((d) => d.last - BAND_LEAD))
        const mine = { it, last: t }
        done.push(mine)
        at.set(it.el, t)
        if (!it.float) end = Math.max(end, t)
        const leaves = it.parts.filter((q) => !q.box && q.r.width > 0 && q.r.top < vh && q.r.bottom > 0)
        if (!leaves.length) return
        const first = t + PARTS_START, sw = sweep(leaves.map((q) => q.r), rows)
        leaves.forEach((q, j) => at.set(q.el, first + sw.at[j]))
        const depth = (q) => (q.owner ? depth(q.owner) + 1 : 0)
        it.parts.filter((q) => q.box).sort((a, b) => depth(b) - depth(a)).forEach((box) => {
          const kids = it.parts.filter((q) => q.owner === box && at.has(q.el)).map((q) => at.get(q.el))
          if (kids.length) at.set(box.el, Math.max(t + 20, Math.min(...kids) - BOX_LEAD))
        })
        most = Math.max(most, sw.rows)
        /* a block floating beside the flow does not hold up the flow under it */
        mine.last = first + sw.last
        if (!it.float) end = Math.max(end, first + sw.last)
      })
      rows += Math.max(1, most)
    })
    return { at, items }
  }
  const EASE_OUT = 'cubic-bezier(.22, 1, .36, 1)'
  const risePart = (q, delay) => q.el.animate([{ opacity: 0, transform: `translateY(22px) scale(.97)${q.to.transform === 'none' ? '' : ' ' + q.to.transform}` }, q.to], { duration: 800, delay, easing: EASE_OUT, fill: 'backwards' })
  /* A part is started a frame before its time, held hidden until then (its way in starts from nothing anyway). All
     started at the page's first frame, each with its own wait, every one became a layer of its own in that frame, and
     in Safari a page with thirty-odd fields (首页) had two more long frames than before the parts were there */
  const partQ = []
  let partTick = 0
  function queuePart(q, when) {
    q.was = q.el.style.opacity
    q.el.style.opacity = '0'
    partQ.push([when, q])
    if (!partTick) partTick = requestAnimationFrame(runParts)
  }
  function runParts(now) {
    partTick = 0
    for (let i = partQ.length - 1; i >= 0; i--) {
      const [when, q] = partQ[i]
      if (when > now + 34) continue
      partQ.splice(i, 1)
      q.el.style.opacity = q.was
      risePart(q, Math.max(0, when - now))
    }
    if (partQ.length) partTick = requestAnimationFrame(runParts)
  }
  /* when a part starts, for a number in it to count from then (countUp) */
  const partAt = new WeakMap()
  const comeIn = (el, d) => { el.style.setProperty('--d', d + 'ms'); el.classList.add('in'); el.dispatchEvent(new Event('bb:in')) }
  function enterNow(els, base) {
    const { at, items } = plan(els)
    const t0 = document.timeline.currentTime ?? performance.now()
    for (const it of items) for (const q of it.parts) if (at.has(q.el)) partAt.set(q.el, base + at.get(q.el))
    els.forEach((el) => comeIn(el, base + (at.get(el) || 0)))
    for (const it of items) for (const q of it.parts) if (at.has(q.el)) queuePart(q, t0 + base + at.get(q.el))
  }
  /* base: how long after now the page's way in starts (render: the page before is on its way out) */
  function reveal(scope, base = 0) {
    const els = $$('[data-in]:not(.in)', scope)
    if (!els.length) return
    if (calm) { els.forEach((el) => comeIn(el, 0)); return }
    const vh = innerHeight, rects = els.map((el) => el.getBoundingClientRect())
    /* the last 6% of the screen counts as below it, as for the observer: a block with only its top edge in sight played
       its way in out of sight */
    const now = els.filter((el, i) => rects[i].top < vh * .94), below = els.filter((el, i) => rects[i].top >= vh * .94)
    if (now.length) enterNow(now, base)
    if (!below.length) return
    if (!('IntersectionObserver' in window)) { below.forEach((el) => comeIn(el, 0)); return }
    const io = new IntersectionObserver((es) => {
      const seen = es.filter((e) => e.isIntersecting).map((e) => e.target)
      if (!seen.length) return
      seen.forEach((el) => io.unobserve(el))
      enterNow(seen, 0)
    }, { rootMargin: '0px 0px -6% 0px' })
    below.forEach((el) => io.observe(el))
    cleanups.push(() => io.disconnect())
  }
  function magnets(scope) {
    if (!hover || calm) return
    $$('[data-magnet]', scope).forEach((el) => {
      el.addEventListener('pointermove', (e) => { const b = el.getBoundingClientRect(); el.style.setProperty('--mx', ((e.clientX - b.left - b.width / 2) * .3).toFixed(1) + 'px'); el.style.setProperty('--my', ((e.clientY - b.top - b.height / 2) * .4).toFixed(1) + 'px') })
      el.addEventListener('pointerleave', () => { el.style.setProperty('--mx', '0px'); el.style.setProperty('--my', '0px') })
    })
  }
  /* ---- words in a capsule (.toasts) -------------------------------------------------------------------------------
     Where the site's island is (top middle; at the bottom on a phone) and drawn like it. A capsule comes in out of a
     blur with the island's spring and leaves the same way. Every move starts from where the capsule is at that moment
     (read from its computed style), so one sent away while still coming in leaves from there; with CSS keyframes it
     jumped to the end of its way in first. Several stack, the newest nearest the edge, and the others glide to their
     new places (FLIP on transform, apart from the way in and out on opacity / translate / scale / filter); with a grid
     they jumped there when one went. At most three. The same words again only restart their time, with a small nod.
     A click sends a capsule away */
  const TOASTS = 3
  const SPRING = css('--spring-soft') || ease
  const edgeLow = () => matchMedia('(max-width: 640px)').matches
  /* places on screen: the stack's own top plus the capsule's place in it (not its rect, which the way in and out moves
     too). On a phone the stack hangs from the bottom and grows upward, so a capsule keeps its place in the stack while
     it moves on screen: measured in the stack alone, it jumped a whole row */
  function glide(box, change) {
    const at = (t) => box.getBoundingClientRect().top + t.offsetTop
    const was = new Map($$('.toast', box).map((t) => [t, at(t) + (new DOMMatrix(getComputedStyle(t).transform).m42 || 0)]))
    change()
    if (calm) return
    $$('.toast', box).forEach((t) => {
      if (!was.has(t)) return
      t.getAnimations().forEach((a) => { if (a.id === 'glide') a.cancel() })
      const dy = was.get(t) - at(t)
      if (Math.abs(dy) > .5) t.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 560, easing: SPRING, id: 'glide' })
    })
  }
  function toastWay(t, coming) {
    const cs = getComputedStyle(t), low = edgeLow()
    const at = { opacity: cs.opacity, translate: cs.translate === 'none' ? '0px 0px' : cs.translate, scale: cs.scale === 'none' ? '1' : cs.scale }
    const blur = cs.filter === 'none' ? 'blur(0px)' : cs.filter
    t.getAnimations().forEach((a) => { if (a.id === 'way') a.cancel() })
    const from = coming ? { opacity: 0, translate: low ? '0px 14px' : '0px -14px', scale: .9 } : at
    const to = coming ? { opacity: 1, translate: '0px 0px', scale: 1 } : { opacity: 0, translate: low ? '0px 8px' : '0px -8px', scale: .94 }
    const o = coming ? { duration: 720, easing: SPRING } : { duration: 300, easing: 'cubic-bezier(.4, 0, .6, 1)' }
    /* the blur on its own: in the same keyframes it would take the rest off the compositor */
    t.animate([{ filter: coming ? 'blur(6px)' : blur }, { filter: coming ? 'blur(0px)' : 'blur(4px)' }], { ...o, fill: 'forwards', id: 'way' })
    return t.animate([from, to], { ...o, fill: 'forwards', id: 'way' }).finished
  }
  function toastOut(t) {
    if (t.classList.contains('out')) return
    clearTimeout(t.wait)
    t.classList.add('out')
    const box = t.parentNode
    const gone = () => { if (t.isConnected) glide(box, () => t.remove()) }
    if (calm) { gone(); return }
    toastWay(t, false).then(gone, gone)
  }
  function toast(text, bad = false) {
    const box = $('.toasts'), stay = bad ? 3600 : 2600
    const same = $$('.toast:not(.out)', box).find((t) => t.dataset.words === text && t.classList.contains('toast--bad') === bad)
    if (same) {
      clearTimeout(same.wait); same.wait = setTimeout(() => toastOut(same), stay)
      if (!calm) same.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }], { duration: 380, easing: ease, composite: 'add' })
      return
    }
    const t = document.createElement('div')
    t.className = 'toast' + (bad ? ' toast--bad' : ''); t.setAttribute('role', bad ? 'alert' : 'status'); t.dataset.words = text
    t.innerHTML = `<span class="ok"><i>${icon(bad ? 'x' : 'check')}</i></span><b>${esc(text)}</b>`
    t.addEventListener('click', () => toastOut(t))
    glide(box, () => box.prepend(t))
    if (!calm) toastWay(t, true)
    t.wait = setTimeout(() => toastOut(t), stay)
    $$('.toast:not(.out)', box).slice(TOASTS).forEach(toastOut)
  }
  const fail = (e) => { if (e && e.message !== '请先登录') toast(e.message || '出了点问题', true) }
  /* the same door as the site's (site.js window.BB), for checking the capsules by hand */
  window.BB = { toast: (text, bad) => toast(String(text), !!bad) }
  let cv = null, cx = null, parts = [], raf = 0
  function confetti(x, y, n = 80) {
    if (calm || root.dataset.motion === 'lite') return
    if (!cv) { cv = document.createElement('canvas'); cv.className = 'fx-canvas'; body.appendChild(cv); cx = cv.getContext('2d') }
    const dpr = devicePixelRatio || 1
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const c = ['--primary', '--a1', '--a2', '--btn'].map(css)
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.2, v = 5 + Math.random() * 8; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - .5) * .35, s: 5 + Math.random() * 6, c: c[i % 4], k: i % 3, t: 0 }) }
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
  const burst = (btn) => { const r = btn.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2) }
  const popIn = (el) => el && el.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm ? 1 : 900, easing: css('--spring-bouncy') })
  const shake = (el) => { if (!el) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake') }
  const bytes = (n) => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'

  /* ---- a list that changes in place ----------------------------------------------------------------------------------
     Another tab, a search, an action on some rows, a picture gone: what stays glides to its new place, what goes is put
     back where it was over the list and fades up and away (as a page leaving), what comes rises in one after another
     (as a page coming in), and the list's height follows so nothing under it jumps. Keyed by data-id (data-k for other
     parts; the empty state counts as one). All on the live page: a view transition here was cut away at once in Safari
     and the new list shown in steps, so the list just flashed. A load that takes a while dims the list first (busy) */
  const keyOf = (el) => el.dataset.id || el.dataset.key || el.dataset.k || (el.classList.contains('p-empty') ? 'empty' : null)
  const busy = (box, on = true) => box.classList.toggle('is-busy', on)
  /* ---- pictures (img.lz; site.css "pictures on their way", the same as the site) ---------------------------------
     One already at hand is marked before it is drawn, so it never shows the blue for a frame. One still coming leaves
     a pale blue in its box; the light passing over it runs only while the box is on screen (an observer: the admin may
     have one) and starts in step with the others. Once the picture has come and is decoded, it fades up out of the blue as it
     settles in. Looked up by the picture's box at the time, as a list redrawn (morph) moves a picture into a new box.
     A picture that has come is held on to (a few hundred at most), so the next one drawn with it, say on another tab,
     is complete when it is put in instead of waiting a moment behind the blue */
  const held = new Map(), since = new WeakMap()
  const SWEEP = 2400
  const inStep = (el) => el.style.setProperty('--ph', -Math.round(performance.now() % SWEEP) + 'ms')
  const onShow = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => {
    const box = e.target, on = e.isIntersecting && box.classList.contains('lzw')
    if (on && !box.classList.contains('lzv')) inStep(box)
    box.classList.toggle('lzv', on)
  })) : null
  const lzWait = (im) => {
    const box = im.parentElement
    if (!box || since.has(box)) return
    box.classList.remove('lzi', 'lzq', 'lze')
    box.classList.add('lzw')
    since.set(box, performance.now())
    if (onShow) onShow.observe(box); else { inStep(box); box.classList.add('lzv') }
  }
  const lzOk = (im) => {
    im.classList.add('ld')
    const s = im.getAttribute('src')
    if (s && !held.has(s) && im.naturalWidth) { held.set(s, im); if (held.size > 400) held.delete(held.keys().next().value) }
    const box = im.parentElement, t = box && since.get(box)
    if (t === undefined) return
    since.delete(box)
    if (onShow) onShow.unobserve(box)
    if (!im.naturalWidth) { box.classList.remove('lzw', 'lzv'); box.classList.add('lze'); return }
    /* one that comes out of sight just shows, left for the browser to decode when needed: an entrance nobody sees
       still has its layers drawn, and decoding every one at once keeps the raster threads busy (site.js) */
    const r = box.isConnected && box.getBoundingClientRect()
    if (!r || !r.width || r.bottom <= 0 || r.top >= innerHeight) { box.classList.remove('lzw', 'lzv'); return }
    const show = () => {
      box.classList.remove('lzw', 'lzv')
      if (!box.isConnected) return
      const k = calm || performance.now() - t < 260 ? 'lzq' : 'lzi'
      box.classList.add(k)
      setTimeout(() => box.classList.remove(k), k === 'lzq' ? 340 : 1000)
    }
    im.decode ? im.decode().then(show, show) : show()
  }
  /* on the document: a load never goes on from the document to the window */
  document.addEventListener('load', (e) => { if (e.target.classList && e.target.classList.contains('lz')) lzOk(e.target) }, true)
  document.addEventListener('error', (e) => { if (e.target.classList && e.target.classList.contains('lz')) lzOk(e.target) }, true)
  /* the connection came back: the pictures that could not come (.lze) are asked for again under the same address */
  addEventListener('online', () => $$('.lze > img.lz').forEach((im) => {
    lzWait(im)
    const set = im.getAttribute('srcset')
    if (set) im.setAttribute('srcset', set)
    im.setAttribute('src', im.getAttribute('src'))
  }))
  new MutationObserver((rs) => {
    for (const r of rs) {
      /* a picture given a new address in place (a new share image, say): the old one stays under the blue until it comes */
      if (r.type === 'attributes') { const im = r.target; if (im.classList.contains('lz') && !im.complete) lzWait(im); continue }
      for (const n of r.addedNodes) {
        if (n.nodeType !== 1) continue
        for (const im of n.matches('img.lz') ? [n] : n.querySelectorAll('img.lz')) {
          /* a broken one waits too, so it keeps the blue instead of the browser's broken mark */
          if (!im.complete || !im.naturalWidth) lzWait(im)
          if (im.complete) lzOk(im)
        }
        /* the stand-in tiles (.sk) move in step with the pictures' light */
        for (const sk of n.matches('.sk') ? [n] : n.querySelectorAll('.sk')) inStep(sk)
      }
    }
  }).observe(body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] })
  /* answers a page asked for, kept while it is open: a tab seen once or fetched ahead comes back at once and is checked
     again behind it, so changing tabs never waits on the network. Anything changed here clears them (forget) */
  function keeper() {
    let gen = 0
    const got = new Map(), wait = new Map()
    const get = (u) => {
      if (!wait.has(u)) {
        const g = gen
        wait.set(u, api('GET', u).then((d) => { if (g === gen) got.set(u, { d, t: Date.now() }); return d }).finally(() => wait.delete(u)))
      }
      return wait.get(u)
    }
    return {
      get, hit: (u) => got.get(u),
      put: (u, d) => got.set(u, { d, t: Date.now() }),
      ahead: (us) => us.forEach((u) => { if (!got.has(u)) get(u).catch(() => {}) }),
      forget: () => { gen++; got.clear(); wait.clear() },
    }
  }
  /* shows the answer for u in box: at once when it is kept (and again only if the fresh one differs), or after a
     dimmed wait. Only the last of several quick changes is drawn */
  function swapper(kp, box, show) {
    let seq = 0
    return async (u) => {
      const my = ++seq, hit = kp.hit(u)
      if (hit) { show(hit.d); if (Date.now() - hit.t < 4000) return } else busy(box)
      try {
        const d = await kp.get(u)
        if (my !== seq) return
        if (!hit) show(d)
        else if (JSON.stringify(d) !== JSON.stringify(hit.d)) show(d)
      } catch (e) { if (my === seq) { busy(box, false); if (!hit) fail(e) } }
    }
  }
  const enter = (els, from = 0) => { let n = from; els.forEach((el) => el.animate([{ opacity: 0, transform: 'translateY(14px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: 60 + Math.min(n++, 10) * 34, easing: ease, fill: 'backwards' })) }
  /* reveal: what comes is simply there under what goes, which fades off it (placeholders giving way to the real thing:
     nothing in between, so the place never shows bare) */
  function morph(box, html, { reveal = false } = {}) {
    busy(box, false)
    if (calm) { box.innerHTML = html; return }
    $$(':scope > .ghost', box).forEach((g) => g.remove())
    /* where each one sits is also kept in the box's own terms (offsets): in a window still popping up, the scaled
       on-screen boxes put what leaves somewhere else */
    const h0 = box.getBoundingClientRect().height, was = new Map(), gone = []
    for (const el of box.children) {
      const r = el.getBoundingClientRect(), k = keyOf(el)
      const o = el.offsetParent === box ? { left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight } : null
      if (k !== null && !was.has(k)) was.set(k, { el, r, o }); else gone.push({ el, r, o })
    }
    box.innerHTML = html
    const b = box.getBoundingClientRect(), soft = css('--spring-soft'), fresh = []
    for (const el of box.children) {
      const k = keyOf(el), old = k === null ? null : was.get(k)
      if (!old) { fresh.push(el); continue }
      was.delete(k)
      /* what stays keeps its pictures as they were (already decoded), instead of new ones that start out empty */
      const kept = $$('img', old.el)
      if (kept.length) $$('img', el).forEach((im) => { const i = kept.findIndex((o) => o.getAttribute('src') === im.getAttribute('src')); if (i >= 0) im.replaceWith(kept.splice(i, 1)[0]) })
      const r = el.getBoundingClientRect(), dx = old.r.left - r.left, dy = old.r.top - r.top
      if (Math.abs(dx) + Math.abs(dy) > 1) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 620, easing: soft })
    }
    if (!reveal) enter(fresh)
    for (const { el, r, o } of [...was.values(), ...gone]) {
      if (!r.width || r.bottom < 0 || r.top > innerHeight) continue
      ;['data-id', 'data-key', 'data-k'].forEach((a) => el.removeAttribute(a)); el.classList.add('ghost'); el.inert = true
      const at = o || { left: r.left - b.left + box.scrollLeft - box.clientLeft, top: r.top - b.top + box.scrollTop - box.clientTop, width: r.width, height: r.height }
      Object.assign(el.style, { position: 'absolute', left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${at.height}px`, margin: '0' })
      box.appendChild(el)
      const gone2 = () => el.remove()
      /* it starts going on the frame of the click (an ease-in held it nearly still for the first 100 ms) */
      if (reveal) el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 360, easing: css('--ease-fade'), fill: 'forwards' }).finished.then(gone2, gone2)
      else el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-8px) scale(.97)' }], { duration: 240, easing: 'cubic-bezier(.25,.6,.4,1)', fill: 'forwards' }).finished.then(gone2, gone2)
    }
    if (Math.abs(b.height - h0) > 1) box.animate([{ height: `${h0}px` }, { height: `${b.height}px` }], { duration: 620, easing: soft })
  }

  /* a small confirm bubble next to the button */
  function confirmPop(anchor, text, ok = '确定') {
    return new Promise((resolve) => {
      $$('.pop.confirm').forEach((p) => p.remove())
      const p = document.createElement('div')
      p.className = 'pop confirm'; p.setAttribute('role', 'dialog')
      p.innerHTML = `<b>${esc(text)}</b><div class="confirm__row"><button type="button" class="btn" data-c="0">取消</button><button type="button" class="btn btn--primary" data-c="1">${esc(ok)}</button></div>`
      body.appendChild(p)
      const r = anchor.getBoundingClientRect(), w = p.offsetWidth
      p.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'
      p.style.top = (r.bottom + 10 + p.offsetHeight > innerHeight ? r.top - p.offsetHeight - 10 : r.bottom + 10) + 'px'
      const done = (v) => { removeEventListener('pointerdown', away, true); p.classList.add('out'); p.addEventListener('animationend', () => p.remove(), { once: true }); resolve(v) }
      const away = (e) => { if (!p.contains(e.target)) done(false) }
      p.addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (b) done(b.dataset.c === '1') })
      setTimeout(() => addEventListener('pointerdown', away, true))
      $('[data-c="1"]', p).focus()
    })
  }

  /* a modal for things like the password */
  function modal(title, inner, onOk, okLabel = '保存') {
    const m = document.createElement('div')
    m.className = 'modal'
    m.innerHTML = `<div class="modal__box" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h2>${esc(title)}</h2><form class="fs">${inner}<p class="gate__err" hidden></p><div class="confirm__row"><button type="button" class="btn" data-m="0">取消</button><button type="submit" class="btn btn--primary">${esc(okLabel)}</button></div></form></div>`
    body.appendChild(m)
    const close = () => { m.classList.add('out'); m.addEventListener('animationend', () => m.remove(), { once: true }) }
    m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-m="0"]')) close() })
    m.addEventListener('keydown', (e) => { if (e.key === 'Escape') close() })
    $('form', m).addEventListener('submit', async (e) => {
      e.preventDefault()
      const err = $('.gate__err', m)
      try { await onOk($('form', m)); close() } catch (x) { err.textContent = x.message; err.hidden = false; shake($('form', m)) }
    })
    setTimeout(() => { const f = $('input', m); if (f) f.focus() }, 50)
  }

  /* drag to reorder: the item follows the pointer, the others step aside on a spring, the item settles on a spring */
  function dragSort(item, e, selector, onDrop, onTap) {
    e.preventDefault()
    const x0 = e.clientX, y0 = e.clientY
    let started = false, items, idx, rects, size, to
    const begin = () => {
      started = true
      items = $$(selector, item.parentNode).filter((x) => x.parentNode === item.parentNode); idx = items.indexOf(item)
      rects = items.map((el) => el.getBoundingClientRect())
      const next = rects[idx + 1], prev = rects[idx - 1]
      size = rects[idx].height + (next ? next.top - rects[idx].bottom : prev ? rects[idx].top - prev.bottom : 0)
      to = idx
      item.classList.add('lift'); body.classList.add('dragging')
      items.forEach((el) => { if (el !== item) el.classList.add('shift') })
    }
    const move = (ev) => {
      if (!started) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return; begin() }
      const dy = ev.clientY - y0
      item.style.transform = `translateY(${dy}px) scale(1.02)`
      const mid = rects[idx].top + rects[idx].height / 2 + dy
      to = items.filter((el, j) => j !== idx && rects[j].top + rects[j].height / 2 < mid).length
      items.forEach((el, j) => { if (j === idx) return; const s = j > idx && j <= to ? -size : j < idx && j >= to ? size : 0; el.style.transform = s ? `translateY(${s}px)` : '' })
    }
    const up = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up)
      if (!started) { if (onTap) onTap(); return }
      body.classList.remove('dragging')
      const before = item.getBoundingClientRect().top
      items.forEach((el) => { el.classList.remove('shift'); el.style.transform = '' })
      if (to !== idx) { const ref = items.filter((el) => el !== item)[to]; if (ref) item.parentNode.insertBefore(item, ref); else items[items.length - 1].after(item) }
      const dy = before - item.getBoundingClientRect().top
      item.animate([{ transform: `translateY(${dy}px) scale(1.02)` }, { transform: 'none' }], { duration: calm ? 1 : 620, easing: css('--spring-soft') }).finished.then(() => item.classList.remove('lift'))
      if (to !== idx) onDrop(idx, to)
    }
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up)
  }

  /* ---- routing ---------------------------------------------------------------------------------------------------- */
  const PAGES = { dashboard: pageDashboard, posts: pagePosts, edit: pageEdit, media: pageMedia, home: pageHome, pages: pagePages, theme: pageTheme, seo: pageSeo, about: pageAbout }
  function parse() {
    const seg = (location.hash.replace(/^#\/?/, '') || 'dashboard').split('/')
    if (seg[0] === 'edit' && /^\d+$/.test(seg[1] || '')) return { name: 'edit', id: Number(seg[1]) }
    return { name: PAGES[seg[0]] && seg[0] !== 'edit' ? seg[0] : 'dashboard' }
  }
  /* Changing page: the rail answers at once (pill, width) and the next page is asked for at the click. The page on
     screen stays where it is while that loads: pinned there (inert, out of the pointer's way and hidden from assistive
     tech), with a fresh, empty #av in its place that moves with the rail from the click as #av always did (the editor's
     paper stops with the rail, see sideIn). Past 300 ms it dims and the spinner shows; past 1.2 s it goes. When the
     next page is there the old one, if still there, fades out with its own fade (av-leave) and the next one comes in
     90 ms later, the page fading in (av-enter) and its blocks rising (reveal): each page goes once and comes once.
     Before, the next page waited for the old one to have faded and then for the spinner, which once shown stayed at
     least 0.42 s (in v0.3.39 the old page went at the click, so a quick page came in over an empty panel). All on the
     live page: a view transition here showed snapshots of the two pages and swapped back to the real page as it
     ended, and the panel flashed then. With less motion the old page stays as it is until the next one replaces it */
  const loader = $('.av-load')
  const SPIN_AFTER = 300, HOLD_CAP = 1200, AFTER_LEAVE = 90
  let oldPage = null
  function holdView() {
    /* clicked again before the last page came: the same old page goes on waiting */
    if (oldPage) return oldPage
    const old = av
    old.classList.remove('av-enter')
    old.inert = true
    if (calm || !old.firstElementChild) return null
    const r = old.getBoundingClientRect(), cs = getComputedStyle(old)
    const fresh = document.createElement('main')
    fresh.id = 'av'; fresh.tabIndex = -1
    old.before(fresh)
    /* its margin is resolved now, before the rail changes width (render), so it moves with the rail */
    void getComputedStyle(fresh).marginLeft
    /* same id for the moment, so #av's own look still holds for the old one; held as it is (its margin and padding
       would follow the next page's classes), and the fresh one comes first so #av finds it. Out of the pointer's way
       now, as av-leave will have it: set only then, it went down through the whole old page in the frame the next page
       was drawn in */
    Object.assign(old.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', margin: '0', padding: cs.padding, boxSizing: 'border-box', transition: 'none', zIndex: '1', pointerEvents: 'none' })
    old.setAttribute('aria-hidden', 'true')
    av = fresh
    oldPage = { el: old, gone: false }
    return oldPage
  }
  function letGo(h) {
    if (!h || h.gone) return
    h.gone = true
    const old = h.el
    /* with the first frame drawn after the next page is put in: started with the drawing, which takes a long frame,
       the fade had used up part of its 0.18 s before it was first shown, and the old page dropped by half in one frame */
    requestAnimationFrame(() => old.classList.add('av-leave'))
    const end = () => old.remove()
    old.addEventListener('animationend', (e) => { if (e.target === old && e.animationName === 'av-leave') end() })
    setTimeout(end, 400)
  }
  let loaderOut = null
  function spin(on) {
    if (on) {
      if (!loader.hidden && !loader.classList.contains('out')) return
      if (loaderOut) { loaderOut.cancel(); loaderOut = null }
      loader.hidden = false; loader.classList.remove('out'); void loader.offsetWidth; loader.classList.add('in')
      return
    }
    if (loader.hidden || loader.classList.contains('out')) return
    /* it goes from where its way in has got to: shown a moment before the page came, its way out started from whole
       and it flashed up before it went */
    const r = $('.av-load__ring', loader), cs = getComputedStyle(r)
    const out = loaderOut = r.animate([{ opacity: +cs.opacity, scale: cs.scale }, { opacity: 0, scale: .7 }], { duration: 260, easing: 'cubic-bezier(.55, 0, .7, .2)', fill: 'forwards' })
    loader.classList.remove('in'); loader.classList.add('out')
    setTimeout(() => { if (loaderOut !== out) return; out.cancel(); loaderOut = null; if (loader.classList.contains('out')) { loader.hidden = true; loader.classList.remove('out') } }, 280)
  }
  /* the blur at the top of the screen grows in over the first 56 px of scrolling, as on the site; in the editor it sits
     in the bar (.e-veil), the one across the screen is hidden there. The value is set on the veils, never on the root */
  let veilAt = -1, veilQ = 0
  const veil = (force) => {
    const v = Math.round(Math.min(1, Math.max(0, scrollY) / 56) * 100) / 100
    if (v === veilAt && !force) return
    veilAt = v
    $$('.veil').forEach((el) => el.style.setProperty('--sp', v))
  }
  addEventListener('scroll', () => { if (!veilQ) veilQ = requestAnimationFrame(() => { veilQ = 0; veil() }) }, { passive: true })

  let routeSeq = 0
  async function render(first) {
    const r = parse(), my = ++routeSeq
    if (leaving && !(await leaving())) { history.replaceState(null, '', lastHash); return }
    leaving = null
    lastHash = location.hash
    if (drawerOpen()) drawer(false)
    const load = PAGES[r.name](r).catch((e) => { fail(e); return () => { av.innerHTML = `<div class="a-head"><h1>${esc(e.message)}</h1></div>` } })
    const h = first ? null : holdView()
    const wasNarrow = body.classList.contains('narrow')
    body.classList.toggle('narrow', r.name === 'edit' || r.name === 'home')
    if (wasNarrow !== body.classList.contains('narrow')) railAt = document.timeline.currentTime
    setRail(r.name === 'edit' ? 'posts' : r.name)
    av.setAttribute('aria-busy', 'true')
    let ready = false
    const t = setTimeout(() => { if (!ready && my === routeSeq) { spin(true); if (h && !h.gone) h.el.classList.add('av-wait') } }, SPIN_AFTER)
    const cap = h ? setTimeout(() => { if (!ready && my === routeSeq) letGo(h) }, HOLD_CAP) : 0
    /* the click is on screen (the rail) before the next page is drawn: in Safari data there within a few ms was drawn
       before the first frame after the click, which then went out late and all at once. One frame at most */
    const shown = first || calm ? null : new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)))
    const draw = await load
    if (shown) await shown
    ready = true; clearTimeout(t); clearTimeout(cap)
    if (my !== routeSeq) return
    spin(false)
    /* the focus was on the old page (a link in it): it goes to the new one, as the site does; a rail link keeps it */
    const lost = !document.activeElement || document.activeElement === body || !!document.activeElement.closest('[inert]')
    cleanups.forEach((f) => f()); cleanups = []
    $$('.dock, .savebar, .slash, .fmt, .pop.confirm, .ml-side, .bmenu, .lpop, .itb-pop').forEach((x) => x.remove())
    body.classList.toggle('editing', r.name === 'edit')
    const base = oldPage && !oldPage.gone ? AFTER_LEAVE : 0
    letGo(oldPage); oldPage = null
    av.inert = false
    draw()
    av.removeAttribute('aria-busy')
    scrollTo(0, 0)
    veil(true)
    $$('.sg', av).forEach(sgPill)
    reveal(av, base); magnets(av)
    if (r.name === 'edit') sideIn()
    if (!first && !calm) {
      av.style.setProperty('--ad', base + 'ms')
      av.classList.add('av-enter')
      const done = (e) => { if (e.target === av && e.animationName === 'av-enter') { av.classList.remove('av-enter'); av.removeEventListener('animationend', done) } }
      av.addEventListener('animationend', done)
    }
    /* a frame on: focusing works the page's styles out at once, which the frame does anyway */
    if (!first && lost) requestAnimationFrame(() => { if (my === routeSeq) av.focus({ preventScroll: true }) })
  }
  let leaving = null, lastHash = location.hash
  /* the editor's side panel comes in with the rail and the writing column. Opened from a page with the wide rail, the
     rail narrows and the column slides left by the rail's own transition, begun at the click; the panel glides in from
     the right as the editor shows, on the same curve, in the time the rail has left, so the three stop on the same
     frame. Its pane used to rise out of a blur in 0.32 s on its own and stand still while the rest went on for another
     0.2 s. (On the rail's own clock from the click the panel would move a pixel: the spring has done nearly all its way
     by the time the editor is drawn.) Opened from a page with the narrow rail nothing slides, and it just comes in with
     the page */
  let railAt = -1e9
  function sideIn() {
    const s = $('.e:not(.closed) .e-side__in', av), now = document.timeline.currentTime
    if (!s || calm || narrow() || now === null) return
    const left = railAt + (parseFloat(css('--t-soft')) || 700) - now
    if (left < 240) return
    s.animate([{ translate: '24px 0' }, { translate: '0 0' }], { duration: left, easing: css('--spring-soft') })
  }
  addEventListener('hashchange', () => render(false))
  addEventListener('resize', () => { $$('.sg').forEach(sgPill); setRail(parse().name === 'edit' ? 'posts' : parse().name) })

  /* ---- the rail and the account menu --------------------------------------------------------------------------------- */
  const rail = $('.rail')
  function setRail(name) {
    $$('.rail__nav a', rail).forEach((a) => { if (a.dataset.nav === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current') })
    const on = $('[aria-current]', rail), p = $('.rail__pill', rail)
    if (!on) return
    /* the first time it is simply there under its item (as sgPill): opened on 关于, it slid down from the top for 0.7 s */
    const first = !p.style.getPropertyValue('--py')
    if (first) p.style.transition = 'none'
    p.style.setProperty('--py', on.offsetTop + 'px'); p.style.setProperty('--px', on.offsetLeft + 'px'); p.style.setProperty('--pw', on.offsetWidth + 'px')
    if (first) { void p.offsetWidth; p.style.transition = '' }
  }
  $('[data-act="me"]').addEventListener('click', (e) => {
    const box = e.currentTarget.parentNode, old = $('.pop', box)
    if (old) { old.classList.add('out'); old.addEventListener('animationend', () => old.remove(), { once: true }); return }
    box.insertAdjacentHTML('beforeend', `<div class="pop" role="menu"><a href="/" target="_blank" rel="noopener" role="menuitem">${icon('external')}查看前台</a><button type="button" role="menuitem" data-me="pw">${icon('key')}修改密码</button><button type="button" role="menuitem" data-me="out">${icon('logout')}退出</button></div>`)
    $('.pop', box).addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-me]'); if (!b) return
      b.closest('.pop').remove()
      if (b.dataset.me === 'out') $('#logout').submit()
      if (b.dataset.me === 'pw') modal('修改密码', `<div class="f"><label for="pw-old">原密码</label><input class="fld" id="pw-old" type="password" autocomplete="current-password" required></div><div class="f"><label for="pw-new">新密码</label><input class="fld" id="pw-new" type="password" autocomplete="new-password" minlength="10" required></div><div class="f"><label for="pw-new2">再输一次</label><input class="fld" id="pw-new2" type="password" autocomplete="new-password" required></div>`, async (f) => {
        if ($('#pw-new', f).value !== $('#pw-new2', f).value) throw new Error('两次密码不一样')
        await api('POST', '/account/password', { old: $('#pw-old', f).value, new: $('#pw-new', f).value })
        toast('密码已修改')
      })
    })
  })
  addEventListener('pointerdown', (e) => { $$('.rail__me .pop, .h-add .pop').forEach((p) => { if (!p.parentNode.contains(e.target)) { p.classList.add('out'); p.addEventListener('animationend', () => p.remove(), { once: true }) } }) })

  /* ---- the rail as a drawer, on a phone ------------------------------------------------------------------------------
     The button at the top left opens it, a tap beside it, Esc or a page picked in it closes it. A finger can also pull it
     out from the left edge or push it back: it follows the finger (--p, 0 shut to 1 open, set on the drawer and on the
     blur behind it only), and on letting go it opens or shuts by where it is and which way it was going. While it is
     open the page under it does not scroll. The look and the timing are in admin.css (phone, .rail-open / .rail-drag) */
  const railBtn = $('.rail-btn'), scrim = $('.rail-scrim'), railNav = $('.rail__nav', rail)
  const drawerOpen = () => body.classList.contains('rail-open')
  let snapT = 0
  function drawer(open, { snap = false, quiet = false } = {}) {
    if (open && (!narrow() || body.classList.contains('editing'))) return
    body.classList.remove('rail-drag')
    clearTimeout(snapT)
    if (snap) { body.classList.add('rail-snap'); snapT = setTimeout(() => body.classList.remove('rail-snap'), 480) }
    if (quiet) body.classList.remove('rail-snap')
    body.classList.toggle('rail-open', open)
    railBtn.setAttribute('aria-expanded', String(open))
    if (!open && rail.contains(document.activeElement) && !quiet) railBtn.focus({ preventScroll: true })
  }
  railBtn.addEventListener('click', () => drawer(!drawerOpen()))
  scrim.addEventListener('click', () => { if (!dragged) drawer(false) })
  rail.addEventListener('click', (e) => { if (drawerOpen() && e.target.closest('.rail__nav a, .rail__brand')) drawer(false) })
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawerOpen()) drawer(false) })
  addEventListener('resize', () => { if (!narrow() && (drawerOpen() || body.classList.contains('rail-drag'))) drawer(false, { quiet: true }) })
  let g = null, dragged = false
  const setP = (p) => { rail.style.setProperty('--p', p); scrim.style.setProperty('--p', p) }
  function gMove(e) {
    if (!g || e.touches.length !== 1) return
    const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y
    if (!g.dir) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
      g.dir = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      if (g.dir === 'x' && !g.open && dx < 0) g.dir = 'y'
      if (g.dir === 'x') { setP(g.open ? 1 : 0); body.classList.add('rail-drag') }
    }
    if (g.dir === 'y') {
      /* up and down: only the list in the drawer may scroll, never the page under it */
      if (g.open && !(g.inNav && railNav.scrollHeight > railNav.clientHeight + 1)) e.preventDefault()
      if (!g.open) gEnd()
      return
    }
    e.preventDefault()
    const p = Math.min(1, Math.max(0, (g.open ? 1 : 0) + dx / g.w))
    const dt = e.timeStamp - g.lt
    if (dt > 0) { g.v = (t.clientX - g.lx) / dt; g.lx = t.clientX; g.lt = e.timeStamp }
    g.p = p; setP(p)
  }
  function gEnd() {
    removeEventListener('touchmove', gMove)
    if (g && g.dir === 'x') {
      dragged = true; setTimeout(() => { dragged = false }, 350)
      drawer(g.v > .3 ? true : g.v < -.3 ? false : g.p > .5, { snap: true })
    }
    g = null
  }
  addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || !narrow() || body.classList.contains('editing') || $('.modal, .lightbox, .crop, .mpk, .ml-side.on')) return
    const t = e.touches[0], open = drawerOpen()
    if (!open && t.clientX > 24) return
    g = { x: t.clientX, y: t.clientY, open, dir: '', p: open ? 1 : 0, v: 0, lx: t.clientX, lt: e.timeStamp, w: rail.offsetWidth + 34, inNav: !!e.target.closest('.rail__nav') }
    addEventListener('touchmove', gMove, { passive: false })
  }, { passive: true })
  addEventListener('touchend', () => { if (g) gEnd() })
  addEventListener('touchcancel', () => { if (g) gEnd() })

  /* ---- posts ---------------------------------------------------------------------------------------------------- */
  const ps = { tab: 'all', q: '', sel: new Set(), data: null }
  const TABS = [['all', '全部'], ['published', '已发布'], ['draft', '草稿'], ['scheduled', '定时'], ['unlisted', '已下架'], ['trash', '回收区']]
  const chip = (st, label) => `<span class="st st--${st}">${esc(label)}</span>`
  async function pagePosts() {
    ps.data = await api('GET', `/posts?status=${ps.tab}&q=${encodeURIComponent(ps.q)}`)
    ps.sel.clear()
    return () => {
      av.innerHTML = `
        <div class="a-head" data-in><h1>文章</h1><span class="count">${ps.data.counts.all} 篇</span><span class="sp"></span><button class="btn btn--primary" type="button" data-act="new" data-magnet>${icon('plus')}写文章</button></div>
        <div class="p-tools" data-in><label class="searchbox">${icon('search')}<input type="search" placeholder="搜索标题" aria-label="搜索标题" value="${esc(ps.q)}"></label>${sgHTML('tab', TABS.map(([v, l]) => [v, `${l}<small>${ps.data.counts[v]}</small>`]), ps.tab)}</div>
        <div class="p-list" id="plist">${rowsHTML(true)}</div>`
      initPosts()
    }
  }
  function rowHTML(p, enter) {
    const acts = p.status === 'trash'
      ? `<button class="ibtn" type="button" data-act="restore" aria-label="恢复">${icon('restore')}</button><button class="ibtn" type="button" data-act="purge" aria-label="彻底删除">${icon('trash')}</button>`
      : `<button class="ibtn" type="button" data-act="edit" aria-label="编辑">${icon('edit')}</button>${p.status === 'published' || p.status === 'scheduled' ? `<button class="ibtn" type="button" data-act="unlist" aria-label="下架">${icon('takedown')}</button>` : `<button class="ibtn" type="button" data-act="publish" aria-label="上架">${icon('upload')}</button>`}<button class="ibtn" type="button" data-act="delete" aria-label="删除">${icon('trash')}</button>`
    return `<div class="p-row ${ps.sel.has(p.id) ? 'sel' : ''}" data-id="${p.id}" tabindex="0" ${enter ? 'data-in' : ''}>
      <span class="chk" role="checkbox" aria-checked="${ps.sel.has(p.id)}" aria-label="选择" data-chk></span>
      ${p.thumb ? `<span class="thumb"><img class="lz" src="${esc(p.thumb)}" alt="" loading="lazy" decoding="async"></span>` : `<span class="thumb">${icon('doc')}</span>`}
      <div><b>${p.pinned ? icon('pin') : ''}<span>${esc(p.title || '无标题')}</span></b><small>${esc(p.date)} · ${p.minutes} 分钟</small></div>
      ${chip(p.status, p.label)}
      <div class="p-acts">${acts}</div>
    </div>`
  }
  const rowsHTML = (enter) => ps.data.items.length ? ps.data.items.map((p) => rowHTML(p, enter)).join('') : `<div class="p-empty"><div class="kao" aria-hidden="true">(・・?)</div>${ps.tab === 'all' && !ps.q ? `<button class="btn btn--primary" type="button" data-act="new">${icon('plus')}写文章</button>` : ''}</div>`
  function initPosts() {
    const list = $('#plist'), input = $('.searchbox input', av)
    const refreshCounts = () => $$('.sg[data-sg="tab"] button').forEach((b) => { $('small', b).textContent = ps.data.counts[b.dataset.v] })
    const redraw = () => { morph(list, rowsHTML(false)); refreshCounts(); dock() }
    /* the other tabs are fetched ahead, so a tab change is drawn in the same frame as the click (keeper) */
    const urlOf = (tab = ps.tab) => `/posts?status=${tab}&q=${encodeURIComponent(ps.q)}`
    const kp = keeper(), ahead = () => kp.ahead(TABS.map(([v]) => urlOf(v)))
    const swap = swapper(kp, list, (d) => { ps.data = d; ps.sel.clear(); redraw() })
    const load = () => swap(urlOf()).then(ahead)
    kp.put(urlOf(), ps.data)
    later(ahead, 300)
    listen(av, 'pick', (e) => { if (e.detail.name === 'tab') { ps.tab = e.detail.v; load() } })
    let t = 0
    input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { ps.q = input.value.trim(); load() }, 200) })
    const act = async (action, ids, anchor) => {
      if (action === 'delete' && !(await confirmPop(anchor, ids.length > 1 ? `删除 ${ids.length} 篇？回收区里留 30 天` : '删除这篇？回收区里留 30 天', '删除'))) return
      if (action === 'purge' && !(await confirmPop(anchor, ids.length > 1 ? `彻底删除 ${ids.length} 篇？不能恢复` : '彻底删除？不能恢复', '彻底删除'))) return
      try {
        const r = await api('POST', '/posts/bulk', { ids, action, status: ps.tab, q: ps.q })
        ps.data = { items: r.items, counts: r.counts }; ps.sel.clear(); redraw()
        kp.forget(); kp.put(urlOf(), ps.data); later(ahead, 600)
        const words = { publish: '已上架', unlist: '已下架', delete: '已移到回收区', restore: '已恢复', purge: '已彻底删除' }
        toast(`${words[action]} ${r.done} 篇`)
      } catch (e) { fail(e) }
    }
    listen(av, 'click', async (e) => {
      if (e.target.closest('[data-act="new"]')) {
        try { const p = await api('POST', '/posts', {}); location.hash = '#/edit/' + p.id } catch (x) { fail(x) }
        return
      }
      const row = e.target.closest('.p-row'); if (!row) return
      const id = Number(row.dataset.id)
      if (e.target.closest('[data-chk]')) { if (ps.sel.has(id)) ps.sel.delete(id); else ps.sel.add(id); $('.chk', row).setAttribute('aria-checked', String(ps.sel.has(id))); row.classList.toggle('sel', ps.sel.has(id)); dock(); return }
      const a = e.target.closest('[data-act]')
      if (a && a.dataset.act !== 'edit') { act(a.dataset.act, [id], a); return }
      if ((ps.data.items.find((x) => x.id === id) || {}).status === 'trash') return
      location.hash = '#/edit/' + id
    })
    list.addEventListener('keydown', (e) => { const row = e.target.closest('.p-row'); if (row && e.key === 'Enter' && e.target === row) location.hash = '#/edit/' + row.dataset.id })
    function dock() {
      let d = $('.dock')
      if (!ps.sel.size) { if (d && !d.classList.contains('out')) { d.classList.add('out'); d.addEventListener('animationend', () => d.remove(), { once: true }) } return }
      if (!d || d.classList.contains('out')) {
        if (d) d.remove()
        const trash = ps.tab === 'trash'
        body.insertAdjacentHTML('beforeend', `<div class="dock" role="toolbar" aria-label="批量操作"><b></b>${trash
          ? `<button class="btn" type="button" data-dock="restore">${icon('restore')}恢复</button><button class="btn" type="button" data-dock="purge">${icon('trash')}彻底删除</button>`
          : `<button class="btn" type="button" data-dock="publish">${icon('upload')}上架</button><button class="btn" type="button" data-dock="unlist">${icon('takedown')}下架</button><button class="btn" type="button" data-dock="delete">${icon('trash')}删除</button>`}<button class="ibtn" type="button" data-dock="x" aria-label="取消选择">${icon('x')}</button></div>`)
        d = $('.dock')
        d.addEventListener('click', (ev) => {
          const b = ev.target.closest('[data-dock]'); if (!b) return
          if (b.dataset.dock === 'x') { ps.sel.clear(); $$('.p-row.sel').forEach((r) => { r.classList.remove('sel'); $('.chk', r).setAttribute('aria-checked', 'false') }); dock(); return }
          act(b.dataset.dock, [...ps.sel], b)
        })
      }
      const b = $('b', d)
      b.textContent = `已选 ${ps.sel.size} 篇`
      b.animate([{ transform: 'scale(.85)' }, { transform: 'none' }], { duration: 500, easing: css('--spring-bouncy') })
    }
    cleanups.push(() => $$('.dock').forEach((x) => x.remove()))
  }

  /* ---- media: shared tile, the picker, the cropper ------------------------------------------------------------------ */
  const hideFloats = () => { if (fmt) { fmt.remove(); fmt = null } $$('.lpop, .itb-pop').forEach((x) => x.remove()); const s = getSelection(); if (s && !s.isCollapsed) s.collapseToEnd() }
  const ringHTML = '<span class="ring-up"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15"/><circle class="bar" cx="18" cy="18" r="15"/></svg></span>'
  const thumbOf = (m) => m.thumb_url || m.url
  async function uploadMany(files, onTile) {
    const out = []
    for (const f of files) {
      const tile = onTile ? onTile() : null
      try {
        const m = await upload(f, (k) => { const b = tile && $('.bar', tile); if (b) b.style.setProperty('--k', k) })
        mediaCache[m.id] = m; out.push([m, tile])
      } catch (e) { fail(e); if (tile) tile.remove() }
    }
    return out
  }

  /* a modal grid of the library; resolves with the chosen images (or [] when closed) */
  function mediaPicker({ multiple = false, title = '媒体库', ok = '插入' } = {}) {
    hideFloats()
    return new Promise((resolve) => {
      const st = { q: '', items: [], total: 0, sel: new Map(), t: 0 }
      const m = document.createElement('div')
      m.className = 'modal mpk'
      m.innerHTML = `<div class="mpk__box" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="mpk__head"><h2>${esc(title)}</h2><label class="searchbox">${icon('search')}<input type="search" placeholder="搜索" aria-label="搜索图片"></label><span class="sp"></span><button class="btn" type="button" data-k="up">${icon('upload')}上传</button><button class="ibtn" type="button" data-k="x" aria-label="关闭">${icon('x')}</button></div>
        <div class="mpk__grid">${'<div class="mt sk"></div>'.repeat(12)}</div>
        <div class="mpk__foot"><span class="mpk__n"></span><span class="sp"></span><button class="btn" type="button" data-k="x">取消</button><button class="btn btn--primary" type="button" data-k="ok" disabled>${esc(ok)}</button></div></div>`
      body.appendChild(m)
      const grid = $('.mpk__grid', m), okBtn = $('[data-k="ok"]', m), n = $('.mpk__n', m), input = $('input', m)
      const tile = (x) => `<button type="button" class="mt ${st.sel.has(x.id) ? 'on' : ''}" data-id="${x.id}" aria-pressed="${st.sel.has(x.id)}"><img class="lz" src="${esc(thumbOf(x))}" alt="" loading="lazy" decoding="async"><span class="mt__chk" aria-hidden="true">${icon('check')}</span><small>${x.w} × ${x.h}</small></button>`
      const foot = () => { okBtn.disabled = !st.sel.size; n.textContent = st.sel.size ? `已选 ${st.sel.size} 张` : `${st.total} 张` }
      /* the window pops up with placeholder tiles. Pictures that come while it is still popping up simply take their
         place (veiled for a moment, the window rose lighter than it settled); later ones are put in under them and the
         placeholders fade off. A search or more after that changes the tiles over as usual */
      let drawn = false
      const opened = performance.now()
      const draw = () => {
        const html = st.items.length ? st.items.map(tile).join('') + (st.items.length < st.total ? `<button type="button" class="btn mpk__more" data-k="more">更多</button>` : '') : '<div class="p-empty"><div class="kao" aria-hidden="true">(・・?)</div></div>'
        if (!drawn && performance.now() - opened < 200) grid.innerHTML = html
        else morph(grid, html, { reveal: !drawn })
        drawn = true
        foot()
      }
      let seq = 0
      const load = async (more) => {
        const my = ++seq
        if (!more && drawn) busy(grid)
        try {
          const r = await api('GET', `/media/library?q=${encodeURIComponent(st.q)}&offset=${more ? st.items.length : 0}&limit=48`)
          if (my !== seq) return
          r.items.forEach((x) => { mediaCache[x.id] = x })
          st.items = more ? st.items.concat(r.items) : r.items; st.total = r.total; draw()
        } catch (e) { if (my === seq) busy(grid, false); fail(e) }
      }
      const close = (val) => { removeEventListener('keydown', key, true); m.classList.add('out'); m.addEventListener('animationend', () => m.remove(), { once: true }); resolve(val) }
      const done = () => close([...st.sel.values()])
      const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close([]) } }
      addEventListener('keydown', key, true)
      const pickOne = (x, on) => {
        if (!multiple) { st.sel.clear(); $$('.mt.on', grid).forEach((t) => { t.classList.remove('on'); t.setAttribute('aria-pressed', 'false') }) }
        if (on) st.sel.set(x.id, x); else st.sel.delete(x.id)
        const t = $(`.mt[data-id="${x.id}"]`, grid)
        if (t) { t.classList.toggle('on', on); t.setAttribute('aria-pressed', String(on)); popIn($('.mt__chk', t)) }
        foot()
      }
      const add = async (files) => {
        if (!files.length) return
        const empty = $('.p-empty', grid); if (empty) empty.remove()
        const got = await uploadMany(files, () => { const t = document.createElement('div'); t.className = 'mt mt--up'; t.innerHTML = ringHTML; grid.prepend(t); return t })
        got.forEach(([x, t]) => { st.items.unshift(x); st.total++; t.outerHTML = tile(x); pickOne(x, true) })
      }
      m.addEventListener('click', async (e) => {
        if (e.target === m) { close([]); return }
        const k = e.target.closest('[data-k]')
        if (k) {
          if (k.dataset.k === 'x') close([])
          if (k.dataset.k === 'ok') done()
          if (k.dataset.k === 'more') load(true)
          if (k.dataset.k === 'up') add(await pickFile(true))
          return
        }
        const t = e.target.closest('.mt[data-id]')
        if (t) { const x = st.items.find((i) => i.id === Number(t.dataset.id)); if (x) pickOne(x, multiple ? !st.sel.has(x.id) : true) }
      })
      grid.addEventListener('dblclick', (e) => { const t = e.target.closest('.mt[data-id]'); if (t && !multiple) done() })
      input.addEventListener('input', () => { clearTimeout(st.t); st.t = setTimeout(() => { st.q = input.value.trim(); load(false) }, 220) })
      m.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.items].some((i) => i.kind === 'file')) { e.preventDefault(); m.classList.add('drop') } })
      m.addEventListener('dragleave', (e) => { if (!m.contains(e.relatedTarget)) m.classList.remove('drop') })
      m.addEventListener('drop', (e) => { if (!e.dataTransfer) return; e.preventDefault(); m.classList.remove('drop'); add([...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'))) })
      load(false)
      setTimeout(() => input.focus({ preventScroll: true }), 60)
    })
  }

  /* the cover pictures that come with the site (covers.py; admin.html lists them on <body>), first the sky picture
     a new site starts with (''): resolves with the key picked, or undefined when closed */
  let artList = null
  const ARTS = () => artList || (artList = (() => { try { return JSON.parse(document.body.dataset.arts || '[]') } catch (e) { return [] } })())
  const artOf = (k) => { const a = k && ARTS().find((x) => x.key === k); return a ? { ...a, id: 'art-' + a.key, url: a.thumb_url } : null }
  function artPicker(cur) {
    hideFloats()
    return new Promise((resolve) => {
      let sel = cur
      const all = [{ key: '', name: '默认', small_url: document.body.dataset.cover || '' }, ...ARTS()]
      const m = document.createElement('div')
      m.className = 'modal mpk mpk--art'
      m.innerHTML = `<div class="mpk__box" role="dialog" aria-modal="true" aria-label="内置封面">
        <div class="mpk__head"><h2>内置封面</h2><span class="sp"></span><button class="ibtn" type="button" data-k="x" aria-label="关闭">${icon('x')}</button></div>
        <div class="mpk__grid">${all.map((a) => `<button type="button" class="mt${a.key === sel ? ' on' : ''}" data-art="${esc(a.key)}" aria-pressed="${a.key === sel}"><img class="lz" src="${esc(a.small_url)}" alt="" decoding="async"><span class="mt__chk" aria-hidden="true">${icon('check')}</span><small>${esc(a.name)}</small></button>`).join('')}</div>
        <div class="mpk__foot"><span class="sp"></span><button class="btn" type="button" data-k="x">取消</button><button class="btn btn--primary" type="button" data-k="ok"${sel == null ? ' disabled' : ''}>使用</button></div></div>`
      body.appendChild(m)
      const grid = $('.mpk__grid', m), okBtn = $('[data-k="ok"]', m)
      const close = (val) => { removeEventListener('keydown', key, true); m.classList.add('out'); m.addEventListener('animationend', () => m.remove(), { once: true }); resolve(val) }
      const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(undefined) } }
      addEventListener('keydown', key, true)
      m.addEventListener('click', (e) => {
        if (e.target === m) { close(undefined); return }
        const k = e.target.closest('[data-k]')
        if (k) { close(k.dataset.k === 'ok' ? sel : undefined); return }
        const t = e.target.closest('.mt[data-art]')
        if (!t) return
        sel = t.dataset.art
        $$('.mt', grid).forEach((x) => { const on = x === t; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)) })
        popIn($('.mt__chk', t))
        okBtn.disabled = false
      })
      grid.addEventListener('dblclick', (e) => { const t = e.target.closest('.mt[data-art]'); if (t) close(t.dataset.art) })
      setTimeout(() => { const on = $('.mt.on', grid) || $('.mt', grid); if (on) on.focus({ preventScroll: true }) }, 60)
    })
  }

  /* crop an image: drag the frame, pull its handles, pick a ratio; resolves with {x,y,w,h} fractions, null for the whole image, or undefined when cancelled */
  const RATIOS = [['free', '自由'], ['orig', '原图'], ['16:9', '16:9'], ['4:3', '4:3'], ['1:1', '1:1'], ['3:4', '3:4']]
  const HANDLES = { nw: [-1, -1], n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0] }
  function cropper(m, crop, { ratios = RATIOS, label = '裁剪' } = {}) {
    hideFloats()
    return new Promise((resolve) => {
      const W = m.w, H = m.h, MIN = .04
      let r = crop ? { ...crop } : { x: 0, y: 0, w: 1, h: 1 }, rf = 0
      const box = document.createElement('div')
      box.className = 'modal crop'
      box.innerHTML = `<div class="crop__box" role="dialog" aria-modal="true" aria-label="${label}">
        <div class="crop__stage"><div class="crop__img"><img src="${esc(m.url)}" alt="" draggable="false"><div class="crop__rect"><i class="crop__grid"></i>${Object.keys(HANDLES).map((k) => `<span class="crop__h crop__h--${k}" data-h="${k}"></span>`).join('')}</div></div></div>
        <div class="crop__bar"><div class="chips">${ratios.map(([v, l]) => `<button type="button" class="chip" data-ratio="${v}" aria-pressed="${v === 'free'}">${l}</button>`).join('')}</div><span class="crop__px"></span><span class="sp"></span><button class="btn" type="button" data-c="reset">${icon('restore')}还原</button><button class="btn" type="button" data-c="0">取消</button><button class="btn btn--primary" type="button" data-c="1">完成</button></div></div>`
      body.appendChild(box)
      const img = $('.crop__img', box), rect = $('.crop__rect', box), px = $('.crop__px', box)
      const draw = () => {
        rect.style.left = r.x * 100 + '%'; rect.style.top = r.y * 100 + '%'; rect.style.width = r.w * 100 + '%'; rect.style.height = r.h * 100 + '%'
        px.textContent = `${Math.round(r.w * W)} × ${Math.round(r.h * H)}`
      }
      const fit = () => {
        r.w = Math.min(1, Math.max(MIN, r.w)); r.h = Math.min(1, Math.max(MIN, r.h))
        r.x = Math.min(1 - r.w, Math.max(0, r.x)); r.y = Math.min(1 - r.h, Math.max(0, r.y))
      }
      const setRatio = (v) => {
        rf = v === 'free' ? 0 : v === 'orig' ? 1 : (() => { const [a, b] = v.split(':').map(Number); return a / b * H / W })()
        if (!rf) return
        const cx = r.x + r.w / 2, cy = r.y + r.h / 2
        let w = 1, h = w / rf
        if (h > 1) { h = 1; w = rf }
        w *= .9; h *= .9
        r = { x: cx - w / 2, y: cy - h / 2, w, h }; fit(); draw()
      }
      let drag = null
      img.addEventListener('pointerdown', (e) => {
        if (!e.target.closest('.crop__rect')) return
        e.preventDefault(); img.setPointerCapture(e.pointerId)
        const h = e.target.closest('[data-h]')
        drag = { k: h ? HANDLES[h.dataset.h] : null, x0: e.clientX, y0: e.clientY, s: { ...r }, b: img.getBoundingClientRect() }
        box.classList.add('dragging')
      })
      img.addEventListener('pointermove', (e) => {
        if (!drag) return
        const { k, s, b } = drag, dx = (e.clientX - drag.x0) / b.width, dy = (e.clientY - drag.y0) / b.height
        if (!k) { r = { ...s, x: s.x + dx, y: s.y + dy }; fit(); draw(); return }
        const [kx, ky] = k
        const ax = kx > 0 ? s.x : s.x + s.w, ay = ky > 0 ? s.y : s.y + s.h
        let w = kx ? Math.max(MIN, kx > 0 ? s.x + s.w + dx - ax : ax - (s.x + dx)) : s.w
        let h = ky ? Math.max(MIN, ky > 0 ? s.y + s.h + dy - ay : ay - (s.y + dy)) : s.h
        const maxW = kx > 0 ? 1 - ax : kx < 0 ? ax : 1, maxH = ky > 0 ? 1 - ay : ky < 0 ? ay : 1
        w = Math.min(w, maxW); h = Math.min(h, maxH)
        if (rf) {
          if (kx && ky) { if (w / h > rf) w = h * rf; else h = w / rf }
          else if (kx) h = w / rf
          else w = h * rf
          const k2 = Math.min(1, maxW / w, maxH / h, 1 / w, 1 / h); w *= k2; h *= k2
        }
        const x = kx > 0 ? ax : kx < 0 ? ax - w : s.x + (s.w - w) / 2
        const y = ky > 0 ? ay : ky < 0 ? ay - h : s.y + (s.h - h) / 2
        r = { x, y, w, h }; fit(); draw()
      })
      const end = () => { drag = null; box.classList.remove('dragging') }
      img.addEventListener('pointerup', end); img.addEventListener('pointercancel', end)
      const close = (val) => { removeEventListener('keydown', key, true); box.classList.add('out'); box.addEventListener('animationend', () => box.remove(), { once: true }); resolve(val) }
      const finish = () => close(r.x < .001 && r.y < .001 && r.w > .999 && r.h > .999 ? null : { x: +r.x.toFixed(4), y: +r.y.toFixed(4), w: +r.w.toFixed(4), h: +r.h.toFixed(4) })
      const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(undefined) } if (e.key === 'Enter') { e.preventDefault(); finish() } }
      addEventListener('keydown', key, true)
      box.addEventListener('click', (e) => {
        if (e.target === box) { close(undefined); return }
        const c = e.target.closest('[data-c]')
        if (c) { if (c.dataset.c === '1') finish(); else if (c.dataset.c === '0') close(undefined); else { r = { x: 0, y: 0, w: 1, h: 1 }; $$('[data-ratio]', box).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ratio === 'free'))); rf = 0; draw() } }
        const rt = e.target.closest('[data-ratio]')
        if (rt) { $$('[data-ratio]', box).forEach((b) => b.setAttribute('aria-pressed', String(b === rt))); setRatio(rt.dataset.ratio) }
      })
      const im = $('img', box)
      if (im.complete) draw(); else im.addEventListener('load', draw)
      draw()
    })
  }

  /* ---- the media library page ------------------------------------------------------------------------------------- */
  const ms = { q: '', filter: 'all', sel: new Set(), data: null }
  async function pageMedia() {
    ms.data = await api('GET', `/media/library?filter=${ms.filter}&q=${encodeURIComponent(ms.q)}`)
    ms.sel.clear()
    return () => {
      av.innerHTML = `
        <div class="a-head" data-in><h1>媒体库</h1><span class="count" id="ml-count"></span><span class="sp"></span><button class="btn btn--primary" type="button" data-act="ml-up" data-magnet>${icon('upload')}上传</button></div>
        <div class="p-tools" data-in><label class="searchbox">${icon('search')}<input type="search" placeholder="搜索文件名或替代文字" aria-label="搜索图片" value="${esc(ms.q)}"></label>${sgHTML('mf', [['all', `全部<small>${ms.data.counts.all}</small>`], ['used', `在用<small>${ms.data.counts.used}</small>`], ['unused', `没用到<small>${ms.data.counts.unused}</small>`]], ms.filter)}</div>
        <div class="ml" id="ml" data-in>${mlTiles(ms.data.items)}</div>
        <div class="ml-more" id="ml-more"></div>`
      initMedia()
    }
  }
  const mlTile = (x) => `<div class="ml-t ${ms.sel.has(x.id) ? 'sel' : ''}" data-id="${x.id}" tabindex="0" role="button" aria-label="${esc(x.name)}">
      <img class="lz" src="${esc(thumbOf(x))}" alt="" loading="lazy" decoding="async">
      <span class="chk" role="checkbox" aria-checked="${ms.sel.has(x.id)}" aria-label="选择" data-chk></span>
      ${x.used ? `<span class="ml-badge ml-badge--on">${x.used} 处</span>` : '<span class="ml-badge">未使用</span>'}
      <span class="ml-cap"><b>${esc(x.name)}</b><small>${x.w} × ${x.h} · ${bytes(x.bytes)}</small></span></div>`
  const mlTiles = (items) => items.length ? items.map(mlTile).join('') : '<div class="p-empty ml-empty"><div class="kao" aria-hidden="true">(・・?)</div></div>'
  function initMedia() {
    const grid = $('#ml'), more = $('#ml-more'), input = $('.searchbox input', av)
    const head = () => {
      $('#ml-count').textContent = `${ms.data.counts.all} 张 · ${bytes(ms.data.bytes)}`
      $$('.sg[data-sg="mf"] button', av).forEach((b) => { $('small', b).textContent = ms.data.counts[b.dataset.v] })
      more.innerHTML = ms.data.items.length < ms.data.total ? `<button class="btn" type="button" data-act="ml-more">更多 · 还有 ${ms.data.total - ms.data.items.length} 张</button>` : ''
    }
    head()
    /* the other two tabs are fetched ahead, so a tab change is drawn in the same frame as the click */
    const urlOf = (f = ms.filter) => `/media/library?filter=${f}&q=${encodeURIComponent(ms.q)}`
    const kp = keeper(), ahead = () => kp.ahead(['all', 'used', 'unused'].map((f) => urlOf(f)))
    const swap = swapper(kp, grid, (d) => { ms.data = d; ms.sel.clear(); morph(grid, mlTiles(d.items)); head(); dock() })
    const load = () => swap(urlOf()).then(ahead)
    /* after a change made here (upload, delete, rename, replace) what was fetched ahead is out of date */
    const changed = () => { kp.forget(); kp.put(urlOf(), ms.data); later(ahead, 600) }
    kp.put(urlOf(), ms.data)
    later(ahead, 300)
    listen(av, 'pick', (e) => { if (e.detail.name === 'mf') { ms.filter = e.detail.v; load() } })
    let t = 0
    input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { ms.q = input.value.trim(); load() }, 220) })
    const add = async (files) => {
      if (!files.length) return
      const empty = $('.ml-empty', grid); if (empty) empty.remove()
      const got = await uploadMany(files, () => { const x = document.createElement('div'); x.className = 'ml-t ml-t--up'; x.innerHTML = ringHTML; grid.prepend(x); return x })
      got.forEach(([x, tile]) => { x.used = 0; ms.data.items.unshift(x); ms.data.total++; ms.data.counts.all++; ms.data.counts.unused++; ms.data.bytes += x.bytes; tile.outerHTML = mlTile(x); popIn($(`.ml-t[data-id="${x.id}"]`, grid)) })
      head()
      if (got.length) { changed(); toast(`已上传 ${got.length} 张`) }
    }
    listen(av, 'click', async (e) => {
      const a = e.target.closest('[data-act]')
      if (a && a.dataset.act === 'ml-up') { add(await pickFile(true)); return }
      if (a && a.dataset.act === 'ml-more') {
        try {
          const r = await api('GET', `/media/library?filter=${ms.filter}&q=${encodeURIComponent(ms.q)}&offset=${ms.data.items.length}`)
          ms.data.items = ms.data.items.concat(r.items); grid.insertAdjacentHTML('beforeend', r.items.map(mlTile).join('')); head()
          if (!calm) enter(r.items.map((x) => $(`.ml-t[data-id="${x.id}"]`, grid)).filter(Boolean))
        } catch (x) { fail(x) }
        return
      }
      const tile = e.target.closest('.ml-t[data-id]')
      if (!tile) return
      const id = Number(tile.dataset.id)
      if (e.target.closest('[data-chk]')) { if (ms.sel.has(id)) ms.sel.delete(id); else ms.sel.add(id); tile.classList.toggle('sel', ms.sel.has(id)); $('.chk', tile).setAttribute('aria-checked', String(ms.sel.has(id))); dock(); return }
      openDetail(id)
    })
    grid.addEventListener('keydown', (e) => { const tile = e.target.closest('.ml-t[data-id]'); if (tile && e.key === 'Enter' && e.target === tile) openDetail(Number(tile.dataset.id)) })
    listen(av, 'dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.items].some((i) => i.kind === 'file')) { e.preventDefault(); grid.classList.add('drop') } })
    listen(av, 'dragleave', (e) => { if (!av.contains(e.relatedTarget)) grid.classList.remove('drop') })
    listen(av, 'drop', (e) => { if (!e.dataTransfer) return; e.preventDefault(); grid.classList.remove('drop'); add([...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'))) })

    const refreshTile = (x) => { const old = $(`.ml-t[data-id="${x.id}"]`, grid); const i = ms.data.items.findIndex((y) => y.id === x.id); if (i >= 0) ms.data.items[i] = { ...ms.data.items[i], ...x, used: (x.usage || []).length }; if (old) { old.outerHTML = mlTile(ms.data.items[i]) } changed() }
    const removed = (ids) => {
      ids.forEach((id) => {
        const x = ms.data.items.find((y) => y.id === id)
        if (x) { ms.data.counts.all--; ms.data.counts[x.used ? 'used' : 'unused']--; ms.data.bytes -= x.bytes; ms.data.total-- }
        ms.data.items = ms.data.items.filter((y) => y.id !== id); ms.sel.delete(id)
      })
      /* the rest close up behind the ones that went, which fade where they were */
      morph(grid, mlTiles(ms.data.items))
      head(); dock(); changed()
    }
    /* the detail panel takes room from the page as it opens (#av slides over by --ml-room). Left to itself the grid
       dropped a column halfway through and every tile jumped at once; now it takes its final number of columns at the
       start and the tiles glide there, then only grow or shrink with the page */
    let roomT = 0
    const roomFor = (open) => {
      if (body.classList.contains('ml-open') === open) return
      const room = parseFloat(getComputedStyle(body).getPropertyValue('--ml-room')) || 0
      if (calm || matchMedia('(max-width: 860px)').matches) { body.classList.toggle('ml-open', open); return }
      const cs = getComputedStyle(grid), gap = parseFloat(cs.columnGap) || 0, min = parseFloat(cs.getPropertyValue('--tile')) || 168
      const n = Math.max(1, Math.floor((grid.clientWidth + (open ? -room : room) + gap) / (min + gap)))
      const tiles = $$(':scope > .ml-t', grid), was = tiles.map((t) => t.getBoundingClientRect())
      grid.style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))`
      body.classList.toggle('ml-open', open)
      const soft = css('--spring-soft')
      tiles.forEach((t, i) => {
        const r = t.getBoundingClientRect(), a = was[i]
        if (!r.width || !a.width || (a.bottom < 0 && r.bottom < 0) || (a.top > innerHeight && r.top > innerHeight)) return
        t.animate([{ transformOrigin: '0 0', transform: `translate(${a.left - r.left}px, ${a.top - r.top}px) scale(${a.width / r.width})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 700, easing: soft })
      })
      clearTimeout(roomT); roomT = setTimeout(() => { grid.style.gridTemplateColumns = '' }, 760)
    }
    cleanups.push(() => clearTimeout(roomT))
    /* the panel opens on the click with what the list already knows; where the picture is used comes a moment later */
    let detailSeq = 0
    async function openDetail(id) {
      const my = ++detailSeq
      $$('.ml-t.open', grid).forEach((t) => t.classList.remove('open'))
      const tile = $(`.ml-t[data-id="${id}"]`, grid); if (tile) tile.classList.add('open')
      const known = ms.data.items.find((y) => y.id === id)
      let x = known ? { ...known, usage: null } : null
      if (!x) { try { x = await api('GET', '/media/' + id) } catch (err) { fail(err); return } if (my !== detailSeq) return }
      const uses = () => x.usage ? x.usage.length : (x.used || 0)
      const prev = $$('.ml-side').find((s) => s.classList.contains('on'))
      /* another picture while the panel is open: what is in it goes first, on the click (laid over each other, the two
         read as one smudge), then the new one rises in; the panel itself stays where it is */
      if (prev && !calm) {
        await $('.ml-side__in', prev).animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px)' }], { duration: 140, easing: 'cubic-bezier(.25,.6,.4,1)', fill: 'forwards' }).finished.catch(() => {})
        if (my !== detailSeq) return
      }
      $$('.ml-side').forEach((s) => { if (s !== prev) s.remove() })
      const side = document.createElement('aside')
      side.className = 'ml-side'; side.setAttribute('aria-label', '图片详情')
      const useHTML = (u) => u.length ? u.map((w) => w.kind === 'post'
        ? (w.trash ? `<span class="ml-use__i"><b>${esc(w.title)}</b><small>${esc(w.where)} · 回收区</small></span>` : `<a class="ml-use__i" href="#/edit/${w.id}"><b>${esc(w.title)}</b><small>${esc(w.where)}</small></a>`)
        : `<a class="ml-use__i" href="${w.kind === 'home' ? '#/home' : '#/seo'}"><b>${w.kind === 'home' ? '首页' : 'SEO'}</b><small>${esc(w.where)}</small></a>`).join('') : '<span class="ml-use__none" data-k="none">未使用</span>'
      const useNow = () => x.usage ? useHTML(x.usage) : uses() ? '<span class="ml-use__i sk"></span>'.repeat(Math.min(3, uses())) : useHTML([])
      const draw = () => {
        side.innerHTML = `<div class="ml-side__in">
          <div class="ml-side__top"><b>详情</b><span class="sp"></span><button class="ibtn" type="button" data-md="x" aria-label="关闭">${icon('x')}</button></div>
          <div class="ml-prev"><span class="ml-prev__pic">${x.thumb_url ? `<img class="ml-prev__lo" src="${esc(x.thumb_url)}" width="${x.w}" height="${x.h}" alt="">` : ''}<img class="lz" src="${esc(x.url)}?v=${x.bytes}" width="${x.w}" height="${x.h}" alt="" decoding="async"></span></div>
          <div class="f"><label for="md-name">文件名</label><input class="fld" id="md-name" value="${esc(x.name)}" maxlength="120"></div>
          <div class="f"><label for="md-alt">替代文字</label><textarea class="fld" id="md-alt" rows="2" maxlength="200">${esc(x.alt)}</textarea></div>
          <dl class="ml-info"><div><dt>尺寸</dt><dd>${x.w} × ${x.h}</dd></div><div><dt>大小</dt><dd>${bytes(x.bytes)}</dd></div><div><dt>上传</dt><dd>${esc(x.created)}</dd></div></dl>
          <div class="f"><span class="lb">地址</span><div class="ml-url"><code>${esc(x.url)}</code><button class="ibtn" type="button" data-md="copy" aria-label="复制地址">${icon('copy')}</button></div></div>
          <div class="f"><span class="lb">使用 <small>${uses()}</small></span><div class="ml-use">${useNow()}</div></div>
          <div class="row2 ml-acts"><button class="btn" type="button" data-md="replace">${icon('replay')}替换</button><button class="danger-link" type="button" data-md="del">${icon('trash')}删除</button></div></div>`
      }
      draw()
      body.appendChild(side)
      if (prev && !calm) {
        side.style.transition = 'none'; side.classList.add('on'); void side.offsetWidth; side.style.transition = ''
        prev.remove()
        $('.ml-side__in', side).animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: ease, fill: 'backwards' })
      } else {
        if (prev) prev.remove()
        /* its place off screen is worked out first: added in the frame it was put in, the panel had no place to slide
           from and was simply there */
        void side.offsetWidth
        side.classList.add('on'); roomFor(true)
      }
      if (!x.usage) {
        api('GET', '/media/' + id).then((full) => {
          if (!side.isConnected || x.usage) return
          x = { ...full, name: x.name, alt: x.alt }
          $('.lb small', $('.ml-use', side).parentNode).textContent = uses()
          morph($('.ml-use', side), useHTML(x.usage))
        }, fail)
      }
      const close = () => { side.classList.remove('on'); roomFor(false); setTimeout(() => side.remove(), 400); $$('.ml-t.open', grid).forEach((t) => t.classList.remove('open')) }
      const save = async (data) => { try { x = await api('PUT', '/media/' + id, data); refreshTile(x); toast('已保存') } catch (err) { fail(err) } }
      side.addEventListener('change', (e) => {
        if (e.target.id === 'md-name') save({ name: e.target.value })
        if (e.target.id === 'md-alt') save({ alt: e.target.value })
      })
      side.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-md]')
        if (!b) { if (e.target.closest('.ml-use a')) close(); return }
        const k = b.dataset.md
        if (k === 'x') close()
        if (k === 'copy') {
          const url = location.origin + x.url
          const okApi = navigator.clipboard ? await Promise.race([navigator.clipboard.writeText(url).then(() => true), new Promise((r) => setTimeout(() => r(false), 800))]).catch(() => false) : false
          if (!okApi) { const t2 = document.createElement('textarea'); t2.value = url; t2.style.position = 'fixed'; t2.style.opacity = '0'; body.appendChild(t2); t2.select(); try { document.execCommand('copy') } catch (err) { /* nothing more to try */ } t2.remove() }
          b.innerHTML = icon('check'); popIn(b); setTimeout(() => { b.innerHTML = icon('copy') }, 1400); toast('地址已复制')
        }
        if (k === 'replace') {
          const [f] = await pickFile(); if (!f) return
          const fd = new FormData(); fd.append('file', f)
          b.disabled = true
          try { x = await api('POST', `/media/${id}/replace`, fd); mediaCache[id] = x; refreshTile(x); draw(); popIn($('.ml-prev', side)); toast('已替换') } catch (err) { fail(err) }
          b.disabled = false
        }
        if (k === 'del') {
          const n = uses()
          if (!(await confirmPop(b, n ? `在用 ${n} 处，仍然删除？用到它的地方会空出来` : '删除这张图片？不能恢复', '删除'))) return
          try { await api('DELETE', `/media/${id}${n ? '?force=1' : ''}`); close(); removed([id]); toast('已删除') } catch (err) { fail(err) }
        }
      })
      cleanups.push(() => { side.remove(); body.classList.remove('ml-open') })
    }
    function dock() {
      let d = $('.dock')
      if (!ms.sel.size) { if (d && !d.classList.contains('out')) { d.classList.add('out'); d.addEventListener('animationend', () => d.remove(), { once: true }) } return }
      if (!d || d.classList.contains('out')) {
        if (d) d.remove()
        body.insertAdjacentHTML('beforeend', `<div class="dock" role="toolbar" aria-label="批量操作"><b></b><button class="btn" type="button" data-dock="del">${icon('trash')}删除</button><button class="ibtn" type="button" data-dock="x" aria-label="取消选择">${icon('x')}</button></div>`)
        d = $('.dock')
        d.addEventListener('click', async (ev) => {
          const b = ev.target.closest('[data-dock]'); if (!b) return
          if (b.dataset.dock === 'x') { ms.sel.clear(); $$('.ml-t.sel', grid).forEach((t) => { t.classList.remove('sel'); $('.chk', t).setAttribute('aria-checked', 'false') }); dock(); return }
          const ids = [...ms.sel], used = ms.data.items.filter((y) => ms.sel.has(y.id) && y.used).length
          if (!(await confirmPop(b, used ? `删除 ${ids.length} 张？其中 ${used} 张在用` : `删除 ${ids.length} 张？不能恢复`, '删除'))) return
          try { const r = await api('POST', '/media/bulk', { action: 'delete', ids, force: true }); removed(ids); toast(`已删除 ${r.done} 张`) } catch (x) { fail(x) }
        })
      }
      const b = $('b', d); b.textContent = `已选 ${ms.sel.size} 张`
      b.animate([{ transform: 'scale(.85)' }, { transform: 'none' }], { duration: 500, easing: css('--spring-bouncy') })
    }
    cleanups.push(() => $$('.dock').forEach((x) => x.remove()))
  }

  /* ---- the editor ------------------------------------------------------------------------------------------------- */
  const TYPES = [['p', '正文', 'para'], ['h2', '标题', 'heading'], ['h3', '小标题', 'h3'], ['ul', '列表', 'list'], ['ol', '编号列表', 'olist'], ['todo', '待办', 'todo'], ['quote', '引用', 'quote'], ['callout', '提示框', 'bulb'], ['code', '代码块', 'code'], ['img', '图片', 'image'], ['gallery', '图片组', 'gallery'], ['table', '表格', 'table'], ['fold', '折叠块', 'fold'], ['divider', '分隔线', 'divider'], ['video', '视频链接', 'video']]
  const GUT = `<div class="gut"><button type="button" class="add" aria-label="插入块">${icon('plus')}</button><button type="button" class="grip" aria-label="拖动排序">${icon('grip')}</button></div>`
  const RICH = '"true"'
  const PLAIN = typeof document.body.contentEditable === 'string' && (() => { const d = document.createElement('div'); d.contentEditable = 'plaintext-only'; return d.contentEditable === 'plaintext-only' })() ? '"plaintext-only"' : '"true"'
  let mediaCache = {}
  function imgTag(m) { return m ? `<img class="lz" src="${esc(m.thumb_url || m.url)}" data-full="${esc(m.url)}" alt=""${m.linked ? ' referrerpolicy="no-referrer"' : ''}>` : '' }
  /* a picture linked by its address (render.img_src) instead of one in the library */
  const linked = (src, w, h) => ({ linked: true, url: src, thumb_url: src, w: Number(w) || 0, h: Number(h) || 0 })
  const figPic = (f) => f.dataset.src ? linked(f.dataset.src, f.dataset.w, f.dataset.h) : mediaCache[f.dataset.media]
  /* the picture inside an image block; a crop is shown by framing the full image, the real cut is made on save */
  function picHTML(m, crop) {
    if (!m) return '<div class="art pic"></div>'
    const rp = m.linked ? ' referrerpolicy="no-referrer"' : ''
    if (!crop || !m.w || !m.h) return `<div class="art pic"><img class="lz" src="${esc(m.url)}" alt="" draggable="false"${rp}></div>`
    return `<div class="art pic crop-view" style="aspect-ratio:${((crop.w * m.w) / (crop.h * m.h)).toFixed(4)}"><img class="lz" src="${esc(m.url)}" alt="" draggable="false"${rp} style="width:${(100 / crop.w).toFixed(3)}%;left:${(-crop.x / crop.w * 100).toFixed(3)}%;top:${(-crop.y / crop.h * 100).toFixed(3)}%"></div>`
  }
  function figHTML(b) {
    const crop = b.crop || null, m = b.src ? linked(b.src, b.w, b.h) : mediaCache[b.media]
    return `<figure class="fig e-fig" data-media="${b.src ? '' : b.media}"${b.src ? ` data-src="${esc(b.src)}" data-w="${m.w}" data-h="${m.h}"` : ''} data-size="${b.size || 100}" data-align="${b.align || 'center'}" data-wrap="${b.wrap ? 1 : 0}" data-wide="${b.wide ? 1 : 0}" data-crop="${crop ? esc(JSON.stringify(crop)) : ''}" data-alt="${esc(b.alt || '')}">
      <div class="e-pic" tabindex="0" role="button" aria-label="图片">${picHTML(m, crop)}<span class="rs rs--l" data-rs="-1" aria-hidden="true"></span><span class="rs rs--r" data-rs="1" aria-hidden="true"></span><span class="szb" aria-hidden="true"></span></div>
      <figcaption contenteditable=${RICH} data-ph="图注">${b.caption || ''}</figcaption></figure>`
  }
  /* size, side, wrap and wide live on the block so the text around it flows the same way it will on the site */
  function figLayout(eb) {
    const f = $('figure', eb)
    eb.classList.remove('fig-l', 'fig-c', 'fig-r', 'fig-wrap', 'fig-wide', 'sized')
    eb.style.removeProperty('--w')
    if (!f) return
    const size = Number(f.dataset.size) || 100, align = f.dataset.align || 'center'
    if (f.dataset.wide === '1' && size === 100) { eb.classList.add('fig-wide'); return }
    if (size < 100) {
      eb.classList.add('sized', align === 'left' ? 'fig-l' : align === 'right' ? 'fig-r' : 'fig-c')
      eb.style.setProperty('--w', size + '%')
      if (f.dataset.wrap === '1' && size <= 70 && align !== 'center') eb.classList.add('fig-wrap')
    }
    const szb = $('.szb', f); if (szb) szb.textContent = size + '%'
  }
  const CALLOUTS = { tip: 'bulb', info: 'info', ok: 'okc', warn: 'warn' }
  const LANGS = ['js', 'ts', 'python', 'html', 'css', 'json', 'bash', 'sql', 'go', 'rust', 'java', 'c', 'cpp', 'yaml', 'markdown', 'diff']
  function blockInner(b) {
    const t = b.type
    switch (t) {
      case 'h2': case 'h3': return `<${t} contenteditable=${PLAIN} data-ph="${t === 'h2' ? '标题' : '小标题'}">${esc(b.text || '')}</${t}>`
      case 'ul': case 'ol': return `<${t} contenteditable=${RICH}>${(b.items && b.items.length ? b.items : ['']).map((x) => `<li>${x || '<br>'}</li>`).join('')}</${t}>`
      case 'todo': return `<ul class="todo" contenteditable=${RICH}>${(b.items && b.items.length ? b.items : [{ html: '' }]).map((x) => `<li${x.done ? ' class="done"' : ''}>${x.html || '<br>'}</li>`).join('')}</ul>`
      case 'quote': return `<blockquote contenteditable=${RICH} data-ph="引用">${b.html || ''}</blockquote>`
      case 'callout': { const st = CALLOUTS[b.style] ? b.style : 'tip'; return `<div class="callout callout--${st}" data-style="${st}"><button type="button" class="co-ic" aria-label="提示框样式">${icon(CALLOUTS[st])}</button><div contenteditable=${RICH} data-ph="提示">${b.html || ''}</div></div>` }
      case 'code': return `<div class="code"><input class="code-lang" value="${esc(b.lang || '')}" placeholder="语言" aria-label="代码语言" spellcheck="false" list="code-langs"><pre contenteditable=${PLAIN} spellcheck="false" data-ph="代码">${esc(b.code || '')}</pre></div>`
      case 'img': return (b.media && mediaCache[b.media]) || b.src ? figHTML(b)
        : `<div class="up-slot" data-media=""><div class="up-slot__in">${icon('image')}<div class="up-slot__btns"><button type="button" class="btn" data-up="img">${icon('upload')}上传</button><button type="button" class="btn" data-lib="img">${icon('media')}媒体库</button><button type="button" class="btn" data-url="img">${icon('link')}链接</button></div></div></div>`
      case 'gallery': {
        const cols = [2, 3, 4].includes(b.cols) ? b.cols : 3
        return `<div class="gal gal--${cols}" data-cols="${cols}">${(b.media || []).map((x) => x && x.src ? galTile(linked(x.src, x.w, x.h)) : mediaCache[x] ? galTile(mediaCache[x]) : '').join('')}<button type="button" class="gal-add" data-up="gallery" aria-label="上传图片">${icon('plus')}</button></div>
          <div class="gal-tools">${sgHTML('gcols', [['2', '2 列'], ['3', '3 列'], ['4', '4 列']], String(cols))}<button type="button" class="btn" data-lib="gallery">${icon('media')}媒体库</button><button type="button" class="btn" data-url="gallery">${icon('link')}链接</button></div>`
      }
      case 'table': {
        const rows = b.rows && b.rows.length ? b.rows : [['', ''], ['', '']], head = b.head !== false
        return `<div class="tbl" data-head="${head ? 1 : 0}"><table contenteditable=${RICH}><tbody>${rows.map((r, i) => '<tr>' + r.map((c) => i === 0 && head ? `<th>${c}</th>` : `<td>${c}</td>`).join('') + '</tr>').join('')}</tbody></table>
          <div class="tbl-tools"><button type="button" class="btn" data-tbl="row">${icon('plus')}行</button><button type="button" class="btn" data-tbl="col">${icon('plus')}列</button><button type="button" class="btn" data-tbl="-row">${icon('minus')}行</button><button type="button" class="btn" data-tbl="-col">${icon('minus')}列</button><button type="button" class="btn" data-tbl="head" aria-pressed="${head}">表头</button></div></div>`
      }
      case 'fold': return `<details class="fold" open><summary contenteditable=${PLAIN} data-ph="折叠标题">${esc(b.summary || '')}</summary><p contenteditable=${RICH} data-ph="折叠内容">${b.html || ''}</p></details>`
      case 'divider': return `<div class="dv dv--${b.style || 'dots'}" data-style="${b.style || 'dots'}" role="button" tabindex="0" aria-label="分隔线样式"></div>`
      case 'video': return `<div class="video">${icon('video')}<span contenteditable=${PLAIN} data-ph="视频链接">${esc(b.url || '')}</span></div>`
      default: return `<p contenteditable=${RICH} data-ph="正文">${b.html || ''}</p>`
    }
  }
  const galTile = (m) => `<div class="art pic" data-id="${m.linked ? 'link' : m.id}"${m.linked ? ` data-src="${esc(m.url)}" data-w="${m.w}" data-h="${m.h}"` : ''}>${imgTag(m)}<span class="gal-ops"><button type="button" class="gal-mv" data-mv="-1" aria-label="左移">${icon('left')}</button><button type="button" class="gal-mv" data-mv="1" aria-label="右移">${icon('right')}</button><button type="button" class="gal-x" aria-label="移除">${icon('x')}</button></span></div>`
  const blockHTML = (b, isNew) => `<div class="eb ${b.type}${isNew ? ' new' : ''}" data-t="${b.type}">${GUT}${blockInner(b)}</div>`
  /* turn a block's HTML into elements, laying out images on the way */
  function blockEls(list, isNew) {
    const t = document.createElement('template')
    t.innerHTML = list.map((b) => blockHTML(b, isNew)).join('')
    $$('.eb.img', t.content).forEach(figLayout)
    return t.content
  }
  const serialize = (box) => $$(':scope > .eb', box).map(ebData)
  function ebData(el) {
    {
      const t = el.dataset.t
      const ed = $('[contenteditable]', el)
      switch (t) {
        case 'h2': case 'h3': return { type: t, text: ed.textContent.trim() }
        case 'ul': case 'ol': return { type: t, items: $$('li', ed).map((li) => li.innerHTML) }
        case 'todo': return { type: t, items: $$('li', ed).map((li) => ({ html: li.innerHTML, done: li.classList.contains('done') })) }
        case 'code': return { type: t, code: $('pre', el).textContent, lang: $('.code-lang', el).value.trim() }
        case 'callout': return { type: t, html: $('[contenteditable]', el).innerHTML, style: $('.callout', el).dataset.style || 'tip' }
        case 'img': {
          const f = $('figure', el)
          if (!f) return { type: t, media: null }
          const src = f.dataset.src ? { src: f.dataset.src, w: Number(f.dataset.w) || 0, h: Number(f.dataset.h) || 0 } : {}
          return { type: t, media: src.src ? null : Number(f.dataset.media) || null, ...src, caption: $('figcaption', f).innerHTML, alt: f.dataset.alt || '', size: Number(f.dataset.size) || 100,
            align: f.dataset.align || 'center', wrap: f.dataset.wrap === '1', wide: f.dataset.wide === '1', crop: f.dataset.crop ? JSON.parse(f.dataset.crop) : null }
        }
        case 'gallery': return { type: t, media: $$('.gal [data-id]', el).map((x) => x.dataset.src ? { src: x.dataset.src, w: Number(x.dataset.w) || 0, h: Number(x.dataset.h) || 0 } : Number(x.dataset.id)), cols: Number($('.gal', el).dataset.cols) || 3 }
        case 'table': return { type: t, rows: $$('tr', el).map((tr) => $$('th,td', tr).map((c) => c.innerHTML)), head: $('.tbl', el).dataset.head !== '0' }
        case 'fold': return { type: t, summary: $('summary', el).textContent.trim(), html: $('p', el).innerHTML }
        case 'divider': return { type: t, style: $('.dv', el).dataset.style }
        case 'video': return { type: t, url: $('.video span', el).textContent.trim() }
        default: return { type: t, html: ed.innerHTML }
      }
    }
  }

  const es = { device: 'desktop', side: !narrow() }
  async function pageEdit(r) {
    const { post, revisions } = await api('GET', '/posts/' + r.id)
    collectMedia(post)
    return () => { drawEditor(post, revisions) }
  }
  function collectMedia(post) {
    const ids = new Set()
    ;(post.blocks || []).forEach((b) => { if (b.type === 'img' && b.media) ids.add(b.media); if (b.type === 'gallery') (b.media || []).forEach((x) => { if (typeof x === 'number') ids.add(x) }) })
    ;(post.media || []).forEach((m) => { mediaCache[m.id] = m })
    return ids
  }
  function coverHTML(c) {
    return c ? `<div class="e-cover" style="--fx:${c.fx}%;--fy:${c.fy}%"><div class="art pic"><img class="lz" src="${esc(c.url)}" alt="" style="object-position:${c.fx}% ${c.fy}%"></div><span class="focus-dot"></span><div class="e-cover__tools"><button class="ibtn" type="button" data-act="swap" aria-label="更换封面">${icon('replay')}</button><button class="ibtn" type="button" data-act="focus" aria-label="焦点" aria-pressed="false">${icon('focus')}</button><button class="ibtn" type="button" data-act="nocover" aria-label="移除封面">${icon('x')}</button></div></div>`
      : `<button class="add-cover" type="button" data-act="addcover">${icon('image')}添加封面</button>`
  }
  const sideAct = (p) => p.status === 'published' || p.status === 'scheduled' ? `<button class="danger-link" type="button" data-act="unlist">${icon('takedown')}下架</button>` : p.status === 'unlisted' ? `<button class="danger-link" type="button" data-act="relist">${icon('upload')}重新上架</button>` : '<span></span>'
  const pubLabel = (p) => p.status === 'published' ? '更新' : p.status === 'scheduled' ? '更新' : '发布'
  function revHTML(revs) {
    if (!revs.length) return '<div class="p-empty"><div class="kao" aria-hidden="true">(・ω・)</div></div>'
    return `<div class="hist">${revs.map((v, i) => `<div class="${i === 0 ? 'cur' : ''}"><span><b>${esc(v.kind)}</b><small>${esc(v.at)}</small></span><button type="button" data-restore="${v.id}" data-at="${esc(v.at)}">恢复</button></div>`).join('')}</div>`
  }
  function drawEditor(p, revs) {
    av.innerHTML = `
      <div class="e ${es.device === 'phone' ? 'phone' : ''} ${es.side ? '' : 'closed'}" id="ed">
        <div class="e-main">
          <div class="e-top">
            <div class="veil e-veil" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><b></b></div>
            <a class="ibtn" href="#/posts" aria-label="返回文章">${icon('back')}</a>
            <span id="chip">${chip(p.status, p.label)}</span>
            <span class="save" id="save"><i></i><span>已保存</span></span>
            <span class="sp"></span>
            <button class="ibtn" type="button" data-act="undo" aria-label="撤销" disabled>${icon('undo')}</button><button class="ibtn" type="button" data-act="redo" aria-label="重做" disabled>${icon('redo')}</button>
            ${sgHTML('device', [['desktop', '', 'desktop', '电脑'], ['phone', '', 'phone', '手机']], es.device)}
            <a class="ibtn" id="view-link" href="/post/${esc(p.slug)}?preview=1" target="_blank" rel="noopener" aria-label="在前台查看">${icon('external')}</a>
            <button class="ibtn" type="button" data-act="history" aria-label="历史">${icon('history')}</button>
            <button class="ibtn" type="button" data-act="side" aria-label="设置面板" aria-pressed="${es.side}">${icon('layout')}</button>
            <button class="btn btn--primary" type="button" data-act="publish" data-magnet>${pubLabel(p)}</button>
          </div>
          <div class="e-canvas"><div class="paper">
            <div class="cover-slot">${coverHTML(p.cover)}</div>
            <h1 class="e-title" contenteditable=${PLAIN} data-ph="标题">${esc(p.title)}</h1>
            <div class="prose" id="blocks">${(p.blocks.length ? p.blocks : [{ type: 'p', html: '' }]).map((b) => blockHTML(b)).join('')}</div>
          </div></div>
        </div>
        <aside class="e-side" aria-label="文章设置"><div class="e-side__in">
          ${sgHTML('pane', [['set', '设置'], ['seo', 'SEO'], ['toc', '目录'], ['his', '历史']], 'set')}
          <div class="tabpane on fs still" data-pane="set">
            <div class="f"><label for="f-slug">链接名</label><div class="pre"><span>/post/</span><input class="fld" id="f-slug" value="${esc(p.slug)}" spellcheck="false"></div><small class="f-err" id="slug-err" hidden></small></div>
            <div class="f"><label for="f-exc">摘要 <small data-count="f-exc" data-max="120"></small></label><textarea class="fld" id="f-exc" rows="3" placeholder="${esc(p.auto_excerpt)}">${esc(p.excerpt)}</textarea></div>
            <div class="f"><label for="f-time">发布时间</label><input class="fld" id="f-time" type="datetime-local" value="${esc(p.published_at)}"></div>
            <div class="row2"><span>置顶</span>${sw('pin', p.pinned, '置顶')}</div>
            <div class="row2 side-acts"><span class="side-act">${sideAct(p)}</span><button class="danger-link" type="button" data-act="delete">${icon('trash')}删除</button></div>
          </div>
          <div class="tabpane fs" data-pane="seo">
            <div class="f"><label for="f-st">标题 <small data-count="f-st" data-max="60"></small></label><input class="fld" id="f-st" value="${esc(p.seo_title)}" placeholder="${esc(p.title)}"><div class="meter" data-meter="f-st" data-lo="10" data-hi="60"><i></i></div></div>
            <div class="f"><label for="f-sd">描述 <small data-count="f-sd" data-max="160"></small></label><textarea class="fld" id="f-sd" rows="3" placeholder="${esc(p.excerpt || p.auto_excerpt)}">${esc(p.seo_desc)}</textarea><div class="meter" data-meter="f-sd" data-lo="50" data-hi="160"><i></i></div></div>
            <div class="f"><span class="lb">搜索结果</span><div class="gpreview"><span class="u" id="g-u"></span><b id="g-t"></b><p id="g-d"></p></div></div>
            <div class="f"><span class="lb">分享图</span><div class="og-pick" id="og-pick"></div></div>
            <div class="row2"><span>禁止收录</span>${sw('noindex', p.noindex, '禁止收录')}</div>
          </div>
          <div class="tabpane" data-pane="toc"><div class="e-toc" id="e-toc"></div></div>
          <div class="tabpane" data-pane="his">${revHTML(revs)}</div>
        </div></aside>
        <div class="sheet-scrim"></div>
      </div>
      <div class="e-foot"><span id="wc"></span><span>·</span><span id="rt"></span><span>·</span><span id="bc"></span></div>
      <datalist id="code-langs">${LANGS.map((l) => `<option value="${l}">`).join('')}</datalist>`
    initEditor(p)
  }

  function initEditor(post) {
    let p = post
    const ed = $('#ed'), blocks = $('#blocks'), paper = $('.paper', ed), save = $('#save'), title = $('.e-title', ed)
    let dirty = false, timer = 0, inflight = null, pendingFields = {}
    const layoutAll = () => $$('.eb.img', blocks).forEach(figLayout)
    layoutAll()
    const TEXTY = ['p', 'h2', 'h3', 'quote', 'callout', 'ul', 'ol', 'todo']
    const SINGLE = ['p', 'h2', 'h3', 'quote', 'callout']
    const count = () => {
      const n = (title.textContent + $$('[contenteditable]', blocks).map((x) => x.textContent).join('')).replace(/\s/g, '').length
      $('#wc').textContent = `${n.toLocaleString()} 字`; $('#rt').textContent = `约 ${Math.max(1, Math.ceil(n / 300))} 分钟`
      $('#bc').textContent = `${$$(':scope > .eb', blocks).length} 块`
    }
    const outline = () => {
      const hs = $$(':scope > .eb.h2, :scope > .eb.h3', blocks)
      $('#e-toc').innerHTML = hs.length ? hs.map((b, i) => `<button type="button" class="e-toc__${b.dataset.t}" data-toc="${i}">${esc($('[contenteditable]', b).textContent.trim() || (b.dataset.t === 'h2' ? '标题' : '小标题'))}</button>`).join('') : '<div class="p-empty"><div class="kao" aria-hidden="true">(・ω・)</div></div>'
    }
    let olT = 0
    const outlineSoon = () => { clearTimeout(olT); olT = setTimeout(outline, 300) }
    const setSave = (state) => {
      save.classList.toggle('ing', state === 'ing'); save.classList.toggle('bad', state === 'bad')
      $('span', save).textContent = state === 'ing' ? '保存中' : state === 'bad' ? '没保存上' : '已保存'
      if (state === 'ok') popIn($('i', save))
    }
    const apply = (np, revs) => {
      p = np
      $('#chip').innerHTML = chip(p.status, p.label)
      $('[data-act="publish"]', ed).textContent = pubLabel(p)
      $('#view-link').href = `/post/${p.slug}?preview=1`
      if (revs) $('[data-pane="his"]', ed).innerHTML = revHTML(revs)
      $('.side-act', ed).innerHTML = sideAct(p)
      seo()
    }
    async function flush(kind = 'auto') {
      clearTimeout(timer)
      if (inflight) await inflight.catch(() => {})
      const data = { ...pendingFields }
      pendingFields = {}
      if (dirty || kind === 'manual') { data.title = title.textContent.trim(); data.blocks = serialize(blocks) }
      dirty = false
      if (!Object.keys(data).length && kind !== 'manual') return
      data.revision = kind
      setSave('ing')
      inflight = api('PUT', '/posts/' + p.id, data)
      try {
        const r = await inflight
        apply(r.post, r.revisions); setSave('ok')
        $('#slug-err').hidden = true
      } catch (e) {
        setSave('bad')
        if ('slug' in data) { const er = $('#slug-err'); er.textContent = e.message; er.hidden = false; shake($('#f-slug').parentNode); $('#f-slug').value = p.slug } else fail(e)
        throw e
      } finally { inflight = null }
    }

    /* undo and redo: snapshots of the whole article, taken a moment after each change */
    const hist = { list: [], i: -1, t: 0, lock: false }
    const snap = () => JSON.stringify({ title: title.textContent, blocks: serialize(blocks) })
    const histBtns = () => { $('[data-act="undo"]', ed).disabled = hist.i <= 0; $('[data-act="redo"]', ed).disabled = hist.i >= hist.list.length - 1 }
    const commit = () => {
      clearTimeout(hist.t); hist.t = 0
      const s = snap()
      if (s === hist.list[hist.i]) return
      hist.list = hist.list.slice(0, hist.i + 1); hist.list.push(s)
      if (hist.list.length > 120) hist.list.shift()
      hist.i = hist.list.length - 1; histBtns()
    }
    const record = () => { if (hist.lock) return; clearTimeout(hist.t); hist.t = setTimeout(commit, 450) }
    const schedule = () => { dirty = true; setSave('ing'); clearTimeout(timer); timer = setTimeout(() => flush().catch(() => {}), 900); count(); record(); outlineSoon() }
    const field = (k, v, now = false) => { pendingFields[k] = v; clearTimeout(timer); setSave('ing'); timer = setTimeout(() => flush().catch(() => {}), now ? 10 : 700) }
    function travel(d) {
      if (hist.t) commit()
      const j = hist.i + d
      if (j < 0 || j >= hist.list.length) return
      const cur = JSON.parse(hist.list[hist.i]), next = JSON.parse(hist.list[j])
      hist.i = j; hist.lock = true
      selectFig(null)
      let at = next.blocks.findIndex((b, k) => JSON.stringify(b) !== JSON.stringify(cur.blocks[k]))
      if (at < 0) at = next.blocks.length - 1
      title.textContent = next.title
      blocks.replaceChildren(blockEls(next.blocks.length ? next.blocks : [{ type: 'p', html: '' }]))
      $$('.sg', blocks).forEach(sgPill)
      dirty = true; setSave('ing'); clearTimeout(timer); timer = setTimeout(() => flush().catch(() => {}), 900); count(); outline()
      const target = blocks.children[Math.max(0, Math.min(at, blocks.children.length - 1))]
      if (target) {
        const ce = $$('[contenteditable]', target).pop()
        if (ce) { ce.focus({ preventScroll: true }); placeEnd(ce) }
        target.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' })
        target.animate([{ backgroundColor: css('--p-soft') }, { backgroundColor: 'transparent' }], { duration: 800, easing: ease })
      }
      hist.lock = false; histBtns()
    }
    leaving = async () => { try { await flush() } catch (e) { /* the toast already said so */ } return true }
    listen(window, 'beforeunload', (e) => { if (dirty || Object.keys(pendingFields).length) { flush().catch(() => {}); e.preventDefault() } })
    cleanups.push(() => { clearTimeout(timer); clearTimeout(hist.t); clearTimeout(olT) })
    count(); outline(); commit()

    function seo() {
      $$('[data-count]', ed).forEach((s) => { const el = $('#' + s.dataset.count), n = (el.value || el.placeholder).length; s.textContent = `${n} / ${s.dataset.max}`; s.classList.toggle('over', n > Number(s.dataset.max)) })
      $$('[data-meter]', ed).forEach((m) => { const el = $('#' + m.dataset.meter), n = (el.value || el.placeholder).length, lo = +m.dataset.lo, hi = +m.dataset.hi; m.style.setProperty('--w', Math.min(100, n / hi * 100) + '%'); m.classList.toggle('short', n < lo); m.classList.toggle('long', n > hi) })
      $('#g-u').textContent = `${location.host} › post › ${p.slug}`
      $('#g-t').textContent = $('#f-st').value || title.textContent || '标题'
      $('#g-d').textContent = $('#f-sd').value || $('#f-exc').value || p.auto_excerpt
      const og = p.og || p.cover
      $('#og-pick').innerHTML = og
        ? `<div class="cover-pick"><div class="art pic"><img class="lz" src="${esc(og.url)}" alt=""></div><div class="og-tools">${p.og ? `<button class="ibtn" type="button" data-act="og-x" aria-label="改用封面或自动生成">${icon('x')}</button>` : ''}<button class="ibtn" type="button" data-act="og-up" aria-label="选择分享图">${icon('media')}</button></div></div>`
        : `<div class="cover-pick"><div class="art pic"><img class="lz" src="/og/${esc(p.slug)}.png?t=${encodeURIComponent($('#f-st').value || title.textContent)}" alt=""></div><div class="og-tools"><button class="ibtn" type="button" data-act="og-up" aria-label="选择分享图">${icon('media')}</button></div></div>`
    }
    seo()

    /* fields in the side panel */
    $('#f-slug').addEventListener('change', (e) => field('slug', e.target.value.trim(), true))
    $('#f-exc').addEventListener('input', (e) => { field('excerpt', e.target.value); seo() })
    $('#f-time').addEventListener('change', (e) => field('published_at', e.target.value, true))
    $('#f-st').addEventListener('input', (e) => { field('seo_title', e.target.value); seo() })
    $('#f-sd').addEventListener('input', (e) => { field('seo_desc', e.target.value); seo() })
    /* the side panel's tabs: the open pane fades up and away, then the next rises in (.tabpane.on in admin.css);
       a quicker click wins */
    let paneSeq = 0
    const showPane = async (v) => {
      const my = ++paneSeq, cur = $('.tabpane.on', ed)
      if (cur && !calm) await cur.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-8px)' }], { duration: 160, easing: css('--ease-fade'), fill: 'forwards' }).finished.catch(() => {})
      if (my !== paneSeq) return
      $$('.tabpane', ed).forEach((x) => { x.getAnimations().forEach((a) => { if (!(a instanceof CSSAnimation)) a.cancel() }); x.classList.remove('still'); x.classList.toggle('on', x.dataset.pane === v) })
      $$('.tabpane.on .sg', ed).forEach(sgPill)
      if (v === 'toc') outline()
    }
    listen(av, 'pick', (e) => {
      const { name, v } = e.detail
      /* the paper narrows or widens by its own transitions (admin.css .paper); what is on it dips while it reflows */
      if (name === 'device') {
        es.device = v; ed.classList.toggle('phone', v === 'phone')
        if (!calm) $$('.paper > *', ed).forEach((x) => x.animate([{ opacity: 1 }, { opacity: .2, offset: .3 }, { opacity: 1 }], { duration: 640, easing: 'ease-in-out' }))
      }
      if (name === 'pane') showPane(v)
      if (name === 'pin') { field('pinned', v, true); toast(v ? '已置顶' : '已取消置顶') }
      if (name === 'noindex') field('noindex', v, true)
      if (name === 'gcols') { const g = $('.gal', e.target.closest('.eb')); g.dataset.cols = v; g.className = 'gal gal--' + v; schedule() }
    })
    const side = (open) => {
      if (narrow()) ed.classList.toggle('sheet', open); else { ed.classList.toggle('closed', !open); es.side = open }
      $('[data-act="side"]', ed).setAttribute('aria-pressed', String(open))
    }
    if (narrow()) { ed.classList.add('closed'); $('[data-act="side"]', ed).setAttribute('aria-pressed', 'false') }
    $('.sheet-scrim', ed).addEventListener('click', () => side(false))

    async function flushField(data) {
      Object.assign(pendingFields, data)
      await flush()
      const slot = $('.cover-slot', ed)
      if ('cover_id' in data) { slot.innerHTML = coverHTML(p.cover); const im = $('img', slot); if (im) im.animate([{ opacity: 0, filter: 'blur(12px)', transform: 'scale(1.04)' }, { opacity: 1, filter: 'blur(0)', transform: 'none' }], { duration: 700, easing: ease }) }
    }
    const chooseOne = async (t = '选择图片') => (await mediaPicker({ title: t, ok: '使用' }))[0]

    /* ---- image blocks: select, toolbar, resize, crop ---------------------------------------------------------------- */
    let selFig = null
    function itbHTML(f) {
      const size = Number(f.dataset.size) || 100, al = f.dataset.align || 'center', wide = f.dataset.wide === '1', wrap = f.dataset.wrap === '1'
      const canWrap = size <= 70 && al !== 'center' && !wide
      return `<div class="itb" role="toolbar" aria-label="图片">
        <div class="itb__g">${[[40, '小'], [60, '中'], [80, '大'], [100, '满']].map(([v, l]) => `<button type="button" data-it="size" data-v="${v}" aria-pressed="${!wide && size === v}">${l}</button>`).join('')}<button type="button" data-it="wide" aria-pressed="${wide}" aria-label="宽幅">${icon('wide')}</button></div>
        <div class="itb__g">${[['left', 'alignL', '靠左'], ['center', 'alignC', '居中'], ['right', 'alignR', '靠右']].map(([v, ic, l]) => `<button type="button" data-it="align" data-v="${v}" aria-pressed="${al === v}" aria-label="${l}"${size === 100 || wide ? ' disabled' : ''}>${icon(ic)}</button>`).join('')}<button type="button" data-it="wrap" aria-pressed="${wrap && canWrap}" aria-label="文字环绕"${canWrap ? '' : ' disabled'}>${icon(al === 'right' ? 'wrapR' : 'wrapL')}</button></div>
        <div class="itb__g"><button type="button" data-it="crop" aria-label="裁剪" aria-pressed="${!!f.dataset.crop}">${icon('crop')}</button><button type="button" data-it="alt" aria-label="替代文字" aria-pressed="${!!f.dataset.alt}" class="itb__alt">ALT</button><button type="button" data-it="swap" aria-label="替换图片">${icon('replay')}</button><button type="button" data-it="del" aria-label="删除图片">${icon('trash')}</button></div>
      </div>`
    }
    function placeItb(eb) {
      const bar = $('.itb', eb); if (!bar) return
      bar.style.setProperty('--sx', '0px')
      const r = bar.getBoundingClientRect(), lim = $('.e-canvas', ed).getBoundingClientRect()
      const dx = r.left < lim.left + 8 ? lim.left + 8 - r.left : r.right > lim.right - 8 ? lim.right - 8 - r.right : 0
      bar.style.setProperty('--sx', dx + 'px')
    }
    function selectFig(eb, refresh) {
      $$('.itb-pop').forEach((x) => x.remove())
      if (selFig && (selFig !== eb || !eb)) { selFig.classList.remove('sel'); const old = $('.itb', selFig); if (old) old.remove() }
      selFig = eb || null
      if (!eb) return
      const f = $('figure', eb); if (!f) { selFig = null; return }
      eb.classList.add('sel')
      const old = $('.itb', f)
      if (old) old.outerHTML = itbHTML(f)
      else { f.insertAdjacentHTML('afterbegin', itbHTML(f)); if (!refresh && !calm) $('.itb', f).animate([{ opacity: 0, transform: 'translate(calc(-50% + var(--sx, 0px)), 6px) scale(.94)' }, { opacity: 1, transform: 'translate(calc(-50% + var(--sx, 0px)), 0) scale(1)' }], { duration: 420, easing: css('--spring-bouncy') }) }
      placeItb(eb)
    }
    function setFig(eb, patch) {
      const f = $('figure', eb)
      Object.entries(patch).forEach(([k, v]) => { f.dataset[k] = v })
      const size = Number(f.dataset.size) || 100
      if (size > 70 || f.dataset.align === 'center' || f.dataset.wide === '1') f.dataset.wrap = '0'
      figLayout(eb); selectFig(eb, true); schedule()
    }
    function itbPop(eb, btn, inner) {
      $$('.itb-pop').forEach((x) => x.remove())
      const pp = document.createElement('div')
      pp.className = 'pop itb-pop'; pp.innerHTML = inner
      body.appendChild(pp)
      const r = btn.getBoundingClientRect(), w = pp.offsetWidth
      pp.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'
      pp.style.top = r.bottom + 10 + 'px'
      const away = (ev) => { if (!pp.contains(ev.target) && ev.target !== btn) { pp.remove(); removeEventListener('pointerdown', away, true) } }
      setTimeout(() => addEventListener('pointerdown', away, true))
      return pp
    }
    async function swapImage(eb, m) {
      if (!m) return
      const f = $('figure', eb)
      if (m.linked) { f.dataset.media = ''; f.dataset.src = m.url; f.dataset.w = m.w; f.dataset.h = m.h }
      else { mediaCache[m.id] = m; f.dataset.media = m.id; delete f.dataset.src; delete f.dataset.w; delete f.dataset.h }
      f.dataset.crop = ''
      const art = $('.e-pic .art', f); art.outerHTML = picHTML(m, null)
      popIn($('.e-pic .art', f)); figLayout(eb); selectFig(eb, true); schedule()
    }
    async function figAction(eb, b) {
      const f = $('figure', eb), k = b.dataset.it
      if (k === 'size') setFig(eb, { size: b.dataset.v, wide: '0' })
      if (k === 'wide') setFig(eb, f.dataset.wide === '1' ? { wide: '0' } : { wide: '1', size: '100' })
      if (k === 'align') setFig(eb, { align: b.dataset.v })
      if (k === 'wrap') setFig(eb, { wrap: f.dataset.wrap === '1' ? '0' : '1' })
      if (k === 'crop') {
        const m = figPic(f); if (!m || !m.w || !m.h) return
        const c = await cropper(m, f.dataset.crop ? JSON.parse(f.dataset.crop) : null)
        if (c === undefined) return
        f.dataset.crop = c ? JSON.stringify(c) : ''
        $('.e-pic .art', f).outerHTML = picHTML(m, c)
        selectFig(eb, true); schedule(); toast(c ? '已裁剪' : '已还原')
      }
      if (k === 'alt') {
        const pp = itbPop(eb, b, `<div class="f"><label for="alt-in">替代文字</label><input class="fld" id="alt-in" maxlength="200" value="${esc(f.dataset.alt || '')}" placeholder="${esc((mediaCache[f.dataset.media] || {}).alt || '')}"></div>`)
        const i = $('input', pp); i.focus(); i.select()
        i.addEventListener('input', () => { f.dataset.alt = i.value.trim(); b.setAttribute('aria-pressed', String(!!f.dataset.alt)); schedule() })
        i.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === 'Escape') { ev.preventDefault(); pp.remove(); $('.e-pic', f).focus({ preventScroll: true }) } })
      }
      if (k === 'swap') {
        const pp = itbPop(eb, b, `<button type="button" data-sw="up">${icon('upload')}上传</button><button type="button" data-sw="lib">${icon('media')}媒体库</button><button type="button" data-sw="url">${icon('link')}链接</button>`)
        pp.addEventListener('click', async (ev) => {
          const s = ev.target.closest('[data-sw]'); if (!s) return
          pp.remove()
          if (s.dataset.sw === 'lib') swapImage(eb, await chooseOne('替换图片'))
          else if (s.dataset.sw === 'url') swapImage(eb, await imgLinkPop(b, f.dataset.src || ''))
          else { const [file] = await pickFile(); if (!file) return; const art = $('.e-pic .art', f); art.classList.add('loading'); art.insertAdjacentHTML('beforeend', ringHTML); try { swapImage(eb, await upload(file, (q) => { const bar = $('.bar', art); if (bar) bar.style.setProperty('--k', q) })) } catch (x) { fail(x); art.classList.remove('loading'); const rg = $('.ring-up', art); if (rg) rg.remove() } }
        })
      }
      if (k === 'del') removeBlock(eb)
    }
    blocks.addEventListener('pointerdown', (e) => {
      const rs = e.target.closest('.rs')
      if (rs) {
        e.preventDefault()
        const eb = rs.closest('.eb'), f = $('figure', eb), dir = Number(rs.dataset.rs)
        const W = blocks.clientWidth, start = f.dataset.wide === '1' ? 100 : Number(f.dataset.size) || 100, x0 = e.clientX
        const k = (f.dataset.align || 'center') === 'center' ? 2 : 1
        selectFig(eb); eb.classList.add('sizing'); rs.setPointerCapture(e.pointerId)
        const move = (ev) => {
          const v = Math.max(20, Math.min(100, Math.round((start + dir * (ev.clientX - x0) * k / W * 100) / 5) * 5))
          if (String(v) !== f.dataset.size || f.dataset.wide === '1') { f.dataset.size = v; f.dataset.wide = '0'; if (v > 70) f.dataset.wrap = '0'; figLayout(eb) }
        }
        const up = () => { rs.removeEventListener('pointermove', move); rs.removeEventListener('pointerup', up); rs.removeEventListener('pointercancel', up); eb.classList.remove('sizing'); selectFig(eb, true); schedule() }
        rs.addEventListener('pointermove', move); rs.addEventListener('pointerup', up); rs.addEventListener('pointercancel', up)
        return
      }
      const g = e.target.closest('.gut .grip')
      if (g) { const eb = g.closest('.eb'); selectFig(null); dragSort(eb, e, '.eb', () => schedule(), () => blockMenu(eb, g)); return }
      if (selFig && !e.target.closest('.eb.sel figure')) selectFig(null)
    })
    blocks.addEventListener('focusin', (e) => { const pic = e.target.closest('.e-pic'); if (pic) selectFig(pic.closest('.eb')) })
    blocks.addEventListener('animationend', (e) => { if (e.target.classList.contains('eb')) e.target.classList.remove('new') })
    listen(window, 'resize', () => { if (selFig) placeItb(selFig) })

    /* ---- block menu, moving, copying, removing ---------------------------------------------------------------------- */
    const stripTags = (h) => { const d = document.createElement('div'); d.innerHTML = h || ''; return d.textContent }
    function focusIn(b, atEnd = true) {
      if (!b) return
      const ces = $$('[contenteditable]', b), ce = atEnd ? ces.pop() : ces[0]
      if (ce) { ce.focus({ preventScroll: true }); if (atEnd) placeEnd(ce); else placeStart(ce); ce.scrollIntoView({ block: 'nearest' }) } else { b.tabIndex = -1; b.classList.add('picked'); b.focus({ preventScroll: true }) }
    }
    function removeBlock(b, focus = 'prev') {
      const prev = b.previousElementSibling, next = b.nextElementSibling
      if (selFig === b) selectFig(null)
      b.style.pointerEvents = 'none'
      const done = () => {
        b.remove()
        if (!blocks.children.length) blocks.append(blockEls([{ type: 'p', html: '' }], true))
        const to = focus === 'prev' ? prev || next : next || prev
        focusIn(to && to.isConnected ? to : blocks.firstElementChild)
        schedule()
      }
      if (calm) done(); else b.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.96)' }], { duration: 160, easing: ease }).finished.then(done)
    }
    function moveBlock(b, d) {
      const sib = d < 0 ? b.previousElementSibling : b.nextElementSibling
      if (!sib) return
      const r1 = b.getBoundingClientRect().top, s1 = sib.getBoundingClientRect().top
      if (d < 0) sib.before(b); else sib.after(b)
      const opt = { duration: calm ? 1 : 460, easing: css('--spring-soft') }
      b.animate([{ transform: `translateY(${r1 - b.getBoundingClientRect().top}px)` }, { transform: 'none' }], opt)
      sib.animate([{ transform: `translateY(${s1 - sib.getBoundingClientRect().top}px)` }, { transform: 'none' }], opt)
      schedule()
    }
    function dupBlock(b) {
      const frag = blockEls([ebData(b)], true), nb = frag.firstElementChild
      b.after(frag); $$('.sg', nb).forEach(sgPill); focusIn(nb); schedule()
    }
    function convertBlock(b, to) {
      const d = ebData(b), from = d.type
      if (from === to) return
      const items = from === 'todo' ? d.items.map((x) => x.html) : ['ul', 'ol'].includes(from) ? d.items : null
      const html = ['h2', 'h3'].includes(from) ? esc(d.text) : items ? items.filter((x) => stripTags(x).trim()).join('<br>') : d.html || ''
      const lines = () => items || html.split(/<br\s*\/?>/i)
      let nb
      if (['h2', 'h3'].includes(to)) nb = { type: to, text: ['h2', 'h3'].includes(from) ? d.text : stripTags(items ? items.join(' ') : html).trim() }
      else if (['ul', 'ol'].includes(to)) nb = { type: to, items: lines() }
      else if (to === 'todo') nb = { type: to, items: lines().map((h) => ({ html: h, done: false })) }
      else nb = { type: to, html }
      const frag = blockEls([nb], true), n = frag.firstElementChild
      b.replaceWith(frag); focusIn(n); schedule()
    }
    function blockMenu(b, anchor) {
      $$('.bmenu').forEach((x) => x.remove())
      const t = b.dataset.t
      const m = document.createElement('div')
      m.className = 'pop bmenu'; m.setAttribute('role', 'menu')
      m.innerHTML = (TEXTY.includes(t) ? `<div class="bmenu__types">${TYPES.filter(([k]) => TEXTY.includes(k)).map(([k, n, ic]) => `<button type="button" data-bm="to" data-v="${k}" aria-label="${n}" title="${n}" aria-pressed="${k === t}">${icon(ic)}</button>`).join('')}</div>` : '')
        + `<button type="button" data-bm="up" role="menuitem"${b.previousElementSibling ? '' : ' disabled'}>${icon('up')}上移<kbd>⇧⌘↑</kbd></button><button type="button" data-bm="down" role="menuitem"${b.nextElementSibling ? '' : ' disabled'}>${icon('down')}下移<kbd>⇧⌘↓</kbd></button><button type="button" data-bm="dup" role="menuitem">${icon('copy')}复制<kbd>⇧⌘D</kbd></button><button type="button" data-bm="del" role="menuitem" class="bmenu__del">${icon('trash')}删除</button>`
      body.appendChild(m)
      const r = anchor.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight
      m.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right + 6)) + 'px'
      m.style.top = Math.max(8, Math.min(innerHeight - h - 8, r.top - 6)) + 'px'
      b.classList.add('menu-on')
      const close = () => { b.classList.remove('menu-on'); removeEventListener('pointerdown', away, true); removeEventListener('keydown', key, true); m.classList.add('out'); m.addEventListener('animationend', () => m.remove(), { once: true }) }
      const away = (e) => { if (!m.contains(e.target)) close() }
      const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close() } }
      setTimeout(() => { addEventListener('pointerdown', away, true); addEventListener('keydown', key, true) })
      m.addEventListener('click', (e) => {
        const x = e.target.closest('[data-bm]'); if (!x) return
        close()
        const k = x.dataset.bm
        if (k === 'to') convertBlock(b, x.dataset.v)
        if (k === 'up') moveBlock(b, -1)
        if (k === 'down') moveBlock(b, 1)
        if (k === 'dup') dupBlock(b)
        if (k === 'del') removeBlock(b)
      })
    }

    /* ---- clicks across the editor ---------------------------------------------------------------------------------- */
    ed.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-act]')
      if (a) {
        const act = a.dataset.act
        if (act === 'side') side(a.getAttribute('aria-pressed') !== 'true')
        if (act === 'undo') travel(-1)
        if (act === 'redo') travel(1)
        if (act === 'history') { side(true); $('.sg[data-sg="pane"] [data-v="his"]', ed).click() }
        if (act === 'publish') {
          try {
            await flush('manual')
            if (p.status === 'published' || p.status === 'scheduled') { toast('已更新'); burst(a); return }
            const r = await api('POST', `/posts/${p.id}/publish`, {})
            apply(r.post, r.revisions); burst(a); popIn($('#chip .st'))
            toast(r.post.status === 'scheduled' ? `已定时 ${r.post.published_at.replace('T', ' ')}` : '已发布')
          } catch (x) { fail(x) }
        }
        if (act === 'unlist' || act === 'relist' || act === 'delete') {
          if (act === 'delete' && !(await confirmPop(a, '删除这篇？回收区里留 30 天', '删除'))) return
          try {
            await flush()
            await api('POST', '/posts/bulk', { ids: [p.id], action: act === 'relist' ? 'publish' : act })
            if (act === 'delete') { toast('已移到回收区'); location.hash = '#/posts'; return }
            const r = await api('GET', '/posts/' + p.id)
            apply(r.post, r.revisions); popIn($('#chip .st'))
            toast(act === 'unlist' ? '已下架' : '已重新上架')
          } catch (x) { fail(x) }
        }
        if (act === 'addcover' || act === 'swap') { const m = await chooseOne('选择封面'); if (m) { try { await flushField({ cover_id: m.id, cover_fx: 50, cover_fy: 50 }) } catch (x) { /* shown */ } } }
        if (act === 'focus') { const c = $('.e-cover', ed); c.classList.toggle('focusing'); a.setAttribute('aria-pressed', String(c.classList.contains('focusing'))) }
        if (act === 'nocover') { morph($('.cover-slot', ed), coverHTML(null)); pendingFields.cover_id = null; flush().catch(() => {}) }
        if (act === 'og-up') { const m = await chooseOne('选择分享图'); if (m) { try { pendingFields.og_id = m.id; await flush(); toast('分享图已更换') } catch (x) { /* shown */ } } }
        if (act === 'og-x') { pendingFields.og_id = null; await flush().catch(() => {}) }
      }
      const cov = e.target.closest('.e-cover.focusing .art')
      if (cov) {
        const b = cov.getBoundingClientRect(), c = cov.parentNode, fx = +((e.clientX - b.left) / b.width * 100).toFixed(1), fy = +((e.clientY - b.top) / b.height * 100).toFixed(1)
        c.style.setProperty('--fx', fx + '%'); c.style.setProperty('--fy', fy + '%'); $('img', c).style.objectPosition = `${fx}% ${fy}%`
        field('cover_fx', fx); field('cover_fy', fy)
      }
      const rs = e.target.closest('[data-restore]')
      if (rs) {
        if (!(await confirmPop(rs, `恢复到 ${rs.dataset.at} 的版本？当前内容会先存一份`, '恢复'))) return
        try {
          await flush()
          const r = await api('POST', `/posts/${p.id}/revisions/${rs.dataset.restore}/restore`)
          const full = await api('GET', '/posts/' + p.id)
          await ensureMedia(full.post.blocks)
          title.textContent = full.post.title
          blocks.replaceChildren(blockEls(full.post.blocks.length ? full.post.blocks : [{ type: 'p', html: '' }], true))
          $$('.sg', blocks).forEach(sgPill)
          apply(r.post, r.revisions); count(); outline(); commit(); toast(`已恢复到 ${rs.dataset.at} 的版本`)
        } catch (x) { fail(x) }
      }
      const tc = e.target.closest('[data-toc]')
      if (tc) {
        const h = $$(':scope > .eb.h2, :scope > .eb.h3', blocks)[Number(tc.dataset.toc)]
        if (h) { if (narrow()) side(false); h.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); const ce = $('[contenteditable]', h); ce.focus({ preventScroll: true }); placeEnd(ce); h.animate([{ backgroundColor: css('--p-soft') }, { backgroundColor: 'transparent' }], { duration: 900, easing: ease }) }
      }
      const add = e.target.closest('.gut .add')
      if (add) openSlash(add.closest('.eb'), add, 'after')
      const it = e.target.closest('.itb [data-it]')
      if (it) { figAction(it.closest('.eb'), it); return }
      const pic = e.target.closest('.e-pic')
      if (pic && !e.target.closest('.rs')) selectFig(pic.closest('.eb'))
      const up = e.target.closest('[data-up]')
      if (up) {
        const files = await pickFile(up.dataset.up === 'gallery')
        if (files.length) placeImages(up.closest('.eb'), files, up.dataset.up)
      }
      const lk = e.target.closest('[data-url]')
      if (lk) {
        const eb = lk.closest('.eb'), m = await imgLinkPop(lk)
        if (!m || !eb.isConnected) return
        if (lk.dataset.url === 'gallery') { const addBtn = $('.gal-add', eb); addBtn.insertAdjacentHTML('beforebegin', galTile(m)); popIn(addBtn.previousElementSibling) }
        else { const frag = blockEls([{ type: 'img', src: m.url, w: m.w, h: m.h }], true), first = frag.firstElementChild; eb.replaceWith(frag); selectFig(first) }
        schedule()
        return
      }
      const lib = e.target.closest('[data-lib]')
      if (lib) {
        const eb = lib.closest('.eb'), list = await mediaPicker({ multiple: true, title: lib.dataset.lib === 'gallery' ? '添加到图片组' : '插入图片' })
        if (!list.length || !eb.isConnected) return
        list.forEach((m) => { mediaCache[m.id] = m })
        if (lib.dataset.lib === 'gallery') {
          const gal = $('.gal', eb), addBtn = $('.gal-add', gal)
          list.forEach((m) => { addBtn.insertAdjacentHTML('beforebegin', galTile(m)); popIn(addBtn.previousElementSibling) })
        } else {
          const frag = blockEls(list.map((m) => ({ type: 'img', media: m.id })), true)
          const first = frag.firstElementChild
          eb.replaceWith(frag); selectFig(first)
        }
        schedule()
      }
      const gx = e.target.closest('.gal-x')
      if (gx) { const tile = gx.closest('[data-id]'); tile.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.8)' }], { duration: 180, easing: ease }).finished.then(() => { tile.remove(); schedule() }) }
      const mv = e.target.closest('.gal-mv')
      if (mv) {
        const tile = mv.closest('[data-id]'), d = Number(mv.dataset.mv), sib = d < 0 ? tile.previousElementSibling : tile.nextElementSibling
        if (sib && sib.dataset.id) { const r1 = tile.getBoundingClientRect(); if (d < 0) sib.before(tile); else sib.after(tile); const r2 = tile.getBoundingClientRect(); tile.animate([{ transform: `translate(${r1.left - r2.left}px, ${r1.top - r2.top}px)` }, { transform: 'none' }], { duration: calm ? 1 : 420, easing: css('--spring-soft') }); schedule() }
      }
      const co = e.target.closest('.co-ic')
      if (co) {
        const box = co.parentNode, order = Object.keys(CALLOUTS), next = order[(order.indexOf(box.dataset.style) + 1) % order.length]
        box.dataset.style = next; box.className = `callout callout--${next}`; co.innerHTML = icon(CALLOUTS[next]); popIn(co); schedule()
      }
      const tb = e.target.closest('[data-tbl]')
      if (tb) {
        const wrap = tb.closest('.tbl'), table = $('table', wrap), rows = $$('tr', table), head = wrap.dataset.head !== '0'
        const cell = lastCell && table.contains(lastCell) ? lastCell : null
        const ri = cell ? rows.indexOf(cell.parentNode) : rows.length - 1, ci = cell ? [...cell.parentNode.children].indexOf(cell) : rows[0].children.length - 1
        const k = tb.dataset.tbl
        if (k === 'row') { const n = rows[0].children.length; (cell ? cell.parentNode : rows[rows.length - 1]).insertAdjacentHTML('afterend', '<tr>' + '<td></td>'.repeat(n) + '</tr>') }
        if (k === 'col') rows.forEach((tr, i) => tr.children[ci].insertAdjacentHTML('afterend', i === 0 && head ? '<th></th>' : '<td></td>'))
        if (k === '-row' && rows.length > 1) { rows[ri].remove(); if (ri === 0 && head) { const f = $('tr', table); if (f) [...f.children].forEach((c) => { const th = document.createElement('th'); th.innerHTML = c.innerHTML; c.replaceWith(th) }) } }
        if (k === '-col' && rows[0].children.length > 1) rows.forEach((tr) => { if (tr.children[ci]) tr.children[ci].remove() })
        if (k === 'head') {
          const on = !head; wrap.dataset.head = on ? '1' : '0'; tb.setAttribute('aria-pressed', String(on))
          ;[...rows[0].children].forEach((c) => { const n = document.createElement(on ? 'th' : 'td'); n.innerHTML = c.innerHTML; c.replaceWith(n) })
        }
        lastCell = null
        schedule()
      }
      const dv = e.target.closest('.eb .dv')
      if (dv) { const order = ['dots', 'wave', 'line'], next = order[(order.indexOf(dv.dataset.style) + 1) % 3]; dv.className = `dv dv--${next}`; dv.dataset.style = next; schedule() }
      const li = e.target.closest('.todo li')
      if (li && e.clientX - li.getBoundingClientRect().left < 22) { li.classList.toggle('done'); schedule() }
    })
    let lastCell = null
    listen(document, 'selectionchange', () => { const s = getSelection(), n = s.anchorNode, el = n && (n.nodeType === 1 ? n : n.parentElement); const c = el && el.closest('.tbl td, .tbl th'); if (c && blocks.contains(c)) lastCell = c })

    async function placeImages(eb, files, kind) {
      if (kind !== 'gallery') {
        let target = eb
        if (!target || target.dataset.t !== 'img' || $('figure', target)) { const frag = blockEls([{ type: 'img' }], true), nb = frag.firstElementChild; if (target) target.after(frag); else blocks.append(frag); target = nb }
        const slot = $('.up-slot', target)
        slot.innerHTML = ringHTML
        try {
          const m = await upload(files[0], (k) => { const b = $('.bar', slot); if (b) b.style.setProperty('--k', k) })
          mediaCache[m.id] = m
          const frag = blockEls([{ type: 'img', media: m.id }], true), nb = frag.firstElementChild
          target.replaceWith(frag); target = nb
          schedule()
        } catch (e) { fail(e); target.remove() }
        if (files.length > 1) placeImages(target, files.slice(1), 'img')
        return
      }
      const gal = $('.gal', eb), addBtn = $('.gal-add', gal)
      for (const f of files) {
        const tile = document.createElement('div'); tile.className = 'art pic loading'
        tile.innerHTML = ringHTML
        gal.insertBefore(tile, addBtn)
        try {
          const m = await upload(f, (k) => { const b = $('.bar', tile); if (b) b.style.setProperty('--k', k) })
          mediaCache[m.id] = m
          tile.outerHTML = galTile(m)
          popIn($(`[data-id="${m.id}"]`, gal))
        } catch (e) { fail(e); tile.remove() }
      }
      schedule()
    }

    /* drop or paste images straight into the article */
    paper.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.items].some((i) => i.kind === 'file')) { e.preventDefault(); paper.classList.add('drop') } })
    paper.addEventListener('dragleave', (e) => { if (!paper.contains(e.relatedTarget)) paper.classList.remove('drop') })
    paper.addEventListener('drop', (e) => {
      paper.classList.remove('drop')
      if (!e.dataTransfer) return
      const files = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'))
      if (!files.length) return
      e.preventDefault()
      const near = $$('.eb', blocks).find((b) => b.getBoundingClientRect().bottom > e.clientY) || blocks.lastElementChild
      const gal = e.target.closest('.eb.gallery')
      placeImages(gal || near, files, gal ? 'gallery' : 'img')
    })

    /* pasting: images upload, a link over selected text becomes a link, markdown becomes blocks */
    const inline = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>').replace(/~~([^~]+)~~/g, '<s>$1</s>').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>')
    function mdBlocks(text) {
      const lines = text.replace(/\r\n?/g, '\n').split('\n'), out = []
      let para = [], list = null
      const flushPara = () => { if (para.length) { out.push({ type: 'p', html: para.map(inline).join('<br>') }); para = [] } if (list) { out.push(list); list = null } }
      for (let i = 0; i < lines.length; i++) {
        const l = lines[i]
        let m
        if (/^```/.test(l)) { flushPara(); const lang = l.slice(3).trim(), code = []; i++; while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]); out.push({ type: 'code', lang, code: code.join('\n') }); continue }
        if (!l.trim()) { flushPara(); continue }
        if ((m = l.match(/^(#{1,3})\s+(.*)$/))) { flushPara(); out.push({ type: m[1].length === 1 ? 'h2' : 'h3', text: m[2].trim() }); continue }
        if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) { flushPara(); out.push({ type: 'divider', style: 'dots' }); continue }
        if ((m = l.match(/^>\s?(.*)$/))) { const last = out[out.length - 1]; if (!para.length && !list && last && last.type === 'quote' && /^>/.test(lines[i - 1] || '')) last.html += '<br>' + inline(m[1]); else { flushPara(); out.push({ type: 'quote', html: inline(m[1]) }) } continue }
        if ((m = l.match(/^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/))) { if (para.length || (list && list.type !== 'todo')) flushPara(); list = list || { type: 'todo', items: [] }; list.items.push({ html: inline(m[2]), done: m[1] !== ' ' }); continue }
        if ((m = l.match(/^\s*[-*+]\s+(.*)$/))) { if (para.length || (list && list.type !== 'ul')) flushPara(); list = list || { type: 'ul', items: [] }; list.items.push(inline(m[1])); continue }
        if ((m = l.match(/^\s*\d+[.)]\s+(.*)$/))) { if (para.length || (list && list.type !== 'ol')) flushPara(); list = list || { type: 'ol', items: [] }; list.items.push(inline(m[1])); continue }
        if (list) flushPara()
        para.push(l)
      }
      flushPara()
      return out
    }
    paper.addEventListener('paste', (e) => {
      const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'))
      if (files.length) { e.preventDefault(); const gal = e.target.closest('.eb.gallery'); placeImages(gal || e.target.closest('.eb'), files, gal ? 'gallery' : 'img'); return }
      const ce = e.target.closest('[contenteditable]')
      if (!ce || !e.clipboardData) return
      e.preventDefault()
      const text = e.clipboardData.getData('text/plain')
      const sel = getSelection()
      if (/^https?:\/\/\S+$/.test(text.trim()) && sel.rangeCount && !sel.isCollapsed && ce.getAttribute('contenteditable') === 'true') { document.execCommand('createLink', false, text.trim()); return }
      const b = ce.closest('.eb')
      const structural = b && b.dataset.t === 'p' && ce.getAttribute('contenteditable') === 'true' && (/\n/.test(text.trim()) || /^(#{1,3}\s|[-*+]\s|\d+[.)]\s|>\s?|```)/.test(text))
      if (!structural) { document.execCommand('insertText', false, text); return }
      const list = mdBlocks(text)
      if (!list.length) return
      if (list.length === 1 && list[0].type === 'p') { document.execCommand('insertHTML', false, list[0].html); return }
      let rest = list
      if (list[0].type === 'p' && ce.textContent.trim()) { document.execCommand('insertHTML', false, list[0].html); rest = list.slice(1) }
      const frag = blockEls(rest, true), last = frag.lastElementChild
      if (!ce.textContent.trim()) b.replaceWith(frag); else b.after(frag)
      $$('.sg', blocks).forEach(sgPill)
      focusIn(last); schedule(); toast(`已粘贴 ${list.length} 块`)
    })

    ed.addEventListener('input', (e) => { if (!e.target.closest('.e-side')) schedule() })
    title.addEventListener('input', () => { seo() })
    blocks.addEventListener('change', (e) => { if (e.target.matches('.code-lang')) schedule() })
    title.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || (e.key === 'ArrowDown' && caretAt(title, true))) { e.preventDefault(); focusIn(blocks.firstElementChild, false) }
    })

    /* ---- typing ---------------------------------------------------------------------------------------------------- */
    function caretAt(el, end) {
      const s = getSelection()
      if (!s.rangeCount || !s.isCollapsed || !el.contains(s.anchorNode)) return false
      const r = s.getRangeAt(0), t = document.createRange()
      t.selectNodeContents(el)
      if (end) t.setStart(r.endContainer, r.endOffset); else t.setEnd(r.startContainer, r.startOffset)
      return t.toString().replace(/​/g, '') === '' && !(end ? false : t.cloneContents().querySelector('img'))
    }
    const editables = () => [title, ...$$('[contenteditable]', blocks)]
    function textPos(el, off) {
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      let n, left = off
      while ((n = w.nextNode())) { if (left <= n.length) return [n, left]; left -= n.length }
      return [el, el.childNodes.length]
    }
    blocks.addEventListener('keydown', (e) => {
      if (slash && ['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(e.key)) { e.preventDefault(); slashKey(e.key); return }
      const b = e.target.closest('.eb'); if (!b) return
      const t = b.dataset.t, mod = e.metaKey || e.ctrlKey
      if (e.target === b && b.classList.contains('picked')) {
        if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); removeBlock(b) }
        else if (e.key === 'ArrowDown' || e.key === 'Enter') { e.preventDefault(); b.classList.remove('picked'); focusIn(b.nextElementSibling, false) }
        else if (e.key === 'ArrowUp') { e.preventDefault(); b.classList.remove('picked'); focusIn(b.previousElementSibling) }
        else if (!mod) b.classList.remove('picked')
        return
      }
      if (e.target.matches('.e-pic')) {
        if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); removeBlock(b) }
        if (e.key === 'Enter') { e.preventDefault(); const cap = $('figcaption', b); cap.focus(); placeEnd(cap) }
        if (e.key === 'Escape') selectFig(null)
        return
      }
      const ce = e.target.closest('[contenteditable]')
      if (!ce) return
      if (mod && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); moveBlock(b, e.key === 'ArrowUp' ? -1 : 1); ce.focus({ preventScroll: true }); return }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'd') { e.preventDefault(); dupBlock(b); return }
      if (mod && e.key.toLowerCase() === 'k' && ce.getAttribute('contenteditable') === 'true') { e.preventDefault(); if (!getSelection().isCollapsed || inTag('a')) linkPop(); return }
      if (t === 'code' && ce.matches('pre') && e.key === 'Tab') {
        e.preventDefault()
        if (!e.shiftKey) { document.execCommand('insertText', false, '  '); return }
        const s = getSelection(), r = s.getRangeAt(0), pre = document.createRange(); pre.selectNodeContents(ce); pre.setEnd(r.startContainer, r.startOffset)
        const off = pre.toString().length, text = ce.textContent, start = text.lastIndexOf('\n', off - 1) + 1
        const n = (text.slice(start).match(/^ {1,2}/) || [''])[0].length
        if (!n) return
        const [a1, o1] = textPos(ce, start), [a2, o2] = textPos(ce, start + n), rr = document.createRange()
        rr.setStart(a1, o1); rr.setEnd(a2, o2); s.removeAllRanges(); s.addRange(rr); document.execCommand('delete')
        return
      }
      if (e.key === 'Enter' && !e.shiftKey && SINGLE.includes(t)) {
        e.preventDefault()
        if (caretAt(ce, true)) { const frag = blockEls([{ type: 'p' }], true), n = frag.firstElementChild; b.after(frag); $('[contenteditable]', n).focus() }
        else {
          const s = getSelection(), r = s.getRangeAt(0), tail = document.createRange(); tail.selectNodeContents(ce); tail.setStart(r.endContainer, r.endOffset)
          const box = document.createElement('div'); box.appendChild(tail.extractContents())
          const frag = blockEls([{ type: 'p', html: box.innerHTML }], true), n = frag.firstElementChild; b.after(frag)
          const nc = $('[contenteditable]', n); nc.focus(); placeStart(nc)
        }
        schedule(); return
      }
      if (e.key === 'Enter' && !e.shiftKey && ['ul', 'ol', 'todo'].includes(t)) {
        const sel = getSelection(), node = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement)
        const li = node && (node.closest('li') || (/^(UL|OL)$/.test(node.tagName) ? node.children[sel.anchorOffset] || node.lastElementChild : null))
        if (li && !li.textContent.trim() && li === li.parentNode.lastElementChild) {
          e.preventDefault(); li.remove(); const frag = blockEls([{ type: 'p' }], true), n = frag.firstElementChild; b.after(frag); $('[contenteditable]', n).focus(); schedule()
        }
        return
      }
      if (e.key === 'Backspace' && caretAt(ce, false)) {
        if (t === 'p' && !ce.textContent && $$('.eb', blocks).length > 1) { e.preventDefault(); removeBlock(b); return }
        if (['h2', 'h3', 'quote', 'callout'].includes(t) && !ce.textContent.trim()) { e.preventDefault(); convertBlock(b, 'p'); return }
        if (['ul', 'ol', 'todo'].includes(t) && ce.children.length <= 1 && !ce.textContent.trim()) { e.preventDefault(); convertBlock(b, 'p'); return }
        const prev = b.previousElementSibling
        if (SINGLE.includes(t) && ce === $('[contenteditable]', b) && prev) {
          e.preventDefault()
          if (SINGLE.includes(prev.dataset.t)) {
            const pce = $('[contenteditable]', prev), plain = ['h2', 'h3'].includes(prev.dataset.t) || ['h2', 'h3'].includes(t)
            const mark = document.createTextNode('')
            pce.appendChild(mark)
            pce.insertAdjacentHTML('beforeend', plain ? esc(ce.textContent) : ce.innerHTML)
            b.remove(); pce.focus({ preventScroll: true })
            const s = getSelection(), rr = document.createRange(); rr.setStart(mark, 0); rr.collapse(true); s.removeAllRanges(); s.addRange(rr)
            schedule()
          } else { if (prev.dataset.t === 'img' && $('figure', prev)) { selectFig(prev); $('.e-pic', prev).focus({ preventScroll: true }) } else { prev.tabIndex = -1; prev.classList.add('picked'); prev.focus({ preventScroll: true }) } }
          return
        }
      }
      if (e.key === 'Delete' && SINGLE.includes(t) && caretAt(ce, true)) {
        const next = b.nextElementSibling
        if (next && SINGLE.includes(next.dataset.t)) {
          e.preventDefault()
          const nce = $('[contenteditable]', next), plain = ['h2', 'h3'].includes(t) || ['h2', 'h3'].includes(next.dataset.t)
          const mark = document.createTextNode(''); ce.appendChild(mark)
          ce.insertAdjacentHTML('beforeend', plain ? esc(nce.textContent) : nce.innerHTML)
          next.remove()
          const s = getSelection(), rr = document.createRange(); rr.setStart(mark, 0); rr.collapse(true); s.removeAllRanges(); s.addRange(rr)
          schedule(); return
        }
      }
      if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.shiftKey && !mod) {
        const up = e.key === 'ArrowUp'
        if (caretAt(ce, !up)) {
          const all = editables(), i = all.indexOf(ce), to = all[i + (up ? -1 : 1)]
          if (to) { e.preventDefault(); to.focus({ preventScroll: true }); if (up) placeEnd(to); else placeStart(to); to.scrollIntoView({ block: 'nearest' }) }
        }
      }
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'b') { e.preventDefault(); document.execCommand('bold'); fmtState() }
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'i') { e.preventDefault(); document.execCommand('italic'); fmtState() }
    })
    listen(window, 'keydown', (e) => {
      const mod = e.metaKey || e.ctrlKey
      if (!mod) { if (e.key === 'Escape' && selFig) selectFig(null); return }
      const k = e.key.toLowerCase()
      if (k === 's') { e.preventDefault(); flush('manual').then(() => toast('已保存')).catch(() => {}); return }
      const a = document.activeElement
      if (a && a.matches('input, textarea, select')) return
      if (document.querySelector('.modal')) return
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); travel(-1) }
      if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); travel(1) }
    })
    blocks.addEventListener('input', (e) => {
      const b = e.target.closest('.eb')
      if (!b || b.dataset.t !== 'p' || !e.target.matches('[contenteditable]')) { closeSlash(); return }
      const txt = e.target.textContent
      const md = { '#': 'h2', '##': 'h3', '-': 'ul', '*': 'ul', '1.': 'ol', '>': 'quote', '```': 'code', '[]': 'todo', '---': 'divider', '!': 'callout' }
      const m = txt.match(/^(#{1,2}|-|\*|1\.|>|```|\[\]|---|!)[\s ]$/)
      if (m && md[m[1]]) { closeSlash(); convert(b, md[m[1]]); return }
      if (txt.startsWith('/')) openSlash(b, null, 'replace', txt.slice(1)); else closeSlash()
    })
    function convert(b, t) {
      const frag = blockEls([{ type: t }], true), nb = frag.firstElementChild
      b.replaceWith(frag)
      $$('.sg', nb).forEach(sgPill)
      if (t === 'divider') { const f2 = blockEls([{ type: 'p' }], true), np = f2.firstElementChild; nb.after(f2); $('[contenteditable]', np).focus() }
      else { const ce = t === 'code' ? $('pre', nb) : $('[contenteditable]', nb); if (ce) { ce.focus(); placeEnd($('li', ce) || ce) } }
      schedule()
    }
    slashApply = (t) => {
      const { b, mode } = slashCtx
      closeSlash()
      if (mode === 'replace') { convert(b, t); return }
      const frag = blockEls([{ type: t }], true), nb = frag.firstElementChild
      b.after(frag)
      $$('.sg', nb).forEach(sgPill)
      if (t === 'divider') { const f2 = blockEls([{ type: 'p' }], true), np = f2.firstElementChild; nb.after(f2); $('[contenteditable]', np).focus() }
      else { const ce = $('[contenteditable]', nb); if (ce) { ce.focus(); placeEnd($('li', ce) || ce) } }
      schedule()
    }
    linkDone = () => schedule()
    listen(document, 'selectionchange', () => fmtBar(paper))
    listen(window, 'scroll', () => { placeSlash(); fmtBar(paper); if (selFig) placeItb(selFig) }, { passive: true })
    $('.e-canvas', ed).addEventListener('pointerdown', (e) => { if (slash && !slash.contains(e.target) && !e.target.closest('.gut .add')) closeSlash() })
    cleanups.push(() => { closeSlash(); if (fmt) { fmt.remove(); fmt = null } $$('.lpop, .bmenu, .itb-pop').forEach((x) => x.remove()) })
  }
  async function ensureMedia(blocks) {
    const need = []
    blocks.forEach((b) => { if (b.type === 'img' && b.media && !mediaCache[b.media]) need.push(b.media); if (b.type === 'gallery') (b.media || []).forEach((x) => { if (typeof x === 'number' && !mediaCache[x]) need.push(x) }) })
    if (need.length) { const r = await api('GET', '/media?ids=' + need.join(',')); r.items.forEach((m) => { mediaCache[m.id] = m }) }
  }
  const placeEnd = (el) => { const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r) }
  const placeStart = (el) => { const r = document.createRange(); r.selectNodeContents(el); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r) }

  let slash = null, slashCtx = null, slashOn = 0, slashApply = () => {}
  function openSlash(b, anchor, mode, q = '') {
    const list = TYPES.filter(([, n]) => !q || n.includes(q))
    if (!list.length) { closeSlash(); return }
    if (!slash) {
      slash = document.createElement('div'); slash.className = 'slash'; slash.setAttribute('role', 'listbox'); body.appendChild(slash)
      slash.addEventListener('pointerdown', (e) => e.preventDefault())
      slash.addEventListener('click', (e) => { const it = e.target.closest('[data-type]'); if (it) slashApply(it.dataset.type) })
    }
    slashCtx = { b, mode, anchor }; slashOn = 0
    slash.innerHTML = list.map(([t, n, ic], i) => `<button type="button" role="option" data-type="${t}" class="${i === 0 ? 'on' : ''}"><span>${icon(ic)}</span>${n}</button>`).join('')
    placeSlash()
  }
  function placeSlash() {
    if (!slash) return
    const { b, anchor } = slashCtx
    let rect
    if (anchor) rect = anchor.getBoundingClientRect()
    else { const s = getSelection(); rect = s.rangeCount ? s.getRangeAt(0).getBoundingClientRect() : null; if (!rect || !rect.height) rect = b.getBoundingClientRect() }
    if (rect.bottom < 0 || rect.top > innerHeight) { closeSlash(); return }
    slash.style.left = Math.max(8, Math.min(innerWidth - 250, rect.left)) + 'px'
    slash.style.top = (rect.bottom + 350 > innerHeight ? Math.max(8, rect.top - 348) : rect.bottom + 8) + 'px'
  }
  function slashKey(k) {
    const items = $$('button', slash)
    if (k === 'Escape') { closeSlash(); return }
    if (k === 'Enter') { slashApply(items[slashOn].dataset.type); return }
    slashOn = (slashOn + (k === 'ArrowDown' ? 1 : -1) + items.length) % items.length
    items.forEach((x, i) => x.classList.toggle('on', i === slashOn)); items[slashOn].scrollIntoView({ block: 'nearest' })
  }
  function closeSlash() { if (!slash) return; const s = slash; slash = null; s.style.pointerEvents = 'none'; s.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.94)' }], { duration: 140, fill: 'forwards' }); setTimeout(() => s.remove(), 160) }

  /* the format bar over selected text: pressed states, toggles for code and highlight, a link box, clear */
  let fmt = null, linkDone = () => {}
  const FMT = [['bold', 'bold', '粗体'], ['italic', 'italic', '斜体'], ['underline', 'underline', '下划线'], ['strikeThrough', 'strike', '删除线'], ['sep'], ['code', 'code', '行内代码'], ['mark', 'marker', '高亮'], ['link', 'link', '链接'], ['sep'], ['clear', 'eraser', '清除格式']]
  const selEl = () => { const s = getSelection(); if (!s.rangeCount) return null; const n = s.getRangeAt(0).commonAncestorContainer; return n && (n.nodeType === 1 ? n : n.parentElement) }
  const inTag = (tag) => { const el = selEl(), c = el && el.closest(tag); return c && c.closest('[contenteditable="true"]') ? c : null }
  const unwrap = (el) => { const pn = el.parentNode; while (el.firstChild) pn.insertBefore(el.firstChild, el); el.remove(); pn.normalize() }
  const poke = (el) => { const ce = el && (el.closest ? el : el.parentElement).closest('[contenteditable]'); if (ce) ce.dispatchEvent(new Event('input', { bubbles: true })) }
  function fmtState() {
    if (!fmt) return
    $$('[data-cmd]', fmt).forEach((b) => {
      const c = b.dataset.cmd
      let on = false
      try { if (['bold', 'italic', 'underline', 'strikeThrough'].includes(c)) on = document.queryCommandState(c) } catch (e) { /* not supported */ }
      if (c === 'code') on = !!inTag('code')
      if (c === 'mark') on = !!inTag('mark')
      if (c === 'link') on = !!inTag('a')
      b.setAttribute('aria-pressed', String(on))
    })
  }
  function linkPop() {
    const s = getSelection(); if (!s.rangeCount) return
    const range = s.getRangeAt(0).cloneRange(), a = inTag('a'), rect = range.getBoundingClientRect()
    $$('.lpop').forEach((x) => x.remove())
    const pp = document.createElement('div')
    pp.className = 'pop lpop'
    pp.innerHTML = `<form>${icon('link')}<input class="fld" type="text" inputmode="url" placeholder="https://" aria-label="链接地址" value="${esc(a ? a.getAttribute('href') : '')}" spellcheck="false"><button type="submit" class="ibtn" aria-label="确定">${icon('check')}</button>${a ? `<button type="button" class="ibtn" data-l="rm" aria-label="移除链接">${icon('unlink')}</button>` : ''}</form>`
    body.appendChild(pp)
    const w = pp.offsetWidth
    pp.style.left = Math.max(8, Math.min(innerWidth - w - 8, rect.left + rect.width / 2 - w / 2)) + 'px'
    pp.style.top = Math.min(innerHeight - 70, rect.bottom + 12) + 'px'
    const input = $('input', pp)
    setTimeout(() => { input.focus(); input.select() }, 30)
    const back = () => { const s2 = getSelection(); s2.removeAllRanges(); s2.addRange(range) }
    const close = () => { removeEventListener('pointerdown', away, true); pp.classList.add('out'); pp.addEventListener('animationend', () => pp.remove(), { once: true }) }
    const away = (e) => { if (!pp.contains(e.target)) close() }
    setTimeout(() => addEventListener('pointerdown', away, true))
    pp.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); back() } })
    pp.addEventListener('click', (e) => { if (e.target.closest('[data-l="rm"]')) { close(); back(); const sel = getSelection(), r2 = document.createRange(); r2.selectNodeContents(a); sel.removeAllRanges(); sel.addRange(r2); document.execCommand('unlink'); linkDone() } })
    $('form', pp).addEventListener('submit', (e) => {
      e.preventDefault()
      let url = input.value.trim()
      if (!url) { shake(pp); return }
      if (!/^(https?:|mailto:|\/|#)/i.test(url)) url = 'https://' + url
      close(); back()
      if (a) { a.setAttribute('href', url); poke(a) } else document.execCommand('createLink', false, url)
      linkDone()
    })
  }
  function imgLinkPop(anchor, value = '') {
    return new Promise((resolve) => {
      $$('.lpop').forEach((x) => x.remove())
      const rect = anchor.getBoundingClientRect(), pp = document.createElement('div')
      pp.className = 'pop lpop'
      pp.innerHTML = `<form>${icon('image')}<input class="fld" type="text" inputmode="url" placeholder="https://" aria-label="图片链接" value="${esc(value)}" spellcheck="false"><button type="submit" class="ibtn" aria-label="确定">${icon('check')}</button></form>`
      body.appendChild(pp)
      const w = pp.offsetWidth
      pp.style.left = Math.max(8, Math.min(innerWidth - w - 8, rect.left + rect.width / 2 - w / 2)) + 'px'
      pp.style.top = Math.min(innerHeight - 70, rect.bottom + 10) + 'px'
      const input = $('input', pp), ok = $('[type="submit"]', pp)
      setTimeout(() => { input.focus(); input.select() }, 30)
      let done = false
      const close = (val) => {
        if (done) return
        done = true; removeEventListener('pointerdown', away, true)
        pp.classList.add('out'); pp.addEventListener('animationend', () => pp.remove(), { once: true })
        resolve(val)
      }
      const away = (e) => { if (!pp.contains(e.target)) close(null) }
      setTimeout(() => addEventListener('pointerdown', away, true))
      pp.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); close(null) } })
      $('form', pp).addEventListener('submit', (e) => {
        e.preventDefault()
        let url = input.value.trim()
        if (url && !/^[a-z][a-z0-9+.-]*:/i.test(url) && !url.startsWith('/')) url = 'https://' + url
        if (!/^https:\/\/[^\s"'<>\\]+$/i.test(url) && !/^\/(?!\/)[^\s"'<>\\]*$/.test(url)) { shake(pp); input.focus(); return }
        ok.disabled = true; pp.classList.add('busy')
        const img = new Image()
        img.referrerPolicy = 'no-referrer'
        const t = setTimeout(() => { img.src = ''; bad() }, 15000)
        const bad = () => { clearTimeout(t); ok.disabled = false; pp.classList.remove('busy'); shake(pp); toast('图片打不开', true) }
        img.onload = () => { clearTimeout(t); close(linked(url, img.naturalWidth, img.naturalHeight)) }
        img.onerror = bad
        img.src = url
      })
    })
  }
  function fmtBar(paper) {
    const s = getSelection()
    const host = s.rangeCount && !s.isCollapsed && paper.contains(s.anchorNode) ? (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement).closest('[contenteditable="true"]') : null
    if (!host) { if (fmt) { const f = fmt; fmt = null; f.style.pointerEvents = 'none'; f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }); setTimeout(() => f.remove(), 140) } return }
    const r = s.getRangeAt(0).getBoundingClientRect()
    if (!fmt) {
      fmt = document.createElement('div'); fmt.className = 'fmt'; fmt.setAttribute('role', 'toolbar'); fmt.setAttribute('aria-label', '格式')
      fmt.innerHTML = FMT.map(([c, ic, l]) => c === 'sep' ? '<span class="sep"></span>' : `<button type="button" data-cmd="${c}" aria-label="${l}" title="${l}" aria-pressed="false">${icon(ic)}</button>`).join('')
      fmt.addEventListener('pointerdown', (e) => e.preventDefault())
      fmt.addEventListener('click', (e) => {
        const b = e.target.closest('[data-cmd]'); if (!b) return
        const c = b.dataset.cmd, text = getSelection().toString()
        if (c === 'code' || c === 'mark') { const el = inTag(c); if (el) { const host2 = el.parentNode; unwrap(el); poke(host2) } else document.execCommand('insertHTML', false, `<${c}>${esc(text)}</${c}>`) }
        else if (c === 'link') linkPop()
        else if (c === 'clear') { document.execCommand('removeFormat'); document.execCommand('unlink'); ['mark', 'code'].forEach((tg) => { const el = inTag(tg); if (el) { const h = el.parentNode; unwrap(el); poke(h) } }) }
        else document.execCommand(c)
        b.animate([{ transform: 'scale(.8)' }, { transform: 'none' }], { duration: 420, easing: css('--spring-bouncy') })
        fmtState()
      })
      body.appendChild(fmt)
    }
    fmtState()
    const w = fmt.offsetWidth || 300
    fmt.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'
    fmt.style.top = Math.max(8, r.top - 54) + 'px'
  }

  /* ---- colour picker & cover palette ------------------------------------------------------------------------------ */
  const normHex = (v) => {
    const s = String(v || '').trim()
    if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toUpperCase()
    if (/^[0-9a-fA-F]{6}$/.test(s)) return '#' + s.toUpperCase()
    const m = /^#?([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/.exec(s)
    return m ? ('#' + m[1] + m[1] + m[2] + m[2] + m[3] + m[3]).toUpperCase() : null
  }
  const hexRgb = (h) => { const v = normHex(h) || '#000000'; return [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)] }
  const rgbHex = (r, g, b) => '#' + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('').toUpperCase()
  const mixHex = (a, b, t) => { const A = hexRgb(a), B = hexRgb(b); return rgbHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t) }
  const lumaHex = (h) => { const [r, g, b] = hexRgb(h); return (.299 * r + .587 * g + .114 * b) / 255 }
  const satHex = (h) => { const [r, g, b] = hexRgb(h).map((x) => x / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx ? (mx - mn) / mx : 0 }
  const colorDist = (a, b) => { const A = hexRgb(a), B = hexRgb(b); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) }
  function colorPick(name, val, swatches, opts = {}) {
    const cur = normHex(val) || ''
    const list = [...new Set(swatches.map(normHex).filter(Boolean))]
    const isSw = !!(cur && list.includes(cur))
    const pk = cur || normHex(opts.fallback) || list[0] || '#8CC2EE'
    return `<div class="cfield" data-cf="${esc(name)}" data-fb="${esc(pk)}"${opts.clearable ? ' data-clr="1"' : ''}>
      <div class="swatches swatches--sm">
        ${list.map((c) => `<button type="button" style="--c:${c}" data-csw="${c}" aria-pressed="${cur === c}" aria-label="${c}"></button>`).join('')}
        <label class="cpick${cur && !isSw ? ' on' : ''}" style="--c:${cur && !isSw ? cur : pk}" aria-label="自选颜色"><input type="color" data-cpick="${esc(name)}" value="${pk}"></label>
      </div>
      <input class="fld hex" data-chex="${esc(name)}" value="${esc(cur)}" placeholder="${esc(opts.placeholder || '#RRGGBB')}" maxlength="7" spellcheck="false" aria-label="${esc(opts.label || name)}">
      ${opts.clearable ? `<button class="ibtn cfield__x" type="button" data-cclear="${esc(name)}" aria-label="还原"${cur ? '' : ' hidden'}>${icon('x')}</button>` : ''}
    </div>`
  }
  function syncColorField(cf, val) {
    if (!cf) return
    const cur = normHex(val) || ''
    const list = $$('[data-csw]', cf).map((b) => { const c = b.dataset.csw; b.setAttribute('aria-pressed', String(cur === c)); return c })
    const isSw = !!(cur && list.includes(cur))
    const pk = cur || cf.dataset.fb || '#8CC2EE'
    const cp = $('.cpick', cf), pi = $('input[type="color"]', cf), hi = $('.hex', cf), cl = $('.cfield__x', cf)
    if (cp) { cp.classList.toggle('on', !!(cur && !isSw)); cp.style.setProperty('--c', pk) }
    if (pi && pi.value.toUpperCase() !== pk) pi.value = pk
    if (hi && document.activeElement !== hi) hi.value = cur
    if (cl) cl.hidden = !cur
  }
  /* listen, not addEventListener: on the theme page the box is #av itself, which stays from page to page. Kept there, every
     visit added one more set, and a colour picked later also ran the old ones: an extra save bar came up on top of the
     real one, its buttons tied to nothing */
  function bindColorFields(box, onColor) {
    let lastHex = new Map()
    listen(box, 'click', (e) => {
      const swb = e.target.closest('[data-csw]')
      if (swb) {
        const cf = swb.closest('.cfield'), nm = cf.dataset.cf, v = swb.dataset.csw
        syncColorField(cf, v); onColor(nm, v, true); return
      }
      const clr = e.target.closest('[data-cclear]')
      if (clr) {
        const cf = clr.closest('.cfield'), nm = cf.dataset.cf
        syncColorField(cf, ''); onColor(nm, '', true)
      }
    })
    listen(box, 'focusin', (e) => {
      if (e.target.matches('[data-cpick], [data-chex]')) {
        const cf = e.target.closest('.cfield')
        lastHex.set(cf.dataset.cf, $('.hex', cf)?.value || '')
      }
    })
    listen(box, 'input', (e) => {
      if (e.target.matches('[data-cpick]')) {
        const cf = e.target.closest('.cfield'), v = normHex(e.target.value)
        if (!v) return
        syncColorField(cf, v); $('.hex', cf).value = v; onColor(cf.dataset.cf, v, false)
      } else if (e.target.matches('[data-chex]')) {
        const cf = e.target.closest('.cfield'), raw = e.target.value.trim(), v = normHex(raw)
        if (!raw && cf.dataset.clr === '1') { syncColorField(cf, ''); onColor(cf.dataset.cf, '', false) }
        else if (v) { syncColorField(cf, v); onColor(cf.dataset.cf, v, false) }
      }
    })
    listen(box, 'change', (e) => {
      if (e.target.matches('[data-cpick]')) {
        const cf = e.target.closest('.cfield'), v = normHex(e.target.value)
        if (!v) return
        syncColorField(cf, v); $('.hex', cf).value = v
        onColor(cf.dataset.cf, v, true, lastHex.get(cf.dataset.cf) ?? '')
      } else if (e.target.matches('[data-chex]')) {
        const cf = e.target.closest('.cfield'), raw = e.target.value.trim(), v = normHex(raw)
        if (!raw && cf.dataset.clr === '1') {
          syncColorField(cf, ''); onColor(cf.dataset.cf, '', true, lastHex.get(cf.dataset.cf) ?? '')
        } else if (v) {
          e.target.value = v; syncColorField(cf, v)
          onColor(cf.dataset.cf, v, true, lastHex.get(cf.dataset.cf) ?? '')
        } else {
          e.target.value = lastHex.get(cf.dataset.cf) ?? ''; shake(e.target)
        }
      }
    })
  }

  const palCache = new Map()
  async function extractPalette(m, crop) {
    if (!m) return null
    const key = `${m.id}:${crop ? `${crop.x},${crop.y},${crop.w},${crop.h}` : 'full'}`
    if (palCache.has(key)) return palCache.get(key)
    const img = await new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = m.thumb_url || m.url })
    if (!img || !img.naturalWidth) return null
    const S = 96, cv2 = document.createElement('canvas'); cv2.width = S; cv2.height = S
    const c2 = cv2.getContext('2d', { willReadFrequently: true })
    const iw = img.naturalWidth, ih = img.naturalHeight
    const sx = crop ? crop.x * iw : 0, sy = crop ? crop.y * ih : 0
    const sw2 = crop ? crop.w * iw : iw, sh2 = crop ? crop.h * ih : ih
    c2.drawImage(img, sx, sy, sw2, sh2, 0, 0, S, S)
    const d = c2.getImageData(0, 0, S, S).data
    let lumSum = 0, lumN = 0
    const buckets = new Map()
    for (let y = 0; y < S; y += 2) {
      for (let x = 0; x < S; x += 2) {
        const i = (y * S + x) * 4
        if (d[i + 3] < 128) continue
        const r = d[i], g = d[i + 1], b = d[i + 2]
        if (y >= 50 && y <= 88 && x >= 14 && x <= 82) { lumSum += (.299 * r + .587 * g + .114 * b) / 255; lumN++ }
        const bk = `${r >> 4},${g >> 4},${b >> 4}`
        const cur = buckets.get(bk) || { n: 0, r: 0, g: 0, b: 0 }
        cur.n++; cur.r += r; cur.g += g; cur.b += b; buckets.set(bk, cur)
      }
    }
    const list = [...buckets.values()].map((o) => {
      const hex = rgbHex(o.r / o.n, o.g / o.n, o.b / o.n)
      return { hex, score: o.n * (1 + satHex(hex) * 2.4), lum: lumaHex(hex), sat: satHex(hex) }
    }).sort((a, b) => b.score - a.score)
    const picked = []
    for (const item of list) {
      if (picked.every((h) => colorDist(h, item.hex) >= 44)) picked.push(item.hex)
      if (picked.length >= 6) break
    }
    for (const item of list) {
      if (picked.length >= 6) break
      if (!picked.includes(item.hex)) picked.push(item.hex)
    }
    const out = { colors: picked, luma: lumN ? lumSum / lumN : .65 }
    palCache.set(key, out)
    return out
  }
  function autoMatchTitle(pal, style, kana) {
    const colors = (pal && pal.colors) || [], darkBg = (pal ? pal.luma : .65) < .56
    const byLum = [...colors].sort((a, b) => lumaHex(a) - lumaHex(b))
    const bySat = [...colors].sort((a, b) => satHex(b) - satHex(a))
    const accent = bySat[0] || '#8CC2EE'
    const accent2 = bySat.find((c) => c !== accent && colorDist(c, accent) >= 40) || mixHex(accent, '#F5DDE5', .5)
    const deepBase = byLum[0] || '#5A5458'
    const deep = lumaHex(deepBase) > .42 ? mixHex(deepBase, '#3A363B', .52) : deepBase
    const lightBase = byLum[byLum.length - 1] || '#F3F9FE'
    const soft = lumaHex(lightBase) < .88 ? mixHex(lightBase, '#FFFFFF', .78) : lightBase
    if (style === 'solid') {
      return {
        fill: darkBg ? soft : deep, rim: '', glow: darkBg ? 'm' : 's',
        kana_fill: kana ? (darkBg ? mixHex(accent2, '#FFFFFF', .5) : mixHex(accent2, '#4A4348', .25)) : '',
        kana_rim: '', hover_color: '', cap: 'tint',
      }
    }
    if (style === 'halo') {
      return {
        fill: darkBg ? soft : deep, rim: darkBg ? mixHex(accent, '#FFFFFF', .35) : '#FFFFFF', glow: 'l',
        kana_fill: kana ? (darkBg ? mixHex(accent2, '#FFFFFF', .45) : mixHex(accent2, '#4A4348', .2)) : '',
        kana_rim: '', hover_color: '', cap: 'tint',
      }
    }
    const rim1 = lumaHex(accent) > .72 ? mixHex(accent, '#4D5C6E', .35) : accent
    const rim2 = lumaHex(accent2) > .72 ? mixHex(accent2, '#5A4A52', .32) : accent2
    return {
      fill: soft, rim: rim1, glow: 'm',
      kana_fill: kana ? mixHex(accent2, '#FFFFFF', .72) : '',
      kana_rim: kana ? rim2 : '', hover_color: '', cap: 'tint',
    }
  }

  /* ---- home editor -------------------------------------------------------------------------------------------------- */
  const BTYPES = { hero: ['封面区', 'home'], pin: ['置顶文章', 'pin'], latest: ['最新文章', 'list'], text: ['文字', 'text'], quote: ['大字引言', 'quote'], divider: ['分隔线', 'divider'], gap: ['间距', 'minus'] }
  const hs = { sel: 'hero', device: 'desktop', undo: [], redo: [], data: null }
  const HOVERS = [['wave', '波浪'], ['lift', '上跳'], ['jelly', '果冻'], ['swing', '摇摆'], ['grow', '放大'], ['none', '无']]
  const COVER_RATIOS = [['free', '自由'], ['16:9', '电脑'], ['9:19.5', '手机'], ['orig', '原图']]
  const TITLE_DEF = { style: 'sticker', fill: '', rim: '', rim_w: 'm', kana: true, kana_fill: '', kana_rim: '', glow: 'm', hover_color: '', cap: 'pink' }
  const titleOf = (H) => ({ ...TITLE_DEF, ...(H.title || {}) })
  const titleDirty = (T) => Object.keys(TITLE_DEF).some((k) => T[k] !== TITLE_DEF[k])
  const TITLE_SW = ['#F3F9FE', '#FFFFFF', '#5A5458', '#6B8CAE', '#8CC2EE', '#D896AB']
  const RIM_SW = ['#B4D8F4', '#8CC2EE', '#6C8EAD', '#EFBCCA', '#FFFFFF', '#5A5458']
  /* the picture the cover shows: one from the media library (while the draft still points at it), else a built-in one */
  const coverSrc = (H) => (hs.data.bg_media && H.bg_media === hs.data.bg_media.id ? hs.data.bg_media : null) || (H.bg === 'cover' ? artOf(H.bg_art) : null)
  /* the cover picture in the inspector, framed the way the cover frames a picked part (.cover__px--crop in site.css), in a 2:1 box */
  function bgThumb(m, c) {
    if (!c) return `<img class="lz" src="${esc(m.url)}" alt="">`
    const a = m.w / m.h, bh = .5, cx = c.x + c.w / 2, cy = c.y + c.h / 2
    const dw = Math.max(1, bh * a, Math.min(1 / c.w, bh * a / c.h)), dh = dw / a
    const l = Math.min(0, Math.max(1 - dw, .5 - cx * dw)), t = Math.min(0, Math.max(bh - dh, bh / 2 - cy * dh))
    return `<img class="lz crop-fit" src="${esc(m.url)}" alt="" style="width:${(dw * 100).toFixed(2)}%;left:${(l * 100).toFixed(2)}%;top:${(t / bh * 100).toFixed(2)}%">`
  }
  const coverInsp = (c) => `
      <div class="row2"><span>高度</span>${sgHTML('ch', [['s', '中'], ['m', '高'], ['l', '满屏']], c.height || 'm')}</div>
      <div class="row2"><span>遮罩</span>${sgHTML('shade', [['none', '无'], ['light', '浅'], ['mid', '深']], c.shade || 'light')}</div>
      <div class="row2"><span>底部模糊</span>${sw('cmist', !!c.mist, '底部模糊')}</div>
      ${c.mist ? `<div class="row2"><span>模糊高度</span>${sgHTML('mh', [['s', '矮'], ['m', '中'], ['l', '高']], c.mist_h || 'm')}</div>
        <div class="row2"><span>模糊强度</span>${sgHTML('mb', [['s', '轻'], ['m', '中'], ['l', '重']], c.mist_b || 'm')}</div>
        <div class="row2"><span>浅色浓度</span>${sgHTML('mt', [['s', '淡'], ['m', '中'], ['l', '浓']], c.mist_t || 'm')}</div>
        <div class="row2"><span>仅封面时延到底部</span>${sw('creach', !!c.reach, '仅封面时延到底部')}</div>` : ''}
      <div class="row2"><span>缓慢推近</span>${sw('cmotion', c.motion !== false, '缓慢推近')}</div>
      <div class="row2"><span>底部波浪</span>${sw('cwave', c.wave !== false, '底部波浪')}</div>
      <div class="row2"><span>弹幕</span>${sw('cdm', !!c.danmaku, '弹幕')}</div>
      ${c.danmaku ? `<div class="row2"><span>带上文章标题</span>${sw('ctitles', c.titles !== false, '带上文章标题')}</div>
        <div class="f"><span class="lb">弹幕词 <small>${(c.words || []).length} / 30</small></span><div class="edit-chips" id="dmw">${(c.words || []).map((w, i) => `<span class="chip k${i % 3}" data-w="${esc(w)}">${esc(w)}<button type="button" aria-label="移除 ${esc(w)}">${icon('x')}</button></span>`).join('')}<input aria-label="添加弹幕词" placeholder="＋" maxlength="24"></div></div>` : ''}`
  async function pageHome() {
    hs.data = await api('GET', '/home')
    hs.undo = []; hs.redo = []
    if (!hs.data.draft.blocks.some((b) => b.key === hs.sel)) hs.sel = 'hero'
    return () => {
      av.innerHTML = `
        <div class="a-head" data-in><h1>首页</h1><span class="st st--scheduled" id="dirty" ${hs.data.dirty ? '' : 'hidden'}>未发布</span><span class="sp"></span>
          <button class="ibtn" type="button" data-act="undo" aria-label="撤销" disabled>${icon('undo')}</button><button class="ibtn" type="button" data-act="redo" aria-label="重做" disabled>${icon('redo')}</button>
          ${sgHTML('device', [['desktop', '', 'desktop', '电脑'], ['phone', '', 'phone', '手机']], hs.device)}
          <button class="btn" type="button" data-act="discard" ${hs.data.dirty ? '' : 'hidden'}>还原</button>
          <button class="btn btn--primary" type="button" data-act="publish" data-magnet>发布</button></div>
        <div class="h">
          <div class="h-blocks" id="hb" data-in>${blockRows()}${ADD_BLOCK()}</div>
          <div class="stagewrap" id="stage" data-in><div class="frame wait" id="frame"><iframe src="/?preview=draft" title="首页预览"></iframe><i class="frame__wait sk" aria-hidden="true"></i></div></div>
          <div class="h-insp" id="insp" data-in>${inspHTML()}</div>
        </div>`
      initHome()
    }
  }
  const palHTML = (pal) => `<div class="swatches swatches--sm">${pal.colors.map((c) => `<button type="button" style="--c:${c}" data-pal-c="${c}" aria-label="${c}"></button>`).join('')}</div><button type="button" class="btn pal-btn" data-act="tmatch">${icon('palette')}一键适配</button>`
  const ADD_BLOCK = () => `<div class="h-add" data-k="add"><button class="btn" type="button" data-act="add">${icon('plus')}添加块</button></div>`
  const blockRows = () => hs.data.draft.blocks.map((b) => `<div class="h-b ${b.key === hs.sel ? 'on' : ''} ${b.on ? '' : 'off'}" data-key="${esc(b.key)}" tabindex="0"><span class="grip" aria-label="拖动排序">${icon('grip')}</span><span class="ic">${icon(BTYPES[b.type][1])}</span><b>${BTYPES[b.type][0]}</b><button class="ibtn" type="button" data-act="eye" aria-label="${b.on ? '隐藏' : '显示'}">${icon(b.on ? 'eye' : 'eyeoff')}</button></div>`).join('')
  function inspHTML() {
    const H = hs.data.draft, b = H.blocks.find((x) => x.key === hs.sel) || H.blocks[0]
    const head = `<h2><span class="ic">${icon(BTYPES[b.type][1])}</span>${BTYPES[b.type][0]}</h2>`
    const mobile = `<div class="row2"><span>手机上显示</span>${sw('m', b.m !== false, '手机上显示')}</div>`
    const remove = ['text', 'quote', 'divider', 'gap'].includes(b.type) ? `<button class="danger-link" type="button" data-act="remove">${icon('trash')}移除</button>` : ''
    let f = ''
    if (b.type === 'hero') {
      const T = titleOf(H), ts = T.style || 'sticker', isRim = ts === 'sticker' || ts === 'thin'
      const solidDef = ts === 'solid' || ts === 'halo'
      const src = coverSrc(H), m = src, pal = m ? palCache.get(`${m.id}:${(H.cover || {}).crop ? `${H.cover.crop.x},${H.cover.crop.y},${H.cover.crop.w},${H.cover.crop.h}` : 'full'}`) : null
      f = `
      <div class="f"><label for="h-name">站名</label><input class="fld" id="h-name" data-k="name" value="${esc(H.name)}" maxlength="30"></div>
      <div class="f"><label for="h-tag">一句话</label><input class="fld" id="h-tag" data-k="tagline" value="${esc(H.tagline)}" maxlength="80"></div>
      <div class="f"><span class="lb">背景</span>${sgHTML('bg', [['plain', '纯色'], ['image', '图片'], ['cover', '大封面']], H.bg)}</div>
      ${H.bg === 'image' || H.bg === 'cover' ? `<div class="f"><span class="lb">${H.bg === 'cover' ? '封面图' : '背景图'}</span><div class="cover-pick" id="bg-pick">${src ? `<div class="art pic">${bgThumb(src, H.bg === 'cover' ? (H.cover || {}).crop : null)}</div>${src.key ? `<span class="cover-pick__tag">${esc(src.name)}</span>` : ''}` : H.bg === 'cover' ? `<div class="art pic"><img src="${esc(document.body.dataset.cover || '')}" alt=""></div><span class="cover-pick__tag">默认</span>` : '<div class="cover-pick__none">' + icon('image') + '</div>'}<div class="og-tools">${src && H.bg === 'cover' ? `<button class="ibtn" type="button" data-act="bg-crop" aria-label="显示范围" aria-pressed="${!!(H.cover || {}).crop}">${icon('crop')}</button>` : ''}${src ? `<button class="ibtn" type="button" data-act="bg-x" aria-label="移除">${icon('x')}</button>` : ''}${H.bg === 'cover' ? `<button class="ibtn" type="button" data-act="bg-art" aria-label="内置封面">${icon('gallery')}</button>` : ''}<button class="ibtn" type="button" data-act="bg-lib" aria-label="选择图片">${icon('media')}</button></div></div></div>` : ''}
      ${H.bg === 'cover' ? coverInsp(H.cover || {}) : ''}
      <div class="insp-sub">
        <div class="f"><span class="lb">站名样式</span>${sgHTML('tstyle', [['sticker', '贴纸'], ['solid', '纯色'], ['thin', '轻描边'], ['halo', '柔光']], ts)}</div>
        ${m ? `<div class="f" id="bg-pal-box"${pal ? '' : ' hidden'}><span class="lb">取自封面</span><div class="pal-row" id="bg-pal">${pal ? palHTML(pal) : ''}</div></div>` : ''}
        <div class="f"><span class="lb">文字颜色</span>${colorPick('tfill', T.fill, TITLE_SW, { clearable: true, placeholder: solidDef ? '#5A5458' : '#F3F9FE', fallback: solidDef ? '#5A5458' : '#F3F9FE', label: '文字颜色' })}</div>
        ${ts !== 'solid' ? `<div class="f"><span class="lb">${ts === 'halo' ? '柔光颜色' : '描边颜色'}</span>${colorPick('trim', T.rim, RIM_SW, { clearable: true, placeholder: ts === 'halo' ? '#FFFFFF' : '#B4D8F4', fallback: ts === 'halo' ? '#FFFFFF' : '#B4D8F4', label: ts === 'halo' ? '柔光颜色' : '描边颜色' })}</div>` : ''}
        ${isRim ? `<div class="row2"><span>描边粗细</span>${sgHTML('trimw', [['s', '细'], ['m', '中'], ['l', '粗']], T.rim_w || 'm')}</div>` : ''}
        <div class="row2"><span>假名单独配色</span>${sw('tkana', T.kana !== false, '假名单独配色')}</div>
        ${T.kana !== false ? `<div class="f"><span class="lb">假名颜色</span>${colorPick('tkfill', T.kana_fill, ['#FAD6E0', '#EFBCCA', '#D896AB', '#8CC2EE', '#F3F9FE', '#5A5458'], { clearable: true, placeholder: solidDef ? '#EFBCCA' : '#FAD6E0', fallback: '#FAD6E0', label: '假名颜色' })}</div>` : ''}
        ${T.kana !== false && isRim ? `<div class="f"><span class="lb">假名描边</span>${colorPick('tkrim', T.kana_rim, ['#EFBCCA', '#D896AB', '#B4D8F4', '#FFFFFF', '#5A5458'], { clearable: true, placeholder: '#EFBCCA', fallback: '#EFBCCA', label: '假名描边' })}</div>` : ''}
        <div class="row2"><span>投影</span>${sgHTML('tglow', [['none', '无'], ['s', '轻'], ['m', '中'], ['l', '强']], T.glow || 'm')}</div>
        <div class="f"><span class="lb">悬停变色</span>${colorPick('thv', T.hover_color, ['#D9ECFA', '#8CC2EE', '#FADBE5', '#FFFFFF', '#5A5458'], { clearable: true, placeholder: '自动', fallback: '#8CC2EE', label: '悬停变色' })}</div>
        ${H.bg === 'cover' ? `<div class="row2"><span>胶囊风格</span>${sgHTML('tcap', [['pink', '浅粉'], ['glass', '白雾'], ['tint', '随字']], T.cap || 'pink')}</div>` : ''}
        <button class="danger-link" type="button" data-act="treset"${titleDirty(T) ? '' : ' hidden'}>${icon('replay')}还原默认样式</button>
      </div>
      <div class="f"><span class="lb">对齐</span>${sgHTML('align', [['center', '', 'alignC', '居中'], ['left', '', 'alignL', '靠左']], H.align)}</div>
      <div class="f"><span class="lb">站名入场</span><div class="chips pick">${[['pop', '弹跳'], ['rise', '上浮'], ['blur', '模糊'], ['none', '无']].map(([v, l]) => `<button type="button" class="chip" data-enter="${v}" aria-pressed="${H.enter === v}">${l}</button>`).join('')}</div></div>
      <div class="f"><span class="lb">站名悬停</span><div class="chips pick">${HOVERS.map(([v, l]) => `<button type="button" class="chip" data-hover="${v}" aria-pressed="${(H.hover || 'wave') === v}">${l}</button>`).join('')}</div></div>
      ${(H.hover || 'wave') !== 'none' ? `<div class="row2"><span>悬停幅度</span>${sgHTML('hamp', [['s', '轻'], ['m', '中'], ['l', '强']], H.hover_amp || 'm')}</div>` : ''}`
    }
    if (b.type === 'pin') f = `<div class="f"><span class="lb">样式</span>${sgHTML('style', [['pickup', '闪卡'], ['plain', '简洁']], b.style || 'pickup')}</div>` + (hs.data.posts.length ? `<div class="f"><span class="lb">文章</span><div class="pin-pick">${hs.data.posts.map((p) => `<button type="button" data-pin="${p.id}" aria-pressed="${p.pinned}">${p.thumb ? `<span class="thumb"><img class="lz" src="${esc(p.thumb)}" alt="" decoding="async"></span>` : `<span class="thumb">${icon('doc')}</span>`}${esc(p.title)}</button>`).join('')}</div></div>` : '<div class="p-empty"><div class="kao" aria-hidden="true">(・・?)</div></div>')
    if (b.type === 'latest') f = `<div class="row2"><span>数量</span>${step('count', b.count)}</div><div class="f"><span class="lb">样式</span>${sgHTML('style', [['cards', '封面卡'], ['rows', '列表'], ['grid', '网格']], b.style || 'cards')}</div>`
    if (b.type === 'text' || b.type === 'quote') f = `<div class="f"><label for="h-text">内容</label><textarea class="fld" id="h-text" data-bk="text" rows="4" maxlength="500">${esc(b.text || '')}</textarea></div>`
    if (b.type === 'divider') f = `<div class="f"><span class="lb">样式</span>${sgHTML('dstyle', [['dots', '点点'], ['wave', '波浪'], ['line', '直线']], b.style || 'dots')}</div>`
    if (b.type === 'gap') f = `<div class="f"><span class="lb">高度</span>${sgHTML('size', [['s', '小'], ['m', '中'], ['l', '大']], b.size || 'm')}</div>`
    return head + f + mobile + remove
  }
  function initHome() {
    const frame = $('#frame'), iframe = $('iframe', frame), stage = $('#stage'), hb = $('#hb'), insp = $('#insp')
    /* the preview is asked for only once the editor is drawn: until it has loaded the frame holds a pale blue stand-in
       (admin.css .frame__wait, after 300 ms), instead of an empty white box for as long as the page takes */
    const shown = () => frame.classList.remove('wait')
    iframe.addEventListener('load', shown, { once: true })
    listen(window, 'message', (e) => { if (e.source === iframe.contentWindow && e.data && e.data.type === 'preview-ready') shown() })
    const H = () => hs.data.draft
    const post = (msg) => { try { iframe.contentWindow.postMessage(msg, location.origin) } catch (e) { /* not ready */ } }
    const fit = () => {
      const W = stage.clientWidth - 36, Hh = Math.max(520, innerHeight - 190)
      if (hs.device === 'phone') { const s = Math.min(1, (Hh - 20) / 844); frame.classList.add('phone'); frame.style.setProperty('--fw', 390 * s + 'px'); frame.style.setProperty('--fh', 844 * s + 'px'); frame.style.setProperty('--iw', '390px'); frame.style.setProperty('--ih', '844px'); frame.style.setProperty('--s', s) }
      else { const s = W / 1280, fh = Math.min(Hh, 1500 * s); frame.classList.remove('phone'); frame.style.setProperty('--fw', W + 'px'); frame.style.setProperty('--fh', fh + 'px'); frame.style.setProperty('--iw', '1280px'); frame.style.setProperty('--ih', fh / s + 'px'); frame.style.setProperty('--s', s) }
    }
    fit(); listen(window, 'resize', fit)
    const snap = () => JSON.stringify(H())
    const setDirty = (v) => {
      hs.data.dirty = v
      const d = $('#dirty'), dis = $('[data-act="discard"]', av)
      if (v && d.hidden) { d.hidden = false; popIn(d) }
      if (!v) d.hidden = true
      dis.hidden = !v
      $('[data-act="undo"]', av).disabled = !hs.undo.length; $('[data-act="redo"]', av).disabled = !hs.redo.length
    }
    let saveT = 0, saving = Promise.resolve()
    const persist = (focus, reload = true, demo = null, delay = 250) => {
      setDirty(true)
      clearTimeout(saveT)
      saveT = setTimeout(() => {
        saving = api('PUT', '/home', { config: H() }).then((r) => { hs.data.dirty = r.dirty; const was = hs.data.bg_media; hs.data.bg_media = r.bg_media; if ((was && was.id) !== (r.bg_media && r.bg_media.id) && hs.sel === 'hero' && H().bg_media === (r.bg_media && r.bg_media.id)) redrawInsp(); if (reload) post({ type: 'home-reload', focus, demo }) }).catch(fail)
      }, reload ? delay : 600)
    }
    cleanups.push(() => clearTimeout(saveT))
    const before = () => { hs.undo.push(snap()); if (hs.undo.length > 60) hs.undo.shift(); hs.redo = []; $('[data-act="undo"]', av).disabled = false; $('[data-act="redo"]', av).disabled = true }
    const redrawList = () => morph(hb, blockRows() + ADD_BLOCK())
    let palSeq = 0
    const loadPal = async () => {
      const m = coverSrc(H()), box = $('#bg-pal-box', insp), row = $('#bg-pal', insp)
      if (!m || !box || !row) return
      const my = ++palSeq
      const pal = await extractPalette(m, (H().cover || {}).crop || null)
      if (my !== palSeq || !box.isConnected || !pal) return
      row.innerHTML = palHTML(pal)
      box.hidden = false
    }
    const redrawInsp = () => { insp.innerHTML = inspHTML(); $$('.sg', insp).forEach(sgPill); insp.animate([{ opacity: .4, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: ease }); loadPal() }
    loadPal()
    const TMAP = { tfill: 'fill', trim: 'rim', tkfill: 'kana_fill', tkrim: 'kana_rim', thv: 'hover_color' }
    const pushTitle = (saveIt = true) => {
      const rst = $('[data-act="treset"]', insp); if (rst) rst.hidden = !titleDirty(titleOf(H()))
      if (saveIt) persist('hero', true)
      else post({ type: 'home-title', title: titleOf(H()) })
    }
    bindColorFields(insp, (name, v, done, prev) => {
      const k = TMAP[name]; if (!k) return
      if (done) {
        const was = titleOf(H())[k]
        H().title = { ...titleOf(H()), [k]: prev !== undefined ? prev : was }
        before()
      }
      H().title = { ...titleOf(H()), [k]: v }
      pushTitle(done)
    })
    const select = (key) => { if (hs.sel === key) return; hs.sel = key; $$('.h-b', hb).forEach((x) => x.classList.toggle('on', x.dataset.key === key)); redrawInsp(); post({ type: 'home-focus', focus: key }) }
    hb.addEventListener('pointerdown', (e) => { const g = e.target.closest('.grip'); if (g) { before(); dragSort(g.closest('.h-b'), e, '.h-b', (a, b2) => { const [m] = H().blocks.splice(a, 1); H().blocks.splice(b2, 0, m); persist(m.key) }) } })
    hb.addEventListener('click', (e) => {
      const row = e.target.closest('.h-b')
      if (row && e.target.closest('[data-act="eye"]')) { before(); const b = H().blocks.find((x) => x.key === row.dataset.key); b.on = !b.on; row.classList.toggle('off', !b.on); const btn = e.target.closest('.ibtn'); btn.innerHTML = icon(b.on ? 'eye' : 'eyeoff'); btn.setAttribute('aria-label', b.on ? '隐藏' : '显示'); popIn(btn); persist(b.on ? b.key : null); return }
      if (row && !e.target.closest('.grip')) { select(row.dataset.key); return }
      const add = e.target.closest('[data-act="add"]')
      if (add) {
        const box = add.parentNode, old = $('.pop', box)
        if (old) { old.remove(); return }
        box.insertAdjacentHTML('beforeend', `<div class="pop" role="menu">${['text', 'quote', 'divider', 'gap'].map((t) => `<button type="button" role="menuitem" data-add="${t}">${icon(BTYPES[t][1])}${BTYPES[t][0]}</button>`).join('')}</div>`)
      }
      const it = e.target.closest('[data-add]')
      if (it) {
        before(); const t = it.dataset.add, key = t + '-' + Date.now().toString(36)
        H().blocks.push({ key, type: t, on: true, m: true, ...(t === 'quote' ? { text: '慢慢写，写给自己看。' } : {}), ...(t === 'text' ? { text: '' } : {}) })
        it.parentNode.remove(); redrawList(); hs.sel = ''; select(key); persist(key)
      }
    })
    insp.addEventListener('focusin', (e) => { if (e.target.matches('.fld:not(.hex)')) before() })
    insp.addEventListener('input', (e) => {
      const el = e.target
      if (el.dataset.k) { H()[el.dataset.k] = el.value; persist('hero', true, null, 480) }
      if (el.dataset.bk) { H().blocks.find((x) => x.key === hs.sel)[el.dataset.bk] = el.value; persist(hs.sel) }
    })
    insp.addEventListener('click', async (e) => {
      const en = e.target.closest('[data-enter]')
      if (en) { before(); H().enter = en.dataset.enter; $$('[data-enter]', insp).forEach((x) => x.setAttribute('aria-pressed', String(x === en))); persist('hero') }
      const hv = e.target.closest('[data-hover]')
      if (hv) {
        const was = H().hover || 'wave', v = hv.dataset.hover
        before(); H().hover = v
        if ((was === 'none') !== (v === 'none')) redrawInsp(); else $$('[data-hover]', insp).forEach((x) => x.setAttribute('aria-pressed', String(x === hv)))
        persist('hero', true, 'hover')
      }
      if (e.target.closest('[data-act="bg-crop"]') && coverSrc(H())) {
        const c = await cropper(coverSrc(H()), (H().cover || {}).crop || null, { ratios: COVER_RATIOS, label: '显示范围' })
        if (c !== undefined) { before(); H().cover = H().cover || {}; H().cover.crop = c; redrawInsp(); persist('hero') }
      }
      const pn = e.target.closest('[data-pin]')
      if (pn) {
        try { await api('POST', '/pin', { id: Number(pn.dataset.pin), on: true }); hs.data.posts.forEach((p) => { p.pinned = p.id === Number(pn.dataset.pin) }); $$('[data-pin]', insp).forEach((x) => x.setAttribute('aria-pressed', String(x === pn))); post({ type: 'home-reload', focus: hs.sel }); toast('置顶已更换') } catch (x) { fail(x) }
      }
      if (e.target.closest('[data-act="remove"]')) { before(); H().blocks = H().blocks.filter((x) => x.key !== hs.sel); hs.sel = 'hero'; redrawList(); redrawInsp(); persist() }
      if (e.target.closest('[data-act="bg-lib"]')) { const [m] = await mediaPicker({ title: '选择封面图', ok: '使用' }); if (m) { before(); if (m.id !== H().bg_media && H().cover) H().cover.crop = null; H().bg_media = m.id; H().bg_art = ''; hs.data.bg_media = m; redrawInsp(); persist('hero') } }
      if (e.target.closest('[data-act="bg-art"]')) {
        const k = await artPicker(H().bg_media ? null : H().bg_art || '')
        if (k !== undefined && (k !== (H().bg_art || '') || H().bg_media)) { before(); H().bg_art = k; H().bg_media = null; hs.data.bg_media = null; if (H().cover) H().cover.crop = null; redrawInsp(); persist('hero') }
      }
      if (e.target.closest('[data-act="bg-x"]')) { before(); H().bg_media = null; H().bg_art = ''; if (H().cover) H().cover.crop = null; hs.data.bg_media = null; redrawInsp(); persist('hero') }
      const cx2 = e.target.closest('#dmw .chip button')
      if (cx2) { before(); const c = cx2.parentNode; H().cover.words = (H().cover.words || []).filter((w) => w !== c.dataset.w); c.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.6)' }], { duration: 200, easing: ease }).finished.then(() => { redrawInsp(); persist('hero') }) }
      const palC = e.target.closest('[data-pal-c]')
      if (palC) {
        before()
        const T = titleOf(H()), k = (T.style === 'solid' || T.style === 'halo') ? 'fill' : 'rim'
        H().title = { ...T, [k]: palC.dataset.palC }
        syncColorField($(`[data-cf="${k === 'fill' ? 'tfill' : 'trim'}"]`, insp), palC.dataset.palC)
        pushTitle(true)
      }
      if (e.target.closest('[data-act="tmatch"]') && coverSrc(H())) {
        const pal = await extractPalette(coverSrc(H()), (H().cover || {}).crop || null)
        if (!pal) return
        before()
        const T = titleOf(H())
        H().title = { ...T, ...autoMatchTitle(pal, T.style, T.kana !== false) }
        redrawInsp(); pushTitle(true); toast('已适配封面配色')
      }
      if (e.target.closest('[data-act="treset"]')) {
        before(); H().title = { ...TITLE_DEF }
        redrawInsp(); pushTitle(true); toast('已还原默认样式')
      }
    })
    insp.addEventListener('keydown', (e) => {
      const i = e.target.closest('#dmw input')
      if (!i || e.key !== 'Enter') return
      e.preventDefault()
      const w = i.value.trim(), words = H().cover.words || []
      if (!w || words.length >= 30 || words.includes(w)) { shake(i); return }
      before(); H().cover.words = words.concat(w); redrawInsp(); persist('hero')
      const ni = $('#dmw input', insp); ni.focus(); popIn(ni.previousElementSibling)
    })
    listen(av, 'pick', (e) => {
      const { name, v } = e.detail
      if (name === 'device') { hs.device = v; fit(); return }
      const b = H().blocks.find((x) => x.key === hs.sel)
      before()
      if (name === 'bg' || name === 'align') { H()[name] = v; if (name === 'bg') redrawInsp() }
      const COV = { ch: 'height', shade: 'shade', cmotion: 'motion', cwave: 'wave', cdm: 'danmaku', ctitles: 'titles', cmist: 'mist', mh: 'mist_h', mb: 'mist_b', mt: 'mist_t', creach: 'reach' }
      if (COV[name]) { H().cover = H().cover || {}; H().cover[COV[name]] = v; if (name === 'cdm' || name === 'cmist') redrawInsp() }
      if (name === 'hamp') { H().hover_amp = v; persist('hero', true, 'hover'); return }
      const TKEY = { tstyle: 'style', trimw: 'rim_w', tkana: 'kana', tglow: 'glow', tcap: 'cap' }
      if (TKEY[name]) {
        H().title = { ...titleOf(H()), [TKEY[name]]: v }
        if (name === 'tstyle' || name === 'tkana') redrawInsp()
        pushTitle(true)
        return
      }
      if (name === 'count') b.count = v
      if (name === 'style' || name === 'dstyle') b.style = v
      if (name === 'size') b.size = v
      if (name === 'm') b.m = v
      persist(hs.sel)
    })
    const restore = (from, to) => { if (!from.length) return; to.push(snap()); hs.data.draft = JSON.parse(from.pop()); if (!H().blocks.some((x) => x.key === hs.sel)) hs.sel = 'hero'; redrawList(); redrawInsp(); persist(hs.sel) }
    listen(av, 'click', async (e) => {
      const a = e.target.closest('.a-head [data-act]'); if (!a) return
      if (a.dataset.act === 'undo') restore(hs.undo, hs.redo)
      if (a.dataset.act === 'redo') restore(hs.redo, hs.undo)
      if (a.dataset.act === 'publish') {
        clearTimeout(saveT)
        try { await api('PUT', '/home', { config: H() }); await api('POST', '/home/publish'); burst(a); toast('首页已发布'); setDirty(false) } catch (x) { fail(x) }
      }
      if (a.dataset.act === 'discard') {
        if (!(await confirmPop(a, '放弃所有没发布的改动？', '还原'))) return
        try { clearTimeout(saveT); hs.data = await api('POST', '/home/discard'); hs.undo = []; hs.redo = []; redrawList(); redrawInsp(); setDirty(false); post({ type: 'home-reload' }); toast('已还原') } catch (x) { fail(x) }
      }
    })
  }

  /* ---- dashboard -------------------------------------------------------------------------------------------------- */
  /* the numbers on the dashboard and 关于 count up from 0 as before (1.1 s, easing out), each from the moment its card
     (or the number itself, as a part of it) starts to rise: one below the screen counts when it is scrolled to. They
     used to count from the moment the page was drawn, 90 ms apart, whether their card was in yet or not */
  function countUp(scope) {
    $$('[data-num]', scope).forEach((el) => {
      const to = Number(el.dataset.num), dec = String(el.dataset.num).includes('.') ? 1 : 0, unit = el.dataset.unit || ''
      const blk = el.closest('[data-in]')
      if (calm || !blk) { el.textContent = to.toFixed(dec) + unit; return }
      /* the frames start when the count does, and a frame that would write the same number again writes nothing (each
         write lays the page out again) */
      const run = () => {
        const wait = partAt.has(el) ? partAt.get(el) : parseFloat(blk.style.getPropertyValue('--d')) || 0, t0 = performance.now() + wait
        const f = (t) => {
          const k = Math.max(0, Math.min(1, (t - t0) / 1100)), e = 1 - Math.pow(1 - k, 4), s = (to * e).toFixed(dec) + unit
          if (el.textContent !== s) el.textContent = s
          if (k < 1) requestAnimationFrame(f)
        }
        later(() => requestAnimationFrame(f), Math.max(0, wait - 20))
      }
      if (blk.classList.contains('in')) run(); else blk.addEventListener('bb:in', run, { once: true })
    })
  }
  const greetText = () => {
    const h = new Date().getHours()
    return h < 6 ? '凌晨好' : h < 9 ? '早上好' : h < 12 ? '上午好' : h < 14 ? '中午好' : h < 18 ? '下午好' : '晚上好'
  }
  const BG_LABEL = { cover: '大封面', image: '图片背景', plain: '纯色背景' }
  async function pageDashboard() {
    const d = await api('GET', '/dashboard')
    return () => {
      const pc = d.posts.counts || {}, mc = d.media.counts || {}, s = d.seo || {}
      const seoIssues = (s.missing_desc || 0) + (s.missing_image || 0)
      const seoMsg = s.total ? (seoIssues ? `${s.missing_desc ? `${s.missing_desc} 篇缺描述` : `${s.missing_image} 篇缺图`}` : `${s.total} 篇达标`) : '暂无文章'
      av.innerHTML = `<div class="dash">
        <div class="dash-top" data-in>
          <div>
            <h1>${greetText()}，${esc(d.user)}</h1>
            <div class="dash-sub"><span>${esc(d.site_name || '我的博客')}</span>${d.tagline ? `<span>·</span><span>${esc(d.tagline)}</span>` : ''}${d.home_dirty ? `<a class="st st--scheduled" href="#/home">首页待发布</a>` : ''}</div>
          </div>
          <div class="dash-top__acts">
            <a class="btn" href="/" target="_blank" rel="noopener">${icon('external')}查看前台</a>
            <button class="btn btn--primary" type="button" data-act="new" data-magnet>${icon('plus')}写文章</button>
          </div>
        </div>
        <div class="dash-kpis">
          <a class="stat dash-kpi" href="#/posts" data-in>
            <span class="dash-kpi__h"><span>已发布</span>${icon('doc')}</span>
            <b data-num="${pc.published || 0}">0</b>
            <small><span>草稿 ${pc.draft || 0}</span>${pc.scheduled ? ` · <span>定时 ${pc.scheduled}</span>` : ''} · <span>共 ${pc.all || 0} 篇</span></small>
          </a>
          <a class="stat dash-kpi" href="#/media" data-in>
            <span class="dash-kpi__h"><span>媒体</span>${icon('media')}</span>
            <b data-num="${mc.all || 0}">0</b>
            <small><span>在用 ${mc.used || 0} 张</span> · <span>${bytes(d.media.bytes || 0)}</span></small>
          </a>
          <a class="stat dash-kpi" href="#/posts" data-in>
            <span class="dash-kpi__h"><span>累计字数</span>${icon('edit')}</span>
            <b data-num="${d.posts.total_words || 0}">0</b>
            <small>${pc.trash ? `回收区 ${pc.trash} 篇` : `共 ${pc.all || 0} 篇文章`}</small>
          </a>
          <a class="stat dash-kpi" href="#/about" data-in>
            <span class="dash-kpi__h"><span>${d.uptime_days >= 1 ? '运行天数' : '运行小时'}</span>${icon('clock')}</span>
            <b data-num="${d.uptime_days >= 1 ? d.uptime_days : d.uptime_hours}">0</b>
            <small><span>v${esc(d.version)}</span> · <span>库 ${bytes(d.db_bytes || 0)}</span></small>
          </a>
        </div>
        <div class="dash-bento">
          <section class="dash-card dash-posts-card" data-in>
            <div class="dash-card__h"><h2>近期文章</h2><a class="dash-more" href="#/posts">全部 ${pc.all || 0} 篇${icon('right')}</a></div>
            ${d.posts.recent.length ? `<div class="dash-posts">${d.posts.recent.map((p) => `<a class="dash-post" href="#/edit/${p.id}">
              ${p.thumb ? `<span class="thumb"><img class="lz" src="${esc(p.thumb)}" alt="" loading="lazy" decoding="async"></span>` : `<span class="thumb">${icon('doc')}</span>`}
              <span class="dash-post__info"><b>${p.pinned ? icon('pin') : ''}<span>${esc(p.title || '无标题')}</span></b><small>${esc(p.date)} · ${p.words} 字</small></span>
              ${chip(p.status, p.label)}
            </a>`).join('')}</div>` : `<div class="dash-empty"><span>暂无文章</span><button class="btn" type="button" data-act="new">${icon('plus')}写文章</button></div>`}
          </section>
          <div class="dash-side-col">
            <section class="dash-card" data-in>
              <div class="dash-card__h"><h2>快捷操作</h2></div>
              <div class="dash-quick">
                <a class="dash-q" href="#/home"><span class="ic">${icon('home')}</span><span><b>编辑首页</b><small>${d.home_dirty ? '待发布' : (BG_LABEL[d.home_bg] || '封面排版')}</small></span></a>
                <a class="dash-q" href="#/theme"><span class="ic">${icon('palette')}</span><span><b>主题风格</b><small>${d.theme.font === 'kai' ? '楷体' : '黑体'} · ${d.theme.cursor ? '鼠标开' : '鼠标关'}</small></span></a>
                <a class="dash-q" href="#/seo"><span class="ic">${icon('globe')}</span><span><b>SEO 检查</b><small>${seoMsg}</small></span></a>
                <button class="dash-q" type="button" data-act="dash-backup"><span class="ic">${icon('save')}</span><span><b>立即备份</b><small id="dash-bk-sub">${d.backup ? esc(d.backup.at) : '未备份'}</small></span></button>
              </div>
            </section>
            <section class="dash-card" data-in>
              <div class="dash-card__h"><h2>站点状态</h2></div>
              <div class="dash-health">
                <a class="dash-item" href="#/home"><span class="dash-item__l">${icon('home')}首页封面</span><span class="dash-item__r">${BG_LABEL[d.home_bg] || '默认'}${d.home_dirty ? ' · 待发布' : ''}${icon('right')}</span></a>
                <a class="dash-item" href="#/theme"><span class="dash-item__l">${icon('palette')}视觉主题</span><span class="dash-item__r"><i class="dash-swatch" style="background:${esc(d.theme.primary)}"></i>${d.theme.font === 'kai' ? '楷体' : '黑体'} · ${d.theme.motion === 'full' ? '标准动效' : d.theme.motion === 'lite' ? '轻动效' : '无动效'}${icon('right')}</span></a>
                <a class="dash-item" href="#/seo"><span class="dash-item__l">${icon('globe')}索引地图</span><span class="dash-item__r">${s.sitemap_count || 0} 条 · 重定向 ${s.redirects_count || 0}${icon('right')}</span></a>
                <a class="dash-item" href="#/about"><span class="dash-item__l">${icon('info')}最近备份</span><span class="dash-item__r" id="dash-bk-st">${d.backup ? `${esc(d.backup.at)} · ${bytes(d.backup.bytes)}` : '未备份'}${icon('right')}</span></a>
              </div>
            </section>
          </div>
          <section class="dash-card dash-media-card" data-in>
            <div class="dash-card__h"><h2>最近图片</h2><a class="dash-more" href="#/media">全部 ${mc.all || 0} 张${icon('right')}</a></div>
            ${d.media.recent.length ? `<div class="dash-media">${d.media.recent.map((m) => `<a href="#/media" title="${esc(m.name || '')}"><img class="lz" src="${esc(m.thumb_url || m.url)}" alt="${esc(m.alt || '')}" loading="lazy" decoding="async"></a>`).join('')}</div>` : `<div class="dash-empty"><span>暂无图片</span><a class="btn" href="#/media">${icon('upload')}去上传</a></div>`}
          </section>
        </div>
      </div>`
      countUp(av)
      listen(av, 'click', async (e) => {
        if (e.target.closest('[data-act="new"]')) {
          try { const p = await api('POST', '/posts', {}); location.hash = '#/edit/' + p.id } catch (x) { fail(x) }
          return
        }
        const bk = e.target.closest('[data-act="dash-backup"]')
        if (bk) {
          bk.disabled = true
          try {
            const r = await api('POST', '/backup')
            $('#dash-bk-sub').textContent = r.backup.at
            $('#dash-bk-st').textContent = `${r.backup.at} · ${bytes(r.backup.bytes)}`
            popIn(bk); burst(bk); toast('备份已完成')
          } catch (x) { fail(x) }
          bk.disabled = false
        }
      })
    }
  }

  /* ---- pages, theme, SEO ------------------------------------------------------------------------------------------ */
  const acc = (id, ic, t, sum, inner, open = true) => `<div class="acc2 ${open ? 'open' : ''}" data-in data-acc="${id}"><button type="button" aria-expanded="${!!open}"><span class="ic">${icon(ic)}</span><b>${t}</b><small>${sum}</small>${icon('down')}</button><div class="acc2__p"><div><div class="acc2__in">${inner}</div></div></div></div>`
  const field = (id, label, value, type = 'input', extra = '') => `<div class="f"><label for="${id}">${label}</label>${type === 'input' ? `<input class="fld" id="${id}" value="${esc(value)}" ${extra}>` : `<textarea class="fld ${type === 'code' ? 'code' : ''}" id="${id}" rows="${type === 'code' ? 5 : 3}" ${extra}>${esc(value)}</textarea>`}</div>`
  const SWATCH = ['#8CC2EE', '#A8D2F3', '#7FB5E6', '#9DB7D3', '#A9A3A7']
  const NAVNAME = { home: '首页', blog: '博客', search: '搜索' }
  const CUR_DEF = {
    ring_on: true, ring_style: 'disc', ring_size: 'm', ring_alpha: 'm', ring_width: 'm',
    stretch: true, feel: 'smooth',
    dot_on: true, dot_shape: 'circle', dot_size: 'm', dot_glow: true,
    trail_on: true, trail_style: 'ribbon', trail_len: 'm',
    ripple: true, sparks: 'auto', morph: true,
    color_ring: '#F9DAE2', color_accent: '#D6AEA8', color_dot: '#FFF7F9', color_trail: '',
  }
  const CUR_PRESETS = [
    ['sakura', '樱粉', { color_ring: '#F9DAE2', color_accent: '#D6AEA8', color_dot: '#FFF7F9', color_trail: '' }],
    ['sky', '晴空', { color_ring: '#D9ECFA', color_accent: '#8CC2EE', color_dot: '#F6FAFE', color_trail: '#C1DFF6' }],
    ['mix', '蓝粉', { color_ring: '#D9ECFA', color_accent: '#D6AEA8', color_dot: '#FFF7F9', color_trail: '#F9DAE2' }],
    ['mist', '雾灰', { color_ring: '#E1DCDF', color_accent: '#8A8387', color_dot: '#FAF8F9', color_trail: '' }],
    ['taro', '奶紫', { color_ring: '#EAE2FA', color_accent: '#A996CC', color_dot: '#FAF8FF', color_trail: '' }],
    ['brand', '随主色', null],
  ]
  const RING_N = { disc: '圆底', ring: '圆环', halo: '光晕', dash: '虚线' }
  const TRAIL_N = { ribbon: '丝带', line: '细线', dots: '气泡', stars: '星点' }
  const cursorOf = (th) => ({ ...CUR_DEF, ...(th.cursor || {}) })
  const cursorSum = (th) => {
    if (!(th.fx || {}).cursor) return '已关闭'
    const c = cursorOf(th)
    return [c.ring_on !== false && (RING_N[c.ring_style] || '圆底'), c.trail_on !== false && (TRAIL_N[c.trail_style] || '丝带'), c.ripple !== false && '涟漪'].filter(Boolean).join(' · ') || '已开启'
  }
  function cursorAccHTML(th) {
    const on = !!(th.fx || {}).cursor, c = cursorOf(th)
    const showW = c.ring_style === 'ring' || c.ring_style === 'dash'
    const preMatch = (p) => p[2] && ['color_ring', 'color_accent', 'color_dot', 'color_trail'].every((k) => (c[k] || '').toUpperCase() === p[2][k])
    return `
      <div class="row2"><span>自定义鼠标</span>${sw('fx-cursor', on, '自定义鼠标')}</div>
      <div class="cur-opts" id="cur-body"${on ? '' : ' hidden'}>
        <div class="cur-stage">
          <div class="cur-stage__top"><button type="button" class="cur-stage__bg" data-act="cur-bg">深底</button></div>
          <div class="cur-stage__arena" aria-hidden="true"></div>
          <div class="cur-stage__row">
            <button type="button" class="cur-demo-btn">按钮</button>
            <button type="button" class="cur-demo-card">卡片</button>
            <input class="fld cur-demo-inp" type="text" placeholder="输入测试" aria-label="输入测试" spellcheck="false">
            <button type="button" class="cur-demo-zoom" data-zoom="1" aria-label="看图">${icon('image')}</button>
          </div>
        </div>
        <div class="f"><span class="lb">配色预设</span><div class="chips pick">${CUR_PRESETS.map((p) => `<button type="button" class="chip" data-cur-pre="${p[0]}" aria-pressed="${!!preMatch(p)}">${p[1]}</button>`).join('')}<button type="button" class="chip" data-act="cur-reset">还原</button></div></div>
        <div class="cur-grid">
          <div class="f"><span class="lb">外圈</span>${colorPick('cur-color_ring', c.color_ring, ['#F9DAE2', '#D9ECFA', '#E1DCDF', '#EAE2FA'], { fallback: '#F9DAE2', label: '外圈颜色' })}</div>
          <div class="f"><span class="lb">线条</span>${colorPick('cur-color_accent', c.color_accent, ['#D6AEA8', '#8CC2EE', '#8A8387', '#A996CC'], { fallback: '#D6AEA8', label: '线条颜色' })}</div>
          <div class="f"><span class="lb">中心点</span>${colorPick('cur-color_dot', c.color_dot, ['#FFF7F9', '#F6FAFE', '#FFFFFF', '#5A5458'], { fallback: '#FFF7F9', label: '中心点颜色' })}</div>
          <div class="f"><span class="lb">拖尾</span>${colorPick('cur-color_trail', c.color_trail, ['#F9DAE2', '#C1DFF6', '#D6AEA8', '#EAE2FA'], { clearable: true, placeholder: '随外圈', fallback: c.color_ring || '#F9DAE2', label: '拖尾颜色' })}</div>
        </div>
        <div class="row2"><span>显示外圈</span>${sw('cur-ring_on', c.ring_on !== false, '显示外圈')}</div>
        <div class="cur-opts" id="cur-ring-opts"${c.ring_on !== false ? '' : ' hidden'}>
          <div class="row2"><span>形态</span>${sgHTML('cur-ring_style', [['disc', '圆底'], ['ring', '圆环'], ['halo', '光晕'], ['dash', '虚线']], c.ring_style)}</div>
          <div class="row2"><span>大小</span>${sgHTML('cur-ring_size', [['s', '小'], ['m', '中'], ['l', '大']], c.ring_size)}</div>
          <div class="row2"><span>浓度</span>${sgHTML('cur-ring_alpha', [['s', '淡'], ['m', '中'], ['l', '浓']], c.ring_alpha)}</div>
          <div class="row2" id="cur-rw-row"${showW ? '' : ' hidden'}><span>线宽</span>${sgHTML('cur-ring_width', [['s', '细'], ['m', '中'], ['l', '粗']], c.ring_width)}</div>
          <div class="row2"><span>速度拉伸</span>${sw('cur-stretch', c.stretch !== false, '速度拉伸')}</div>
          <div class="row2"><span>手感</span>${sgHTML('cur-feel', [['snappy', '紧跟'], ['smooth', '丝滑'], ['float', '软弹']], c.feel)}</div>
        </div>
        <div class="row2"><span>显示中心点</span>${sw('cur-dot_on', c.dot_on !== false, '显示中心点')}</div>
        <div class="cur-opts" id="cur-dot-opts"${c.dot_on !== false ? '' : ' hidden'}>
          <div class="row2"><span>形状</span>${sgHTML('cur-dot_shape', [['circle', '圆点'], ['ring', '空心'], ['diamond', '菱形'], ['star', '星芒']], c.dot_shape)}</div>
          <div class="row2"><span>大小</span>${sgHTML('cur-dot_size', [['s', '小'], ['m', '中'], ['l', '大']], c.dot_size)}</div>
          <div class="row2"><span>中心柔光</span>${sw('cur-dot_glow', c.dot_glow !== false, '中心柔光')}</div>
        </div>
        <div class="row2"><span>拖尾</span>${sw('cur-trail_on', c.trail_on !== false, '拖尾')}</div>
        <div class="cur-opts" id="cur-trail-opts"${c.trail_on !== false ? '' : ' hidden'}>
          <div class="row2"><span>样式</span>${sgHTML('cur-trail_style', [['ribbon', '丝带'], ['line', '细线'], ['dots', '气泡'], ['stars', '星点']], c.trail_style)}</div>
          <div class="row2"><span>长度</span>${sgHTML('cur-trail_len', [['s', '短'], ['m', '中'], ['l', '长']], c.trail_len)}</div>
        </div>
        <div class="row2"><span>点击涟漪</span>${sw('cur-ripple', c.ripple !== false, '点击涟漪')}</div>
        <div class="row2"><span>点击星花</span>${sgHTML('cur-sparks', [['auto', '自动'], ['on', '开'], ['off', '关']], c.sparks)}</div>
        <div class="row2"><span>交互变形</span>${sw('cur-morph', c.morph !== false, '交互变形')}</div>
      </div>`
  }

  function saveBar(onSave, onUndo) {
    let bar = null, n = 0
    const close = () => { if (!bar) return; const x = bar; bar = null; n = 0; x.classList.add('out'); x.addEventListener('animationend', () => x.remove(), { once: true }) }
    cleanups.push(() => { if (bar) bar.remove(); bar = null })
    return {
      changed() {
        n++
        if (!bar) {
          /* the bar made here, not the first .savebar in the page (that could be one still sliding out); one sliding
             out goes at once, so two never sit on the same spot */
          $$('.savebar').forEach((x) => x.remove())
          body.insertAdjacentHTML('beforeend', `<div class="savebar" role="toolbar" aria-label="保存"><b></b><button class="btn" type="button" data-sv="undo">撤销</button><button class="btn btn--primary" type="button" data-sv="save">保存</button></div>`)
          bar = body.lastElementChild
          bar.addEventListener('click', async (e) => {
            const b = e.target.closest('[data-sv]'); if (!b) return
            if (b.dataset.sv === 'undo') { close(); onUndo(); return }
            try { b.disabled = true; await onSave(); burst(b); toast('已保存'); close() } catch (x) { fail(x); b.disabled = false; shake(bar) }
          })
        }
        const b = $('b', bar); b.textContent = `${n} 处改动`; b.animate([{ transform: 'scale(.85)' }, { transform: 'none' }], { duration: 500, easing: css('--spring-bouncy') })
      },
      close,
    }
  }

  async function pagePages() {
    const pg = await api('GET', '/pages')
    return () => {
      av.innerHTML = `
        <div class="a-head" data-in><h1>页面</h1></div>
        <h2 class="sec-t" data-in>固定页</h2>
        <div class="cards">
          ${acc('blog', 'layout', '博客页', `每次 ${pg.blog.per_page} 篇 · ${pg.blog.view === 'grid' ? '网格' : '列表'}`, `${field('pg-bt', '标题', pg.blog.title, 'input', 'maxlength="20"')}<div class="row2"><span>每次加载</span>${step('per', pg.blog.per_page, 4, 30)}</div><div class="row2"><span>默认视图</span>${sgHTML('view', [['list', '列表'], ['grid', '网格']], pg.blog.view)}</div><div class="row2"><span>按年份分组</span>${sw('years', pg.blog.years, '按年份分组')}</div>`)}
          ${acc('search', 'search', '搜索页', `${pg.search.suggest.length} 个推荐词 · ${pg.search.used.length} 个在用`, `<div class="f"><span class="lb">推荐词</span><div class="edit-chips" id="sugg">${pg.search.suggest.map((w, i) => `<span class="chip k${i % 3}${pg.search.used.includes(w) ? '' : ' off'}" data-w="${esc(w)}">${esc(w)}<button type="button" aria-label="移除 ${esc(w)}">${icon('x')}</button></span>`).join('')}<input aria-label="添加推荐词" placeholder="＋" maxlength="12"></div></div>${field('pg-sk', '搜不到时的颜文字', pg.search.kao, 'input', 'maxlength="20"')}`)}
          ${acc('lost', 'info', '报错页', esc(pg.lost.kao), `${field('pg-lk', '颜文字', pg.lost.kao, 'input', 'maxlength="30"')}${field('pg-lt', '404 文字', pg.lost.text, 'input', 'maxlength="40"')}`)}
        </div>
        <h2 class="sec-t" data-in>全站导航与页脚</h2>
        <div class="cards">
          ${acc('nav', 'list', '导航', pg.nav.filter((n) => n.on).map((n) => NAVNAME[n.key]).join(' · '), `<div class="nav-items" id="navs">${pg.nav.map((n) => `<div data-key="${n.key}"><span class="grip">${icon('grip')}</span><b>${NAVNAME[n.key]}</b>${sw('nav-' + n.key, n.on, '显示 ' + NAVNAME[n.key])}</div>`).join('')}</div>`)}
          ${acc('foot', 'minus', '页脚', esc(pg.footer), field('pg-ft', '文字', pg.footer, 'input', 'maxlength="120"'))}
        </div>`
      initPages(pg)
    }
  }
  function initPages(pg) {
    const cur = JSON.parse(JSON.stringify(pg))
    const collect = () => ({
      blog: { title: $('#pg-bt').value, per_page: cur.blog.per_page, view: cur.blog.view, years: cur.blog.years },
      search: { suggest: $$('#sugg .chip').map((c) => c.dataset.w), kao: $('#pg-sk').value },
      lost: { kao: $('#pg-lk').value, text: $('#pg-lt').value },
      nav: $$('#navs > div').map((d) => ({ key: d.dataset.key, on: $('.sw-t', d).getAttribute('aria-checked') === 'true' })),
      footer: $('#pg-ft').value, theme: cur.theme,
    })
    const bar = saveBar(async () => { const r = await api('PUT', '/pages', collect()); Object.assign(cur, r) }, () => render(true))
    listen(av, 'input', () => bar.changed())
    listen(av, 'pick', (e) => {
      const { name, v } = e.detail
      if (name === 'per') cur.blog.per_page = v
      if (name === 'view') cur.blog.view = v
      if (name === 'years') cur.blog.years = v
      bar.changed()
    })
    listen(av, 'click', (e) => {
      const a = e.target.closest('.acc2 > button')
      if (a) { const box = a.parentNode; box.classList.toggle('open'); a.setAttribute('aria-expanded', String(box.classList.contains('open'))); requestAnimationFrame(() => $$('.sg', box).forEach(sgPill)) }
      const x = e.target.closest('#sugg .chip button')
      if (x) { const c = x.parentNode; c.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.6)' }], { duration: 200, easing: ease }).finished.then(() => { c.remove(); bar.changed() }) }
    })
    listen(av, 'keydown', (e) => {
      const i = e.target.closest('#sugg input')
      if (i && e.key === 'Enter') {
        e.preventDefault()
        const w = i.value.trim()
        if (!w || $$('#sugg .chip').length >= 8 || $$('#sugg .chip').some((c) => c.dataset.w === w)) { shake(i); return }
        i.insertAdjacentHTML('beforebegin', `<span class="chip k${$$('#sugg .chip').length % 3}" data-w="${esc(w)}">${esc(w)}<button type="button" aria-label="移除 ${esc(w)}">${icon('x')}</button></span>`); popIn(i.previousElementSibling); i.value = ''; bar.changed()
      }
    })
    $('#navs').addEventListener('pointerdown', (e) => { const g = e.target.closest('.grip'); if (g) dragSort(g.parentNode, e, ':scope > div', () => bar.changed()) })
  }

  const BOOT_DEF = {
    text: 'NOW LOADING', style: 'gradient', anim: 'hop', exit: 'fade',
    speed: 'm', bar_h: 'm', glow: true, color: '', color2: '', bg: '',
  }
  const BOOT_STYLE_N = { gradient: '渐变', solid: '纯色', shimmer: '流光', stripe: '条纹', dots: '圆点' }
  const bootOf = (th) => ({ ...BOOT_DEF, ...(th.boot || {}) })
  /* ---- scrolling in and out (site.css "scrolling in and out"): the theme's section and its little scroll box ---- */
  const SFX_MODE = [['off', '关'], ['enter', '入场'], ['both', '入场和出场']]
  const SFX_STYLE = [['rise', '浮起'], ['zoom', '缩放'], ['fade', '淡入']]
  const SFX_AMP = [['s', '轻'], ['m', '中'], ['l', '强']]
  const sfxOf = (th) => ({ mode: 'both', style: 'rise', amp: 'm', ...(th.scroll || {}) })
  const sfxSum = (th) => {
    const c = sfxOf(th)
    if (c.mode === 'off') return '已关闭'
    return `${(SFX_MODE.find((x) => x[0] === c.mode) || [])[1]} · ${(SFX_STYLE.find((x) => x[0] === c.style) || [])[1]}`
  }
  /* the blurred fade at the top of the screen on every page of the site (site.css data-veil-*) */
  const VEIL_H = [['s', '低'], ['m', '中'], ['l', '高']]
  const VEIL_B = [['0', '无'], ['s', '轻'], ['m', '中'], ['l', '强']]
  const VEIL_T = [['0', '无'], ['s', '淡'], ['m', '中'], ['l', '浓']]
  const veilOf = (th) => ({ on: true, h: 'm', blur: 'm', tint: 'm', ...(th.veil || {}) })
  const veilSum = (th) => {
    const v = veilOf(th), lb = (list, k) => (list.find((x) => x[0] === k) || [])[1]
    return v.on === false ? '已关闭' : `高度${lb(VEIL_H, v.h)} · 模糊${lb(VEIL_B, v.blur)} · 浓度${lb(VEIL_T, v.tint)}`
  }
  function veilAccHTML(th) {
    const v = veilOf(th)
    return `
      <div class="row2"><span>遮罩</span>${sw('veil-on', v.on !== false, '顶部遮罩')}</div>
      <div class="cur-opts" id="veil-body"${v.on === false ? ' hidden' : ''}>
        <div class="row2"><span>高度</span>${sgHTML('veil-h', VEIL_H, v.h)}</div>
        <div class="row2"><span>模糊</span>${sgHTML('veil-blur', VEIL_B, v.blur)}</div>
        <div class="row2"><span>浓度</span>${sgHTML('veil-tint', VEIL_T, v.tint)}</div>
        <div class="sfx-stage veil-demo" id="veil-demo" data-veil-h="${v.h}" data-veil-b="${v.blur}" data-veil-t="${v.tint}" aria-hidden="true">
          <div class="veil-demo__page">${SFX_DEMO.slice(0, 6).map(([k, w1, w2]) => `<div class="sfx-demo__c sfx-demo__c--${k}"><i></i><span><b style="width:${w1}%"></b><b style="width:${w2}%"></b></span></div>`).join('')}</div>
          <div class="veil"><i></i><i></i><i></i><i></i><i></i><i></i><b></b></div>
          <span class="veil-demo__isle"></span>
        </div>
      </div>`
  }
  const SFX_DEMO = [['p', 72, 48], ['a', 56, 80], ['p', 84, 36], ['b', 64, 58], ['p', 70, 44], ['a', 50, 76], ['p', 80, 40], ['b', 60, 66], ['p', 74, 52], ['a', 58, 70]]
  function sfxAccHTML(th) {
    const c = sfxOf(th)
    return `
      <div class="row2"><span>模式</span>${sgHTML('sfx-mode', SFX_MODE, c.mode)}</div>
      <div class="cur-opts" id="sfx-body"${c.mode === 'off' ? ' hidden' : ''}>
        <div class="row2"><span>样式</span>${sgHTML('sfx-style', SFX_STYLE, c.style)}</div>
        <div class="row2"><span>幅度</span>${sgHTML('sfx-amp', SFX_AMP, c.amp)}</div>
        <div class="sfx-stage">
          <div class="boot-stage__bar"><button type="button" class="cur-stage__bg" data-act="sfx-replay">重播</button></div>
          <div class="sfx-demo" id="sfx-demo" data-mode="${c.mode}" data-style="${c.style}" data-amp="${c.amp}" aria-hidden="true">
            ${SFX_DEMO.map(([k, w1, w2]) => `<div class="sfx-demo__c sfx-demo__c--${k}"><i></i><span><b style="width:${w1}%"></b><b style="width:${w2}%"></b></span></div>`).join('')}
          </div>
        </div>
      </div>`
  }

  const bootSum = (th) => {
    if (!(th.fx || {}).boot) return '已关闭'
    const b = bootOf(th)
    return `${BOOT_STYLE_N[b.style] || '渐变'} · ${b.text || '无文字'}`
  }
  function bootDemoHTML(b) {
    const vars = [b.color && `--bc1:${b.color}`, b.color2 && `--bc2:${b.color2}`, b.bg && `--bbg:${b.bg}`].filter(Boolean).join(';')
    const txt = b.text ? `<b class="boot__t">${[...b.text].map((ch, i) => `<span style="--i:${i}">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`).join('')}</b>` : ''
    const bar = b.style === 'dots' ? '<span class="boot__dots"><i></i><i></i><i></i><i></i><i></i></span>' : '<span class="boot__bar"><i></i></span>'
    return `<div class="boot boot--demo" data-bs="${esc(b.style)}" data-ba="${esc(b.anim)}" data-be="${esc(b.exit)}" data-sp="${esc(b.speed)}" data-bh="${esc(b.bar_h)}"${b.glow !== false ? ' data-glow="1"' : ''}${vars ? ` style="${vars}"` : ''}>
      <div class="boot__in">${txt}${bar}</div>
    </div>`
  }
  function bootAccHTML(th) {
    const on = !!(th.fx || {}).boot, b = bootOf(th)
    return `
      <div class="row2"><span>开屏加载</span>${sw('fx-boot', on, '开屏加载')}</div>
      <div class="cur-opts" id="boot-body"${on ? '' : ' hidden'}>
        <div class="boot-stage" id="boot-stage">
          <div class="boot-stage__bar"><button type="button" class="cur-stage__bg" data-act="boot-replay">重播</button></div>
          ${bootDemoHTML(b)}
        </div>
        <div class="f"><label for="boot-text">文字</label><div class="cfield"><input class="fld" id="boot-text" value="${esc(b.text)}" placeholder="NOW LOADING" maxlength="24" style="flex:1"><button type="button" class="chip" data-act="boot-reset">还原</button></div></div>
        <div class="row2"><span>样式</span>${sgHTML('boot-style', [['gradient', '渐变'], ['solid', '纯色'], ['shimmer', '流光'], ['stripe', '条纹'], ['dots', '圆点']], b.style)}</div>
        <div class="row2"><span>文字动效</span>${sgHTML('boot-anim', [['hop', '弹跳'], ['wave', '波浪'], ['fade', '渐显'], ['pulse', '呼吸'], ['none', '无']], b.anim)}</div>
        <div class="row2"><span>退场</span>${sgHTML('boot-exit', [['fade', '淡出'], ['lift', '上滑'], ['zoom', '轻扩']], b.exit)}</div>
        <div class="row2"><span>速度</span>${sgHTML('boot-speed', [['s', '快'], ['m', '中'], ['l', '慢']], b.speed)}</div>
        <div class="row2"><span>粗细</span>${sgHTML('boot-bar_h', [['s', '细'], ['m', '中'], ['l', '粗']], b.bar_h)}</div>
        <div class="row2"><span>柔光</span>${sw('boot-glow', b.glow !== false, '柔光')}</div>
        <div class="cur-grid">
          <div class="f"><span class="lb">主色</span>${colorPick('boot-color', b.color, ['#8CC2EE', '#A8D2F3', '#D6AEA8', '#A996CC'], { clearable: true, placeholder: '随主色', fallback: th.primary || '#8CC2EE', label: '进度主色' })}</div>
          <div class="f"><span class="lb">辅色</span>${colorPick('boot-color2', b.color2, ['#F5DDE5', '#FADBE5', '#C1DFF6', '#EAE2FA'], { clearable: true, placeholder: '随主题', fallback: '#F5DDE5', label: '进度辅色' })}</div>
          <div class="f"><span class="lb">背景</span>${colorPick('boot-bg', b.bg, ['#F8F6F7', '#FFFFFF', '#F6FAFE', '#FDF8F9'], { clearable: true, placeholder: '默认', fallback: '#F8F6F7', label: '进度背景' })}</div>
        </div>
      </div>`
  }

  async function pageTheme() {
    const pg = await api('GET', '/pages')
    return () => {
      const th = pg.theme
      const motionText = th.motion === 'full' ? '标准动效' : th.motion === 'lite' ? '轻动效' : '关闭动效'
      const fxSum = [th.fx.hearts && '点击飘心', th.fx.petals && '落樱'].filter(Boolean).join(' · ') || '无'
      av.innerHTML = `
        <div class="a-head" data-in><h1>主题</h1></div>
        <div class="cards cards--wide">
          ${acc('main', 'palette', '外观与动效', `${th.font === 'kai' ? '楷体' : '黑体'} · ${motionText}`, `
            <div class="f"><span class="lb">主色</span>${colorPick('theme-primary', th.primary, SWATCH, { fallback: '#8CC2EE', label: '主色' })}</div>
            <div class="row2"><span>正文字体</span>${sgHTML('font', [['sans', '黑体'], ['kai', '楷体']], th.font)}</div>
            <div class="row2"><span>动效强度</span>${sgHTML('motion', [['full', '标准'], ['lite', '轻'], ['off', '关']], th.motion)}</div>`)}
          ${acc('sfx', 'scroll', '滚动动效', sfxSum(th), sfxAccHTML(th))}
          ${acc('veil', 'layout', '顶部遮罩', veilSum(th), veilAccHTML(th))}
          ${acc('fx', 'spark', '全站特效', fxSum, `
            <div class="row2"><span>点击飘心</span>${sw('fx-hearts', th.fx.hearts, '点击飘心')}</div>
            <div class="row2"><span>落樱</span>${sw('fx-petals', th.fx.petals, '落樱')}</div>`)}
          ${acc('boot', 'clock', '加载进度条', bootSum(th), bootAccHTML(th))}
          ${acc('cursor', 'cursor', '自定义鼠标', cursorSum(th), cursorAccHTML(th))}
        </div>`
      initTheme(pg)
    }
  }
  function initTheme(pg) {
    const cur = JSON.parse(JSON.stringify(pg))
    cur.theme.cursor = cursorOf(cur.theme)
    cur.theme.boot = bootOf(cur.theme)
    cur.theme.scroll = sfxOf(cur.theme)
    cur.theme.veil = veilOf(cur.theme)
    const curAcc = $('[data-acc="cursor"]', av), bootAcc = $('[data-acc="boot"]', av), sfxAcc = $('[data-acc="sfx"]', av), veilAcc = $('[data-acc="veil"]', av)
    const syncVeilUI = () => {
      const v = cur.theme.veil, d = $('#veil-demo', veilAcc)
      $('#veil-body', veilAcc).hidden = v.on === false
      const sm = $(':scope > button small', veilAcc); if (sm) sm.textContent = veilSum(cur.theme)
      if (d) { d.dataset.veilH = v.h; d.dataset.veilB = v.blur; d.dataset.veilT = v.tint }
      requestAnimationFrame(() => $$('.sg', veilAcc).forEach(sgPill))
    }
    /* the little box scrolls itself once from the top to the middle, so the change shows without touching it */
    let sfxT = 0
    cleanups.push(() => clearTimeout(sfxT))
    const sfxPlay = () => {
      const d = $('#sfx-demo', sfxAcc); if (!d || d.closest('[hidden]')) return
      clearTimeout(sfxT)
      d.scrollTo({ top: 0, behavior: 'instant' })
      sfxT = setTimeout(() => d.scrollTo({ top: (d.scrollHeight - d.clientHeight) * .55, behavior: 'smooth' }), 220)
    }
    const syncSfxUI = (play = true) => {
      const c = cur.theme.scroll, d = $('#sfx-demo', sfxAcc)
      $('#sfx-body', sfxAcc).hidden = c.mode === 'off'
      const sm = $(':scope > button small', sfxAcc); if (sm) sm.textContent = sfxSum(cur.theme)
      if (d) { d.dataset.mode = c.mode; d.dataset.style = c.style; d.dataset.amp = c.amp }
      ;[['sfx-mode', c.mode], ['sfx-style', c.style], ['sfx-amp', c.amp]].forEach(([nm, v]) => {
        const sg = $(`.sg[data-sg="${nm}"]`, sfxAcc); if (!sg) return
        $$('button', sg).forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.v === v)))
        sgPill(sg)
      })
      if (play) requestAnimationFrame(sfxPlay)
    }
    /* at rest the box stands part way down, so both edges show a card on its way */
    requestAnimationFrame(() => { const d = $('#sfx-demo', sfxAcc); if (d) d.scrollTop = (d.scrollHeight - d.clientHeight) * .45 })
    let curBox = window.BBCursor ? window.BBCursor({ host: $('.cur-stage', curAcc), config: cur.theme.cursor }) : null
    cleanups.push(() => { if (curBox) { curBox.destroy(); curBox = null } })
    const applyBrand = (hex) => {
      const v = normHex(hex) || '#8CC2EE'
      cur.theme.primary = v
      if (v === '#8CC2EE') { root.style.removeProperty('--brand'); root.style.removeProperty('--brand-btn') }
      else { root.style.setProperty('--brand', v); root.style.setProperty('--brand-btn', `color-mix(in srgb, ${v} 55%, white)`) }
    }
    let bootExitT = 0, bootResetT = 0
    cleanups.push(() => { clearTimeout(bootExitT); clearTimeout(bootResetT) })
    const renderBootStage = (withExit = false) => {
      clearTimeout(bootExitT); clearTimeout(bootResetT)
      const st = $('#boot-stage', bootAcc); if (!st) return
      const el = $('.boot--demo', st)
      if (el) el.outerHTML = bootDemoHTML(cur.theme.boot)
      if (withExit) {
        const ms = { s: 720, m: 1020, l: 1420 }[cur.theme.boot.speed] || 1020
        bootExitT = setTimeout(() => {
          const d = $('.boot--demo', st); if (d) d.classList.add('leaving')
          bootResetT = setTimeout(() => { const d2 = $('.boot--demo', st); if (d2) d2.outerHTML = bootDemoHTML(cur.theme.boot) }, 560)
        }, ms)
      }
    }
    const syncBootUI = () => {
      const b = cur.theme.boot, on = !!(cur.theme.fx || {}).boot
      $('#boot-body', bootAcc).hidden = !on
      const sm = $(':scope > button small', bootAcc); if (sm) sm.textContent = bootSum(cur.theme)
      const txt = $('#boot-text', bootAcc); if (txt && document.activeElement !== txt) txt.value = b.text
      ;['color', 'color2', 'bg'].forEach((k) => syncColorField($(`[data-cf="boot-${k}"]`, bootAcc), b[k]))
      const gl = $('.sw-t[data-name="boot-glow"]', bootAcc); if (gl) gl.setAttribute('aria-checked', String(b.glow !== false))
      ;[['boot-style', b.style], ['boot-anim', b.anim], ['boot-exit', b.exit], ['boot-speed', b.speed], ['boot-bar_h', b.bar_h]].forEach(([nm, v]) => {
        const sg = $(`.sg[data-sg="${nm}"]`, bootAcc); if (!sg) return
        $$('button', sg).forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.v === v)))
        sgPill(sg)
      })
      renderBootStage(false)
    }
    const syncCur = () => {
      if (curBox) curBox.setConfig(cur.theme.cursor)
      const sm = $(':scope > button small', curAcc); if (sm) sm.textContent = cursorSum(cur.theme)
      const c = cur.theme.cursor
      $$('[data-cur-pre]', curAcc).forEach((b) => {
        const p = CUR_PRESETS.find((x) => x[0] === b.dataset.curPre)
        b.setAttribute('aria-pressed', String(!!(p && p[2] && ['color_ring', 'color_accent', 'color_dot', 'color_trail'].every((k) => (c[k] || '').toUpperCase() === p[2][k]))))
      })
    }
    const syncCurUI = () => {
      const c = cur.theme.cursor, on = !!(cur.theme.fx || {}).cursor
      $('#cur-body', curAcc).hidden = !on
      $('#cur-ring-opts', curAcc).hidden = c.ring_on === false
      $('#cur-rw-row', curAcc).hidden = !(c.ring_style === 'ring' || c.ring_style === 'dash')
      $('#cur-dot-opts', curAcc).hidden = c.dot_on === false
      $('#cur-trail-opts', curAcc).hidden = c.trail_on === false
      ;['color_ring', 'color_accent', 'color_dot', 'color_trail'].forEach((k) => syncColorField($(`[data-cf="cur-${k}"]`, curAcc), c[k]))
      ;[['cur-ring_on', c.ring_on !== false], ['cur-stretch', c.stretch !== false], ['cur-dot_on', c.dot_on !== false], ['cur-dot_glow', c.dot_glow !== false], ['cur-trail_on', c.trail_on !== false], ['cur-ripple', c.ripple !== false], ['cur-morph', c.morph !== false]].forEach(([nm, v]) => {
        const b = $(`.sw-t[data-name="${nm}"]`, curAcc); if (b) b.setAttribute('aria-checked', String(!!v))
      })
      ;[['cur-ring_style', c.ring_style], ['cur-ring_size', c.ring_size], ['cur-ring_alpha', c.ring_alpha], ['cur-ring_width', c.ring_width], ['cur-feel', c.feel], ['cur-dot_shape', c.dot_shape], ['cur-dot_size', c.dot_size], ['cur-trail_style', c.trail_style], ['cur-trail_len', c.trail_len], ['cur-sparks', c.sparks]].forEach(([nm, v]) => {
        const sg = $(`.sg[data-sg="${nm}"]`, curAcc); if (!sg) return
        $$('button', sg).forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.v === v)))
        sgPill(sg)
      })
      requestAnimationFrame(() => $$('.sg', curAcc).forEach(sgPill))
      syncCur()
    }
    const bar = saveBar(async () => { const r = await api('PUT', '/pages', { ...cur, theme: cur.theme }); Object.assign(cur, r); cur.theme.cursor = cursorOf(cur.theme); cur.theme.boot = bootOf(cur.theme); cur.theme.scroll = sfxOf(cur.theme); cur.theme.veil = veilOf(cur.theme) }, () => { applyBrand(pg.theme.primary); render(true) })
    listen(av, 'input', (e) => {
      if (e.target.id === 'boot-text') {
        cur.theme.boot.text = e.target.value.slice(0, 24)
        const sm = $(':scope > button small', bootAcc); if (sm) sm.textContent = bootSum(cur.theme)
        renderBootStage(false); bar.changed(); return
      }
      if (!e.target.closest('.cur-stage, .cfield')) bar.changed()
    })
    bindColorFields(av, (name, v, done) => {
      if (name === 'theme-primary') {
        applyBrand(v)
        if (done) bar.changed()
        return
      }
      if (name.startsWith('boot-')) {
        cur.theme.boot[name.slice(5)] = v
        renderBootStage(false)
        if (done) bar.changed()
        return
      }
      if (name.startsWith('cur-')) {
        cur.theme.cursor[name.slice(4)] = v
        syncCur()
        if (done) bar.changed()
      }
    })
    listen(av, 'pick', (e) => {
      const { name, v } = e.detail
      if (['font', 'motion'].includes(name)) {
        cur.theme[name] = v
        const ms = $('[data-acc="main"] > button small', av)
        if (ms) ms.textContent = `${cur.theme.font === 'kai' ? '楷体' : '黑体'} · ${cur.theme.motion === 'full' ? '标准动效' : cur.theme.motion === 'lite' ? '轻动效' : '关闭动效'}`
      }
      if (name.startsWith('fx-')) {
        cur.theme.fx = { ...(cur.theme.fx || {}), [name.slice(3)]: v }
        if (name === 'fx-cursor') syncCurUI()
        else if (name === 'fx-boot') { syncBootUI(); requestAnimationFrame(() => $$('.sg', bootAcc).forEach(sgPill)) }
        else {
          const fs = $('[data-acc="fx"] > button small', av)
          if (fs) fs.textContent = [cur.theme.fx.hearts && '点击飘心', cur.theme.fx.petals && '落樱'].filter(Boolean).join(' · ') || '无'
        }
      }
      if (name.startsWith('boot-')) {
        cur.theme.boot[name.slice(5)] = v
        syncBootUI()
      }
      if (name.startsWith('veil-')) {
        cur.theme.veil = { ...cur.theme.veil, [name.slice(5)]: v }
        syncVeilUI()
      }
      if (name.startsWith('sfx-')) {
        cur.theme.scroll = { ...cur.theme.scroll, [name.slice(4)]: v }
        syncSfxUI()
        requestAnimationFrame(() => $$('.sg', sfxAcc).forEach(sgPill))
      }
      if (name.startsWith('cur-')) {
        const k = name.slice(4)
        cur.theme.cursor[k] = v
        if (k === 'ring_on' && !v && cur.theme.cursor.dot_on === false) { cur.theme.cursor.dot_on = true; toast('外圈和中心点至少留一项') }
        if (k === 'dot_on' && !v && cur.theme.cursor.ring_on === false) { cur.theme.cursor.ring_on = true; toast('外圈和中心点至少留一项') }
        syncCurUI()
      }
      bar.changed()
    })
    listen(av, 'click', (e) => {
      const a = e.target.closest('.acc2 > button')
      if (a) { const box = a.parentNode; box.classList.toggle('open'); a.setAttribute('aria-expanded', String(box.classList.contains('open'))); requestAnimationFrame(() => $$('.sg', box).forEach(sgPill)) }
      if (e.target.closest('[data-act="boot-replay"]')) renderBootStage(true)
      if (e.target.closest('[data-act="sfx-replay"]')) sfxPlay()
      if (e.target.closest('[data-act="boot-reset"]')) {
        cur.theme.boot = { ...BOOT_DEF }
        syncBootUI(); bar.changed(); toast('已还原进度条')
      }
      const pre = e.target.closest('[data-cur-pre]')
      if (pre) {
        const id = pre.dataset.curPre, item = CUR_PRESETS.find((x) => x[0] === id)
        if (id === 'brand') {
          const pri = cur.theme.primary || '#8CC2EE'
          Object.assign(cur.theme.cursor, { color_ring: mixHex(pri, '#FFFFFF', .58), color_accent: pri, color_dot: mixHex(pri, '#FFFFFF', .9), color_trail: mixHex(pri, '#FFFFFF', .35) })
        } else if (item && item[2]) Object.assign(cur.theme.cursor, item[2])
        syncCurUI(); bar.changed()
      }
      if (e.target.closest('[data-act="cur-reset"]')) {
        cur.theme.cursor = { ...CUR_DEF }
        syncCurUI(); bar.changed(); toast('已还原鼠标样式')
      }
      const bgb = e.target.closest('[data-act="cur-bg"]')
      if (bgb) {
        const st = $('.cur-stage', curAcc), dk = st.classList.toggle('dark')
        bgb.textContent = dk ? '浅底' : '深底'
      }
    })
    requestAnimationFrame(() => $$('.sg', av).forEach(sgPill))
  }

  async function pageSeo() {
    const d = await api('GET', '/seo')
    return () => {
      const s = d.seo
      const meter = (n, lo, hi) => `<div class="meter ${n < lo ? 'short' : n > hi ? 'long' : ''}" style="--w:${Math.min(100, n / hi * 100)}%"><i></i></div>`
      av.innerHTML = `
        <div class="a-head" data-in><h1>SEO</h1></div>
        <h2 class="sec-t" data-in>全站</h2>
        <div class="two" data-in>
          <div class="fs">${field('seo-tpl', '标题模板', s.title_tpl, 'input', 'maxlength="80"')}${field('seo-desc', '默认描述', s.desc, 'area', 'maxlength="200"')}
            <div class="f"><span class="lb">验证</span><div class="fs"><div class="pre"><span>Google</span><input class="fld" id="seo-google" aria-label="Google 验证" value="${esc(s.google)}"></div><div class="pre"><span>Bing</span><input class="fld" id="seo-bing" aria-label="Bing 验证" value="${esc(s.bing)}"></div><div class="pre"><span>百度</span><input class="fld" id="seo-baidu" aria-label="百度验证" value="${esc(s.baidu)}"></div></div></div></div>
          <div class="fs"><div class="f"><span class="lb">默认分享图</span><div class="cover-pick" id="og-site"><div class="art pic"><img class="lz" src="${d.og ? esc(d.og.url) : '/og/site.png?t=' + Date.now()}" alt=""></div><div class="og-tools">${d.og ? `<button class="ibtn" type="button" data-act="og-x" aria-label="改回自动生成">${icon('x')}</button>` : ''}<button class="ibtn" type="button" data-act="og-up" aria-label="选择分享图">${icon('media')}</button></div></div></div>${field('seo-robots', 'robots.txt', s.robots, 'code', 'maxlength="2000" spellcheck="false"')}</div>
        </div>
        <h2 class="sec-t" data-in>逐篇检查</h2>
        <div class="seo-t" data-in>
          <div class="seo-r hd"><span>标题</span><span>标题长度</span><span>描述长度</span><span>分享图</span><span>收录</span></div>
          ${d.check.length ? d.check.map((p) => `<a class="seo-r" href="#/edit/${p.id}"><b>${esc(p.title)}</b>${meter(p.title_len, 10, 60)}${meter(p.desc_len, 50, 160)}<span class="${p.image ? 'ok-dot' : 'no-dot'}" aria-label="${p.image ? '有分享图' : '用自动分享图'}">${icon(p.image ? 'check' : 'minus')}</span><span class="${p.index ? 'ok-dot' : 'no-dot'}" aria-label="${p.index ? '会收录' : '不收录'}">${icon(p.index ? 'check' : 'minus')}</span></a>`).join('') : '<div class="p-empty"><div class="kao" aria-hidden="true">(・・?)</div></div>'}
        </div>
        <h2 class="sec-t" data-in>站点地图</h2>
        <a class="linkrow" href="/sitemap.xml" target="_blank" rel="noopener" data-in>${icon('globe')}<code>/sitemap.xml</code><span class="sp"></span><span>${d.sitemap_count} 条</span>${icon('external')}</a>
        <h2 class="sec-t" data-in>重定向</h2>
        <div id="redirs" data-in>${redirHTML(d.redirects)}</div>
        <form class="redir-add" id="redir-add" data-in><input class="fld" name="src" placeholder="/旧地址" aria-label="旧地址" spellcheck="false">${icon('arrow')}<input class="fld" name="dst" placeholder="/新地址" aria-label="新地址" spellcheck="false"><button class="btn" type="submit">${icon('plus')}添加</button></form>`
      initSeo(d)
    }
  }
  const redirHTML = (list) => list.map((r) => `<div class="linkrow" data-id="${r.id}"><code>${esc(r.src)}</code>${icon('arrow')}<code>${esc(r.dst)}</code><span class="sp"></span><span class="st st--published">${r.code}</span><button class="ibtn" type="button" data-act="del-redir" aria-label="删除">${icon('trash')}</button></div>`).join('')
  function initSeo(d) {
    const og = { id: d.seo.og_id }
    const collect = () => ({ title_tpl: $('#seo-tpl').value, desc: $('#seo-desc').value, google: $('#seo-google').value, bing: $('#seo-bing').value, baidu: $('#seo-baidu').value, robots: $('#seo-robots').value, og_id: og.id })
    const bar = saveBar(() => api('PUT', '/seo', collect()), () => render(true))
    $$('.two .fld', av).forEach((el) => el.addEventListener('input', () => bar.changed()))
    listen(av, 'click', async (e) => {
      const a = e.target.closest('[data-act]'); if (!a) return
      if (a.dataset.act === 'og-up') { const [m] = await mediaPicker({ title: '选择分享图', ok: '使用' }); if (m) { og.id = m.id; $('#og-site img').src = m.url; bar.changed() } }
      if (a.dataset.act === 'og-x') { og.id = null; $('#og-site img').src = '/og/site.png?t=' + Date.now(); a.remove(); bar.changed() }
      if (a.dataset.act === 'del-redir') {
        const row = a.closest('.linkrow')
        if (!(await confirmPop(a, '删除这条重定向？', '删除'))) return
        try { const r = await api('DELETE', '/redirects/' + row.dataset.id); morph($('#redirs'), redirHTML(r.redirects)); toast('已删除') } catch (x) { fail(x) }
      }
    })
    $('#redir-add').addEventListener('submit', async (e) => {
      e.preventDefault()
      const f = e.target
      try { const r = await api('POST', '/redirects', { src: f.src.value, dst: f.dst.value }); morph($('#redirs'), redirHTML(r.redirects)); f.reset(); toast('已添加') } catch (x) { fail(x); shake(f) }
    })
  }

  /* ---- about ------------------------------------------------------------------------------------------------------- */
  function updateBadgeHTML(u) {
    if (!u) return `<span class="st" id="upd-st">待检查更新</span>`
    if (!u.ok) return `<span class="st" id="upd-st">检查失败</span>`
    if (u.has_update) return `<span class="st st--scheduled" id="upd-st">可更新 v${esc(u.latest)}</span>`
    return `<span class="st st--published" id="upd-st">已是最新</span>`
  }
  function updateBoxHTML(u, curVer) {
    if (!u) return ''
    if (!u.ok) {
      return `<div class="upd-box upd-box--err">
        <div class="upd-box__h">
          <div class="upd-box__t">${icon('warn')}<span>${esc(u.error || '检查失败')}</span></div>
          <a class="btn" href="${esc(u.releases_url)}" target="_blank" rel="noopener">${icon('external')}发布页</a>
        </div>
      </div>`
    }
    if (u.has_update) {
      const list = u.pending || []
      return `<div class="upd-box">
        <div class="upd-box__h">
          <div>
            <div class="upd-box__t"><span>发现新版本 v${esc(u.latest)}</span><span class="st st--scheduled">可更新 ${list.length} 个版本</span></div>
            <div class="upd-box__sub">当前 v${esc(curVer)} · ${esc(u.checked_at)}</div>
          </div>
          <a class="btn btn--primary" href="${esc((list[0] && list[0].url) || u.releases_url)}" target="_blank" rel="noopener">${icon('external')}发布页</a>
        </div>
        ${list.length ? `<div class="log">${list.map((v) => `<div><b>${esc(v.version)}<small>${esc(v.date || '')}</small></b><ul>${(v.items && v.items.length ? v.items : ['查看发布页']).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</div>` : ''}
      </div>`
    }
    return `<div class="upd-box upd-box--ok">
      <div class="upd-box__h">
        <div>
          <div class="upd-box__t">${icon('okc')}<span>已是最新版本 v${esc(curVer)}</span></div>
          <div class="upd-box__sub">${esc(u.checked_at)}</div>
        </div>
        <a class="btn" href="${esc(u.releases_url)}" target="_blank" rel="noopener">${icon('external')}发布页</a>
      </div>
    </div>`
  }
  async function pageAbout() {
    const d = await api('GET', '/about')
    return () => {
      const [maj, min, pat] = d.version.split('.')
      const mark = $('.rail__brand .mark') ? $('.rail__brand .mark').outerHTML : ''
      const curLog = d.changelog.find((x) => x.version.replace(/^v/i, '') === d.version) || d.changelog[0]
      const histLogs = d.changelog.filter((x) => x !== curLog)
      av.innerHTML = `<div class="about">
        <div class="a-head" data-in><h1>关于</h1></div>
        <div class="about-hero" data-in>
          <div class="about-id">
            ${mark}
            <div>
              <div class="about-title"><span class="about-name">sauのblog</span><b>v${maj}<i>.</i>${min}<i>.</i>${pat}</b></div>
              <div class="about-meta">
                <span>构建 ${esc(d.build)} · Python ${esc(d.python)}</span>
                <a class="about-repo" href="${esc(d.repo_url)}" target="_blank" rel="noopener">${icon('globe')}${esc(d.repo)}${icon('external')}</a>
              </div>
            </div>
          </div>
          <div class="about-acts">
            ${updateBadgeHTML(d.update)}
            <button class="btn btn--primary" type="button" data-act="check-update" data-magnet>${icon('replay')}<span>检查更新</span></button>
          </div>
        </div>
        <div id="upd-slot" data-in>${updateBoxHTML(d.update, d.version)}</div>
        <div class="about-grid">
          <div class="about-main">
            <section class="dash-card log-cur" data-in>
              <div class="dash-card__h"><h2>当前版本更新日志</h2></div>
              ${curLog ? `<div class="log-cur__h"><b>${esc(curLog.version)}</b><span class="st st--published">当前版本</span>${curLog.date ? `<small>${esc(curLog.date)}</small>` : ''}</div><ul>${curLog.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<div class="p-empty"><div class="kao" aria-hidden="true">(・ω・)</div></div>'}
            </section>
            ${histLogs.length ? `<div class="log-hist-wrap" data-in>
              <button class="log-toggle" type="button" data-act="toggle-hist" aria-expanded="false">${icon('down')}<span>展开历史更新日志 · ${histLogs.length} 个</span></button>
              <div class="log-hist" id="log-hist"><div><div class="log">${histLogs.map((v) => `<div><b>${esc(v.version)}<small>${esc(v.date)}</small></b><ul>${v.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</div></div></div>
            </div>` : ''}
          </div>
          <div class="about-side">
            <div class="about-stats" data-in>
              <div class="stat"><b data-num="${d.uptime_days >= 1 ? d.uptime_days : d.uptime_hours}">0</b><small>${d.uptime_days >= 1 ? '运行天数' : '运行小时'}</small></div>
              <div class="stat"><b data-num="${d.posts.published}">0</b><small>已发布 · 共 ${d.posts.posts} 篇</small></div>
              <div class="stat"><b data-num="${(d.db_bytes / 1048576).toFixed(1)}" data-unit=" MB">0</b><small>数据库</small></div>
              <div class="stat"><b data-num="${(d.media_bytes / 1048576).toFixed(1)}" data-unit=" MB">0</b><small>图片</small></div>
            </div>
            <section class="dash-card about-bk" data-in>
              <div class="dash-card__h"><h2>数据备份</h2></div>
              <div class="about-bk__row" id="bk-at">${icon('clock')}<span>${d.backup ? `${esc(d.backup.at)} · ${bytes(d.backup.bytes)}` : '未备份'}</span></div>
              <div class="about-bk__acts" id="bk"><button class="btn btn--primary" type="button" data-act="backup">${icon('save')}立即备份</button>${d.backup ? `<a class="btn" href="/admin/api/backup/${esc(d.backup.name)}" download>${icon('download')}下载</a>` : ''}</div>
            </section>
          </div>
        </div>
        <section class="dash-card" data-in>
          <div class="dash-card__h"><h2>系统信息</h2></div>
          <dl class="about-info">
            <div><dt>当前版本</dt><dd>v${esc(d.version)}</dd></div>
            <div><dt>构建号</dt><dd>${esc(d.build)}</dd></div>
            <div><dt>运行环境</dt><dd>Python ${esc(d.python)}</dd></div>
            <div><dt>代码仓库</dt><dd><a href="${esc(d.repo_url)}" target="_blank" rel="noopener">${esc(d.repo).replace('/', '/<wbr>')}</a></dd></div>
          </dl>
        </section>
      </div>`
      countUp(av)
      listen(av, 'click', async (e) => {
        const tg = e.target.closest('[data-act="toggle-hist"]')
        if (tg) {
          const box = $('#log-hist', av), open = box.classList.toggle('open')
          tg.setAttribute('aria-expanded', String(open))
          $('span', tg).textContent = open ? `收起历史更新日志 · ${histLogs.length} 个` : `展开历史更新日志 · ${histLogs.length} 个`
          return
        }
        const ck = e.target.closest('[data-act="check-update"]')
        if (ck) {
          ck.disabled = true; ck.classList.add('is-spin'); $('span', ck).textContent = '检查中…'
          try {
            const r = await api('POST', '/about/check-update')
            const st = $('#upd-st', av); if (st) st.outerHTML = updateBadgeHTML(r)
            const slot = $('#upd-slot', av); slot.innerHTML = updateBoxHTML(r, d.version); popIn($('.upd-box', slot))
            if (!r.ok) toast(r.error || '检查失败', true)
            else if (r.has_update) { burst(ck); toast(`发现新版本 v${r.latest}`) }
            else toast('已是最新版本')
          } catch (x) { fail(x) }
          ck.disabled = false; ck.classList.remove('is-spin'); $('span', ck).textContent = '检查更新'
          return
        }
        const b = e.target.closest('[data-act="backup"]'); if (!b) return
        b.disabled = true; b.innerHTML = '<span class="dots" aria-label="备份中"><i></i><i></i><i></i></span>'
        try {
          const r = await api('POST', '/backup')
          $('#bk-at').innerHTML = `${icon('clock')}<span>${esc(r.backup.at)} · ${bytes(r.backup.bytes)}</span>`
          $('#bk').innerHTML = `<button class="btn btn--primary" type="button" data-act="backup">${icon('check')}已备份</button><a class="btn" href="${esc(r.url)}" download>${icon('download')}下载</a>`
          popIn($('#bk-at span')); burst($('#bk [data-act="backup"]')); toast('备份已完成')
        } catch (x) { fail(x); b.disabled = false; b.innerHTML = `${icon('save')}立即备份` }
      })
    }
  }

  render(true)
  requestAnimationFrame(() => setRail(parse().name === 'edit' ? 'posts' : parse().name))
})()
