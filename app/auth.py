"""One administrator: first-run setup with a one-time token, login, rate limit, CSRF."""
import functools
import hashlib
import hmac
import secrets
import time

from flask import current_app, g, jsonify, redirect, request, session, url_for
from werkzeug.exceptions import Forbidden
from werkzeug.security import check_password_hash, generate_password_hash

from . import db, settings
from .timeutil import now

WINDOW = 600
MAX_FAILS = 5
# A login is a row in the sessions table as well as the signed cookie, so it can be ended from here: logging out ends
# that one, a new password ends every other one. The cookie alone stayed good for its 14 days whatever happened.
# The cookie slides (14 days since the last visit); the row sets the longest a login can last at all.
SESSION_DAYS = 30


def _sid(sid: str) -> str:
    """What is stored for a login: a digest, so a copy of the database holds nothing that opens a session."""
    return hashlib.sha256(sid.encode()).hexdigest()


def csrf_token() -> str:
    """This visitor's token for forms, made the first time a form is shown to them."""
    if 'csrf' not in session:
        session['csrf'] = secrets.token_urlsafe(24)
    return session['csrf']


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
    """Every other login of this user ends with the old password; the one changing it stays in."""
    con = db.get()
    con.execute('UPDATE users SET password_hash = ? WHERE id = ?', (generate_password_hash(password), uid))
    con.execute('DELETE FROM sessions WHERE uid = ? AND id != ?', (uid, _sid(session.get('sid') or '')))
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
    sid = secrets.token_urlsafe(24)
    con.execute('DELETE FROM sessions WHERE created_at < ?', (time.time() - SESSION_DAYS * 86400,))
    con.execute('INSERT INTO sessions(id, uid, created_at) VALUES (?, ?, ?)', (_sid(sid), user['id'], time.time()))
    con.commit()
    session.clear()
    session.permanent = True
    session['uid'] = user['id']
    session['sid'] = sid
    session['csrf'] = secrets.token_urlsafe(24)
    g.pop('user', None)
    return True


def logout() -> None:
    sid = session.get('sid')
    if sid:
        con = db.get()
        con.execute('DELETE FROM sessions WHERE id = ?', (_sid(sid),))
        con.commit()
    session.clear()
    g.pop('user', None)


def current_user():
    """The administrator this request belongs to: the cookie names a login that is still in the table. Asked several
    times in one request (the guard, the page, the template), looked up once."""
    if 'user' not in g:
        uid, sid = session.get('uid'), session.get('sid')
        g.user = db.get().execute(
            'SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.uid WHERE s.id = ? AND s.uid = ? AND s.created_at > ?',
            (_sid(sid), uid, time.time() - SESSION_DAYS * 86400)).fetchone() if uid and sid else None
    return g.user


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
