from people import *

def build(anim=True):
    ch = Char('dad'); r = ch.rig
    r.add('root', None, (0, 0, 0)).add('hips', 'root', (0, 0, .87)).add('spine', 'hips', (0, 0, .98)).add('chest', 'spine', (0, 0, 1.13)).add('neck', 'chest', (0, .012, 1.350)).add('head', 'neck', (0, .006, 1.405))
    HS, HC = 1.13, A(0, .006, 1.420); hx = lambda *v: HC + HS * (A(*v) - HC)
    r.add('eyes', 'head', hx(0, -.105, 1.535)).add('tuft', 'head', hx(0, .02, 1.66)).add('mouth', 'head', hx(0, -.115, 1.4745))
    SH = A(.160, .006, 1.275); D = norm(A(.67, 0, -.742)); EL = SH + D * .255; WR = EL + D * .222; HP = A(.090, 0, .835); KN = A(.096, -.012, .455); AN = A(.102, .024, .092); TO = A(.108, -.105, .03)
    add_limbs(ch, .87, HP, KN, AN, TO, SH, EL, WR)
    r.add('bag', 'hand_R', (WR + D * .09) * A(-1, 1, 1)).add('box', 'chest', (.26, .02, 1.05))
    pf = tex_puffer(); hr = tex_hair(); wv = tex_weave(); gr = tex_grain(); kn = tex_knit(256, 8, 10)
    # 골판지 와 재활용 가방 무늬
    y, x = np.mgrid[0:256, 0:256] / 256.; cb = 1 - .05 * (np.sin(x * 2*PI * 26) * .5 + .5) + .03 * fnoise(256, 256, 3, 3, 71); tape = (np.abs(y - .5) < .075) * 1.; cc = np.array(srgb('#c99a62'))[None, None] * cb[..., None]; cc = cc * (1 - tape[..., None]) + np.array(srgb('#dcb989'))[None, None] * tape[..., None]
    ch.tex = dict(puf_c=pf['c'], puf_n=pf['n'], puf_r=pf['r'], hair_c=hr['c'], hair_n=hr['n'], weave_n=wv['n'], grain_n=gr['n'], sock_c=kn['c'], sock_n=kn['n'], card=u8(cc), card_n=nmap(np.sin(x * 2*PI * 26) * .8, 1.))
    ch.mat('skin', .52); ch.mat('coat', .42, c='puf_c', n='puf_n', r='puf_r', ns=.95); ch.mat('hair', .5, c='hair_c', n='hair_n', ns=.8); ch.mat('sweat', .92, n='weave_n', ns=.9); ch.mat('sock', .95, c='sock_c', n='sock_n', ns=.8); ch.mat('rubber', .62, n='grain_n', ns=.35); ch.mat('gloss', .12); ch.mat('bag', .38, n='weave_n', ns=.5); ch.mat('card', .9, c='card', n='card_n', ns=.6)
    BLACK = hexc('#30343f'); SKIN = hexc('#f7c39e'); BLUSH = hexc('#ff9276'); HAIR = hexc('#2c211f'); GREY = hexc('#a2a6ae'); SOCK = hexc('#f1efe8'); SLIDE = hexc('#2f3b55'); BLUE = hexc('#1f6fe0')
    # ---------------------------------------------------- 머리
    ch.xf = (HS, HC); Hc = A(0, .004, 1.545)
    def head(p):
        q = p * 1; q[:, 0] = np.abs(q[:, 0]); d = ell(q, Hc, (.117, .114, .124)); d = smin(d, ell(q, (.044, -.045, 1.492), (.064, .062, .062)), .06); d = smin(d, ell(q, (0, -.054, 1.446), (.054, .050, .042)), .045)
        d = smin(d, ell(q, (0, -.1140, 1.505), (.0165, .0160, .0140)), .018); ear = ell(q, (.120, .014, 1.520), (.0145, .025, .033), RZ(-22)); ear = smax(ear, -ell(q, (.134, .004, 1.524), (.010, .014, .020)), .006); return smin(d, ear, .008)
    def skincol(p, n):
        c = np.repeat(SKIN[None], len(p), 0); b = np.exp(-((np.abs(p[:, 0]) - .064) / .021) ** 2 - ((p[:, 2] - 1.496) / .015) ** 2) * (p[:, 1] < -.03); c = mix(c, BLUSH, (b * .45)[:, None]); k = np.exp(-(np.linalg.norm(p - A(0, -.128, 1.508), axis=1) / .017) ** 2); c = mix(c, BLUSH, (k * .45)[:, None])
        st = np.exp(-((p[:, 2] - 1.440) / .028) ** 2) * sstep(-.02, -.07, p[:, 1]) * sstep(.018, .03, np.linalg.norm((p - A(0, -.10, 1.468)) * A(.7, .3, 1.4), axis=1)); return mix(c, hexc('#a89a90'), (st * .34)[:, None])                  # 옅은 수염 자국
    ch.add('head', 'skin', head, .0065, 1450, rigid('head'), skincol, dens=lambda p: np.where(np.linalg.norm(p - A(0, -.118, 1.506), axis=1) < .032, .05, np.where((p[:, 1] < -.02) & (p[:, 2] < 1.61) | (np.abs(p[:, 0]) > .112), .38, 1)), factor=3., box=((-.2, -.2, 1.38), (.2, .2, 1.72)), aotint=hexc('#dd9478'))
    ex, ez = .044, 1.531; e0 = on_surface(head, (ex, -.12, ez)); en = norm(grad(head, e0[None]))[0]; FE = frame(A(1, 0, 0), en)
    ch.add('eye', 'gloss', lambda p: ell(p, e0, (.0100, .0055, .0122), FE), .0026, 110, rigid('eyes'), hexc('#1d1210'), mirror=True, ao=0, occ=False, box=((0, -.2, 1.49), (.1, .0, 1.58)))
    for sd in (1, -1):
        c = on_surface(head, (ex * sd + .0033, -.12, ez + .0045)) + A(0, -.0050, 0); ch.add('hl', 'gloss', lambda p, c=c: ell(p, c, (.0030, .002, .0030)), .001, 24, rigid('eyes'), A(1, 1, 1), ao=0, occ=False, box=((-.06, -.2, 1.5), (.06, -.05, 1.56)))
    b = [on_surface(head, (x_, -.12, z)) + A(0, -.0015, 0) for x_, z in ((.025, 1.5680), (.045, 1.5712), (.066, 1.5640))]
    ch.add('brow', 'hair', Tube(b, [.0030, .0044, .0028], 3), .0032, 90, rigid('eyes' if False else 'head'), HAIR * 1.1, mirror=True, ao=0, occ=False, box=((0, -.2, 1.53), (.1, 0, 1.6)))
    m = [on_surface(head, (x_, -.12, z)) + A(0, .0004, 0) for x_, z in ((-.0165, 1.4760), (-.008, 1.4735), (0, 1.4728), (.008, 1.4735), (.0165, 1.4760))]
    ch.add('mouth', 'skin', Tube(m, [.0018, .0026, .0028, .0026, .0018], 3), .0022, 90, rigid('mouth'), hexc('#9c4a3e'), ao=0, occ=False, box=((-.05, -.2, 1.45), (.05, 0, 1.5)))
    # 동그란 안경
    gc = e0 + A(.001, -.0115, -.001); gF = frame(A(1, 0, 0), norm(en * A(.55, 1, .3))); gl = A(.118, -.012, 1.537)
    def ring(p): q = (p - gc) @ gF; return np.sqrt((np.hypot(q[:, 0], q[:, 2]) - .0265) ** 2 + (q[:, 1] * .8) ** 2) - .0021
    ga = gc + gF @ A(.0265, 0, .004); gb = gc + gF @ A(-.0265, 0, .004); br = A(0, gb[1] - .004, gb[2] + .004)
    ch.add('glasses', 'gloss', lambda p: np.minimum(ring(p), np.minimum(rcone(p, ga, gl, .0021, .0021), rcone(p, gb, br, .0021, .0021))), .0020, 330, rigid('head'), hexc('#5b4630'), mirror=True, ao=0, occ=False, box=((-.002, -.2, 1.48), (.14, .02, 1.6)), rx=2)
    # 자다 일어난 머리: 뻗친 가닥
    rng = np.random.RandomState(4); tf = []
    for i in range(15):
        t = rng.uniform(0, 2*PI); el = rng.uniform(.55, 1.45); d = A(math.cos(t) * math.cos(el), math.sin(t) * math.cos(el), math.sin(el)); a = A(0, .012, 1.552) + d * A(.112, .108, .116); tw = norm(np.cross(d, A(rng.normal(), rng.normal(), rng.normal()))); tf.append((a, a + d * .034 + tw * .018, a + d * .050 + tw * .046, rng.uniform(.75, 1.15)))
    def hair(p):
        x_, y_, z = p.T; o = ell(p, (0, .012, 1.553), (.1285, .1265, .131)); o -= .0065 * np.sin(x_ * 74 + 3 * np.sin(y_ * 30)) * np.sin(y_ * 66 + 2.2 * np.sin(x_ * 34)) + .0025 * np.sin(np.arctan2(x_, y_) * 24 + z * 60)
        q = p * 1; q[:, 2] = z + .014 * np.abs(np.sin(x_ * 46 + .8)) + .010 * np.sin(x_ * 24); d = smax(o, -ell(q, (0, -.152, 1.505), (.092, .124, .098)), .010); qx = p * np.where(x_[:, None] < 0, A(-1, 1, 1), A(1, 1, 1)); d = smax(d, -ell(qx, (.132, .000, 1.505), (.034, .040, .044)), .010); d = smax(d, 1.462 + .05 * sstep(.05, -.05, y_) - z, .014)
        for a, b_, c, w in tf: d = smin(d, np.minimum(rcone(p, a, b_, .0165 * w, .0115 * w), rcone(p, b_, c, .0115 * w, .0025)), .014)
        return d
    ch.add('hair', 'hair', hair, .006, 2000, lambda p: mixw({'head': np.ones(len(p))}, {'tuft': np.ones(len(p))}, sstep(1.60, 1.70, p[:, 2]) * .8), lambda p, n: mix(HAIR * .8, HAIR * 1.35, sstep(1.46, 1.70, p[:, 2])[:, None]), box=((-.22, -.22, 1.40), (.22, .22, 1.78)), uv=lambda P, N: np.stack([P[:, :, 0] / .16, P[:, :, 1] / .22 + P[:, :, 2] / .22], -1))
    ch.xf = None
    ch.add('neck', 'skin', lambda p: Tube([(0, .014, 1.27), (0, .012, 1.35), (0, .006, 1.44)], [.070, .058, .060], 3)(p), .012, 110, lambda p: mixw({'chest': np.ones(len(p))}, {'head': np.ones(len(p))}, sstep(1.33, 1.43, p[:, 2])), SKIN, box=((-.1, -.1, 1.2), (.1, .1, 1.5)), aotint=hexc('#dd9478'), ao=.6)
    # ---------------------------------------------------- 롱패딩
    HEM = .36; Z0, RBQ, RAQ = .395, .098, .088
    B = Lathe([HEM - .02, HEM + .01, .50, .70, .88, 1.00, 1.12, 1.21, 1.28, 1.335, 1.40], [.226, .232, .230, .222, .214, .206, .204, .197, .172, .124, .100], [.192, .198, .197, .190, .184, .178, .174, .164, .142, .112, .092], [.008, .008, .006, .002, -.002, -.004, -.002, .002, .004, .006, .006], pw=2.25, cap=.022)
    ARM = Tube([SH - D * .04, SH + D * .06, EL, EL + D * .11, WR + D * .002], [.080, .084, .078, .073, .063], 5, ref=(0, -1, 0)); skirt_bones(ch, B, (.86, .60, HEM)); ch.moving = tuple('sk1_' + n for n, _ in CH) + ('upperarm_L', 'upperarm_R', 'head'); ch.scaling = ('eyes', 'mouth')
    qb = lambda z: np.abs(np.sin(PI * (z - Z0) / RBQ)) ** .58; wrk = lambda p: noise(p * A(13, 13, 34)) * .0045 + noise(p * A(26, 26, 50) + 9) * .002
    bodyq = lambda p: (lambda d0: (d0, d0 - .0205 * np.where(p[:, 2] > Z0, (lambda k: qb(p[:, 2]) * (1 - k) + .80 * k)(sstep(.066, .030, np.abs(p[:, 0])) * (p[:, 1] < 0) * sstep(.76, .84, p[:, 2])), .45)))(B(p))
    def armq(p): d, s, a, rr = ARM.coord(p); return ARM(p) - .0160 * np.where(s < ARM.len[-1] - .022, np.abs(np.sin(PI * s / RAQ)) ** .58, .25)
    def trim(q, d0):
        fr = q[:, 1] < 0; z = q[:, 2]; pl = smax(smax(q[:, 0] - .024, d0 - .0225, .010), np.where(fr, HEM + .01 - z, 1), .008); an = B.ang(q); arc = (an - .92) * .20; zz = z - .895 + arc * 1.3; wl = np.ones(len(z)); return pl, wl   # 주머니 입술은 누빔과 겹쳐 찢어져 보여서 뺐다
    ZJ = Z0 + 4 * RBQ; SC = 2 * RAQ   # 소매는 이 솔기부터 아래로 결을 맞춘 관으로 따로 만든다 (팔을 굽혀도 솔기가 찢어지지 않게)
    def coat(p, up=False):
        q = p * 1; q[:, 0] = np.abs(q[:, 0]); d0, d = bodyq(q); da = armq(q); pl, wl = trim(q, d0)
        if up: d = np.where(q[:, 2] < ZJ, d0, d); pl = smax(pl, ZJ - q[:, 2], .001)
        d = smin(d, pl, .006); y_ = q[:, 1]
        roll = torus(q - A(0, .024, 1.342) + q[:, 1:2] * A(0, 0, .20)[None], (0, 0, 0), .118, .030, sq=(1, .92), rz=.044); hood = smin(ell(q, (0, .165, 1.235), (.118, .058, .100)), smax(roll, -.02 - y_, .03), .05); hood -= .004 * np.sin(q[:, 2] * 78 + 1.8 * np.cos(q[:, 0] * 14)) * sstep(1.38, 1.28, q[:, 2]); d = smin(d, hood, .016)
        col = smax(smax(np.abs(B(q) - .000) - .016, 1.30 - q[:, 2], .012), q[:, 2] - 1.402 - .010 * (y_ > 0), .014); d = smin(d, col, .010); d = smin(d, smax(da, ARM.coord(q)[1] - SC - .004, .003) if up else da, .040) + wrk(p)
        qi = q * 1; qi[:, 2] = np.maximum(qi[:, 2], HEM + .07); inner = B(qi) + .020; d = smax(d, -smax(inner, q[:, 2] - .90, .03), .010); d = smax(d, ZJ - .015 - q[:, 2], .002) if up else d; return smax(d, -smax(smax(q[:, 0] - (.0125 + .026 * sstep(.62, HEM, q[:, 2])), y_, .01), q[:, 2] - .60, .01), .010)
    def w_coat(p):
        q = p * 1; sd = np.sign(q[:, 0]); q[:, 0] = np.abs(q[:, 0]); da = ARM(q); db = B(q); s = (q - SH) @ D; ta = sstep(.034, -.034, da - db) * sstep(-.03, .06, s) * (p[:, 2] > .8)
        T = chain_w(p, [(0, 0, .87), (0, 0, .98), (0, 0, 1.13), (0, 0, 1.4)], ['hips', 'spine', 'chest'], .06); W = {'spine': T['spine'], 'chest': T['chest']}
        for b, w in skirt_w(ch, p, B.ang(p)).items(): W[b] = w * T['hips']
        AW = chain_w(q, [SH, EL, WR], ['upperarm', 'forearm'], .088, {1: 'elbow'}); hb = sstep(ARM.len[-1] - .06, ARM.len[-1], ARM.coord(q)[1]) * .45; AW['hand'] = AW['forearm'] * hb; AW['forearm'] = AW['forearm'] * (1 - hb); W = {b: w * (1 - ta) for b, w in W.items()}
        for b, w in AW.items(): W[b + '_L'] = w * ta * (sd > 0); W[b + '_R'] = w * ta * (sd <= 0)
        return W
    def uv_coat(P, N):
        c = P.mean(1); q = c * 1; q[:, 0] = np.abs(q[:, 0]); isa = (ARM(q) < B(q)); top = isa & (ARM.coord(q)[1] < .05); isa &= ~top; d0, dq = bodyq(q); ist = (np.minimum(*trim(q, d0)) < dq + .0015) & ~isa | ((c[:, 2] > 1.31) | (c[:, 1] > .125) & (c[:, 2] > 1.14)) & ~isa | top
        fb = lambda p: (B.ang(p) / (2*PI) * 5, (p[:, 2] - Z0) / RBQ)
        def fa(p): q = p * 1; q[:, 0] = np.abs(q[:, 0]); d, s, a, rr = ARM.coord(q); return a / (2*PI) * 2, s / RAQ
        o = np.where(isa[:, None, None], uv_wrap(fa, 2)(P.copy(), N), uv_wrap(fb, 5)(P.copy(), N)); return np.where(ist[:, None, None], np.stack([P[:, :, 0] / .3, .5 + (P[:, :, 2] - c[:, None, 2]) * 2], -1), o)
    def skirt_geo():
        pad = lambda z: .0205 * qb(z); O = [(ZJ + .006, None)]
        for k in (3, 2, 1, 0): O += [(Z0 + (k + u) * RBQ, None) for u in (1, .90, .74, .5, .26, .10)]
        O += [(Z0, None), (.3835, .0098), (.3700, .0112), (.3615, .0080), (.3568, .0000), (.3580, -.0110), (.3660, -.0185)]; nO = len(O); I = [(z, -.020) for z in (.40, .47, .54, .5915, .612, .70, .80)]; RW = O + I
        sw = lambda z: (.0115 * sstep(.606, .586, z) + .027 * sstep(.62, HEM, z)) * (z < .606); m = 23; G = []
        def pt(al, z, off):
            sa, ca = np.sin(al), np.cos(al); k = (np.abs(sa) ** B.pw + np.abs(ca) ** B.pw) ** (-1 / B.pw); zz = np.full_like(al, z); a, b, cy = B.parts(np.stack([al * 0, al * 0, zz], 1)); X, Y = k * sa, -k * ca
            n = norm(np.stack([np.sign(X) * np.abs(X) ** (B.pw - 1) / a, np.sign(Y) * np.abs(Y) ** (B.pw - 1) / b], 1)); return np.stack([a * X + off * n[:, 0], cy + b * Y + off * n[:, 1], zz], 1)
        for i, (z, of) in enumerate(RW):
            z_ = np.array([z]); s0 = float(sw(z_)[0]); w = .0145 + .0090 * float(sstep(.60, .66, z_)[0]); a = float(B.parts(np.array([[0, 0, z]]))[0][0]); xs = s0 + np.array([0, w * .45, w, w + .0045]); al = np.arcsin(np.clip(xs / a, 0, 1)); al = np.concatenate([al, al[-1] + (PI - al[-1]) * (np.arange(1, m - 2) / (m - 3))]); al = np.concatenate([al, -al[:-1][::-1]])
            base = float(pad(z_)[0]) if of is None else of; off = np.full(len(al), base)
            if i == 0: off[:] = -.005
            elif i < nO - 3 and z > HEM + .009:
                fl = .0225 * float(sstep(HEM + .006, HEM + .03, z_)[0]); fl = max(fl, base)
                for c in (0, 1, 2): off[c] = off[-1 - c] = fl
            if 0 < i < nO - 2 and s0 > .001: off[0] = off[-1] = off[1] - .0065
            P = pt(al, z, off)
            if 0 < i < nO - 3: P2 = P - 0; P = pt(al, z, off - noise(P2 * A(13, 13, 34)) * .0036 * (1 if of is None else .6))
            G.append(P)
        M = len(G[0]); P = np.concatenate(G); T = []
        for i in range(len(RW) - 1):
            for j in range(M - 1):
                p, q, u, v = i*M+j, i*M+j+1, (i+1)*M+j, (i+1)*M+j+1; T += [(p, u, v), (p, v, q)] if np.linalg.norm(P[p] - P[v]) < np.linalg.norm(P[q] - P[u]) else [(p, u, q), (q, u, v)]
        T = np.array(T); T = T if np.cross(P[T[0, 1]] - P[T[0, 0]], P[T[0, 2]] - P[T[0, 0]]) @ (P[T[0, 0]] * A(1, 1, 0)) > 0 else T[:, ::-1]; E = []; lo = nO - 4
        for c, fl in ((0, 0), (M - 1, 1)):                      # 앞트임 가장자리: 겉과 안을 꿰맨다
            a = [i * M + c for i in range(lo, 0, -1) if RW[i][0] < .625]; b = [i * M + c for i in range(lo + 1, len(RW)) if RW[i][0] < .625]; i = j = 0; q = []
            while i < len(a) - 1 or j < len(b) - 1:
                if j == len(b) - 1 or i < len(a) - 1 and P[a[i + 1]][2] < P[b[j + 1]][2]: q.append((a[i], a[i + 1], b[j])); i += 1
                else: q.append((a[i], b[j + 1], b[j])); j += 1
            q = np.array(q); fn = np.cross(P[q[:, 1]] - P[q[:, 0]], P[q[:, 2]] - P[q[:, 0]]).sum(0); E.append(q if fn[0] * (-1 if P[a[0]][0] > 0 else 1) > 0 else q[:, ::-1])
        T = np.concatenate([T] + E); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); keep = np.linalg.norm(fn, axis=1) > 1e-9; T = T[keep]; fn = fn[keep]; N = np.zeros_like(P); [np.add.at(N, T[:, k], fn) for k in range(3)]
        for i, (z, of) in enumerate(RW):
            if z >= .606: n = N[i * M] + N[i * M + M - 1]; N[i * M] = N[i * M + M - 1] = n * A(0, 1, 1)
        g = Geo(); g.P = P; g.T = T; g.N = norm(N); return g
    def slv_geo(m=26):
        L = ARM.len; e = L[-1]; W = [SC - .004] + [s for s in ((2 + i + u) * RAQ for i in range(4) for u in (0, .07, .20, .38, .62, .80, .93)) if s < e - .024 and s > SC - .001] + [e - .020, e - .010]; f = lambda p: armq(p) + wrk(p) * .55
        an = np.arange(m) / m * 2 * PI - PI; T0 = norm(ARM.P[-1] - ARM.P[0]); e1 = norm(ARM.ref - T0 * (T0 @ ARM.ref)); e2 = np.cross(T0, e1); R = np.cos(an)[:, None] * e1 + np.sin(an)[:, None] * e2; G = []
        def cast(c, d):
            lo = np.full(len(d), .012); hi = np.full(len(d), .15)
            for _ in range(22): t = (lo + hi) / 2; v = f(c + d * t[:, None]) < 0; lo = np.where(v, t, lo); hi = np.where(v, hi, t)
            return c + d * lo[:, None]
        at = lambda s: A(*[np.interp(s, L, ARM.P[:, i]) for i in range(3)])
        for s in W: G.append(cast(at(s), R))
        for ph in (18, 38, 58, 78): G.append(cast(at(e - .010), math.cos(math.radians(ph)) * R + math.sin(math.radians(ph)) * T0))
        P = np.concatenate(G + [cast(at(e - .010), T0[None])]); n = len(G); T = []
        for i in range(n - 1):
            for j in range(m):
                a, b, c, d = i*m+j, i*m+(j+1) % m, (i+1)*m+j, (i+1)*m+(j+1) % m; T += [(a, c, d), (a, d, b)] if (i + j) % 2 else [(a, c, b), (b, c, d)]
        T += [((n-1)*m+j, n*m, (n-1)*m+(j+1) % m) for j in range(m)]; T = np.array(T); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); T = T if fn[0] @ R[0] > 0 else T[:, ::-1]; fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P); [np.add.at(N, T[:, k], fn) for k in range(3)]
        g = Geo(); g.P = P; g.T = T; g.N = norm(N); return g
    def w_slv(p):
        W = w_coat(p); s = ARM.coord(p)[1]; k = sstep(SC, SC + .07, s); F = chain_w(p, [SH, EL, WR], ['upperarm', 'forearm'], .088, {1: 'elbow'}); hb = sstep(ARM.len[-1] - .06, ARM.len[-1], s) * .45; F['hand'] = F['forearm'] * hb; F['forearm'] = F['forearm'] * (1 - hb)
        return {b: w * (1 - k) + (F[b[:-2]] * k if b.endswith('_L') and b[:-2] in F else 0) for b, w in W.items() if not (b.endswith('_R') and b[:-2] in F)}
    def uv_slv(P, N): return uv_wrap(lambda p: (lambda c: (c[2] / (2*PI) * 2, c[1] / RAQ))(ARM.coord(p)), 2)(P.copy(), N)
    coatcol = lambda p, n: BLACK * mix(.62, 1.0, sstep(0, .55, qb(np.abs(p[:, 2]))))[:, None]
    ch.sd.append(coat); ch.add('skirt', 'coat', None, 0, 0, w_coat, coatcol, uv=uv_coat, geo=skirt_geo(), occ=False, aotint=hexc('#3a4058'))
    ch.add('coat', 'coat', lambda p: coat(p, True), .0070, 5200, w_coat, coatcol, uv=uv_coat, occ=False, box=((-.62, -.35, .72), (.62, .35, 1.46)), aotint=hexc('#3a4058'), ne=.003, ao=1.)
    ch.add('sleeve', 'coat', None, 0, 0, w_slv, coatcol, uv=uv_slv, mirror=True, geo=slv_geo(), occ=False, aotint=hexc('#3a4058'), ao=lambda p: 1 - .75 * sstep(ARM.len[-1] - .012, ARM.len[-1] + .03, (p * np.where(p[:, :1] < 0, A(-1, 1, 1), A(1, 1, 1)) - ARM.P[0]) @ D))
    zp = Tube([on_surface(coat, (0, -.2, z)) + A(0, -.0018, 0) for z in np.linspace(.64, 1.37, 16)], [.0056] * 16, 2); ch.add('zip', 'gloss', zp, 0.005, 200, lambda p: (lambda T: {'sk1_FL': T['hips'] * .5 * sstep(.95, .8, p[:, 2]), 'sk1_FR': T['hips'] * .5 * sstep(.95, .8, p[:, 2]), 'hips': T['hips'] * sstep(.8, .95, p[:, 2]), 'spine': T['spine'], 'chest': T['chest']})(chain_w(p, [(0, 0, .87), (0, 0, .98), (0, 0, 1.13), (0, 0, 1.4)], ['hips', 'spine', 'chest'], .06)), hexc('#8e95a5'), ao=0, occ=False, box=((-.04, -.35, .55), (.04, 0, 1.45)))
    # ---------------------------------------------------- 추리닝 바지
    LEG = Tube([(.080, -.012, .84), (.092, -.010, .65), (.097, -.008, .455), (.100, .006, .30), (.102, .014, .20), (.102, .016, .150)], [.080, .088, .084, .082, .076, .052], 6, ref=(-1, 0, 0))
    # 결말에서 1 m 앞 바닥 카메라에 크게 잡히므로 줄여 만든 메시 대신 고른 고리로 짠다: (높이, 반지름, 주름, 골지)
    LR = [(.84, .080, 0, 0), (.70, .087, 0, 0), (.58, .0885, .2, 0), (.50, .0870, .6, 0), (.460, .0860, .9, 0), (.425, .0850, .8, 0), (.390, .0842, .5, 0), (.355, .0838, .5, 0), (.325, .0836, .8, 0), (.300, .0838, 1., 0), (.278, .0842, 1.15, 0), (.258, .0846, 1.2, 0), (.239, .0842, 1.1, 0), (.221, .0826, .9, 0), (.205, .0790, .6, 0), (.191, .0728, .35, 0), (.180, .0645, .1, 0), (.1735, .0560, 0, .5), (.1700, .0532, 0, 1), (.1560, .0530, 0, 1), (.1425, .0522, 0, 1), (.1375, .0495, 0, .6), (.1385, .0440, 0, 0), (.1520, .0380, 0, 0)]
    LN = 26; la = np.arange(LN) / LN * 2*PI; LC = crom(np.array([(.84, .080, -.012), (.65, .092, -.010), (.455, .097, -.008), (.30, .100, .006), (.20, .102, .014), (.12, .102, .017)], float), 8)
    def leg_geo():
        R = []
        for z, r, f, rb in LR:
            c = A(np.interp(-z, -LC[:, 0], LC[:, 1]), np.interp(-z, -LC[:, 0], LC[:, 2]), z)
            ph = (z - .30) * (98 if z < .30 else 50) + 4.; w = np.sin(ph + 1.5 * np.sin(la + .7) + .8 * np.sin(2 * la + 2.)) * (.62 + .38 * np.sin(la * 1 + z * 9 + 1.)) + .55 * np.sin(z * 40 - 2.1 * np.sin(la - .6) + 1.2)
            rr = r + f * (.0024 * w + .0012 * np.sin(2 * la + z * 14)) + rb * .0007 * np.cos(la * LN / 2); R.append(np.stack([c[0] + rr * np.sin(la), c[1] - rr * np.cos(la) * (1.04 - .04 * rb), np.full(LN, z) + f * .0035 * np.sin(la * 2 + 1.)], 1))
        P = np.concatenate(R); T = []
        for i in range(len(LR) - 1):
            for j in range(LN):
                k = (j + 1) % LN; p, q, u, v = i*LN+j, i*LN+k, (i+1)*LN+j, (i+1)*LN+k; T += [(p, u, v), (p, v, q)] if np.linalg.norm(P[p] - P[v]) < np.linalg.norm(P[q] - P[u]) else [(p, u, q), (q, u, v)]
        T = np.array(T); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); out = P[T].mean(1) - A(.098, 0, 0); out[:, 2] = 0; up = (fn * out).sum(1)[:LN * 8].sum()
        if up < 0: T = T[:, ::-1]; fn = -fn
        N = np.zeros_like(P); [np.add.at(N, T[:, k], fn) for k in range(3)]; g = Geo(); g.P = P; g.T = T; g.N = norm(N); return g
    def legcol(p, n): a = np.arctan2(p[:, 0] - .102, -(p[:, 1] - .016)); rb = sstep(.174, .169, p[:, 2]); return GREY * (1 - rb * (.10 - .13 * np.cos(a * LN / 2)))[:, None]
    leg = lambda p: LEG(p) + .003
    ch.add('leg', 'sweat', leg, 0, 0, lambda p: chain_w(p, [HP, KN, AN], ['thigh_L', 'shin_L'], .09, {1: 'knee_L'}), legcol, mirror=True, uv=uv_wrap(lambda p: ((lambda c: (c[2] / (2*PI) * 5, -p[:, 2] / .10))(LEG.coord(p))), 5), geo=leg_geo(), aotint=hexc('#5a607a'))
    for sx in (1, -1): ch.add('cord', 'sock', Tube([(.001, -.20, .5)] * 2, [.001, .001]), .01, 4, rigid('hips'), SOCK, ao=0, occ=False) if False else None
    # ---------------------------------------------------- 양말 + 슬리퍼
    def sock(p):
        d = smin(rcone(p, (.103, .036, .070), (.110, -.105, .062), .042, .043), Tube([(.103, .026, .07), (.102, .020, .13), (.102, .016, .18)], [.044, .0400, .0375], 3)(p), .035); d = smin(d, ell(p, (.110, -.122, .058), (.047, .044, .029)), .02); d = smax(d, .036 - p[:, 2], .010); return d - .0018 * np.sin(p[:, 2] * 260) * np.exp(-((p[:, 2] - .135) / .03) ** 2)
    fw = lambda p: mixw(mixw({'foot_L': np.ones(len(p))}, {'toe_L': np.ones(len(p))}, sstep(-.055, -.135, p[:, 1])), {'shin_L': np.ones(len(p))}, sstep(.095, .150, p[:, 2]) * .95); bb = ((-.02, -.25, -.02), (.24, .17, .24))
    ch.add('sock', 'sock', sock, .0060, 500, fw, lambda p, n: np.where(((p[:, 2] > .118) & (p[:, 2] < .132))[:, None], hexc('#d8483a'), SOCK), mirror=True, uv=uv_box(.055), box=bb)
    P2 = A(1, 1, 0); out2 = lambda p, e=0.: smin(rcone(p * P2, (.112, -.112, 0), (.104, .060, 0), .062 + e, .050 + e), sph(p * P2, (.106, -.060, 0), .058 + e), .03)
    def slide(p): z = p[:, 2]; b = smax(out2(p), np.abs(z - .020) - .020, .009); rim = smax(smax(np.abs(out2(p, -.004)) - .004, np.abs(z - .040) - .006, .003), -1, .001); return smin(b, rim, .004)
    def strapd(p): d = rcone(p, (.103, .036, .072), (.111, -.105, .064), .047, .0495); d = smin(d, ell(p, (.110, -.095, .055), (.060, .060, .046)), .02); return d
    def strap(p): sh_ = smax(np.abs(strapd(p) - .003) - .0055, np.abs(p[:, 1] + .083 + .25 * (p[:, 2] - .07)) - .044, .005); return smax(sh_, .028 - p[:, 2], .004)
    def stripe(p): d = strapd(p); return smax(smax(np.abs(d - .0085) - .0022, np.abs(p[:, 1] + .083 + .25 * (p[:, 2] - .07)) - .0095, .002), .034 - p[:, 2], .003)
    ch.add('slide', 'rubber', slide, .0055, 480, fw, SLIDE, mirror=True, uv=uv_box(.06), box=bb); ch.add('stripe', 'rubber', stripe, .0032, 150, fw, hexc('#f2efe6'), mirror=True, uv=uv_box(.05), box=bb, ao=.6); ch.add('strap', 'rubber', strap, .0042, 420, fw, SLIDE, mirror=True, uv=uv_box(.05), box=bb)
    # ---------------------------------------------------- 손
    H = np.stack([D, A(0, -1, 0), np.cross(D, A(0, -1, 0))], 1); hp = lambda a, b_, c: WR + H @ A(a, b_, c)
    def hand(p):
        d = ell(p, hp(.048, 0, .002), (.050, .040, .0215), H); d = smin(d, rcone(p, hp(-.035, 0, 0), hp(.02, 0, .001), .0255, .0275), .025)
        for i, (y_, l) in enumerate(((.0260, .032), (.0092, .039), (-.0078, .035), (-.0238, .024))):
            a = hp(.077, y_, .004); b_ = hp(.077 + l * .60, y_ * .96, .018); c = hp(.077 + l * .60, y_ * .93, .018 + l * .95); d = smin(d, np.minimum(rcone(p, a, b_, .0125, .0116), rcone(p, b_, c, .0116, .0102)), .0112 if i == 0 else .009)
        th = np.minimum(rcone(p, hp(.024, .027, .007), hp(.054, .052, .020), .0150, .0138), rcone(p, hp(.054, .052, .020), hp(.080, .050, .036), .0138, .0112)); return smin(d, th, .011)
    ch.add('hand', 'skin', hand, .0042, 1100, rigid('hand_L'), lambda p, n: mix(np.repeat(SKIN[None], len(p), 0), BLUSH, (sstep(.09, .13, (p - WR) @ D) * .22)[:, None]), mirror=True, box=((.38, -.1, .75), (.70, .1, 1.02)), aotint=hexc('#dd9478'))
    # ---------------------------------------------------- 분리수거: 파란 가방 + 납작한 상자
    G = r.pos['bag']; gz = G[2]
    def bag(p):
        q = p - G; z = q[:, 2] + .30; t = np.clip((z + .19) / .40, 0, 1); hx_ = mix(.142, .178, t); hy = mix(.098, .116, t); u = np.stack([np.abs(q[:, 0]) - hx_ + .045, np.abs(q[:, 1]) - hy + .045], 1); sd = np.linalg.norm(np.maximum(u, 0), axis=1) + np.minimum(u.max(1), 0) - .045
        sd = sd + noise(q * A(9, 9, 11) + 3) * .017 + np.abs(noise(q * A(15, 15, 8) + 7)) * .011 - .004; zt = .185 + .012 * np.sin(q[:, 0] * 30 + 1) + .008 * np.sin(q[:, 1] * 44); return smax(smax(smax(sd, -z - .205, .05), z - zt, .006), -smax(sd + .013, .14 - z, .02), .005)
    ch.add('bag', 'bag', bag, .009, 1150, rigid('bag'), lambda p, n: BLUE * mix(.75, 1.08, sstep(-.5, -.1, p[:, 2] - gz))[:, None], uv=uv_box(.05), box=((G[0]-.26, -.2, gz-.58), (G[0]+.26, .2, gz+.02)), node='trash', aotint=hexc('#0a2a78'))
    hs = [Tube([G + A(-.10, s_ * .090, -.13), G + A(-.075, s_ * .085, -.05), G + A(-.030, s_ * .020, -.004), G + A(.030, s_ * .020, -.004), G + A(.075, s_ * .085, -.05), G + A(.10, s_ * .090, -.13)], [.0095] * 6, 3) for s_ in (1, -1)]
    ch.add('handle', 'bag', lambda p: np.minimum(hs[0](p), hs[1](p)), .0065, 300, rigid('bag'), hexc('#f4f4f0'), uv=uv_box(.05), box=((G[0]-.16, -.16, gz-.2), (G[0]+.16, .16, gz+.04)), node='trash')
    # 가방 위로 삐져나온 페트병과 종이 상자
    bt = G + A(-.055, .010, -.075); ax = norm(A(-.22, .05, 1)); pr = [(-.09, .001), (-.09, .030), (-.03, .034), (.02, .033), (.052, .016), (.066, .0125), (.068, .016), (.084, .016), (.086, .001)]
    ch.add('bottle', 'gloss', None, 0, 0, rigid('bag'), hexc('#9fe0c2'), ao=0, node='trash', geo=revolve(bt, ax, pr, 14), occ=False)
    ch.add('carton', 'card', lambda p: box(p, G + A(.060, -.010, -.095), (.052, .040, .080), .006, RY(14) @ RX(-8)), .012, 90, rigid('bag'), hexc('#ffe2c0'), node='trash', uv=uv_box(.2), box=((G[0]-.1, -.2, gz-.3), (G[0]+.2, .2, gz+.1)), occ=False)
    BX = r.pos['box']; BR = RZ(4) @ RX(7) @ RY(-4)
    def cardb(p): q = (p - BX - A(.012, .02, -.07)) @ BR; w = q * 1; w[:, 0] += .004 * np.sin(q[:, 1] * 9); d = box(w, (0, 0, 0), (.0065, .300, .205), .003); e = box(w, (.013, .03, .012), (.0050, .285, .200), .003, RX(3)); return np.minimum(d, e)
    ch.add('card', 'card', cardb, .0060, 420, rigid('box'), A(1, 1, 1), uv=lambda P, N: (lambda q: np.stack([q[:, :, 1] / .30, q[:, :, 2] / .41 + .5], -1))((P - BX - A(.012, .02, -.07)) @ BR), box=((.18, -.36, .70), (.36, .40, 1.26)), node='trash', occ=False)
    if anim: clips(ch)
    return ch

def clips(ch):
    r = ch.rig
    def face(po, t, blinks, w=.09, wide=1.):
        s = wide
        for b in blinks: s = min(s, 1 - .95 * math.exp(-((t - b) / w) ** 4))
        po.scl['eyes'] = A(1, s, 1)
    def body(po, hz=0, hy=0, hx=0, hip=np.eye(3), lean=0, side=0, twist=0, head=np.eye(3), tuft=0):
        po.off['hips'] = A(hx, hy, hz); po.R['hips'] = hip; po.R['spine'] = hip @ RZ(twist * .4) @ RY(side * .4) @ RX(lean * .45); po.R['chest'] = hip @ RZ(twist) @ RY(side) @ RX(lean); po.R['neck'] = slerpR(po.R['chest'], head, .5); po.R['head'] = head; po.R['tuft'] = head @ RX(tuft)
    def armC(po, sd, w, pole, fing, palm):
        R = po.rot('chest'); c = po.at('chest'); f = lambda v: R @ A(v[0] * sd, v[1], v[2]); return ch.arm(po, sd, c + R @ (A(w[0] * sd, w[1], w[2]) - r.pos['chest']), f(pole), f(fing), f(palm))
    def bagarm(po, dx=0, dy=0, dz=0, sw=0, sx=0):
        armC(po, -1, (.378 + dx * .4, -.030 + dy, .866 + dz), (.45, 1, 0), (.06, -.02, -1), (-1, .0, -.05)); po.R['bag'] = RY(sx + 5) @ RX(sw) @ RZ(80)
    def boxarm(po, d=0):
        armC(po, 1, (.366, -.075, .905 + d), (.55, 1, -.2), (-.10, -.12, -1), (-1, .0, -.12)); po.R['box'] = po.rot('chest')
    def idle(po, ph):
        s = S2(ph); b = S2(2 * ph); body(po, hx=.016 * s, hz=-.006 - .003 * abs(s), hip=RY(-1.4 * s), lean=3 + 1. * b, side=2.4 * s, twist=2 * S2(ph + .1), head=RX(5 + 1.2 * b) @ RZ(6 * S2(ph + .2)) @ RY(2 * s), tuft=2 * b)
        for sd in (1, -1): ch.foot(po, sd, .008, 0, 0, 0, yaw=10)
        bagarm(po, dz=.002 * b, sw=2.5 * S2(ph - .12), sx=3 * S2(ph - .15)); boxarm(po, .003 * b); skirt_pose(ch, po, lagx=-1. * S2(ph - .08), stiff=.2); face(po, ph, [.35, .8], .04)
    def walk(po, ph):
        body(po, hx=.016 * S2(ph + .02), hz=-.020 + .012 * C2(2 * ph + .25), hip=RZ(5 * C2(ph)) @ RY(-2.5 * S2(ph)), lean=6 + 1.4 * S2(2 * ph), side=3.2 * S2(ph), twist=-5 * C2(ph), head=RX(6 + 1.5 * S2(2 * ph + .2)) @ RY(1.5 * S2(ph)), tuft=6 * S2(2 * ph + .1)); S, duty = .40, .60
        for sd, o in ((1, 0.), (-1, .5)):
            p = (ph + o) % 1
            if p < duty: u = p / duty; y = -S/2 + S * u; h = 0; he = 20 * sstep(.66, 1, u) - 12 * (1 - sstep(0, .16, u))
            else: u = (p - duty) / (1 - duty); y = S/2 - S * sstep(0, 1, u); h = .035 * math.sin(PI * u); he = 20 * (1 - sstep(.05, .6, u)) - 12 * sstep(.7, 1, u)
            ch.foot(po, sd, .004, y, he, h, yaw=9)
        bagarm(po, dy=-.05 * C2(ph), sw=8 * C2(ph - .10), sx=3 * S2(ph)); boxarm(po, .004 * S2(2 * ph)); skirt_pose(ch, po, lagx=-1.5 * S2(ph - .06), lagy=-3 + 1.5 * S2(2 * ph), stiff=.05); face(po, ph, [.3], .05)
    def freeze(po, t):
        """한 발 내딛다가 열린 문을 보고 얼어붙는다: 움찔 -> 정지 -> 고개만 천천히 -> 눈 깜빡"""
        a = sstep(0, .30, t); j = sstep(.30, .42, t); hop = math.exp(-((t - .42) / .07) ** 2); tr = math.exp(-max(0, t - .5) / .22) * math.sin((t - .5) * 46) * (t > .5); tilt = sstep(1.35, 1.95, t); dbl = math.exp(-((t - 1.02) / .10) ** 2)
        body(po, hz=-.008 - .018 * a * (1 - j) + .030 * hop - .010 * j, hy=-.035 * a + .055 * j, hip=RZ(2 * tr), lean=6 * a - 13 * j + 1.2 * tr, side=1.5 * tr, twist=-3 * a + 3 * j, head=RX(4 * a - 7 * j + 12 * tilt - 5 * hop + 3 * dbl) @ RY(13 * tilt) @ RZ(-2 * dbl), tuft=-22 * hop + 14 * tr - 6 * j)
        ch.foot(po, 1, .008, .0, 0, 0, yaw=10); up = a; y = -.17 * a + .03 * j; ch.foot(po, -1, .010, y, mix(0, -20, a) + 3 * tr, .050 * a + .018 * hop + .003 * tr, yaw=8)                     # 뒤꿈치만 닿은 채 멈춘 발
        for sd in (1, -1): po.off['upperarm' + ('_L' if sd > 0 else '_R')] = A(.004 * sd, 0, .020 * j + .022 * hop)
        bagarm(po, dx=.025 * j, dy=-.02 * a, dz=.045 * j + .02 * hop, sw=9 * a * (1 - j) - 13 * math.exp(-max(0, t - .42) / .45) * math.sin(max(0, t - .42) * 8.5) * (t > .42), sx=2 * tr); boxarm(po, .020 * j + .015 * hop); sl = 7 * j + 9 * sstep(1.5, 2.2, t); po.R['box'] = po.rot('chest') @ RX(-sl)
        po.off['head'] = A(0, .004 * j, .012 * j + .022 * hop); o_ = sstep(.32, .44, t) * (1 - .45 * sstep(1.5, 2.1, t)); po.scl['mouth'] = A(1 - .46 * o_, 1 + 2.6 * o_, 1 + .3 * o_)
        skirt_pose(ch, po, flare=5.5 * a, lagy=-3 * a + 8 * math.exp(-max(0, t - .42) / .3) * math.sin(max(0, t - .42) * 11) * (t > .42), stiff=.05); face(po, t, [1.18, 1.36, 2.30], .055, mix(1., 1.42, j) + .15 * hop)
    ch.clips = [('idle', 4.0, 1, idle), ('walk', 1.0, 1, walk), ('freeze', 2.8, 0, freeze)]

if __name__ == '__main__':
    t0 = time.time(); c = build(); c.export(OUT + '/dad_raw.glb'); print('sec', round(time.time() - t0, 1))
