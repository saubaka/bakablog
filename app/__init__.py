"""sauのblog: a small Flask + SQLite blog with a home page, a blog and search, and an admin."""
import hashlib
import mimetypes
import os
import secrets
from pathlib import Path

from flask import Flask, g, request, session, url_for
from flask.sessions import SecureCookieSessionInterface

from . import db
from .version import VERSION

ROOT = Path(__file__).resolve().parent.parent
# the slim Python image has no mime.types, so .webp (every picture in the library) went out as application/octet-stream
mimetypes.add_type('image/webp', '.webp')
mimetypes.add_type('image/avif', '.avif')
# answers that are the same for everyone, so Cloudflare and browsers may keep them: no cookie ever goes out with these
SHARED = ('/static/', '/media/', '/og/', '/favicon.ico', '/robots.txt', '/sitemap.xml')


class _Sessions(SecureCookieSessionInterface):
    """The usual signed cookie, but never sent with a shared answer: a Set-Cookie there made Cloudflare pass every
    stylesheet, script and picture through to this server uncached (cf-cache-status: BYPASS)."""

    def save_session(self, app, session, response):
        if request.path.startswith(SHARED):
            return
        super().save_session(app, session, response)


def _secret(path: Path) -> str:
    if path.exists():
        return path.read_text().strip()
    key = secrets.token_hex(32)
    path.write_text(key)
    os.chmod(path, 0o600)
    return key


def create_app(test_config: dict | None = None) -> Flask:
    app = Flask(__name__, static_folder='static', template_folder='templates')
    data = Path(os.environ.get('BLOG_DATA', ROOT / 'data'))
    app.config.update(
        DATA_DIR=str(data),
        DATABASE=str(data / 'blog.sqlite3'),
        MEDIA_DIR=str(data / 'media'),
        BACKUP_DIR=str(data / 'backups'),
        MAX_CONTENT_LENGTH=16 * 1024 * 1024,
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE='Lax',
        SESSION_COOKIE_SECURE=os.environ.get('BLOG_SECURE_COOKIE', '0') == '1',
        PERMANENT_SESSION_LIFETIME=60 * 60 * 24 * 14,
        TZ=os.environ.get('BLOG_TZ', 'Asia/Shanghai'),
        SITE_URL=os.environ.get('BLOG_SITE_URL', '').rstrip('/'),
        SETUP_TOKEN=os.environ.get('BLOG_SETUP_TOKEN', ''),
        UPDATE_REPO=os.environ.get('BLOG_UPDATE_REPO', 'saubaka/bakablog').strip() or 'saubaka/bakablog',
        VERSION=VERSION,
        BUILD=os.environ.get('BLOG_BUILD', ''),
    )
    if test_config:
        app.config.update(test_config)
    for key in ('DATA_DIR', 'MEDIA_DIR', 'BACKUP_DIR'):
        Path(app.config[key]).mkdir(parents=True, exist_ok=True)
    app.secret_key = app.config.get('SECRET_KEY') or _secret(Path(app.config['DATA_DIR']) / 'secret.key')
    app.session_interface = _Sessions()

    # a brand-new site starts with one post that shows every kind of block (app/sample.json; SAMPLE_POST False skips it)
    if db.init_app(app) and app.config.get('SAMPLE_POST', True):
        from . import sample
        with app.app_context():
            sample.install()

    prints = {}

    def static_url(filename: str) -> str:
        """/static/<file>?v=<fingerprint of what is in it>. A changed file gets a new address, so the old one can be
        kept for good (a version number in its place went stale when a file changed without the version changing)."""
        path = Path(app.static_folder) / filename
        try:
            st = path.stat()
        except OSError:
            return url_for('static', filename=filename)
        key = (st.st_mtime_ns, st.st_size)
        hit = prints.get(filename)
        if hit is None or hit[0] != key:
            hit = prints[filename] = (key, hashlib.sha1(path.read_bytes()).hexdigest()[:10])
        return url_for('static', filename=filename) + '?v=' + hit[1]

    app.jinja_env.globals['static_url'] = static_url
    from . import covers
    app.jinja_env.globals['cover_art'] = lambda key: covers.get(key, static_url)
    app.jinja_env.globals['cover_arts'] = lambda: covers.listing(static_url)

    from . import admin, api, cli, public
    app.register_blueprint(public.bp)
    app.register_blueprint(admin.bp)
    app.register_blueprint(api.bp)
    cli.register(app)
    public.register_errors(app)

    # the form token is made where a form is shown (auth.csrf_token): a public page has none, and sets no cookie
    @app.before_request
    def _nonce():
        g.nonce = secrets.token_urlsafe(12)

    @app.after_request
    def _headers(resp):
        path, found = request.path, resp.status_code in (200, 206, 304)
        if path.startswith('/static/'):
            if found:
                resp.headers['Cache-Control'] = 'public, max-age=31536000, immutable' if request.args.get('v') else 'public, max-age=3600'
        elif path.startswith('/media/'):
            # a picture never changes under its name: a replaced one is written under a new name (media.replace) and a crop
            # is named after its frame (media.variant). So a browser keeps it for good and never asks again (immutable),
            # and a page that shows a new picture names a new file, which is the only one fetched. Cloudflare keeps it a
            # day, so one deleted here is gone there soon. Never write a different picture over an existing file
            if found:
                resp.headers['Cache-Control'] = 'public, max-age=31536000, immutable, s-maxage=86400'
        elif path.startswith('/admin') or 'uid' in session:
            # anything the administrator sees is theirs alone: never kept by a cache in between
            resp.headers['Cache-Control'] = 'private, no-store'
        if app.config['SESSION_COOKIE_SECURE']:
            resp.headers.setdefault('Strict-Transport-Security', 'max-age=31536000')
        resp.headers.setdefault('X-Content-Type-Options', 'nosniff')
        resp.headers.setdefault('Referrer-Policy', 'strict-origin-when-cross-origin')
        resp.headers.setdefault('X-Frame-Options', 'SAMEORIGIN')
        resp.headers.setdefault(
            'Content-Security-Policy',
            "default-src 'self'; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline'; "
            f"script-src 'self' 'nonce-{g.get('nonce', '')}'; object-src 'none'; base-uri 'self'; "
            "frame-ancestors 'self'; form-action 'self'",
        )
        return resp

    return app
