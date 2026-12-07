# usage: cells.py out_prefix start_index sheet1.png sheet2.png ...
import sys, numpy as np
from PIL import Image
from scipy import ndimage
import os
RATIO=float(os.environ.get('RATIO','0.833'))
pre, idx = sys.argv[1], int(sys.argv[2])
for f in sys.argv[3:]:
    im = np.asarray(Image.open(f).convert('RGB')).astype(np.int16)
    H, W = im.shape[:2]
    for r in range(2):
        for c in range(3):
            x0, x1 = round(c*W/3)+2, round((c+1)*W/3)-2
            y0, y1 = round(r*H/2)+1, round(r*H/2 + H/2*RATIO)-1
            cell = im[y0:y1, x0:x1]
            # whiteness -> alpha
            d = 255 - cell.min(axis=2)          # 0 for white
            sat = cell.max(axis=2)-cell.min(axis=2)
            fg = d > 40
            lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=2))
            if n:
                sizes = ndimage.sum(fg, lab, range(1, n+1))
                keep = lab == (1+int(np.argmax(sizes)))
                fg = fg & keep
            filled = ndimage.binary_fill_holes(fg)
            hl, hn = ndimage.label(filled & ~fg)
            if hn:
                hs = ndimage.sum(np.ones_like(fg), hl, range(1, hn+1))
                small = np.isin(hl, 1+np.nonzero(hs < 25)[0])
                fg = fg | small
            a = np.clip((d - 18) * 255 / 40, 0, 255)
            a = np.where(fg, 255, np.where(ndimage.binary_dilation(fg, iterations=1), a, 0)).astype(np.uint8)
            out = np.dstack([cell.astype(np.uint8), a])
            Image.fromarray(out, 'RGBA').save(f'{pre}_{idx:03d}.png'); idx += 1
print(idx)
