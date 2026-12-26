"""로봇청소기 탈출 - 사람 만들기 공용 도구.
부드러운 형태(SDF)를 메시로 뽑고, 블렌더로 줄이고, 뼈·애니메이션과 함께 GLB로 쓴다.
좌표: 블렌더 기준 (앞 -Y, 위 +Z). GLB로 쓸 때만 (x, z, -y)로 바꾼다."""
import json, struct, io, math
import numpy as np
import bpy, bmesh
from PIL import Image

A = lambda *v: np.array(v, dtype=np.float64)
PI = math.pi

# ------------------------------------------------------------ 기본 수학
def norm(v, axis=-1):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=axis, keepdims=True), 1e-9)
def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * t
def hexc(h):
    h = h.lstrip('#'); c = np.array([int(h[i:i+2], 16) for i in (0, 2, 4)]) / 255.
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def rot(axis, deg):
    a = norm(A(*axis)); t = math.radians(deg); c, s = math.cos(t), math.sin(t); x, y, z = a
    return np.array([[c+x*x*(1-c), x*y*(1-c)-z*s, x*z*(1-c)+y*s],
                     [y*x*(1-c)+z*s, c+y*y*(1-c), y*z*(1-c)-x*s],
                     [z*x*(1-c)-y*s, z*y*(1-c)+x*s, c+z*z*(1-c)]])
RX = lambda d: rot((1, 0, 0), d)
RY = lambda d: rot((0, 1, 0), d)
RZ = lambda d: rot((0, 0, 1), d)

# ------------------------------------------------------------ 잡음
_rng = np.random.RandomState(7)
_perm = _rng.permutation(256); _perm = np.concatenate([_perm] * 3)
_grad = norm(_rng.normal(size=(256, 3)))
def noise(p):
    p = np.asarray(p, float); i = np.floor(p).astype(int); f = p - i; i &= 255
    u = f * f * f * (f * (f * 6 - 15) + 10)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = _perm[_perm[_perm[(i[:, 0]+dx) & 255] + ((i[:, 1]+dy) & 255)] + ((i[:, 2]+dz) & 255)]
                g = _grad[h]
                d = (g * (f - A(dx, dy, dz))).sum(1)
                w = (u[:, 0] if dx else 1-u[:, 0]) * (u[:, 1] if dy else 1-u[:, 1]) * (u[:, 2] if dz else 1-u[:, 2])
                out = out + d * w
    return out * 1.6
def noise2(a, b, c=0.):
    a = np.asarray(a, float); return noise(np.stack([a, np.broadcast_to(b, a.shape), np.broadcast_to(c, a.shape)], 1))

# ------------------------------------------------------------ SDF
def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def sph(p, c, r): return np.linalg.norm(p - A(*c), axis=1) - r
def ell(p, c, r, R=None):
    q = p - A(*c)
    if R is not None: q = q @ R          # R: 로컬->월드
    r = A(*r)
    k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1)
    return np.where(k0 < 1e-4, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-9))
def box(p, c, h, r, R=None):
    q = p - A(*c)
    if R is not None: q = q @ R
    d = np.abs(q) - (A(*h) - r)
    return np.linalg.norm(np.maximum(d, 0), axis=1) + np.minimum(d.max(1), 0) - r
def rcone(p, a, b, r1, r2):
    a = A(*a); b = A(*b); ba = b - a; l2 = ba @ ba; rr = r1 - r2; a2 = l2 - rr * rr; il2 = 1 / l2
    pa = p - a; y = pa @ ba; z = y - l2
    v = pa * l2 - ba[None] * y[:, None]; x2 = (v * v).sum(1); y2 = y * y * l2; z2 = z * z * l2
    k = np.sign(rr) * rr * rr * x2
    d = (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + y * rr) * il2 - r1
    c1 = np.sign(z) * a2 * z2 > k; c2 = np.sign(y) * a2 * y2 < k
    d = np.where(c2, np.sqrt(x2 + y2) * il2 - r1, d)
    return np.where(c1, np.sqrt(x2 + z2) * il2 - r2, d)
def cap(p, a, b, r): return rcone(p, a, b, r, r * .9999)
def torus(p, c, R, r, axis=2, sq=(1, 1), rz=None):
    q = p - A(*c); o = [i for i in range(3) if i != axis]
    l = np.sqrt((q[:, o[0]] / sq[0]) ** 2 + (q[:, o[1]] / sq[1]) ** 2) - R
    if rz is None: return np.sqrt(l * l + q[:, axis] ** 2) - r
    k = np.sqrt((l / r) ** 2 + (q[:, axis] / rz) ** 2)
    return (k - 1) * min(r, rz)
def plane(p, c, n): return (p - A(*c)) @ norm(A(*n))

def interp(x, xs, ys):
    """단조 3차 보간 (PCHIP)."""
    xs = np.asarray(xs, float); ys = np.asarray(ys, float)
    h = np.diff(xs); d = np.diff(ys) / h; m = np.zeros_like(ys)
    for i in range(1, len(xs) - 1):
        if d[i-1] * d[i] > 0:
            w1 = 2*h[i] + h[i-1]; w2 = h[i] + 2*h[i-1]; m[i] = (w1 + w2) / (w1/d[i-1] + w2/d[i])
    m[0] = d[0]; m[-1] = d[-1]
    x = np.clip(x, xs[0], xs[-1]); i = np.clip(np.searchsorted(xs, x) - 1, 0, len(xs) - 2)
    t = (x - xs[i]) / h[i]
    return ((1+2*t)*(1-t)**2)*ys[i] + t*(1-t)**2*h[i]*m[i] + t*t*(3-2*t)*ys[i+1] + t*t*(t-1)*h[i]*m[i+1]

class Lathe:
    """z마다 가로 반지름 a, 세로 반지름 b, 중심 cy 를 갖는 몸통. pw>2 면 네모에 가까운 단면."""
    def __init__(s, z, a, b, cy=None, pw=2.2, cap=.02):
        s.z = z; s.a = a; s.b = b; s.cy = cy if cy is not None else [0] * len(z); s.pw = pw; s.cap = cap
    def parts(s, p):
        z = p[:, 2]; a = interp(z, s.z, s.a); b = interp(z, s.z, s.b); cy = interp(z, s.z, s.cy); return a, b, cy
    def side(s, p):
        a, b, cy = s.parts(p)
        x = np.abs(p[:, 0]) / a; y = np.abs(p[:, 1] - cy) / b
        k = (x ** s.pw + y ** s.pw + 1e-12) ** (1 / s.pw)
        gx = x ** (s.pw-1) / a; gy = y ** (s.pw-1) / b
        g = np.sqrt(gx*gx + gy*gy) / np.maximum(k, 1e-4) ** (s.pw-1)
        return (k - 1) / np.maximum(g, 1 / max(max(s.a), max(s.b)) * .7)
    def __call__(s, p):
        d = s.side(p); c = np.maximum(s.z[0] - p[:, 2], p[:, 2] - s.z[-1])
        return smax(d, c, s.cap)
    def ang(s, p):
        a, b, cy = s.parts(p); return np.arctan2(p[:, 0] / a, -(p[:, 1] - cy) / b)   # 앞이 0

def crom(pts, n=6):
    pts = np.asarray(pts, float); P = np.vstack([2*pts[0]-pts[1], pts, 2*pts[-1]-pts[-2]]); out = []
    for i in range(1, len(P) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            p0, p1, p2, p3 = P[i-1:i+3]
            out.append(.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t**3))
    out.append(P[-2]); return np.array(out)

class Tube:
    """부드러운 곡선을 따라가는 관. pts: (n,3), r: 반지름들."""
    def __init__(s, pts, r, n=6, ref=(0, -1, 0)):
        q = crom(np.column_stack([np.asarray(pts, float), r]), n); s.P = q[:, :3]; s.r = q[:, 3]
        s.len = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(s.P, axis=0), axis=1))]); s.ref = norm(A(*ref))
    def coord(s, p):
        """(중심선까지 거리, 길이 좌표, 각도, 반지름)"""
        best = np.full(len(p), 1e9); S = np.zeros(len(p)); Rr = np.zeros(len(p)); C = np.zeros((len(p), 3)); T = np.zeros((len(p), 3))
        for i in range(len(s.P) - 1):
            a, b = s.P[i], s.P[i+1]; ab = b - a; L = np.linalg.norm(ab)
            t = np.clip((p - a) @ ab / (L * L), 0, 1); q = a + t[:, None] * ab; d = np.linalg.norm(p - q, axis=1)
            r = s.r[i] + (s.r[i+1] - s.r[i]) * t; m = d - r < best
            best = np.where(m, d - r, best); S = np.where(m, s.len[i] + t * L, S); Rr = np.where(m, r, Rr)
            C = np.where(m[:, None], q, C); T = np.where(m[:, None], ab / L, T)
        v = p - C; e1 = norm(s.ref - T * (T @ s.ref)[:, None]); e2 = np.cross(T, e1)
        return best, S, np.arctan2((v * e2).sum(1), (v * e1).sum(1)), Rr
    def __call__(s, p):
        d = np.full(len(p), 1e9)
        for i in range(len(s.P) - 1): d = np.minimum(d, rcone(p, s.P[i], s.P[i+1], s.r[i], s.r[i+1]))
        return d

def grad(f, p, e=.002):
    g = np.empty_like(p)
    for i in range(3):
        q = p.copy(); q[:, i] += e; a = f(q); q[:, i] -= 2*e; g[:, i] = a - f(q)
    return g / (2 * e)

def on_surface(f, p, d=(0, 1, 0), far=.25):
    """p 에서 -d 쪽으로 물러난 곳에서 d 방향으로 쏘아 표면을 찾는다"""
    d = norm(A(*d)); o = A(*p) - d * far; t = 0
    for _ in range(80):
        v = f((o + d * t)[None])[0]
        if abs(v) < 1e-4: break
        t += v * .8
    return o + d * t

# ------------------------------------------------------------ 메시 뽑기
def surface_nets(f, lo, hi, h, B=4, slack=1.9):
    lo = A(*lo); hi = A(*hi); nb = np.ceil((hi - lo) / (h * B)).astype(int); n = nb * B + 1
    bi = np.stack(np.meshgrid(*[np.arange(k) for k in nb], indexing='ij'), -1).reshape(-1, 3)
    fc = f(lo + (bi + .5) * B * h)
    act = np.abs(fc) < h * B * .866 * slack
    V = np.empty(n, np.float32)
    sg = np.where(fc < 0, -1., 1.).reshape(nb)
    ix = [np.minimum(np.arange(n[i]) // B, nb[i]-1) for i in range(3)]
    V[:] = sg[np.ix_(*ix)]
    off = np.stack(np.meshgrid(*[np.arange(B+1)] * 3, indexing='ij'), -1).reshape(-1, 3)
    ab = bi[act]
    for s in range(0, len(ab), 3000):
        g = (ab[s:s+3000, None] * B + off[None]).reshape(-1, 3)
        V[g[:, 0], g[:, 1], g[:, 2]] = f(lo + g * h)
    V[0] = V[-1] = 1; V[:, 0] = V[:, -1] = 1; V[:, :, 0] = V[:, :, -1] = 1
    ins = V < 0
    cnt = sum(ins[a:n[0]-1+a, b:n[1]-1+b, c:n[2]-1+c].astype(np.int8) for a in (0, 1) for b in (0, 1) for c in (0, 1))
    cells = np.argwhere((cnt > 0) & (cnt < 8))
    cor = np.array([[a, b, c] for a in (0, 1) for b in (0, 1) for c in (0, 1)])
    val = np.stack([V[cells[:, 0]+a, cells[:, 1]+b, cells[:, 2]+c] for a, b, c in cor], 1)
    acc = np.zeros((len(cells), 3)); k = np.zeros(len(cells))
    for i in range(8):
        for j in range(i+1, 8):
            if np.abs(cor[i]-cor[j]).sum() == 1:
                fa, fb = val[:, i], val[:, j]; m = (fa < 0) != (fb < 0)
                t = np.where(m, fa / np.where(m, fa - fb, 1), 0)
                acc += np.where(m[:, None], cor[i] + (cor[j]-cor[i]) * t[:, None], 0); k += m
    P = lo + h * (cells + acc / k[:, None])
    idx = np.full(n - 1, -1, np.int64); idx[cells[:, 0], cells[:, 1], cells[:, 2]] = np.arange(len(cells))
    Q = []
    for ax in range(3):
        o1, o2 = (ax+1) % 3, (ax+2) % 3
        sl0 = [slice(None)] * 3; sl1 = [slice(None)] * 3; sl0[ax] = slice(0, -1); sl1[ax] = slice(1, None)
        a = ins[tuple(sl0)]; b = ins[tuple(sl1)]; e = np.argwhere(a != b)
        e = e[(e[:, o1] > 0) & (e[:, o2] > 0) & (e[:, o1] < n[o1]-1) & (e[:, o2] < n[o2]-1)]
        flip = a[e[:, 0], e[:, 1], e[:, 2]]
        def c(d1, d2):
            q = e.copy(); q[:, o1] -= d1; q[:, o2] -= d2; return idx[q[:, 0], q[:, 1], q[:, 2]]
        q = np.stack([c(1, 1), c(0, 1), c(0, 0), c(1, 0)], 1)
        Q.append(np.where(flip[:, None], q, q[:, ::-1]))
    return P, np.concatenate(Q)

def relax(f, P, Q, it=4, w=.6):
    E = np.concatenate([Q[:, [i, (i+1) % Q.shape[1]]] for i in range(Q.shape[1])]); E = np.concatenate([E, E[:, ::-1]])
    deg = np.maximum(np.bincount(E[:, 0], minlength=len(P)), 1)
    for _ in range(it):
        L = np.stack([np.bincount(E[:, 0], weights=P[E[:, 1], i], minlength=len(P)) for i in range(3)], 1) / deg[:, None] - P
        g = grad(f, P); g2 = (g * g).sum(1, keepdims=True); n = g / np.sqrt(np.maximum(g2, 1e-9))
        L -= n * (L * n).sum(1, keepdims=True)
        P = P + L * w; P = snap(f, P, 1)
    return P
def snap(f, P, it=2, lim=.004):
    for _ in range(it):
        d = f(P); g = grad(f, P); g2 = np.maximum((g * g).sum(1), .25)
        s = np.clip(d / g2, -lim, lim); P = P - g * s[:, None]
    return P

def decimate(P, Q, tris, dens=None, factor=1.0):
    me = bpy.data.meshes.new('d'); me.from_pydata(P.tolist(), [], Q.tolist()); me.update()
    ob = bpy.data.objects.new('d', me); bpy.context.collection.objects.link(ob)
    n = len(Q) * (Q.shape[1] - 2)
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / n); m.use_collapse_triangulate = True
    if dens is not None:
        g = ob.vertex_groups.new(name='w')
        q = np.clip(np.round(dens * 20) / 20, 0, 1)
        for v in np.unique(q): g.add(np.nonzero(q == v)[0].tolist(), float(v), 'REPLACE')
        m.vertex_group = 'w'; m.vertex_group_factor = factor
    dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg); mm = ev.to_mesh(); mm.calc_loop_triangles()
    p = np.empty(len(mm.vertices) * 3); mm.vertices.foreach_get('co', p); t = np.empty(len(mm.loop_triangles) * 3, np.int64); mm.loop_triangles.foreach_get('vertices', t)
    ev.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    return p.reshape(-1, 3), t.reshape(-1, 3)

class Geo:
    """P,N,C(rgba 선형),UV(면 모서리), T(삼각형), W{뼈:무게}"""
    pass

def bounds_guess(f, lo, hi, h=.03):
    g = np.stack(np.meshgrid(*[np.arange(lo[i], hi[i], h) for i in range(3)], indexing='ij'), -1).reshape(-1, 3)
    d = f(g); q = g[d < h * 1.5]; return q.min(0) - h * 1.2, q.max(0) + h * 1.2

def solid(f, h, tris, box=((-.6, -.6, -.05), (.6, .6, 1.9)), rx=4, dens=None, ne=.002, factor=1.0):
    lo, hi = bounds_guess(f, *box); P, Q = surface_nets(f, lo, hi, h); P = relax(f, P, Q, rx)
    if tris and tris < len(Q) * 2:
        P, T = decimate(P, Q, tris, None if dens is None else dens(P), factor); P = snap(f, P, 2)
    else: T = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
    g = Geo(); g.P = P; g.T = T; g.N = norm(grad(f, P, ne)); g.f = f
    fn = np.cross(P[T[:, 1]]-P[T[:, 0]], P[T[:, 2]]-P[T[:, 0]]); keep = np.linalg.norm(fn, axis=1) > 1e-10; g.T = T[keep]
    return g

def revolve(c, ax, prof, n=28):
    """단면 [(높이, 반지름)] 을 축 ax 둘레로 돌린 메시. 단면은 바깥을 따라 아래->위 순서."""
    ax = norm(A(*ax)); e1 = norm(np.cross(ax, A(.3, 1, .2))); e2 = np.cross(ax, e1); pr = np.array(prof, float); m = len(pr); P = []; N = []
    tg = np.gradient(pr, axis=0); nr = norm(np.stack([-tg[:, 1], tg[:, 0]], 1))
    for i in range(n):
        t = 2 * PI * i / n; d = e1 * math.cos(t) + e2 * math.sin(t); P.append(A(*c) + pr[:, :1] * ax + pr[:, 1:] * d); N.append(nr[:, :1] * ax + nr[:, 1:] * d)
    T = [t for i in range(n) for j in range(m-1) for t in ((i*m+j, ((i+1) % n)*m+j, ((i+1) % n)*m+j+1), (i*m+j, ((i+1) % n)*m+j+1, i*m+j+1))]
    g = Geo(); g.P = np.concatenate(P); g.N = norm(np.concatenate(N)); T = np.array(T); fn = np.cross(g.P[T[:, 1]]-g.P[T[:, 0]], g.P[T[:, 2]]-g.P[T[:, 0]]); T = T[np.linalg.norm(fn, axis=1) > 1e-10]; fn = np.cross(g.P[T[:, 1]]-g.P[T[:, 0]], g.P[T[:, 2]]-g.P[T[:, 0]])
    fl = (fn * g.N[T[:, 0]]).sum(1) < 0; T[fl] = T[fl][:, ::-1]; g.T = T; return g

# ------------------------------------------------------------ UV
def uv_box(scale):
    def u(P, N):                                   # P:(F,3,3) N:(F,3)
        ax = np.argmax(np.abs(N) * A(1, 1, .9), 1); o = np.array([[1, 2], [0, 2], [0, 1]])[ax]
        return np.take_along_axis(P, o[:, None, :].repeat(3, 1), 2) / scale
    return u
def uv_wrap(fn, period):
    """fn(P)->(u,v). u 의 한 바퀴는 period (타일 수, 정수)."""
    def u(P, N):
        F = len(P); a = np.stack(fn(P.reshape(-1, 3)), 1).reshape(F, 3, 2); x = a[:, :, 0]
        x += np.where(x.max(1, keepdims=True) - x > period * .5, period, 0); a[:, :, 0] = x; return a
    return u

# ------------------------------------------------------------ 무게
def chain_w(p, J, bones, r, half=None):
    """J: 관절점들 (len(bones)+1), 각 안쪽 관절에서 부드럽게 넘어간다. half: {관절번호: 반쪽뼈}"""
    J = np.asarray(J, float); n = len(bones); W = {b: np.zeros(len(p)) for b in bones}
    if half: W.update({b: np.zeros(len(p)) for b in half.values()})
    rem = np.ones(len(p)); r = np.broadcast_to(r, n) if np.ndim(r) == 0 else r
    for i in range(n - 1):
        d = norm(norm(J[i+1]-J[i]) + norm(J[i+2]-J[i+1])); s = (p - J[i+1]) @ d; rr = r[i]
        if half and i + 1 in half:
            a = sstep(-rr, 0, s); b = sstep(0, rr, s)
            W[bones[i]] += rem * (1 - a); W[half[i+1]] += rem * (a - b); rem = rem * b
        else:
            t = sstep(-rr, rr, s); W[bones[i]] += rem * (1 - t); rem = rem * t
    W[bones[-1]] += rem; return W
def rigid(b): return lambda p: {b: np.ones(len(p))}
def mixw(a, b, t):
    W = {k: v * (1 - t) for k, v in a.items()}
    for k, v in b.items(): W[k] = W.get(k, 0) + v * t
    return W

# ------------------------------------------------------------ 텍스처
def fnoise(n, m, sx, sy, seed=0, lo=0):
    """주기적인 잡음 (타일). sx, sy: 픽셀 크기(흐림 정도). lo>0 이면 띠 통과."""
    r = np.random.RandomState(seed); w = np.fft.fft2(r.normal(size=(m, n)))
    fx = np.fft.fftfreq(n)[None]; fy = np.fft.fftfreq(m)[:, None]
    H = np.exp(-2 * (np.pi ** 2) * ((fx * sx) ** 2 + (fy * sy) ** 2))
    if lo: H = H - np.exp(-2 * (np.pi ** 2) * ((fx * sx * lo) ** 2 + (fy * sy * lo) ** 2))
    o = np.fft.ifft2(w * H).real; return (o - o.mean()) / o.std()
def nmap(h, s):
    """높이(위가 +v) -> OpenGL 노멀맵. 배열 0행 = 그림 맨 위 = v 0 (glTF)."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * s; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5 * s
    n = np.stack([-dx, dy, np.ones_like(h)], -1); n = norm(n); return ((n * .5 + .5) * 255 + .5).astype(np.uint8)
def u8(x): return (np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)
def rank01(h):
    r = np.empty(h.size); r[np.argsort(h.ravel())] = np.linspace(0, 1, h.size); return r.reshape(h.shape)

def tex_knit(n=256, cols=6, rows=8, rib=0):
    y, x = np.mgrid[0:n, 0:n] / n; cx = x * cols; cy = y * rows; u = cx % 1; s = np.abs(u - .5) * 2     # s: 0 가운데, 1 가장자리
    ph = cy + s * .75; st = np.abs(np.cos(np.pi * ph)) ** .6; pr = np.clip(1 - ((s - .5) * 2) ** 4, 0, 1) ** .5
    h = st * pr
    h += fnoise(n, n, 1.2, 1.2, 3) * .05
    if rib:
        c = np.floor(cx).astype(int) % rib; h = h * np.where(c == rib-1, .45, 1) - np.where(c == rib-1, .8, 0)
    k = np.clip(h, 0, 1); alb = mix(.52, 1., k ** .8) * (1 + .05 * fnoise(n, n, 2, 2, 5))
    return dict(n=nmap(h, 5.5), c=u8(np.repeat(alb[..., None], 3, -1)))
def tex_puffer(n=512, m=256):
    y, x = np.mgrid[0:m, 0:n]; v = y / m; e = np.minimum(v, 1 - v) * 2
    a = np.abs(fnoise(n, m, 7, 60, 1)); b = np.abs(fnoise(n, m, 15, 80, 2)); c = fnoise(n, m, 24, 24, 4)
    fall = np.exp(-(e / .42) ** 1.5)
    h = -(np.exp(-a * 3.2) * .8 + np.exp(-b * 3.) * 1.3) * fall * 3.2 + c * .35
    st = np.exp(-(np.minimum(v, 1 - v) * m / 2.6) ** 2) * (.45 + .55 * (np.sin(x / n * 2*np.pi * 40) > -.2)); h -= st * 2.6
    fine = fnoise(n, m, .8, .8, 9) * .06
    r = np.clip(.42 + .10 * np.exp(-(e / .3) ** 2) + .02 * c, 0, 1)
    alb = 1 - .16 * fall * np.exp(-b * 3) - .28 * st
    return dict(n=nmap(h + fine, 1.0), c=u8(np.repeat(alb[..., None], 3, -1)), r=u8(np.stack([np.ones_like(r), r, np.zeros_like(r)], -1)))
def tex_weave(n=256, k=64):
    y, x = np.mgrid[0:n, 0:n] / n * k * 2 * np.pi
    h = np.maximum(np.sin(x) * np.where(np.sin(y/2) > 0, 1, .4), np.sin(y) * np.where(np.sin(x/2) > 0, 1, .4)) * .35
    h += fnoise(n, n, 14, 14, 11) * .9 + fnoise(n, n, 4, 4, 12) * .22
    return dict(n=nmap(h, .8))
def tex_sherpa(n=512, seed=21, cell=30):
    r = np.random.RandomState(seed); k = n // cell; g = np.stack(np.meshgrid(np.arange(k), np.arange(k), indexing='ij'), -1).reshape(-1, 2)
    c = (g + r.uniform(.05, .95, g.shape)) * n / k; rad = r.uniform(.78, 1.12, len(g)) * cell
    y, x = np.mgrid[0:n, 0:n]; h = np.zeros((n, n))
    for (cx, cy), q in zip(c, rad):
        dx = (x - cx + n/2) % n - n/2; dy = (y - cy + n/2) % n - n/2; d = np.sqrt(dx*dx + dy*dy) / q
        an = np.arctan2(dy, dx); curl = .12 * np.sin(an * 2 + d * 9 + cx); h = np.maximum(h, np.sqrt(np.clip(1 - d*d, 0, 1)) + np.where(d < 1, curl, 0))
    h = h + fnoise(n, n, 1.6, 1.6, 22) * .07
    alb = mix(.88, 1., np.clip(h, 0, 1) ** .8)   # 골을 짙게 하면 털이 아니라 돌처럼 보인다
    return dict(n=nmap(h, cell * .30), c=u8(np.repeat(alb[..., None], 3, -1)))
def tex_fur(n=256, s=1.5, clump=7, seed=31):
    h = fnoise(n, n, s, s, seed) + .55 * fnoise(n, n, clump, clump, seed+1); h = rank01(h)
    a = .30 + .70 * h ** .85                              # 문턱 0.5~1 사이에서 점점 가늘어진다
    t = .80 + .2 * rank01(fnoise(n, n, s, s, seed+2)); o = np.stack([t, t, t, a], -1); return dict(c=u8(o))
def tex_hair(n=256):
    h = fnoise(n, n, 1.6, 90, 41) * .8 + fnoise(n, n, 5, 120, 42) * 1.3 + fnoise(n, n, 14, 160, 43) * 1.6
    alb = .80 + .2 * rank01(fnoise(n, n, 3, 110, 42)); return dict(n=nmap(h, 1.1), c=u8(np.repeat(alb[..., None], 3, -1)))
def tex_grain(n=256):
    h = -np.abs(fnoise(n, n, 5, 5, 51)) * .9 + fnoise(n, n, 1.2, 1.2, 52) * .12; return dict(n=nmap(h, 1.5))
def star_mask(x, y, r, n=5, inner=.52, rnd=.0):
    a = np.arctan2(x, -y); k = np.pi / n; b = np.abs((a % (2*k)) - k); rr = np.hypot(x, y)
    px, py = rr * np.cos(b), rr * np.sin(b); p1 = A(-r, 0); 
    # 가장 가까운 모서리(바깥 꼭짓점-안 꼭짓점) 부호 거리
    o = np.array([-1., 0]) * 0; v0 = np.array([r * np.cos(k), r * np.sin(k)]); v1 = np.array([r * inner, 0.])
    d = v0 - v1; nrm = np.array([d[1], -d[0]]) / np.hypot(*d); return (px - v1[0]) * nrm[0] + (py - v1[1]) * nrm[1]
def tex_stars(bg, fg, fg2, n=512):
    S = 2; N = n * S; y, x = np.mgrid[0:N, 0:N] / N; img = np.repeat(np.repeat(np.array(bg)[None, None], N, 0), N, 1).astype(float)
    for cx, cy, r, ro, c in [(.24, .22, .125, .2, fg), (.74, .30, .085, -.5, fg2), (.50, .66, .12, .9, fg), (.06, .72, .075, .4, fg2), (.86, .82, .105, -.2, fg), (.50, .02, .055, .1, fg2), (.24, .50, .035, .1, fg), (.76, .56, .03, .6, fg)]:
        dx = (x - cx + .5) % 1 - .5; dy = (y - cy + .5) % 1 - .5; c_, s_ = np.cos(ro), np.sin(ro)
        d = star_mask(dx * c_ - dy * s_, dx * s_ + dy * c_, r) - .008; m = np.clip(.5 - d * N / 2.5, 0, 1)[..., None]; img = img * (1 - m) + np.array(c) * m
    img = img.reshape(n, S, n, S, 3).mean((1, 3)); return u8(img)
def srgb(h): h = h.lstrip('#'); return [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
def tex_stripes(bg, fg, n=256, k=4, w=.12):
    x = (np.arange(n) / n * k) % 1; m = np.clip(.5 - (np.abs(x - .5) - w / 2) * n / k / 1.5, 0, 1)[None, :, None]
    img = np.array(bg) * (1 - m) + np.array(fg) * m; img = np.repeat(img, n, 0) * (1 + .02 * fnoise(n, n, 1.2, 1.2, 61))[..., None]; return u8(img)

# ------------------------------------------------------------ 뼈대와 자세
class Rig:
    def __init__(s): s.names = []; s.par = {}; s.pos = {}
    def add(s, n, parent, pos): s.names.append(n); s.par[n] = parent; s.pos[n] = A(*pos); return s
def quat(R):
    m = R; t = np.trace(m)
    if t > 0: S = math.sqrt(t+1)*2; q = [(m[2,1]-m[1,2])/S, (m[0,2]-m[2,0])/S, (m[1,0]-m[0,1])/S, .25*S]
    elif m[0,0] > m[1,1] and m[0,0] > m[2,2]: S = math.sqrt(1+m[0,0]-m[1,1]-m[2,2])*2; q = [.25*S, (m[0,1]+m[1,0])/S, (m[0,2]+m[2,0])/S, (m[2,1]-m[1,2])/S]
    elif m[1,1] > m[2,2]: S = math.sqrt(1+m[1,1]-m[0,0]-m[2,2])*2; q = [(m[0,1]+m[1,0])/S, .25*S, (m[1,2]+m[2,1])/S, (m[0,2]-m[2,0])/S]
    else: S = math.sqrt(1+m[2,2]-m[0,0]-m[1,1])*2; q = [(m[0,2]+m[2,0])/S, (m[1,2]+m[2,1])/S, .25*S, (m[1,0]-m[0,1])/S]
    return np.array(q)
def qmat(q):
    x, y, z, w = q / np.linalg.norm(q)
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def slerpR(Ra, Rb, t):
    a, b = quat(Ra), quat(Rb)
    if a @ b < 0: b = -b
    d = min(1, a @ b); th = math.acos(d)
    if th < 1e-4: q = a + (b - a) * t
    else: q = (math.sin((1-t)*th) * a + math.sin(t*th) * b) / math.sin(th)
    return qmat(q)
def frame(d, pole):
    d = norm(d); p = pole - d * (d @ pole); p = norm(p); return np.stack([d, p, np.cross(d, p)], 1)
def aim(d0, p0, d1, p1): return frame(A(*d1), A(*p1)) @ frame(A(*d0), A(*p0)).T
def hinge(H, E, pole):
    """굽힘 평면의 법선. 비틀림을 여기서 얻으면 뼈가 pole 방향을 지나가도 뒤집히지 않는다."""
    d = norm(E - H); p = A(*pole); return norm(np.cross(d, p - d * (d @ p)))
def ik2(H, T, l1, l2, pole):
    """두 마디 관절. (무릎 위치, 실제 끝 위치)"""
    v = T - H; L = np.linalg.norm(v); d = v / max(L, 1e-6); L = min(max(L, abs(l1-l2) + .004), (l1+l2) * .9995)
    c = (l1*l1 + L*L - l2*l2) / (2*l1*L); p = pole - d * (d @ pole); p = norm(p)
    return H + d * l1 * c + p * l1 * math.sqrt(max(0, 1 - c*c)), H + d * L

class Pose:
    """세계 회전 R[뼈], 위치는 부모를 따라가며 계산. hips 만 이동."""
    def __init__(s, rig): s.r = rig; s.R = {}; s.off = {}; s.scl = {}
    def world(s):
        X = {}
        for n in s.r.names:
            p = s.r.par[n]
            if n not in s.R: s.R[n] = s.R[p] if p else np.eye(3)
            base = X[p] + s.R[p] @ (s.r.pos[n] - s.r.pos[p]) if p else s.r.pos[n]
            X[n] = base + s.off.get(n, 0)
        return X
    def at(s, n):
        """현재까지 정해진 회전으로 뼈 위치"""
        p = s.r.par[n]
        if p is None: return s.r.pos[n] + s.off.get(n, 0)
        Rp = s.rot(p); return s.at(p) + Rp @ (s.r.pos[n] - s.r.pos[p]) + s.off.get(n, 0)
    def rot(s, n):
        while n is not None and n not in s.R: n = s.r.par[n]
        return s.R[n] if n else np.eye(3)

# ------------------------------------------------------------ GLB
C4 = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)       # 블렌더 -> glTF
def png(arr):
    b = io.BytesIO(); Image.fromarray(arr).save(b, 'PNG'); return b.getvalue()
class Glb:
    def __init__(s):
        s.j = dict(asset=dict(version='2.0', generator='people.py'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[], buffers=[], materials=[], textures=[], images=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)], skins=[], animations=[]); s.b = bytearray(); s.tex = {}
    def view(s, data, target=None):
        while len(s.b) % 4: s.b.append(0)
        v = dict(buffer=0, byteOffset=len(s.b), byteLength=len(data)); s.b += data
        if target: v['target'] = target
        s.j['bufferViews'].append(v); return len(s.j['bufferViews']) - 1
    def acc(s, a, typ, ct, target=None, mm=False, normalized=False):
        dt = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[ct]; a = np.ascontiguousarray(a, dt)
        d = dict(bufferView=s.view(a.tobytes(), target), componentType=ct, count=len(a), type=typ)
        if normalized: d['normalized'] = True
        if mm: f = a.reshape(len(a), -1); d['min'] = [float(x) for x in f.min(0)]; d['max'] = [float(x) for x in f.max(0)]
        s.j['accessors'].append(d); return len(s.j['accessors']) - 1
    def texture(s, key, arr):
        if key not in s.tex:
            s.j['images'].append(dict(name=key, mimeType='image/png', bufferView=s.view(png(arr)))); s.j['textures'].append(dict(sampler=0, source=len(s.j['images']) - 1)); s.tex[key] = len(s.j['textures']) - 1
        return s.tex[key]
    def save(s, path):
        s.j['buffers'] = [dict(byteLength=len(s.b))]
        for k in [k for k in s.j if s.j[k] == []]: del s.j[k]
        js = json.dumps(s.j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); b = bytes(s.b) + b'\0' * (-len(s.b) % 4)
        open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(b)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(b), 0x004E4942) + b)
