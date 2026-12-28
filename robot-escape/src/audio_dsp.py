"""로봇청소기 탈출 - 소리 합성 기본 도구 (numpy/scipy 만 사용, 샘플 없음)."""
import os
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
os.environ.setdefault("OMP_NUM_THREADS", "1")
import json, re, subprocess, zlib
import numpy as np
from scipy import signal
from scipy.fft import next_fast_len

SR = 44100
TAU = 2 * np.pi
NOTE = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)


def midi(n):
    """'F#5' -> 78"""
    if not isinstance(n, str):
        return float(n)
    m = re.match(r"^([A-G])([#b]*)(-?\d)$", n)
    return NOTE[m[1]] + m[2].count("#") - m[2].count("b") + 12 * (int(m[3]) + 1)


def hz(n):
    return 440.0 * 2 ** ((midi(n) - 69) / 12)


def db(x):
    return 10 ** (x / 20)


def rng_for(*key):
    return np.random.default_rng(zlib.crc32(repr(key).encode()))


def ns(t):
    return int(round(t * SR))


def tvec(dur):
    return np.arange(ns(dur)) / SR


# ---------- 모드 합성: 감쇠 사인파 뭉치를 행렬곱으로 빠르게 ----------
def modal(freqs, amps, t60, dur, phases=None, block=512):
    freqs = np.atleast_1d(np.asarray(freqs, float))
    amps = np.broadcast_to(np.asarray(amps, float), freqs.shape)
    t60 = np.broadcast_to(np.asarray(t60, float), freqs.shape)
    ok = freqs < SR * 0.45
    freqs, amps, t60 = freqs[ok], amps[ok], t60[ok]
    phases = np.zeros(len(freqs)) if phases is None else np.asarray(phases, float)[ok]
    n = ns(dur)
    z = (-6.9078 / t60 + 1j * TAU * freqs) / SR
    a = np.arange(int(np.ceil(n / block))) * block
    A = np.exp(np.outer(a, z)) * (amps * np.exp(1j * phases))
    B = np.exp(np.outer(z, np.arange(block)))
    return (A.real @ B.real - A.imag @ B.imag).reshape(-1)[:n]


# ---------- 필터 ----------
def sos_filt(x, kind, fc, order=2):
    fc = np.asarray(fc, float)
    s = signal.butter(order, np.clip(fc / (SR / 2), 1e-5, 0.98), kind, output="sos")
    return signal.sosfilt(s, x, axis=-1)


def lp(x, fc, order=2):
    return sos_filt(x, "low", fc, order)


def hp(x, fc, order=2):
    return sos_filt(x, "high", fc, order)


def bp(x, lo, hi, order=2):
    return sos_filt(x, "band", [lo, hi], order)


def reson(x, f, bw, gain=1.0):
    """2극 공진기 (최대 이득 약 1)"""
    r = np.exp(-np.pi * bw / SR)
    a = [1, -2 * r * np.cos(TAU * f / SR), r * r]
    b = [(1 - r * r) * 0.5, 0, -(1 - r * r) * 0.5]
    return gain * signal.lfilter(b, a, x, axis=-1)


def peq(x, f, gain_db, q=1.0):
    A = 10 ** (gain_db / 40)
    w = TAU * f / SR
    al = np.sin(w) / (2 * q)
    b = np.array([1 + al * A, -2 * np.cos(w), 1 - al * A])
    a = np.array([1 + al / A, -2 * np.cos(w), 1 - al / A])
    return signal.lfilter(b / a[0], a / a[0], x, axis=-1)


def shelf(x, f, gain_db, high=True):
    A = 10 ** (gain_db / 40)
    w = TAU * f / SR
    c, s = np.cos(w), np.sin(w)
    al = s / 2 * np.sqrt(2)
    k = 2 * np.sqrt(A) * al
    if high:
        b = [A * ((A + 1) + (A - 1) * c + k), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - k)]
        a = [(A + 1) - (A - 1) * c + k, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - k]
    else:
        b = [A * ((A + 1) - (A - 1) * c + k), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - k)]
        a = [(A + 1) + (A - 1) * c + k, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - k]
    return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=-1)


_WIN = 2048
_HOP = 512


def tv_filter(x, gain_fn):
    """시간에 따라 움직이는 필터. gain_fn(freqs[F,1], times[1,T]) -> 이득[F,T]"""
    f, t, Z = signal.stft(x, SR, nperseg=_WIN, noverlap=_WIN - _HOP)
    Z *= gain_fn(f[:, None], t[None, :])
    _, y = signal.istft(Z, SR, nperseg=_WIN, noverlap=_WIN - _HOP)
    y = y[..., : x.shape[-1]]
    if y.shape[-1] < x.shape[-1]:
        y = np.pad(y, [(0, 0)] * (y.ndim - 1) + [(0, x.shape[-1] - y.shape[-1])])
    return y


def lowpass_gain(f, fc, slope=2.0):
    return 1 / np.sqrt(1 + (f / np.maximum(fc, 20)) ** (2 * slope))


# ---------- 음원 ----------
def noise(n, rng):
    return rng.standard_normal(n)


def slow_noise(n, rate, rng):
    """부드럽게 흔들리는 난수 곡선 (표준편차 약 1)"""
    k = max(4, int(np.ceil(n / SR * rate)) + 4)
    p = rng.standard_normal(k)
    x = np.arange(n) / SR * rate + rng.random()
    i = x.astype(int)
    f = x - i
    f = f * f * (3 - 2 * f)
    return (p[i % k] * (1 - f) + p[(i + 1) % k] * f) * 1.25


def saw(freq, phase0=0.0):
    """polyBLEP 톱니파. freq 는 표본마다의 Hz 배열"""
    dt = freq / SR
    p = (np.cumsum(dt) + phase0) % 1.0
    y = 2 * p - 1
    m = p < dt
    q = p[m] / dt[m]
    y[m] -= 2 * q - q * q - 1
    m = p > 1 - dt
    q = (p[m] - 1) / dt[m]
    y[m] -= q * q + 2 * q + 1
    return y


# ---------- 엔벌로프 ----------
def fade(x, a=0.002, b=0.005):
    x = np.array(x, float)
    na, nb = min(ns(a), x.shape[-1]), min(ns(b), x.shape[-1])
    if na:
        x[..., :na] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(na) / na)
    if nb:
        x[..., -nb:] *= 0.5 + 0.5 * np.cos(np.pi * (np.arange(nb) + 1) / nb)
    return x


def env_pts(n, pts, smooth=0.0):
    """(초, 값) 점들을 잇는 곡선"""
    t, v = zip(*pts)
    e = np.interp(np.arange(n) / SR, t, v)
    if smooth:
        k = max(3, ns(smooth))
        w = np.hanning(k + 2)[1:-1]
        e = np.convolve(np.pad(e, (k, k), "edge"), w / w.sum(), "same")[k:-k]
    return e


def pan(x, p):
    """등전력 패닝 + 아주 작은 시간차. p: -1..1"""
    if x.ndim == 2:
        return x
    a = (np.clip(p, -1, 1) + 1) * np.pi / 4
    l, r = x * np.cos(a) * 1.414, x * np.sin(a) * 1.414
    d = int(abs(p) * 0.00025 * SR)
    if d:
        if p > 0:
            l = np.concatenate([np.zeros(d), l[:-d]])
        else:
            r = np.concatenate([np.zeros(d), r[:-d]])
    return np.stack([l, r])


# ---------- 잔향 ----------
_IR = {}


def make_ir(name, t60=(1.0, 0.8, 0.4), predelay=0.012, size=1.0, bright=6000, er=1.0, seed=0, build=0.02):
    """초기 반사 + 대역별로 다르게 줄어드는 잡음 꼬리. t60 = (저, 중, 고)"""
    if name in _IR:
        return _IR[name]
    rng = rng_for("ir", name, seed)
    n = ns(max(t60) * 1.05 + 0.1)
    t = np.arange(n) / SR
    out = np.zeros((2, n))
    edges = [(60, 300, t60[0]), (300, 1200, (t60[0] + t60[1]) / 2), (1200, 3500, t60[1]), (3500, 11000, t60[2])]
    for ch in range(2):
        for lo, hi, T in edges:
            v = bp(noise(n, rng), lo, hi, 1)
            out[ch] += v * np.exp(-6.9078 * t / T) / np.sqrt(np.log2(hi / lo)) * 0.8
        out[ch] *= 1 - np.exp(-t / build)
    # 두 채널이 완전히 따로 놀지 않게 조금 섞는다
    m = out.mean(0)
    out = out * 0.72 + m * 0.48
    # 초기 반사
    e = np.zeros((2, n))
    for ch in range(2):
        tt = 0.004
        while tt < 0.075 * size:
            tt += rng.uniform(0.0025, 0.011) * size
            i = ns(tt)
            if i < n:
                e[ch, i] += rng.choice([-1, 1]) * np.exp(-tt / (0.03 * size)) * rng.uniform(0.5, 1)
    e = lp(e, 5000, 1)
    out = out / np.sqrt((out ** 2).sum(-1, keepdims=True)) + er * 0.75 * e / np.sqrt((e ** 2).sum(-1, keepdims=True))
    out = lp(hp(out, 90, 1), bright, 1)
    out = np.pad(out, [(0, 0), (ns(predelay), 0)])
    out = fade(out, 0, 0.1)
    out /= np.sqrt((out ** 2).sum(-1).mean())
    _IR[name] = out
    return out


def room():
    return make_ir("room", (0.75, 0.62, 0.35), 0.006, 0.8, 5200, 1.2, build=0.008)


def hall():
    return make_ir("hall", (3.4, 2.7, 1.3), 0.028, 1.6, 5200, 0.7, build=0.05)


def chamber():
    return make_ir("chamber", (1.7, 1.45, 0.75), 0.016, 1.15, 5600, 0.9, build=0.025)


def glass():
    return make_ir("glass", (4.2, 4.6, 2.2), 0.045, 2.2, 6500, 0.4, build=0.12)


def conv(x, ir):
    """x[2,N] * ir[2,M] -> [2,N+M-1]"""
    n = x.shape[-1] + ir.shape[-1] - 1
    N = next_fast_len(n, real=True)
    return np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(ir, N), N)[..., :n]


# ---------- 믹서 ----------
class Mix:
    """buses[name] -> 스테레오. 마지막에 잔향을 걸고, 루프면 꼬리를 앞으로 접는다"""

    def __init__(self, length, tail=6.0, loop=False):
        self.L = ns(length)
        self.N = self.L + ns(tail)
        self.loop = loop
        self.b = {}

    def add(self, bus, t, x, gain=1.0, p=0.0):
        if bus not in self.b:
            self.b[bus] = np.zeros((2, self.N))
        x = pan(np.asarray(x), p) * gain
        i = ns(t)
        if self.loop and i < 0:
            i += self.L
        if i < 0:
            x = x[:, -i:]
            i = 0
        n = min(x.shape[-1], self.N - i)
        if n > 0:
            self.b[bus][:, i : i + n] += x[:, :n]

    def fold(self, y):
        """루프: 길이 L 뒤로 넘친 부분을 앞에 겹친다"""
        if not self.loop:
            return y
        out = y[:, : self.L].copy()
        k = self.L
        while k < y.shape[-1]:
            s = y[:, k : k + self.L]
            out[:, : s.shape[-1]] += s
            k += self.L
        return out

    def render(self, levels, sends, stems=False):
        """levels: bus->이득dB, sends: bus->[(ir, 보내기dB)...]"""
        out = {}
        for name, x in self.b.items():
            g = db(levels.get(name, 0))
            y = x * g
            wet = None
            for ir, s in sends.get(name, []):
                w = conv(y, ir) * db(s)
                if wet is None:
                    wet = w
                else:
                    m = max(wet.shape[-1], w.shape[-1])
                    wet = np.pad(wet, [(0, 0), (0, m - wet.shape[-1])]) + np.pad(w, [(0, 0), (0, m - w.shape[-1])])
            if wet is not None:
                wet[:, : y.shape[-1]] += y
                y = wet
            out[name] = self.fold(y)
        if stems:
            return out
        m = max(v.shape[-1] for v in out.values())
        s = np.zeros((2, m))
        for v in out.values():
            s[:, : v.shape[-1]] += v
        return s


STEMS = {}  # 분석용: 마지막으로 섞은 묶음들


def mixdown(mix, targets, sends, levels=None, keep=None):
    """각 악기 묶음을 목표 음량(LUFS)에 맞춘 뒤 합친다. 들을 수 없으니 균형을 숫자로 잡는다"""
    lv = dict(levels or {})
    for name, x in mix.b.items():
        if name not in lv:
            lv[name] = targets[name] - lufs(mix.fold(x) if mix.loop else x)
    if keep is not None:
        keep.update(lv)
    st = mix.render(lv, sends, stems=True)
    STEMS.clear()
    STEMS.update(st)
    m = max(v.shape[-1] for v in st.values())
    y = np.zeros((2, m))
    for v in st.values():
        y[:, : v.shape[-1]] += v
    return y


def master(x, target, loop, ceil=-1.5, drive=0.0, tilt=0.0, low=30):
    def f(y):
        y = hp(y, low, 2)
        if tilt:
            y = shelf(y, 3500, tilt)
        return y
    x = periodic(f, x) if loop else f(x)
    for _ in range(3):
        x = x * db(target - lufs(x))
        if drive:
            x = soft_sat(x, drive)
        x = periodic(lambda y: limiter(y, db(ceil)), x) if loop else limiter(x, db(ceil))
    g = db(target - lufs(x))
    return x * min(g, db(ceil + 0.4) / np.abs(x).max())


def periodic(fn, x):
    """상태가 있는 처리를 루프에 이음매 없이 적용 (세 번 이어 붙여 가운데를 쓴다)"""
    n = x.shape[-1]
    k = min(n, ns(4))
    y = fn(np.concatenate([x[..., -k:], x, x[..., :k]], -1))
    return y[..., k : k + n]


# ---------- 음량 ----------
def _kw(x):
    # BS.1770 K 가중 (44.1k 에 맞춰 계산)
    f0, G, Q = 1681.974450955533, 3.999843853973347, 0.7071752369554196
    K = np.tan(np.pi * f0 / SR)
    Vh = 10 ** (G / 20)
    Vb = Vh ** 0.4996667741545416
    a0 = 1 + K / Q + K * K
    b = np.array([Vh + Vb * K / Q + K * K, 2 * (K * K - Vh), Vh - Vb * K / Q + K * K]) / a0
    a = np.array([1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0])
    y = signal.lfilter(b, a, x, axis=-1)
    f0, Q = 38.13547087602444, 0.5003270373238773
    K = np.tan(np.pi * f0 / SR)
    a0 = 1 + K / Q + K * K
    return signal.lfilter([1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], y, axis=-1)


def lufs(x):
    x = np.atleast_2d(x)
    if x.shape[0] == 1:
        x = np.repeat(x, 2, 0) * 1.0
    if x.shape[-1] < ns(0.45):
        x = np.pad(x, [(0, 0), (0, ns(0.45) - x.shape[-1])])
    y = _kw(x) ** 2
    w, h = ns(0.4), ns(0.1)
    c = np.concatenate([np.zeros((2, 1)), np.cumsum(y, -1)], -1)
    i = np.arange(0, x.shape[-1] - w + 1, h)
    p = ((c[:, i + w] - c[:, i]) / w).sum(0)
    l = -0.691 + 10 * np.log10(p + 1e-12)
    g = p[l > -70]
    if not len(g):
        return -99.0
    th = -0.691 + 10 * np.log10(g.mean()) - 10
    return float(-0.691 + 10 * np.log10(p[(l > -70) & (l > th)].mean()))


def loud_max(x):
    """가장 큰 0.1초의 K 가중 음량"""
    x = np.atleast_2d(x)
    x = np.pad(np.repeat(x, 2, 0) if x.shape[0] == 1 else x, [(0, 0), (0, ns(0.1))])
    y = (_kw(x) ** 2).sum(0)
    c = np.concatenate([[0], np.cumsum(y)])
    w = ns(0.1)
    return float(-0.691 + 10 * np.log10((c[w:] - c[:-w]).max() / w + 1e-12))


def limiter(x, ceil=db(-1.5), look=0.006, rel=0.12):
    """앞을 내다보는 부드러운 리미터 (4배 과표본으로 잰 봉우리 기준)"""
    x = np.atleast_2d(x)
    up = np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max(0)
    up = up[: x.shape[-1] * 4].reshape(-1, 4).max(1)
    g = np.minimum(1, ceil / np.maximum(up, 1e-9))
    if g.min() >= 1:
        return x
    from scipy.ndimage import minimum_filter1d
    k = ns(look) | 1
    g = minimum_filter1d(g, 2 * k + 1)
    # 천천히 되돌아오기
    rc = np.exp(-1 / (rel * SR))
    r = 1 - g
    out = np.empty_like(r)
    # 블록 단위 근사: 최대값의 지수 감쇠
    B = 32
    m = np.pad(r, (0, -len(r) % B)).reshape(-1, B).max(1)
    c, h = rc ** B, 0.0
    hb = np.empty(len(m))
    for i, v in enumerate(m):
        h = max(v, h * c)
        hb[i] = h
    out = np.interp(np.arange(len(r)), np.arange(len(m)) * B + B / 2, hb)
    out = np.maximum(out, r)
    w = np.hanning(k + 2)[1:-1]
    out = np.convolve(np.pad(out, (k, k), "edge"), w / w.sum(), "same")[k:-k]
    return x * (1 - out)


def soft_sat(x, drive=1.0):
    return np.tanh(x * drive) / drive


# ---------- 내보내기 ----------
def write_mp3(x, path, sr, kbps, mono, mode="abr", tmp="/tmp"):
    x = np.atleast_2d(x)
    raw = os.path.join(tmp, "_enc_%d.f32" % os.getpid())
    if mono:
        x = x.mean(0, keepdims=True)
    (x * 1.05).T.astype("<f4").tofile(raw)  # LAME 이 입력을 0.95 배로 줄이는 만큼 되돌린다
    cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", str(x.shape[0]), "-i", raw,
           "-af", "aresample=%d:resampler=swr:filter_size=64:phase_shift=10:cutoff=0.97" % sr, "-c:a", "libmp3lame",
           "-compression_level", "0", "-map_metadata", "-1", "-id3v2_version", "0", "-write_xing", "1"]
    if mode == "abr":
        cmd += ["-abr", "1", "-b:a", "%dk" % kbps]
    elif mode == "cbr":
        cmd += ["-b:a", "%dk" % kbps]
    else:
        cmd += ["-q:a", str(kbps)]
    if x.shape[0] == 2:
        cmd += ["-joint_stereo", "1"]
    subprocess.run(cmd + [path], check=True)
    os.remove(raw)


def read_mp3(path, sr=SR):
    ch = int(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=channels", "-of", "csv=p=0", path], capture_output=True, text=True).stdout.strip().strip(","))
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ar", str(sr), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(r, "<f4").reshape(-1, ch).T.astype(float)
