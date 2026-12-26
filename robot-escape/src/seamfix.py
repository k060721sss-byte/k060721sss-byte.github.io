"""둥근 물건의 빛 지도 이음매 없애기.  seamfix.py <house_raw.glb> [검사만]
같은 모서리를 두 조각이 나눠 가진 곳에서 법선이 거의 같으면 빛도 같아야 한다. 두 값의 가운데로 맞추고, 고친 만큼을 조각 안쪽으로 서서히 줄인다."""
import json, struct, sys, os, numpy as np, cv2
from PIL import Image
from scipy.ndimage import distance_transform_edt
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/'); dry = len(sys.argv) > 2
b = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+n]); B = b[28+n:]
def acc(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; ct = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    assert 'byteStride' not in v or v['byteStride'] == k * ct().nbytes; return np.frombuffer(B, ct, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
G = {}
def walk(i, g):
    nd = j['nodes'][i]; g = nd['name'][2:] if nd.get('name', '').startswith('H_') else g
    if 'mesh' in nd: G.setdefault(g, []).append(nd['mesh'])
    for c in nd.get('children', []): walk(c, g)
for s in j['scenes'][0]['nodes']: walk(s, None)
for g in ('kid', 'living', 'kitchen', 'hall'):
    seams = []; isl = []   # (uv A의 두 끝, uv B의 두 끝, 조각 A, 조각 B)
    tris = []
    for mi in G.get(g, []):
        for p in j['meshes'][mi]['primitives']:
            at = p['attributes'];
            if 'TEXCOORD_1' not in at: continue
            P, N, U, T = acc(at['POSITION']), acc(at['NORMAL']), acc(at['TEXCOORD_1']), acc(p['indices']).reshape(-1, 3).astype(int); mat = j['materials'][p['material']]['name']
            K = np.unique(np.round(P, 4), axis=0, return_inverse=True)[1].ravel(); KU = np.unique(np.concatenate([np.round(P, 4), np.round(U, 5)], 1), axis=0, return_inverse=True)[1].ravel()
            # 조각 나누기: 자리와 그림 좌표가 같은 점으로 이어진 삼각형
            par = np.arange(KU.max() + 1)
            def f(x):
                while par[x] != x: par[x] = par[par[x]]; x = par[x]
                return x
            for t in KU[T]: a, b_, c = f(t[0]), f(t[1]), f(t[2]); par[b_] = a; par[c] = a
            base = len(isl); ids = {}; I = np.array([ids.setdefault(f(t[0]), len(ids)) for t in KU[T]]) + base; isl += [mat] * len(ids); E = {}
            for ti, t in enumerate(T):
                tris.append((U[t], I[ti]))
                for a, c in ((0, 1), (1, 2), (2, 0)):
                    x, y = t[a], t[c]; k = (K[x], K[y]) if K[x] < K[y] else (K[y], K[x])
                    if K[x] > K[y]: x, y = y, x
                    E.setdefault(k, []).append((x, y, I[ti], U[t].mean(0)))
            for k, v in E.items():
                if len(v) != 2: continue
                (x, y, ia, ca), (x2, y2, ib, cb) = v
                if ia == ib and np.abs(U[x] - U[x2]).max() < 1e-5 and np.abs(U[y] - U[y2]).max() < 1e-5: continue
                if (N[x] @ N[x2]) < .88 or (N[y] @ N[y2]) < .88: continue
                if np.linalg.norm(P[x] - P[y]) < .008: continue
                seams.append((U[x], U[y], U[x2], U[y2], ca, cb, ia, ib))
    box = {}
    for u, i in tris:
        lo, hi = u.min(0), u.max(0); box[i] = (np.minimum(box[i][0], lo), np.maximum(box[i][1], hi)) if i in box else (lo, hi)
    print(g, '조각', len(isl), '이음매', len(seams), flush=True)
    if not seams: continue
    for kind in ('lm_', 'dyn_'):
        for sfx, q in (('', 90 if kind == 'lm_' else 88), ('_s', 90 if kind == 'lm_' else 88), ('_t', 70)):
            fn = A + kind + g + sfx + '.webp'
            if not os.path.exists(fn): continue
            im = np.asarray(Image.open(fn).convert('RGB')).astype('f4'); H, W = im.shape[:2]; ID = np.full((H, W), -1, np.int32); sh = 16
            for u, i in tris: cv2.fillConvexPoly(ID, np.round((u * [W, H] - .5) * sh).astype(np.int32), int(i), cv2.LINE_8, 4)
            _, (iy, ix) = distance_transform_edt(ID < 0, return_indices=True); near = _ <= 2.3; GI = np.where(near, ID[iy, ix], -1); xg, yg = np.meshgrid(np.arange(W), np.arange(H)); m = near & (ID < 0)
            # 조각 바깥 두 칸은 안쪽 값으로 채운다 (가장자리를 읽을 때 절반은 여기서 온다)
            def gut(a): a = a.copy(); a[m] = a[iy[m], ix[m]]; return a
            out = gut(im)
            for it in range(1 if dry else 3):
                samp = lambda u: cv2.remap(out, np.float32([[u[0] * W - .5]]), np.float32([[u[1] * H - .5]]), cv2.INTER_LINEAR)[0, 0]; num = {}; tot = []
                for a, b_, a2, b2, ca, cb, ia, ib in seams:
                    n_ = max(2, int(np.ceil(max(np.linalg.norm((a - b_) * W), np.linalg.norm((a2 - b2) * W)) / 1.2)) + 1)
                    for t in np.linspace(0, 1, n_): pa = a + (b_ - a) * t; pb = a2 + (b2 - a2) * t; d = (samp(pb) - samp(pa)) / 2; tot.append(np.abs(d).max() * 2); num.setdefault(ia, []).append((pa * [W, H] - .5, d)); num.setdefault(ib, []).append((pb * [W, H] - .5, -d))
                tot = np.array(tot); print(' ', kind + g + sfx, '차이 평균 %.1f, 90%% %.1f, 최대 %.0f' % (tot.mean(), np.percentile(tot, 90), tot.max()), flush=True)
                if dry: break
                src = out.copy()
                for i, L in num.items():
                    Q = np.array([q_ for q_, _ in L], 'f4'); D = np.array([d for _, d in L], 'f4'); x0, y0 = np.maximum(0, np.floor(box[i][0] * [W, H]).astype(int) - 4); x1, y1 = np.minimum([W, H], np.ceil(box[i][1] * [W, H]).astype(int) + 4); yy, xx = np.nonzero(GI[y0:y1, x0:x1] == i); X = np.stack([xx + x0, yy + y0], 1).astype('f4'); R = max(3., (.34 if it == 0 else .16) * min(y1 - y0, x1 - x0))
                    for s in range(0, len(X), 20000):
                        X_ = X[s:s+20000]; d2 = ((X_[:, None] - Q[None]) ** 2).sum(2); w = np.exp(-d2 / 6) + 1 / (d2 + 1) ** 3; c = (w[:, :, None] * D[None]).sum(1) / w.sum(1)[:, None]; k = np.clip(1.15 - np.sqrt(d2.min(1)) / R, 0, 1); k = k * k * (3 - 2 * k); Y_, X2 = yy[s:s+20000] + y0, xx[s:s+20000] + x0; out[Y_, X2] = src[Y_, X2] + c * k[:, None]
            if dry: continue
            o0 = os.path.getsize(fn); Image.fromarray(np.clip(out + .5, 0, 255).astype('u1')).save(fn, quality=q, method=6); print('   ', o0, '->', os.path.getsize(fn), flush=True)
