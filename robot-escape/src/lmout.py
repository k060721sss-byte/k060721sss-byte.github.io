# 구운 빛을 잡티 제거해서 webp로.  lmout.py [큰크기]
import numpy as np, sys, os, json, glob, bpy
from PIL import Image
import cv2
from scipy.ndimage import distance_transform_edt
def fill(d, hole):  # 빈 칸을 가장 가까운 칸 색으로 메운다. 안 메우면 압축할 때 검은색이 얇은 걸레받이로 번진다
    t, i = distance_transform_edt(hole, return_indices=True); f = d[i[0], i[1]].astype('f4'); b = cv2.GaussianBlur(f, (0, 0), 12); m = np.clip((t-3)/5, 0, 1); return f+(b-f)*(m if d.ndim == 2 else m[:, :, None])   # 먼 곳은 뭉개서 가볍게
S = '/tmp/claude-0/s/183381342805/scratchpad'; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/')
BIG = int(sys.argv[1]) if len(sys.argv) > 1 else 2048
def oidn(a):
    """블렌더 합성기의 OIDN으로 잡티 제거"""
    h, w = a.shape[:2]; s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    im = bpy.data.images.new('t', w, h, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(np.dstack([a.astype('f4'), np.ones((h, w), 'f4')]).ravel()); p = S+'/lm/_in.exr'; im.filepath_raw = p; im.file_format = 'OPEN_EXR'; im.save()
    im2 = bpy.data.images.load(p); im2.colorspace_settings.name = 'Non-Color'
    ng = bpy.data.node_groups.new('c', 'CompositorNodeTree'); s.compositing_node_group = ng; ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    I = ng.nodes.new('CompositorNodeImage'); I.image = im2; D = ng.nodes.new('CompositorNodeDenoise'); O = ng.nodes.new('NodeGroupOutput')
    ng.links.new(I.outputs[0], D.inputs[0]); ng.links.new(D.outputs[0], O.inputs[0])
    if not s.camera: c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(c); s.camera = c
    s.render.engine = 'CYCLES'; s.render.compositor_device = 'CPU'; s.cycles.samples = 1; s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '32'; q = S+'/lm/_out.exr'; s.render.filepath = q; bpy.ops.render.render(write_still=True)
    r = bpy.data.images.load(q, check_existing=False); r.colorspace_settings.name = 'Non-Color'; b = np.empty(w*h*4, 'f4'); r.pixels.foreach_get(b); [bpy.data.images.remove(x) for x in (im, im2, r)]
    return b.reshape(h, w, 4)[:, :, :3]
meta = {}
def enc(a, sc):
    x = np.clip(a/sc, 0, 1); return (np.where(x <= .0031308, x*12.92, 1.055*x**(1/2.4)-.055)*255+.5).astype('u1')[::-1]
def save(x, name, q): Image.fromarray(x).save(OUT+name+'.webp', quality=q, method=6); Image.fromarray(x).resize((x.shape[1]//2, x.shape[0]//2), Image.BOX).save(OUT+name+'_s.webp', quality=q, method=6)
for g in ('kid', 'living', 'kitchen', 'hall'):
    a = np.load(f'{S}/lm/{g}_base.npy').astype('f4'); d = np.maximum(oidn(a), 0); hole = a.max(2) <= 0
    sc = float(max(.6, np.percentile(d.max(2)[~hole], 99.8))); save(enc(fill(d, hole), sc), f'lm_{g}', 90); m = {'base': round(sc, 3)}
    ch = []
    for k in 'rgb':
        f = f'{S}/lm/{g}_{k}.npy'
        if not os.path.exists(f): ch.append(None); m[k] = 0; continue
        a = np.load(f).astype('f4'); v = fill(np.maximum(oidn(a), 0) @ np.array([.3, .55, .15], 'f4'), a.max(2) <= 0); sc = float(max(.05, np.percentile(v[v > 0], 99.7) if (v > 0).any() else .05)); ch.append(np.clip(v/sc, 0, 1)); m[k] = round(sc, 3)
    n = max(c.shape[0] for c in ch if c is not None); x = np.dstack([(c if c is not None else np.zeros((n, n), 'f4')) for c in ch]); save(enc(x, 1), f'dyn_{g}', 88); meta[g] = m
P = [np.load(f'{S}/lm/probe_{k}.npy').astype('f4') for k in ('base', 'r', 'g', 'b')]
P = [cv2.GaussianBlur(p, (5, 5), 1.2) for p in P]; h, w = P[0].shape[:2]
import base64
meta['probe'] = {'w': w, 'h': h, 'data': [base64.b64encode((np.clip((p if i == 0 else (p @ np.array([.3, .55, .15], 'f4'))[:, :, None])/4, 0, 1)**.5*255).astype('u1')[::-1].tobytes()).decode() for i, p in enumerate(P)]}
json.dump(meta, open(OUT+'light.json', 'w'), separators=(',', ':')); print({k: v for k, v in meta.items() if k != 'probe'}); os.system(f'ls -la {OUT}*.webp')
