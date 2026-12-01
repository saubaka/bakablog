// 视觉验收截图：前台首页（封面、卡片、堆叠）、文章、博客、搜索、404，后台登录 / 文章 / 媒体库 / 选图 / 编辑器 / 裁剪 / 块菜单 / 首页编辑 / 页面 / SEO / 关于，电脑和手机，访客系统设成浅色和深色各一遍（网站只有浅色，两遍都应该是浅色）
// node qa/visual.mjs <输出目录> [chromium|webkit]   需要 QA 实例在跑（http://localhost:5410），先跑 scripts/qa-reset.sh
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const PW = process.env.PW || 'playwright-core'
const { chromium, webkit } = await import(PW)
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = process.argv[2] || '/tmp/qa-visual', ENGINE = process.argv[3] || 'chromium'
const BASE = process.env.BASE || 'http://localhost:5410'
const cred = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/qa-credentials.json'), 'utf8'))
fs.mkdirSync(OUT, { recursive: true })
const exe = process.env.HOME + '/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
const browser = ENGINE === 'webkit' ? await webkit.launch() : await chromium.launch({ executablePath: exe })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const report = []
let pid = 0

async function run(size, theme) {
  const phone = size === 'm'
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, colorScheme: theme })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !/status of (404|409|410)/.test(m.text())) errors.push(m.text().slice(0, 160)) })
  const tag = `${ENGINE}_${size}_${theme}`
  const shot = async (n, full = false) => { await page.screenshot({ path: `${OUT}/${tag}_${n}.png`, fullPage: full }); const hs = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); report.push({ shot: `${tag}_${n}`, hscroll: hs }) }
  // front
  await page.goto(BASE + '/'); await wait(3400); await shot('01_home')
  await page.evaluate(() => scrollTo(0, innerHeight * .9)); await wait(1200); await shot('02_home_cards')
  await page.evaluate(() => { const l = document.querySelector('.nc-stack'); scrollTo(0, l.getBoundingClientRect().top + scrollY + l.offsetHeight * .45) }); await wait(1200); await shot('02b_home_stack')
  await page.evaluate(() => scrollTo(0, 0)); await wait(400)
  await page.goto(BASE + '/post/spring'); await wait(1500); await page.evaluate(() => document.querySelector('.prose figure')?.scrollIntoView({ block: 'center' })); await wait(800); await shot('03_post')
  await page.evaluate(() => document.querySelector('.code')?.scrollIntoView({ block: 'center' })); await wait(800); await shot('03b_post_code')
  await page.goto(BASE + '/blog'); await wait(1500); await shot('04_blog')
  await page.goto(BASE + '/search?q=' + encodeURIComponent('汽水')); await wait(1300); await shot('05_search')
  await page.goto(BASE + '/nope-nope'); await wait(1300); await shot('06_lost')
  // admin
  await page.goto(BASE + '/admin/login'); await wait(900); await shot('09_login')
  await page.fill('#username', cred.username); await page.fill('#password', cred.password); await page.click('.gate__go'); await page.waitForSelector('.p-row'); await wait(1000); await shot('12_posts')
  await page.goto(BASE + '/admin/#/media'); await page.waitForSelector('.ml-t[data-id]'); await wait(1200); await shot('10_media')
  await page.locator('.ml-t[data-id]').nth(1).click(); await page.waitForSelector('.ml-side.on'); await wait(800); await shot('11_media_detail')
  await page.click('[data-md="x"]'); await wait(500)
  if (!pid) {
    const r = await page.evaluate(async () => (await fetch('/admin/api/posts', { method: 'POST', headers: { 'X-CSRF-Token': document.querySelector('meta[name=csrf]').content, 'Content-Type': 'application/json' }, body: '{}' })).json())
    pid = r.id
    await page.evaluate(async (id) => {
      const lib = await (await fetch('/admin/api/media/library')).json()
      const ids = lib.items.map((x) => x.id)
      const blocks = [
        { type: 'p', html: '一段开头的文字，后面跟着一张靠左环绕的图片。' },
        { type: 'img', media: ids[2], size: 45, align: 'left', wrap: true, caption: '靠左 · 环绕', crop: { x: .2, y: 0, w: .6, h: 1 } },
        { type: 'p', html: '环绕在图片旁边的文字。'.repeat(9) },
        { type: 'h2', text: '图片组' },
        { type: 'gallery', media: ids.slice(3, 7), cols: 2 },
        { type: 'callout', html: '提示框可以换颜色。', style: 'info' },
        { type: 'table', rows: [['名字', '数量'], ['汽水', '3']], head: true },
      ]
      await fetch('/admin/api/posts/' + id, { method: 'PUT', headers: { 'X-CSRF-Token': document.querySelector('meta[name=csrf]').content, 'Content-Type': 'application/json' }, body: JSON.stringify({ title: '排版样张', blocks }) })
    }, pid)
  }
  await page.goto(BASE + `/admin/#/edit/${pid}`); await page.waitForSelector('#blocks .eb.img'); await wait(1400)
  await page.locator('#blocks .eb.img .e-pic').first().click(); await wait(700); await shot('20_editor_image')
  await page.click('.itb [data-it="crop"]'); await page.waitForSelector('.crop__rect'); await wait(900); await shot('21_crop')
  await page.click('.crop [data-c="0"]'); await wait(600)
  await page.keyboard.press('Escape')
  const p1 = page.locator('#blocks > .eb.p').first()
  if (phone) { await p1.locator('p').click(); await wait(300); await p1.locator('.gut .grip').click() } else { await p1.hover(); const g = await p1.locator('.gut .grip').boundingBox(); await page.mouse.click(g.x + g.width / 2, g.y + g.height / 2) }
  await page.waitForSelector('.bmenu'); await wait(500); await shot('22_block_menu')
  await page.keyboard.press('Escape'); await wait(300)
  await page.evaluate(() => { const el = document.querySelector('#blocks > .eb.p p'); el.focus(); const r = document.createRange(); r.setStart(el.firstChild, 0); r.setEnd(el.firstChild, 4); const s = getSelection(); s.removeAllRanges(); s.addRange(r) }); await wait(400)
  await page.click('.fmt [data-cmd="link"]'); await page.waitForSelector('.lpop input'); await wait(500); await shot('23_link')
  await page.keyboard.press('Escape'); await wait(300)
  await page.click('#blocks .gal-tools [data-lib="gallery"]', { force: true }).catch(() => {}); await page.waitForSelector('.mpk .mt[data-id]').catch(() => {}); await wait(900); await shot('24_picker')
  await page.keyboard.press('Escape'); await wait(400)
  await page.goto(BASE + '/admin/#/home'); await page.waitForSelector('#frame iframe'); await wait(3400); await shot('30_home_editor')
  await page.goto(BASE + '/admin/#/pages'); await wait(1000); await page.evaluate(() => document.querySelector('[data-acc="theme"] > button')?.click()); await wait(900); await shot('31_pages')
  await page.goto(BASE + '/admin/#/seo'); await wait(1300); await shot('32_seo')
  await page.goto(BASE + '/admin/#/about'); await wait(1300); await shot('33_about')
  report.push({ shot: tag, errors })
  await ctx.close()
}
for (const size of ['d', 'm']) for (const theme of ['light', 'dark']) await run(size, theme)
console.log(JSON.stringify(report.filter((r) => r.hscroll > 0 || (r.errors && r.errors.length)), null, 1))
console.log(`${ENGINE}: ${report.filter((r) => r.hscroll !== undefined).length} 张截图`)
await browser.close()
