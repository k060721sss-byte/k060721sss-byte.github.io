"""로봇청소기 탈출 - 라이다 기억 다섯 장면 (점구름).
  python people_mem.py  ->  assets/memories.bin, memories.json
한 점 8바이트: Int16 x,y,z (three.js 축, y 위) + Uint8 kind + Uint8 brightness"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from people_lib import *
from mathutils import kdtree
OUT = os.environ.get('MEM_OUT', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'))
N = 9000
PERSON, ROBOT, PROP, KEY = 0, 1, 2, 3
VIEW = norm(A(0, -math.cos(math.radians(42)), math.sin(math.radians(42))))
LIGHT = norm(A(-.45, -.55, .75))

class Scene:
    def __init__(s, name, yaw=0.): s.name = name; s.parts = []; s.yaw = yaw
    def add(s, f, kind, dens=1., br=1., h=.011, solid=True, minpts=0, box=((-1.3, -1.1, -.05), (1.3, 1.1, 1.7)), fade=None): s.parts.append(dict(f=f, kind=kind, dens=dens, br=br, h=h, solid=solid, min=minpts, box=box, fade=fade)); return s

def U(k, *fs):
    def f(p):
        d = fs[0](p)
        for g in fs[1:]: d = smin(d, g(p), k)
        return d
    return f
rc = lambda a, b, r1, r2: (lambda p: rcone(p, a, b, r1, r2))
def limb(a, b, c, r):
    """두 마디 팔다리"""
    return U(.03, rc(a, b, r[0], r[1]), rc(b, c, r[1], r[2]))
def headf(c, face, up, r, hair='bowl', look=True):
    """얼굴 방향 face, 위 up. 반환: 머리 SDF, 머리카락 SDF, 눈/입 점선"""
    c = A(*c); f = norm(A(*face)); u = A(*up); u = norm(u - f * (u @ f)); x = np.cross(-f, u); M = np.stack([x, -f, u], 1); s = r / .14
    L = lambda p: (p - c) @ M / s; W = lambda *v: c + M @ (A(*v) * s)
    def hd(p):
        q = L(p); q[:, 0] = np.abs(q[:, 0]); d = ell(q, (0, 0, 0), (.138, .132, .138)); d = smin(d, ell(q, (.054, -.055, -.046), (.074, .070, .060)), .06); d = smin(d, ell(q, (0, -.132, -.030), (.016, .016, .014)), .014); return smin(d, ell(q, (.140, .012, -.020), (.016, .026, .032)), .01) * s
    def hr(p):
        q = L(p); x_, y, z = q.T; o = ell(q, (0, .010, .008), (.158, .154, .158)); o -= .006 * np.abs(np.sin(np.arctan2(x_, -y) * 11 + z * 12)); a = q * 1; a[:, 2] += .014 * np.abs(np.sin(x_ * 55)) * (y < 0)
        if hair in ('bowl', 'baby', 'apple'): d = smax(o, -ell(a, (0, -.155, -.040), (.122, .130, .090)), .012); d = smax(d, (-.085 if hair != 'baby' else -.02) - z, .02)
        elif hair == 'short': d = smax(o, -ell(a, (0, -.150, -.036), (.122, .135, .112)), .012); d = smax(d, -.055 - .03 * (y > .02) - z, .02); d -= .010 * np.maximum(0, np.sin(x_ * 60 + y * 40) * np.sin(y * 55 + 1)) * (z > .04)
        else: d = smax(o, -ell(a, (0, -.150, -.055), (.112, .125, .105)), .012); d = smax(d, -.085 - z, .02)
        if hair == 'bun': d = smin(d, ell(q, (0, .175, .02), (.066, .060, .062)) - .004 * np.sin(np.arctan2(z - .02, x_) * 3 + np.hypot(x_, z - .02) * 160), .014)
        if hair == 'apple':
            for i in range(5): t = 2*PI*i/5; d = smin(d, rcone(q, (0, .0, .160), (.050 * math.cos(t), .050 * math.sin(t), .228), .013, .009), .012)
        return d * s
    marks = []
    if look:
        for sx in (1, -1): e = on_surface(hd, W(sx * .052, -.12, -.012), -f, .2 * s); marks.append(lambda p, e=e: ell(p, e, (.016 * s, .008 * s, .020 * s), M))
        m = [on_surface(hd, W(x_, -.12, z), -f, .2 * s) for x_, z in ((-.026, -.062), (0, -.070), (.026, -.062))]; marks.append(Tube(m, [.004 * s] * 3, 3))
    return hd, hr, marks, W, M
def hairline(hd, hr): return lambda p: np.maximum(np.abs(hd(p)) - .0035, np.abs(hr(p)) - .0035)
def band(f, c, d, w=.005, near=.12):
    """몸통 f 겉면을 도는 밝은 띠 (소매 끝, 바짓단)"""
    c = A(*c); d = norm(A(*d)); return lambda p: np.maximum(np.maximum(np.abs(f(p) - .003) - .0035, np.abs((p - c) @ d) - w), np.linalg.norm(p - c, axis=1) - near)
def lines(sc, *fs):
    for f in fs: sc.add(f, PERSON, 6., 1., h=.0042, solid=False)
def hand(w, d, n, s=1., thumb=None):
    """w 손목, d 손끝 방향, n 손바닥 방향, thumb 엄지 쪽"""
    w = A(*w); d = norm(A(*d)); n = norm(A(*n) - d * (d @ A(*n))); t = np.cross(n, d) * (1 if thumb is None or np.cross(n, d) @ A(*thumb) > 0 else -1); H = np.stack([d, t, n], 1); P = lambda x, y, z: w + H @ (A(x, y, z) * s)
    fs = [lambda p: ell(p, P(.042, 0, 0), (.044 * s, .036 * s, .019 * s), H), rc(P(.02, .024, .004), P(.062, .052, .012), .013 * s, .010 * s)]
    for i, (y, l) in enumerate(((.024, .036), (.008, .044), (-.008, .040), (-.024, .028))): fs.append(rc(P(.068, y, 0), P(.072 + l, y * 1.12, .006), .0105 * s, .0085 * s))
    return U(.007 * s, *fs)
def foot(a, toe, up, s=1., bare=False):
    a = A(*a); d = norm(A(*toe)); u = norm(A(*up) - d * (d @ A(*up))); x = np.cross(d, u); P = lambda i, j, k: a + (d * i + x * j + u * k) * s
    fs = [rc(P(-.028, 0, -.030), P(.085, 0, -.038), .036 * s, .034 * s), rc(P(0, 0, .02), P(-.01, 0, -.03), .034 * s, .036 * s)]
    if bare: fs = [rc(P(-.028, 0, -.030), P(.070, 0, -.038), .034 * s, .032 * s), fs[1]] + [lambda p, i=i: sph(p, P(.108 - abs(i + 1.2) * .006, i * .0165, -.036), (.0125 if i > -2 else .016) * s) for i in (-2, -1, 0, 1, 2)]
    return U(.018 * s if not bare else .010 * s, *fs)
def robot(sc, x, y, yaw=0., z=0.):
    """0.35 m 원반 로봇. yaw 0 이면 앞이 -Y"""
    c = A(x, y, z); R = RZ(yaw)
    def bd(p):
        q = (p - c) @ R; r = np.hypot(q[:, 0], q[:, 1]); d = smax(r - .175, np.abs(q[:, 2] - .049) - .037, .020); return smin(d, smax(r - .042, np.abs(q[:, 2] - .092) - .010, .008), .006)
    sc.add(bd, ROBOT, 2.0, .9, h=.007)
    sc.add(lambda p: (lambda q: smax(np.abs(np.hypot(q[:, 0], q[:, 1]) - .150) - .0035, np.abs(q[:, 2] - .087) - .003, .001))((p - c) @ R), ROBOT, 5., 1., h=.0035, solid=False)                 # 뚜껑 테두리
    def bump(p): q = (p - c) @ R; r = np.hypot(q[:, 0], q[:, 1]); return smax(smax(r - .182, np.abs(q[:, 2] - .045) - .020, .006), q[:, 1] + .02, .004)
    sc.add(bump, ROBOT, 1.6, 1., h=.006, solid=False)
    for sx in (1, -1): sc.add(lambda p, sx=sx: (lambda q: ell(q, (sx * .040, -.125, .089), (.010, .010, .004)))((p - c) @ R), ROBOT, 6., 1., h=.003, solid=False)
    return c, R

# ------------------------------------------------------------ 장면
def crawl():
    s = Scene('crawl', -20); o = A(-.17, 0, 0); J = lambda x, y, z: A(x, y, z) + o
    hip, ch = J(-.19, 0, .235), J(.06, 0, .275); body = U(.06, lambda p: ell(p, J(-.06, 0, .245), (.135, .098, .092)), lambda p: ell(p, ch, (.085, .092, .080)), lambda p: ell(p, hip, (.09, .09, .085)))
    arm2 = limb(J(.075, .085, .265), J(.100, .105, .145), J(.115, .10, .045), (.040, .036, .030)); arm1 = limb(J(.085, -.085, .275), J(.200, -.115, .238), J(.300, -.105, .218), (.041, .036, .030))
    l1 = limb(J(-.18, -.065, .20), J(-.085, -.085, .055), J(-.265, -.095, .050), (.062, .052, .036)); l2 = limb(J(-.20, .065, .20), J(-.215, .090, .055), J(-.395, .090, .050), (.062, .052, .036))
    s.add(U(.025, body, arm1, arm2, l1, l2), PERSON, 1.25, .85)
    s.add(hand(J(.300, -.105, .218), (1, .05, .12), (.15, 0, -1), .78, (0, 1, 0)), PERSON, 3., 1., h=.006); s.add(hand(J(.105, .10, .032), (1, 0, -.12), (0, 0, -1), .78, (0, -1, 0)), PERSON, 2.2, .9, h=.006)
    # 기저귀
    dz = lambda p: ell(p, hip + A(.0, 0, -.004), (.118, .118, .108)) - .004 * np.sin(p[:, 0] * 120); s.add(dz, PERSON, 1.7, 1.); 
    s.add(lambda p: smax(np.abs(dz(p) - .003) - .003, np.abs((p - hip - A(.070, 0, 0)) @ norm(A(1, 0, -.12))) - .006, .002), PERSON, 5., 1., h=.0045, solid=False)
    s.add(foot(J(-.275, -.095, .052), (-1, 0, -.12), (0, 0, -1), .72, bare=True), PERSON, 3.2, 1., h=.005)                              # 맨발
    s.add(foot(J(-.405, .090, .052), (-1, 0, -.12), (0, 0, -1), .74), KEY, 2.0, .8, h=.006)                                                # 양말 신은 발
    hd, hr, mk, W, M = headf(J(.215, -.010, .385), (1, -.42, -.05), (0, 0, 1), .118, 'baby'); s.add(hd, PERSON, 2.2, 1.); s.add(hr, PERSON, 1.2, .55)
    for m in mk: s.add(m, PERSON, 7., 1., h=.0035, solid=False)
    s.add(Tube([W(0, 0, .15), W(.02, .01, .20), W(.05, .0, .215)], [.008, .006, .003], 4), PERSON, 5., 1., h=.004, solid=False)       # 한 가닥 머리
    robot(s, .62, -.02, 90)
    # 벗겨진 양말
    q0 = A(-.40, -.40, .024); K = RZ(-28); sk = lambda x, y: q0 + K @ A(x, y, 0); FL = A(1, 1, 1 / .62)
    leg_ = lambda p: U(.022, Tube([sk(0, .135), sk(.002, .07), sk(.004, .012)], [.034, .033, .037], 4), Tube([sk(.010, -.002), sk(.060, -.020), sk(.112, -.022)], [.037, .035, .034], 4))(q0 + (p - q0) * FL) * .62
    s.add(leg_, KEY, 4.0, .85, h=.005, minpts=520); cuffb = lambda p: rcone(q0 + (p - q0) * FL, sk(0, .152), sk(0, .118), .038, .038) * .62; s.add(cuffb, KEY, 9.0, 1., h=.004, minpts=260)
    return s
def crayon():
    s = Scene('crayon', -18); o = A(-.14, 0, 0); J = lambda x, y, z: A(x, y, z) + o
    pel, ch = J(-.235, 0, .105), J(.02, 0, .165); body = U(.06, lambda p: ell(p, pel, (.115, .105, .092), RY(-6)), lambda p: ell(p, J(-.11, 0, .130), (.12, .095, .085)), lambda p: ell(p, ch, (.095, .105, .085)))
    s.add(body, PERSON, 1.3, .75)
    s.add(lambda p: smax(body(p) - .010, np.abs(p[:, 0] - pel[0] - .055 + .25 * (p[:, 2] - .1)) - .010, .006), PERSON, 2.6, 1., h=.006, solid=False)
    legs = [((-.255, -.062, .095), (-.505, -.085, .062), (-.500, -.050, .270)), ((-.255, .062, .095), (-.500, .085, .062), (-.590, .050, .225))]
    for i, (a, b, c) in enumerate(legs): s.add(limb(J(*a), J(*b), J(*c), (.070, .056, .042)), PERSON, 1.5, .9); d = norm(A(*c) - A(*b)); s.add(foot(J(*c) + d * .025, (-.9 if i == 0 else -.75, 0, .42 if i == 0 else .62), -d, .86, bare=True), PERSON, 2.8, 1., h=.005)
    s.add(limb(J(.03, .100, .17), J(.150, .165, .045), J(.265, .085, .040), (.044, .038, .030)), PERSON, 1.5, .85); s.add(hand(J(.262, .085, .035), (1, -.25, 0), (0, 0, -1), .84, (0, -1, 0)), PERSON, 2.5, .95, h=.006)
    s.add(limb(J(.035, -.105, .185), J(.155, -.185, .085), J(.285, -.120, .178), (.045, .039, .031)), PERSON, 1.7, .95); hw = J(.285, -.120, .178); s.add(lambda p: smin(ell(p, hw + A(.040, .018, -.004), (.042, .034, .032), RZ(22)), rcone(p, hw + A(.03, .04, .01), hw + A(.075, .035, -.018), .014, .011), .014), PERSON, 3.2, 1., h=.005)
    hd, hr, mk, W, M = headf(J(.165, -.015, .345), (1, -.40, -.42), (.2, 0, 1), .125, 'apple'); s.add(hd, PERSON, 2.2, 1.); s.add(hr, PERSON, 1.3, .60); lines(s, hairline(hd, hr))
    for m in mk: s.add(m, PERSON, 7., 1., h=.0035, solid=False)
    for i in range(5): t = 2*PI*i/5; s.add(rc(W(0, 0, .150), W(.055 * math.cos(t), .055 * math.sin(t), .245), .010, .006), PERSON, 6., 1., h=.005, solid=False)
    for a, b, c in legs: L_ = limb(J(*a), J(*b), J(*c), (.070, .056, .042)); lines(s, band(L_, mix(J(*b), J(*c), .72), A(*c) - A(*b)))
    rx, ry = .43, -.05; robot(s, rx, ry, 90); tip = A(rx + .000, ry - .020, .092)
    # 크레파스 (크게) 와 뚜껑에 그린 얼굴
    up = norm(hw + A(.055, .02, .015) - tip); s.add(U(.004, rc(tip, tip + up * .020, .003, .011), rc(tip + up * .022, tip + up * .165, .0125, .0125)), KEY, 7., 1., h=.004, minpts=420)
    line = lambda pts, r=.0052: Tube([A(rx + a, ry + b, .0885) for a, b in pts], [r] * len(pts), 4)
    # 얼굴은 보는 사람 쪽에서 바로 보이게
    for f in (line([(-.075, .062), (-.066, .072), (-.058, .060)]), line([(.052, .070), (.062, .080), (.072, .066)]), line([(-.085, -.010), (-.055, -.062), (0, -.080), (.055, -.066), (.088, -.012)], .0058)): s.add(f, KEY, 14., 1., h=.0035, solid=False, minpts=150)
    for i, (x, y, a) in enumerate(((.10, -.36, 20), (-.05, -.40, -35), (.24, -.33, 70))): c = A(x, y, .012); d = RZ(a) @ A(1, 0, 0); s.add(U(.003, rc(c - d * .045, c + d * .035, .0115, .0115), rc(c + d * .036, c + d * .055, .010, .003)), PROP, 3.5, .8, h=.005)
    s.add(lambda p: box(p @ RZ(-12).T.T, A(.0, 0, 0) + RZ(12) @ A(-.32, -.36, .004), (.125, .090, .004), .002), PROP, .5, .35, h=.007, solid=False)
    return s
def overtime():
    s = Scene('overtime', -30); 
    pel, ch = A(0, .165, .115), A(-.012, .195, .425); body = U(.08, lambda p: ell(p, pel, (.150, .115, .105)), lambda p: ell(p, A(0, .175, .27), (.135, .105, .14)), lambda p: ell(p, ch, (.165, .105, .120))); s.add(body, PERSON, 1.2, .75)
    s.add(lambda p: smax(body(p) - .010, np.abs(p[:, 2] - .190 - .25 * p[:, 1]) - .0045, .003), PERSON, 5., 1., h=.006, solid=False)                    # 허리띠
    LG = [((.078, .15, .115), (.105, -.215, .150), (.130, -.585, .070)), ((-.078, .15, .115), (-.100, -.225, .125), (-.150, -.600, .066))]
    for i, (a, b, c) in enumerate(LG): s.add(limb(a, b, c, (.083, .066, .050)), PERSON, 1.45, .85); s.add(foot(A(*c) + A(0, -.030, .015), (.25 if i == 0 else -.35, -.22, 1), (0, 1, .1), 1.12), PERSON, 2.4, 1., h=.007)
    s.add(limb((.165, .195, .490), (.315, .150, .290), (.405, .020, .160), (.060, .052, .042)), PERSON, 1.6, .95); s.add(hand((.410, .010, .146), (.35, -1, -.30), (0, 0, -1), 1.12, (-1, 0, 0)), PERSON, 3.4, 1., h=.006)
    s.add(limb((-.190, .195, .490), (-.290, .130, .270), (-.185, -.060, .205), (.060, .052, .042)), PERSON, 1.6, .95); s.add(hand((-.180, -.070, .200), (.35, -1, -.12), (0, 0, -1), 1.12, (1, 0, 0)), PERSON, 3.0, 1., h=.006)
    hd, hr, mk, W, M = headf((-.030, .150, .705), (-.22, -1, .02), (-.30, 0, 1), .140, 'short'); s.add(hd, PERSON, 2.2, 1.); s.add(hr, PERSON, 1.4, .6); lines(s, hairline(hd, hr)); s.add(rc((-.012, .185, .52), (-.022, .165, .62), .055, .052), PERSON, 1., .8)
    for m in mk[2:]: s.add(m, PERSON, 7., 1., h=.0035, solid=False)
    for sx in (1, -1): e = [on_surface(hd, W(sx * .052 + dx, -.12, -.012 - dz), -M[:, 1] * -1, .2) for dx, dz in ((-.022, 0), (0, .010), (.022, 0))]; s.add(Tube(e, [.0058] * 3, 3), PERSON, 12., 1., h=.0035, solid=False)     # 감은 눈
    for a, b, c in LG: L_ = limb(a, b, c, (.083, .066, .050)); lines(s, band(L_, mix(A(*b), A(*c), .90), A(*c) - A(*b)))
    # 느슨한 넥타이와 깃
    fr = lambda x, z: on_surface(body, (x, .0, z), (0, 1, 0), .3) + A(0, -.007, 0); tie = Tube([fr(.004, .505), fr(.020, .42), fr(.034, .33), fr(.046, .235)], [.011, .020, .026, .031], 4, ref=(0, -1, 0))
    s.add(lambda p: (lambda c: smax(tie(p), np.abs((c[0] + c[3]) * np.cos(c[2])) - .008, .006))(tie.coord(p)), PERSON, 6., 1., h=.005, minpts=300); s.add(lambda p: ell(p, fr(.002, .512), (.021, .015, .018)), PERSON, 6., 1., h=.004)
    for sx in (1, -1): s.add(Tube([A(-.03 + sx * .055, .12, .575), fr(sx * .040, .535), fr(sx * .012 + .004, .485)], [.010, .013, .006], 4), PERSON, 5., 1., h=.0045, solid=False)
    robot(s, .455, -.075, 0)
    # 현관문 (위로 갈수록 흐려진다)
    fd = lambda p: 1 - sstep(.75, 1.45, p[:, 2]); s.add(lambda p: box(p, (0, .345, .74), (.50, .025, .74), .008), PROP, .28, .45, h=.016, solid=False, fade=fd)
    for x in (-.40, .40): s.add(lambda p, x=x: smax(np.abs(np.abs(p[:, 0] - x) - .0) - .004, np.maximum(np.abs(p[:, 1] - .318) - .004, np.maximum(p[:, 2] - 1.4, .10 - p[:, 2])), .002), PROP, 1.6, .6, h=.006, solid=False, fade=fd)
    s.add(U(.008, lambda p: box(p, (.385, .305, .88), (.032, .018, .095), .010), rc((.385, .275, .85), (.290, .270, .85), .013, .012)), PROP, 4., 1., h=.007, minpts=260)
    # 사원증: 바닥의 줄과 카드
    c = A(-.44, -.36, .006); s.add(lambda p: box(p, c, (.045, .062, .005), .004, RZ(24)), KEY, 9., 1., h=.004, minpts=360); s.add(lambda p: box(p, c + RZ(24) @ A(0, .014, .006), (.022, .024, .003), .002, RZ(24)), KEY, 14., 1., h=.004, minpts=160, solid=False)
    e = c + RZ(24) @ A(0, .066, .003); s.add(U(.003, Tube([e, e + A(-.03, .07, 0), e + A(-.02, .17, 0), e + A(.06, .235, 0), e + A(.145, .20, 0), e + A(.135, .10, 0), e + A(.05, .045, 0), e], [.0062] * 8, 5)), KEY, 12., 1., h=.004, minpts=480)
    # 서류 가방
    s.add(U(.004, lambda p: box(p, (-.50, .215, .135), (.150, .045, .115), .016, RX(9)), Tube([(-.56, .20, .25), (-.55, .195, .30), (-.45, .195, .30), (-.44, .20, .25)], [.009] * 4, 4)), PROP, .9, .55, h=.010)
    return s
def crying():
    s = Scene('crying', 56)
    pel, ch = A(0, .165, .110), A(0, .085, .395); body = U(.09, lambda p: ell(p, pel, (.155, .130, .105)), lambda p: ell(p, A(0, .165, .25), (.135, .110, .14)), lambda p: ell(p, ch, (.150, .110, .115), RX(28))); s.add(body, PERSON, 1.15, .62)
    for sx in (1, -1):
        s.add(limb((sx * .080, .13, .12), (sx * .072, -.175, .415), (sx * .078, -.205, .085), (.085, .066, .046)), PERSON, 1.35, .8); s.add(foot((sx * .080, -.215, .068), (sx * .10, -1, -.02), (0, 0, 1), 1.06), PERSON, 2.4, 1., h=.007)
        s.add(limb((sx * .160, .075, .455), (sx * .235, -.125, .300), (sx * .075, -.290, .262), (.056, .049, .038)), PERSON, 2.0, 1.); lines(s, band(limb((sx * .160, .075, .455), (sx * .235, -.125, .300), (sx * .075, -.290, .262), (.056, .049, .038)), (sx * .110, -.255, .270), (sx * -.70, -.70, -.15)), band(limb((sx * .080, .13, .12), (sx * .072, -.175, .415), (sx * .078, -.205, .085), (.085, .066, .046)), (sx * .078, -.200, .150), (0, -.1, -1)))
    s.add(hand((.080, -.288, .262), (-1, -.10, -.05), (0, 1, 0), 1.0, (0, 0, 1)), PERSON, 3., 1., h=.006); s.add(hand((-.075, -.300, .245), (1, -.12, .06), (0, 1, 0), 1.0, (0, 0, 1)), PERSON, 2.4, .95, h=.006)
    hd, hr, mk, W, M = headf((0, -.085, .565), (0, -.60, -1), (0, -1, .55), .128, 'bun', look=False); s.add(hd, PERSON, 1.6, .9); s.add(hr, PERSON, 1.9, .90); s.add(rc((0, .03, .49), (0, -.03, .55), .055, .050), PERSON, 1., .8)
    for i, (a, b, c) in enumerate(((.10, -.16, .50), (-.105, -.15, .49), (.085, -.20, .47))): s.add(Tube([W(a / .128 * .13, -.02, .04), A(a * 1.1, b, c), A(a * 1.05, b - .02, c - .075)], [.008, .007, .003], 4), PERSON, 4., 1., h=.005, solid=False)
    robot(s, -.13, -.545, 180)
    # 구겨진 휴지
    for i, (x, y, r) in enumerate(((-.260, -.200, .046), (-.350, -.330, .037), (-.345, -.060, .034))): s.add(lambda p, x=x, y=y, r=r, i=i: sph(p, (x, y, r * .85), r * .92) - .32 * r * noise((p + i) * 46) - .15 * r * np.abs(noise((p + i) * 95)), KEY, 5., 1., h=.0045, minpts=420 if i == 0 else 230)
    # 싱크대 아래 칸
    fd = lambda p: 1 - .75 * sstep(.45, .86, p[:, 2]); s.add(lambda p: box(p, (.08, .420, .43), (.55, .10, .43), .010), PROP, .36, .40, h=.016, solid=False, fade=fd)
    for x in (-.31, .0, .31): s.add(lambda p, x=x: np.maximum(np.abs(p[:, 0] - x) - .003, np.maximum(np.abs(p[:, 1] - .318) - .004, np.maximum(p[:, 2] - .80, .08 - p[:, 2]))), PROP, 2., .6, h=.005, solid=False, fade=fd)
    for x in (-.40, .40): s.add(U(.004, rc((x - .05, .300, .70), (x + .05, .300, .70), .0085, .0085)), PROP, 4., 1., h=.005)
    return s
def tooth():
    s = Scene('tooth', -10); o = A(.10, 0, 0); J = lambda x, y, z: A(x, y, z) + o
    pel, ch = J(-.70, 0, .355), J(-.42, 0, .225); body = U(.08, lambda p: ell(p, pel, (.118, .118, .110)), lambda p: ell(p, J(-.565, 0, .305), (.135, .105, .100), RY(24)), lambda p: ell(p, ch, (.110, .118, .098), RY(20))); s.add(body, PERSON, 1.15, .75)
    s.add(lambda p: smax(body(p) - .009, np.abs((p - J(-.63, 0, .33)) @ norm(A(1, 0, -.42))) - .009, .005), PERSON, 2.6, 1., h=.006, solid=False)
    for sx, dx in ((-1, .02), (1, -.03)): s.add(limb(J(-.70, sx * .070, .33), J(-.585 + dx, sx * .100, .064), J(-.845 + dx, sx * .100, .062), (.080, .060, .044)), PERSON, 1.45, .9); s.add(foot(J(-.862 + dx, sx * .100, .075), (-.75, 0, -.55), (-.5, 0, .8), .95, bare=True), PERSON, 2.6, 1., h=.006)
    s.add(limb(J(-.40, .115, .215), J(-.300, .195, .055), J(-.150, .130, .035), (.050, .044, .034)), PERSON, 1.4, .85); s.add(hand(J(-.150, .130, .032), (1, -.2, 0), (0, 0, -1), .95, (0, -1, 0)), PERSON, 2.4, .95, h=.006)
    s.add(limb(J(-.395, -.120, .225), J(-.305, -.225, .070), J(-.145, -.205, .075), (.051, .045, .035)), PERSON, 1.7, 1.); hw = J(-.110, -.203, .078); s.add(lambda p: smin(ell(p, hw, (.042, .034, .036)), rcone(p, hw + A(-.01, .01, .03), hw + A(.04, .012, .036), .014, .011), .012), PERSON, 3.2, 1., h=.005)
    hd, hr, mk, W, M = headf(J(-.195, -.030, .170), (1, -.38, -.10), (-.05, .62, 1), .138, 'bowl'); s.add(hd, PERSON, 2.2, 1.); s.add(hr, PERSON, 1.4, .60); lines(s, hairline(hd, hr))
    for m in mk: s.add(m, PERSON, 7., 1., h=.0035, solid=False)
    # 손전등과 빛줄기
    f0 = hw + A(-.045, 0, 0); dr = norm(A(1, .10, -.12)); s.add(U(.004, rc(f0, f0 + dr * .125, .0155, .0155), rc(f0 + dr * .130, f0 + dr * .165, .019, .029)), PROP, 7., 1., h=.005, minpts=330)
    tip = f0 + dr * .17; s.beam = (tip, dr, .36, 13)
    # 소파: 앞 모서리와 다리는 또렷하게, 나머지는 성기게
    x0, x1 = .16, 1.02; s.add(lambda p: box(p, ((x0+x1)/2, .245, .265), ((x1-x0)/2, .250, .085), .035), PROP, .55, .45, h=.014, solid=False); s.add(lambda p: box(p, ((x0+x1)/2 + .06, .245, .405), ((x1-x0)/2 - .075, .235, .055), .045), PROP, .40, .32, h=.014, solid=False)
    s.add(lambda p: smin(box(p, (x0 + .055, .245, .36), (.070, .250, .19), .055), box(p, (x0 + .055, .245, .55), (.082, .252, .042), .040), .03), PROP, .50, .42, h=.014, solid=False)
    s.add(lambda p: np.maximum(np.abs(np.hypot(p[:, 1] - .012, p[:, 2] - .188) - .0) - .006, np.maximum(x0 + .02 - p[:, 0], p[:, 0] - x1)), PROP, 4., 1., h=.005, solid=False)
    s.add(rc((x0 + .075, .035, .175), (x0 + .075, .035, .012), .026, .017), PROP, 6., 1., h=.006, minpts=260); s.add(rc((x1 - .06, .035, .175), (x1 - .06, .035, .012), .026, .017), PROP, 3., .8, h=.006)
    s.add(lambda p: box(p, ((x0+x1)/2 + .02, .455, .56), ((x1-x0)/2, .055, .15), .05), PROP, .42, .36, h=.014, solid=False)
    robot(s, .76, -.075, -90)
    t = A(.475, -.110, 0); T = U(.010, lambda p: ell(p, t + A(0, 0, .045), (.0240, .0210, .0170)), lambda p: ell(p, t + A(-.0125, 0, .056), (.0115, .0135, .0115)), lambda p: ell(p, t + A(.0125, 0, .056), (.0115, .0135, .0115)), rc(t + A(-.012, 0, .036), t + A(-.016, 0, .006), .0115, .0055), rc(t + A(.012, 0, .036), t + A(.016, 0, .006), .0115, .0055)); s.add(T, KEY, 34., 1., h=.0034, minpts=460)
    return s

# ------------------------------------------------------------ 점 뽑기
def sample(sc, seed=3):
    rng = np.random.RandomState(seed); C = []; big = [q for q in sc.parts if q['solid']]
    uni = lambda p: np.min([q['f'](p) for q in big], axis=0)
    for i, q in enumerate(sc.parts):
        lo, hi = bounds_guess(q['f'], *q['box'], h=.06); lo, hi = bounds_guess(q['f'], lo, hi, h=max(.016, float((hi - lo).max()) / 26)); P, Q = surface_nets(q['f'], lo, hi, q['h']); P = relax(q['f'], P, Q, 2, .4); T = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
        fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); ar = np.linalg.norm(fn, axis=1) / 2; tot = ar.sum(); m = int(min(60000, tot * 16000 * q['dens'] + q['min'] * 4)); f = rng.choice(len(T), m, p=ar / tot); r1 = np.sqrt(rng.rand(m)); r2 = rng.rand(m)
        p = P[T[f, 0]] * (1 - r1)[:, None] + P[T[f, 1]] * (r1 * (1 - r2))[:, None] + P[T[f, 2]] * (r1 * r2)[:, None]; n = norm(fn[f]); keep = (p[:, 2] > -.004)
        if q['solid']: keep &= np.min([g['f'](p) for g in big if g is not q] + [np.full(m, 9.)], axis=0) > -.003                        # 다른 덩어리 속에 묻힌 점은 뺀다
        p, n = p[keep], n[keep]; C.append((p, n, np.full(len(p), i)))
    P = np.concatenate([c[0] for c in C]); Nn = np.concatenate([c[1] for c in C]); I = np.concatenate([c[2] for c in C])
    # 보는 쪽에서 보이는지 (구체 추적)
    Rv = RZ(-sc.yaw); vis = np.zeros(len(P))
    for az in (-22, 16):
        v = Rv @ (RZ(az) @ VIEW); t = np.full(len(P), .012); ok = np.ones(len(P), bool)
        for _ in range(15): d = uni(P + v * t[:, None]); ok &= d > .0008; t += np.clip(d, .008, .3)
        vis += ok & ((Nn @ v) > -.05)
    vis /= 2; part = sc.parts; dens = np.array([q['dens'] for q in part])[I]; kind = np.array([q['kind'] for q in part])[I]; br = np.array([q['br'] for q in part])[I]; sol = np.array([q['solid'] for q in part])[I]
    fade = np.ones(len(P))
    for i, q in enumerate(part):
        if q['fade']: m = I == i; fade[m] = q['fade'](P[m])
    w = np.where(sol, .10 + .90 * vis, .30 + .70 * vis) * (.06 + .94 * fade); keep = rng.rand(len(P)) < w; P, Nn, I, vis, dens, kind, br, fade = [a[keep] for a in (P, Nn, I, vis, dens, kind, br, fade)]
    # 고르게 솎기: 밀도에 맞춘 간격으로 푸아송 원반
    order = rng.permutation(len(P)); mn = np.array([q['min'] for q in part]); lim = N - 420 if hasattr(sc, 'beam') else N
    def thin(r0):
        kd = kdtree.KDTree(len(P)); [kd.insert(P[i], i) for i in range(len(P))]; kd.balance(); dead = np.zeros(len(P), bool); out = []; rad = r0 / np.sqrt(dens)
        for i in order:
            if dead[i]: continue
            out.append(i)
            for _, j, _ in kd.find_range(P[i], rad[i]): dead[j] = True
        return np.array(out)
    r = .0115; best = None
    for _ in range(5):                                                                 # 개수 ~ 1/r^2 로 간격 맞추기
        o = thin(r)
        if len(o) >= lim and (best is None or len(o) < len(best)): best = o
        if lim <= len(o) < lim * 1.02: break
        r *= (len(o) / (lim * 1.01)) ** .5
    o = best[np.sort(rng.permutation(len(best))[:lim])] if best is not None else o
    P, Nn, I, vis, kind, br, fade = [x[o] for x in (P, Nn, I, vis, kind, br, fade)]
    L = Rv @ LIGHT; v0 = Rv @ VIEW; lam = np.clip(Nn @ L, 0, 1); rim = (1 - np.abs(Nn @ v0)) ** 2; ao = np.zeros(len(P))
    for d in (.03, .08): ao += .5 * np.clip((d - uni(P + Nn * d)) / d, 0, 1)
    B = br * (.42 + .50 * lam + .35 * rim) * (1 - .55 * ao) * (.55 + .45 * vis) * (.35 + .65 * fade); fe = np.array([not q['solid'] and q['dens'] >= 2 for q in part])[I] | (kind == KEY); B = np.where(fe, np.maximum(B, .78 * br * (.4 + .6 * fade)), B)
    if hasattr(sc, 'beam'):                                                            # 손전등 빛줄기: 성긴 원뿔
        tip, d, ln, half = sc.beam; k = N - len(P); u = rng.rand(k) ** .6; e1 = norm(np.cross(d, A(0, 0, 1))); e2 = np.cross(d, e1); an = rng.randint(0, 16, k) / 16 * 2 * PI; rr = np.tan(math.radians(half)) * u * ln + .024
        q = tip + d * (u * ln)[:, None] + (e1 * np.cos(an)[:, None] + e2 * np.sin(an)[:, None]) * rr[:, None]; ok = q[:, 2] > .001; q = q[ok]; P = np.concatenate([P, q]); kind = np.concatenate([kind, np.full(len(q), PROP)]); B = np.concatenate([B, .75 * (1 - u[ok] * .75)])
    P = P @ RZ(sc.yaw).T; return P, kind, np.clip(B, .04, 1)

def main(only=None):
    blob = bytearray(); js = dict(format='int16 x,y,z (three.js axes, y up, metres = value * scale) + uint8 kind + uint8 brightness', stride=8, kinds=['person', 'robot', 'prop', 'key'], scenes=[]); res = {}
    for fn in (crawl, crayon, overtime, crying, tooth):
        if only and fn.__name__ not in only: continue
        P, k, b = sample(fn()); lo, hi = P.min(0), P.max(0); P = P - A((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 0); G = P @ C4.T; sc = float(np.abs(G).max() / 32767); o = np.random.RandomState(1).permutation(len(G)); G, k, b = G[o], k[o], b[o]
        a = np.zeros(len(G), dtype=[('p', '<i2', 3), ('k', 'u1'), ('b', 'u1')]); a['p'] = np.round(G / sc); a['k'] = k; a['b'] = u8(b); js['scenes'].append(dict(name=fn.__name__, offset=len(blob), count=len(G), scale=sc, min=[round(float(x), 4) for x in G.min(0)], max=[round(float(x), 4) for x in G.max(0)], kinds=[int((k == i).sum()) for i in range(4)])); blob += a.tobytes(); print(js['scenes'][-1], flush=True)
    if not only:
        os.makedirs(OUT, exist_ok=True); open(os.path.join(OUT, 'memories.bin'), 'wb').write(blob); json.dump(js, open(os.path.join(OUT, 'memories.json'), 'w'), indent=1)
    else: open('/tmp/claude-0/s/183381342805/scratchpad/ppl/mem.bin', 'wb').write(blob); json.dump(js, open('/tmp/claude-0/s/183381342805/scratchpad/ppl/mem.json', 'w'))
if __name__ == '__main__': main(sys.argv[1:])
