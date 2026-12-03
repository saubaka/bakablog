// The capsules on the site (site.js "a word in a capsule"): what a reader sees when something does not work.
//   node qa/perf/capsules.mjs <out dir> [mobile]       (reads only; BASE defaults to the QA site)
// The words show in the island (or under the search box); they are read here from #say, which a screen reader hears.
// Network cut (Network.emulateNetworkConditions), a server answering 502 / 500, no answer at all (a request held back),
// and a clipboard that refuses. For each: the words in the capsule, and that the page stays as it should.
import { mkdirSync, writeFileSync } from 'node:fs'
import { launch, goto, evaluate, sleep, BASE } from './cdp.mjs'

const OUT = process.argv[2] || 'capsules-out'
const MOBILE = process.argv.includes('mobile')
mkdirSync(OUT, { recursive: true })
const c = await launch(MOBILE ? { width: 390, height: 844, mobile: true } : { width: 1280, height: 800 })
await c.send('Network.enable')
const offline = (on) => c.send('Network.emulateNetworkConditions', { offline: on, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
const shot = async (name) => { const r = await c.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${OUT}/${name}.png`, Buffer.from(r.data, 'base64')) }
/* the capsules shown since the last call (a watcher records each one as it is added) */
const WATCH = `(() => { window.__caps = []; const isle = document.querySelector('.island'); new MutationObserver(() => { const w = document.querySelector('#say').textContent; if (!w) return; const bad = isle.dataset.face === 'search' ? !!document.querySelector('.sres .s-note.bad') : isle.classList.contains('is-bad'); __caps.push((bad ? '✗ ' : '✓ ') + w) }).observe(document.querySelector('#say'), { childList: true, characterData: true, subtree: true }) })()`
const caps = async () => { const v = await evaluate(c, 'window.__caps ? __caps.splice(0) : []'); return v }
const state = () => evaluate(c, `({ path: location.pathname, page: document.querySelector('#view').dataset.page, leaving: document.querySelector('#view').classList.contains('v-leave'), opacity: +getComputedStyle(document.querySelector('#view')).opacity, hidden: [...document.querySelectorAll('[data-art]')].filter((e) => e.style.visibility === 'hidden').length, flying: document.querySelectorAll('.fly').length })`)
const results = []
const check = (name, ok, info) => { results.push({ name, ok, info }); console.log(`${ok ? '✓' : '✗'} ${name}${info ? '  ' + JSON.stringify(info) : ''}`) }

/* held requests: every request matching a pattern is answered by hand */
let rule = null
await c.send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] })
c.on('Fetch.requestPaused', async (p) => {
  const r = rule && rule(p.request)
  if (!r) return c.send('Fetch.continueRequest', { requestId: p.requestId }).catch(() => {})
  if (r.hold) return /* never answered */
  if (r.fail) return c.send('Fetch.failRequest', { requestId: p.requestId, errorReason: 'InternetDisconnected' }).catch(() => {})
  c.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: r.status, responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }], body: Buffer.from(r.body).toString('base64') }).catch(() => {})
})

await goto(c, BASE + '/blog', 2500)
await evaluate(c, WATCH)

/* 1. the connection goes and comes back */
await offline(true); await sleep(400)
check('断网时弹「网络断开了」', JSON.stringify(await caps()) === JSON.stringify(['✗ 网络断开了']))
await shot('1-offline')

/* 2. a page that does not open while offline: the blog stays, nothing left faded or hidden */
await sleep(4300)
await evaluate(c, `document.querySelector('.card:not(.no-art) h2').click()`)
await sleep(1200)
let s = await state()
check('断网点文章：留在博客页，页面恢复，图片回原位', s.path === '/blog' && s.page === 'blog' && !s.leaving && s.opacity === 1 && !s.hidden && !s.flying, s)
check('弹「页面没打开」', JSON.stringify(await caps()) === JSON.stringify(['✗ 页面没打开']))
await shot('2-nav-offline')

/* 3. load more while offline: the button comes back, no stand-ins left, nothing added */
await sleep(4300)
const before = await evaluate(c, `document.querySelectorAll('#list .card').length`)
await evaluate(c, `document.querySelector('[data-act="more"]').scrollIntoView({ block: 'center' }); document.querySelector('[data-act="more"]').click()`)
await sleep(1500)
s = await evaluate(c, `({ cards: document.querySelectorAll('#list .card').length, skel: document.querySelectorAll('.skel-card').length, disabled: document.querySelector('[data-act="more"]').disabled, busy: document.querySelector('[data-act="more"]').getAttribute('aria-busy') })`)
check('断网加载更多：按钮复原、没有残留占位、列表不变', s.cards === before && s.skel === 0 && !s.disabled && !s.busy, s)
check('弹「没加载出来」', JSON.stringify(await caps()) === JSON.stringify(['✗ 没加载出来']))
await shot('3-more-offline')

/* 4. search while offline: said once, not at every key */
await sleep(4300)
await evaluate(c, `document.querySelector('.island [data-act="search"]').click()`)
await sleep(400)
for (const q of ['s', 'sq', 'sql']) { await evaluate(c, `(() => { const i = document.querySelector('.sbox input'); i.value = ${JSON.stringify(q)}; i.dispatchEvent(new Event('input', { bubbles: true })) })()`); await sleep(600) }
check('断网搜索：只弹一次「搜索没连上」', JSON.stringify(await caps()) === JSON.stringify(['✗ 搜索没连上']))
await shot('4-search-offline')

/* back online */
await offline(false); await sleep(500)
check('恢复时弹「网络恢复了」', JSON.stringify(await caps()) === JSON.stringify(['✓ 网络恢复了']))
await evaluate(c, `(() => { const i = document.querySelector('.sbox input'); i.value = 'sqlite'; i.dispatchEvent(new Event('input', { bubbles: true })) })()`)
await sleep(900)
check('恢复后搜索有结果、不再弹', (await evaluate(c, `document.querySelectorAll('.sres .hit').length`)) > 0 && (await caps()).length === 0)
await evaluate(c, `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`)
await sleep(600)
await evaluate(c, `document.querySelector('[data-act="more"]').click()`)
await sleep(2000)
check('恢复后加载更多照常', (await evaluate(c, `document.querySelectorAll('#list .card').length`)) > before)

/* 5. the server down behind Cloudflare (a 502 page that is not the site's) */
await evaluate(c, 'scrollTo(0, 0)'); await sleep(4300)
rule = (r) => /\/post\//.test(r.url) && r.headers['X-Requested-With'] ? { status: 502, body: '<html><body>Bad gateway</body></html>' } : null
await evaluate(c, `document.querySelector('.card:not(.no-art) h2').click()`)
await sleep(1200)
s = await state()
check('服务器 502：留在博客页并弹「页面没打开」', s.path === '/blog' && !s.leaving && s.opacity === 1 && !s.hidden && JSON.stringify(await caps()) === JSON.stringify(['✗ 页面没打开']), s)

/* 6. load more answered with an error page: not put into the list */
await sleep(4300)
rule = (r) => /\/blog\/more/.test(r.url) ? { status: 500, body: '<div class="lost">出错了</div>' } : null
await goto(c, BASE + '/blog', 2500); await evaluate(c, WATCH)
await evaluate(c, `document.querySelector('[data-act="more"]').click()`)
await sleep(1500)
s = await evaluate(c, `({ cards: document.querySelectorAll('#list .card').length, lost: document.querySelectorAll('#list .lost').length, skel: document.querySelectorAll('.skel-card').length, disabled: document.querySelector('[data-act="more"]').disabled })`)
check('加载更多遇到 500：不把错误页塞进列表、按钮复原', s.lost === 0 && s.skel === 0 && !s.disabled, s)
check('弹「没加载出来」', JSON.stringify(await caps()) === JSON.stringify(['✗ 没加载出来']))

/* 7. no answer at all: after 15 s it gives up and says so */
await sleep(4300)
rule = (r) => /\/post\//.test(r.url) && r.headers['X-Requested-With'] ? { hold: true } : null
const t0 = Date.now()
await evaluate(c, `document.querySelector('.card:not(.no-art) h2').click()`)
let said = []
while (Date.now() - t0 < 18000 && !said.length) { await sleep(250); said = await caps() }
s = await state()
check('一直没回应：约 15 秒后留在原页并弹「页面没打开」', s.path === '/blog' && !s.leaving && JSON.stringify(said) === JSON.stringify(['✗ 页面没打开']), { after: Math.round((Date.now() - t0) / 1000) + 's', ...s })
rule = null

/* 8. going back while offline: the address bar shows the page on screen again */
await sleep(4300)
await evaluate(c, `document.querySelector('.card:not(.no-art) h2').click()`)
await sleep(2500)
const post = (await state()).path
await offline(true); await sleep(300); await caps()
await evaluate(c, 'history.back()')
await sleep(1500)
s = await state()
check('断网时按后退：内容和地址栏都还是这篇文章', s.path === post && s.page === 'post' && !s.leaving && s.opacity === 1, s)
check('弹「页面没打开」', JSON.stringify(await caps()) === JSON.stringify(['✗ 页面没打开']))
await offline(false); await sleep(400); await caps()

/* 9. copying code: a clipboard that refuses both ways */
await goto(c, BASE + '/post/spring', 2500); await evaluate(c, WATCH)
const hasCode = await evaluate(c, `!!document.querySelector('.copy')`)
if (hasCode) {
  await evaluate(c, `navigator.clipboard.writeText = () => Promise.reject(new Error('no')); document.execCommand = () => false; document.querySelector('.copy').click()`)
  await sleep(600)
  const label = await evaluate(c, `document.querySelector('.copy span').textContent`)
  check('复制失败：按钮不显示「已复制」，弹「没复制上」', label === '复制' && JSON.stringify(await caps()) === JSON.stringify(['✗ 没复制上']), { label })
  await shot('9-copy-failed')
  await sleep(4300)
  await evaluate(c, `navigator.clipboard.writeText = () => Promise.resolve(); document.querySelector('.copy').click()`)
  await sleep(500)
  check('复制成功：按钮显示「已复制」，不弹', (await evaluate(c, `document.querySelector('.copy span').textContent`)) === '已复制' && (await caps()).length === 0)
} else check('复制：/post/spring 里没有代码块', false)

/* 10. pictures that could not come while the network was gone are asked for again when it is back */
/* the pictures are in the cache by now: without it they have to be asked for */
await c.send('Network.setCacheDisabled', { cacheDisabled: true })
rule = (r) => /\/media\//.test(r.url) ? { fail: true } : null
await goto(c, BASE + '/blog', 3000); await evaluate(c, WATCH)
const broken = await evaluate(c, `(() => { const b = [...document.querySelectorAll('.lze > img.lz')]; b.forEach((i) => { i.dataset.wasBroken = '1' }); return b.length })()`)
check('图片请求失败时停在静止的浅蓝（没有裂图）', broken > 0, { broken })
await shot('10-pictures-failed')
rule = null
await offline(true); await sleep(300); await offline(false)
await sleep(2500)
s = await evaluate(c, `(() => { const was = [...document.querySelectorAll('img[data-was-broken]')]; return { broken: document.querySelectorAll('.lze > img.lz').length, was: was.length, back: was.filter((i) => i.complete && i.naturalWidth && !i.parentElement.matches('.lzw, .lze')).length } })()`)
check('网络恢复后，失败的图片都自动重新加载出来', s.broken === 0 && s.was > 0 && s.back === s.was, s)
await caps()
await shot('10-pictures-back')
await c.send('Network.setCacheDisabled', { cacheDisabled: false })

writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 1))
const bad = results.filter((r) => !r.ok).length
console.log(bad ? `${bad} 项没过` : `全部 ${results.length} 项通过`)
await c.close()
process.exit(bad ? 1 : 0)
