"""saubaka BLOG: a small Flask + SQLite blog with a home page, a blog and search, and an admin."""
import os
import secrets
from pathlib import Path

from flask import Flask, g, request, session

from . import db
from .version import VERSION

ROOT = Path(__file__).resolve().parent.parent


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

    db.init_app(app)

    from . import admin, api, cli, public
    app.register_blueprint(public.bp)
    app.register_blueprint(admin.bp)
    app.register_blueprint(api.bp)
    cli.register(app)
    public.register_errors(app)

    @app.before_request
    def _nonce():
        g.nonce = secrets.token_urlsafe(12)
        if 'csrf' not in session:
            session['csrf'] = secrets.token_urlsafe(24)

    @app.after_request
    def _headers(resp):
        resp.headers.setdefault('X-Content-Type-Options', 'nosniff')
        resp.headers.setdefault('Referrer-Policy', 'strict-origin-when-cross-origin')
        resp.headers.setdefault('X-Frame-Options', 'SAMEORIGIN')
        resp.headers.setdefault(
            'Content-Security-Policy',
            "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; "
            f"script-src 'self' 'nonce-{g.get('nonce', '')}'; object-src 'none'; base-uri 'self'; "
            "frame-ancestors 'self'; form-action 'self'",
        )
        if request.path.startswith('/static/') or request.path.startswith('/media/'):
            resp.headers.setdefault('Cache-Control', 'public, max-age=3600')
        return resp

    return app
