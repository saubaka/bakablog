"""Every frame of a WebKit recording (run.sh) between two times, side by side with their times.
.venv/bin/python qa/perf/webkit/sheet.py <dir> <out.png> <from ms> <to ms> [columns] [width]"""
import glob
import os
import sys

from PIL import Image, ImageDraw

d, out, a, b = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
cols = int(sys.argv[5]) if len(sys.argv) > 5 else 6
W = int(sys.argv[6]) if len(sys.argv) > 6 else 300
fs = sorted((int(os.path.basename(f)[:-4]), f) for f in glob.glob(d + '/*.jpg'))
sel = [(t, Image.open(f).convert('RGB')) for t, f in fs if a <= t <= b]
if not sel:
    sys.exit('no frames in that range')
w, h = sel[0][1].size
H = int(h * W / w)
s = Image.new('RGB', ((W + 4) * cols, (H + 16) * ((len(sel) + cols - 1) // cols)), 'white')
dr = ImageDraw.Draw(s)
for k, (t, im) in enumerate(sel):
    x, y = (k % cols) * (W + 4), (k // cols) * (H + 16)
    s.paste(im.resize((W, H)), (x, y + 16))
    dr.text((x + 2, y + 2), f'{t} ms', fill='black')
s.save(out)
print(out, len(sel), 'frames')
