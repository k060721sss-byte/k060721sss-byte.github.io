"""사장님(고양이) 몸 모양: 부드럽게 섞은 거리장(SDF) → 표면망 → 솎기 → 표면에 다시 붙이기.
단위 m, 앞 -Y, 위 +Z, 묶는 자세는 네 발로 선 자세."""
import numpy as np

F = np.float32


def V3(*a):
    return np.array(a, F)


def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def ell(p, c, r, rot=None):
    q = p - V3(*c)
    if rot is not None:
        q = q @ rot.astype(F)                  # rot: 열이 로컬 축
    r = V3(*r)
    k0 = np.sqrt(((q / r) ** 2).sum(-1))
    k1 = np.sqrt(((q / (r * r)) ** 2).sum(-1))
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def cap(p, a, b, ra, rb):
    a, b = V3(*a), V3(*b)
    d = b - a
    t = np.clip(((p - a) @ d) / (d @ d), 0, 1)
    return np.sqrt(((p - a - t[..., None] * d) ** 2).sum(-1)) - (ra + (rb - ra) * t)


def rotx(a):
    c, s = np.cos(np.radians(a)), np.sin(np.radians(a))
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def roty(a):
    c, s = np.cos(np.radians(a)), np.sin(np.radians(a))
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rotz(a):
    c, s = np.cos(np.radians(a)), np.sin(np.radians(a))
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


# ---------------------------------------------------------------- 치수
EYE_AT = (.0442, .3003)              # 왼눈(+X)이 얼굴에 드러나는 자리(x, z)
EYE_A, EYE_H, EYE_R = .0150, .0023, .0440   # 드러난 눈의 반지름, 얼굴 면에서 나온 높이, 눈알(큰 공) 반지름
NOSE = V3(0, -.3085, .2750)
HEAD_C = V3(0, -.205, .285)
EAR = dict(base=V3(.0630, -.190, .3420), up=np.array([.50, .03, 1.]), H=.074, W=.0530, T=.0290)
ARM = [V3(.082, -.082, .160), V3(.082, -.074, .100), V3(.080, -.092, .048), V3(.080, -.122, .024)]   # 어깨 팔꿈치 손목 앞발
LEG = [V3(.098, .095, .150), V3(.112, .062, .100), V3(.102, .125, .050), V3(.102, .080, .023)]       # 골반 무릎 발목 발
TAIL = [V3(0, .190, .205), V3(0, .243, .240), V3(0, .294, .277), V3(0, .345, .314), V3(0, .396, .350), V3(0, .440, .383)]
TAIL_R = [.036, .033, .031, .030, .029, .025]


def ear_frame(sx):
    up = EAR['up'] * [sx, 1, 1]
    up = up / np.linalg.norm(up)
    fr = np.array([sx * .80, -1., .10])
    fr = fr - up * (fr @ up)
    fr /= np.linalg.norm(fr)
    sd = np.cross(up, fr)
    return EAR['base'] * V3(sx, 1, 1), up.astype(F), fr.astype(F), sd.astype(F)


def d_ear(p, sx):
    b, up, fr, sd = ear_frame(sx)
    q = p - b
    h, n, s = q @ up, q @ fr, q @ sd
    H, W, T = EAR['H'], EAR['W'], EAR['T']
    t = np.clip((h + .02) / (H + .02), 0, 1)
    w = W * np.clip(1 - t, 0, 1) ** .72 * (1 + .25 * t) + .0025
    th = T * (1 - .66 * t) + .001
    n2 = n + .006 * (s / W) ** 2 * 1.6 - .004 * t        # 살짝 말린 귓바퀴
    k = np.sqrt((s / w) ** 2 + (n2 / th) ** 2)
    d = (k - 1) * np.minimum(w, th) * .8
    d = smax(d, h - H * 1.02, .003)
    d = smax(d, -h - .03, .004)
    # 귓속 파기
    ti = np.clip((h - .002) / (H * .86), 0, 1)
    wi = W * .76 * np.clip(1 - ti, 0, 1) ** .70 * (1 + .2 * ti) + .0004
    thi = th * 1.15 * (1 - ti ** 3) + .0004
    ni = n2 - th * .95
    ki = np.sqrt((s / wi) ** 2 + (ni / thi) ** 2)
    di = (ki - 1) * np.minimum(wi, thi) * .8
    di = smax(di, .004 - h, .008)
    d = smax(d, -di, .005)
    if sx > 0:                                           # 왼귀 끝 바깥쪽에 옛날 싸움 자국
        c = b + up * (H * .66) + sd * (W * .575)
        d = smax(d, -(np.sqrt(((p - c.astype(F)) ** 2).sum(-1)) - .0112), .0025)
    return d


def d_paw(p, c, r, toe_y, toe_r, k=.0052):
    d = ell(p, c, r)
    for i, dx in enumerate((-.0245, -.0085, .0085, .0245)):
        y = toe_y + (.006 if abs(dx) > .02 else 0)
        d = smin(d, ell(p, (c[0] + dx, y, toe_r * 1.05), (toe_r * .80, toe_r * 1.45, toe_r * 1.04)), k)
    return d


def parts(p):
    """부위별 거리장(몸통, 머리, 귀, 앞다리, 뒷다리, 꼬리)"""
    o = {}
    # 몸통: 배가 처진 달걀
    t = ell(p, (0, .030, .190), (.160, .178, .138))
    t = smin(t, ell(p, (0, .028, .128), (.162, .150, .094)), .05)            # 처진 뱃살
    t = smin(t, ell(p, (0, .112, .180), (.150, .106, .132)), .05)            # 엉덩이
    t = smin(t, ell(p, (0, -.085, .185), (.128, .095, .122)), .05)           # 가슴
    t = smin(t, ell(p, (0, -.130, .175), (.080, .070, .085)), .04)           # 앞가슴 털
    t = smin(t, cap(p, (0, -.090, .235), (0, -.165, .262), .098, .090), .05)  # 목덜미
    o['torso'] = t
    # 머리
    ax = np.abs(p[..., 0])
    q = p.copy()
    q[..., 0] = ax
    h = ell(p, HEAD_C, (.100, .086, .083))
    h = smin(h, ell(q, (.056, -.212, .256), (.062, .058, .050)), .035)        # 볼살
    h = smin(h, ell(q, (.094, -.198, .250), (.030, .036, .034), rotz(20)), .028)  # 볼 옆털
    h = smin(h, ell(p, (0, -.215, .222), (.060, .058, .034)), .03)            # 이중턱
    h = smin(h, cap(p, (0, -.262, .322), (0, -.288, .284), .030, .0165), .022)  # 콧대
    h = smin(h, cap(q, (.017, -.274, .3235), (.066, -.243, .3265), .0135, .0145), .014)  # 눈두덩
    m = ell(q, (.0185, -.2885, .2555), (.0255, .0225, .0195))                 # 주둥이
    m = smin(m, ell(p, (0, -.2800, .2360), (.0265, .0185, .0130)), .010)       # 아래턱
    h = smin(h, m, .013)
    o['head'] = h                               # 눈구멍은 파지 않는다: 눈알이 얼굴 면을 뚫고 나온 자리가 그대로 깨끗한 눈매가 된다
    o['ear'] = np.minimum(d_ear(p, 1), d_ear(p, -1))
    # 앞다리
    a = cap(q, ARM[0], ARM[1], .050, .043)
    a = smin(a, cap(q, ARM[1], ARM[2], .042, .035), .02)
    a = smin(a, cap(q, ARM[2], ARM[3] + V3(0, .02, .006), .034, .030), .02)
    a = smin(a, d_paw(q, (.080, -.116, .025), (.0360, .0415, .0255), -.1515, .0155), .012)
    o['arm'] = a
    # 뒷다리
    g = ell(q, (.106, .092, .128), (.060, .084, .092))
    g = smin(g, cap(q, LEG[1], LEG[2], .044, .036), .03)
    g = smin(g, d_paw(q, (.102, .095, .024), (.0365, .0545, .0242), .0445, .0156), .014)
    o['leg'] = g
    t = cap(p, TAIL[0], TAIL[1], TAIL_R[0], TAIL_R[1])
    for i in range(1, 5):
        t = np.minimum(t, cap(p, TAIL[i], TAIL[i + 1], TAIL_R[i], TAIL_R[i + 1]))
    o['tail'] = t
    return o


def sdf(p):
    p = np.asarray(p, F)
    o = parts(p)
    d = smin(o['torso'], o['head'], .030)
    d = smin(d, o['ear'], .012)
    d = smin(d, o['arm'], .022)
    d = smin(d, o['leg'], .030)
    d = smin(d, o['tail'], .030)
    return smax(d, -p[..., 2], .008)            # 발바닥은 평평하게


def eye_frame(sx):
    """눈의 중심과 축. 열: 옆(+X 쪽), 뒤, 위"""
    M = EYE_M.copy()
    if sx < 0:
        M = np.diag([-1., 1, 1]) @ M @ np.diag([-1., 1, 1])
    return (EYE * V3(sx, 1, 1)).astype(float), M


def rim_curve(sx, n=48):
    """눈 테두리 곡선: 얼굴 표면과 눈알이 만나는 선"""
    c, M = eye_frame(sx)
    s, f, u = M[:, 0], -M[:, 1], M[:, 2]
    r0 = EYE_R + .0002
    th = np.linspace(0, 2 * np.pi, n, endpoint=False)
    d = np.cos(th)[:, None] * s + np.sin(th)[:, None] * u
    lo, hi = np.zeros(n), np.full(n, 1.2)
    for _ in range(26):
        m = (lo + hi) / 2
        p = c + (np.cos(m)[:, None] * f + np.sin(m)[:, None] * d) * r0
        out = sdf(p) > 0
        lo, hi = np.where(out, m, lo), np.where(out, hi, m)
    for _ in range(3):
        lo = (np.roll(lo, 1) + 2 * lo + np.roll(lo, -1)) / 4
    return c + (np.cos(lo)[:, None] * f + np.sin(lo)[:, None] * d) * r0, c


def _place_eye():
    """얼굴 면 위 한 점에서 안쪽으로 큰 공을 묻어 얕은 눈을 만든다"""
    x, z = EYE_AT
    y = np.linspace(-.34, -.18, 3000)
    q = np.column_stack([np.full_like(y, x), y, np.full_like(y, z)])
    i = int(np.argmax(sdf(q) < 0))
    P = q[i]
    a = np.linspace(0, 2 * np.pi, 24, endpoint=False)
    ring = P + np.column_stack([np.cos(a) * EYE_A, a * 0, np.sin(a) * EYE_A])
    n = normals(np.concatenate([project(ring, 6), P[None].astype(F)])).astype(float).mean(0)
    n /= np.linalg.norm(n)
    s = np.cross([0, 0, 1.], -n)
    s = s if s[0] > 0 else -s
    s /= np.linalg.norm(s)
    u = np.cross(s, -n)
    u = u if u[2] > 0 else -u
    return (P - n * (EYE_R - EYE_H)).astype(F), np.column_stack([s, -n, u]), P


def grad(p, e=6e-4):
    g = np.zeros_like(p)
    for i in range(3):
        o = np.zeros(3, F)
        o[i] = e
        g[:, i] = (sdf(p + o) - sdf(p - o)) / (2 * e)
    return g


def project(p, n=6):
    p = np.asarray(p, F).copy()
    for _ in range(n):
        d = sdf(p)
        g = grad(p)
        g2 = np.maximum((g * g).sum(-1), .05)
        st = (d / g2)[:, None] * g
        l = np.linalg.norm(st, axis=1, keepdims=True)
        p -= st * np.minimum(1, .004 / np.maximum(l, 1e-9)) * .9
    return p


def normals(p):
    g = grad(np.asarray(p, F))
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)


def surface_nets(h=.0036, lo=(-.215, -.345, -.012), hi=(.215, .485, .455)):
    lo, hi = np.array(lo), np.array(hi)
    n = np.ceil((hi - lo) / h / 4).astype(int) * 4 + 1
    ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]
    c = [a[::4] for a in ax]
    G = np.stack(np.meshgrid(*c, indexing='ij'), -1).astype(F)
    Dc = sdf(G.reshape(-1, 3)).reshape(G.shape[:3])
    up = Dc
    for i in range(3):
        up = np.repeat(up, 4, i)
    up = up[:n[0], :n[1], :n[2]]
    D = np.full(n, 1., F)
    D[:up.shape[0], :up.shape[1], :up.shape[2]] = up
    near = np.abs(Dc) < h * 10
    nb = near.copy()
    for i in range(3):
        nb = nb | np.roll(nb, 1, i) | np.roll(nb, -1, i)
    m = nb
    for i in range(3):
        m = np.repeat(m, 4, i)
    m = m[:n[0], :n[1], :n[2]]
    ii = np.argwhere(m)
    P = (lo + ii * h).astype(F)
    out = np.concatenate([sdf(P[i:i + 400000]) for i in range(0, len(P), 400000)])
    D[tuple(ii.T)] = out
    S = D < 0
    cs = [D[a:n[0] - 1 + a, b:n[1] - 1 + b, d:n[2] - 1 + d] for a in (0, 1) for b in (0, 1) for d in (0, 1)]
    neg = sum((x < 0).astype(int) for x in cs)
    act = (neg > 0) & (neg < 8)
    ci = np.argwhere(act)
    vals = np.stack([x[act] for x in cs], 1)      # 모서리 8개
    off = np.array([(a, b, d) for a in (0, 1) for b in (0, 1) for d in (0, 1)], float)
    acc = np.zeros((len(ci), 3))
    cnt = np.zeros(len(ci))
    for i in range(8):
        for j in range(i + 1, 8):
            if np.abs(off[i] - off[j]).sum() != 1:
                continue
            a, b = vals[:, i], vals[:, j]
            x = (a < 0) != (b < 0)
            t = np.where(x, a / np.where(x, a - b, 1), 0)
            acc += np.where(x[:, None], off[i] + (off[j] - off[i]) * t[:, None], 0)
            cnt += x
    v = lo + (ci + acc / cnt[:, None]) * h
    idx = np.full(act.shape, -1, int)
    idx[act] = np.arange(len(ci))
    F_ = []
    for a in range(3):
        b, c_ = (a + 1) % 3, (a + 2) % 3
        s0 = np.take(S, range(n[a] - 1), a)
        s1 = np.take(S, range(1, n[a]), a)
        e = np.argwhere(s0 != s1)
        e = e[(e[:, b] > 0) & (e[:, c_] > 0) & (e[:, b] < n[b] - 1) & (e[:, c_] < n[c_] - 1)]
        ob, oc = np.zeros(3, int), np.zeros(3, int)
        ob[b], oc[c_] = 1, 1
        q = np.stack([idx[tuple((e - ob - oc).T)], idx[tuple((e - oc).T)], idx[tuple(e.T)], idx[tuple((e - ob).T)]], 1)
        fl = ~s0[tuple(e.T)]
        q[fl] = q[fl][:, ::-1]
        F_.append(q)
    return v, np.concatenate(F_)


EYE, EYE_M, EYE_P = _place_eye()          # 눈알 중심, 축, 얼굴 면 위의 자리
