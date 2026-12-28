"""먼지(로봇청소기) 만들기 → assets/robot.glb
실행: bl/v/bin/python robot.py [--draft] [--no-render]
치수는 mm로 적고 메시를 만들 때 m로 바꾼다. θ=0 이 앞(-Y), +θ 가 +X 쪽."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hero_lib import *
from PIL import Image, ImageDraw, ImageFilter

DRAFT = '--draft' in sys.argv
RENDER = '--no-render' not in sys.argv
scene = reset()
pi, rad = math.pi, math.radians
MM = .001
R = 175.
BUMP = rad(100)           # 범퍼 반각
LID_R = 149.8
TUR = (0., -58.)          # 라이다 중심
BTN = (50., 62.)          # 버튼(크레파스 얼굴의 코)
VENT_Z = 45.
SCR_Z, SCR_W, SCR_H = 43.5, 130., 35.


def lid_z(x, y):
    return 77.1 + 1.7 * (1 - (np.hypot(x, y) / 150.) ** 2)


# ================================================================ 텍스처 지도(1024)
A = 1024
PX = 2.07                                   # 윗면 px/mm
DISC = (368., 368.)                         # 윗면 중심 px
SIDE_Y0, SIDE_H = 748, 268                  # 옆면 띠
SIDE_S = 1008 / (2 * (pi - BUMP) * R)       # px/mm
CAP = (846., 372., 2.05)                    # 터릿 뚜껑 중심, px/mm
SW = {k: (752 + 44 * i, 700, 40) for i, k in enumerate(['dark', 'rubber', 'orange', 'gloss', 'metal', 'cream'])}
TAPE = (748, 8, 268, 100)
STAR = (748, 120, 136, 136)


def uv_px(x, y):
    return np.stack([np.asarray(x) / A, 1 - np.asarray(y) / A], -1)


def uv_top(x, y):                           # 뒤에서 본 그림이 바로 서도록 (오른쪽=-X, 위=-Y)
    return uv_px(DISC[0] - np.asarray(x) * PX, DISC[1] + np.asarray(y) * PX)


def uv_sw(name, n):
    x, y, s = SW[name]
    return np.tile(uv_px(x + s / 2, y + s / 2), (n, 1))


# ================================================================ 기하 도구
class B:
    """정점·면·루프 UV를 모으는 통"""
    def __init__(s):
        s.v, s.f, s.uv = [], [], []
        s.n = 0

    def add(s, v, f, uv):
        """uv: 정점별"""
        v = np.asarray(v, float).reshape(-1, 3)
        uv = np.asarray(uv, float).reshape(-1, 2)
        assert len(uv) == len(v), (len(uv), len(v))
        for q in f:
            s.f.append([i + s.n for i in q])
            s.uv.extend(uv[list(q)])
        s.v.append(v)
        s.n += len(v)

    def obj(s, name, mat, origin=(0, 0, 0), sharp=32, wn=True, parent=None):
        v = (np.concatenate(s.v) - np.asarray(origin)) * MM
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(p) for p in v.tolist()], [], s.f)
        lay = me.uv_layers.new(name='UVMap')
        lay.data.foreach_set('uv', np.asarray(s.uv, np.float32).ravel())
        me.update()
        import bmesh
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-6)
        bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
        bm.to_mesh(me)
        bm.free()
        me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
        me.set_sharp_from_angle(angle=rad(sharp))
        me.materials.append(mat)
        o = bpy.data.objects.new(name, me)
        scene.collection.objects.link(o)
        if wn:
            m = o.modifiers.new('wn', 'WEIGHTED_NORMAL')
            m.keep_sharp = True
            m.weight = 60
        if parent:
            o.parent = parent
            o.location = (np.asarray(origin) - np.asarray(parent['origin'])) * MM
        else:
            o.location = np.asarray(origin) * MM
        o['origin'] = [float(c) for c in origin]
        return o


def grid_faces(nu, nv, close_u=False, close_v=False, flip=False):
    f = []
    for i in range(nu if close_u else nu - 1):
        for j in range(nv if close_v else nv - 1):
            a, b = i * nv + j, ((i + 1) % nu) * nv + j
            c, d = ((i + 1) % nu) * nv + (j + 1) % nv, i * nv + (j + 1) % nv
            f.append((d, c, b, a) if flip else (a, b, c, d))
    return f


def lathe(b, prof, seg, center=(0, 0), uv=None, sw=None, rmod=None, axis='z', flip=False, cap0=False, cap1=False):
    """prof: [(r,z)] 아래→위 바깥쪽 순서면 바깥을 본다"""
    prof = np.asarray(prof, float)
    t = np.linspace(0, 2 * pi, seg, endpoint=False)
    V = np.zeros((seg, len(prof), 3))
    r = np.tile(prof[:, 0], (seg, 1))
    if rmod is not None:
        r = rmod(t, prof, r)
    V[..., 0] = np.sin(t)[:, None] * r
    V[..., 1] = -np.cos(t)[:, None] * r
    V[..., 2] = prof[:, 1]
    f = grid_faces(seg, len(prof), close_u=True)
    n = len(prof)
    if cap0:
        f.append(tuple(i * n for i in range(seg))[::-1])
    if cap1:
        f.append(tuple(i * n + n - 1 for i in range(seg)))
    if axis == 'x':
        V = V[..., [2, 0, 1]]
    V = V.reshape(-1, 3)
    if axis == 'z':
        V[:, 0] += center[0]
        V[:, 1] += center[1]
    if flip:
        f = [q[::-1] for q in f]
    U = uv(V) if uv is not None else uv_sw(sw, len(V))
    b.add(V, f, U)
    return V


def arc(c, r, a0, a1, n, ends=True):
    """(r,z) 평면 원호. c 중심, r=(rx,rz)"""
    a = np.linspace(a0, a1, n)
    if not ends:
        a = a[1:-1]
    return [(c[0] + r[0] * math.cos(x), c[1] + r[1] * math.sin(x)) for x in a]


def plate(b, outline, bevel, depth, zf, uv, rings=5, bn=4, center=None):
    """볼록한 외곽선 판: 옆면 + 둥근 모서리 + 윗면"""
    P = np.asarray(outline, float)
    n = len(P)
    T = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    N = np.stack([-T[:, 1], T[:, 0]], 1)     # 안쪽(반시계 외곽선)
    c = P.mean(0) if center is None else np.asarray(center, float)
    levels = [(0, -depth)]
    for i in range(bn + 1):
        a = i / bn * pi / 2
        levels.append((bevel * (1 - math.cos(a)), -bevel * (1 - math.sin(a))))
    V, U = [], []
    for off, dz in levels:
        q = P + N * off
        V.append(np.column_stack([q, zf(q[:, 0], q[:, 1]) + dz]))
    base = P + N * bevel
    for k in range(1, rings):
        t = (k / rings) ** .8
        q = base + (c - base) * t
        V.append(np.column_stack([q, zf(q[:, 0], q[:, 1])]))
    m = len(V)
    V = np.concatenate(V)
    f = []
    for k in range(m - 1):
        for i in range(n):
            j = (i + 1) % n
            f.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    V = np.vstack([V, [c[0], c[1], zf(np.array(c[0]), np.array(c[1]))]])
    ci = len(V) - 1
    for i in range(n):
        f.append(((m - 1) * n + i, (m - 1) * n + (i + 1) % n, ci))
    b.add(V, f, uv(V))


def rrect(w, h, r, nc=7, nx=1, ny=1):
    """둥근 사각형 외곽선(반시계)"""
    pts = []
    cs = [(w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, pi / 2), (-w / 2 + r, -h / 2 + r, pi), (w / 2 - r, -h / 2 + r, 1.5 * pi)]
    for k, (cx, cy, a0) in enumerate(cs):
        for i in range(nc):
            a = a0 + pi / 2 * i / (nc - 1)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
        n = nx if k % 2 == 0 else ny
        cx2, cy2, a2 = cs[(k + 1) % 4]
        p, q = pts[-1], (cx2 + r * math.cos(a2), cy2 + r * math.sin(a2))
        for i in range(1, n):
            pts.append((p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n))
    return np.array(pts)


def wall_r(z):
    """옆벽: 아주 살짝 배부른 벽"""
    return R + .5 * (1 - ((z - 43.5) / 21.5) ** 2) - .0


def on_wall(s, z, h, th0=0.):
    """옆벽에 붙이기: s=오른쪽(+θ) mm, h=바깥 높이"""
    s, z, h = map(np.asarray, (s, z, h))
    t = th0 + s / R
    r = wall_r(z) + h
    return np.stack([np.sin(t) * r, -np.cos(t) * r, np.broadcast_to(z, r.shape)], -1)


# ================================================================ 재질
shell = material('shell', srgb('#efe6d6'), .3)
bump_m = material('bumper', (.02, .022, .03, 1), .2)
screen_m = material('screen', (.004, .005, .008, 1), .08)
led_m = material('led', (.9, .75, .5, 1), .35, emit=(1, .58, .22, 1), emit_s=3.0)
crayon_m = material('crayon', (1, 1, 1, 1), .85)

# ================================================================ 몸통
body = B()
# 옆면(뒤 160도) + 범퍼 뒤 안쪽 벽
P1A = arc((164., 24.), (11., 8.), -pi / 2, 0, 5)
P2A = [(wall_r(z), z) for z in np.linspace(24, 65, 5)][1:]
P3A = arc((161., 65.), (14., 12.), 0, pi / 2, 8)[1:]
RB = 162.3
P1B = [(RB, z) for z in np.linspace(16, 24, 5)]
P2B = [(RB, z) for z in np.linspace(24, 65, 5)][1:]
P3B = [(RB, z) for z in np.linspace(66.5, 75.7, 3)] + arc((RB - 1.3, 75.7), (1.3, 1.3), 0, pi / 2, 5)[1:]
P4 = [(156.5, 77.05)] + arc((152.4, 76.0), (1.05, 1.05), pi / 2, pi, 4) + [(151.35, 72.4), (138., 72.4)]
PA = np.array(P1A + P2A + P3A)
PB = np.array(P1B + P2B + P3B)
assert len(PA) == len(PB), (len(PA), len(PB))
th0 = BUMP + .9 / R
cols = []                                    # (θ, 섞기)
nf, nb = 54, 46
for t in np.linspace(-th0, th0, nf):
    cols.append((t, 0.))
rho, D = 1.8, R - RB
e = []
for i in range(5):
    a = i / 4 * pi / 2
    e.append((th0 + rho / R * (1 - math.cos(a)), 1 - rho / D * (1 - math.sin(a))))
cols += e
for t in np.linspace(th0 + rho / R, 2 * pi - th0 - rho / R, nb)[1:-1]:
    cols.append((t, 1.))
cols += [(2 * pi - t, k) for t, k in e[::-1]]
V, SD, TH = [], [], []
prof_len = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(PA, axis=0).T))])
for t, k in cols:
    p = np.vstack([PB + (PA - PB) * k, P4])
    V.append(np.column_stack([np.sin(t) * p[:, 0], -np.cos(t) * p[:, 0], p[:, 1]]))
V = np.array(V)
nc, npf = V.shape[:2]
faces = grid_faces(nc, npf, close_u=True)
V2 = V.reshape(-1, 3)
b_side, b_top, b_dark = [], [], []
isplit = len(P1A) + len(P2A) + 3              # 어깨 중간에서 윗면/옆면 UV 나눔
iedge = len(PA) + 5                           # 이후는 틈 바닥(어두움)
for q in faces:
    c = [i // npf for i in q]
    j = min(i % npf for i in q)
    front = all(cols[i][1] == 0 for i in c)
    if j >= iedge - 1:
        b_dark.append(q)
    elif j < isplit and not front:
        b_side.append(q)
    elif j < len(PA) - 5 and front:
        b_dark.append(q)
    else:
        b_top.append(q)


def uv_side(v, prof):
    t = np.arctan2(v[:, 0], -v[:, 1]) % (2 * pi)
    return uv_px(512 + (t - pi) * R * SIDE_S, SIDE_Y0 + SIDE_H - 100 - prof * SIDE_S)


def sub(bk, V, f, uvf):
    used = sorted({i for q in f for i in q})
    m = {o: i for i, o in enumerate(used)}
    v = V[used]
    bk.add(v, [[m[i] for i in q] for q in f], uvf(v, np.array(used)))


full_len = np.concatenate([prof_len, prof_len[-1] + np.arange(1, len(P4) + 1)])
sub(body, V2, b_side, lambda v, u: uv_side(v, full_len[u % npf]))
sub(body, V2, b_top, lambda v, u: uv_top(v[:, 0], v[:, 1]))
sub(body, V2, b_dark, lambda v, u: uv_sw('dark', len(v)))
# 밑판
lathe(body, [(.5, 15.6), (90, 15.6), (164.3, 16.1)], 64, sw='dark', flip=True)


# 뚜껑 두 장
def d_outline(Rr, yc, s, r=6., na=52, nl=10):
    """원판을 y=yc 에서 자른 D 모양. s=+1 이면 뒤쪽(+Y). 반시계."""
    cy = yc + s * r
    cx = math.sqrt((Rr - r) ** 2 - cy ** 2)
    a = math.atan2(cy, cx)
    pts = []
    if s > 0:
        a0, a1 = a, pi - a
        for i in range(na + 1):
            t = a0 + (a1 - a0) * i / na
            pts.append((Rr * math.cos(t), Rr * math.sin(t)))
        for i in range(1, 8):
            t = a1 + (1.5 * pi - a1) * i / 7
            pts.append((-cx + r * math.cos(t), cy + r * math.sin(t)))
        for i in range(1, nl + 1):
            pts.append((-cx + 2 * cx * i / nl, yc))
        for i in range(1, 7):
            t = -pi / 2 + (a0 + pi / 2) * i / 7
            pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
        return np.array(pts)
    p = d_outline(Rr, -yc, 1, r, na, nl)
    return (p * [1, -1])[::-1]


uvt = lambda v: uv_top(v[:, 0], v[:, 1])
plate(body, d_outline(LID_R, -1.7, +1), 1.1, 5., lid_z, uvt, rings=5, bn=3)
plate(body, d_outline(LID_R, -3.1, -1), 1.1, 5., lid_z, uvt, rings=5, bn=3)

# 라이다 받침(고정)
zb = float(lid_z(*TUR)) - .3
lathe(body, [(54.5, zb)] + arc((54.5, zb + 3.2), (4.2, 3.2), -pi / 2, -pi, 6)[1:-1] + arc((49.3, zb + 3.0), (1.0, 1.0), 0, pi / 2, 4) + [(44, zb + 4.0)],
      56, TUR, uv=uvt)
lathe(body, [(48.0, zb + 3.8)] + arc((46.9, zb + 4.1), (1.1, .9), 0, pi, 6) + [(45.8, zb + 3.8)], 56, TUR, sw='orange')
lathe(body, [(46, zb + 3.9), (38, zb + 3.9)], 32, TUR, sw='dark')

# 버튼 집
zh = float(lid_z(*BTN))
lathe(body, [(17.6, zh - .3)] + arc((17.6, zh + 1.2), (1.6, 1.5), -pi / 2, -pi, 4)[1:-1] + arc((15.6, zh + .5), (.9, .9), 0, pi / 2, 4) + [(14.5, zh + 1.3), (14.2, zh + .2), (9., zh + .2)],
      44, BTN, uv=uvt)
lathe(body, [(10.6, zh + .1), (10.6, zh + 1.7)] + arc((9.4, zh + 1.7), (1.2, 1.1), 0, pi / 2, 5)[1:] + [(7., zh + 2.65), (4., zh + 2.45), (.6, zh + 2.35)], 40, BTN, uv=uvt, cap1=True)

# 뒤 배기구
def ring_on_wall(b, w, h, r, z0, th, bar, hgt, sw, nx=16, ny=2, prof=None, uvf=None):
    P = rrect(w, h, r, 7, nx, ny)
    T = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    N = np.stack([-T[:, 1], T[:, 0]], 1)
    pr = prof or [(-.2, -.6), (0, hgt * .55), (bar * .22, hgt * .92), (bar * .5, hgt), (bar * .78, hgt * .85), (bar, hgt * .4), (bar + .2, -.6)]
    V = np.stack([on_wall(P[:, 0] + N[:, 0] * o, z0 + P[:, 1] + N[:, 1] * o, np.full(len(P), hh), th) for o, hh in pr], 1)
    f = grid_faces(len(P), len(pr), close_u=True)
    V = V.reshape(-1, 3)
    b.add(V, f, uvf(V) if uvf else uv_sw(sw, len(V)))


def pad_on_wall(b, w, h, r, z0, th, hgt, uvf, nx=16, ny=2, rings=5, edge=.6):
    P = rrect(w, h, r, 7, nx, ny)
    V, UV = [], []
    lv = [(1, -edge)] + [(1 - (k / rings) ** .8, 0) for k in range(rings)]
    for t, dh in lv:
        V.append(on_wall(P[:, 0] * t, z0 + P[:, 1] * t, np.full(len(P), hgt + dh), th))
        UV.append(P * t)
    n, m = len(P), len(lv)
    V = np.concatenate(V + [on_wall(np.array([0.]), np.array([z0]), np.array([hgt]), th)])
    UV = np.concatenate(UV + [np.zeros((1, 2))])
    f = []
    for k in range(m - 1):
        for i in range(n):
            j = (i + 1) % n
            f.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    for i in range(n):
        f.append(((m - 1) * n + i, (m - 1) * n + (i + 1) % n, len(V) - 1))
    b.add(V, f, uvf(UV))


pad_on_wall(body, 98, 19, 9.4, VENT_Z, pi, .12, lambda q: uv_sw('dark', len(q)), nx=18)
ring_on_wall(body, 101, 22, 10.9, VENT_Z, pi, 2.2, 1.0, 'cream', nx=18)
for i in range(-9, 10):
    hh = 17.6 if abs(i) < 9 else 14.5
    P = rrect(2.0, hh, .98, 3, 1, 1)
    pad = []
    for t, h in [(1, .0), (.96, .7), (.55, 1.05)]:
        pad.append(on_wall(P[:, 0] * t + i * 4.85, VENT_Z + P[:, 1] * (1 - (1 - t) * .12), np.full(len(P), h), pi))
    n = len(P)
    Vv = np.concatenate(pad)
    ff = grid_faces(3, n, close_v=True, flip=True) + [tuple(range(2 * n, 3 * n))]
    body.add(Vv, ff, uv_sw('cream', len(Vv)))
# 충전 단자
for s in (-1, 1):
    pad_on_wall(body, 20, 7, 2.2, 26.5, pi + s * rad(27), .5, lambda q: uv_sw('metal', len(q)), nx=3, ny=1, rings=2)
    ring_on_wall(body, 23, 10, 3.6, 26.5, pi + s * rad(27), 1.6, .8, 'dark', nx=3, ny=1)
# 앞 보조바퀴
lathe(body, arc((0, 9.8), (13, 9.8), -pi / 2 + .05, pi / 2 - .6, 10), 24, (0, -128), sw='rubber')

# 낡은 테이프: 뚜껑 틈을 가로질러 옆벽까지
def surf_profile():
    p = [(r, float(lid_z(r, 0))) for r in np.linspace(118, 149, 9)] + [(151, 77.35), (156, 77.1), (161, 77.0)] + \
        arc((161., 65.), (14., 12.), pi / 2, 0, 12)[1:] + [(wall_r(z), z) for z in (61, 57, 53, 49, 45)]
    p = np.array(p)
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
    t = np.gradient(p, s, axis=0)
    t /= np.linalg.norm(t, axis=1)[:, None]
    n = np.stack([-t[:, 1], t[:, 0]], 1)      # 바깥/위
    n = np.where(n[:, 1:2] < -.2, -n, n)
    return p, s, n


pp, ps, pn = surf_profile()
rng = np.random.default_rng(7)
nb_, na_ = 13, 22
W_, Lt = 18., 54.
V, U = [], []
zig0 = rng.uniform(-1.8, 1.8, nb_)
zig1 = rng.uniform(-1.8, 1.8, nb_)
for j in range(nb_):
    b_ = (j / (nb_ - 1) - .5) * W_
    for i in range(na_):
        a_ = i / (na_ - 1)
        q = 12 + a_ * Lt + (zig0[j] * (1 - min(1, a_ * 9)) + zig1[j] * (1 - min(1, (1 - a_) * 9)))
        s_ = b_ + .20 * (q - 40) + .25 * math.sin(q * .9)
        r_, z_ = np.interp(q, ps, pp[:, 0]), np.interp(q, ps, pp[:, 1])
        n_ = np.array([np.interp(q, ps, pn[:, 0]), np.interp(q, ps, pn[:, 1])])
        edge = min(j, nb_ - 1 - j, i, na_ - 1 - i)
        lift = .28 + .32 * rng.random() * (edge > 0) + (.9 if (i == na_ - 1 and j < 3) else 0) + (.35 if (i > na_ - 4 and j < 4) else 0)
        th = rad(180 - 62) + s_ / 160.
        rr = r_ + n_[0] * lift
        V.append((math.sin(th) * rr, -math.cos(th) * rr, z_ + n_[1] * lift))
        U.append((TAPE[0] + 4 + (TAPE[2] - 8) * a_, TAPE[1] + 4 + (TAPE[3] - 8) * j / (nb_ - 1)))
U = np.array(U)
tf = grid_faces(nb_, na_)
body.add(V, tf, uv_px(U[:, 0], U[:, 1]))

body_o = body.obj('body', shell)

# ================================================================ 범퍼
bp = B()
BT = (512, 8, 1.55)                          # 범퍼 텍스처: 가로 1024 = ±BUMP*R, 세로 256
BPX = 1008 / (2 * BUMP * R)
arcph = math.acos((164.9 - 161) / 14)
O1 = arc((164.4, 24.), (10.6, 7.8), -pi / 2, 0, 5)
O2 = [(wall_r(z), z) for z in np.linspace(24, 65, 5)][1:]
O3 = arc((161., 65.), (14., 12.), 0, arcph, 7)[1:]
top = O3[-1]
O4 = [(top[0] - .75, top[1] - .15), (163.6, top[1] - .9), (163.4, top[1] - 2.2), (163.4, 60.), (163.4, 18.)]
OUT = np.array(O1 + O2 + O3 + O4)
olen = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(OUT, axis=0).T))])
CEN = np.array([168., 45.])
cols = []
rho = 2.2
for i in range(5):
    a = i / 4 * pi / 2
    cols.append((-BUMP + rho / R * (1 - math.cos(a)), rho * (1 - math.sin(a))))
for t in np.linspace(-BUMP + rho / R, BUMP - rho / R, 68)[1:-1]:
    cols.append((t, 0.))
cols += [(-t, k) for t, k in cols[:5][::-1]]
tt = np.roll(OUT, -1, 0) - np.roll(OUT, 1, 0)
tt /= np.linalg.norm(tt, axis=1)[:, None]
inn = np.stack([-tt[:, 1], tt[:, 0]], 1)
V, U = [], []
for t, k in cols:
    p = OUT + inn * k
    V.append(np.column_stack([np.sin(t) * p[:, 0], -np.cos(t) * p[:, 0], p[:, 1]]))
    U.append(np.column_stack([np.full(len(p), (512 + t * R * BPX) / 1024), 1 - (8 + (olen[len(O1 + O2 + O3)] - olen) * BPX) / 256]))
V, U = np.array(V), np.array(U)
U[..., 1] = np.clip(U[..., 1], .02, .98)
nc, npf = V.shape[:2]
f = grid_faces(nc, npf, close_v=True)
f += [tuple(range(npf))[::-1], tuple((nc - 1) * npf + i for i in range(npf))]
bp.add(V.reshape(-1, 3), f, U.reshape(-1, 2))


def bsw(k, n):                               # 범퍼 텍스처 아래쪽 색 견본
    return np.tile([(40 + 60 * k) / 1024, 1 - 236 / 256], (n, 1))


# 고무 띠
pr = [(-1.9, -.4), (-1.6, .7), (-.7, 1.15), (.7, 1.15), (1.6, .7), (1.9, -.4)]
V = []
ts = np.linspace(-BUMP + .012, BUMP - .012, 56)
for k, t in enumerate(ts):
    e_ = min(1., min(k, len(ts) - 1 - k) / 2)
    e_ = math.sqrt(1 - (1 - e_) ** 2) if e_ < 1 else 1
    V.append([on_wall(np.array(0.), np.array(20.6 + dz * (.25 + .75 * e_)), np.array(-.25 + (h + .25) * e_ - .35), t) for dz, h in pr])
V = np.array(V).reshape(-1, 3)
bp.add(V, grid_faces(len(ts), len(pr)), bsw(0, len(V)))
# 화면 테두리
ring_on_wall(bp, SCR_W + 6, SCR_H + 6, 12.2, SCR_Z, 0, 3.4, 1.7, None, nx=18, ny=3,
             prof=[(-.4, -.7), (-.1, .7), (.7, 1.45), (1.6, 1.7), (2.4, 1.5), (3.0, .9), (3.3, .2), (3.5, -.3)], uvf=lambda V: bsw(1, len(V)))
bump_o = bp.obj('bumper', bump_m)

# 화면
sc = B()
pad_on_wall(sc, SCR_W, SCR_H, 9.2, SCR_Z, 0, .55, lambda q: np.column_stack([q[:, 0] / SCR_W + .5, q[:, 1] / SCR_H + .5]), nx=18, ny=3, rings=5, edge=0)
sc_o = sc.obj('screen', screen_m, wn=False, parent=bump_o)

# ================================================================ 라이다
tu = B()
ZT = zb + 4.2
def uv_cap(v):
    return uv_px(CAP[0] - (v[:, 0] - TUR[0]) * CAP[2], CAP[1] + (v[:, 1] - TUR[1]) * CAP[2])
cap_prof = [(40, 87.4), (44.6, 87.4)] + arc((44.6, 88.6), (1.6, 1.2), -pi / 2, 0, 4)[1:] + arc((40.6, 89.6), (5.6, 5.0), 0, pi / 2, 8) + \
    [(37.2, 94.75), (36.8, 94.55), (36.6, 93.9), (35.8, 93.9), (35.6, 94.6), (35.2, 94.85), (18, 94.98), (.8, 95.0)]
lathe(tu, cap_prof, 60, TUR, uv=uv_cap, cap1=True)
lathe(tu, [(41.5, zb + 3.6), (41.5, 87.5)], 48, TUR, sw='gloss')
# 띠의 창(돌아가는 게 보이도록)
def on_cyl(s, z, h, th, r0=41.5):
    t = th + s / r0
    return np.stack([np.sin(t) * (r0 + h) + TUR[0], -np.cos(t) * (r0 + h) + TUR[1], z], -1)
for th, w, sw in [(0, 15, 'metal'), (rad(115), 7, 'orange'), (rad(-115), 7, 'cream')]:
    P = rrect(w, 3.6, 1.7, 5, 6, 1)
    V = np.vstack([on_cyl(P[:, 0], 84.6 + P[:, 1], .0, th), on_cyl(P[:, 0] * .97, 84.6 + P[:, 1] * .9, .5, th)])
    n = len(P)
    tu.add(V, grid_faces(2, n, close_v=True, flip=True) + [tuple(range(n, 2 * n))], uv_sw(sw, len(V)))
# 금색 별 스티커
star = []
for i in range(40):
    a = i / 40 * 2 * pi
    k = (a * 5 / (2 * pi)) % 1
    k = abs(k - .5) * 2
    star.append((11.5 * (.56 + .44 * k ** 1.25) * math.sin(a), 11.5 * (.56 + .44 * k ** 1.25) * math.cos(a)))
star = np.array(star)[::-1]
rot = rad(-14)
star = star @ np.array([[math.cos(rot), -math.sin(rot)], [math.sin(rot), math.cos(rot)]])
off = np.array([14., 16.])
V, U = [], []
for t, h in [(1, 95.0), (1, 95.3), (.93, 95.65), (.6, 95.95), (.25, 96.0)]:
    V.append(np.column_stack([star * t + off + TUR, np.full(40, h)]))
    U.append(np.column_stack([STAR[0] + STAR[2] / 2 - star[:, 0] * t * 5.4, STAR[1] + STAR[3] / 2 + star[:, 1] * t * 5.4]))
U = np.concatenate(U)
tu.add(np.concatenate(V), grid_faces(5, 40, close_v=True, flip=True) + [tuple(range(160, 200))], uv_px(U[:, 0], U[:, 1]))
tur_o = tu.obj('turret', shell, origin=(TUR[0], TUR[1], ZT))

# ================================================================ LED 고리
le = B()
lathe(le, [(14.0, zh + .1)] + arc((12.6, zh + 1.2), (1.4, .9), 0, pi, 6) + [(11.2, zh + .1)], 40, BTN, sw='cream')
led_o = le.obj('led_ring', led_m, origin=(BTN[0], BTN[1], zh))

# ================================================================ 바퀴
def wheel(name, sx):
    w = B()
    n = 20
    seg = n * 4
    def rmod(t, prof, r):
        r = r.copy()
        ph = np.arange(seg) % 4
        for j in range(len(prof)):
            if prof[j, 0] < 30.5:
                continue
            q = (ph + (2 if prof[j, 1] > 0 else 0)) % 4
            r[:, j] -= np.where(q >= 3, 2.6, 0) * (1 if prof[j, 0] > 31 else .5)
        return r
    prof = [(22, -10.4), (27, -11), (31.2, -10), (33, -7), (33, -1.), (33, 1.), (33, 7), (31.2, 10), (27, 11), (22, 10.4)]
    lathe(w, prof, seg, sw='rubber', rmod=rmod, axis='x')
    for s in (-1, 1):
        hub = [(22.2, 9.5), (21.2, 10.7), (19, 11.2), (17.5, 10.2), (10, 9.6), (8.6, 11.4), (6, 12.0), (.4, 12.1)]
        V = lathe(w, [(r, z * s) for r, z in hub], 20, sw='orange', axis='x', flip=(s < 0))
        for k in range(5):
            a = k / 5 * 2 * pi
            c = np.array([math.sin(a) * 14, -math.cos(a) * 14])
            q = np.array([(c[0] + 2.6 * math.cos(x), c[1] + 2.6 * math.sin(x)) for x in np.linspace(0, 2 * pi, 10, endpoint=False)])
            w.add(np.column_stack([np.full(10, 10.25 * s), q]), [tuple(range(10)) if s > 0 else tuple(range(10))[::-1]], uv_sw('dark', 10))
    o = w.obj(name, shell, sharp=38)
    o.location = np.array([sx * 146., 6., 33.]) * MM
    return o


wl = wheel('wheel_L', 1)
wr = wheel('wheel_R', -1)

# ================================================================ 옆 솔
br = B()
BC = (112., -103., 9.)
lathe(br, [(.4, 4.6), (4, 4.6), (7.5, 5.4), (10.5, 7.2), (11.5, 9.5), (11.5, 13), (.4, 13)], 30, sw='orange', cap0=False)
lathe(br, arc((0, 4.8), (3.2, 1.2), -pi / 2 + .1, 0, 5), 14, sw='metal')
rng = np.random.default_rng(3)
for k in range(3):
    a0 = k * 2 * pi / 3 + .5
    d, s_ = np.array([math.cos(a0), math.sin(a0)]), np.array([-math.sin(a0), math.cos(a0)])
    sec = []
    for u in np.linspace(0, 1, 6):
        r_ = 8 + u * 24
        w_ = 4.6 - 1.2 * u
        z_ = 9.2 - 1.6 * u
        c_ = d * r_ + s_ * (3 * u * u)
        t_ = 1.7 - .3 * u
        for q in np.linspace(0, 2 * pi, 8, endpoint=False):
            p = c_ + s_ * w_ * math.cos(q)
            sec.append((p[0], p[1], z_ + t_ * math.sin(q)))
    br.add(sec, grid_faces(6, 8, close_v=True) + [tuple(range(40, 48))], uv_sw('rubber', len(sec)))
    for q in range(9):
        fan = (q / 8 - .5)
        L_ = 33 * (1 - .25 * abs(fan)) + rng.uniform(-2, 2)
        c0 = d * 30 + s_ * (2.6 + fan * 5.6)
        pts = []
        for u in np.linspace(0, 1, 4):
            p = c0 + d * L_ * u + s_ * (fan * 15 * u + 5 * u * u)
            pts.append((p[0], p[1], 7.6 - 6.2 * u ** 1.4 + rng.uniform(-.2, .2)))
        pts = np.array(pts)
        sec = []
        for i, p in enumerate(pts):
            w_ = .62 * (1 - .45 * i / 3)
            for g in range(3):
                x = g * 2 * pi / 3
                sec.append((*(p[:2] + s_ * w_ * math.cos(x)), p[2] + w_ * math.sin(x)))
        br.add(sec, grid_faces(4, 3, close_v=True), uv_sw('dark', len(sec)))
br_o = br.obj('brush_side', shell, sharp=50)
br_o.location = np.array(BC) * [MM, MM, 0]

# ================================================================ 크레파스 그림판
cr = B()
CX0, CX1, CY0, CY1 = -132., 114., 4., 132.    # x 범위, y 범위
nx, ny = 20, 11
V, U = [], []
for i in range(nx):
    for j in range(ny):
        x, y = CX0 + (CX1 - CX0) * i / (nx - 1), CY0 + (CY1 - CY0) * j / (ny - 1)
        V.append((x, y, float(lid_z(x, y)) + .3))
        U.append((1 - i / (nx - 1), 1 - j / (ny - 1)))
V, U = np.array(V), np.array(U)
ff = [q for q in grid_faces(nx, ny) if max(math.hypot(V[i][0], V[i][1]) for i in q) < 149.5]
sub(cr, V, ff, lambda v, u: U[u])
cr_o = cr.obj('crayon', crayon_m, wn=False)


# ================================================================ 그림: 크레파스
def crayon_image(W=1024):
    S = 2                                       # 과표집
    ppm = W / (CX1 - CX0) * S
    H = int(round(W * (CY1 - CY0) / (CX1 - CX0)))
    w, h = W * S, H * S
    yy, xx = np.mgrid[0:h, 0:w]
    r0 = np.random.default_rng(11)
    # 종이 결 비슷한 알갱이
    g = r0.random((h // 3 + 2, w // 3 + 2)).astype(np.float32)
    g = np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
    g2 = r0.random((h // 9 + 2, w // 9 + 2)).astype(np.float32)
    g2 = np.asarray(Image.fromarray((g2 * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
    grain = np.clip((.66 * g + .34 * g2 - .5) * 1.35 + .5, 0, 1)
    col = np.zeros((h, w, 3), np.float32)
    alp = np.zeros((h, w), np.float32)

    def px(p):                                  # 보는 사람 기준 mm (오른쪽 +, 위 + ; 원점=뚜껑 중심) → px
        p = np.asarray(p, float)
        return np.stack([(p[:, 0] + CX1) * ppm, (-p[:, 1] - CY0) * ppm], 1)

    def smooth(p, n=26, wob=.6, seed=0):
        p = np.asarray(p, float)
        q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
        out = []
        for i in range(1, len(q) - 2):
            for t in np.linspace(0, 1, n, endpoint=False):
                a, b_, c, d_ = q[i - 1], q[i], q[i + 1], q[i + 2]
                out.append(.5 * ((2 * b_) + (-a + c) * t + (2 * a - 5 * b_ + 4 * c - d_) * t * t + (-a + 3 * b_ - 3 * c + d_) * t ** 3))
        out.append(p[-1])
        out = np.array(out)
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(out, axis=0), axis=1))])
        z = np.zeros((len(out), 3))
        z[:, 0] = s * .22
        out[:, 0] += (vnoise(z, seed) - .5) * 2 * wob
        out[:, 1] += (vnoise(z, seed + 5) - .5) * 2 * wob
        return out, s

    def stroke(p, color, width=5., press=.75, seed=0, wob=.7, n=26):
        nonlocal col, alp
        q, s = smooth(p, n, wob, seed)
        Q = px(q)
        cov = np.zeros((h, w), np.float32)
        L = s[-1]
        z = np.zeros((len(q), 3))
        z[:, 0] = s * .11
        pr_ = press * (.72 + .56 * vnoise(z, seed + 9))
        pr_ *= .55 + .45 * np.clip(np.minimum(s, L - s) / 3., 0, 1)
        ws = width * (.80 + .45 * vnoise(z * 1.7, seed + 3)) * ppm / 2
        step = max(1, int(1))
        for i in range(0, len(q), step):
            x, y, r = Q[i, 0], Q[i, 1], ws[i]
            x0, x1, y0, y1 = int(max(0, x - r - 2)), int(min(w, x + r + 3)), int(max(0, y - r - 2)), int(min(h, y + r + 3))
            if x1 <= x0 or y1 <= y0:
                continue
            d = np.hypot(xx[y0:y1, x0:x1] - x, yy[y0:y1, x0:x1] - y) / r
            c = np.clip((1 - d) * 3.2, 0, 1) * (.80 + .20 * np.cos(np.clip(d, 0, 1) * 2.2)) * pr_[i]
            cov[y0:y1, x0:x1] = np.maximum(cov[y0:y1, x0:x1], c)
        a = np.clip((cov * 1.42 - (.04 + grain * 1.05)) * 4.4, 0, 1) * np.clip(cov * 2.2, 0, 1) * (.86 + .14 * (1 - g))
        c3 = np.array(srgb(color)[:3], np.float32) ** (1 / 2.2)
        shade = (1.0 + (g2 - .5) * .22 + (g - .5) * .16)[..., None] * c3
        col = np.where(alp[..., None] > 0, col * (1 - a[..., None]) + shade * a[..., None], shade)
        alp = alp + a * (1 - alp)

    F = np.array([-BTN[0], -BTN[1]])            # 코(버튼) 위치
    K = 56.
    # 얼굴 테두리: 한 바퀴 조금 넘게, 삐뚤
    a = np.linspace(rad(112), rad(112 + 372), 15)
    # 한 번 더 덧그은 자국
    a2 = np.linspace(rad(200), rad(330), 8)
    stroke(np.column_stack([F[0] + (K + 1.8) * np.cos(a2), F[1] - 1 + (K - 1.5) * np.sin(a2) * .95]), '#ee6a22', 3.6, .56, 2, .9)
    rr = K * np.array([1.0, .97, 1.02, .99, 1.03, .98, 1.0, 1.03, .97, 1.0, 1.02, .97, 1.0, .985, 1.045])
    stroke(np.column_stack([F[0] + rr * np.cos(a) * 1.02, F[1] + 1 + rr * np.sin(a) * .93]), '#e4501a', 5.0, .84, 1, .8)
    # 볼터치: 지그재그 문지르기
    for sx, sd in ((-1, 21), (1, 22)):
        c = F + np.array([sx * 34, -9.])
        z = [(c[0] - 9.5 + i * 2.1, c[1] + (6.5 if i % 2 else -6.5) * (1 - .3 * abs(i - 4.5) / 4.5) + (i - 4) * .3) for i in range(10)]
        stroke(z, '#f2557a', 4.4, .66, sd, .5, 14)
    # 눈
    for sx, sd in ((-1, 31), (1, 32)):
        c = F + np.array([sx * 19.5, 21.5 + sx * 1.6])
        t = np.linspace(0, 4 * pi, 13)
        stroke(np.column_stack([c[0] + np.cos(t) * np.linspace(1.0, 3.4, 13), c[1] + np.sin(t) * np.linspace(1.3, 5.6, 13)]), '#2b2a33', 4.6, .95, sd, .25, 12)
        # 속눈썹 하나씩
    # 웃는 입
    stroke([F + p for p in np.array([(-26, -17.5), (-20, -26), (-9, -33.5), (4, -35), (16, -30), (24, -20.5), (27, -15)])], '#c8232b', 5.2, .92, 41, .7)
    stroke([F + p for p in np.array([(-30, -15), (-26.5, -18.5), (-22, -17.5)])], '#c8232b', 4.4, .8, 42, .3)
    stroke([F + p for p in np.array([(23, -17), (27.5, -16.5), (30.5, -11.5)])], '#c8232b', 4.4, .8, 43, .3)
    # 정수리 머리카락 세 가닥
    for k, (dx, h_, b_) in enumerate([(-7, 15, -5), (1, 17, 1), (8, 14, 6)]):
        stroke([F + p for p in np.array([(dx * .45, 47.), (dx * .7 + b_ * .3, 47 + h_ * .5), (dx + b_, 45 + h_)])], '#7a4a2b', 4.2, .82, 81 + k, .5)
    # 이름: 먼지 (직접 그은 획)
    ang = rad(-7)
    M = np.array([[math.cos(ang), -math.sin(ang)], [math.sin(ang), math.cos(ang)]])
    O = np.array([64., -60.])

    def T(pts, dx, dy, sc=1., rot=0.):
        r_ = np.array([[math.cos(rot), -math.sin(rot)], [math.sin(rot), math.cos(rot)]])
        p = np.asarray(pts, float) * sc @ r_.T + [dx, dy]
        return p @ M.T + O
    B1 = '#1d4cc0'
    # 먼 (약 50x58)
    m = lambda p: T(p, -29, 0, 1.0, rad(3))
    stroke(m([(-21, 24), (-20.5, 14), (-19.5, 3)]), B1, 6.0, .95, 51, .5)
    stroke(m([(-21.5, 23), (-10, 24.5), (1, 23.5), (1.5, 13), (.5, 4)]), B1, 6.0, .95, 52, .5)
    stroke(m([(-20, 4.5), (-9, 3), (2, 3.5)]), B1, 6.0, .92, 53, .4)
    stroke(m([(6.5, 14.5), (12, 15), (17.5, 14.8)]), B1, 5.8, .92, 54, .3)
    stroke(m([(19, 29), (18.2, 14), (19.4, -4)]), B1, 6.2, .97, 55, .6)
    stroke(m([(-14, -8), (-14.5, -17), (-13, -25), (0, -26.5), (13, -25), (21, -23)]), B1, 6.2, .95, 56, .5)
    # 지 (조금 더 크고 아래로 처짐)
    j = lambda p: T(p, 25, -5, 1.06, rad(-6))
    stroke(j([(-19, 19), (-8, 20.5), (4, 21)]), B1, 6.0, .95, 61, .5)
    stroke(j([(-6, 19.5), (-9, 6), (-15, -6), (-22, -13)]), B1, 6.0, .95, 62, .6)
    stroke(j([(-8.5, 6), (-2, -4), (6.5, -12)]), B1, 5.8, .9, 63, .5)
    stroke(j([(17, 28), (16, 8), (17.5, -24)]), B1, 6.4, .97, 64, .8)
    # 이름표 밑줄(비뚤한 주황)
    stroke(T([(-52, -35), (-25, -38), (0, -35.5), (22, -39), (44, -36.5)], 0, 0), '#ef9410', 4.6, .72, 71, .9)
    # 닳아서 지워진 곳
    P = np.stack([(xx / ppm) * .055, (yy / ppm) * .055, np.zeros_like(xx, float)], -1)[::4, ::4]
    wn = fbm(P, 77, 3)
    wn = np.asarray(Image.fromarray((np.clip(wn, 0, 1) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
    alp *= 1 - .55 * smoothstep(.60, .78, wn)
    d1 = ImageDraw.Draw(im := Image.new('L', (w, h), 0))
    for _ in range(26):                          # 가느다란 긁힘이 그림도 지운다
        x, y, a_, l_ = r0.uniform(0, w), r0.uniform(0, h), r0.uniform(0, pi), r0.uniform(40, 320)
        d1.line([(x, y), (x + math.cos(a_) * l_, y + math.sin(a_) * l_)], fill=int(r0.uniform(60, 200)), width=int(r0.integers(1, 4)))
    alp *= 1 - np.asarray(im, np.float32) / 255 * .8
    # 투명한 곳 색 번짐: 단순 확장
    rgb = Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS)
    al = Image.fromarray((np.clip(alp, 0, 1) * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS)
    out = np.dstack([np.asarray(rgb), np.asarray(al)]) / 255.
    return out


ci = crayon_image(1024)
cimg = image_from(ci, 'crayon')
cn = use_base_tex(crayon_m, cimg, alpha=True)


# ================================================================ 그림: 껍데기 지도
def paint_shell(ao=None):
    yy, xx = np.mgrid[0:A, 0:A].astype(np.float64) + .5
    P = np.zeros((A, A, 3))
    # 윗면
    P[..., 0] = -(xx - DISC[0]) / PX
    P[..., 1] = (yy - DISC[1]) / PX
    P[..., 2] = 77
    side = yy > SIDE_Y0 - 2
    th = pi + (xx - 512) / SIDE_S / R
    q = (SIDE_Y0 + SIDE_H - 100 - yy) / SIDE_S
    zq = np.interp(q, prof_len, PA[:, 1])
    rq = np.interp(q, prof_len, PA[:, 0])
    P[..., 0] = np.where(side, np.sin(th) * rq, P[..., 0])
    P[..., 1] = np.where(side, -np.cos(th) * rq, P[..., 1])
    P[..., 2] = np.where(side, zq, P[..., 2])
    capm = (np.hypot(xx - CAP[0], yy - CAP[1]) < 104)
    P[..., 0] = np.where(capm, -(xx - CAP[0]) / CAP[2] + 400, P[..., 0])
    P[..., 1] = np.where(capm, (yy - CAP[1]) / CAP[2], P[..., 1])
    P[..., 2] = np.where(capm, 95, P[..., 2])
    rr = np.hypot(P[..., 0], P[..., 1])
    base = np.array([0.945, 0.905, 0.835])      # sRGB 크림
    n1 = fbm(P / 55, 1, 4)
    n2 = fbm(P / 9, 2, 3)
    n3 = vnoise(P / 1.1, 3)
    C = np.ones((A, A, 3)) * base
    yel = smoothstep(.42, .75, n1)[..., None]   # 6년 묵은 누런 기
    C = C * (1 - yel * np.array([.016, .042, .115]))
    C *= (1 + (n2 - .5)[..., None] * .022)
    rough = .27 + (n1 - .5) * .10 + (n2 - .5) * .10 + (n3 - .5) * .03
    # 손때: 뚜껑 가장자리와 버튼 둘레
    d_btn = np.hypot(P[..., 0] - BTN[0], P[..., 1] - BTN[1])
    hand = np.exp(-((d_btn - 21) / 9) ** 2) * (~side & ~capm)
    edge = np.exp(-((rr - 153) / 5) ** 2) * (~side & ~capm)
    chord = np.exp(-((P[..., 1] + 2.4) / 4) ** 2) * (~side & ~capm) * (rr < 150)
    grime = (hand * .6 + edge * .8 + chord * .7) * smoothstep(.25, .75, n2)
    low = smoothstep(34, 14, P[..., 2]) * side * (.5 + n2 * .7)
    dark = np.clip(grime * .16 + low * .22, 0, 1)[..., None]
    C = C * (1 - dark * np.array([.75, .9, 1.05]))
    rough += grime * .10 + low * .22
    # 손가락 자국 비슷한 얼룩
    r0 = np.random.default_rng(5)
    S = 3
    big = Image.new('L', (A * S, A * S), 0)      # 거칠기에만 보이는 잔흠집
    dg = ImageDraw.Draw(big)
    deep = Image.new('L', (A * S, A * S), 0)     # 색까지 벗겨진 흠집
    dd = ImageDraw.Draw(deep)

    def scratch(d, cx, cy, l, a, bend, w_, v):
        pts = []
        for t in np.linspace(-.5, .5, 12):
            aa = a + bend * t
            pts.append(((cx + math.cos(aa) * l * t) * S, (cy + math.sin(aa) * l * t + bend * 12 * t * t) * S))
        d.line(pts, fill=int(v), width=max(1, int(w_ * S)))
    for _ in range(560):                          # 원판 잔흠집
        a_, r_ = r0.uniform(0, 2 * pi), 362 * math.sqrt(r0.random())
        scratch(dg, DISC[0] + r_ * math.cos(a_), DISC[1] + r_ * math.sin(a_), r0.gamma(2, 14), r0.uniform(0, pi), r0.normal(0, .5), r0.uniform(.5, 1.3), r0.uniform(70, 230))
    for _ in range(120):
        scratch(dg, CAP[0] + r0.normal(0, 45), CAP[1] + r0.normal(0, 45), r0.gamma(2, 10), r0.uniform(0, pi), r0.normal(0, .5), r0.uniform(.4, .9), r0.uniform(50, 170))
    for _ in range(330):                          # 옆면은 가로로 긁힌다
        scratch(dg, r0.uniform(0, A), r0.uniform(SIDE_Y0 + 10, SIDE_Y0 + 172), r0.gamma(2, 22), r0.normal(0, .10), r0.normal(0, .15), r0.uniform(.4, 1.2), r0.uniform(60, 210))
    for _ in range(34):
        scratch(dd, r0.uniform(0, A), SIDE_Y0 + r0.normal(80, 30), r0.gamma(2, 13), r0.normal(0, .12), r0.normal(0, .2), r0.uniform(.8, 2.0), r0.uniform(90, 200))
    for _ in range(26):
        a_ = r0.uniform(0, 2 * pi)
        scratch(dd, DISC[0] + 335 * math.cos(a_), DISC[1] + 335 * math.sin(a_), r0.gamma(2, 9), a_ + pi / 2, r0.normal(0, .3), r0.uniform(.7, 1.5), r0.uniform(80, 170))
    for _ in range(22):                          # 뚜껑 위에 난 가는 흠집
        a_, r_ = r0.uniform(0, 2 * pi), 300 * math.sqrt(r0.random())
        scratch(dd, DISC[0] + r_ * math.cos(a_), DISC[1] + r_ * math.sin(a_), r0.gamma(2, 11), r0.uniform(0, pi), r0.normal(0, .5), r0.uniform(.5, .9), r0.uniform(60, 130))
    g = np.asarray(big.resize((A, A), Image.LANCZOS), np.float64) / 255
    dp = np.asarray(deep.resize((A, A), Image.LANCZOS), np.float64) / 255
    rough += g * .40 + dp * .35
    C = C * (1 - g[..., None] * np.array([.05, .06, .075]))
    C = C * (1 - dp[..., None] * np.array([.30, .34, .38]))
    metal = np.zeros((A, A))
    # 테이프
    x, y, w, h = TAPE
    u, v = (xx - x) / w, (yy - y) / h
    tm = (u >= -.02) & (u <= 1.02) & (v >= -.06) & (v <= 1.06)
    fib = vnoise(np.stack([u * 14, v * 60, u * 0], -1), 8) * .5 + vnoise(np.stack([u * 60, v * 9, u * 0 + 3], -1), 9) * .5
    crease = np.abs(np.sin(u * 23 + n2 * 5)) ** 14
    tc = np.array([.900, .770, .520]) * (.90 + .17 * fib[..., None]) * (1 - .16 * crease[..., None])
    ed = np.minimum(np.minimum(v, 1 - v) * h, np.minimum(u, 1 - u) * w)
    tc = tc * (1 - .42 * np.exp(-np.clip(ed, 0, 99) / 7)[..., None] * np.array([.6, .8, 1.]))
    C[tm] = tc[tm]
    rough[tm] = (.74 + .16 * fib)[tm]
    # 별 스티커
    x, y, w, h = STAR
    sm = (xx > x - 4) & (xx < x + w + 4) & (yy > y - 4) & (yy < y + h + 4)
    foil = fbm(np.stack([xx / 22, yy / 22, xx * 0], -1), 4, 2)
    C[sm] = (np.array([.98, .74, .22]) * (.86 + .22 * foil[..., None]))[sm]
    rough[sm] = (.26 + .25 * foil)[sm]
    metal[sm] = .15
    if ao is not None:
        ao = np.where(ao < .03, 1., ao)
        ao[TAPE[1] - 4:TAPE[1] + TAPE[3] + 6, TAPE[0] - 4:] = 1
        a_ = np.clip(ao, 0, 1)
        k = a_[..., None]
        C = C * (1 - (1 - k) * np.array([.42, .50, .58]) * .75)
        rough += (1 - a_) * .25
    # 색 견본
    sw = {'dark': ('#24252b', .55, 0), 'rubber': ('#1b1b1f', .82, 0), 'orange': ('#ef7a2c', .38, 0), 'gloss': ('#0b0c12', .08, 0), 'metal': ('#d9d2c4', .28, 1), 'cream': ('#efe5d3', .32, 0)}
    for k, (c, r_, m_) in sw.items():
        x, y, s = SW[k]
        c = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        q = np.s_[y - 2:y + s + 2, x - 2:x + s + 2]
        C[q], rough[q], metal[q] = c, r_, m_
    aoo = np.ones((A, A)) if ao is None else np.clip(ao, 0, 1).copy()
    for k in SW:
        x, y, s = SW[k]
        aoo[y - 2:y + s + 2, x - 2:x + s + 2] = 1
    return C, np.dstack([aoo, np.clip(rough, .05, 1), metal])


def bake_ao():
    im = bpy.data.images.new('ao', A, A, float_buffer=False)
    im.colorspace_settings.name = 'Non-Color'
    n = tex_node(shell, im)
    shell.node_tree.nodes.active = n
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24 if DRAFT else 96
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 2
    w = bpy.data.worlds.new('ao')
    scene.world = w
    w.light_settings.distance = .035
    cr_o.hide_render = True
    bpy.ops.object.select_all(action='DESELECT')
    res = None
    for o in (body_o, tur_o):                    # 색 견본 칸은 서로 겹치니 따로 굽고 합친다
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='AO', margin=6, use_clear=True)
        a = np.array(im.pixels[:], np.float32).reshape(A, A, 4)[::-1, :, 0].copy()
        o.select_set(False)
        if res is None:
            res = a
        else:
            q = np.s_[262:482, 736:956]
            res[q] = a[q]
            q = np.s_[118:258, 746:886]
            res[q] = 1
    cr_o.hide_render = False
    shell.node_tree.nodes.remove(n)
    x, y, w_, h = TAPE
    return res


ao = bake_ao()
C, O = paint_shell(ao)
use_base_tex(shell, image_from(C, 'shell_color'))
use_orm_tex(shell, image_from(O, 'shell_orm', False))


# ================================================================ 그림: 범퍼
def paint_bumper():
    w, h = 1024, 256
    yy, xx = np.mgrid[0:h, 0:w].astype(float) + .5
    s = (xx - 512) / BPX
    q = (yy - 8) / BPX                           # 위에서부터 내려온 길이
    th = s / R
    P = np.stack([np.sin(th) * R, -np.cos(th) * R, -q], -1)
    n1, n2, n3 = fbm(P / 40, 21, 4), fbm(P / 7, 22, 3), vnoise(P / 1.2, 23)
    C = np.ones((h, w, 3)) * np.array([.125, .132, .165])
    ro = .13 + n1 * .08 + (n2 - .5) * .06 + (n3 - .5) * .02
    S = 3
    r0 = np.random.default_rng(9)
    a, b_ = Image.new('L', (w * S, h * S), 0), Image.new('L', (w * S, h * S), 0)
    da, db = ImageDraw.Draw(a), ImageDraw.Draw(b_)
    for i in range(300):
        cx, cy = r0.uniform(0, w), 8 + BPX * abs(r0.normal(34, 20))
        l, an = r0.gamma(2, 13), r0.normal(0, .12)
        da.line([((cx - math.cos(an) * l) * S, (cy - math.sin(an) * l) * S), ((cx + math.cos(an) * l) * S, (cy + math.sin(an) * l + r0.normal(0, 1.5)) * S)], fill=int(r0.uniform(40, 180)), width=int(r0.integers(1, 4)))
    for i in range(46):                          # 벽지·가구에 스친 자국: 양 옆에 몰려 있다
        side = 1 if r0.random() < .5 else -1
        cx, cy = 512 + side * r0.uniform(210, 500), 8 + BPX * r0.uniform(12, 60)
        l, an = r0.gamma(2, 9), r0.normal(0, .10)
        for k in range(int(r0.integers(1, 5))):
            o = r0.normal(0, 2.2)
            db.line([((cx - l + r0.normal(0, 5)) * S, (cy + o - an * l) * S), ((cx + l + r0.normal(0, 5)) * S, (cy + o + an * l) * S)], fill=int(r0.uniform(60, 190)), width=int(r0.integers(1, 6)))
    sa = np.asarray(a.resize((w, h), Image.LANCZOS), float) / 255
    sb = np.asarray(b_.resize((w, h), Image.LANCZOS), float) / 255
    ro += sa * .28 + sb * .42 * (.5 + n3)
    m = (sb * (.35 + .9 * n3))[..., None]
    C = C + m * (np.array([.62, .58, .50]) - C) * .55
    C = C + sa[..., None] * .012
    dust = smoothstep(52, 74, q) * n2
    C = C + dust[..., None] * np.array([.10, .09, .07])
    ro += dust * .3
    for k, (c, r_) in enumerate([((.085, .085, .095), .8), ((.03, .032, .045), .10)]):
        q_ = np.s_[218:254, 40 + 60 * k - 24:40 + 60 * k + 24]
        C[q_], ro[q_] = c, r_
    return C, np.dstack([np.ones((h, w)), np.clip(ro, .06, 1), np.zeros((h, w))])


C, O = paint_bumper()
use_base_tex(bump_m, image_from(C, 'bumper_color'))
use_orm_tex(bump_m, image_from(O, 'bumper_orm', False))


# ================================================================ 그림: 화면 기본 눈 (게임이 갈아끼움)
def eyes_image():
    w, h = 104, 28
    a = np.zeros((h, w, 3))
    for cx in (34, 70):
        for y in range(h):
            for x in range(w):
                if abs(x + .5 - cx) < 6 and abs(y + .5 - 14) < 9 and not (abs(x + .5 - cx) > 4.4 and abs(y + .5 - 14) > 7.4):
                    a[y, x] = (1., .90, .66)
        a[6:9, cx + 1:cx + 4] = (1, 1, 1)
    # 칸 사이 어두운 줄이 보이게 8배로 키운다
    k = 6
    b_ = np.kron(a, np.ones((k, k, 1)))
    yy, xx = np.mgrid[0:h * k, 0:w * k]
    b_ *= np.where((xx % k == 0) | (yy % k == 0), .45, 1.)[..., None]
    return b_


ei = image_from(eyes_image(), 'screen_eyes')
n = tex_node(screen_m, ei)
sb_ = bsdf(screen_m)
screen_m.node_tree.links.new(n.outputs['Color'], sb_.inputs['Emission Color'])
sb_.inputs['Emission Strength'].default_value = 1.6

objs = [body_o, bump_o, sc_o, tur_o, led_o, wl, wr, br_o, cr_o]
dg = bpy.context.evaluated_depsgraph_get()
tot = 0
for o in objs:
    e = o.evaluated_get(dg)
    m = e.to_mesh()
    m.calc_loop_triangles()
    print(f'  {o.name}: {len(m.loop_triangles)} tris')
    tot += len(m.loop_triangles)
print('합계', tot)
raw = TMP + '/robot_raw.glb'
export_glb(raw, objs)
bpy.ops.wm.save_as_mainfile(filepath=TMP + '/robot.blend')
pack(raw, ASSETS + '/robot.glb', 'robot')

if RENDER:
    studio((0, 0, .045), .30)
    sm = 24 if DRAFT else 56
    pre = PREV + '/robot_'
    V = {'front': ((0, -.72, .16), (0, 0, .045), 32), 'low34': ((-.42, -.52, .13), (0, 0, .04), 33), 'side': ((.75, .02, .12), (0, 0, .045), 32),
         'top': ((0, .0, .98), (0, 0, .0), 28), 'back': ((.0, .72, .20), (0, 0, .045), 32), 'chase': ((0, .9, .45), (0, 0, .05), 28)}
    only = [a[7:] for a in sys.argv if a.startswith('--view=')]
    for k, (c, t, f) in V.items():
        if only and k not in only:
            continue
        shot(pre + k + '.png', c, t, f, (640, 480), sm)
