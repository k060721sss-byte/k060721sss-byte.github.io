"""로봇청소기 탈출 - 효과음."""
from audio_inst import *


# ---------- 고리용: 처음부터 주기적인 재료 ----------
def pnoise(L, gain, rng):
    """길이 L 초마다 정확히 되풀이되는 잡음. gain(f)->크기"""
    n = ns(L)
    f = np.fft.rfftfreq(n, 1 / SR)
    X = gain(np.maximum(f, 1)) * np.exp(1j * rng.uniform(0, TAU, len(f)))
    X[0] = 0
    x = np.fft.irfft(X, n)
    return x / np.sqrt((x ** 2).mean())


def pcurve(L, k, rng, hi=None):
    """주기적인 느린 곡선 (표준편차 1)"""
    n = ns(L)
    t = np.arange(n) / n
    y = np.zeros(n)
    for j in range(1, k + 1):
        y += rng.normal() / j ** 0.5 * np.cos(TAU * j * t + rng.uniform(0, TAU))
    return y / (y.std() + 1e-9)


def ptone(L, f, cents=None, ph=0.0):
    """주기에 맞춘 사인파. cents 는 주기적인 떨림"""
    n = ns(L)
    k = round(f * L)
    p = TAU * k * np.arange(n) / n + ph
    if cents is not None:
        d = np.cumsum((2 ** (cents / 1200) - 1) * f * TAU / SR)
        p += d - d[-1] * np.arange(1, n + 1) / n
    return np.sin(p)


def pfilt(fn, x):
    return periodic(fn, x)


def band(f, lo, hi, s=1.0):
    return 1 / np.sqrt(1 + (lo / f) ** (4 * s)) / np.sqrt(1 + (f / hi) ** (4 * s))


def put(x, t, y, g=1.0, wrap=False):
    i = ns(t)
    n = len(x)
    if wrap:
        idx = (np.arange(len(y)) + i) % n
        np.add.at(x, idx, y * g)
        return
    m = min(len(y), n - i)
    if m > 0:
        x[i : i + m] += y[:m] * g


def verb(x, ir, send, tail=0.6):
    """모노 효과음에 작은 방의 울림"""
    n = len(x) + ns(tail)
    w = signal.fftconvolve(x, ir.mean(0))[:n] * db(send)
    y = np.zeros(n)
    y[: len(x)] = x
    y[: len(w)] += w
    return y


def knock(modes, t60, dur, nz=0.4, nzf=2000, vel=1.0, rng=None, hard=0.001):
    """무언가에 부딪히는 소리: 모드 + 짧은 잡음"""
    rng = rng or np.random.default_rng(1)
    f = np.array([m[0] for m in modes], float)
    a = np.array([m[1] for m in modes], float)
    x = modal(f, a, np.asarray(t60) * (f[0] / f) ** 0.4, dur, rng.uniform(-0.6, 0.6, len(f)))
    k = min(len(x), ns(0.06))
    x[:k] += lp(noise(k, rng), nzf, 1) * np.exp(-np.arange(k) / SR / 0.006) * nz
    return fade(x, hard, dur * 0.3) * vel


def grains(dur, count, lo, hi, dens, rng, size=(0.002, 0.009), wrap=False):
    """알갱이 소리 (눈, 종이, 낙엽 같은 바스락거림). dens(u)->밀도"""
    n = ns(dur)
    x = np.zeros(n + (0 if wrap else ns(0.05)))
    u = rng.random(count * 4)
    keep = u[rng.random(count * 4) < dens(u)][:count]
    for q in keep:
        L = ns(rng.uniform(*size))
        f = np.exp(rng.uniform(np.log(lo), np.log(hi)))
        t = np.arange(L) / SR
        g = np.sin(TAU * f * t + rng.uniform(0, 6)) * np.sin(np.pi * np.arange(L) / L) ** 1.5 * rng.normal(0, 1) * rng.random()
        put(x, q * dur, g, wrap=wrap)
    return x[:n] if wrap else x


# ======================================================================
def motor():
    L = 3.0
    r = rng_for("motor")
    wob = pcurve(L, 6, r) * 7 + 5 * np.sin(TAU * 9 * np.arange(ns(L)) / ns(L))
    x = np.zeros(ns(L))
    for k, a in [(1, 0.5), (2, 1.0), (3, 0.5), (4, 0.55), (5, 0.16), (6, 0.3), (8, 0.14), (12, 0.1)]:
        x += a * ptone(L, 92 * k, wob * (1 + 0.1 * k), r.uniform(0, 6)) * (1 + 0.1 * pcurve(L, 9, r))
    x += 0.075 * ptone(L, 1187, wob * 1.4) + 0.045 * ptone(L, 1780.3, wob * 1.4, 1)  # 모터의 가는 울음
    air = pnoise(L, lambda f: f ** -0.55 * band(f, 260, 2300), r)
    brush = pnoise(L, lambda f: band(f, 900, 3000), r)
    n = ns(L)
    pul = np.zeros(n)
    K = 63  # 초당 21번 털이 바닥을 스친다
    for i in range(K):
        p = np.exp(-np.arange(ns(0.045)) / SR / 0.012) * (1 - np.exp(-np.arange(ns(0.045)) / SR / 0.003))
        put(pul, i * L / K + r.normal(0, 0.0015) + 0.01, p, r.uniform(0.6, 1.2), wrap=True)
    x = x * 0.5 + air * 0.2 * (1 + 0.1 * pcurve(L, 7, r)) + brush * (0.03 + 0.4 * pul)
    return pfilt(lambda y: lp(hp(y, 70, 2), 3300, 2), x)


def suction():
    L = 2.5
    r = rng_for("suction")
    x = pnoise(L, lambda f: f ** -0.4 * band(f, 380, 2600), r) * (1 + 0.14 * pcurve(L, 16, r))
    for f, a in [(640, 0.9), (1180, 0.7), (1950, 0.35)]:  # 관의 울림
        x += a * pnoise(L, lambda q, f=f: 1 / np.sqrt(1 + ((q - f) / (f * 0.06)) ** 2) ** 1.6, r) * 0.55
    x += 0.35 * ptone(L, 208, pcurve(L, 5, r) * 8) + 0.2 * ptone(L, 416, pcurve(L, 5, r) * 8)
    return pfilt(lambda y: lp(hp(y, 120, 2), 4600, 2), x)


def boost():
    n = ns(0.95)
    t = np.arange(n) / SR
    r = rng_for("boost")
    f = 130 + 470 * (1 - np.exp(-t / 0.13)) - 150 * np.clip((t - 0.45) / 0.5, 0, 1)
    ph = TAU * np.cumsum(f) / SR
    e = env_pts(n, [(0, 0), (0.05, 1), (0.4, 0.85), (0.95, 0)], 0.04)
    x = (np.sin(ph) + 0.5 * np.sin(2 * ph + 1) + 0.28 * np.sin(3 * ph) + 0.12 * np.sin(5 * ph)) * 0.3 * e
    fc = 500 + 2600 * np.exp(-(((t - 0.2) / 0.16) ** 2)) + 400
    w = tv_filter(noise(n, r), lambda ff, tt: np.exp(-(np.log2((ff + 1) / np.interp(tt[0], t, fc)) / 0.9) ** 2))
    x += w * 0.42 * env_pts(n, [(0, 0), (0.07, 1), (0.25, 0.8), (0.95, 0)], 0.04)
    put(x, 0.0, soft_kick(1.0), 0.75)
    return verb(fade(x, 0.002, 0.15), room(), -20, 0.25)


def bump_soft():
    r = rng_for("bs")
    x = knock([(104, 1), (186, 0.6), (342, 0.35), (610, 0.16)], 0.16, 0.32, 0.35, 900, 1, r, 0.003)
    put(x, 0.012, knock([(820, 0.12), (1430, 0.06)], 0.05, 0.1, 0.05, 2500, 1, r))
    return verb(x, room(), -18, 0.2)


def bump_hard():
    r = rng_for("bh")
    x = np.zeros(ns(0.55))
    put(x, 0, knock([(88, 1), (171, 0.8), (296, 0.5), (523, 0.4), (980, 0.26), (1710, 0.12)], 0.26, 0.5, 0.9, 2600, 1, r))
    put(x, 0.004, knock([(640, 0.35), (1240, 0.25), (2250, 0.12)], 0.08, 0.2, 0.3, 4000, 1, r))
    for i, t in enumerate([0.07, 0.105, 0.155, 0.19, 0.25]):  # 먼지통이 덜그럭
        put(x, t, knock([(r.uniform(700, 1100), 0.3), (r.uniform(1500, 2300), 0.2)], 0.05, 0.1, 0.1, 3000, 0.42 * 0.72 ** i, r))
    return verb(x, room(), -14, 0.3)


# --- 가전제품 알림음: 작은 스피커에서 나는 동글동글한 소리 ---
def chime(n, dur=0.45, vel=0.7):
    f = hz(n)
    N = ns(dur)
    t = np.arange(N) / SR
    e = np.exp(-t / (dur * 0.3)) * 0.8 + 0.2 * np.exp(-t / (dur * 0.8))
    m = 0.55 * np.exp(-t / 0.05)
    x = np.sin(TAU * f * t + m * np.sin(TAU * f * 3 * t)) + 0.24 * np.sin(TAU * f * 2 * t) * np.exp(-t / 0.12) + 0.1 * np.sin(TAU * f * 1.003 * t)
    return fade(x * e, 0.004, 0.06) * vel * 0.6


def jingle(seq, tail=0.5):
    T = max(t + d for t, _, d, _ in seq)
    x = np.zeros(ns(T + 0.05))
    for t, n, d, v in seq:
        put(x, t, chime(n, d, v))
        put(x, t, chime(up_(n, -12), d, v * 0.3))
    x = bp(x, 330, 6000, 1)
    return verb(x, room(), -15, tail)


def up_(n, k):
    return midi(n) + k


def jingle_start():  # 레미라 (주제의 '나가는 길') + 톡
    b = 0.15
    return jingle([(0, "D6", .3, .6), (b, "E6", .3, .62), (2 * b, "A6", .6, .8), (4.4 * b, "F#6", .3, .55), (5.4 * b, "A6", .9, .75), (5.4 * b, "D6", .9, .4)])


def jingle_done():  # 거울 음형(돌아오는 길)이 집에 닿는다
    b = 0.19
    return jingle([(0, "A6", .35, .6), (b, "F#6", .35, .6), (2 * b, "E6", .35, .58), (3 * b, "B5", .6, .7), (5 * b, "E6", .4, .62), (6.2 * b, "D6", 1.2, .8), (6.2 * b, "F#5", 1.2, .5), (6.35 * b, "A5", 1.1, .4)])


def jingle_error():
    b = 0.2
    return jingle([(0, "F6", .3, .62), (b, "E6", .3, .6), (2 * b, "Bb5", .5, .72), (4.4 * b, "E6", .28, .5), (5.3 * b, "Bb5", .7, .66)])


def alarm():
    L = 1.2
    x = np.zeros(ns(L))
    for t, n, v in [(0.0, "E6", .7), (0.14, "E6", .6), (0.28, "A6", .85)]:
        put(x, t + 0.01, chime(n, 0.3, v), wrap=True)
        put(x, t + 0.01, chime(up_(n, -12), 0.26, v * 0.35), wrap=True)
    return pfilt(lambda y: bp(y, 300, 5500, 1), x)


def glitch():
    n = ns(1.0)
    t = np.arange(n) / SR
    r = rng_for("glitch")
    p = np.full(n, midi("A6"))
    seg = [(0, "E6"), (0.09, "A6"), (0.16, "E6"), (0.2, "E6"), (0.24, "Bb6"), (0.29, "Eb6"), (0.33, "A5"), (0.42, "E5"), (0.5, "Bb4"), (0.6, "E4")]
    for a, m in seg:
        p[ns(a):] = midi(m)
    f = hz(0) * 2 ** (p / 12) * (1 - 0.45 * np.clip((t - 0.6) / 0.35, 0, 1))
    x = np.sin(TAU * np.cumsum(f) / SR)
    x = np.tanh(2.2 * x) * 0.5 + 0.5 * x
    gate = np.ones(n)
    for a, b in [(0.075, 0.09), (0.15, 0.16), (0.19, 0.2), (0.23, 0.24), (0.28, 0.29), (0.32, 0.33), (0.405, 0.42), (0.47, 0.5), (0.57, 0.6)]:
        gate[ns(a) : ns(b)] = 0
    gate = np.convolve(gate, np.hanning(ns(0.004)) / np.hanning(ns(0.004)).sum(), "same")
    h = 14  # 낮은 표본율로 끊기는 느낌
    xh = np.repeat(x[::h], h)[:n]
    x = x * (1 - np.clip((t - 0.15) / 0.3, 0, 1)) + xh * np.clip((t - 0.15) / 0.3, 0, 1)
    x = lp(x * gate, 3600, 2) * env_pts(n, [(0, 0.8), (0.3, 1), (0.6, 0.9), (0.95, 0)], 0.02)
    x += bp(noise(n, r), 600, 2800, 1) * np.abs(slow_noise(n, 45, r)) * 0.12 * env_pts(n, [(0, 0), (0.15, 1), (0.6, 0.8), (0.8, 0)])
    put(x, 0.62, knock([(120, 0.9), (240, 0.4), (900, 0.1)], 0.2, 0.36, 0.3, 1500, 0.9, r))
    return verb(fade(x, 0.003, 0.08), room(), -17, 0.3)


def gulp():
    x = np.zeros(ns(1.05))
    r = rng_for("gulp")

    def bubble(f0, f1, d, curve=1.0):
        n = ns(d)
        u = np.arange(n) / n
        f = f0 * (f1 / f0) ** (u ** curve)
        return np.sin(TAU * np.cumsum(f) / SR) * np.sin(np.pi * u ** 0.6) ** 1.2

    n = ns(0.13)
    put(x, 0, bp(noise(n, r), 500, 2600, 1) * np.linspace(0, 1, n) ** 2.2, 0.55)  # 빨려 들어감
    put(x, 0.115, bubble(210, 920, 0.075, 1.4), 0.85)   # 뽁
    put(x, 0.12, knock([(150, 0.8), (290, 0.4)], 0.12, 0.2, 0.2, 900, 0.7, r))
    put(x, 0.205, bubble(520, 230, 0.09, 0.8), 0.5)    # 꿀꺽
    t, gap = 0.31, 0.034
    for i in range(13):  # 관을 굴러 먼지통으로
        f = r.uniform(780, 1500) * (1 - 0.02 * i)
        put(x, t, knock([(f, 0.5), (f * 1.62, 0.3), (f * 2.4, 0.12)], 0.045, 0.09, 0.14, 3200, r.uniform(0.75, 1.35) * 0.93 ** i, r))
        t += gap * r.uniform(0.7, 1.35)
        gap *= 1.055
    put(x, t + 0.02, knock([(330, 0.8), (560, 0.4), (1210, 0.16)], 0.12, 0.2, 0.2, 1800, 0.85, r))
    return verb(x, room(), -19, 0.2)


def _cloud(dur, dens, scale, r, count=130, up=True):
    """라이다 점들이 하나씩 켜지는 소리"""
    x = np.zeros(ns(dur + 0.6))
    for i in range(count):
        u = r.random()
        if r.random() > dens(u):
            continue
        k = int(np.clip((u if up else 1 - u) * len(scale) + r.normal(0, 2.0), 0, len(scale) - 1))
        g = modal([hz(scale[k]), hz(scale[k]) * 2.005], [0.5, 0.08], [r.uniform(0.12, 0.5), 0.1], 0.4)
        put(x, u * dur, fade(g, 0.003, 0.05), r.uniform(0.1, 0.5) * dens(u))
    return x


def memory_in():
    r = rng_for("min")
    sc = [midi(n) for n in "D5 E5 F#5 A5 B5 D6 E6 F#6 A6 B6 D7 E7".split()]
    x = _cloud(1.7, lambda u: 0.25 + 0.75 * u, sc, r, 170)
    n = len(x)
    t = np.arange(n) / SR
    sw = lp(noise(n, r), 2500, 1) * env_pts(n, [(0, 0), (1.5, 0.1), (1.72, 0), (3, 0)], 0.08)
    x += bp(sw, 400, 3000, 1) * 1.2
    for tt, m, v in [(0.95, "D6", .4), (1.2, "E6", .45), (1.45, "A6", .7)]:
        put(x, tt, glassy(m, v, 0.85, 0.03).mean(0), 0.8)
    f = 70 + 90 * np.clip(t / 1.5, 0, 1) ** 2
    x += np.sin(TAU * np.cumsum(f) / SR) * env_pts(n, [(0, 0), (1.35, 0.22), (1.6, 0), (3, 0)], 0.06)
    return verb(x, glass(), -13, 0.6)


def memory_out():
    r = rng_for("mout")
    sc = [midi(n) for n in "D5 E5 F#5 A5 B5 D6 E6 F#6 A6 B6 D7 E7".split()]
    x = _cloud(1.2, lambda u: (1 - u) ** 1.2, sc, r, 150, up=False)
    for tt, m, v in [(0.0, "F#6", .6), (0.2, "E6", .5), (0.4, "B5", .55)]:
        put(x, tt, glassy(m, v, 1.1, 0.012).mean(0), 0.8)
    n = len(x)
    x += bp(noise(n, r), 350, 2200, 1) * env_pts(n, [(0, 0.12), (0.5, 0.04), (1.1, 0), (3, 0)], 0.05)
    return verb(x, glass(), -13, 0.5)


# --- 고양이 ---
def meow(dur, f0, fm, amp, r, rough=0.0, breath=0.05, tail=0.25):
    """f0: [(초, Hz)], fm: [(초, F1, F2, F3)], amp: [(초, 크기)] : 고양이 성도(사람의 절반 길이)에 맞춘 포먼트"""
    n = ns(dur)
    t = np.arange(n) / SR
    f = env_pts(n, f0, 0.05)
    f = f * 2 ** ((6 * slow_noise(n, 14, r) + 9 * np.sin(TAU * 7.5 * t) * np.clip(t / dur - 0.25, 0, 1)) / 1200)
    F = [env_pts(n, [(q[0], q[i]) for q in fm], 0.045) for i in (1, 2, 3)]
    e = env_pts(n, amp, 0.025)
    ph = TAU * np.cumsum(f) / SR
    H = 64
    idx = np.arange(0, n, H)
    y = np.zeros(n)
    for k in range(1, 16):
        fk = f[idx] * k
        g = np.zeros(len(idx))
        for Fi, bw, a in zip(F, (330, 420, 650), (1.0, 0.75, 0.32)):
            g += a / np.sqrt(1 + ((fk - Fi[idx]) / (bw * 0.5)) ** 2)
        g *= k ** -0.55 * np.clip((8200 - fk) / 1800, 0, 1) * np.clip(e[idx], 0, 1) ** (0.12 * (k - 1))  # 크게 울수록 밝다
        y += np.interp(np.arange(n), idx, g) * np.sin(k * ph + 0.7 * k)
    if rough:  # 갈라지는 목소리: 반 옥타브 아래 떨림
        y *= 1 + rough * np.sin(ph / 2) * env_pts(n, [(0, 1), (dur * 0.35, 0.5), (dur * 0.7, 0.5), (dur, 1)])
    b = np.zeros(n)
    nz = noise(n, r)
    for Fi, a in zip(F, (0.6, 1.0, 0.7)):
        c = float(np.mean(Fi))
        b += bp(nz, c * 0.8, min(c * 1.25, 9000), 1) * a
    y = (y + b * breath) * e
    y = shelf(hp(y, 260, 2), 5000, -5)
    return verb(fade(y, 0.006, 0.03), room(), -19, tail)


def meow_1():  # 짧고 퉁명스러운 "먕"
    r = rng_for("m1")
    return meow(0.46, [(0, 470), (0.09, 610), (0.18, 655), (0.32, 560), (0.46, 430)],
                [(0, 520, 2700, 4300), (0.07, 700, 2900, 4500), (0.17, 1450, 2300, 4400), (0.3, 1050, 1750, 4100), (0.46, 600, 1150, 3700)],
                [(0, 0), (0.035, 0.28), (0.09, 0.55), (0.17, 1), (0.28, 0.75), (0.38, 0.34), (0.46, 0)], r, 0.28, 0.06)


def meow_2():  # 물어보는 "미야앙?"
    r = rng_for("m2")
    return meow(0.72, [(0, 540), (0.1, 640), (0.24, 690), (0.4, 665), (0.56, 760), (0.68, 880), (0.72, 890)],
                [(0, 480, 2800, 4400), (0.12, 680, 3050, 4700), (0.3, 1350, 2500, 4600), (0.46, 1500, 2300, 4500), (0.62, 1150, 1950, 4300), (0.72, 850, 1600, 4100)],
                [(0, 0), (0.05, 0.3), (0.14, 0.6), (0.32, 1), (0.5, 0.85), (0.62, 0.62), (0.72, 0)], r, 0.06, 0.05)


def meow_3():  # 길게 조르는 "미아아우"
    r = rng_for("m3")
    return meow(1.12, [(0, 500), (0.12, 640), (0.3, 790), (0.48, 830), (0.7, 760), (0.92, 610), (1.12, 480)],
                [(0, 480, 2700, 4300), (0.14, 720, 3000, 4600), (0.34, 1400, 2450, 4600), (0.6, 1600, 2300, 4500), (0.82, 1150, 1750, 4200), (1.0, 750, 1250, 3800), (1.12, 550, 1000, 3600)],
                [(0, 0), (0.05, 0.25), (0.16, 0.6), (0.36, 1), (0.66, 0.95), (0.86, 0.6), (1.02, 0.28), (1.12, 0)], r, 0.12, 0.05)


def purr():
    L = 3.2
    r = rng_for("purr")
    x = np.zeros(ns(L))
    t = 0.0
    # 두 번의 숨: 내쉴 때 낮고 크게, 들이쉴 때 조금 높고 작게
    while t < L - 0.02:
        u = (t % 1.6) / 1.6
        out = u < 0.55
        rate = (25.0 if out else 27.5) * (1 + r.normal(0, 0.012))
        v = np.sin(np.pi * (u / 0.55 if out else (u - 0.55) / 0.45)) ** 0.5
        v = 0.28 + 0.72 * v if out else 0.24 + 0.4 * v
        n = ns(0.05)
        tt = np.arange(n) / SR
        k = modal([72, 148, 236, 395, 640], [0.7, 1.0, 0.75, 0.4, 0.2], [0.05, 0.045, 0.04, 0.03, 0.02], 0.05, r.uniform(-0.5, 0.5, 5))
        k += bp(noise(n, r), 300, 1700, 1) * np.exp(-tt / 0.007) * (0.5 if out else 0.62)
        put(x, t, fade(k, 0.002, 0.012), v * r.uniform(0.85, 1.12), wrap=True)
        t += 1 / rate
    x += pnoise(L, lambda f: band(f, 300, 1500), r) * 0.035
    return pfilt(lambda y: lp(hp(y, 45, 2), 2600, 2), x)


def hiss():
    n = ns(0.85)
    r = rng_for("hiss")
    e = env_pts(n, [(0, 0), (0.03, 1), (0.12, 0.85), (0.45, 0.6), (0.85, 0)], 0.015)
    t = np.arange(n) / SR
    fc = env_pts(n, [(0, 2300), (0.08, 3500), (0.5, 3100), (0.85, 2300)], 0.03)
    x = tv_filter(noise(n, r), lambda f, tt: 1 / np.sqrt(1 + ((f - np.interp(tt[0], t, fc)) / 900) ** 4) + 0.3 * np.exp(-(((f - 5600) / 1300) ** 2)) + 0.12 * np.exp(-(((f - 1100) / 400) ** 2)))
    x *= e * (1 + 0.16 * slow_noise(n, 55, r))
    x += lp(saw(np.full(n, 88.0) * (1 + 0.05 * slow_noise(n, 20, r))), 700, 2) * 0.09 * e  # 목 안쪽의 그르렁
    return verb(fade(x, 0.004, 0.1), room(), -21, 0.15)


def swipe():
    n = ns(0.3)
    r = rng_for("swipe")
    t = np.arange(n) / SR
    fc = 700 + 2500 * np.exp(-(((t - 0.09) / 0.05) ** 2))
    x = tv_filter(noise(n, r), lambda f, tt: np.exp(-(np.log2((f + 1) / np.interp(tt[0], t, fc)) / 0.6) ** 2)) * np.exp(-(((t - 0.085) / 0.042) ** 2))
    for i in range(3):  # 발톱이 플라스틱을 톡톡톡
        put(x, 0.112 + 0.011 * i, knock([(1350 + 170 * i, 0.4), (2500, 0.16)], 0.04, 0.09, 0.2, 3500, 0.42 - 0.09 * i, r))
    return verb(x, room(), -18, 0.2)


def door_creak():
    dur = 1.5
    n = ns(dur)
    r = rng_for("creak")
    x = np.zeros(n)
    t = 0.05
    while t < dur - 0.12:
        u = t / dur
        rate = 34 + 95 * np.sin(np.pi * u) ** 2 + 26 * np.sin(TAU * 1.7 * u + 1) + r.normal(0, 3)
        rate = max(20, rate)
        v = np.sin(np.pi * u) ** 0.7 * r.uniform(0.6, 1.1)
        q = 1 + 0.28 * np.sin(np.pi * u)
        k = modal(np.array([318, 530, 865, 1290, 1880]) * q, [0.5, 1.0, 0.7, 0.42, 0.2], [0.035, 0.03, 0.025, 0.018, 0.012], 0.04)
        put(x, t, fade(k, 0.0008, 0.01), v)
        t += 1 / rate
    x = lp(x, 3200, 1)
    put(x, dur - 0.17, knock([(96, 0.9), (190, 0.5), (420, 0.2)], 0.14, 0.17, 0.2, 900, 0.9, r))
    return verb(x, room(), -14, 0.35)


def door_lever():
    r = rng_for("lever")
    x = np.zeros(ns(2.0))
    # 손잡이: 딸깍, 용수철, 덜컥
    put(x, 0.02, knock([(1240, 0.4), (2130, 0.3), (3320, 0.12), (420, 0.3)], 0.05, 0.12, 0.3, 4000, 0.55, r))
    n = ns(0.14)
    tt = np.arange(n) / SR
    put(x, 0.06, np.sin(TAU * np.cumsum(880 + 500 * tt / 0.14 + 60 * np.sin(TAU * 60 * tt)) / SR) * np.sin(np.pi * tt / 0.14) ** 2, 0.07)
    put(x, 0.21, knock([(240, 0.8), (515, 0.5), (1130, 0.35), (2480, 0.12)], 0.09, 0.2, 0.5, 3000, 0.95, r))
    # 미닫이가 레일을 구른다
    m = ns(1.2)
    t = np.arange(m) / SR
    sp = env_pts(m, [(0, 0), (0.25, 0.8), (0.6, 1), (1.05, 0.55), (1.2, 0)], 0.08)
    roll = tv_filter(noise(m, r), lambda f, q: lowpass_gain(f, (350 + 1100 * np.interp(q[0], t, sp))[None, :], 1.5) * (f > 70)) * sp * 0.62
    ph = np.cumsum(8 + 14 * sp) / SR
    for i in np.where(np.diff(np.floor(ph)) > 0)[0]:
        put(roll, i / SR, knock([(180, 0.5), (390, 0.35), (760, 0.15)], 0.06, 0.1, 0.12, 1400, 0.42 * sp[i] * r.uniform(0.7, 1.2), r))
    put(x, 0.36, roll)
    put(x, 1.54, knock([(82, 1), (164, 0.6), (310, 0.25)], 0.2, 0.3, 0.25, 700, 0.85, r, 0.004))
    return verb(x, room(), -16, 0.35)


def lock():
    x = np.zeros(ns(1.75))
    r = rng_for("lock")

    def beep(n, d, v):
        t = np.arange(ns(d)) / SR
        f = hz(n)
        y = np.sin(TAU * f * t) + 0.22 * np.sin(TAU * 3 * f * t) * (f * 3 < 8000) + 0.1 * np.sin(TAU * 2 * f * t)
        return fade(y, 0.003, 0.02) * v * 0.5 * np.exp(-t / (d * 1.6))

    for t, n, d, v in [(0, "E6", .09, .6), (0.12, "A6", .09, .65), (0.24, "B6", .09, .7), (0.36, "E7", .16, .72), (0.56, "B6", .24, .62)]:
        put(x, t, beep(n, d, v))
    m = ns(0.36)
    t = np.arange(m) / SR
    f = 310 + 40 * np.sin(TAU * 27 * t)
    ph = TAU * np.cumsum(f) / SR
    w = (np.sin(ph) + 0.6 * np.sin(2 * ph + 1) + 0.35 * np.sin(4 * ph)) * 0.16 + bp(noise(m, r), 700, 2600, 1) * 0.16 * (1 + 0.6 * np.sin(TAU * 54 * t))
    put(x, 0.92, fade(w, 0.02, 0.03))
    put(x, 1.27, knock([(190, 0.9), (410, 0.6), (1020, 0.4), (2300, 0.15)], 0.1, 0.3, 0.5, 3000, 0.9, r))
    return verb(lp(x, 6500, 1), room(), -15, 0.35)


def fridge_open():
    r = rng_for("fro")
    x = np.zeros(ns(1.5))
    n = ns(0.16)
    t = np.arange(n) / SR
    put(x, 0.0, lp(noise(n, r), 1100, 2) * (t / 0.16) ** 2, 0.55)    # 고무 패킹이 버티다가
    put(x, 0.15, knock([(118, 1), (205, 0.6), (380, 0.25)], 0.12, 0.25, 0.5, 1200, 0.6, r))
    m = ns(0.32)
    t = np.arange(m) / SR
    put(x, 0.155, bp(noise(m, r), 350, 2200, 1) * np.exp(-t / 0.07), 0.55)
    for t0, f, v in [(0.42, 2140, .36), (0.47, 2610, .25), (0.61, 1890, .24), (0.78, 2380, .13)]:  # 병들이 부딪힌다
        put(x, t0, fade(modal(np.array([1, 1.71, 2.6]) * f, [0.5, 0.25, 0.08], [0.3, 0.18, 0.1], 0.4), 0.001, 0.1), v)
    m = ns(1.25)
    t = np.arange(m) / SR
    h = np.sin(TAU * 120 * t) * 0.5 + np.sin(TAU * 240 * t) * 0.3 + np.sin(TAU * 360 * t + 1) * 0.12 + lp(noise(m, r), 700, 1) * 0.12
    put(x, 0.25, fade(h, 0.3, 0.7), 0.3)
    return verb(x, room(), -17, 0.3)


def fridge_hum():
    L = 4.0
    r = rng_for("frh")
    x = np.zeros(ns(L))
    for f, a in [(60, 0.5), (120, 1.0), (180, 0.3), (240, 0.55), (300, 0.14), (360, 0.26), (480, 0.16), (600, 0.06), (119, 0.24), (241.25, 0.16)]:
        x += a * ptone(L, f, pcurve(L, 3, r) * 0.8, r.uniform(0, 6)) * (1 + 0.1 * pcurve(L, 4, r))
    x += pnoise(L, lambda f: f ** -0.8 * band(f, 150, 1200), r) * 0.32 * (1 + 0.08 * pcurve(L, 5, r))
    return pfilt(lambda y: lp(hp(y, 45, 2), 2200, 2), x)


def slipper():
    r = rng_for("slp")
    n = ns(0.34)
    t = np.arange(n) / SR
    x = tv_filter(noise(n, r), lambda f, q: lowpass_gain(f, (650 + 1100 * np.exp(-(((q[0] - 0.09) / 0.06) ** 2)))[None, :], 1.8) * (f > 230)) * env_pts(n, [(0, 0), (0.05, 0.7), (0.11, 1), (0.19, 0.25), (0.34, 0)], 0.02) * 0.5
    x *= 1 + 0.35 * slow_noise(n, 60, r)
    put(x, 0.2, knock([(92, 0.9), (176, 0.6), (430, 0.2)], 0.09, 0.14, 0.45, 1300, 0.75, r, 0.002))
    return verb(x, room(), -17, 0.22)


def snow_step():
    r = rng_for("snst")
    a = grains(0.2, 330, 900, 4600, lambda u: np.sin(np.pi * np.clip(u, 0, 1) ** 0.6), r)
    b = grains(0.16, 170, 600, 3200, lambda u: 1 - u, r)
    x = np.zeros(ns(0.5))
    put(x, 0.0, a, 1.0)
    put(x, 0.17, b, 0.8)
    n = ns(0.24)
    t = np.arange(n) / SR
    put(x, 0.02, bp(noise(n, r), 250, 1100, 1) * np.sin(np.pi * np.clip(t / 0.24, 0, 1)) ** 1.5, 0.35)  # 뽀드득의 눌리는 몸통
    put(x, 0.02, knock([(78, 0.7), (140, 0.3)], 0.12, 0.2, 0.1, 500, 0.5, r, 0.01))
    t0 = 0.045
    while t0 < 0.3:  # 눌린 눈끼리 비비는 떨림
        u = (t0 - 0.045) / 0.255
        put(x, t0, fade(modal([620, 1010, 1540, 2300], [0.5, 1, 0.8, 0.4], [0.014, 0.011, 0.009, 0.007], 0.018, r.uniform(-1, 1, 4)), 0.0008, 0.006), 0.42 * np.sin(np.pi * u) ** 0.6 * r.uniform(0.5, 1.1))
        t0 += 1 / (r.normal(150, 18) - 55 * u)
    return lp(x, 5600, 1)


def snow_glide():
    L = 2.5
    r = rng_for("sng")
    x = grains(L, 2600, 700, 4200, lambda u: 0.8 * np.ones_like(u), r, (0.002, 0.008), wrap=True)
    x = x / x.std() * (1 + 0.2 * pcurve(L, 18, r)) * 0.5
    x += pnoise(L, lambda f: f ** -0.6 * band(f, 200, 1500), r) * 0.6 * (1 + 0.16 * pcurve(L, 12, r))
    x += pnoise(L, lambda f: band(f, 60, 160), r) * 0.25
    return pfilt(lambda y: lp(y, 4200, 2), x)


def wind():
    L = 8.0
    r = rng_for("wind")
    n = ns(L)
    fc = 430 * 2 ** (0.55 * pcurve(L, 5, r))
    am = np.clip(1 + 0.42 * pcurve(L, 5, r), 0.25, 2)
    x = np.zeros(n)
    for c in np.exp(np.linspace(np.log(140), np.log(2400), 16)):
        b = pnoise(L, lambda f, c=c: np.exp(-((np.log2(f / c) / 0.17) ** 2)), r)
        g = np.exp(-((np.log2(c / fc) / 0.75) ** 2)) + 0.4 * np.exp(-((np.log2(c / (fc * 2.7)) / 0.35) ** 2)) + 0.12 * (c < 400)
        x += b * g
    x *= am
    x += pnoise(L, lambda f: f ** -0.7 * band(f, 900, 3200), r) * 0.16 * am ** 1.5
    return pfilt(lambda y: lp(hp(y, 90, 2), 4200, 1), x)


def tick():
    r = rng_for("tick")
    x = knock([(1720, 0.5), (2640, 0.3), (3900, 0.12), (620, 0.25)], 0.035, 0.09, 0.3, 4200, 1, r, 0.0005)
    return verb(x, room(), -20, 0.08)


def ornament():
    r = rng_for("orn")
    x = np.zeros(ns(1.35))
    t, gap, v = 0.0, 0.17, 1.0
    for i in range(9):
        k = np.array([1, 1.58, 2.24, 2.9]) * 1510 * r.uniform(0.985, 1.015)
        y = modal(k, [0.5, 0.35, 0.18, 0.07], [0.16, 0.12, 0.08, 0.05], 0.22)
        m = ns(0.01)
        y[:m] += bp(noise(m, r), 900, 3800, 1) * np.exp(-np.arange(m) / SR / 0.002) * 0.25
        put(x, t, fade(y, 0.0006, 0.05), v)
        if i in (0, 1, 3):  # 고리의 작은 방울
            for f in (3150, 3920):
                put(x, t + 0.006, fade(modal([f, f * 1.008], [0.1, 0.08], [0.32, 0.28], 0.4), 0.002, 0.1), v * 0.6)
        t += gap
        gap *= 0.8
        v *= 0.72
    n = ns(0.55)
    u = np.arange(n) / n
    put(x, 0.72, bp(noise(n, r), 700, 2200, 1) * (1 - u) ** 1.5 * np.clip(u * 8, 0, 1) * (1 + 0.6 * np.sin(TAU * np.cumsum(17 - 9 * u) / SR)), 0.055)
    return verb(x, room(), -17, 0.3)


def blocks():
    r = rng_for("blk")
    x = np.zeros(ns(1.2))
    ts = np.sort(np.concatenate([[0.0], 0.05 + 0.75 * r.random(13) ** 1.5]))
    for i, t in enumerate(ts):
        f = r.choice([520, 610, 700, 820, 930]) * r.uniform(0.97, 1.03)
        v = (1 - 0.6 * t) * (1 if i == 0 else r.uniform(0.4, 0.9))
        put(x, t, knock([(f, 0.7), (f * 2.42, 0.3), (f * 4.1, 0.08), (f * 0.42, 0.3)], 0.07, 0.16, 0.22, 3200, v, r, 0.0006))
        put(x, t + 0.002, knock([(95, 0.5), (170, 0.3)], 0.09, 0.14, 0.05, 700, v * 0.6, r))
    return verb(x, room(), -15, 0.3)


def box_fall():
    r = rng_for("box")
    x = np.zeros(ns(0.95))
    n = ns(0.1)
    put(x, 0, bp(noise(n, r), 400, 2400, 1) * np.linspace(0, 1, n) ** 1.5, 0.12)
    for t, v in ((0.09, 1.0), (0.29, 0.42), (0.4, 0.2)):
        put(x, t, knock([(74, 1.0), (128, 0.8), (212, 0.55), (355, 0.3), (590, 0.14)], 0.17, 0.3, 0.8, 1500, v, r, 0.002))
        g = grains(0.13, 60, 600, 2800, lambda u: 1 - u, r)
        put(x, t + 0.01, g, 0.4 * v)
    return verb(x, room(), -16, 0.3)


def squelch():
    r = rng_for("sq")
    n = ns(0.8)
    t = np.arange(n) / SR
    fc = env_pts(n, [(0, 420), (0.1, 1500), (0.2, 600), (0.32, 1900), (0.42, 500), (0.6, 1300), (0.8, 380)], 0.03)
    e = env_pts(n, [(0, 0), (0.03, 1), (0.14, 0.5), (0.2, 0.2), (0.27, 0.9), (0.4, 0.45), (0.46, 0.12), (0.52, 0.5), (0.66, 0.2), (0.8, 0)], 0.015)
    x = tv_filter(noise(n, r), lambda f, q: 1 / np.sqrt(1 + ((f - np.interp(q[0], t, fc)) / 170) ** 2) ** 2) * e * 1.6
    for i in range(20):  # 끈적한 방울들
        t0 = r.choice([0.02, 0.24, 0.5]) + abs(r.normal(0, 0.06))
        d = r.uniform(0.018, 0.05)
        m = ns(d)
        u = np.arange(m) / m
        f = r.uniform(280, 700) * (r.uniform(1.5, 2.8) ** u)
        put(x, t0, np.sin(TAU * np.cumsum(f) / SR) * np.sin(np.pi * u) ** 1.2, r.uniform(0.15, 0.55))
    put(x, 0.0, knock([(90, 0.8), (160, 0.4)], 0.12, 0.2, 0.4, 700, 0.8, r, 0.004))
    return verb(lp(x, 4200, 1), room(), -19, 0.2)


def cloth():
    r = rng_for("cl")
    n = ns(0.65)
    e = env_pts(n, [(0, 0), (0.08, 0.7), (0.17, 1), (0.28, 0.4), (0.4, 0.75), (0.65, 0)], 0.04)
    x = noise(n, r)
    x = (bp(x, 450, 1700, 1) + 0.35 * bp(x, 1700, 4200, 1)) * e * np.clip(0.55 + 0.5 * slow_noise(n, 34, r), 0.05, 2)
    return verb(lp(x, 4800, 1), room(), -21, 0.15)


# --- 벽 너머 어른들 말소리 (낱말은 없다) ---
VOW = dict(a=(760, 1250), e=(480, 1900), i=(310, 2150), o=(450, 850), u=(340, 900), eo=(600, 1050), eu=(370, 1400))


def mumble(base, sylls, scale, cut, seed, warm=0.0):
    """sylls: [(시작, 길이, 높이(반음), 모음, 크기, 첫소리)...]"""
    r = rng_for("mum", seed)
    T = max(a + b for a, b, *_ in sylls) + 0.12
    n = ns(T)
    pts, f1, f2, amp = [], [], [], [(0, 0)]
    for a, d, p, v, g, on in sylls:
        F = VOW[v]
        lo = 260 if on in "mn" else 330
        pts += [(a, p - 0.7), (a + d * 0.35, p + 0.4), (a + d * 0.9, p - 0.6)]
        f1 += [(a, lo), (a + d * 0.32, F[0]), (a + d * 0.8, F[0] * 0.95), (a + d, lo + 60)]
        f2 += [(a, F[1] * (0.75 if on in "mbp" else 1.15)), (a + d * 0.35, F[1]), (a + d, F[1] * 0.95)]
        dip = 0.38 if on in "mn" else 0.08
        amp += [(a, dip * g), (a + min(0.045, d * 0.3), g), (a + d * 0.7, g * 0.82), (a + d * 0.97, dip * g)]
    amp += [(T - 0.06, 0)]
    f = base * 2 ** (env_pts(n, pts, 0.07) / 12) * 2 ** ((8 * slow_noise(n, 9, r)) / 1200)
    e = env_pts(n, amp, 0.03)
    F1, F2 = env_pts(n, f1, 0.05) * scale, env_pts(n, f2, 0.06) * scale
    x = harmonic_voice(f, [(F1, 110 * scale, 1.0), (F2, 170 * scale, 0.42), (2500 * scale, 300, 0.1)], T, r, 0.95, 34, 0.018, 4000)
    w = np.hanning(ns(0.05))
    x = x / np.sqrt(np.convolve(x ** 2, w / w.sum(), "same") + (0.12 * x.std()) ** 2) * 0.25
    # 자음 자리의 흐린 숨
    c = np.zeros(n)
    for a, d, p, v, g, on in sylls:
        if on in "skhj":
            m = ns(0.05)
            put(c, max(0, a - 0.03), bp(noise(m, r), 900, 2800, 1) * np.hanning(m), 0.3 * g)
    x = x * e + c * 0.5
    x = lp(x, cut, 2)                # 벽과 이불 너머
    x = peq(x, 260 * scale, 3, 0.8)
    return verb(fade(x, 0.02, 0.05), chamber(), -13, 0.45)


def mumble_dad():  # 낮고 느긋하게, 문장 끝을 내린다
    s = [(0.00, .17, 2, "eo", .8, "m"), (0.17, .16, 3, "i", .7, "j"), (0.35, .17, 1, "i", .72, "n"), (0.52, .22, 4, "e", .95, "j"), (0.88, .16, 0, "o", .75, "b"), (1.03, .15, 1, "e", .7, "n"),
         (1.19, .18, -1, "eo", .72, "n"), (1.37, .17, -2, "u", .66, "j"), (1.54, .46, -4, "a", .72, "h")]
    return mumble(104, s, 0.95, 1150, "dad")


def mumble_mom():  # 조금 빠르고 노래하듯, 끝이 올라간다
    s = [(0.00, .14, 1, "i", .7, "s"), (0.14, .15, 4, "eo", .92, "n"), (0.30, .20, 2, "eu", .7, "h"), (0.62, .13, 3, "e", .8, "b"), (0.75, .13, 5, "eo", .9, "t"), (0.88, .16, 3, "i", .75, "r"),
         (1.10, .14, 0, "a", .75, "w"), (1.24, .13, 1, "a", .7, "s"), (1.37, .17, -1, "a", .72, "n"), (1.62, .15, 2, "o", .7, "k"), (1.77, .40, 5, "a", .78, "n")]
    return mumble(203, s, 1.12, 1500, "mom")


def mumble_kid():  # 높고 들쭉날쭉, 숨차게
    s = [(0.00, .22, 0, "eo", .8, "m"), (0.24, .20, 6, "i", .98, "j"), (0.44, .28, 3, "a", .85, "y"), (0.90, .14, 2, "i", .75, "j"), (1.04, .14, 5, "i", .85, "b"), (1.18, .14, 1, "e", .75, "n"),
         (1.36, .15, 4, "a", .92, "k"), (1.51, .52, 0, "a", .85, "j")]
    return mumble(292, s, 1.32, 1900, "kid")


def ui():
    x = marimba("A5", 0.7)[: ns(0.12)]
    return fade(x, 0.001, 0.05)


def ui_ok():
    x = np.zeros(ns(0.55))
    put(x, 0, celesta("D6", 0.6, 0.35))
    put(x, 0.085, celesta("A6", 0.75, 0.46))
    put(x, 0, marimba("D5", 0.5), 0.5)
    put(x, 0.085, marimba("A5", 0.5), 0.5)
    return verb(x, room(), -18, 0.15)


def stamp():
    r = rng_for("stamp")
    x = np.zeros(ns(0.9))
    n = ns(0.07)
    put(x, 0, bp(noise(n, r), 300, 1500, 1) * np.linspace(0, 1, n) ** 3, 0.2)
    put(x, 0.07, big_drum(0.9, 0.8), 1.0)
    put(x, 0.07, knock([(155, 1.0), (262, 0.8), (470, 0.5), (890, 0.25)], 0.16, 0.32, 0.8, 2600, 1.0, r, 0.0008))
    put(x, 0.072, bp(noise(ns(0.12), r), 900, 3600, 1) * np.exp(-tvec(0.12) / 0.018), 0.45)
    return verb(x, chamber(), -14, 0.7)


def paper():
    r = rng_for("paper")
    n = ns(0.55)
    t = np.arange(n) / SR
    e = env_pts(n, [(0, 0), (0.06, 0.4), (0.26, 1), (0.36, 0.5), (0.42, 0), (0.55, 0)], 0.03)
    fc = 1200 + 1900 * np.clip(t / 0.35, 0, 1)
    x = tv_filter(noise(n, r), lambda f, q: np.exp(-(np.log2((f + 1) / np.interp(q[0], t, fc)) / 0.8) ** 2)) * e * (1 + 0.3 * slow_noise(n, 80, r))
    put(x, 0.03, grains(0.36, 70, 1200, 4000, lambda u: 0.3 + 0.7 * u, r), 0.5)
    put(x, 0.4, knock([(310, 0.6), (720, 0.4), (1500, 0.15)], 0.05, 0.12, 0.5, 2600, 0.7, r))
    return verb(lp(x, 5200, 1), room(), -19, 0.2)


def voice_blip():
    r = rng_for("vb")
    d = 0.13
    n = ns(d)
    t = np.arange(n) / SR
    f = np.where(t < 0.055, 293.66, 329.63)
    F1 = env_pts(n, [(0, 380), (0.05, 720), (0.13, 520)], 0.02)
    F2 = env_pts(n, [(0, 1900), (0.05, 1350), (0.13, 1700)], 0.02)
    x = harmonic_voice(f, [(F1, 120, 1.0), (F2, 160, 0.6), (2900, 300, 0.2)], d, r, 0.6, 22, 0.0, 5000)
    x = x * (0.8 + 0.2 * np.sin(TAU * 58.7 * t))
    return verb(fade(bp(x, 280, 4600, 1), 0.006, 0.03), room(), -20, 0.08)


DRIVE = dict(bump_soft=1.8, bump_hard=2.4, stamp=2.8, box_fall=2.2, blocks=2.2, tick=2.0, ornament=1.8, gulp=1.8, fridge_open=1.8, door_lever=2.2, slipper=1.6, snow_step=1.6, lock=1.5)

# 이름: (함수, 고리 길이|None, 표본율, kbps, 봉우리 상한 dB, 최대 순간음량 목표, 추천 gain)
SFX = dict(
    motor=(motor, 3.0, 32000, 48, -3, -21, 0.45), suction=(suction, 2.5, 32000, 48, -3, -21, 0.45), boost=(boost, 0, 44100, 72, -3, -13, 0.7),
    bump_soft=(bump_soft, 0, 44100, 64, -3, -12, 0.55), bump_hard=(bump_hard, 0, 44100, 72, -3, -12, 0.85),
    jingle_start=(jingle_start, 0, 44100, 64, -3, -15, 0.6), jingle_done=(jingle_done, 0, 44100, 64, -3, -15, 0.6), jingle_error=(jingle_error, 0, 44100, 64, -3, -15, 0.6),
    gulp=(gulp, 0, 44100, 72, -3, -13, 0.8), memory_in=(memory_in, 0, 44100, 56, -3, -17, 0.7), memory_out=(memory_out, 0, 44100, 56, -3, -17, 0.6),
    meow_1=(meow_1, 0, 44100, 80, -3, -13, 0.75), meow_2=(meow_2, 0, 44100, 80, -3, -13, 0.75), meow_3=(meow_3, 0, 44100, 80, -3, -13, 0.8),
    purr=(purr, 3.2, 32000, 48, -3, -21, 0.6), hiss=(hiss, 0, 44100, 80, -3, -15, 0.6), swipe=(swipe, 0, 44100, 72, -3, -14, 0.7),
    door_creak=(door_creak, 0, 44100, 64, -3, -15, 0.65), door_lever=(door_lever, 0, 44100, 64, -3, -13, 0.8), lock=(lock, 0, 44100, 72, -3, -15, 0.6),
    fridge_open=(fridge_open, 0, 44100, 64, -3, -13, 0.75), fridge_hum=(fridge_hum, 4.0, 32000, 40, -3, -24, 0.35),
    slipper=(slipper, 0, 44100, 64, -3, -14, 0.55), snow_step=(snow_step, 0, 44100, 72, -3, -14, 0.55), snow_glide=(snow_glide, 2.5, 32000, 56, -3, -21, 0.5), wind=(wind, 8.0, 32000, 40, -3, -23, 0.4),
    alarm=(alarm, 1.2, 44100, 64, -3, -17, 0.55), glitch=(glitch, 0, 44100, 72, -3, -15, 0.65), tick=(tick, 0, 44100, 64, -3, -14, 0.35), ornament=(ornament, 0, 44100, 72, -3, -15, 0.55),
    blocks=(blocks, 0, 44100, 72, -3, -13, 0.7), box_fall=(box_fall, 0, 44100, 64, -3, -12, 0.75), squelch=(squelch, 0, 44100, 72, -3, -13, 0.8), cloth=(cloth, 0, 44100, 64, -3, -16, 0.5),
    mumble_dad=(mumble_dad, 0, 32000, 48, -3, -16, 0.7), mumble_mom=(mumble_mom, 0, 32000, 48, -3, -16, 0.7), mumble_kid=(mumble_kid, 0, 32000, 48, -3, -16, 0.7),
    ui=(ui, 0, 44100, 64, -3, -15, 0.4), ui_ok=(ui_ok, 0, 44100, 64, -3, -15, 0.45), stamp=(stamp, 0, 44100, 72, -3, -11, 0.9), paper=(paper, 0, 44100, 64, -3, -15, 0.55), voice_blip=(voice_blip, 0, 44100, 64, -3, -15, 0.35))


def build(name, PRE, POST):
    fn, L, sr, kb, ceil, lm, gain = SFX[name]
    x = np.asarray(fn(), float)
    if L:
        assert len(x) == ns(L), name
        x = x - x.mean()
        x = x * db(lm - lufs(x))
        x = periodic(lambda y: limiter(y, db(ceil))[0], x)
        return np.concatenate([x[-ns(PRE):], x, x[: ns(POST)]])[None], PRE, PRE + L, sr, kb, gain
    x = hp(x, 35, 2)
    # 소리 끝의 조용한 여분은 자른다
    if name in DRIVE:
        q = DRIVE[name] / np.abs(x).max()
        x = hp(np.tanh(x * q) / q, 30, 1)
    pk = np.abs(x).max()
    last = np.where(np.abs(x) > pk * db(-58))[0][-1]
    x = fade(x[: min(len(x), last + ns(0.03))], 0.0004, 0.025)
    g = min(db(ceil) / np.abs(signal.resample_poly(x, 4, 1)).max(), db(lm + 6 - loud_max(x)))
    return (x * g)[None], None, None, sr, kb, gain
