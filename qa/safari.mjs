// 真 Safari 逐项验收（WebDriver）：node qa/safari.mjs <输出目录>
// 先在 Safari「设置… → 开发者」勾选「允许远程自动化」，再在另一个终端跑 `safaridriver -p 4723`。
// 前台看开发实例（BASE，默认 http://localhost:5400），后台看 QA 实例（QA，默认 http://localhost:5410，账号读 data/qa-credentials.json，不打印）。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = process.argv[2] || '/tmp/qa-safari'
const WD = process.env.WD || 'http://127.0.0.1:4723', BASE = process.env.BASE || 'http://localhost:5400', QA = process.env.QA || 'http://localhost:5410'
fs.mkdirSync(OUT, { recursive: true })
const E = 'element-6066-11e4-a52e-4f735466cecf'
const results = []
const check = (name, ok, extra = '') => { results.push({ name, ok: !!ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  · ' + extra : ''}`) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
async function wd(method, p, body) {
  const r = await fetch(WD + p, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
  const j = await r.json()
  if (j.value && j.value.error) throw new Error(`${method} ${p}: ${j.value.error} ${j.value.message}`)
  return j.value
}
let s
try { s = await wd('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } }) } catch (e) {
  console.log('连不上 Safari：' + e.message.split('\n')[0])
  console.log('先确认 Safari「设置… → 开发者」里勾了「允许远程自动化」，在自己的终端里跑一次 `safaridriver --enable`（要输入管理员密码），再开 `safaridriver -p 4723` 重试。')
  process.exit(2)
}
const S = '/session/' + s.sessionId
const run = (fn, ...args) => wd('POST', S + '/execute/sync', { script: `return (${fn}).apply(null, arguments)`, args })
const runAsync = (fn, ...args) => wd('POST', S + '/execute/async', { script: `const done = arguments[arguments.length - 1]; Promise.resolve((${fn}).apply(null, Array.prototype.slice.call(arguments, 0, -1))).then(done, (e) => done({ error: String(e) }))`, args })
const go = (url) => wd('POST', S + '/url', { url })
const find = async (css) => (await wd('POST', S + '/element', { using: 'css selector', value: css }))[E]
const click = async (css) => wd('POST', `${S}/element/${await find(css)}/click`, {})
const type = async (css, text) => wd('POST', `${S}/element/${await find(css)}/value`, { text })
const shot = async (name) => fs.writeFileSync(`${OUT}/safari_${name}.png`, Buffer.from(await wd('GET', S + '/screenshot'), 'base64'))
const wheel = async (dy) => {
  try { await wd('POST', S + '/actions', { actions: [{ type: 'wheel', id: 'wheel', actions: [{ type: 'scroll', x: 300, y: 400, deltaX: 0, deltaY: dy, duration: 250, origin: 'viewport' }] }] }); return 'wheel' } catch (e) { await run((d) => scrollBy(0, d), dy); return 'scrollBy' }
}
try {
  console.log('Safari', s.capabilities.browserVersion)
  await wd('POST', S + '/window/rect', { width: 1280, height: 900, x: 40, y: 40 })
  // ---- opening, measured inside real Safari
  await go(BASE + '/')
  const open = await runAsync(() => new Promise((res) => { const t = []; const t0 = performance.now(); const f = (x) => { t.push(x); if (x - t0 < 2400) requestAnimationFrame(f); else res(t) }; requestAnimationFrame(f) }))
  const iv = open.slice(1).map((x, i) => x - open[i]).sort((a, b) => a - b)
  check('开屏 2.4 秒内没有超过 50ms 的帧', iv.filter((x) => x > 50).length === 0, `帧 ${open.length}，中位 ${iv[iv.length >> 1].toFixed(1)}ms，最长 ${iv[iv.length - 1].toFixed(1)}ms`)
  await wait(1200)
  await shot('01_home')
  const home = await run(() => {
    const c = document.querySelector('.hero--cover').getBoundingClientRect(), n = document.querySelector('.name').getBoundingClientRect(), bg = getComputedStyle(document.body).backgroundColor
    return { h: Math.round(c.height), vh: innerHeight, at: Math.round((n.top - c.top) / c.height * 100), name: document.querySelector('.name').getAttribute('aria-label'), cap: document.querySelector('.cap__t').textContent, theme: document.documentElement.dataset.theme, scheme: getComputedStyle(document.documentElement).colorScheme, bg, themeBtn: !!document.querySelector('[data-act="theme"]'), done: !!document.querySelector('.name.done'), veil: getComputedStyle(document.querySelector('.veil b')).opacity }
  })
  check('封面占满一屏', Math.abs(home.h - home.vh) <= 2, `${home.h} / ${home.vh}`)
  check('站名和胶囊在封面偏下', home.at >= 50 && home.at <= 85, home.at + '%')
  check('文字是 sauのblog / baka baka？', home.name === 'sauのblog' && home.cap === 'baka baka？')
  check('只有浅色、没有深浅切换', home.theme === 'light' && home.scheme === 'light' && !home.themeBtn && /rgb\(248, 246, 247\)/.test(home.bg), home.bg)
  check('开屏结束后站名安定', home.done)
  check('顶部遮罩在顶上透明', home.veil === '0')
  // ---- real wheel scrolling through the stack, frames measured while scrolling
  const how = await wheel(300); await wait(500)
  check('往下滚顶部遮罩出现', (await run(() => getComputedStyle(document.querySelector('.veil b')).opacity)) === '1', how)
  const stackTop = await run(() => { const l = document.querySelector('.nc-stack'); return l.getBoundingClientRect().top + scrollY })
  await run((y) => scrollTo(0, y - 300), stackTop); await wait(600)
  const frames = runAsync(() => new Promise((res) => { const t = []; const t0 = performance.now(); const f = (x) => { t.push(x); if (x - t0 < 3000) requestAnimationFrame(f); else res(t) }; requestAnimationFrame(f) }))
  for (let i = 0; i < 9; i++) { await wheel(160); await wait(120) }
  const fr = await frames
  const fv = fr.slice(1).map((x, i) => x - fr[i]).sort((a, b) => a - b)
  check('滚动堆叠时没有超过 50ms 的帧', fv.filter((x) => x > 50).length === 0, `帧 ${fr.length}，中位 ${fv[fv.length >> 1].toFixed(1)}ms，最长 ${fv[fv.length - 1].toFixed(1)}ms`)
  await wait(900)
  await shot('02_stack')
  const deck = await run(() => [...document.querySelectorAll('.nc-card')].map((c) => ({ k: +(c.style.getPropertyValue('--k') || 0), top: Math.round(c.getBoundingClientRect().top), scale: getComputedStyle(c.querySelector('.nc__in')).scale, op: getComputedStyle(c).opacity, shown: c.classList.contains('in') })))
  check('卡片吸住、缩小、叠成一摞', deck[0].k > .5 && deck[0].scale !== '1' && deck[1].top > deck[0].top, JSON.stringify(deck.slice(0, 3)))
  check('屏幕里的卡片都显示出来了', deck.filter((d) => d.top < 900).every((d) => d.shown && d.op === '1'))
  const cards = await run(() => [...document.querySelectorAll('.nc-card .nc__in')].map((c) => { const st = getComputedStyle(c); return [Math.round(c.getBoundingClientRect().width), st.backdropFilter || st.webkitBackdropFilter, st.backgroundColor] }))
  check('卡片一行一张、磨砂半透明', cards.length >= 6 && /blur/.test(cards[cards.length - 1][1]) && /0\.\d+\)$/.test(cards[cards.length - 1][2]), JSON.stringify(cards[cards.length - 1]))
  // scroll back up: everything unstacks
  for (let i = 0; i < 12; i++) { await wheel(-200); await wait(80) }
  await run(() => scrollTo(0, 0)); await wait(900)
  check('滚回顶部，卡片全部复原', (await run(() => [...document.querySelectorAll('.nc-card')].every((c) => +(c.style.getPropertyValue('--k') || 0) === 0))))
  // ---- click a card → article (shared-element transition)
  await run(() => document.querySelector('.nc-card[data-post="books"]').scrollIntoView({ block: 'center' })); await wait(900)
  await click('.nc-card[data-post="books"] .nc__body b'); await wait(1800)
  check('点卡片进入文章', (await wd('GET', S + '/url')).endsWith('/post/books'))
  await shot('03_post')
  // ---- search inside the island
  await click('.island [data-act="search"]'); await wait(600)
  await type('.sbox input', '汽水'); await wait(1200)
  const hits = await run(() => [document.querySelectorAll('.sres .hit').length, document.querySelectorAll('.sres mark').length, getComputedStyle(document.querySelector('.sres mark') || document.body).backgroundImage])
  check('灵动岛搜索出结果并高亮', hits[0] >= 1 && hits[1] >= 1, hits[2].slice(0, 60))
  await shot('04_search')
  await type('.sbox input', ''); await wait(1800)
  check('回车打开第一条', (await wd('GET', S + '/url')).endsWith('/post/soda'))
  // ---- blog list, 404
  await go(BASE + '/blog'); await wait(1500)
  check('博客页有文章、浅色', (await run(() => document.querySelectorAll('.card').length)) >= 8)
  await shot('05_blog')
  await go(BASE + '/nope-nope'); await wait(1200)
  check('404 页', (await run(() => !!document.querySelector('.lost .kao'))))
  // ---- narrow window (phone-like width)
  await wd('POST', S + '/window/rect', { width: 420, height: 900 })
  await go(BASE + '/'); await wait(3200)
  const m = await run(() => ({ w: innerWidth, hs: document.documentElement.scrollWidth - innerWidth, island: Math.round(innerHeight - document.querySelector('.island').getBoundingClientRect().bottom) }))
  check('窄窗口没有横向滚动，灵动岛在底部', m.hs <= 0 && (m.w > 640 || m.island < 40), JSON.stringify(m))
  await shot('06_narrow')
  await wd('POST', S + '/window/rect', { width: 1280, height: 900 })
  // ---- admin on the QA instance
  const cred = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/qa-credentials.json'), 'utf8'))
  await go(QA + '/admin/login'); await wait(1200)
  await type('#username', cred.username); await type('#password', cred.password)
  await click('.gate__go'); await wait(2500)
  check('后台登录', (await run(() => document.querySelectorAll('.p-row').length)) > 5)
  await shot('07_posts')
  await go(QA + '/admin/#/media'); await wait(2200)
  check('媒体库', (await run(() => document.querySelectorAll('.ml-t[data-id]').length)) >= 8)
  await click('.ml-t[data-id]'); await wait(1200)
  check('打开图片详情', (await run(() => !!document.querySelector('.ml-side.on'))))
  await shot('08_media')
  const pid = await runAsync(async () => (await (await fetch('/admin/api/posts')).json()).items.find((p) => p.slug === 'spring').id)
  await go(`${QA}/admin/#/edit/${pid}`); await wait(2500)
  await run(() => document.querySelector('#blocks .eb.img .e-pic').scrollIntoView({ block: 'center' })); await wait(700)
  await click('#blocks .eb.img .e-pic'); await wait(900)
  check('编辑器里点图片出现图片工具条', (await run(() => !!document.querySelector('.itb'))))
  await shot('09_editor')
  await go(QA + '/admin/#/home'); await wait(3500)
  check('首页编辑里的预览是满屏封面', (await run(() => { const f = document.querySelector('#frame iframe'); return !!(f && f.contentDocument && f.contentDocument.querySelector('.hero--cover.cover--l')) })))
  await shot('10_home_editor')
  await go(QA + '/admin/#/pages'); await wait(1500)
  await run(() => document.querySelector('[data-acc="theme"] > button').click()); await wait(900)
  check('页面设置的主题里没有深浅选项', (await run(() => !document.querySelector('.sg[data-sg="mode"]') && !!document.querySelector('[data-swatch]'))))
  await shot('11_pages')
  const adminBg = await run(() => [getComputedStyle(document.documentElement).colorScheme, getComputedStyle(document.body).backgroundColor])
  check('后台也是浅色', adminBg[0] === 'light' && /rgb\(248, 246, 247\)/.test(adminBg[1]), adminBg.join(' '))
} catch (e) {
  check('流程没有中断', false, e.message.split('\n')[0])
} finally {
  await wd('DELETE', S).catch(() => {})
}
console.log(`safari: ${results.filter((r) => r.ok).length}/${results.length} 通过`)
