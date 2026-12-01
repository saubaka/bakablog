"""Timeline of a WebKit recording (run.sh): the frames come only when something changed, named by ms since the start.
Groups the changes into bursts (one per step) and prints, for each, the biggest one-frame changes (mean level change
over the page, browser bar left out) and how many gaps over 40 ms it had. A step that is smooth changes a little every
frame; a cut or a pop is one frame with a big change; a stall is a gap. Scrolling the page and cards moving between
list and grid also make big one-frame changes, which are no flash.
.venv/bin/python qa/perf/webkit/timeline.py <dir>"""
import glob
import os
import sys

from PIL import Image, ImageChops

d = sys.argv[1]
fs = sorted((int(os.path.basename(f)[:-4]), f) for f in glob.glob(d + '/*.jpg'))


def small(f):
    im = Image.open(f).convert('L')
    w, h = im.size
    return im.crop((0, int(h * .09), w, h)).resize((96, 96), Image.BOX)


prev, rows = None, []
for t, f in fs:
    im = small(f)
    if prev is not None:
        rows.append((t, t - prev[0], round(sum(ImageChops.difference(prev[1], im).tobytes()) / 9216, 1)))
    prev = (t, im)
bursts, cur = [], []
for r in rows:
    if r[2] < .15:
        continue
    if cur and r[0] - cur[-1][0] > 400:
        bursts.append(cur)
        cur = []
    cur.append(r)
if cur:
    bursts.append(cur)
for b in bursts:
    gaps = [r[1] for r in b[1:]]
    top = sorted(b, key=lambda r: -r[2])[:3]
    print(f'{b[0][0]}–{b[-1][0]} ms  frames {len(b)}  biggest {[(t, c) for t, _, c in top]}  gaps>40ms {sum(1 for g in gaps if g > 40)}')
