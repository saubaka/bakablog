// node design/covers/preview.mjs 01-sky [...] — the dev site's home (BASE, default :5400) with <name>.jpg as its cover,
// at desktop 1440 x 900 and phone 390 x 844, side by side in preview/<name>.jpg. Nothing on the site changes: the
// picture is swapped in the browser only (the cover's own crop and slow push-in are taken off so the framing is exact)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch, goto, evaluate } from '../../qa/perf/cdp.mjs'
const here = dirname(fileURLToPath(import.meta.url))
const BASE = process.env.BASE || 'http://localhost:5400'
const TMP = join(tmpdir(), 'bakablog-covers')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const names = process.argv.slice(2)
mkdirSync(join(here, 'preview'), { recursive: true }); mkdirSync(TMP, { recursive: true })
for (const [tag, width, height, mobile] of [['d', 1440, 900, false], ['m', 390, 844, true]]) {
  const c = await launch({ width, height, mobile })
  await c.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile })
  await c.send('Fetch.enable', { patterns: [{ urlPattern: '*__cover/*' }] })
  c.on('Fetch.requestPaused', (p) => {
    const name = decodeURIComponent(p.request.url.split('__cover/')[1]).replace(/\?.*$/, '')
    c.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'image/jpeg' }], body: readFileSync(join(here, name)).toString('base64') })
  })
  await goto(c, BASE + '/', 3500)
  for (const name of names) {
    await evaluate(c, `(async () => {
      const hero = document.querySelector('.hero--cover'); hero.classList.remove('cover--move')
      const px = document.querySelector('.cover__px'); px.classList.remove('cover__px--crop')
      const im = px.querySelector('img'); im.removeAttribute('srcset'); im.removeAttribute('style'); im.style.animation = 'none'; px.style.animation = 'none'
      im.src = '/__cover/${name}.jpg?' + Date.now(); await im.decode(); scrollTo(0, 0)
    })()`)
    await sleep(700)
    const { data } = await c.send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(join(TMP, `${name}-${tag}.png`), Buffer.from(data, 'base64'))
  }
  await c.close()
}
for (const name of names) {
  execFileSync('python3', ['-c', `
import sys
from PIL import Image
d = Image.open(sys.argv[1]).convert('RGB'); m = Image.open(sys.argv[2]).convert('RGB')
H = 900; m = m.resize((round(m.width * H / m.height), H), Image.LANCZOS)
out = Image.new('RGB', (d.width + 40 + m.width, H), (236, 233, 235)); out.paste(d, (0, 0)); out.paste(m, (d.width + 40, 0))
out.save(sys.argv[3], 'JPEG', quality=86)
`, join(TMP, `${name}-d.png`), join(TMP, `${name}-m.png`), join(here, 'preview', name + '.jpg')])
  console.log(name, 'ok')
}
