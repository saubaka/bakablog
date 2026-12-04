<p align="center">
  <img src="https://raw.githubusercontent.com/saubaka/bakablog/main/app/static/img/icon.svg" width="128" height="128" alt="sauのblog">
</p>

<h1 align="center">sauのblog</h1>

<p align="center">
  <a href="https://github.com/saubaka/bakablog/blob/main/README.md">简体中文</a> · <b>繁體中文</b> · <a href="https://github.com/saubaka/bakablog/blob/main/README.ja.md">日本語</a> · <a href="https://github.com/saubaka/bakablog/blob/main/README.en.md">English</a>
</p>

<p align="center">淺藍配色的個人部落格系統：首頁、部落格、搜尋三頁，加上一個同樣風格的管理後台</p>

<p align="center">
  <a href="https://github.com/saubaka/bakablog/blob/main/LICENSE"><img src="https://img.shields.io/github/license/saubaka/bakablog?color=8cc2ee" alt="License"></a>
  <a href="https://github.com/saubaka/bakablog/releases"><img src="https://img.shields.io/github/v/release/saubaka/bakablog?label=version&color=8cc2ee" alt="Version"></a>
  <a href="https://blog.saubaka.com"><img src="https://img.shields.io/badge/demo-blog.saubaka.com-8cc2ee" alt="Demo"></a>
  <img src="https://img.shields.io/badge/Python-3.12-a29ba0" alt="Python">
  <img src="https://img.shields.io/badge/Flask-3.1-a29ba0" alt="Flask">
  <img src="https://img.shields.io/badge/SQLite-a29ba0" alt="SQLite">
  <img src="https://img.shields.io/badge/Docker-a29ba0" alt="Docker">
</p>

## 簡介

sauのblog 是一個個人部落格系統。前台只有首頁、部落格和搜尋三頁，另有一個風格一致的管理後台。後端是 Flask + SQLite，頁面由伺服器端渲染，互動用原生 JavaScript，沒有建置步驟。整個網站跑在一個 Docker 容器裡，資料庫、圖片、備份和金鑰都放在同一個資料目錄。

外觀只有淺色，以淡灰和淺藍為主，白偏粉點綴。首頁是滿版大封面，站名是貼紙風格的大字。部落格列表是霧面卡片。換頁、開啟大圖、切換分頁時都有過場動畫，頁面上的區塊會隨捲動浮入、淡出，這些動畫直接在頁面上完成，不使用 View Transitions，所以在 Safari 裡同樣流暢。圖片還沒載入好時先顯示一塊淺藍，好了再淡入。斷網、頁面沒打開、載入失敗時，頂部的動態島會變成一句簡短的提示；網路恢復後，沒載入出來的圖片會自動重新載入。系統開啟「減少動態效果」時，動畫會停下來。

後台可以寫文章、管理圖片、拖曳排列首頁、調整主題配色和滑鼠特效、設定 SEO，還能在「關於」頁檢查新版本和備份資料。

示範站：<https://blog.saubaka.com>（作者自己的部落格）。

> 介面文字目前只有簡體中文，下文提到的選單和按鈕名稱以繁體書寫，實際畫面上是對應的簡體字。

## 安裝

需要一台裝有 Docker 和 Docker Compose v2 的 Linux 伺服器、一個網域，以及一個負責 HTTPS 的反向代理（nginx、Caddy、OpenResty 等都可以）。

```bash
mkdir -p /opt/bakablog && cd /opt/bakablog
git clone https://github.com/saubaka/bakablog src
mkdir -p data && sudo chown 1000:1000 data
```

資料目錄 `data` 和原始碼目錄 `src` 放在一起，`compose.yaml` 會把 `../data` 掛進容器。容器裡的程式以 uid 1000 執行，所以資料目錄要歸 1000 所有。

`compose.yaml` 裡寫的是示範站的網址。在 `src` 裡新增一個 `compose.override.yaml`，改成自己的設定（這個檔案不在儲存庫裡，之後 `git pull` 不會和它衝突）：

```yaml
services:
  blog:
    environment:
      BLOG_SITE_URL: https://blog.example.com
      BLOG_TZ: Asia/Taipei
```

然後建置並啟動：

```bash
cd /opt/bakablog/src
docker compose up -d --build
```

開啟 `https://你的網域/admin`，會進入建立管理員的頁面。這時程式會產生一組安裝口令並印在日誌裡：

```bash
docker logs bakablog 2>&1 | grep 安装口令
```

填入安裝口令、使用者名稱和密碼（至少 10 個字元），管理員就建立好了。也可以用 `docker exec bakablog flask --app wsgi setup-token` 查看口令，或是不用網頁，直接執行 `docker exec -it bakablog flask --app wsgi create-admin 使用者名稱` 建立管理員。

### 反向代理

容器只監聽本機的 `127.0.0.1:8080`，要由反向代理轉發進來。以 nginx 為例：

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

登入失敗的次數按 `X-Real-IP` 計算，所以這個標頭一定要設成訪客的真實位址。網站在 Cloudflare 後面時，要設成 `CF-Connecting-IP`，並且只信任 Cloudflare 的網段。上傳的圖片單張不超過 16 MB。

### 更新

```bash
cd /opt/bakablog/src
git pull
docker compose up -d --build
```

資料庫結構的變化會在啟動時自動遷移。後台「關於」頁會到 GitHub 查詢新版本，並顯示每個版本的更新內容。更新前建議先在「關於」頁按一次「立即備份」。各版本的改動見 [CHANGELOG.md](https://github.com/saubaka/bakablog/blob/main/CHANGELOG.md)。

### 本機試用

不用 Docker 也能在自己的電腦上跑起來：

```bash
git clone https://github.com/saubaka/bakablog && cd bakablog
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/flask --app wsgi seed              # 可選：寫入範例文章
.venv/bin/flask --app wsgi run --port 5400
```

然後開啟 <http://localhost:5400/admin>，安裝口令會印在終端機裡。資料預設放在專案裡的 `data/`。

## 前台頁面

| 網址 | 內容 |
|---|---|
| `/` | 首頁。由封面區、置頂文章、最新文章和一段文字組成，順序和是否顯示在後台調整。封面區可以是純色、圖片背景或滿版大封面。 |
| `/blog` | 全部文章，可切換列表和網格兩種排法，可按年份分組，往下捲動時載入更多。 |
| `/post/<網址>` | 文章頁。有目錄、閱讀進度、上一篇和下一篇，圖片可以點開看大圖。 |
| `/search` | 搜尋標題、摘要和內文，可以設定推薦詞。 |
| `/sitemap.xml`、`/robots.txt` | 網站地圖和 robots，後台可以修改。 |
| `/og/<網址>.png` | 自動產生的分享圖，用在社群平台的連結預覽裡。 |

找不到的頁面和其他錯誤都有自己的錯誤頁，風格和網站一致。

## 管理後台

開啟 `/admin` 登入。電腦上選單在左側，手機上從左邊滑出。

| 選單 | 內容 |
|---|---|
| 儀表板 | 概覽數字、近期文章、快捷操作（含立即備份）、網站狀態（含最近一次備份）和最近圖片。 |
| 文章 | 按全部、已發布、草稿、定時、已下架、回收區分類檢視，可以搜尋標題，批次上架、下架、刪除和還原。編輯器有 15 種內容區塊：段落、兩級標題、無序和有序清單、待辦、引用、提示框、程式碼、圖片、圖集、表格、摺疊、分隔線和影片連結。圖片可以從媒體庫選、上傳，也可以直接填 https 圖片網址引用外部圖片；可以裁切、文繞圖或滿版顯示。每篇文章可以設定封面、網址、置頂、定時發布、單篇 SEO 和分享圖，並且會自動保存歷史版本，隨時可以還原。編輯時可以切換電腦和手機預覽。 |
| 媒體 | 上傳圖片，圖片會轉成 WebP 並產生縮圖。可以填寫替代文字、裁切、設定焦點、替換圖片，還能看到每張圖片在哪裡被使用。 |
| 首頁 | 拖曳排列首頁的各個區塊。封面區可以設定背景、封面圖（從媒體庫選，或使用隨程式附帶的 10 張插畫封面）和顯示範圍、高度、遮罩、底部模糊、彈幕、站名樣式和滑鼠懸停效果，也可以從封面圖裡取色，一鍵配好站名的顏色。改動先存成草稿，左邊即時預覽，按「發布」後才會上線。 |
| 頁面 | 部落格頁（標題、每頁篇數、列表或網格、按年分組）、搜尋頁的推薦詞、404 頁，以及導覽列和頁尾。 |
| 主題 | 主色、字型（黑體或楷體）、動效強度（完整、減弱、關閉），捲動動效（區塊隨捲動進場、離場，可選樣式和幅度），頂部遮罩（高度、模糊、濃度，可關閉），全站特效（點擊冒出愛心、飄落的櫻花、開場載入條、自訂滑鼠），以及滑鼠和載入條的詳細設定，旁邊有即時體驗區。 |
| SEO | 標題範本、網站描述、預設分享圖，Google、Bing 和百度的網站驗證，robots、網站地圖、重新導向，以及逐篇檢查。已發布文章改網址時，會自動加一條 301 重新導向。 |
| 關於 | 版本號、到 GitHub 檢查新版本、更新日誌、資料備份（立即備份、下載），以及系統資訊。 |

## 新站的初始狀態

剛部署好的網站有一篇置頂的範例文章「*测试文章」，每種內容區塊都用了一次，方便查看排版；裡面的圖片是從 blog.saubaka.com 引用的，不會存進你的媒體庫，不需要時在後台刪除即可。首頁是滿版大封面，搭配一張隨程式發布的淺藍天空圖，彈幕是關閉的。站名「sauのblog」、一句話「baka baka？」、頁尾和 SEO 描述都是預設文字，可以在後台的「首頁」「頁面」「SEO」裡改成自己的。

想先看看有內容時的樣子，可以執行 `flask --app wsgi seed`，它會寫入十幾篇範例文章和幾張範例圖片。加上 `--danmaku` 會同時開啟首頁彈幕。資料庫裡已經有文章（範例文章除外）時，這個指令不會執行。

## 設定

除了下面這些環境變數，其餘設定都在後台裡改。

| 環境變數 | 預設值 | 說明 |
|---|---|---|
| `BLOG_SITE_URL` | 空 | 網站的完整網址，例如 `https://blog.example.com`，用於標準連結、網站地圖和分享圖。為空時使用請求裡的位址。 |
| `BLOG_SECURE_COOKIE` | `0` | 透過 HTTPS 存取時設為 `1`。登入 cookie 只走 HTTPS，並且送出 HSTS。`compose.yaml` 裡預設是 `1`。 |
| `BLOG_TZ` | `Asia/Shanghai` | 時區，影響文章日期和定時發布。 |
| `BLOG_DATA` | 專案裡的 `data/` | 資料目錄。容器裡固定是 `/data`。 |
| `BLOG_SETUP_TOKEN` | 空 | 自行指定安裝口令。為空時在第一次開啟 `/admin` 時隨機產生，並印在日誌裡。 |
| `BLOG_UPDATE_REPO` | `saubaka/bakablog` | 「關於」頁檢查更新時使用的 GitHub 儲存庫。 |
| `BLOG_BUILD` | 空 | 建置編號，顯示在「關於」頁。 |

## 資料與備份

資料目錄裡有這些內容：

| 路徑 | 內容 |
|---|---|
| `blog.sqlite3` | 資料庫：文章、歷史版本、設定和登入紀錄。 |
| `media/` | 上傳的圖片和縮圖。 |
| `og/` | 產生過的分享圖，刪掉後會重新產生。 |
| `backups/` | 備份檔，只保留最近 7 個。 |
| `secret.key` | 登入用的簽章金鑰，第一次啟動時產生，不要外流。 |

每個備份是一個 zip，裡面有資料庫的一致性快照和全部上傳的圖片。管理員進入後台時，如果距離上次備份超過 24 小時，會自動備份一次。也可以在「關於」頁立即備份、下載備份，或者執行 `flask --app wsgi backup`。

搬到另一台伺服器時，把整個資料目錄複製過去即可。

## 命令列

在容器裡執行時，前面加上 `docker exec -it bakablog`。

| 指令 | 作用 |
|---|---|
| `flask --app wsgi setup-token` | 顯示安裝口令，只在還沒有管理員時可用。 |
| `flask --app wsgi create-admin <使用者名稱>` | 直接建立管理員。密碼在提示後輸入，也可以放在環境變數 `BLOG_ADMIN_PASSWORD` 裡。只能有一個管理員。 |
| `flask --app wsgi backup` | 立即備份一次，備份檔寫到 `backups/`。 |
| `flask --app wsgi seed [--danmaku]` | 在空資料庫裡寫入範例文章和圖片。 |

## 登入與安全

- 只有一個管理員。第一次建立要填安裝口令，密碼至少 10 個字元。
- 同一個位址 10 分鐘內登入失敗 5 次後，要等一陣子才能再試。
- 一次登入最長有效 30 天。登出後這次登入立刻失效，修改密碼後其他裝置上的登入也會失效。
- 訪客瀏覽前台時不會收到任何 cookie。樣式、腳本和圖片的網址裡帶有內容指紋，內容變了網址才會變，所以瀏覽器拿到一次後就一直用本機快取、不再詢問伺服器，只有換掉的檔案才會重新下載；CDN 也可以長期快取。後台的所有回應都不快取。
- 下架或放進回收區的文章，不再對外提供分享圖。

## 已知限制

介面只有簡體中文，也只有淺色，沒有深色模式。

沒有留言、標籤、分類和自訂頁面，也沒有 RSS。影片區塊只顯示一張連結卡片，不會嵌入播放器。

搜尋用的是簡單的包含比對，適合文章不多的個人部落格。

分享圖裡的中文需要 CJK 字型。Docker 映像檔已經裝好 Noto Sans CJK；在本機執行時，程式會嘗試使用系統裡的中文字型。

## 開發

```bash
.venv/bin/pip install -r requirements.txt pytest
.venv/bin/python -m pytest -q
node --check app/static/js/site.js app/static/js/admin.js app/static/js/cursor.js
```

| 路徑 | 內容 |
|---|---|
| `app/` | Flask 程式。`public.py` 是前台，`admin.py` 和 `api.py` 是後台頁面和介面，`posts.py`、`media.py`、`render.py`、`seo.py` 分別處理文章、圖片、內文渲染和 SEO，`settings.py` 裡是各項設定的預設值。 |
| `app/templates/`、`app/static/` | 頁面範本、樣式、腳本和圖示。 |
| `tests/` | 後端測試。 |
| `qa/` | 瀏覽器驗收和效能檢查腳本（Node），透過開發者工具協定驅動本機的 Chrome 或 WebKit。 |
| `design/` | 設計稿和 logo 方案。 |
| `scripts/deploy.sh` | 透過 SSH 部署到伺服器的 `/opt/bakablog`：上傳、在伺服器上建置、替換容器、本機檢查，檢查不通過時自動退回上一個版本。用法是 `DEPLOY_HOST=<ssh 主機> scripts/deploy.sh`。 |
| `博客管理.command` | macOS 上按兩下開啟的選單，用來啟動、停止本機實例和查看日誌。 |

## 授權條款

本專案使用 MIT 授權條款，詳見 [LICENSE](https://github.com/saubaka/bakablog/blob/main/LICENSE)。
