// 前台逐项验收：node qa/site.mjs <输出目录> [chromium|webkit]   （默认看开发实例 http://localhost:5400）
import fs from 'node:fs'
const PW = process.env.PW || 'playwright-core'
const { chromium, webkit } = await import(PW)
const OUT = process.argv[2] || '/tmp/qa-site', ENGINE = process.argv[3] || 'chromium'
const BASE = process.env.BASE || 'http://localhost:5400'
fs.mkdirSync(OUT, { recursive: true })
const exe = process.env.HOME + '/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
const browser = ENGINE === 'webkit' ? await webkit.launch() : await chromium.launch({ executablePath: exe })
const results = []
const check = (name, ok, extra = '') => { results.push({ name, ok: !!ok, extra }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  · ' + extra : ''}`) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const until = async (fn, ms = 5000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await fn()) return true } catch (e) { /* retry */ } await wait(120) } return false }

async function run(size) {
  const phone = size === 'm'
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !/status of (404|410)/.test(m.text())) errors.push(m.text().slice(0, 160)) })
  const shot = (n, full = false) => page.screenshot({ path: `${OUT}/${ENGINE}_${n}_${size}.png`, fullPage: full })
  const hscroll = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  const tag = (s) => `${s}（${phone ? '手机' : '电脑'}）`
  try {
    await page.goto(BASE + '/')
    check(tag('开屏：封面展开、站名逐字弹入、胶囊展开都在动'), await until(() => page.evaluate(() => {
      const names = (s) => (document.querySelector(s)?.getAnimations() || []).map((a) => a.animationName)
      return names('.cover__bg').includes('cover-open') && names('.cap').includes('cap-in') && [...document.querySelectorAll('.name .ch')].every((c) => c.getAnimations().length > 0)
    }), 1200))
    check(tag('首页站名逐字弹入后安定'), await until(() => page.evaluate(() => document.querySelector('.name.done') !== null), 3200))
    const cov = await page.evaluate(() => { const c = document.querySelector('.hero--cover').getBoundingClientRect(), n = document.querySelector('.name').getBoundingClientRect(); return { h: Math.round(c.height), vh: innerHeight, top: Math.round(c.top), at: Math.round((n.top - c.top) / c.height * 100), name: document.querySelector('.name').getAttribute('aria-label'), cap: document.querySelector('.cap__t')?.textContent } })
    check(tag('封面占满一屏'), cov.top === 0 && Math.abs(cov.h - cov.vh) <= 2, JSON.stringify(cov))
    check(tag('站名和胶囊落在封面偏下的位置'), cov.at >= 50 && cov.at <= 85, cov.at + '%')
    check(tag('站名 sauのblog，胶囊 baka baka？'), cov.name === 'sauのblog' && cov.cap === 'baka baka？')
    check(tag('顶部遮罩在页面顶上时透明'), await page.evaluate(() => getComputedStyle(document.querySelector('.veil b')).opacity === '0'))
    await page.evaluate(() => scrollTo(0, 240)); await wait(400)
    check(tag('往下滚顶部遮罩渐显'), await page.evaluate(() => getComputedStyle(document.querySelector('.veil b')).opacity === '1'))
    check(tag('遮罩的滚动值写在遮罩上，不写在根元素上（根上会让整页重算样式）'), await page.evaluate(() => document.querySelector('.veil').style.getPropertyValue('--sp') === '1' && document.documentElement.style.getPropertyValue('--sp') === ''))
    check(tag('开屏不闪：封面图的入场缩放在外层、推近在图片上并保持首帧，胶囊文字提前分层，圆点弹出不进合成器'), await page.evaluate(() => {
      const px = document.querySelector('.cover__px'), img = px.querySelector('img')
      if (!img) return true
      const kb = getComputedStyle(img).animationName.split(', '), fills = getComputedStyle(img).animationFillMode.split(', ')
      const kf = (n) => [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules] } catch (e) { return [] } }).flatMap((r) => r.cssRules ? [r, ...r.cssRules] : [r]).find((r) => r.type === CSSRule.KEYFRAMES_RULE && r.name === n)?.cssText || ''
      return getComputedStyle(px).animationName.includes('blur-cover') && !kb.includes('blur-cover') && fills[kb.indexOf('kb')] === 'backwards' && /will-change: transform, opacity/.test([...document.styleSheets].flatMap((s) => { try { return [...s.cssRules] } catch (e) { return [] } }).flatMap((r) => r.cssRules ? [...r.cssRules] : [r]).filter((r) => r.selectorText && r.selectorText.includes('.cap__t')).map((r) => r.cssText).join(' ')) && /outline-color/.test(kf('dot-in'))
    }))
    if (!phone) {
      await page.mouse.move(1180, 420); await page.mouse.move(1190, 430); await wait(600)
      check(tag('鼠标光圈：移动鼠标后画出光圈，系统指针隐藏，画布不挡点击'), await page.evaluate(() => document.documentElement.classList.contains('cur-on') && !!document.querySelector('canvas.cursor-cv') && getComputedStyle(document.body).cursor === 'none' && document.elementFromPoint(1190, 430).tagName !== 'CANVAS'))
      check(tag('鼠标光圈：鼠标停下后不再请求帧'), await page.evaluate(() => new Promise((res) => { let n = 0; const o = requestAnimationFrame; window.requestAnimationFrame = (f) => { n++; return o(f) }; setTimeout(() => { window.requestAnimationFrame = o; res(n) }, 1200) })) === 0)
    } else {
      await page.tap('.cap'); await wait(300)
      check(tag('鼠标光圈：触屏不启用'), await page.evaluate(() => !document.documentElement.classList.contains('cur-on') && !document.querySelector('canvas.cursor-cv')))
    }
    check(tag('无限动画都能交给合成器：SVG 用 transform，封面推近和开场不抢 scale，扫光用 translate'), await page.evaluate(() => {
      const kf = (n) => [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules] } catch (e) { return [] } }).flatMap((r) => r.cssRules ? [r, ...r.cssRules] : [r]).find((r) => r.type === CSSRule.KEYFRAMES_RULE && r.name === n)?.cssText || ''
      return /transform/.test(kf('drift-x')) && !/translate:/.test(kf('drift-x')) && /transform/.test(kf('bob')) && /transform/.test(kf('blur-cover')) && !/filter/.test(kf('rise')) && /filter/.test(kf('rise-f')) && /translate/.test(kf('sweep')) && !/background/.test(kf('sweep'))
    }))
    const cards = await page.evaluate(() => [...document.querySelectorAll('.nc-card .nc__in')].map((c) => { const r = c.getBoundingClientRect(), s = getComputedStyle(c); return { l: Math.round(r.left), w: Math.round(r.width), blur: s.backdropFilter || s.webkitBackdropFilter || '', rad: parseFloat(s.borderTopLeftRadius), bg: s.backgroundColor } }))
    check(tag('最新文章一行一张、同宽'), cards.length >= 6 && cards.every((c) => c.l === cards[0].l && c.w === cards[0].w) && cards[0].w > (phone ? 320 : 700), cards.length + ' 张 · ' + (cards[0] || {}).w + 'px')
    check(tag('卡片是半透明磨砂、圆角'), cards.every((c) => /blur/.test(c.blur) && c.rad >= 20 && /rgba?\(.*,\s*0?\.\d+\)$/.test(c.bg)), JSON.stringify(cards[0]))
    const deck = await page.evaluate(async () => {
      const l = document.querySelector('.nc-stack')
      scrollTo(0, l.getBoundingClientRect().top + scrollY + l.offsetHeight * .5)
      await new Promise((r) => setTimeout(r, 1300))
      return [...document.querySelectorAll('.nc-card')].map((c) => ({ k: +(c.style.getPropertyValue('--k') || 0), top: Math.round(c.getBoundingClientRect().top), scale: getComputedStyle(c.querySelector('.nc__in')).scale }))
    })
    check(tag('滚到卡片中段时前面的卡片吸住、缩小、叠在下面'), deck[0].k > .5 && deck[0].scale !== '1' && deck[0].scale !== 'none' && deck[1].top > deck[0].top, JSON.stringify(deck.slice(0, 3)))
    check(tag('分区标题是图标加标题，没有镂空英文；置顶是「置顶」小胶囊'), await page.evaluate(() => document.querySelectorAll('.sec__en, .sticker').length === 0 && document.querySelectorAll('.sec__head--ic .sec__ic').length === 2 && document.querySelector('.pku__tag')?.textContent.trim() === '置顶'))
    if (!phone) {
      await page.evaluate(() => document.querySelector('.pku').scrollIntoView({ block: 'center' })); await wait(800)
      const pb = await page.locator('.pku').boundingBox()
      await page.mouse.move(pb.x + pb.width * .7, pb.y + pb.height * .4); await wait(800)
      const hov = await page.evaluate(() => { const s = getComputedStyle(document.querySelector('.pku')); return { tr: s.transform, tl: s.translate } })
      check('卡片悬停：上浮，不往后倾斜', hov.tr === 'none' && /-4px/.test(hov.tl), JSON.stringify(hov))
      await page.mouse.move(5, 5)
    }
    await page.evaluate(() => scrollTo(0, 0)); await wait(500)
    if (!phone) {
      await page.click('.cover__down'); await wait(1200)
      check('点封面底部的箭头滚到正文', await page.evaluate(() => scrollY > document.querySelector('.hero--cover').offsetHeight - 120))
      await page.evaluate(() => scrollTo(0, 0)); await wait(500)
    }
    check(tag('首页没有横向滚动'), await hscroll() <= 0)
    const island = await page.evaluate(() => { const r = document.querySelector('.island').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(innerHeight - r.bottom), w: Math.round(r.width) } })
    check(tag('灵动岛位置'), phone ? island.bottom < 40 : island.top < 30, JSON.stringify(island))
    check(tag('导航滑块在「首页」下'), await page.evaluate(() => { const p = document.querySelector('.nav-pill').getBoundingClientRect(), a = document.querySelector('[data-nav="home"]').getBoundingClientRect(); return Math.abs(p.left - a.left) < 2 && Math.abs(p.width - a.width) < 2 }))
    await shot('01_home')
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await wait(900); await page.evaluate(() => scrollTo(0, 0)); await wait(300)
    await shot('01_home_full', true)
    if (!phone) {
      await page.hover('.name'); await wait(200)
      check('鼠标划过站名字母跳一下', await page.evaluate(() => document.querySelector('.name').classList.contains('wave')))
      for (let i = 0; i < 5; i++) await page.click('.name', { delay: 20 })
      check('连点站名五下撒纸片', await until(() => page.evaluate(() => !!document.querySelector('.fx-canvas')), 1000))
    }
    // island navigation without a reload
    const marker = await page.evaluate(() => { document.querySelector('.island').dataset.keep = 'yes'; return true })
    await page.click('.island [data-nav="blog"]')
    let mid = 0
    await until(async () => (mid = await page.evaluate(() => document.getAnimations().map((a) => a.effect && a.effect.pseudoElement).filter(Boolean).length)) > 0, 1500)
    await page.waitForURL(/\/blog$/)
    await wait(700)
    check(tag('换页不刷新，灵动岛还是同一个'), marker && await page.evaluate(() => document.querySelector('.island').dataset.keep === 'yes' && document.querySelector('#view').dataset.page === 'blog'))
    check(tag('换页有视图转场'), mid > 0, String(mid))
    check(tag('博客第一屏 8 篇'), await page.locator('#list .card').count() === 8)
    await shot('02_blog')
    await page.locator('[data-act="more"]').scrollIntoViewIfNeeded(); await wait(300)
    check(tag('加载更多的圆环平时不转（看不见的无限动画也会让页面每帧重画）'), await page.evaluate(() => document.querySelector('.more__spin').getAnimations().length === 0))
    const w0 = await page.evaluate(() => document.querySelector('[data-act="more"]').offsetWidth)
    await page.click('[data-act="more"]')
    const ring = await until(() => page.evaluate((w) => { const b = document.querySelector('[data-act="more"]'); return b && b.classList.contains('loading') && b.offsetWidth < w * .6 }, w0), 1200)
    check(tag('加载更多：按钮收成转圈的小圆环'), ring)
    const sk = await until(() => page.evaluate(() => document.querySelectorAll('.skel-card').length > 0), 1500)
    check(tag('加载更多出现骨架'), sk)
    check(tag('新文章逐个浮现（位移淡入和模糊分成两段动画）'), await until(() => page.evaluate(() => [...document.querySelectorAll('#list .card')].slice(8).some((c) => { const n = c.getAnimations().map((a) => a.animationName); return n.includes('rise') && n.includes('rise-f') })), 3000))
    check(tag('加载更多后共 12 篇，按钮消失'), await until(async () => (await page.locator('#list .card').count()) === 12 && (await page.locator('[data-act="more"]').count()) === 0, 4000))
    await page.evaluate(() => scrollTo(0, 0)); await wait(300)
    // the grid is the default (2026-12-03); the list is the reader's choice and is remembered
    check(tag('默认是网格'), await page.evaluate(() => document.getElementById('list').classList.contains('grid')))
    await shot('03_blog_grid')
    await page.click('[data-layout="list"]'); await wait(900)
    check(tag('切换成列表'), await page.evaluate(() => !document.getElementById('list').classList.contains('grid')))
    await page.reload(); await wait(800)
    check(tag('列表视图会被记住'), await page.evaluate(() => !document.getElementById('list').classList.contains('grid')))
    // shared cover into the post
    await page.locator('.card[data-post="spring"]').scrollIntoViewIfNeeded()
    await page.click('.card[data-post="spring"] h2')
    let groups = 0
    await until(async () => (groups = await page.evaluate(() => document.getAnimations().map((a) => a.effect && a.effect.pseudoElement).filter((x) => x && /cover|title/.test(x)).length)) > 0, 1500)
    const bodyIn = await until(() => page.evaluate(() => { const ps = [...document.querySelectorAll('.post .prose > *')].slice(0, 4); return ps.length > 0 && ps.some((e) => e.getAnimations().some((a) => a.animationName === 'rise')) }), 1500)
    await page.waitForURL(/\/post\/spring$/); await wait(900)
    check(tag('封面和标题共享元素飞进文章页'), groups > 0, String(groups))
    check(tag('正文也有入场动画'), bodyIn)
    check(tag('文章页有目录或在窄屏隐藏'), phone ? true : await page.locator('.toc a').count() === 3)
    check(tag('代码高亮'), await page.locator('.code .k, .code .nt, .code .nl, .code .nc').count() > 0)
    check(tag('代码里的高亮片段都是行内、都看得见（不和页面类名撞车）'), await page.evaluate(() => [...document.querySelectorAll('.code pre span')].every((s) => { const c = getComputedStyle(s); return c.display === 'inline' && c.position === 'static' && s.getClientRects().length > 0 })))
    await shot('04_post')
    await page.evaluate(() => scrollTo(0, 900)); await wait(1000)
    check(tag('往下读灵动岛变成阅读进度'), await page.evaluate(() => document.querySelector('.island').dataset.face === 'read'))
    await shot('05_post_reading')
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await wait(400)
    check(tag('读到底进度 100% 并撒星星'), await until(() => page.evaluate(() => document.querySelector('.read-pct').textContent === '100%'), 2000) && await until(() => page.evaluate(() => document.querySelectorAll('.star').length > 0), 1500))
    await page.locator('.prose .copy').scrollIntoViewIfNeeded(); await page.click('.prose .copy')
    check(tag('复制代码变成已复制'), await until(async () => (await page.locator('.prose .copy span').textContent()) === '已复制', 2000))
    await page.locator('.prose [data-zoom]').scrollIntoViewIfNeeded(); await page.click('.prose [data-zoom]'); await wait(800)
    check(tag('点图片放大'), await page.locator('.lightbox').count() === 1)
    check(tag('图片放大时灵动岛收起'), await page.evaluate(() => getComputedStyle(document.querySelector('.island')).opacity === '0'))
    await shot('06_zoom')
    await page.click('.lightbox'); await wait(800)
    check(tag('再点一下收起'), await page.locator('.lightbox').count() === 0)
    check(tag('图片收起后灵动岛回来'), await page.evaluate(() => getComputedStyle(document.querySelector('.island')).opacity === '1'))
    await page.goBack(); await wait(1200)
    check(tag('浏览器后退回到列表'), await page.evaluate(() => document.querySelector('#view').dataset.page === 'blog' && location.pathname === '/blog'))
    // the arrow back on a post: back to the same spot in the list, with the posts added by "load more" still there
    await page.locator('[data-act="more"]').scrollIntoViewIfNeeded(); await page.click('[data-act="more"]')
    await until(async () => (await page.locator('#list .card').count()) === 12, 4000); await wait(700)
    const pick = await page.evaluate(() => { const c = [...document.querySelectorAll('#list .card')][9]; c.scrollIntoView({ block: 'center' }); return c.dataset.post })
    await wait(900)
    const yl = await page.evaluate(() => Math.round(scrollY))
    await page.click(`.card[data-post="${pick}"] h2`); await page.waitForURL(/\/post\//); await wait(1300)
    const bk = await page.evaluate(() => { const a = document.querySelector('.back'); const r = a.getBoundingClientRect(); return { pos: getComputedStyle(a).position, left: Math.round(r.left), top: Math.round(r.top) } })
    check(tag('文章页左上角有固定的返回箭头'), bk.pos === 'fixed' && bk.left >= 12 && bk.top >= 10 && bk.top < 80, JSON.stringify(bk))
    await page.click('.back'); await page.waitForURL(/\/blog$/); await wait(1300)
    const yb = await page.evaluate(() => Math.round(scrollY)), nb = await page.locator('#list .card').count()
    check(tag('点返回箭头回到列表原来的位置，加载过的文章还在'), Math.abs(yb - yl) < 6 && nb === 12, `${yl} → ${yb}, ${nb} 篇`)
    // search in the island
    await page.evaluate(() => scrollTo(0, 0)); await wait(300)
    await page.click('.island [data-act="search"]'); await wait(700)
    check(tag('灵动岛展开成搜索框'), await page.evaluate(() => document.querySelector('.island').dataset.face === 'search'))
    await page.keyboard.type('汽水'); await wait(900)
    check(tag('搜索出结果并高亮'), await page.locator('.sres .hit').count() >= 1 && await page.locator('.sres mark').count() >= 1)
    await shot('07_search')
    await page.keyboard.press('Enter'); await page.waitForURL(/\/post\//); await wait(800)
    check(tag('回车打开第一条'), page.url().includes('/post/'))
    await page.keyboard.press('/'); await wait(500); await page.keyboard.type('zzzz'); await wait(900)
    check(tag('搜不到时颜文字和推荐词'), await page.locator('.s-empty .chip').count() >= 3)
    await page.keyboard.press('Escape'); await wait(700)
    check(tag('Esc 收起搜索'), await page.evaluate(() => document.querySelector('.island').dataset.face !== 'search'))
    await page.goto(BASE + '/search?q=' + encodeURIComponent('弹性'))
    check(tag('搜索页结果和高亮'), await page.locator('.hits-page .row').count() >= 1 && await page.locator('.hits-page mark').count() >= 1)
    await shot('08_search_page')
    // light only: no light/dark switch, and a visitor whose system is dark still gets the light page
    check(tag('导航里没有深浅切换'), await page.locator('.island [data-act="theme"]').count() === 0)
    const dctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, colorScheme: 'dark' })
    const dp = await dctx.newPage()
    await dctx.addInitScript(() => { try { localStorage.setItem('bb-t', 'dark') } catch (e) { /* old saved choice */ } })
    const lightOn = async (path) => {
      await dp.goto(BASE + path); await wait(1400)
      return dp.evaluate(() => { const b = getComputedStyle(document.body), m = b.backgroundColor.match(/\d+/g).map(Number); return document.documentElement.dataset.theme === 'light' && getComputedStyle(document.documentElement).colorScheme === 'light' && Math.min(...m.slice(0, 3)) > 230 })
    }
    check(tag('系统是深色、存过旧的深色选择时，首页仍是浅色'), await lightOn('/'))
    check(tag('系统是深色时，文章页仍是浅色'), await lightOn('/post/spring'))
    await dp.screenshot({ path: `${OUT}/${ENGINE}_09_post_system_dark_${size}.png` })
    await dctx.close()
    // 404, 410, preview
    const r404 = await page.goto(BASE + '/no-such-page'); await wait(1000)
    check(tag('404 页'), r404.status() === 404 && await page.locator('.lost .kao').count() === 1)
    check(tag('内容少的页面页脚也贴在最下面'), await page.evaluate(() => Math.abs(document.querySelector('.foot').getBoundingClientRect().bottom - innerHeight) <= 1))
    await shot('11_404')
    await page.goto(BASE + '/post/notes'); await wait(1300)
    const ft = await page.evaluate(() => { const f = document.querySelector('.foot').getBoundingClientRect(), a = document.querySelector('.around').getBoundingClientRect(); return { foot: Math.round(f.bottom), vh: innerHeight, gap: Math.round(f.top - a.bottom) } })
    check(tag('短文章：页脚贴底，上一篇 / 下一篇在页脚正上方'), Math.abs(ft.foot - ft.vh) <= 1 && ft.gap >= 0 && ft.gap < 60, JSON.stringify(ft))
    const r410 = await page.goto(BASE + '/post/old-design')
    check(tag('已下架的文章是 410'), r410.status() === 410)
    const draft = await page.goto(BASE + '/?preview=draft')
    check(tag('不登录看不到首页草稿'), draft.status() === 200 && !(await page.content()).includes('data-preview="1"'))
    check(tag('各页没有横向滚动'), await hscroll() <= 0)
  } catch (e) {
    check(tag('流程没有中断'), false, e.message.split('\n')[0])
    await shot('99_crash')
  }
  check(tag('控制台没有报错'), errors.length === 0, errors.slice(0, 3).join(' | '))
  await ctx.close()
}
await run('d')
await run('m')
const pass = results.filter((r) => r.ok).length
console.log(`\n${ENGINE}: ${pass}/${results.length} 通过`)
fs.writeFileSync(`${OUT}/${ENGINE}_site_results.json`, JSON.stringify(results, null, 1))
await browser.close()
process.exit(pass === results.length ? 0 : 1)
