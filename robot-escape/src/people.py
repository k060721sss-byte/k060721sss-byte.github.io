"""로봇청소기 탈출 - 아이, 엄마, 아빠.
  python people.py kid|mom|dad [--raw 경로]
각 캐릭터: SDF 로 모양을 만들고 -> 줄이고 -> 뼈 무게 -> 자세 함수로 애니메이션 -> GLB."""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from people_lib import *

FPS = 24
OUT = os.environ.get('PPL_OUT', '/tmp/claude-0/s/183381342805/scratchpad/ppl')

class Char:
    def __init__(s, name): s.name = name; s.rig = Rig(); s.parts = []; s.sd = []; s.mats = {}; s.tex = {}; s.clips = []; s.nodes = []; s.log = []; s.xf = None
    def mat(s, name, rough=.8, c=None, n=None, r=None, ns=1., color=(1, 1, 1), mask=False, metal=0., double=False, alpha=1.):
        s.mats[name] = dict(rough=rough, c=c, n=n, r=r, ns=ns, color=color, mask=mask, metal=metal, double=double, alpha=alpha)
    def add(s, name, mat, f, h, tris, wf, col, uv=None, mirror=False, dens=None, factor=1.0, box=((-.6, -.6, -.05), (.6, .6, 1.9)), rx=4, ao=1., shells=None, ne=.002, node='body', occ=True, aotint=None, geo=None):
        t0 = time.time(); g = geo or solid(f, h, tris, box, rx, dens, ne, factor)
        xf = s.xf; k, c0 = xf or (1., A(0, 0, 0))
        if occ:
            if xf: s.sd.append(lambda p, f=f: k * f((p - c0) / k + c0))
            else: s.sd.append(f)
        sides = [1]
        if mirror:
            if occ: s.sd.append(lambda p, f=s.sd[-1]: f(p * A(-1, 1, 1)))
            sides = [1, -1]
        W = wf(g.P)
        for sd in sides:
            q = Geo(); q.name = name; q.mat = mat; q.node = node; q.ao = ao; q.sd = sd; q.aotint = aotint
            m = A(sd, 1, 1); q.P0 = g.P; q.N0 = g.N; q.P = (g.P if not xf else c0 + k * (g.P - c0)) * m; q.N = g.N * m; q.T = g.T if sd > 0 else g.T[:, ::-1]
            q.W = {(b if sd > 0 else (b[:-2] + '_R' if b.endswith('_L') else b)): w for b, w in W.items()}
            q.C = np.broadcast_to(np.asarray(col(g.P, g.N) if callable(col) else col, float), (len(g.P), 3)).copy(); q.uv = uv or uv_box(.1); q.shells = shells; s.parts.append(q)
        s.log.append((name, len(g.T) * len(sides), round(time.time() - t0, 1))); print(s.log[-1], flush=True)
    def occlusion(s, P, N):
        o = np.zeros(len(P)); wt = 0
        for d, w in ((.012, .7), (.03, .8), (.06, .7), (.11, .5)):
            q = P + N * d; m = np.full(len(P), 1e9)
            for f in s.sd: m = np.minimum(m, f(q))
            o += w * np.clip((d - m) / d, 0, 1.0); wt += w
        return np.clip(1 - o / wt * 1.15, 0, 1)
    # -------------------------------------------- 모으기
    def assemble(s, node):
        """재질별 (P,N,UV,C,J,W,T)"""
        bi = {n: i for i, n in enumerate(s.rig.names)}; res = {}
        for q in s.parts:
            if q.node != node: continue
            V = len(q.P); ao = s.occlusion(q.P, q.N) if q.ao else np.ones(V); ao = 1 - (1 - ao) * (q.ao(q.P) if callable(q.ao) else q.ao)
            tint = q.aotint if q.aotint is not None else A(.30, .20, .26)
            C = q.C * (tint + (1 - tint) * (ao ** 1.1)[:, None]); C = np.column_stack([C, np.ones(V)])
            WW = np.zeros((V, len(bi)))
            for b, w in q.W.items(): WW[:, bi[b]] += w
            J = np.argsort(-WW, 1)[:, :4]; W = np.take_along_axis(WW, J, 1); W /= W.sum(1, keepdims=True); J = np.where(W > 0, J, 0)
            T = q.T; Fc = q.P0[T].copy(); Nf = q.N0[T].sum(1); uv = q.uv(Fc, Nf)            # (F,3,2) 모서리 uv (왼쪽 기준)
            uv = uv - np.floor(uv.reshape(-1, 2).min(0))
            key = np.column_stack([T.reshape(-1), np.round(uv.reshape(-1, 2) * 4096).astype(np.int64)])
            uq, inv = np.unique(key, axis=0, return_inverse=True); vi = uq[:, 0]; UV = uq[:, 1:] / 4096.; TT = inv.reshape(-1, 3)
            lay = [(q.mat, q.P[vi], q.N[vi], C[vi], TT)]
            if q.shells:
                sh = q.shells; n = sh['n']; Lf = sh['len'](q.P0) if callable(sh['len']) else np.full(V, sh['len'])
                keepf = (Lf[T] > .0008).any(1); 
                for k in range(1, n + 1):
                    u = k / n; droop = sh.get('droop', .35); dirn = q.N + A(0, 0, -1) * droop * u + (A(*sh['comb']) * u if 'comb' in sh else 0)
                    P2 = q.P + norm(dirn) * (Lf * u)[:, None]; thr = mix(.52, .985, ((k - .5) / n) ** .8)
                    base = q.C * (tint + (1 - tint) * (np.maximum(ao, .25) ** .8)[:, None])
                    c2 = np.column_stack([np.clip(base * mix(sh.get('root', .55), sh.get('tip', 1.08), u ** .8), 0, 1), np.full(V, .5 / thr)])
                    n2 = norm(q.N + A(0, 0, .25))
                    tk = TT[keepf]; uu, iv = np.unique(tk, return_inverse=True); lay.append((sh['mat'], P2[vi][uu], n2[vi][uu], c2[vi][uu], iv.reshape(-1, 3), uu))
            for L in lay:
                m, P_, N_, C_, T_ = L[:5]; sel = L[5] if len(L) > 5 else slice(None)
                r = res.setdefault(m, [[], [], [], [], [], [], [], 0]); r[0].append(P_); r[1].append(N_); r[2].append(UV[sel]); r[3].append(C_); r[4].append(J[vi][sel]); r[5].append(W[vi][sel]); r[6].append(T_ + r[7]); r[7] += len(P_)
        return {m: [np.concatenate(a) for a in r[:7]] for m, r in res.items()}
    def export(s, path):
        G = Glb(); j = G.j; names = s.rig.names; idx = {n: i for i, n in enumerate(names)}
        for n in names:
            p = s.rig.par[n]; t = s.rig.pos[n] - (s.rig.pos[p] if p else 0); j['nodes'].append(dict(name=n, translation=[round(float(x), 6) for x in C4 @ t]))
        for n in names:
            p = s.rig.par[n]
            if p: j['nodes'][idx[p]].setdefault('children', []).append(idx[n])
        ibm = np.zeros((len(names), 16)); 
        for i, n in enumerate(names): M = np.eye(4); M[:3, 3] = -(C4 @ s.rig.pos[n]); ibm[i] = M.T.reshape(-1)
        j['skins'].append(dict(name=s.name, joints=list(range(len(names))), skeleton=0, inverseBindMatrices=G.acc(ibm, 'MAT4', 5126)))
        for nd in s.nodes:                                        # 빈 노드
            R = C4 @ nd['R'] @ C4.T; j['nodes'].append(dict(name=nd['name'], translation=[float(x) for x in C4 @ (nd['pos'] - s.rig.pos[nd['bone']])], rotation=[float(x) for x in quat(R)])); j['nodes'][idx[nd['bone']]].setdefault('children', []).append(len(j['nodes']) - 1)
        mi = {}
        def material(m):
            if m in mi: return mi[m]
            d = s.mats[m]; pbr = dict(baseColorFactor=[*map(float, d['color']), d['alpha']], metallicFactor=d['metal'], roughnessFactor=d['rough']); o = dict(name=s.name + '_' + m, pbrMetallicRoughness=pbr)
            if d['c']: pbr['baseColorTexture'] = dict(index=G.texture(d['c'], s.tex[d['c']]))
            if d['r']: pbr['metallicRoughnessTexture'] = dict(index=G.texture(d['r'], s.tex[d['r']])); pbr['roughnessFactor'] = 1.
            if d['n']: o['normalTexture'] = dict(index=G.texture(d['n'], s.tex[d['n']]), scale=d['ns'])
            if d['mask']: o['alphaMode'] = 'MASK'; o['alphaCutoff'] = .5
            if d['alpha'] < 1: o['alphaMode'] = 'BLEND'
            if d['double']: o['doubleSided'] = True
            j['materials'].append(o); mi[m] = len(j['materials']) - 1; return mi[m]
        tot = 0
        for node in dict.fromkeys(q.node for q in s.parts):
            res = s.assemble(node); prims = []; info = getattr(s, 'rigidnodes', {}).get(node)
            for m, (P, N, UV, C, J, W, T) in res.items():
                tot += len(T); s.log.append((node + '/' + m, len(T), len(P)))
                if info: P = P - s.rig.pos[info]
                at = dict(POSITION=G.acc(P @ C4.T, 'VEC3', 5126, 34962, True), NORMAL=G.acc(N @ C4.T, 'VEC3', 5126, 34962), TEXCOORD_0=G.acc(UV, 'VEC2', 5126, 34962), COLOR_0=G.acc(u8(C), 'VEC4', 5121, 34962, normalized=True))
                if not info:
                    w8 = np.round(W * 255).astype(int); w8[:, 0] += 255 - w8.sum(1)
                    at['JOINTS_0'] = G.acc(J, 'VEC4', 5121, 34962); at['WEIGHTS_0'] = G.acc(w8, 'VEC4', 5121, 34962, normalized=True)
                prims.append(dict(attributes=at, indices=G.acc(T.reshape(-1, 1), 'SCALAR', 5125, 34963), material=material(m)))
            j['meshes'].append(dict(name=s.name + '_' + node, primitives=prims)); nn = dict(name=node, mesh=len(j['meshes']) - 1)
            if not info: nn['skin'] = 0
            j['nodes'].append(nn); k = len(j['nodes']) - 1
            if info: j['nodes'][idx[info]].setdefault('children', []).append(k)
            else: j['scenes'][0]['nodes'].append(k)
        j['nodes'].append(dict(name=s.name, children=[0] + j['scenes'][0]['nodes'])); j['scenes'][0]['nodes'] = [len(j['nodes']) - 1]
        for cname, dur, loop, fn in s.clips:
            n = max(2, int(round(dur * FPS)) + 1); ts = np.linspace(0, dur, n); Q = {b: [] for b in names}; Tr = {b: [] for b in names}; Sc = {b: [] for b in names}
            for t in ts:
                po = Pose(s.rig); fn(po, (t / dur) % 1.0 if loop else t); po.world()
                for b in names:
                    p = s.rig.par[b]; Rl = (po.R[p].T if p else np.eye(3)) @ po.R[b]; Q[b].append(quat(C4 @ Rl @ C4.T))
                    Tr[b].append(C4 @ (s.rig.pos[b] - (s.rig.pos[p] if p else 0) + ((po.R[p].T if p else np.eye(3)) @ np.asarray(po.off.get(b, A(0, 0, 0)), float)))); Sc[b].append(po.scl.get(b, 1.))
            an = dict(name=cname, channels=[], samplers=[]); ta = G.acc(ts.reshape(-1, 1), 'SCALAR', 5126, mm=True); t1 = G.acc(np.zeros((1, 1)), 'SCALAR', 5126, mm=True)
            def ch(b, path, a, typ, tol):
                a = np.array(a); const = np.abs(a - a[0]).max() < tol; an['samplers'].append(dict(input=t1 if const else ta, output=G.acc(a[:1] if const else a, typ, 5126), interpolation='LINEAR')); an['channels'].append(dict(sampler=len(an['samplers']) - 1, target=dict(node=idx[b], path=path)))
            for b in names:
                q = np.array(Q[b]); 
                for i in range(1, n):
                    if q[i] @ q[i-1] < 0: q[i] = -q[i]
                ch(b, 'rotation', q, 'VEC4', 1e-4)
                if b == 'hips' or b in s.moving: ch(b, 'translation', Tr[b], 'VEC3', 1e-5)
                if b in s.scaling: ch(b, 'scale', np.array(Sc[b]).reshape(n, -1) * np.ones((1, 3)) if np.ndim(Sc[b][0]) == 0 else Sc[b], 'VEC3', 1e-4)
            j['animations'].append(an)
        G.save(path); s.log.append(('TOTAL', tot, os.path.getsize(path))); print(*s.log[-12:], sep='\n')
    moving = (); scaling = ('eyes',); tip = None; heel = .105                       # tip: 굽지 않는 신발의 앞코 y, heel: 뒤꿈치 y

    # -------------------------------------------- 자세 도우미
    def leg(s, po, sd, ankle, Rf, pole=(0, -1, 0), toe=None):
        r = s.rig; S = '_L' if sd > 0 else '_R'; H = po.at('thigh' + S); a, b, c = r.pos['thigh'+S], r.pos['shin'+S], r.pos['foot'+S]; l1 = np.linalg.norm(b-a); l2 = np.linalg.norm(c-b)
        K, E = ik2(H, A(*ankle), l1, l2, A(*pole)); fwd = A(0, -1, 0)
        N = hinge(H, E, pole); po.R['thigh'+S] = aim(b-a, fwd, K-H, np.cross(N, K-H)); po.R['shin'+S] = aim(c-b, fwd, E-K, np.cross(N, E-K)); po.R['knee'+S] = slerpR(po.R['thigh'+S], po.R['shin'+S], .5)
        po.R['foot'+S] = Rf
        if 'toe'+S in r.pos: po.R['toe'+S] = Rf if toe is None else toe
    def foot(s, po, sd, x, y, heel=0., lift=0., yaw=0., pole=None, zrot=0.):
        """발 앞꿈치를 (x,y) 만큼 옮기고 heel 도 만큼 뒤꿈치를 든다. heel<0 이면 앞꿈치를 든다 (뒤꿈치 기준)."""
        S = '_L' if sd > 0 else '_R'; r = s.rig; ank = r.pos['foot'+S]; ball = r.pos['toe'+S] * A(1, 1, 0) if s.tip is None else A(r.pos['toe'+S][0], s.tip, 0); Y = RZ(yaw * sd)
        if heel >= 0: Rf = Y @ RX(heel); piv = ball
        else: Rf = Y @ RX(heel); piv = A(ank[0], s.heel, 0)
        an = piv + Rf @ (ank - piv) + A(x * sd, y, lift); s.leg(po, sd, an, Rf, pole=pole or tuple(Y @ A(.12 * sd, -1, 0)), toe=Y if heel >= 0 else Rf)
    def arm(s, po, sd, wrist, pole, fing=None, palm=None, tw=.5, hand_rel=None):
        """wrist: 세계 위치, pole: 팔꿈치 방향, fing/palm: 손끝/손바닥 방향"""
        r = s.rig; S = '_L' if sd > 0 else '_R'; a, b, c = r.pos['upperarm'+S], r.pos['forearm'+S], r.pos['hand'+S]; H = po.at('upperarm'+S); l1 = np.linalg.norm(b-a); l2 = np.linalg.norm(c-b)
        K, E = ik2(H, A(*wrist), l1, l2, A(*pole)); back = A(0, 1, 0); N = hinge(H, E, pole); po.R['upperarm'+S] = aim(b-a, back, K-H, np.cross(N, K-H)); Rf = aim(c-b, back, E-K, np.cross(N, E-K))
        d0 = norm(c-b); n0 = norm(np.cross(d0, A(0, -1, 0))) * sd                                                # 쉬는 자세 손끝, 손바닥
        if fing is not None: Rh = aim(d0, n0, fing, palm)
        else: Rh = Rf @ (hand_rel if hand_rel is not None else np.eye(3))
        # 손목 비틀림의 일부를 아래팔이 나눠 갖는다
        q = quat(Rf.T @ Rh); ax = q[:3] @ d0; tw_a = 2 * math.degrees(math.atan2(ax, q[3])); tw_a = (tw_a + 180) % 360 - 180
        Rf = Rf @ rot(d0, tw_a * tw); po.R['forearm'+S] = Rf; po.R['hand'+S] = Rh
        Rb = aim(c-b, back, E-K, np.cross(N, E-K)); po.R['elbow'+S] = slerpR(po.R['upperarm'+S], Rb, .5)
        return E

CH = [('FL', 28), ('SL', 90), ('BL', 150), ('BR', -150), ('SR', -90), ('FR', -28)]
def skirt_bones(ch, lathe, zs):
    """옷자락 뼈: 여섯 갈래 x 두 마디. zs = (위, 중간, 끝)"""
    ch.skz = zs; ch.skp = {}
    for n, a in CH:
        t = math.radians(a); P = [A(interp(np.array([z]), lathe.z, lathe.a)[0] * math.sin(t) * .97, -interp(np.array([z]), lathe.z, lathe.b)[0] * math.cos(t) * .97, z) for z in zs]
        ch.rig.add('sk1_' + n, 'hips', P[0]).add('sk2_' + n, 'sk1_' + n, P[1]); ch.skp[n] = P
def skirt_w(ch, p, ang, soft=.09):
    """{뼈: 무게} - 엉덩이 뼈에서 시작해 각도로 나눈다"""
    z0, z1, _ = ch.skz; W = {'hips': sstep(z0 - soft, z0 + soft, p[:, 2])}; rem = 1 - W['hips']; lo = 1 - sstep(z1 - soft * .8, z1 + soft * .8, p[:, 2]); an = np.degrees(ang); tot = 0; aw = {}
    for i, (n, a) in enumerate(CH):
        d = np.abs((an - a + 180) % 360 - 180); k = np.clip(1 - d / 62, 0, 1); aw[n] = k * k * (3 - 2 * k) + 1e-6; tot = tot + aw[n]
    for n in aw: W['sk1_' + n] = rem * aw[n] / tot * (1 - lo); W['sk2_' + n] = rem * aw[n] / tot * lo
    return W
def skirt_pose(ch, po, flare=0., lagx=0., lagy=0., legw=(1., 1.), floor=.012, stiff=0.):
    """다리에 밀리고 중력에 늘어지고 바닥에 눕는 옷자락"""
    r = ch.rig; al = {}
    for S in ('_L', '_R'):
        H, K, F = po.at('thigh'+S), po.at('shin'+S), po.at('foot'+S); f = lambda a, b: math.degrees(math.atan2(-(b - a)[1], max(1e-3, -(b - a)[2]) if (b-a)[2] < 0 else 1e-3)); al[S] = (f(H, K), f(K, F), math.degrees(math.atan2(abs((K-H)[0]) - abs((r.pos['shin'+S]-r.pos['thigh'+S])[0]), np.linalg.norm(K-H))))
    for n, a in CH:
        S = '_L' if n[1] == 'L' else '_R'; o = '_R' if S == '_L' else '_L'; t, s, sp = al[S]; t2 = al[o][0]; sx = 1 if S == '_L' else -1; P = ch.skp[n]
        if n[0] == 'F': u = max(t * legw[0], t2 * .35, -6) ; w = max(s * .9, min(u, 8) * .5, -4 if s > -20 else -10); w = mix(w, u * .70, sstep(15, 55, u))
        elif n[0] == 'B': u = min(t * 1.0, t2 * .4, 5); w = min(s * .95, u * .8, 6)
        else: u = t * .80; w = s * .62 if s > 0 else s * .45; w = mix(w, u * .30, sstep(15, 55, u))
        if n[0] in 'FS' and t > 4:                                          # 허벅지가 들리면 자락의 시작점도 허벅지 둘레로 함께 돈다
            q = P[0] - r.pos['thigh'+S]; Rh = po.rot('hips'); kk = .95 if n[0] == 'F' else .6; po.off['sk1_' + n] = RX(-u * kk) @ q - Rh @ q + (A(sx * .046, -.012, .030) * sstep(15, 55, u) if n[0] == 'S' else A(sx * .012, -.020, .034) * sstep(25, 60, u))
        u = u * (1 - stiff) + flare * (1 if n[0] == 'F' else -1 if n[0] == 'B' else 0) + lagy; w = w * (1 - stiff) + lagy * 1.8 + flare * (1 if n[0] == 'F' else -1 if n[0] == 'B' else 0)
        lift = sstep(15, 55, u) if n[0] == 'S' else 0.; out = sx * ((flare + max(0, sp) * .8 + 13 * lift) if n[0] == 'S' else max(0, sp) * .95) + lagx; par = po.at('sk1_' + n); D0 = [norm(P[1] - P[0]), norm(P[2] - P[1])]; L = [np.linalg.norm(P[1] - P[0]), np.linalg.norm(P[2] - P[1])]
        for i, (b, ang, ln) in enumerate((('sk1_' + n, u, L[0]), ('sk2_' + n, w, L[1]))):
            po.R.pop(b, None); h = po.at(b); d = RY(-out * (1 + .6 * i)) @ (RX(-ang) @ D0[i])
            if h[2] + d[2] * ln < floor:                                   # 바닥에 눕힌다
                dz = -min(.999, max(0, (h[2] - floor)) / ln); hz = A(d[0], d[1], 0)
                if n[0] == 'S': hz = hz + A(sx * .6, 0, 0)
                elif n[0] == 'B': hz = hz + A(sx * .1, .8, 0)
                hz = norm(hz) if np.linalg.norm(hz) > 1e-3 else norm(P[0] * A(1, 1, 0)); d = hz * math.sqrt(1 - dz * dz) + A(0, 0, dz)
            po.R[b] = aim(D0[i], (1, 0, 0), d, (1, 0, 0))
def ease(a, b, t, k=0): return sstep(a, b, t)
def keys(t, *kv):
    """(시간, 값) 들을 부드럽게 잇는다"""
    ts = [k[0] for k in kv]; vs = [np.asarray(k[1], float) for k in kv]
    if t <= ts[0]: return vs[0]
    for i in range(len(ts) - 1):
        if t <= ts[i+1]: return vs[i] + (vs[i+1] - vs[i]) * sstep(ts[i], ts[i+1], t)
    return vs[-1]
S2 = lambda ph: math.sin(2 * PI * ph)
C2 = lambda ph: math.cos(2 * PI * ph)
def add_limbs(ch, hipz, thigh, knee, ankle, toe, sh, el, wr, chest='chest'):
    r = ch.rig
    for S, m in (('_L', A(1, 1, 1)), ('_R', A(-1, 1, 1))):
        r.add('upperarm'+S, chest, sh*m).add('elbow'+S, 'upperarm'+S, el*m).add('forearm'+S, 'upperarm'+S, el*m).add('hand'+S, 'forearm'+S, wr*m)
        r.add('thigh'+S, 'hips', thigh*m).add('knee'+S, 'thigh'+S, knee*m).add('shin'+S, 'thigh'+S, knee*m).add('foot'+S, 'shin'+S, ankle*m).add('toe'+S, 'foot'+S, toe*m)

if __name__ == '__main__':
    # python people.py [kid mom dad mem]  -> assets/*.glb, memories.bin/json   (환경 변수: PPL_ASSETS, GLTF_TRANSFORM)
    import sys, subprocess, importlib
    here = os.path.dirname(os.path.abspath(__file__)); dst = os.environ.get('PPL_ASSETS', os.path.join(here, '..', 'assets')); G = os.environ.get('GLTF_TRANSFORM', '/tmp/claude-0/s/183381342805/scratchpad/web/node_modules/.bin/gltf-transform'); os.makedirs(OUT, exist_ok=True)
    for n in sys.argv[1:] or ['kid', 'mom', 'dad', 'mem']:
        if n == 'mem': subprocess.run([sys.executable, os.path.join(here, 'people_mem.py')], check=True); continue
        raw, a, b = (os.path.join(OUT, n + s) for s in ('_raw.glb', '_a.glb', '_b.glb')); importlib.import_module('people_' + n).build().export(raw)
        for c in (['resample', raw, a, '--tolerance', '0.0002'], ['webp', a, b, '--quality', '94'], ['meshopt', b, os.path.join(dst, n + '.glb'), '--level', 'medium', '--quantize-position', '14', '--quantize-normal', '8', '--quantize-texcoord', '12', '--quantize-color', '8', '--quantize-weight', '8']): subprocess.run([G] + c, check=True, stdout=subprocess.DEVNULL)
        print(n, os.path.getsize(os.path.join(dst, n + '.glb')))
