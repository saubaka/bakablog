from .conftest import png_bytes
from .test_posts import new


def test_public_pages_render(client):
    for url in ('/', '/blog', '/search', '/search?q=x', '/robots.txt', '/sitemap.xml', '/og/site.png'):
        r = client.get(url)
        assert r.status_code == 200, url
    r = client.get('/nope')
    assert r.status_code == 404 and '这一页走丢了' in r.get_data(as_text=True)


def _digits(html):
    import re
    m = re.search(r'<div class="lost__code"[^>]*>(.*?)</div>', html, re.S)
    return ''.join(re.findall(r'<span class="ch"[^>]*>(\d)</span>', m.group(1))) if m else None


def test_error_pages(admin, client):
    html = client.get('/nope').get_data(as_text=True)
    assert _digits(html) == '404' and '这一页走丢了' in html and '<title>404 这一页走丢了' in html
    assert '<code class="lost__path" data-in>/nope</code>' in html and 'href="/blog">博客<' in html and '刷新' not in html
    r = client.delete('/blog')
    assert r.status_code == 405 and _digits(r.get_data(as_text=True)) == '405' and '请求方式不对' in r.get_data(as_text=True)
    pid = new(admin)
    admin.post(f'/posts/{pid}/publish')
    admin.post('/posts/bulk', json={'action': 'unlist', 'ids': [pid]})
    r = client.get('/post/soda')
    assert r.status_code == 410 and _digits(r.get_data(as_text=True)) == '410' and '这篇文章下线了' in r.get_data(as_text=True)
    # a form sent with a stale token: the page says so and its second button goes back to the form
    r = client.application.test_client().post('/admin/login', data={'username': 'sau', 'password': 'x'})
    html = r.get_data(as_text=True)
    assert r.status_code == 403 and _digits(html) == '403' and '页面过期了' in html and 'href="/admin/login">刷新<' in html
    # the JSON endpoints keep answering in JSON
    r = client.delete('/api/search')
    assert r.status_code == 405 and r.get_json() == {'error': '请求方式不对'}
    assert client.get('/admin/api/nothing').get_json() == {'error': '没有找到'}


def test_server_error_pages(app, client):
    from unittest import mock
    app.config['PROPAGATE_EXCEPTIONS'] = False

    @app.get('/boom')
    def boom():
        raise RuntimeError('boom')

    r = client.get('/boom?x=1')
    html = r.get_data(as_text=True)
    assert r.status_code == 500 and _digits(html) == '500' and '服务器出错了' in html and 'href="/boom?x=1">刷新<' in html
    assert 'class="island"' in html  # the usual page, with the site around it
    # the settings cannot be read: the page comes without them, still styled
    with mock.patch('app.settings.get', side_effect=RuntimeError('db')):
        r = client.get('/boom')
    html = r.get_data(as_text=True)
    assert r.status_code == 500 and _digits(html) == '500' and '服务器出错了' in html and 'css/site.css' in html
    assert 'class="island"' not in html and 'href="/boom">刷新<' in html


def test_search(admin, client):
    pid = new(admin)
    admin.post(f'/posts/{pid}/publish')
    items = client.get('/api/search?q=汽水').get_json()['items']
    assert items and items[0]['slug'] == 'soda'
    assert client.get('/api/search?q=冰箱').get_json()['items']  # body text
    assert client.get('/api/search?q=%25').get_json()['items'] == []  # LIKE wildcards are literal
    assert '夏天最后一瓶汽水' in client.get('/search?q=汽水').get_data(as_text=True)


def test_search_suggest_only_words_in_use(admin, client):
    import json
    import re
    p = admin.get('/pages').get_json()
    p['search']['suggest'] = ['汽水', '冰箱', '日落', '%']
    assert admin.put('/pages', json=p).status_code == 200

    def typed(url):  # the words the search box types as its placeholder
        html = client.get(url).get_data(as_text=True)
        return json.loads(re.search(r'id="site-cfg"[^>]*>(.*?)</script>', html, re.S).group(1))['suggest']

    # nothing published: no placeholder words, no chips, the empty search still shows its face
    assert typed('/blog') == []
    assert 'class="chips' not in client.get('/search').get_data(as_text=True)
    empty = client.get('/search?q=zz').get_data(as_text=True)
    assert 'class="kao"' in empty and 'class="chips' not in empty
    pid = new(admin)  # a draft does not count
    assert typed('/') == []
    admin.post(f'/posts/{pid}/publish')
    assert typed('/blog') == ['汽水', '冰箱']  # title, body text; LIKE wildcards stay literal
    html = client.get('/search').get_data(as_text=True)
    assert 'href="/search?q=%E6%B1%BD%E6%B0%B4"' in html and 'href="/search?q=%E5%86%B0%E7%AE%B1"' in html and '日落' not in html
    assert '%E5%86%B0%E7%AE%B1' in client.get('/search?q=zz').get_data(as_text=True)
    pg = admin.get('/pages').get_json()['search']
    assert pg['suggest'] == ['汽水', '冰箱', '日落', '%'] and pg['used'] == ['汽水', '冰箱']
    admin.post('/posts/bulk', json={'action': 'unlist', 'ids': [pid]})  # taken down: gone again
    assert typed('/blog') == []


def test_blog_more_and_years(admin, client):
    for i in range(10):
        pid = new(admin, title=f'第{i}篇', slug=f'p{i}', when=f'2026-0{1 + i % 9}-1{i % 9}T09:00')
        admin.post(f'/posts/{pid}/publish')
    html = client.get('/blog').get_data(as_text=True)
    assert len(__import__('re').findall(r'class="card[ "]', html)) == 8 and 'data-act="more"' in html
    more = client.get('/blog/more?offset=8&after=2026')
    assert more.headers['X-More'] == '0' and len(__import__('re').findall(r'class="card[ "]', more.get_data(as_text=True))) == 2
    assert 'class="year"' not in more.get_data(as_text=True)


def test_seo_meta_and_sitemap(admin, client):
    pid = new(admin)
    admin.put(f'/posts/{pid}', json={'seo_title': '汽水', 'seo_desc': '一段描述'})
    admin.post(f'/posts/{pid}/publish')
    html = client.get('/post/soda').get_data(as_text=True)
    assert '<title>汽水 · sauのblog</title>' in html and 'content="一段描述"' in html and 'BlogPosting' in html
    assert '/post/soda' in client.get('/sitemap.xml').get_data(as_text=True)
    admin.put(f'/posts/{pid}', json={'noindex': True})
    assert 'noindex' in client.get('/post/soda').get_data(as_text=True)
    assert '/post/soda' not in client.get('/sitemap.xml').get_data(as_text=True)
    assert client.get('/og/soda.png').mimetype == 'image/png'


def test_seo_settings(admin, client):
    assert admin.put('/seo', json={'title_tpl': '没有占位'}).status_code == 400
    assert admin.put('/seo', json={'google': '<script>'}).status_code == 400
    r = admin.put('/seo', json={'title_tpl': '{标题} | {站名}', 'google': 'abc123', 'robots': 'User-agent: *\nDisallow: /x\n'})
    assert r.status_code == 200
    html = client.get('/blog').get_data(as_text=True)
    assert '<title>博客 | sauのblog</title>' in html and 'google-site-verification" content="abc123"' in html
    assert 'Disallow: /x' in client.get('/robots.txt').get_data(as_text=True)


def test_redirect_admin(admin, client):
    assert admin.post('/redirects', json={'src': 'x', 'dst': '/'}).status_code == 400
    r = admin.post('/redirects', json={'src': '/old', 'dst': '/blog'})
    rid = r.get_json()['redirects'][0]['id']
    assert client.get('/old').status_code == 301
    admin.delete(f'/redirects/{rid}')
    assert client.get('/old').status_code == 404


def test_home_draft_preview_publish_discard(admin, client):
    cfg = admin.get('/home').get_json()['draft']
    cfg['name'] = '汽水'
    cfg['blocks'].append({'key': 'q1', 'type': 'quote', 'on': True, 'text': '慢慢写'})
    cfg['blocks'].append({'key': 'bad', 'type': 'iframe'})
    r = admin.put('/home', json={'config': cfg}).get_json()
    assert r['dirty'] and all(b['type'] != 'iframe' for b in r['draft']['blocks'])
    assert '汽水' not in client.get('/').get_data(as_text=True).split('<main')[1]
    assert '慢慢写' in admin.client.get('/?preview=draft').get_data(as_text=True)
    assert '慢慢写' not in client.application.test_client().get('/?preview=draft').get_data(as_text=True)
    admin.post('/home/publish')
    assert '慢慢写' in client.get('/').get_data(as_text=True)
    cfg['name'] = '别的'
    admin.put('/home', json={'config': cfg})
    d = admin.post('/home/discard').get_json()
    assert d['draft']['name'] == '汽水' and not d['dirty']
    assert admin.put('/home', json={'config': {**cfg, 'name': ' '}}).status_code == 400


def test_home_hover_crop_mist_reach(admin, client):
    m = admin.post('/media', data={'file': (png_bytes(1600, 900), 'c.png')}, content_type='multipart/form-data').get_json()
    cfg = admin.get('/home').get_json()['draft']
    assert cfg['hover'] == 'wave' and cfg['hover_amp'] == 'm'
    assert cfg['cover']['crop'] is None and cfg['cover']['mist'] is False and cfg['cover']['reach'] is False
    html = client.get('/').get_data(as_text=True)
    assert 'hv-wave' in html and '--hv:1' in html and 'cover__mist' not in html and 'cover--reach' not in html

    cfg.update(bg='cover', bg_media=m['id'], hover='jelly', hover_amp='l')
    cfg['cover'].update(crop={'x': .25, 'y': .1, 'w': .5, 'h': .6}, mist=True, mist_h='l', mist_b='s', mist_t='l', reach=True)
    d = admin.put('/home', json={'config': cfg}).get_json()['draft']
    assert d['hover'] == 'jelly' and d['hover_amp'] == 'l'
    assert d['cover']['crop'] == {'x': .25, 'y': .1, 'w': .5, 'h': .6}
    assert (d['cover']['mist'], d['cover']['mist_h'], d['cover']['mist_b'], d['cover']['mist_t'], d['cover']['reach']) == (True, 'l', 's', 'l', True)
    admin.post('/home/publish')
    html = client.get('/').get_data(as_text=True)
    assert 'hv-jelly' in html and '--hv:1.6' in html
    assert 'cover__px--crop' in html and '--cw:0.5;--chh:0.6;--cx:0.5;--cy:0.4' in html and 'srcset' not in html.split('cover__px')[1].split('</div>')[0]
    assert 'cover__mist' in html and 'mh-l mb-s mt-l' in html
    # nothing but the cover (no posts yet): it reaches the bottom of the screen, straight across
    assert 'cover--reach' in html and 'cover--wave' not in html and 'cvwave' not in html
    pid = new(admin)
    admin.post(f'/posts/{pid}/publish')
    html = client.get('/').get_data(as_text=True)
    assert 'cover--reach' not in html and 'cover--wave' in html and 'cover__mist' in html

    # anything else is put back to what it may be
    cfg['hover'], cfg['hover_amp'] = 'spin', 'xl'
    cfg['cover'].update(mist_h='x', mist_b=None, mist_t=3, reach='yes')
    for bad in ({'x': 0, 'y': 0, 'w': 1, 'h': 1}, {'x': .5, 'y': .5, 'w': .01, 'h': .5}, {'x': 'a'}, [1, 2], None):
        cfg['cover']['crop'] = bad
        d = admin.put('/home', json={'config': cfg}).get_json()['draft']
        assert d['cover']['crop'] is None, bad
    assert (d['hover'], d['hover_amp'], d['cover']['mist_h'], d['cover']['mist_b'], d['cover']['mist_t'], d['cover']['reach']) == ('wave', 'm', 'm', 'm', 'm', True)
    cfg['cover']['crop'] = {'x': .8, 'y': .9, 'w': .5, 'h': .5}
    assert admin.put('/home', json={'config': cfg}).get_json()['draft']['cover']['crop'] == {'x': .8, 'y': .9, 'w': .2, 'h': .1}
    # the picture gone, its crop goes with it
    assert admin.delete(f'/media/{m["id"]}?force=1').status_code == 200
    assert admin.get('/home').get_json()['draft']['cover']['crop'] is None


def test_pages_settings(admin, client):
    p = admin.get('/pages').get_json()
    p['blog']['title'] = '文章'
    p['blog']['per_page'] = 4
    p['search']['suggest'] = ['咖啡', '咖啡'[:1]]
    p['lost'] = {'kao': '(>_<)', 'text': '没有这页'}
    p['nav'] = [{'key': 'blog', 'on': True}, {'key': 'home', 'on': False}, {'key': 'search', 'on': True}]
    p['footer'] = '© 汽水'
    p['theme'] = {'primary': '#9DB7D3', 'mode': 'dark', 'font': 'kai', 'motion': 'lite'}
    assert admin.put('/pages', json=p).status_code == 200
    html = client.get('/blog').get_data(as_text=True)
    assert '<h1>文章</h1>' in html and '© 汽水' in html and '--brand: #9DB7D3' in html
    # light only: a dark mode sent by an old client is dropped, the page stays light and has no light/dark switch
    assert 'mode' not in admin.get('/pages').get_json()['theme']
    assert 'data-theme="light"' in html and 'data-theme="dark"' not in html and 'data-mode' not in html and 'data-act="theme"' not in html
    assert 'data-nav="home"' not in html
    assert '没有这页' in client.get('/zzz').get_data(as_text=True)
    p['nav'] = [{'key': k, 'on': False} for k in ('home', 'blog', 'search')]
    assert admin.put('/pages', json=p).status_code == 400
    p['theme']['primary'] = 'red'
    p['nav'][0]['on'] = True
    assert admin.put('/pages', json=p).get_json()['theme']['primary'] == '#8CC2EE'


def test_about_and_backup(admin):
    a = admin.get('/about').get_json()
    from app.version import VERSION
    assert a['version'] == VERSION and a['changelog'][0]['version'] == 'v' + VERSION and 'db_bytes' in a
    admin.post('/media', data={'file': (png_bytes(), 'a.png')}, content_type='multipart/form-data')
    b = admin.post('/backup').get_json()
    assert b['backup']['name'].startswith('backup-')
    r = admin.get(b['url'].replace('/admin/api', ''))
    assert r.status_code == 200 and r.data[:2] == b'PK'
    import zipfile, io
    names = zipfile.ZipFile(io.BytesIO(r.data)).namelist()
    assert 'blog.sqlite3' in names and any(n.startswith('media/') for n in names)
    assert admin.get('/backup/..%2Fsecret.key').status_code == 404


def test_home_title_styles(admin, client):
    cfg = admin.get('/home').get_json()['draft']
    assert cfg['title'] == {
        'style': 'sticker', 'fill': '', 'rim': '', 'rim_w': 'm',
        'kana': True, 'kana_fill': '', 'kana_rim': '',
        'glow': 'm', 'hover_color': '', 'cap': 'pink',
    }
    html = client.get('/').get_data(as_text=True)
    assert 'nt-rim ng-m nr-m' in html and 'nt-mono' not in html and 'nt-custom' not in html

    cfg['title'] = {
        'style': 'solid', 'fill': '#4A6580', 'rim': '#FFFFFF', 'rim_w': 'l',
        'kana': False, 'kana_fill': '#D896AB', 'kana_rim': '#FFFFFF',
        'glow': 's', 'hover_color': '#8CC2EE', 'cap': 'tint',
    }
    d = admin.put('/home', json={'config': cfg}).get_json()['draft']
    assert d['title']['style'] == 'solid' and d['title']['fill'] == '#4A6580' and d['title']['kana'] is False
    admin.post('/home/publish')
    html = client.get('/').get_data(as_text=True)
    assert 'nt-solid ng-s nr-l nt-mono nt-custom' in html
    assert '--nt-fill:#4A6580' in html and '--nt-hv:#8CC2EE' in html
    assert 'cap--tint' in html and '--nt-cap:#4A6580' in html

    # invalid inputs fall back to defaults cleanly; error pages keep their own sticker digits
    cfg['title'] = {'style': 'neon', 'fill': 'red', 'rim': '123', 'rim_w': 'xl', 'kana': 1, 'glow': 'max', 'cap': 'bad'}
    d2 = admin.put('/home', json={'config': cfg}).get_json()['draft']['title']
    assert (d2['style'], d2['fill'], d2['rim'], d2['rim_w'], d2['kana'], d2['glow'], d2['cap']) == ('sticker', '', '', 'm', True, 'm', 'pink')
    lost_html = client.get('/nope').get_data(as_text=True)
    assert 'lost__code' in lost_html and 'nt-solid' not in lost_html


def test_cursor_settings(admin, client):
    import json
    import re
    p = admin.get('/pages').get_json()
    assert p['theme']['fx'] == {'hearts': True, 'petals': False, 'boot': False, 'cursor': True}
    cur = p['theme']['cursor']
    assert cur['ring_style'] == 'disc' and cur['dot_shape'] == 'circle' and cur['trail_style'] == 'ribbon'
    assert cur['color_ring'] == '#F9DAE2' and cur['color_accent'] == '#D6AEA8' and cur['color_dot'] == '#FFF7F9'

    p['theme']['cursor'] = {
        'ring_on': True, 'ring_style': 'ring', 'ring_size': 'l', 'ring_alpha': 's', 'ring_width': 'l',
        'stretch': False, 'feel': 'snappy',
        'dot_on': True, 'dot_shape': 'star', 'dot_size': 'l', 'dot_glow': False,
        'trail_on': True, 'trail_style': 'dots', 'trail_len': 'l',
        'ripple': False, 'sparks': 'on', 'morph': False,
        'color_ring': '#d9ecfa', 'color_accent': '#8cc2ee', 'color_dot': '#f6fafe', 'color_trail': '#c1dff6',
    }
    saved = admin.put('/pages', json=p).get_json()
    sc = saved['theme']['cursor']
    assert (sc['ring_style'], sc['feel'], sc['dot_shape'], sc['trail_style'], sc['sparks']) == ('ring', 'snappy', 'star', 'dots', 'on')
    assert (sc['color_ring'], sc['color_accent'], sc['color_dot'], sc['color_trail']) == ('#D9ECFA', '#8CC2EE', '#F6FAFE', '#C1DFF6')
    assert saved['theme']['fx'] == {'hearts': True, 'petals': False, 'boot': False, 'cursor': True}

    html = client.get('/blog').get_data(as_text=True)
    site_cfg = json.loads(re.search(r'id="site-cfg"[^>]*>(.*?)</script>', html, re.S).group(1))
    assert site_cfg['cursor']['ring_style'] == 'ring' and site_cfg['cursor']['dot_shape'] == 'star'

    # omitting cursor preserves existing settings; turning off both ring and dot keeps dot on; bad values fall back
    p2 = admin.get('/pages').get_json()
    del p2['theme']['cursor']
    assert admin.put('/pages', json=p2).get_json()['theme']['cursor']['ring_style'] == 'ring'

    p2['theme']['cursor'] = {'ring_on': False, 'dot_on': False, 'ring_style': 'invalid', 'color_ring': 'nothex'}
    fb = admin.put('/pages', json=p2).get_json()['theme']['cursor']
    assert fb['ring_on'] is False and fb['dot_on'] is True
    assert fb['ring_style'] == 'disc' and fb['color_ring'] == '#F9DAE2'


def test_dashboard_api(admin):
    d0 = admin.get('/dashboard').get_json()
    assert d0['posts']['counts']['all'] == 0 and d0['posts']['total_words'] == 0
    assert d0['home_dirty'] is False and 'theme' in d0 and 'seo' in d0

    pid = new(admin)
    admin.post(f'/posts/{pid}/publish')
    h = admin.get('/home').get_json()
    h['draft']['tagline'] = 'updated tagline'
    admin.put('/home', json={'config': h['draft']})

    d1 = admin.get('/dashboard').get_json()
    assert d1['posts']['counts']['published'] == 1
    assert d1['posts']['total_words'] > 0
    assert len(d1['posts']['recent']) == 1 and d1['posts']['recent'][0]['id'] == pid
    assert d1['home_dirty'] is True and d1['seo']['total'] == 1


def test_about_update_check(admin, monkeypatch):
    import json
    from app import updates

    a0 = admin.get('/about').get_json()
    assert a0['repo'] == 'saubaka/bakablog' and a0['update'] is None
    assert a0['changelog'] and a0['changelog'][0]['version'] == 'v' + a0['version']

    def fake_releases_new(url, headers=None, timeout=6.0):
        if 'releases' in url:
            return 200, json.dumps([
                {'tag_name': 'v0.9.9', 'published_at': '2026-12-05T00:00:00Z', 'body': '- 新增功能 A\n- 优化细节 B',
                 'html_url': 'https://github.com/saubaka/bakablog/releases/tag/v0.9.9', 'draft': False, 'prerelease': False},
                {'tag_name': 'v' + a0['version'], 'published_at': '2026-12-01T00:00:00Z', 'body': '- 当前版',
                 'html_url': 'https://github.com/saubaka/bakablog/releases/tag/v' + a0['version'], 'draft': False, 'prerelease': False},
            ])
        return 404, ''

    monkeypatch.setattr(updates, '_fetch', fake_releases_new)
    r1 = admin.post('/about/check-update').get_json()
    assert r1['ok'] is True and r1['has_update'] is True and r1['latest'] == '0.9.9'
    assert len(r1['pending']) == 1 and r1['pending'][0]['items'] == ['新增功能 A', '优化细节 B']
    assert admin.get('/about').get_json()['update']['latest'] == '0.9.9'

    def fake_changelog_fallback(url, headers=None, timeout=6.0):
        if 'releases' in url:
            return 404, ''
        if 'CHANGELOG.md' in url:
            return 200, f"# 更新日志\n\n## v{a0['version']} · 2026.12.01\n- 当前版本\n"
        return 404, ''

    monkeypatch.setattr(updates, '_fetch', fake_changelog_fallback)
    r2 = admin.post('/about/check-update').get_json()
    assert r2['ok'] is True and r2['status'] == 'latest' and r2['has_update'] is False and r2['source'] == 'changelog'

    def fake_error(url, headers=None, timeout=6.0):
        raise OSError('network down')

    monkeypatch.setattr(updates, '_fetch', fake_error)
    r3 = admin.post('/about/check-update').get_json()
    assert r3['ok'] is False and r3['status'] == 'error' and 'GitHub' in r3['error']


def test_boot_settings_and_render(admin, client):
    pg = admin.get('/pages').get_json()
    pg['theme']['primary'] = '#7a9ee6'
    pg['theme']['fx']['boot'] = True
    pg['theme']['boot'] = {
        'text': 'HELLO', 'style': 'shimmer', 'anim': 'wave', 'exit': 'lift',
        'speed': 's', 'bar_h': 'l', 'glow': True,
        'color': '#123456', 'color2': '#654321', 'bg': '#ffffff',
    }
    saved = admin.put('/pages', json=pg).get_json()['theme']
    assert saved['primary'] == '#7A9EE6'
    assert saved['boot']['style'] == 'shimmer' and saved['boot']['color'] == '#123456'

    html = client.get('/').get_data(as_text=True)
    assert '--brand: #7A9EE6' in html
    assert 'class="boot"' in html
    assert 'data-bs="shimmer"' in html and 'data-ba="wave"' in html and 'data-be="lift"' in html and 'data-sp="s"' in html and 'data-bh="l"' in html
    assert '--bc1:#123456' in html and '--bc2:#654321' in html and '--bbg:#FFFFFF' in html

    adm_html = client.get('/admin/').get_data(as_text=True)
    assert '--brand: #7A9EE6' in adm_html

    # omitting boot preserves existing boot settings; invalid values fall back cleanly
    pg2 = admin.get('/pages').get_json()
    del pg2['theme']['boot']
    assert admin.put('/pages', json=pg2).get_json()['theme']['boot']['style'] == 'shimmer'

    pg2['theme']['boot'] = {'style': 'bad', 'anim': 'bad', 'exit': 'bad', 'color': 'nope'}
    fb = admin.put('/pages', json=pg2).get_json()['theme']['boot']
    assert fb['style'] == 'gradient' and fb['anim'] == 'hop' and fb['exit'] == 'fade' and fb['color'] == ''


def test_no_glow_background(app, admin, client):
    # nothing drifts behind the pages, and the glow background of the home page is gone: one saved with it shows plain
    for url in ('/', '/blog', '/admin/login'):
        html = client.get(url).get_data(as_text=True)
        assert '<div class="orbs" aria-hidden="true"></div>' in html and 'class="blob' not in html
    d = admin.get('/home').get_json()['draft']
    d['bg'] = 'glow'
    assert admin.put('/home', json={'config': d}).get_json()['draft']['bg'] == 'plain'
    with app.app_context():
        from app import settings
        settings.put('home', {**settings.get('home'), 'bg': 'glow'})
        assert settings.get('home')['bg'] == 'plain'
    html = client.get('/').get_data(as_text=True)
    assert 'hero--plain' in html and 'blob' not in html and 'class="glow"' not in html


def test_new_site_starts_with_big_cover_and_default_sky(admin, client):
    """A site someone else has just deployed: the big cover with the sky that ships with it, no danmaku."""
    html = client.get('/').get_data(as_text=True)
    assert 'hero--cover' in html and '/static/img/cover.jpg?v=' in html and '/static/img/cover-1200.jpg?v=' in html
    assert 'class="dm"' not in html and 'dm-tog' not in html
    for f in ('cover.jpg', 'cover-1200.jpg'):
        r = client.get('/static/img/' + f)
        assert r.status_code == 200 and r.mimetype == 'image/jpeg'
    home = admin.get('/home').get_json()
    assert home['draft']['bg'] == 'cover' and home['draft']['bg_media'] is None and home['draft']['cover']['danmaku'] is False
    assert '/static/img/cover-1200.jpg?v=' in client.get('/admin/').get_data(as_text=True)


def test_home_builtin_covers(admin, client):
    """The cover pictures that come with the site: picked by key, a media library picture before them, the sky by default."""
    from app import covers
    cfg = admin.get('/home').get_json()['draft']
    assert cfg['bg'] == 'cover' and cfg['bg_art'] == ''
    cover_img = lambda html: html.split('class="cover__px')[1].split('</div>')[0]
    assert 'img/cover.jpg' in cover_img(client.get('/').get_data(as_text=True))
    # every one is there in all three sizes, and the editor gets the list
    for k in covers.KEYS:
        for suf in ('', '-1200', '-480'):
            assert client.get(f'/static/img/covers/{k}{suf}.jpg').status_code == 200, (k, suf)
    shell = client.get('/admin/').get_data(as_text=True)
    assert 'data-arts=' in shell and 'covers/windchime-480.jpg' in shell

    cfg['bg_art'] = 'seaside'
    cfg['cover']['crop'] = {'x': .3, 'y': .2, 'w': .4, 'h': .5}
    assert admin.put('/home', json={'config': cfg}).get_json()['draft']['bg_art'] == 'seaside'
    admin.post('/home/publish')
    img = cover_img(client.get('/').get_data(as_text=True))
    assert 'covers/seaside.jpg' in img and 'width="2400" height="1600"' in img and 'img/cover.jpg' not in img
    assert '--a:1.5;--cw:0.4;--chh:0.5' in img
    cfg['cover']['crop'] = None
    admin.put('/home', json={'config': cfg})
    admin.post('/home/publish')
    img = cover_img(client.get('/').get_data(as_text=True))
    assert 'covers/seaside-1200.jpg' in img and '1200w' in img and '2400w' in img

    # a picture from the media library comes first
    m = admin.post('/media', data={'file': (png_bytes(1600, 900), 'c.png')}, content_type='multipart/form-data').get_json()
    cfg['bg_media'] = m['id']
    admin.put('/home', json={'config': cfg})
    admin.post('/home/publish')
    img = cover_img(client.get('/').get_data(as_text=True))
    assert m['url'] in img and 'covers/' not in img
    # anything else is not a built-in cover
    cfg.update(bg_media=None, bg_art='../cover')
    assert admin.put('/home', json={'config': cfg}).get_json()['draft']['bg_art'] == ''
