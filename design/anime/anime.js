// 样张 · 二次元首页的交互。数据都是写死的样例。
(() => {
  const $ = (s, r = document) => r.querySelector(s)
  const $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const root = document.documentElement
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const phone = () => innerWidth <= 760
  const store = {
    get (k) { try { return localStorage.getItem(k) } catch (e) { return null } },
    set (k, v) { try { localStorage.setItem(k, v) } catch (e) { /* private mode */ } }
  }
  const rand = (a, b) => a + Math.random() * (b - a)
  const pick = (a) => a[Math.floor(Math.random() * a.length)]
  const chars = (s) => Array.from(s)

  const POSTS = [
    { t: '夏天最后一瓶汽水', d: '11.12', img: 'soda' },
    { t: '用 SQLite 做中文全文搜索', d: '11.08', img: null },
    { t: '给按钮加一点弹性', d: '11.03', img: 'spring' },
    { t: '周末去海边看日落', d: '10.27', img: 'sunset' },
    { t: '一个人的读书会：十月', d: '10.20', img: 'books' },
    { t: '手冲咖啡的第 30 天', d: '10.06', img: 'coffee' },
    { t: '写给半年后的自己', d: '09.28', img: 'stars' },
    { t: '城市夜跑地图', d: '09.02', img: 'run' }
  ]
  const COLORS = ['var(--primary)', 'var(--a1)', 'var(--a2)', 'var(--a3)']

  /* ---- boot ---------------------------------------------------------------------------------------------------- */
  const boot = $('.boot')
  const t = $('.boot__t')
  t.innerHTML = chars(t.textContent).map((c, i) => `<span style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('')
  let booted = false
  try { booted = sessionStorage.getItem('an-boot') === '1'; sessionStorage.setItem('an-boot', '1') } catch (e) { /* ignore */ }
  const start = () => { document.querySelector('.hero').classList.add('enter') }
  if (booted || calm || root.dataset.noboot) { boot.classList.add('gone'); start() } else setTimeout(() => { boot.classList.add('gone'); start() }, 1000)

  /* ---- petals ------------------------------------------------------------------------------------------------ */
  const petals = $('.petals')
  const petalBtn = $('[data-act="petal"]')
  const setPetals = (on) => {
    petalBtn.setAttribute('aria-pressed', String(on))
    petals.innerHTML = ''
    if (!on || calm) return
    const n = phone() ? 12 : 20
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span')
      p.className = 'petal'
      p.style.cssText = `--x:${rand(0, 100)}%;--t:${rand(9, 16)}s;--dl:${rand(-16, 0)}s;--s:${rand(12, 22)}px;--pk:${pick(['var(--a3)', 'var(--a3)', 'var(--ball-w)', 'var(--a1)'])}`
      p.innerHTML = `<i>${pick(['✿', '❀', '✿'])}</i>`
      petals.append(p)
    }
  }
  petalBtn.addEventListener('click', () => { const on = petalBtn.getAttribute('aria-pressed') !== 'true'; setPetals(on); store.set('an-petal', on ? '1' : '0') })
  setPetals(new URLSearchParams(location.search).get('petal') === '1' || store.get('an-petal') === '1')

  /* ---- hero: parallax, stars ------------------------------------------------------------------------------------ */
  const hero = $('.hero')
  const bg = $('.hero__bg')
  const stars = $('.hero__stars')
  for (let i = 0; i < 22; i++) {
    const s = document.createElement('span')
    s.textContent = pick(['✦', '✧', '·', '✦'])
    s.style.cssText = `left:${rand(2, 98)}%;top:${rand(4, 96)}%;--s:${rand(8, 16)}px;--t:${rand(2, 4.5)}s;--dl:${rand(-4, 0)}s`
    stars.append(s)
  }
  let ticking = false
  addEventListener('scroll', () => {
    if (ticking) return
    ticking = true
    requestAnimationFrame(() => {
      const y = scrollY
      if (!calm && y < hero.offsetHeight) bg.style.setProperty('--py', (y * 0.35).toFixed(1) + 'px')
      topBtn.classList.toggle('show', y > 640)
      ticking = false
    })
  }, { passive: true })

  /* ---- danmaku ------------------------------------------------------------------------------------------------- */
  const dmLayer = $('.dm')
  const DM = ['前排围观 (ﾉ>ω<)ﾉ', '好可爱的站！', '更新了更新了', '汽水 +1', '今天也来打卡 ✓', '♡♡♡', '弹簧曲线好评', '夜跑一起吗', 'ヾ(≧▽≦*)o', '日落好美',
    ...POSTS.slice(0, 5).map((p) => '《' + p.t + '》')]
  const laneFree = [0, 0, 0, 0]
  const laneSpeed = [104, 92, 112, 98]
  let heroSeen = true, dmTimer = null
  function shoot () {
    if (document.hidden || !heroSeen) return
    const lanes = phone() ? 3 : 4
    const now = performance.now()
    const free = [...Array(lanes).keys()].filter((l) => laneFree[l] <= now)
    if (!free.length) return
    const lane = pick(free)
    const p = document.createElement('span')
    const r = Math.random()
    p.className = 'dm__p' + (r < 0.14 ? ' dm__p--hi' : r < 0.24 ? ' dm__p--y' : r < 0.32 ? ' dm__p--pk' : '')
    p.textContent = pick(DM)
    p.style.setProperty('--lane', lane)
    dmLayer.append(p)
    const w = p.offsetWidth, W = hero.offsetWidth
    const speed = laneSpeed[lane]
    const dur = (W + w) / speed * 1000
    laneFree[lane] = now + (w + rand(60, 220)) / speed * 1000
    p.animate([{ transform: `translateX(${W}px)` }, { transform: `translateX(${-w - 10}px)` }], { duration: dur, easing: 'linear' }).finished.then(() => p.remove(), () => p.remove())
  }
  if (!calm) {
    for (let i = 0; i < 3; i++) setTimeout(shoot, 1200 + i * 500)
    dmTimer = setInterval(shoot, 1100)
    new IntersectionObserver(([e]) => { heroSeen = e.isIntersecting }).observe(hero)
  }

  /* ---- particles ----------------------------------------------------------------------------------------------- */
  function burst (x, y, n = 6, glyphs = ['♡', '✦', '✧', '★', '♪'], spread = 70) {
    if (calm) return
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span')
      s.className = 'pfx'
      s.textContent = pick(glyphs)
      s.style.setProperty('--c', pick(COLORS))
      s.style.setProperty('--s', rand(12, 20) + 'px')
      document.body.append(s)
      const a = rand(0, Math.PI * 2), r = rand(spread * 0.5, spread)
      s.animate([
        { transform: `translate(${x - 8}px, ${y - 8}px) scale(.4)`, opacity: 1 },
        { transform: `translate(${x - 8 + Math.cos(a) * r}px, ${y - 8 + Math.sin(a) * r - 18}px) scale(1) rotate(${rand(-40, 40)}deg)`, opacity: 0 }
      ], { duration: rand(600, 900), easing: 'cubic-bezier(.22,1,.36,1)' }).finished.then(() => s.remove(), () => s.remove())
    }
  }
  function confetti (x, y, n = 28) {
    if (calm) return
    for (let i = 0; i < n; i++) {
      const c = document.createElement('i')
      c.className = 'conf'
      c.style.setProperty('--c', pick(COLORS))
      document.body.append(c)
      const a = rand(-Math.PI * 0.95, -Math.PI * 0.05), v = rand(120, 260)
      const dx = Math.cos(a) * v, dy = Math.sin(a) * v
      c.animate([
        { transform: `translate(${x}px, ${y}px) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${x + dx * 0.7}px, ${y + dy * 0.8}px) rotate(${rand(180, 540)}deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${x + dx}px, ${y + dy * 0.2 + 220}px) rotate(${rand(540, 900)}deg)`, opacity: 0 }
      ], { duration: rand(1100, 1600), easing: 'cubic-bezier(.2,.7,.4,1)' }).finished.then(() => c.remove(), () => c.remove())
    }
  }
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('.poke, .gm__knob, input, textarea')) return
    burst(e.clientX, e.clientY, 5)
  })

  /* ---- tilt + glare -------------------------------------------------------------------------------------------- */
  if (matchMedia('(hover: hover)').matches && !calm) {
    $$('[data-tilt]').forEach((el) => {
      const max = el.classList.contains('pick') ? 5 : 7
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect()
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height
        el.classList.add('live')
        el.style.setProperty('--ry', ((px - 0.5) * max * 2).toFixed(2) + 'deg')
        el.style.setProperty('--rx', ((0.5 - py) * max * 2).toFixed(2) + 'deg')
        el.style.setProperty('--mx', (px * 100).toFixed(1) + '%')
        el.style.setProperty('--my', (py * 100).toFixed(1) + '%')
        el.style.setProperty('--hx', (100 - px * 100).toFixed(1) + '%')
      })
      el.addEventListener('pointerleave', () => { el.classList.remove('live'); el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg') })
    })
  }

  /* ---- count up, entrance -------------------------------------------------------------------------------------- */
  const io = new IntersectionObserver((list) => {
    list.forEach((e) => {
      if (!e.isIntersecting) return
      const el = e.target
      io.unobserve(el)
      el.classList.add('in')
      setTimeout(() => el.removeAttribute('data-rise'), 1600)
    })
  }, { rootMargin: '0px 0px -8% 0px' })
  $$('[data-rise]').forEach((el) => io.observe(el))

  /* ---- back to top --------------------------------------------------------------------------------------------- */
  const topBtn = $('.top')
  topBtn.addEventListener('click', () => {
    topBtn.classList.add('fly')
    scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' })
    setTimeout(() => topBtn.classList.remove('fly', 'show'), 800)
  })
})()
