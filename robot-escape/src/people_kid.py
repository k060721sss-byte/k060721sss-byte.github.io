from people import *

def build(anim=True):
    ch = Char('kid'); r = ch.rig
    # ---------------------------------------------------- 뼈
    r.add('root', None, (0, 0, 0)).add('hips', 'root', (0, 0, .42)).add('spine', 'hips', (0, 0, .50)).add('chest', 'spine', (0, 0, .60)).add('neck', 'chest', (0, .005, .765)).add('head', 'neck', (0, .005, .80))
    r.add('eyes', 'head', (0, -.12, .918)).add('pompom', 'head', (0, .02, 1.105)).add('scarf1', 'chest', (.052, -.135, .775)).add('scarf2', 'scarf1', (.066, -.185, .665))
    SH = A(.118, .004, .712); D = norm(A(.743, 0, -.669)); EL = SH + D * .158; WR = EL + D * .146
    HP = A(.066, 0, .405); KN = A(.071, -.010, .238); AN = A(.074, .006, .085); TO = A(.077, -.075, .03)
    add_limbs(ch, .42, HP, KN, AN, TO, SH, EL, WR)
    # ---------------------------------------------------- 재질
    ch.tex = dict(knit=tex_knit(256, 6, 8), knit_n=0, puffer=tex_puffer(), fur=tex_fur(256, 1.5, 8), hair=tex_hair(), grain=tex_grain(), weave=tex_weave())
    t = ch.tex; ch.tex = dict(knit_c=t['knit']['c'], knit_n=t['knit']['n'], puf_c=t['puffer']['c'], puf_n=t['puffer']['n'], puf_r=t['puffer']['r'], fur_c=t['fur']['c'], hair_c=t['hair']['c'], hair_n=t['hair']['n'], grain_n=t['grain']['n'], weave_n=t['weave']['n'],
                             stars=tex_stars(srgb('#5a74b8'), srgb('#fff3cf'), srgb('#ffd98a')))
    ch.mat('skin', .52); ch.mat('coat', .45, c='puf_c', n='puf_n', r='puf_r', ns=.9); ch.mat('knit', .92, c='knit_c', n='knit_n', ns=1.0); ch.mat('hair', .5, c='hair_c', n='hair_n', ns=.8)
    ch.mat('pyjama', .88, c='stars', n='weave_n', ns=.6); ch.mat('boot', .55, n='grain_n', ns=.5); ch.mat('fur', .95, c='fur_c', mask=True); ch.mat('gloss', .12)
    MUST = hexc('#eaa61c'); RED = hexc('#d2332c'); SKIN = hexc('#ffd2b0'); BLUSH = hexc('#ff8f7c'); HAIR = hexc('#4a2e22'); BOOT = hexc('#7d5238'); SOLE = hexc('#efe2c8'); CREAM = hexc('#fff1dc')
    # ---------------------------------------------------- 머리
    def head(p):
        q = p * 1; q[:, 0] = np.abs(q[:, 0])
        d = ell(q, (0, .006, .935), (.140, .134, .138)); d = smin(d, ell(q, (.056, -.052, .888), (.078, .074, .064)), .07); d = smin(d, ell(q, (0, -.062, .858), (.062, .062, .052)), .06)
        d = smin(d, ell(q, (0, -.134, .899), (.0135, .011, .0105)), .012); return d
    hd = {'head': 1}
    def skincol(p, n):
        c = np.repeat(SKIN[None], len(p), 0); b = np.exp(-((np.abs(p[:, 0]) - .077) / .027) ** 2 - ((p[:, 2] - .884) / .019) ** 2) * (p[:, 1] < -.03); c = mix(c, BLUSH, (b * .72)[:, None])
        nb = np.exp(-(np.linalg.norm(p - A(0, -.145, .9), axis=1) / .016) ** 2); return mix(c, BLUSH, (nb * .35)[:, None])
    ch.add('head', 'skin', head, .008, 1500, rigid('head'), skincol, dens=lambda p: np.where((p[:, 1] < -.02) & (p[:, 2] < 1.0) & (p[:, 2] > .83), .35, 1), factor=3., box=((-.2, -.2, .75), (.2, .2, 1.1)), aotint=hexc('#c8694e'))
    # 눈, 눈썹, 입
    ex, ez = .0535, .918; e0 = on_surface(head, (ex, -.13, ez)); en = norm(grad(head, e0[None]))[0]
    ch.add('eye', 'gloss', lambda p: ell(p, e0 + en * .0005, (.0128, .0068, .0165), frame(A(1, 0, 0), en)), .003, 150, rigid('eyes'), hexc('#1d1210'), mirror=True, ao=0, occ=False, box=((0, -.2, .85), (.12, .0, 1.)))
    for i, (dx, dz, rr) in enumerate([(.0045, .0062, .0042), (-.0045, -.0055, .0021)]):
        for sd in (1, -1):
            c = on_surface(head, (ex * sd + dx, -.13, ez + dz)) + A(0, -.0062, 0); ch.add('hl%d' % i, 'gloss', lambda p, c=c, rr=rr: ell(p, c, (rr, .0025, rr)), .0014, 30, rigid('eyes'), A(1, 1, 1), ao=0, occ=False, box=((-.1, -.2, .88), (.1, -.05, .96)))
    b = [on_surface(head, (x, -.13, z)) + A(0, -.001, 0) for x, z in ((.035, .9515), (.052, .9535), (.069, .9465))]
    ch.add('brow', 'skin', Tube(b, [.0021, .0031, .0018], 3), .0022, 140, rigid('head'), HAIR * .9, mirror=True, ao=0, occ=False, box=((0, -.2, .9), (.12, 0, 1.)))
    m = [on_surface(head, (x, -.13, z)) + A(0, .0005, 0) for x, z in ((-.017, .8745), (-.009, .8705), (0, .8692), (.009, .8705), (.017, .8745))]
    ch.add('mouth', 'skin', Tube(m, [.0024, .0030, .0033, .0030, .0024], 3), .0028, 90, rigid('head'), hexc('#a03a34'), ao=0, occ=False, box=((-.05, -.2, .84), (.05, 0, .9)))
    # 머리카락
    def hair(p):
        x, y, z = p.T; o = ell(p, (0, .010, .936), (.1545, .150, .152)); o -= .0035 * np.abs(np.sin(np.arctan2(x, -y) * 13 + z * 14))
        wav = .0042 * np.cos(x * 64 + .4) + .0035 * np.cos(x * 25); q = p.copy(); q[:, 2] += wav * (y < 0)
        d = smax(o, -ell(q, (0, -.155, .884), (.113, .125, .086)), .008); d = smax(d, .848 - .032 * sstep(-.02, .06, y) - z + .012 * np.abs(np.sin(np.arctan2(x, y) * 7)), .016); return smax(d, -ell(p, (0, .006, .930), (.128, .122, .128)), .01)
    ch.add('hair', 'hair', hair, .0045, 2600, rigid('head'), lambda p, n: mix(HAIR * .75, HAIR * 1.25, sstep(.84, .99, p[:, 2])[:, None]), dens=lambda p: np.where((p[:, 1] < -.04) & (p[:, 2] < 1.0), .12, 1), factor=3., box=((-.2, -.2, .8), (.2, .2, 1.12)), uv=uv_wrap(lambda p: (np.arctan2(p[:, 0], -p[:, 1]) / (2*PI) * 4, p[:, 2] / .3), 4))
    # 비니
    tilt = norm(A(0, .26, 1)); C0 = A(0, .01, .976)
    dome = lambda p: smin(ell(p, (0, .014, .960), (.1655, .161, .150)), ell(p, (0, .022, 1.055), (.08, .08, .052)), .07)
    def beanie(p):
        h = (p - C0) @ tilt; d = dome(p); body = smax(d, -h - .012, .01); b = smax(d - .0135, np.abs(h) - .030, .022); b = smax(b, -(d + .02), .01)
        return smax(smin(body, b, .004), -smax(ell(p, (0, .010, .945), (.146, .140, .135)), h - .02, .01), .01)
    ub = uv_wrap(lambda p: (np.arctan2(p[:, 0], -p[:, 1]) / (2*PI) * 14, (p - C0) @ tilt / .066 + (((p - C0) @ tilt) > .031) * .37), 14)
    ch.add('beanie', 'knit', beanie, .0075, 1900, rigid('head'), lambda p, n: np.repeat(RED[None], len(p), 0) * mix(.86, 1.04, sstep(-.03, .14, (p - C0) @ tilt))[:, None], uv=ub, box=((-.22, -.22, .85), (.22, .22, 1.2)))
    ch.add('pompom', 'knit', lambda p: sph(p, (0, .024, 1.142), .034), .009, 260, rigid('pompom'), CREAM, uv=uv_box(.05), box=((-.1, -.1, 1.05), (.1, .1, 1.25)), shells=dict(n=5, len=.024, mat='fur', droop=.15, root=.72, tip=1.05))
    # 목도리
    def scarf(p):
        a = np.arctan2(p[:, 0], -p[:, 1]); z = p[:, 2]; q = p.copy()
        q[:, 2] = z - .010 * np.cos(a) - .006 * np.sin(a * 2 + .6); q2 = p.copy(); q2[:, 2] = z + .012 * np.cos(a - .9) + .004 * np.sin(3 * a)
        f = .0035 * np.sin(a * 9 + z * 60) + .003 * np.sin(z * 260 + 2.2 * np.sin(a * 2))
        d1 = torus(q, (0, -.006, .808), .094, .034, sq=(1, 1.0), rz=.036) ; d2 = torus(q2, (0, -.010, .772), .108, .035, sq=(1, 1.0), rz=.037)
        return smin(d1, d2, .010) + f
    tail = [(.050, -.125, .785), (.058, -.166, .745), (.064, -.186, .69), (.070, -.196, .62), (.074, -.196, .555)]
    T0 = Tube(tail, [.03] * 5, 5)
    def ribbon(p, W=.037, H=.0115):
        _, s, _, _ = T0.coord(p); best = np.full(len(p), 1e9)
        for i in range(len(T0.P) - 1):
            a, b = T0.P[i], T0.P[i+1]; ab = norm(b - a); e1 = norm(A(0, -1, 0) - ab * (ab @ A(0, -1, 0))); e2 = np.cross(ab, e1); L = np.linalg.norm(b - a)
            v = p - a; tt = v @ ab; q = np.stack([np.abs(tt - L/2) - L/2, np.abs(v @ e2) - W + .008, np.abs(v @ e1 - .003 * np.sin((v @ e2) * 90)) - H + .008], 1); q[:, 0] = np.maximum(q[:, 0], 0)
            best = np.minimum(best, np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(np.maximum(q[:, 1], q[:, 2]), 0) - .008)
        return best
    def tailf(p):
        d = ribbon(p); e = T0.P[-1]
        for i in range(5):
            x = (i - 2) * .0148; d = smin(d, rcone(p, e + A(x, 0, .004), e + A(x * 1.12, .002, -.034), .0068, .0052), .004)
        return d
    ch.add('scarf', 'knit', scarf, .0085, 1350, lambda p: mixw({'chest': np.ones(len(p))}, {'head': np.ones(len(p))}, sstep(.755, .845, p[:, 2]) * .75), lambda p, n: np.repeat(RED[None] * A(1.0, .92, .92), len(p), 0), uv=uv_wrap(lambda p: (np.arctan2(p[:, 0], -p[:, 1]) / (2*PI) * 10, p[:, 2] / .058), 10), box=((-.2, -.25, .7), (.2, .2, .88)))
    ch.add('tail', 'knit', tailf, .006, 620, lambda p: chain_w(p, [r.pos['scarf1'], r.pos['scarf2'], T0.P[-1]], ['scarf1', 'scarf2'], .05), lambda p, n: np.repeat(RED[None] * A(1.0, .92, .92), len(p), 0) * np.where(np.abs(p[:, 2] - .572) < .008, 0, 1)[:, None] + CREAM * np.where(np.abs(p[:, 2] - .572) < .008, 1, 0)[:, None], uv=lambda P, N: np.stack([P[:, :, 0] / .058, P[:, :, 2] / .058], -1), box=((-.05, -.25, .48), (.15, -.08, .82)))
    # ---------------------------------------------------- 패딩
    B = Lathe([.342, .365, .42, .50, .58, .65, .71, .755, .80], [.156, .166, .176, .178, .170, .155, .134, .105, .088], [.143, .152, .162, .164, .154, .139, .119, .098, .082], [.0, 0, -.004, -.006, -.004, 0, .002, .002, 0], pw=2.3, cap=.024)
    ARM = Tube([SH - D * .03, SH + D * .05, EL, EL + D * .07, WR + D * .004], [.066, .069, .064, .061, .053], 5, ref=(0, -1, 0)); Z0, RB, RA = .374, .067, .058
    wrk = lambda p, s=1: (noise(p * A(16, 16, 42)) * .0035 + noise(p * A(30, 30, 60) + 9) * .0016) * s
    qb = lambda z: np.abs(np.sin(PI * (z - Z0) / RB)) ** .6
    def bodyq(p):
        d0 = B(p); b = np.where(p[:, 2] > Z0, qb(p[:, 2]), .42 + .16 * np.sin(np.arctan2(p[:, 0], p[:, 1]) * 30)); return d0, d0 - .0165 * b
    def armq(p):
        d, s, a, rr = ARM.coord(p); return ARM(p) - .0125 * np.where(s < ARM.len[-1] - .018, np.abs(np.sin(PI * s / RA)) ** .6, .25), s, a
    def trim(q, d0):
        fr = q[:, 1] < 0
        pl = smax(smax(q[:, 0] - .0205, d0 - .0185, .009), np.where(fr, .352 - q[:, 2], 1), .008)                                      # 앞여밈
        an = B.ang(q); arc = (an - .80) * .168; zz = q[:, 2] - .455 + arc * .35; pk = smax(smax(smax(np.abs(arc) - .042, np.abs(zz) - .036, .018), d0 - .0225, .010), np.where(fr, -1., 1.), .005)
        fl = smax(smax(smax(np.abs(arc) - .046, np.abs(zz - .031) - .0145, .009), d0 - .0285, .008), np.where(fr, -1., 1.), .005); return pl, np.minimum(pk, fl)
    def coat(p):
        q = p * 1; q[:, 0] = np.abs(q[:, 0]); d0, d = bodyq(q); da, _, _ = armq(q); pl, pk = trim(q, d0); d = np.minimum(d, pl); d = smin(d, pk, .003)
        roll = torus(q * A(1, 1, 1) - A(0, .03, .772) + (q[:, 1:2] * A(0, 0, .22)[None]), (0, 0, 0), .104, .026, sq=(1, .92), rz=.032); roll = smax(roll, -.015 - q[:, 1], .03); hood = smin(ell(q, (0, .140, .700), (.092, .045, .072)), roll, .045); hood -= .0032 * np.sin(q[:, 2] * 105 + 1.8 * np.cos(q[:, 0] * 18)) * sstep(.79, .72, q[:, 2]); d = smin(d, hood, .014)
        d = smin(d, da, .035); d += wrk(p); cav = ell(q, (0, 0, .325), (.148, .135, .070)); return smax(d, -cav, .010)
    def w_coat(p):
        q = p * 1; sd = np.sign(q[:, 0]); q[:, 0] = np.abs(q[:, 0]); da = ARM(q); db = B(q); s = (q - SH) @ D
        ta = sstep(.030, -.030, da - db) * sstep(-.030, .050, s); T = chain_w(p, [(0, 0, .42), (0, 0, .50), (0, 0, .60), (0, 0, .8)], ['hips', 'spine', 'chest'], .05)
        # 밑단은 허벅지를 조금 따라간다
        k = sstep(.44, .35, p[:, 2]) * .55 * sstep(.0, .06, q[:, 0]) ; W = {b: w * (1 - k) if b == 'hips' else w for b, w in T.items()}; hk = T['hips'] * k; W['thigh_L'] = hk * (sd > 0); W['thigh_R'] = hk * (sd < 0)
        AW = chain_w(q, [SH, EL, WR], ['upperarm', 'forearm'], .045, {1: 'elbow'}); W = {b: w * (1 - ta) for b, w in W.items()}
        hb = sstep(ARM.len[-1] - .050, ARM.len[-1] + .004, ARM.coord(q)[1]) * .55; AW['hand'] = AW['forearm'] * hb; AW['forearm'] = AW['forearm'] * (1 - hb)
        for b, w in AW.items(): W[b + '_L'] = w * ta * (sd > 0); W[b + '_R'] = w * ta * (sd <= 0)
        return W
    def uv_coat(P, N):
        c = P.mean(1); q = c * 1; q[:, 0] = np.abs(q[:, 0]); isa = (ARM(q) < B(q)); top = isa & (ARM.coord(q)[1] < .042); isa &= ~top; d0, dq = bodyq(q); pl, pk = trim(q, d0); ist = (np.minimum(pl, pk) < dq + .0015) & ~isa | (c[:, 1] > .09) & (c[:, 2] > .685) & ~isa | top
        def fb(p): return B.ang(p) / (2*PI) * 5, (p[:, 2] - Z0) / RB
        def fa(p): q = p * 1; q[:, 0] = np.abs(q[:, 0]); d, s, a, rr = ARM.coord(q); return a / (2*PI) * 2, s / RA
        o = np.where(isa[:, None, None], uv_wrap(fa, 2)(P.copy(), N), uv_wrap(fb, 5)(P.copy(), N)); return np.where(ist[:, None, None], np.stack([P[:, :, 0] / .3, .5 + (P[:, :, 2] - c[:, None, 2]) * 3 + c[:, None, 2] * 0], -1), o)
    def coatcol(p, n):
        q = p * 1; q[:, 0] = np.abs(q[:, 0]); seam = np.where(ARM(q) < B(q), 1, qb(q[:, 2])); c = MUST * mix(.80, 1.0, sstep(0, .6, seam))[:, None]; return c * mix(.9, 1.03, sstep(.35, .7, p[:, 2]))[:, None]
    ch.add('coat', 'coat', coat, .0055, 11500, w_coat, coatcol, uv=uv_coat, box=((-.5, -.3, .3), (.5, .3, .85)), ao=lambda p: 1 - .75 * sstep(ARM.len[-1] - .03, ARM.len[-1], ARM.coord(p * A(1, 1, 1) * np.where(p[:, :1] < 0, A(-1, 1, 1), A(1, 1, 1)))[1]), aotint=hexc('#8a4a12'), ne=.0025)
    for k in range(5):
        z = Z0 + RB * (k + .5) ; c = on_surface(coat, (0, -.17, z)); ch.add('snap', 'gloss', lambda p, c=c: ell(p, c + A(0, -.001, 0), (.0088, .0042, .0088)), .0035, 70, rigid('chest' if z > .56 else 'spine' if z > .46 else 'hips'), hexc('#7a3f10'), ao=0, occ=False, box=((-.03, -.25, .3), (.03, -.1, .8)))
    # ---------------------------------------------------- 잠옷 바지
    LEG = Tube([(.064, 0, .42), (.069, -.002, .32), (.073, .003, .235), (.0745, .006, .188), (.0745, .006, .155)], [.074, .068, .064, .060, .046], 5, ref=(-1, 0, 0))
    def leg(p):
        d = LEG(p); z = p[:, 2]; a = np.arctan2(p[:, 1], p[:, 0] - .073); f = np.exp(-((z - .205) / .035) ** 2) * .0075 * np.sin(z * 210 + 1.6 * np.sin(a + .7) + .8 * np.sin(2 * a)); return d - f - noise(p * A(20, 20, 26)) * .004
    ch.add('leg', 'pyjama', leg, .0062, 1700, lambda p: chain_w(p, [HP, KN, AN], ['thigh_L', 'shin_L'], .065, {1: 'knee_L'}), A(1, 1, 1), mirror=True, uv=uv_wrap(lambda p: ((lambda c: (c[2] / (2*PI) * 2, -p[:, 2] / .205))(LEG.coord(p))), 2), box=((-.05, -.12, .13), (.2, .12, .46)))
    # ---------------------------------------------------- 장화
    F0, F1 = A(.0745, .026, .046), A(.080, -.082, .044)
    BN = norm(A(0, -.52, -.85)); BC = A(.075, -.034, .100); p2d = A(1, 1, 0)
    shaft = Tube([(.0745, .014, .055), (.0745, .011, .11), (.0745, .008, .172)], [.052, .0555, .0585], 4)
    upper = lambda p: smin(shaft(p), smin(rcone(p, F0, F1, .047, .0515), ell(p, (.080, -.088, .060), (.050, .048, .040)), .02), .050)
    def boot(p):
        d = upper(p) - .0045 * np.abs(np.sin((p[:, 2] - .045) * PI / .064)) ** .7 * sstep(.085, .12, p[:, 2]); return smax(d + noise(p * 24) * .0018, .020 - p[:, 2], .006)
    def strap(p): return smax(smax(smax(upper(p) - .0085, -upper(p) - .004, .003), np.abs((p - BC) @ BN) - .0130, .006), .034 - p[:, 2], .006)
    def strap2(p): return smax(smax(smax(upper(p) - .0085, -upper(p) - .004, .003), np.abs((p - BC - A(0, .016, .036)) @ norm(A(0, -.25, -.97))) - .0105, .006), p[:, 1] - .045, .006)
    sole2 = lambda p, e=0.: smin(rcone(p * p2d, F0 * p2d, F1 * p2d, .0535 + e, .0600 + e), sph(p * p2d, (.078, -.03, 0), .054 + e), .02)
    def sole(p):
        z = p[:, 2]; lug = .0032 * (sstep(-.25, .25, np.sin(p[:, 1] * 300 + .4)) - .5) * (z < .015); return smax(sole2(p) + lug, np.abs(z - .0145) - .0145, .008)
    def bump(p): return smax(smax(smax(sole2(p, .001), p[:, 2] - .046, .012), .016 - p[:, 2], .004), p[:, 1] + .062 + (p[:, 2] - .03) * .5, .006)
    wb = lambda p: mixw({'foot_L': np.ones(len(p))}, {'shin_L': np.ones(len(p))}, sstep(.09, .16, p[:, 2]) * .85); bb = ((-.02, -.2, -.02), (.18, .12, .22))
    ch.add('boot', 'boot', boot, .0055, 560, wb, lambda p, n: BOOT * mix(.85, 1.1, sstep(.04, .15, p[:, 2]))[:, None], mirror=True, uv=uv_box(.09), box=bb)
    ch.add('sole', 'boot', sole, .0045, 420, rigid('foot_L'), SOLE, mirror=True, uv=uv_box(.2), box=bb)
    ch.add('bump', 'boot', bump, .0045, 130, rigid('foot_L'), BOOT * .55, mirror=True, uv=uv_box(.07), box=bb)
    ch.add('strap', 'boot', strap, .0038, 170, wb, hexc('#d9402f'), mirror=True, uv=uv_box(.05), box=bb); ch.add('strap2', 'boot', strap2, .0038, 170, wb, hexc('#d9402f'), mirror=True, uv=uv_box(.05), box=bb)
    ch.add('cuff', 'boot', lambda p: torus(p, (.0745, .007, .172), .049, .0145, rz=.017), .009, 200, lambda p: mixw({'foot_L': np.ones(len(p))}, {'shin_L': np.ones(len(p))}, .85), CREAM, mirror=True, uv=uv_box(.055), box=((-.02, -.1, .13), (.18, .12, .22)), shells=dict(n=4, len=.017, mat='fur', droop=.45, root=.62, tip=1.04))
    # ---------------------------------------------------- 벙어리장갑
    H = np.stack([D, A(0, -1, 0), np.cross(D, A(0, -1, 0))], 1); hp = lambda x, y, z: WR + H @ A(x, y, z)
    def mitt(p):
        d = ell(p, hp(.055, -.004, .002), (.052, .044, .030), H); d = smin(d, ell(p, hp(.088, -.008, .010), (.038, .039, .027), H), .03); d = smin(d, rcone(p, hp(.030, .034, .004), hp(.070, .062, .014), .0165, .0180), .012)
        q = (p - WR) @ H; c = np.sqrt((q[:, 1] / 1.08) ** 2 + (q[:, 2] / .92) ** 2) - .0345 - .0014 * np.sin(np.arctan2(q[:, 2], q[:, 1]) * 16); c = smax(c, np.abs(q[:, 0] - .000) - .0225, .014); return smin(d, c, .006)
    MR = RED * A(1.06, .9, .9)
    ch.add('mitten', 'knit', mitt, .0052, 1150, lambda p: mixw({'hand_L': np.ones(len(p))}, {'forearm_L': np.ones(len(p))}, sstep(.012, -.02, (p - WR) @ D) * .6), lambda p, n: np.where((np.abs((p - WR) @ D - .001) < .0225)[:, None], MR * .82, MR), mirror=True, uv=lambda P, N: (lambda q, ax: np.stack([np.where(ax[:, None], q[:, :, 1], q[:, :, 2]) / .05, q[:, :, 0] / .05], -1))((P - WR) @ H, np.abs(N @ H)[:, 2] > np.abs(N @ H)[:, 1]), box=((.2, -.12, .35), (.5, .12, .6)))
    ch.nodes.append(dict(name='hold', bone='chest', pos=A(0, -.166, .600), R=RX(90) @ RZ(180)))
    if anim: clips(ch)
    smile(ch, head, e0, en, ex, ez, SKIN)
    return ch

# ------------------------------------------------------------ 웃는 얼굴 (모프 smile)
def smile(ch, head, e0, en, ex, ez, SKIN):
    """q.M = (자리, 법선): smile=1 일 때의 모양. 0 이면 원래 얼굴 그대로다."""
    part = lambda n: [q for q in ch.parts if q.name == n]; hq = part('head')[0]
    def disp(p):                                              # 볼이 올라가고 턱이 조금 내려간다
        x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; fr = sstep(-.02, -.07, y); g = np.exp(-((x - .069) / .028) ** 2 - ((z - .887) / .022) ** 2) * fr; j = np.exp(-(x / .034) ** 2 - ((z - .846) / .018) ** 2) * fr
        return g[:, None] * (norm(grad(head, p, .002)) * .0062 + A(0, 0, .0062)) + j[:, None] * A(0, -.0010, -.0030)
    def vn(P, T): fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P); [np.add.at(N, T[:, k], fn) for k in range(3)]; return norm(N)
    HP = hq.P + disp(hq.P); HN = vn(HP, hq.T); hq.M = (HP, norm(hq.N + HN - vn(hq.P, hq.T)))
    F = HP[hq.T]; F = F[(F[:, :, 1] < -.03).all(1)]; FN = hq.M[1][hq.T][(HP[hq.T][:, :, 1] < -.03).all(1)]
    def surf(x, z):                                           # 웃는 얼굴 메시 위의 점과 법선 (앞에서 본 x, z)
        P = np.zeros((len(x), 3)); N = np.zeros((len(x), 3)); a, b, c = F[:, 0], F[:, 1], F[:, 2]; de = (b[:, 0] - a[:, 0]) * (c[:, 2] - a[:, 2]) - (c[:, 0] - a[:, 0]) * (b[:, 2] - a[:, 2]); ok = np.abs(de) > 1e-12
        for i in range(len(x)):
            u = ((x[i] - a[:, 0]) * (c[:, 2] - a[:, 2]) - (c[:, 0] - a[:, 0]) * (z[i] - a[:, 2])) / np.where(ok, de, 1); v = ((b[:, 0] - a[:, 0]) * (z[i] - a[:, 2]) - (x[i] - a[:, 0]) * (b[:, 2] - a[:, 2])) / np.where(ok, de, 1)
            h = np.nonzero(ok & (u > -1e-6) & (v > -1e-6) & (u + v < 1 + 1e-6))[0]; y = a[h, 1] + u[h] * (b[h, 1] - a[h, 1]) + v[h] * (c[h, 1] - a[h, 1]); k = y.argmin(); h = h[k]; P[i] = x[i], y[k], z[i]; N[i] = FN[h, 0] * (1 - u[h] - v[h]) + FN[h, 1] * u[h] + FN[h, 2] * v[h]
        return P, norm(N)
    # 눈: 타원 -> 위로 볼록한 초승달
    c0 = e0 + en * .0005; Fe = frame(A(1, 0, 0), en); W, H, TH = .0190, .0135, .0037
    for q in part('eye'):
        l = (q.P0 - c0) @ Fe; up = Fe[:, 2] * (1 if Fe[2, 2] > 0 else -1); a = np.clip(l[:, 0] / .0128, -1, 1); b = (q.P0 - c0) @ up / .0165; c = l[:, 1] / .0068; r = np.maximum(np.hypot(b, c), 1e-4); b, c = b / r, c / r; th = TH * np.maximum(1 - a * a, 0) ** .30
        nx, nz = 2 * H * a / W, np.ones(len(a)); L = np.hypot(nx, nz); nx, nz = nx / L, nz / L; x = ex + .0005 + a * W + nx * b * th; z = ez + .0085 - H * a * a + nz * b * th
        P, N = surf(x, z); m = A(q.sd, 1, 1); q.M = ((P + N * (.0008 + c * th * .85)[:, None]) * m, norm(N * c[:, None] + np.stack([nx * b, b * 0, nz * b], 1) + N * .15) * m)
    for q in part('hl0') + part('hl1'): c = q.P.mean(0); q.M = (c + A(0, .020, 0) + (q.P - c) * .05, q.N)
    # 입: 가는 선은 넓은 웃음선(윗입술)이 되고, 그 속에 접어 둔 입속·이·혀가 펼쳐진다
    MX = np.array([-.017, -.009, 0, .009, .017]); MZ = np.array([.8745, .8705, .8692, .8705, .8745]); MR = np.array([.0024, .0030, .0033, .0030, .0024]); WL = .0375; top = lambda x: .8765 + .0150 * np.abs(x / WL) ** 2.1
    q = part('mouth')[0]; xc = np.clip(q.P[:, 0], -.017, .017); ax = np.stack([xc, np.interp(xc, MX, [on_surface(head, (x, -.13, z))[1] + .0005 for x, z in zip(MX, MZ)]), np.interp(xc, MX, MZ)], 1); n0 = norm(q.P - ax); nf = norm(grad(head, ax, .002)); v = n0[:, 2]; f = (n0 * nf).sum(1); s = np.clip(q.P[:, 0] / .0194, -1, 1)
    rr = .0023 * (1 - .25 * s * s); x = s * WL; P, N = surf(x, top(x) + v * rr); q.M = (P + N * (.0006 + np.clip(f, -1, 1) * rr * .9)[:, None], norm(N * (f + .15)[:, None] + A(0, 0, 1) * v[:, None]))
    WI = .0325; bot = lambda x: top(x) - .0200 * np.maximum(1 - (x / WI) ** 2, 0) ** .62
    def flap(name, ks, js, xz, off, col):
        """ks x js 격자. 평소에는 입 선(관) 안에 납작하게 접혀 있다"""
        K, J = np.meshgrid(ks, js, indexing='ij'); K, J = K.ravel(), J.ravel(); x, z = xz(K, J); P, N = surf(x, z); x0 = x / WI * .0140; z0 = np.interp(x0, MX, MZ) + (J - .5) * .0010; y0 = np.interp(x0, MX, [on_surface(head, (x_, -.13, z_))[1] + .0005 for x_, z_ in zip(MX, MZ)]) + .0002
        m = len(js); T = [t for i in range(len(ks) - 1) for j in range(m - 1) for t in ((i*m+j, (i+1)*m+j, (i+1)*m+j+1), (i*m+j, (i+1)*m+j+1, i*m+j+1))]; T = np.array(T); M = P + N * off; fn = np.cross(M[T[:, 1]] - M[T[:, 0]], M[T[:, 2]] - M[T[:, 0]]); T = T[np.linalg.norm(fn, axis=1) > 1e-10]; fn = np.cross(M[T[:, 1]] - M[T[:, 0]], M[T[:, 2]] - M[T[:, 0]]).sum(0)
        if fn[1] > 0: T = T[:, ::-1]
        g = Geo(); g.P = np.stack([x0, y0, z0], 1); g.N = N; g.T = T; ch.add(name, 'skin', None, 0, 0, rigid('head'), col, geo=g, occ=False, ao=0); ch.parts[-1].M = (M, N)
    cs = lambda n, w=1.: np.sin(np.linspace(-PI / 2, PI / 2, n)) * w
    flap('grin', cs(15), np.linspace(0, 1, 5), lambda k, j: (k * WI, bot(k * WI) + (top(k * WI) - bot(k * WI)) * j), .0009, hexc('#7a2230'))
    flap('teeth', cs(11), np.linspace(0, 1, 3), lambda k, j: (k * WI * .84, top(k * WI * .84) - .0062 * np.maximum(1 - k * k, 0) ** .35 * (1 - j)), .0014, hexc('#fff4e4'))
    flap('tongue', cs(9), np.linspace(0, 1, 4), lambda k, j: (k * .0155, bot(k * .0155) + .0006 + .0085 * np.maximum(1 - k * k, 0) ** .5 * j), .0014, hexc('#f4837e'))
    ch.export = lambda path: export_smile(ch, path)

def export_smile(ch, path, mats=('skin', 'gloss')):
    """평소처럼 내보낸 뒤, 얼굴이 든 재질만 face 메시로 옮기고 모프를 붙인다"""
    # 얼굴 메시만 떼어 내면 위치 양자화 눈금이 달라져 0.1 mm 씩 어긋난다. 몸 전체 상자의 두 구석에 넓이 0 인 삼각형을 두고, 상자 한가운데를 원점으로 옮겨(뼈 행렬로 되돌림) 예전과 똑같은 눈금을 쓴다
    ao = [q.ao for q in ch.parts]; [setattr(q, 'ao', 0) for q in ch.parts]; Z = np.concatenate([r[0] for r in ch.assemble('body').values()]); [setattr(q, 'ao', o) for q, o in zip(ch.parts, ao)]
    g = Geo(); g.P = np.stack([Z.min(0), Z.max(0)]); g.N = np.array([[0, 0, 1.], [0, 0, 1.]]); g.T = np.array([[0, 1, 1]]); ch.add('fit', 'skin', None, 0, 0, rigid('root'), A(1, 1, 1), geo=g, occ=False, ao=0); f32 = lambda P: np.asarray(P @ C4.T, np.float32).astype(float); zc = f32(g.P).mean(0)
    Char.export(ch, path); b = open(path, 'rb').read(); n = struct.unpack_from('<I', b, 12)[0]; G = Glb(); G.j = json.loads(b[20:20 + n]); G.b = bytearray(b[28 + n:]); j = G.j
    keep = [(q, q.P, q.N, q.ao) for q in ch.parts]; sel = [q for q in ch.parts if q.mat in mats and q.node == 'body']; al = ch.parts; ch.parts = sel; R = []
    for q in sel: q.ao = 0
    R.append(ch.assemble('body'))
    for q in sel: q.P, q.N = getattr(q, 'M', (q.P, q.N))
    R.append(ch.assemble('body')); ch.parts = al
    for q, P, N, ao in keep: q.P, q.N, q.ao = P, N, ao
    bm = next(m for m in j['meshes'] if m['name'] == ch.name + '_body'); fp = []
    for m in mats:
        mi = next(i for i, x in enumerate(j['materials']) if x['name'] == ch.name + '_' + m); pr = next(p for p in bm['primitives'] if p['material'] == mi); bm['primitives'].remove(pr); (P0, N0), (P1, N1) = R[0][m][:2], R[1][m][:2]
        assert len(P0) == j['accessors'][pr['attributes']['POSITION']]['count']; dn = np.clip(N1 - N0, -1, 1); dn[np.abs(dn).max(1) < 1e-6] = 0
        pr['attributes']['POSITION'] = G.acc(f32(P0) - zc, 'VEC3', 5126, 34962, True); pr['targets'] = [dict(POSITION=G.acc((P1 - P0) @ C4.T, 'VEC3', 5126, 34962, True), NORMAL=G.acc(dn @ C4.T, 'VEC3', 5126, 34962))]; fp.append(pr)
    ibm = np.zeros((len(ch.rig.names), 16))
    for i, nm in enumerate(ch.rig.names): M = np.eye(4); M[:3, 3] = zc - C4 @ ch.rig.pos[nm]; ibm[i] = M.T.reshape(-1)
    j['skins'].append(dict(name=ch.name + '_face', joints=list(range(len(ibm))), skeleton=0, inverseBindMatrices=G.acc(ibm, 'MAT4', 5126)))
    j['meshes'].append(dict(name=ch.name + '_face', primitives=fp, weights=[0.], extras=dict(targetNames=['smile']))); j['nodes'].append(dict(name='face', mesh=len(j['meshes']) - 1, skin=1)); next(x for x in j['nodes'] if x['name'] == ch.name)['children'].append(len(j['nodes']) - 1)
    G.save(path); print('smile', [(j['materials'][p['material']]['name'], j['accessors'][p['indices']]['count'] // 3) for p in fp], os.path.getsize(path))

def clips(ch):
    r = ch.rig; ch.tip = -.128; ch.heel = .072
    def face(po, t, blinks):
        s = 1.
        for b in blinks: s = min(s, 1 - .92 * math.exp(-((t - b) / .055) ** 2))
        po.scl['eyes'] = A(1, s, 1)
    def dangle(po, a, b=0, c=0):
        """목도리 꼬리와 방울: 앞뒤 a, 옆 b"""
        po.R['scarf1'] = po.rot('chest') @ RX(a) @ RY(b); po.R['scarf2'] = po.rot('chest') @ RX(a * 1.7 + c) @ RY(b * 1.8); po.R['pompom'] = po.rot('head') @ RX(-a * .8 - c) @ RY(-b)
    def body(po, hz=0, hy=0, hx=0, hip=np.eye(3), lean=0, side=0, twist=0, head=np.eye(3)):
        po.off['hips'] = A(hx, hy, hz); po.R['hips'] = hip; po.R['spine'] = hip @ RZ(twist * .4) @ RY(side * .4) @ RX(lean * .4); po.R['chest'] = hip @ RZ(twist) @ RY(side) @ RX(lean); po.R['neck'] = slerpR(po.R['chest'], head, .5); po.R['head'] = head
    def hugarms(po, br=0):
        Rc = po.rot('chest')
        for sd in (1, -1):
            po.off['upperarm' + ('_L' if sd > 0 else '_R')] = Rc @ A(-.004 * sd, -.020, -.004); armC(po, sd, (.206, -.140, .580 - .010 * sd), (1, .30, -.55), (-.42, -1, .10), (-1, .42, 0))   # 양옆 테두리를 감싸 쥔다. 낙서가 다 보인다
    def armC(po, sd, w, pole, fing, palm):
        """가슴 기준 좌표 (쉬는 자세 공간)"""
        R = po.rot('chest'); c = po.at('chest'); f = lambda v: R @ (A(v[0] * sd, v[1], v[2])); ch.arm(po, sd, c + R @ (A(w[0] * sd, w[1], w[2]) - r.pos['chest']), f(pole), f(fing), f(palm))
    REST = dict(w=(.250, -.030, .512), pole=(.35, 1, -.1), fing=(.30, -.18, -1), palm=(-1, -.15, -.2))
    def rest(po, sd, dx=0, dy=0, dz=0): k = REST; armC(po, sd, (k['w'][0]+dx, k['w'][1]+dy, k['w'][2]+dz), k['pole'], k['fing'], k['palm'])
    def swing(po, sd, a, fwd=.12, up=.03, out=0.):
        armC(po, sd, (.255 + out - .02 * max(a, 0), -.045 - fwd * a, .515 + up * abs(a) + .05 * max(a, 0)), (.5, 1, -.35), (.28 - .35 * max(a, 0), -.25 - .6 * a, -1 + .3 * max(a, 0)), (-1, -.1, -.3))
    def gait(po, ph, S, duty, hgt, heel, toeup, w=.0):
        for sd, o in ((1, 0.), (-1, .5)):
            p = (ph + o) % 1
            if p < duty: u = p / duty; y = -S/2 + S * u; h = 0; he = mix(-toeup * (1 - sstep(0, .18, u)), 0, 1) + heel * .75 * sstep(.62, 1, u)
            else: u = (p - duty) / (1 - duty); y = S/2 - S * sstep(0, 1, u); h = hgt * math.sin(PI * u ** .85) ** 1.2; he = heel * .75 * (1 - sstep(.15, .7, u)) - toeup * sstep(.65, 1, u)
            ch.foot(po, sd, w, y, he, h, yaw=6, pole=(.18 * sd, -1, .15))
    def walk_snow(po, ph):
        b = abs(math.sin(2 * PI * ph + .5)); body(po, hz=-.022 + .016 * C2(2 * ph + .25), hx=.012 * S2(ph + .02), hip=RZ(7 * C2(ph)) @ RY(-3.5 * S2(ph)) @ RX(3), lean=11 + 2 * S2(2 * ph), side=5 * S2(ph), twist=-10 * C2(ph), head=RZ(-3 * C2(ph)) @ RY(2 * S2(ph)) @ RX(6 + 2.5 * S2(2 * ph + .2)))
        gait(po, ph, .20, .56, .150, 26, 14, w=.004)
        for sd in (1, -1): swing(po, sd, -sd * C2(ph) * .9, out=.03)
        dangle(po, -9 + 5 * S2(2 * ph + .15), 6 * S2(ph - .1), 3 * S2(2 * ph)); face(po, ph, [.62])
    def run_snow(po, ph):
        body(po, hz=-.010 + .030 * C2(2 * ph + .28), hx=.008 * S2(ph), hip=RZ(11 * C2(ph)) @ RY(-3 * S2(ph)) @ RX(8), lean=20 + 3 * S2(2 * ph), side=4 * S2(ph), twist=-16 * C2(ph), head=RZ(-3 * C2(ph)) @ RX(4 + 4 * S2(2 * ph + .2)))
        gait(po, ph, .30, .40, .145, 48, 16)
        for sd in (1, -1):
            a = -sd * C2(ph); armC(po, sd, (.235 - .03 * max(a, 0), -.075 - .15 * a, .575 + .05 * a), (.7, 1, -.5), (-.25 - .1 * a, -.75, .20 + .4 * a), (-.65, .05, -.8))
        dangle(po, -26 + 11 * S2(2 * ph + .1), 9 * S2(ph - .1), 8 * S2(2 * ph)); face(po, ph, [])
    def look(po, t):
        yaw = keys(t, (0, 0), (.25, 0), (.75, 38), (1.15, 38), (1.75, -40), (2.05, -40), (2.35, -10), (2.6, -6), (3.2, -6)); pit = keys(t, (0, 2), (.75, 4), (1.75, 3), (2.35, 5), (2.62, 14), (2.72, 20), (3.2, 18))
        n = sstep(2.35, 2.6, t); hop = math.exp(-((t - 2.60) / .09) ** 2); br = math.sin(t * 2.6) * .003
        body(po, hz=-.004 + br - .012 * n + .020 * hop, hx=.012 * math.sin(math.radians(yaw)), hip=RZ(yaw * .22), lean=2 + 9 * n - 4 * hop, side=-yaw * .05, twist=yaw * .32, head=RZ(yaw) @ RY(-yaw * .10) @ RX(pit - 6 * hop))
        for sd in (1, -1):
            ch.foot(po, sd, .006, 0, 10 * hop + 14 * sstep(18, 38, yaw * -sd), 0, yaw=8)
            u = n; armC(po, sd, tuple(mix(A(.250, -.030, .512), A(.225, -.115, .565) + A(0, 0, .02) * hop, u)), (.5, 1, -.3), tuple(mix(A(.30, -.18, -1), A(-.30, -.75, -.05), u)), tuple(mix(A(-1, -.15, -.35), A(-.55, .05, -.85), u)))
        dangle(po, -5 * n + 10 * hop, yaw * .10 * math.cos(t * 3)); face(po, t, [.45, 1.45, 2.5])
    K = dict(hz=-.205, hy=.022)
    def kneel_legs(po, k, spread=1.0):
        """k: 0 서기 -> 1 무릎 꿇기"""
        for sd in (1, -1):
            S = '_L' if sd > 0 else '_R'; an0 = r.pos['foot'+S]; an1 = A(.066 * sd, .080, .094); a = mix(0, 142, k); an = mix(an0, an1, k) + A(0, .0, .055 * math.sin(PI * k)); ch.leg(po, sd, an, RZ(5 * sd) @ RX(a), pole=(.16 * sd, -1, mix(0, -.45, k)), toe=RZ(5 * sd) @ RX(a - 12 * k))
    def kneel(po, t):
        k = sstep(.08, .52, t); b = math.exp(-max(0, t - .52) / .10) * math.sin(max(0, t - .52) * 26) * (t > .52); f = sstep(.50, 1.05, t); pr = math.exp(-((t - 1.18) / .10) ** 2)
        body(po, hz=K['hz'] * k + .010 * b - .012 * f, hy=K['hy'] * k - .020 * f, hip=RX(mix(0, 6, k) + 14 * f), lean=mix(0, 12, sstep(.0, .3, t)) + 26 * f - 4 * b + 1.5 * pr, head=RX(mix(4, 16, k) + 18 * f - 3 * b) @ RZ(0) @ RY(5 * f)); kneel_legs(po, k)
        for sd in (1, -1):
            out = math.sin(PI * min(1, t / .62)); c0 = A(.250 * sd, -.030, .512); g = A(.212 * sd, -.318, .082 - .008 * pr)
            Rc = po.rot('chest'); w0 = po.at('chest') + Rc @ (c0 + A(.05 * sd, -.05, .06) * out - r.pos['chest']); u = sstep(.42, 1.10, t); w = mix(w0, g, u) + A(.03 * sd, 0, .05) * math.sin(PI * u)
            ch.arm(po, sd, w, (.8 * sd, .7, .15 + .2 * u), mix(Rc @ A(.35 * sd, -.3, -1), A(-.18 * sd, -1, -.18), u), mix(Rc @ A(-1 * sd, -.15, -.2), A(-1 * sd, .15, -.15), u))
        dangle(po, -13 * f - 4 * k + 14 * b, 5 * f, 6 * f); face(po, t, [.35, 1.45])
    def hug(po, ph):
        s = S2(ph); br = S2(2 * ph) * .5
        body(po, hz=K['hz'] - .002 + .002 * br, hy=K['hy'] - .004, hx=.008 * s, hip=RX(4) @ RY(2.5 * s), lean=9 + 1.2 * br, side=4.5 * s, twist=2 * s, head=RY(9 + 5 * S2(ph - .06)) @ RX(24 + 1.6 * br) @ RZ(6)); kneel_legs(po, 1)
        hugarms(po)
        dangle(po, -2 - 1 * br, 3 * s); face(po, ph, [.18, .72]); po.R['scarf1'] = po.rot('chest') @ RX(-4) @ RY(-10); po.R['scarf2'] = po.R['scarf1']
    def carry_walk(po, ph):
        body(po, hz=-.012 + .012 * C2(2 * ph + .25), hx=.010 * S2(ph + .02), hip=RZ(5 * C2(ph)) @ RY(-3 * S2(ph)) @ RX(-1), lean=-3 + 1.5 * S2(2 * ph), side=5 * S2(ph), twist=-3 * C2(ph), head=RY(4 + 3 * S2(ph)) @ RX(12 + 2 * S2(2 * ph + .2)))
        gait(po, ph, .15, .60, .070, 22, 10, w=.006)
        hugarms(po)
        dangle(po, -2, 3 * S2(ph)); po.R['scarf1'] = po.rot('chest') @ RX(-4) @ RY(-10 + 3 * S2(ph)); po.R['scarf2'] = po.R['scarf1']; face(po, ph, [.4])
    ch.moving = ('upperarm_L', 'upperarm_R'); ch.clips = [('walk_snow', .9, 1, walk_snow), ('look', 3.2, 0, look), ('run_snow', .6, 1, run_snow), ('kneel', 1.8, 0, kneel), ('hug', 3.0, 1, hug), ('carry_walk', 1.0, 1, carry_walk)]

if __name__ == '__main__':
    t0 = time.time(); c = build(); c.export(OUT + '/kid_raw.glb'); print('sec', round(time.time() - t0, 1))
