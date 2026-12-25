"""사장님 뼈대와 동작. 모든 뼈의 기본 방향은 고양이 좌표축과 같다(앞 -Y, 위 +Z).
자세는 여기서 직접 계산(순운동학+두 마디 IK)하고 블렌더에는 결과만 키로 적는다."""
import bpy, math
import numpy as np
from mathutils import Matrix, Quaternion
import cat_shape as cs

FPS = 30
rad = math.radians
pi = math.pi
_T, _A, _G, _E = cs.TAIL, cs.ARM, cs.LEG, cs.EYE


def _s(v, s):
    return [float(v[0]) * s, float(v[1]), float(v[2])]


BONE = {
    'root': (None, [0, 0, 0]),
    'hips': ('root', [0, .100, .180]),
    'spine': ('hips', [0, .030, .190]),
    'belly': ('spine', [0, .020, .095]),
    'chest': ('spine', [0, -.045, .200]),
    'neck': ('chest', [0, -.125, .235]),
    'head': ('neck', [0, -.165, .262]),
    'bell': ('neck', [0, -.21, .19]),
}
for i in range(5):
    BONE[f'tail{i + 1}'] = ('hips' if i == 0 else f'tail{i}', _s(_T[i], 1))
for s, sx in (('L', 1), ('R', -1)):
    BONE['ear_' + s] = ('head', [.060 * sx, -.192, .350])
    BONE['eye_' + s] = ('head', _s(_E, sx))
    BONE['lidU_' + s] = ('head', _s(_E, sx))
    BONE['lidD_' + s] = ('head', _s(_E, sx))
    BONE['rim_' + s] = ('head', _s(_E, sx))      # 눈선 고리: 감으면 줄어들어 살 속으로 숨는다
    BONE['lash_' + s] = ('head', _s(_E, sx))     # 감은 눈의 가는 선: 감을 때만 커져서 겉으로 나온다
    BONE['mouth_' + s] = ('head', [.012 * sx, -.290, .247])
    BONE['arm_' + s] = ('chest', _s(_A[0], sx))
    BONE['fore_' + s] = ('arm_' + s, _s(_A[1], sx))
    BONE['paw_' + s] = ('fore_' + s, _s(_A[2], sx))
    BONE['thigh_' + s] = ('hips', _s(_G[0], sx))
    BONE['shin_' + s] = ('thigh_' + s, _s(_G[1], sx))
    BONE['foot_' + s] = ('shin_' + s, _s(_G[2], sx))
BONES = list(BONE)
SGN = {'L': 1, 'R': -1}
LID_TILT = 5.
LID_REST, LIDD_REST = 18., -36.                  # 묶는 자세의 눈꺼풀
EYE_IN, LASH_OUT = .885, 1.10            # 감으면 눈알·눈꺼풀·눈선이 얼굴 살 밑으로 들어가고 눈썹 선만 나온다


def lid_z(deg):
    """눈꺼풀 자세값(옛 각도 단위) → 눈 중심에서 잰 가장자리 높이(m)"""
    return .0225 * math.sin(rad(deg)) - .0036


def lid_ang(z):
    return math.degrees(math.asin(np.clip(z / cs.EYE_R, -.95, .95)))


def closed(up):
    """윗눈꺼풀 자세값 → 감긴 정도 0..1"""
    return min(1., max(0., (5. - up) / 19.))


def E(rx=0, ry=0, rz=0):
    """도 단위. X(끄덕) → Y(기울임) → Z(돌림)"""
    a, b, c = rad(rx), rad(ry), rad(rz)
    X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return Z @ Y @ X


def minrot(a, b):
    a, b = a / (np.linalg.norm(a) + 1e-12), b / (np.linalg.norm(b) + 1e-12)
    v, c = np.cross(a, b), float(a @ b)
    if c < -.9999:
        k = np.cross(a, [1, 0, 0])
        if np.linalg.norm(k) < 1e-3:
            k = np.cross(a, [0, 1, 0])
        k /= np.linalg.norm(k)
        return 2 * np.outer(k, k) - np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)


def slerp(A, B, t):
    q = Matrix(A.tolist()).to_quaternion().slerp(Matrix(B.tolist()).to_quaternion(), t)
    return np.array(q.to_matrix())


def mix(a, b, t):
    return np.asarray(a, float) * (1 - t) + np.asarray(b, float) * t


def K(u, keys):
    """키 사이를 멈춤 없이 부드럽게(단조 3차)"""
    x = np.array([k[0] for k in keys], float)
    y = np.array([np.atleast_1d(np.asarray(k[1], float)) for k in keys])
    if u <= x[0]:
        r = y[0]
    elif u >= x[-1]:
        r = y[-1]
    else:
        i = int(np.searchsorted(x, u, 'right') - 1)
        d = np.diff(y, axis=0) / np.diff(x)[:, None]
        m = np.zeros_like(y)
        for j in range(1, len(x) - 1):
            a, b = d[j - 1], d[j]
            m[j] = np.where(a * b > 0, 2 * a * b / np.where(np.abs(a + b) < 1e-12, 1, a + b), 0)
        h = x[i + 1] - x[i]
        t = (u - x[i]) / h
        r = (2 * t ** 3 - 3 * t ** 2 + 1) * y[i] + (t ** 3 - 2 * t ** 2 + t) * h * m[i] + (-2 * t ** 3 + 3 * t ** 2) * y[i + 1] + (t ** 3 - t ** 2) * h * m[i + 1]
    return float(r[0]) if len(r) == 1 else r


def S(u, n=1, ph=0.):
    return math.sin(2 * pi * (n * u + ph))


def bump(u, c, w):
    d = abs(u - c) / w
    return 0. if d >= 1 else (1 - d * d) ** 2


def dirv(az, el):
    """꼬리 방향: az 0=뒤, 90=+X, 180=앞"""
    a, e = rad(az), rad(el)
    return np.array([math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)])


class Pose:
    def __init__(s, rig):
        s.rig = rig
        s.L = {b: [np.zeros(3), np.eye(3), np.ones(3)] for b in BONES}

    def set(s, b, r=None, t=None, k=None):
        if r is not None:
            s.L[b][1] = E(*r) if not isinstance(r, np.ndarray) else r
        if t is not None:
            s.L[b][0] = np.asarray(t, float)
        if k is not None:
            s.L[b][2] = np.broadcast_to(np.asarray(k, float), (3,)).copy()
        return s

    def world(s, b):
        if b is None:
            return np.eye(4)
        t, R, k = s.L[b]
        h = s.rig.pos[b]
        M = np.eye(4)
        M[:3, :3] = R * k
        M[:3, 3] = h + t - M[:3, :3] @ h
        return s.world(BONE[b][0]) @ M

    def rotw(s, b):
        if b is None:
            return np.eye(3)
        return s.rotw(BONE[b][0]) @ s.L[b][1]

    def orient(s, b, Rw):
        s.L[b][1] = s.rotw(BONE[b][0]).T @ Rw
        return s

    def body(s, hips=(0, 0, 0), chest=None, head=(0, 0, 0), t=(0, 0, 0), neck=.5, sp=.5):
        chest = hips if chest is None else chest
        H, C, D = E(*hips), E(*chest), E(*head)
        s.set('hips', t=t)
        s.orient('hips', H).orient('spine', slerp(H, C, sp)).orient('chest', C)
        s.orient('neck', slerp(C, D, neck)).orient('head', D)
        return s

    def limb(s, kind, sd, target, foot=(0, 0, 0), pole=None, maxk=9.):
        """kind arm/leg. target = 손목·발목의 월드 위치(바닥에 디디면 z=.048/.050)"""
        n = ('arm_', 'fore_', 'paw_') if kind == 'arm' else ('thigh_', 'shin_', 'foot_')
        n = [x + sd for x in n]
        a, b, c = [s.rig.pos[x] for x in n]
        par = BONE[n[0]][0]
        M = s.world(par)
        Rp = s.rotw(par)
        t = np.linalg.solve(M, np.append(np.asarray(target, float), 1))[:3]
        a = a + s.L[n[0]][0]
        l1, l2 = np.linalg.norm(b - s.rig.pos[n[0]]), np.linalg.norm(c - b)
        d = np.linalg.norm(t - a)
        k = max(1., d / (.985 * (l1 + l2)))
        l1, l2 = l1 * k, l2 * k
        nn = (t - a) / d
        x = np.clip((l1 * l1 - l2 * l2 + d * d) / (2 * d), -l1, l1)
        h = math.sqrt(max(l1 * l1 - x * x, 0))
        p = np.asarray(pole, float) if pole is not None else (np.array([0, 1., 0]) if kind == 'arm' else np.array([SGN[sd] * .5, -1., 0]))
        p = Rp.T @ p
        p = p - nn * (p @ nn)
        p /= np.linalg.norm(p) + 1e-9
        e = a + nn * x + p * h
        r0 = b - s.rig.pos[n[0]]
        R1 = minrot(r0, e - a)
        R2 = minrot(R1 @ (c - b), t - e) @ R1
        s.L[n[0]][1] = R1
        s.L[n[1]][1] = R1.T @ R2
        s.L[n[1]][0] = R1.T @ (e - a) - r0
        s.L[n[2]][0] = R2.T @ (t - e) - (c - b)
        Rw = E(*foot) if not isinstance(foot, np.ndarray) else foot
        s.L[n[2]][1] = R2.T @ Rp.T @ Rw
        return s

    def tail(s, dirs, puff=1.):
        d0 = (_T[-1] - _T[0]).astype(float)
        R = s.rotw('hips')
        for i, d in enumerate(dirs):
            R = minrot(R @ d0, dirv(*d)) @ R
            s.orient(f'tail{i + 1}', R)
        if puff != 1:
            s.L['tail1'][2] = np.full(3, puff)
        return s

    def lids(s, up=18., lo=-36., gaze=(0, 0), wink=None):
        """up/lo: 눈꺼풀 가장자리 높이. 묶는 자세 18/-36, 감으면 up=-14, 활짝 58/-48.
        감을 때는 윗눈꺼풀이 눈을 다 덮은 뒤 눈 전체가 얼굴 살 밑으로 가라앉아, 털 난 얼굴 면 위에 속눈썹 선만 남는다"""
        for sd, sx in SGN.items():
            u, l = (up, lo) if wink is None or wink != sd else (-14, -13)
            t = closed(u)
            zu = lid_z(max(u, 5.)) * (1 - t) - 1.42 * cs.EYE_A * t
            zl = (lid_z(l) - .0045 * np.clip((-24 - l) / 12, 0, 1.5)) * (1 - t) - 1.5 * cs.EYE_A * t
            _, M = cs.eye_frame(sx)
            R = M @ E(0, -LID_TILT * sx, 0)
            k = np.clip((t - .62) / .30, 0, 1)
            k = k * k * (3 - 2 * k)
            q = 1 + (EYE_IN - 1) * k
            s.set('lidU_' + sd, R @ E(lid_ang(lid_z(LID_REST)) - lid_ang(zu)) @ R.T, k=q)
            s.set('lidD_' + sd, R @ E(lid_ang(lid_z(LIDD_REST)) - lid_ang(zl)) @ R.T, k=q)
            s.set('eye_' + sd, (gaze[1] * .55, 0, gaze[0] * .55), k=q)
            s.set('rim_' + sd, k=q)
            s.set('lash_' + sd, k=1 + (LASH_OUT - 1) * k)
        return s

    def smile(s, a):
        """a>0 능글, a<0 시무룩"""
        for sd, sx in SGN.items():
            s.set('mouth_' + sd, (0, -16 * a * sx, 0), (0.0015 * a * sx, 0, .0030 * a))
        return s

    def ears(s, back=0., L=(0, 0, 0), R=(0, 0, 0)):
        for sd, sx, o in (('L', 1, L), ('R', -1, R)):
            s.set('ear_' + sd, (-34 * back + o[0], (34 * back + o[1]) * sx, (-30 * back + o[2]) * sx))
        return s

    def deform(s, sel=None):
        V, W = s.rig.V, s.rig.W
        if sel is not None:
            V, W = V[sel], W[sel]
        out = np.zeros_like(V)
        for i, b in enumerate(BONES):
            w = W[:, i]
            if w.max() <= 0:
                continue
            M = s.world(b)
            out += w[:, None] * (V @ M[:3, :3].T + M[:3, 3])
        return out

    def ground(s, z=0., what='body', it=1):
        """골반 높이를 옮겨 몸(또는 전체)의 가장 낮은 곳을 z에 맞춘다"""
        for _ in range(it):
            lo = np.sort(s.deform(s.rig.sel[what])[:, 2])[:6].mean()
            s.L['hips'][0] = s.L['hips'][0] + np.array([0, 0, z - lo])
        return s


class Rig:
    def __init__(s):
        s.pos = {b: np.array(p, float) for b, (_, p) in BONE.items()}
        s.arm = None

    def move_bone(s, b, p):
        s.pos[b] = np.asarray(p, float)

    def bind(s, V, W):
        s.V, s.W = V.astype(float), W
        ix = {b: i for i, b in enumerate(BONES)}
        core = sum(W[:, ix[b]] for b in ('hips', 'spine', 'belly', 'chest', 'neck'))
        limb = sum(W[:, ix[a + b]] for a in ('arm_', 'fore_', 'paw_', 'thigh_', 'shin_', 'foot_') for b in 'LR')
        s.sel = {'body': np.nonzero(core > .85)[0], 'all': np.arange(len(V)), 'feet': np.nonzero(limb > .8)[0]}

    def make_armature(s, name):
        a = bpy.data.armatures.new(name)
        o = bpy.data.objects.new(name, a)
        bpy.context.scene.collection.objects.link(o)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT')
        for b, (p, _) in BONE.items():
            e = a.edit_bones.new(b)
            e.head = s.pos[b]
            e.tail = s.pos[b] + [0, .03, 0]
            e.roll = 0
            if p:
                e.parent = a.edit_bones[p]
        bpy.ops.object.mode_set(mode='OBJECT')
        for b in o.pose.bones:
            b.rotation_mode = 'QUATERNION'
            m = np.array(b.bone.matrix_local)[:3, :3]
            assert np.allclose(m, np.eye(3), atol=1e-5), (b.name, m)
        s.arm = o
        return o

    def apply(s, pose):
        for b in BONES:
            t, R, k = pose.L[b]
            pb = s.arm.pose.bones[b]
            pb.location = t
            pb.rotation_quaternion = Matrix(R.tolist()).to_quaternion()
            pb.scale = k
        bpy.context.view_layer.update()

    def write_actions(s, arm):
        ad = arm.animation_data_create()
        for name, (fn, dur, loop) in CLIPS.items():
            n = int(round(dur * FPS))
            act = bpy.data.actions.new(name)
            act.use_fake_user = True
            slot = act.slots.new(id_type='OBJECT', name=arm.name)
            strip = act.layers.new('L').strips.new(type='KEYFRAME')
            bag = strip.channelbag(slot, ensure=True)
            data = {b: np.zeros((n + 1, 10)) for b in BONES}
            prev = {}
            for f in range(n + 1):
                u = f / n
                P = fn(s, 0. if (loop and f == n) else u)
                for b in BONES:
                    t, R, k = P.L[b]
                    q = Matrix(R.tolist()).to_quaternion()
                    q = np.array(q)
                    if b in prev and q @ prev[b] < 0:
                        q = -q
                    prev[b] = q
                    data[b][f] = np.concatenate([t, q, k])
            fr = np.arange(n + 1, dtype=np.float32)
            for b in BONES:
                for path, idx, c0 in (('location', 3, 0), ('rotation_quaternion', 4, 3), ('scale', 3, 7)):
                    for i in range(idx):
                        fc = bag.fcurves.new(f'pose.bones["{b}"].{path}', index=i, group_name=b)
                        fc.keyframe_points.add(n + 1)
                        co = np.column_stack([fr, data[b][:, c0 + i]]).astype(np.float32)
                        fc.keyframe_points.foreach_set('co', co.ravel())
                        for kp in fc.keyframe_points:
                            kp.interpolation = 'LINEAR'
                        fc.update()
            ad.action = act
            ad.action_slot = slot
        ad.action = None
        s.apply(Pose(s))


# ================================================================ 동작
SINK = -.016             # 눌러앉은 살: 바닥(로봇 뚜껑) 아래로 살짝 내려가 납작하게 닿는다


def blink(u, *cs_):
    return max([bump(u, c, w) for c, w in cs_] + [0])


def lid_mix(p, k, up=18., lo=-36., gaze=(0, 0)):
    """k=1 이면 감음"""
    return p.lids(up + (-14 - up) * k, lo, gaze)


def sit_core(rig, br=0., hx=0., hy=0., hr=0., lean=0.):
    p = Pose(rig)
    p.set('neck', t=(0, .012, -.032))
    p.body((-41, lean, 0), (-28 - 1.2 * br, lean * .3, 0), (3 + hx, hr, hy), (0, -.035, 0), neck=.45)
    p.set('belly', k=(1.24 + .02 * br, 1.18 + .02 * br, 1.24 + .02 * br), t=(0, -.014, -.020))
    p.ground(SINK)
    for sd, sx in SGN.items():
        p.limb('arm', sd, (.050 * sx, -.128, .048), (0, 0, 6 * sx))
        p.limb('leg', sd, (.128 * sx, .000, .050), (0, 0, 22 * sx))
    return p


def c_sit(rig, u):
    br = S(u, 3)
    # 6초: 앞 → 왼쪽 흘깃 → 앞 → 느린 깜빡임 → 오른쪽
    yaw = K(u, [(0, 0), (.12, 0), (.20, 24), (.36, 26), (.46, 0), (.66, -2), (.74, -20), (.88, -21), (1, 0)])
    nod = K(u, [(0, 0), (.16, 2), (.22, -3), (.36, -3), (.50, 3), (.58, 1), (.80, -2), (1, 0)])
    p = sit_core(rig, br, nod, yaw, yaw * .10 + .8 * S(u, 1), .8 * S(u, 1, .2))
    sw = S(u, 2)
    p.tail([(30 + 5 * sw, -42), (62 + 8 * sw, -14), (98 + 10 * S(u, 2, -.06), 1), (128 + 14 * S(u, 2, -.12), 3), (146 + 20 * S(u, 2, -.18), 9 + 9 * S(u, 2, -.2))])
    lid_mix(p, blink(u, (.545, .055), (.17, .018), (.70, .018)), 17, -34, (yaw * .22, 0))
    p.ears(0, (4 * bump(u, .30, .03) * 3, 0, -14 * bump(u, .20, .05)), (0, 0, -16 * bump(u, .74, .05)))
    p.smile(-.25)
    p.set('bell', (3 * S(u, 3), 0, yaw * .1))
    return p


def loaf_core(rig, br=0., pitch=0., chest=2., head=(9, 0, 0), sink=SINK, roll=0., neckt=(0, .012, -.040)):
    p = Pose(rig)
    p.set('neck', t=neckt)
    p.body((pitch, roll, 0), (chest, roll * .6, 0), head, (0, -.012, 0), neck=.5)
    p.set('belly', k=(1.05 + .022 * br, 1.03 + .015 * br, 1.0), t=(0, 0, .002 * br))
    p.set('chest', k=(1 + .010 * br, 1, 1 + .012 * br))
    p.ground(sink)
    return p


def c_loaf(rig, u):
    br = S(u, 1, -.25)
    p = loaf_core(rig, br, 1.5, 4 - .8 * br, (13 - 1.6 * br, 3, 5), neckt=(0, .012, -.046 + .002 * br))
    for sd, sx in SGN.items():
        p.limb('arm', sd, (.047 * sx, -.112, .040), (0, 0, -28 * sx))
        p.limb('leg', sd, (.120 * sx, .088, .046), (0, 0, 10 * sx))
    p.tail([(40, -66), (84, -44), (124, -10), (152, 0), (170, 3 + 2 * br)])
    lid_mix(p, 1.)
    fl = bump(u, .62, .025) + .8 * bump(u, .68, .022)
    p.ears(0, (6 * fl, 10 * fl, -26 * fl), (0, 0, 0))
    p.smile(.75)
    return p


def c_ride(rig, u):
    w1, w2 = S(u, 2), S(u, 3, .15)
    br = S(u, 1)
    p = loaf_core(rig, br, -7 + 1.0 * w2, -10 + 1.4 * w2, (-7 - 1.8 * S(u, 2, -.12), 2.2 * S(u, 2, -.10), 5 * S(u, 1, .1)), roll=2.0 * w1, neckt=(0, .000, -.004))
    for sd, sx in SGN.items():
        p.limb('arm', sd, (.044 * sx, -.106, .033), (0, 0, -8 * sx))
        p.limb('leg', sd, (.118 * sx, .060, .035), (0, 0, 16 * sx))
    a = 14 * S(u, 1, -.1)
    p.tail([(a * .2, 52), (a * .5, 74), (a + 180 * 0, 84), (a * 1.4 + 6 * w1, 78), (a * 2.2 + 10 * S(u, 2, -.15), 52)])
    lid_mix(p, blink(u, (.70, .035)), 9, -24, (0, 3))
    p.ears(.10 + .04 * w2)
    p.smile(1.)
    p.set('bell', (8 * S(u, 2, -.15), 10 * S(u, 2, -.1), 0))
    return p


def foot_cycle(ph, A, duty, lift, curl=26):
    """ph 0..1 → (y 이동, 들기, 발목 젖힘). 디딜 때는 일정한 속도로 뒤(+Y)로 밀리고,
    떼고 딛는 순간에도 속도가 이어져서 바닥에서 미끄러지지 않는다"""
    ph %= 1
    if ph < duty:
        return -A + 2 * A * ph / duty, 0., 0.
    t = (ph - duty) / (1 - duty)
    m = 2 * A / duty * (1 - duty) * .8
    h = 2 * t ** 3 - 3 * t ** 2 + 1
    y = h * A + (t ** 3 - 2 * t ** 2 + t) * m + (1 - h) * -A + (t ** 3 - t ** 2) * m
    z = lift * math.sin(pi * t ** .85) ** 1.15
    r = curl * math.sin(pi * min(1, t * 1.25)) ** 1.0 - .45 * curl * math.sin(pi * max(0, (t - .6) / .4))
    return y, z, r


WALK = dict(A=.062, duty=.62, lift=.034, dur=24 / 30)
TROT = dict(A=.074, duty=.46, lift=.052, dur=.55)


def gait_speed(g):
    """발이 미끄러지지 않는 앞으로 가는 빠르기 m/s"""
    return 2 * g['A'] / (g['duty'] * g['dur'])


def c_walk(rig, u):
    """어슬렁. 왼뒤 → 왼앞 → 오른뒤 → 오른앞 네 박자"""
    p = Pose(rig)
    A, du, lf = WALK['A'], WALK['duty'], WALK['lift']
    sw = S(u, 1, .02)
    bob = S(u, 2, .10)
    sh = S(u, 1, -.10)                               # 어깨: 디딘 쪽이 솟는다
    p.body((1.4 * S(u, 2), 5.5 * sw, 5.0 * S(u, 1, .25)), (-1.2 * S(u, 2, .2), -4.6 * sh, -5.0 * S(u, 1, .25)),
           (4 + 1.6 * S(u, 2, .3), 1.0 * sw, .8 * S(u, 1, .3)), (.011 * sw, 0, -.005 + .005 * bob), neck=.5)
    p.set('belly', (0, 8 * S(u, 1, -.12), 0), (.019 * S(u, 1, -.12), 0, -.004 + .007 * S(u, 2, -.05)))
    for k, sd, off in (('leg', 'L', 0.), ('arm', 'L', .75), ('leg', 'R', .5), ('arm', 'R', .25)):
        sx = SGN[sd]
        y, z, r = foot_cycle(u + off, A, du, lf)
        if k == 'arm':
            p.limb(k, sd, (.066 * sx, -.098 + y, .048 + z), (r, 0, 0))
        else:
            p.limb(k, sd, (.096 * sx, .118 + y, .050 + z), (r, 0, 5 * sx))
    a = 16 * S(u, 1, -.05)
    p.tail([(a * .3, 48), (a * .6, 66), (a, 76), (a * 1.6, 72), (a * 2.4, 40 + 8 * S(u, 2))])
    lid_mix(p, 0, 19, -36)
    p.ears(.04 * (1 + S(u, 2)))
    p.smile(-.2)
    p.set('bell', (9 * S(u, 2, -.1), 8 * sw, 0))
    return p


def c_trot(rig, u):
    """눈 위를 급히 걷는 총총걸음. 대각선 두 발씩 두 박자, 발을 높이 들고 배가 출렁인다"""
    p = Pose(rig)
    A, du, lf = TROT['A'], TROT['duty'], TROT['lift']
    bo = -math.cos(4 * pi * (u - du / 2))            # 디딘 한가운데서 가장 낮다
    ro = S(u, 1, .02)
    p.body((3 + 1.6 * S(u, 2, .10), 3.0 * ro, 4.0 * S(u, 1, .25)), (-1 - 1.8 * S(u, 2, .05), -2.6 * ro, -4.0 * S(u, 1, .25)),
           (1 + 1.8 * S(u, 2, .30), .8 * ro, 0), (.005 * ro, 0, .002 + .009 * bo), neck=.45)
    lag = -math.cos(4 * pi * (u - du / 2 - .07))
    p.set('belly', (0, 6 * S(u, 1, -.15), 0), (.012 * S(u, 1, -.15), 0, -.002 + .013 * (lag - bo)), (1, 1, 1 + .03 * bo))
    for k, sd, off in (('leg', 'L', 0.), ('arm', 'R', .02), ('leg', 'R', .5), ('arm', 'L', .52)):
        sx = SGN[sd]
        y, z, r = foot_cycle(u + off, A, du, lf, 34)
        if k == 'arm':
            p.limb(k, sd, (.066 * sx, -.106 + y, .048 + z), (r, 0, 0))
        else:
            p.limb(k, sd, (.094 * sx, .116 + y, .050 + z * .85), (r, 0, 4 * sx))
    b2 = S(u, 2, -.18)
    a = 8 * S(u, 1, -.1)
    p.tail([(a * .3, 56 + 2 * b2), (a * .6, 72 + 4 * b2), (a, 80 + 6 * b2), (a * 1.6, 74 + 9 * b2), (a * 2.4, 48 + 14 * S(u, 2, -.26))])
    p.lids(27, -38)
    p.ears(.05 + .06 * S(u, 2, -.05))
    p.smile(-.3)
    p.set('bell', (20 * S(u, 2, -.12), 6 * ro, 0))
    return p


def c_run(rig, u):
    p = Pose(rig)
    ext = S(u, 1, 0.)                               # +1 뻗음, -1 모음
    air = max(0, S(u, 2, -.12))
    p.body((9 * S(u, 1, .20), 2 * S(u, 1), 0), (-9 * S(u, 1, .12), -2 * S(u, 1), 0), (3 + 3 * S(u, 1, .3), 0, 0), (0, .006 * ext, .012 + .016 * air), neck=.55)
    p.set('chest', t=(0, -.012 * ext, 0))
    p.set('belly', (7 * S(u, 1, -.2), 0, 0), (0, .010 * S(u, 1, -.15), -.010 * S(u, 1, .05)), (1, 1 + .04 * ext, 1 - .03 * ext))
    A = .085
    for k, sd, off in (('arm', 'L', .02), ('arm', 'R', .14), ('leg', 'L', .50), ('leg', 'R', .60)):
        sx = SGN[sd]
        y, z, r = foot_cycle(u + off, A, .42, .050)
        if k == 'arm':
            p.limb(k, sd, (.066 * sx, -.100 + y * 1.05, .050 + z), (r * 1.4, 0, 0))
        else:
            p.limb(k, sd, (.092 * sx, .112 + y, .052 + z), (r * 1.4, 0, 3 * sx))
    p.tail([(4 * S(u), 30 + 10 * S(u, 1, .2)), (8 * S(u, 1, -.1), 36 + 12 * S(u, 1, .1)), (12 * S(u, 1, -.2), 40 + 14 * S(u)), (14 * S(u, 1, -.3), 36 + 16 * S(u, 1, -.1)), (16 * S(u, 1, -.4), 22 + 18 * S(u, 1, -.2))])
    p.lids(30, -42)
    p.ears(.45 + .10 * S(u, 1, .2))
    p.smile(-.4)
    p.set('bell', (22 * S(u, 1, -.1), 6 * S(u, 2), 0))
    return p


def c_swipe(rig, u):
    """오른앞발(-X)로 앞을 후려친다"""
    p = Pose(rig)
    pit = K(u, [(0, 0), (.30, -24), (.44, 3), (.56, 6), (1, 0)])
    yaw = K(u, [(0, 0), (.30, -15), (.46, 17), (.58, 15), (1, 0)])
    rol = K(u, [(0, 0), (.30, -7), (.46, 7), (1, 0)])
    ty = K(u, [(0, 0), (.30, .022), (.46, -.030), (.60, -.024), (1, 0)])
    p.body((pit * .7, rol * .4, yaw * .3), (pit, rol, yaw), (4 + pit * .2, K(u, [(0, 0), (.3, 12), (.48, -6), (1, 0)]), yaw * .35), (0, ty, K(u, [(0, 0), (.22, -.016), (.44, -.006), (1, 0)])), neck=.55)
    p.set('belly', (0, 0, -.5 * yaw), (.012 * S(u, 2) * (1 - u), 0, 0))
    for sd, sx in SGN.items():
        p.limb('leg', sd, (.106 * sx, .125, .050), (0, 0, 6 * sx))
    p.limb('arm', 'L', (.074, -.096, .048), (0, 0, 0))
    tg = K(u, [(0, (-.080, -.092, .048)), (.14, (-.090, -.150, .125)), (.30, (-.108, -.225, .255)), (.40, (-.060, -.315, .170)), (.47, (.022, -.300, .085)), (.58, (.030, -.255, .070)), (.80, (-.060, -.130, .080)), (1, (-.080, -.092, .048))])
    ft = K(u, [(0, (0, 0, 0)), (.14, (20, 0, 0)), (.30, (-55, 0, 14)), (.40, (-20, 0, -18)), (.47, (22, 0, -30)), (.58, (24, 0, -30)), (1, (0, 0, 0))])
    p.limb('arm', 'R', tg, tuple(ft), pole=(-.8, .5, -.3))
    w = S(u, 2.5) * (1 - u) * min(1, u * 6)
    p.tail([(14 * w, 40), (22 * w, 46), (32 * w, 46), (40 * w, 38), (50 * w, 20)])
    p.lids(K(u, [(0, 18), (.25, 36), (.6, 36), (1, 18)]), -38)
    p.ears(K(u, [(0, 0), (.3, .5), (.6, .4), (1, 0)]))
    p.smile(-.5)
    p.set('bell', (K(u, [(0, 0), (.3, -16), (.5, 24), (.65, -12), (.8, 6), (1, 0)]), 0, 0))
    return p


def c_jump(rig, u):
    """0.6초: 움츠림 0~.36, 솟구침 .36~, 정점 .68, 착지 1"""
    p = Pose(rig)
    cr = K(u, [(0, 0), (.24, 1), (.33, 1), (.45, -.35), (.70, 0), (.90, 0), (1, .55)])
    z = K(u, [(0, 0), (.24, -.022), (.33, -.023), (.45, .060), (.66, .150), (.86, .060), (.93, .006), (1, -.022)])
    pit = K(u, [(0, 0), (.24, 7), (.34, 4), (.46, -26), (.66, -8), (.86, 12), (1, 3)])
    che = K(u, [(0, 0), (.24, -8), (.34, -10), (.46, -30), (.66, -2), (.86, 4), (1, -3)])
    p.body((pit, 0, 0), (che, 0, 0), (K(u, [(0, 0), (.28, -10), (.5, -12), (.75, 6), (1, 2)]), 0, 0), (0, K(u, [(0, 0), (.3, .022), (.46, -.012), (1, 0)]), z), neck=.55)
    st = K(u, [(0, 0), (.30, -.012), (.46, .026), (.70, .006), (1, 0)])
    p.set('chest', t=(0, -st, 0)).set('spine', t=(0, -st, 0))
    q = K(u, [(0, 0), (.28, .05), (.46, -.06), (.7, 0), (1, .06)])
    p.set('belly', k=(1 + q, 1 + q, 1 - q), t=(0, 0, -.012 * (1 if u > .8 else 0) * bump(u, .95, .12)))
    for sd, sx in SGN.items():
        f = K(u, [(0, (.080, -.092, .048)), (.30, (.084, -.100, .048)), (.36, (.080, -.106, .056)), (.46, (.062, -.225, .235)), (.66, (.064, -.235, .235)), (.86, (.076, -.165, .110)), (.93, (.082, -.115, .050)), (1, (.086, -.108, .048))])
        r = K(u, [(0, 0), (.32, 0), (.46, 30), (.66, 34), (.86, -14), (.93, 0), (1, 0)])
        p.limb('arm', sd, f * [sx, 1, 1], (r, 0, 0))
        f = K(u, [(0, (.102, .125, .050)), (.33, (.106, .122, .050)), (.40, (.104, .126, .078)), (.46, (.102, .150, .112)), (.56, (.096, .195, .150)), (.72, (.096, .120, .152)), (.88, (.104, .110, .064)), (.94, (.108, .115, .050)), (1, (.110, .115, .050))])
        r = K(u, [(0, 0), (.33, 0), (.40, 28), (.46, 48), (.56, 62), (.72, 14), (.90, 0), (1, 0)])
        p.limb('leg', sd, f * [sx, 1, 1], (r, 0, 5 * sx))
    e = K(u, [(0, 40), (.28, 12), (.46, -10), (.66, 40), (.86, 72), (1, 50)])
    p.tail([(0, e), (0, e + 6), (0, e + 10), (3, e + 8), (6, e - 6)])
    p.lids(K(u, [(0, 18), (.2, 38), (.8, 42), (1, 20)]), -40)
    p.ears(K(u, [(0, 0), (.3, .15), (.5, .7), (.8, .3), (1, 0)]))
    p.smile(-.3)
    p.set('bell', (K(u, [(0, 0), (.3, 10), (.48, 38), (.75, -30), (.95, 16), (1, 10)]), 0, 0))
    return p


HANDLE = (0., -.215, .950)       # reach: 문손잡이 위치(고양이 원점 기준), 당기면 z .870


def c_reach(rig, u):
    """1.6초: 일어서기 → 액체처럼 쭈욱 → 손잡이를 걸고 내리기 → 돌아오기.
    섰을 때는 어깨가 좁고 허리가 잘록한 조롱박 모양, 앞뒤 다리가 길게 뻗는다"""
    p = Pose(rig)
    up = K(u, [(0, 0), (.08, -.05), (.24, 1), (.80, 1), (.96, 0), (1, 0)])
    st = K(u, [(0, 0), (.16, 0), (.30, .55), (.42, 1.06), (.48, 1.), (.56, 1.), (.68, .84), (.78, .60), (.92, 0), (1, 0)])
    sl = K(u, [(0, 0), (.10, 0), (.26, .75), (.42, 1.04), (.56, 1.), (.70, .92), (.82, .6), (.95, 0), (1, 0)])       # 홀쭉해지는 정도
    p.body((-80 * up, 0, 0), (-86 * up, 0, 3 * S(u, 2) * up), (K(u, [(0, 0), (.1, -8), (.26, -34), (.48, -40), (.68, -22), (.84, -6), (1, 0)]), K(u, [(0, 0), (.4, 0), (.55, 6), (.7, 0), (1, 0)]), 0),
           (0, -.030 * up, .022 * up), neck=.5)
    kh, ks, kc = [1 + (np.array(k) - 1) * sl for k in ((.88, 1., .86), (.46, 1., .52), (.55, 1., .64))]
    kn = 1 + (np.array((.88, 1., .90)) - 1) * sl
    p.set('hips', k=kh).set('spine', t=(0, -.105 * st, 0), k=ks / kh).set('chest', t=(0, -.120 * st, 0), k=kc / ks).set('neck', t=(0, -.045 * st, 0), k=kn / kc).set('head', k=1 / kn)
    p.set('belly', t=(0, .045 * st, .012 * st), k=1 + (np.array((1.50, 1.1, 1.35)) - 1) * sl)
    p.set('tail1', k=1 / kh)
    p.ground(K(u, [(0, .034), (.08, .020), (.24, .095), (.42, .150), (.56, .148), (.70, .125), (.80, .095), (.96, .026), (1, .034)]))
    for sd, sx in SGN.items():
        p.limb('leg', sd, (mix(.102, .084, up) * sx, mix(.125, .050, up), .050), (0, 0, mix(0, 12, up) * sx), pole=(sx * .4, -1, 0))
        p.set('foot_' + sd, k=1 / kh).set('paw_' + sd, k=1 / kc)
        d = .010 if sd == 'L' else 0.
        f = K(u, [(0, (.080, -.092, .048)), (.10, (.080, -.120, .090)), (.24, (.068, -.215, .420)), (.36, (.064, -.235, .800 + d)), (.44, (.060, -.225, .985 + d)), (.50, (.058, -.215, .960)),
                  (.56, (.058, -.215, .960)), (.68, (.058, -.212, .880)), (.76, (.060, -.225, .800)), (.88, (.070, -.190, .300)), (.96, (.080, -.095, .060)), (1, (.080, -.092, .048))])
        r = K(u, [(0, 0), (.10, 10), (.24, -40), (.40, -62), (.48, -18), (.68, -10), (.78, -30), (.96, 0), (1, 0)])
        # 어깨뼈가 팔을 따라 위로 미끄러져 올라간다
        p.set('arm_' + sd, t=np.array([.004 * sx, -.085, -.004]) * sl, k=1 + (np.array((1.02, 1., .98)) - 1) * sl)
        p.limb('arm', sd, f * [sx, 1, 1], (r, 0, -4 * sx), pole=(sx * .9, .3, -.2))
    w = S(u, 2)
    p.tail([(8 * w, mix(40, -8, up)), (16 * w, mix(46, 6, up)), (26 * w, mix(48, 22, up)), (34 * w, mix(40, 34, up)), (44 * w, mix(24, 44, up))])
    p.lids(K(u, [(0, 18), (.25, 36), (.5, 28), (.62, 8), (.75, 18), (1, 18)]), K(u, [(0, -36), (.5, -36), (.62, -24), (.8, -36), (1, -36)]))
    p.ears(K(u, [(0, 0), (.3, .3), (.55, .1), (.68, .5), (.9, 0)]))
    p.smile(K(u, [(0, -.2), (.5, -.2), (.66, .8), (1, .2)]))
    p.set('bell', (K(u, [(0, 0), (.2, 40), (.5, 78), (.62, 66), (.7, 86), (.9, 10), (1, 0)]), 6 * S(u, 4) * (1 - u), 0))
    return p


def c_startled(rig, u):
    """1.0초. 펄쩍 → 등을 세우고 부푼 채로 끝난다(마지막 자세 유지)"""
    p = Pose(rig)
    a = K(u, [(0, 0), (.07, -.25), (.20, 1.15), (.34, .92), (.44, 1.03), (1, 1)])
    z = K(u, [(0, 0), (.07, -.016), (.18, .105), (.31, .028), (.38, .022), (.46, .030), (1, .030)])
    tr = (S(u, 14) * .0016 + S(u, 23) * .0008) * (1 if u > .4 else 0) * (1 - .5 * u)
    hop = K(u, [(0, 0), (.07, 0), (.18, .075), (.31, 0), (1, 0)])
    p.body((-24 * a, 0, 5 * a), (27 * a, 0, -6 * a), (K(u, [(0, 0), (.1, -6), (.25, 2), (1, 5)]), 5 * a, -4 * a), (tr, -.012 * a, z), neck=.45)
    p.set('spine', t=(0, .006 * a, .022 * a)).set('chest', t=(0, .012 * a, .004 * a))
    p.set('belly', k=(1.02, 1.0, 1 - .10 * a), t=(0, 0, .018 * a))
    for sd, sx in SGN.items():
        p.limb('arm', sd, ((.080 - .004 * a) * sx + tr, -.092 + .012 * a, .048 + hop), (24 * min(1, hop * 14), 0, 4 * sx))
        p.limb('leg', sd, ((.102 + .004 * a) * sx + tr, .125 - .014 * a, .050 + hop * .9), (24 * min(1, hop * 14), 0, 6 * sx))
    s2 = S(u, 9) * 3 * (1 if u > .35 else 0)
    p.tail([(4, mix(40, 66, min(a, 1))), (4 + s2, mix(42, 82, min(a, 1))), (2 + s2, mix(44, 88, min(a, 1))), (s2, mix(44, 84, min(a, 1))), (s2, mix(30, 70, min(a, 1)))], puff=1 + .42 * max(0, min(a, 1.15)))
    p.lids(K(u, [(0, 18), (.08, 24), (.16, 58), (1, 54)]), K(u, [(0, -36), (.16, -50), (1, -48)]))
    p.ears(K(u, [(0, 0), (.08, -.2), (.2, 1.), (1, .95)]))
    p.smile(-1.)
    p.set('bell', (K(u, [(0, 0), (.18, 30), (.32, -26), (.45, 14), (.6, -6), (.8, 0)]), 0, 0))
    return p


CLIPS = {
    'loaf': (c_loaf, 4.0, True), 'sit': (c_sit, 6.0, True), 'walk': (c_walk, WALK['dur'], True), 'trot': (c_trot, 17 / 30, True), 'run': (c_run, 13 / 30, True),
    'swipe': (c_swipe, 25 / 30, False), 'jump': (c_jump, 18 / 30, False), 'ride': (c_ride, 4.0, True), 'reach': (c_reach, 48 / 30, False), 'startled': (c_startled, 1.0, False),
}
