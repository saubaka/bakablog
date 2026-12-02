"""flask --app wsgi <command>: create-admin, seed, backup."""
import getpass
import io
import math

import click
from PIL import Image, ImageDraw

from . import auth, backup, db, media, posts, sample, settings

# the site palette: light blue first, soft grey, white, and the white-pink of the reference panel's background as a touch
B50, B100, B200, B300, B400, B500 = (246, 250, 254), (234, 244, 252), (217, 236, 250), (193, 223, 246), (168, 210, 243), (140, 194, 238)
K50, K100, K200, K300 = (253, 248, 249), (251, 240, 243), (250, 234, 239), (245, 221, 229)
P, PS, A1, A1S, A2, A2S, W, BG = B500, B100, K300, K100, B300, K50, (255, 255, 255), (248, 246, 247)


def _sparkle(d, x, y, s, fill):
    pts = []
    for i in range(8):
        r = s if i % 2 == 0 else s * .22
        a = i * math.pi / 4 - math.pi / 2
        pts.append((x + r * math.cos(a), y + r * math.sin(a)))
    d.polygon(pts, fill=fill)


def art(n: int) -> bytes:
    """Abstract covers in the site's colors, 1600x1000."""
    s = 4
    img = Image.new('RGB', (400 * s, 250 * s), BG)
    d = ImageDraw.Draw(img)
    c = lambda x, y, r, f: d.ellipse(((x - r) * s, (y - r) * s, (x + r) * s, (y + r) * s), fill=f)
    if n == 1:
        img.paste(PS, (0, 0, 400 * s, 250 * s)); c(330, 40, 120, A2S); c(90, 260, 130, B400)
        for x, y, r in ((96, 76, 20), (168, 128, 11), (252, 84, 30), (300, 176, 15), (206, 196, 8), (52, 166, 7)):
            c(x, y, r, B50)
        c(350, 206, 16, A1)
    elif n == 2:
        img.paste(A1S, (0, 0, 400 * s, 250 * s)); c(200, 158, 74, A1)
        d.rectangle((0, 160 * s, 400 * s, 250 * s), fill=PS)
        for k in range(0, 400, 40):
            c(k + 20, 162, 22, A1S)
        d.rectangle((0, 192 * s, 400 * s, 250 * s), fill=B300)
        for x0, x1, y in ((146, 190, 206), (216, 250, 206), (112, 178, 230), (210, 286, 230)):
            d.rounded_rectangle((x0 * s, (y - 3) * s, x1 * s, (y + 3) * s), radius=3 * s, fill=W)
        _sparkle(d, 320 * s, 60 * s, 12 * s, W)
    elif n == 3:
        for x in range(0, 400, 22):
            for y in range(0, 250, 22):
                c(x + 3, y + 3, 2.4, PS)
        for x0, y0, w, f in ((64, 70, 156, P), (64, 110, 96, A1), (176, 110, 130, A2), (64, 150, 200, PS)):
            d.rounded_rectangle((x0 * s, y0 * s, (x0 + w) * s, (y0 + 24) * s), radius=12 * s, fill=f)
        d.ellipse((294 * s, 40 * s, 342 * s, 88 * s), outline=P, width=5 * s)
        d.line((336 * s, 82 * s, 354 * s, 100 * s), fill=P, width=5 * s)
    elif n == 4:
        img.paste(A2S, (0, 0, 400 * s, 250 * s))
        for r, a in ((134, 60), (98, 90), (62, 130)):
            d.ellipse(((200 - r) * s, (126 - r) * s, (200 + r) * s, (126 + r) * s), outline=(B200, B300, B400)[[60, 90, 130].index(a)], width=5 * s)
        d.rounded_rectangle((132 * s, 100 * s, 268 * s, 152 * s), radius=26 * s, fill=P)
        d.rounded_rectangle((152 * s, 114 * s, 196 * s, 124 * s), radius=5 * s, fill=B200)
        _sparkle(d, 300 * s, 70 * s, 12 * s, A1); _sparkle(d, 104 * s, 82 * s, 8 * s, A1)
    elif n == 5:
        img.paste(PS, (0, 0, 400 * s, 250 * s)); c(330, 60, 70, A1S)
        for y0, w, f in ((178, 224, P), (140, 190, A1), (100, 172, A2), (66, 120, B50)):
            d.rounded_rectangle(((200 - w / 2) * s, y0 * s, (200 + w / 2) * s, (y0 + 34) * s), radius=11 * s, fill=f)
    elif n == 6:
        img.paste(P, (0, 0, 400 * s, 250 * s))
        pts = [(40 + t * 3.28, 200 - 110 * math.sin(t / 100 * math.pi * 1.2) * (1 - t / 160)) for t in range(0, 101)]
        for i, (x, y) in enumerate(pts):
            if i % 4 == 0:
                c(x, y, 3, W)
        c(40, 200, 10, A1); c(368, 92, 10, W)
        _sparkle(d, 110 * s, 60 * s, 7 * s, W); _sparkle(d, 280 * s, 210 * s, 6 * s, W)
    elif n == 7:
        img.paste(A1S, (0, 0, 400 * s, 250 * s)); c(200, 125, 92, W); c(200, 125, 64, A1); c(200, 125, 50, B400)
        d.rounded_rectangle((282 * s, 114 * s, 322 * s, 136 * s), radius=11 * s, fill=W)
        _sparkle(d, 96 * s, 64 * s, 8 * s, P)
    else:
        img.paste(A2S, (0, 0, 400 * s, 250 * s)); c(120, 150, 96, PS)
        _sparkle(d, 120 * s, 150 * s, 38 * s, P); _sparkle(d, 286 * s, 82 * s, 17 * s, A1); _sparkle(d, 320 * s, 176 * s, 11 * s, W)
    buf = io.BytesIO()
    img.save(buf, 'PNG')
    buf.seek(0)
    return buf


def banner():
    """A pale blue sky with clouds and a white-pink haze, standing in for the cover illustration (2400x1100)."""
    import random
    from PIL import ImageChops, ImageFilter
    rnd = random.Random(11)
    w, h = 2400, 1100
    stops = [(0, B400), (.36, B300), (.64, B200), (.84, (240, 240, 249)), (1, K100)]
    col = Image.new('RGB', (1, h))
    for y in range(h):
        t = y / h
        for (a, ca), (b, cb) in zip(stops, stops[1:]):
            if a <= t <= b:
                k = (t - a) / (b - a)
                col.putpixel((0, y), tuple(int(ca[i] + (cb[i] - ca[i]) * k) for i in range(3)))
                break
    img = col.resize((w, h)).convert('RGBA')
    sx, sy = 1880, -120
    rays = Image.new('RGBA', (w, h), (255, 255, 255, 0))
    rd = ImageDraw.Draw(rays)
    for k in range(9):
        a, sp = math.radians(100 + k * 9 + rnd.uniform(-2, 2)), math.radians(rnd.uniform(1.2, 2.6))
        rd.polygon([(sx, sy), (sx + 2600 * math.cos(a - sp), sy + 2600 * math.sin(a - sp)), (sx + 2600 * math.cos(a + sp), sy + 2600 * math.sin(a + sp))], fill=(255, 255, 255, rnd.randint(18, 34)))
    img = Image.alpha_composite(img, rays.filter(ImageFilter.GaussianBlur(14)))
    glow = Image.new('RGBA', (w, h), (255, 244, 248, 0))
    gd = ImageDraw.Draw(glow)
    for r, a in ((520, 40), (340, 70), (200, 120), (110, 200), (60, 255)):
        gd.ellipse((sx - r, 60 - r, sx + r, 60 + r), fill=(255, 244, 248, a))
    img = Image.alpha_composite(img, glow.filter(ImageFilter.GaussianBlur(40)))
    for cx, cy, cw, ch, seed in ((380, 900, 900, 340, 1), (2050, 960, 1000, 320, 2), (1220, 1040, 760, 220, 3), (900, 420, 340, 96, 4), (1520, 300, 260, 70, 5), (300, 360, 300, 80, 6)):
        cr = random.Random(seed)
        lay = Image.new('RGBA', (w, h), (255, 255, 255, 0))
        ld = ImageDraw.Draw(lay)
        puffs = []
        for _ in range(int(cw / 24)):
            x = cx + cr.uniform(-cw / 2, cw / 2)
            edge = 1 - abs(x - cx) / (cw / 2)
            r = cr.uniform(.35, .65) * ch * (.45 + .75 * edge)
            puffs.append((x, cy - r * cr.uniform(.15, .75) - edge * ch * .35, r))
        puffs.sort(key=lambda p: p[1])
        for x, y, r in puffs:
            ld.ellipse((x - r, y - r + r * .2, x + r, y + r + r * .2), fill=(228, 235, 244, 255))
        for x, y, r in puffs:
            ld.ellipse((x - r * .9, y - r * .98, x + r * .9, y + r * .82), fill=(255, 255, 255, 255))
        fade = Image.new('L', (1, h))
        for y in range(h):
            fade.putpixel((0, y), 255 if y < cy else max(0, 255 - int((y - cy) / (ch * .4) * 255)))
        lay.putalpha(ImageChops.multiply(lay.getchannel('A'), fade.resize((w, h))))
        img = Image.alpha_composite(img, lay.filter(ImageFilter.GaussianBlur(1.6)))
    sp = Image.new('RGBA', (w, h), (255, 255, 255, 0))
    sd = ImageDraw.Draw(sp)
    for _ in range(70):
        _sparkle(sd, rnd.randint(0, w), rnd.randint(0, int(h * .7)), rnd.uniform(4, 12), (255, 255, 255, rnd.randint(150, 240)))
    img = Image.alpha_composite(img, sp)
    buf = io.BytesIO()
    img.convert('RGB').save(buf, 'JPEG', quality=90)
    buf.seek(0)
    return buf


SPRING = [
    {'type': 'p', 'html': '按钮被按下的那一瞬间，如果它只是换了个颜色，手指会觉得有点空，像按在一块玻璃上，不知道它到底听见了没有。'},
    {'type': 'p', 'html': '这周给 BLOG 的按钮加了一点弹性：按下去会扁一点，松手会弹一下。改动只有十几行，整个页面却一下子<b>活了</b>。'},
    {'type': 'h2', 'text': '先让它被压扁'},
    {'type': 'p', 'html': '压扁不是缩小。横向缩得少一点，纵向缩得多一点，看起来就像真的被手指按住了。'},
    {'type': 'code', 'lang': 'css', 'code': '/* 按下时扁一点 */\n.btn:active {\n  transform: scale(.93, .88);\n  transition-duration: 120ms;\n}\n\n/* 松手时交给弹簧 */\n.btn {\n  transition: transform 980ms var(--spring);\n}'},
    {'type': 'callout', 'html': '按下要快，<code>120ms</code> 就够；回弹要慢，留给弹簧去做。'},
    {'type': 'h2', 'text': '再让它弹回来'},
    {'type': 'p', 'html': '回弹用的是一条弹簧曲线：先冲过头一点，再晃两下停住。现在 CSS 可以直接用 <code>linear()</code> 写出这种曲线，不需要任何脚本。'},
    {'type': 'quote', 'html': '好的动效像一句“嗯，收到”，说完就安静下来。'},
    {'type': 'h2', 'text': '别让每个按钮都在跳'},
    {'type': 'p', 'html': '弹性很可爱，但用多了会累。我给自己定了三条：'},
    {'type': 'ul', 'items': ['只有手指碰到的东西才会弹。', '一屏最多一个会自己动的地方。', '系统设置了减少动态效果，就全部安静下来。']},
]
SEED = [
    ('soda', '夏天最后一瓶汽水', '2026-11-12', 1, '冰箱最里面还剩一瓶，拧开的时候，气泡声比想象中响。'),
    ('fts', '用 SQLite 做中文全文搜索', '2026-11-08', 3, 'trigram 分词、两个字时的退路，和一次把索引建歪的经历。'),
    ('spring', '给按钮加一点弹性', '2026-11-03', 4, '按下去会扁一点，松手会弹一下，手指就知道它被听见了。'),
    ('sunset', '周末去海边看日落', '2026-10-27', 2, '风很大，云很少，太阳掉进海里只用了四分钟。'),
    ('books', '一个人的读书会：十月', '2026-10-20', 5, '三本小说，一本讲字体的书，还有一本没看完。'),
    ('docker', '把 BLOG 塞进一个容器', '2026-10-14', 0, '一个镜像，一条命令，换服务器的时候不用再翻记忆。'),
    ('coffee', '手冲咖啡的第 30 天', '2026-10-06', 7, '水温、研磨度和耐心，三样里我最缺的是最后一样。'),
    ('letter', '写给半年后的自己', '2026-09-28', 8, '希望那时候的你，还记得现在为什么开始写。'),
    ('color', '颜色是怎么让人舒服的', '2026-09-15', 0, '饱和度低一点，明度近一点，留白多一点。'),
    ('run', '城市夜跑地图', '2026-09-02', 6, '沿着河跑了一圈，路灯比星星多。'),
    ('fonts', '圆体为什么可爱', '2026-08-21', 0, '圆头的笔画，让每个字都像被摸过一样。'),
    ('notes', '八月的碎碎念', '2026-08-05', 0, '热，困，想吃西瓜。'),
]


def register(app):
    @app.cli.command('create-admin')
    @click.argument('username')
    @click.option('--password', envvar='BLOG_ADMIN_PASSWORD', default=None)
    def create_admin(username, password):
        """Create the administrator (only when there is none)."""
        if auth.has_admin():
            raise click.ClickException('已经有管理员了')
        password = password or getpass.getpass('密码：')
        err = auth.check_password_rules(password)
        if err:
            raise click.ClickException(err)
        auth.create_admin(username, password)
        click.echo('管理员已创建')

    @app.cli.command('seed')
    @click.option('--danmaku', is_flag=True, help='也打开首页大封面上的弹幕（QA 用）')
    def seed(danmaku):
        """Fill an empty database with sample posts and covers (for local preview and QA). Danmaku stays off, as on a
        new site, unless --danmaku."""
        con = db.get()
        # the post a new site starts with does not count
        if con.execute('SELECT COUNT(*) FROM posts WHERE id != ?', (sample.post_id(),)).fetchone()[0]:
            raise click.ClickException('库里已经有文章了')
        covers = {n: media.save_upload(art(n), name=f'cover-{n}.png')['id'] for n in range(1, 9)}
        figure = media.save_upload(art(4), name='spring-figure.png')['id']
        for slug, title, day, n, excerpt in SEED:
            pid = posts.create(title)
            blocks = SPRING + [{'type': 'img', 'media': figure, 'caption': '回弹时会冲过头大约两成'}] if slug == 'spring' else [
                {'type': 'p', 'html': excerpt}, {'type': 'p', 'html': '这是一篇示例文章，用来看列表、搜索和文章页的样子。'}]
            posts.save(pid, {'slug': slug, 'excerpt': excerpt, 'blocks': blocks, 'cover_id': covers.get(n),
                             'published_at': f'{day}T09:00'}, kind='none')
            posts.publish(pid)
        posts.pin(posts.public_get('spring')[0]['id'], True)
        for title, slug, status in (('十二月想做的几件事', 'december', 'draft'), ('楼下的猫换了新项圈', 'cat', 'draft'),
                                    ('旧版本的设计稿', 'old-design', 'unlisted'), ('新年第一篇', 'new-year', 'scheduled')):
            pid = posts.create(title)
            posts.save(pid, {'slug': slug, 'blocks': [{'type': 'p', 'html': '还没写完。'}], 'excerpt': '还没写完。',
                             'published_at': '2027-01-01T00:00' if status == 'scheduled' else '2026-07-30T09:00'}, kind='none')
            if status in ('scheduled', 'unlisted'):
                posts.publish(pid)
            if status == 'unlisted':
                posts.bulk([pid], 'unlist')
        sky = media.save_upload(banner(), name='cover-sky.jpg')
        for key in ('home', 'home_draft'):
            cfg = settings.get(key)
            cfg.update(bg='cover', bg_media=sky['id'])
            cfg['cover'].update(danmaku=danmaku)
            settings.put(key, cfg)
        click.echo('示例内容已写入')

    @app.cli.command('backup')
    def make_backup():
        """Write a backup zip into the backups folder."""
        click.echo(backup.create())

    @app.cli.command('setup-token')
    def show_token():
        """Print the one-time setup token (only before an admin exists)."""
        if auth.has_admin():
            raise click.ClickException('已经有管理员了')
        click.echo(auth.setup_token())
