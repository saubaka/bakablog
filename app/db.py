"""SQLite access: one connection per request, schema created on start."""
import json
import sqlite3

from flask import current_app, g

SCHEMA = """
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY, file TEXT NOT NULL, thumb TEXT, w INTEGER, h INTEGER, bytes INTEGER,
  alt TEXT NOT NULL DEFAULT '', name TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  excerpt TEXT NOT NULL DEFAULT '',
  blocks TEXT NOT NULL DEFAULT '[]',
  html TEXT NOT NULL DEFAULT '',
  toc TEXT NOT NULL DEFAULT '[]',
  body_text TEXT NOT NULL DEFAULT '',
  words INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft',
  published_at TEXT,
  pinned INTEGER NOT NULL DEFAULT 0,
  cover_id INTEGER REFERENCES media(id) ON DELETE SET NULL,
  cover_fx REAL NOT NULL DEFAULT 50,
  cover_fy REAL NOT NULL DEFAULT 50,
  seo_title TEXT NOT NULL DEFAULT '',
  seo_desc TEXT NOT NULL DEFAULT '',
  og_id INTEGER REFERENCES media(id) ON DELETE SET NULL,
  noindex INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS posts_pub ON posts(status, published_at);
CREATE TABLE IF NOT EXISTS revisions (
  id INTEGER PRIMARY KEY, post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, title TEXT NOT NULL, excerpt TEXT NOT NULL, blocks TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS revisions_post ON revisions(post_id, id);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS redirects (
  id INTEGER PRIMARY KEY, src TEXT UNIQUE NOT NULL, dst TEXT NOT NULL, code INTEGER NOT NULL DEFAULT 301, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS login_failures (ip TEXT NOT NULL, at REAL NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, uid INTEGER NOT NULL, created_at REAL NOT NULL);
"""


def connect(path: str) -> sqlite3.Connection:
    con = sqlite3.connect(path, timeout=10, detect_types=0)
    con.row_factory = sqlite3.Row
    con.execute('PRAGMA foreign_keys = ON')
    con.execute('PRAGMA journal_mode = WAL')
    con.execute('PRAGMA busy_timeout = 5000')
    return con


def get() -> sqlite3.Connection:
    if 'db' not in g:
        g.db = connect(current_app.config['DATABASE'])
    return g.db


def close(_exc=None):
    con = g.pop('db', None)
    if con is not None:
        con.close()


OLD_PRIMARY, PRIMARY = '#4DA8F0', '#8CC2EE'  # the theme colour before and after the v0.3.0 palette


def migrate(con: sqlite3.Connection) -> None:
    """Small in-place upgrades for databases made by older versions."""
    cols = {r[1] for r in con.execute('PRAGMA table_info(media)')}
    if 'name' not in cols:
        con.execute("ALTER TABLE media ADD COLUMN name TEXT NOT NULL DEFAULT ''")
    row = con.execute("SELECT value FROM settings WHERE key = 'pages'").fetchone()
    if row:
        pages = json.loads(row[0])
        theme = pages.get('theme') if isinstance(pages.get('theme'), dict) else {}
        if str(theme.get('primary', '')).upper() == OLD_PRIMARY:
            theme['primary'] = PRIMARY
            con.execute("UPDATE settings SET value = ? WHERE key = 'pages'", (json.dumps(pages, ensure_ascii=False),))
    con.execute("UPDATE meta SET value = '3' WHERE key = 'schema' AND value IN ('1', '2')")


def init_app(app) -> bool:
    """Create or upgrade the schema; True when the database was made just now (a new site)."""
    app.teardown_appcontext(close)
    con = connect(app.config['DATABASE'])
    con.executescript(SCHEMA)
    migrate(con)
    new = con.execute("INSERT OR IGNORE INTO meta(key, value) VALUES ('schema', '3')").rowcount == 1
    new = new and not con.execute('SELECT 1 FROM posts LIMIT 1').fetchone()
    con.commit()
    con.close()
    return new
