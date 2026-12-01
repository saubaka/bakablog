// Frames drawn while each page sits still at a few scroll positions.  CSS=<file> to inject extra css
import { readFileSync } from 'node:fs'
import { launch, goto, evaluate, trace, sleep, useOld, BASE } from './cdp.mjs'
const mobile = process.argv[2] === 'mobile'
const c = await launch(mobile ? { width: 390, height: 844, mobile: true } : {})
if (process.env.OLD_DIR) await useOld(c)
if (process.env.CSS) await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent=${JSON.stringify(readFileSync(process.env.CSS, 'utf8'))};document.head.appendChild(s)})` })
const spots = [['/', 0], ['/', 900], ['/', 1800], ['/', 99999], ['/blog', 0], ['/blog', 99999], ['/post/spring', 0], ['/post/spring', 700], ['/search?q=zzzz', 0], ['/nope-nope', 0]]
let cur = ''
const out = []
for (const [u, y] of spots) {
  if (u !== cur) { await goto(c, BASE + u, 3500); cur = u }
  await evaluate(c, `scrollTo(0, ${y})`); await sleep(2500)
  const ev = await trace(c, () => sleep(2000))
  const draws = ev.filter((e) => e.name === 'Display::DrawAndSwap' && e.ph === 'X').length
  const tn = new Map(); for (const e of ev) if (e.ph === 'M' && e.name === 'thread_name') tn.set(`${e.pid}:${e.tid}`, e.args.name)
  const styles = ev.filter((e) => e.name === 'UpdateLayoutTree' && tn.get(`${e.pid}:${e.tid}`) === 'CrRendererMain').length
  const paints = ev.filter((e) => e.name === 'Paint' && tn.get(`${e.pid}:${e.tid}`) === 'CrRendererMain').length
  out.push(`${(u + ' @' + y).padEnd(22)} draws ${String(draws).padStart(3)}/2s  restyles ${String(styles).padStart(3)}  paints ${paints}`)
}
console.log(out.join('\n'))
await c.close(); process.exit(0)
