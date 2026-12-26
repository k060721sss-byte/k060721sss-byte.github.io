"""사장님(고양이) 만들기 → assets/cat.glb
실행: bl/v/bin/python cat.py [--draft] [--shape|--poses|--clips|--final] [--clip=이름] [--view=이름]"""
import sys, os, math, hashlib, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hero_lib import *
import cat_shape as cs
from cat_anim import Rig, CLIPS, BONES, FPS, LID_TILT, LID_REST, LIDD_REST, LASH_OUT, lid_z, lid_ang, E as euler
from PIL import Image, ImageDraw

ARG = sys.argv
DRAFT = '--draft' in ARG
T0 = time.time()
log = lambda *a: print(f'[{time.time() - T0:5.1f}s]', *a, flush=True)
rad, pi = math.radians, math.pi
scene = reset()
scene.render.fps = FPS
TRIS = 26000


# ================================================================ 1. 몸 메시
def arrays(me):
    v = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', v)
    me.calc_loop_triangles()
    t = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get('vertices', t)
    return v.reshape(-1, 3), t.reshape(-1, 3)


def build_mesh():
    v, f = cs.surface_nets(.0036)
    v = cs.project(v, 3)
    log('표면망', len(v), len(f))
    o = mesh_obj('hi', v, f)
    # 솎기 비용 = 변 길이 x keep → 변 길이가 1/keep 에 비례한다. 얼굴·발·귀는 촘촘하게
    d = np.linalg.norm(v - [0, -.29, .275], axis=1)
    e = np.minimum(np.linalg.norm(v - cs.EYE_P, axis=1), np.linalg.norm(v - cs.EYE_P * [-1, 1, 1], axis=1))
    pt = cs.parts(v)
    keep = np.full(len(v), .37)
    keep = np.maximum(keep, .70 - .30 * smoothstep(.045, .11, d))
    keep = np.maximum(keep, .80 - .3 * smoothstep(.019, .030, e))
    keep = np.maximum(keep, np.where(np.minimum(pt['arm'], pt['leg']) < .004, .74 * (1 - smoothstep(.035, .060, v[:, 2])) * (.55 + .45 * (np.minimum(np.abs(v[:, 1] + .150), np.abs(v[:, 1] - .046)) < .028)), 0))
    keep = np.maximum(keep, .72 * smoothstep(.345, .365, v[:, 2]) * (pt['ear'] < .004))
    keep = np.maximum(keep, .50 * (pt['tail'] < .004))
    keep = np.maximum(keep, 1.0 - .4 * smoothstep(.026, .040, np.linalg.norm(v - [0, -.297, .255], axis=1)))
    keep = np.where(v[:, 2] < .0015, .22, keep)
    
    g = o.vertex_groups.new(name='dec')
    q = np.round(keep * 40).astype(int)
    for k in np.unique(q):
        g.add([int(i) for i in np.nonzero(q == k)[0]], float(k / 40), 'REPLACE')
    m = o.modifiers.new('d', 'DECIMATE')
    m.ratio = TRIS / (2 * len(f))
    m.vertex_group = 'dec'
    m.vertex_group_factor = 1.
    m.invert_vertex_group = True
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    V, T = arrays(ev.to_mesh())
    ev.to_mesh_clear()
    bpy.data.objects.remove(o)
    V = cs.project(V, 4)
    # 표면 위에서 고르게 풀어 준다(뒤집힌 삼각형도 사라진다)
    e = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0)
    deg = np.bincount(e.ravel(), minlength=len(V))[:, None]
    for _ in range(6):
        A_ = np.zeros_like(V)
        np.add.at(A_, e[:, 0], V[e[:, 1]])
        np.add.at(A_, e[:, 1], V[e[:, 0]])
        n_ = cs.normals(V)
        d_ = A_ / deg - V
        d_ -= n_ * (d_ * n_).sum(1, keepdims=True)
        V = cs.project(V + d_ * .35, 2)
    V = cs.project(V, 3)
    N = cs.normals(V)
    # 뒤집힌 삼각형 정리: 법선과 반대인 삼각형 수
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    bad = (fn * N[T].mean(1)).sum(1) < 0
    log('솎은 뒤', len(V), len(T), '뒤집힘', bad.sum())
    return V, T, N


key = hashlib.md5((open(cs.__file__).read() + str(TRIS) + 'v33').encode()).hexdigest()[:10]
cache = f'{TMP}/cat_{key}.npz'


def label_faces(V, T, N):
    """UV 조각 나누기: 얼굴앞/뒤통수+등/배/다리 앞뒤/꼬리/귀 안팎"""
    c = V[T].mean(1)
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    fn /= np.linalg.norm(fn, axis=1)[:, None] + 1e-12
    p = cs.parts(c)
    sx = np.where(c[:, 0] > 0, 1, 0)
    L = np.zeros(len(T), int)
    D = np.stack([p['torso'], p['head'], p['ear'] - .001, p['arm'], p['leg'], p['tail'] - .004], 1)
    a = D.argmin(1)
    torso = a == 0
    up = fn[:, 2] - (c[:, 2] - .10) * 6 * -1                  # 옆구리 아래쪽에서 갈라진다
    L[torso] = np.where((up > -.05)[torso], 1, 2)
    hf = (a == 1) & (fn[:, 1] * -1 + (-(c[:, 1] + .205)) * 9 > -.12)
    L[a == 1] = 1
    L[(a == 1) & (c[:, 2] < .235) & (c[:, 1] > -.2)] = 1
    L[hf] = 3
    for s in (0, 1):
        _, eu, ef, es = cs.ear_frame(1 if s else -1)
        m = (a == 2) & (sx == s)
        L[m & (fn @ ef > 0.05)] = 10 + s
        L[m & (fn @ ef <= 0.05)] = 12 + s
        m = (a == 3) & (sx == s)
        o_ = fn[:, 0] * (1 if s else -1) * .8 - fn[:, 1] * .6 + fn[:, 2] * .3
        L[m & (o_ > 0)] = 20 + s
        L[m & (o_ <= 0)] = 22 + s
        m = (a == 4) & (sx == s)
        o_ = fn[:, 0] * (1 if s else -1) * .8 - fn[:, 1] * .35 + fn[:, 2] * .4 + (c[:, 2] - .05) * 3
        L[m & (o_ > 0)] = 24 + s
        L[m & (o_ <= 0)] = 26 + s
    m = a == 5
    L[m] = 30
    return L


def clean_labels(T, L, it=30):
    E = {}
    nb = [[] for _ in T]
    for i, t in enumerate(T.tolist()):
        for a, b in ((0, 1), (1, 2), (2, 0)):
            k = (min(t[a], t[b]), max(t[a], t[b]))
            if k in E:
                j = E[k]
                nb[i].append(j)
                nb[j].append(i)
            else:
                E[k] = i
    for _ in range(it):
        ch = 0
        for i, n in enumerate(nb):
            if len(n) == 3:
                x = [L[j] for j in n]
                if x[0] != L[i] and x.count(x[0]) >= 2:
                    L[i] = x[0]
                    ch += 1
                elif x[1] != L[i] and x[1] == x[2]:
                    L[i] = x[1]
                    ch += 1
        if not ch:
            break
    # 작은 섬은 이웃에 붙인다
    seen = np.full(len(T), -1)
    comps = []
    for i in range(len(T)):
        if seen[i] >= 0:
            continue
        st, cm = [i], []
        seen[i] = len(comps)
        while st:
            j = st.pop()
            cm.append(j)
            for k in nb[j]:
                if seen[k] < 0 and L[k] == L[i]:
                    seen[k] = len(comps)
                    st.append(k)
        comps.append(cm)
    for cm in sorted(comps, key=len):
        if len(cm) < 60:
            x = {}
            for j in cm:
                for k in nb[j]:
                    if L[k] != L[cm[0]]:
                        x[L[k]] = x.get(L[k], 0) + 1
            if x:
                L[cm] = max(x, key=x.get)
    return L


def unwrap(V, T, N, nb, extra):
    L = np.concatenate([clean_labels(T[:nb], label_faces(V, T[:nb], N)), extra])
    me = bpy.data.meshes.new('u')
    me.from_pydata(V.tolist(), [], T.tolist())
    me.update()
    o = bpy.data.objects.new('u', me)
    scene.collection.objects.link(o)
    me.uv_layers.new(name='UVMap')
    ek = np.empty(len(me.edges) * 2, int)
    me.edges.foreach_get('vertices', ek)
    ek = ek.reshape(-1, 2)
    fe = {}
    for i, t in enumerate(T.tolist()):
        for a, b in ((0, 1), (1, 2), (2, 0)):
            fe.setdefault((min(t[a], t[b]), max(t[a], t[b])), []).append(i)
    seam = np.zeros(len(ek), bool)
    c = V[T].mean(1)
    taild = (cs.TAIL[-1] - cs.TAIL[0]) / np.linalg.norm(cs.TAIL[-1] - cs.TAIL[0])
    under = np.array([0, taild[2], -taild[1]])
    for i, (a, b) in enumerate(ek.tolist()):
        f = fe[(min(a, b), max(a, b))]
        if len(f) < 2 or L[f[0]] != L[f[1]]:
            seam[i] = True
        elif L[f[0]] == 30 and c[f[0], 0] * c[f[1], 0] < 0 and N[a] @ under > 0:
            seam[i] = True
    me.edges.foreach_set('use_seam', seam)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    try:
        bpy.ops.uv.unwrap(method='MINIMUM_STRETCH', fill_holes=True, margin=.004, iterations=60)
    except Exception as e:
        log('unwrap', e)
        bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=.004)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    lay = me.uv_layers['UVMap']
    uv = np.empty(len(me.loops) * 2, np.float32)
    lay.data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 3, 2)
    for k, sc in ((40, 1.2), (41, 1.2), (42, .7), (43, .7), (3, 1.45), (2, .85), (22, .85), (23, .85), (26, .85), (27, .85)):   # 얼굴은 더 또렷하게
        m = L == k
        cc = uv[m].reshape(-1, 2).mean(0)
        uv[m] = (uv[m] - cc) * sc + cc
    lay.data.foreach_set('uv', uv.ravel())
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=.008, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(me.loops) * 2, np.float32)
    lay = me.uv_layers['UVMap']
    lay.data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 3, 2)
    a_, b_ = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]
    ar = np.abs(a_[:, 0] * b_[:, 1] - a_[:, 1] * b_[:, 0]).sum() / 2
    for k in np.unique(L):
        q_ = uv[L == k].reshape(-1, 2)
        print('   조각', k, (L == k).sum(), q_.min(0).round(2), q_.max(0).round(2))
    log('UV 조각', len(np.unique(L)), '채움', round(float(ar), 3), '범위', uv.min(), uv.max())
    bpy.data.objects.remove(o)
    return uv, L


LW = .0128                                                   # 감은 눈 선의 반 너비
LASH = lambda x: -.0012 - .0054 * (1 - (x / LW) ** 2)        # 감은 눈 선: 눈 좌표에서 아래로 볼록한 호 ‿


def lid_mesh(up):
    """털이 나는 눈꺼풀 껍질. 묶는 자세의 자리와 법선, 그리고 색을 물어볼 자리(감았을 때 얼굴 위)"""
    nl, rows = 19, (np.array([.0011, .0016, .0030, .0055, .0085, .0115, .0145, .0175, .0205, .0235, .0270, .0320, .0390]) if up else np.array([.0011, .0018, .0035, .0065, .0100, .0140, .0190]))
    v, n, q, t, b, fl = [], [], [], [], [], []
    for k, sx in enumerate((1, -1)):
        c, M = cs.eye_frame(sx)
        Rl = M @ euler(0, -LID_TILT * sx, 0)
        la = np.linspace(-1, 1, nl) * math.asin(1.34 * cs.EYE_A / cs.EYE_R)
        sg = 1 if up else -1
        z0 = lid_z(LID_REST if up else LIDD_REST)
        zc = -1.42 * cs.EYE_A if up else -1.5 * cs.EYE_A
        a0 = rad(lid_ang(z0))
        th = .0010 * (1 - smoothstep(.80, 1., np.abs(np.linspace(-1, 1, nl)))) + .0002
        for d in rows:
            ph = a0 + sg * d / cs.EYE_R
            dl = lambda p_: np.column_stack([np.sin(la), -np.cos(la) * math.cos(p_), np.cos(la) * math.sin(p_)])
            dr_ = dl(ph)
            v.append((dr_ * (cs.EYE_R + th)[:, None]) @ Rl.T + c)
            n.append(dr_ @ Rl.T)
            pc = rad(lid_ang(zc)) + sg * d / cs.EYE_R
            dc = dl(pc)
            loc = dc * cs.EYE_R @ (Rl.T @ M)                    # 눈 좌표(옆, 뒤, 위)
            q.append(loc @ M.T + c)
            lz = np.abs(loc[:, 2] - LASH(np.clip(loc[:, 0], -LW, LW)))
            fl.append(.15 * smoothstep(.0010, .0050, np.full(nl, d)) * smoothstep(.0012, .0045, lz + 9 * np.clip(np.abs(loc[:, 0]) - LW, 0, 1)))
        s_ = k * len(rows) * nl
        for i in range(len(rows) - 1):
            for j in range(nl - 1):
                a, b_, c_, d_ = s_ + i * nl + j, s_ + i * nl + j + 1, s_ + (i + 1) * nl + j + 1, s_ + (i + 1) * nl + j
                f = [(a, b_, c_), (a, c_, d_)]
                t += f if (up == (sx * 0 + 1 > 0)) else [x[::-1] for x in f]
        b += ['lidU_' if up else 'lidD_'] * 0 + [('lidU_' if up else 'lidD_') + ('L' if sx > 0 else 'R')] * (len(rows) * nl)
    v, n, q, t, fl = np.concatenate(v), np.concatenate(n), np.concatenate(q), np.array(t), np.concatenate(fl)
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    bad = (fn * n[t[:, 0]]).sum(1) < 0
    t[bad] = t[bad][:, ::-1]
    return v, n, cs.project(q, 6).astype(float), t, b, fl


LIDS = [lid_mesh(True), lid_mesh(False)]
NL = sum(len(x[0]) for x in LIDS)
if os.path.exists(cache):
    z = np.load(cache)
    V, T, N, UV, L = z['V'], z['T'], z['N'], z['UV'], z['L']
    log('캐시', len(V), len(T))
else:
    V, T, N = build_mesh()
    vv, tt, nn, ll, k = [V], [T], [N], [], len(V)
    for i, (v_, n_, q_, t_, b_, f_) in enumerate(LIDS):
        vv.append(v_)
        tt.append(t_ + k)
        nn.append(n_)
        ll.append(np.where(np.arange(len(t_)) < len(t_) // 2, 40 + 2 * i, 41 + 2 * i))
        k += len(v_)
    nb = len(T)
    V, T, N = np.concatenate(vv).astype(np.float32), np.concatenate(tt), np.concatenate(nn).astype(np.float32)
    UV, L = unwrap(V, T, N, nb, np.concatenate(ll))
    np.savez(cache, V=V, T=T, N=N, UV=UV, L=L)
nV, nT = len(V) - NL, len(T) - sum(len(x[3]) for x in LIDS)      # 여기까지가 몸, 그 뒤는 눈꺼풀
VP = np.concatenate([V[:nV]] + [x[2] for x in LIDS]).astype(np.float32)   # 색을 물어볼 자리
NP = np.concatenate([N[:nV], cs.normals(VP[nV:])]).astype(np.float32)


# ================================================================ 2. 색
ORANGE, DEEP, CREAM, WHITE, PINK = map(np.array, ([.925, .640, .365], [.775, .405, .165], [.970, .850, .690], [.992, .965, .920], [.930, .620, .575]))
ss = smoothstep
COLLAR_C, COLLAR_N = np.array([0, -.1640, .2560]), np.array([0, -.86, .51]) / math.hypot(.86, .51)


def paint(P, Nn, lid=None):
    """묶는 자세의 점마다 sRGB 색과 털 길이"""
    x, y, z_ = P[:, 0], P[:, 1], P[:, 2]
    ax = np.abs(x)
    pt = cs.parts(P)
    D = np.stack([pt[k] for k in ('torso', 'head', 'ear', 'arm', 'leg', 'tail')], 1)
    M = np.exp(-(D - D.min(1, keepdims=True)) / .006)
    M /= M.sum(1, keepdims=True)
    tor, hd, ear, arm, leg, tail = M.T
    n1 = fbm(P / .045, 1, 3) - .5
    n2 = fbm(P / .014, 5, 3) - .5
    head = np.clip(hd + ear, 0, 1)
    # 줄무늬: 몸통
    wy = y + n1 * .030 + .34 * np.clip(.30 - z_, 0, 1) * np.where(y > .02, .55, -.35)
    ph = wy / .051
    st = np.sin(2 * pi * ph + 1.1 + 1.1 * n1) + n2 * .42
    taper = ss(.06, .24, z_ + n1 * .05)
    body_s = ss(.62 - .62 * taper, 1.12 - .42 * taper, st + n1 * .5) * ss(.085, .19, z_ + n1 * .06)
    # 엉덩이 뒤쪽은 꼬리 뿌리를 둘러싼 둥근 띠
    rt = np.hypot(x * 1.0, z_ - .215) + n1 * .022
    rear = ss(.40, .72, Nn[:, 1]) * tor
    arcs = ss(.25, .95, np.sin(2 * pi * rt / .050 - 1.2) + n2 * .5 + n1) * ss(.09, .15, z_)
    body_s = body_s * (1 - rear) + arcs * rear
    # 등 가운데 줄
    spine = (1 - ss(.008, .017, ax + n2 * .010)) * ss(.26, .30, z_)
    body_s = np.maximum(body_s * ss(.004, .03, ax), spine * .9)
    # 허벅지: 둥근 띠
    r_ = np.hypot(y - .100, z_ - .135)
    leg_s = ss(.15, .85, np.sin(2 * pi * (z_ + 3.2 * (y - .115) ** 2 + n1 * .022) / .046 + 2.6) + n2 * .5 + n1) * ss(.058, .085, z_)
    arm_s = ss(.15, .8, np.sin(2 * pi * (z_ + n1 * .012) / .036 + .6) + n2 * .6) * ss(.066, .085, z_)
    tl = np.array(cs.TAIL)
    td = (tl[-1] - tl[0]) / np.linalg.norm(tl[-1] - tl[0])
    tt = ((P - tl[0]) @ td) / np.linalg.norm(tl[-1] - tl[0])
    tail_s = ss(-.05, .55, np.sin(2 * pi * (tt * 6.2 + n1 * .25)) + n2 * .5) * (1 - ss(.86, .92, tt))
    # 머리 줄무늬: 이마 M + 볼
    top = ss(.320, .334, z_ + n2 * .008) * (1 - ss(-.150, -.105, y))
    hs = np.zeros(len(P))
    for x0, w0, k in ((0., .0052, 1.), (.0195, .0050, 1.), (.0400, .0052, .95)):
        xc = x0 * (1 + 1.2 * np.clip(z_ - .335, 0, .06) * 6) + np.clip(.332 - z_, 0, 1) * (-.5 if x0 == .0195 else .6)
        w_ = w0 * (1 + .5 * ss(-.23, -.16, y))
        hs = np.maximum(hs, (1 - ss(w_ * .7, w_ * 1.5, np.abs(ax - xc) + n2 * .004)) * top * k)
    side = ss(.062, .074, ax) * (y < -.12)
    for z0, sl, w0 in ((.301, -.10, .0052), (.273, -.22, .0050), (.246, -.28, .0045)):
        zc = z0 + sl * (ax - .065) - (y + .24) * .16
        hs = np.maximum(hs, (1 - ss(w0 * .7, w0 * 1.6, np.abs(z_ - zc) + n2 * .004)) * side * .95)
    stripe = tor * body_s + leg * leg_s + arm * arm_s + tail * tail_s + hd * hs
    # 바탕 주황: 등은 진하고 옆은 옅게
    k = np.clip(.5 + .5 * Nn[:, 2] + n1 * .8, 0, 1)[:, None]
    C = ORANGE * (1 - .22 * (1 - k)) + CREAM * .22 * (1 - k)
    C = C * (1 - stripe[:, None] * .92) + DEEP * stripe[:, None] * .92
    # 크림
    cream = np.zeros(len(P))
    cream = np.maximum(cream, tor * (1 - ss(.075, .135, z_ + n1 * .05)))
    cream = np.maximum(cream, tor * (1 - ss(-.145, -.085, y + n1 * .05)) * (1 - ss(.20, .27, z_)))
    ed = np.minimum(np.linalg.norm(P - cs.EYE_P, axis=1), np.linalg.norm(P - cs.EYE_P * [-1, 1, 1], axis=1))
    cream = np.maximum(cream, head * (1 - ss(.0170, .0300, ed + n2 * .006)) * .34)
    cream = np.maximum(cream, hd * (1 - ss(.218, .250, z_ + n1 * .03)) * .9)
    cream = np.maximum(cream, (arm + leg) * (1 - ss(.060, .085, z_ + n2 * .02)))
    cream = np.maximum(cream, tail * ss(.80, .88, tt + n2 * .05))
    cream = np.maximum(cream, ear * .15)
    C = C * (1 - cream[:, None]) + CREAM * cream[:, None]
    # 흰색
    mz = np.sqrt((x * .80) ** 2 + ((z_ - .2475) * 1.05) ** 2 + (np.clip(y + .272, 0, 1) * 1.3) ** 2)
    wh = hd * (1 - ss(.029, .038, mz + n2 * .010))
    bl = (1 - ss(.5, 1.25, ax / np.clip(.0145 - (z_ - .270) * .165, .0012, 1) + n2 * .9)) * ss(.262, .272, z_) * (1 - ss(.318, .334, z_)) * (y < -.22)
    wh = np.maximum(wh, hd * bl)
    wh = np.maximum(wh, tor * (1 - ss(-.160, -.110, y + n1 * .06 + ax * .45)) * (1 - ss(.205, .245, z_)))
    wh = np.maximum(wh, tor * (1 - ss(.040, .088, z_ + n1 * .04 + ax * .10)))
    wh = np.maximum(wh, arm * (1 - ss(.044, .056, z_ + n2 * .016)))
    wh = np.maximum(wh, leg * (1 - ss(.038, .050, z_ + n2 * .016)))
    wh = np.maximum(wh, tail * ss(.88, .94, tt + n2 * .05))
    C = C * (1 - wh[:, None]) + WHITE * wh[:, None]
    # 털결: 결 방향으로 길쭉한 잡음
    nose = cs.NOSE
    q = P - nose
    rr = np.linalg.norm(q, axis=1)
    dirn = q / (rr[:, None] + 1e-6)
    s_h = vnoise(np.column_stack([dirn * 58, ]) + np.column_stack([rr * 0, rr * 0, rr * 0]) + (rr * 55)[:, None] * .35, 31) * .6 + vnoise(dirn * 120 + (rr * 80)[:, None] * .3, 33) * .4
    s_b = vnoise(np.column_stack([x * 330, y * 62 + z_ * 70, z_ * 250 - y * 60]), 35) * .6 + vnoise(np.column_stack([x * 700, y * 120 + z_ * 130, z_ * 520 - y * 120]), 37) * .4
    fur = head * s_h + (1 - head) * s_b - .5
    C = C * (1 + fur[:, None] * np.array([.15, .19, .25]) * (1 - .35 * wh[:, None]))
    # 귓속 분홍
    ins = np.zeros(len(P))
    for sx in (1, -1):
        b, eu, ef, es = cs.ear_frame(sx)
        w = (P - b)
        ins = np.maximum(ins, (Nn @ ef > .1) * ss(.10, .45, Nn @ ef) * ear * (np.sign(x) == sx) * ss(.004, .016, w @ eu) * (1 - ss(.031, .043, np.abs(w @ es) + (w @ eu) * .30)))
    pk = PINK * (.93 + .10 * n1[:, None]) * np.array([1.02, 1, .98])
    C = C * (1 - ins[:, None] * .85) + pk * ins[:, None] * .85
    # 발바닥 젤리
    pad = np.zeros(len(P))
    for (cx, cy, ty) in ((.080, -.112, -.150), (.102, .100, .046)):
        dn = ss(.35, .7, -Nn[:, 2]) * (z_ < .02)
        big = 1 - ss(.8, 1.1, np.hypot((ax - cx) / .0165, (y - cy) / .0125))
        for k_, dx in enumerate((-.0245, -.0085, .0085, .0245)):
            big = np.maximum(big, 1 - ss(.8, 1.15, np.hypot((ax - cx - dx) / .0062, (y - ty - .004 - (.006 if abs(dx) > .02 else 0)) / .0075)))
        pad = np.maximum(pad, big * dn)
    C = C * (1 - pad[:, None] * .9) + np.array([.93, .56, .54]) * pad[:, None] * .9
    # 감은 눈 자리(떴을 때는 눈알에 가려진다): 속눈썹 아래 옅은 그늘
    c_, M_ = cs.eye_frame(1)
    lq = (np.column_stack([ax, y, z_]) - c_) @ M_
    ld = np.hypot(np.abs(lq[:, 2] - LASH(np.clip(lq[:, 0], -LW, LW))), 1.6 * np.clip(np.abs(lq[:, 0]) - LW, 0, 1))
    ld = np.where(lq[:, 1] < 0, ld, 1.)
    face = np.ones(len(P)) if lid is None else 1. - lid
    C = C * (1 - (.20 * np.exp(-(ld / .0021) ** 2) * face)[:, None] * np.array([.8, 1., 1.1]))
    # 구석 어두움
    ao = np.zeros(len(P))
    for d_ in (.006, .014, .030):
        ao += np.clip(cs.sdf(P + Nn * d_) / d_, 0, 1) / 3
    C = C * (1 - (1 - ao[:, None]) * np.array([.32, .42, .52]))
    # 털 길이
    f = tor * .78 + head * .35 + arm * .45 + leg * .62 + tail * 1.
    chest = tor * (1 - ss(-.16, -.08, y)) * (z_ < .27)
    belly = tor * (1 - ss(.07, .13, z_))
    cheek = hd * ss(.074, .100, ax) * (1 - ss(.285, .315, z_))
    f = np.maximum(f, np.maximum(chest, np.maximum(belly, cheek)))
    f = np.where(ear > .5, .22, f)
    # 눈 자리: 눈알 두께보다 짧은 털만(떴을 때 눈을 덮지 않게)
    a_ = cs.EYE_A
    inn = np.clip((.0024 * (1 - (ed / a_) ** 2) - .0004) / .02, .030, .10)
    f = np.where(ed < .0165, inn, .030 + (f - .030) * ss(.0165, .036, ed))
    f *= .10 + .90 * ss(.0008, .0032, ld)
    f *= .04 + .96 * ss(.0085, .025, np.abs((P - COLLAR_C) @ COLLAR_N))          # 목줄이 털에 묻히지 않게
    f *= ss(.013, .030, np.linalg.norm(P - (cs.NOSE - [0, 0, .003]), axis=1))
    mouth = np.hypot(np.clip(ax - .024, 0, 1), np.hypot(z_ - .248, np.clip(y + .28, 0, 1)))
    f *= .06 + .94 * ss(.004, .022, mouth)
    f *= 1 - ins
    f *= 1 - np.clip(pad * 1.5, 0, 1)
    paw = (arm + leg) * (1 - ss(.020, .055, z_))
    f *= 1 - .72 * paw
    f *= 1 - ss(.6, .95, -Nn[:, 2]) * (z_ < .012)
    return np.clip(C, 0, 1), np.clip(f, 0, 1), ao


def raster(size):
    """UV 공간에 묶는 자세 위치·법선을 그린다"""
    P = np.zeros((size, size, 3), np.float32)
    Nn = np.zeros((size, size, 3), np.float32)
    M = np.zeros((size, size), bool)
    LM = np.zeros((size, size), np.float32)
    uv = UV.astype(np.float64).copy()
    uv[..., 0] *= size
    uv[..., 1] = (1 - uv[..., 1]) * size
    e = .75                                               # 가장자리 조금 넓게
    for it_, (t, q) in enumerate(zip(T, uv)):
        x0, y0 = np.floor(q.min(0) - 1).astype(int)
        x1, y1 = np.ceil(q.max(0) + 1).astype(int)
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, size), min(y1, size)
        if x1 <= x0 or y1 <= y0:
            continue
        X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
        a, b, c = q
        d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(d) < 1e-9:
            continue
        w1 = ((X - a[0]) * (c[1] - a[1]) - (Y - a[1]) * (c[0] - a[0])) / d
        w2 = ((b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0])) / d
        w0 = 1 - w1 - w2
        lim = -e * max(np.linalg.norm(b - a), np.linalg.norm(c - a), np.linalg.norm(c - b)) / abs(d)
        m = (w0 >= lim) & (w1 >= lim) & (w2 >= lim)
        inside = (w0 >= 0) & (w1 >= 0) & (w2 >= 0)
        cur = M[y0:y1, x0:x1]
        m &= (~cur) | inside
        if not m.any():
            continue
        W = np.stack([w0[m], w1[m], w2[m]], 1)
        P[y0:y1, x0:x1][m] = W @ VP[t]
        Nn[y0:y1, x0:x1][m] = W @ NP[t]
        LM[y0:y1, x0:x1][m] = it_ >= nT
        cur |= m
    return P, Nn, M, LM


tex_key = hashlib.md5((key + open(__file__).read().split('# ================================================================ 2. 색')[1].split('# ================================================================ 3.')[0]).encode()).hexdigest()[:10]
SIZE = 1024
tcache = f'{TMP}/cattex_{tex_key}.npz'
if os.path.exists(tcache):
    z = np.load(tcache)
    img, furlen = z['img'], z['f']
else:
    P, Nn, M, LM = raster(SIZE)
    log('래스터')
    Pm, Nm, Lm = P[M], Nn[M], LM[M]
    Nm /= np.linalg.norm(Nm, axis=1)[:, None] + 1e-9
    out = [paint(Pm[i:i + 200000].astype(np.float64), Nm[i:i + 200000].astype(np.float64), Lm[i:i + 200000])[0] for i in range(0, len(Pm), 200000)]
    img = np.zeros((SIZE, SIZE, 3))
    img[M] = np.concatenate(out)
    # 바깥으로 번지게
    fil = M.copy()
    for _ in range(24):
        acc, cnt = np.zeros_like(img), np.zeros((SIZE, SIZE))
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            sh = np.roll(fil, (dy, dx), (0, 1))
            acc += np.roll(img, (dy, dx), (0, 1)) * sh[..., None]
            cnt += sh
        nw = (~fil) & (cnt > 0)
        img[nw] = acc[nw] / cnt[nw][:, None]
        fil |= nw
    img[~fil] = ORANGE
    _, furlen, _ = paint(VP.astype(np.float64), NP.astype(np.float64))
    furlen[nV:] = np.concatenate([x[5] for x in LIDS])
    np.savez(tcache, img=img, f=furlen)
    log('칠하기 끝')

# ================================================================ 3. 뼈대와 가중치
rig = Rig()


def weights(P, it=10, tri=None):
    x, y, z_ = P[:, 0], P[:, 1], P[:, 2]
    pt = cs.parts(P)
    nB = len(BONES)
    ix = {b: i for i, b in enumerate(BONES)}
    W = np.zeros((len(P), nB))
    core = np.minimum(pt['torso'], pt['head'])
    sg = dict(core=.013, ear=.005, arm=.0042, leg=.0080, tail=.010)
    ds = dict(core=core, ear=pt['ear'], arm=pt['arm'], leg=pt['leg'], tail=pt['tail'])
    dm = np.min(np.stack(list(ds.values())), 0)
    m = {k: np.exp(-(ds[k] - dm) / sg[k]) for k in ds}
    s_ = sum(m.values())
    m = {k: a / s_ for k, a in m.items()}
    # 다리 윗부분은 몸통에 더 붙인다
    a_ = np.clip(1 - .55 * ss(.105, .165, z_), 0, 1)
    m['core'] += m['arm'] * (1 - a_)
    m['arm'] *= a_
    # 몸통 사슬
    u = (y + .120) * -.80 + (z_ - .22) * .60
    hd = ss(.028, .078, u)
    nk = ss(-.020, .040, u) * (1 - hd)
    rest = 1 - hd - nk
    hp = ss(-.005, .115, y)
    ch = 1 - ss(-.100, .000, y)
    W[:, ix['head']] = m['core'] * hd
    W[:, ix['neck']] = m['core'] * nk
    W[:, ix['hips']] = m['core'] * rest * hp
    W[:, ix['chest']] = m['core'] * rest * ch
    W[:, ix['spine']] = m['core'] * rest * np.clip(1 - hp - ch, 0, 1)
    bl = .8 * np.exp(-((x / .125) ** 2 + ((y - .02) / .115) ** 2 + ((z_ - .055) / .065) ** 2)) * m['core'] * rest
    for b in ('hips', 'spine', 'chest'):
        W[:, ix[b]] *= 1 - np.clip(bl / np.maximum(m['core'] * rest, 1e-6), 0, .8)
    W[:, ix['belly']] = np.clip(bl, 0, .8)
    for s, sd in (('L', x > 0), ('R', x <= 0)):
        W[:, ix['ear_' + s]] = m['ear'] * sd
        up, lo = ss(.080, .120, z_), 1 - ss(.034, .062, z_)
        for n, w in (('arm', up), ('fore', np.clip(1 - up - lo, 0, 1)), ('paw', lo)):
            W[:, ix[f'{n}_{s}']] = m['arm'] * w * sd
        up, lo = ss(.052, .092, z_), 1 - ss(.034, .060, z_)
        for n, w in (('thigh', up), ('shin', np.clip(1 - up - lo, 0, 1)), ('foot', lo)):
            W[:, ix[f'{n}_{s}']] = m['leg'] * w * sd
    tl = cs.TAIL
    td = (tl[-1] - tl[0]) / np.linalg.norm(tl[-1] - tl[0])
    t = (P - tl[0]) @ td
    kn = [(tl[i] - tl[0]) @ td for i in range(6)]
    left = np.ones(len(P))
    for i in range(1, 6):
        nx = ss(kn[i] - .022, kn[i] + .022, t) if i < 5 else 0
        W[:, ix[f'tail{i}']] = m['tail'] * left * (1 - nx)
        left = left * nx
    W /= W.sum(1, keepdims=True)
    if tri is not None:
        e = np.unique(np.sort(np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), 1), axis=0)
        deg = np.bincount(e.ravel(), minlength=len(P))[:, None]
        hold = m['ear'][:, None]
        for _ in range(it):
            A_ = np.zeros_like(W)
            np.add.at(A_, e[:, 0], W[e[:, 1]])
            np.add.at(A_, e[:, 1], W[e[:, 0]])
            A_ /= deg
            W = W * (.45 + .4 * hold) + A_ * (.55 - .4 * hold)
    k = np.argsort(-W, 1)[:, 4:]
    np.put_along_axis(W, k, 0, 1)
    W[W < .004] = 0
    return W / W.sum(1, keepdims=True)


Wb = weights(V[:nV], 6, T[:nT])
lw = np.zeros((NL, len(BONES)))
lw[np.arange(NL), [BONES.index(b) for x in LIDS for b in x[4]]] = 1
Wb = np.concatenate([Wb, lw])
rig.bind(V, Wb)
log('가중치')

# ================================================================ 4. 얼굴 부품
PAL = ['lash', 'liner', 'nose', 'mouth', 'whisker', 'collar', 'collar2', 'nostril']
PALC = {'lash': '#3a2018', 'liner': '#3a2018', 'nose': '#e98a86', 'mouth': '#6b382c', 'whisker': '#fffaf0', 'collar': '#c62f2f', 'collar2': '#8f1f24', 'nostril': '#7c2f35'}
def pal_uv(name, n):
    i = PAL.index(name)
    return np.tile([(i % 4 + .5) / 4, 1 - (i // 4 + .5) / 2], (n, 1))


class Bag:
    def __init__(s):
        s.v, s.f, s.uv, s.w, s.n = [], [], [], [], 0

    def add(s, v, f, uv, w):
        """w: 뼈 이름 또는 {뼈: 정점별 가중치}"""
        v = np.asarray(v, float)
        s.v.append(v)
        s.f += [[i + s.n for i in q] for q in f]
        s.uv.append(np.asarray(uv, float))
        if isinstance(w, str):
            w = {w: np.ones(len(v))}
        s.w.append((s.n, len(v), w))
        s.n += len(v)


def grid(nu, nv, cu=False, cv=False):
    f = []
    for i in range(nu if cu else nu - 1):
        for j in range(nv if cv else nv - 1):
            f.append((i * nv + j, ((i + 1) % nu) * nv + j, ((i + 1) % nu) * nv + (j + 1) % nv, i * nv + (j + 1) % nv))
    return f


def tube(b, pts, rad_, w, sw, k=6, up=(0, 0, 1)):
    pts = np.asarray(pts, float)
    t = np.gradient(pts, axis=0)
    t /= np.linalg.norm(t, axis=1)[:, None]
    a = np.cross(t, np.asarray(up, float))
    a /= np.linalg.norm(a, axis=1)[:, None] + 1e-9
    c = np.cross(a, t)
    q = np.linspace(0, 2 * pi, k, endpoint=False)
    rr = np.broadcast_to(np.asarray(rad_, float), (len(pts),))
    v = (pts[:, None] + (a[:, None] * np.cos(q)[None, :, None] + c[:, None] * np.sin(q)[None, :, None]) * rr[:, None, None]).reshape(-1, 3)
    f = [x[::-1] for x in grid(len(pts), k, cv=True)] + [tuple(range(k)), tuple(range(len(v) - k, len(v)))[::-1]]
    b.add(v, f, pal_uv(sw, len(v)), w if isinstance(w, str) else {n: np.repeat(ww, k) for n, ww in w.items()})


def front_y(x, z_, y0=-.36):
    """얼굴 앞에서 +Y로 쏘아 표면 찾기"""
    x, z_ = np.broadcast_arrays(np.asarray(x, float), np.asarray(z_, float))
    B_ = T[:nT]
    a, e1, e2 = (V[B_[:, 0]].astype(float), (V[B_[:, 1]] - V[B_[:, 0]]).astype(float), (V[B_[:, 2]] - V[B_[:, 0]]).astype(float))
    D_ = np.array([0, 1., 0])
    h = np.cross(D_, e2)
    det = (e1 * h).sum(1)
    det = np.where(np.abs(det) < 1e-14, 1e-14, det)
    out = []
    for o0 in np.stack([x.ravel(), np.full(x.size, y0), z_.ravel()], 1):
        s = o0 - a
        u_ = (s * h).sum(1) / det
        q = np.cross(s, e1)
        v_ = (q @ D_) / det
        t = (e2 * q).sum(1) / det
        ok = (u_ >= -1e-6) & (v_ >= -1e-6) & (u_ + v_ <= 1 + 1e-6) & (t > 0)
        out.append(y0 + t[ok].min())
    return np.array(out).reshape(x.shape)


def csm_open(a):
    b = a.copy()
    for _ in range(3):
        c = b.copy()
        c[1:-1] = (b[:-2] + 2 * b[1:-1] + b[2:]) / 4
        b = np.minimum(c, a)
    return b


det, eyes, bell = Bag(), Bag(), Bag()
ER = cs.EYE_R
for s, sx in (('L', 1), ('R', -1)):
    c, M = cs.eye_frame(sx)
    # 눈알: 얕게 드러나는 큰 공의 앞부분. UV는 정면 투영
    nr, ns = 9, 28
    v, uv = [np.array([[0, -1., 0]])], [np.array([[.5, .5]])]
    for i in range(1, nr + 1):
        a = i / nr * math.asin(1.42 * cs.EYE_A / ER)
        th = np.linspace(0, 2 * pi, ns, endpoint=False)
        v.append(np.column_stack([np.sin(a) * np.cos(th), np.full(ns, -np.cos(a)), np.sin(a) * np.sin(th)]))
        r_ = min(math.sin(a) * ER / .0222 * .48, .495)
        uv.append(np.column_stack([.5 + r_ * np.cos(th), .5 + r_ * np.sin(th)]))
    v, uv = np.concatenate(v), np.concatenate(uv)
    f = [(0, 1 + j, 1 + (j + 1) % ns) for j in range(ns)]
    for i in range(nr - 1):
        for j in range(ns):
            a, b_ = 1 + i * ns + j, 1 + i * ns + (j + 1) % ns
            f.append((a, a + ns, b_ + ns, b_))
    v = (v * ER) @ M.T + c
    f2 = []
    for q in f:
        a, b_, d_ = v[q[0]], v[q[1]], v[q[2]]
        f2.append(q if np.cross(b_ - a, d_ - a) @ (a - c) > 0 else q[::-1])
    eyes.add(v, f2, uv, 'eye_' + s)
    # 눈꺼풀 가장자리의 까만 눈선(껍질은 몸 메시에 있다)
    Rl = M @ euler(0, -LID_TILT * sx, 0)
    la = np.linspace(-1, 1, 21) * math.asin(1.34 * cs.EYE_A / ER)
    fall = 1 - ss(.78, 1., np.abs(np.linspace(-1, 1, 21)))
    for up_, rest, bone in ((1, LID_REST, 'lidU_'), (0, LIDD_REST, 'lidD_')):
        sg = 1 if up_ else -1
        w_ = 1. if up_ else .6
        prof = [(.0022, .0002), (.0003, .0002), (-.0003 * w_, .0008), (.0002, .0015), (.0008 * w_, .0017), (.0013 * w_, .0015), (.0017 * w_, .0006)]
        vv = []
        for d_, h_ in prof:
            ph = rad(lid_ang(lid_z(rest))) + sg * d_ / ER
            r2 = ER + .0001 + (h_ - .0001) * fall
            p_ = np.column_stack([np.sin(la), -np.cos(la) * math.cos(ph), np.cos(la) * math.sin(ph)]) * r2[:, None]
            vv.append(p_ @ Rl.T + c)
        vv = np.concatenate(vv)
        ff = grid(len(prof), len(la))
        q = ff[3 * 20 + 10]
        if np.cross(vv[q[1]] - vv[q[0]], vv[q[2]] - vv[q[0]]) @ (vv[q[0]] - c) < 0:
            ff = [x[::-1] for x in ff]
        det.add(vv, ff, pal_uv('liner', len(vv)), bone + s)
    # 감은 눈의 속눈썹 선 ‿: 얼굴 면 위에 놓이고, 평소에는 눈알 속에 숨어 있다
    x_ = np.linspace(-1, 1, 17) * LW
    z2 = LASH(x_)
    p_ = np.column_stack([x_, -np.sqrt(ER ** 2 - x_ ** 2 - z2 ** 2), z2]) @ M.T + c
    p_ = cs.project(p_, 8).astype(float)
    p_ = p_ + cs.normals(p_) * .0004
    tube(det, (p_ - c) / LASH_OUT + c, (.00125 * (1 - (np.abs(x_) / (LW * 1.06)) ** 2.5) + .00015) / LASH_OUT, 'lash_' + s, 'lash', 6)
# 눈 테두리(까만 눈선)
for s, sx in (('L', 1), ('R', -1)):
    rc, c = cs.rim_curve(sx)
    n_ = rc - c
    n_ /= np.linalg.norm(n_, axis=1)[:, None]
    t_ = np.roll(rc, -1, 0) - np.roll(rc, 1, 0)
    t_ /= np.linalg.norm(t_, axis=1)[:, None]
    o_ = np.cross(t_, n_)
    o_ *= np.sign((o_ * (rc - rc.mean(0))).sum(1))[:, None]
    pr = [(-.0011, -.0008), (-.0009, .0004), (-.0001, .0008), (.0009, .0008), (.0017, .0004), (.0022, -.0008)]
    v = np.stack([rc + o_ * a + n_ * b for a, b in pr], 1).reshape(-1, 3)
    ff = grid(len(rc), len(pr), cu=True)
    q = ff[2]
    if np.cross(v[q[1]] - v[q[0]], v[q[2]] - v[q[0]]) @ (v[q[0]] - c) < 0:
        ff = [x[::-1] for x in ff]
    det.add(v, ff, pal_uv('liner', len(v)), 'rim_' + s)
# 코
th, ph = np.meshgrid(np.linspace(0, 2 * pi, 22, endpoint=False), np.linspace(-pi / 2 + .12, pi / 2 - .12, 11), indexing='ij')
nx, ny, nz = np.cos(ph) * np.sin(th), -np.cos(ph) * np.cos(th), np.sin(ph)
wx = .0098 * (1 + .42 * nz)
v = np.stack([nx * wx * np.abs(np.cos(ph)) ** -.18, ny * .0078, nz * .0068 - .0012 * nx ** 2], -1).reshape(-1, 3)
ncy = float(front_y(0., cs.NOSE[2])) + .0028
NC = np.array([0, ncy, cs.NOSE[2]])
ff = [q for q in grid(22, 11, cu=True)] + [tuple(i * 11 for i in range(22))[::-1], tuple(i * 11 + 10 for i in range(22))]
det.add(v + NC, ff, pal_uv('nose', len(v)), 'head')
for sx in (-1, 1):                                           # 콧구멍
    a = np.linspace(0, 1, 6)
    p = np.column_stack([sx * (.0030 + .0050 * a), np.zeros(6), -.0024 - .0002 * a + .0026 * a ** 2])
    p[:, 1] = -.0078 * np.sqrt(np.clip(1 - (p[:, 0] / .0104) ** 2 - (p[:, 2] / .0070) ** 2, .05, 1)) + .0003
    tube(det, p + NC, np.array([.0004, .0010, .0012, .0011, .0008, .0003]), 'head', 'nostril')
# 입: 인중 + 양쪽
zz = np.linspace(cs.NOSE[2] - .0062, .2490, 9)
tube(det, np.column_stack([zz * 0, csm_open(front_y(zz * 0, zz)) - .0004, zz]), .0010, 'head', 'mouth', up=(0, 1, 0))
for s, sx in (('L', 1), ('R', -1)):
    a = np.linspace(0, 1, 13)
    x_ = a * .0310
    z2 = .2497 - .0088 * np.sin(np.clip(a * 1.25, 0, 1) * pi / 2) ** 1.2 + .0030 * np.sin(np.clip((a - .15) / .85, 0, 1) * pi) - .0012 * a ** 3
    y_ = csm_open(front_y(x_, z2))
    tube(det, np.column_stack([x_ * sx, y_ - .0004, z2]), .00115 * (1 - .65 * a ** 3), {'head': 1 - ss(.3, 1, a), 'mouth_' + s: ss(.3, 1, a)}, 'mouth')
# 수염
rng = np.random.default_rng(4)
for sx in (-1, 1):
    for k, (z0, el, ln) in enumerate(((.2610, 12, .098), (.2545, 1, .106), (.2480, -11, .092))):
        x0 = .0372 - .0008 * k
        b0 = np.array([x0, float(front_y(x0, z0)), z0])
        nn_ = cs.normals(b0[None])[0].astype(float)
        b0 = b0 - nn_ * .003
        d_ = np.array([math.cos(rad(el)) * .95, -.10 + .03 * k, math.sin(rad(el))]) + nn_ * .25
        d_ /= np.linalg.norm(d_)
        a = np.linspace(0, 1, 8)
        p = b0 + d_ * (a * ln)[:, None] + np.array([0, .034, -.022]) * (a ** 2)[:, None]
        tube(det, p * [sx, 1, 1], .00075 * (1 - .85 * a) + .00008, 'head', 'whisker', 3)
    for k, (x0, el) in enumerate(((.036, 62), (.046, 50))):
        b0 = np.array([x0, float(front_y(x0, .3270)) + .001, .3270])
        a = np.linspace(0, 1, 6)
        p = b0 + np.array([.35, -.35, .8]) * (a * .034)[:, None] + np.array([.012, .012, -.004]) * (a ** 2)[:, None]
        tube(det, p * [sx, 1, 1], .0006 * (1 - .85 * a) + .00008, 'head', 'whisker', 3)
# 목줄: 머리와 몸 사이 골을 따라
CC, CN = COLLAR_C, COLLAR_N
e1, e2 = np.array([1., 0, 0]), np.cross(CN, [1., 0, 0])
nS = 56
fi = np.linspace(0, 2 * pi, nS, endpoint=False)
dr = np.cos(fi)[:, None] * e1 + np.sin(fi)[:, None] * e2


def shell_r(off):
    r_ = np.full(nS, .20)
    for _ in range(90):
        d = cs.sdf(CC + CN * off + dr * r_[:, None])
        r_ = r_ - np.clip(d, -.002, .01) * .7
    return r_


def csm(a, n=4):
    for _ in range(n):
        a = (np.roll(a, 1) + 2 * a + np.roll(a, -1)) / 4
    return a


rs = {o: csm(shell_r(o)) for o in (-.009, 0., .009)}
prof = [(-.0078, -.0040, 'collar2'), (-.0082, .0022, 'collar2'), (-.0070, .0040, 'collar'), (-.0035, .0047, 'collar'), (.0035, .0047, 'collar'), (.0070, .0040, 'collar'), (.0082, .0022, 'collar2'), (.0078, -.0040, 'collar2')]
vv, uu = [], []
for off, h_, sw in prof:
    a = off / .009
    r_ = rs[0.] * (1 - abs(a)) + (rs[.009] if a > 0 else rs[-.009]) * abs(a)
    r_ = .5 * r_ + .5 * rs[0.]
    vv.append(CC + CN * off + dr * (r_ + h_ + (.0012 if h_ > 0 else 0))[:, None])
    uu.append(pal_uv(sw, nS))
vv, uu = np.concatenate(vv), np.concatenate(uu)
ff = grid(len(prof), nS, cv=True)
q = ff[nS * 3]
if np.cross(vv[q[1]] - vv[q[0]], vv[q[2]] - vv[q[0]]) @ (vv[q[0]] - CC) < 0:
    ff = [x[::-1] for x in ff]
cw = Wb[np.argmin(((vv[:, None] - V[None, :nV]) ** 2).sum(-1), 1)]
W2 = cw.reshape(len(prof), nS, -1).mean(0)                    # 띠 폭 방향으로 같은 가중치
for _ in range(6):
    W2 = (np.roll(W2, 1, 0) + 2 * W2 + np.roll(W2, -1, 0)) / 4
cw = np.tile(W2, (len(prof), 1))
det.add(vv, ff, uu, {b: cw[:, i] for i, b in enumerate(BONES) if cw[:, i].max() > .001})
# 방울
i0 = int(np.argmin((dr @ [0, 0, 1])))
bp_ = CC + dr[i0] * (rs[0.][i0] + .0045)
BC = bp_ + np.array([0, -.0085, -.0125])
rig.move_bone('bell', bp_)
R_ = .0135
pr = [(-90, 1), (-70, 1), (-50, 1), (-30, 1), (-12, 1), (-7, 1), (-6, 1.09), (0, 1.12), (6, 1.09), (7, 1), (12, 1), (30, 1), (50, 1), (70, 1), (90, 1)]
v = []
for a, k in pr:
    a = rad(a)
    t_ = np.linspace(0, 2 * pi, 26, endpoint=False)
    v.append(np.column_stack([np.cos(a) * k * np.cos(t_), np.cos(a) * k * np.sin(t_), np.full(26, math.sin(a))]) * R_ + BC)
v = np.concatenate(v)
bell.add(v, [q[::-1] for q in grid(len(pr), 26, cv=True)], np.zeros((len(v), 2)), 'bell')
n0 = len(bell.f)
t_ = np.linspace(0, 2 * pi, 15)[:-1]
ring = np.column_stack([t_ * 0, np.cos(t_) * .0052, np.sin(t_) * .0058]) + BC + [0, .002, R_ + .0032]
k = np.linspace(0, 2 * pi, 6, endpoint=False)
v = np.concatenate([np.column_stack([np.cos(k) * .0013, np.sin(k) * .0013 * math.cos(t), np.sin(k) * .0013 * math.sin(t)]) + p for t, p in zip(t_, ring)])
bell.add(v, grid(14, 6, True, True), np.zeros((len(v), 2)), 'bell')
det.add(np.column_stack([np.array([-.0016, .0016, .0016, -.0016]) * 1., [-1.02 * R_] * 4, [-.0100, -.0100, -.0045, -.0045]]) * [1, .80, 1] + BC, [(0, 1, 2, 3)], pal_uv('nostril', 4), 'bell')
log('부품', det.n, eyes.n, bell.n)

# ================================================================ 5. 재질과 오브젝트
fur_m = material('cat_fur', (1, 1, 1, 1), .78)
use_base_tex(fur_m, image_from(img, 'cat_color'))


def eye_tex(n=256):
    S = 3
    m = n * S
    yy, xx = np.mgrid[0:m, 0:m] / m - .5 + .5 / m
    r = np.hypot(xx, yy)
    th = np.arctan2(yy, xx)
    q = np.stack([np.cos(th) * 9, np.sin(th) * 9, r * 5], -1)
    fib = vnoise(q * 1.6, 1) * .6 + vnoise(q * 3.4, 2) * .4
    k = np.clip(r / .47, 0, 1)
    A_, B_, D_ = np.array([.98, .80, .30]), np.array([.93, .55, .12]), np.array([.42, .19, .05])
    c = A_ * (1 - ss(.15, .65, k))[..., None] + B_ * ss(.15, .65, k)[..., None]
    c = c * (1 - ss(.74, .97, k)[..., None]) + D_ * ss(.74, .97, k)[..., None]
    c *= (.84 + .30 * fib)[..., None]
    c *= (1.0 + .22 * ss(-.1, .32, yy) - .10 * ss(.0, -.3, yy))[..., None]         # 아래쪽이 환하다
    pw, ph_ = .080, .235
    d = np.hypot(xx / pw, yy / ph_) ** 1.0
    pu = 1 - ss(.92, 1.06, d)
    c = c * (1 - pu[..., None]) + np.array([.035, .022, .02]) * pu[..., None]
    for x0, y0, r0, a in ((-.105, -.045, .046, 1.), (.095, .150, .026, .45)):       # 그려 넣은 반짝임
        g_ = (1 - ss(r0 * .75, r0 * 1.1, np.hypot(xx - x0, yy - y0))) * a
        c = c * (1 - g_[..., None]) + g_[..., None]
    c = np.clip(c, 0, 1).reshape(n, S, n, S, 3).mean((1, 3))
    return c


eye_m = material('cat_eye', (1, 1, 1, 1), .06)
use_base_tex(eye_m, image_from(eye_tex(), 'cat_eye_tex'))
pal = np.zeros((32, 64, 3))
for i, k in enumerate(PAL):
    c = [int(PALC[k][j:j + 2], 16) / 255 for j in (1, 3, 5)]
    pal[(i // 4) * 16:(i // 4 + 1) * 16, (i % 4) * 16:(i % 4 + 1) * 16] = c
det_m = material('cat_detail', (1, 1, 1, 1), .42)
use_base_tex(det_m, image_from(pal, 'cat_palette'))
bell_m = material('cat_bell', srgb('#f2bb45'), .22, 1.)

arm_o = rig.make_armature('cat_rig')


def face_patches():
    """털 껍질용 저폴리(catlod.mjs)가 눈·주둥이의 굴곡을 뭉개지 않게 한다. 얼굴 삼각형을 작은 조각으로 나눠
    안 쓰는 색 채널 G에 번호를 적으면 조각이 만나는 꼭짓점이 갈라지고, 단순화기는 그런 꼭짓점을 지우지 않는다"""
    c = VP[T].mean(1).astype(float)
    ed = np.minimum(np.linalg.norm(c - cs.EYE_P, axis=1), np.linalg.norm(c - cs.EYE_P * [-1, 1, 1], axis=1))
    mu = np.linalg.norm(c - [0, -.297, .255], axis=1)
    lid = np.arange(len(T)) >= nT
    c = V[T].mean(1).astype(float)
    out, k = np.zeros(len(T), int), 1
    for m, gap in ((~lid & (ed < .0215), .0075), (~lid & (ed >= .0215) & (mu < .043), .0105), (lid & (L < 42), .0085)):
        ix = np.nonzero(m)[0]
        d = np.full(len(ix), 9.)
        near = np.zeros(len(ix), int)
        j = 0
        while d.max() > gap:                                  # 가장 먼 곳에 씨앗을 하나씩
            q = np.linalg.norm(c[ix] - c[ix[j]], axis=1)
            near = np.where(q < d, k, near)
            d = np.minimum(d, q)
            k += 1
            j = int(d.argmax())
        out[ix] = near
    log('얼굴 조각', k - 1)
    return 1 - (out % 250) / 255


def skinned(name, v, f, uv, W, mat, normals=None, vcol=None, sharp=None, patch=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.asarray(v, float).tolist(), [], [list(map(int, q)) for q in f])
    lay = me.uv_layers.new(name='UVMap')
    li = np.empty(len(me.loops), int)
    me.loops.foreach_get('vertex_index', li)
    lay.data.foreach_set('uv', np.asarray(uv if len(uv) == len(li) and uv is not None and uv.ndim == 2 and len(uv) != len(v) else uv[li], np.float32).ravel())
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    if vcol is not None:
        a = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
        o1 = np.ones(len(li))
        a.data.foreach_set('color', np.column_stack([np.asarray(vcol)[li], o1 if patch is None else np.repeat(patch, 3), o1, o1]).astype(np.float32).ravel())
        me.color_attributes.active_color = a
        me.color_attributes.render_color_index = 0
    me.materials.append(mat)
    me.update()
    if normals is not None:
        me.normals_split_custom_set_from_vertices(np.asarray(normals, float).tolist())
    elif sharp:
        me.set_sharp_from_angle(angle=rad(sharp))
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    for i, b in enumerate(BONES):
        nz = np.nonzero(W[:, i] > 0)[0]
        if not len(nz):
            continue
        g = o.vertex_groups.new(name=b)
        q = np.round(W[nz, i] * 1000).astype(int)
        for k in np.unique(q):
            g.add(nz[q == k].tolist(), k / 1000, 'REPLACE')
    o.parent = arm_o
    md = o.modifiers.new('arm', 'ARMATURE')
    md.object = arm_o
    return o


def bag_obj(name, b, mat, sharp=40):
    v = np.concatenate(b.v)
    W = np.zeros((len(v), len(BONES)))
    for s, n, w in b.w:
        for k, a in w.items():
            W[s:s + n, BONES.index(k)] = a
    return skinned(name, v, b.f, np.concatenate(b.uv), W / W.sum(1, keepdims=True), mat, sharp=sharp)


body_o = skinned('cat_body', V, T, UV.reshape(-1, 2), Wb, fur_m, normals=N, vcol=furlen, patch=face_patches())
eyes_o = bag_obj('cat_eyes', eyes, eye_m)
det_o = bag_obj('cat_details', det, det_m)
bell_o = bag_obj('cat_bell', bell, bell_m)
OBJS = [arm_o, body_o, eyes_o, det_o, bell_o]
tot = 0
for o in OBJS[1:]:
    o.data.calc_loop_triangles()
    print('  ', o.name, len(o.data.loop_triangles), 'tris')
    tot += len(o.data.loop_triangles)
print('합계', tot)
log('오브젝트')

# ================================================================ 6. 렌더와 내보내기
opt = lambda k: [a.split('=')[1] for a in ARG if a.startswith(k + '=')]
VIEWS = {'front': ((0, -1.45, .34), (0, 0, .2), 28), 'low34': ((-.80, -1.08, .16), (0, .03, .2), 28), 'side': ((1.45, .05, .3), (0, .06, .2), 30),
         'face': ((.16, -.98, .34), (0, -.2, .285), 17), 'eye': ((.10, -.98, .33), (.012, -.26, .285), 8.5), 'side90': ((-1.45, -.05, .27), (0, -.02, .23), 24), 'eyeR': ((-.35, -.92, .30), (-.03, -.26, .27), 8.5), 'top': ((0, .06, 1.75), (0, 0.06, 0), 26), 'back': ((.55, 1.40, .5), (0, .05, .2), 28)}
sm = 16 if DRAFT else 48

if '--shape' in ARG:
    studio((0, 0, .2), .55)
    ks = opt('--view') or list(VIEWS)
    for k in ks:
        c, t, f = VIEWS[k]
        shot(f'{PREV}/cat_{k}.png', c, t, f, (640, 480), sm)
    sheet([f'{PREV}/cat_{k}.png' for k in ks], f'{PREV}/cat_sheet.png', 3)
    log('그림')

if '--poses' in ARG:                                          # 클립에서 대표 장면만 빠르게
    studio((0, 0, .2), .6)
    todo = opt('--clip') or list(CLIPS)
    ps = []
    for nm in todo:
        fn_, dur, loop = CLIPS[nm]
        for u in [float(a) for a in (opt('--u') or ['0.5'])]:
            rig.apply(fn_(rig, u))
            for vw in opt('--view') or ['low34']:
                c, t, f = VIEWS[vw]
                if nm == 'reach':
                    c, t = (c[0] * 1.9, c[1] * 1.9, .55), (0, -.05, .48)
                p = f'{TMP}/pose_{nm}_{u}_{vw}.png'
                shot(p, c, t, f, (480, 360), 12)
                ps.append(p)
    sheet(ps, f'{PREV}/cat_poses.png', 4, [os.path.basename(p)[5:-4] for p in ps])
    log('자세')

if '--clips' in ARG:
    studio((0, 0, .2), .6)
    for nm in opt('--clip') or list(CLIPS):
        fn_, dur, loop = CLIPS[nm]
        ps, lb = [], []
        for i in range(6):
            u = i / 6 if loop else i / 5
            rig.apply(fn_(rig, u))
            c, t, f = (-1.15, -.92, .30), (0, .02, .22), 27
            if nm == 'reach':
                c, t, f = (-2.0, -.95, .55), (0, -.05, .48), 28
            p = f'{TMP}/clip_{nm}_{i}.png'
            shot(p, c, t, f, (400, 340) if nm != 'reach' else (400, 460), 10)
            ps.append(p)
            lb.append(f'{nm} {u * dur:.2f}s')
        sheet(ps, f'{PREV}/clip_{nm}.png', 3, lb)
        log(nm)

if '--final' in ARG:
    rig.write_actions(arm_o)
    raw = TMP + '/cat_raw.glb'
    export_glb(raw, OBJS, anim=True, vcol='Color')
    bpy.ops.wm.save_as_mainfile(filepath=TMP + '/cat.blend')
    pack(raw, (opt('--out') or [ASSETS + '/cat.glb'])[0], 'cat')
    log('내보냄')

if '--measure' in ARG:
    for nm, (fn_, dur, loop) in CLIPS.items():
        lo, hi = np.full(3, 9.), np.full(3, -9.)
        zs = []
        for i in range(13):
            Q = fn_(rig, i / 12).deform()
            lo, hi = np.minimum(lo, Q.min(0)), np.maximum(hi, Q.max(0))
            zs.append(round(float(Q[:, 2].min()), 3))
        print(f'{nm:9s} {dur:.2f}s  x {lo[0]:.3f}~{hi[0]:.3f}  y {lo[1]:.3f}~{hi[1]:.3f}  z {lo[2]:.3f}~{hi[2]:.3f}  최저', zs)

if '--gait' in ARG:                                           # 디딘 발바닥이 실제로 미끄러지는지 잰다
    from cat_anim import WALK, TROT, gait_speed
    for nm, g in (('walk', WALK), ('trot', TROT)):
        sp, n = gait_speed(g), 60
        Q = np.stack([CLIPS[nm][0](rig, i / n).deform() for i in range(n)])
        out = []
        for sd in 'LR':
            for bn in ('paw_', 'foot_'):
                sel = np.nonzero((Wb[:, BONES.index(bn + sd)] > .97) & (V[:, 2] < .003))[0]
                z_ = Q[:, sel, 2].mean(1)
                on = z_ < z_.min() + .0012
                vy = (np.roll(Q[:, sel, 1].mean(1), -1) - Q[:, sel, 1].mean(1)) * n / g['dur']
                k = on & np.roll(on, -1)
                out.append((bn + sd, round(float(vy[k].mean()), 3), round(float(np.abs(vy[k] - sp).max()), 3), int(on.sum())))
        print(nm, '미끄럼 없는 속도', round(sp, 3), 'm/s', out)
