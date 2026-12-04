// Performance probes for the front end, driven over the Chrome DevTools Protocol with Node's own WebSocket: no packages.
// Uses the Chrome for Testing build Playwright cached in ~/Library/Caches/ms-playwright. Every probe talks to BASE
// (default the QA site, http://localhost:5410); none of them writes data.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const EXE = process.env.CHROME || process.env.HOME + '/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
export const BASE = process.env.BASE || 'http://localhost:5410'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/* scrollbars: true shows classic scrollbars (as on a Mac with a mouse), which take width from the page */
/* profile: a folder of your own to keep the browser's profile (and its cache) in after close, for a second launch */
export async function launch({ width = 1280, height = 800, mobile = false, headless = true, scrollbars = false, profile = null } = {}) {
  const dir = profile || mkdtempSync(join(tmpdir(), 'blog-perf-'))
  const args = [`--user-data-dir=${dir}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    ...(scrollbars ? [] : ['--hide-scrollbars']), '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    `--window-size=${width},${height}`, 'about:blank']
  if (headless) args.unshift('--headless=new')
  const proc = spawn(EXE, args, { stdio: ['ignore', 'ignore', 'pipe'] })
  const wsUrl = await new Promise((res, rej) => {
    let buf = ''
    proc.stderr.on('data', (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]) })
    setTimeout(() => rej(new Error('no devtools url\n' + buf)), 15000)
  })
  const port = new URL(wsUrl).port
  let page
  for (let i = 0; i < 50 && !page; i++) { const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); page = list.find((t) => t.type === 'page'); if (!page) await sleep(100) }
  const c = await connect(page.webSocketDebuggerUrl)
  c.proc = proc
  await c.send('Page.enable'); await c.send('Runtime.enable')
  await c.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile })
  if (mobile) await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  await c.send('Page.addScriptToEvaluateOnNewDocument', { source: "try { sessionStorage.setItem('bb-boot', '1') } catch (e) {}" })
  /* the profile goes once Chrome has quit: removed while it was still shutting down, it was written again and stayed */
  c.close = async () => {
    const gone = proc.exitCode !== null ? Promise.resolve() : new Promise((r) => proc.once('exit', r))
    proc.kill()
    await Promise.race([gone, sleep(5000)])
    if (!profile) rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 })
  }
  /* a script that ends without close() still takes its profile with it */
  process.once('exit', () => { try { proc.kill('SIGKILL'); if (!profile) rmSync(dir, { recursive: true, force: true }) } catch (e) { /* already gone */ } })
  return c
}

function connect(url) {
  const ws = new WebSocket(url)
  let id = 0
  const pending = new Map(), handlers = new Map()
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data)
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result) }
    else if (m.method) (handlers.get(m.method) || []).forEach((f) => f(m.params))
  }
  const c = {
    send: (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })) }),
    on: (method, f) => { if (!handlers.has(method)) handlers.set(method, []); handlers.get(method).push(f) },
    once: (method) => new Promise((res) => { const f = (p) => { handlers.set(method, handlers.get(method).filter((x) => x !== f)); res(p) }; c.on(method, f) }),
  }
  return new Promise((res) => { ws.onopen = () => res(c) })
}

export async function goto(c, url, settle = 2500) {
  const loaded = c.once('Page.loadEventFired')
  await c.send('Page.navigate', { url })
  await loaded
  await sleep(settle)
}

export const evaluate = async (c, expr) => {
  const r = await c.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails))
  return r.result.value
}

const CATS = ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'blink.user_timing', 'cc', 'viz', 'gpu', 'benchmark']

export async function trace(c, fn) {
  const events = []
  c.on('Tracing.dataCollected', (p) => events.push(...p.value))
  await c.send('Tracing.start', { traceConfig: { includedCategories: CATS, excludedCategories: ['*'] }, transferMode: 'ReportEvents' })
  await fn()
  const done = c.once('Tracing.tracingComplete')
  await c.send('Tracing.end')
  await done
  return events
}

/* totals on the renderer main thread, split into top-level work and work forced from inside script */
export function summarise(events, label) {
  const threads = new Map()
  for (const e of events) if (e.ph === 'M' && e.name === 'thread_name') threads.set(`${e.pid}:${e.tid}`, e.args.name)
  const mainKeys = [...threads].filter(([, n]) => n === 'CrRendererMain').map(([k]) => k)
  // the renderer with the most events is the page
  const counts = new Map()
  for (const e of events) { const k = `${e.pid}:${e.tid}`; if (mainKeys.includes(k)) counts.set(k, (counts.get(k) || 0) + 1) }
  const main = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0]
  const evs = events.filter((e) => `${e.pid}:${e.tid}` === main && e.ph === 'X' && e.dur != null).sort((a, b) => a.ts - b.ts)
  const total = new Map(), forced = new Map()
  const SCRIPT = new Set(['FunctionCall', 'EventDispatch', 'TimerFire', 'FireAnimationFrame', 'v8.callFunction', 'RunMicrotasks', 'EvaluateScript'])
  // stack walk for nesting
  const stack = []
  for (const e of evs) {
    while (stack.length && stack[stack.length - 1].ts + stack[stack.length - 1].dur <= e.ts) stack.pop()
    const inScript = stack.some((s) => SCRIPT.has(s.name))
    const add = (m, n, d) => { const v = m.get(n) || { n: 0, ms: 0 }; v.n++; v.ms += d / 1000; m.set(n, v) }
    if (['UpdateLayoutTree', 'Layout', 'Paint', 'PrePaint', 'Layerize', 'Commit', 'UpdateLayer', 'CompositeLayers', 'ParseHTML', 'HitTest', 'IntersectionObserverController::computeIntersections', 'ScrollLayer'].includes(e.name) || SCRIPT.has(e.name)) {
      if (!stack.some((s) => s.name === e.name)) add(total, e.name, e.dur)
      if (inScript && (e.name === 'Layout' || e.name === 'UpdateLayoutTree')) add(forced, e.name, e.dur)
    }
    stack.push(e)
  }
  const tasks = evs.filter((e) => e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask')
  const long = tasks.filter((e) => e.dur > 16000).length
  const busy = tasks.reduce((s, e) => s + e.dur, 0) / 1000
  // all threads' busy time by thread name
  const byThread = new Map()
  for (const e of events) if (e.ph === 'X' && e.dur != null && (e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask')) { const n = threads.get(`${e.pid}:${e.tid}`) || '?'; byThread.set(n, (byThread.get(n) || 0) + e.dur / 1000) }
  const fmt = (m) => Object.fromEntries([...m].sort((a, b) => b[1].ms - a[1].ms).map(([k, v]) => [k, `${v.n}× ${v.ms.toFixed(1)}ms`]))
  return { label, mainBusyMs: busy.toFixed(1), longTasks: long, work: fmt(total), forced: fmt(forced), threads: Object.fromEntries([...byThread].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => [k, v.toFixed(1)])) }
}

/* frame pacing measured inside the page: rAF deltas while fn runs */
export const FRAMES_START = `(() => { window.__fr = []; let last = performance.now(); const tick = (t) => { window.__fr.push(t - last); last = t; if (!window.__frStop) requestAnimationFrame(tick) }; window.__frStop = false; requestAnimationFrame(tick) })()`
export const FRAMES_STOP = `(() => { window.__frStop = true; const f = window.__fr.slice(2); const s = [...f].sort((a, b) => a - b); const p = (q) => s[Math.min(s.length - 1, Math.floor(s.length * q))]; return { n: f.length, avg: +(f.reduce((a, b) => a + b, 0) / f.length).toFixed(2), p95: +p(.95).toFixed(1), max: +s[s.length - 1].toFixed(1), over20: f.filter((x) => x > 20).length, over34: f.filter((x) => x > 34).length } })()`

export { sleep }

/* A/B: serve site.css / site.js from another folder (OLD_DIR, e.g. a copy taken before a change) instead of the server's.
   NOMOVE=1: the home cover as if 缓慢推近 were off (cover--move taken out of the home page's HTML, the full page and
   the one the site fetches for an in-site page change), without touching the site's data. Either or both */
export async function useOld(c) {
  const { readFileSync } = await import('node:fs')
  const BAK = process.env.OLD_DIR ? process.env.OLD_DIR.replace(/\/?$/, '/') : null
  const css = BAK && readFileSync(BAK + 'site.css').toString('base64'), js = BAK && readFileSync(BAK + 'site.js').toString('base64')
  const noMove = !!process.env.NOMOVE
  const patterns = [{ urlPattern: '*', resourceType: 'Document' }]
  if (BAK) patterns.push({ urlPattern: '*site.css*' }, { urlPattern: '*site.js*' })
  if (noMove) patterns.push({ urlPattern: '*', resourceType: 'Fetch' })
  await c.send('Fetch.enable', { patterns })
  c.on('Fetch.requestPaused', async (p) => {
    const u = p.request.url
    if (BAK && /site\.css/.test(u)) return c.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/css; charset=utf-8' }], body: css })
    if (BAK && /site\.js/.test(u)) return c.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/javascript; charset=utf-8' }], body: js })
    const home = u === BASE + '/' || u.startsWith(BASE + '/?')
    if (!u.startsWith(BASE + '/') || (p.resourceType === 'Fetch' && !home)) return c.send('Fetch.continueRequest', { requestId: p.requestId })
    const r = await fetch(u, { headers: p.request.headers }); let html = await r.text()
    if (noMove && home) html = html.replace(/ cover--move\b/g, '')
    return c.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: r.status, responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }], body: Buffer.from(html).toString('base64') })
  })
}
