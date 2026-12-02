"""Turn editor blocks (JSON) into safe HTML, a table of contents and plain text."""
import html
import math
import re
from html.parser import HTMLParser
from urllib.parse import urlparse

from markupsafe import Markup
from pygments import highlight
from pygments.formatters import HtmlFormatter
from pygments.lexers import TextLexer, get_lexer_by_name, guess_lexer
from pygments.util import ClassNotFound

INLINE = {'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'del', 'code', 'mark', 'a', 'br'}
RENAME = {'strong': 'b', 'em': 'i', 'strike': 's', 'del': 's'}
BLOCK_TYPES = {'p', 'h2', 'h3', 'ul', 'ol', 'todo', 'quote', 'callout', 'code', 'img', 'gallery', 'table', 'fold', 'divider', 'video'}
ICON_BULB = ('<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>')
ICON_INFO = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8h.01"/></svg>'
ICON_OK = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M8.5 12.2l2.4 2.4 4.6-4.8"/></svg>'
ICON_WARN = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/></svg>'
CALLOUT = {'tip': ICON_BULB, 'info': ICON_INFO, 'ok': ICON_OK, 'warn': ICON_WARN}
ALIGN = ('center', 'left', 'right')
ICON_VIDEO = ('<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="3"/><path d="M16 10l5-3v10l-5-3"/></svg>')
ICON_COPY = ('<svg class="i cp" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="3"/>'
             '<path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>'
             '<svg class="i chk" viewBox="0 0 24 24" hidden><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>')


def safe_url(url: str) -> str | None:
    url = (url or '').strip()
    if not url:
        return None
    if url.startswith(('/', '#')) and not url.startswith('//'):
        return url
    p = urlparse(url)
    return url if p.scheme in ('http', 'https', 'mailto') else None


def img_src(url) -> str:
    """A picture linked from elsewhere: an https address, or a path on this site. Anything else is dropped."""
    url = str(url or '').strip()[:1000]
    if not url or any(c in url for c in ' "\'<>\\') or any(ord(c) < 32 for c in url):
        return ''
    if url.startswith('/') and not url.startswith('//'):
        return url
    p = urlparse(url)
    return url if p.scheme == 'https' and p.netloc else ''


def _dim(v) -> int:
    n = _int(v, 0)
    return n if 0 < n <= 30000 else 0


def _linked(src: str, w=0, h=0) -> dict:
    """A linked picture in the shape media_lookup returns: one address, its size when the editor measured it."""
    return {'url': src, 'w': _dim(w), 'h': _dim(h), 'linked': True}


class _Inline(HTMLParser):
    """Keeps a small set of inline tags; everything else becomes plain text."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out, self.stack = [], []

    def handle_starttag(self, tag, attrs):
        tag = RENAME.get(tag, tag)
        if tag not in INLINE:
            if tag in ('div', 'p') and self.out:
                self.out.append('<br>')
            return
        if tag == 'br':
            self.out.append('<br>')
            return
        if tag == 'a':
            href = safe_url(dict(attrs).get('href', ''))
            if not href:
                self.stack.append(None)
                return
            ext = href.startswith(('http://', 'https://'))
            self.out.append(f'<a href="{html.escape(href, quote=True)}"' + (' target="_blank" rel="noopener"' if ext else '') + '>')
            self.stack.append('a')
            return
        self.out.append(f'<{tag}>')
        self.stack.append(tag)

    def handle_endtag(self, tag):
        tag = RENAME.get(tag, tag)
        if tag not in INLINE or tag == 'br':
            return
        while self.stack:
            t = self.stack.pop()
            if t:
                self.out.append(f'</{t}>')
            if t == tag or t is None:
                break

    def handle_startendtag(self, tag, attrs):
        if tag == 'br':
            self.out.append('<br>')

    def handle_data(self, data):
        self.out.append(html.escape(data, quote=False))

    def result(self):
        while self.stack:
            t = self.stack.pop()
            if t:
                self.out.append(f'</{t}>')
        s = ''.join(self.out)
        return re.sub(r'(<br>)+$', '', s)


def clean_inline(value: str) -> str:
    p = _Inline()
    p.feed(str(value or ''))
    p.close()
    return p.result()


def plain(value: str) -> str:
    return html.unescape(re.sub(r'<[^>]+>', '', clean_inline(value).replace('<br>', ' '))).strip()


def _code(code: str, lang: str) -> str:
    try:
        lexer = get_lexer_by_name(lang) if lang else guess_lexer(code)
    except ClassNotFound:
        lexer = TextLexer()
    if len(code) > 20000:
        lexer = TextLexer()
    return highlight(code, lexer, HtmlFormatter(nowrap=True)).rstrip('\n')


def _img(media: dict | None, alt: str, px: int = 760, style: str = '') -> str:
    if not media:
        return ''
    alt = html.escape(alt or media.get('alt') or '', quote=True)
    if media.get('linked'):
        size = f' width="{media["w"]}" height="{media["h"]}"' if media['w'] and media['h'] else ''
        return (f'<img src="{html.escape(media["url"], quote=True)}" alt="{alt}"{size}{style} loading="lazy" decoding="async" '
                'referrerpolicy="no-referrer">')
    srcset = f' srcset="{media["thumb_url"]} 640w, {media["url"]} {media["w"]}w" sizes="(max-width: 760px) 100vw, {px}px"' if media.get('thumb_url') else ''
    return (f'<img src="{media["url"]}"{srcset} alt="{alt}" '
            f'width="{media["w"]}" height="{media["h"]}" loading="lazy" decoding="async">')


def _framed(m: dict, crop: dict) -> tuple:
    """A crop of a linked picture, made by framing the whole of it (there is no file of ours to cut): the box takes the
    shape of the crop and the picture is sized and moved inside it. Returns (box style, picture style)."""
    box = f' style="aspect-ratio:{crop["w"] * m["w"] / (crop["h"] * m["h"]):.4f}"'
    pic = (f' style="width:{100 / crop["w"]:.3f}%;left:{-crop["x"] / crop["w"] * 100:.3f}%;'
           f'top:{-crop["y"] / crop["h"] * 100:.3f}%"')
    return box, pic


def clean_crop(c) -> dict | None:
    """A crop as fractions of the original image, or None for the whole image."""
    if not isinstance(c, dict):
        return None
    try:
        x, y, w, h = (float(c.get(k)) for k in ('x', 'y', 'w', 'h'))
    except (TypeError, ValueError):
        return None
    if any(v != v or v in (float('inf'), float('-inf')) for v in (x, y, w, h)):
        return None
    x, y = min(max(x, 0.0), 0.98), min(max(y, 0.0), 0.98)
    w, h = min(max(w, 0.02), 1.0 - x), min(max(h, 0.02), 1.0 - y)
    if x < 0.001 and y < 0.001 and w > 0.999 and h > 0.999:
        return None
    return {'x': round(x, 4), 'y': round(y, 4), 'w': round(w, 4), 'h': round(h, 4)}


def _int(v, default: int) -> int:
    try:
        return int(v)
    except (TypeError, ValueError):
        return default


def normalize(blocks) -> list:
    """Drop unknown blocks and fields; keep the shapes the editor and renderer agree on."""
    out = []
    if not isinstance(blocks, list):
        return out
    for b in blocks[:2000]:
        if not isinstance(b, dict) or b.get('type') not in BLOCK_TYPES:
            continue
        t = b['type']
        n = {'type': t}
        if t in ('p', 'quote', 'callout'):
            n['html'] = clean_inline(b.get('html', ''))
            if t == 'callout':
                n['style'] = b.get('style') if b.get('style') in CALLOUT else 'tip'
        elif t in ('h2', 'h3'):
            n['text'] = plain(b.get('text', b.get('html', '')))[:200]
        elif t in ('ul', 'ol'):
            n['items'] = [clean_inline(x) for x in (b.get('items') or [])[:500] if isinstance(x, str)]
        elif t == 'todo':
            n['items'] = [{'html': clean_inline(x.get('html', '')), 'done': bool(x.get('done'))} for x in (b.get('items') or [])[:500] if isinstance(x, dict)]
        elif t == 'code':
            n['code'] = str(b.get('code', ''))[:50000]
            n['lang'] = re.sub(r'[^a-z0-9+#-]', '', str(b.get('lang', '')).lower())[:20]
        elif t == 'img':
            n['media'] = b.get('media') if isinstance(b.get('media'), int) and not isinstance(b.get('media'), bool) else None
            src = '' if n['media'] else img_src(b.get('src'))
            if src:
                n['src'], n['w'], n['h'] = src, _dim(b.get('w')), _dim(b.get('h'))
            n['caption'] = clean_inline(b.get('caption', ''))
            n['alt'] = plain(b.get('alt', ''))[:200]
            size = max(20, min(100, round(_int(b.get('size'), 100) / 5) * 5))
            n['size'] = size
            n['align'] = b.get('align') if b.get('align') in ALIGN else 'center'
            n['wrap'] = bool(b.get('wrap')) and size <= 70 and n['align'] != 'center'
            n['wide'] = bool(b.get('wide')) and size == 100
            n['crop'] = clean_crop(b.get('crop'))
        elif t == 'gallery':
            # pictures from the library by id, linked ones as {src, w, h}
            items = []
            for m in (b.get('media') or [])[:200]:
                if isinstance(m, int) and not isinstance(m, bool):
                    items.append(m)
                elif isinstance(m, dict) and img_src(m.get('src')):
                    items.append({'src': img_src(m.get('src')), 'w': _dim(m.get('w')), 'h': _dim(m.get('h'))})
            n['media'] = items[:24]
            n['cols'] = _int(b.get('cols'), 3) if _int(b.get('cols'), 3) in (2, 3, 4) else 3
        elif t == 'table':
            rows = b.get('rows') or []
            n['rows'] = [[clean_inline(c) for c in r[:12] if isinstance(c, str)] for r in rows[:100] if isinstance(r, list)]
            n['head'] = bool(b.get('head', True))
        elif t == 'fold':
            n['summary'] = plain(b.get('summary', ''))[:200]
            n['html'] = clean_inline(b.get('html', ''))
        elif t == 'divider':
            n['style'] = b.get('style') if b.get('style') in ('dots', 'wave', 'line') else 'dots'
        elif t == 'video':
            n['url'] = safe_url(b.get('url', '')) or ''
        out.append(n)
    return out


def render(blocks: list, media_lookup, variant=None) -> dict:
    """media_lookup(id) -> dict(url, thumb_url, w, h, alt) or None; variant(id, crop) -> the same for a cropped copy."""
    parts, toc, texts = [], [], []
    h = 0
    for b in normalize(blocks):
        t = b['type']
        if t == 'p':
            if b['html']:
                parts.append(f'<p>{b["html"]}</p>')
                texts.append(plain(b['html']))
        elif t in ('h2', 'h3'):
            if b['text']:
                h += 1
                parts.append(f'<{t} id="h-{h}">{html.escape(b["text"])}</{t}>')
                if t == 'h2':
                    toc.append({'id': f'h-{h}', 'text': b['text']})
                texts.append(b['text'])
        elif t in ('ul', 'ol'):
            items = [x for x in b['items'] if x]
            if items:
                parts.append(f'<{t}>' + ''.join(f'<li>{x}</li>' for x in items) + f'</{t}>')
                texts.extend(plain(x) for x in items)
        elif t == 'todo':
            items = [x for x in b['items'] if x['html']]
            if items:
                parts.append('<ul class="todo">' + ''.join(f'<li{" class=\"done\"" if x["done"] else ""}>{x["html"]}</li>' for x in items) + '</ul>')
                texts.extend(plain(x['html']) for x in items)
        elif t == 'quote':
            if b['html']:
                parts.append(f'<blockquote>{b["html"]}</blockquote>')
                texts.append(plain(b['html']))
        elif t == 'callout':
            if b['html']:
                parts.append(f'<div class="callout callout--{b["style"]}">{CALLOUT[b["style"]]}<div>{b["html"]}</div></div>')
                texts.append(plain(b['html']))
        elif t == 'code':
            if b['code'].strip():
                lang = f' data-lang="{b["lang"]}"' if b['lang'] else ''
                parts.append(f'<div class="code"{lang}><button class="copy" type="button">{ICON_COPY}<span>复制</span></button>'
                             f'<pre><code>{_code(b["code"], b["lang"])}</code></pre></div>')
        elif t == 'img':
            m, framed = None, None
            if b['media']:
                m = variant(b['media'], b['crop']) if (variant and b['crop']) else media_lookup(b['media'])
            elif b.get('src'):
                m = _linked(b['src'], b['w'], b['h'])
                if b['crop'] and m['w'] and m['h']:
                    framed = _framed(m, b['crop'])
            if m:
                cap = f'<figcaption>{b["caption"]}</figcaption>' if b['caption'] else ''
                cls, style, px = ['fig'], '', 760
                if b['wide']:
                    cls.append('fig--wide')
                    px = 1080
                elif b['size'] < 100:
                    cls.append(f'fig--{b["align"]}')
                    if b['wrap']:
                        cls.append('fig--wrap')
                    style = f' style="--w:{b["size"]}%"'
                    px = round(760 * b['size'] / 100)
                alt = b['alt'] or plain(b['caption'])
                if framed:
                    pic = f'<div class="art pic crop-view"{framed[0]}>{_img(m, alt, px, framed[1])}</div>'
                else:
                    pic = f'<div class="art pic" data-zoom>{_img(m, alt, px)}</div>'
                parts.append(f'<figure class="{" ".join(cls)}"{style}>{pic}{cap}</figure>')
                if b['caption']:
                    texts.append(plain(b['caption']))
        elif t == 'gallery':
            ms = [m for m in (media_lookup(i) if isinstance(i, int) else _linked(i['src'], i['w'], i['h']) for i in b['media']) if m]
            if ms:
                parts.append(f'<div class="gal gal--{b["cols"]}">' + ''.join(f'<div class="art pic" data-zoom>{_img(m, "", 400)}</div>' for m in ms) + '</div>')
        elif t == 'table':
            rows = [r for r in b['rows'] if any(c for c in r)]
            if rows:
                head = '<thead><tr>' + ''.join(f'<th>{c}</th>' for c in rows[0]) + '</tr></thead>' if b['head'] else ''
                body = ''.join('<tr>' + ''.join(f'<td>{c}</td>' for c in r) + '</tr>' for r in (rows[1:] if b['head'] else rows))
                parts.append(f'<div class="tbl"><table>{head}<tbody>{body}</tbody></table></div>')
                texts.extend(plain(c) for r in rows for c in r)
        elif t == 'fold':
            if b['summary'] or b['html']:
                parts.append(f'<details class="fold"><summary>{html.escape(b["summary"] or "展开")}</summary><p>{b["html"]}</p></details>')
                texts.append(b['summary'])
                texts.append(plain(b['html']))
        elif t == 'divider':
            parts.append(f'<div class="dv dv--{b["style"]}" role="separator"></div>')
        elif t == 'video':
            if b['url']:
                host = urlparse(b['url']).netloc or b['url']
                parts.append(f'<a class="video" href="{html.escape(b["url"], quote=True)}" target="_blank" rel="noopener">{ICON_VIDEO}<span>{html.escape(host)}</span></a>')
    text = '\n'.join(x for x in texts if x)
    chars = len(re.sub(r'\s', '', text))
    return {
        'html': Markup('\n'.join(parts)),
        'toc': toc,
        'text': text,
        'words': chars,
        'minutes': max(1, math.ceil(chars / 300)) if chars else 1,
    }


def excerpt_from(text: str, n: int = 80) -> str:
    one = re.sub(r'\s+', ' ', text or '').strip()
    return one if len(one) <= n else one[:n].rstrip() + '…'
