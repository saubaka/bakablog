import sys, glob, os
from PIL import Image, ImageChops
d = sys.argv[1]
worst = 0
for old in sorted(glob.glob(os.path.join(d, 'old_*.png'))):
    new = old.replace('/old_', '/new_')
    if not os.path.exists(new): print('missing', new); continue
    a, b = Image.open(old).convert('RGB'), Image.open(new).convert('RGB')
    if a.size != b.size: print('size differs', old); continue
    diff = ImageChops.difference(a, b)
    hist = diff.convert('L').histogram()
    mx = max(i for i, v in enumerate(hist) if v)
    n2 = sum(hist[3:]); n8 = sum(hist[9:])
    worst = max(worst, mx)
    print(f'{os.path.basename(old)[4:]:34} max {mx:3}  px>2: {n2:7}  px>8: {n8:6}')
    if mx > 8:
        bbox = diff.convert('L').point(lambda v: 255 if v > 8 else 0).getbbox(); print('   where >8:', bbox)
print('worst', worst)
