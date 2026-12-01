/* P0 样张 · 后台：文章、编辑器、首页编辑、页面、SEO、关于。只是样张，不是产品代码。 */
(() => {
  'use strict'
  const { ALL, md, esc, PATHS, icon, svgArt, fixArts } = window.BB
  const root = document.documentElement
  root.classList.add('js')
  const query = new URLSearchParams(location.search)
  if (query.has('shot')) root.classList.add('shot')
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const hover = matchMedia('(hover: hover) and (pointer: fine)').matches
  const $ = (s, r = document) => r.querySelector(s)
  const $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const ease = 'cubic-bezier(.22,1,.36,1)'
  const css = (k) => getComputedStyle(root).getPropertyValue(k).trim()
  const av = $('#av'), body = document.body
  const posts = ALL.map((p) => ({ ...p }))
  const STATUS = { published: '已发布', draft: '草稿', scheduled: '定时', unlisted: '已下架' }
  const chip = (p) => `<span class="st st--${p.status}">${STATUS[p.status]}${p.status === 'scheduled' ? ' ' + md(p.date) : ''}</span>`
  let vtBusy = 0
  const vt = (fn) => {
    if (!document.startViewTransition || calm) { fn(); return null }
    vtBusy++
    const t = document.startViewTransition(() => { fn(); fixArts() })
    t.ready.catch(() => {})
    t.finished.finally(() => { vtBusy-- })
    return t
  }

  /* ---- shared bits ----------------------------------------------------------------------------------------------- */
  let cleanups = []
  const later = (fn, ms) => { const id = setTimeout(fn, ms); cleanups.push(() => clearTimeout(id)) }
  const listen = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); cleanups.push(() => t.removeEventListener(ev, fn, o)) }
  const sgHTML = (name, opts, val) => `<div class="sg" data-sg="${name}" role="group"><span class="sg__pill" aria-hidden="true"></span>${opts.map(([v, l, ic, aria]) => `<button type="button" data-v="${v}" aria-pressed="${v === val}"${aria ? ` aria-label="${aria}"` : ''}>${ic ? icon(ic) : ''}${l}</button>`).join('')}</div>`
  const sgPill = (sg) => { const on = $('[aria-pressed="true"]', sg); if (!on || !on.offsetWidth) return; sg.style.setProperty('--px', on.offsetLeft + 'px'); sg.style.setProperty('--pw', on.offsetWidth + 'px') }
  const sw = (name, on, label) => `<button class="sw-t" type="button" role="switch" data-name="${name}" aria-checked="${on}" aria-label="${label}"></button>`
  const step = (name, v) => `<div class="step" data-step="${name}"><button type="button" data-d="-1" aria-label="减少">${icon('minus')}</button><b>${v}</b><button type="button" data-d="1" aria-label="增加">${icon('plus')}</button></div>`
  const pick = (el, name, v) => el.dispatchEvent(new CustomEvent('pick', { bubbles: true, detail: { name, v } }))
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.sg button')
    if (b) { const sg = b.parentNode; $$('button', sg).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); sgPill(sg); pick(sg, sg.dataset.sg, b.dataset.v) }
    const s = e.target.closest('.sw-t[data-name]')
    if (s) { const v = s.getAttribute('aria-checked') !== 'true'; s.setAttribute('aria-checked', String(v)); pick(s, s.dataset.name, v) }
    const st = e.target.closest('.step button')
    if (st) {
      const box = st.parentNode, b2 = $('b', box), v = Math.max(1, Math.min(12, Number(b2.textContent) + Number(st.dataset.d)))
      b2.textContent = v; b2.animate([{ transform: `translateY(${st.dataset.d > 0 ? 8 : -8}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 360, easing: css('--spring-bouncy') })
      pick(box, box.dataset.step, v)
    }
  })
  function reveal(scope) {
    let i = 0
    $$('[data-in]:not(.in)', scope).forEach((el) => { el.style.setProperty('--d', Math.min(i++, 8) * 45 + 'ms'); el.classList.add('in') })
  }
  function magnets(scope) {
    if (!hover || calm) return
    $$('[data-magnet]', scope).forEach((el) => {
      el.addEventListener('pointermove', (e) => { const b = el.getBoundingClientRect(); el.style.setProperty('--mx', ((e.clientX - b.left - b.width / 2) * .3).toFixed(1) + 'px'); el.style.setProperty('--my', ((e.clientY - b.top - b.height / 2) * .4).toFixed(1) + 'px') })
      el.addEventListener('pointerleave', () => { el.style.setProperty('--mx', '0px'); el.style.setProperty('--my', '0px') })
    })
  }
  function toast(text) {
    const t = document.createElement('div')
    t.className = 'toast'; t.setAttribute('role', 'status')
    t.innerHTML = `<span class="ok"><svg class="i" viewBox="0 0 24 24">${PATHS.check}</svg></span>${esc(text)}`
    $('.toasts').appendChild(t)
    setTimeout(() => { t.classList.add('out'); t.addEventListener('animationend', () => t.remove(), { once: true }) }, 2200)
  }
  let cv = null, cx = null, parts = [], raf = 0
  function confetti(x, y, n = 80) {
    if (calm) return
    if (!cv) { cv = document.createElement('canvas'); cv.className = 'fx-canvas'; document.body.appendChild(cv); cx = cv.getContext('2d') }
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

  /* drag to reorder: the item follows the finger, the others step aside on a spring, the item settles on a spring */
  function dragSort(item, e, selector, onDrop) {
    e.preventDefault()
    const items = $$(selector, item.parentNode), idx = items.indexOf(item)
    const rects = items.map((el) => el.getBoundingClientRect())
    const next = rects[idx + 1], prev = rects[idx - 1]
    const size = rects[idx].height + (next ? next.top - rects[idx].bottom : prev ? rects[idx].top - prev.bottom : 0)
    const y0 = e.clientY
    let to = idx
    item.classList.add('lift'); body.classList.add('dragging')
    items.forEach((el) => { if (el !== item) el.classList.add('shift') })
    const move = (ev) => {
      const dy = ev.clientY - y0
      item.style.transform = `translateY(${dy}px) scale(1.02)`
      const mid = rects[idx].top + rects[idx].height / 2 + dy
      to = items.filter((el, j) => j !== idx && rects[j].top + rects[j].height / 2 < mid).length
      items.forEach((el, j) => { if (j === idx) return; const s = j > idx && j <= to ? -size : j < idx && j >= to ? size : 0; el.style.transform = s ? `translateY(${s}px)` : '' })
    }
    const up = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up)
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

  /* ---- routing ------------------------------------------------------------------------------------------------ */
  function parse() {
    const seg = (location.hash.replace(/^#\/?/, '') || 'posts').split('/')
    if (seg[0] === 'edit') return { name: 'edit', id: seg[1] || 'new' }
    return { name: ['posts', 'home', 'pages', 'seo', 'about'].includes(seg[0]) ? seg[0] : 'posts' }
  }
  const PAGES = { posts: [pagePosts, initPosts], edit: [pageEdit, initEdit], home: [pageHome, initHome], pages: [pagePages, initSettings], seo: [pageSeo, initSettings], about: [pageAbout, initAbout] }
  function render(first) {
    const r = parse()
    const go = () => {
      cleanups.forEach((f) => f()); cleanups = []
      $$('.dock, .savebar, .slash, .fmt').forEach((x) => x.remove())
      body.classList.toggle('narrow', r.name === 'edit' || r.name === 'home')
      body.classList.toggle('editing', r.name === 'edit')
      av.innerHTML = PAGES[r.name][0](r)
      scrollTo(0, 0)
      setRail(r.name === 'edit' ? 'posts' : r.name)
      PAGES[r.name][1](r)
      fixArts(av)
      $$('.sg', av).forEach(sgPill)
      reveal(av); magnets(av)
      markBar()
    }
    if (first) go(); else vt(go)
  }
  addEventListener('hashchange', () => render(false))
  addEventListener('resize', () => { $$('.sg').forEach(sgPill); setRail(parse().name === 'edit' ? 'posts' : parse().name) })

  /* ---- the rail ----------------------------------------------------------------------------------------------------- */
  const rail = $('.rail')
  function setRail(name) {
    $$('.rail__nav a', rail).forEach((a) => { if (a.dataset.nav === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current') })
    const on = $('[aria-current]', rail), p = $('.rail__pill', rail)
    if (on) { p.style.setProperty('--py', on.offsetTop + 'px'); p.style.setProperty('--px', on.offsetLeft + 'px'); p.style.setProperty('--pw', on.offsetWidth + 'px') }
  }
  $('.rail__me > button').addEventListener('click', (e) => {
    const box = e.currentTarget.parentNode, old = $('.pop', box)
    if (old) { old.classList.add('out'); old.addEventListener('animationend', () => old.remove(), { once: true }); return }
    box.insertAdjacentHTML('beforeend', `<div class="pop" role="menu"><a href="index.html" role="menuitem">${icon('external')}查看前台</a><button type="button" role="menuitem">${icon('edit')}修改密码</button><button type="button" role="menuitem">${icon('logout')}退出</button></div>`)
  })
  addEventListener('pointerdown', (e) => {
    $$('.pop').forEach((p) => { if (!p.parentNode.contains(e.target)) { p.classList.add('out'); p.addEventListener('animationend', () => p.remove(), { once: true }) } })
  })

  /* ---- posts ------------------------------------------------------------------------------------------------------ */
  const ps = { tab: 'all', q: '', sel: new Set() }
  function pagePosts() {
    const n = (s) => s === 'all' ? posts.length : posts.filter((p) => p.status === s).length
    const tabs = [['all', '全部'], ['published', '已发布'], ['draft', '草稿'], ['scheduled', '定时'], ['unlisted', '已下架']].map(([v, l]) => [v, `${l}<small>${n(v)}</small>`])
    return `
      <div class="a-head" data-in><h1>文章</h1><span class="count">${posts.length} 篇</span><span class="sp"></span><a class="btn btn--primary" href="#/edit/new" data-magnet>${icon('plus')}写文章</a></div>
      <div class="p-tools" data-in><label class="searchbox">${icon('search')}<input type="search" placeholder="搜索标题" aria-label="搜索标题" value="${esc(ps.q)}"></label>${sgHTML('tab', tabs, ps.tab)}</div>
      <div class="p-list" id="plist">${rowsHTML(true)}</div>`
  }
  const shown = () => posts.filter((p) => (ps.tab === 'all' || p.status === ps.tab) && (!ps.q || p.title.toLowerCase().includes(ps.q.toLowerCase())))
  function rowHTML(p, enter) {
    const off = p.status === 'unlisted' || p.status === 'draft'
    return `<div class="p-row ${ps.sel.has(p.id) ? 'sel' : ''}" data-id="${p.id}" tabindex="0" ${enter ? 'data-in' : ''}>
      <span class="chk" role="checkbox" aria-checked="${ps.sel.has(p.id)}" aria-label="选择" data-chk></span>
      ${p.art ? `<span class="thumb art">${svgArt(p.art)}</span>` : `<span class="thumb">${icon('doc')}</span>`}
      <div><b>${p.pin ? icon('pin') : ''}<span>${esc(p.title)}</span></b><small>${md(p.date)} · ${p.mins} 分钟</small></div>
      ${chip(p)}
      <div class="p-acts"><button class="ibtn" type="button" data-act="edit" aria-label="编辑">${icon('edit')}</button><button class="ibtn" type="button" data-act="flip" aria-label="${off ? '上架' : '下架'}">${icon(off ? 'upload' : 'takedown')}</button></div>
    </div>`
  }
  const rowsHTML = (enter) => { const list = shown(); return list.length ? list.map((p) => rowHTML(p, enter)).join('') : '<div class="p-empty"><div class="kao" aria-hidden="true">(・・?)</div></div>' }
  function initPosts() {
    const list = $('#plist'), input = $('.searchbox input', av)
    const redraw = () => {
      const named = () => $$('.p-row', list).forEach((r) => { r.style.viewTransitionName = 'pr-' + r.dataset.id })
      named()
      const t = vt(() => { list.innerHTML = rowsHTML(false); named(); fixArts(list) })
      if (t) t.finished.finally(() => $$('.p-row', list).forEach((r) => { r.style.viewTransitionName = '' }))
    }
    listen(av, 'pick', (e) => { if (e.detail.name === 'tab') { ps.tab = e.detail.v; redraw() } })
    input.addEventListener('input', () => { ps.q = input.value.trim(); list.innerHTML = rowsHTML(false); fixArts(list) })
    list.addEventListener('click', (e) => {
      const row = e.target.closest('.p-row'); if (!row) return
      const p = posts.find((x) => x.id === row.dataset.id)
      if (e.target.closest('[data-chk]')) { if (ps.sel.has(p.id)) ps.sel.delete(p.id); else ps.sel.add(p.id); const c = $('.chk', row); c.setAttribute('aria-checked', String(ps.sel.has(p.id))); row.classList.toggle('sel', ps.sel.has(p.id)); dock(); return }
      const act = e.target.closest('[data-act]')
      if (act && act.dataset.act === 'flip') { setStatus([p], p.status === 'unlisted' || p.status === 'draft' ? 'published' : 'unlisted'); return }
      location.hash = '#/edit/' + p.id
    })
    list.addEventListener('keydown', (e) => { const row = e.target.closest('.p-row'); if (row && e.key === 'Enter') location.hash = '#/edit/' + row.dataset.id })
    dock()
  }
  function setStatus(list, s) {
    list.forEach((p) => { p.status = s })
    list.forEach((p) => { const row = $(`.p-row[data-id="${p.id}"]`); if (row) { const tmp = document.createElement('div'); tmp.innerHTML = rowHTML(p, false); row.replaceWith(tmp.firstElementChild); fixArts(); popIn($(`.p-row[data-id="${p.id}"] .st`)) } })
    $$('.sg[data-sg="tab"] button').forEach((b) => { const v = b.dataset.v; $('small', b).textContent = v === 'all' ? posts.length : posts.filter((p) => p.status === v).length })
    toast(`${s === 'unlisted' ? '已下架' : '已上架'} ${list.length} 篇`)
  }
  function dock() {
    let d = $('.dock')
    if (!ps.sel.size) { if (d) { d.classList.add('out'); d.addEventListener('animationend', () => d.remove(), { once: true }) } return }
    if (!d || d.classList.contains('out')) {
      if (d) d.remove()
      body.insertAdjacentHTML('beforeend', `<div class="dock" role="toolbar" aria-label="批量操作"><b></b><button class="btn" type="button" data-dock="on">${icon('upload')}上架</button><button class="btn" type="button" data-dock="off">${icon('takedown')}下架</button><button class="ibtn" type="button" data-dock="x" aria-label="取消选择">${icon('x')}</button></div>`)
      d = $('.dock')
      d.addEventListener('click', (e) => {
        const b = e.target.closest('[data-dock]'); if (!b) return
        const sel = posts.filter((p) => ps.sel.has(p.id))
        if (b.dataset.dock !== 'x') setStatus(sel, b.dataset.dock === 'on' ? 'published' : 'unlisted')
        ps.sel.clear(); $$('.p-row.sel').forEach((r) => { r.classList.remove('sel'); $('.chk', r).setAttribute('aria-checked', 'false') }); dock()
      })
    }
    const b = $('b', d)
    b.textContent = `已选 ${ps.sel.size} 篇`
    b.animate([{ transform: 'scale(.85)' }, { transform: 'none' }], { duration: 500, easing: css('--spring-bouncy') })
  }

  /* ---- the editor ------------------------------------------------------------------------------------------------ */
  const TYPES = [['p', '正文', 'para'], ['h2', '标题', 'heading'], ['ul', '列表', 'list'], ['todo', '待办', 'todo'], ['quote', '引用', 'quote'], ['callout', '提示框', 'bulb'], ['code', '代码块', 'code'], ['img', '图片', 'image'], ['gallery', '图片组', 'gallery'], ['table', '表格', 'table'], ['fold', '折叠块', 'fold'], ['divider', '分隔线', 'divider'], ['video', '视频链接', 'video']]
  const GUT = `<div class="gut"><button type="button" class="add" aria-label="插入块">${icon('plus')}</button><button type="button" class="grip" aria-label="拖动排序">${icon('grip')}</button></div>`
  let artPick = 1
  function inner(t, html = '') {
    switch (t) {
      case 'h2': return `<h2 contenteditable="true">${html}</h2>`
      case 'ul': return `<ul contenteditable="true"><li>${html}</li></ul>`
      case 'todo': return `<ul class="todo" contenteditable="true"><li>${html}</li></ul>`
      case 'quote': return `<blockquote contenteditable="true">${html}</blockquote>`
      case 'callout': return `<div class="callout">${icon('bulb')}<div contenteditable="true">${html}</div></div>`
      case 'code': return `<div class="code"><pre contenteditable="true" spellcheck="false">${html}</pre></div>`
      case 'img': return `<figure class="fig"><div class="art">${svgArt(html || (artPick = artPick % 8 + 1))}</div><figcaption contenteditable="true" data-ph="图注"></figcaption></figure>`
      case 'gallery': return `<div class="gal"><div class="art">${svgArt(2)}</div><div class="art">${svgArt(5)}</div><div class="art">${svgArt(7)}</div></div>`
      case 'table': return '<div class="tbl" contenteditable="true"><table><tr><th>水温</th><th>研磨</th></tr><tr><td>92°C</td><td>中细</td></tr></table></div>'
      case 'fold': return `<details class="fold" open><summary contenteditable="true">折叠块</summary><p contenteditable="true">${html}</p></details>`
      case 'divider': return '<div class="divider" aria-hidden="true"></div>'
      case 'video': return `<div class="video">${icon('video')}<span contenteditable="true" data-ph="视频链接"></span></div>`
      default: return `<p contenteditable="true"${html ? '' : ' data-ph="正文"'}>${html}</p>`
    }
  }
  const blk = (t, html, isNew) => `<div class="eb ${t}${isNew ? ' new' : ''}" data-t="${t}">${GUT}${inner(t, html)}</div>`
  const DOC = [
    ['p', '按钮被按下的那一瞬间，如果它只是换了个颜色，手指会觉得有点空，像按在一块玻璃上，不知道它到底听见了没有。'],
    ['p', '这周给 BLOG 的按钮加了一点弹性：按下去会扁一点，松手会弹一下。改动只有十几行，整个页面却一下子活了。'],
    ['h2', '先让它被压扁'],
    ['p', '压扁不是缩小。横向缩得少一点，纵向缩得多一点，看起来就像真的被手指按住了。'],
    ['code', '.btn:active {\n  transform: scale(.93, .88);\n  transition-duration: 120ms;\n}'],
    ['callout', '按下要快，<code>120ms</code> 就够；回弹要慢，留给弹簧去做。'],
    ['h2', '再让它弹回来'],
    ['p', '回弹用的是一条弹簧曲线：先冲过头一点，再晃两下停住。'],
    ['img', 9],
    ['quote', '好的动效像一句“嗯，收到”，说完就安静下来。'],
  ]
  const es = { device: 'desktop' }
  function pageEdit(r) {
    const p = posts.find((x) => x.id === r.id) || { id: 'new', title: '', status: 'draft', art: 0, date: '2026-11-14', mins: 0, excerpt: '' }
    const doc = p.id === 'new' ? [['p', '']] : p.id === 'spring' ? DOC : [['p', esc(p.excerpt)], ['p', '']]
    const cover = p.art ? `<div class="e-cover"><div class="art">${svgArt(p.art)}</div><span class="focus-dot"></span><div class="e-cover__tools"><button class="ibtn" type="button" data-act="swap" aria-label="更换封面">${icon('replay')}</button><button class="ibtn" type="button" data-act="focus" aria-label="焦点">${icon('focus')}</button><button class="ibtn" type="button" data-act="nocover" aria-label="移除封面">${icon('x')}</button></div></div>` : `<button class="add-cover" type="button" data-act="addcover">${icon('image')}添加封面</button>`
    const slug = p.id === 'new' ? '' : p.id
    return `
      <div class="e ${es.device === 'phone' ? 'phone' : ''}" id="ed">
        <div class="e-main">
          <div class="e-top">
            <a class="ibtn" href="#/posts" aria-label="返回文章">${icon('back')}</a>
            ${chip(p)}
            <span class="save" id="save"><i></i><span>已保存</span></span>
            <span class="sp"></span>
            ${sgHTML('device', [['desktop', '', 'desktop', '电脑'], ['phone', '', 'phone', '手机']], es.device)}
            <button class="ibtn" type="button" data-act="history" aria-label="历史">${icon('history')}</button>
            <button class="ibtn" type="button" data-act="side" aria-label="设置面板" aria-pressed="true">${icon('layout')}</button>
            <button class="btn btn--primary" type="button" data-act="publish" data-magnet>${p.status === 'published' ? '更新' : '发布'}</button>
          </div>
          <div class="e-canvas"><div class="paper">
            <div class="cover-slot">${cover}</div>
            <h1 class="e-title" contenteditable="true" data-ph="标题">${esc(p.title)}</h1>
            <div class="prose" id="blocks">${doc.map(([t, h]) => blk(t, h)).join('')}</div>
          </div></div>
        </div>
        <aside class="e-side" aria-label="文章设置"><div class="e-side__in">
          ${sgHTML('pane', [['set', '设置'], ['seo', 'SEO'], ['his', '历史']], 'set')}
          <div class="tabpane on fs" data-pane="set">
            <div class="f"><label for="f-slug">链接名</label><div class="pre"><span>/post/</span><input class="fld" id="f-slug" value="${slug}"></div></div>
            <div class="f"><label for="f-exc">摘要 <small data-count="f-exc" data-max="120"></small></label><textarea class="fld" id="f-exc" rows="3">${esc(p.excerpt)}</textarea></div>
            <div class="f"><label for="f-time">发布时间</label><input class="fld" id="f-time" type="datetime-local" value="${p.date}T09:00"></div>
            <div class="row2"><span>置顶</span>${sw('pin', !!p.pin, '置顶')}</div>
            <button class="danger-link" type="button" data-act="unlist">${icon(p.status === 'unlisted' ? 'upload' : 'takedown')}${p.status === 'unlisted' ? '上架' : '下架'}</button>
          </div>
          <div class="tabpane fs" data-pane="seo">
            <div class="f"><label for="f-st">标题 <small data-count="f-st" data-max="60"></small></label><input class="fld" id="f-st" value="${esc(p.title)}"><div class="meter" data-meter="f-st" data-lo="10" data-hi="60"><i></i></div></div>
            <div class="f"><label for="f-sd">描述 <small data-count="f-sd" data-max="160"></small></label><textarea class="fld" id="f-sd" rows="3">${esc(p.excerpt)}</textarea><div class="meter" data-meter="f-sd" data-lo="50" data-hi="160"><i></i></div></div>
            <div class="f"><span class="lb">搜索结果</span><div class="gpreview"><span class="u">blog.saubaka.com › post › ${slug || 'new'}</span><b id="g-t"></b><p id="g-d"></p></div></div>
            <div class="f"><span class="lb">分享图</span><div class="og"><span>saubaka</span><b id="og-t"></b></div></div>
            <div class="row2"><span>禁止收录</span>${sw('noindex', false, '禁止收录')}</div>
          </div>
          <div class="tabpane" data-pane="his"><div class="hist">
            <div class="cur"><span><b>当前</b><small>刚刚 · 自动保存</small></span><span></span></div>
            <div><span><b>手动保存</b><small>今天 14:20</small></span><button type="button" data-restore="今天 14:20">恢复</button></div>
            <div><span><b>发布</b><small>11.03 09:00</small></span><button type="button" data-restore="11.03 09:00">恢复</button></div>
            <div><span><b>手动保存</b><small>11.02 22:41</small></span><button type="button" data-restore="11.02 22:41">恢复</button></div>
          </div></div>
        </div></aside>
        <div class="sheet-scrim"></div>
      </div>
      <div class="e-foot"><span id="wc"></span><span>·</span><span id="rt"></span></div>`
  }

  function initEdit(r) {
    const ed = $('#ed'), blocks = $('#blocks'), paper = $('.paper', ed), save = $('#save'), title = $('.e-title', ed)
    const p = posts.find((x) => x.id === r.id)
    let saveT = 0
    const count = () => {
      const n = (title.textContent + blocks.textContent).replace(/\s/g, '').length
      $('#wc').textContent = `${n.toLocaleString()} 字`; $('#rt').textContent = `约 ${Math.max(1, Math.round(n / 300))} 分钟`
    }
    const dirty = () => {
      save.classList.add('ing'); $('span', save).textContent = '保存中'
      clearTimeout(saveT); saveT = setTimeout(() => { save.classList.remove('ing'); $('span', save).textContent = '已保存'; popIn($('i', save)) }, 900)
      count()
    }
    cleanups.push(() => clearTimeout(saveT))
    count()
    const seo = () => {
      $$('[data-count]', ed).forEach((s) => { const n = $('#' + s.dataset.count).value.length; s.textContent = `${n} / ${s.dataset.max}`; s.classList.toggle('over', n > Number(s.dataset.max)) })
      $$('[data-meter]', ed).forEach((m) => { const n = $('#' + m.dataset.meter).value.length, lo = +m.dataset.lo, hi = +m.dataset.hi; m.style.setProperty('--w', Math.min(100, n / hi * 100) + '%'); m.classList.toggle('short', n < lo); m.classList.toggle('long', n > hi) })
      $('#g-t').textContent = ($('#f-st').value || '标题') + ' · saubaka'; $('#g-d').textContent = $('#f-sd').value; $('#og-t').textContent = $('#f-st').value || title.textContent
    }
    seo()
    ed.addEventListener('input', (e) => { if (e.target.closest('.e-side')) seo(); else { dirty(); if (e.target === title && !$('#f-st').dataset.touched) { $('#f-st').value = title.textContent; seo() } } })
    $('#f-st').addEventListener('input', (e) => { e.target.dataset.touched = '1' })
    ed.addEventListener('pick', (e) => {
      const { name, v } = e.detail
      if (name === 'device') { es.device = v; vt(() => ed.classList.toggle('phone', v === 'phone')) }
      if (name === 'pane') { $$('.tabpane', ed).forEach((x) => x.classList.toggle('on', x.dataset.pane === v)); $$('.tabpane.on .sg').forEach(sgPill) }
      if (name === 'pin' && p) { p.pin = v; toast(v ? '已置顶' : '已取消置顶') }
      if (name === 'noindex') toast(v ? '这篇不会被收录' : '这篇会被收录')
    })
    const side = (open) => {
      const phone = matchMedia('(max-width: 860px)').matches
      if (phone) ed.classList.toggle('sheet', open); else ed.classList.toggle('closed', !open)
      $('[data-act="side"]', ed).setAttribute('aria-pressed', String(open))
    }
    if (matchMedia('(max-width: 860px)').matches) { ed.classList.add('closed'); $('[data-act="side"]', ed).setAttribute('aria-pressed', 'false') }
    $('.sheet-scrim', ed).addEventListener('click', () => side(false))
    ed.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]')
      if (a) {
        const act = a.dataset.act
        if (act === 'side') side(a.getAttribute('aria-pressed') !== 'true')
        if (act === 'history') { side(true); $('.sg[data-sg="pane"] [data-v="his"]', ed).click() }
        if (act === 'publish') {
          burst(a)
          if (p && p.status !== 'published') { p.status = 'published'; const c = $('.e-top .st', ed); c.outerHTML = chip(p); popIn($('.e-top .st', ed)) }
          a.textContent = '更新'; toast(p ? '已更新' : '已发布')
        }
        if (act === 'unlist' && p) {
          p.status = p.status === 'unlisted' ? 'published' : 'unlisted'
          $('.e-top .st', ed).outerHTML = chip(p); popIn($('.e-top .st', ed))
          a.innerHTML = `${icon(p.status === 'unlisted' ? 'upload' : 'takedown')}${p.status === 'unlisted' ? '上架' : '下架'}`
          toast(p.status === 'unlisted' ? '已下架' : '已上架')
        }
        if (act === 'swap') { const art = $('.e-cover .art', ed); artPick = artPick % 8 + 1; art.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.98)' }], { duration: 160 }).finished.then(() => { art.innerHTML = svgArt(artPick); art.animate([{ opacity: 0, transform: 'scale(1.03)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: ease }) }); dirty() }
        if (act === 'focus') { const c = $('.e-cover', ed); c.classList.toggle('focusing'); a.setAttribute('aria-pressed', String(c.classList.contains('focusing'))) }
        if (act === 'nocover') vt(() => { $('.cover-slot', ed).innerHTML = `<button class="add-cover" type="button" data-act="addcover">${icon('image')}添加封面</button>` })
        if (act === 'addcover') vt(() => { artPick = artPick % 8 + 1; $('.cover-slot', ed).innerHTML = `<div class="e-cover"><div class="art">${svgArt(artPick)}</div><span class="focus-dot"></span><div class="e-cover__tools"><button class="ibtn" type="button" data-act="swap" aria-label="更换封面">${icon('replay')}</button><button class="ibtn" type="button" data-act="focus" aria-label="焦点">${icon('focus')}</button><button class="ibtn" type="button" data-act="nocover" aria-label="移除封面">${icon('x')}</button></div></div>` })
      }
      const cov = e.target.closest('.e-cover.focusing .art')
      if (cov) { const b = cov.getBoundingClientRect(), c = cov.parentNode; c.style.setProperty('--fx', ((e.clientX - b.left) / b.width * 100).toFixed(1) + '%'); c.style.setProperty('--fy', ((e.clientY - b.top) / b.height * 100).toFixed(1) + '%') }
      const rs = e.target.closest('[data-restore]')
      if (rs) toast(`已恢复到 ${rs.dataset.restore} 的版本`)
      const add = e.target.closest('.gut .add')
      if (add) openSlash(add.closest('.eb'), add, 'after')
    })
    blocks.addEventListener('pointerdown', (e) => { const g = e.target.closest('.gut .grip'); if (g) dragSort(g.closest('.eb'), e, '.eb', dirty) })

    /* typing: Enter makes a new paragraph, Backspace in an empty one removes it, "/" opens the block menu */
    blocks.addEventListener('keydown', (e) => {
      if (slash && ['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(e.key)) { e.preventDefault(); slashKey(e.key); return }
      const b = e.target.closest('.eb'); if (!b) return
      const t = b.dataset.t
      if (e.key === 'Enter' && !e.shiftKey && ['p', 'h2', 'quote', 'callout'].includes(t)) {
        e.preventDefault(); b.insertAdjacentHTML('afterend', blk('p', '', true)); const n = b.nextElementSibling; $('[contenteditable]', n).focus(); dirty()
      }
      if (e.key === 'Backspace' && t === 'p' && !e.target.textContent && $$('.eb', blocks).length > 1) {
        e.preventDefault(); const prev = b.previousElementSibling; b.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.96)' }], { duration: 140 }).finished.then(() => { b.remove(); if (prev) { const ce = $$('[contenteditable="true"]', prev).pop(); if (ce) { ce.focus(); placeEnd(ce) } } dirty() })
      }
    })
    blocks.addEventListener('input', (e) => {
      const b = e.target.closest('.eb')
      if (!b || b.dataset.t !== 'p') { closeSlash(); return }
      const txt = e.target.textContent
      if (txt.startsWith('/')) openSlash(b, null, 'replace', txt.slice(1)); else closeSlash()
    })
    listen(document, 'selectionchange', () => fmtBar(paper))
    listen(window, 'scroll', () => { placeSlash(); fmtBar(paper) }, { passive: true })
    $('.e-canvas', ed).addEventListener('pointerdown', (e) => { if (slash && !slash.contains(e.target) && !e.target.closest('.gut .add')) closeSlash() })
  }
  const placeEnd = (el) => { const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r) }

  let slash = null, slashCtx = null, slashOn = 0
  function openSlash(b, anchor, mode, q = '') {
    const list = TYPES.filter(([, n]) => !q || n.includes(q))
    if (!list.length) { closeSlash(); return }
    if (!slash) { slash = document.createElement('div'); slash.className = 'slash'; slash.setAttribute('role', 'listbox'); body.appendChild(slash); slash.addEventListener('pointerdown', (e) => e.preventDefault()); slash.addEventListener('click', (e) => { const it = e.target.closest('[data-type]'); if (it) applySlash(it.dataset.type) }) }
    slashCtx = { b, mode }; slashOn = 0
    slash.innerHTML = list.map(([t, n, ic], i) => `<button type="button" role="option" data-type="${t}" class="${i === 0 ? 'on' : ''}"><span>${icon(ic)}</span>${n}</button>`).join('')
    slashCtx.anchor = anchor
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
    if (k === 'Enter') { applySlash(items[slashOn].dataset.type); return }
    slashOn = (slashOn + (k === 'ArrowDown' ? 1 : -1) + items.length) % items.length
    items.forEach((x, i) => x.classList.toggle('on', i === slashOn)); items[slashOn].scrollIntoView({ block: 'nearest' })
  }
  function applySlash(t) {
    const { b, mode } = slashCtx
    closeSlash()
    const html = blk(t, t === 'img' ? '' : '', true)
    if (mode === 'replace') b.outerHTML = html; else b.insertAdjacentHTML('afterend', html)
    fixArts($('#blocks'))
    const nb = mode === 'replace' ? $$('.eb.new', $('#blocks')).pop() : b.nextElementSibling
    if (t === 'divider' || t === 'img' || t === 'gallery') { nb.insertAdjacentHTML('afterend', blk('p', '', true)); const ce = $('[contenteditable]', nb.nextElementSibling); ce.focus() } else { const ce = $('[contenteditable="true"]', nb); if (ce) ce.focus() }
    $('#ed').dispatchEvent(new Event('input', { bubbles: true }))
  }
  function closeSlash() { if (!slash) return; const s = slash; slash = null; s.classList.add('out'); s.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.94)' }], { duration: 140 }).finished.then(() => s.remove()) }

  let fmt = null
  function fmtBar(paper) {
    const s = getSelection()
    const inside = s.rangeCount && !s.isCollapsed && paper.contains(s.anchorNode) && s.anchorNode.parentElement.closest('[contenteditable="true"]')
    if (!inside) { if (fmt) { const f = fmt; fmt = null; f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120 }).finished.then(() => f.remove()) } return }
    const r = s.getRangeAt(0).getBoundingClientRect()
    if (!fmt) {
      fmt = document.createElement('div'); fmt.className = 'fmt'; fmt.setAttribute('role', 'toolbar'); fmt.setAttribute('aria-label', '格式')
      fmt.innerHTML = [['bold', 'bold', '粗体'], ['italic', 'italic', '斜体'], ['underline', 'underline', '下划线'], ['strikeThrough', 'strike', '删除线'], ['sep'], ['code', 'code', '行内代码'], ['link', 'link', '链接'], ['mark', 'marker', '高亮']].map(([c, ic, l]) => c === 'sep' ? '<span class="sep"></span>' : `<button type="button" data-cmd="${c}" aria-label="${l}">${icon(ic)}</button>`).join('')
      fmt.addEventListener('pointerdown', (e) => e.preventDefault())
      fmt.addEventListener('click', (e) => {
        const b = e.target.closest('[data-cmd]'); if (!b) return
        const c = b.dataset.cmd, text = getSelection().toString()
        if (c === 'code') document.execCommand('insertHTML', false, `<code>${esc(text)}</code>`)
        else if (c === 'mark') document.execCommand('insertHTML', false, `<mark>${esc(text)}</mark>`)
        else if (c === 'link') document.execCommand('createLink', false, '#')
        else document.execCommand(c)
        b.animate([{ transform: 'scale(.8)' }, { transform: 'none' }], { duration: 420, easing: css('--spring-bouncy') })
      })
      body.appendChild(fmt)
    }
    const w = fmt.offsetWidth || 300
    fmt.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'
    fmt.style.top = Math.max(8, r.top - 54) + 'px'
  }

  /* ---- home editor ---------------------------------------------------------------------------------------------------- */
  const BTYPES = { hero: ['封面区', 'home'], pin: ['置顶文章', 'pin'], latest: ['最新文章', 'list'], text: ['文字', 'text'], quote: ['大字引言', 'quote'], divider: ['分隔线', 'divider'], gap: ['间距', 'minus'] }
  let HOME = {
    name: 'saubaka', tagline: '写代码，也写日常。', bg: 'glow', align: 'center', enter: 'pop', pin: 'spring',
    blocks: [
      { key: 'hero', type: 'hero', on: true }, { key: 'pin', type: 'pin', on: true }, { key: 'latest', type: 'latest', on: true, count: 5, style: 'rows' },
      { key: 'text', type: 'text', on: false, text: '喜欢圆的东西、汽水和下雨天。' },
    ],
  }
  const hs = { sel: 'hero', device: 'desktop', undo: [], redo: [], dirty: false, n: 0 }
  function pageHome() {
    return `
      <div class="a-head" data-in><h1>首页</h1><span class="st st--scheduled" id="dirty" hidden>未发布</span><span class="sp"></span>
        <button class="ibtn" type="button" data-act="undo" aria-label="撤销" disabled>${icon('undo')}</button><button class="ibtn" type="button" data-act="redo" aria-label="重做" disabled>${icon('redo')}</button>
        ${sgHTML('device', [['desktop', '', 'desktop', '电脑'], ['phone', '', 'phone', '手机']], hs.device)}
        <button class="btn btn--primary" type="button" data-act="publish" data-magnet>发布</button></div>
      <div class="h">
        <div class="h-blocks" id="hb" data-in>${blockRows()}<div class="h-add"><button class="btn" type="button" data-act="add">${icon('plus')}添加块</button></div></div>
        <div class="stagewrap" id="stage" data-in><div class="frame" id="frame"><iframe src="index.html?embed#/" title="首页预览" tabindex="-1"></iframe></div></div>
        <div class="h-insp" id="insp" data-in>${inspHTML()}</div>
      </div>`
  }
  const blockRows = () => HOME.blocks.map((b) => `<div class="h-b ${b.key === hs.sel ? 'on' : ''} ${b.on ? '' : 'off'}" data-key="${b.key}" tabindex="0"><span class="grip" aria-label="拖动排序">${icon('grip')}</span><span class="ic">${icon(BTYPES[b.type][1])}</span><b>${BTYPES[b.type][0]}</b><button class="ibtn" type="button" data-act="eye" aria-label="${b.on ? '隐藏' : '显示'}">${icon(b.on ? 'eye' : 'eyeoff')}</button></div>`).join('')
  function inspHTML() {
    const b = HOME.blocks.find((x) => x.key === hs.sel) || HOME.blocks[0]
    const head = `<h2><span class="ic">${icon(BTYPES[b.type][1])}</span>${BTYPES[b.type][0]}</h2>`
    const mobile = `<div class="row2"><span>手机上显示</span>${sw('m', b.m !== false, '手机上显示')}</div>`
    const remove = ['text', 'quote', 'divider', 'gap'].includes(b.type) && b.key !== 'text' ? `<button class="danger-link" type="button" data-act="remove">${icon('x')}移除</button>` : ''
    let f = ''
    if (b.type === 'hero') f = `
      <div class="f"><label for="h-name">站名</label><input class="fld" id="h-name" data-k="name" value="${esc(HOME.name)}"></div>
      <div class="f"><label for="h-tag">一句话</label><input class="fld" id="h-tag" data-k="tagline" value="${esc(HOME.tagline)}"></div>
      <div class="f"><span class="lb">背景</span>${sgHTML('bg', [['glow', '光晕'], ['plain', '纯色'], ['image', '图片']], HOME.bg)}</div>
      <div class="f"><span class="lb">对齐</span>${sgHTML('align', [['center', '', 'alignC', '居中'], ['left', '', 'alignL', '靠左']], HOME.align)}</div>
      <div class="f"><span class="lb">站名入场</span><div class="chips pick">${[['pop', '弹跳'], ['rise', '上浮'], ['blur', '模糊'], ['none', '无']].map(([v, l]) => `<button type="button" class="chip" data-enter="${v}" aria-pressed="${HOME.enter === v}">${l}</button>`).join('')}</div></div>`
    if (b.type === 'pin') f = `<div class="f"><span class="lb">文章</span><div class="pin-pick">${posts.filter((p) => p.status === 'published').map((p) => `<button type="button" data-pin="${p.id}" aria-pressed="${HOME.pin === p.id}">${p.art ? `<span class="thumb art">${svgArt(p.art)}</span>` : `<span class="thumb">${icon('doc')}</span>`}${esc(p.title)}</button>`).join('')}</div></div>`
    if (b.type === 'latest') f = `<div class="row2"><span>数量</span>${step('count', b.count)}</div><div class="f"><span class="lb">样式</span>${sgHTML('style', [['rows', '列表'], ['grid', '网格']], b.style)}</div>`
    if (b.type === 'text' || b.type === 'quote') f = `<div class="f"><label for="h-text">内容</label><textarea class="fld" id="h-text" data-bk="text" rows="4">${esc(b.text || '')}</textarea></div>`
    if (b.type === 'divider') f = `<div class="f"><span class="lb">样式</span>${sgHTML('dstyle', [['dots', '点点'], ['wave', '波浪'], ['line', '直线']], b.style || 'dots')}</div>`
    if (b.type === 'gap') f = `<div class="f"><span class="lb">高度</span>${sgHTML('size', [['s', '小'], ['m', '中'], ['l', '大']], b.size || 'm')}</div>`
    return head + f + mobile + remove
  }
  function initHome() {
    const frame = $('#frame'), iframe = $('iframe', frame), stage = $('#stage'), hb = $('#hb'), insp = $('#insp')
    const send = (part, focus) => { try { iframe.contentWindow.postMessage({ type: 'home', home: HOME, part, focus }, '*') } catch (e) { /* sample */ } }
    listen(window, 'message', (e) => { if (e.data && e.data.type === 'preview-ready') send() })
    const fit = () => {
      const W = stage.clientWidth - 36, H = Math.max(520, innerHeight - 190)
      if (hs.device === 'phone') { const s = Math.min(1, (H - 20) / 844); frame.classList.add('phone'); frame.style.setProperty('--fw', 390 * s + 'px'); frame.style.setProperty('--fh', 844 * s + 'px'); frame.style.setProperty('--iw', '390px'); frame.style.setProperty('--ih', '844px'); frame.style.setProperty('--s', s) }
      else { const s = W / 1280; frame.classList.remove('phone'); frame.style.setProperty('--fw', W + 'px'); frame.style.setProperty('--fh', Math.min(H, 1000 * s) + 'px'); frame.style.setProperty('--iw', '1280px'); frame.style.setProperty('--ih', Math.min(H, 1000 * s) / s + 'px'); frame.style.setProperty('--s', s) }
    }
    fit(); listen(window, 'resize', fit)
    const snap = () => JSON.stringify(HOME)
    const markDirty = () => { hs.dirty = true; const d = $('#dirty'); if (d.hidden) { d.hidden = false; popIn(d) } $('[data-act="undo"]', av).disabled = !hs.undo.length; $('[data-act="redo"]', av).disabled = !hs.redo.length }
    const commit = (part, focus) => { markDirty(); send(part, focus) }
    const before = () => { hs.undo.push(snap()); if (hs.undo.length > 50) hs.undo.shift(); hs.redo = [] }
    const redrawList = () => { hb.querySelectorAll('.h-b').forEach((x) => x.remove()); hb.insertAdjacentHTML('afterbegin', blockRows()) }
    const redrawInsp = () => { insp.innerHTML = inspHTML(); fixArts(insp); $$('.sg', insp).forEach(sgPill); insp.animate([{ opacity: .4, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: ease }) }
    const select = (key) => { if (hs.sel === key) return; hs.sel = key; $$('.h-b', hb).forEach((x) => x.classList.toggle('on', x.dataset.key === key)); redrawInsp(); send('focus', key) }
    hb.addEventListener('pointerdown', (e) => { const g = e.target.closest('.grip'); if (g) { before(); dragSort(g.closest('.h-b'), e, '.h-b', (a, b2) => { const [m] = HOME.blocks.splice(a, 1); HOME.blocks.splice(b2, 0, m); commit() }) } })
    hb.addEventListener('click', (e) => {
      const row = e.target.closest('.h-b')
      if (row && e.target.closest('[data-act="eye"]')) { before(); const b = HOME.blocks.find((x) => x.key === row.dataset.key); b.on = !b.on; row.classList.toggle('off', !b.on); const btn = e.target.closest('.ibtn'); btn.innerHTML = icon(b.on ? 'eye' : 'eyeoff'); btn.setAttribute('aria-label', b.on ? '隐藏' : '显示'); popIn(btn); commit('layout', b.on ? b.key : null); return }
      if (row && !e.target.closest('.grip')) { select(row.dataset.key); return }
      const add = e.target.closest('[data-act="add"]')
      if (add) {
        const box = add.parentNode, old = $('.pop', box)
        if (old) { old.remove(); return }
        box.insertAdjacentHTML('beforeend', `<div class="pop" role="menu">${['text', 'quote', 'divider', 'gap'].map((t) => `<button type="button" role="menuitem" data-add="${t}">${icon(BTYPES[t][1])}${BTYPES[t][0]}</button>`).join('')}</div>`)
      }
      const it = e.target.closest('[data-add]')
      if (it) {
        before(); const t = it.dataset.add, key = t + '-' + ++hs.n
        HOME.blocks.push({ key, type: t, on: true, text: t === 'quote' ? '慢慢写，写给自己看。' : t === 'text' ? '' : undefined })
        it.parentNode.remove(); redrawList(); hs.sel = ''; select(key); popIn($(`.h-b[data-key="${key}"]`, hb)); commit('layout', key)
      }
    })
    insp.addEventListener('focusin', (e) => { if (e.target.matches('.fld')) before() })
    insp.addEventListener('input', (e) => {
      const el = e.target
      if (el.dataset.k) { HOME[el.dataset.k] = el.value; commit('text') }
      if (el.dataset.bk) { HOME.blocks.find((x) => x.key === hs.sel)[el.dataset.bk] = el.value; commit('layout', hs.sel) }
    })
    insp.addEventListener('click', (e) => {
      const en = e.target.closest('[data-enter]')
      if (en) { before(); HOME.enter = en.dataset.enter; $$('[data-enter]', insp).forEach((x) => x.setAttribute('aria-pressed', String(x === en))); commit('layout', 'hero') }
      const pn = e.target.closest('[data-pin]')
      if (pn) { before(); HOME.pin = pn.dataset.pin; $$('[data-pin]', insp).forEach((x) => x.setAttribute('aria-pressed', String(x === pn))); commit('layout', 'pin') }
      if (e.target.closest('[data-act="remove"]')) { before(); HOME.blocks = HOME.blocks.filter((x) => x.key !== hs.sel); hs.sel = 'hero'; redrawList(); redrawInsp(); commit('layout') }
    })
    listen(av, 'pick', (e) => {
      const { name, v } = e.detail
      if (name === 'device') { hs.device = v; fit(); return }
      const b = HOME.blocks.find((x) => x.key === hs.sel)
      before()
      if (name === 'bg' || name === 'align') HOME[name] = v
      if (name === 'count') b.count = v
      if (name === 'style') b.style = v
      if (name === 'dstyle') b.style = v
      if (name === 'size') b.size = v
      if (name === 'm') b.m = v
      commit('layout', hs.sel)
    })
    const restore = (from, to) => { if (!from.length) return; to.push(snap()); HOME = JSON.parse(from.pop()); if (!HOME.blocks.some((x) => x.key === hs.sel)) hs.sel = 'hero'; redrawList(); redrawInsp(); commit() }
    listen(av, 'click', (e) => {
      const a = e.target.closest('.a-head [data-act]'); if (!a) return
      if (a.dataset.act === 'undo') restore(hs.undo, hs.redo)
      if (a.dataset.act === 'redo') restore(hs.redo, hs.undo)
      if (a.dataset.act === 'publish') { burst(a); toast('首页已发布'); hs.dirty = false; const d = $('#dirty'); d.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.8)' }], { duration: 200 }).finished.then(() => { d.hidden = true }) }
    })
  }

  /* ---- pages, SEO, about ------------------------------------------------------------------------------------------- */
  const acc = (id, ic, t, sum, inner, open) => `<div class="acc2 ${open ? 'open' : ''}" data-in data-acc="${id}"><button type="button" aria-expanded="${!!open}"><span class="ic">${icon(ic)}</span><b>${t}</b><small>${sum}</small>${icon('down')}</button><div class="acc2__p"><div><div class="acc2__in">${inner}</div></div></div></div>`
  const field = (id, label, value, type = 'input', rows = 3) => `<div class="f"><label for="${id}">${label}</label>${type === 'input' ? `<input class="fld" id="${id}" value="${esc(value)}">` : `<textarea class="fld ${type === 'code' ? 'code' : ''}" id="${id}" rows="${rows}">${esc(value)}</textarea>`}</div>`
  const SWATCH = ['#8CC2EE', '#A8D2F3', '#7FB5E6', '#F0A0BA', '#F6B3C8']
  function pagePages() {
    return `
      <div class="a-head" data-in><h1>页面</h1></div>
      <h2 class="sec-t" data-in>固定页</h2>
      <div class="cards">
        ${acc('blog', 'layout', '博客页', '每次 8 篇 · 列表', `${field('pg-bt', '标题', '博客')}<div class="row2"><span>每次加载</span>${step('per', 8)}</div><div class="row2"><span>默认视图</span>${sgHTML('view', [['list', '列表'], ['grid', '网格']], 'list')}</div><div class="row2"><span>按年份分组</span>${sw('year', true, '按年份分组')}</div>`, true)}
        ${acc('search', 'search', '搜索页', '4 个推荐词', `<div class="f"><span class="lb">推荐词</span><div class="edit-chips">${['汽水', '弹性', '日落', 'SQLite'].map((w, i) => `<span class="chip k${i % 3}">${w}<button type="button" aria-label="移除 ${w}">${icon('x')}</button></span>`).join('')}<input aria-label="添加推荐词" placeholder="＋"></div></div>${field('pg-sk', '搜不到时的颜文字', '(・・?)')}`)}
        ${acc('lost', 'info', '404', '(｡•́︿•̀｡)', `${field('pg-lk', '颜文字', '(｡•́︿•̀｡)')}${field('pg-lt', '那句话', '这一页走丢了')}`)}
      </div>
      <h2 class="sec-t" data-in>全站</h2>
      <div class="cards">
        ${acc('nav', 'list', '导航', '首页 · 博客 · 搜索', `<div class="nav-items">${['首页', '博客', '搜索'].map((n) => `<div><span class="grip">${icon('grip')}</span><b>${n}</b>${sw('nav-' + n, true, '显示 ' + n)}</div>`).join('')}</div>`)}
        ${acc('foot', 'minus', '页脚', '© 2026 saubaka', field('pg-ft', '文字', '© 2026 saubaka'))}
        ${acc('theme', 'spark', '主题', '浅蓝浅粉 · 标准动效', `<div class="f"><span class="lb">主色</span><div class="swatches">${SWATCH.map((c, i) => `<button type="button" style="--c:${c}" data-swatch="${c}" aria-pressed="${i === 0}" aria-label="主色 ${c}"></button>`).join('')}</div></div><div class="row2"><span>正文字体</span>${sgHTML('font', [['sans', '黑体'], ['kai', '文楷']], 'sans')}</div><div class="row2"><span>动效强度</span>${sgHTML('motion', [['full', '标准'], ['lite', '轻'], ['off', '关']], 'full')}</div>`)}
      </div>`
  }
  function pageSeo() {
    const pub = posts.filter((p) => p.status === 'published')
    const meter = (n, lo, hi) => `<div class="meter ${n < lo ? 'short' : n > hi ? 'long' : ''}" style="--w:${Math.min(100, n / hi * 100)}%"><i></i></div>`
    return `
      <div class="a-head" data-in><h1>SEO</h1></div>
      <h2 class="sec-t" data-in>全站</h2>
      <div class="two" data-in>
        <div class="fs">${field('seo-tpl', '标题模板', '{标题} · saubaka')}${field('seo-desc', '默认描述', '写代码，也写日常。saubaka 的 BLOG。', 'area')}
          <div class="f"><span class="lb">验证</span><div class="fs"><div class="pre"><span>Google</span><input class="fld" aria-label="Google 验证" value=""></div><div class="pre"><span>Bing</span><input class="fld" aria-label="Bing 验证" value=""></div><div class="pre"><span>百度</span><input class="fld" aria-label="百度验证" value=""></div></div></div></div>
        <div class="fs"><div class="f"><span class="lb">默认分享图</span><div class="og"><span>saubaka</span><b>写代码，也写日常。</b></div></div>${field('seo-robots', 'robots.txt', 'User-agent: *\nAllow: /\nSitemap: https://blog.saubaka.com/sitemap.xml', 'code', 4)}</div>
      </div>
      <h2 class="sec-t" data-in>逐篇检查</h2>
      <div class="seo-t" data-in>
        <div class="seo-r hd"><span>标题</span><span>标题长度</span><span>描述长度</span><span>分享图</span><span>收录</span></div>
        ${pub.map((p) => `<a class="seo-r" href="#/edit/${p.id}"><b>${esc(p.title)}</b>${meter(p.title.length + 10, 10, 60)}${meter(p.excerpt.length * 3, 50, 160)}<span class="${p.art ? 'ok-dot' : 'no-dot'}">${icon(p.art ? 'check' : 'minus')}</span><span class="ok-dot">${icon('check')}</span></a>`).join('')}
      </div>
      <h2 class="sec-t" data-in>站点地图</h2>
      <div class="linkrow" data-in>${icon('globe')}<code>/sitemap.xml</code><span class="sp"></span><span>${pub.length + 3} 条</span></div>
      <h2 class="sec-t" data-in>重定向</h2>
      <div data-in><div class="linkrow"><code>/post/button-spring</code>${icon('arrow')}<code>/post/spring</code><span class="sp"></span><span class="st st--published">301</span></div>
      <div class="linkrow"><code>/about-old</code>${icon('arrow')}<code>/</code><span class="sp"></span><span class="st st--published">301</span></div></div>`
  }
  function initSettings() {
    let bar = null, n = 0
    const changed = () => {
      n++
      if (!bar) {
        body.insertAdjacentHTML('beforeend', `<div class="savebar" role="toolbar" aria-label="保存"><b></b><button class="btn" type="button" data-sv="undo">撤销</button><button class="btn btn--primary" type="button" data-sv="save">保存</button></div>`)
        bar = $('.savebar')
        bar.addEventListener('click', (e) => {
          const b = e.target.closest('[data-sv]'); if (!b) return
          if (b.dataset.sv === 'save') { burst(b); toast('已保存') } else { render(true); return }
          const x = bar; bar = null; n = 0; x.classList.add('out'); x.addEventListener('animationend', () => x.remove(), { once: true })
        })
      }
      const b = $('b', bar); b.textContent = `${n} 处改动`; b.animate([{ transform: 'scale(.85)' }, { transform: 'none' }], { duration: 500, easing: css('--spring-bouncy') })
    }
    listen(av, 'input', changed)
    listen(av, 'pick', (e) => {
      changed()
    })
    listen(av, 'click', (e) => {
      const a = e.target.closest('.acc2 > button')
      if (a) { const box = a.parentNode; box.classList.toggle('open'); a.setAttribute('aria-expanded', String(box.classList.contains('open'))); requestAnimationFrame(() => $$('.sg', box).forEach(sgPill)) }
      const sws = e.target.closest('[data-swatch]')
      if (sws) { $$('[data-swatch]', av).forEach((x) => x.setAttribute('aria-pressed', String(x === sws))); root.style.setProperty('--primary', sws.dataset.swatch); changed() }
      const x = e.target.closest('.edit-chips .chip button')
      if (x) { const c = x.parentNode; c.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.6)' }], { duration: 200, easing: ease }).finished.then(() => c.remove()); changed() }
    })
    listen(av, 'keydown', (e) => {
      const i = e.target.closest('.edit-chips input')
      if (i && e.key === 'Enter' && i.value.trim()) { i.insertAdjacentHTML('beforebegin', `<span class="chip k${$$('.chip', i.parentNode).length % 3}">${esc(i.value.trim())}<button type="button" aria-label="移除">${icon('x')}</button></span>`); popIn(i.previousElementSibling); i.value = ''; changed() }
    })
    cleanups.push(() => { $$('.savebar').forEach((x) => x.remove()); root.style.removeProperty('--primary') })
  }
  function pageAbout() {
    return `
      <div class="a-head" data-in><h1>关于</h1></div>
      <div class="ver" data-in><b>v0<i>.</i>1<i>.</i>0</b><span>构建 20261114-1a2b3c · 2026.11.14 21:30</span></div>
      <div class="stats" data-in>
        <div class="stat"><b data-num="3">0</b><small>运行天数</small></div>
        <div class="stat"><b data-num="${posts.length}">0</b><small>文章</small></div>
        <div class="stat"><b data-num="2.4" data-unit=" MB">0</b><small>数据库</small></div>
        <div class="stat"><b data-num="18" data-unit=" MB">0</b><small>图片</small></div>
      </div>
      <h2 class="sec-t" data-in>更新日志</h2>
      <div class="log" data-in>
        <div><b>v0.1.0<small>2026.11.14</small></b><ul><li>首页、博客、搜索</li><li>灵动岛导航和阅读进度</li><li>后台：文章、首页、页面、SEO、关于</li></ul></div>
        <div><b>v0.0.1<small>2026.11.14</small></b><ul><li>规划与样张</li></ul></div>
      </div>
      <h2 class="sec-t" data-in>备份</h2>
      <div class="linkrow" data-in>${icon('clock')}<span>最近一次 · 今天 04:00</span><span class="sp"></span><button class="btn" type="button" data-act="backup">${icon('takedown')}下载备份</button></div>`
  }
  function initAbout() {
    $$('[data-num]', av).forEach((el, i) => {
      const to = Number(el.dataset.num), dec = String(to).includes('.') ? 1 : 0, unit = el.dataset.unit || '', t0 = performance.now() + i * 90
      const f = (t) => { const k = Math.max(0, Math.min(1, (t - t0) / 1100)), e = 1 - Math.pow(1 - k, 4); el.textContent = (to * e).toFixed(dec) + unit; if (k < 1) requestAnimationFrame(f) }
      if (calm) el.textContent = to + unit; else requestAnimationFrame(f)
    })
    listen(av, 'click', (e) => { const b = e.target.closest('[data-act="backup"]'); if (b) { b.innerHTML = '<span class="dots"><i></i><i></i><i></i></span>'; setTimeout(() => { b.innerHTML = `${icon('check')}已下载`; toast('备份已下载') }, 1100) } })
  }

  /* ---- sample chrome ----------------------------------------------------------------------------------------------- */
  const bar = $('.samplebar')
  const markBar = () => { const h = location.hash || '#/posts'; $$('a', bar).forEach((a) => a.toggleAttribute('aria-current', a.getAttribute('href') === h)) }
  bar.addEventListener('click', (e) => { if (e.target.closest('[data-act="replay"]')) render(true) })
  render(true)
  requestAnimationFrame(() => setRail(parse().name === 'edit' ? 'posts' : parse().name))
})()
