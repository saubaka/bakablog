"""The cover pictures that come with the site (static/img/covers/<key>.jpg, 2400 x 1600, with -1200 and -480 copies),
picked in the home editor as home.bg_art. A picture from the media library (home.bg_media) comes before them; with
neither, the cover shows the sky picture made by `flask banner` (static/img/cover.jpg)."""

ARTS = [
    ('sky', '晴空'), ('bubbles', '泡泡'), ('laundry', '晾衣日'), ('window', '窗边'), ('seaside', '海边'),
    ('sakura', '春樱'), ('snow', '雪日'), ('jellyfish', '水母'), ('balloons', '热气球'), ('windchime', '风铃'),
]
KEYS = {k for k, _ in ARTS}
NAMES = dict(ARTS)
W, H = 2400, 1600


def get(key, static_url):
    """A built-in cover in the shape the templates use for a media picture (url, w, h, a smaller copy), or None."""
    if key not in KEYS:
        return None
    return {'key': key, 'name': NAMES[key], 'w': W, 'h': H, 'url': static_url(f'img/covers/{key}.jpg'),
            'thumb_url': static_url(f'img/covers/{key}-1200.jpg'), 'thumb_w': 1200,
            'small_url': static_url(f'img/covers/{key}-480.jpg')}


def listing(static_url):
    return [get(k, static_url) for k, _ in ARTS]
