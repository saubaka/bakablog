// Pictures on their way (site.css "pictures on their way", site.js "pictures"): what a reader sees while pictures load,
// and whether a picture seen once is ever fetched again.
//   node qa/perf/pics.mjs <out dir> [path, default /post/post-1] [mobile]     BASE=http://localhost:5400 for the dev site
// 1. cold: every /media/ request is held back (DELAY ms, a little more for each one), screenshots at set moments and
//    the state of every picture box every 100 ms: waiting (.lzw), light passing (.lzv, only on screen), settling (.lzi /
//    .lzq), broken (.lze); whether the lights run in step; whether a light runs on a box out of sight.
// 2. warm: the same page opened again, then reloaded, then left and come back to inside the site: how many pictures
//    went to the network (none should), and whether any box showed the blue.
// 3. the browser quit and opened again on the same profile: the pictures come from its disk cache, none from the network.
// Read only: writes nothing to the site.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { launch, evaluate, sleep, BASE } from './cdp.mjs'

const OUT = process.argv[2] || 'pics-out'
const PATH = process.argv[3] && process.argv[3] !== 'mobile' ? process.argv[3] : '/post/post-1'
const MOBILE = process.argv.includes('mobile')
const DELAY = +(process.env.DELAY || 1400)
mkdirSync(OUT, { recursive: true })
const PROFILE = mkdtempSync(join(tmpdir(), 'blog-pics-'))
const SIZE = MOBILE ? { width: 390, height: 844, mobile: true } : { width: 1280, height: 800 }

/* every request for a picture, and where its answer came from */
let log = []
let c
async function open() {
  c = await launch({ ...SIZE, profile: PROFILE })
  await c.send('Network.enable')
  c.on('Network.requestWillBeSent', (p) => { if (/\/media\//.test(p.request.url)) log.push({ id: p.requestId, url: p.request.url.replace(/^https?:\/\/[^/]+/, ''), from: 'network' }) })
  c.on('Network.requestServedFromCache', (p) => { const r = log.find((x) => x.id === p.requestId); if (r) r.from = 'memory' })
  c.on('Network.responseReceived', (p) => { const r = log.find((x) => x.id === p.requestId); if (r) { if (p.response.fromDiskCache) r.from = 'disk'; r.status = p.response.status; r.cc = p.response.headers['cache-control'] || p.response.headers['Cache-Control'] } })
}
await open()
const net = () => log.filter((x) => x.from === 'network')

const STATE = `(() => {
  const boxes = [...document.querySelectorAll('img.lz')].map((im) => im.parentElement)
  const vh = innerHeight, n = (k) => boxes.filter((b) => b.classList.contains(k)).length
  const offLight = boxes.filter((b) => { const r = b.getBoundingClientRect(); return b.classList.contains('lzv') && (r.bottom <= 0 || r.top >= vh) }).length
  /* the lights in step: each sweep's place in its 2.4 s round */
  const sweeps = document.getAnimations().filter((a) => a.animationName === 'lz-sweep' && a.playState === 'running').map((a) => Math.round(((a.currentTime - a.effect.getTiming().delay) % 2400 + 2400) % 2400))
  const spread = sweeps.length ? Math.max(...sweeps.map((s) => Math.min(Math.abs(s - sweeps[0]), 2400 - Math.abs(s - sweeps[0])))) : 0
  return { t: Math.round(performance.now()), all: boxes.length, wait: n('lzw'), light: n('lzv'), settle: n('lzi'), quick: n('lzq'), broken: n('lze'), offLight, sweeps: sweeps.length, spread }
})()`

async function shot(name) {
  const r = await c.send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(`${OUT}/${name}.png`, Buffer.from(r.data, 'base64'))
}

/* ---- 1. cold ---- */
await c.send('Fetch.enable', { patterns: [{ urlPattern: '*/media/*', requestStage: 'Request' }] })
let held = 0
c.on('Fetch.requestPaused', async (p) => { const k = held++; await sleep(DELAY + k * 90); c.send('Fetch.continueRequest', { requestId: p.requestId }).catch(() => {}) })
const states = []
const t0 = Date.now()
await c.send('Page.navigate', { url: BASE + PATH })
const marks = [250, 600, 1100, 1500, 1750, 1900, 2050, 2300, 2700, 3400, 4500]
let mi = 0
while (Date.now() - t0 < 5200) {
  const dt = Date.now() - t0
  try { states.push({ dt, ...(await evaluate(c, STATE)) }) } catch (e) { /* page not up yet */ }
  if (mi < marks.length && dt >= marks[mi]) { await shot(`cold-${String(marks[mi]).padStart(4, '0')}`); mi++ }
  await sleep(100)
}
/* further down the page: pictures that load as they come near, light only on the ones in sight */
const deep = []
await evaluate(c, 'scrollTo(0, document.body.scrollHeight * .45)')
for (let i = 0; i < 12; i++) { deep.push(await evaluate(c, STATE)); if (i === 2) await shot('cold-scrolled-a'); if (i === 9) await shot('cold-scrolled-b'); await sleep(150) }
await sleep(DELAY + 1500)
await evaluate(c, 'scrollTo(0, document.body.scrollHeight)'); await sleep(DELAY + 2500)
const coldEnd = await evaluate(c, STATE)
await c.send('Fetch.disable')
const cold = { requests: log.length, network: net().length, cacheControl: [...new Set(log.map((x) => x.cc))] }

/* ---- 2. warm ---- */
const visit = async (how) => {
  log = []
  const seen = []
  if (how === 'open') await c.send('Page.navigate', { url: BASE + PATH })
  else if (how === 'reload') await c.send('Page.reload', {})
  else await evaluate(c, how)
  for (let i = 0; i < 25; i++) { await sleep(80); try { seen.push(await evaluate(c, STATE)) } catch (e) { /* loading */ } }
  await evaluate(c, 'scrollTo(0, document.body.scrollHeight)'); await sleep(1200)
  const end = await evaluate(c, STATE)
  return { how: how.length > 20 ? 'in-site' : how, requests: log.length, network: net().map((x) => x.url), memory: log.filter((x) => x.from === 'memory').length, disk: log.filter((x) => x.from === 'disk').length, maxWait: Math.max(0, ...seen.map((s) => s.wait)), maxLight: Math.max(0, ...seen.map((s) => s.light)), settled: end }
}
const warm = []
warm.push(await visit('open'))
await shot('warm-open')
warm.push(await visit('reload'))
/* leave for the blog inside the site and come back with the browser's back */
await evaluate(c, `document.querySelector('.island a[href="/blog"]').click()`)
await sleep(1500)
warm.push(await visit(`history.back()`))
await shot('warm-back')

/* ---- 3. the browser quit and opened again: nothing in memory any more, only what it kept on disk ---- */
await c.close()
await open()
warm.push({ ...(await visit('open')), how: 'restart' })
await shot('warm-restart')
await c.close()
rmSync(PROFILE, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 })

const report = { base: BASE, path: PATH, mobile: MOBILE, delay: DELAY, cold, coldStates: states, deep, coldEnd, warm }
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1))
const peak = (k) => Math.max(0, ...states.map((s) => s[k]))
console.log(JSON.stringify({
  cold: { ...cold, boxes: coldEnd.all, peakWait: peak('wait'), peakLight: peak('light'), peakSettle: peak('settle'), peakQuick: peak('quick'), worstSpreadMs: peak('spread'), lightOffScreen: Math.max(peak('offLight'), ...deep.map((d) => d.offLight)), end: coldEnd },
  warm: warm.map((w) => ({ how: w.how, requests: w.requests, network: w.network.length, memory: w.memory, disk: w.disk, maxWait: w.maxWait, maxLight: w.maxLight })),
}, null, 1))
