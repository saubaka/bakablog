"""Backups: a zip with a consistent copy of the database and every uploaded image. Keeps the latest 7."""
import sqlite3
import tempfile
import zipfile
from datetime import datetime
from pathlib import Path

from flask import current_app

from . import settings
from .timeutil import local, now, parse

KEEP = 7


def folder() -> Path:
    return Path(current_app.config['BACKUP_DIR'])


def create() -> str:
    name = 'backup-' + datetime.now().strftime('%Y%m%d-%H%M%S') + '.zip'
    target = folder() / name
    with tempfile.TemporaryDirectory() as tmp:
        copy = Path(tmp) / 'blog.sqlite3'
        src = sqlite3.connect(current_app.config['DATABASE'])
        dst = sqlite3.connect(copy)
        src.backup(dst)
        dst.close()
        src.close()
        with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as z:
            z.write(copy, 'blog.sqlite3')
            root = Path(current_app.config['MEDIA_DIR'])
            for f in root.rglob('*'):
                if f.is_file():
                    z.write(f, 'media/' + f.relative_to(root).as_posix())
    settings.meta_put('last_backup', now())
    for old in sorted(folder().glob('backup-*.zip'))[:-KEEP]:
        old.unlink()
    return name


def latest() -> dict | None:
    files = sorted(folder().glob('backup-*.zip'))
    if not files:
        return None
    f = files[-1]
    return {'name': f.name, 'bytes': f.stat().st_size, 'at': local(settings.meta_get('last_backup')).strftime('%m.%d %H:%M') if settings.meta_get('last_backup') else ''}


def auto_if_due(hours: int = 24) -> None:
    last = settings.meta_get('last_backup')
    if not last or (parse(now()) - parse(last)).total_seconds() > hours * 3600:
        create()


def path_for(name: str) -> Path | None:
    p = folder() / name
    if p.parent != folder() or not p.name.startswith('backup-') or not p.exists():
        return None
    return p
