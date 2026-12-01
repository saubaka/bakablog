"""Titles, descriptions, share images, structured data."""
import hashlib
import json
from pathlib import Path

from flask import current_app, request
from PIL import Image, ImageDraw, ImageFont

FONTS = [
    '/System/Library/Fonts/Hiragino Sans GB.ttc', '/System/Library/Fonts/STHeiti Medium.ttc',
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', '/usr/share/fonts/noto-cjk/NotoSansCJK-Bold.ttc',
    '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
]


def base_url() -> str:
    return current_app.config['SITE_URL'] or request.url_root.rstrip('/')


def page_title(tpl: str, title: str | None, site: str) -> str:
    if not title:
        return site
    return (tpl or '{标题} · {站名}').replace('{标题}', title).replace('{站名}', site)


def _font(size: int):
    for f in FONTS:
        if Path(f).exists():
            try:
                return ImageFont.truetype(f, size)
            except OSError:
                continue
    return None


def _wrap(draw, text, font, width):
    lines, line = [], ''
    for ch in text:
        if draw.textlength(line + ch, font=font) > width and line:
            lines.append(line)
            line = ch
        else:
            line += ch
    if line:
        lines.append(line)
    return lines[:3]


def _hex(c: str) -> tuple:
    c = c.lstrip('#')
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) if len(c) == 6 else (140, 194, 238)


def share_image(title: str, site: str, primary: str) -> Path:
    """1200x630 PNG: pale primary background, a white-pink and a blue circle, site name and title."""
    folder = Path(current_app.config['DATA_DIR']) / 'og'
    folder.mkdir(exist_ok=True)
    key = hashlib.sha1(f'{title}|{site}|{primary}|4'.encode()).hexdigest()[:16]
    path = folder / f'{key}.png'
    if path.exists():
        return path
    p = _hex(primary)
    bg = tuple(int(v + (255 - v) * .62) for v in p)
    img = Image.new('RGB', (1200, 630), bg)
    d = ImageDraw.Draw(img)
    d.ellipse((900, 330, 1320, 750), fill=(245, 221, 229))
    d.ellipse((760, -90, 980, 130), fill=(193, 223, 246))
    d.ellipse((80, 470, 120, 510), fill=(255, 255, 255))
    ink = (90, 84, 88)
    small, big = _font(40), _font(72)
    if small:
        d.text((80, 70), site, font=small, fill=ink)
    if big and title:
        y = 230
        for line in _wrap(d, title, big, 820):
            d.text((80, y), line, font=big, fill=ink)
            y += 96
    img.save(path, 'PNG', optimize=True)
    return path


def jsonld(data: dict) -> str:
    return json.dumps(data, ensure_ascii=False).replace('</', '<\\/')
