/* 样张共用的内容、图标、封面。只是样张，不是产品代码。 */
window.BB = (() => {
  const root = document.documentElement

  /* status: published 已发布 · draft 草稿 · scheduled 定时 · unlisted 已下架 */
  const ALL = [
    { id: 'plan', title: '十二月想做的几件事', date: '2026-11-13', mins: 2, art: 0, status: 'draft', excerpt: '先列下来，做不做得完再说。' },
    { id: 'soda', title: '夏天最后一瓶汽水', date: '2026-11-12', mins: 3, art: 1, status: 'published', excerpt: '冰箱最里面还剩一瓶，拧开的时候，气泡声比想象中响。' },
    { id: 'cat', title: '楼下的猫换了新项圈', date: '2026-11-10', mins: 1, art: 0, status: 'draft', excerpt: '蓝色的，有一个小铃铛。' },
    { id: 'fts', title: '用 SQLite 做中文全文搜索', date: '2026-11-08', mins: 6, art: 3, status: 'published', excerpt: 'trigram 分词、两个字时的退路，和一次把索引建歪的经历。' },
    { id: 'spring', title: '给按钮加一点弹性', date: '2026-11-03', mins: 5, art: 4, status: 'published', pin: true, excerpt: '按下去会扁一点，松手会弹一下，手指就知道它被听见了。' },
    { id: 'sunset', title: '周末去海边看日落', date: '2026-10-27', mins: 2, art: 2, status: 'published', excerpt: '风很大，云很少，太阳掉进海里只用了四分钟。' },
    { id: 'books', title: '一个人的读书会：十月', date: '2026-10-20', mins: 4, art: 5, status: 'published', excerpt: '三本小说，一本讲字体的书，还有一本没看完。' },
    { id: 'docker', title: '把 BLOG 塞进一个容器', date: '2026-10-14', mins: 7, art: 0, status: 'published', excerpt: '一个镜像，一条命令，换服务器的时候不用再翻记忆。' },
    { id: 'coffee', title: '手冲咖啡的第 30 天', date: '2026-10-06', mins: 3, art: 7, status: 'published', excerpt: '水温、研磨度和耐心，三样里我最缺的是最后一样。' },
    { id: 'letter', title: '写给半年后的自己', date: '2026-09-28', mins: 4, art: 8, status: 'published', excerpt: '希望那时候的你，还记得现在为什么开始写。' },
    { id: 'color', title: '颜色是怎么让人舒服的', date: '2026-09-15', mins: 6, art: 0, status: 'published', excerpt: '饱和度低一点，明度近一点，留白多一点。' },
    { id: 'run', title: '城市夜跑地图', date: '2026-09-02', mins: 3, art: 6, status: 'published', excerpt: '沿着河跑了一圈，路灯比星星多。' },
    { id: 'fonts', title: '圆体为什么可爱', date: '2026-08-21', mins: 5, art: 0, status: 'published', excerpt: '圆头的笔画，让每个字都像被摸过一样。' },
    { id: 'notes', title: '八月的碎碎念', date: '2026-08-05', mins: 2, art: 0, status: 'published', excerpt: '热，困，想吃西瓜。' },
    { id: 'old', title: '旧版本的设计稿', date: '2026-07-30', mins: 4, art: 0, status: 'unlisted', excerpt: '留个底，不再展示了。' },
    { id: 'newyear', title: '新年第一篇', date: '2027-01-01', mins: 1, art: 8, status: 'scheduled', excerpt: '零点整，发出去。' },
  ]
  const POSTS = ALL.filter((p) => p.status === 'published')

  const md = (d) => d.slice(5).replace('-', '.')
  const full = (d) => d.replace(/-/g, '.')
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

  const PATHS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    rows: '<rect x="4" y="5" width="16" height="5" rx="2"/><rect x="4" y="14" width="16" height="5" rx="2"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    replay: '<path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4"/>',
    left: '<path d="M15 6l-6 6 6 6"/>',
    right: '<path d="M9 6l6 6-6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    star: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.3l6-.7z"/>',
    doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
    home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>',
    layout: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 9h16M10 9v11"/>',
    globe: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.5 2.5 2.5 13.5 0 16M12 4c-2.5 2.5-2.5 13.5 0 16"/>',
    info: '<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8h.01"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M4 4l16 16M10 6c.6-.1 1.3-.2 2-.2 6 0 9.5 6.2 9.5 6.2a16 16 0 0 1-2.6 3.3M6.4 7.6A15 15 0 0 0 2.5 12S6 18.5 12 18.5c1.4 0 2.6-.3 3.7-.8"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="3"/><path d="M11 18h2"/>',
    desktop: '<rect x="3" y="4" width="18" height="12" rx="2.5"/><path d="M9 20h6M12 16v4"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
    history: '<path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4"/><path d="M12 8v4l3 2"/>',
    grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>',
    image: '<rect x="4" y="5" width="16" height="14" rx="3"/><circle cx="9" cy="10" r="1.5"/><path d="M20 16l-5-5-8 8"/>',
    gallery: '<rect x="3" y="5" width="8" height="8" rx="2"/><rect x="13" y="5" width="8" height="8" rx="2"/><rect x="3" y="15" width="18" height="5" rx="2"/>',
    code: '<path d="M9 8l-4 4 4 4M15 8l4 4-4 4"/>',
    quote: '<path d="M6 17c-1-1-1.5-2.3-1.5-4 0-3 2-5.5 5-6.5M14 17c-1-1-1.5-2.3-1.5-4 0-3 2-5.5 5-6.5"/>',
    list: '<path d="M9 7h11M9 12h11M9 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01"/>',
    todo: '<rect x="4" y="5" width="6" height="6" rx="2"/><path d="M5.6 8l1.1 1.1L8.6 7M13 8h7M4 16h6M13 16h7"/>',
    heading: '<path d="M6 5v14M16 5v14M6 12h10"/>',
    para: '<path d="M5 6V5h14v1M12 5v14M9 19h6"/>',
    divider: '<path d="M4 12h3M10.5 12h3M17 12h3"/>',
    table: '<rect x="4" y="5" width="16" height="14" rx="2.5"/><path d="M4 10h16M10 10v9"/>',
    fold: '<path d="M9 6l6 6-6 6"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="3"/><path d="M16 10l5-3v10l-5-3"/>',
    link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
    bold: '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/>',
    italic: '<path d="M11 5h7M6 19h7M14 5l-4 14"/>',
    underline: '<path d="M7 5v6a5 5 0 0 0 10 0V5M5 20h14"/>',
    strike: '<path d="M5 12h14M16 7.5a4 3 0 0 0-4-2.5c-2.5 0-4 1.3-4 3M8 16.5a4 3 0 0 0 4 2.5c2.5 0 4-1.3 4-3"/>',
    marker: '<path d="M15 4l5 5-9 9H6v-5z"/><path d="M4 21h16"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    pin: '<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>',
    takedown: '<path d="M12 4v10M7 9l5 5 5-5M5 20h14"/>',
    logout: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
    more: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
    alignL: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
    alignC: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
    text: '<path d="M4 7V5h16v2M12 5v14M9 19h6"/>',
    focus: '<circle cx="12" cy="12" r="3"/><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/>',
    calendar: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
  }
  const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[n]}</svg>`

  let uid = 0
  const sparkle = (x, y, s, cls) => `<path class="${cls}" transform="translate(${x} ${y}) scale(${s})" d="M0-12C1.6-2 2-1.6 12 0 2 1.6 1.6 2 0 12-1.6 2-2 1.6-12 0-2-1.6-1.6-2 0-12Z"/>`
  const ARTS = {
    1: () => `<rect class="f-ps" width="400" height="250"/><circle class="f-2s" cx="330" cy="40" r="120"/><circle class="f-p" cx="90" cy="260" r="130" opacity=".5"/>
      <circle class="f-wa" cx="96" cy="76" r="20"/><circle class="f-w" cx="89" cy="69" r="5"/><circle class="f-wa" cx="168" cy="128" r="11"/><circle class="f-wa" cx="252" cy="84" r="30"/><circle class="f-w" cx="242" cy="74" r="7"/>
      <circle class="f-wa" cx="300" cy="176" r="15"/><circle class="f-wa" cx="206" cy="196" r="8"/><circle class="f-wa" cx="52" cy="166" r="7"/><circle class="f-1" cx="350" cy="206" r="16"/>`,
    2: () => `<rect class="f-1s" width="400" height="250"/><circle class="f-1" cx="200" cy="158" r="74"/>
      <path class="f-ps" d="M0 158q50-14 100 0t100 0 100 0 100 0V250H0z"/><path class="f-p" opacity=".38" d="M0 192q50-14 100 0t100 0 100 0 100 0V250H0z"/>
      <path class="s-w" d="M146 206h44M216 206h34M112 230h66M210 230h76"/>${sparkle(320, 60, .9, 'f-w')}${sparkle(84, 84, .6, 'f-w')}`,
    3: () => { const id = 'dp' + ++uid; return `<defs><pattern id="${id}" width="22" height="22" patternUnits="userSpaceOnUse"><circle class="f-ps" cx="3" cy="3" r="2.4"/></pattern></defs>
      <rect class="f-bg" width="400" height="250"/><rect width="400" height="250" fill="url(#${id})"/>
      <rect class="f-p" x="64" y="70" width="156" height="24" rx="12"/><rect class="f-1" x="64" y="110" width="96" height="24" rx="12"/><rect class="f-2" x="176" y="110" width="130" height="24" rx="12"/>
      <rect class="f-ps" x="64" y="150" width="200" height="24" rx="12"/><rect class="f-p" x="276" y="150" width="7" height="24" rx="3.5"/>
      <circle class="s-p" cx="318" cy="64" r="24"/><path class="s-p" d="M336 82l18 18"/>` },
    4: () => `<rect class="f-2s" width="400" height="250"/><circle class="s-p" cx="200" cy="126" r="62" opacity=".35"/><circle class="s-p" cx="200" cy="126" r="98" opacity=".2"/><circle class="s-p" cx="200" cy="126" r="134" opacity=".1"/>
      <rect class="f-p" x="132" y="100" width="136" height="52" rx="26"/><rect class="f-wa" x="152" y="114" width="44" height="10" rx="5"/>
      <path class="s-p" d="M164 190l12 12 12-12 12 12 12-12 12 12 12-12"/>${sparkle(300, 70, 1, 'f-1')}${sparkle(104, 82, .7, 'f-1')}${sparkle(320, 178, .5, 'f-p')}`,
    5: () => `<rect class="f-ps" width="400" height="250"/><circle class="f-1s" cx="330" cy="60" r="70"/>
      <g transform="translate(200 186)"><rect class="f-p" x="-112" y="-8" width="224" height="36" rx="11"/><rect class="f-1" x="-96" y="-46" width="190" height="34" rx="11" transform="rotate(-4)"/><rect class="f-2" x="-84" y="-86" width="172" height="34" rx="11" transform="rotate(3)"/><rect class="f-wa" x="-60" y="-120" width="120" height="30" rx="10" transform="rotate(-2)"/></g>`,
    6: () => `<rect class="f-p" width="400" height="250"/><circle class="f-wa" cx="330" cy="54" r="22" opacity=".35"/>
      <path class="s-route" d="M40 200C120 116 160 232 232 150S330 64 368 92"/><circle class="f-1" cx="40" cy="200" r="10"/><circle class="f-w" cx="368" cy="92" r="10"/>
      ${sparkle(110, 60, .6, 'f-w')}${sparkle(200, 40, .4, 'f-w')}${sparkle(280, 210, .5, 'f-w')}`,
    7: () => `<rect class="f-1s" width="400" height="250"/><circle class="f-w" cx="200" cy="125" r="92"/><circle class="f-1" cx="200" cy="125" r="64"/><circle class="f-ink" cx="200" cy="125" r="50"/>
      <path class="s-w" d="M178 118q22-26 44 0M184 136q16 14 32 0"/><rect class="f-w" x="282" y="114" width="40" height="22" rx="11"/>${sparkle(96, 64, .7, 'f-p')}`,
    8: () => `<rect class="f-2s" width="400" height="250"/><circle class="f-ps" cx="120" cy="150" r="96"/>
      ${sparkle(120, 150, 3.2, 'f-p')}${sparkle(286, 82, 1.4, 'f-1')}${sparkle(320, 176, .9, 'f-w')}${sparkle(232, 196, .6, 'f-p')}${sparkle(60, 48, .5, 'f-1')}`,
    9: () => {
      const v = getComputedStyle(root).getPropertyValue('--spring-bouncy').match(/-?\d*\.?\d+/g).map(Number)
      const x = (i) => (40 + i * 330 / (v.length - 1)).toFixed(1), y = (k) => (205 - k * 115).toFixed(1)
      const peak = v.indexOf(Math.max(...v))
      return `<rect class="f-bg" width="400" height="250"/><path class="s-dash" d="M30 90H380"/><path class="s-dash" d="M30 205H380"/>
        <path class="s-curve" d="M${v.map((k, i) => x(i) + ' ' + y(k)).join(' L')}"/><circle class="f-1" cx="${x(peak)}" cy="${y(v[peak])}" r="9"/><circle class="f-p" cx="40" cy="205" r="7"/><circle class="f-p" cx="370" cy="90" r="7"/>`
    },
  }
  const svgArt = (n) => `<svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ARTS[n]()}</svg>`
  /* covers stand in for photos: they keep the light palette in dark mode and are only dimmed */
  const fixArts = (scope = document) => scope.querySelectorAll('.art, .blurimg').forEach((a) => { a.dataset.p = 'a'; a.dataset.theme = 'light' })

  return { ALL, POSTS, md, full, esc, PATHS, icon, svgArt, fixArts }
})()
