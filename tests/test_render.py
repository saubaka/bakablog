from app.render import clean_inline, excerpt_from, normalize, render


def test_inline_keeps_allowed_tags_and_drops_the_rest():
    out = clean_inline('<b>粗</b><script>alert(1)</script><i onclick="x()">斜</i><span style="color:red">普通</span>')
    assert '<b>粗</b>' in out and '<i>斜</i>' in out and '普通' in out
    assert 'script' not in out.lower() and 'onclick' not in out and 'span' not in out
    assert 'alert(1)' in out  # the text stays, harmless, escaped


def test_links_only_safe_schemes():
    assert 'href' not in clean_inline('<a href="javascript:alert(1)">x</a>')
    out = clean_inline('<a href="https://example.com">x</a>')
    assert 'href="https://example.com"' in out and 'rel="noopener"' in out
    assert 'href="/post/a"' in clean_inline('<a href="/post/a">x</a>')


def test_text_is_escaped():
    assert clean_inline('1 < 2 & 3') == '1 &lt; 2 &amp; 3'


def test_render_blocks_toc_and_text():
    blocks = [
        {'type': 'p', 'html': '你好 <b>世界</b>'},
        {'type': 'h2', 'text': '第一节'},
        {'type': 'code', 'lang': 'python', 'code': 'print("<x>")'},
        {'type': 'h2', 'text': '第二节'},
        {'type': 'ul', 'items': ['一', '二']},
        {'type': 'todo', 'items': [{'html': '买咖啡', 'done': True}]},
        {'type': 'divider', 'style': 'wave'},
        {'type': 'video', 'url': 'javascript:alert(1)'},
        {'type': 'nope', 'html': 'x'},
    ]
    out = render(blocks, lambda i: None)
    html = str(out['html'])
    assert [t['text'] for t in out['toc']] == ['第一节', '第二节']
    assert 'id="h-1"' in html and 'id="h-2"' in html
    assert '&lt;x&gt;' in html and '<script' not in html
    assert 'class="done"' in html and 'dv--wave' in html
    assert 'javascript' not in html
    assert out['words'] > 0 and out['minutes'] == 1


def test_normalize_drops_unknown_and_clamps():
    n = normalize([{'type': 'img', 'media': 'x'}, {'type': 'divider', 'style': 'zig'}, 'junk'])
    assert n == [{'type': 'img', 'media': None, 'caption': '', 'alt': '', 'size': 100, 'align': 'center', 'wrap': False, 'wide': False, 'crop': None},
                 {'type': 'divider', 'style': 'dots'}]


def test_excerpt():
    assert excerpt_from('短') == '短'
    assert excerpt_from('字' * 100, 10).endswith('…')
