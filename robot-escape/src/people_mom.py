from people import *

def build(anim=True):
    ch = Char('mom'); r = ch.rig
    # ---------------------------------------------------- 뼈
    r.add('root', None, (0, 0, 0)).add('hips', 'root', (0, 0, .82)).add('spine', 'hips', (0, 0, .93)).add('chest', 'spine', (0, 0, 1.07)).add('neck', 'chest', (0, .010, 1.268)).add('head', 'neck', (0, .006, 1.32))
    HS, HC = 1.17, A(0, .006, 1.338); hx = lambda *v: HC + HS * (A(*v) - HC)
    r.add('eyes', 'head', hx(0, -.105, 1.450)).add('bun', 'head', hx(0, .105, 1.405)).add('strand', 'head', hx(0, -.03, 1.50)).add('belt1', 'hips', (.045, -.150, .965)).add('belt2', 'belt1', (.055, -.175, .80))
    SH = A(.142, .006, 1.195); D = norm(A(.67, 0, -.742)); EL = SH + D * .235; WR = EL + D * .205
    HP = A(.086, 0, .785); KN = A(.092, -.012, .43); AN = A(.096, .022, .095); TO = A(.102, -.095, .03)
    add_limbs(ch, .82, HP, KN, AN, TO, SH, EL, WR)
    # ---------------------------------------------------- 재질
    sh = tex_sherpa(512, 21, 23); hr = tex_hair(); wv = tex_weave(); fur = tex_fur(256, 1.45, 8); 
    ch.tex = dict(she_c=sh['c'], she_n=sh['n'], hair_c=hr['c'], hair_n=hr['n'], weave_n=wv['n'], fur_c=fur['c'], stripe=tex_stripes(srgb('#9fc3ea'), srgb('#f3f8ff'), 256, 4, .13), grain_n=tex_grain()['n'])
    ch.mat('skin', .50); ch.mat('robe', .96, c='she_c', n='she_n', ns=.9); ch.mat('hair', .46, c='hair_c', n='hair_n', ns=.8); ch.mat('pyjama', .85, c='stripe', n='weave_n', ns=.7); ch.mat('felt', .92, n='grain_n', ns=.5)
    ch.mat('fur', .95, c='fur_c', mask=True); ch.mat('gloss', .12); ch.mat('glass', .06, color=(.80, .93, 1.), alpha=.34, double=True); ch.mat('water', .05, color=(.55, .82, .95), alpha=.62)
    CREAM = hexc('#f7e8cf'); SKIN = hexc('#fdceac'); BLUSH = hexc('#ff9a86'); HAIR = hexc('#43291f'); ROSE = hexc('#eda3a0'); SOLE = hexc('#e9d9c2')
    # ---------------------------------------------------- 머리
    ch.xf = (HS, HC); Hc = A(0, .004, 1.455)
    def head(p):
        q = p * 1; q[:, 0] = np.abs(q[:, 0]); d = ell(q, Hc, (.118, .113, .122)); d = smin(d, ell(q, (.045, -.050, 1.410), (.058, .057, .051)), .06); d = smin(d, ell(q, (0, -.060, 1.374), (.041, .046, .040)), .05)
        d = smin(d, ell(q, (0, -.1115, 1.4195), (.0115, .0115, .0105)), .012); ear = ell(q, (.119, .014, 1.436), (.0135, .024, .032), RZ(-22)); ear = smax(ear, -ell(q, (.133, .004, 1.440), (.010, .014, .020)), .006); return smin(d, ear, .008)
    def skincol(p, n):
        c = np.repeat(SKIN[None], len(p), 0); b = np.exp(-((np.abs(p[:, 0]) - .062) / .022) ** 2 - ((p[:, 2] - 1.4105) / .015) ** 2) * (p[:, 1] < -.03); c = mix(c, BLUSH, (b * .62)[:, None])
        k = np.exp(-(np.linalg.norm(p - A(0, -.122, 1.4205), axis=1) / .014) ** 2) + np.exp(-(np.linalg.norm(p * A(1, 1, 1) - A(.128, .01, 1.436) * np.where(p[:, :1] < 0, A(-1, 1, 1), A(1, 1, 1)), axis=1) / .022) ** 2); return mix(c, BLUSH, (np.clip(k, 0, 1) * .3)[:, None])
    ch.add('head', 'skin', head, .0065, 1500, rigid('head'), skincol, dens=lambda p: np.where((p[:, 1] < -.02) & (p[:, 2] < 1.52) | (np.abs(p[:, 0]) > .112), .35, 1), factor=3., box=((-.2, -.2, 1.3), (.2, .2, 1.62)), aotint=hexc('#dd9478'))
    ch.xf = None
    ch.add('neck', 'skin', lambda p: Tube([(0, .012, 1.20), (0, .010, 1.27), (0, .006, 1.35)], [.064, .050, .054], 3)(p), .012, 120, lambda p: mixw({'chest': np.ones(len(p))}, {'head': np.ones(len(p))}, sstep(1.24, 1.34, p[:, 2])), SKIN, box=((-.1, -.1, 1.1), (.1, .1, 1.45)), aotint=hexc('#dd9478'), ao=.6)
    ch.xf = (HS, HC)
    ex, ez = .0435, 1.4430; e0 = on_surface(head, (ex, -.12, ez)); en = norm(grad(head, e0[None]))[0]; FE = frame(A(1, 0, 0), en)
    ch.add('eye', 'gloss', lambda p: ell(p, e0, (.0108, .0058, .0135), FE), .0026, 110, rigid('eyes'), hexc('#1d1210'), mirror=True, ao=0, occ=False, box=((0, -.2, 1.4), (.1, .0, 1.5)))
    for sd in (1, -1):
        c = on_surface(head, (ex * sd + .0035, -.12, ez + .0010)) + A(0, -.0052, 0); ch.add('hl', 'gloss', lambda p, c=c: ell(p, c, (.0026, .002, .0026)), .001, 24, rigid('eyes'), A(1, 1, 1), ao=0, occ=False, box=((-.06, -.2, 1.42), (.06, -.05, 1.48)))
    # 졸린 눈꺼풀: 눈 위쪽을 덮는 살색 덮개와 속눈썹 줄
    lidn = norm(A(.05, 0, 1.)); lidc = e0 + A(0, 0, .0060)
    lid = lambda p: smax(ell(p, e0, (.0132, .0080, .0158), FE), (lidc - p) @ lidn, .0022)
    ch.add('lid', 'skin', lid, .0024, 120, rigid('head'), SKIN * A(.97, .90, .88), mirror=True, ao=0, occ=False, box=((0, -.2, 1.42), (.1, .0, 1.5)))
    lp = [on_surface(lambda p: np.minimum(head(p), lid(p)), (x, -.12, z)) + A(0, -.0002, 0) for x, z in ((ex - .0130, ez + .0058), (ex, ez + .0064), (ex + .0110, ez + .0050), (ex + .0140, ez + .0034))]
    ch.add('lash', 'gloss', Tube(lp, [.0011, .0018, .0020, .0008], 3), .0018, 60, rigid('head'), hexc('#2a1713'), mirror=True, ao=0, occ=False, box=((0, -.2, 1.42), (.1, .0, 1.5)))
    b = [on_surface(head, (x, -.12, z)) + A(0, -.0008, 0) for x, z in ((.028, 1.4785), (.044, 1.4815), (.061, 1.4755))]
    ch.add('brow', 'hair', Tube(b, [.0017, .0026, .0015], 3), .0026, 70, rigid('head'), HAIR * 1.2, mirror=True, ao=0, occ=False, box=((0, -.2, 1.44), (.1, 0, 1.5)))
    m = [on_surface(head, (x, -.12, z)) + A(0, .0004, 0) for x, z in ((-.0125, 1.3930), (-.006, 1.3906), (0, 1.3898), (.006, 1.3906), (.0125, 1.3930))]
    ch.add('mouth', 'skin', Tube(m, [.0018, .0026, .0029, .0026, .0018], 3), .0022, 90, rigid('head'), hexc('#b3564a'), ao=0, occ=False, box=((-.05, -.2, 1.37), (.05, 0, 1.42)))
    # 머리카락: 가르마, 귀 뒤로 넘긴 옆머리, 느슨한 낮은 번
    BUN = A(.004, .142, 1.392)
    def hair(p):
        x, y, z = p.T; ax = np.abs(x); th = np.arctan2(x, z - 1.44); o = ell(p, (0, .012, 1.460), (.1295, .1265, .1345)); o -= .0022 * np.sin(y * 150 + 5 * np.sin(th * 2.2) + 2 * np.sin(th * 7)) * sstep(.10, .5, np.abs(th))
        o += .0055 * np.exp(-((x - .012) / .007) ** 2) * (z > 1.5)                                         # 가르마
        q = p * 1; q[:, 0] = x - .012; hl = ell(q * np.where(x[:, None] > .012, A(.90, 1, 1), A(1, 1, 1)), (.0, -.150, 1.418), (.084, .125, .094)); d = smax(o, -hl, .012)
        d = smax(d, -smax(ell(p * np.where(x[:, None] < 0, A(-1, 1, 1), A(1, 1, 1)), (.132, .006, 1.420), (.036, .040, .044)), -(ax - .09), .01), .010); d = smax(d, 1.362 + .055 * sstep(.05, -.09, y) - z, .016)
        s_ = (p - BUN); an = np.arctan2(s_[:, 2], s_[:, 0]); rr = np.hypot(s_[:, 0], s_[:, 2]); bn = ell(p, BUN, (.062, .050, .057)) - .0045 * np.sin(an * 1 + rr * 210) * sstep(.008, .02, rr) - .002 * np.sin(an * 9 + rr * 60)
        return smin(d, bn, .012)
    hw = lambda p: (lambda t: {'head': 1 - t, 'bun': t})(sstep(.112, .150, p[:, 1]) * sstep(1.47, 1.44, p[:, 2]))
    ch.add('hair', 'hair', hair, .006, 1700, hw, lambda p, n: mix(HAIR * .80, HAIR * 1.25, sstep(1.36, 1.58, p[:, 2])[:, None]), box=((-.2, -.2, 1.28), (.2, .24, 1.65)), uv=lambda P, N: np.stack([P[:, :, 1] / .16, np.abs(np.arctan2(np.abs(P[:, :, 0]) + .02, P[:, :, 2] - 1.42)) * .5], -1))
    loose = [([(.046, -.062, 1.556), (.082, -.092, 1.514), (.106, -.088, 1.44), (.099, -.082, 1.385), (.106, -.078, 1.345)], [.006, .0078, .0068, .0048, .0014]), ([(-.030, -.066, 1.562), (-.074, -.098, 1.520), (-.103, -.092, 1.455), (-.101, -.090, 1.41), (-.108, -.084, 1.372)], [.006, .0075, .0062, .0042, .0012]),
             ([(.02, .165, 1.43), (.035, .205, 1.455), (.045, .222, 1.44)], [.005, .0035, .001]), ([(-.03, .16, 1.36), (-.045, .185, 1.325), (-.040, .195, 1.295)], [.006, .004, .001]), ([(.045, .10, 1.36), (.052, .115, 1.32), (.047, .118, 1.285)], [.006, .004, .001])]
    for i, (pt, rr) in enumerate(loose): ch.add('loose%d' % i, 'hair', Tube(pt, rr, 4), .0036, 110, rigid('strand' if i < 2 else 'bun'), HAIR * 1.1, ao=.5, occ=False, box=((-.2, -.2, 1.25), (.2, .26, 1.62)), uv=uv_box(.12))
    ch.xf = None
    # ---------------------------------------------------- 가운
    HEM = .275
    RB = Lathe([HEM - .03, HEM, .40, .60, .80, .905, .965, 1.03, 1.11, 1.17, 1.22, 1.262, 1.30], [.250, .250, .240, .222, .203, .182, .170, .175, .182, .178, .150, .098, .066], [.216, .216, .206, .190, .174, .154, .141, .144, .148, .140, .116, .084, .066], [.01, .01, .008, .006, .006, .004, .002, 0, 0, .002, .004, .006, .008], pw=2.15, cap=.02)
    ARM = Tube([SH - D * .04, SH + D * .06, EL, EL + D * .10, WR - D * .012], [.075, .080, .077, .079, .084], 5, ref=(0, -1, 0))
    skirt_bones(ch, RB, (.80, .53, HEM))
    def folds(p, ang): z = p[:, 2]; k = sstep(.93, .32, z); return (.0135 * np.cos(ang * 8 + 1.3 * np.sin(ang * 2 + .5) + noise(p * A(3, 3, 2.2)) * 1.5) + .005 * np.cos(ang * 17 + 2)) * k
    slit = lambda z: -.012 + .074 * sstep(.80, .29, z) ** 1.15
    def bodyr(p):
        a = RB.ang(p); return RB(p) - folds(p, a) - .006 * np.exp(-((p[:, 2] - .965) / .03) ** 2) * -1.6 * (1 + .5 * np.cos(a * 22)) + noise(p * A(9, 9, 15)) * .005
    def sleeve(p):
        d, s, a, rr = ARM.coord(p); w = np.exp(-((s - .245) / .05) ** 2) * .006 * np.sin(s * 170 + 1.5 * np.sin(a)) + np.exp(-((s - .07) / .05) ** 2) * .004 * np.sin(s * 150 + 2 * np.cos(a)); return ARM(p) - w - noise(p * A(12, 12, 14)) * .006
    endp = WR - D * .012
    def robe(p):
        q = p * 1; q[:, 0] = np.abs(q[:, 0]); z = p[:, 2]; b = bodyr(p); inner = b + .020; b = smax(b, HEM - z, .016); cut = smax(np.abs(p[:, 0] + .012) - slit(z), p[:, 1], .02); cut = smax(cut, z - .93, .02); b = smax(b, -smax(inner, z - .86, .03), .010); b = smax(b, -cut, .013)
        vn = smax(np.abs(p[:, 0]) - .066 * sstep(1.0, 1.24, z) - .004, p[:, 1] - .0, .02); vn = smax(vn, 1.0 - z, .02); b = smax(b, -smax(vn, -(bodyr(p) + .034), .006), .008)                                                       # 깃 사이
        s = sleeve(q); s = smax(s, (q - endp) @ D, .012); hol = Tube([endp - D * .075, endp + D * .03], [.050, .062], 2)(q); s = smax(s, -hol, .008); return smin(b, s, .030)
    def w_robe(p):
        q = p * 1; sd = np.sign(q[:, 0]); q[:, 0] = np.abs(q[:, 0]); da = ARM(q); db = RB(q); s = (q - SH) @ D; ta = sstep(.034, -.034, da - db) * sstep(-.03, .06, s) * (p[:, 2] > .75)
        T = chain_w(p, [(0, 0, .82), (0, 0, .93), (0, 0, 1.07), (0, 0, 1.3)], ['hips', 'spine', 'chest'], .06); SK = skirt_w(ch, p, RB.ang(p)); W = {b: w * (p[:, 2] > .93 - 0) for b, w in T.items()}
        W = {'spine': T['spine'], 'chest': T['chest']}
        for b, w in SK.items(): W[b] = w * T['hips']
        AW = chain_w(q, [SH, EL, WR], ['upperarm', 'forearm'], .06, {1: 'elbow'}); W = {b: w * (1 - ta) for b, w in W.items()}
        for b, w in AW.items(): W[b + '_L'] = w * ta * (sd > 0); W[b + '_R'] = w * ta * (sd <= 0)
        return W
    def uv_robe(P, N):
        c = P.mean(1); q = c * 1; q[:, 0] = np.abs(q[:, 0]); isa = ARM(q) < RB(q); top = (isa & (ARM.coord(q)[1] < .06)) | (~isa & (c[:, 2] > 1.17))
        fb = lambda p: (RB.ang(p) / (2*PI) * 7, p[:, 2] / .17)
        def fa(p): q = p * 1; q[:, 0] = np.abs(q[:, 0]); d, s, a, rr = ARM.coord(q); return a / (2*PI) * 3, s / .155
        return np.where(top[:, None, None], uv_box(.155)(P, N), np.where(isa[:, None, None], uv_wrap(fa, 3)(P.copy(), N), uv_wrap(fb, 7)(P.copy(), N)))
    fl = lambda p: .0085 * sstep(.56, .42, p[:, 2]) * sstep(-.012, .0, RB(p)) * (np.abs(p[:, 0]) < .3)
    ch.add('robe', 'robe', robe, .0085, 4000, w_robe, lambda p, n: CREAM * mix(.94, 1.02, sstep(.3, 1.2, p[:, 2]))[:, None], uv=uv_robe, box=((-.6, -.35, .2), (.6, .35, 1.36)), aotint=hexc('#a8714d'), ne=.003, dens=lambda p: np.where((p[:, 2] < .5) | (p[:, 2] > 1.13) & (np.abs(p[:, 0]) < .24), .7, 1), factor=1.5, shells=dict(n=2, len=fl, mat='fur', droop=.8, root=.86, tip=1.06))
    # 깃 (숄칼라), 소매 접단
    col = [(.0, .088, 1.292), (.060, .062, 1.300), (.088, .000, 1.292), (.086, -.074, 1.240), (.066, -.130, 1.150), (.034, -.158, 1.055), (.000, -.164, .985)]
    CT = Tube(col, [.026, .029, .031, .034, .034, .030, .022], 5)
    def collar(p):
        q = p * 1; q[:, 0] = np.abs(q[:, 0]); d, s, a, rr = CT.coord(q); b = bodyr(p); return smax(CT(q) - noise(p * 26) * .004, np.abs(b - .004) - .017, .014) * .9
    ch.add('collar', 'robe', collar, .008, 620, lambda p: chain_w(p, [(0, 0, .82), (0, 0, .93), (0, 0, 1.07), (0, 0, 1.3)], ['hips', 'spine', 'chest'], .06), CREAM * 1.03, uv=uv_box(.15), box=((-.2, -.25, .92), (.2, .2, 1.36)), aotint=hexc('#a8714d'))
    def cuff(p):
        s = (p - endp) @ D; rr = np.linalg.norm(p - endp - s[:, None] * D, axis=1); k = np.sqrt(((rr - .080) / .0175) ** 2 + ((s + .022) / .036) ** 2); return (k - 1) * .0165 - noise(p * 26) * .003
    ch.add('cuffs', 'robe', cuff, .008, 260, rigid('forearm_L'), CREAM * 1.03, mirror=True, uv=uv_box(.15), box=((.2, -.15, .75), (.6, .15, 1.05)), aotint=hexc('#a8714d'))
    # 끈
    def belt(p):
        a = RB.ang(p); b = bodyr(p); z0 = .962 + .006 * np.sin(a + .6); d = smax(np.abs(b - .004) - .011, np.abs(p[:, 2] - z0 - .004 * np.sin(a * 6)) - .0215, .010); kn = ell(p, (.040, -.165, .962), (.027, .020, .024)) - .003 * np.sin(p[:, 0] * 260); return smin(d, kn, .006)
    bw = lambda p: mixw({'hips': np.ones(len(p))}, {'spine': np.ones(len(p))}, .25)
    ch.add('belt', 'robe', belt, .0075, 460, bw, CREAM * A(.90, .86, .82), uv=uv_box(.13), box=((-.22, -.25, .9), (.22, .22, 1.03)), aotint=hexc('#a8714d'))
    def btail(p):
        t1 = Tube([(.046, -.166, .955), (.058, -.182, .90), (.066, -.192, .80), (.072, -.203, .66)], [.0165, .0165, .0175, .0190], 4, ref=(0, -1, 0)); t2 = Tube([(.034, -.166, .950), (.024, -.180, .89), (.020, -.190, .80), (.016, -.199, .71)], [.0165, .0165, .0175, .0185], 4, ref=(0, -1, 0)); o = []
        for t in (t1, t2): d, s, a, rr = t.coord(p); v = p - t.P[0]; o.append(smax(t(p), np.abs((d + rr) * np.cos(a)) - .0085, .008))
        return np.minimum(*o)
    ch.add('belttail', 'robe', btail, .0062, 340, lambda p: chain_w(p, [r.pos['belt1'], r.pos['belt2'], A(.06, -.2, .66)], ['belt1', 'belt2'], .07), CREAM * A(.90, .86, .82), uv=uv_box(.13), box=((-.03, -.25, .6), (.12, -.1, 1.0)), aotint=hexc('#a8714d'))
    # 잠옷 윗도리 (깃 사이로 보이는 부분)
    ch.add('top', 'pyjama', lambda p: smax(smax(RB(p) + .014, .9 - p[:, 2], .01), smax(np.abs(p[:, 0]) - .112, p[:, 1] - .01, .02), .01), .010, 240, lambda p: mixw({'spine': np.ones(len(p))}, {'chest': np.ones(len(p))}, sstep(1.0, 1.12, p[:, 2])), A(1, 1, 1), uv=lambda P, N: np.stack([P[:, :, 0] / .13, P[:, :, 2] / .13], -1), box=((-.2, -.2, .85), (.2, .2, 1.36)), dens=lambda p: np.where(p[:, 1] < 0, .3, 1), factor=2.)
    # ---------------------------------------------------- 바지
    LEG = Tube([(.076, -.012, .80), (.088, -.010, .62), (.093, -.008, .43), (.095, .004, .26), (.097, .010, .15), (.098, .012, .092)], [.076, .083, .081, .080, .083, .085], 6, ref=(-1, 0, 0))
    def leg(p):
        d, s, a, rr = LEG.coord(p); z = p[:, 2]; f = np.exp(-((z - .165) / .05) ** 2) * .0085 * np.sin(z * 96 + 2.3 * np.sin(a + .9) + 1.1 * np.sin(2 * a + 1)) + np.exp(-((z - .40) / .06) ** 2) * .005 * np.sin(z * 105 + 1.7 * np.sin(a)) + .004 * np.cos(a * 5 + z * 9) * sstep(.5, .1, z)
        o = LEG(p) - f - noise(p * A(12, 12, 9)) * .006; o = smax(o, .082 - z + .012 * sstep(-.02, -.09, p[:, 1]) * -1, .010); band = smax(o - .0035, np.abs(z - .100) - .012, .003); o = np.minimum(o, band); return smax(o, -Tube([(.098, .008, .05), (.098, .008, .115)], [.066, .060], 2)(p), .006)
    ch.add('leg', 'pyjama', leg, .0085, 760, lambda p: (lambda W: mixw(W, {'foot_L': np.ones(len(p))}, sstep(.17, .085, p[:, 2]) * .55))(chain_w(p, [HP, KN, AN], ['thigh_L', 'shin_L'], .09, {1: 'knee_L'})), A(1, 1, 1), mirror=True, uv=uv_wrap(lambda p: ((lambda c: (c[2] / (2*PI) * 4, -p[:, 2] / .13))(LEG.coord(p))), 4), box=((-.05, -.16, .05), (.25, .16, .92)), dens=lambda p: np.where(p[:, 2] < .30, .2, 1), factor=3., aotint=hexc('#49609a'))
    ch.add('ankle', 'skin', lambda p: rcone(p, (.097, .02, .06), (.096, .015, .16), .045, .038), .012, 80, rigid('foot_L'), SKIN * .8, mirror=True, occ=False, box=((0, -.1, 0), (.2, .12, .25)))
    # ---------------------------------------------------- 보들보들 슬리퍼 (졸린 곰 얼굴)
    P2 = A(1, 1, 0); T1 = A(.106, -.118, 0); T2 = A(.098, .062, 0)
    out2 = lambda p, e=0: smin(rcone(p * P2, T1, T2, .068 + e, .053 + e), sph(p * P2, (.098, -.105, 0), .066 + e), .02)
    def sup(p):
        d = smin(rcone(p, (.106, -.112, .050), (.100, -.030, .072), .064, .060), ell(p, (.106, -.122, .056), (.071, .064, .054)), .03); d = smin(d, smax(torus(p, (.098, .030, .052), .052, .024, sq=(1, 1.12), rz=.034), -.055 - p[:, 1], .02), .03)
        op = ell(p, (.097, .020, .125), (.047, .060, .058)); d = smax(d, -op, .012); d = smax(d, out2(p, .004), .012); return smax(d, .024 - p[:, 2], .006) + noise(p * 15) * .004
    ec = [A(.106 + sx * .046, -.098, .117) for sx in (1, -1)]; EN = norm(A(0, -.75, .5))
    ear = lambda p, c, sx: smax(ell(p, c, (.0225, .0200, .0215), RX(-20) @ RY(18 * sx)), -ell(p, c + A(0, -.016, .001), (.0135, .0085, .0125)), .005)
    slip = lambda p: smin(sup(p), np.minimum(ear(p, ec[0], 1), ear(p, ec[1], -1)), .008)
    FA = on_surface(sup, (.106, -.18, .066)); 
    def furlen(p):
        z = p[:, 2]; k = sstep(.028, .045, z) * sstep(.062, .075, np.linalg.norm((p - A(.097, .020, .140)) * A(1, .82, .75), axis=1)); fc = np.minimum(np.linalg.norm(p - EY[0], axis=1), np.linalg.norm(p - EY[1], axis=1)); return .0175 * k * mix(.45, 1, sstep(.010, .030, fc)) * mix(.28, 1, sstep(.018, .036, np.minimum(np.linalg.norm(p - ec[0], axis=1), np.linalg.norm(p - ec[1], axis=1))))
    EY = [on_surface(sup, (.106 + sx * .030, -.2, .074)) for sx in (1, -1)]; NO = on_surface(sup, (.106, -.2, .066))
    swp = lambda p: mixw({'foot_L': np.ones(len(p))}, {'toe_L': np.ones(len(p))}, sstep(-.045, -.125, p[:, 1]))
    def slipcol(p, n):
        c = np.repeat(ROSE[None], len(p), 0); inn = np.linalg.norm((p - A(.097, .02, .125)) / A(.05, .062, .06), axis=1) < 1.02; c = np.where(inn[:, None], CREAM * .9, c)
        for e in ec: c = np.where(((np.linalg.norm(p - e - A(0, -.012, 0), axis=1) < .0145) & (p[:, 1] < e[1] - .003))[:, None], CREAM, c)
        return c
    ch.add('slipper', 'felt', slip, .0062, 520, swp, slipcol, mirror=True, uv=uv_box(.062), box=((0, -.25, 0), (.22, .16, .2)), aotint=hexc('#a04a4a'), shells=dict(n=5, len=furlen, mat='fur', droop=.55, comb=(0, .25, 0), root=.66, tip=1.07))
    def sole(p): z = p[:, 2]; return smax(out2(p, .005) , np.abs(z - .0145) - .0145, .009)
    ch.add('slsole', 'felt', sole, .007, 200, swp, SOLE, mirror=True, uv=uv_box(.08), box=((0, -.25, -.02), (.22, .16, .08)))
    for j, e in enumerate(EY):                                                         # 수놓은 감은 눈
        sx = 1 if j == 0 else -1; pts = [on_surface(sup, (.106 + sx * .030 + dx, -.2, .076 - dz)) for dx, dz in ((-.0135, -.0025), (-.007, .0035), (0, .0055), (.007, .0035), (.0135, -.0025))]; pts = [q + EN * .0085 for q in pts]
        ch.add('sleye%d' % j, 'felt', Tube(pts, [.0022, .0030, .0031, .0030, .0022], 3), .0026, 90, swp, hexc('#4a2a2a'), mirror=True, ao=0, occ=False, box=((0, -.25, .03), (.22, -.05, .14)))
    ch.add('slnose', 'felt', lambda p: ell(p, NO + A(0, -.010, .001), (.0098, .0065, .0072)), .003, 80, swp, hexc('#7a3b3b'), mirror=True, ao=0, occ=False, box=((.06, -.25, .03), (.15, -.1, .1)))
    # ---------------------------------------------------- 손
    H = np.stack([D, A(0, -1, 0), np.cross(D, A(0, -1, 0))], 1); hp = lambda x, y, z: WR + H @ A(x, y, z)
    def hand(p):
        q = (p - WR) @ H; d = ell(p, hp(.045, 0, .002), (.046, .036, .0195), H); d = smin(d, rcone(p, hp(-.03, 0, 0), hp(.02, 0, .001), .0225, .0245), .025)
        for i, (y, l) in enumerate(((.0235, .030), (.0085, .037), (-.0070, .033), (-.0215, .022))):
            a = hp(.072, y, .003); b = hp(.072 + l * .75, y * .96, .012); c = hp(.072 + l * 1.05, y * .93, .012 + l * .75); f = np.minimum(rcone(p, a, b, .0112, .0104), rcone(p, b, c, .0104, .0090)); d = smin(d, f, .0105 if i == 0 else .0085)
        th = np.minimum(rcone(p, hp(.022, .024, .006), hp(.050, .048, .016), .0135, .0125), rcone(p, hp(.050, .048, .016), hp(.076, .053, .025), .0125, .0098)); return smin(d, th, .011)
    ch.add('hand', 'skin', hand, .0045, 640, rigid('hand_L'), lambda p, n: mix(np.repeat(SKIN[None], len(p), 0), BLUSH, (sstep(.085, .125, (p - WR) @ D) * .22)[:, None]), mirror=True, box=((.35, -.1, .7), (.62, .1, .95)), aotint=hexc('#dd9478'))
    # ---------------------------------------------------- 유리컵 (오른손)
    M = A(-1, 1, 1); gc = (WR + H @ A(.062, .004, .052)) * M; ga = norm((H @ A(0, 1, 0)) * M); G = lambda p: ((p - gc) @ ga, np.linalg.norm(p - gc - ((p - gc) @ ga)[:, None] * ga, axis=1))
    gr = lambda h: .0315 + .05 * (h + .05)
    pr = [(-.054, .0004), (-.054, .020), (-.0535, .0275), (-.050, gr(-.05))] + [(h, gr(h)) for h in (-.02, .02, .0525)] + [(.0545, gr(.054) - .0013), (.0525, gr(.052) - .003), (.02, gr(.02) - .003), (-.02, gr(-.02) - .003), (-.044, gr(-.044) - .003), (-.0475, .022), (-.0475, .0004)]
    wt = [(-.0465, .0004), (-.0465, .022), (-.043, gr(-.043) - .0034), (-.02, gr(-.02) - .0034), (.017, gr(.017) - .0034), (.0182, gr(.018) - .0050), (.0178, .012), (.0178, .0004)]
    ch.rigidnodes = {'glass': 'hand_R'}
    ch.add('water', 'water', None, 0, 0, rigid('hand_R'), A(1, 1, 1), ao=0, occ=False, node='glass', geo=revolve(gc, ga, wt, 20)); ch.add('glass', 'glass', None, 0, 0, rigid('hand_R'), A(1, 1, 1), ao=0, occ=False, node='glass', geo=revolve(gc, ga, pr, 24))
    ch.moving = tuple('sk1_' + n for n, _ in CH)
    if anim: clips(ch)
    return ch

def clips(ch):
    r = ch.rig
    def face(po, t, blinks, w=.09):
        s = 1.
        for b in blinks: s = min(s, 1 - .95 * math.exp(-((t - b) / w) ** 4))
        po.scl['eyes'] = A(1, s, 1)
    def body(po, hz=0, hy=0, hx=0, hip=np.eye(3), lean=0, side=0, twist=0, head=np.eye(3), bun=0, st=0):
        po.off['hips'] = A(hx, hy, hz); po.R['hips'] = hip; po.R['spine'] = hip @ RZ(twist * .4) @ RY(side * .4) @ RX(lean * .45); po.R['chest'] = hip @ RZ(twist) @ RY(side) @ RX(lean); po.R['neck'] = slerpR(po.R['chest'], head, .5); po.R['head'] = head; po.R['bun'] = head @ RX(bun); po.R['strand'] = head @ RX(st)
    def armC(po, sd, w, pole, fing, palm):
        R = po.rot('chest'); c = po.at('chest'); f = lambda v: R @ A(v[0] * sd, v[1], v[2]); ch.arm(po, sd, c + R @ (A(w[0] * sd, w[1], w[2]) - r.pos['chest']), f(pole), f(fing), f(palm))
    RW, RP, RF, RN = A(.268, -.050, .795), (.45, 1, -.1), A(.16, -.20, -1), A(-1, -.18, -.12)
    def rest(po, sd, d=(0, 0, 0), f=(0, 0, 0)): armC(po, sd, RW + A(*d), RP, RF + A(*f), RN)
    def belt(po, a=0, b=0):
        h = po.rot('hips'); th = max(0, -(po.at('shin_L') - po.at('thigh_L'))[1] / .36); th = math.degrees(math.asin(min(.98, th))); po.R['belt1'] = RX(-max(th - 6, 0) * .95 + a) @ RY(b); po.R['belt2'] = RX(-max(th - 6, 0) * .8 + a * 1.8) @ RY(b * 1.8)
    def stand(po, k=1):
        for sd in (1, -1): ch.foot(po, sd, .006, 0, 0, 0, yaw=7)
    def idle(po, ph):
        s = S2(ph); b = S2(2 * ph)
        body(po, hx=.020 * s, hz=-.006 - .004 * abs(s), hip=RY(-1.6 * s) @ RZ(1.5 * S2(ph + .1)), lean=3 + 1.2 * b, side=3.4 * s, twist=2 * S2(ph + .15), head=RY(6 * S2(ph - .05)) @ RX(9 + 5 * sstep(.30, .52, ph) * (1 - sstep(.60, .66, ph)) + 1.2 * b) @ RZ(3 * s), bun=2 * s, st=-2 * b); stand(po)
        for sd in (1, -1): rest(po, sd, (0, .006 * b, .003 * b))
        skirt_pose(ch, po, lagx=-1.2 * S2(ph - .08)); belt(po, 1.0 * b, -1.5 * S2(ph - .1)); face(po, ph, [.18, .52], .035)
    def walk(po, ph):
        body(po, hx=.014 * S2(ph + .02), hz=-.018 + .007 * C2(2 * ph + .25), hip=RZ(4 * C2(ph)) @ RY(-2.2 * S2(ph)), lean=6 + S2(2 * ph), side=3.6 * S2(ph), twist=-5 * C2(ph), head=RY(4 * S2(ph - .05)) @ RX(12 + 1.5 * S2(2 * ph + .2)) @ RZ(-1.5 * C2(ph)), bun=-2 + 3 * S2(2 * ph + .1), st=2 * S2(2 * ph + .1))
        S, duty = .23, .64
        for sd, o in ((1, 0.), (-1, .5)):
            p = (ph + o) % 1
            if p < duty: u = p / duty; y = -S/2 + S * u; h = 0; he = 11 * sstep(.70, 1, u) - 5 * (1 - sstep(0, .12, u))
            else: u = (p - duty) / (1 - duty); y = S/2 - S * sstep(0, 1, u); h = .012 * math.sin(PI * u); he = 11 * (1 - sstep(0, .6, u)) - 5 * sstep(.75, 1, u)
            ch.foot(po, sd, .004, y, he, h, yaw=8)
            a = -sd * C2(ph) * .75; rest(po, sd, (0, -.055 * a, .010 * abs(a)), (0, -.3 * a, 0))
        skirt_pose(ch, po, lagx=-1.5 * S2(ph - .06), lagy=-3 + 1.5 * S2(2 * ph)); belt(po, -3 + 3 * S2(2 * ph + .1), -2.5 * S2(ph - .05)); face(po, ph, [.55], .05)
    def drink(po, t):
        T = 4.8; u = sstep(1.0, 1.75, t) * (1 - sstep(3.15, 3.9, t)); tl = sstep(1.65, 2.05, t) * (1 - sstep(2.9, 3.2, t)); g = tl * .5 * (1 + math.sin(t * 7.5)) ; s = math.sin(2 * PI * t / T)
        body(po, hx=.012 * s, hz=-.005, hip=RY(-1.2 * s), lean=3 - 5 * u, side=2.0 * s, twist=-4 * u, head=RY(3 * s * (1 - u)) @ RX(8 - 4 * u - 13 * tl + .8 * g), bun=2 * u, st=3 * tl); stand(po); rest(po, 1, (0, 0, .002 * s))
        R, c = po.rot('chest'), po.at('chest'); hw = po.at('head') + po.rot('head') @ (A(-.046, -.222, 1.318) - r.pos['head']); w0 = c + R @ (A(-.105, -.270, 1.035) - r.pos['chest']); w = mix(w0, hw, u) + A(-.012, -.022, 0) * math.sin(PI * u)
        fg = norm(mix(A(.38, -.90, .12), A(.62, -.34, .42), u)); up = norm(mix(A(0, -.02, 1), A(.03, .50, .87), tl) if tl > 0 else A(0, -.02, 1)); up = norm(up - fg * (up @ fg)); nn = np.cross(up, fg); fg2 = rot((0, 0, 1), 0) @ fg
        ch.arm(po, -1, w, (-.55, .15, -1.3), fg2, nn * (1 if nn[0] > 0 else -1)); skirt_pose(ch, po, lagx=-.8 * s); belt(po); face(po, t, [.6, 2.45], .10 if t < 1 else .42)
    def look_down(po, t):
        k = sstep(.10, .95, t); b = math.sin(t * 2.2) * k; body(po, hz=-.030 * k, hy=.045 * k, hip=RX(9 * k), lean=2 + 15 * k + .6 * b, side=-2 * k, twist=0, head=RX(9 + 31 * k + .8 * b) @ RY(5 * k), bun=-4 * k, st=-20 * k); stand(po)
        for sd in (1, -1):
            w = mix(RW, A(.215, -.215, .800), k); armC(po, sd, w, (.6, 1, -.1), mix(RF, A(-.12, -.45, -1), k), mix(RN, A(-.7, .6, -.1), k))
        skirt_pose(ch, po, lagy=2 * k); belt(po, -8 * k); face(po, t, [.55, 1.75], .08)
    def pat(po, t):
        k = sstep(.05, .45, t) * (1 - sstep(1.75, 2.3, t)); f = sstep(.25, .62, t) * (1 - sstep(1.65, 2.1, t)); tap = f * (.5 - .5 * math.cos(2 * PI * np.clip((t - .72) / .42, 0, 2))) * (t > .72) * (t < 1.56)
        body(po, hx=.055 * k, hz=-.016 * k, hy=.020 * f, hip=RY(-2.5 * k) @ RZ(6 * f), lean=4 + 5 * k - 3 * f, side=4 * k, twist=-6 * f, head=RX(9 + 26 * k + 2 * tap) @ RZ(-4 * k) @ RY(-3 * k), bun=-3 * k, st=-14 * k); ch.foot(po, 1, .006, 0, 0, 0, yaw=7)
        ch.foot(po, -1, -.006 + .055 * f, -.205 * f - .020 * tap, -9 * f + 13 * tap, .052 * math.sin(PI * min(1, f * .5 + .0)) * 1.0 - .012 * tap, yaw=mix(7, 0, f))
        for sd in (1, -1): rest(po, sd, (.055 * k, .02 * k * sd, .035 * k), (.35 * k, 0, 0))
        skirt_pose(ch, po, lagx=-2 * k); belt(po, 0, -3 * k); face(po, t, [.5, 1.6], .07)
    def pickup(po, t):
        d = sstep(.10, .95, t) * (1 - sstep(1.45, 2.35, t)); up = sstep(1.35, 2.2, t); e = d
        ln = 10 * math.sin(PI * min(1, d)) ; body(po, hz=-.455 * d, hy=.055 * d, hip=RX(24 * d + ln * .5) , lean=3 + 26 * d + ln * .4, side=-6 * d, twist=8 * d, head=RX(10 + 40 * math.sin(PI * .5 * min(1, sstep(.0, .5, t))) * (1 - .75 * up)) @ RY(-2 * d), bun=-5 * d, st=-22 * d)
        for sd in (1, -1): ch.foot(po, sd, .030 * sstep(0, .3, d) , (.03 if sd < 0 else -.02) * sstep(0, .3, d), 24 * d * (1.25 if sd < 0 else .8), 0, yaw=mix(7, 9, d), pole=(.16 * sd * d + .1 * sd, -1, .1))
        Rc = po.rot('chest'); c = po.at('chest'); w0 = c + Rc @ (RW * A(-1, 1, 1) - r.pos['chest']); g = A(-.055, -.330, .128); hld = c + Rc @ (A(-.115, -.262, 1.00) - r.pos['chest']); u = sstep(.30, 1.0, t); w = mix(mix(w0, g, u), hld, sstep(1.42, 2.15, t))
        f0 = Rc @ (RF * A(-1, 1, 1)); n0 = Rc @ (RN * A(-1, 1, 1)); F1, N1 = A(.05, -.48, -1), A(.10, .90, -.42); F2, N2 = Rc @ A(.45, -.9, .10), Rc @ A(.25, .15, 1); v = sstep(1.42, 2.1, t); ch.arm(po, -1, w, (-.8, .5, .1 - .6 * v), mix(mix(f0, F1, u), F2, v), mix(mix(n0, N1, u), N2, v))
        KL = po.at('shin_L'); wl = mix(po.at('chest') + Rc @ (RW - r.pos['chest']), KL + A(.02, .015, .125), sstep(.25, .8, d)); ch.arm(po, 1, wl, (1, .6, .1), mix(Rc @ RF, A(-.25, -1, -.45), sstep(.25, .8, d)), mix(Rc @ RN, A(-.15, .3, -1), sstep(.25, .8, d)))
        skirt_pose(ch, po, lagx=0); belt(po); face(po, t, [.35, 1.6], .07)
    ch.clips = [('idle', 5.0, 1, idle), ('walk', 1.0, 1, walk), ('drink', 4.8, 0, drink), ('look_down', 2.4, 0, look_down), ('pat', 2.4, 0, pat), ('pickup', 2.5, 0, pickup)]

if __name__ == '__main__':
    t0 = time.time(); c = build(); c.export(OUT + '/mom_raw.glb'); print('sec', round(time.time() - t0, 1))
