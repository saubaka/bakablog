// Trace the site's main interactions and print main-thread cost per scenario.  node run.mjs <out.json> [mobile]
import { launch, goto, evaluate, trace, summarise, FRAMES_START, FRAMES_STOP, sleep, useOld, BASE } from './cdp.mjs'
import { writeFileSync } from 'node:fs'

const [OUT, MODE] = process.argv.slice(2)
const mobile = MODE === 'mobile'
const W = mobile ? 390 : 1280, H = mobile ? 844 : 800
const c = await launch({ width: W, height: H, mobile })
if (process.env.OLD_DIR) await useOld(c)
const results = []

async function scenario(label, url, act, { settle = 3200 } = {}) {
  if (url) await goto(c, BASE + url, settle)
  await evaluate(c, FRAMES_START)
  const ev = await trace(c, act)
  const frames = await evaluate(c, FRAMES_STOP)
  const s = summarise(ev, label)
  s.frames = frames
  results.push(s)
  console.log(JSON.stringify(s))
}
const scroll = (dy, speed = 1400, x = W / 2, y = H / 2) => c.send('Input.synthesizeScrollGesture', { x, y, yDistance: -dy, speed, gestureSourceType: mobile ? 'touch' : 'mouse', repeatCount: 0 })
const move = async (pts, ms = 16) => { for (const [x, y] of pts) { await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await sleep(ms) } }

await scenario('home: idle 3s at top', '/', () => sleep(3000))
await scenario('home: scroll down through the stack', null, async () => { await scroll(2600, 1200) ; await sleep(400) })
await scenario('home: idle 3s mid-page', null, () => sleep(3000))
await scenario('home: scroll back to top', null, async () => { await scroll(-2600, 1600); await sleep(400) })
await scenario('blog: scroll', '/blog', async () => { await scroll(1400, 1200); await sleep(300); await scroll(-1400, 1600); await sleep(300) })
if (!mobile) {
  const pts = []
  for (let i = 0; i <= 120; i++) pts.push([300 + i * 5, 260 + Math.round(Math.sin(i / 9) * 140 + i * 2)])
  await scenario('blog: pointer across cards', '/blog', () => move(pts))
}
await scenario('post: scroll reading', '/post/spring', async () => { await scroll(1600, 1000); await sleep(300); await scroll(-1600, 1600); await sleep(300) })
await scenario('nav: blog → post → back', '/blog', async () => {
  await evaluate(c, `document.querySelector('a.card[data-post="books"] h2').click()`); await sleep(1600)
  await evaluate(c, `document.querySelector('.back').click()`); await sleep(1600)
  await evaluate(c, `document.querySelector('.island a[href="/"]').click()`); await sleep(2000)
})
writeFileSync(OUT, JSON.stringify(results, null, 1))
await c.close(); process.exit(0)
