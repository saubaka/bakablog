"""Site settings stored as JSON in the settings table, merged over defaults."""
import copy
import json

from . import db

DEFAULTS = {
    'home': {
        'name': 'sauのblog', 'tagline': 'baka baka？', 'bg': 'cover', 'align': 'center', 'enter': 'pop', 'bg_media': None,
        # one of the cover pictures that come with the site (covers.py), '' for the sky picture
        'bg_art': '',
        'hover': 'wave', 'hover_amp': 'm',
        'title': {
            'style': 'sticker', 'fill': '', 'rim': '', 'rim_w': 'm',
            'kana': True, 'kana_fill': '', 'kana_rim': '',
            'glow': 'm', 'hover_color': '', 'cap': 'pink',
        },
        'cover': {'height': 'l', 'shade': 'light', 'motion': True, 'wave': True, 'danmaku': False, 'titles': True,
                  'crop': None, 'mist': False, 'mist_h': 'm', 'mist_b': 'm', 'mist_t': 'm', 'reach': False,
                  'words': ['前排围观 (ﾉ>ω<)ﾉ', '今天也来打卡', '汽水 +1', '♡♡♡', '更新了更新了']},
        'blocks': [
            {'key': 'hero', 'type': 'hero', 'on': True},
            {'key': 'pin', 'type': 'pin', 'on': True, 'style': 'pickup'},
            {'key': 'latest', 'type': 'latest', 'on': True, 'count': 6, 'style': 'cards'},
            {'key': 'text', 'type': 'text', 'on': False, 'text': '喜欢圆的东西、汽水和下雨天。'},
        ],
    },
    'pages': {
        # the blog shows cards in a grid unless chosen otherwise (the user's choice, 2026-12-03)
        'blog': {'title': '博客', 'per_page': 8, 'view': 'grid', 'years': True},
        'search': {'suggest': ['汽水', '弹性', '日落', 'SQLite'], 'kao': '(・・?)'},
        'lost': {'kao': '(｡•́︿•̀｡)', 'text': '这一页走丢了'},
        'nav': [{'key': 'home', 'on': True}, {'key': 'blog', 'on': True}, {'key': 'search', 'on': True}],
        'footer': '© 2026 saubaka',
        'theme': {
            'primary': '#8CC2EE', 'font': 'sans', 'motion': 'full',
            'fx': {'hearts': True, 'petals': False, 'boot': False, 'cursor': True},
            # blocks fade in as they come up from the bottom of the screen and out as they leave at the top
            'scroll': {'mode': 'both', 'style': 'rise', 'amp': 'm'},
            # the blurred fade at the top of the screen on every page of the site (the user found it too high and too strong
            # at what is now 'l', 2026-12-03): height, how much it blurs, how much light wash
            'veil': {'on': True, 'h': 'm', 'blur': 'm', 'tint': 'm'},
            'cursor': {
                'ring_on': True, 'ring_style': 'disc', 'ring_size': 'm', 'ring_alpha': 'm', 'ring_width': 'm',
                'stretch': True, 'feel': 'smooth',
                'dot_on': True, 'dot_shape': 'circle', 'dot_size': 'm', 'dot_glow': True,
                'trail_on': True, 'trail_style': 'ribbon', 'trail_len': 'm',
                'ripple': True, 'sparks': 'auto', 'morph': True,
                'color_ring': '#F9DAE2', 'color_accent': '#D6AEA8', 'color_dot': '#FFF7F9', 'color_trail': '',
            },
            'boot': {
                'text': 'NOW LOADING', 'style': 'gradient', 'anim': 'hop', 'exit': 'fade',
                'speed': 'm', 'bar_h': 'm', 'glow': True, 'color': '', 'color2': '', 'bg': '',
            },
        },
    },
    'seo': {
        'title_tpl': '{标题} · {站名}', 'desc': '写代码，也写日常。', 'og_id': None,
        'google': '', 'bing': '', 'baidu': '',
        'robots': 'User-agent: *\nAllow: /\nDisallow: /admin\n',
    },
}
DEFAULTS['home_draft'] = copy.deepcopy(DEFAULTS['home'])


def _merge(base, over):
    if isinstance(base, dict) and isinstance(over, dict):
        out = dict(base)
        for k, v in over.items():
            out[k] = _merge(base.get(k), v) if k in base else v
        return out
    return copy.deepcopy(over)


def get(key: str):
    row = db.get().execute('SELECT value FROM settings WHERE key = ?', (key,)).fetchone()
    base = copy.deepcopy(DEFAULTS.get(key))
    if row is None:
        return base
    value = json.loads(row['value'])
    out = _merge(base, value) if isinstance(base, dict) else value
    # the glow background of the home page is gone (v0.3.24): a home saved with it shows the plain one
    if key in ('home', 'home_draft') and out.get('bg') == 'glow':
        out['bg'] = 'plain'
    return out


def put(key: str, value) -> None:
    con = db.get()
    con.execute('INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
                (key, json.dumps(value, ensure_ascii=False)))
    con.commit()


def meta_get(key: str, default=None):
    row = db.get().execute('SELECT value FROM meta WHERE key = ?', (key,)).fetchone()
    return row['value'] if row else default


def meta_put(key: str, value: str) -> None:
    con = db.get()
    con.execute('INSERT INTO meta(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', (key, value))
    con.commit()
