// Which animations run on the compositor and which fall back to the main thread (and why), for one page.
// node compfail.mjs [/path]   CSS=<file> injects extra css; SLOW=<ms> holds every /media/ picture back that long
// (the pictures' waiting, light and settling animations only run while pictures are on their way)
import { readFileSync } from 'node:fs'
import { launch, sleep, BASE } from './cdp.mjs'
const [u = '/post/spring'] = process.argv.slice(2)
const c = await launch({})
if (process.env.SLOW) {
  await c.send('Fetch.enable', { patterns: [{ urlPattern: '*/media/*', requestStage: 'Request' }] })
  c.on('Fetch.requestPaused', async (p) => { await sleep(+process.env.SLOW); c.send('Fetch.continueRequest', { requestId: p.requestId }).catch(() => {}) })
}
if (process.env.CSS) await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent=${JSON.stringify(readFileSync(process.env.CSS, 'utf8'))};document.head.appendChild(s)})` })
await c.send('Page.navigate', { url: 'about:blank' }); await sleep(500)
const events = []
c.on('Tracing.dataCollected', (p) => events.push(...p.value))
await c.send('Tracing.start', { traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink.animations', 'cc', 'animation'], excludedCategories: ['*'] }, transferMode: 'ReportEvents' })
await c.send('Page.navigate', { url: BASE + u }); await sleep(5000)
const done = c.once('Tracing.tracingComplete'); await c.send('Tracing.end'); await done
const an = events.filter((e) => e.name === 'Animation')
const names = new Map(), fails = new Map()
for (const e of an) { const d = e.args?.data || {}; if (d.displayName !== undefined || d.nodeName) names.set(e.id2?.local || e.id, `${d.displayName || d.name || ''} on ${d.nodeName || d.nodeId || ''}`); if (d.compositeFailed) fails.set(e.id2?.local || e.id, `${d.compositeFailed} ${JSON.stringify(d.unsupportedProperties || [])}`) }
if (process.env.RAW) { for (const e of an.slice(0, 6)) console.log(JSON.stringify({ ph: e.ph, id: e.id, id2: e.id2, args: e.args })) }
for (const [id, n] of names) console.log(`${n.padEnd(40)} ${fails.get(id) ? 'NOT composited: ' + fails.get(id) : 'composited'}`)
await c.close(); process.exit(0)
