<p align="center">
  <img src="https://raw.githubusercontent.com/saubaka/bakablog/main/app/static/img/icon.svg" width="128" height="128" alt="sauのblog">
</p>

<h1 align="center">sauのblog</h1>

<p align="center">
  <a href="https://github.com/saubaka/bakablog/blob/main/README.md">简体中文</a> · <a href="https://github.com/saubaka/bakablog/blob/main/README.zh-TW.md">繁體中文</a> · <a href="https://github.com/saubaka/bakablog/blob/main/README.ja.md">日本語</a> · <b>English</b>
</p>

<p align="center">A light-blue personal blog: home, blog and search pages, plus an admin panel in the same style</p>

<p align="center">
  <a href="https://github.com/saubaka/bakablog/blob/main/LICENSE"><img src="https://img.shields.io/github/license/saubaka/bakablog?color=8cc2ee" alt="License"></a>
  <a href="https://github.com/saubaka/bakablog/releases"><img src="https://img.shields.io/github/v/release/saubaka/bakablog?label=version&color=8cc2ee" alt="Version"></a>
  <a href="https://blog.saubaka.com"><img src="https://img.shields.io/badge/demo-blog.saubaka.com-8cc2ee" alt="Demo"></a>
  <img src="https://img.shields.io/badge/Python-3.12-a29ba0" alt="Python">
  <img src="https://img.shields.io/badge/Flask-3.1-a29ba0" alt="Flask">
  <img src="https://img.shields.io/badge/SQLite-a29ba0" alt="SQLite">
  <img src="https://img.shields.io/badge/Docker-a29ba0" alt="Docker">
</p>

## About

sauのblog is a personal blog system. The public site has just three pages (home, blog and search), and there is an admin panel with the same look. The backend is Flask + SQLite, pages are rendered on the server, and the interactive parts are plain JavaScript, so there is no build step. The whole site runs in one Docker container, and the database, images, backups and keys all live in a single data directory.

The look is light only: soft grey and light blue, with a touch of pale pink. The home page is a full-screen cover with the site name in big sticker-style letters, and the post list is made of frosted-glass cards. Page changes, opening a picture and switching tabs are all animated, and blocks rise in and fade out as you scroll. The animations run on the live page instead of using view transitions, so they stay smooth in Safari too. A picture still loading shows a pale blue in its place and fades in once it has arrived. When the connection drops, or a page or more posts fail to load, the floating menu at the top turns into a short notice, and pictures that could not load are fetched again once the connection is back. All of this motion stops when the system's "Reduce motion" setting is on.

In the admin panel you write posts, manage pictures, arrange the home page by dragging, adjust the theme colours and cursor effects, and set up SEO. The 关于 (About) page checks for new versions and makes backups.

Demo: <https://blog.saubaka.com> (the author's own blog).

> The interface is in Simplified Chinese only. Below, Chinese words in quotes are the labels you will see on screen, followed by their meaning.

## Installation

You need a Linux server with Docker and Docker Compose v2, a domain name, and a reverse proxy that handles HTTPS (nginx, Caddy, OpenResty and so on).

```bash
mkdir -p /opt/bakablog && cd /opt/bakablog
git clone https://github.com/saubaka/bakablog src
mkdir -p data && sudo chown 1000:1000 data
```

The data directory `data` sits next to the source directory `src`; `compose.yaml` mounts `../data` into the container. The program inside the container runs as uid 1000, so the data directory must belong to 1000.

`compose.yaml` contains the demo site's address. Create a `compose.override.yaml` inside `src` with your own settings (this file is not part of the repository, so `git pull` will never conflict with it):

```yaml
services:
  blog:
    environment:
      BLOG_SITE_URL: https://blog.example.com
      BLOG_TZ: Europe/London
```

Then build and start it:

```bash
cd /opt/bakablog/src
docker compose up -d --build
```

Open `https://your-domain/admin` and you will get the page for creating the admin account. At that moment the program generates a setup token (labelled "安装口令" on screen) and prints it to the log:

```bash
docker logs bakablog 2>&1 | grep 安装口令
```

Enter the token, a user name and a password (at least 10 characters), and the admin account is ready. You can also show the token with `docker exec bakablog flask --app wsgi setup-token`, or skip the web page and run `docker exec -it bakablog flask --app wsgi create-admin <username>`.

### Reverse proxy

The container only listens on `127.0.0.1:8080`, so a reverse proxy has to forward requests to it. With nginx:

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

Failed logins are counted per `X-Real-IP`, so this header must carry the visitor's real address. Behind Cloudflare, set it from `CF-Connecting-IP` and trust only Cloudflare's IP ranges. Uploaded pictures can be up to 16 MB each.

### Updating

```bash
cd /opt/bakablog/src
git pull
docker compose up -d --build
```

Database changes are migrated automatically on start. The 关于 (About) page in the admin panel checks GitHub for new versions and shows what changed in each one. Pressing "立即备份" (Back up now) on that page before an update is a good idea. The full history is in [CHANGELOG.md](https://github.com/saubaka/bakablog/blob/main/CHANGELOG.md).

### Trying it locally

It also runs on your own computer without Docker:

```bash
git clone https://github.com/saubaka/bakablog && cd bakablog
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/flask --app wsgi seed              # optional: add sample posts
.venv/bin/flask --app wsgi run --port 5400
```

Open <http://localhost:5400/admin> and the setup token is printed in the terminal. Data goes to `data/` inside the project by default.

## Public pages

| Path | What it is |
|---|---|
| `/` | Home. Made of a cover, pinned posts, latest posts and a text block; their order and visibility are set in the admin panel. The cover can be a plain colour, a background picture or a full-screen cover. |
| `/blog` | All posts, as a list or a grid, optionally grouped by year, loading more as you scroll. |
| `/post/<slug>` | A post, with a table of contents, reading progress, previous and next links, and pictures that open full size. |
| `/search` | Searches titles, excerpts and post text. Suggested search words can be set. |
| `/sitemap.xml`, `/robots.txt` | Sitemap and robots, editable in the admin panel. |
| `/og/<slug>.png` | Automatically drawn share images for link previews on social networks. |

Missing pages and other errors get their own error pages in the same style as the site.

## Admin panel

Open `/admin` to log in. On a computer the menu is on the left; on a phone it slides out from the left edge.

| Menu | What it does |
|---|---|
| 仪表盘 (Dashboard) | Headline numbers, recent posts, quick actions (including back up now), site status (including the last backup) and recent pictures. |
| 文章 (Posts) | Posts sorted into all, published, drafts, scheduled, taken down and trash, with title search and bulk publish, take down, delete and restore. The editor has 15 block types: paragraph, two heading levels, bulleted and numbered lists, to-do, quote, callout, code, picture, gallery, table, fold, divider and video link. Pictures come from the media library, an upload, or an https address of a picture elsewhere; they can be cropped, have text wrapped around them or span the full width. Each post can have a cover, its own address, pinning, scheduled publishing, per-post SEO and a share image. Earlier versions are saved automatically and can be restored at any time. The preview switches between computer and phone. |
| 媒体 (Media) | Uploaded pictures are converted to WebP and get thumbnails. You can add alt text, crop, set the focal point and replace a picture, and see where each picture is used. |
| 首页 (Home) | Drag the home page blocks into order. The cover has settings for the background, cover picture (from the media library, or one of the 10 illustrated covers that come with the app) and visible area, height, overlay, bottom blur, danmaku (floating comments), site name style and hover effect; it can also pick colours from the cover picture and match the site name to them in one click. Changes are saved as a draft with a live preview on the left, and go live when you press "发布" (Publish). |
| 页面 (Pages) | The blog page (title, posts per page, list or grid, group by year), suggested search words, the 404 page, and the navigation and footer. |
| 主题 (Theme) | Main colour, font (sans-serif or kai), motion level (full, reduced, off), scroll motion (blocks rise in and fade out as you scroll, with a choice of style and strength), the blurred fade at the top of the screen (height, blur, strength, or off), site-wide effects (hearts where you click, falling cherry petals, a loading bar on first open, a custom cursor), and detailed settings for the cursor and loading bar, with a live test area beside them. |
| SEO | Title template, site description, default share image, site verification for Google, Bing and Baidu, robots, sitemap, redirects, and a per-post check. Changing a published post's address adds a 301 redirect automatically. |
| 关于 (About) | Version, update check against GitHub, changelog, backups (back up now, download) and system information. |

## A new site

A freshly deployed site has one pinned sample post, "*测试文章", that uses every block type once, so you can see how things are laid out. Its pictures are linked from blog.saubaka.com and are not copied into your media library; delete the post in the admin panel when you no longer need it. The home page is a full-screen cover with a light-blue sky picture shipped with the program, and danmaku is off. The site name "sauのblog", the line "baka baka？", the footer and the SEO description are defaults; change them under 首页 (Home), 页面 (Pages) and SEO.

To see the site with content first, run `flask --app wsgi seed`. It adds a dozen or so sample posts and a few sample pictures. Add `--danmaku` to turn the home page danmaku on as well. The command refuses to run once the database has posts other than the sample post.

## Configuration

Apart from the environment variables below, every setting is changed in the admin panel.

| Variable | Default | Meaning |
|---|---|---|
| `BLOG_SITE_URL` | empty | The site's full address, such as `https://blog.example.com`, used for canonical links, the sitemap and share images. When empty, the address of the request is used. |
| `BLOG_SECURE_COOKIE` | `0` | Set to `1` when the site is served over HTTPS. The login cookie is then sent over HTTPS only, and HSTS is sent. `compose.yaml` sets it to `1`. |
| `BLOG_TZ` | `Asia/Shanghai` | Time zone, used for post dates and scheduled publishing. |
| `BLOG_DATA` | `data/` in the project | Data directory. Always `/data` inside the container. |
| `BLOG_SETUP_TOKEN` | empty | Your own setup token. When empty, a random one is generated the first time `/admin` is opened and printed to the log. |
| `BLOG_UPDATE_REPO` | `saubaka/bakablog` | The GitHub repository the About page checks for updates. |
| `BLOG_BUILD` | empty | A build label shown on the About page. |

## Data and backups

The data directory holds:

| Path | Contents |
|---|---|
| `blog.sqlite3` | The database: posts, earlier versions, settings and logins. |
| `media/` | Uploaded pictures and thumbnails. |
| `og/` | Share images drawn so far; deleted ones are drawn again. |
| `backups/` | Backup files; only the latest 7 are kept. |
| `secret.key` | The signing key for logins, created on first start. Keep it private. |

Each backup is a zip with a consistent snapshot of the database and all uploaded pictures. When the admin opens the admin panel and the last backup is more than 24 hours old, a new one is made automatically. You can also back up and download from the About page, or run `flask --app wsgi backup`.

To move to another server, copy the whole data directory.

## Command line

Inside the container, put `docker exec -it bakablog` in front.

| Command | What it does |
|---|---|
| `flask --app wsgi setup-token` | Shows the setup token. Only works while there is no admin yet. |
| `flask --app wsgi create-admin <username>` | Creates the admin directly. Type the password at the prompt or put it in the `BLOG_ADMIN_PASSWORD` environment variable. There can be only one admin. |
| `flask --app wsgi backup` | Makes a backup now and writes it to `backups/`. |
| `flask --app wsgi seed [--danmaku]` | Adds sample posts and pictures to an empty database. |

## Login and security

- There is one admin. Creating it needs the setup token, and the password must be at least 10 characters.
- After 5 failed logins from the same address within 10 minutes, you have to wait before trying again.
- A login lasts at most 30 days. Logging out ends it at once, and changing the password ends logins on other devices.
- Visitors on the public pages get no cookies at all. Styles, scripts and pictures have content fingerprints in their addresses, so an address only changes when the file does: a browser keeps what it has fetched once in its local cache without asking the server again, and downloads only the files that were replaced. CDNs can cache them for a long time too. Nothing from the admin panel is cached.
- Posts that are taken down or in the trash no longer serve share images.

## Known limitations

The interface is Simplified Chinese only, and light only, with no dark mode.

There are no comments, tags, categories, custom pages or RSS. The video block shows a link card and does not embed a player.

Search is a simple substring match, which suits a personal blog without a huge number of posts.

Share images need a CJK font for Chinese text. The Docker image comes with Noto Sans CJK; when running locally, the program tries the Chinese fonts installed on the system.

## Development

```bash
.venv/bin/pip install -r requirements.txt pytest
.venv/bin/python -m pytest -q
node --check app/static/js/site.js app/static/js/admin.js app/static/js/cursor.js
```

| Path | Contents |
|---|---|
| `app/` | The Flask app. `public.py` is the public site, `admin.py` and `api.py` are the admin pages and API, `posts.py`, `media.py`, `render.py` and `seo.py` handle posts, pictures, post rendering and SEO, and `settings.py` holds the default settings. |
| `app/templates/`, `app/static/` | Templates, styles, scripts and icons. |
| `tests/` | Backend tests. |
| `qa/` | Browser acceptance and performance scripts (Node) that drive a local Chrome or WebKit over the DevTools protocol. |
| `design/` | Design drafts and logo options. |
| `scripts/deploy.sh` | Deploys over SSH to `/opt/bakablog` on a server: uploads, builds on the server, swaps the container and checks it there, rolling back to the previous version if the check fails. Usage: `DEPLOY_HOST=<ssh host> scripts/deploy.sh`. |
| `博客管理.command` | A menu for macOS, opened by double-clicking, that starts and stops local instances and shows their logs. |

## License

MIT. See [LICENSE](https://github.com/saubaka/bakablog/blob/main/LICENSE).
