<p align="center">
  <img src="https://raw.githubusercontent.com/saubaka/bakablog/main/app/static/img/icon.svg" width="128" height="128" alt="sauのblog">
</p>

<h1 align="center">sauのblog</h1>

<p align="center">
  <b>简体中文</b> · <a href="https://github.com/saubaka/bakablog/blob/main/README.zh-TW.md">繁體中文</a> · <a href="https://github.com/saubaka/bakablog/blob/main/README.ja.md">日本語</a> · <a href="https://github.com/saubaka/bakablog/blob/main/README.en.md">English</a>
</p>

<p align="center">浅蓝配色的个人博客系统：首页、博客、搜索三页，加一个同样风格的管理后台</p>

<p align="center">
  <a href="https://github.com/saubaka/bakablog/blob/main/LICENSE"><img src="https://img.shields.io/github/license/saubaka/bakablog?color=8cc2ee" alt="License"></a>
  <a href="https://github.com/saubaka/bakablog/releases"><img src="https://img.shields.io/github/v/release/saubaka/bakablog?label=version&color=8cc2ee" alt="Version"></a>
  <a href="https://blog.saubaka.com"><img src="https://img.shields.io/badge/demo-blog.saubaka.com-8cc2ee" alt="Demo"></a>
  <img src="https://img.shields.io/badge/Python-3.12-a29ba0" alt="Python">
  <img src="https://img.shields.io/badge/Flask-3.1-a29ba0" alt="Flask">
  <img src="https://img.shields.io/badge/SQLite-a29ba0" alt="SQLite">
  <img src="https://img.shields.io/badge/Docker-a29ba0" alt="Docker">
</p>

## 简介

sauのblog 是一个个人博客系统。前台只有首页、博客和搜索三页，另有一个风格一致的管理后台。后端是 Flask + SQLite，页面由服务端渲染，交互用原生 JavaScript，没有构建步骤。整个站点跑在一个 Docker 容器里，数据库、图片、备份和密钥都放在同一个数据目录。

外观只有浅色，以淡灰和浅蓝为主，白偏粉点缀。首页是满屏大封面，站名是贴纸风格的大字。博客列表是磨砂卡片。换页、打开大图、切换标签时都有过渡动画，页面上的模块会随滚动浮入、淡出，这些动画直接在页面上完成，不使用视图转场，所以在 Safari 里同样连贯。图片还没加载好时先显示一块浅蓝，好了再淡入。断网、页面没打开、加载失败时，顶部的灵动岛会变成一句简短的提示；网络恢复后，没加载出来的图片会自动重新加载。系统开启“减少动态效果”时，动画会停下来。

后台可以写文章、管理图片、拖动排列首页、调整主题配色和鼠标特效、设置 SEO，还能在“关于”页检查新版本和备份数据。

演示站：<https://blog.saubaka.com>（作者自己的博客）。

## 安装

需要一台装有 Docker 和 Docker Compose v2 的 Linux 服务器、一个域名，以及一个负责 HTTPS 的反向代理（nginx、Caddy、OpenResty 等都可以）。

```bash
mkdir -p /opt/bakablog && cd /opt/bakablog
git clone https://github.com/saubaka/bakablog src
mkdir -p data && sudo chown 1000:1000 data
```

数据目录 `data` 和源码目录 `src` 放在一起，`compose.yaml` 会把 `../data` 挂进容器。容器里的程序用 uid 1000 运行，所以数据目录要归 1000 所有。

`compose.yaml` 里写的是演示站的地址。在 `src` 里新建一个 `compose.override.yaml`，改成自己的设置（这个文件不在仓库里，以后 `git pull` 不会和它冲突）：

```yaml
services:
  blog:
    environment:
      BLOG_SITE_URL: https://blog.example.com
      BLOG_TZ: Asia/Shanghai
```

然后构建并启动：

```bash
cd /opt/bakablog/src
docker compose up -d --build
```

打开 `https://你的域名/admin`，会进入创建管理员的页面。这时程序会生成一个安装口令并打印在日志里：

```bash
docker logs bakablog 2>&1 | grep 安装口令
```

填入安装口令、用户名和密码（至少 10 位），管理员就创建好了。也可以用 `docker exec bakablog flask --app wsgi setup-token` 查看口令，或者不用网页，直接执行 `docker exec -it bakablog flask --app wsgi create-admin 用户名` 创建管理员。

### 反向代理

容器只监听本机的 `127.0.0.1:8080`，要由反向代理转发进来。以 nginx 为例：

```nginx
location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    client_max_body_size 16m;
}
```

登录失败的次数按 `X-Real-IP` 计算，所以这个头一定要设成访客的真实地址。站点在 Cloudflare 后面时，要设成 `CF-Connecting-IP`，并且只信任 Cloudflare 的网段。上传的图片单张不超过 16 MB。

### 更新

```bash
cd /opt/bakablog/src
git pull
docker compose up -d --build
```

数据库结构的变化会在启动时自动迁移。后台“关于”页会到 GitHub 查新版本，并显示每个版本的更新内容。更新前建议先在“关于”页点一次“立即备份”。各版本的改动见 [CHANGELOG.md](https://github.com/saubaka/bakablog/blob/main/CHANGELOG.md)。

### 本地试用

不用 Docker 也能在自己电脑上跑起来：

```bash
git clone https://github.com/saubaka/bakablog && cd bakablog
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/flask --app wsgi seed              # 可选：写入示例文章
.venv/bin/flask --app wsgi run --port 5400
```

然后打开 <http://localhost:5400/admin>，安装口令会打印在终端里。数据默认放在项目里的 `data/`。

## 前台页面

| 地址 | 内容 |
|---|---|
| `/` | 首页。由封面区、置顶文章、最新文章和一段文字组成，顺序和显示与否在后台调整。封面区可以是纯色、图片背景或满屏大封面。 |
| `/blog` | 全部文章，可切换列表和网格两种排法，可按年份分组，往下翻时加载更多。 |
| `/post/<地址>` | 文章页。有目录、阅读进度、上一篇和下一篇，图片可以点开看大图。 |
| `/search` | 搜索标题、摘要和正文，可以设置推荐词。 |
| `/sitemap.xml`、`/robots.txt` | 站点地图和 robots，后台可以修改。 |
| `/og/<地址>.png` | 自动生成的分享图，用在社交平台的链接预览里。 |

找不到的页面和其他错误都有自己的错误页，风格和站点一致。

## 管理后台

打开 `/admin` 登录。电脑上菜单在左侧，手机上从左边滑出。

| 菜单 | 内容 |
|---|---|
| 仪表盘 | 概览数字、近期文章、快捷操作（含立即备份）、站点状态（含最近一次备份）和最近图片。 |
| 文章 | 按全部、已发布、草稿、定时、已下架、回收区分类查看，可以搜索标题、批量上架、下架、删除和恢复。编辑器有 15 种内容块：段落、两级标题、无序和有序列表、待办、引用、提示框、代码、图片、图集、表格、折叠、分隔线和视频链接。图片可以从媒体库选、上传，也可以直接填 https 图片地址引用外部图片；可以裁剪、文字环绕或通栏显示。每篇文章可以设置封面、地址、置顶、定时发布、单篇 SEO 和分享图，并且会自动保存历史版本，随时可以还原。编辑时可以切换电脑和手机预览。 |
| 媒体 | 上传图片，图片会转成 WebP 并生成缩略图。可以填写替代文字、裁剪、设置焦点、替换图片，还能看到每张图片在哪里被使用。 |
| 首页 | 拖动排列首页的各个块。封面区可以设置背景、封面图（从媒体库选，或用随程序附带的 10 张插画封面）和显示范围、高度、遮罩、底部模糊、弹幕、站名样式和悬停效果，也可以从封面图里取色，一键配好站名的颜色。改动先存为草稿，左边实时预览，点“发布”后才会上线。 |
| 页面 | 博客页（标题、每页篇数、列表或网格、按年分组）、搜索页的推荐词、404 页，以及导航和页脚。 |
| 主题 | 主色、字体（黑体或楷体）、动效强度（完整、减弱、关闭），滚动动效（模块随滚动入场、出场，可选样式和幅度），顶部遮罩（高度、模糊、浓度，可关），全站特效（点击冒爱心、飘落的樱花、开屏加载条、自定义鼠标），以及鼠标和加载条的详细设置，旁边有实时体验区。 |
| SEO | 标题模板、站点描述、默认分享图，Google、Bing 和百度的站点验证，robots、站点地图、重定向，以及逐篇检查。已发布文章改地址时，会自动加一条 301 重定向。 |
| 关于 | 版本号、到 GitHub 检查新版本、更新日志、数据备份（立即备份、下载），以及系统信息。 |

## 新站的初始状态

刚部署好的站有一篇置顶的示例文章“*测试文章”，每种内容块都用了一次，方便看排版；里面的图片是从 blog.saubaka.com 引用的，不会存进你的媒体库，不需要时在后台删掉即可。首页是满屏大封面，配一张随程序发布的浅蓝天空图，弹幕是关着的。站名“sauのblog”、一句话“baka baka？”、页脚和 SEO 描述都是默认文字，可以在后台的“首页”“页面”“SEO”里改成自己的。

想先看看有内容时的样子，可以执行 `flask --app wsgi seed`，它会写入十几篇示例文章和几张示例图片。加上 `--danmaku` 会同时打开首页弹幕。库里已经有文章（示例文章除外）时，这个命令不会执行。

## 配置

除了下面这些环境变量，其余设置都在后台里改。

| 环境变量 | 默认值 | 说明 |
|---|---|---|
| `BLOG_SITE_URL` | 空 | 站点的完整地址，例如 `https://blog.example.com`，用于规范链接、站点地图和分享图。为空时使用请求里的地址。 |
| `BLOG_SECURE_COOKIE` | `0` | 通过 HTTPS 访问时设为 `1`。登录 cookie 会只走 HTTPS，并且发送 HSTS。`compose.yaml` 里默认是 `1`。 |
| `BLOG_TZ` | `Asia/Shanghai` | 时区，影响文章日期和定时发布。 |
| `BLOG_DATA` | 项目里的 `data/` | 数据目录。容器里固定是 `/data`。 |
| `BLOG_SETUP_TOKEN` | 空 | 自己指定安装口令。为空时在第一次打开 `/admin` 时随机生成，并打印在日志里。 |
| `BLOG_UPDATE_REPO` | `saubaka/bakablog` | “关于”页检查更新时使用的 GitHub 仓库。 |
| `BLOG_BUILD` | 空 | 构建号，显示在“关于”页。 |

## 数据与备份

数据目录里有这些内容：

| 路径 | 内容 |
|---|---|
| `blog.sqlite3` | 数据库：文章、历史版本、设置和登录记录。 |
| `media/` | 上传的图片和缩略图。 |
| `og/` | 生成过的分享图，删掉后会重新生成。 |
| `backups/` | 备份文件，只保留最近 7 个。 |
| `secret.key` | 登录用的签名密钥，第一次启动时生成，不要外传。 |

每个备份是一个 zip，里面有数据库的一致快照和全部上传的图片。管理员进入后台时，如果距离上次备份超过 24 小时，会自动备份一次。也可以在“关于”页立即备份、下载备份，或者执行 `flask --app wsgi backup`。

搬到另一台服务器时，把整个数据目录复制过去即可。

## 命令行

在容器里执行时，前面加上 `docker exec -it bakablog`。

| 命令 | 作用 |
|---|---|
| `flask --app wsgi setup-token` | 显示安装口令，只在还没有管理员时可用。 |
| `flask --app wsgi create-admin <用户名>` | 直接创建管理员。密码在提示后输入，也可以放在环境变量 `BLOG_ADMIN_PASSWORD` 里。只能有一个管理员。 |
| `flask --app wsgi backup` | 立即备份一次，备份文件写到 `backups/`。 |
| `flask --app wsgi seed [--danmaku]` | 往空库里写入示例文章和图片。 |

## 登录与安全

- 只有一个管理员。第一次创建要填安装口令，密码至少 10 位。
- 同一个地址 10 分钟内登录失败 5 次后，要等一会儿才能再试。
- 一次登录最长有效 30 天。退出后这次登录立刻失效，修改密码后其他设备上的登录也会失效。
- 访客浏览前台时不会收到任何 cookie。样式、脚本和图片的地址里带有内容指纹，内容变了地址才会变，所以浏览器拿到一次后就一直用本地缓存、不再询问服务器，只有换掉的文件才会重新下载；CDN 也可以长期缓存。后台的所有响应都不缓存。
- 下架或放进回收区的文章，不再对外提供分享图。

## 已知限制

界面只有简体中文，也只有浅色，没有深色模式。

没有评论、标签、分类和自定义页面，也没有 RSS。视频块只显示一个链接卡片，不会嵌入播放器。

搜索用的是简单的包含匹配，适合文章不多的个人博客。

分享图里的中文需要 CJK 字体。Docker 镜像已经装好了 Noto Sans CJK；在本地运行时，程序会尝试使用系统里的中文字体。

## 开发

```bash
.venv/bin/pip install -r requirements.txt pytest
.venv/bin/python -m pytest -q
node --check app/static/js/site.js app/static/js/admin.js app/static/js/cursor.js
```

| 路径 | 内容 |
|---|---|
| `app/` | Flask 程序。`public.py` 是前台，`admin.py` 和 `api.py` 是后台页面和接口，`posts.py`、`media.py`、`render.py`、`seo.py` 分别处理文章、图片、正文渲染和 SEO，`settings.py` 里是各项设置的默认值。 |
| `app/templates/`、`app/static/` | 页面模板、样式、脚本和图标。 |
| `tests/` | 后端测试。 |
| `qa/` | 浏览器验收和性能检查脚本（Node），通过开发者工具协议驱动本机的 Chrome 或 WebKit。 |
| `design/` | 设计稿和 logo 方案。 |
| `scripts/deploy.sh` | 通过 SSH 部署到服务器的 `/opt/bakablog`：上传、在服务器上构建、替换容器、本机检查，检查不通过时自动退回上一个版本。用法是 `DEPLOY_HOST=<ssh 主机> scripts/deploy.sh`。 |
| `博客管理.command` | macOS 上双击打开的菜单，用来启动、停止本地实例和查看日志。 |

## 许可证

本项目使用 MIT 许可证，详见 [LICENSE](https://github.com/saubaka/bakablog/blob/main/LICENSE)。
