// Page changes, frame by frame: how soon the next page shows once it is there, in what order its blocks and their parts
// come in, whether anything comes in twice, and whether the screen stands empty or a spinner holds it back. Times are
// not judged: the theme's motion is as long as it is (it is not to be shortened to make a page settle sooner).
//   node qa/perf/entrance.mjs [site|admin|all] [mobile]      (reads only; BASE defaults to the QA site)
//   DELAY=<ms> holds every page and data answer back that long (static files and pictures are not held), e.g. 300, 1600.
//   REDUCED=1 asks for less motion. The admin logs in with the QA account (data/qa-credentials.json, or QA_CRED=<file>).
// For each page change, from the click:
//   答复   when the answer came (the page, or the admin's data); 0 when it was drawn from what the site kept
//   首块   how long after the answer the first block of the next page showed (the old page goes then, and the next one
//          comes 90 ms later; nothing should wait for a fade to end or a spinner to have been seen): at most 250 ms
//   空白   the longest stretch with nothing of either page on screen before the next one showed: the old page stays
//          until the answer (up to 1.2 s), so with an answer within that at most 60 ms
//   落定   when the last block or part on screen had come in, from the answer (shown, not judged)
//   颠倒   a block lower down showing more than 60 ms before a block above it, or a part before a part above it in the
//          same block (none). Parts of blocks side by side are not compared: the block on the right comes 70 ms after the
//          one on its left (the numbers of the dashboard 120 ms), so its first row may come after the left one's second
//          (a wave across the row, by design). A picture a card's picture is flying into is not compared either: the
//          flying copy is there in its place
//   回闪   a block or part shown and then hidden again while on screen (none)
//   两次   a block or part that came in more than once, from hidden to shown (none: one way in each)
//   转圈   the spinner: never for an answer under 280 ms; gone within 300 ms of the next page showing
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { launch, goto, evaluate, sleep, BASE } from './cdp.mjs'

const which = process.argv[2] || 'all', mobile = process.argv.includes('mobile')
const DELAY = Number(process.env.DELAY || 0), REDUCED = !!process.env.REDUCED

/* the sampler, put in the page before each change: every frame, every block ([data-in], the editor, the home cover) in
   the page boxes (#view / #av, the old one pinned while it fades included) */
const SAMPLER = `window.__ent = (() => {
  const t0 = performance.now(), sel = location.pathname.startsWith('/admin') ? '#av' : '#view'
  const UNIT = '[data-in], [data-in] :is(h1, h2, h3, p, small, b, time, button, .btn, .art, .meta, .st, .chip, .f, .row2, .dash-post, .stat), .e, .hero'
  const old = new WeakSet(); document.querySelectorAll(sel + ' *').forEach((e) => old.add(e))
  const recs = new Map(), ring = []
  let stop = false, first = -1, gap = 0, run = 0, last = 0
  const eff = (el) => { let v = 1; for (let a = el; a && a.nodeType === 1; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.visibility === 'hidden' || cs.display === 'none') return 0; v *= +cs.opacity } return v }
  const frame = () => {
    if (stop) return
    const t = performance.now() - t0, vh = innerHeight
    let any = false
    for (const p of document.querySelectorAll(sel)) for (const el of p.querySelectorAll(UNIT)) {
      const r = el.getBoundingClientRect(), on = r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < vh
      const o = on ? eff(el) : 0
      if (o > .05) any = true
      if (old.has(el)) continue
      let x = recs.get(el)
      if (!x) recs.set(el, x = { seen: -1, full: -1, dip: false, top: 0, left: 0, o: 0, low: true, rises: 0, owner: el.matches('[data-in]') ? null : el.closest('[data-in]') })
      if (el.closest('[data-land]')) x.land = true
      if (o > .05 && x.seen < 0) { x.seen = t; x.top = r.top; x.left = r.left; if (first < 0) first = t }
      if (o > .97 && x.full < 0) x.full = t
      if (x.seen >= 0 && on && o < .05 && x.o >= .05) x.dip = true
      if (o < .05) x.low = true; else if (o > .5 && x.low && on) { x.rises++; x.low = false }
      x.o = o
    }
    if (first < 0) { run = any ? 0 : run + (t - last); gap = Math.max(gap, run) }
    last = t
    const s = document.querySelector('.av-load__ring, .v-load__ring')
    if (s && !s.closest('[hidden]') && eff(s) > .05) ring.push(Math.round(t))
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  return {
    stop() {
      stop = true
      const answers = performance.getEntriesByType('resource').filter((e) => e.startTime >= t0 - 5 && e.startTime < t0 + 80 && (e.initiatorType === 'fetch' || e.initiatorType === 'xmlhttprequest') && !/^\\/(static|media|og)\\//.test(new URL(e.name).pathname)).map((e) => e.responseEnd - t0)
      const units = [...recs].filter(([, x]) => x.seen >= 0)
      const inv = []
      for (const [a, x] of units) for (const [b, y] of units) {
        if (x.land || y.land || x.owner !== y.owner) continue
        if (x.top > y.top + 20 && x.seen < y.seen - 60 && !a.contains(b) && !b.contains(a)) inv.push((a.className || a.tagName) + ' / ' + (b.className || b.tagName))
      }
      return { answer: answers.length ? Math.round(Math.min(...answers)) : 0, first: Math.round(first), gap: Math.round(gap),
        settle: Math.round(Math.max(-1, ...units.map(([, x]) => x.full))), inv, dips: units.filter(([, x]) => x.dip).length, twice: units.filter(([, x]) => x.rises > 1).length, ring: ring.length ? [ring[0], ring[ring.length - 1]] : null }
    },
  }
})(); 0`

const SITE_STEPS = [
  ['首页→博客', `document.querySelector('.island a[data-nav="blog"]').click()`],
  ['博客→文章', `document.querySelector('#list .card').click()`],
  ['文章→返回', `document.querySelector('.back').click()`],
  ['博客→首页', `document.querySelector('.island a[data-nav="home"]').click()`],
  ['首页→置顶', `document.querySelector('.pku').click()`, `document.querySelector('.pku').scrollIntoView({ block: 'center' })`],
  ['文章→下一篇', `document.querySelector('.around a').click()`, `document.querySelector('.around').scrollIntoView({ block: 'center' })`],
  ['浏览器后退', `history.back()`],
]
const ADMIN_STEPS = ['posts', 'media', 'home', 'pages', 'theme', 'seo', 'about', 'dashboard'].map((k) => [`菜单 ${k}`, `document.querySelector('.rail__nav a[data-nav="${k}"]').click()`])
  .concat([['文章', `document.querySelector('.rail__nav a[data-nav="posts"]').click()`], ['文章→编辑器', `document.querySelector('#plist .p-row[data-id]').click()`], ['编辑器→文章', `document.querySelector('.e-top a[href="#/posts"]').click()`]])

let failed = 0
async function steps(c, name, list, admin) {
  for (const [label, act, pre] of list) {
    if (pre) { await evaluate(c, pre); await sleep(700) }
    await sleep(500)
    await evaluate(c, SAMPLER)
    await evaluate(c, `(() => { ${act} })()`)
    await sleep(1900 + DELAY)
    const r = await evaluate(c, 'window.__ent.stop()')
    const bad = []
    if (r.first < 0) bad.push('没有出现')
    else {
      if (r.first - r.answer > 250) bad.push('等了')
      if (r.answer < 1200 && r.gap > 60) bad.push('空白')
    }
    if (r.inv.length) bad.push('颠倒')
    if (r.dips) bad.push('回闪')
    if (r.twice) bad.push('两次')
    if (r.ring && (r.answer < 280 || r.ring[1] > r.first + 300)) bad.push('转圈')
    if (bad.length) failed++
    console.log(`${bad.length ? '✗' : '✓'} ${name.padEnd(5)} ${label.padEnd(9)} 答复 ${r.answer}ms  首块 +${r.first - r.answer}ms  空白 ${r.gap}ms  落定 +${r.settle - r.answer}ms  颠倒 ${r.inv.length}  回闪 ${r.dips}  两次 ${r.twice}  转圈 ${r.ring ? r.ring.join('–') + 'ms' : '—'}${bad.length ? '  ← ' + bad.join(' ') : ''}${r.inv.length ? '  ' + r.inv.slice(0, 2).join('; ') : ''}`)
  }
}

async function open() {
  const c = await launch(mobile ? { width: 390, height: 844, mobile: true } : { width: 1440, height: 900 })
  if (REDUCED) await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  if (DELAY) {
    await c.send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] })
    c.on('Fetch.requestPaused', (p) => {
      const u = new URL(p.request.url), go = () => c.send('Fetch.continueRequest', { requestId: p.requestId }).catch(() => {})
      if (u.origin === new URL(BASE).origin && !/^\/(static|media|og)\//.test(u.pathname) && u.pathname !== '/favicon.ico') setTimeout(go, DELAY); else go()
    })
  }
  return c
}

if (which === 'site' || which === 'all') {
  const c = await open()
  await goto(c, BASE + '/', 3500)
  if (!(await evaluate(c, `!!document.querySelector('.island a[data-nav="blog"]')`))) { console.log(`${BASE} did not load (is the QA site running?)`); process.exit(2) }
  await steps(c, 'site', SITE_STEPS, false)
  await c.close()
}
if (which === 'admin' || which === 'all') {
  const c = await open()
  const cred = JSON.parse(readFileSync(process.env.QA_CRED || fileURLToPath(new URL('../../data/qa-credentials.json', import.meta.url)), 'utf8'))
  await goto(c, BASE + '/admin/login', 1200 + DELAY)
  await evaluate(c, `(() => { const f = document.querySelector('form'); f.username.value = ${JSON.stringify(cred.username)}; f.password.value = ${JSON.stringify(cred.password)}; f.submit() })()`)
  await sleep(3500 + 2 * DELAY)
  await steps(c, 'admin', ADMIN_STEPS, true)
  await c.close()
}
console.log(failed ? `${failed} 处不合格` : '全部合格')
process.exit(failed ? 1 : 0)
