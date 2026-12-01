// 动效连续播放验收：录下首页开屏和用滚轮滚过卡片堆叠的视频，并逐帧记录帧间隔、站名字母、封面展开、卡片堆叠程度。
// node qa/motion.mjs <地址> <输出目录> [chromium|webkit] [d|m]   例：node qa/motion.mjs http://localhost:5410 /tmp/motion webkit m
// 输出一行 JSON：开屏和滚动的帧间隔（中位数、p95、最大、超过 50ms 的帧数），字母透明度有没有回退，堆叠有没有跳变，滚回去是否全部复原；视频和逐帧数据写进输出目录。
import fs from 'node:fs'
const PW = await import(process.env.PW || 'playwright-core')
const [BASE, OUT, ENG = 'chromium', SIZE = 'd'] = process.argv.slice(2)
fs.mkdirSync(OUT, { recursive: true })
const phone = SIZE === 'm'
const exe = process.env.HOME + '/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
const b = ENG === 'webkit' ? await PW.webkit.launch() : await PW.chromium.launch({ executablePath: exe })
const vp = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }
const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, recordVideo: { dir: OUT, size: vp } })
await ctx.addInitScript(() => {
  try { sessionStorage.setItem('bb-boot', '1') } catch (e) {}
  window.__f = []
  const t0 = performance.now()
  const tick = (t) => {
    const cards = [...document.querySelectorAll('.nc-card')]
    const st = cards.map((c) => { const r = c.getBoundingClientRect(); return [Math.round(r.top), +(c.style.getPropertyValue('--k') || 0)] })
    const ch = [...document.querySelectorAll('.name .ch')].map((c) => +getComputedStyle(c).opacity)
    const bg = document.querySelector('.cover__bg')
    window.__f.push({ t: t - t0, y: scrollY, st, ch: ch.length ? ch.reduce((a, x) => a + x, 0) / ch.length : null, bg: bg ? getComputedStyle(bg).clipPath : '' })
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})
const p = await ctx.newPage()
const errs = []
p.on('pageerror', (e) => errs.push(e.message))
await p.goto(BASE + '/')
await p.waitForTimeout(3600)
const openFrames = await p.evaluate(() => window.__f.length)
// scroll down with real wheel / touch-like steps, then back up
await p.mouse.move(vp.width / 2, vp.height / 2)
const target = await p.evaluate(() => { const l = document.querySelector('.nc-stack'); return l.getBoundingClientRect().top + scrollY + l.offsetHeight })
let y = 0
while (y < target) { await p.mouse.wheel(0, 40); y += 40; await p.waitForTimeout(16) }
await p.waitForTimeout(600)
while (y > 0) { await p.mouse.wheel(0, -60); y -= 60; await p.waitForTimeout(16) }
await p.waitForTimeout(800)
const f = await p.evaluate(() => window.__f)
await ctx.close()
await b.close()

const stats = (arr) => { const d = arr.slice(1).map((x, i) => x.t - arr[i].t).sort((a, b) => a - b); return { frames: arr.length, median: +d[Math.floor(d.length / 2)].toFixed(1), p95: +d[Math.floor(d.length * .95)].toFixed(1), max: +d[d.length - 1].toFixed(1), over50: d.filter((x) => x > 50).length } }
const open = f.slice(0, openFrames), scroll = f.slice(openFrames)
// stack continuity: per frame, how far does card 0's --k jump relative to the scroll that frame
let jumps = 0, worst = 0
for (let i = 1; i < scroll.length; i++) {
  const a = scroll[i - 1], c = scroll[i]
  if (!a.st.length) continue
  const dk = Math.abs(c.st[0][1] - a.st[0][1]), dy = Math.abs(c.y - a.y)
  const r = dk / Math.max(dy, 1)
  worst = Math.max(worst, dk)
  if (dk > .35) jumps++
}
// name letters: average opacity must rise monotonically to 1 (no flash back)
let dips = 0
for (let i = 1; i < open.length; i++) if (open[i].ch !== null && open[i - 1].ch !== null && open[i].ch < open[i - 1].ch - .02) dips++
const firstFull = open.find((x) => x.ch === 1)
const clipDone = open.find((x) => /inset\(0(px)? 0(px)? 0(px)? 0(px)?/.test(x.bg) || x.bg === 'none')
console.log(JSON.stringify({ ENG, SIZE, open: stats(open), scroll: stats(scroll), lettersSettledAt: firstFull && Math.round(firstFull.t), letterOpacityDips: dips, coverOpenedAt: clipDone && Math.round(clipDone.t), stackKJumpsOver035: jumps, stackWorstKStep: +worst.toFixed(3), maxK: Math.max(...scroll.filter((x) => x.st.length).map((x) => x.st[0][1])), endsUnstacked: scroll[scroll.length - 1].st.every((s) => s[1] === 0), errs }))
fs.writeFileSync(`${OUT}/frames_${ENG}_${SIZE}.json`, JSON.stringify(f))
