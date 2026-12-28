"""로봇청소기 탈출 - 악기 모델. 모두 스테레오 [2,N] 또는 모노 [N] 을 돌려준다. vel 0..1"""
from functools import lru_cache
import numpy as np
from scipy import signal
from audio_dsp import *
from audio_dsp import _kw


# 음높이마다 들쭉날쭉한 크기를 고르게 (들어 볼 수 없으니 재서 맞춘다)
_CAL = {}


def cal(name, m, make, ref, amount=0.75):
    k = (name, round(m * 2) / 2)
    if k not in _CAL:
        _CAL[k] = db(float(np.clip(amount * (ref - loud_max(make())), -9, 9)))
    return _CAL[k]


# ---------- 펠트 피아노 ----------
@lru_cache(maxsize=None)
def _piano_core(m, velq, durq, seed):
    vel = velq / 20
    dur = durq / 10
    rng = rng_for("pno", m, velq, seed)
    f0 = hz(m)
    B = 1.5e-4 * 2 ** (max(0, m - 55) / 11) * (1 + max(0, 45 - m) * 0.03)
    N = int(min(42, 7000 / f0)) + 1
    n = np.arange(1, N + 1)
    fn = n * f0 * np.sqrt(1 + B * n * n)
    # 펠트 해머: 부드러울수록 배음이 빨리 사라진다
    fc = 330 + 1900 * vel ** 1.6 + f0 * 0.55
    a = 1 / (1 + (fn / fc) ** 2) ** 1.35
    a *= np.abs(np.sin(np.pi * n * 0.121)) ** 0.7 / n ** 0.25   # 치는 자리
    a *= rng.uniform(0.75, 1.25, N)                             # 울림판의 불규칙함
    a[0] *= 0.8 if m < 48 else 1.0
    T1 = 13.0 * 2 ** (-(m - 50) / 20)
    T = T1 / (1 + 0.16 * (n - 1) ** 1.15 + (fn / 3600) ** 2)
    out = np.zeros((2, ns(dur)))
    for ch in range(2):
        r = rng_for("pno-ch", m, ch)
        ph = r.uniform(-0.5, 0.5, N) + 0.0
        w = r.uniform(0.82, 1.18, N)
        det = 2 ** (r.normal(0, 0.45, N) / 1200)
        fast = modal(fn, a * w * 0.72, T * 0.42, dur, ph)
        slow = modal(fn * det, a * w * 0.34, T * 1.35, dur, ph + 0.2)
        slow2 = modal(fn / det ** 0.8, a * w * 0.2, T * 1.1, dur, ph - 0.35)
        out[ch] = fast + slow + slow2
    # 말랑한 타격
    at = ns(0.0085 - 0.005 * vel)
    out[:, :at] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(at) / at)
    # 해머와 건반 소리
    k = ns(0.16)
    t = np.arange(k) / SR
    h = lp(noise(k, rng), 500 + 900 * vel, 2) * np.exp(-t / 0.012) * 0.55
    thump = modal([78, 118, 171, 236, 312], [1, 0.8, 0.6, 0.45, 0.3], [0.13, 0.12, 0.1, 0.08, 0.07], 0.16, rng.uniform(0, 6, 5))
    nz = fade(h + thump * 0.16, 0.002, 0.05) * (0.16 + 0.2 * vel)
    m_ = min(k, out.shape[1])
    out[:, :m_] += nz[:m_]
    return out / (np.abs(a).sum() ** 0.6) * 0.62


def _piano(n, vel=0.6, dur=2.0, pedal=False, seed=0):
    m = midi(n)
    velq = int(np.clip(round(vel * 20), 2, 20))
    rel = 0.9 if pedal else 0.22
    tot = dur + rel * 2.5
    durq = int(np.ceil(tot * 2) * 5)
    x = _piano_core(m, velq, durq, seed)[:, : ns(tot)].copy()
    e = np.ones(x.shape[1])
    i = min(ns(dur), len(e))
    e[i:] = np.exp(-np.arange(len(e) - i) / SR / (rel * 0.42))
    p = np.clip((m - 64) / 60, -0.4, 0.4)
    x[0] *= 1 - p * 0.55
    x[1] *= 1 + p * 0.55
    g = vel ** 1.25 * (vel / (velq / 20)) ** 0.5
    return fade(x * e * g, 0, 0.03)


def sympathetic_ir(notes, dur=3.6, seed=0):
    """페달을 밟은 채 다른 줄들이 함께 우는 소리"""
    r = rng_for("symp", seed)
    out = np.zeros((2, ns(dur)))
    for ch in range(2):
        f, a, T = [], [], []
        for n in notes:
            for k in range(1, 7):
                f.append(hz(n) * k * 2 ** (r.normal(0, 1.5) / 1200))
                a.append(r.uniform(0.4, 1) / k ** 1.2)
                T.append(3.4 / k ** 0.45)
        out[ch] = modal(f, a, T, dur, r.uniform(0, TAU, len(f)))
    out = fade(out, 0.03, 0.4)
    return out / np.sqrt((out ** 2).sum(-1).mean())


# ---------- 건반 타악 ----------
def _celesta(n, vel=0.6, dur=None, seed=0):
    f = hz(n)
    r = rng_for("cel", midi(n))
    T = 2.3 * (523 / f) ** 0.5
    d = min(T * 1.25, 3.2) if dur is None else dur
    b = 0.35 + 0.75 * vel
    fr = np.array([1, 1.0011, 2.003, 2.76, 4.02, 5.41, 8.9]) * f
    a = np.array([0.62, 0.4, 0.07, 0.1 * b, 0.075 * b, 0.05 * b, 0.02 * b])
    a = a * lowpass_gain(fr, 4200, 1.4)
    t = np.array([1, 0.85, 0.5, 0.2, 0.24, 0.1, 0.06]) * T
    x = modal(fr, a, t, d, r.uniform(-0.4, 0.4, 7))
    k = ns(0.03)
    kn = bp(noise(k, rng_for("celk", midi(n), seed)), 500, 2600, 1) * np.exp(-np.arange(k) / SR / 0.004)
    x[:k] += kn * 0.07 * vel
    return fade(x, 0.0016, 0.08) * vel ** 1.1


def _musicbox(n, vel=0.6, dur=None, seed=0):
    f = hz(n) * 2 ** (rng_for("mbt", midi(n)).normal(0, 3.0) / 1200)
    r = rng_for("mb", midi(n))
    T = 2.9 * (880 / f) ** 0.45
    d = min(T * 1.2, 3.8) if dur is None else dur
    fr = np.array([1, 1.0008, 2.0, 3.01, 4.2, 6.27]) * f
    a = np.array([0.6, 0.35, 0.16, 0.05, 0.02, 0.13 * vel]) * lowpass_gain(fr, 4600, 1.5)
    x = modal(fr, a, np.array([1, 0.6, 0.45, 0.25, 0.2, 0.09]) * T, d, r.uniform(-0.6, 0.6, 6))
    k = ns(0.02)
    kn = bp(noise(k, rng_for("mbk", midi(n), seed)), 1500, 4500, 1) * np.exp(-np.arange(k) / SR / 0.0025)
    x[:k] += kn * 0.06 * vel
    return fade(x, 0.001, 0.1) * vel ** 1.1


def _marimba(n, vel=0.6, seed=0):
    f = hz(n)
    T = 0.75 * (262 / f) ** 0.55
    x = modal(np.array([1, 1.002, 3.98, 9.9]) * f, [0.7, 0.25, 0.16 * vel + 0.03, 0.05 * vel], np.array([1, 0.8, 0.22, 0.08]) * T, T * 1.3)
    k = ns(0.02)
    x[:k] += lp(noise(k, rng_for("mar", seed)), 1800, 1) * np.exp(-np.arange(k) / SR / 0.003) * 0.12 * vel
    return fade(x, 0.0012, 0.05) * vel ** 1.1


def glassy(n, vel=0.6, dur=5.0, attack=0.12, seed=0):
    """젖은 유리잔 / 활로 문지른 비브라폰"""
    f = hz(n)
    r = rng_for("gl", midi(n), seed)
    N = ns(dur)
    t = np.arange(N) / SR
    out = np.zeros((2, N))
    for ch in range(2):
        for k, (q, a) in enumerate([(1, 0.7), (1.0016, 0.35), (2.004, 0.12), (2.32, 0.1), (4.25, 0.05), (6.63, 0.022)]):
            fm = f * q * 2 ** ((slow_noise(N, 1.3, r) * 2.2) / 1200)
            am = 1 + 0.22 * np.sin(TAU * (3.1 + 0.4 * k) * t + r.uniform(0, 6)) + 0.12 * slow_noise(N, 5, r)
            out[ch] += a * am * np.sin(TAU * np.cumsum(fm) / SR + r.uniform(0, 6)) * np.exp(-t * (0.55 + 0.35 * k)) * (1 - np.exp(-t / (attack / (1 + 0.5 * k))))
    rub = bp(noise(N, r), f * 0.98, f * 1.02, 1) * np.exp(-t / 0.7) * (1 - np.exp(-t / attack))
    out += rub * 0.5
    return fade(out, 0.004, min(0.8, dur / 3)) * vel ** 1.1


# ---------- 뜯는 현 ----------
@lru_cache(maxsize=None)
def body_ir(kind):
    r = rng_for("body", kind)
    lo, hi, main, T = {
        "violin": (260, 4200, [(278, 1.0), (455, 1.1), (560, 0.9), (720, 0.6), (980, 0.6)], 0.075),
        "viola": (200, 3600, [(222, 1.0), (370, 1.1), (480, 0.9), (640, 0.6), (900, 0.5)], 0.085),
        "cello": (90, 3000, [(102, 0.9), (178, 1.1), (225, 1.0), (302, 0.8), (450, 0.6), (700, 0.4)], 0.11),
        "bass": (55, 1800, [(62, 0.9), (98, 1.1), (142, 0.9), (205, 0.8), (310, 0.5)], 0.13),
    }[kind]
    f = np.exp(r.uniform(np.log(lo * 1.1), np.log(hi), 90))
    a = r.normal(0, 0.16, 90) * lowpass_gain(f, hi * 0.6, 1.0)
    f = np.concatenate([[m[0] for m in main], f])
    a = np.concatenate([[m[1] * 0.55 for m in main], a])
    t = np.concatenate([np.full(len(main), T * 1.6), T * r.uniform(0.5, 1.2, 90)])
    x = modal(f, a, t, 0.3, r.uniform(0, TAU, len(f)))
    x = fade(x, 0, 0.1)
    x = x / np.sqrt((x ** 2).sum())
    x[0] += 0.9  # 직접음
    return x


def pluck(f0, dur, vel, t60, damp, pos, soft, rng, nz=0.25):
    """카플러스-스트롱. damp 0..0.25 = 고음 감쇠, soft = 손가락의 부드러움(Hz)"""
    P = SR / f0
    N = int(np.floor(P - 2.0))
    D = P - 1 - N          # 1..2
    k = np.arange(4)
    lag = np.array([np.prod([(D - j) / (i - j) for j in k if j != i]) for i in k])
    g = 10 ** (-3 / (f0 * t60))
    h = np.convolve([damp, 1 - 2 * damp, damp], lag) * g
    n = ns(dur)
    x = np.zeros(n)
    m = min(n, int(P) + 8)
    x[0] = 1.0 * np.sqrt(P) * 0.5
    x[:m] += noise(m, rng) * nz * 0.5
    x = lp(x, soft, 2)
    d = max(1, int(P * pos))
    x[d:] -= 0.92 * x[:-d]
    a = np.zeros(N + len(h))
    a[0] = 1
    a[N : N + len(h)] -= h
    return signal.lfilter([1.0], a, x)


def _pizz(n, vel=0.6, kind="violin", players=3, dur=None, seed=0):
    m = midi(n)
    f = hz(m)
    out = None
    d = dur or (1.15 if kind == "cello" else 0.8)
    for i in range(players):
        r = rng_for("pz", m, seed, i, kind)
        t60 = (1.0 if kind == "cello" else 0.62) * (300 / f) ** 0.35 * r.uniform(0.85, 1.15)
        y = pluck(f * 2 ** (r.normal(0, 4) / 1200), d, vel, t60, 0.085 * (300 / f) ** 0.25 * (1.25 - 0.35 * vel), r.uniform(0.13, 0.2), 900 + 3200 * vel ** 1.3, r, 0.22)
        y = signal.fftconvolve(y, body_ir(kind))[: len(y)]
        off = ns(abs(r.normal(0, 0.006))) if i else 0
        y = np.concatenate([np.zeros(off), y])[: len(y)]
        y = pan(y, (i - (players - 1) / 2) * 0.28) / np.sqrt(players)
        out = y if out is None else out + y
    out = hp(out, f * 0.6, 1)
    return fade(out, 0.0006, 0.15) * vel ** 1.15 * 0.42


def _upright(n, vel=0.6, dur=0.9, seed=0):
    """콘트라베이스 손가락 뜯기"""
    m = midi(n)
    f = hz(m)
    r = rng_for("ub", m, seed)
    d = dur + 0.35
    y = pluck(f * 2 ** (r.normal(0, 3) / 1200), d, vel, 2.6 * (70 / f) ** 0.3, 0.16, 0.17, 420 + 900 * vel, r, 0.12)
    y2 = pluck(f * 1.0015, d, vel, 1.1, 0.05, 0.12, 700 + 1500 * vel, r, 0.1)  # 처음의 '므앙' 하는 밝은 성분
    t = np.arange(len(y)) / SR
    y = y + y2 * np.exp(-t / 0.16) * 0.5
    y = signal.fftconvolve(y, body_ir("bass"))[: len(y)]
    k = ns(0.05)
    y[:k] += lp(noise(k, r), 900, 2) * np.exp(-np.arange(k) / SR / 0.007) * 0.8 * vel
    e = np.ones(len(y))
    i = ns(dur)
    e[i:] = np.exp(-(np.arange(len(y) - i)) / SR / 0.05)
    y = lp(hp(y * e, 34, 2), 2600, 1)
    return fade(y, 0.0015, 0.05) * vel ** 1.1 * 0.22


def piano(n, vel=0.6, dur=2.0, pedal=False, seed=0):
    m = midi(n)
    return _piano(n, vel, dur, pedal, seed) * cal("piano", m, lambda: _piano(m, 0.5, 0.8), -21 - max(0, 48 - m) * 0.1, 0.65)


def celesta(n, vel=0.6, dur=None, seed=0):
    m = midi(n)
    return _celesta(n, vel, dur, seed) * cal("celesta", m, lambda: _celesta(m, 0.6, 0.6), -14 - max(0, m - 84) * 0.12)


def musicbox(n, vel=0.6, dur=None, seed=0):
    m = midi(n)
    return _musicbox(n, vel, dur, seed) * cal("musicbox", m, lambda: _musicbox(m, 0.6, 0.6), -14 - max(0, m - 84) * 0.2)


def marimba(n, vel=0.6, seed=0):
    m = midi(n)
    return _marimba(n, vel, seed) * cal("marimba", m, lambda: _marimba(m, 0.6), -16)


def pizz(n, vel=0.6, kind="violin", players=3, dur=None, seed=0):
    m = midi(n)
    return _pizz(n, vel, kind, players, dur, seed) * cal("pizz" + kind, m, lambda: _pizz(m, 0.6, kind, 3), -17)


def upright(n, vel=0.6, dur=0.9, seed=0):
    m = midi(n)
    return _upright(n, vel, dur, seed) * cal("upright", m, lambda: _upright(m, 0.6, 0.5), -20, 0.8)


# ---------- 켜는 현 ----------
FORM = {  # (주파수, 폭, 크기dB) 통의 울림
    "violin": [(300, 90, 4), (500, 140, 5), (1000, 350, 3), (1600, 500, -3), (2700, 900, 4)],
    "viola": [(230, 80, 5), (420, 130, 5), (900, 300, 2), (1500, 500, -3), (2300, 700, 2)],
    "cello": [(110, 40, 4), (210, 70, 5), (400, 140, 4), (800, 300, -2), (1700, 700, 2)],
    "bass": [(70, 25, 4), (140, 50, 4), (300, 120, 2), (700, 300, -3)],
}


def _body_gain(f, kind):
    g = np.zeros_like(f)
    for c, w, a in FORM[kind]:
        g += a * np.exp(-(((f - c) / w) ** 2) / 2)
    return 10 ** (g / 20)


def strings(n, dur, vel=0.5, kind="violin", players=6, attack=0.7, release=0.9, bright=1.0, swell=None,
            vib=1.0, trem=0.0, trem_rate=11.0, pos=0.0, width=0.7, n_to=None, glide=0.25, seed=0, air=1.0):
    """여러 연주자의 조금씩 다른 톱니파 → 움직이는 필터. dur 뒤에 release 가 붙는다"""
    m = midi(n)
    N = ns(dur + release)
    t = np.arange(N) / SR
    out = np.zeros((2, N))
    m2 = midi(n_to) if n_to is not None else m
    line = np.full(N, float(m))
    if m2 != m:
        x = np.clip((t - (dur - glide)) / glide, 0, 1)
        line += (m2 - m) * x * x * (3 - 2 * x)
    for i in range(players):
        r = rng_for("str", m, seed, i, kind)
        rate = r.uniform(4.7, 6.1)
        depth = r.uniform(5, 11) * vib
        v = np.sin(TAU * rate * t + r.uniform(0, TAU) + 0.6 * slow_noise(N, 1.5, r)) * depth * np.clip(t / 0.6, 0.15, 1)
        cents = r.normal(0, 5.5) + v + slow_noise(N, 0.8, r) * 3.0
        y = saw(hz(0) * 2 ** ((line + cents / 100) / 12), r.random())
        e = 1 + 0.12 * slow_noise(N, 2.2, r)
        if trem:
            tr = trem_rate * r.uniform(0.94, 1.06)
            ph = np.cumsum(tr * (1 + 0.05 * slow_noise(N, 3, r))) / SR + r.random()
            e = e * (1 - trem * (0.5 + 0.5 * np.cos(TAU * ph)) ** 0.8)
        a = max(0.01, attack * r.uniform(0.8, 1.2))
        e *= np.clip(t / a, 0, 1) ** 1.5
        p = pos + width * ((i + 0.5) / players * 2 - 1) * 0.8
        out += pan(y * e, p)
    out /= np.sqrt(players)
    # 활털이 스치는 소리
    r = rng_for("bow", m, seed)
    out += np.stack([bp(noise(N, r), 1200, 5000, 1) for _ in range(2)]) * 0.035 * air
    # 음량 곡선
    e = np.ones(N)
    i = ns(dur)
    e[i:] = np.exp(-np.arange(N - i) / SR / (release * 0.3))
    if swell is not None:
        e *= env_pts(N, swell, 0.08)
    f0 = hz(m)
    base = (420 + 1500 * vel) * bright + f0 * 0.9

    def gain(f, tt):
        ev = np.interp(tt[0], t[::256], e[::256])
        mv = 1 + 0.12 * np.sin(TAU * 0.13 * tt[0] + m)
        fc = base * mv * (0.45 + 0.55 * np.clip(ev, 0, 1.6)) * (0.55 + 0.45 * np.clip(tt[0] / max(attack, 0.05), 0, 1))
        return lowpass_gain(f, fc[None, :], 1.35) * _body_gain(f, kind) * (f > 30)

    out = tv_filter(out, gain) * e
    out = hp(out, f0 * 0.7, 2)
    a, b = int(N * 0.2), max(int(N * 0.2) + 2048, i)
    lv = 10 * np.log10((_kw(out[:, a:b]) ** 2).mean() * 2 / ((e[a:b] ** 2).mean() + 1e-9) + 1e-12)
    out *= db(np.clip(0.7 * (-7.0 - lv), -8, 8))  # 통의 공명 때문에 튀는 음을 고르게
    return fade(out, 0.004, 0.06) * vel * 0.36


def spicc(n, vel=0.6, kind="cello", players=4, length=0.11, seed=0):
    """튀기는 짧은 활"""
    m = midi(n)
    N = ns(length + 0.22)
    t = np.arange(N) / SR
    out = np.zeros((2, N))
    for i in range(players):
        r = rng_for("sp", m, seed, i)
        y = saw(np.full(N, hz(m) * 2 ** (r.normal(0, 6) / 1200)), r.random())
        off = abs(r.normal(0, 0.004))
        tt = np.clip(t - off, 0, None)
        e = (1 - np.exp(-tt / 0.006)) * np.where(tt < length * 0.5, 1, np.exp(-(tt - length * 0.5) / 0.045))
        out += pan(y * e + bp(noise(N, r), 900, 3800, 1) * np.exp(-tt / 0.018) * 0.12, (i / max(1, players - 1) - 0.5) * 0.8)
    fc = (500 + 2200 * vel) * np.exp(-t / 0.09) + 260
    out = tv_filter(out / np.sqrt(players), lambda f, tt: lowpass_gain(f, np.interp(tt[0], t, fc)[None, :], 1.4) * _body_gain(f, kind))
    return fade(out, 0.002, 0.05) * vel ** 1.1 * 0.42


def solo_violin(line, dur, vel=0.6, vibcents=28, seed=0, kind="violin"):
    """line: [(초, 음)...] 사이를 미끄러지며 잇는 독주"""
    N = ns(dur)
    t = np.arange(N) / SR
    r = rng_for("solo", seed)
    pts = []
    for i, (tt, n) in enumerate(line):
        if i:
            pts.append((tt - 0.02, midi(line[i - 1][1])))
            pts.append((tt + 0.07, midi(n)))
        else:
            pts.append((0, midi(n)))
    p = env_pts(N, pts, 0.05)
    since = np.zeros(N)
    for tt, _ in line:
        since = np.where(t >= tt, t - tt, since)
    vb = np.sin(TAU * np.cumsum(5.6 + 0.35 * slow_noise(N, 1, r)) / SR) * vibcents * np.clip((since - 0.1) / 0.35, 0, 1)
    f = hz(0) * 2 ** ((p + (vb + 4 * slow_noise(N, 3, r)) / 100) / 12)
    y = saw(f, 0.3) + bp(noise(N, r), 1500, 5000, 1) * 0.09
    y = y * (1 + 0.1 * vb / vibcents)
    y = tv_filter(y, lambda ff, tt: lowpass_gain(ff, 2400 + 1400 * vel, 1.4) * _body_gain(ff, kind))
    return hp(y, 170, 2) * vel * 0.3


# ---------- 목소리와 관 ----------
def harmonic_voice(f, formants, dur, rng, tilt=1.1, nh=28, breath=0.03, fmax=5200):
    """배음 하나하나의 크기를 포먼트로 정하는 목소리. f[N], formants: [(주파수[N], 폭, 이득)...]"""
    N = len(f)
    ph = TAU * np.cumsum(f) / SR
    y = np.zeros(N)
    H = 64
    idx = np.arange(0, N, H)
    for k in range(1, nh + 1):
        fk = f[idx] * k
        if fk.min() > fmax:
            break
        g = np.zeros(len(idx))
        for fc, bw, a in formants:
            fcc = np.broadcast_to(fc, (N,))[idx]
            g += a / np.sqrt(1 + ((fk - fcc) / (np.broadcast_to(bw, (N,))[idx] * 0.5)) ** 2)
        g *= k ** -tilt * np.clip((fmax - fk) / (fmax * 0.15), 0, 1)
        y += np.interp(np.arange(N), idx, g) * np.sin(k * ph + rng.uniform(0, 0.8))
    if breath:
        b = noise(N, rng)
        bb = np.zeros(N)
        for fc, bw, a in formants:
            c = float(np.mean(fc))
            bb += bp(b, c * 0.75, min(c * 1.3, 9000), 1) * a
        y += bb * breath
    return y


def choir(n, dur, vel=0.6, voices=6, attack=0.5, release=1.0, swell=None, vowel="a", seed=0):
    m = midi(n)
    N = ns(dur + release)
    t = np.arange(N) / SR
    V = {"a": [(780, 130, 1.0), (1180, 150, 0.7), (2700, 260, 0.28)], "o": [(480, 100, 1.0), (850, 130, 0.5), (2600, 260, 0.12)]}[vowel]
    out = np.zeros((2, N))
    for i in range(voices):
        r = rng_for("ch", m, i, seed)
        c = r.normal(0, 9) + 16 * np.sin(TAU * r.uniform(4.8, 5.8) * t + r.uniform(0, 6)) * np.clip(t / 0.8, 0.1, 1) + 5 * slow_noise(N, 2, r)
        f = np.full(N, hz(m)) * 2 ** (c / 1200)
        q = r.uniform(0.94, 1.06)
        y = harmonic_voice(f, [(a * q, b, g) for a, b, g in V], dur, r, 0.9, 20, 0.02, 4500)
        y *= np.clip(t / (attack * r.uniform(0.8, 1.2)), 0, 1) ** 1.3
        out += pan(y, (i / max(1, voices - 1) - 0.5) * 1.5)
    e = np.ones(N)
    i = ns(dur)
    e[i:] = np.exp(-np.arange(N - i) / SR / (release * 0.3))
    if swell is not None:
        e *= env_pts(N, swell, 0.05)
    return fade(out * e, 0.005, 0.05) * vel / np.sqrt(voices) * 0.55


def brass(n, dur, vel=0.7, players=3, attack=0.08, release=0.25, swell=None, dark=1.0, pos=0.0, seed=0):
    """크게 불수록 밝아지는 호른/트롬본"""
    m = midi(n)
    f0 = hz(m)
    N = ns(dur + release)
    t = np.arange(N) / SR
    e = np.clip(t / attack, 0, 1) ** 0.8
    i = ns(dur)
    e[i:] = e[min(i, N - 1) - 1] * np.exp(-np.arange(N - i) / SR / (release * 0.3))
    if swell is not None:
        e *= env_pts(N, swell, 0.04)
    out = np.zeros((2, N))
    nh = int(min(24, 5500 / f0))
    for j in range(players):
        r = rng_for("br", m, j, seed)
        c = r.normal(0, 5) + 5 * slow_noise(N, 3, r) - 30 * np.exp(-t / 0.03) + 5 * np.sin(TAU * 5 * t + r.uniform(0, 6)) * np.clip(t - 0.3, 0, 1)
        ph = TAU * np.cumsum(f0 * 2 ** (c / 1200)) / SR
        y = np.zeros(N)
        ev = e * (1 + 0.05 * slow_noise(N, 6, r))
        for k in range(1, nh + 1):
            fk = k * f0
            a = np.clip(ev * vel, 1e-4, 1.5) ** (1 + 0.32 * (k - 1) * dark) / k ** 0.25
            a = a / np.sqrt(1 + (fk / 1500) ** 3) * (0.5 + 0.5 * min(1, fk / 250))
            y += a * np.sin(k * ph + 0.3 * k)
        out += pan(y, pos + (j - (players - 1) / 2) * 0.25)
    return fade(out, 0.003, 0.04) / np.sqrt(players) * 0.34


def robot_hum(line, dur, vel=0.5, seed=0):
    """작은 기계가 흥얼거리는 소리: 거의 사인파, 숨과 떨림. line: [(초, 음, 길이)...]"""
    N = ns(dur)
    t = np.arange(N) / SR
    r = rng_for("hum", seed)
    pts, amp = [], [(0, 0)]
    for i, (tt, n, L) in enumerate(line):
        if i:
            pts += [(tt - 0.05, midi(line[i - 1][1])), (tt + 0.045, midi(n))]
        else:
            pts.append((0, midi(n)))
        end = tt + L
        amp += [(tt, 0.35 if i and tt - (line[i - 1][0] + line[i - 1][2]) < 0.06 else 0.0), (tt + 0.09, 0.85), (tt + min(L * 0.45, 0.8), 1.0), (end - 0.05, 0.62), (end, 0.33 if i + 1 < len(line) and line[i + 1][0] - end < 0.06 else 0.0)]
    amp = sorted(amp, key=lambda q: q[0])
    p = env_pts(N, pts, 0.05)
    since = np.zeros(N)
    for tt, _, _ in line:
        since = np.where(t >= tt, t - tt, since)
    vb = 13 * np.sin(TAU * np.cumsum(4.9 + 0.3 * slow_noise(N, 1, r)) / SR) * np.clip((since - 0.25) / 0.5, 0, 1)
    f = hz(0) * 2 ** ((p + (vb + 3 * slow_noise(N, 2.5, r)) / 100) / 12)
    ph = TAU * np.cumsum(f) / SR
    e = env_pts(N, amp, 0.05)
    y = np.sin(ph) + 0.16 * e * np.sin(2 * ph + 0.4) + 0.07 * e * np.sin(3 * ph) + 0.02 * np.sin(5 * ph)
    y += bp(noise(N, r), 700, 2600, 1) * 0.045
    return lp(y * e, 3800, 1) * vel * 0.4


# ---------- 타악 ----------
def brush_tap(vel=0.5, seed=0):
    r = rng_for("bt", seed)
    n = ns(0.16)
    t = np.arange(n) / SR
    x = bp(noise(n, r), 900, 5200, 1) * (np.exp(-t / 0.022) + 0.35 * np.exp(-((t - 0.012) / 0.006) ** 2) + 0.12 * np.exp(-t / 0.06))
    x += modal([188, 331], [0.3, 0.14], [0.09, 0.06], 0.16)[:n] * vel
    return fade(lp(x, 5200 + 1800 * vel, 1), 0.002, 0.04) * vel * 0.5


def brush_swirl(dur=0.5, vel=0.4, seed=0, up=True):
    r = rng_for("bs", seed)
    n = ns(dur)
    u = np.arange(n) / n
    e = np.sin(np.pi * u ** (0.75 if up else 1.3)) ** 1.4 * (1 + 0.3 * slow_noise(n, 38, r))
    x = tv_filter(noise(n, r), lambda f, tt: np.exp(-((np.log2((f + 1) / (1900 + 1500 * np.sin(np.pi * np.clip(tt[0] / dur, 0, 1)))) / 1.0) ** 2)))
    return fade(x * e, 0.01, 0.03) * vel * 0.42


def soft_kick(vel=0.6, seed=0):
    n = ns(0.3)
    t = np.arange(n) / SR
    f = 47 + 42 * np.exp(-t / 0.02)
    x = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.085)
    x[: ns(0.03)] += lp(noise(ns(0.03), rng_for("sk", seed)), 700, 2) * np.exp(-tvec(0.03) / 0.006) * 0.4
    return fade(x, 0.002, 0.05) * vel * 0.8


def snap(vel=0.6, seed=0):
    r = rng_for("snap", seed)
    n = ns(0.14)
    t = np.arange(n) / SR
    x = bp(noise(n, r), 1300, 3400, 2) * (np.exp(-t / 0.011) + 0.5 * np.exp(-((t - 0.009) / 0.003) ** 2))
    x += modal([1750, 2420], [0.35, 0.2], [0.04, 0.03], 0.14, [0, 1])[:n]
    return fade(x, 0.0008, 0.04) * vel * 0.7


def woodtick(vel=0.5, high=True, seed=0):
    """시계 초침 같은 나무 소리"""
    b = 1480 if high else 1090
    r = rng_for("wt", seed)
    x = modal(np.array([1, 1.52, 2.43]) * b * 2 ** (r.normal(0, 8) / 1200), [0.6, 0.28, 0.12], [0.055, 0.035, 0.02], 0.1)
    k = ns(0.01)
    x[:k] += bp(noise(k, r), 1500, 4500, 1) * np.exp(-tvec(0.01)[:k] / 0.0015) * 0.35
    return fade(x, 0.0008, 0.03) * vel * 0.7


def shaker(vel=0.4, seed=0):
    r = rng_for("shk", seed)
    n = ns(0.09)
    t = np.arange(n) / SR
    return fade(bp(noise(n, r), 2800, 5600, 1) * (1 - np.exp(-t / 0.012)) * np.exp(-t / 0.022), 0.002, 0.02) * vel * 0.5


def timpani(n, vel=0.7, dur=2.4, seed=0):
    f = hz(n)
    r = rng_for("timp", seed)
    x = modal(np.array([1, 1.504, 1.742, 2.0, 2.245, 2.494, 2.8, 0.53]) * f, np.array([1, 0.8, 0.2, 0.5, 0.18, 0.28, 0.12, 0.35]) * (0.5 + 0.5 * vel), np.array([2.2, 1.7, 0.5, 1.2, 0.5, 0.8, 0.4, 0.25]), dur, r.uniform(0, 1, 8))
    k = ns(0.06)
    x[:k] += lp(noise(k, r), 1100, 2) * np.exp(-tvec(0.06)[:k] / 0.012) * 1.6 * vel
    return fade(x, 0.0025, 0.3) * vel * 0.42


def big_drum(vel=0.8, dur=1.6, seed=0):
    n = ns(dur)
    t = np.arange(n) / SR
    f = 40 + 55 * np.exp(-t / 0.035)
    x = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.32)
    x += modal([97, 131, 176, 229], [0.4, 0.3, 0.2, 0.12], [0.5, 0.4, 0.28, 0.2], dur)
    x += lp(noise(n, rng_for("bd", seed)), 1300, 2) * np.exp(-t / 0.02) * 1.3
    return fade(x, 0.002, 0.3) * vel * 0.55


def cymbal_swell(dur, vel=0.5, reverse=True, seed=0):
    r = rng_for("cy", seed)
    n = ns(dur)
    t = np.arange(n) / SR
    out = np.zeros((2, n))
    f = np.exp(r.uniform(np.log(420), np.log(9000), 160))
    for ch in range(2):
        met = modal(f * r.uniform(0.998, 1.002, 160), r.uniform(0.2, 1, 160) * lowpass_gain(f, 3600, 1), r.uniform(1.5, 4, 160), dur, r.uniform(0, 6, 160)) / 9
        met = met * np.exp(t / 1.2)  # 감쇠를 풀고 아래에서 다시 준다
        out[ch] = met * 0.35 + bp(noise(n, r), 1800, 7500, 1) * 0.35
    e = (t / dur) ** 2.6 if reverse else np.exp(-t / (dur * 0.24))
    out = tv_filter(out, lambda ff, tt: lowpass_gain(ff, (1200 + 6000 * np.interp(tt[0], t[::64], e[::64]))[None, :], 1.2))
    return fade(out * e, 0.004, 0.03 if reverse else 0.3) * vel * 0.5


def triangle(vel=0.4, dur=1.6, f=2350):
    x = modal(np.array([1, 1.013, 1.62, 2.31, 2.86]) * f, [0.35, 0.3, 0.5, 0.3, 0.12], [1.8, 1.4, 1.3, 0.8, 0.5], dur, [0, 1, 2, 3, 4])
    return fade(x, 0.001, 0.2) * vel * 0.35


def wah_bone(line, dur, wah, vel=0.6, seed=0):
    """플런저 뮤트를 낀 트롬본. wah: [(초, 0..1 열림)...]"""
    N = ns(dur)
    t = np.arange(N) / SR
    r = rng_for("wah", seed)
    pts = []
    for i, (tt, n) in enumerate(line):
        if i:
            pts += [(tt - 0.03, midi(line[i - 1][1])), (tt + 0.05, midi(n))]
        else:
            pts.append((0, midi(n)))
    p = env_pts(N, pts, 0.04)
    f = hz(0) * 2 ** ((p + (9 * np.sin(TAU * 5.4 * t) * np.clip(t, 0, 1) + 3 * slow_noise(N, 3, r)) / 100) / 12)
    o = env_pts(N, wah, 0.05)
    F1 = 280 + 620 * o
    F2 = 750 + 950 * o
    y = harmonic_voice(f, [(F1, 150, 1.0), (F2, 230, 0.6), (2500.0, 500, 0.12)], dur, r, 0.55, 26, 0.006, 4200)
    return y * (0.35 + 0.65 * o) * vel * 0.5
