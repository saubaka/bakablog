import json

from app import create_app
from app.render import normalize, render


def test_new_site_starts_with_the_sample_post(tmp_path, monkeypatch):
    monkeypatch.setenv('BLOG_DATA', str(tmp_path))
    app = create_app({'TESTING': True, 'SETUP_TOKEN': 'test-token', 'SECRET_KEY': 'x' * 32})
    c = app.test_client()
    with app.app_context():
        from app import db
        con = db.get()
        rows = con.execute('SELECT slug, title, status, pinned, blocks FROM posts').fetchall()
        assert len(rows) == 1
        slug, title, status, pinned, blocks = rows[0]
        assert (title, status, pinned) == ('*测试文章', 'published', 1)
        assert con.execute('SELECT COUNT(*) FROM media').fetchone()[0] == 0  # nothing copied into the library
        kinds = {b['type'] for b in json.loads(blocks)}
        assert {'img', 'gallery', 'table', 'code', 'todo', 'callout', 'fold', 'video', 'divider'} <= kinds
    r = c.get(f'/post/{slug}')
    page = r.get_data(as_text=True)
    assert r.status_code == 200
    assert 'src="https://blog.saubaka.com/media/2026/12/' in page and 'referrerpolicy="no-referrer"' in page
    assert 'class="art pic crop-view"' in page  # a crop of a linked picture is framed
    assert "img-src 'self' data: blob: https:" in r.headers['Content-Security-Policy']
    assert '*测试文章' in c.get('/blog').get_data(as_text=True)
    # opening the same data again does not add it twice
    app2 = create_app({'TESTING': True, 'SETUP_TOKEN': 'test-token', 'SECRET_KEY': 'x' * 32})
    with app2.app_context():
        from app import db
        assert db.get().execute('SELECT COUNT(*) FROM posts').fetchone()[0] == 1
    # the sample data still goes in on top of it
    out = app2.test_cli_runner().invoke(args=['seed'])
    assert out.exit_code == 0, out.output
    with app2.app_context():
        from app import db
        assert db.get().execute('SELECT COUNT(*) FROM posts').fetchone()[0] == 17


def test_linked_pictures_are_checked():
    blocks = normalize([
        {'type': 'img', 'src': 'https://pics.example.com/a.webp', 'w': 800, 'h': 600, 'caption': 'a'},
        {'type': 'img', 'src': '/media/2026/12/b.webp'},
        {'type': 'img', 'src': 'javascript:alert(1)'},
        {'type': 'img', 'src': 'http://pics.example.com/c.jpg'},
        {'type': 'img', 'src': '//pics.example.com/d.jpg'},
        {'type': 'img', 'src': 'https://pics.example.com/e.jpg" onerror="x'},
        {'type': 'img', 'media': 3, 'src': 'https://pics.example.com/f.jpg'},
        {'type': 'gallery', 'media': [1, {'src': 'https://pics.example.com/g.jpg', 'w': '640', 'h': 'x'}, {'src': 'data:image/png;base64,AAAA'}, 'h.jpg']},
    ])
    assert blocks[0]['src'] == 'https://pics.example.com/a.webp' and (blocks[0]['w'], blocks[0]['h']) == (800, 600)
    assert blocks[1]['src'] == '/media/2026/12/b.webp' and (blocks[1]['w'], blocks[1]['h']) == (0, 0)
    assert all('src' not in b for b in blocks[2:6])
    assert blocks[6]['media'] == 3 and 'src' not in blocks[6]
    assert blocks[7]['media'] == [1, {'src': 'https://pics.example.com/g.jpg', 'w': 640, 'h': 0}]
    out = str(render(blocks, lambda i: {'url': f'/media/{i}.webp', 'w': 10, 'h': 10} if i == 1 else None)['html'])
    assert out.count('<figure') == 2
    assert '<img src="https://pics.example.com/a.webp" alt="a" width="800" height="600"' in out
    assert '<img src="/media/2026/12/b.webp" alt="" loading="lazy"' in out  # no size known: none given
    assert 'https://pics.example.com/g.jpg' in out and '/media/1.webp' in out
    assert 'javascript' not in out and 'onerror' not in out


def test_linked_picture_in_a_saved_post(admin):
    pid = admin.post('/posts', json={}).get_json()['id']
    r = admin.put(f'/posts/{pid}', json={'title': '外链', 'slug': 'linked', 'blocks': [
        {'type': 'img', 'src': 'https://pics.example.com/a.webp', 'w': 1000, 'h': 500, 'crop': {'x': .5, 'y': 0, 'w': .5, 'h': 1}},
        {'type': 'gallery', 'media': [{'src': 'https://pics.example.com/b.webp', 'w': 300, 'h': 300}], 'cols': 2}]})
    assert r.status_code == 200
    b = r.get_json()['post']['blocks']
    assert b[0]['src'] == 'https://pics.example.com/a.webp' and b[0]['crop'] == {'x': .5, 'y': 0.0, 'w': .5, 'h': 1.0}
    assert b[1]['media'] == [{'src': 'https://pics.example.com/b.webp', 'w': 300, 'h': 300}]
    assert admin.post(f'/posts/{pid}/publish').status_code == 200
    page = admin.client.get('/post/linked').get_data(as_text=True)
    assert 'style="aspect-ratio:1.0000"' in page and 'width:200.000%;left:-100.000%;top:-0.000%' in page
    assert 'https://pics.example.com/b.webp' in page


def test_webp_is_sent_as_webp(admin, client):
    from .test_media import up
    m = up(admin)
    assert m['url'].endswith('.webp')
    assert client.get(m['url']).headers['Content-Type'] == 'image/webp'
