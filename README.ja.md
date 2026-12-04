<p align="center">
  <img src="https://raw.githubusercontent.com/saubaka/bakablog/main/app/static/img/icon.svg" width="128" height="128" alt="sauのblog">
</p>

<h1 align="center">sauのblog</h1>

<p align="center">
  <a href="https://github.com/saubaka/bakablog/blob/main/README.md">简体中文</a> · <a href="https://github.com/saubaka/bakablog/blob/main/README.zh-TW.md">繁體中文</a> · <b>日本語</b> · <a href="https://github.com/saubaka/bakablog/blob/main/README.en.md">English</a>
</p>

<p align="center">淡いブルーを基調にした個人ブログ。ホーム・ブログ・検索の 3 ページと、同じ雰囲気の管理画面</p>

<p align="center">
  <a href="https://github.com/saubaka/bakablog/blob/main/LICENSE"><img src="https://img.shields.io/github/license/saubaka/bakablog?color=8cc2ee" alt="License"></a>
  <a href="https://github.com/saubaka/bakablog/releases"><img src="https://img.shields.io/github/v/release/saubaka/bakablog?label=version&color=8cc2ee" alt="Version"></a>
  <a href="https://blog.saubaka.com"><img src="https://img.shields.io/badge/demo-blog.saubaka.com-8cc2ee" alt="Demo"></a>
  <img src="https://img.shields.io/badge/Python-3.12-a29ba0" alt="Python">
  <img src="https://img.shields.io/badge/Flask-3.1-a29ba0" alt="Flask">
  <img src="https://img.shields.io/badge/SQLite-a29ba0" alt="SQLite">
  <img src="https://img.shields.io/badge/Docker-a29ba0" alt="Docker">
</p>

## 概要

sauのblog は個人向けのブログシステムです。公開ページはホーム、ブログ、検索の 3 つだけで、ほかに同じデザインの管理画面があります。バックエンドは Flask + SQLite、ページはサーバー側でレンダリングし、操作まわりは素の JavaScript で書いているので、ビルド工程はありません。サイト全体が Docker コンテナ 1 つで動き、データベース、画像、バックアップ、鍵はすべて 1 つのデータディレクトリにまとまります。

見た目はライトテーマのみで、淡いグレーとライトブルーが中心、白に近いピンクを少しだけ使っています。ホームは画面いっぱいの大きなカバーで、サイト名はステッカー風の大きな文字です。記事一覧はすりガラス風のカードです。ページ移動、画像の拡大表示、タブ切り替えにはトランジションがあり、ページ上のブロックはスクロールに合わせてふわりと現れ、消えていきます。どれも View Transitions を使わずページ上で直接動かしているので、Safari でも滑らかに動きます。読み込み中の画像の場所には淡いブルーが表示され、読み込み終わるとふわりと現れます。オフラインになったときや、ページや続きの読み込みに失敗したときは、上部のアイランドが短い通知に変わります。接続が戻ると、読み込めなかった画像は自動で読み込み直されます。OS で「視差効果を減らす」を有効にしているとアニメーションは止まります。

管理画面では、記事の執筆、画像の管理、ホームの並べ替え（ドラッグ）、テーマカラーやマウスエフェクトの調整、SEO 設定ができ、「关于」（概要）ページで新しいバージョンの確認やバックアップもできます。

デモサイト：<https://blog.saubaka.com>（作者自身のブログ）

> 画面の表示は今のところ簡体字中国語のみです。以下の「」内は画面上の表記で、括弧内はその意味です。

## インストール

Docker と Docker Compose v2 が入った Linux サーバー、ドメイン、HTTPS を受け持つリバースプロキシ（nginx、Caddy、OpenResty など）が必要です。

```bash
mkdir -p /opt/bakablog && cd /opt/bakablog
git clone https://github.com/saubaka/bakablog src
mkdir -p data && sudo chown 1000:1000 data
```

データディレクトリ `data` とソースディレクトリ `src` を同じ場所に置きます。`compose.yaml` は `../data` をコンテナにマウントします。コンテナ内のプログラムは uid 1000 で動くので、データディレクトリの所有者を 1000 にしておきます。

`compose.yaml` にはデモサイトのアドレスが書かれています。`src` の中に `compose.override.yaml` を作り、自分の設定に変えてください（このファイルはリポジトリに含まれないので、`git pull` で衝突しません）。

```yaml
services:
  blog:
    environment:
      BLOG_SITE_URL: https://blog.example.com
      BLOG_TZ: Asia/Tokyo
```

ビルドして起動します。

```bash
cd /opt/bakablog/src
docker compose up -d --build
```

`https://あなたのドメイン/admin` を開くと、管理者の作成画面になります。このときセットアップ用のトークン（画面上の表記は「安装口令」）が生成され、ログに出力されます。

```bash
docker logs bakablog 2>&1 | grep 安装口令
```

トークン、ユーザー名、パスワード（10 文字以上）を入力すれば管理者が作成されます。トークンは `docker exec bakablog flask --app wsgi setup-token` でも確認できます。画面を使わずに `docker exec -it bakablog flask --app wsgi create-admin ユーザー名` で作成することもできます。

### リバースプロキシ

コンテナはローカルの `127.0.0.1:8080` だけで待ち受けるので、リバースプロキシから転送します。nginx の例：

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

ログイン失敗の回数は `X-Real-IP` ごとに数えるので、このヘッダーには必ず訪問者の本当のアドレスを入れてください。Cloudflare の後ろに置く場合は `CF-Connecting-IP` を使い、Cloudflare の IP 範囲だけを信頼するように設定します。アップロードできる画像は 1 枚 16 MB までです。

### アップデート

```bash
cd /opt/bakablog/src
git pull
docker compose up -d --build
```

データベースの構造が変わった場合は、起動時に自動で移行されます。管理画面の「关于」ページは GitHub で新しいバージョンを確認し、各バージョンの変更内容を表示します。アップデート前に「关于」ページで「立即备份」（今すぐバックアップ）を押しておくと安心です。変更履歴は [CHANGELOG.md](https://github.com/saubaka/bakablog/blob/main/CHANGELOG.md) にあります。

### ローカルで試す

Docker を使わずに手元のパソコンでも動かせます。

```bash
git clone https://github.com/saubaka/bakablog && cd bakablog
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/flask --app wsgi seed              # 任意：サンプル記事を入れる
.venv/bin/flask --app wsgi run --port 5400
```

<http://localhost:5400/admin> を開くと、トークンがターミナルに表示されます。データは既定でプロジェクト内の `data/` に保存されます。

## 公開ページ

| アドレス | 内容 |
|---|---|
| `/` | ホーム。カバー、固定記事、新着記事、自由なテキストの各ブロックからなり、順番と表示・非表示は管理画面で変えられます。カバーは単色、背景画像、画面いっぱいの大きなカバーから選べます。 |
| `/blog` | 全記事。リスト表示とグリッド表示を切り替えられ、年ごとにまとめることもできます。スクロールすると続きを読み込みます。 |
| `/post/<アドレス>` | 記事ページ。目次、読書進捗、前後の記事へのリンクがあり、画像はクリックで拡大できます。 |
| `/search` | タイトル、抜粋、本文を検索します。おすすめキーワードを設定できます。 |
| `/sitemap.xml`、`/robots.txt` | サイトマップと robots。管理画面で編集できます。 |
| `/og/<アドレス>.png` | 自動生成される共有用画像。SNS のリンクプレビューに使われます。 |

存在しないページやその他のエラーにも、サイトと同じデザインのエラーページがあります。

## 管理画面

`/admin` を開いてログインします。パソコンではメニューが左側にあり、スマートフォンでは左からスライドして出てきます。

| メニュー | 内容 |
|---|---|
| 仪表盘（ダッシュボード） | 概要の数字、最近の記事、クイック操作（今すぐバックアップを含む）、サイトの状態（最新のバックアップを含む）、最近の画像。 |
| 文章（記事） | すべて・公開中・下書き・予約・非公開・ゴミ箱に分けて表示し、タイトル検索や、まとめての公開・非公開・削除・復元ができます。エディターには 15 種類のブロックがあります：段落、2 段階の見出し、箇条書きと番号付きリスト、ToDo、引用、注記、コード、画像、ギャラリー、表、折りたたみ、区切り線、動画リンク。画像はメディアライブラリから選ぶかアップロードするほか、https の画像アドレスを入力して外部の画像を参照することもできます。トリミング、文字の回り込み、全幅表示ができます。記事ごとにカバー、アドレス、固定表示、予約公開、個別の SEO と共有用画像を設定でき、編集履歴は自動で残っていつでも戻せます。編集中はパソコン表示とスマートフォン表示のプレビューを切り替えられます。 |
| 媒体（メディア） | 画像をアップロードすると WebP に変換され、サムネイルも作られます。代替テキストの入力、トリミング、フォーカス位置の指定、画像の差し替えができ、各画像がどこで使われているかも確認できます。 |
| 首页（ホーム） | ホームのブロックをドラッグで並べ替えます。カバーでは背景、カバー画像（メディアライブラリから選ぶか、同梱の 10 枚のイラストから選べます）と表示範囲、高さ、オーバーレイ、下部のぼかし、弾幕コメント、サイト名のスタイルとホバー効果を設定でき、カバー画像から色を拾ってサイト名の配色をワンクリックで合わせることもできます。変更はまず下書きとして保存され、左側でリアルタイムにプレビューでき、「发布」（公開）を押すと反映されます。 |
| 页面（ページ） | ブログページ（タイトル、1 ページの記事数、リストかグリッドか、年ごとのまとめ）、検索ページのおすすめキーワード、404 ページ、ナビゲーションとフッター。 |
| 主题（テーマ） | メインカラー、フォント（ゴシック体か楷書体）、アニメーションの強さ（フル・控えめ・オフ）、スクロール演出（ブロックがスクロールに合わせて現れ、消えていく。スタイルと強さを選べます）、画面上部のぼかし（高さ・ぼかし・濃さ、オフにもできます）、サイト全体のエフェクト（クリックでハート、舞い散る桜の花びら、起動時のローディングバー、カスタムカーソル）、カーソルとローディングバーの詳細設定。横で実際に試せます。 |
| SEO | タイトルのテンプレート、サイトの説明、既定の共有用画像、Google・Bing・Baidu のサイト所有権確認、robots、サイトマップ、リダイレクト、記事ごとのチェック。公開済み記事のアドレスを変えると、301 リダイレクトが自動で追加されます。 |
| 关于（概要） | バージョン、GitHub での新バージョン確認、変更履歴、バックアップ（今すぐバックアップ、ダウンロード）、システム情報。 |

## 新しいサイトの初期状態

デプロイした直後のサイトには、固定表示のサンプル記事「*测试文章」が 1 本あります。すべての種類のブロックを 1 回ずつ使っているので、レイアウトの確認に使えます。中の画像は blog.saubaka.com から参照しているだけで、メディアライブラリには保存されません。不要になったら管理画面で削除してください。ホームは画面いっぱいの大きなカバーで、プログラムに同梱された淡いブルーの空の画像が使われ、弾幕コメントはオフです。サイト名「sauのblog」、ひとこと「baka baka？」、フッター、SEO の説明は初期値なので、管理画面の「首页」「页面」「SEO」で自分のものに書き換えてください。

記事がある状態を先に見てみたいときは、`flask --app wsgi seed` を実行すると、十数本のサンプル記事と数枚のサンプル画像が入ります。`--danmaku` を付けるとホームの弾幕コメントもオンになります。すでに記事がある場合（サンプル記事を除く）、このコマンドは実行されません。

## 設定

以下の環境変数以外の設定は、すべて管理画面で変更します。

| 環境変数 | 既定値 | 説明 |
|---|---|---|
| `BLOG_SITE_URL` | 空 | サイトの完全なアドレス（例：`https://blog.example.com`）。正規 URL、サイトマップ、共有用画像に使います。空のときはリクエストのアドレスを使います。 |
| `BLOG_SECURE_COOKIE` | `0` | HTTPS で公開するときは `1` にします。ログイン用の cookie が HTTPS 限定になり、HSTS を送ります。`compose.yaml` では `1` です。 |
| `BLOG_TZ` | `Asia/Shanghai` | タイムゾーン。記事の日付と予約公開に影響します。 |
| `BLOG_DATA` | プロジェクト内の `data/` | データディレクトリ。コンテナ内では `/data` 固定です。 |
| `BLOG_SETUP_TOKEN` | 空 | セットアップ用トークンを自分で指定します。空のときは最初に `/admin` を開いたときにランダムに生成され、ログに出力されます。 |
| `BLOG_UPDATE_REPO` | `saubaka/bakablog` | 「关于」ページのアップデート確認に使う GitHub リポジトリ。 |
| `BLOG_BUILD` | 空 | ビルド番号。「关于」ページに表示されます。 |

## データとバックアップ

データディレクトリの中身：

| パス | 内容 |
|---|---|
| `blog.sqlite3` | データベース：記事、編集履歴、設定、ログイン記録。 |
| `media/` | アップロードした画像とサムネイル。 |
| `og/` | 生成済みの共有用画像。消しても再生成されます。 |
| `backups/` | バックアップファイル。最新の 7 個だけ残します。 |
| `secret.key` | ログインに使う署名鍵。初回起動時に作られます。外に出さないでください。 |

バックアップは 1 つの zip で、データベースの整合性のとれたスナップショットとアップロード画像すべてが入っています。管理者が管理画面に入ったとき、前回のバックアップから 24 時間以上たっていれば自動でバックアップします。「关于」ページから今すぐバックアップしたりダウンロードしたりでき、`flask --app wsgi backup` でも作れます。

別のサーバーへ移すときは、データディレクトリをまるごとコピーするだけです。

## コマンドライン

コンテナ内で実行するときは、先頭に `docker exec -it bakablog` を付けます。

| コマンド | 内容 |
|---|---|
| `flask --app wsgi setup-token` | セットアップ用トークンを表示します。管理者がまだいないときだけ使えます。 |
| `flask --app wsgi create-admin <ユーザー名>` | 管理者を直接作成します。パスワードはプロンプトで入力するか、環境変数 `BLOG_ADMIN_PASSWORD` に入れます。管理者は 1 人だけです。 |
| `flask --app wsgi backup` | 今すぐバックアップし、`backups/` に保存します。 |
| `flask --app wsgi seed [--danmaku]` | 空のデータベースにサンプル記事と画像を入れます。 |

## ログインとセキュリティ

- 管理者は 1 人だけです。最初の作成時にはセットアップ用トークンが必要で、パスワードは 10 文字以上です。
- 同じアドレスから 10 分以内に 5 回ログインに失敗すると、しばらく待たないと再試行できません。
- 1 回のログインは最長 30 日有効です。ログアウトするとそのログインはすぐ無効になり、パスワードを変えるとほかの端末のログインも無効になります。
- 公開ページを見る訪問者には cookie を一切送りません。CSS、スクリプト、画像の URL には内容のフィンガープリントが付いていて、内容が変わったときだけ URL が変わります。そのためブラウザは一度取得したファイルをローカルのキャッシュから使い続けてサーバーに問い合わせず、差し替えられたファイルだけを新しくダウンロードします。CDN でも長期間キャッシュできます。管理画面のレスポンスはすべてキャッシュされません。
- 非公開にした記事やゴミ箱に入れた記事は、共有用画像も外に出しません。

## 既知の制限

画面は簡体字中国語のみで、ライトテーマのみです（ダークモードはありません）。

コメント、タグ、カテゴリ、自作ページ、RSS はありません。動画ブロックはリンクカードを表示するだけで、プレーヤーは埋め込みません。

検索は単純な部分一致なので、記事数がそれほど多くない個人ブログ向けです。

共有用画像に漢字を描くには CJK フォントが必要です。Docker イメージには Noto Sans CJK が入っています。ローカルで動かす場合は、システムにある中国語フォントを使おうとします。

## 開発

```bash
.venv/bin/pip install -r requirements.txt pytest
.venv/bin/python -m pytest -q
node --check app/static/js/site.js app/static/js/admin.js app/static/js/cursor.js
```

| パス | 内容 |
|---|---|
| `app/` | Flask アプリ。`public.py` が公開ページ、`admin.py` と `api.py` が管理画面のページと API、`posts.py`・`media.py`・`render.py`・`seo.py` がそれぞれ記事、画像、本文のレンダリング、SEO を扱い、`settings.py` に各設定の既定値があります。 |
| `app/templates/`、`app/static/` | テンプレート、スタイル、スクリプト、アイコン。 |
| `tests/` | バックエンドのテスト。 |
| `qa/` | ブラウザでの受け入れテストとパフォーマンス計測のスクリプト（Node）。DevTools プロトコルでローカルの Chrome や WebKit を動かします。 |
| `design/` | デザイン案とロゴ案。 |
| `scripts/deploy.sh` | SSH でサーバーの `/opt/bakablog` にデプロイします。アップロード、サーバー上でのビルド、コンテナの入れ替え、サーバー内での動作確認を行い、確認に失敗したら前のバージョンに自動で戻します。使い方は `DEPLOY_HOST=<ssh ホスト> scripts/deploy.sh`。 |
| `博客管理.command` | macOS でダブルクリックして開くメニュー。ローカルのインスタンスの起動・停止とログの確認ができます。 |

## ライセンス

MIT ライセンスです。詳しくは [LICENSE](https://github.com/saubaka/bakablog/blob/main/LICENSE) を見てください。
