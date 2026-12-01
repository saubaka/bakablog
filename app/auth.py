"""One administrator: first-run setup with a one-time token, login, rate limit, CSRF."""
import functools
import hmac
import secrets
import time

from flask import current_app, jsonify, redirect, request, session, url_for
from werkzeug.exceptions import Forbidden
from werkzeug.security import check_password_hash, generate_password_hash

from . import db, settings
from .timeutil import now

WINDOW = 600
MAX_FAILS = 5


def has_admin() -> bool:
    return db.get().execute('SELECT 1 FROM users LIMIT 1').fetchone() is not None


def setup_token() -> str:
    """The token printed to the server log for the first visit to /admin/setup."""
    if current_app.config['SETUP_TOKEN']:
        return current_app.config['SETUP_TOKEN']
    token = settings.meta_get('setup_token')
    if not token:
        token = secrets.token_urlsafe(18)
        settings.meta_put('setup_token', token)
        current_app.logger.warning('首次安装口令：%s  打开 /admin/setup 创建管理员', token)
    return token


def check_password_rules(pw: str) -> str | None:
    if len(pw) < 10:
        return '密码至少 10 位'
    return None


def create_admin(username: str, password: str) -> None:
    con = db.get()
    con.execute('INSERT INTO users(username, password_hash, created_at) VALUES (?, ?, ?)',
                (username.strip()[:40], generate_password_hash(password), now()))
    con.execute("DELETE FROM meta WHERE key = 'setup_token'")
    con.commit()


def set_password(uid: int, password: str) -> None:
    con = db.get()
    con.execute('UPDATE users SET password_hash = ? WHERE id = ?', (generate_password_hash(password), uid))
    con.commit()


def _ip() -> str:
    return request.headers.get('X-Real-IP') or request.remote_addr or '?'


def too_many() -> bool:
    con = db.get()
    con.execute('DELETE FROM login_failures WHERE at < ?', (time.time() - WINDOW,))
    n = con.execute('SELECT COUNT(*) FROM login_failures WHERE ip = ?', (_ip(),)).fetchone()[0]
    return n >= MAX_FAILS


def login(username: str, password: str) -> bool:
    con = db.get()
    user = con.execute('SELECT * FROM users WHERE username = ?', (username.strip(),)).fetchone()
    ok = user is not None and check_password_hash(user['password_hash'], password)
    if not ok:
        con.execute('INSERT INTO login_failures(ip, at) VALUES (?, ?)', (_ip(), time.time()))
        con.commit()
        return False
    con.execute('DELETE FROM login_failures WHERE ip = ?', (_ip(),))
    con.commit()
    session.clear()
    session.permanent = True
    session['uid'] = user['id']
    session['csrf'] = secrets.token_urlsafe(24)
    return True


def current_user():
    uid = session.get('uid')
    if not uid:
        return None
    return db.get().execute('SELECT id, username FROM users WHERE id = ?', (uid,)).fetchone()


def csrf_ok() -> bool:
    sent = request.headers.get('X-CSRF-Token') or request.form.get('csrf', '')
    return bool(sent) and hmac.compare_digest(sent, session.get('csrf', ''))


def page_required(view):
    @functools.wraps(view)
    def wrapped(*a, **kw):
        if not has_admin():
            return redirect(url_for('admin.setup'))
        if current_user() is None:
            return redirect(url_for('admin.login', next=request.path))
        return view(*a, **kw)
    return wrapped


def api_required(view):
    @functools.wraps(view)
    def wrapped(*a, **kw):
        if current_user() is None:
            return jsonify(error='请先登录'), 401
        if request.method not in ('GET', 'HEAD') and not csrf_ok():
            return jsonify(error='页面过期了，刷新一下'), 403
        return view(*a, **kw)
    return wrapped


class Expired(Forbidden):
    """A form sent with a token that is no longer this session's: the page it came from has gone stale."""


def require_csrf():
    if not csrf_ok():
        raise Expired()
