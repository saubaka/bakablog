import json
import re
import sqlite3
from pathlib import Path

from app import create_app, db
from app.render import clean_crop, normalize, render
from .conftest import png_bytes


def up(admin, w=800, h=500, name='a.png', color=(77, 168, 240)):
    r = admin.post('/media', data={'file': (png_bytes(w, h, color), name)}, content_type='multipart/form-data')
    assert r.status_code == 201
    return r.get_json()


def post_with(admin, blocks, **extra):
    pid = admin.post('/posts', json={'title': '图'}).get_json()['id']
    admin.put(f'/posts/{pid}', json={'blocks': blocks, **extra})
    admin.post(f'/posts/{pid}/publish')
    return pid


def media_dir(app):
    return Path(app.config['MEDIA_DIR'])


def test_upload_keeps_the_file_name(admin):
    m = up(admin, name='我的 照片.png')
    assert m['name'] == '我的 照片.png' and m['url'].endswith('.webp') and m['created']


def test_library_counts_filter_and_search(admin):
    a, b = up(admin, name='sky.png'), up(admin, name='sea.png')
    post_with(admin, [{'type': 'img', 'media': a['id']}])
    lib = admin.get('/media/library').get_json()
    assert lib['counts'] == {'all': 2, 'used': 1, 'unused': 1} and lib['total'] == 2 and lib['bytes'] > 0
    assert [x['id'] for x in lib['items']] == [b['id'], a['id']]
    used = admin.get('/media/library?filter=used').get_json()['items']
    assert [(x['id'], x['used']) for x in used] == [(a['id'], 1)]
    assert [x['id'] for x in admin.get('/media/library?filter=unused').get_json()['items']] == [b['id']]
    assert [x['id'] for x in admin.get('/media/library?q=SEA').get_json()['items']] == [b['id']]
    page = admin.get('/media/library?offset=1&limit=1').get_json()
    assert len(page['items']) == 1 and page['total'] == 2


def test_usage_covers_every_place(admin):
    body, cover, og, bg, site = (up(admin) for _ in range(5))
    pid = post_with(admin, [{'type': 'gallery', 'media': [body['id']]}], cover_id=cover['id'], og_id=og['id'])
    draft = admin.get('/home').get_json()['draft']
    draft['bg_media'] = bg['id']
    admin.put('/home', json={'config': draft})
    admin.put('/seo', json={'og_id': site['id']})
    where = {k: admin.get(f'/media/{m["id"]}').get_json()['usage'] for k, m in
             {'body': body, 'cover': cover, 'og': og, 'bg': bg, 'site': site}.items()}
    assert where['body'][0]['where'] == '正文' and where['body'][0]['id'] == pid
    assert where['cover'][0]['where'] == '封面' and where['og'][0]['where'] == '分享图'
    assert where['bg'] == [{'kind': 'home', 'where': '首页草稿背景'}]
    assert where['site'] == [{'kind': 'seo', 'where': '默认分享图'}]


def test_delete_unused_removes_files(admin, app):
    m = up(admin, 2000, 1200)
    files = list(media_dir(app).rglob('*.webp'))
    assert len(files) == 2
    assert admin.delete(f'/media/{m["id"]}').status_code == 200
    assert admin.get(f'/media/{m["id"]}').status_code == 404
    assert list(media_dir(app).rglob('*.webp')) == []


def test_delete_in_use_needs_force_and_clears_every_reference(admin, client):
    m = up(admin)
    pid = post_with(admin, [{'type': 'p', 'html': '前'}, {'type': 'img', 'media': m['id'], 'caption': '图注'},
                            {'type': 'gallery', 'media': [m['id']]}], cover_id=m['id'])
    home = admin.get('/home').get_json()['draft']
    home['bg_media'] = m['id']
    admin.put('/home', json={'config': home})
    admin.post('/home/publish')
    admin.put('/seo', json={'og_id': m['id']})
    slug = admin.get(f'/posts/{pid}').get_json()['post']['slug']
    assert m['url'] in client.get(f'/post/{slug}').get_data(as_text=True)
    r = admin.delete(f'/media/{m["id"]}')
    assert r.status_code == 409 and sorted(u['where'] for u in r.get_json()['usage']) == sorted(['正文', '封面', '首页背景', '默认分享图'])
    assert admin.delete(f'/media/{m["id"]}?force=1').status_code == 200
    post = admin.get(f'/posts/{pid}').get_json()['post']
    assert post['cover'] is None
    assert post['blocks'][1]['media'] is None and post['blocks'][2]['media'] == []
    assert m['url'] not in client.get(f'/post/{slug}').get_data(as_text=True)
    assert admin.get('/home').get_json()['draft']['bg_media'] is None
    assert admin.get('/seo').get_json()['seo']['og_id'] is None


def test_bulk_delete_skips_images_in_use(admin):
    a, b = up(admin), up(admin)
    post_with(admin, [{'type': 'img', 'media': a['id']}])
    r = admin.post('/media/bulk', json={'action': 'delete', 'ids': [a['id'], b['id']]}).get_json()
    assert r == {'done': 1, 'skipped': 1}
    assert admin.post('/media/bulk', json={'action': 'delete', 'ids': [a['id']], 'force': True}).get_json() == {'done': 1, 'skipped': 0}
    assert admin.post('/media/bulk', json={'action': 'nope', 'ids': [1]}).status_code == 400


def test_alt_change_renders_posts_again(admin, client):
    m = up(admin)
    pid = post_with(admin, [{'type': 'img', 'media': m['id']}])
    r = admin.put(f'/media/{m["id"]}', json={'alt': '一只猫', 'name': 'cat.png'}).get_json()
    assert r['alt'] == '一只猫' and r['name'] == 'cat.png'
    slug = admin.get(f'/posts/{pid}').get_json()['post']['slug']
    assert 'alt="一只猫"' in client.get(f'/post/{slug}').get_data(as_text=True)


def test_replace_keeps_the_id_and_updates_posts(admin, client, app):
    m = up(admin, 800, 500)
    pid = post_with(admin, [{'type': 'img', 'media': m['id']}])
    old = media_dir(app) / m['url'].removeprefix('/media/')
    r = admin.post(f'/media/{m["id"]}/replace', data={'file': (png_bytes(900, 1200), 'b.png')}, content_type='multipart/form-data')
    n = r.get_json()
    assert r.status_code == 200 and n['id'] == m['id'] and (n['w'], n['h']) == (900, 1200) and n['url'] != m['url']
    assert not old.exists()
    slug = admin.get(f'/posts/{pid}').get_json()['post']['slug']
    html = client.get(f'/post/{slug}').get_data(as_text=True)
    assert n['url'] in html and m['url'] not in html
    bad = admin.post(f'/media/{m["id"]}/replace', data={'file': (__import__('io').BytesIO(b'nope'), 'x.png')}, content_type='multipart/form-data')
    assert bad.status_code == 400


def test_crop_makes_a_cut_copy_once_and_delete_cleans_it(admin, client, app):
    m = up(admin, 2000, 1000)
    crop = {'x': .25, 'y': 0, 'w': .5, 'h': 1}
    pid = post_with(admin, [{'type': 'img', 'media': m['id'], 'crop': crop, 'size': 60, 'align': 'left', 'wrap': True, 'alt': '左边'}])
    slug = admin.get(f'/posts/{pid}').get_json()['post']['slug']
    html = client.get(f'/post/{slug}').get_data(as_text=True)
    src = re.search(r'<img src="(/media/[^"]+_c[0-9a-f]{10}\.webp)"', html).group(1)
    assert 'width="1000" height="1000"' in html
    assert 'class="fig fig--left fig--wrap" style="--w:60%"' in html and 'alt="左边"' in html
    from PIL import Image
    with Image.open(media_dir(app) / src.removeprefix('/media/')) as im:
        assert im.size == (1000, 1000)
    cuts = list(media_dir(app).rglob('*_c*.webp'))
    admin.put(f'/posts/{pid}', json={'title': '再存一次'})
    assert list(media_dir(app).rglob('*_c*.webp')) == cuts
    admin.delete(f'/media/{m["id"]}?force=1')
    assert list(media_dir(app).rglob('*.webp')) == []


def test_image_block_fields_are_cleaned():
    n = normalize([{'type': 'img', 'media': 3, 'size': 63, 'align': 'right', 'wrap': True, 'alt': '<b>x</b>'},
                   {'type': 'img', 'media': 3, 'size': 90, 'align': 'left', 'wrap': True},
                   {'type': 'img', 'media': 3, 'size': 5, 'align': 'middle', 'wide': True},
                   {'type': 'img', 'media': True, 'size': 'big', 'wide': True},
                   {'type': 'gallery', 'media': [1, 'x', 2], 'cols': 7},
                   {'type': 'callout', 'html': 'hi', 'style': 'loud'},
                   {'type': 'table', 'rows': [['a']], 'head': False}])
    assert (n[0]['size'], n[0]['align'], n[0]['wrap'], n[0]['alt']) == (65, 'right', True, 'x')
    assert n[1]['wrap'] is False
    assert (n[2]['size'], n[2]['align'], n[2]['wide']) == (20, 'center', False)
    assert n[3]['media'] is None and n[3]['size'] == 100 and n[3]['wide'] is True
    assert n[4]['media'] == [1, 2] and n[4]['cols'] == 3
    assert n[5]['style'] == 'tip' and n[6]['head'] is False


def test_crop_values_are_clamped():
    assert clean_crop(None) is None and clean_crop({'x': 'a'}) is None
    assert clean_crop({'x': 0, 'y': 0, 'w': 1, 'h': 1}) is None
    assert clean_crop({'x': -1, 'y': .9, 'w': 3, 'h': .5}) == {'x': 0.0, 'y': 0.9, 'w': 1.0, 'h': 0.1}
    assert clean_crop({'x': float('nan'), 'y': 0, 'w': 1, 'h': 1}) is None


def test_render_layout_classes():
    m = {'url': '/media/a.webp', 'thumb_url': None, 'w': 100, 'h': 50, 'alt': ''}
    out = render([{'type': 'img', 'media': 1, 'wide': True}, {'type': 'img', 'media': 1, 'size': 40, 'align': 'right'},
                  {'type': 'gallery', 'media': [1, 1], 'cols': 2}, {'type': 'callout', 'html': '注意', 'style': 'warn'},
                  {'type': 'table', 'rows': [['a', 'b'], ['c', 'd']], 'head': False}], lambda i: m)
    html = str(out['html'])
    assert 'class="fig fig--wide"' in html and 'class="fig fig--right" style="--w:40%"' in html
    assert 'class="gal gal--2"' in html and 'class="callout callout--warn"' in html
    assert '<table><tbody><tr><td>a</td>' in html and '<thead>' not in html


def test_home_cover_settings_and_danmaku(admin, client):
    cfg = admin.get('/home').get_json()['draft']
    m = up(admin, 2400, 1100)
    cfg.update(bg='cover', bg_media=m['id'], cover={'height': 'l', 'shade': 'mid', 'motion': False, 'wave': False, 'danmaku': True,
                                                    'titles': False, 'words': ['你好', '你好', ' ', 'x' * 40] + [f'w{i}' for i in range(40)]})
    for b in cfg['blocks']:
        if b['type'] == 'pin':
            b.update(style='weird', en='FEATURED')  # an old client may still send the English word; it is dropped
        if b['type'] == 'latest':
            b.update(style='cards', en='')
    saved = admin.put('/home', json={'config': cfg}).get_json()['draft']
    c = saved['cover']
    assert (c['height'], c['shade'], c['motion'], c['wave'], c['danmaku'], c['titles']) == ('l', 'mid', False, False, True, False)
    assert c['words'][0] == '你好' and len(c['words']) == 30 and len(c['words'][1]) == 24
    pin = next(b for b in saved['blocks'] if b['type'] == 'pin')
    assert pin['style'] == 'pickup' and 'en' not in pin
    admin.post('/home/publish')
    html = client.get('/').get_data(as_text=True)
    assert 'hero--cover' in html and 'cover--l' in html and 'shade--mid' in html and 'class="cvwave"' not in html
    words = json.loads(re.search(r"data-dm='([^']*)'", html).group(1))
    assert m['url'] in html and 'class="dm-tog"' in html and words[0] == '你好' and not any(w.startswith('《') for w in words)
    cfg['cover']['titles'] = True
    admin.put('/home', json={'config': cfg})
    admin.post('/home/publish')
    pid = post_with(admin, [{'type': 'p', 'html': 'x'}])
    admin.put(f'/posts/{pid}', json={'title': '弹幕里的标题'})
    words = json.loads(re.search(r"data-dm='([^']*)'", client.get('/').get_data(as_text=True)).group(1))
    assert '《弹幕里的标题》' in words


def test_home_cards_mark_fresh_posts(admin, client):
    post_with(admin, [{'type': 'p', 'html': 'x'}])
    html = client.get('/').get_data(as_text=True)
    assert 'class="nc-card"' in html and 'class="nc__new"' in html and 'sec__head--ic' in html
    assert 'NEW ARRIVAL' not in html and 'PICK UP' not in html and 'sec__en' not in html and 'sticker' not in html


def test_pages_effects(admin, client):
    p = admin.get('/pages').get_json()
    assert p['theme']['fx'] == {'hearts': True, 'petals': False, 'boot': False, 'cursor': True}
    assert 'js/cursor.js' in client.get('/blog').get_data(as_text=True)
    p['theme']['fx'] = {'hearts': False, 'petals': True, 'boot': True, 'cursor': False}
    assert admin.put('/pages', json=p).get_json()['theme']['fx'] == {'hearts': False, 'petals': True, 'boot': True, 'cursor': False}
    html = client.get('/blog').get_data(as_text=True)
    assert 'data-fx="petals boot"' in html and 'class="boot"' in html and 'js/cursor.js' not in html
    p['theme']['fx'] = {'hearts': True}
    assert admin.put('/pages', json=p).get_json()['theme']['fx']['cursor'] is True
    assert 'data-fx="hearts cursor"' in client.get('/blog').get_data(as_text=True)


def test_pages_scroll_effect(admin, client):
    p = admin.get('/pages').get_json()
    assert p['theme']['scroll'] == {'mode': 'both', 'style': 'rise', 'amp': 'm'}
    assert 'data-sfx="both" data-sfx-style="rise" data-sfx-amp="m"' in client.get('/').get_data(as_text=True)
    p['theme']['scroll'] = {'mode': 'enter', 'style': 'zoom', 'amp': 'l'}
    assert admin.put('/pages', json=p).get_json()['theme']['scroll'] == {'mode': 'enter', 'style': 'zoom', 'amp': 'l'}
    assert 'data-sfx="enter" data-sfx-style="zoom" data-sfx-amp="l"' in client.get('/blog').get_data(as_text=True)
    p['theme']['scroll'] = {'mode': 'spin', 'style': 1, 'amp': None}
    assert admin.put('/pages', json=p).get_json()['theme']['scroll'] == {'mode': 'both', 'style': 'rise', 'amp': 'm'}
    del p['theme']['scroll']
    p['theme']['scroll'] = {'mode': 'off', 'style': 'fade', 'amp': 's'}
    admin.put('/pages', json=p)
    q = admin.get('/pages').get_json()
    del q['theme']['scroll']
    assert admin.put('/pages', json=q).get_json()['theme']['scroll'] == {'mode': 'off', 'style': 'fade', 'amp': 's'}


def test_blog_shows_the_grid_by_default(admin, client):
    p = admin.get('/pages').get_json()
    assert p['blog']['view'] == 'grid'
    html = client.get('/blog').get_data(as_text=True)
    assert 'class="list grid" id="list"' in html
    assert 'aria-pressed="true" data-layout="grid"' in html and 'aria-pressed="false" data-layout="list"' in html
    # the list stays a choice in the admin, and a value that is neither keeps what was saved
    p['blog']['view'] = 'list'
    assert admin.put('/pages', json=p).get_json()['blog']['view'] == 'list'
    assert 'class="list" id="list"' in client.get('/blog').get_data(as_text=True)
    p['blog']['view'] = 'tiles'
    assert admin.put('/pages', json=p).get_json()['blog']['view'] == 'list'


def test_top_veil_settings(admin, client):
    p = admin.get('/pages').get_json()
    assert p['theme']['veil'] == {'on': True, 'h': 'm', 'blur': 'm', 'tint': 'm'}
    assert 'data-veil="on" data-veil-h="m" data-veil-b="m" data-veil-t="m"' in client.get('/blog').get_data(as_text=True)
    p['theme']['veil'] = {'on': False, 'h': 's', 'blur': '0', 'tint': 'l'}
    assert admin.put('/pages', json=p).get_json()['theme']['veil'] == {'on': False, 'h': 's', 'blur': '0', 'tint': 'l'}
    assert 'data-veil="off" data-veil-h="s" data-veil-b="0" data-veil-t="l"' in client.get('/').get_data(as_text=True)
    p['theme']['veil'] = {'on': 1, 'h': 'xl', 'blur': 9, 'tint': None}
    assert admin.put('/pages', json=p).get_json()['theme']['veil'] == {'on': True, 'h': 'm', 'blur': 'm', 'tint': 'm'}
    # a save without it keeps what was there
    p['theme']['veil'] = {'on': True, 'h': 'l', 'blur': 's', 'tint': 's'}
    admin.put('/pages', json=p)
    q = admin.get('/pages').get_json()
    del q['theme']['veil']
    assert admin.put('/pages', json=q).get_json()['theme']['veil'] == {'on': True, 'h': 'l', 'blur': 's', 'tint': 's'}


def test_old_database_gets_the_name_column(tmp_path, monkeypatch):
    path = tmp_path / 'blog.db'
    con = sqlite3.connect(path)
    con.executescript("CREATE TABLE media (id INTEGER PRIMARY KEY, file TEXT NOT NULL, thumb TEXT, w INTEGER, h INTEGER, bytes INTEGER, "
                      "alt TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL); CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);"
                      "INSERT INTO meta VALUES ('schema', '1'); INSERT INTO media(file, w, h, bytes, created_at) VALUES ('2026/01/a.webp', 1, 1, 1, '2026-01-01T00:00:00');")
    con.commit()
    con.close()
    monkeypatch.setenv('BLOG_DATA', str(tmp_path))
    app = create_app({'TESTING': True, 'SECRET_KEY': 'x' * 32})
    con = db.connect(app.config['DATABASE'])
    cols = {r[1] for r in con.execute('PRAGMA table_info(media)')}
    assert 'name' in cols and con.execute("SELECT value FROM meta WHERE key = 'schema'").fetchone()[0] == '3'
    con.close()


def test_old_theme_colour_moves_to_the_new_palette(tmp_path, monkeypatch):
    monkeypatch.setenv('BLOG_DATA', str(tmp_path))
    app = create_app({'TESTING': True, 'SECRET_KEY': 'x' * 32})
    con = db.connect(app.config['DATABASE'])
    con.execute("INSERT INTO settings(key, value) VALUES ('pages', ?)", (json.dumps({'theme': {'primary': '#4da8f0', 'mode': 'auto'}}),))
    con.commit()
    db.migrate(con)
    pages = json.loads(con.execute("SELECT value FROM settings WHERE key = 'pages'").fetchone()[0])
    assert pages['theme'] == {'primary': '#8CC2EE', 'mode': 'auto'}
    con.execute("UPDATE settings SET value = ? WHERE key = 'pages'", (json.dumps({'theme': {'primary': '#9DB7D3'}}),))
    db.migrate(con)
    assert json.loads(con.execute("SELECT value FROM settings WHERE key = 'pages'").fetchone()[0])['theme']['primary'] == '#9DB7D3'
    con.close()
