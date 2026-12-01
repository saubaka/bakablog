// The drawn pointer (cursor.js): where it must stay away, that it rests when the mouse rests, and what it costs while
// the mouse moves (the same path with cursor.js loaded and blocked).  node qa/perf/cursor.mjs [shots dir]
// Reads only; the site needs the 鼠标光圈 effect on (the default).
import { mkdirSync, writeFileSync } from 'node:fs'
import { launch, goto, evaluate, trace, summarise, sleep, BASE, FRAMES_START, FRAMES_STOP } from './cdp.mjs'

const OUT = process.argv[2]
if (OUT) mkdirSync(OUT, { recursive: true })
const results = []
const check = (name, ok, extra = '') => { results.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  · ' + extra : ''}`) }
const errors = (c) => { const e = []; c.on('Runtime.exceptionThrown', (p) => e.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text)); return e }
const mouse = (c, type, x, y, b = {}) => c.send('Input.dispatchMouseEvent', { type, x, y, button: b.button || 'none', buttons: b.buttons || 0, clickCount: b.clickCount || 0 })
const shot = async (c, name, x, y, w = 120, h = 120) => {
  if (!OUT) return
  const sy = await evaluate(c, 'scrollY')
  const r = await c.send('Page.captureScreenshot', { format: 'png', clip: { x, y: y + sy, width: w, height: h, scale: 1 } })
  writeFileSync(`${OUT}/${name}.png`, Buffer.from(r.data, 'base64'))
}
/* painted pixels on the pointer's canvas (-1: no canvas) */
const ink = `(() => { const cv = document.querySelector('canvas.cursor-cv'); if (!cv) return -1; const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n })()`
const state = `({ on: document.documentElement.classList.contains('cur-on'), cv: !!document.querySelector('canvas.cursor-cv'), js: !!document.querySelector('script[src*="cursor.js"]') })`
const rafCalls = (ms) => `new Promise((res) => { let n = 0; const o = requestAnimationFrame; window.requestAnimationFrame = (f) => { n++; return o(f) }; setTimeout(() => { window.requestAnimationFrame = o; res(n) }, ${ms}) })`
const block = async (c) => {
  await c.send('Fetch.enable', { patterns: [{ urlPattern: '*cursor.js*' }] })
  c.on('Fetch.requestPaused', (p) => c.send('Fetch.failRequest', { requestId: p.requestId, errorReason: 'BlockedByClient' }))
}

{ /* a phone: touch only, so the system pointer is left alone */
  const c = await launch({ width: 390, height: 844, mobile: true }); const errs = errors(c)
  await goto(c, BASE + '/blog', 2500)
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 400 }] }); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await sleep(400)
  const s = await evaluate(c, state)
  check('手机：不启用', s.js && !s.on && !s.cv, JSON.stringify(s))
  check('手机：没有报错', !errs.length, errs.join(' | '))
  await c.close()
}
{ /* reduced motion: off, and it follows the setting while the page is open */
  const c = await launch(); const errs = errors(c)
  await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await goto(c, BASE + '/blog', 2500)
  await mouse(c, 'mouseMoved', 600, 400); await mouse(c, 'mouseMoved', 640, 420); await sleep(400)
  const s = await evaluate(c, state)
  check('减少动态效果：不启用', !s.on && !s.cv, JSON.stringify(s))
  await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
  await mouse(c, 'mouseMoved', 660, 430); await sleep(500)
  check('关掉减少动态效果再移动鼠标：启用', (await evaluate(c, state)).on)
  await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await sleep(800)
  const s3 = await evaluate(c, state), px = await evaluate(c, ink)
  check('再打开：还回系统指针、画布擦净', !s3.on && px === 0, JSON.stringify(s3) + ' px ' + px)
  check('没有报错', !errs.length, errs.join(' | '))
  await c.close()
}
{ /* desktop: looks, leaving the window, touch on a laptop, resting */
  const c = await launch(); const errs = errors(c)
  await goto(c, BASE + '/blog', 2500)
  await mouse(c, 'mouseMoved', 1180, 300); await sleep(700)
  const s = await evaluate(c, state)
  const cur = await evaluate(c, `[getComputedStyle(document.body).cursor, getComputedStyle(document.querySelector('a.card')).cursor, getComputedStyle(document.querySelector('.island button')).cursor].join(' ')`)
  check('桌面：启用，系统指针全部隐藏', s.on && s.cv && cur === 'none none none', cur)
  check('画出来了', (await evaluate(c, ink)) > 50)
  await shot(c, 'rest', 1130, 250, 100, 100)
  check('画布不挡点击', await evaluate(c, `document.elementFromPoint(640, 420).tagName !== 'CANVAS'`))
  /* each look: card, island link, search field */
  const at = async (sel, dx = 0) => evaluate(c, `(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [Math.round(b.left + (${dx} || b.width / 2)), Math.round(b.top + b.height / 2)] })()`)
  const glide = async (x0, y0, x1, y1) => { for (let i = 1; i <= 12; i++) { await mouse(c, 'mouseMoved', x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * i / 12); await sleep(12) } await sleep(700) }
  const card = await at('a.card h2', 40)
  await glide(1180, 300, ...card); await shot(c, 'card', card[0] - 60, card[1] - 60)
  const nav = await at('.island a[href="/"]')
  await glide(...card, ...nav); await shot(c, 'link', nav[0] - 60, nav[1] - 50)
  await glide(...nav, 1150, 560)
  await mouse(c, 'mousePressed', 1150, 560, { button: 'left', buttons: 1, clickCount: 1 }); await sleep(120); await shot(c, 'press', 1090, 500)
  await mouse(c, 'mouseReleased', 1150, 560, { button: 'left', buttons: 0, clickCount: 1 }); await sleep(900)
  await evaluate(c, `document.querySelector('[data-act="search"]').click()`); await sleep(700)
  const inp = await at('.sbox input', 60)
  await glide(1150, 560, ...inp); await shot(c, 'text', inp[0] - 50, inp[1] - 40, 100, 80)
  await evaluate(c, `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await sleep(500)
  await glide(...inp, 900, 500)
  check('静止时不再请求帧', (await evaluate(c, rafCalls(1500))) === 0)
  await evaluate(c, `document.dispatchEvent(new PointerEvent('pointerout', { pointerType: 'mouse', bubbles: true, relatedTarget: null }))`); await sleep(700)
  check('离开窗口：淡出、画布擦净', (await evaluate(c, ink)) === 0)
  await mouse(c, 'mouseMoved', 620, 420); await sleep(700)
  check('回到窗口：重新出现', (await evaluate(c, ink)) > 50)
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y: 300 }] }); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(700)
  const t = await evaluate(c, state)
  check('改用触摸：还回系统指针、画布擦净', !t.on && (await evaluate(c, ink)) === 0, JSON.stringify(t))
  await mouse(c, 'mouseMoved', 640, 420); await sleep(600)
  check('再用鼠标：重新启用', (await evaluate(c, state)).on)
  /* a picture that opens large: plus over it, minus once open */
  await goto(c, BASE + '/post/spring', 2500)
  const z = await evaluate(c, `(() => { const el = document.querySelector('[data-zoom]'); if (!el) return null; el.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = el.getBoundingClientRect(); return [Math.round(b.left + b.width / 2), Math.round(b.top + b.height / 2)] })()`)
  if (z) {
    await sleep(500); await glide(1200, 100, ...z); await shot(c, 'zoom', z[0] - 60, z[1] - 60)
    await mouse(c, 'mousePressed', ...z, { button: 'left', buttons: 1, clickCount: 1 }); await sleep(60); await mouse(c, 'mouseReleased', ...z, { button: 'left', buttons: 0, clickCount: 1 }); await sleep(1300)
    await shot(c, 'zoomout', z[0] - 60, z[1] - 60)
    check('看图时有画', (await evaluate(c, ink)) > 50)
  }
  check('没有报错', !errs.length, errs.join(' | '))
  await c.close()
}

/* cost while the mouse moves: a looping path of 220 moves, 8 ms apart */
for (const page of ['/blog', '/post/spring']) {
  const row = {}
  for (const blocked of [false, true]) {
    const c = await launch()
    if (blocked) await block(c)
    await goto(c, BASE + page, 3000)
    await mouse(c, 'mouseMoved', 640, 400); await sleep(800)
    const pts = []; for (let i = 0; i <= 220; i++) { const a = i / 220 * Math.PI * 4; pts.push([640 + Math.cos(a) * 380, 420 + Math.sin(a * 1.5) * 220]) }
    await evaluate(c, FRAMES_START)
    const ev = await trace(c, async () => { for (const [x, y] of pts) { await mouse(c, 'mouseMoved', x, y); await sleep(8) } await sleep(300) })
    const fr = await evaluate(c, FRAMES_STOP)
    const s = summarise(ev, page)
    const gpu = ev.filter((e) => e.ph === 'X' && e.name === 'Display::DrawAndSwap').reduce((a, e) => a + e.dur / 1000, 0)
    row[blocked ? 'off' : 'on'] = { main: +s.mainBusyMs, gpu, style: s.work.UpdateLayoutTree || '0×', fr }
    await c.close()
  }
  const { on, off } = row
  console.log(`${page.padEnd(13)} main ${off.main.toFixed(0)} → ${on.main.toFixed(0)}ms  gpu ${off.gpu.toFixed(0)} → ${on.gpu.toFixed(0)}ms  style ${off.style} → ${on.style}  worst frame ${off.fr.max} → ${on.fr.max}ms  (cursor.js blocked → loaded)`)
  check(`${page}：移动鼠标时没有长帧`, on.fr.over20 === 0, `>20ms ${on.fr.over20}`)
}
console.log(`${results.filter(Boolean).length}/${results.length}`)
process.exit(results.every(Boolean) ? 0 : 1)
