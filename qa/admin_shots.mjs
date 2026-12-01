// 后台的手机版截图，以及系统设成深色时的截图（网站只有浅色，应该和浅色一样）（视觉验收用）：node qa/admin_shots.mjs <输出目录> [chromium|webkit]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const PW = process.env.PW || 'playwright-core'
const { chromium, webkit } = await import(PW)
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = process.argv[2], ENGINE = process.argv[3] || 'chromium', BASE = process.env.BASE || 'http://localhost:5410'
const cred = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/qa-credentials.json'), 'utf8'))
const exe = process.env.HOME + '/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
const browser = ENGINE === 'webkit' ? await webkit.launch() : await chromium.launch({ executablePath: exe })
fs.mkdirSync(OUT, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0
for (const [size, dark] of [['m', false], ['d', true], ['m', true]]) {
  const phone = size === 'm'
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, colorScheme: dark ? 'dark' : 'light' })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const tag = `${ENGINE}_${size}${dark ? '_dark' : ''}`
  const shot = (n) => page.screenshot({ path: `${OUT}/${tag}_${n}.png` })
  const hs = async (n) => { const v = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (v > 0) { bad++; console.log('HSCROLL', tag, n, v) } }
  await page.goto(BASE + '/admin/login'); await wait(1300); await shot('01_login'); await hs('login')
  await page.fill('#username', cred.username); await page.fill('#password', cred.password); await page.click('.gate__go'); await page.waitForSelector('.p-row'); await wait(1200)
  await shot('02_posts'); await hs('posts')
  await page.locator('.p-row [data-chk]').nth(1).click(); await page.locator('.p-row [data-chk]').nth(2).click(); await wait(800); await shot('03_dock'); await hs('dock')
  await page.locator('.dock [data-dock="x"]').click(); await wait(500)
  await page.locator('.p-row').nth(3).click(); await page.waitForSelector('#ed .e-title'); await wait(1300); await shot('04_editor'); await hs('editor')
  const lastP = page.locator('#blocks .eb.p p').last(); await lastP.click()
  await page.evaluate(() => { const el = [...document.querySelectorAll('#blocks .eb.p p')].pop(); const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r) })
  await page.keyboard.press('Enter'); await page.keyboard.type('/'); await wait(700); await shot('05_slash')
  await page.keyboard.press('Escape'); await page.keyboard.press('Backspace'); await page.keyboard.press('Backspace'); await wait(300)
  await page.click('[data-act="side"]'); await wait(900); await shot('06_side'); await hs('side')
  if (phone) { await page.click('.sheet-scrim').catch(() => {}); await wait(600) }
  await page.goto(BASE + '/admin/#/home'); await page.waitForSelector('#frame iframe'); await wait(2200); await shot('07_home'); await hs('home')
  await page.goto(BASE + '/admin/#/pages'); await page.waitForSelector('.acc2'); await wait(1200); await shot('08_pages'); await hs('pages')
  await page.goto(BASE + '/admin/#/seo'); await page.waitForSelector('#seo-tpl'); await wait(1200); await shot('09_seo'); await hs('seo')
  await page.goto(BASE + '/admin/#/about'); await page.waitForSelector('.ver'); await wait(1600); await shot('10_about'); await hs('about')
  if (errors.length) { bad++; console.log('ERRORS', tag, errors.slice(0, 3)) }
  await ctx.close()
}
await browser.close()
console.log(bad ? `有 ${bad} 处问题` : '没有横向滚动，没有报错')
