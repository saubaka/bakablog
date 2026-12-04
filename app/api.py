"""Admin JSON API. Every route needs a session; every write needs the CSRF header."""
import json
import os
import re
import time
from pathlib import Path

from flask import Blueprint, current_app, jsonify, request, send_file
from werkzeug.security import check_password_hash

from . import auth, backup, covers, db, media, posts, redirects, settings, updates
from .timeutil import local, short

bp = Blueprint('api', __name__, url_prefix='/admin/api')
STARTED = time.time()
HEX = re.compile(r'^#[0-9a-fA-F]{6}$')


def bad(msg: str, code: int = 400):
    return jsonify(error=msg), code


def body() -> dict:
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


@bp.before_request
@auth.api_required
def _guard():
    return None


# ---- posts -----------------------------------------------------------------------------------------------------

@bp.get('/posts')
def list_posts():
    return jsonify(posts.list_admin(request.args.get('status', 'all'), request.args.get('q', '').strip()))


@bp.post('/posts')
def new_post():
    pid = posts.create(str(body().get('title', '')))
    return jsonify(posts.admin_dict(posts.row(pid))), 201


@bp.get('/posts/<int:pid>')
def get_post(pid):
    r = posts.row(pid)
    if r is None:
        return bad('没有这篇文章', 404)
    return jsonify(post=posts.admin_dict(r), revisions=posts.revisions(pid))


@bp.put('/posts/<int:pid>')
def save_post(pid):
    data = body()
    kind = data.pop('revision', 'auto')
    try:
        p = posts.save(pid, data, kind if kind in ('auto', 'manual') else 'none')
    except LookupError:
        return bad('没有这篇文章', 404)
    except (posts.Invalid, redirects.Invalid) as e:
        return bad(str(e))
    return jsonify(post=p, revisions=posts.revisions(pid))


@bp.post('/posts/<int:pid>/publish')
def publish_post(pid):
    data = body()
    try:
        if data:
            posts.save(pid, data, 'none')
        p = posts.publish(pid)
    except LookupError:
        return bad('没有这篇文章', 404)
    except (posts.Invalid, redirects.Invalid) as e:
        return bad(str(e))
    return jsonify(post=p, revisions=posts.revisions(pid))


@bp.post('/posts/bulk')
def bulk():
    data = body()
    action = data.get('action')
    ids = [int(i) for i in data.get('ids', []) if str(i).isdigit()][:500]
    if action not in ('publish', 'unlist', 'delete', 'restore', 'purge') or not ids:
        return bad('操作不对')
    n = posts.bulk(ids, action)
    return jsonify(done=n, **posts.list_admin(data.get('status', 'all'), data.get('q', '')))


@bp.get('/posts/<int:pid>/revisions/<int:rid>')
def get_revision(pid, rid):
    r = db.get().execute('SELECT * FROM revisions WHERE id = ? AND post_id = ?', (rid, pid)).fetchone()
    if r is None:
        return bad('没有这个版本', 404)
    return jsonify(title=r['title'], excerpt=r['excerpt'], blocks=json.loads(r['blocks']), at=local(r['created_at']).strftime('%m.%d %H:%M'))


@bp.post('/posts/<int:pid>/revisions/<int:rid>/restore')
def restore_revision(pid, rid):
    try:
        p = posts.restore(pid, rid)
    except LookupError:
        return bad('没有这个版本', 404)
    return jsonify(post=p, revisions=posts.revisions(pid))


@bp.post('/pin')
def pin():
    data = body()
    pid = data.get('id')
    if not isinstance(pid, int) or posts.row(pid) is None:
        return bad('没有这篇文章', 404)
    posts.pin(pid, bool(data.get('on', True)))
    return jsonify(ok=True)


# ---- media -----------------------------------------------------------------------------------------------------

@bp.get('/media')
def media_list():
    ids = [int(x) for x in request.args.get('ids', '').split(',') if x.isdigit()][:100]
    return jsonify(items=[m for m in (media.get(i) for i in ids) if m])


@bp.get('/media/library')
def media_library():
    filt = request.args.get('filter', 'all')
    return jsonify(media.library(request.args.get('q', '')[:60], filt if filt in ('all', 'used', 'unused') else 'all',
                                 max(0, request.args.get('offset', 0, type=int)), max(1, min(120, request.args.get('limit', 60, type=int)))))


@bp.post('/media')
def upload():
    f = request.files.get('file')
    if f is None:
        return bad('没有收到文件')
    try:
        m = media.save_upload(f.stream, request.form.get('alt', ''), f.filename or '')
    except media.BadImage as e:
        return bad(str(e))
    return jsonify(m), 201


def _media_detail(mid: int):
    m = media.get(mid)
    if m is None:
        return None
    m['usage'] = media.usage(mid)
    return m


@bp.get('/media/<int:mid>')
def media_detail(mid):
    m = _media_detail(mid)
    return jsonify(m) if m else bad('没有这张图片', 404)


@bp.put('/media/<int:mid>')
def media_update(mid):
    d = body()
    before = media.get(mid)
    if before is None:
        return bad('没有这张图片', 404)
    media.update(mid, alt=d.get('alt'), name=d.get('name'))
    if 'alt' in d and str(d.get('alt') or '').strip() != before['alt']:
        posts.rerender_using(mid)
    return jsonify(_media_detail(mid))


@bp.post('/media/<int:mid>/replace')
def media_replace(mid):
    f = request.files.get('file')
    if f is None:
        return bad('没有收到文件')
    if media.get(mid) is None:
        return bad('没有这张图片', 404)
    try:
        media.replace(mid, f.stream)
    except media.BadImage as e:
        return bad(str(e))
    posts.rerender_using(mid)
    return jsonify(_media_detail(mid))


def _drop_media(mid: int) -> None:
    """Remove every reference, then the image and its files."""
    posts.strip_media(mid)
    for key in ('home', 'home_draft'):
        cfg = settings.get(key)
        if cfg.get('bg_media') == mid:
            cfg['bg_media'] = None
            cfg.setdefault('cover', {})['crop'] = None
            settings.put(key, cfg)
    seo_cfg = settings.get('seo')
    if seo_cfg.get('og_id') == mid:
        seo_cfg['og_id'] = None
        settings.put('seo', seo_cfg)
    media.delete(mid)


@bp.delete('/media/<int:mid>')
def media_delete(mid):
    if media.get(mid) is None:
        return bad('没有这张图片', 404)
    used = media.usage(mid)
    if used and request.args.get('force') != '1':
        return jsonify(error=f'还有 {len(used)} 处在用', usage=used), 409
    _drop_media(mid)
    return jsonify(ok=True)


@bp.post('/media/bulk')
def media_bulk():
    d = body()
    ids = [i for i in d.get('ids', []) if isinstance(i, int) and not isinstance(i, bool)][:500]
    if d.get('action') != 'delete' or not ids:
        return bad('操作不对')
    use = media.usage_map()
    force = bool(d.get('force'))
    done = skipped = 0
    for mid in ids:
        if media.get(mid) is None:
            continue
        if use.get(mid) and not force:
            skipped += 1
            continue
        _drop_media(mid)
        done += 1
    return jsonify(done=done, skipped=skipped)


# ---- home ------------------------------------------------------------------------------------------------------

HOME_TYPES = {'hero', 'pin', 'latest', 'text', 'quote', 'divider', 'gap'}
UNIQUE = {'hero', 'pin', 'latest'}
HOVERS = ('wave', 'lift', 'jelly', 'swing', 'grow', 'none')
SML = ('s', 'm', 'l')
TITLE_STYLES = ('sticker', 'solid', 'thin', 'halo')
GLOWS = ('none', 's', 'm', 'l')
CAPS = ('pink', 'glass', 'tint')
CUR_RINGS = ('disc', 'ring', 'halo', 'dash')
CUR_FEELS = ('snappy', 'smooth', 'float')
CUR_DOTS = ('circle', 'ring', 'diamond', 'star')
CUR_TRAILS = ('ribbon', 'line', 'dots', 'stars')
CUR_SPARKS = ('auto', 'on', 'off')
BOOT_STYLES = ('gradient', 'solid', 'shimmer', 'stripe', 'dots')
BOOT_ANIMS = ('hop', 'wave', 'fade', 'pulse', 'none')
BOOT_EXITS = ('fade', 'lift', 'zoom')


def _pick(v, choices, default='m'):
    return v if v in choices else default


def _hex(v, default: str = '') -> str:
    s = str(v or '').strip()
    return s.upper() if HEX.match(s) else default


def _crop(c):
    """The part of the cover picture to show, as fractions of the picture; None for the whole of it."""
    if not isinstance(c, dict):
        return None
    try:
        x, y, w, h = (round(min(1.0, max(0.0, float(c[k]))), 4) for k in 'xywh')
    except (KeyError, TypeError, ValueError):
        return None
    w, h = min(w, 1 - x), min(h, 1 - y)
    if w < .02 or h < .02 or (w > .999 and h > .999):
        return None
    return {'x': x, 'y': y, 'w': round(w, 4), 'h': round(h, 4)}


def clean_home(cfg: dict) -> dict:
    if not isinstance(cfg, dict):
        raise ValueError('格式不对')
    name = str(cfg.get('name', '')).strip()[:30]
    if not name:
        raise ValueError('站名不能空着')
    c = cfg.get('cover') if isinstance(cfg.get('cover'), dict) else {}
    t = cfg.get('title') if isinstance(cfg.get('title'), dict) else {}
    words = c.get('words') if isinstance(c.get('words'), list) else []
    out = {
        'name': name, 'tagline': str(cfg.get('tagline', '')).strip()[:80],
        'bg': cfg.get('bg') if cfg.get('bg') in ('plain', 'image', 'cover') else 'plain',
        'cover': {'height': c.get('height') if c.get('height') in ('s', 'm', 'l') else 'm',
                  'shade': c.get('shade') if c.get('shade') in ('none', 'light', 'mid') else 'light',
                  'motion': bool(c.get('motion', True)), 'wave': bool(c.get('wave', True)),
                  'danmaku': bool(c.get('danmaku', False)), 'titles': bool(c.get('titles', True)),
                  'words': [w for w in dict.fromkeys(str(x).strip()[:24] for x in words) if w][:30],
                  'crop': _crop(c.get('crop')), 'mist': bool(c.get('mist', False)),
                  'mist_h': _pick(c.get('mist_h'), SML), 'mist_b': _pick(c.get('mist_b'), SML), 'mist_t': _pick(c.get('mist_t'), SML),
                  'reach': bool(c.get('reach', False))},
        'align': cfg.get('align') if cfg.get('align') in ('center', 'left') else 'center',
        'enter': cfg.get('enter') if cfg.get('enter') in ('pop', 'rise', 'blur', 'none') else 'pop',
        'hover': _pick(cfg.get('hover'), HOVERS, 'wave'), 'hover_amp': _pick(cfg.get('hover_amp'), SML),
        'title': {
            'style': _pick(t.get('style'), TITLE_STYLES, 'sticker'),
            'fill': _hex(t.get('fill')),
            'rim': _hex(t.get('rim')),
            'rim_w': _pick(t.get('rim_w'), SML),
            'kana': bool(t.get('kana', True)),
            'kana_fill': _hex(t.get('kana_fill')),
            'kana_rim': _hex(t.get('kana_rim')),
            'glow': _pick(t.get('glow'), GLOWS),
            'hover_color': _hex(t.get('hover_color')),
            'cap': _pick(t.get('cap'), CAPS, 'pink'),
        },
        'bg_media': cfg.get('bg_media') if isinstance(cfg.get('bg_media'), int) and media.get(cfg.get('bg_media')) else None,
        'bg_art': cfg.get('bg_art') if cfg.get('bg_art') in covers.KEYS else '',
        'blocks': [],
    }
    seen_keys, seen_types = set(), set()
    for b in (cfg.get('blocks') or [])[:30]:
        if not isinstance(b, dict) or b.get('type') not in HOME_TYPES:
            continue
        t, key = b['type'], re.sub(r'[^a-z0-9-]', '', str(b.get('key', '')))[:30] or b['type']
        if key in seen_keys or (t in UNIQUE and t in seen_types):
            continue
        seen_keys.add(key)
        seen_types.add(t)
        n = {'key': key, 'type': t, 'on': bool(b.get('on', True)), 'm': bool(b.get('m', True))}
        if t == 'latest':
            n['count'] = max(1, min(12, int(b.get('count') or 5)))
            n['style'] = b.get('style') if b.get('style') in ('rows', 'grid', 'cards') else 'cards'
        if t == 'pin':
            n['style'] = b.get('style') if b.get('style') in ('pickup', 'plain') else 'pickup'
        if t in ('text', 'quote'):
            n['text'] = str(b.get('text', '')).strip()[:500]
        if t == 'divider':
            n['style'] = b.get('style') if b.get('style') in ('dots', 'wave', 'line') else 'dots'
        if t == 'gap':
            n['size'] = b.get('size') if b.get('size') in ('s', 'm', 'l') else 'm'
        out['blocks'].append(n)
    if 'hero' not in seen_types:
        out['blocks'].insert(0, {'key': 'hero', 'type': 'hero', 'on': True, 'm': True})
    return out


def _home_payload():
    draft, live = settings.get('home_draft'), settings.get('home')
    choices = [{'id': c['id'], 'title': c['title'], 'thumb': (c['cover'] or {}).get('thumb_url') or (c['cover'] or {}).get('url'), 'pinned': c['pinned']}
               for c in posts.public_list(0, 60)]
    return {'draft': draft, 'dirty': draft != live, 'posts': choices, 'bg_media': media.get(draft.get('bg_media'))}


@bp.get('/home')
def get_home():
    return jsonify(_home_payload())


@bp.put('/home')
def put_home():
    try:
        cfg = clean_home(body().get('config'))
    except (ValueError, TypeError) as e:
        return bad(str(e) or '格式不对')
    settings.put('home_draft', cfg)
    return jsonify(_home_payload())


@bp.post('/home/publish')
def publish_home():
    settings.put('home', settings.get('home_draft'))
    return jsonify(_home_payload())


@bp.post('/home/discard')
def discard_home():
    settings.put('home_draft', settings.get('home'))
    return jsonify(_home_payload())


# ---- pages -----------------------------------------------------------------------------------------------------

def clean_cursor(raw, fallback: dict | None = None) -> dict:
    c = raw if isinstance(raw, dict) else {}
    fb = fallback if isinstance(fallback, dict) else settings.DEFAULTS['pages']['theme']['cursor']
    out = {
        'ring_on': bool(c.get('ring_on', fb.get('ring_on', True))),
        'ring_style': _pick(c.get('ring_style', fb.get('ring_style', 'disc')), CUR_RINGS, 'disc'),
        'ring_size': _pick(c.get('ring_size', fb.get('ring_size', 'm')), SML, 'm'),
        'ring_alpha': _pick(c.get('ring_alpha', fb.get('ring_alpha', 'm')), SML, 'm'),
        'ring_width': _pick(c.get('ring_width', fb.get('ring_width', 'm')), SML, 'm'),
        'stretch': bool(c.get('stretch', fb.get('stretch', True))),
        'feel': _pick(c.get('feel', fb.get('feel', 'smooth')), CUR_FEELS, 'smooth'),
        'dot_on': bool(c.get('dot_on', fb.get('dot_on', True))),
        'dot_shape': _pick(c.get('dot_shape', fb.get('dot_shape', 'circle')), CUR_DOTS, 'circle'),
        'dot_size': _pick(c.get('dot_size', fb.get('dot_size', 'm')), SML, 'm'),
        'dot_glow': bool(c.get('dot_glow', fb.get('dot_glow', True))),
        'trail_on': bool(c.get('trail_on', fb.get('trail_on', True))),
        'trail_style': _pick(c.get('trail_style', fb.get('trail_style', 'ribbon')), CUR_TRAILS, 'ribbon'),
        'trail_len': _pick(c.get('trail_len', fb.get('trail_len', 'm')), SML, 'm'),
        'ripple': bool(c.get('ripple', fb.get('ripple', True))),
        'sparks': _pick(c.get('sparks', fb.get('sparks', 'auto')), CUR_SPARKS, 'auto'),
        'morph': bool(c.get('morph', fb.get('morph', True))),
        'color_ring': _hex(c['color_ring'], '#F9DAE2') if 'color_ring' in c else _hex(fb.get('color_ring'), '#F9DAE2'),
        'color_accent': _hex(c['color_accent'], '#D6AEA8') if 'color_accent' in c else _hex(fb.get('color_accent'), '#D6AEA8'),
        'color_dot': _hex(c['color_dot'], '#FFF7F9') if 'color_dot' in c else _hex(fb.get('color_dot'), '#FFF7F9'),
        'color_trail': _hex(c['color_trail'], '') if 'color_trail' in c else _hex(fb.get('color_trail'), ''),
    }
    if not out['ring_on'] and not out['dot_on']:
        out['dot_on'] = True
    return out


def clean_boot(raw, fallback: dict | None = None) -> dict:
    b = raw if isinstance(raw, dict) else {}
    fb = fallback if isinstance(fallback, dict) else settings.DEFAULTS['pages']['theme']['boot']
    txt = str(b['text']).strip()[:24] if 'text' in b else str(fb.get('text', 'NOW LOADING')).strip()[:24]
    return {
        'text': txt,
        'style': _pick(b.get('style', fb.get('style', 'gradient')), BOOT_STYLES, 'gradient'),
        'anim': _pick(b.get('anim', fb.get('anim', 'hop')), BOOT_ANIMS, 'hop'),
        'exit': _pick(b.get('exit', fb.get('exit', 'fade')), BOOT_EXITS, 'fade'),
        'speed': _pick(b.get('speed', fb.get('speed', 'm')), SML, 'm'),
        'bar_h': _pick(b.get('bar_h', fb.get('bar_h', 'm')), SML, 'm'),
        'glow': bool(b.get('glow', fb.get('glow', True))),
        'color': _hex(b['color'], '') if 'color' in b else _hex(fb.get('color'), ''),
        'color2': _hex(b['color2'], '') if 'color2' in b else _hex(fb.get('color2'), ''),
        'bg': _hex(b['bg'], '') if 'bg' in b else _hex(fb.get('bg'), ''),
    }


def clean_pages(p: dict) -> dict:
    cur = settings.get('pages')
    if not isinstance(p, dict):
        raise ValueError('格式不对')
    b, s, lo, th = p.get('blog') or {}, p.get('search') or {}, p.get('lost') or {}, p.get('theme') or {}
    fx = th.get('fx') if isinstance(th.get('fx'), dict) else cur['theme'].get('fx', {})
    sc = th.get('scroll') if isinstance(th.get('scroll'), dict) else (cur['theme'].get('scroll') or {})
    vl = th.get('veil') if isinstance(th.get('veil'), dict) else (cur['theme'].get('veil') or {})
    base_cur = cur['theme'].get('cursor') or settings.DEFAULTS['pages']['theme']['cursor']
    cur_cfg = clean_cursor(th.get('cursor'), base_cur) if isinstance(th.get('cursor'), dict) else clean_cursor(base_cur)
    base_boot = cur['theme'].get('boot') or settings.DEFAULTS['pages']['theme']['boot']
    boot_cfg = clean_boot(th.get('boot'), base_boot) if isinstance(th.get('boot'), dict) else clean_boot(base_boot)
    out = {
        'blog': {'title': str(b.get('title', cur['blog']['title'])).strip()[:20] or '博客',
                 'per_page': max(4, min(30, int(b.get('per_page') or cur['blog']['per_page']))),
                 'view': b.get('view') if b.get('view') in ('list', 'grid') else cur['blog']['view'],
                 'years': bool(b.get('years', True))},
        'search': {'suggest': [str(x).strip()[:12] for x in (s.get('suggest') or []) if str(x).strip()][:8],
                   'kao': str(s.get('kao', '')).strip()[:20] or '(・・?)'},
        'lost': {'kao': str(lo.get('kao', '')).strip()[:30] or '(｡•́︿•̀｡)', 'text': str(lo.get('text', '')).strip()[:40] or '这一页走丢了'},
        'nav': [], 'footer': str(p.get('footer', cur['footer'])).strip()[:120],
        'theme': {'primary': _hex(th.get('primary'), '#8CC2EE'),
                  'font': th.get('font') if th.get('font') in ('sans', 'kai') else 'sans',
                  'motion': th.get('motion') if th.get('motion') in ('full', 'lite', 'off') else 'full',
                  'fx': {'hearts': bool(fx.get('hearts', True)), 'petals': bool(fx.get('petals', False)), 'boot': bool(fx.get('boot', False)), 'cursor': bool(fx.get('cursor', True))},
                  'scroll': {'mode': sc.get('mode') if sc.get('mode') in ('off', 'enter', 'both') else 'both',
                             'style': sc.get('style') if sc.get('style') in ('rise', 'zoom', 'fade') else 'rise',
                             'amp': sc.get('amp') if sc.get('amp') in ('s', 'm', 'l') else 'm'},
                  'veil': {'on': bool(vl.get('on', True)),
                           'h': vl.get('h') if vl.get('h') in ('s', 'm', 'l') else 'm',
                           'blur': vl.get('blur') if vl.get('blur') in ('0', 's', 'm', 'l') else 'm',
                           'tint': vl.get('tint') if vl.get('tint') in ('0', 's', 'm', 'l') else 'm'},
                  'cursor': cur_cfg, 'boot': boot_cfg},
    }
    seen = set()
    for n in p.get('nav') or []:
        if isinstance(n, dict) and n.get('key') in ('home', 'blog', 'search') and n['key'] not in seen:
            seen.add(n['key'])
            out['nav'].append({'key': n['key'], 'on': bool(n.get('on', True))})
    for k in ('home', 'blog', 'search'):
        if k not in seen:
            out['nav'].append({'key': k, 'on': True})
    if not any(n['on'] for n in out['nav']):
        raise ValueError('导航至少留一项')
    return out


def _pages_payload(p: dict) -> dict:
    out = json.loads(json.dumps(p))
    out['search']['used'] = posts.used_words(p['search']['suggest'])
    return out


@bp.get('/pages')
def get_pages():
    return jsonify(_pages_payload(settings.get('pages')))


@bp.put('/pages')
def put_pages():
    try:
        p = clean_pages(body())
    except (ValueError, TypeError) as e:
        return bad(str(e) or '格式不对')
    settings.put('pages', p)
    return jsonify(_pages_payload(p))


# ---- SEO -------------------------------------------------------------------------------------------------------

def _seo_payload():
    cfg = settings.get('seo')
    return {'seo': cfg, 'og': media.get(cfg.get('og_id')), 'redirects': redirects.all_items(), 'check': seo_check(),
            'sitemap_count': 2 + db.get().execute(f'SELECT COUNT(*) FROM posts WHERE {posts.VISIBLE} AND noindex = 0', (posts.now(),)).fetchone()[0]}


def seo_check() -> list:
    rows = db.get().execute(f'SELECT * FROM posts WHERE {posts.VISIBLE} ORDER BY published_at DESC', (posts.now(),)).fetchall()
    out = []
    for r in rows:
        title = r['seo_title'] or r['title']
        desc = r['seo_desc'] or r['excerpt'] or posts.excerpt_from(r['body_text'])
        out.append({'id': r['id'], 'title': r['title'], 'title_len': len(title), 'desc_len': len(desc),
                    'image': bool(r['og_id'] or r['cover_id']), 'index': not r['noindex']})
    return out


@bp.get('/seo')
def get_seo():
    return jsonify(_seo_payload())


@bp.put('/seo')
def put_seo():
    d = body()
    cur = settings.get('seo')
    tpl = str(d.get('title_tpl', cur['title_tpl'])).strip()[:80]
    if '{标题}' not in tpl:
        return bad('标题模板里要有 {标题}')
    code = re.compile(r'^[A-Za-z0-9_\-=]*$')
    out = {'title_tpl': tpl, 'desc': str(d.get('desc', cur['desc'])).strip()[:200],
           'og_id': d.get('og_id') if isinstance(d.get('og_id'), int) and media.get(d.get('og_id')) else None,
           'robots': str(d.get('robots', cur['robots']))[:2000]}
    for k in ('google', 'bing', 'baidu'):
        v = str(d.get(k, cur[k])).strip()[:100]
        if not code.match(v):
            return bad('验证码只能是字母和数字')
        out[k] = v
    settings.put('seo', out)
    return jsonify(_seo_payload())


@bp.post('/redirects')
def add_redirect():
    d = body()
    try:
        redirects.add(str(d.get('src', '')), str(d.get('dst', '')))
    except redirects.Invalid as e:
        return bad(str(e))
    return jsonify(redirects=redirects.all_items()), 201


@bp.delete('/redirects/<int:rid>')
def del_redirect(rid):
    redirects.remove(rid)
    return jsonify(redirects=redirects.all_items())


# ---- dashboard, about, backup, account -----------------------------------------------------------------------------

@bp.get('/dashboard')
def dashboard():
    con = db.get()
    home_live = settings.get('home')
    home_draft = settings.get('home_draft')
    pages_cfg = settings.get('pages')
    post_counts = posts.list_admin('all')['counts']
    total_words = con.execute('SELECT COALESCE(SUM(words), 0) FROM posts WHERE deleted_at IS NULL').fetchone()[0]
    recent_rows = con.execute('SELECT * FROM posts WHERE deleted_at IS NULL ORDER BY updated_at DESC, id DESC LIMIT 6').fetchall()
    recent_posts = []
    for r in recent_rows:
        st = posts.effective(r)
        cov = media.get(r['cover_id'])
        recent_posts.append({
            'id': r['id'], 'title': r['title'], 'slug': r['slug'], 'status': st, 'label': posts.LABEL[st],
            'date': short(r['published_at'] or r['updated_at']), 'updated': short(r['updated_at']),
            'minutes': max(1, -(-r['words'] // 300)) if r['words'] else 1,
            'words': r['words'], 'pinned': bool(r['pinned']),
            'thumb': (cov or {}).get('thumb_url') or (cov or {}).get('url'),
        })
    lib = media.library(limit=8)
    checks = seo_check()
    seo_summary = {
        'total': len(checks),
        'ok_title': sum(1 for c in checks if 10 <= c['title_len'] <= 60),
        'ok_desc': sum(1 for c in checks if 50 <= c['desc_len'] <= 160),
        'has_image': sum(1 for c in checks if c['image']),
        'indexable': sum(1 for c in checks if c['index']),
        'missing_desc': sum(1 for c in checks if c['desc_len'] < 50),
        'missing_image': sum(1 for c in checks if not c['image']),
        'sitemap_count': 2 + con.execute(f'SELECT COUNT(*) FROM posts WHERE {posts.VISIBLE} AND noindex = 0', (posts.now(),)).fetchone()[0],
        'redirects_count': con.execute('SELECT COUNT(*) FROM redirects').fetchone()[0],
    }
    db_path = Path(current_app.config['DATABASE'])
    db_bytes = sum(p.stat().st_size for p in db_path.parent.glob(db_path.name + '*') if p.is_file())
    th = pages_cfg['theme']
    return jsonify(
        version=current_app.config['VERSION'],
        uptime_days=int((time.time() - STARTED) // 86400),
        uptime_hours=int((time.time() - STARTED) // 3600),
        user=auth.current_user()['username'],
        site_name=home_live.get('name', ''),
        tagline=home_live.get('tagline', ''),
        home_bg=home_live.get('bg', 'plain'),
        home_dirty=(home_draft != home_live),
        posts={'counts': post_counts, 'total_words': total_words, 'recent': recent_posts},
        media={'counts': lib['counts'], 'bytes': lib['bytes'], 'recent': lib['items']},
        seo=seo_summary,
        theme={
            'primary': th['primary'], 'font': th['font'], 'motion': th['motion'],
            'cursor': bool((th.get('fx') or {}).get('cursor', True)),
        },
        db_bytes=db_bytes,
        media_bytes=media.total_bytes(),
        backup=backup.latest(),
    )


def changelog() -> list:
    path = Path(current_app.root_path).parent / 'CHANGELOG.md'
    if not path.exists():
        return []
    return updates.parse_changelog(path.read_text(encoding='utf-8'))


def _cached_update(repo: str, version: str):
    raw = settings.meta_get('update_cache')
    if not raw:
        return None
    try:
        data = json.loads(raw)
    except ValueError:
        return None
    if isinstance(data, dict) and data.get('repo') == repo and data.get('checked_for') == version:
        return data
    return None


@bp.get('/about')
def about():
    db_path = Path(current_app.config['DATABASE'])
    db_bytes = sum(p.stat().st_size for p in db_path.parent.glob(db_path.name + '*') if p.is_file())
    build = current_app.config['BUILD'] or time.strftime('%Y%m%d-%H%M', time.localtime(STARTED))
    ver = current_app.config['VERSION']
    repo = current_app.config['UPDATE_REPO']
    return jsonify(version=ver, build=build, uptime_days=int((time.time() - STARTED) // 86400),
                   uptime_hours=int((time.time() - STARTED) // 3600), posts=posts.stats(), db_bytes=db_bytes,
                   media_bytes=media.total_bytes(), changelog=changelog(), backup=backup.latest(),
                   python=os.sys.version.split()[0], repo=repo, repo_url=f'https://github.com/{repo}',
                   update=_cached_update(repo, ver))


@bp.post('/about/check-update')
def check_update():
    ver = current_app.config['VERSION']
    repo = current_app.config['UPDATE_REPO']
    res = updates.check_github(ver, repo)
    if res.get('ok'):
        settings.meta_put('update_cache', json.dumps(res, ensure_ascii=False))
    return jsonify(res)


@bp.post('/backup')
def make_backup():
    name = backup.create()
    return jsonify(backup=backup.latest(), url=f'/admin/api/backup/{name}')


@bp.get('/backup/<name>')
def get_backup(name):
    p = backup.path_for(name)
    if p is None:
        return bad('没有这份备份', 404)
    return send_file(p, as_attachment=True, download_name=name)


@bp.post('/account/password')
def change_password():
    d = body()
    user = db.get().execute('SELECT * FROM users WHERE id = ?', (auth.current_user()['id'],)).fetchone()
    if not check_password_hash(user['password_hash'], str(d.get('old', ''))):
        return bad('原密码不对')
    new = str(d.get('new', ''))
    err = auth.check_password_rules(new)
    if err:
        return bad(err)
    auth.set_password(user['id'], new)
    return jsonify(ok=True)
