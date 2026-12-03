"""What the 2026-12-02 security pass fixed: cookies and caching, logins that can be ended, share images, a huge offset."""
import re

from app import create_app

from .conftest import PASSWORD, csrf_of


def test_no_cookie_for_visitors_and_static_is_kept(client, admin):
    anon = client.application.test_client()
    # a visitor's pages set no cookie; the files everyone shares never do, and can be kept
    for url in ('/', '/blog', '/search?q=x', '/nope', '/robots.txt', '/sitemap.xml', '/og/site.png', '/favicon.ico'):
        assert 'Set-Cookie' not in anon.get(url).headers, url
    html = anon.get('/').get_data(as_text=True)
    css = re.search(r'href="(/static/css/site\.css\?v=[0-9a-f]{10})"', html).group(1)
    r = anon.get(css)
    assert r.status_code == 200 and 'Set-Cookie' not in r.headers and 'Cookie' not in r.headers.get('Vary', '')
    assert r.headers['Cache-Control'] == 'public, max-age=31536000, immutable'
    assert anon.get('/static/css/site.css').headers['Cache-Control'] == 'public, max-age=3600'  # no fingerprint: an hour
    assert 'immutable' not in (anon.get('/static/css/nope.css?v=1').headers.get('Cache-Control') or '')
    # the administrator's own requests for shared files carry no cookie back either
    r = admin.client.get(css)
    assert 'Set-Cookie' not in r.headers and r.headers['Cache-Control'].startswith('public')
    # a form is where the token (and the cookie) starts
    assert 'Set-Cookie' in anon.get('/admin/login').headers


def test_admin_answers_are_never_kept(admin):
    assert admin.client.get('/admin/').headers['Cache-Control'] == 'private, no-store'
    assert admin.get('/posts').headers['Cache-Control'] == 'private, no-store'
    assert admin.client.get('/').headers['Cache-Control'] == 'private, no-store'  # what a logged-in visit sees is theirs
    name = admin.post('/backup').get_json()['url'].rsplit('/', 1)[-1]
    r = admin.client.get('/admin/api/backup/' + name)
    assert r.status_code == 200 and r.headers['Cache-Control'] == 'private, no-store'


def test_media_cache(admin):
    from .conftest import png_bytes
    m = admin.client.post('/admin/api/media', data={'file': (png_bytes(), 'a.png')}, headers={'X-CSRF-Token': admin.csrf}).get_json()
    anon = admin.client.application.test_client()
    r = anon.get(m['url'])
    assert r.status_code == 200 and 'Set-Cookie' not in r.headers
    # kept by the browser for good, never asked about again: a picture never changes under its name
    assert r.headers['Cache-Control'] == 'public, max-age=31536000, immutable, s-maxage=86400'
    # asked anyway (a forced reload), it answers "not changed" without sending the picture again
    again = anon.get(m['url'], headers={'If-None-Match': r.headers['ETag']})
    assert again.status_code == 304 and again.data == b'' and 'immutable' in again.headers['Cache-Control']
    # a replaced picture is a new file: pages name the new address, the old one is gone
    new = admin.client.post(f"/admin/api/media/{m['id']}/replace", data={'file': (png_bytes(), 'b.png')}, headers={'X-CSRF-Token': admin.csrf}).get_json()
    assert new['url'] != m['url'] and anon.get(new['url']).status_code == 200 and anon.get(m['url']).status_code == 404
    # a crop is named after its frame, so another frame is another file
    from app import media
    with admin.client.application.app_context():
        a, b = media.variant(m['id'], {'x': 0, 'y': 0, 'w': .5, 'h': .5}), media.variant(m['id'], {'x': .5, 'y': 0, 'w': .5, 'h': .5})
    assert a['url'] != b['url'] and new['url'] not in (a['url'], b['url'])
    assert 'immutable' in anon.get(a['url']).headers['Cache-Control']


def test_hsts_only_over_https(tmp_path, monkeypatch):
    monkeypatch.setenv('BLOG_DATA', str(tmp_path))
    plain = create_app({'TESTING': True, 'SECRET_KEY': 'x' * 32}).test_client()
    assert 'Strict-Transport-Security' not in plain.get('/').headers
    monkeypatch.setenv('BLOG_SECURE_COOKIE', '1')
    secure = create_app({'TESTING': True, 'SECRET_KEY': 'x' * 32}).test_client()
    assert secure.get('/').headers['Strict-Transport-Security'] == 'max-age=31536000'
    assert secure.get('/static/css/site.css').headers['Strict-Transport-Security'] == 'max-age=31536000'


def _post(admin, title, slug, publish=True):
    pid = admin.post('/posts', json={'title': title}).get_json()['id']
    admin.put(f'/posts/{pid}', json={'slug': slug, 'blocks': [{'type': 'p', 'html': '正文'}]})
    if publish:
        admin.post(f'/posts/{pid}/publish')
    return pid


def test_share_image_only_for_published(admin):
    live, down, gone = _post(admin, '公开', 'live'), _post(admin, '下架', 'down'), _post(admin, '回收', 'gone')
    _post(admin, '草稿', 'draft', publish=False)
    admin.post('/posts/bulk', json={'action': 'unlist', 'ids': [down]})
    admin.post('/posts/bulk', json={'action': 'delete', 'ids': [gone]})
    anon = admin.client.application.test_client()
    r = anon.get('/og/live.png')
    assert r.status_code == 200 and r.mimetype == 'image/png' and r.headers['Cache-Control'] == 'public, max-age=3600'
    for slug in ('down', 'gone', 'draft', 'nope'):
        assert anon.get(f'/og/{slug}.png').status_code == 404, slug
    # the editor still shows it for any post, and that answer is not for keeping
    for slug in ('down', 'gone', 'draft'):
        r = admin.client.get(f'/og/{slug}.png')
        assert r.status_code == 200 and r.headers['Cache-Control'] == 'private, no-store' and 'Set-Cookie' not in r.headers, slug
    assert live


def test_huge_offset(client):
    assert client.get('/blog/more?offset=99999999999999999999999999').status_code == 200
    assert client.get('/blog/more?offset=-3').status_code == 200
    assert client.get('/blog/more?offset=abc').status_code == 200


def _copy(app, client):
    """Another browser holding a copy of this client's cookie."""
    other = app.test_client()
    other.set_cookie('session', client.get_cookie('session').value)
    return other


def test_logout_ends_a_copied_session(app, admin):
    thief = _copy(app, admin.client)
    assert thief.get('/admin/api/posts').status_code == 200
    admin.client.post('/admin/logout', data={'csrf': admin.csrf})
    assert thief.get('/admin/api/posts').status_code == 401
    assert thief.get('/admin/').status_code == 302


def test_new_password_ends_other_sessions_only(app, admin):
    # a second login of the same administrator, on another device
    other = app.test_client()
    t = csrf_of(other, '/admin/login')
    assert other.post('/admin/login', data={'csrf': t, 'username': 'sau', 'password': PASSWORD}).status_code == 302
    thief = _copy(app, other)
    assert other.get('/admin/api/posts').status_code == 200
    assert admin.post('/account/password', json={'old': PASSWORD, 'new': 'another-good-password'}).status_code == 200
    assert admin.get('/posts').status_code == 200  # the one who changed it stays in
    assert other.get('/admin/api/posts').status_code == 401
    assert thief.get('/admin/api/posts').status_code == 401
    t = csrf_of(other, '/admin/login')
    assert other.post('/admin/login', data={'csrf': t, 'username': 'sau', 'password': PASSWORD}).status_code == 401
    assert other.post('/admin/login', data={'csrf': t, 'username': 'sau', 'password': 'another-good-password'}).status_code == 302


def test_old_style_cookie_is_not_a_login(app, admin):
    # a cookie from before logins were kept in the table (a user id and nothing else) opens nothing
    old = app.test_client()
    with old.session_transaction() as s:
        s['uid'] = 1
        s['csrf'] = 'x'
    assert old.get('/admin/api/posts').status_code == 401
    assert old.get('/admin/').status_code == 302


def test_login_expires_with_its_row(app, admin):
    import sqlite3
    con = sqlite3.connect(app.config['DATABASE'])
    con.execute('UPDATE sessions SET created_at = created_at - 31 * 86400')
    con.commit()
    con.close()
    assert admin.get('/posts').status_code == 401
