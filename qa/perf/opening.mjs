// The home opening, as Chrome's own frame reporter sees it: frames drawn with tiles still missing (the screen shows
// a hole or what is behind for that frame), dropped frames that hurt smoothness, and spots on screen that change for a
// single frame and change back (a flash). Both ways in: a first visit with the cache off, and blog → home by the link.
// node qa/perf/opening.mjs [runs] [mobile]      (reads only; BASE defaults to the QA site)
// OLD_DIR=<folder with another site.css / site.js> serves those instead, to compare a change with what was there before
// NOMOVE=1: as if the cover's 缓慢推近 were off (cdp.mjs useOld), to check that opening too
import { launch, goto, evaluate, sleep, useOld, BASE } from './cdp.mjs'
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [RUNS = '3', DEV] = process.argv.slice(2)
const mobile = DEV === 'mobile'
const dir = mkdtempSync(join(tmpdir(), 'blog-opening-'))
/* screen cells (16 x 10) that move at least 5 levels in one frame and come most of the way back in the next */
const PY = `
import json, sys, base64, io
from PIL import Image
ev = json.load(open(sys.argv[1]))
starts = [e['ts'] for e in ev if e.get('name') == 'Animation' and any(k in json.dumps(e.get('args', {})) for k in ('blur-cover', 'cv-zoom', 'cover-open'))]
t0 = min(starts or [0])
shots = sorted([e for e in ev if e.get('name') == 'Screenshot' and 'args' in e], key=lambda e: e['ts'])
fr = [((e['ts'] - t0) / 1000, list(Image.open(io.BytesIO(base64.b64decode(e['args']['snapshot']))).convert('L').resize((16, 10), Image.BOX).tobytes())) for e in shots]
out = {}
for i in range(1, len(fr) - 1):
    a, b, c = fr[i - 1][1], fr[i][1], fr[i + 1][1]
    n = sum(1 for k in range(len(b)) if abs(b[k] - a[k]) >= 5 and abs(c[k] - a[k]) <= abs(b[k] - a[k]) * .4)
    if n and fr[i][0] > 100: out[round(fr[i][0])] = n
print(json.dumps({'t0': t0, 'flash': out, 'opened': bool(starts) and len(shots) > 20}))
`
writeFileSync(join(dir, 'flash.py'), PY)
/* fileURLToPath, not .pathname: the project folder has full-width characters, which .pathname leaves escaped */
const py = process.env.PYTHON || fileURLToPath(new URL('../../.venv/bin/python', import.meta.url))
let bad = 0
for (const mode of ['cold', 'nav']) {
  for (let r = 0; r < +RUNS; r++) {
    const c = await launch(mobile ? { width: 390, height: 844, mobile: true } : { width: 1280, height: 800 })
    if (process.env.OLD_DIR || process.env.NOMOVE) await useOld(c)
    await goto(c, BASE + '/blog', 2500)
    if (!(await evaluate(c, `!!document.querySelector('.island a[href="/"]')`))) { console.log(`${BASE}/blog did not load (is the QA site running?)`); rmSync(dir, { recursive: true, force: true }); await c.close(); process.exit(2) }
    if (mode === 'cold') { await c.send('Network.enable'); await c.send('Network.setCacheDisabled', { cacheDisabled: true }) }
    const events = []
    c.on('Tracing.dataCollected', (p) => events.push(...p.value))
    await c.send('Tracing.start', { traceConfig: { includedCategories: ['cc', 'benchmark', 'devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'disabled-by-default-devtools.screenshot'], excludedCategories: ['*'] }, transferMode: 'ReportEvents' })
    await sleep(300)
    if (mode === 'cold') await c.send('Page.navigate', { url: BASE + '/' })
    else await evaluate(c, `document.querySelector('.island a[href="/"]').click()`)
    await sleep(3400)
    const done = c.once('Tracing.tracingComplete'); await c.send('Tracing.end'); await done
    await c.close()
    const file = join(dir, 'trace.json'); writeFileSync(file, JSON.stringify(events))
    const { t0, flash, opened } = JSON.parse(execFileSync(py, [join(dir, 'flash.py'), file]).toString())
    if (!opened) { bad++; console.log(`${mode.padEnd(4)} run${r + 1}: the cover's opening was not recorded`); continue }
    const at = (e) => Math.round((e.ts - t0) / 1000)
    /* times are from the start of the cover's entrance; the first frames of a page (load, page swap) are left out */
    const frames = events.filter((e) => e.name === 'PipelineReporter' && e.ph === 'b' && e.args?.frame_reporter && at(e) > 100)
    const missing = frames.filter((e) => e.args.frame_reporter.has_missing_content).map(at)
    const janky = frames.filter((e) => e.args.frame_reporter.state === 'STATE_DROPPED' && e.args.frame_reporter.affects_smoothness).map(at)
    const flashes = Object.entries(flash).map(([t, n]) => `${t}ms×${n}`)
    if (missing.length || flashes.length) bad++
    console.log(`${mode.padEnd(4)} run${r + 1}: missing tiles ${JSON.stringify(missing)}  flashes ${JSON.stringify(flashes)}  dropped (hurting smoothness) ${JSON.stringify(janky)}`)
  }
}
rmSync(dir, { recursive: true, force: true })
console.log(bad ? `${bad} run(s) with a hole or a flash` : 'no holes, no flashes')
process.exit(bad ? 1 : 0)
