"""Public pages: home, blog, post, search, sitemap, robots, media, share images."""
import json
from xml.sax.saxutils import escape

from werkzeug.exceptions import HTTPException

from flask import (Blueprint, Response, abort, current_app, jsonify, redirect, render_template, request,
                   g, send_file, send_from_directory, url_for)

from . import auth, media, posts, redirects, seo, settings
from .timeutil import now

bp = Blueprint('public', __name__)

ICONS = {
    'arrow': '<path d="M5 12h14M13 6l6 6-6 6"/>',
    'rows': '<rect x="4" y="5" width="16" height="5" rx="2"/><rect x="4" y="14" width="16" height="5" rx="2"/>',
    'grid': '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    'search': '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    'down': '<path d="M6 9.5l6 6 6-6"/>',
    'back': '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    'pin': '<path d="M9 4h6M10 4v5l-3 4h10l-3-4V4M12 13v7"/>',
    'spark': '<path d="M12 3.5l1.9 5.3 5.6 1.2-4.5 3.4 1.4 5.6L12 16l-4.4 3 1.4-5.6L4.5 10l5.6-1.2z"/>',
}
TILT = [-4, 3, -2, 5, -3, 2, -5, 4]


def icon(name: str, cls: str = '') -> str:
    from markupsafe import Markup
    return Markup(f'<svg class="i {cls}" viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>')


def search_words() -> list:
    """The search suggestions that find a post: the placeholder and the chips never offer a word with no result."""
    if 'search_words' not in g:
        g.search_words = posts.used_words(settings.get('pages')['search']['suggest'])
    return g.search_words


@bp.app_context_processor
def ctx():
    pages = settings.get('pages')
    home = settings.get('home')
    seo_cfg = settings.get('seo')
    return {
        'site_name': home['name'], 'pages_cfg': pages, 'seo_cfg': seo_cfg, 'icon': icon, 'tilt': TILT, 'search_words': search_words,
        'is_admin': auth.current_user() is not None, 'version': current_app.config['VERSION'], 'media_get': media.get,
    }


def _meta(title=None, desc=None, image=None, noindex=False, kind='website', ld=None):
    seo_cfg = settings.get('seo')
    home = settings.get('home')
    base = seo.base_url()
    og = image or url_for('public.og_site')
    return {
        'title': seo.page_title(seo_cfg['title_tpl'], title, home['name']),
        'desc': desc or seo_cfg['desc'] or home['tagline'],
        'canonical': base + request.path,
        'image': og if og.startswith('http') else base + og,
        'noindex': noindex, 'kind': kind, 'ld': seo.jsonld(ld) if ld else None,
    }


def _home_config():
    if request.args.get('preview') == 'draft' and auth.current_user() is not None:
        return settings.get('home_draft'), True
    return settings.get('home'), False


@bp.route('/')
def home():
    cfg, preview = _home_config()
    pin = posts.pinned_card() if any(b['type'] == 'pin' and b.get('on') for b in cfg['blocks']) else None
    latest_block = next((b for b in cfg['blocks'] if b['type'] == 'latest'), {'count': 5})
    count = max(1, min(12, int(latest_block.get('count') or 5)))
    latest = [p for p in posts.public_list(0, count + 1) if not pin or p['id'] != pin['id']][:count]
    cover = cfg.get('cover') or {}
    dm = []
    if cfg.get('bg') == 'cover' and cover.get('danmaku'):
        dm = list(cover.get('words') or [])
        if cover.get('titles'):
            dm += ['《' + p['title'] + '》' for p in posts.public_list(0, 8) if p['title']]
    base = seo.base_url()
    ld = {'@context': 'https://schema.org', '@type': 'WebSite', 'name': cfg['name'], 'url': base + '/',
          'potentialAction': {'@type': 'SearchAction', 'target': base + '/search?q={q}', 'query-input': 'required name=q'}}
    return render_template('home.html', page='home', cfg=cfg, pin=pin, latest=latest, preview=preview, dm=dm[:40],
                           meta=_meta(desc=cfg['tagline'], ld=ld))


@bp.route('/blog')
def blog():
    cfg = settings.get('pages')['blog']
    per = max(4, min(30, int(cfg.get('per_page') or 8)))
    items = posts.public_list(0, per)
    total = posts.public_count()
    return render_template('blog.html', page='blog', items=items, total=total, per=per, cfg=cfg,
                           more=total > len(items), meta=_meta(title=cfg['title']))


@bp.route('/blog/more')
def blog_more():
    cfg = settings.get('pages')['blog']
    per = max(4, min(30, int(cfg.get('per_page') or 8)))
    offset = max(0, min(request.args.get('offset', 0, type=int), 100000))  # a number too big for the database was a 500
    items = posts.public_list(offset, per)
    resp = Response(render_template('_cards.html', items=items, cfg=cfg, after=request.args.get('after', ''), enter=True))
    resp.headers['X-More'] = '1' if posts.public_count() > offset + len(items) else '0'
    return resp


@bp.route('/post/<slug>')
def post(slug):
    r, state = posts.public_get(slug)
    preview = request.args.get('preview') == '1' and auth.current_user() is not None
    if state == 'gone' and not preview:
        return lost(410)
    if r is None:
        if preview:
            r = posts.db.get().execute('SELECT * FROM posts WHERE slug = ?', (slug,)).fetchone()
        if r is None:
            hit = redirects.resolve(request.path)
            if hit:
                return redirect(hit[0], code=hit[1])
            return lost(404)
    c = posts.card(r)
    older, newer = posts.neighbors(r) if state == 'ok' else (None, None)
    toc = json.loads(r['toc'] or '[]')
    base = seo.base_url()
    image = media.get(r['og_id']) or c['cover']
    img_url = image['url'] if image else url_for('public.og_post', slug=r['slug'])
    ld = {'@context': 'https://schema.org', '@type': 'BlogPosting', 'headline': r['title'], 'datePublished': (r['published_at'] or now()) + 'Z',
          'dateModified': r['updated_at'] + 'Z', 'mainEntityOfPage': base + request.path,
          'author': {'@type': 'Person', 'name': settings.get('home')['name']}, 'image': base + img_url if img_url.startswith('/') else img_url}
    return render_template('post.html', page='post', p=c, html=r['html'], toc=toc, older=older, newer=newer,
                           meta=_meta(title=r['seo_title'] or r['title'], desc=r['seo_desc'] or c['excerpt'], image=img_url,
                                      noindex=bool(r['noindex']) or state != 'ok', kind='article', ld=ld))


@bp.route('/search')
def search_page():
    q = request.args.get('q', '').strip()[:60]
    items = posts.search(q, 30) if q else []
    return render_template('search.html', page='search', q=q, items=items, meta=_meta(title='搜索', noindex=True))


@bp.route('/api/search')
def search_api():
    q = request.args.get('q', '')
    items = posts.search(q, 8)
    return jsonify(items=[{'slug': x['slug'], 'title': x['title'], 'excerpt': x['excerpt'], 'date': x['short']} for x in items])


@bp.route('/media/<path:path>', endpoint='media')
def media_file(path):
    # kept for good: a picture never changes under its name (the header itself is set in create_app's _headers)
    return send_from_directory(current_app.config['MEDIA_DIR'], path, max_age=60 * 60 * 24 * 365)


@bp.route('/og/site.png')
def og_site():
    cfg = settings.get('seo')
    m = media.get(cfg.get('og_id'))
    if m:
        return redirect(m['url'])
    home = settings.get('home')
    return send_file(seo.share_image(home['tagline'], home['name'], settings.get('pages')['theme']['primary']), max_age=3600)


@bp.route('/og/<slug>.png')
def og_post(slug):
    r, state = posts.public_get(slug)
    # only a published post has a share image for everyone. One taken down or in the trash used to keep its own, title
    # and all; the administrator still gets it for any post (the editor shows it), and that answer is never kept
    public = state == 'ok'
    if not public:
        r = posts.db.get().execute('SELECT * FROM posts WHERE slug = ?', (slug,)).fetchone() if auth.current_user() is not None else None
    if r is None:
        abort(404)
    home = settings.get('home')
    resp = send_file(seo.share_image(r['title'], home['name'], settings.get('pages')['theme']['primary']), max_age=3600 if public else None)
    if not public:
        resp.headers['Cache-Control'] = 'private, no-store'
    return resp


@bp.route('/favicon.ico')
def favicon():
    """Some browsers and tools ask the root for the icon without reading the page's links."""
    return send_from_directory(current_app.static_folder + '/img', 'favicon.ico', mimetype='image/x-icon', max_age=60 * 60 * 24)


@bp.route('/robots.txt')
def robots():
    text = settings.get('seo')['robots'].rstrip() + f'\nSitemap: {seo.base_url()}/sitemap.xml\n'
    return Response(text, mimetype='text/plain')


@bp.route('/sitemap.xml')
def sitemap():
    base = seo.base_url()
    rows = posts.db.get().execute(f'SELECT slug, updated_at FROM posts WHERE {posts.VISIBLE} AND noindex = 0 ORDER BY published_at DESC', (now(),)).fetchall()
    urls = [(base + '/', None), (base + '/blog', None)] + [(f'{base}/post/{r["slug"]}', r['updated_at'][:10]) for r in rows]
    body = ''.join(f'<url><loc>{escape(u)}</loc>' + (f'<lastmod>{m}</lastmod>' if m else '') + '</url>' for u, m in urls)
    return Response(f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{body}</urlset>',
                    mimetype='application/xml')


# error pages: the code in big sticker digits, then one line. 404 takes its face and line from the admin (页面 → 404)
ERRORS = {400: '请求有误', 401: '需要登录', 403: '没有权限', 405: '请求方式不对', 410: '这篇文章下线了', 413: '文件太大了',
          429: '请求太频繁', 500: '服务器出错了', 502: '服务器出错了', 503: '暂时不可用'}
AGAIN = {403, 429, 500, 502, 503}  # worth another try: the second button reloads the page instead of going to the blog


def lost(code: int, text: str | None = None):
    cfg = settings.get('pages')['lost']
    text = text or (cfg['text'] if code == 404 else ERRORS.get(code, '出错了'))
    return render_template('lost.html', page='lost', code=code, text=text, kao=cfg['kao'],
                           path=request.path if code in (404, 410) else None,
                           again=request.full_path.rstrip('?') if code in AGAIN else None,
                           meta=_meta(title=f'{code} {text}', noindex=True)), code


def _bare(code: int, text: str | None):
    """The error page without the database (the usual page reads the settings): for when that is what broke."""
    d = settings.DEFAULTS['pages']['lost']
    html = current_app.jinja_env.get_template('lost_bare.html').render(
        code=code, text=text or ERRORS.get(code) or d['text'], kao=d['kao'], version=current_app.config['VERSION'])
    return Response(html, status=code, mimetype='text/html')


def register_errors(app):
    @app.errorhandler(HTTPException)
    def http_error(e):
        code = e.code or 500
        api = request.path.startswith(('/admin/api', '/api/'))
        if api:
            return jsonify(error={404: '没有找到', 413: '文件太大了，最多 16 MB'}.get(code) or ERRORS.get(code, '出错了')), code
        text = '页面过期了' if isinstance(e, auth.Expired) else None
        try:
            if code == 404:
                hit = redirects.resolve(request.path)
                if hit:
                    return redirect(hit[0], code=hit[1])
            return lost(code, text)
        except Exception:  # noqa: BLE001 - whatever broke the page, the visitor still gets one
            current_app.logger.exception('error page for %s', code)
            return _bare(code, text)
