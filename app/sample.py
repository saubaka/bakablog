"""The post a new site starts with (app/sample.json): every kind of block once. Its pictures are linked from
blog.saubaka.com rather than copied in, so a new site keeps an empty media library."""
import json
from pathlib import Path

from . import db, posts

SAMPLE = Path(__file__).resolve().parent / 'sample.json'


def install() -> int:
    data = json.loads(SAMPLE.read_text('utf-8'))
    pid = posts.create(data['title'])
    posts.save(pid, {k: data[k] for k in ('excerpt', 'seo_desc', 'blocks') if k in data}, kind='none')
    posts.publish(pid)
    if data.get('pinned'):
        posts.pin(pid, True)
    con = db.get()
    con.execute("INSERT OR REPLACE INTO meta(key, value) VALUES ('sample_post', ?)", (str(pid),))
    con.commit()
    return pid


def post_id() -> int:
    r = db.get().execute("SELECT value FROM meta WHERE key = 'sample_post'").fetchone()
    return int(r[0]) if r and str(r[0]).isdigit() else 0
