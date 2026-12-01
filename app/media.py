"""Uploaded images: re-encoded to WebP (no EXIF), a 640px copy for small screens, cropped copies made on demand.

The media library also needs to know where each image is used: article bodies, covers, share images,
the home page background and the site share image.
"""
import hashlib
import json
import secrets
from collections import defaultdict
from datetime import datetime
from pathlib import Path, PurePosixPath

from flask import current_app
from PIL import Image, ImageOps, UnidentifiedImageError

from . import db
from .render import clean_crop
from .timeutil import full, now

MAX_SIDE = 2400
THUMB = 640
Image.MAX_IMAGE_PIXELS = 60_000_000


class BadImage(ValueError):
    pass


def _root() -> Path:
    return Path(current_app.config['MEDIA_DIR'])


def _decode(stream) -> Image.Image:
    try:
        img = Image.open(stream)
        img.load()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as e:
        raise BadImage('不是能识别的图片') from e
    if img.format not in ('JPEG', 'PNG', 'WEBP', 'GIF', 'AVIF', 'HEIF', 'MPO'):
        raise BadImage('图片格式不支持')
    img = ImageOps.exif_transpose(img)
    img = img.convert('RGBA' if img.mode in ('RGBA', 'LA', 'P', 'PA') else 'RGB')
    img.thumbnail((MAX_SIDE, MAX_SIDE))
    return img


def _write(img: Image.Image, stem: str) -> tuple:
    """stem is relative to the media folder, without extension. -> (file, thumb or None, bytes)"""
    full_path = _root() / f'{stem}.webp'
    full_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(full_path, 'WEBP', quality=84, method=4)
    thumb = None
    if img.width > THUMB:
        t = img.copy()
        t.thumbnail((THUMB, THUMB * 4))
        t.save(_root() / f'{stem}_640.webp', 'WEBP', quality=80, method=4)
        thumb = f'{stem}_640.webp'
    return f'{stem}.webp', thumb, full_path.stat().st_size


def _new_stem() -> str:
    return f"{datetime.now().strftime('%Y/%m')}/{secrets.token_hex(8)}"


def clean_name(name: str) -> str:
    return PurePosixPath(str(name or '').replace('\\', '/')).name.strip()[:120]


def save_upload(stream, alt: str = '', name: str = '') -> dict:
    img = _decode(stream)
    file, thumb, size = _write(img, _new_stem())
    con = db.get()
    cur = con.execute('INSERT INTO media(file, thumb, w, h, bytes, alt, name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                      (file, thumb, img.width, img.height, size, alt.strip()[:200], clean_name(name), now()))
    con.commit()
    return get(cur.lastrowid)


def as_dict(row) -> dict | None:
    if row is None:
        return None
    return {
        'id': row['id'], 'w': row['w'], 'h': row['h'], 'alt': row['alt'], 'bytes': row['bytes'],
        'name': row['name'] or row['file'].rsplit('/', 1)[-1], 'created': full(row['created_at']),
        'url': '/media/' + row['file'],
        'thumb_url': '/media/' + row['thumb'] if row['thumb'] else None,
    }


def row(media_id):
    if not isinstance(media_id, int) or isinstance(media_id, bool):
        return None
    return db.get().execute('SELECT * FROM media WHERE id = ?', (media_id,)).fetchone()


def get(media_id) -> dict | None:
    if not media_id:
        return None
    return as_dict(row(media_id))


def lookup():
    cache = {}

    def find(mid):
        if mid not in cache:
            cache[mid] = get(mid)
        return cache[mid]
    return find


def variant(media_id, crop) -> dict | None:
    """The image cut to crop (fractions of the original). Made once, then reused from disk."""
    r = row(media_id)
    if r is None:
        return None
    c = clean_crop(crop)
    if not c:
        return as_dict(r)
    src = _root() / r['file']
    if not src.exists():
        return None
    key = hashlib.sha1(f"{c['x']},{c['y']},{c['w']},{c['h']}".encode()).hexdigest()[:10]
    stem = f"{r['file'][:-len('.webp')]}_c{key}"
    out = _root() / f'{stem}.webp'
    x0, y0 = round(c['x'] * r['w']), round(c['y'] * r['h'])
    x1, y1 = max(x0 + 1, round((c['x'] + c['w']) * r['w'])), max(y0 + 1, round((c['y'] + c['h']) * r['h']))
    if not out.exists():
        with Image.open(src) as im:
            im.load()
            _write(im.crop((x0, y0, min(x1, im.width), min(y1, im.height))), stem)
    thumb = _root() / f'{stem}_640.webp'
    return {'id': r['id'], 'w': x1 - x0, 'h': y1 - y0, 'alt': r['alt'], 'url': f'/media/{stem}.webp',
            'thumb_url': f'/media/{stem}_640.webp' if thumb.exists() else None, 'crop': c}


def _files_of(r) -> list:
    root = _root()
    stem = r['file'][:-len('.webp')]
    paths = [root / r['file']]
    if r['thumb']:
        paths.append(root / r['thumb'])
    folder = (root / stem).parent
    paths.extend(folder.glob(PurePosixPath(stem).name + '_c*.webp'))
    return paths


def _unlink(paths):
    for p in paths:
        try:
            p.unlink()
        except FileNotFoundError:
            pass


def update(media_id: int, alt=None, name=None) -> dict | None:
    if row(media_id) is None:
        return None
    con = db.get()
    if alt is not None:
        con.execute('UPDATE media SET alt = ? WHERE id = ?', (str(alt).strip()[:200], media_id))
    if name is not None:
        con.execute('UPDATE media SET name = ? WHERE id = ?', (clean_name(name), media_id))
    con.commit()
    return get(media_id)


def replace(media_id: int, stream) -> dict | None:
    """Swap the file behind an id; every place that uses the id shows the new picture."""
    r = row(media_id)
    if r is None:
        return None
    img = _decode(stream)
    file, thumb, size = _write(img, _new_stem())
    con = db.get()
    con.execute('UPDATE media SET file = ?, thumb = ?, w = ?, h = ?, bytes = ? WHERE id = ?', (file, thumb, img.width, img.height, size, media_id))
    con.commit()
    _unlink(_files_of(r))
    return get(media_id)


def delete(media_id: int) -> bool:
    r = row(media_id)
    if r is None:
        return False
    con = db.get()
    con.execute('DELETE FROM media WHERE id = ?', (media_id,))
    con.commit()
    _unlink(_files_of(r))
    return True


# ---- where images are used ------------------------------------------------------------------------------------------

def block_ids(blocks) -> set:
    ids = set()
    for b in blocks or []:
        if not isinstance(b, dict):
            continue
        if b.get('type') == 'img' and isinstance(b.get('media'), int):
            ids.add(b['media'])
        if b.get('type') == 'gallery':
            ids.update(x for x in (b.get('media') or []) if isinstance(x, int))
    return ids


def usage_map() -> dict:
    from . import settings
    out = defaultdict(list)
    for r in db.get().execute('SELECT id, title, blocks, cover_id, og_id, deleted_at FROM posts ORDER BY id DESC'):
        base = {'kind': 'post', 'id': r['id'], 'title': r['title'] or '无标题', 'trash': bool(r['deleted_at'])}
        for mid in block_ids(json.loads(r['blocks'] or '[]')):
            out[mid].append({**base, 'where': '正文'})
        if r['cover_id']:
            out[r['cover_id']].append({**base, 'where': '封面'})
        if r['og_id']:
            out[r['og_id']].append({**base, 'where': '分享图'})
    home, draft = settings.get('home'), settings.get('home_draft')
    if home.get('bg_media'):
        out[home['bg_media']].append({'kind': 'home', 'where': '首页背景'})
    if draft.get('bg_media') and draft.get('bg_media') != home.get('bg_media'):
        out[draft['bg_media']].append({'kind': 'home', 'where': '首页草稿背景'})
    og = settings.get('seo').get('og_id')
    if og:
        out[og].append({'kind': 'seo', 'where': '默认分享图'})
    return out


def usage(media_id: int) -> list:
    return usage_map().get(media_id, [])


def library(q: str = '', filt: str = 'all', offset: int = 0, limit: int = 60) -> dict:
    rows = db.get().execute('SELECT * FROM media ORDER BY id DESC').fetchall()
    use = usage_map()
    q = (q or '').strip().lower()
    counts = {'all': 0, 'used': 0, 'unused': 0}
    picked = []
    for r in rows:
        n = len(use.get(r['id'], []))
        counts['all'] += 1
        counts['used' if n else 'unused'] += 1
        if (filt == 'used' and not n) or (filt == 'unused' and n):
            continue
        if q and q not in f"{r['name']} {r['alt']} {r['file']}".lower():
            continue
        picked.append((r, n))
    page = picked[offset:offset + limit]
    return {'items': [{**as_dict(r), 'used': n} for r, n in page], 'total': len(picked), 'counts': counts,
            'bytes': sum(r['bytes'] or 0 for r in rows)}


def total_bytes() -> int:
    return sum(p.stat().st_size for p in _root().rglob('*') if p.is_file())
