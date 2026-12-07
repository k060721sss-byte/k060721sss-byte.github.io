# usage: make_anim.py spec.json outdir
# spec: {unit: {base_height: 3.1, clips: {name: {files:[...], fps:12, hit:0.5}}}}
import sys, json, numpy as np
from PIL import Image
spec = json.load(open(sys.argv[1])); out = sys.argv[2]
cfg = {}
TARGET_H = 160
for unit, u in spec.items():
    frames = {k: [Image.open(f).convert('RGBA') for f in c['files']] for k, c in u['clips'].items()}
    W = min(f.size[0] for fs in frames.values() for f in fs); H = min(f.size[1] for fs in frames.values() for f in fs)
    box = [W, H, 0, 0]
    for fs in frames.values():
        for f in fs:
            b = f.crop((0,0,W,H)).getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
            if b: box = [min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3])]
    x0, y0, x1, y1 = box
    ref = frames[u.get('ref', 'walk')][0].crop((0,0,W,H))
    a = np.asarray(ref.getchannel('A')) > 40
    rb = ref.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
    bodyH = rb[3] - rb[1]
    ys, xs = np.nonzero(a[rb[3]-int(bodyH*0.08):rb[3]])
    footx = (xs.mean() - x0) / (x1 - x0)
    s = TARGET_H / (y1 - y0)
    fw, fh = round((x1 - x0) * s), TARGET_H
    cl = {}
    for k, fs in frames.items():
        strip = Image.new('RGBA', (fw * len(fs), fh))
        for i, f in enumerate(fs):
            strip.paste(f.crop((x0, y0, x1, y1)).resize((fw, fh), Image.LANCZOS), (i * fw, 0))
        strip.save(f'{out}/{unit}_{k}.png', optimize=True)
        c = u['clips'][k]
        cl[k] = {'n': len(fs), 'w': fw, 'h': fh, 'fps': c.get('fps', 12)}
        if 'hit' in c: cl[k]['hit'] = c['hit']
    cfg[unit] = {'foot': round(footx, 3), 'height': round(u['base_height'] * (y1 - y0) / bodyH, 3), 'clips': cl}
open(f'{out}/anim.js', 'w').write('// tools/make_anim.py 가 만듦 — 영상에서 뽑은 프레임 애니\nconst ANIM_FILES = ' + json.dumps(cfg, ensure_ascii=False, indent=1) + ';\n')
print(json.dumps(cfg))
