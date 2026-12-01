"""Posts: drafts, publishing, scheduling, taking down, trash, revisions, public queries and search."""
import json
import re
import secrets

from . import db, media
from .render import excerpt_from, normalize, render
from .timeutil import full, now, parse, short, to_local_input, year

VISIBLE = "deleted_at IS NULL AND status IN ('published', 'scheduled') AND published_at <= ?"
LABEL = {'draft': '草稿', 'published': '已发布', 'scheduled': '定时', 'unlisted': '已下架', 'trash': '回收区'}
REV_KEEP = 50
AUTO_GAP = 600


class Invalid(ValueError):
    pass


def effective(row) -> str:
    if row['deleted_at']:
        return 'trash'
    if row['status'] == 'scheduled' and row['published_at'] and row['published_at'] <= now():
        return 'published'
    return row['status']


def slugify(text: str) -> str:
    s = re.sub(r'[^a-z0-9]+', '-', (text or '').lower()).strip('-')
    return s[:80]


def _slug_taken(slug: str, exclude: int | None) -> bool:
    row = db.get().execute('SELECT id FROM posts WHERE slug = ? AND id IS NOT ?', (slug, exclude)).fetchone()
    return row is not None


def create(title: str = '') -> int:
    con = db.get()
    t = now()
    cur = con.execute('INSERT INTO posts(slug, title, created_at, updated_at) VALUES (?, ?, ?, ?)',
                      (f'tmp-{secrets.token_hex(8)}', title.strip()[:200], t, t))
    pid = cur.lastrowid
    base = slugify(title) or f'post-{pid}'
    slug = base if not _slug_taken(base, pid) else f'{base}-{pid}'
    con.execute('UPDATE posts SET slug = ? WHERE id = ?', (slug, pid))
    con.commit()
    return pid


def row(pid: int):
    return db.get().execute('SELECT * FROM posts WHERE id = ?', (pid,)).fetchone()


def _cover(r):
    m = media.get(r['cover_id'])
    if m:
        m['fx'], m['fy'] = r['cover_fx'], r['cover_fy']
    return m


def admin_dict(r) -> dict:
    blocks = json.loads(r['blocks'] or '[]')
    return {
        'id': r['id'], 'slug': r['slug'], 'title': r['title'], 'excerpt': r['excerpt'], 'blocks': blocks,
        'status': effective(r), 'stored_status': r['status'], 'label': LABEL[effective(r)],
        'published_at': to_local_input(r['published_at']), 'published_full': full(r['published_at']),
        'pinned': bool(r['pinned']), 'cover': _cover(r), 'seo_title': r['seo_title'], 'seo_desc': r['seo_desc'],
        'og': media.get(r['og_id']), 'noindex': bool(r['noindex']), 'words': r['words'],
        'minutes': max(1, -(-r['words'] // 300)) if r['words'] else 1,
        'updated': r['updated_at'], 'auto_excerpt': excerpt_from(r['body_text']), 'media': _block_media(blocks),
    }


def _block_media(blocks) -> list:
    return [m for m in (media.get(i) for i in sorted(media.block_ids(blocks))) if m]


def _rendered(blocks) -> dict:
    out = render(blocks, media.lookup(), media.variant)
    return {'blocks': json.dumps(blocks, ensure_ascii=False), 'html': str(out['html']),
            'toc': json.dumps(out['toc'], ensure_ascii=False), 'body_text': out['text'], 'words': out['words']}


def _write_body(pid: int, blocks):
    f = _rendered(normalize(blocks))
    db.get().execute(f'UPDATE posts SET {", ".join(k + " = ?" for k in f)} WHERE id = ?', (*f.values(), pid))


def rerender_using(media_id: int) -> int:
    """Render again every post whose body shows this image (after its file, alt text or crop changed)."""
    n = 0
    for r in db.get().execute('SELECT id, blocks FROM posts').fetchall():
        blocks = json.loads(r['blocks'] or '[]')
        if media_id in media.block_ids(blocks):
            _write_body(r['id'], blocks)
            n += 1
    db.get().commit()
    return n


def strip_media(media_id: int) -> int:
    """Take an image out of every post body (before it is deleted). Covers and share images clear themselves."""
    n = 0
    for r in db.get().execute('SELECT id, blocks FROM posts').fetchall():
        blocks = json.loads(r['blocks'] or '[]')
        if media_id not in media.block_ids(blocks):
            continue
        for b in blocks:
            if b.get('type') == 'img' and b.get('media') == media_id:
                b['media'], b['crop'] = None, None
            if b.get('type') == 'gallery':
                b['media'] = [x for x in (b.get('media') or []) if x != media_id]
        _write_body(r['id'], blocks)
        n += 1
    db.get().commit()
    return n


def list_admin(status: str = 'all', q: str = '') -> dict:
    rows = db.get().execute('SELECT * FROM posts ORDER BY COALESCE(published_at, updated_at) DESC, id DESC').fetchall()
    counts = {k: 0 for k in ('all', 'published', 'draft', 'scheduled', 'unlisted', 'trash')}
    items = []
    for r in rows:
        st = effective(r)
        counts[st] += 1
        if st != 'trash':
            counts['all'] += 1
        if (status == 'all' and st == 'trash') or (status not in ('all', st)):
            continue
        if q and q.lower() not in (r['title'] or '').lower():
            continue
        cover = media.get(r['cover_id'])
        items.append({
            'id': r['id'], 'title': r['title'], 'slug': r['slug'], 'status': st, 'label': LABEL[st],
            'date': short(r['published_at'] or r['updated_at']), 'minutes': max(1, -(-r['words'] // 300)) if r['words'] else 1,
            'pinned': bool(r['pinned']), 'thumb': (cover or {}).get('thumb_url') or (cover or {}).get('url'),
        })
    return {'items': items, 'counts': counts}


def _add_revision(pid: int, kind: str, r=None):
    con = db.get()
    r = r or row(pid)
    if kind == 'auto':
        last = con.execute("SELECT created_at FROM revisions WHERE post_id = ? AND kind = 'auto' ORDER BY id DESC LIMIT 1", (pid,)).fetchone()
        if last and (parse(now()) - parse(last['created_at'])).total_seconds() < AUTO_GAP:
            return
    con.execute('INSERT INTO revisions(post_id, kind, title, excerpt, blocks, created_at) VALUES (?, ?, ?, ?, ?, ?)',
                (pid, kind, r['title'], r['excerpt'], r['blocks'], now()))
    con.execute('DELETE FROM revisions WHERE post_id = ? AND id NOT IN (SELECT id FROM revisions WHERE post_id = ? ORDER BY id DESC LIMIT ?)',
                (pid, pid, REV_KEEP))


def save(pid: int, data: dict, kind: str = 'auto') -> dict:
    from . import redirects
    from .timeutil import from_local_input
    r = row(pid)
    if r is None or r['deleted_at']:
        raise LookupError
    fields = {}
    if 'title' in data:
        fields['title'] = str(data['title'] or '').strip()[:200]
    if 'excerpt' in data:
        fields['excerpt'] = str(data['excerpt'] or '').strip()[:300]
    if 'blocks' in data:
        fields.update(_rendered(normalize(data['blocks'])))
    if 'slug' in data:
        slug = slugify(str(data['slug']))
        if not slug:
            raise Invalid('链接名只能用字母、数字和短横线')
        if _slug_taken(slug, pid):
            raise Invalid('链接名已被占用')
        if slug != r['slug']:
            fields['slug'] = slug
            if r['published_at'] and r['status'] != 'draft':
                redirects.add(f'/post/{r["slug"]}', f'/post/{slug}', auto=True)
    if 'published_at' in data:
        when = from_local_input(str(data['published_at'] or ''))
        fields['published_at'] = when
        if r['status'] in ('published', 'scheduled') and when:
            fields['status'] = 'scheduled' if when > now() else 'published'
    for k in ('seo_title', 'seo_desc'):
        if k in data:
            fields[k] = str(data[k] or '').strip()[:300]
    if 'noindex' in data:
        fields['noindex'] = 1 if data['noindex'] else 0
    if 'cover_id' in data:
        fields['cover_id'] = data['cover_id'] if media.get(data['cover_id']) else None
    if 'og_id' in data:
        fields['og_id'] = data['og_id'] if media.get(data['og_id']) else None
    for k in ('cover_fx', 'cover_fy'):
        if k in data:
            try:
                fields[k] = max(0.0, min(100.0, float(data[k])))
            except (TypeError, ValueError):
                pass
    con = db.get()
    if fields:
        fields['updated_at'] = now()
        con.execute(f'UPDATE posts SET {", ".join(k + " = ?" for k in fields)} WHERE id = ?', (*fields.values(), pid))
    if 'pinned' in data:
        pin(pid, bool(data['pinned']), commit=False)
    if kind in ('auto', 'manual'):
        _add_revision(pid, kind)
    con.commit()
    return admin_dict(row(pid))


def publish(pid: int) -> dict:
    r = row(pid)
    if r is None or r['deleted_at']:
        raise LookupError
    if not (r['title'] or '').strip():
        raise Invalid('先写个标题')
    when = r['published_at'] or now()
    status = 'scheduled' if when > now() else 'published'
    con = db.get()
    con.execute('UPDATE posts SET status = ?, published_at = ?, updated_at = ? WHERE id = ?', (status, when, now(), pid))
    _add_revision(pid, 'publish')
    con.commit()
    return admin_dict(row(pid))


def bulk(ids: list, action: str) -> int:
    con = db.get()
    n = 0
    for pid in ids:
        r = row(pid)
        if r is None:
            continue
        st = effective(r)
        if action == 'unlist' and st in ('published', 'scheduled'):
            con.execute("UPDATE posts SET status = 'unlisted', updated_at = ? WHERE id = ?", (now(), pid))
        elif action == 'publish' and st in ('unlisted', 'draft') and (r['title'] or '').strip():
            when = r['published_at'] or now()
            con.execute('UPDATE posts SET status = ?, published_at = ?, updated_at = ? WHERE id = ?',
                        ('scheduled' if when > now() else 'published', when, now(), pid))
        elif action == 'delete' and st != 'trash':
            con.execute('UPDATE posts SET deleted_at = ?, pinned = 0 WHERE id = ?', (now(), pid))
        elif action == 'restore' and st == 'trash':
            con.execute('UPDATE posts SET deleted_at = NULL WHERE id = ?', (pid,))
        elif action == 'purge' and st == 'trash':
            con.execute('DELETE FROM posts WHERE id = ?', (pid,))
        else:
            continue
        n += 1
    con.commit()
    return n


def purge_old_trash(days: int = 30):
    con = db.get()
    rows = con.execute('SELECT id, deleted_at FROM posts WHERE deleted_at IS NOT NULL').fetchall()
    for r in rows:
        if (parse(now()) - parse(r['deleted_at'])).days >= days:
            con.execute('DELETE FROM posts WHERE id = ?', (r['id'],))
    con.commit()


def pin(pid: int, on: bool, commit: bool = True):
    con = db.get()
    if on:
        con.execute('UPDATE posts SET pinned = 0 WHERE pinned = 1')
    con.execute('UPDATE posts SET pinned = ? WHERE id = ?', (1 if on else 0, pid))
    if commit:
        con.commit()


def revisions(pid: int) -> list:
    rows = db.get().execute('SELECT id, kind, created_at FROM revisions WHERE post_id = ? ORDER BY id DESC', (pid,)).fetchall()
    from .timeutil import local
    kinds = {'auto': '自动保存', 'manual': '手动保存', 'publish': '发布', 'restore': '恢复前'}
    return [{'id': x['id'], 'kind': kinds.get(x['kind'], x['kind']), 'at': local(x['created_at']).strftime('%m.%d %H:%M')} for x in rows]


def restore(pid: int, rid: int) -> dict:
    con = db.get()
    rev = con.execute('SELECT * FROM revisions WHERE id = ? AND post_id = ?', (rid, pid)).fetchone()
    if rev is None:
        raise LookupError
    _add_revision(pid, 'restore')
    return save(pid, {'title': rev['title'], 'excerpt': rev['excerpt'], 'blocks': json.loads(rev['blocks'])}, kind='none')


# ---- public side ---------------------------------------------------------------------------------------------------

def card(r) -> dict:
    cover = _cover(r)
    fresh = bool(r['published_at']) and (parse(now()) - parse(r['published_at'])).days < 7
    return {
        'id': r['id'], 'slug': r['slug'], 'title': r['title'], 'excerpt': r['excerpt'] or excerpt_from(r['body_text']), 'fresh': fresh,
        'full': full(r['published_at']), 'short': short(r['published_at']), 'year': year(r['published_at']),
        'minutes': max(1, -(-r['words'] // 300)) if r['words'] else 1, 'cover': cover, 'pinned': bool(r['pinned']),
    }


def public_list(offset: int = 0, limit: int = 8) -> list:
    rows = db.get().execute(f'SELECT * FROM posts WHERE {VISIBLE} ORDER BY published_at DESC, id DESC LIMIT ? OFFSET ?',
                            (now(), limit, offset)).fetchall()
    return [card(r) for r in rows]


def public_count() -> int:
    return db.get().execute(f'SELECT COUNT(*) FROM posts WHERE {VISIBLE}', (now(),)).fetchone()[0]


def public_get(slug: str):
    """-> (row, 'ok') | (row, 'gone') | (None, None)"""
    r = db.get().execute('SELECT * FROM posts WHERE slug = ?', (slug,)).fetchone()
    if r is None:
        return None, None
    st = effective(r)
    if st == 'published':
        return r, 'ok'
    if st in ('unlisted', 'trash'):
        return r, 'gone'
    return None, None


def neighbors(r) -> tuple:
    con = db.get()
    older = con.execute(f'SELECT * FROM posts WHERE {VISIBLE} AND (published_at < ? OR (published_at = ? AND id < ?)) ORDER BY published_at DESC, id DESC LIMIT 1',
                        (now(), r['published_at'], r['published_at'], r['id'])).fetchone()
    newer = con.execute(f'SELECT * FROM posts WHERE {VISIBLE} AND (published_at > ? OR (published_at = ? AND id > ?)) ORDER BY published_at ASC, id ASC LIMIT 1',
                        (now(), r['published_at'], r['published_at'], r['id'])).fetchone()
    return (card(older) if older else None, card(newer) if newer else None)


def pinned_card():
    r = db.get().execute(f'SELECT * FROM posts WHERE {VISIBLE} AND pinned = 1 ORDER BY published_at DESC LIMIT 1', (now(),)).fetchone()
    return card(r) if r else None


def _like(q: str) -> str:
    return '%' + q.replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_') + '%'


def used_words(words: list) -> list:
    """The words, in their order, that search would find at least one visible post for."""
    con, t, out = db.get(), now(), []
    for w in words:
        q = (w or '').strip()[:60]
        like = _like(q) if q else None
        if like and con.execute(f"""SELECT 1 FROM posts WHERE {VISIBLE}
                AND (title LIKE ? ESCAPE '\\' OR excerpt LIKE ? ESCAPE '\\' OR body_text LIKE ? ESCAPE '\\') LIMIT 1""",
                (t, like, like, like)).fetchone():
            out.append(w)
    return out


def search(q: str, limit: int = 20) -> list:
    q = (q or '').strip()[:60]
    if not q:
        return []
    like = _like(q)
    rows = db.get().execute(
        f"""SELECT *, (CASE WHEN title LIKE ? ESCAPE '\\' THEN 4 ELSE 0 END) + (CASE WHEN excerpt LIKE ? ESCAPE '\\' THEN 2 ELSE 0 END)
               + (CASE WHEN body_text LIKE ? ESCAPE '\\' THEN 1 ELSE 0 END) AS score
            FROM posts WHERE {VISIBLE} AND (title LIKE ? ESCAPE '\\' OR excerpt LIKE ? ESCAPE '\\' OR body_text LIKE ? ESCAPE '\\')
            ORDER BY score DESC, published_at DESC LIMIT ?""",
        (like, like, like, now(), like, like, like, limit)).fetchall()
    out = []
    for r in rows:
        c = card(r)
        text = r['body_text'] or ''
        i = text.lower().find(q.lower())
        if q.lower() not in c['excerpt'].lower() and i >= 0:
            start = max(0, i - 24)
            c['excerpt'] = ('…' if start else '') + re.sub(r'\s+', ' ', text[start:i + len(q) + 48]) + '…'
        out.append(c)
    return out


def stats() -> dict:
    con = db.get()
    return {'posts': con.execute('SELECT COUNT(*) FROM posts WHERE deleted_at IS NULL').fetchone()[0],
            'published': public_count()}
