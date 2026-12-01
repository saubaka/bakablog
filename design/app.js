/* P0 样张 · 前台：路由、灵动岛、动效。只是样张，不是产品代码。 */
(() => {
  'use strict'
  const { POSTS, md, full, esc, PATHS, icon, svgArt, fixArts } = window.BB
  const root = document.documentElement
  root.classList.add('js')
  const query = new URLSearchParams(location.search)
  const embed = query.has('embed')
  if (query.has('shot') || embed) root.classList.add('shot')
  if (embed) root.classList.add('embed')
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const hover = matchMedia('(hover: hover) and (pointer: fine)').matches
  const $ = (s, r = document) => r.querySelector(s)
  const $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const save = (k, v) => { try { localStorage.setItem(k, v) } catch (e) { /* private mode */ } }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const SUGGEST = ['汽水', '弹性', '日落', 'SQLite']
  const TILT = [-4, 3, -2, 5, -3, 2, -5, 4]

  /* the home page is a list of blocks; the admin home editor sends a new copy through postMessage */
  let HOME = {
    name: 'saubaka', tagline: '写代码，也写日常。', bg: 'glow', align: 'center', enter: 'pop',
    blocks: [
      { id: 'hero', on: true }, { id: 'pin', on: true }, { id: 'latest', on: true, count: 5, style: 'rows' },
      { id: 'text', on: false, text: '喜欢圆的东西、汽水和下雨天。' },
    ],
  }

  /* ---- state, routing ---------------------------------------------------------------------------------------- */
  const view = $('#view')
  const state = { layout: 'list', shown: 8, route: null }
  let vtBusy = 0
  const vt = (fn) => {
    if (!document.startViewTransition || calm) { fn(); return null }
    vtBusy++
    const t = document.startViewTransition(() => { fn(); fixArts() })
    t.ready.catch(() => {})
    t.finished.finally(() => { vtBusy-- })
    return t
  }
  const art = (p) => p.art ? `<div class="art tilt" data-art>${svgArt(p.art)}</div>` : ''

  function parse() {
    const h = location.hash.replace(/^#/, '') || '/'
    const seg = h.split('?')[0].split('/').filter(Boolean)
    if (!seg.length) return { name: 'home' }
    if (seg[0] === 'blog') return { name: 'blog' }
    if (seg[0] === 'post' && POSTS.some((p) => p.id === seg[1])) return { name: 'post', id: seg[1] }
    if (seg[0] === 'motion') return { name: 'motion' }
    return { name: 'lost' }
  }

  function navigate(first) {
    const r = parse()
    const from = state.route
    const update = () => {
      render(r)
      scrollTo(0, 0)
      if (from && from.name === 'post' && r.name !== 'post') nameShared($(`[data-post="${from.id}"]`))
    }
    closeSearch(true)
    state.route = r
    if (first) { update(); return }
    const t = vt(update)
    if (t) t.finished.finally(() => { $$('[data-post]').forEach((el) => nameShared(el, true)) })
  }

  function nameShared(link, clear) {
    if (!link) return
    const a = link.querySelector('[data-art]'), h = link.querySelector('[data-title]')
    if (a) a.style.viewTransitionName = clear ? '' : 'cover'
    if (h) h.style.viewTransitionName = clear ? '' : 'title'
  }

  function render(r) {
    stopPage()
    view.innerHTML = r.name === 'home' ? pageHome() : r.name === 'blog' ? pageBlog() : r.name === 'post' ? pagePost(r.id) : r.name === 'motion' ? pageMotion() : pageLost()
    view.dataset.page = r.name
    document.title = (r.name === 'post' ? POSTS.find((p) => p.id === r.id).title : r.name === 'blog' ? '博客' : r.name === 'motion' ? '动效' : r.name === 'lost' ? '走丢了' : HOME.name) + ' · 样张'
    setNav(r.name === 'post' ? 'blog' : r.name)
    if (!embed) view.focus({ preventScroll: true })
    const init = { home: initHome, blog: initBlog, post: initPost, motion: initMotion, lost: initLost }[r.name]
    init && init(r)
    fixArts(view)
    reveal(view)
    bindPointerFx(view)
  }

  /* ---- entrance: in view → 50 ms apart, up to 8; the rest when scrolled into view ---------------------------- */
  let io = null
  function reveal(scope) {
    const els = $$('[data-in]:not(.in)', scope)
    let i = 0
    if (!io) io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.style.setProperty('--d', '0ms'); e.target.classList.add('in'); io.unobserve(e.target) } }), { rootMargin: '0px 0px -8% 0px' })
    els.forEach((el) => {
      const b = el.getBoundingClientRect()
      if (b.top < innerHeight * .95 && b.bottom > 0) { el.style.setProperty('--d', Math.min(i++, 8) * 50 + 'ms'); el.classList.add('in') } else io.observe(el)
    })
  }

  /* ---- pointer effects: tilt, magnet ------------------------------------------------------------------------- */
  function bindPointerFx(scope) {
    if (!hover || calm) return
    $$('.tilt', scope).forEach((el) => {
      if (el.dataset.fx) return
      el.dataset.fx = '1'
      const host = el.closest('a') || el
      host.addEventListener('pointermove', (e) => {
        const b = el.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5
        el.style.setProperty('--ry', (x * 7).toFixed(2) + 'deg'); el.style.setProperty('--rx', (-y * 7).toFixed(2) + 'deg'); el.style.setProperty('--ty', '-4px')
      })
      host.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); el.style.setProperty('--ty', '0px') })
    })
    $$('[data-magnet]', scope).forEach((el) => {
      if (el.dataset.fx) return
      el.dataset.fx = '1'
      el.addEventListener('pointermove', (e) => {
        const b = el.getBoundingClientRect()
        el.style.setProperty('--mx', ((e.clientX - b.left - b.width / 2) * .3).toFixed(1) + 'px'); el.style.setProperty('--my', ((e.clientY - b.top - b.height / 2) * .4).toFixed(1) + 'px')
      })
      el.addEventListener('pointerleave', () => { el.style.setProperty('--mx', '0px'); el.style.setProperty('--my', '0px') })
    })
  }

  /* ---- pages ------------------------------------------------------------------------------------------------- */
  const meta = (p) => `<div class="meta"><time>${full(p.date)}</time><span>${p.mins} 分钟</span></div>`
  const nameHTML = () => [...HOME.name].map((c, i) => `<span class="ch" aria-hidden="true" style="--i:${i};--r:${TILT[i % 8] * .6}deg">${esc(c)}</span>`).join('') + `<span class="ch dot" aria-hidden="true" style="--i:${[...HOME.name].length}">.</span>`
  function cardHTML(p, enter) {
    return `<a class="card ${p.art ? '' : 'no-art'}" href="#/post/${p.id}" data-post="${p.id}" ${enter ? 'data-in' : ''}><div class="card__body"><h2 data-title>${esc(p.title)}</h2><p>${esc(p.excerpt)}</p>${meta(p)}</div>${art(p)}</a>`
  }

  const BLOCKS = {
    hero: () => `
      <section class="hero hero--${HOME.align} hero--${HOME.bg}" data-block="hero">
        ${HOME.bg === 'glow' ? '<div class="blobs" aria-hidden="true"><i class="blob"></i><i class="blob"></i><i class="blob"></i></div><div class="glow" aria-hidden="true"></div>' : ''}
        ${HOME.bg === 'image' ? `<div class="hero__img art" aria-hidden="true">${svgArt(1)}</div>` : ''}
        <h1 class="name enter-${HOME.enter}" aria-label="${esc(HOME.name)}">${nameHTML()}</h1>
        <p class="tagline" data-in>${esc(HOME.tagline)}</p>
      </section>`,
    pin: () => { const p = POSTS.find((x) => x.id === HOME.pin) || POSTS.find((x) => x.pin); return `<section class="sec" data-block="pin"><div class="sec__head" data-in><h2>置顶</h2></div><a class="feature" href="#/post/${p.id}" data-post="${p.id}" data-in>${art(p)}<div><h3 data-title>${esc(p.title)}</h3><p>${esc(p.excerpt)}</p></div>${meta(p)}</a></section>` },
    latest: (b) => {
      const pinId = (POSTS.find((x) => x.id === HOME.pin) || POSTS.find((x) => x.pin)).id
      const list = POSTS.filter((p) => p.id !== pinId).slice(0, b.count || 5)
      const body = b.style === 'grid'
        ? `<div class="list grid">${list.map((p) => cardHTML(p, true)).join('')}</div>`
        : `<div class="rows">${list.map((p) => `<a class="row" data-in href="#/post/${p.id}" data-post="${p.id}"><time>${md(p.date)}</time><b data-title>${esc(p.title)}</b>${icon('arrow', 'go')}</a>`).join('')}</div>`
      return `<section class="sec" data-block="latest"><div class="sec__head" data-in><h2>最新</h2><a class="link" href="#/blog">全部${icon('arrow')}</a></div>${body}</section>`
    },
    text: (b) => `<section class="sec sec--text"><p class="intro" data-in>${esc(b.text || '')}</p></section>`,
    quote: (b) => `<section class="sec sec--quote"><p class="bigq" data-in>${esc(b.text || '')}</p></section>`,
    divider: (b) => `<div class="sec hdiv hdiv--${b.style || 'dots'}" aria-hidden="true"></div>`,
    gap: (b) => `<div class="gapblk gap--${b.size || 'm'}" aria-hidden="true"></div>`,
  }
  const pageHome = () => HOME.blocks.filter((b) => b.on).map((b) => {
    const t = b.type || b.id
    return BLOCKS[t] ? `<div class="blkw${b.m === false ? ' hide-m' : ''}" data-block="${b.key || b.id}">${BLOCKS[t](b)}</div>` : ''
  }).join('')

  function initHome() {
    const name = $('.name', view), hero = $('.hero', view), glow = $('.glow', view)
    if (!name) return
    requestAnimationFrame(() => name.classList.add('in'))
    later(() => { name.classList.remove('in'); name.classList.add('done') }, calm || HOME.enter === 'none' ? 0 : 1700)
    let taps = [], waving = false
    name.addEventListener('pointerenter', () => {
      if (!name.classList.contains('done') || waving || calm) return
      waving = true; name.classList.add('wave')
      later(() => { name.classList.remove('wave'); waving = false }, 900)
    })
    name.addEventListener('click', (e) => {
      const now = Date.now()
      taps = taps.filter((t) => now - t < 2200).concat(now)
      if (taps.length >= 5) { taps = []; confetti(e.clientX, e.clientY, 90) }
    })
    if (hover && !calm && glow) {
      hero.addEventListener('pointermove', (e) => { const b = glow.getBoundingClientRect(); glow.style.setProperty('--gx', e.clientX - b.left + 'px'); glow.style.setProperty('--gy', e.clientY - b.top + 'px'); glow.style.setProperty('--go', '1') })
      hero.addEventListener('pointerleave', () => glow.style.setProperty('--go', '0'))
    }
  }

  function pageBlog() {
    state.shown = 8
    return `
      <div class="page-head" data-in><h1>博客</h1><span class="count">${POSTS.length} 篇</span>
        <div class="seg" role="group" aria-label="视图"><span class="seg__pill" aria-hidden="true"></span><button type="button" aria-pressed="${state.layout === 'list'}" data-layout="list" aria-label="列表">${icon('rows')}</button><button type="button" aria-pressed="${state.layout === 'grid'}" data-layout="grid" aria-label="网格">${icon('grid')}</button></div>
      </div>
      <div class="list ${state.layout === 'grid' ? 'grid' : ''}" id="list">${listHTML(true)}</div>
      <div class="more" data-in>${moreHTML()}</div>`
  }
  function listHTML(enter, from = 0) {
    let year = from ? POSTS[from - 1].date.slice(0, 4) : ''
    return POSTS.slice(from, state.shown).map((p) => {
      const y = p.date.slice(0, 4), head = y !== year ? `<div class="year" ${enter ? 'data-in' : ''}>${y}</div>` : ''
      year = y
      return head + cardHTML(p, enter)
    }).join('')
  }
  const moreHTML = () => POSTS.length > state.shown ? '<button class="btn" type="button" data-act="more" data-magnet>加载更多</button>' : ''

  function initBlog() {
    const seg = $('.seg', view), list = $('#list', view)
    const segPill = () => { const on = $('[aria-pressed="true"]', seg); seg.style.setProperty('--px', on.offsetLeft - 3 + 'px') }
    segPill()
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-layout]'); if (!b || b.getAttribute('aria-pressed') === 'true') return
      $$('[data-layout]', seg).forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
      segPill()
      state.layout = b.dataset.layout
      const named = () => $$('.card', list).forEach((c) => { c.style.viewTransitionName = 'c-' + c.dataset.post })
      named()
      const t = vt(() => list.classList.toggle('grid', state.layout === 'grid'))
      if (t) t.finished.finally(() => $$('.card', list).forEach((c) => { c.style.viewTransitionName = '' }))
    })
    $('.more', view).addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act="more"]'); if (!b) return
      b.disabled = true; b.innerHTML = '<span class="dots" aria-label="加载中"><i></i><i></i><i></i></span>'
      await wait(calm ? 0 : 650)
      const sk = Array.from({ length: Math.min(4, POSTS.length - state.shown) }, () => '<div class="skel-card" aria-hidden="true"><div><div class="skel t"></div><div class="skel p"></div><div class="skel m"></div></div><div class="skel a"></div></div>').join('')
      list.insertAdjacentHTML('beforeend', sk)
      await wait(calm ? 0 : 750)
      $$('.skel-card', list).forEach((s) => s.remove())
      const from = state.shown
      state.shown += 4
      list.insertAdjacentHTML('beforeend', listHTML(true, from))
      fixArts(list)
      $('.more', view).innerHTML = moreHTML()
      reveal(list); bindPointerFx(list); bindPointerFx($('.more', view))
    })
  }

  const BODY = `
    <p data-in>按钮被按下的那一瞬间，如果它只是换了个颜色，手指会觉得有点空，像按在一块玻璃上，不知道它到底听见了没有。</p>
    <p data-in>这周给 BLOG 的按钮加了一点弹性：按下去会扁一点，松手会弹一下。改动只有十几行，整个页面却一下子活了。</p>
    <h2 id="h-1" data-in>先让它被压扁</h2>
    <p data-in>压扁不是缩小。横向缩得少一点，纵向缩得多一点，看起来就像真的被手指按住了。</p>
    <div class="code" data-in><button class="copy" type="button">${icon('copy', 'cp')}<svg class="i chk" viewBox="0 0 24 24" hidden><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span>复制</span></button><pre><code><span class="c">/* 按下时扁一点 */</span>
<span class="k">.btn:active</span> {
  transform: <span class="v">scale(.93, .88)</span>;
  transition-duration: <span class="v">120ms</span>;
}

<span class="c">/* 松手时交给弹簧 */</span>
<span class="k">.btn</span> {
  transition: transform <span class="v">980ms var(--spring)</span>;
}</code></pre></div>
    <div class="callout" data-in>${icon('bulb')}<div>按下要快，<code>120ms</code> 就够；回弹要慢，留给弹簧去做。</div></div>
    <h2 id="h-2" data-in>再让它弹回来</h2>
    <p data-in>回弹用的是一条弹簧曲线：先冲过头一点，再晃两下停住。现在 CSS 可以直接用 <code>linear()</code> 写出这种曲线，不需要任何脚本。</p>
    <figure class="fig" data-in><div class="art" data-zoom>${svgArt(9)}</div><figcaption>回弹时会冲过头大约两成</figcaption></figure>
    <blockquote data-in>好的动效像一句“嗯，收到”，说完就安静下来。</blockquote>
    <h2 id="h-3" data-in>别让每个按钮都在跳</h2>
    <p data-in>弹性很可爱，但用多了会累。我给自己定了三条：</p>
    <ul data-in><li>只有手指碰到的东西才会弹。</li><li>一屏最多一个会自己动的地方。</li><li>系统设置了减少动态效果，就全部安静下来。</li></ul>
    <p data-in>全部的动效都整理在了 <a href="#/motion">动效清单</a> 里，搜索框是怎么展开的也在那里。</p>`

  function pagePost(id) {
    const i = POSTS.findIndex((p) => p.id === id), p = POSTS[i], prev = POSTS[i + 1], next = POSTS[i - 1]
    return `
      <article class="post">
        <header class="post__head">
          ${p.art ? `<div class="art" data-art style="view-transition-name:cover">${svgArt(p.art)}</div>` : ''}
          <h1 data-title style="view-transition-name:title">${esc(p.title)}</h1>
          <div data-in>${meta(p)}</div>
        </header>
        <div class="post__grid">
          <div class="prose">${BODY}</div>
          <aside class="toc" aria-label="目录"><div class="toc__in"><span class="toc__bar" aria-hidden="true"></span>${['先让它被压扁', '再让它弹回来', '别让每个按钮都在跳'].map((t, k) => `<a href="#h-${k + 1}" data-h="h-${k + 1}">${t}</a>`).join('')}</div></aside>
        </div>
        <nav class="around" aria-label="上一篇和下一篇">
          ${prev ? `<a href="#/post/${prev.id}" data-post="${prev.id}"><small>上一篇</small><b>${esc(prev.title)}</b></a>` : '<span></span>'}
          ${next ? `<a href="#/post/${next.id}" data-post="${next.id}"><small>下一篇</small><b>${esc(next.title)}</b></a>` : '<span></span>'}
        </nav>
      </article>`
  }

  function initPost(r) {
    const p = POSTS.find((x) => x.id === r.id)
    $('.read-title').textContent = p.title
    const h1 = $('h1', view), prose = $('.prose', view), toc = $('.toc__in', view)
    const bar = $('.ring__bar'), pct = $('.read-pct')
    let done = false
    const heads = $$('.prose h2', view), tocLinks = $$('a', toc)
    const onScroll = () => {
      const top = prose.getBoundingClientRect().top + scrollY, end = top + prose.offsetHeight - innerHeight * .6
      const atEnd = scrollY >= document.documentElement.scrollHeight - innerHeight - 4
      const k = atEnd ? 1 : Math.max(0, Math.min(1, (scrollY - top + innerHeight * .4) / (end - top + innerHeight * .4)))
      bar.style.setProperty('--off', (62.83 * (1 - k)).toFixed(2))
      pct.textContent = Math.round(k * 100) + '%'
      if (k > .995 && !done) { done = true; const b = $('.ring').getBoundingClientRect(); if (b.width) stars(b.left + b.width / 2, b.top + b.height / 2, 10) }
      let on = 0
      heads.forEach((h, j) => { if (h.getBoundingClientRect().top < innerHeight * .35) on = j })
      tocLinks.forEach((a, j) => a.classList.toggle('on', j === on))
      const a = tocLinks[on]
      if (a) { toc.style.setProperty('--by', a.offsetTop + 'px'); toc.style.setProperty('--bh', a.offsetHeight + 'px') }
      if (island.dataset.face === 'nav' && reading && !pinnedNav && !islandHover) setFace('read')
    }
    listen(window, 'scroll', onScroll, { passive: true })
    onScroll()
    const ob = new IntersectionObserver(([e]) => { reading = !e.isIntersecting && e.boundingClientRect.top < 0; pinnedNav = false; if (island.dataset.face !== 'search') setFace(reading && !islandHover ? 'read' : 'nav') })
    ob.observe(h1); cleanups.push(() => { ob.disconnect(); reading = false; if (island.dataset.face === 'read') setFace('nav') })
    toc.addEventListener('click', (e) => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); $('#' + a.dataset.h).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }) })
    prose.addEventListener('click', async (e) => {
      const c = e.target.closest('.copy')
      if (c) {
        try { await navigator.clipboard.writeText($('code', c.parentNode).textContent) } catch (err) { /* sample */ }
        copied(c)
      }
      const z = e.target.closest('[data-zoom]')
      if (z) zoom(z)
    })
  }
  function copied(c) {
    c.classList.add('done'); $('.cp', c).setAttribute('hidden', ''); $('.chk', c).removeAttribute('hidden'); $('span', c).textContent = '已复制'
    setTimeout(() => { c.classList.remove('done'); $('.cp', c).removeAttribute('hidden'); $('.chk', c).setAttribute('hidden', ''); $('span', c).textContent = '复制' }, 1800)
  }

  function zoom(el) {
    const box = document.createElement('div')
    box.className = 'lightbox'
    box.innerHTML = `<div class="art">${el.innerHTML}</div>`
    el.style.viewTransitionName = 'zoom'
    const t = vt(() => { el.style.viewTransitionName = ''; $('.art', box).style.viewTransitionName = 'zoom'; document.body.appendChild(box) })
    box.addEventListener('click', () => {
      const t2 = vt(() => { $('.art', box).style.viewTransitionName = ''; el.style.viewTransitionName = 'zoom'; box.remove() })
      if (t2) t2.finished.finally(() => { el.style.viewTransitionName = '' }); else el.style.viewTransitionName = ''
    })
    if (!t) el.style.viewTransitionName = ''
  }

  function pageLost() {
    return '<section class="lost"><div class="kao" aria-hidden="true">(｡•́︿•̀｡)</div><h1 data-in>这一页走丢了</h1><a class="btn btn--primary" href="#/" data-in data-magnet>回首页</a></section>'
  }
  function initLost() {
    const k = $('.kao', view)
    every(() => { k.textContent = '(｡-́︿-̀｡)'; later(() => { k.textContent = '(｡•́︿•̀｡)' }, 160) }, 2800)
    k.animate([{ opacity: 0, transform: 'translateY(20px) scale(.7)' }, { opacity: 1, transform: 'none' }], { duration: calm ? 1 : 980, easing: springEase(), fill: 'both' })
  }

  /* ---- page-scoped timers and listeners ---------------------------------------------------------------------- */
  let cleanups = []
  const later = (fn, ms) => { const id = setTimeout(fn, ms); cleanups.push(() => clearTimeout(id)); return id }
  const every = (fn, ms) => { const id = setInterval(fn, ms); cleanups.push(() => clearInterval(id)) }
  const listen = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); cleanups.push(() => t.removeEventListener(ev, fn, o)) }
  function stopPage() { cleanups.forEach((f) => f()); cleanups = [] }
  const springEase = () => getComputedStyle(root).getPropertyValue('--spring-bouncy').trim() || 'ease-out'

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
    Object.entries(faces).forEach(([k, f]) => f.setAttribute('aria-hidden', String(k !== name)))
    sizeTo(name)
  }
  function setNav(name) {
    $$('[data-nav]', island).forEach((a) => { if (a.dataset.nav === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current') })
    const on = $('[aria-current]', island), p = $('.nav-pill')
    if (on) { p.style.opacity = '1'; p.style.setProperty('--px', on.offsetLeft + 'px'); p.style.setProperty('--pw', on.offsetWidth + 'px') } else p.style.opacity = '0'
  }
  island.style.transition = 'none'
  sizeTo('nav')
  requestAnimationFrame(() => requestAnimationFrame(() => { island.style.transition = '' }))
  addEventListener('resize', () => sizeTo(island.dataset.face))
  if (hover) {
    island.addEventListener('pointerenter', () => { islandHover = true; if (island.dataset.face === 'read') setFace('nav') })
    island.addEventListener('pointerleave', () => { if (vtBusy) return; islandHover = false; if (reading && island.dataset.face === 'nav') setFace('read') })
  }
  faces.read.addEventListener('click', () => { pinnedNav = true; setFace('nav'); setTimeout(() => { pinnedNav = false }, 2500) })
  island.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]')
    if (!b) return
    if (b.dataset.act === 'search') openSearch()
  })

  /* search inside the island: title and text only */
  const input = $('.sbox input'), res = $('.sres')
  let active = -1, hits = [], typer = 0
  function openSearch() {
    if (island.dataset.face === 'search') return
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
    if (calm) { input.placeholder = SUGGEST[0]; return }
    let w = 0, n = 0, dir = 1
    const step = () => {
      if (island.dataset.face !== 'search') return
      const word = SUGGEST[w]
      n += dir
      input.placeholder = word.slice(0, n)
      let ms = dir > 0 ? 130 : 60
      if (dir > 0 && n === word.length) { dir = -1; ms = 1400 } else if (dir < 0 && n === 0) { dir = 1; w = (w + 1) % SUGGEST.length; ms = 300 }
      typer = setTimeout(step, ms)
    }
    input.placeholder = ''
    typer = setTimeout(step, 360)
  }
  const mark = (s, q) => { if (!q) return esc(s); const i = s.toLowerCase().indexOf(q.toLowerCase()); return i < 0 ? esc(s) : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length)) }
  function find(q) {
    q = q.trim().toLowerCase()
    if (!q) return []
    return POSTS.map((p) => ({ p, s: (p.title.toLowerCase().includes(q) ? 2 : 0) + (p.excerpt.toLowerCase().includes(q) ? 1 : 0) }))
      .filter((x) => x.s > 0).sort((a, b) => b.s - a.s || b.p.date.localeCompare(a.p.date)).slice(0, 6).map((x) => x.p)
  }
  function renderHits() {
    const q = input.value.trim()
    const before = new Map($$('.hit', res).map((el) => [el.dataset.id, el.getBoundingClientRect()]))
    hits = find(q)
    active = hits.length ? 0 : -1
    if (!q) res.innerHTML = ''
    else if (!hits.length) res.innerHTML = `<div class="s-empty"><div class="kao" aria-hidden="true">(・・?)</div><div class="chips">${SUGGEST.map((w, i) => `<button type="button" class="chip k${i % 3}" style="--tilt:${TILT[i]}deg" data-q="${w}">${w}</button>`).join('')}</div></div>`
    else res.innerHTML = hits.map((p, i) => `<a class="hit ${i === active ? 'on' : ''}" role="option" data-id="${p.id}" href="#/post/${p.id}"><b>${mark(p.title, q)}</b><small>${md(p.date)} · ${mark(p.excerpt, q)}</small></a>`).join('')
    if (!calm) $$('.hit', res).forEach((el, i) => {
      const old = before.get(el.dataset.id)
      if (old) { const dy = old.top - el.getBoundingClientRect().top; if (dy) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' }) }
      else el.animate([{ opacity: 0, transform: 'translateY(6px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: i * 30, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' })
    })
    sizeTo('search')
  }
  input.addEventListener('input', renderHits)
  res.addEventListener('click', (e) => { const c = e.target.closest('[data-q]'); if (c) { input.value = c.dataset.q; renderHits(); input.focus() } })
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); if (!hits.length) return
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length
      $$('.hit', res).forEach((el, i) => el.classList.toggle('on', i === active))
    }
    if (e.key === 'Enter' && hits[active]) { e.preventDefault(); location.hash = '#/post/' + hits[active].id }
  })
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSearch()
    const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)
    if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing)) { e.preventDefault(); openSearch() }
  })
  addEventListener('pointerdown', (e) => { if (island.dataset.face === 'search' && !island.contains(e.target)) closeSearch() })

  /* ---- particles ------------------------------------------------------------------------------------------------- */
  let cv = null, cx = null, parts = [], raf = 0
  const colors = () => { const s = getComputedStyle(root); return ['--primary', '--a1', '--a2', '--btn'].map((k) => s.getPropertyValue(k).trim()) }
  function confetti(x, y, n = 70) {
    if (calm) return
    if (!cv) { cv = document.createElement('canvas'); cv.className = 'fx-canvas'; document.body.appendChild(cv); cx = cv.getContext('2d') }
    const dpr = devicePixelRatio || 1
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const c = colors()
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - .5) * 2.2, v = 5 + Math.random() * 8
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - .5) * .35, s: 5 + Math.random() * 6, c: c[i % c.length], k: i % 3, t: 0 })
    }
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
    if (calm) return
    const c = colors()
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span')
      s.className = 'star'
      s.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor">${PATHS.star}</svg>`
      s.style.left = x - 6 + 'px'; s.style.top = y - 6 + 'px'; s.style.color = c[i % 3]
      document.body.appendChild(s)
      const a = (i / n) * Math.PI * 2 + Math.random() * .4, d = 28 + Math.random() * 26
      s.animate([{ transform: 'translate(0,0) scale(.2) rotate(0deg)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) scale(1) rotate(90deg)`, opacity: 1, offset: .6 }, { transform: `translate(${Math.cos(a) * d * 1.2}px, ${Math.sin(a) * d * 1.2 + 10}px) scale(.6) rotate(140deg)`, opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.22,1,.36,1)' }).finished.then(() => s.remove())
    }
  }
  function toast(text) {
    const t = document.createElement('div')
    t.className = 'toast'; t.setAttribute('role', 'status')
    t.innerHTML = `<span class="ok"><svg class="i" viewBox="0 0 24 24">${PATHS.check}</svg></span>${esc(text)}`
    $('.toasts').appendChild(t)
    setTimeout(() => { t.classList.add('out'); t.addEventListener('animationend', () => t.remove(), { once: true }) }, 2200)
  }

  /* ---- the motion gallery ---------------------------------------------------------------------------------------- */
  const D = (name, html, init) => ({ name, html, init })
  const replayAnim = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls) }
  const playIn = (els, anim, dur = 560, ease = 'cubic-bezier(.22,1,.36,1)', gap = 60) => els.forEach((el, i) => el.animate(anim, { duration: calm ? 1 : dur, delay: calm ? 0 : i * gap, easing: ease, fill: 'both' }))
  const GALLERY = [
    ['页面转场', [
      D('共享元素', '<button class="sh" type="button" aria-label="展开"></button>', (st) => { const s = $('.sh', st); const go = () => vt(() => s.classList.toggle('big')); s.addEventListener('click', go); return go }),
      D('交叉淡入', '<div class="pg" style="view-transition-name:mo-fade">第 1 页</div>', (st) => { let n = 1; const el = $('.pg', st); return () => vt(() => { n = n % 3 + 1; el.textContent = `第 ${n} 页` }) }),
      D('方向滑动', `<div class="pg">1 / 3</div><div class="arrows"><button class="round" type="button" data-d="-1" aria-label="上一页">${icon('left')}</button><button class="round" type="button" data-d="1" aria-label="下一页">${icon('right')}</button></div>`, (st) => {
        let n = 1; const el = $('.pg', st)
        const go = (d) => { n = (n - 1 + d + 3) % 3 + 1; el.textContent = `${n} / 3`; el.animate([{ opacity: 0, transform: `translateX(${d * 40}px)` }, { opacity: 1, transform: 'none' }], { duration: calm ? 1 : 420, easing: 'cubic-bezier(.22,1,.36,1)' }) }
        st.addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (b) go(Number(b.dataset.d)) }); return () => go(1)
      }),
    ]],
    ['入场', [
      D('交错上浮', '<div class="bars"><i></i><i></i><i></i><i></i></div>', (st) => () => playIn($$('i', st), [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }])),
      D('缩放弹入', '<div class="mini-row"><div class="blk"></div><div class="blk k1"></div><div class="blk k2"></div></div>', (st) => () => playIn($$('.blk', st), [{ opacity: 0, transform: 'scale(.5)' }, { opacity: 1, transform: 'none' }], 980, springEase(), 80)),
      D('模糊变清晰', '<div class="blk k2"></div>', (st) => () => playIn([$('.blk', st)], [{ opacity: 0, filter: 'blur(14px)', transform: 'scale(1.1)' }, { opacity: 1, filter: 'blur(0)', transform: 'none' }], 720)),
      D('遮罩揭开', '<div class="big-t">Hello BLOG</div>', (st) => () => playIn([$('.big-t', st)], [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], 760)),
      D('逐字弹出', `<div class="big-t">${[...'saubaka'].map((c) => `<span class="ch-in">${c}</span>`).join('')}</div>`, (st) => () => playIn($$('.ch-in', st), [{ opacity: 0, transform: 'translateY(50%) scale(.5)' }, { opacity: 1, transform: 'none' }], 980, springEase(), 55)),
      D('数字滚动', '<div class="num">0</div>', (st) => { const el = $('.num', st); return () => { const t0 = performance.now(), to = 1234; const f = (t) => { const k = Math.min(1, (t - t0) / 1100), e = 1 - Math.pow(1 - k, 4); el.textContent = Math.round(to * e).toLocaleString(); if (k < 1) requestAnimationFrame(f) }; if (calm) el.textContent = to.toLocaleString(); else requestAnimationFrame(f) } }),
    ]],
    ['滚动', [
      D('进入视口显现', `<div class="scroller">${'<div class="r"></div>'.repeat(10)}</div>`, (st) => { const sc = $('.scroller', st); const o = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('in', e.isIntersecting)), { root: sc, threshold: .3 }); $$('.r', sc).forEach((r) => o.observe(r)); cleanups.push(() => o.disconnect()); return () => sc.scrollTo({ top: sc.scrollTop > 10 ? 0 : 300, behavior: 'smooth' }) }),
      D('阅读进度', `<i class="pbar"></i><div class="scroller">${'<div class="r in"></div>'.repeat(10)}</div>`, (st) => { const sc = $('.scroller', st), b = $('.pbar', st); sc.addEventListener('scroll', () => b.style.setProperty('--p', (sc.scrollTop / (sc.scrollHeight - sc.clientHeight)).toFixed(3)), { passive: true }); return () => sc.scrollTo({ top: sc.scrollTop > 10 ? 0 : sc.scrollHeight, behavior: 'smooth' }) }),
      D('视差层次', '<div class="para-l l1"><i></i><i></i></div><div class="para-l l2"><i></i><i></i></div><div class="scroller para-s"><div></div></div>', (st) => { const sc = $('.scroller', st), l1 = $('.l1', st), l2 = $('.l2', st); sc.addEventListener('scroll', () => { l1.style.translate = `0 ${-sc.scrollTop * .25}px`; l2.style.translate = `0 ${-sc.scrollTop * .7}px` }, { passive: true }); return () => sc.scrollTo({ top: sc.scrollTop > 10 ? 0 : 240, behavior: 'smooth' }) }),
    ]],
    ['悬停与指针', [
      D('封面微倾', `<div class="art tilt mini-art">${svgArt(1)}</div>`, () => null),
      D('磁吸按钮', '<button class="btn btn--primary" type="button" data-magnet>靠近我</button>', () => null),
      D('柔光跟随', '<div class="glowbox"></div>', (st) => { const g = $('.glowbox', st); st.addEventListener('pointermove', (e) => { const b = st.getBoundingClientRect(); g.style.setProperty('--gx', e.clientX - b.left + 'px'); g.style.setProperty('--gy', e.clientY - b.top + 'px') }); return null }),
      D('下划线画出', '<a class="draw-u" href="#/motion">悬停这里</a>', () => null),
      D('图标摇摆', `<span class="wig">${icon('star')}</span>`, () => null),
    ]],
    ['按压', [
      D('挤扁回弹', '<button class="btn btn--primary" type="button">按住我</button>', () => null),
      D('水波纹', '<button class="btn ripple" type="button">点一下</button>', (st) => { $('.ripple', st).addEventListener('pointerdown', (e) => { const b = e.currentTarget, r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2, s = document.createElement('span'); s.className = 'rp'; s.style.width = s.style.height = d + 'px'; s.style.left = e.clientX - r.left - d / 2 + 'px'; s.style.top = e.clientY - r.top - d / 2 + 'px'; b.appendChild(s); s.addEventListener('animationend', () => s.remove()) }); return null }),
      D('果冻开关', '<button class="sw-t" type="button" role="switch" aria-checked="false" aria-label="开关"></button>', (st) => { const s = $('.sw-t', st); const go = () => s.setAttribute('aria-checked', String(s.getAttribute('aria-checked') !== 'true')); s.addEventListener('click', go); return go }),
    ]],
    ['状态切换', [
      D('滑块切换', '<div class="tabs3" role="tablist"><span class="pill"></span><button role="tab" aria-selected="true" type="button">全部</button><button role="tab" aria-selected="false" type="button">已发布</button><button role="tab" aria-selected="false" type="button">草稿</button></div>', (st) => {
        const box = $('.tabs3', st), tabs = $$('button', box)
        const move = () => { const on = $('[aria-selected="true"]', box); box.style.setProperty('--px', on.offsetLeft + 'px'); box.style.setProperty('--pw', on.offsetWidth + 'px') }
        tabs.forEach((t) => t.addEventListener('click', () => { tabs.forEach((x) => x.setAttribute('aria-selected', String(x === t))); move() }))
        requestAnimationFrame(move); let k = 0; return () => { k = (k + 1) % 3; tabs[k].click() }
      }),
      D('弹簧折叠', `<div class="acc"><button type="button" aria-expanded="false">展开${icon('down')}</button><div class="acc__p"><div><div class="acc__in"><i></i><i></i><i></i></div></div></div></div>`, (st) => { const a = $('.acc', st), b = $('button', a); const go = () => { a.classList.toggle('open'); b.setAttribute('aria-expanded', String(a.classList.contains('open'))) }; b.addEventListener('click', go); return go }),
      D('图标变形', '<button class="burger" type="button" aria-label="菜单"><span></span><span></span><span></span></button>', (st) => { const b = $('.burger', st); const go = () => b.classList.toggle('x'); b.addEventListener('click', go); return go }),
      D('复制成功', `<button class="copy copy--demo" type="button">${icon('copy', 'cp')}<svg class="i chk" viewBox="0 0 24 24" hidden><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span>复制</span></button>`, (st) => { const c = $('.copy', st); const go = () => copied(c); c.addEventListener('click', go); return go }),
    ]],
    ['布局重排', [
      D('打乱重排', '<div class="tiles">' + [1, 2, 3, 4, 5, 6].map((n) => `<i class="t${n % 3}" style="view-transition-name:mo-t${n}"></i>`).join('') + '</div>', (st) => { const box = $('.tiles', st); const go = () => vt(() => { $$('i', box).sort(() => Math.random() - .5).forEach((x) => box.appendChild(x)) }); box.addEventListener('click', go); return go }),
      D('列表与网格', '<div class="lg">' + [1, 2, 3, 4].map((n) => `<i style="view-transition-name:mo-l${n}"></i>`).join('') + '</div>', (st) => { const box = $('.lg', st); const go = () => vt(() => box.classList.toggle('g')); box.addEventListener('click', go); return go }),
    ]],
    ['加载', [
      D('骨架闪光', '<div class="sk-demo"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>', () => null),
      D('跳跳点', '<span class="dots big-dots"><i></i><i></i><i></i></span>', () => null),
      D('顶部进度条', '<i class="topbar"></i>', () => null),
      D('图片由模糊变清晰', `<div class="blurimg">${svgArt(2)}</div>`, (st) => { const im = $('.blurimg', st); const go = () => { im.classList.remove('ok'); setTimeout(() => im.classList.add('ok'), 700) }; go(); return go }),
      D('按钮内加载', '<button class="btn btn--primary load-btn" type="button">保存</button>', (st) => { const b = $('.load-btn', st); const go = async () => { if (b.disabled) return; b.disabled = true; b.innerHTML = '<span class="dots"><i></i><i></i><i></i></span>'; await wait(1200); b.innerHTML = `<svg class="i draw-chk" viewBox="0 0 24 24">${PATHS.check}</svg>已保存`; await wait(1400); b.textContent = '保存'; b.disabled = false }; b.addEventListener('click', go); return go }),
    ]],
    ['反馈', [
      D('提示条', '<button class="btn btn--primary" type="button">保存草稿</button>', (st) => { const go = () => toast('草稿已保存'); $('button', st).addEventListener('click', go); return go }),
      D('撒纸片', '<button class="btn btn--primary" type="button">发布</button>', (st) => { const b = $('button', st); const go = () => { const r = b.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top, 80) }; b.addEventListener('click', go); return go }),
      D('输入有误', '<input class="inp" aria-label="示例输入" value="abc">', (st) => { const i = $('.inp', st); return () => replayAnim(i, 'shake') }),
      D('画出对勾', '<svg class="check-c" viewBox="0 0 72 72"><circle cx="36" cy="36" r="34"/><path d="M22 37l10 10 19-21"/></svg>', (st) => { const c = $('.check-c', st); const go = () => replayAnim(c, 'go'); go(); return go }),
    ]],
    ['环境', [
      D('光晕漂移', '<div class="mini-blobs"><i></i><i></i><i></i></div>', () => null),
      D('呼吸圆点', '<i class="breath"></i>', () => null),
    ]],
    ['文字', [
      D('打字轮换', '<div class="tw"></div>', (st) => { const el = $('.tw', st), words = ['汽水', '日落', '弹性', '咖啡']; let w = 0, n = 0, dir = 1; const step = () => { const word = words[w]; n += dir; el.textContent = word.slice(0, n); let ms = dir > 0 ? 150 : 70; if (dir > 0 && n === word.length) { dir = -1; ms = 1200 } else if (dir < 0 && n === 0) { dir = 1; w = (w + 1) % words.length; ms = 300 } later(step, ms) }; step(); return null }),
      D('荧光笔', '<p class="mk">搜到的词会被<mark>刷亮</mark>一下</p>', (st) => { const m = $('.mk', st); const go = () => replayAnim(m, 'go'); later(go, 400); return go }),
      D('波浪字', `<div class="wv">${[...'BLOG!'].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('')}</div>`, (st) => { const w = $('.wv', st); const go = () => replayAnim(w, 'go'); w.addEventListener('pointerenter', go); return go }),
      D('波浪下划线', '<a class="wl" href="#/motion">悬停这里</a>', () => null),
    ]],
    ['彩蛋', [
      D('连点五下', '<button class="tap" type="button" aria-label="连点五下"></button><div class="taps"><i></i><i></i><i></i><i></i><i></i></div>', (st) => {
        const b = $('.tap', st), dots = $$('.taps i', st); let n = 0, timer = 0
        b.addEventListener('click', () => { n++; dots.forEach((d, i) => d.classList.toggle('on', i < n)); clearTimeout(timer); timer = setTimeout(() => { n = 0; dots.forEach((d) => d.classList.remove('on')) }, 2000); if (n >= 5) { const r = b.getBoundingClientRect(); stars(r.left + r.width / 2, r.top + r.height / 2, 12); n = 0; setTimeout(() => dots.forEach((d) => d.classList.remove('on')), 500) } })
        return null
      }),
      D('眨眼颜文字', '<div class="kao2">(｡•́︿•̀｡)</div>', (st) => { const k = $('.kao2', st); every(() => { k.textContent = '(｡-́︿-̀｡)'; setTimeout(() => { k.textContent = '(｡•́︿•̀｡)' }, 160) }, 2400); return null }),
    ]],
  ]

  function pageMotion() {
    const total = GALLERY.reduce((s, [, items]) => s + items.length, 0)
    return `<div class="mo">
      <div class="page-head" data-in><h1>动效</h1><span class="count">${GALLERY.length} 类 · ${total} 种</span></div>
      ${GALLERY.map(([cat, items], ci) => `<section class="mo-sec"><h2 data-in>${cat}<small>${items.length}</small></h2><div class="mo-grid">${items.map((d, di) => `<div class="demo" data-in data-demo="${ci}-${di}"><div class="stage">${d.html}</div><div class="demo__bar"><b>${d.name}</b><button class="replay" type="button" aria-label="重播 ${d.name}">${icon('replay')}</button></div></div>`).join('')}</div></section>`).join('')}
    </div>`
  }
  function initMotion() {
    $$('[data-demo]', view).forEach((el) => {
      const [ci, di] = el.dataset.demo.split('-').map(Number)
      const replay = GALLERY[ci][1][di].init($('.stage', el)) || null
      const btn = $('.replay', el)
      if (replay) btn.addEventListener('click', replay); else btn.hidden = true
    })
  }

  /* ---- live preview inside the admin home editor ------------------------------------------------------------------- */
  addEventListener('message', (e) => {
    const d = e.data
    if (!d || d.type !== 'home') return
    HOME = d.home
    if (!state.route || state.route.name !== 'home') return
    if (d.part === 'text') {
      const name = $('.name', view), tag = $('.tagline', view)
      if (name) { name.setAttribute('aria-label', HOME.name); name.innerHTML = nameHTML(); name.classList.remove('done', 'in'); void name.offsetWidth; name.classList.add('in'); later(() => { name.classList.remove('in'); name.classList.add('done') }, 1500) }
      if (tag) tag.textContent = HOME.tagline
      return
    }
    render(state.route)
    if (d.focus) { const b = $(`[data-block="${d.focus}"]`, view); if (b) b.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }) }
  })

  /* ---- sample chrome ---------------------------------------------------------------------------------------------- */
  const bar = $('.samplebar')
  const markBar = () => {
    const h = location.hash || '#/'
    $$('a', bar).forEach((a) => a.toggleAttribute('aria-current', a.getAttribute('href') === h || (a.getAttribute('href') === '#/post/spring' && h.startsWith('#/post/'))))
  }
  bar.addEventListener('click', (e) => { if (e.target.closest('[data-act="replay"]')) { render(parse()); scrollTo(0, 0) } })
  addEventListener('hashchange', () => { if (/^#h-/.test(location.hash)) return; navigate(false); markBar() })
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-post]')
    if (a && !e.metaKey && !e.ctrlKey) nameShared(a)
  })
  navigate(true)
  markBar()
  if (embed && parent !== window) parent.postMessage({ type: 'preview-ready' }, '*')
})()
