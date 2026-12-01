"""Old addresses that should send readers somewhere else (301)."""
from . import db
from .timeutil import local, now


class Invalid(ValueError):
    pass


def _path(p: str) -> str:
    p = (p or '').strip()
    if not p.startswith('/') or p.startswith('//') or ' ' in p:
        raise Invalid('地址要以 / 开头')
    return p.rstrip('/') or '/'


def add(src: str, dst: str, auto: bool = False, commit: bool = False) -> None:
    src, dst = _path(src), _path(dst)
    if src == dst:
        raise Invalid('两个地址一样')
    con = db.get()
    con.execute('DELETE FROM redirects WHERE src = ?', (dst,))
    con.execute('UPDATE redirects SET dst = ? WHERE dst = ?', (dst, src))
    con.execute('INSERT INTO redirects(src, dst, code, created_at) VALUES (?, ?, 301, ?) '
                'ON CONFLICT(src) DO UPDATE SET dst = excluded.dst', (src, dst, now()))
    if commit or not auto:
        con.commit()


def remove(rid: int) -> None:
    con = db.get()
    con.execute('DELETE FROM redirects WHERE id = ?', (rid,))
    con.commit()


def all_items() -> list:
    rows = db.get().execute('SELECT * FROM redirects ORDER BY id DESC').fetchall()
    return [{'id': r['id'], 'src': r['src'], 'dst': r['dst'], 'code': r['code'], 'at': local(r['created_at']).strftime('%Y.%m.%d')} for r in rows]


def resolve(path: str):
    p = path.rstrip('/') or '/'
    row = db.get().execute('SELECT dst, code FROM redirects WHERE src = ?', (p,)).fetchone()
    return (row['dst'], row['code']) if row else None
