"""Admin pages: the app shell, login, logout and the first-run setup."""
from flask import Blueprint, redirect, render_template, request, session, url_for

from . import auth

bp = Blueprint('admin', __name__, url_prefix='/admin')


@bp.route('/')
@auth.page_required
def shell():
    from . import backup, posts
    posts.purge_old_trash()
    try:
        backup.auto_if_due()
    except OSError:
        pass
    user = auth.current_user()
    return render_template('admin.html', user=user['username'], csrf=session['csrf'])


@bp.route('/login', methods=['GET', 'POST'])
def login():
    if not auth.has_admin():
        return redirect(url_for('admin.setup'))
    error, name = None, ''
    nxt = request.args.get('next', '')
    if not nxt.startswith('/admin') or nxt.startswith('//'):
        nxt = url_for('admin.shell')
    if request.method == 'POST':
        auth.require_csrf()
        name = request.form.get('username', '')
        if auth.too_many():
            error = '试错太多次了，过十分钟再来'
        elif auth.login(name, request.form.get('password', '')):
            return redirect(nxt)
        else:
            error = '用户名或密码不对'
    return render_template('login.html', mode='login', error=error, name=name, csrf=session['csrf']), (401 if error else 200)


@bp.route('/logout', methods=['POST'])
def logout():
    auth.require_csrf()
    session.clear()
    return redirect(url_for('admin.login'))


@bp.route('/setup', methods=['GET', 'POST'])
def setup():
    if auth.has_admin():
        return redirect(url_for('admin.login'))
    token = auth.setup_token()
    error, name = None, ''
    if request.method == 'POST':
        auth.require_csrf()
        name = request.form.get('username', '').strip()
        pw, pw2 = request.form.get('password', ''), request.form.get('password2', '')
        if auth.too_many():
            error = '试错太多次了，过十分钟再来'
        elif request.form.get('token', '').strip() != token:
            auth.login('', '')
            error = '安装口令不对'
        elif not name:
            error = '起个用户名'
        elif pw != pw2:
            error = '两次密码不一样'
        elif auth.check_password_rules(pw):
            error = auth.check_password_rules(pw)
        else:
            auth.create_admin(name, pw)
            auth.login(name, pw)
            return redirect(url_for('admin.shell'))
    return render_template('login.html', mode='setup', error=error, name=name, csrf=session['csrf']), (400 if error else 200)
