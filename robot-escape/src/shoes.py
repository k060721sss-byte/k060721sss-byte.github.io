# 현관 신발: 부드러운 SDF 갑피 + 층진 밑창 + 덧댄 조각 + 끈. props.py 가 부른다.
# 좌표: 바닥 z=0, 앞코 -Y. 마지막에 FIT 상자(예전 모양의 크기와 원점)에 정확히 맞춘다. 한 짝 2천 삼각형 이하.
import math, numpy as np, bpy, bl
from people_lib import A, norm, sstep, mix, smin, smax, ell, rcone, interp, solid, grad, noise, hexc, RX, RZ
PI = math.pi
FIT = dict(sneaker=((-.05, -.135, 0), (.0373, .135, .1075)), sneaker_w=((-.0435, -.1175, 0), (.0325, .1175, .0953)), boot_kid=((-.0333, -.09, 0), (.0249, .09, .1517)), loafer=((-.0518, -.14, 0), (.0387, .14, .1037)), slide=((-.0463, -.125, 0), (.0346, .125, .0926)))
H = hexc; DEBUG = 0

def outline(chain, k=.03):
    """원들을 이은 발바닥 윤곽의 2차원 거리"""
    c = [(A(x, y, 0), r) for x, y, r in chain]
    def f(p):
        q = p * A(1, 1, 0); d = None
        for (a, r1), (b, r2) in zip(c, c[1:]): e = rcone(q, a, b, r1, r2); d = e if d is None else smin(d, e, k)
        return d
    return f
def contour(o, n, y0=0., bias=3.):
    """윤곽을 n 점으로. 앞뒤 굽은 곳에 점을 더 준다. (점, 바깥 법선)"""
    a = np.linspace(0, 2 * PI, 1441)[:-1]; D = np.stack([np.sin(a), -np.cos(a), a * 0], 1); lo = np.zeros(len(a)); hi = np.full(len(a), .25); C = A(0, y0, 0)
    for _ in range(30): m = (lo + hi) / 2; i = o(C + D * m[:, None]) < 0; lo = np.where(i, m, lo); hi = np.where(i, hi, m)
    P = C + D * lo[:, None]; nn = norm(grad(o, P) * A(1, 1, 0)); dl = np.linalg.norm(np.roll(P, -1, 0) - P, axis=1); da = np.arccos(np.clip((np.roll(nn, -1, 0) * nn).sum(1), -1, 1)); w = dl / dl.sum() + bias * da / da.sum(); s = np.concatenate([[0], np.cumsum(w)]) / w.sum()
    t = np.arange(n) / n; ix = np.interp(t, s, np.arange(len(a) + 1)); f = ix - np.floor(ix); i0 = np.floor(ix).astype(int) % len(a); i1 = (i0 + 1) % len(a); Q = P[i0] * (1 - f[:, None]) + P[i1] * f[:, None]
    return Q, norm(grad(o, Q) * A(1, 1, 0))
def cast(f, O, D, t=0., far=.16, n=56, inside=False):
    """O 에서 D 로 쏘아 f = t 인 첫 점. inside 면 안에서 밖으로"""
    s = np.linspace(0, far, n); V = np.stack([f(O + D * x) - t for x in s], 1); g = (V > 0) if inside else (V < 0); k = np.maximum(g.argmax(1), 1); lo, hi = s[k - 1], s[k]
    for _ in range(18): m = (lo + hi) / 2; i = ((f(O + D * m[:, None]) - t) > 0) == inside; hi = np.where(i, m, hi); lo = np.where(i, lo, m)
    return O + D * ((lo + hi) / 2)[:, None]

class Shoe:
    def __init__(s): s.parts = []; s.sd = []
    def put(s, mat, P, N, T, C, ao=1.): s.parts.append((mat, P, norm(N), T, np.broadcast_to(np.asarray(C, float), P.shape).copy(), ao))
    def sdf(s, mat, f, h, tris, box, col, dens=None, factor=3., ao=1., rx=5, wall=None):
        """wall(p): 잘린 테두리를 뺀 벽의 거리. 법선을 여기서 얻어 테두리 둘레가 얼룩지지 않는다"""
        g = solid(f, h, tris, box, rx, dens, .0012, factor); lab = np.arange(len(g.P))
        for _ in range(400):
            m = lab[g.T].min(1); new = lab.copy(); [np.minimum.at(new, g.T[:, k], m) for k in range(3)]
            if (new == lab).all(): break
            lab = new
        cnt = np.bincount(lab[g.T[:, 0]], minlength=len(g.P)); big = cnt.argmax(); keep = lab[g.T[:, 0]] == big; g.T = g.T[keep]
        if wall is not None: wn = norm(grad(wall, g.P, .0012)); d = (wn * g.N).sum(1); side = np.where(np.abs(d) > .25, np.sign(d), np.where(wall(g.P) > -.0018, 1, -1)); lv = np.abs(g.N[:, 2]) > .93; g.N = np.where(((side < 0) & lv)[:, None], g.N, wn * side[:, None])
        s.put(mat, g.P, g.N, g.T, col(g.P, g.N) if callable(col) else col, ao); s.sd.append(f)
    def loft(s, mat, rings, cols, closed=True, hard=50, cap=None, ao=1.):
        """rings: 같은 점 수의 고리들. cols[i]: i 와 i+1 사이 띠의 색. 띠 경계의 색은 또렷하고 음영은 hard 도 안에서 이어진다"""
        R = np.stack(rings); m, n = R.shape[:2]; nx = lambda a: np.roll(a, -1, 1) if closed else np.concatenate([a[:, 1:], a[:, -1:]], 1); pv = lambda a: np.roll(a, 1, 1) if closed else np.concatenate([a[:, :1], a[:, :-1]], 1)
        tu = nx(R) - pv(R); FN = []
        for i in range(m - 1): FN.append(norm(np.cross((tu[i] + tu[i + 1]) / 2, R[i + 1] - R[i])))
        F = np.stack(FN); M4 = (R[:-1] + R[1:]) / 2; ref = M4 - (R.mean(1, keepdims=True)[:-1] + R.mean(1, keepdims=True)[1:]) / 2 if closed else np.broadcast_to(A(0, 0, 1), F.shape)
        if (F * ref).sum() < 0: FN = [-q for q in FN]
        cs = math.cos(math.radians(hard))
        for i in range(m - 1):
            a = FN[i]; pr = FN[i - 1] if i else a; ne = FN[i + 1] if i < m - 2 else a; n0 = np.where(((a * pr).sum(1) > cs)[:, None], a + pr, a); n1 = np.where(((a * ne).sum(1) > cs)[:, None], a + ne, a)
            j = np.arange(n if closed else n - 1); k = (j + 1) % n; T = np.concatenate([np.stack([j, k, n + k], 1), np.stack([j, n + k, n + j], 1)]); q = np.concatenate([R[i], R[i + 1]]); fl = (np.cross(q[T[:, 1]] - q[T[:, 0]], q[T[:, 2]] - q[T[:, 0]]) * np.concatenate([a[j], a[j]])).sum() < 0; T = T[:, ::-1] if fl else T; c = cols[i] if isinstance(cols, list) else cols; c = c if callable(c) else (lambda p, c=c: np.broadcast_to(c, p.shape)); P = np.concatenate([R[i], R[i + 1]]); s.put(mat, P, np.concatenate([n0, n1]), T, c(P), ao)
        for e, c in (cap or {}).items():
            q = R[e]; k = n // 2; T = []; a, b = 0, n - 1                                 # 좌우를 지그재그로 잇는 뚜껑
            while a + 1 < b:
                T.append((a, a + 1, b)); a += 1
                if a + 1 < b: T.append((a, b - 1, b)); b -= 1
            T = np.array(T); up = np.cross(q[T[:, 1]] - q[T[:, 0]], q[T[:, 2]] - q[T[:, 0]]).sum(0)[2]; want = 1 if e else -1; T = T if up * want > 0 else T[:, ::-1]; s.put(mat, q, np.broadcast_to(A(0, 0, want), q.shape), T, c, ao)
    def patch(s, mat, f, O, D, th, col, far=.16, inside=False, ao=1., flip=False):
        """표면 위에 얇게 덧댄 조각. O, D: (nu, nv, 3), th: 두께 (nu, nv)"""
        nu, nv = O.shape[:2]; P = np.zeros((nu * nv, 3)); th = np.broadcast_to(th, (nu, nv)).reshape(-1); o, d = O.reshape(-1, 3), np.broadcast_to(D, O.shape).reshape(-1, 3)
        for t in np.unique(th): m = th == t; P[m] = cast(f, o[m], d[m], t, far, inside=inside)
        G = P.reshape(nu, nv, 3); N = norm(grad(f, P, .0012)); i, j = np.meshgrid(np.arange(nu - 1), np.arange(nv - 1), indexing='ij'); a = (i * nv + j).ravel(); T = np.concatenate([np.stack([a, a + nv, a + nv + 1], 1), np.stack([a, a + nv + 1, a + 1], 1)])
        if (np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]) * N[T[:, 0]]).sum() < 0: T = T[:, ::-1]
        gn = np.zeros_like(P); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
        for k in range(3): np.add.at(gn, T[:, k], fn)
        s.put(mat, P, norm(norm(gn) + N * .8), T, col(P) if callable(col) else col, ao); return G
    def lace(s, mat, pts, up, w, t, col, sides=4, ao=1., taper=None, sd=True):
        """납작한 끈"""
        p = A(*pts) if len(pts) > 3 or np.ndim(pts) == 2 else np.array(pts); p = np.asarray(pts, float); n = len(p); u = np.broadcast_to(np.asarray(up, float), p.shape); tg = norm(np.gradient(p, axis=0)); b = norm(np.cross(tg, u)); u = np.cross(b, tg); a = np.arange(sides) / sides * 2 * PI + PI / sides * (sides != 4); k = np.ones(n) if taper is None else np.asarray(taper, float)
        P = (p[:, None] + (b[:, None] * np.cos(a)[None, :, None] * w / 2 + u[:, None] * np.sin(a)[None, :, None] * t / 2) * k[:, None, None]).reshape(-1, 3); N = norm((b[:, None] * np.cos(a)[None, :, None] / w + u[:, None] * np.sin(a)[None, :, None] / t)).reshape(-1, 3)
        T = []
        for i in range(n - 1):
            for j in range(sides): q = (j + 1) % sides; T += [(i * sides + j, i * sides + q, i * sides + sides + q), (i * sides + j, i * sides + sides + q, i * sides + sides + j)]
        T = np.array(T); T = T if (np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]) * N[T[:, 0]]).sum() > 0 else T[:, ::-1]; s.put(mat, P, N, T, col, ao)
        if sd: s.sd.append(lambda q, p=p: np.min([rcone(q, p[i], p[i + 1], t * .7, t * .7001) for i in range(0, n - 1)], 0))
    def collar(s, mat, fo, c_, y0, w, t, col, n=23, cy=.055, a0=150, dz=0., sides=4):
        """발목 입구를 두르는 도톰한 테두리"""
        a = np.radians(np.linspace(-a0, a0, n)); D = np.stack([np.sin(a), np.cos(a), a * 0], 1); y = np.full(n, cy); O = np.zeros((n, 3))
        for _ in range(14): O = np.stack([a * 0, a * 0 + cy, c_(y)], 1); p = cast(fo, O, D, -w * .32, .11, inside=True); y = y * .4 + p[:, 1] * .6
        p[:, 2] = c_(p[:, 1]) + dz; out = norm(grad(fo, p, .002) * A(1, 1, 0)); tp = np.ones(n); tp[[0, -1]] = .5; tp[[1, -2]] = .85; s.lace(mat, p, norm(A(0, 0, 1) + out * .25), w, t, col, sides=sides, taper=tp); return p
    def ao(s, P, N):
        o = np.zeros(len(P)); wt = 0
        for d, w in ((.003, .55), (.007, .8), (.015, .9), (.03, .7)):
            q = P + N * d; m = np.full(len(P), 1e9)
            for f in s.sd: m = np.minimum(m, f(q))
            o += w * np.clip((d - m) / d, 0, 1); wt += w
        return np.clip(1 - o / wt * 1.1, 0, 1)
    def build(s, name, mats, g):
        if DEBUG:
            for i, (m, P, N, T, C, ao) in enumerate(s.parts): print('  %2d %-6s %5d' % (i, m, len(T)), np.round(P.min(0) * 1000, 1), np.round(P.max(0) * 1000, 1))
        lo, hi = map(lambda v: A(*v), FIT[name]); X = np.concatenate([q[1] for q in s.parts]); a, b = X.min(0), X.max(0); k = (hi - lo) / (b - a); by = {}; n = 0
        for m, P, N, T, C, ao in s.parts:
            v = 1 - (1 - s.ao(P, N)) * ao; C = C * (A(.16, .13, .15) + (1 - A(.16, .13, .15)) * v[:, None]); by.setdefault(m, []).append(((P - a) * k + lo, norm(N / k), T, C)); n += len(T)
        for m, L in by.items():
            P, N, C = (np.concatenate([l[i] for l in L]) for i in (0, 1, 3)); o = np.cumsum([0] + [len(l[0]) for l in L]); T = np.concatenate([l[2] + o[i] for i, l in enumerate(L)])
            _, ix, iv = np.unique(np.round(np.concatenate([P * 20000, N * 60, C * 200], 1)).astype(int), axis=0, return_index=True, return_inverse=True); P, N, C, T = P[ix], N[ix], C[ix], iv.reshape(-1)[T]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
            me = bpy.data.meshes.new(name); me.from_pydata(P.tolist(), [], T.tolist()); me.update(); M = mats[m]; me.materials.append(M); uv = me.uv_layers.new(name='UVMap'); kk = 1 / (M.get('uvs', 1) or 1); vi = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); fn = np.repeat(np.abs(N[T].sum(1)), 3, 0); ax = fn.argmax(1); q = P[vi]; U = np.where((ax == 2)[:, None], q[:, :2], np.where((ax == 0)[:, None], q[:, 1:], q[:, [0, 2]])) * kk; uv.data.foreach_set('uv', U.ravel())
            ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.column_stack([np.clip(C, 0, 1), np.ones(len(C))]).ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(T), bool)); me.normals_split_custom_set_from_vertices(N.tolist())
            ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); bl.OBJS.append(ob)
        print('shoe', name, 'tris', n, 'fit', np.round(k, 3), flush=True)

def sole(s, mat, o, prof, cols, n=32, lift=None, bias=3., cap=None):
    """prof: (윤곽에서 바깥으로, 높이). lift(y): 앞코가 들리는 양"""
    Q, nn = contour(o, n, bias=bias); L = lift or (lambda y: y * 0); R = []
    for d, z in prof: q = Q + nn * d; q[:, 2] = z + L(Q[:, 1]); R.append(q)
    s.loft(mat, R, cols, cap=cap or {0: cols[0]}, ao=.7); return Q, nn
def pillow(o, H_, R_, zb, inset=.003, lean=lambda y: 0., crown=0.):
    """윤곽을 따라 둥글게 솟는 갑피. H_(y) 등 높이, R_(y) 어깨 둥글기"""
    def f(p):
        y, z = p[:, 1], p[:, 2]; h = H_(y) - zb - crown * np.minimum(np.abs(p[:, 0]), .045) ** 2; R = R_(y); e = -(o(p) + inset) - lean(y) * np.maximum(z - zb, 0); a = np.maximum(R - e, 0) / R; b = np.maximum(z - zb, 0) / h; r = np.sqrt(a * a + b * b + 1e-9)
        return np.where(e > R, (b - 1) * np.minimum(R, h), (r - 1) * np.minimum(R, h))
    return f

# ------------------------------------------------------------------ 운동화
def sneaker(name, mats, g, up, lining, so, gum, line, cap, stay, tab, lace, tongue):
    s = Shoe(); o = outline([(-.0045, -.1010, .0330), (-.0062, -.054, .0388), (-.001, .018, .0320), (.0005, .0985, .0350)], .014); lift = lambda y: .011 * sstep(-.062, -.142, y) ** 1.3 + .003 * sstep(.09, .14, y)
    Q, nn = sole(s, 'rub', o, [(-.003, .0002), (.0004, .0082), (.0014, .0140), (.0014, .0182), (.0006, .0238), (-.0030, .0262)], [gum, so, so, line, so], 36, lift)
    s.sd.append(lambda p: smax(o(p), np.abs(p[:, 2] - .012 - lift(p[:, 1])) - .0125, .004))
    H_ = lambda y: interp(y, [-.14, -.115, -.085, -.055, -.02, .005, .04, .15], [.050, .0535, .0575, .0655, .0865, .102, .14, .2]); R_ = lambda y: interp(y, [-.14, -.09, -.05, .0, .05, .14], [.034, .036, .040, .031, .020, .020]); lean = lambda y: interp(y, [-.05, .02, .07, .14], [0, .10, .16, .13])
    fo0 = pillow(o, H_, R_, .016, .0022, lean, 6.); c_ = lambda y: interp(y, [-.03, -.012, .012, .050, .085, .118, .14], [.125, .096, .0790, .0640, .0700, .0835, .0880])
    pad = lambda p: np.exp(-((p[:, 2] - c_(p[:, 1]) + .009) / .0085) ** 2) * sstep(-.02, .02, p[:, 1]); fo = lambda p: fo0(p - lift(p[:, 1])[:, None] * A(0, 0, 1)) - .0022 * pad(p)
    slot = lambda p, e=0.: rcone(p * A(1, 1, 0), (-.001, -.052, 0), (0, .006, 0), .0085 + e, .0150 + e)
    def upper(p):
        z = p[:, 2]; d = fo(p); cav = smax(smax(d + .0040 + .0036 * pad(p), .0300 - z, .006), -.050 - p[:, 1], .006); d = smax(d, -cav, .0022); d = smax(d, z - c_(p[:, 1]) + .0020, .0030); d = smax(d, -smax(slot(p), .045 - z, .002), .002); return smax(d, .018 - z, .002)
    inn = lambda p: sstep(-.0006, -.0018, fo(p))
    def col(p, n): i = inn(p); t = up * (1 + .05 * noise(p * 120))[:, None]; rim = sstep(-.0045, -.0015, p[:, 2] - c_(p[:, 1])) * sstep(-.012, .0, p[:, 1]); dk = mix(.07, .66, sstep(-.030, -.001, p[:, 2] - c_(p[:, 1]))); return mix(t, lining * dk[:, None], i[:, None])
    s.sdf('cloth', upper, .0018, 594, ((-.06, -.15, .010), (.06, .15, .112)), col, wall=fo, dens=lambda p: np.where((inn(p) > .5) | (p[:, 1] < -.098) | (p[:, 2] < .0235), 1., np.where(p[:, 2] > c_(p[:, 1]) - .010, .10, .38)))
    s.collar('cloth', fo, lambda y: c_(y) - .0012, 0, .0098, .0072, lining * 1.03, 24, a0=158)
    # 앞코 고무 / 덧댄 가죽
    a = np.concatenate([np.linspace(0, 82, 4), [96, 98.5]]); be = np.linspace(-84, 84, 14); AA, BB = np.meshgrid(np.radians(a), np.radians(be), indexing='ij'); AA = AA - (AA > .5) * (np.abs(BB) / 1.4) ** 2 * .22 * AA; C0 = A(-.005, -.0850, .026); D = np.stack([np.sin(BB), -np.cos(BB) * np.cos(AA), np.cos(BB) * np.sin(AA)], -1)
    s.patch('rub' if cap[1] else 'cloth', fo, np.broadcast_to(C0, D.shape), D, np.array([.0022] * 5 + [-.0008])[:, None], cap[0], .08, True, .8)
    # 끈 구멍판
    tt = np.linspace(0, 1, 15); ang = PI * np.clip((tt - .36) / .28, 0, 1); sidep = np.where(tt < .5, 1 - np.clip(tt / .36, 0, 1), np.clip((tt - .64) / .36, 0, 1)); cy = -.052 + .046 * sidep; r0 = mix(.0085, .0138, sidep); ws = np.array([-.0026, -.0010, .0070, .0128, .0136]); X = -np.cos(ang)[:, None] * (r0[:, None] + ws); Y = cy[:, None] - np.sin(ang)[:, None] * (r0[:, None] + ws * 1.15); O = np.stack([X - .0008, Y, X * 0 + .125], -1)
    s.patch('cloth', fo, O, A(0, 0, -1), np.array([-.0050, .0018, .0022, .0020, -.0016])[None, :], stay, .11)
    # 혀
    tc = np.array([(0, -.060, .0545), (0, -.045, .0655), (0, -.028, .0775), (0, -.012, .0885), (0, .000, .0985), (0, .0035, .1065), (0, .0062, .1085)]); tw = np.array([.020, .026, .031, .036, .040, .039, .030]); th = np.array([.004, .005, .006, .007, .0085, .0085, .004]); tn = norm(np.cross(A(1, 0, 0), np.gradient(tc, axis=0))); R = []
    for p, w, t, m in zip(tc, tw, th, tn): b = np.linspace(0, 2 * PI, 11)[:-1]; cx, sx = np.cos(b), np.sin(b); X = np.sign(cx) * np.abs(cx) ** .8 * w / 2; R.append(p + X[:, None] * A(1, 0, 0) + (sx * t / 2 - 5.5 * X ** 2)[:, None] * m)
    s.loft('cloth', R, [tongue] * 4 + [tab] + [tongue], hard=70, cap={len(R) - 1: tongue}); s.sd.append(lambda p: np.min([rcone(p, tc[i], tc[i + 1], .0045, .00451) for i in range(6)], 0) - .002)
    # 뒤꿈치 덧댐
    ph = np.radians(np.array([-34, -32, -16, 0, 16, 32, 34])); zz = np.array([.024, .040, .058, .074, .0775]); PP, ZZ = np.meshgrid(ph, zz, indexing='ij'); PP = PP * (1 - .35 * (ZZ - .024) / .05); O = np.stack([PP * 0, PP * 0 + .085, ZZ], -1); D = np.stack([np.sin(PP), np.cos(PP), PP * 0], -1); t = np.full(PP.shape, .0020); t[[0, -1]] = -.0006; t[:, -1] = -.0002; s.patch('cloth', fo, O, D, t, tab, .08, True)
    # 끈: 아래 한 줄 + 엇갈림 세 번 + 매듭
    ys = np.array([-.0500, -.0385, -.0265, -.0140]); ex = np.array([.0158, .0166, .0174, .0182]); top = lambda x, y, e: cast(fo, np.array([[x, y, .13]]), A(0, 0, -1)[None], 0., .12)[0] + A(0, 0, e)
    def bar(x0, y0, x1, y1, e):
        u = np.array([0, .13, .5, .87, 1.]); O = np.stack([mix(x0, x1, u), mix(y0, y1, u), u * 0 + .13], 1); p = cast(fo, O, np.broadcast_to(A(0, 0, -1), O.shape), 0., .12); m = norm(grad(fo, p, .002)); s.lace('cloth', p + m * np.array([.0002, .0038, e, .0038, .0002])[:, None], m, .0070, .0026, lace, sd=e < .005)
    bar(-ex[0], ys[0], ex[0], ys[0], .0044)
    for i in range(3): bar(-ex[i], ys[i], ex[i + 1], ys[i + 1], .0040); bar(ex[i], ys[i], -ex[i + 1], ys[i + 1], .0068)
    K = top(0, -.0125, .0085); s.lace('cloth', np.array([K + A(-.0065, 0, 0), K + A(-.003, 0, .0012), K + A(.003, 0, .0012), K + A(.0065, 0, 0)]), A(0, -.4, 1), .0095, .0065, lace * .96, taper=[.45, 1, 1, .45])
    for sd in (-1, 1):
        lp = np.array([(.003, 0, 0), (.0105, -.0030, .0052), (.0205, -.0065, .0048), (.0290, -.0105, -.0025), (.0305, -.0160, -.0115), (.0235, -.0180, -.0130), (.0125, -.0100, -.0055), (.003, -.002, -.0005)]) * A(sd, 1, 1) + K; s.lace('cloth', lp, A(0, -.45, .9), .0078, .0030, lace, taper=[.6, .95, 1.05, 1.1, 1.1, 1.05, .9, .6], sd=False)
        tl = np.array([(.002, -.001, 0), (.009, -.0105, .0), (.0150, -.0215, -.0085), (.0205, -.0305, -.0195)]) * A(sd * (1 if sd > 0 else .8), 1, 1) + K; tl[2:, 2] = [max(tl[i, 2], top(tl[i, 0], tl[i, 1], .0042)[2]) for i in (2, 3)]; s.lace('cloth', tl, A(0, -.3, 1), .0060, .0025, lace, taper=[1, 1, 1, .75], sd=False)
    s.build(name, mats, g)

# ------------------------------------------------------------------ 아이 장화
def rainboot(name, mats, g, up, so, trim, lining):
    s = Shoe(); o = outline([(-.0035, -.0610, .0275), (-.0042, -.034, .0262), (-.0012, .012, .0230), (0, .0610, .0262)], .010); lift = lambda y: .005 * sstep(-.045, -.095, y)
    sole(s, 'rub', o, [(-.004, .0002), (0, .0022), (.0004, .0100), (-.0014, .0106), (-.0014, .0128), (.0008, .0136), (.0008, .0185), (-.0012, .0202)], [so, so, so * .7, so * .7, trim, trim, trim], 30, lift)
    s.sd.append(lambda p: smax(o(p), np.abs(p[:, 2] - .0095) - .009, .003)); zt = .1517
    foot = pillow(o, lambda y: interp(y, [-.09, -.06, -.02, .02, .1], [.050, .0545, .066, .085, .10]), lambda y: interp(y, [-.09, -.04, .09], [.028, .030, .022]), .012, .0032, crown=4.); rx = lambda z: interp(z, [.02, .06, .10, .155], [.0262, .0258, .0268, .0290]); cyy = lambda z: interp(z, [.02, .06, .10, .155], [.044, .0425, .0440, .0465])
    def shaft(p): z = p[:, 2]; r = rx(z); q = np.sqrt((p[:, 0] / 1.0) ** 2 + ((p[:, 1] - cyy(z)) / 1.30) ** 2); return (q - r) * .92
    fo = lambda p: smin(foot(p - lift(p[:, 1])[:, None] * A(0, 0, 1)), shaft(p), .022) - .0011 * np.exp(-((p[:, 2] - .068) / .013) ** 2) * np.sin(p[:, 2] * 420 + 9 * p[:, 1] * 10) * sstep(.07, .01, p[:, 1]); fo1 = fo; fo = lambda p: smax(fo1(p), o(p) + .0030 - 1.3 * np.maximum(p[:, 2] - .026, 0), .004)
    def upper(p): z = p[:, 2]; d = fo(p); cav = smax(shaft(p) + .0034, .028 - z, .012); d = smax(d, -cav, .0018); d = smax(d, z - zt + .008, .0015); return smax(d, .0135 - z, .002)
    inn = lambda p: sstep(-.0010, -.0024, shaft(p)) * sstep(.02, .035, p[:, 2])
    def col(p, n): i = inn(p); return mix(np.repeat(up[None], len(p), 0), lining * mix(.07, .75, sstep(zt - .075, zt - .006, p[:, 2]))[:, None], i[:, None])
    s.sdf('shine', upper, .0017, 720, ((-.045, -.10, .008), (.045, .10, .158)), col, wall=fo, dens=lambda p: np.where((inn(p) > .5) | (p[:, 2] < .018) | (p[:, 2] > .118), 1., .3))
    # 입구 테두리, 띠, 앞코
    b = np.linspace(0, 2 * PI, 25)[:-1]
    def ring(z, d): r = rx(z) + d; return np.stack([np.sin(b) * r, cyy(z) - np.cos(b) * r * 1.30, b * 0 + z], 1)
    s.loft('shine', [ring(zt - .0125, .0002), ring(zt - .0118, .0026), ring(zt - .0015, .0030), ring(zt + .0012, .0010), ring(zt + .0002, -.0046), ring(zt - .017, -.0052)], [trim, trim, trim, trim, trim * .45], hard=75)
    s.loft('shine', [ring(zt - .0300, .0002), ring(zt - .0296, .0014), ring(zt - .0224, .0014), ring(zt - .0220, .0002)], [hexc('#f4efe2')] * 3)
    a = np.concatenate([np.linspace(4, 66, 4), [80, 82.5]]); be = np.linspace(-82, 82, 13); AA, BB = np.meshgrid(np.radians(a), np.radians(be), indexing='ij'); AA = AA - (AA > .4) * (np.abs(BB) / 1.4) ** 2 * .3 * AA; D = np.stack([np.sin(BB), -np.cos(BB) * np.cos(AA), np.cos(BB) * np.sin(AA)], -1)
    s.patch('shine', fo, np.broadcast_to(A(-.0035, -.050, .016), D.shape), D, np.array([.0014] * 5 + [-.0005])[:, None], up * A(1.04, .98, .9), .06, True)
    s.build(name, mats, g)

# ------------------------------------------------------------------ 로퍼
def loafer(name, mats, g, up, so, lining):
    s = Shoe(); o = outline([(-.0055, -.1060, .0305), (-.0070, -.055, .0402), (-.001, .020, .0300), (.0005, .1030, .0340)], .014); lift = lambda y: .010 * sstep(-.07, -.145, y) ** 1.2 + .0125 * sstep(-.045, .030, y)
    sole(s, 'rub', o, [(-.005, .0002), (.0006, .0016), (.0010, .0068), (-.0004, .0078), (-.0060, .0082)], [so, so, so * 1.7, so], 32, lift)
    o2 = lambda p: smax(o(p) - .0006, .0520 - p[:, 1] - 6 * p[:, 0] ** 2, .004); hq, hn = contour(o2, 18, .09); R = []
    for d, z in ((-.003, 0), (0, .0016), (-.0004, .0070), (-.0004, .0142)): q = hq + hn * d; q[:, 2] = z; R.append(q)
    s.loft('rub', R, [so * .7, so * .7, so * 1.25], cap={0: so * .7}); s.sd.append(lambda p: smax(o(p), np.abs(p[:, 2] - .004 - lift(p[:, 1])) - .004, .003))
    H_ = lambda y: interp(y, [-.15, -.115, -.08, -.045, -.018, .006, .03, .15], [.0450, .0490, .0575, .0720, .0860, .100, .125, .2]); R_ = lambda y: interp(y, [-.15, -.09, -.05, .0, .05, .15], [.030, .033, .036, .027, .018, .018]); lean = lambda y: interp(y, [-.05, .02, .07, .15], [0, .12, .19, .16]); c_ = lambda y: interp(y, [-.030, -.016, .000, .018, .040, .066, .098, .125, .15], [.125, .1000, .0830, .0735, .0675, .0650, .0720, .0835, .0880])
    f0 = pillow(o, H_, R_, .008, .0035, lean, 5.); L2 = lambda y: .010 * sstep(-.07, -.145, y) ** 1.2; fo = lambda p: f0(p - L2(p[:, 1])[:, None] * A(0, 0, 1))
    def upper(p): z = p[:, 2]; d = fo(p); cav = smax(smax(d + .0034, .0270 - z, .006), -.050 - p[:, 1], .006); d = smax(d, -cav, .0016); d = smax(d, z - c_(p[:, 1]) + .0018, .0016); return smax(d, .0050 + lift(p[:, 1]) - z, .0015)
    inn = lambda p: sstep(-.0006, -.0018, fo(p))
    def col(p, n): i = inn(p); t = up * (1 + .06 * noise(p * 40))[:, None]; t = t * mix(1, 1.25, np.exp(-((p[:, 1] + .10) / .03) ** 2))[:, None]; return mix(t, lining * mix(.10, .75, sstep(-.034, -.002, p[:, 2] - c_(p[:, 1])))[:, None], i[:, None])
    s.sdf('shine', upper, .0017, 860, ((-.06, -.155, .002), (.06, .155, .112)), col, wall=fo, dens=lambda p: np.where((inn(p) > .5) | (p[:, 2] < .010 + lift(p[:, 1])), 1., np.where((p[:, 2] > c_(p[:, 1]) - .010) | (p[:, 2] > .088), .08, .34)))
    s.collar('shine', fo, lambda y: c_(y) - .0008, 0, .0056, .0046, up * 1.25, 24, a0=156)
    tc = np.array([(-.002, -.040, .0665), (-.002, -.027, .0750), (-.002, -.013, .0835), (-.0015, .000, .0920), (-.001, .0085, .0990), (-.001, .0125, .1030), (-.001, .0140, .1040)]); tw = np.array([.036, .041, .045, .046, .043, .035, .022]); tn = norm(np.cross(A(1, 0, 0), np.gradient(tc, axis=0))); R = []
    for p, w, m in zip(tc, tw, tn): b = np.linspace(0, 2 * PI, 11)[:-1]; cx, sx = np.cos(b), np.sin(b); X = np.sign(cx) * np.abs(cx) ** .8 * w / 2; R.append(p + X[:, None] * A(1, 0, 0) + (sx * .0024 - 11 * X ** 2)[:, None] * m)
    s.loft('shine', R, [up * 1.05] * 5 + [up * 1.2], hard=70, cap={6: up}); s.sd.append(lambda p: np.min([rcone(p, tc[i], tc[i + 1], .003, .00301) for i in range(6)], 0) - .002)
    # 앞등의 U 자 이음선, 덧댄 띠
    top = lambda X, Y, e: cast(fo, np.stack([X, Y, X * 0 + .13], 1), np.broadcast_to(A(0, 0, -1), (len(X), 3)), 0., .125) + A(0, 0, 1) * e
    t = np.linspace(-1, 1, 27); X = .0245 * np.sign(t) * np.sin(np.clip(np.abs(t) / .62, 0, 1) * PI / 2) - .005; Y = -.1040 + .030 * (1 - np.cos(np.clip(np.abs(t) / .62, 0, 1) * PI / 2)) + .046 * np.clip((np.abs(t) - .62) / .38, 0, 1); p = top(X, Y, 0); nn = norm(grad(fo, p, .0015)); s.lace('shine', p + nn * .0002, nn, .0036, .0034, up * 1.30, sides=4)
    be = np.linspace(-78, 78, 15); w = np.array([-.0118, -.0110, 0, .0110, .0118]); BB, WW = np.meshgrid(np.radians(be), w, indexing='ij'); WW = WW * (1 + .35 * (np.abs(BB) / 1.36) ** 2); O = np.stack([BB * 0 - .003, -.0360 + WW + .010 * (np.abs(BB) / 1.36) ** 2, BB * 0 + .026], -1); D = np.stack([np.sin(BB), BB * 0 + .0, np.cos(BB)], -1); s.patch('shine', fo, O, D, np.array([-.0005, .0022, .0026, .0022, -.0005])[None, :], up * 1.12, .09, True)
    e = np.linspace(-1, 1, 6); X = e * .0115 - .003; Y = np.stack([-.036 - .0026 * (1 - e ** 2) ** .7, -.036 + .0026 * (1 - e ** 2) ** .7], 1); O = np.stack([np.repeat(X[:, None], 2, 1), Y, Y * 0 + .125], -1); s.patch('shine', fo, O, A(0, 0, -1), .0030, up * .12, .11, ao=0)
    s.build(name, mats, g)

# ------------------------------------------------------------------ 슬리퍼
def slide(name, mats, g, up, so, bed, stripe):
    s = Shoe(); o = outline([(-.0040, -.0890, .0345), (-.0058, -.048, .0370), (-.001, .020, .0330), (.0, .0890, .0350)], .014); lift = lambda y: .007 * sstep(-.055, -.13, y) ** 1.2
    top = lambda y: .0045 * sstep(.0, .09, y)
    Q, nn = contour(o, 34); R = []
    for d, z, k in ((-.006, .0002, 0), (-.0004, .0026, 0), (.0002, .0110, 0), (-.0010, .0118, 0), (-.0010, .0136, 0), (.0002, .0144, .3), (-.0004, .0290, 1), (-.0030, .0318, 1), (-.0068, .0312, 1), (-.0120, .0268, 1)): q = Q + nn * d; q[:, 2] = z + lift(Q[:, 1]) + top(Q[:, 1]) * k; R.append(q)
    s.loft('rub', R, [so * .8, so, so * .5, so * .5, so * 1.25, so * 1.25, so * 1.4, so * 1.4, bed], hard=60, cap={0: so * .8, len(R) - 1: bed}, ao=.8); s.sd.append(lambda p: smax(o(p), np.abs(p[:, 2] - .013) - .0135, .004))
    # 넓은 발등 띠
    a = np.linspace(-1, 1, 17); yc = lambda t: -.028; R1 = []
    def pt(t, v, e):
        """t: 왼쪽 바닥 -> 오른쪽 바닥, v: 앞 0 -> 뒤 1, e: 바깥 두께"""
        y = -.074 + .088 * v - .010 * (1 - abs(t)) * (1 - v) + .012 * (1 - abs(t) ** 2) * v * .8; hw = float(-o(np.array([[-.004, y, 0.]]))[0]) - .0096; hh = mix(.0400, .0600, v ** .8); th = t * PI / 2 * 1.10; r = 2.35; cx, sx = math.sin(th), max(math.cos(th), -.15); n = (abs(cx) ** r + abs(sx) ** r) ** (1 / r); x, z = cx / n, sx / n; m = norm(A(x * hh, 0, z * hw)); return A(-.004 + x * hw, y, .0245 + z * hh) + m * e
    vs = [(0, .0), (.025, .0040), (.10, .0072), (.30, .0072), (.42, .0072), (.52, .0072), (.64, .0072), (.90, .0072), (.975, .0040), (1., .0), (.90, -.0008), (.10, -.0008)]; G = np.array([[pt(t, v, e) for v, e in vs] for t in a]); 
    s.loft('cloth', [G[i] for i in range(len(a))], up, hard=80); s.sd.append(lambda p: np.min([rcone(p, G[i, k], G[i + 1, k], .0040, .00401) for i in range(0, 16, 2) for k in (2, 4, 7)] + [rcone(p, G[i, 5], G[i + 2, 5], .004, .00401) for i in range(0, 15, 2)], 0))
    for v0, v1, c in ((.30, .42, stripe), (.52, .64, stripe)): q = np.array([[pt(t, v, e) for v, e in ((v0, .0066), (v0 + .010, .0079), (v1 - .010, .0079), (v1, .0066))] for t in a]); s.loft('rub', [q[:, j] for j in range(4)], c, closed=False, hard=80)
    s.build(name, mats, g)

def materials(mat):
    """색은 꼭짓점 색에 있다"""
    M = dict(cloth=mat('p_shoe_cloth', '#ffffff', .82, nor='rough_linen', uv=.1), rub=mat('p_shoe_rub', '#ffffff', .58), shine=mat('p_shoe_shine', '#ffffff', .33))
    for m in M.values():
        nt = m.node_tree; b = nt.nodes['Principled BSDF']
        if not b.inputs['Base Color'].is_linked: v = nt.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Col'; nt.links.new(v.outputs[0], b.inputs['Base Color'])
    return M
def make(name, mat, g):
    M = materials(mat)
    if name == 'sneaker': sneaker(name, M, g, H('#3f6a94'), H('#cfc6b4'), H('#efeadf'), H('#b07c4a'), H('#2c4a6e'), (H('#efeadf'), 1), H('#355c83'), H('#2c4a6e'), H('#f4f1ea'), H('#4a77a3'))
    elif name == 'sneaker_w': sneaker(name, M, g, H('#ece8df'), H('#c9beac'), H('#f1ece1'), H('#c89a63'), H('#c4412c'), (H('#ddd6c8'), 0), H('#d9d0c0'), H('#c4412c'), H('#c4412c'), H('#ece8df'))
    elif name == 'boot_kid': rainboot(name, M, g, H('#ecb535'), H('#22242a'), H('#2b3f5c'), H('#e8dcc2'))
    elif name == 'loafer': loafer(name, M, g, H('#4a2c1c'), H('#1b1816'), H('#c29a6b'))
    elif name == 'slide': slide(name, M, g, H('#8b8f95'), H('#25272c'), H('#3a3d44'), H('#eceae4'))
