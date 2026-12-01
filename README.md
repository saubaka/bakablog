# saubaka BLOG

一个只有首页、博客、搜索的个人 BLOG，配一个同样风格的管理员后台。Flask + SQLite，前台由服务端渲染，交互用原生 JS。

## 双击管理（macOS）

双击项目根目录的 `博客管理.command`，会在终端里打开菜单：启动、停止、重启开发站（:5400）和 QA 站（:5410），打开前台或后台，看日志，备份，重置 QA 数据，跑测试，安装依赖，查看安装口令。

- 网站在后台运行，关掉终端窗口不会停掉；要停就再双击一次，选「停止」。
- 日志和进程号在 `.run/` 里。
- 端口上如果是别的程序，脚本不会动它。
- 也能在终端里直接用，比如 `./博客管理.command start all`、`./博客管理.command stop`、`./博客管理.command status`，`help` 看全部。

## 本地运行

```bash
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r requirements.txt pytest
.venv/bin/flask --app wsgi seed                 # 可选：灌示例文章
.venv/bin/flask --app wsgi run --port 5400
```

第一次打开 `/admin` 会进入创建管理员的页面，需要填安装口令。口令打印在服务的日志里，也可以用 `flask --app wsgi setup-token` 查看。另一种方式是直接在命令行建管理员：`flask --app wsgi create-admin 用户名`。

数据都在 `data/` 里，包括数据库、图片、备份、密钥，可以用环境变量 `BLOG_DATA` 换位置。其他环境变量：

| 变量 | 作用 |
|---|---|
| `BLOG_SITE_URL` | 站点的完整地址，用于规范地址、站点地图和分享图 |
| `BLOG_TZ` | 时区，默认 `Asia/Shanghai` |
| `BLOG_SECURE_COOKIE=1` | 走 https 时打开 |
| `BLOG_SETUP_TOKEN` | 自己指定安装口令 |

## 部署

线上：https://blog.saubaka.com （服务器 zouter-4C8G，一个 Docker 容器 `bakablog`）。

```bash
scripts/deploy.sh          # 上传 → 在服务器上构建 → 换上 → 本机检查；不通过自动退回上一个版本
```

- 服务器上：源码在 `/opt/bakablog/src`（`Dockerfile`、`compose.yaml`），数据在 `/opt/bakablog/data`（数据库、图片、每日备份、密钥），只监听 `127.0.0.1:8080`。
- 前面是 1Panel 的 OpenResty（`/opt/1panel/www/conf.d/blog.saubaka.com.conf`，Let's Encrypt 证书）和 Cloudflare（代理，Full strict）。
- 部署成功后服务器上只留当前版本的镜像，不留旧源码和旧镜像。
- 看日志：`ssh zouter-4C8G docker logs -f bakablog`。命令行操作：`ssh zouter-4C8G docker exec bakablog flask --app wsgi <命令>`（`setup-token`、`create-admin 用户名`、`backup`）。

## 检查

```bash
.venv/bin/python -m pytest -q                   # 后端测试
scripts/qa-reset.sh                             # 重建 QA 实例的数据（data-qa）
.venv/bin/flask --app wsgi_qa run --port 5410   # QA 实例
node qa/admin.mjs <输出目录> chromium            # 后台逐项验收，也可以换成 webkit
node qa/media.mjs <输出目录> chromium            # 媒体库、编辑器图片和其他编辑功能、大封面、特效
node qa/site.mjs <输出目录> chromium             # 前台逐项验收（默认看 5400，BASE=http://localhost:5410 看 QA 实例）
node qa/visual.mjs <输出目录> chromium           # 视觉截图：电脑 / 手机 × 访客系统浅色 / 深色（网站只有浅色）
node qa/motion.mjs http://localhost:5410 <输出目录> chromium d   # 动效连续播放：录屏、逐帧帧间隔、堆叠是否连贯
node qa/safari.mjs <输出目录>                    # 真 Safari 逐项验收（WebDriver）：要先在 Safari 开发者设置里勾「允许远程自动化」，跑过一次 safaridriver --enable，再开 safaridriver -p 4723
node qa/admin_shots.mjs <输出目录> chromium      # 后台手机版和深色版截图
```

浏览器验收用 playwright-core，路径用环境变量 `PW` 指定。`admin.mjs`、`media.mjs` 会改 QA 数据，每跑一个之前先停掉 5410、跑 `scripts/qa-reset.sh`、再启动。

WebKit 录屏用 `~/Library/Caches/ms-playwright` 里 Playwright 的 WebKit 构建和系统的 ScreenCaptureKit（要屏幕录制权限），会开一个窗口录完就关，窗口被挡住也能录。Chrome 里看不出的 Safari 问题要靠它。

性能检查在 `qa/perf/`，不用装包：Node 直接通过 DevTools 协议驱动本机缓存的 Chrome for Testing（`~/Library/Caches/ms-playwright`，可用环境变量 `CHROME` 换路径），默认看 QA 实例（`BASE` 可改），只读不写数据。

```bash
node qa/perf/idlescan.mjs [mobile]        # 各页面静止时每 2 秒重绘几帧、主线程重算几次样式（静止的页面应接近 0）
node qa/perf/compfail.mjs /post/spring    # 页面上每个动画是否交给了合成器，没交的列出原因
node qa/perf/run.mjs <结果.json> [mobile]  # 滚动、悬停、换页等场景的主线程 / GPU 耗时、强制布局次数、长帧
node qa/perf/opening.mjs [轮数] [mobile]     # 首页开屏：首次打开和从博客点进首页，有没有缺图块的帧、一闪就回去的画面、影响流畅的掉帧；OLD_DIR=<旧 css/js 目录> 可对比改动前后
node qa/perf/cursor.mjs [截图目录]        # 鼠标光圈：手机、减少动态效果、离开窗口、改用触摸时的表现，静止时是否停下，移动鼠标时的开销
node qa/perf/flashes.mjs [site|admin|all] [mobile]  # 前台 21 步、后台 15 步换页和操作逐帧录屏，找闪白和一帧闪回；后台步骤会改 QA 数据，跑完 qa-reset；KEEP=1 保留有闪的帧
qa/perf/webkit/run.sh <目录> <秒> '<步骤>'   # 在 WebKit（Safari 的内核）窗口里自动点击并逐帧录屏；步骤如 '[[".island a[href=\"/blog\"]",3000],["!.pku",1200]]'，! 是滚到那里，@/路径 是点一个指向它的链接（缺页没有链接）
.venv/bin/python qa/perf/webkit/timeline.py <目录>   # 每一步的一帧最大变化和卡顿；sheet.py <目录> <图> <起ms> <止ms> 拼帧看
node qa/perf/same.mjs <目录> new           # 把所有动画定格在同一组时刻截图；OLD_DIR=<旧 css/js 所在目录> 再跑 old，
.venv/bin/python qa/perf/diff.py <目录>     # 然后逐像素对比新旧，确认改动没有改变外观
```
