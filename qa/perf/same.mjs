// Old vs new: freeze every animation at the same moments and screenshot, so the two can be compared pixel by pixel.
// node same.mjs <outdir> new [mobile]; OLD_DIR=<folder with the old site.css / site.js> node same.mjs <outdir> old [mobile]
// then: python3 diff.py <outdir>   (needs Pillow, e.g. the project's .venv)
import { writeFileSync, mkdirSync } from 'node:fs'
import { launch, goto, evaluate, sleep, useOld, BASE } from './cdp.mjs'
const [OUT, which, mode] = process.argv.slice(2)
const mobile = mode === 'mobile'
mkdirSync(OUT, { recursive: true })
const c = await launch(mobile ? { width: 390, height: 844, mobile: true } : {})
await c.send('Page.addScriptToEvaluateOnNewDocument', { source: "try { localStorage.setItem('bb-dm', 'off') } catch (e) {}" })
if (which === 'old') await useOld(c)
const shots = process.env.SWEEP ? [['/', 760, [0, 2400, 2700, 3000, 3300, 3700, 4050, 8200, 8600, 9400]]] : [
  ['/', 0, [0, 120, 300, 520, 800, 1200, 1700, 2600, 4200, 9000]],
  ['/', 1300, [0, 150, 400, 900, 3000, 3400, 4600, 9000]],
  ['/blog', 0, [0, 100, 250, 450, 700, 1200]],
  ['/post/spring', 0, [0, 100, 250, 450, 700, 1200]],
]
for (const [u, y, ts] of shots) {
  await goto(c, BASE + u, 250)
  if (y) { await evaluate(c, `document.getAnimations().forEach((a) => a.finish && a.effect.getComputedTiming().iterations !== Infinity && a.finish()); scrollTo(0, ${y})`); await sleep(120) }
  for (const t of ts) {
    await evaluate(c, `(async () => { document.getAnimations().forEach((a) => { a.pause(); a.currentTime = ${t} }); await new Promise((r) => requestAnimationFrame(r)); dispatchEvent(new Event("scroll")); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))) })()`)
    await sleep(150)
    const { data } = await c.send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(`${OUT}/${which}_${u.replace(/\W+/g, '_') || 'home'}_${y}_${t}.png`, Buffer.from(data, 'base64'))
  }
}
await c.close(); process.exit(0)
