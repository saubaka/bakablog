// Page changes and the main actions, on the site and in the admin, screencast frame by frame. Two kinds of flash are
// reported: the screen leaping lighter than both the moment before the step and where it ends (a white flash), and
// spots that jump and jump back within one frame (a glitch). Lighter by a slow climb is no flash: the old page fading
// off a light background before the new one has risen in (in this palette the bare page is the lightest thing on it).
// The flashes fixed so far leapt 4 to 12 levels in one frame; a fade climbs about 2 a frame at most.
// node qa/perf/flashes.mjs [site|admin|all] [mobile]
//   BASE defaults to the QA site. The admin steps write to its data (a new post, a cover taken off): run
//   scripts/qa-reset.sh afterwards. OLD_DIR=<folder with other site.css / site.js> serves those instead (site steps).
//   KEEP=1 keeps the frames of the steps that flash and prints where they are; KEEP=all, of every step.
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch, goto, evaluate, sleep, useOld, BASE } from './cdp.mjs'

const [WHICH = 'all', DEV] = process.argv.slice(2)
const mobile = DEV === 'mobile'
const q = (s) => `document.querySelector(${JSON.stringify(s)})`
const click = (s) => `${q(s)}.click()`
const SITE = [
  ['首页 → 博客', click('.island a[href="/blog"]'), 1500],
  ['博客 → 文章', click('a.card[data-post] h2'), 1500],
  ['文章 → 返回', click('.back'), 1500],
  ['列表 → 网格', click('[data-layout="grid"]'), 1200],
  ['网格 → 列表', click('[data-layout="list"]'), 1200],
  ['加载更多', `${q('.more__btn')}?.click()`, 1600, `${q('.more__btn')}?.scrollIntoView({ block: 'center' })`],
  ['博客 → 首页', click('.island a[href="/"]'), 2400],
  ['首页 → 置顶文章', click('.pku'), 1600, `${q('.pku')}.scrollIntoView({ block: 'center' })`],
  ['打开大图', click('[data-zoom]'), 1200, `${q('[data-zoom]')}.scrollIntoView({ block: 'center' })`],
  ['关闭大图', click('.lightbox'), 1200],
  ['文章 → 上一篇', click('.around a'), 1600, `${q('.around a')}.scrollIntoView({ block: 'center' })`],
  ['打开搜索', click('[data-act="search"]'), 900],
  ['搜索框 → 文章', type('汽水'), 1800],
  ['文章 → 首页', click('.island a[href="/"]'), 2400],
  ['首页 打开搜索', click('[data-act="search"]'), 900],
  ['搜索框 → 搜索页', type('zzzz'), 1800],
  ['搜索页 → 结果', `(() => { const f = ${q('.search-page')}; f.q.value = '汽水'; f.requestSubmit() })()`, 1500],
  ['结果 → 文章', click('.row--hit'), 1600],
  ['文章 → 返回结果', click('.back'), 1600],
  ['结果 → 404', `(() => { const a = document.createElement('a'); a.href = '/post/gone-away'; ${q('#view')}.append(a); a.click() })()`, 1800],
  ['404 → 首页', click('.lost .btn--primary'), 2400],
]
/* types into the search box on the island and presses Enter: the first hit opens, or the search page with no hit */
function type(word) {
  return `(() => { const i = ${q('.sbox input')}; i.value = ${JSON.stringify(word)}; i.dispatchEvent(new Event('input')); setTimeout(() => ${q('.sbox')}.requestSubmit(), 400) })()`
}
const rail = (n) => click(`.rail__nav a[data-nav="${n}"]`)
const ADMIN = [
  ['仪表盘 → 文章', rail('posts'), 1400], ['文章 → 媒体', rail('media'), 1400], ['媒体 → 首页', rail('home'), 1600],
  ['首页 → 页面', rail('pages'), 1400], ['页面 → 主题', rail('theme'), 1400], ['主题 → SEO', rail('seo'), 1400],
  ['SEO → 关于', rail('about'), 1400], ['关于 → 仪表盘', rail('dashboard'), 1400], ['仪表盘 → 文章', rail('posts'), 1400],
  ['写文章', click('[data-act="new"]'), 1800],
  ['编辑器 手机预览', click('.sg[data-sg="device"] [data-v="phone"]'), 1100],
  ['编辑器 电脑预览', click('.sg[data-sg="device"] [data-v="desktop"]'), 1100],
  ['编辑器 → 返回列表', click('.e-top a[href="#/posts"]'), 1500],
  ['文章 草稿标签', click('.sg[data-sg="tab"] [data-v="draft"]'), 1200],
  ['文章 全部标签', click('.sg[data-sg="tab"] [data-v="all"]'), 1200],
  ['打开文章', `[...document.querySelectorAll('.p-row')].find((r) => r.querySelector('.thumb img')).click()`, 1600],
  ['移除封面', click('[data-act="nocover"]'), 1200],
  ['编辑器 → 媒体', rail('media'), 1500],
]

const dir = mkdtempSync(join(tmpdir(), 'blog-flash-'))
const PY = `
import json, sys, os, glob
from PIL import Image, ImageChops
d = sys.argv[1]
fs = sorted((int(os.path.basename(f)[:-4]), f) for f in glob.glob(d + '/*.jpg'))
def load(f): return Image.open(f).convert('L').resize((64, 40), Image.BOX)
im = [(t, load(f)) for t, f in fs]
mean = lambda i: sum(i.tobytes()) / (64 * 40)
before = [x for x in im if x[0] < 0]
if not before or len(im) < 4: print(json.dumps({'err': 'too few frames'})); sys.exit()
L0, L1 = mean(before[-1][1]), mean(im[-1][1])
ms = [(t, mean(i)) for t, i in im]
peak = max(((m - max(L0, L1), t) for t, m in ms if t >= 0), default=(0, 0))
jump = max((ms[k][1] - ms[k - 1][1] for k in range(1, len(ms)) if ms[k][0] >= 0), default=0)
cells = []
small = [(t, i.resize((16, 10), Image.BOX).tobytes()) for t, i in im]
for k in range(1, len(small) - 1):
    a, b, c = small[k - 1][1], small[k][1], small[k + 1][1]
    n = sum(1 for j in range(160) if abs(b[j] - a[j]) >= 20 and abs(c[j] - a[j]) <= abs(b[j] - a[j]) * .3)
    if n >= 3: cells.append([small[k][0], n])
print(json.dumps({'white': round(peak[0], 1), 'at': peak[1], 'jump': round(jump, 1), 'glitch': cells, 'frames': len(im)}))
`
writeFileSync(join(dir, 'a.py'), PY)
const py = process.env.PYTHON || fileURLToPath(new URL('../../.venv/bin/python', import.meta.url))
let bad = 0

async function run(name, steps, start, prep) {
  const c = await launch(mobile ? { width: 390, height: 844, mobile: true } : { width: 1280, height: 800 })
  await c.send('Page.addScriptToEvaluateOnNewDocument', { source: "try { localStorage.setItem('bb-dm', 'off'); localStorage.setItem('bb-layout', 'list') } catch (e) {}" })
  if (process.env.OLD_DIR && name === 'site') await useOld(c)
  if (prep) await prep(c)
  await goto(c, BASE + start, 3500)
  let frames = []
  c.on('Page.screencastFrame', (p) => { frames.push({ t: p.metadata.timestamp, d: p.data }); c.send('Page.screencastFrameAck', { sessionId: p.sessionId }).catch(() => {}) })
  for (const [label, js, wait, pre] of steps) {
    if (pre) { try { await evaluate(c, pre) } catch (e) { /* the step itself reports it */ } await sleep(1200) }
    frames = []
    await c.send('Page.startScreencast', { format: 'jpeg', quality: 80, everyNthFrame: 1 })
    await sleep(250)
    const t0 = Date.now() / 1000
    try { await evaluate(c, js) } catch (e) { console.log(`${name.padEnd(5)} ${label}: 没法操作（${String(e.message).slice(0, 80)}）`); bad++; await c.send('Page.stopScreencast'); continue }
    await sleep(wait)
    await c.send('Page.stopScreencast')
    const sd = join(dir, String(Math.random()).slice(2)); mkdirSync(sd)
    frames.forEach((f) => writeFileSync(join(sd, `${Math.round((f.t - t0) * 1000)}.jpg`), Buffer.from(f.d, 'base64')))
    const r = JSON.parse(execFileSync(py, [join(dir, 'a.py'), sd]).toString())
    const flash = r.err || (r.white > 1.5 && r.jump >= 3) || r.glitch.length
    if (flash) bad++
    console.log(`${flash ? '✗' : '✓'} ${name.padEnd(5)} ${label.padEnd(12)} ${r.err || `过亮 ${r.white}（${r.at}ms） 一帧跳 ${r.jump}  闪回 ${JSON.stringify(r.glitch)}  帧 ${r.frames}`}${(flash && process.env.KEEP) || process.env.KEEP === 'all' ? '  ' + sd : ''}`)
  }
  await c.close()
}

if (WHICH !== 'admin') await run('site', SITE, '/')
if (WHICH !== 'site') {
  const cred = JSON.parse(readFileSync(fileURLToPath(new URL('../../data/qa-credentials.json', import.meta.url)), 'utf8'))
  await run('admin', ADMIN, '/admin/', async (c) => {
    await goto(c, BASE + '/admin/login', 1200)
    await evaluate(c, `(() => { const f = document.querySelector('form'); f.username.value = ${JSON.stringify(cred.username)}; f.password.value = ${JSON.stringify(cred.password)}; f.submit() })()`)
    await sleep(2500)
  })
}
if (!process.env.KEEP) rmSync(dir, { recursive: true, force: true })
console.log(bad ? `${bad} 步有闪` : '都没有闪')
process.exit(bad ? 1 : 0)
