from .conftest import PASSWORD, csrf_of


def test_fresh_site_sends_admin_to_setup(client):
    r = client.get('/admin/')
    assert r.status_code == 302 and '/admin/setup' in r.headers['Location']
    assert client.get('/admin/login').status_code == 302


def test_setup_needs_the_token_and_a_good_password(client):
    t = csrf_of(client, '/admin/setup')
    bad = client.post('/admin/setup', data={'csrf': t, 'token': 'wrong', 'username': 'a', 'password': PASSWORD, 'password2': PASSWORD})
    assert bad.status_code == 400 and '安装口令不对' in bad.get_data(as_text=True)
    short = client.post('/admin/setup', data={'csrf': t, 'token': 'test-token', 'username': 'a', 'password': 'short', 'password2': 'short'})
    assert '至少 10 位' in short.get_data(as_text=True)
    ok = client.post('/admin/setup', data={'csrf': t, 'token': 'test-token', 'username': 'a', 'password': PASSWORD, 'password2': PASSWORD})
    assert ok.status_code == 302
    assert client.get('/admin/setup').status_code == 302  # once there is an admin, setup is gone


def test_login_logout_and_rate_limit(app, admin):
    c = admin.client
    t = csrf_of(c, '/admin/')  # shell has the csrf meta
    c.post('/admin/logout', data={'csrf': admin.csrf})
    assert c.get('/admin/').status_code == 302
    t = csrf_of(c, '/admin/login')
    for _ in range(5):
        r = c.post('/admin/login', data={'csrf': t, 'username': 'sau', 'password': 'nope-nope-nope'})
        assert r.status_code == 401
    blocked = c.post('/admin/login', data={'csrf': t, 'username': 'sau', 'password': PASSWORD})
    assert '过十分钟再来' in blocked.get_data(as_text=True)


def test_login_works(client, admin):
    c = admin.client
    c.post('/admin/logout', data={'csrf': admin.csrf})
    t = csrf_of(c, '/admin/login')
    r = c.post('/admin/login?next=/admin/', data={'csrf': t, 'username': 'sau', 'password': PASSWORD})
    assert r.status_code == 302 and r.headers['Location'].endswith('/admin/')


def test_api_needs_login_and_csrf(client, admin):
    assert admin.client.post('/admin/api/posts', json={}).status_code == 403  # no CSRF header
    assert admin.post('/posts', json={}).status_code == 201
    anon = client.application.test_client()
    assert anon.get('/admin/api/posts').status_code == 401


def test_change_password(admin):
    assert admin.post('/account/password', json={'old': 'x', 'new': 'y' * 12}).status_code == 400
    assert admin.post('/account/password', json={'old': PASSWORD, 'new': 'short'}).status_code == 400
    assert admin.post('/account/password', json={'old': PASSWORD, 'new': 'a-new-password-1'}).status_code == 200


def test_security_headers(client):
    r = client.get('/')
    assert "script-src 'self'" in r.headers['Content-Security-Policy']
    assert r.headers['X-Content-Type-Options'] == 'nosniff'
