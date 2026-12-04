// node design/covers/render.mjs 01-sky [02-bubbles ...] — each src/<name>.mjs returns an SVG; written to svg/<name>.svg
// and drawn by Chrome at 2400 x 1600 into <name>.jpg (quality 90, no chroma subsampling: pale edges stay clean)
import { writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { launch } from '../../qa/perf/cdp.mjs'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const TMP = join(tmpdir(), 'bakablog-covers')
mkdirSync(TMP, { recursive: true })
const here = dirname(fileURLToPath(import.meta.url))
const names = process.argv.slice(2)
mkdirSync(join(here, 'svg'), { recursive: true })
const c = await launch({ width: 2400, height: 1600 })
await c.send('Emulation.setDeviceMetricsOverride', { width: 2400, height: 1600, deviceScaleFactor: 1, mobile: false })
const { frameTree } = await c.send('Page.getFrameTree')
for (const name of names) {
  const mod = await import(pathToFileURL(join(here, 'src', name + '.mjs')).href + '?t=' + Date.now())
  const svg = mod.default()
  writeFileSync(join(here, 'svg', name + '.svg'), svg)
  await c.send('Page.setDocumentContent', { frameId: frameTree.frame.id, html: `<!doctype html><style>html,body{margin:0;background:#fff}svg{display:block}</style>${svg}` })
  await sleep(+(process.env.WAIT || 900))
  const { data } = await c.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 2400, height: 1600, scale: 1 } })
  const png = join(TMP, name + '.png')
  writeFileSync(png, Buffer.from(data, 'base64'))
  execFileSync('python3', ['-c', `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB')
im.save(sys.argv[2], 'JPEG', quality=90, subsampling=0, optimize=True, progressive=True)
im.resize((1200, 800), Image.LANCZOS).save(sys.argv[3], 'JPEG', quality=88)
`, png, join(here, name + '.jpg'), join(TMP, name + '-small.jpg')])
  console.log(name, 'ok')
}
await c.close()
