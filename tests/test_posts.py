from .conftest import png_bytes


def new(admin, title='夏天最后一瓶汽水', slug='soda', when='2026-11-12T09:00'):
    p = admin.post('/posts', json={}).get_json()
    r = admin.put(f'/posts/{p["id"]}', json={'title': title, 'slug': slug, 'published_at': when,
                                             'blocks': [{'type': 'p', 'html': '冰箱里最后一瓶汽水'}, {'type': 'h2', 'text': '一节'}]})
    assert r.status_code == 200, r.get_json()
    return p['id']


def test_draft_is_hidden_until_published(admin, client):
    pid = new(admin)
    assert client.get('/post/soda').status_code == 404
    r = admin.post(f'/posts/{pid}/publish')
    assert r.get_json()['post']['status'] == 'published'
    page = client.get('/post/soda')
    assert page.status_code == 200 and '冰箱里最后一瓶汽水' in page.get_data(as_text=True)
    assert '夏天最后一瓶汽水' in client.get('/blog').get_data(as_text=True)


def test_publish_needs_a_title(admin):
    p = admin.post('/posts', json={}).get_json()
    r = admin.post(f'/posts/{p["id"]}/publish')
    assert r.status_code == 400 and '标题' in r.get_json()['error']


def test_scheduled_post_waits(admin, client):
    pid = new(admin, when='2099-01-01T00:00')
    assert admin.post(f'/posts/{pid}/publish').get_json()['post']['status'] == 'scheduled'
    assert client.get('/post/soda').status_code == 404
    assert '夏天最后一瓶汽水' not in client.get('/blog').get_data(as_text=True)
    admin.put(f'/posts/{pid}', json={'published_at': '2020-01-01T00:00'})
    assert client.get('/post/soda').status_code == 200


def test_take_down_gives_410_and_relist(admin, client):
    pid = new(admin)
    admin.post(f'/posts/{pid}/publish')
    r = admin.post('/posts/bulk', json={'ids': [pid], 'action': 'unlist'})
    assert r.get_json()['done'] == 1
    assert client.get('/post/soda').status_code == 410
    assert '/post/soda' not in client.get('/sitemap.xml').get_data(as_text=True)
    admin.post('/posts/bulk', json={'ids': [pid], 'action': 'publish'})
    assert client.get('/post/soda').status_code == 200


def test_trash_restore_and_purge(admin, client):
    pid = new(admin)
    admin.post(f'/posts/{pid}/publish')
    admin.post('/posts/bulk', json={'ids': [pid], 'action': 'delete'})
    lst = admin.get('/posts?status=trash').get_json()
    assert lst['counts']['trash'] == 1 and lst['items'][0]['id'] == pid
    assert admin.get('/posts').get_json()['counts']['all'] == 0
    assert client.get('/post/soda').status_code == 410
    admin.post('/posts/bulk', json={'ids': [pid], 'action': 'restore'})
    assert client.get('/post/soda').status_code == 200
    admin.post('/posts/bulk', json={'ids': [pid], 'action': 'delete'})
    admin.post('/posts/bulk', json={'ids': [pid], 'action': 'purge'})
    assert admin.get(f'/posts/{pid}').status_code == 404


def test_slug_change_leaves_a_redirect(admin, client):
    pid = new(admin)
    admin.post(f'/posts/{pid}/publish')
    r = admin.put(f'/posts/{pid}', json={'slug': 'last-soda'})
    assert r.get_json()['post']['slug'] == 'last-soda'
    old = client.get('/post/soda')
    assert old.status_code == 301 and old.headers['Location'].endswith('/post/last-soda')
    assert any(x['src'] == '/post/soda' for x in admin.get('/seo').get_json()['redirects'])


def test_slug_rules(admin):
    a = new(admin, slug='one')
    b = new(admin, slug='two')
    r = admin.put(f'/posts/{b}', json={'slug': 'one'})
    assert r.status_code == 400 and '占用' in r.get_json()['error']
    r = admin.put(f'/posts/{b}', json={'slug': '中文'})
    assert r.status_code == 400
    assert a != b


def test_revisions_and_restore(admin):
    pid = new(admin)
    admin.put(f'/posts/{pid}', json={'title': '第一版', 'revision': 'manual'})
    admin.put(f'/posts/{pid}', json={'title': '第二版', 'revision': 'manual'})
    revs = admin.get(f'/posts/{pid}').get_json()['revisions']
    kinds = [r['kind'] for r in revs]
    assert kinds.count('手动保存') == 2
    first = [r for r in revs if r['kind'] == '手动保存'][-1]
    snap = admin.get(f'/posts/{pid}/revisions/{first["id"]}').get_json()
    assert snap['title'] == '第一版'
    r = admin.post(f'/posts/{pid}/revisions/{first["id"]}/restore')
    assert r.get_json()['post']['title'] == '第一版'
    assert any(x['kind'] == '恢复前' for x in r.get_json()['revisions'])


def test_autosave_revisions_are_throttled(admin):
    pid = new(admin)
    for i in range(5):
        admin.put(f'/posts/{pid}', json={'title': f't{i}'})
    autos = [r for r in admin.get(f'/posts/{pid}').get_json()['revisions'] if r['kind'] == '自动保存']
    assert len(autos) == 1


def test_single_pin(admin, client):
    a, b = new(admin, slug='a'), new(admin, title='另一篇', slug='b')
    for x in (a, b):
        admin.post(f'/posts/{x}/publish')
    admin.put(f'/posts/{a}', json={'pinned': True})
    admin.put(f'/posts/{b}', json={'pinned': True})
    items = {p['id']: p['pinned'] for p in admin.get('/posts').get_json()['items']}
    assert items == {a: False, b: True}
    html = client.get('/').get_data(as_text=True)
    assert '另一篇' in html and 'class="pku"' in html and 'class="pku__tag"' in html and 'sticker' not in html and 'PICK UP' not in html


def test_upload_cover_and_image_block(admin, client):
    pid = new(admin)
    m = admin.post('/media', data={'file': (png_bytes(2000, 1200), 'a.png')}, content_type='multipart/form-data').get_json()
    assert m['url'].endswith('.webp') and m['w'] == 2000 and m['thumb_url']
    admin.put(f'/posts/{pid}', json={'cover_id': m['id'], 'cover_fx': 30, 'cover_fy': 70,
                                     'blocks': [{'type': 'img', 'media': m['id'], 'caption': '一张图'}]})
    admin.post(f'/posts/{pid}/publish')
    html = client.get('/post/soda').get_data(as_text=True)
    assert m['url'] in html and 'object-position: 30.0% 70.0%' in html and '<figcaption>一张图</figcaption>' in html
    assert client.get(m['url']).status_code == 200
    data = admin.get(f'/posts/{pid}').get_json()['post']
    assert data['media'][0]['id'] == m['id']


def test_upload_rejects_non_images(admin):
    r = admin.post('/media', data={'file': (__import__('io').BytesIO(b'<svg onload=alert(1)>'), 'x.svg')}, content_type='multipart/form-data')
    assert r.status_code == 400


def test_admin_list_counts_and_search(admin):
    a = new(admin, slug='a')
    new(admin, title='另一篇', slug='b')
    admin.post(f'/posts/{a}/publish')
    d = admin.get('/posts').get_json()
    assert d['counts']['all'] == 2 and d['counts']['published'] == 1 and d['counts']['draft'] == 1
    assert [p['title'] for p in admin.get('/posts?q=另').get_json()['items']] == ['另一篇']
    assert len(admin.get('/posts?status=draft').get_json()['items']) == 1
