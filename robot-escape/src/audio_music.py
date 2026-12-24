"""로봇청소기 탈출 - 음악.

주제 선율 (D장조로 적으면):  레 미 라~ | 파# 미 시~ | 미~        (집으로) 레
앞 세 음은 나가는 길(장2도 위, 완전4도 위), 뒤 세 음은 그 거울(장2도 아래, 완전4도 아래).
모든 곡에서 '미'에 매달린 채 끝나고, 아침 곡(morning)에서만 마지막 '레'에 도착한다.
"""
from audio_inst import *

MOTIF = ["D5", "E5", "A5", "F#5", "E5", "B4", "E5"]


def P(s):
    """'0 D4 .7 | .5 E4 .6 .4' -> [(박, 음, 세기, 길이|None)]"""
    out = []
    for q in s.split("|"):
        w = q.split()
        if not w:
            continue
        out.append((float(w[0]), w[1], float(w[2]) if len(w) > 2 else 0.6, float(w[3]) if len(w) > 3 else None))
    return out


def up(n, k):
    return midi(n) + k


class Clock:
    """박 -> 초. 스윙과 사람 손의 흔들림"""

    def __init__(self, beat, swing=0.5, jit=0.006, origin=0.0, seed=0, rub=None):
        self.beat, self.swing, self.jit, self.origin, self.rub = beat, swing, jit, origin, rub
        self.r = rng_for("clock", seed)

    def __call__(self, b, jit=None, raw=False):
        i = np.floor(b + 1e-6)
        f = b - i
        if not raw and self.swing != 0.5:
            s = self.swing
            f = f * 2 * s if f <= 0.5 else s + (f - 0.5) * 2 * (1 - s)
        x = i + f
        if self.rub:
            x = self.rub(x)
        j = self.jit if jit is None else jit
        return self.origin + x * self.beat + float(np.clip(self.r.normal(0, 1), -2, 2)) * j

    def v(self, vel, amt=0.06):
        return float(np.clip(vel * (1 + self.r.normal(0, amt)), 0.05, 1))


# ======================================================================
#  house / house_tense  : 92 BPM, 20마디, D 도리아 -> F장조 -> D
# ======================================================================
HOUSE_L = 52.17
HOUSE_BEAT = HOUSE_L / 80
CH = {  # 화음: (베이스, 3도, 5도, 짧은 화음 소리)
    "Dm6": ("D3", "F3", "A3", ["F3", "A3", "B3"]), "Em7b5": ("E3", "G3", "Bb3", ["G3", "Bb3", "D4"]), "A7": ("A2", "C#3", "E3", ["G3", "C#4", "E4"]),
    "Bb7": ("Bb2", "D3", "F3", ["Ab3", "D4", "E4"]), "F6": ("F3", "A3", "C3", ["A3", "C4", "D4"]), "BbM7": ("Bb2", "D3", "F3", ["A3", "D4", "F4"]),
    "C7": ("C3", "E3", "G3", ["Bb3", "C4", "E4"]), "Gm7": ("G2", "Bb2", "D3", ["Bb3", "D4", "F4"]), "Am7": ("A2", "C3", "E3", ["G3", "C4", "E4"]),
    "D7b9": ("D3", "F#3", "A3", ["F#3", "C4", "Eb4"]), "A7s": ("A2", "D3", "E3", ["G3", "D4", "E4"]),
}
HARM = [("Dm6",), ("Dm6",), ("Em7b5",), ("A7",), ("Dm6",), ("Bb7",), ("Em7b5", "A7"), ("Dm6",),
        ("F6",), ("BbM7", "C7"), ("Gm7",), ("C7",), ("Am7",), ("D7b9",), ("Gm7", "C7"), ("A7s", "A7"),
        ("Dm6",), ("Dm6",), ("Bb7",), ("A7",)]


def chord_at(bar, beat):
    h = HARM[bar % 20]
    return CH[h[0] if len(h) == 1 or beat < 2 else h[1]]


def house():
    M = Mix(HOUSE_L, 5, loop=True)
    c = Clock(HOUSE_BEAT, 0.645, 0.0065, seed="house")

    def put(bus, bar, s, fn, g=1.0, p=0.0, late=0.0, amt=0.06, shape=None):
        for i, (b, n, v, d) in enumerate(P(s)):
            vv = c.v(v * (0.86 if bar < 4 else 0.8 if bar in (16, 17) else 0.72 + 0.09 * b if bar == 18 else 1.0), amt)
            M.add(bus, c(bar * 4 + b) + late, fn(n, vv, d, i + bar * 17), g, p)

    vio = lambda n, v, d, s: pizz(n, v, "violin", 3, seed=s)
    vla = lambda n, v, d, s: pizz(n, v, "viola", 3, seed=s)
    vc = lambda n, v, d, s: pizz(n, v, "cello", 2, seed=s)
    cel = lambda n, v, d, s: celesta(n, v, seed=s)
    mar = lambda n, v, d, s: marimba(n, v, seed=s)
    ub = lambda n, v, d, s: upright(n, v, (d or 0.8) * HOUSE_BEAT, seed=s)

    # --- 주선율
    A = {0: "0 D4 .62|.5 E4 .55|1 A4 .85|3 F4 .66|3.5 E4 .55", 1: "0 B3 .82|2 E4 .74",
         2: "0 E4 .6|.5 G4 .55|1 Bb4 .82|3 A4 .62|3.5 G4 .52", 3: "0 C#4 .78|1.5 E4 .5|2 G4 .72",
         4: "0 D4 .66|.5 E4 .6|1 A4 .9|2.5 A4 .35|3 F4 .7|3.5 E4 .58", 5: "0 Bb3 .85|1.5 D4 .42|2 E4 .8|3.5 F4 .4",
         6: "0 G4 .72|.667 F4 .5|1 E4 .6|1.667 D4 .45|2 C#4 .72|2.5 E4 .5|3 G4 .6|3.5 Bb4 .55", 7: "0 A4 .85|1 F4 .55|1.5 A4 .4|2 D4 .9"}
    for b, s in A.items():
        put("mel", b, s, vio, p=-0.18)
    for b in (4, 5):
        for (bb, n, v, d) in P(A[b]):
            if v > 0.45:
                M.add("cel", c(b * 4 + bb), celesta(up(n, 12), v * 0.62), 1, 0.28)
    # 첼레스타의 대꾸
    put("cel", 1, "2.5 A5 .34|3 B5 .42|3.5 E6 .56", cel, p=0.3)
    put("cel", 3, "2.5 E6 .4|3 C#6 .42|3.5 Bb5 .5", cel, p=0.3)
    put("cel", 6, "2 G5 .3|2.667 A5 .3|3.333 C#6 .36", cel, p=0.3)
    put("cel", 7, "1.92 A5 .3|2 D6 .55|2.667 B5 .3", cel, p=0.3)

    # B: 문득 밝아지는 여덟 마디. 첼레스타가 F장조로 주제를 부른다
    put("cel", 7, "3.5 E5 .3", cel, p=0.1)
    put("cel", 8, "0 F5 .55|.5 G5 .52|1 C6 .78|3 A5 .6|3.5 G5 .5", cel, p=0.1)
    put("cel", 9, "0 D5 .72|2 G5 .66|3.333 A5 .34|3.667 C6 .36", cel, p=0.1)
    put("cel", 10, "0 Bb5 .5|.5 C6 .52|1 F6 .74|3 D6 .58|3.5 C6 .48", cel, p=0.1)
    put("cel", 11, "0 G5 .68|2 C6 .62|3 Bb5 .36|3.5 G5 .34", cel, p=0.1)
    put("mel", 12, "0 E5 .7|.5 C5 .5|1 A4 .62|2.5 G5 .66|3 E5 .56|3.5 C5 .42", vio, p=-0.18)
    put("mel", 13, "0 F#5 .74|.5 Eb5 .55|1 C5 .62|2 A4 .6|3 C5 .45|3.5 D5 .5", vio, p=-0.18)
    put("mel", 14, "0 Bb4 .7|.5 D5 .52|1 F5 .75|2 E5 .66|2.667 D5 .46|3.333 C5 .5", vio, p=-0.18)
    put("mel", 15, "0 D5 .8|2 C#5 .72", vio, p=-0.18)
    put("cel", 13, "2 C6 .3|2.5 Eb6 .34|3 F#6 .42", cel, p=0.3)
    put("cel", 15, "2.5 E5 .3|2.833 G5 .32|3.167 Bb5 .36|3.5 C#6 .42", cel, p=0.3)

    # C: 콘트라베이스가 혼자 주제를 연주하고 나머지는 숨을 죽인다
    put("mel", 16, "1.5 A3 .4|1.5 F4 .42|2.5 B3 .4|2.5 F4 .44", vla, p=-0.1)
    put("mel", 17, "1 D4 .36|1 F4 .4|2.5 B3 .42|2.5 G4 .44|3.5 A5 .3", vla, p=-0.1)
    put("cel", 16, "3.5 E6 .36", cel, p=0.35)
    put("cel", 17, "1.5 B5 .3|3.5 F6 .4", cel, p=0.35)
    put("mar", 18, "0 D4 .4|.5 Eb4 .4|1 E4 .45|1.5 F4 .42|2 F#4 .5|2.5 G4 .48|3 Ab4 .56|3.5 A4 .55", mar, p=0.12)
    put("mel", 18, "0 F4 .36|.5 Gb4 .36|1 G4 .4|1.5 Ab4 .4|2 A4 .46|2.5 Bb4 .46|3 B4 .54|3.5 C5 .54", vio, p=-0.18)
    put("mel", 19, "0 C#5 .85|0 G4 .6|3 A3 .5|3.333 C#4 .55|3.667 E4 .6", vio, p=-0.18)
    put("mar", 19, "0 A4 .6", mar, p=0.12)
    for i in range(9):  # 멈칫하는 사이의 가느다란 트릴
        M.add("cel", c(19 * 4 + 1 + i / 6, raw=True), celesta(["C#6", "D6"][i % 2], 0.16 + 0.018 * i), 1, 0.32)

    # A2 에 마림바가 살금살금
    for bar in range(4, 8):
        ch = chord_at(bar, 0)[3]
        for k, b in enumerate((0.5, 1.5, 2.5, 3.5)):
            n = chord_at(bar, b)[3][[0, 2, 1, 2][k]]
            if bar == 7 and b > 1.6:
                continue
            M.add("mar", c(bar * 4 + b), marimba(up(n, 0), c.v(0.34 if k % 2 else 0.42), seed=bar * 9 + k), 1, 0.2)

    # --- 반주
    for bar in range(0, 8):  # 까치발 화음
        for b in ((3,) if bar == 0 else (1,) if bar == 1 else (1, 3) if bar < 4 else (1, 2.5, 3)):
            if bar == 7 and b > 1:
                continue
            for j, n in enumerate(chord_at(bar, b)[3]):
                M.add("comp", c(bar * 4 + b) + j * 0.004, pizz(n, c.v(0.38 + 0.08 * (b == 3)), "viola", 2, seed=bar * 5 + j), 1, 0.22)
    for bar in range(8, 16):  # 흐르는 분산화음
        for k in range(8):
            b = k * 0.5
            r_, t_, f_, v_ = chord_at(bar, b)
            n = [r_, v_[0], v_[1], v_[2], v_[1], v_[2], v_[0], v_[1]][k] if bar < 12 else [r_, v_[1], v_[0], v_[2], r_, v_[2], v_[1], v_[0]][k]
            if bar == 15 and k > 4 or bar < 10 and k % 2:  # 여덟 마디 동안 점점 촘촘하게
                continue
            M.add("comp", c(bar * 4 + b), pizz(n, c.v(0.46 if k in (0, 4) else 0.32, 0.09), "cello" if k in (0, 4) else "viola", 2, seed=bar * 11 + k), 1, 0.24 if k % 2 else -0.05)

    # --- 베이스
    B = ["0 D2 .72 1.3|1.5 A2 .4 .4|2 A1 .62 1.2|3.5 C2 .42 .4", "0 D2 .7 1.6|2 F2 .6 .9|3 E2 .5 .5|3.5 D2 .42 .4",
         "0 E2 .7 1.5|2 Bb1 .62 .9|3 G2 .5 .8", "0 A1 .72 1.3|1.5 E2 .42 .4|2 A1 .6 .9|3 C#2 .52 .8",
         "0 D2 .75 1.3|1.5 A2 .42 .4|2 A1 .64 .9|3 C2 .55 .8", "0 Bb1 .75 1.4|1.5 F2 .45 .4|2 Bb1 .6 .9|3 D2 .52 .8",
         "0 E2 .72 .9|1 G2 .55 .8|2 A1 .7 .9|3 C#2 .56 .8", "0 D2 .75 .7|1 A1 .55 .6|2 D2 .8 1.0|3.5 E2 .45 .4",
         "0 F2 .7 .9|1 A2 .52 .8|2 C3 .6 .9|3 A2 .5 .8", "0 Bb2 .68 .9|1 F2 .5 .8|2 C2 .64 .9|3 E2 .52 .8",
         "0 G2 .68 .9|1 D2 .5 .8|2 Bb1 .6 .9|3 B1 .5 .8", "0 C2 .7 .9|1 E2 .5 .8|2 G2 .6 .9|3 Bb2 .54 .8",
         "0 A2 .7 .9|1 G2 .5 .8|2 E2 .6 .9|3 C2 .52 .8", "0 D2 .72 .9|1 F#2 .52 .8|2 A2 .62 .9|3 C3 .55 .8",
         "0 G2 .7 .9|1 Bb1 .5 .8|2 C2 .64 .9|3 E2 .55 .8", "0 A1 .75 1.8|2 A1 .6 .9|3 G2 .5 .5|3.5 E2 .5 .4",
         "0 D2 .85 .5|.5 E2 .72 .45|1 A2 .95 1.7|3 F2 .78 .45|3.5 E2 .7 .4", "0 B1 .92 1.7|2 E2 .85 1.0|3 G2 .5 .4|3.5 A2 .55 .4",
         "0 Bb1 .75 .45|.5 B1 .5 .4|1 C2 .55 .45|1.5 C#2 .5 .4|2 D2 .6 .45|2.5 E2 .56 .4|3 F2 .64 .45|3.5 G2 .62 .4", "0 A1 .92 1.6|3.5 C2 .5 .4"]
    for bar, s in enumerate(B):
        put("bass", bar, s, ub, late=0.004, amt=0.05)

    # --- B 의 따뜻한 현
    pv = [(32, 4, ("A3", "C4", "F4"), .32), (36, 2, ("Bb3", "D4", "F4"), .36), (38, 2, ("Bb3", "C4", "E4"), .38), (40, 4, ("Bb3", "D4", "F4"), .42), (44, 4, ("Bb3", "C4", "E4"), .44),
          (48, 4, ("A3", "C4", "E4"), .48), (52, 4, ("A3", "C4", "Eb4"), .52), (56, 2, ("Bb3", "D4", "F4"), .55), (58, 2, ("Bb3", "C4", "E4"), .52), (60, 2, ("A3", "D4", "E4"), .45), (62, 2.1, ("A3", "C#4", "E4"), .34)]
    pad_voices(M, c, pv, ["viola", "viola", "violin"], players=5, attack=0.45, release=0.6, pre=0.15)

    # --- 붓과 손가락
    for bar in range(20):
        A1, BB, CC = bar < 8, 8 <= bar < 16, bar >= 16
        for b in range(4):
            t = bar * 4 + b
            if bar < 2:
                if b % 2:
                    M.add("snap", c(t), snap(c.v(0.42), seed=t % 3), 1, -0.3)
            elif not CC:
                M.add("brush", c(t) - 0.03, brush_swirl(0.62 if b % 2 == 0 else 0.42, c.v(0.34 if A1 else 0.4, 0.12), seed=t, up=b % 2 == 0), 1, -0.25 if b % 2 else 0.25)
                if b % 2:
                    M.add("brush", c(t), brush_tap(c.v(0.62), seed=t % 7), 1, 0.05)
                if (BB or bar in (5, 7)) and not (bar == 15 and b == 3):
                    M.add("brush", c(t + 0.5), brush_tap(c.v(0.26 if b % 2 else 0.2, 0.15), seed=t % 5 + 9), 1, -0.1)
            elif bar < 19 and b % 2:
                M.add("snap", c(t), snap(c.v(0.6), seed=t % 3), 1, -0.3)
            if b == 0 and not CC:
                M.add("kick", c(t), soft_kick(c.v(0.5)), 1, 0)
            if b == 2 and not CC and bar % 2:
                M.add("kick", c(t + 0.5), soft_kick(c.v(0.34)), 1, 0)
            if bar in (2, 3, 6) or bar in (16, 17, 18):
                M.add("wood", c(t + 0.5), woodtick(c.v(0.24 if b != 3 else 0.36), b == 3, seed=t), 1, 0.4)
    for b, v_ in ((30.667, 0.3), (31, 0.45), (31.333, 0.36), (31.667, 0.5)):  # 다음 문단으로 넘어가는 채움
        M.add("brush", c(b, raw=True), brush_tap(v_, seed=int(b * 3)), 1, 0.1)
    M.add("brush", c(63), brush_swirl(0.75, 0.55, seed=77), 1, 0.1)
    M.add("kick", c(64), soft_kick(0.6), 1, 0)
    M.add("snap", c(72), snap(0.7), 1, -0.3)
    M.add("kick", c(76), soft_kick(0.75), 1, 0)
    M.add("brush", c(76), brush_tap(0.8, seed=5), 1, 0)
    M.add("brush", c(77.2), brush_swirl(1.5, 0.42, seed=78), 1, 0.2)

    R, C2 = room(), chamber()
    y = mixdown(M, dict(mel=-20.5, cel=-23.5, mar=-29, comp=-26.5, bass=-23, pad=-30.5, brush=-33, snap=-32, kick=-31, wood=-37),
                dict(mel=[(R, -9), (C2, -17)], cel=[(R, -10), (C2, -11)], mar=[(R, -8)], comp=[(R, -8), (C2, -18)], bass=[(R, -19)],
                     pad=[(C2, -6)], brush=[(R, -10)], snap=[(R, -4), (C2, -12)], kick=[(R, -16)], wood=[(R, -6)]))
    return y, dict(loop=True, lufs=-18, L=HOUSE_L)


def house_tense():
    M = Mix(HOUSE_L, 5, loop=True)
    c = Clock(HOUSE_BEAT, 0.645, 0.004, seed="tense")
    # 낮은 현의 셋잇단 오스티나토
    pat = [0, 0, 2, 0, 0, 1, 0, 0, 2, 0, 1, 2]
    for bar in range(20):
        dense = bar % 4 >= 2 or 12 <= bar < 16
        for k in range(12):
            if not dense and k % 3 == 1:
                continue
            if bar == 19 and k > 7:
                continue
            ch = chord_at(bar, k / 3)
            n = midi(ch[pat[k]])
            while n > 57:
                n -= 12
            acc = 0.78 if k % 6 == 0 else 0.6 if k % 3 == 0 else 0.4
            acc *= 0.82 + 0.18 * (bar % 4) / 3
            M.add("ost", c(bar * 4 + k / 3, raw=True), spicc(n, c.v(acc), "cello", 4, 0.1, seed=(bar * 12 + k) % 5), 1, -0.12)
            if k % 3 == 0:
                M.add("ost", c(bar * 4 + k / 3, raw=True), spicc(n - 12 if n > 47 else n, c.v(acc * 0.8), "bass", 3, 0.13, seed=k), 1, 0.05)
    # 주제가 낮은 비올라에 숨어 있다
    for bar, s in {0: "0 D3 .7|.5 E3 .66|1 A3 .95|3 F3 .75|3.5 E3 .68", 1: "0 B2 .92|2 E3 .85", 4: "0 D3 .74|.5 E3 .7|1 A3 1|3 F3 .8|3.5 E3 .7", 5: "0 Bb2 .95|2 E3 .9",
                   8: "0 F3 .74|.5 G3 .7|1 C4 .95|3 A3 .8|3.5 G3 .7", 9: "0 D3 .92|2 G3 .86", 16: "0 D3 .8|.5 E3 .75|1 A3 1|3 F3 .85|3.5 E3 .75", 17: "0 B2 .95|2 E3 .95"}.items():
        for b, n, v, d in P(s):
            M.add("low", c(bar * 4 + b), brass(n, 0.16 if v < 0.8 else 0.42, v * 0.75, 2, 0.02, 0.14, dark=1.25, pos=0.25, seed=bar), 1, 0.2)
    # 올라가는 떨림
    top = ["A4", "B4", "D5", "E5", "A4", "Bb4", "D5 E5", "F5", "C5", "D5 E5", "F5", "G5", "E5", "F#5", "Bb5 G5", "A5 C#6", "D5", "F5", "Ab5", "A5 C#6"]
    sec = ["F4", "F4", "Bb4", "C#5", "F4", "F4", "Bb4 C#5", "D5", "A4", "A4 C5", "D5", "E5", "C5", "D5", "D5 E5", "D5 E5", "A4", "D5", "F5", "E5 G5"]
    for bar in range(20):
        lev = 0.30 + 0.16 * (bar % 4) + (0.1 if bar >= 12 else 0)
        for lane, k in ((top, 0), (sec, 1)):
            w = lane[bar].split()
            L = 4 / len(w)
            for i, n in enumerate(w):
                d = L * HOUSE_BEAT
                a, b_ = lev * (0.75 + 0.2 * i), lev * (1.05 + 0.2 * (i + 1) / len(w))
                M.add("trem", c(bar * 4 + i * L, 0) - 0.05, strings(n, d + 0.05, min(1, lev + 0.12), "violin" if k == 0 else "viola", 6, 0.12, 0.28, 0.85, swell=[(0, a), (d, b_), (d + 0.3, b_)],
                      vib=0.4, trem=0.75, trem_rate=4 / HOUSE_BEAT * 2, pos=-0.3 if k == 0 else 0.3, width=0.5, seed=bar * 2 + k, air=1.6), 1 if k == 0 else 0.8, 0)
    # 똑딱, 심장
    for bar in range(20):
        for k in range(12):
            if k % 3 == 1 and bar % 4 < 2:
                continue
            v = 0.62 if k % 3 == 0 else 0.34 if k % 3 == 2 else 0.24
            M.add("tick", c(bar * 4 + k / 3, 0.002, raw=True), woodtick(c.v(v), k % 6 < 3, seed=k), 1, 0.35 if k % 6 < 3 else -0.35)
        for b, v in ((0, 0.75), (0.34, 0.45), (2, 0.65), (2.34, 0.4)):
            M.add("heart", c(bar * 4 + b, raw=True), soft_kick(c.v(v)), 1, 0)
        if bar % 4 == 3:
            for i in range(9):
                M.add("roll", c(bar * 4 + 2.5 + i / 6, raw=True), brush_tap(0.12 + 0.05 * i, seed=i), 1, -0.15)
    R, C2 = room(), chamber()
    y = mixdown(M, dict(ost=-20.5, low=-27, trem=-25, tick=-31, heart=-27, roll=-33),
                dict(ost=[(R, -9), (C2, -18)], low=[(R, -8), (C2, -12)], trem=[(C2, -8)], tick=[(R, -7)], heart=[(R, -14)], roll=[(R, -8)]))
    return y, dict(loop=True, lufs=-20, L=HOUSE_L)


# ======================================================================
#  피아노로 치는 서정적인 곡들의 공통 도구
# ======================================================================
PEDAL = ["D2", "A2", "D3", "F#3", "A3", "B3", "D4", "E4", "F#4", "A4", "B4", "D5"]


def add_piano(M, c, notes, bus="pno", pedal=True, lead=0.0):
    for i, (b, n, v, d) in enumerate(notes):
        t = c(b)
        dur = (c(b + (d or 1), 0) - c(b, 0))
        M.add(bus, t - lead, piano(n, c.v(v, 0.05), max(0.25, dur), pedal, seed=i % 3))


def sympath(M, bus, ir_gain=-20):
    """피아노 버스에 공명을 더한다"""
    ir = sympathetic_ir(PEDAL)
    x = M.b[bus]
    w = conv(x, ir) * db(ir_gain)
    M.N = max(M.N, w.shape[-1])
    for k in M.b:
        M.b[k] = np.pad(M.b[k], [(0, 0), (0, M.N - M.b[k].shape[-1])])
    M.b[bus][:, : w.shape[-1]] += w


def pad_voices(M, c, chords, kinds, bus="pad", players=6, dyn=None, attack=0.9, release=1.2, pre=0.35, bright=lambda v: 0.85 + 0.35 * v, gains=None, last=None, vib=1.0, loop=None):
    """현의 성부 진행. 같은 음이 이어지면 활을 바꾸지 않고 붙여 켜고, 움직일 때만 새로 켠다.
    chords: [(시작 박, 길이 박, (낮은음..높은음), 세기)...]  dyn 은 화음의 세기를 잇는 곡선"""
    times = np.array([c(b, 0) for b, _, _, _ in chords] + [c(chords[-1][0] + chords[-1][1], 0)])
    mids = np.concatenate([(times[:-1] + times[1:]) / 2])
    vals = np.array([v for _, _, _, v in chords])
    if loop:
        mids = np.concatenate([mids - loop, mids, mids + loop])
        vals = np.tile(vals, 3)
    curve = dyn or (lambda t: float(np.interp(t, mids, vals)))
    nv = max(len(ch[2]) for ch in chords)
    for j in range(nv):
        i = 0
        while i < len(chords):
            n = chords[i][2][j]
            k = i
            while k + 1 < len(chords) and chords[k + 1][2][j] == n and times[k + 2] - times[i] < 9.0:
                k += 1
            t0, t1 = times[i], times[k + 1]
            low = midi(n) < 50
            p = pre * (0.45 if low else 1.0)
            a = attack * (0.5 if low else 1.0)
            r = release * (0.5 if low else 1.0)
            if last and k == len(chords) - 1:
                r = last
            L = t1 - t0 + p - (0.05 if low else -0.05)
            tt = np.arange(0, L + r + 0.5, 0.4)
            g = np.array([curve(t0 - p + q) for q in tt])
            v = float(np.mean(g[: max(1, int(L / 0.4))]))
            # 활 하나 안에서도 숨쉬듯 부풀었다 가라앉는다
            br = 1 + 0.13 * np.sin(np.pi * np.clip(tt / max(L, 0.5), 0, 1)) - 0.06
            M.add(bus, t0 - p, strings(n, L, min(1, v), kinds[j], players, a, r, bright(v), swell=list(zip(tt, g / v * br)), seed=i * 7 + j, vib=vib),
                  1 if gains is None else gains[j])
            i = k + 1


def open_pad(M, bus="pad", mid=-3.0, air=2.5):
    M.b[bus] = shelf(peq(M.b[bus], 310, mid, 0.7), 2600, air)


def shift(notes, bar, beats=4):
    return [(bar * beats + b, n, v, d) for b, n, v, d in notes]


# ======================================================================
#  title : 24초 고리. 80 BPM 8마디
# ======================================================================
def title():
    L = 24.0
    bt = L / 32
    M = Mix(L, 8, loop=True)
    c = Clock(bt, 0.5, 0.012, seed="title")
    box = {0: "0 D6 .5|.5 E6 .48|1 A6 .72|3 F#6 .5|3.5 E6 .44", 1: "0 B5 .62|2 E6 .58", 2: "3 D6 .26|3.5 F#6 .3", 3: "1 E6 .3|2.5 A6 .26",
           4: "2 A6 .28|2.5 E6 .24", 5: "3 D6 .3|3.5 E6 .34", 6: "0 A6 .55|2 F#6 .4|2.5 E6 .38|3 B5 .46", 7: "1 E6 .5|3 A5 .22"}
    for bar, s in box.items():
        for b, n, v, d in P(s):
            M.add("box", c(bar * 4 + b), musicbox(n, c.v(v)), 1, 0.25 * np.sin(midi(n)))
    pn = []
    pn += shift(P("0 D3 .4 4|.5 A3 .3 3|1 E4 .34 3|2 F#4 .3 2"), 0)
    pn += shift(P("0 G2 .4 4|.5 D3 .3 3|1 B3 .32 3|2 F#4 .3 2"), 1)
    pn += shift(P("0 B2 .42 4|0 F#4 .5 1.4|1 A3 .28 3|1.5 E4 .44 .5|2 D4 .5 2"), 2)
    pn += shift(P("0 A2 .4 4|0 B3 .44 2|1 E3 .28 3|2 A3 .3 2|3 D5 .42 .5|3.5 E5 .44 .5"), 3)
    pn += shift(P("0 D3 .42 4|0 A5 .6 3|.5 A3 .28 3|1 E4 .3 3|3 F#5 .5 .5|3.5 E5 .44 .5"), 4)
    pn += shift(P("0 E3 .4 4|0 B4 .55 2|.5 B3 .28 3|1 G4 .28 2|2 E5 .5 2"), 5)
    pn += shift(P("0 G2 .4 4|.5 D3 .28 3|1 B3 .28 3|1.5 F#4 .26 2"), 6)
    pn += shift(P("0 A2 .4 4|.5 E3 .28 3|1 A3 .26 3|2 D4 .28 2"), 7)
    add_piano(M, c, pn)
    sympath(M, "pno", -21)
    pads = [("D3", "A3", "E4"), ("G2", "B3", "D4"), ("B2", "A3", "D4"), ("A2", "A3", "D4"), ("D3", "A3", "F#4"), ("E3", "B3", "G4"), ("G2", "B3", "F#4"), ("A2", "A3", "E4")]
    pad_voices(M, c, [(i * 4, 4, n, 0.27 + 0.16 * np.sin(np.pi * i / 7.5)) for i, n in enumerate(pads)], ["cello", "viola", "viola"], players=5, attack=1.1, release=1.3, pre=0.4, loop=L)
    open_pad(M)
    H = hall()
    y = mixdown(M, dict(box=-21, pno=-21.5, pad=-31), dict(box=[(H, -9)], pno=[(H, -11), (chamber(), -14)], pad=[(H, -7)]))
    return y, dict(loop=True, lufs=-19, L=L)


# ======================================================================
#  snow : 64 BPM. 앞 4마디 + 도는 16마디
# ======================================================================
def snow():
    bt = 0.9375
    intro, L = 15.0, 60.0
    I = Mix(intro, 12)                 # 들머리
    M = Mix(L, 12, loop=True)          # 도는 부분
    rub = lambda x: x + 0.045 * np.sin(TAU * x / 8 - 0.6) + 0.02 * np.sin(TAU * x / 4)
    c = Clock(bt, 0.5, 0.011, seed="snow", rub=rub)

    def body():
        pn = []
        mel = ["0 A5 .66 3|3 F#5 .52 .5|3.5 E5 .46 .6", "0 B4 .6 2|2 E5 .58 1.2|3 D5 .42 .5|3.5 E5 .46 .5",
               "0 A5 .68 2.6|2.5 B5 .5 .5|3 A5 .55 1", "0 F#5 .58 1.5|1.5 E5 .5 1.5|3 D5 .44 .5|3.5 E5 .48 .5",
               "0 A5 .7 3|3 F#5 .56 .5|3.5 E5 .5 .6", "0 B4 .62 1.5|1.5 D5 .44 .5|2 E5 .55 1|3 F#5 .5 1",
               "0 E5 .56 1.6|1.5 D5 .44 .5|2 B4 .5 1.5|3.5 D5 .4 .5", "0 E5 .56 2.8|3 F#5 .46 .5|3.5 G5 .5 .5",
               "0 B5 .72 2.6|2.5 A5 .54 .5|3 F#5 .52 1", "0 E5 .6 2|2 A5 .6 1.5|3.5 B5 .54 .5",
               "0 C#6 .78 2|2 B5 .62 1|3 A5 .6 1", "0 F#5 .64 2.6|3 D5 .48 .5|3.5 E5 .52 .5",
               "0 A5 .7 3|3 F#5 .56 .5|3.5 E5 .5 .6", "0 Bb4 .6 2|2 E5 .54 2",
               "0 F#5 .56 2|2 E5 .46 1.8", "0 D5 .48 2|2 C#5 .42 1|3 D5 .42 .5|3.5 E5 .46 .5"]
        for i, s in enumerate(mel):
            pn += shift(P(s), i)
        lh = ["0 D2 .48 4|.5 A2 .32 3.5|1 E3 .34 3|1.5 F#3 .34 2.5|2 A3 .32 2", "0 G2 .46 4|.5 D3 .32 3.5|1 F#3 .32 3|1.5 B3 .34 2.5",
              "0 B1 .46 4|.5 F#2 .32 3.5|1 D3 .33 3|1.5 A3 .34 2.5|2.5 D4 .26 1.5", "0 A1 .46 4|.5 E2 .32 3.5|1 B2 .3 3|1.5 D3 .32 1|2.5 C#3 .34 1.5",
              "0 F#2 .48 4|.5 A2 .32 3.5|1 D3 .33 3|1.5 E3 .34 2.5|2 A3 .32 2", "0 G2 .47 4|.5 D3 .32 3.5|1 A3 .32 3|1.5 B3 .34 2.5",
              "0 E2 .47 4|.5 B2 .32 3.5|1 G3 .33 3|1.5 B3 .34 2.5|2.5 D4 .26 1.5", "0 A1 .47 4|.5 E2 .32 3.5|1 G3 .3 3|1.5 D4 .34 1|2.5 C#4 .32 1.5",
              "0 G2 .52 4|.5 D3 .38 3.5|1 F#3 .38 3|1.5 B3 .4 2.5|2 D4 .36 2|3 B3 .3 1", "0 G2 .5 4|.5 E3 .38 3.5|1 A3 .38 3|1.5 C#4 .4 2.5|2.5 E4 .32 1.5",
              "0 F#2 .54 4|.5 C#3 .4 3.5|1 E3 .4 3|1.5 A3 .42 2.5|2 C#4 .38 2|3 A3 .32 1", "0 B1 .52 4|.5 F#2 .38 3.5|1 A2 .36 3|1.5 D3 .4 2.5|2.5 F#3 .32 1.5",
              "0 E2 .5 4|.5 B2 .36 3.5|1 D3 .34 3|1.5 G3 .36 2.5|2.5 B3 .28 1.5", "0 G2 .48 4|.5 D3 .32 3.5|1 Bb3 .34 3|1.5 E4 .32 2.5",
              "0 A1 .44 4|.5 A2 .3 3.5|1 D3 .3 3|1.5 A3 .3 2.5", "0 A1 .42 4|.5 E2 .28 3.5|1 G3 .28 1|2 C#3 .3 2|2.5 G3 .26 1.5"]
        arc = [0.80, 0.80, 0.84, 0.74, 0.90, 0.92, 0.90, 0.78, 1.0, 1.05, 1.15, 1.02, 0.92, 0.82, 0.76, 0.70]
        for i, s in enumerate(lh):
            q = shift(P(s), i)
            if i in (3, 7, 15):  # 악구 끝에서는 왼손도 숨을 쉰다
                q = [e for e in q if e[0] - i * 4 != 1]
            pn += [(b, n, v * arc[i], d) for b, n, v, d in q]
        pn = [(b, n, v * (0.86 if midi(n) >= 70 and b < 28 else 1.0) if b >= 0 else v, d) for b, n, v, d in pn]
        add_piano(M, c, pn)

    o = 0
    # 들머리: 아무것도 없는 곳에서 주제만 혼자
    pi = shift(P("3 D5 .42 .5|3.5 E5 .44 .5"), 0) + shift(P("0 D2 .4 4|0 A5 .6 3|1 A2 .24 3|3 F#5 .46 .5|3.5 E5 .42 .6"), 1)
    pi += shift(P("0 G2 .38 4|0 B4 .54 2|1 D3 .24 3|2 E5 .5 2.5"), 2) + shift(P("0 A1 .36 4|1 E3 .24 3|1.5 B3 .24 2.5"), 3)
    add_piano(I, c, pi)
    body()
    # 뮤직박스의 반짝임 (먼 눈송이)
    gl = {0: "1 A6 .3|2.5 E7 .22", 1: "2 E6 .2", 2: "1 B6 .3|3 F#6 .26|3.5 E7 .24", 3: "1 A6 .26|2 D7 .2",
          4: "2 E6 .34|2.5 A6 .3", 5: "1 F#6 .32|3 B6 .3|3.33 E7 .26", 6: "1 D7 .26", 7: "1 E6 .36|2 A6 .3|3.5 E7 .24", 8: "1 F#6 .3|2.5 E7 .24", 9: "1 B6 .34|3.5 D7 .24",
          10: "2.5 F#6 .3|3 B6 .3", 11: "1 D6 .4|1.5 E6 .4|2 A6 .48", 12: "1 D7 .34|2 B6 .3|3.33 F#7 .26", 13: "1 E7 .34|3 A6 .3", 14: "1 E7 .38|1.5 C#7 .32|2.5 A6 .3", 15: "1 F#6 .36|2 B6 .34|2.5 D7 .28",
          16: "1.5 E6 .3|2 G6 .28", 17: "1 D7 .26|3 Bb6 .26", 18: "1 A6 .3|2.5 F#6 .24", 19: "1 E7 .24|2 B6 .2"}
    for bar, s in gl.items():
        for b, n, v, d in P(s):
            r = rng_for("gl", bar, b)
            (I if bar < 4 else M).add("box", c((bar if bar < 4 else bar - 4) * 4 + b, 0.02), musicbox(n, c.v(v, 0.1)), 1, r.uniform(-0.8, 0.8))
    # 현의 밑그림
    ch = [("D3", "A3", "E4", "F#4"), ("G2", "B3", "D4", "F#4"), ("B2", "A3", "D4", "F#4"), ("A2", "A3", "D4", "E4"), ("F#2", "A3", "D4", "F#4"), ("G2", "A3", "B3", "F#4"),
          ("E3", "G3", "B3", "F#4"), ("A2", "G3", "D4", "E4"), ("G2", "B3", "D4", "F#4"), ("G2", "A3", "C#4", "E4"), ("F#2", "A3", "C#4", "E4"), ("B2", "A3", "D4", "F#4"),
          ("E3", "G3", "D4", "G4"), ("G2", "Bb3", "D4", "E4"), ("A2", "A3", "D4", "F#4"), ("A2", "G3", "D4", "E4")]
    dy = [0.22, 0.24, 0.27, 0.25, 0.30, 0.34, 0.34, 0.38, 0.54, 0.64, 0.78, 0.66, 0.50, 0.38, 0.28, 0.22]
    seq = []
    for bar, ns_ in enumerate(ch):
        if bar in (3, 7, 15):  # 4-3 계류
            seq += [(bar * 4, 2, ns_, dy[bar]), (bar * 4 + 2, 2, tuple("C#4" if n == "D4" else n for n in ns_), dy[bar])]
        else:
            seq.append((bar * 4, 4, ns_, dy[bar]))
    pad_voices(M, c, seq, ["cello", "viola", "viola", "violin"], players=7, attack=1.0, release=1.5, pre=0.4, loop=L)
    I0 = [(0, 4, ("D3", "A3", "A3"), .16), (4, 4, ("D3", "A3", "E4"), .24), (8, 4, ("G2", "B3", "D4"), .28), (12, 5, ("A2", "A3", "E4"), .30)]
    pad_voices(I, c, I0, ["cello", "viola", "viola"], players=6, attack=2.0, release=1.5, pre=0.0, bright=lambda v: 0.7)

    # 높은 바이올린이 노래를 이어받는다 (뒤 8마디)
    hi = [(o + 32, "B5", 2.5, .5), (o + 34.5, "A5", 1.5, .45), (o + 36, "E5", 2, .5), (o + 38, "A5", 2, .55), (o + 40, "C#6", 2, .78), (o + 42, "B5", 1, .7), (o + 43, "A5", 1, .64), (o + 44, "F#5", 4, .58),
          (o + 48, "A5", 3, .46), (o + 51, "F#5", 1, .4), (o + 52, "Bb4", 2, .4), (o + 54, "E5", 2.5, .34)]
    for i, (b, n, d, v) in enumerate(hi):
        M.add("hi", c(b, 0) - 0.14, strings(n, d * bt + 0.12, v, "violin", 8, 0.38, 0.9, 1.0, vib=1.5, pos=-0.15, seed=i + 90))
    for (b, d, ns_) in [(o + 40, 4, ["E5", "A5"]), (o + 44, 4, ["D5"]), (o + 48, 4, ["B4", "D5"])]:
        for n in ns_:
            M.add("hi", c(b, 0) - 0.2, strings(n, d * bt, 0.36, "violin", 5, 0.8, 1.2, 0.8, seed=int(b)), 0.6)
    # 아주 높고 얇은 떨림: 눈 내리는 공기
    for b, L_, n, v in [(0, 6, "A5", .3), (7, 6, "E6", .26)]:
        I.add("air", c(b, 0), strings(n, L_ * bt, v, "violin", 6, 3.0, 3.0, 0.55, vib=0.3, trem=0.45, trem_rate=8.5, width=1.0, seed=int(b) + 720, air=2.0))
    for b, L_, n, v in [(5, 6, "A5", .26), (18, 7, "E6", .24), (33, 6, "D6", .3), (41, 6, "E6", .3), (53, 6, "D6", .24)]:
        M.add("air", c(b, 0), strings(n, L_ * bt, v, "violin", 6, 3.0, 3.0, 0.55, vib=0.3, trem=0.45, trem_rate=8.5, width=1.0, seed=int(b) + 700, air=2.0))
    # 먼지가 따라 흥얼거린다
    hum = [(-1, "D5", 0.5), (-0.5, "E5", 0.5), (0, "A5", 2.8), (3, "F#5", 0.5), (3.5, "E5", 0.5), (4, "B4", 1.9), (6, "E5", 1.8)]
    for st, v in ((o + 16, 0.5), (o + 48, 0.42)):
        ln = [((b + 1) * bt + 0.05, ("Bb4" if st == o + 48 and n == "B4" else n), d * bt) for b, n, d in hum]
        M.add("hum", c(st - 1, 0) - 0.05, robot_hum(ln, 9.6 * bt, v, seed=st), 1, 0.12)
    sympath(M, "pno", -20)
    sympath(I, "pno", -20)
    open_pad(M)
    open_pad(I)
    H = hall()
    tg = dict(pno=-21, box=-31, pad=-25.5, hi=-25.5, air=-37, hum=-31.5)
    sd = dict(pno=[(H, -10), (chamber(), -15)], box=[(H, -5)], pad=[(H, -6)], hi=[(H, -5)], air=[(H, -4)], hum=[(H, -7)])
    lv = {}
    y = mixdown(M, tg, sd, keep=lv)
    keep = dict(STEMS)
    x = mixdown(I, tg, sd, levels=lv)
    STEMS.clear()
    STEMS.update(keep)
    # 들머리의 마지막 박자에서 도는 부분의 끝자락으로 갈아탄다. 이어지는 여린내기(레-미)는 고리의 것이라 이음매가 없다
    n0 = ns(intro)
    x = x[:, :n0]
    w = env_pts(n0, [(0, 0), (intro - 1.75 * bt, 0), (intro - 1.08 * bt, 1), (intro, 1)])
    head = x * np.cos(w * np.pi / 2) + y[:, -n0:] * np.sin(w * np.pi / 2)
    return np.concatenate([head, y], 1), dict(loop=True, lufs=-18, L=L, intro=intro)


# ======================================================================
#  morning : 76 BPM. 드디어 '레'에 도착한다
# ======================================================================
def morning():
    bt = 60 / 76

    def rub(x):  # 끝으로 갈수록 느려진다
        y = x + 0.03 * np.sin(TAU * x / 8)
        k = 40
        if x > k:
            u = min(x, k + 4) - k
            y += 0.055 * u * u
            if x > k + 4:
                y += (x - k - 4) * 0.16
        return y

    c = Clock(bt, 0.5, 0.009, origin=bt + 0.06, seed="morning", rub=rub)
    M = Mix(45.5, 2)
    pn = shift(P("-1 D5 .5 .5|-.5 E5 .52 .5"), 0)
    mel = ["0 A5 .7 3|3 F#5 .56 .5|3.5 E5 .5 .6", "0 B4 .64 2|2 E5 .6 1|3 D5 .46 .5|3.5 E5 .5 .5", "0 A5 .72 2.5|2.5 B5 .54 .5|3 A5 .58 1", "0 F#5 .62 1.5|1.5 E5 .54 1.4|3 D5 .5 .5|3.5 E5 .54 .5"]
    lh = ["0 D2 .5 4|.5 A2 .36 3|1 F#3 .38 3|1.5 E4 .36 2|2 A3 .36 2", "0 G2 .5 2|.5 D3 .36 1.5|1 B3 .36 1|2 C#3 .46 2|2.5 A3 .34 1.5|3 E4 .34 1",
          "0 B1 .5 4|.5 F#2 .36 3|1 D3 .38 3|1.5 A3 .36 2|2 D4 .36 2", "0 G2 .5 2|.5 D3 .36 1.5|1 B3 .36 1|2 A1 .5 2|2.5 D3 .36 .5|3 C#3 .38 1",
          "0 F#2 .52 4|.5 A2 .38 3|1 D3 .38 3|1.5 F#3 .38 2|2 A3 .38 1|3 D4 .34 1", "0 G2 .54 2|.5 D3 .4 1.5|1 B3 .4 1|2 G2 .5 2|2.5 E3 .4 1.5|3 C#4 .4 1",
          "0 F#2 .56 2|.5 C#3 .42 1.5|1 A3 .42 1|2 B1 .56 2|2.5 F#2 .42 1.5|3 D3 .42 1", "0 E2 .56 2|.5 B2 .42 1.5|1 G3 .42 1|2 A1 .58 2|2.5 E2 .42 1.5|3 G3 .44 1",
          "0 F#2 .62 4|.5 A2 .46 3|1 D3 .46 3|1.5 F#3 .46 2|2 A3 .46 1|3 D4 .42 1", "0 G2 .62 4|.5 D3 .46 3|1 G3 .44 3|1.5 B3 .44 2|2 E3 .46 2|3 D4 .4 1",
          "0 A1 .58 4|.5 E2 .4 3|1 A2 .38 3|1.5 D3 .4 .8|2.5 C#3 .4 1.5|3 G3 .36 1"]
    for i, s in enumerate(mel):
        pn += shift(P(s), i)
    for i, s in enumerate(lh):
        pn += shift(P(s), i)
    # 마지막 진술은 피아노와 현이 함께
    pn += shift(P("3 D5 .6 .5|3.5 E5 .64 .5"), 7) + shift(P("0 A5 .82 3|0 A4 .5 3|3 F#5 .68 .5|3.5 E5 .62 .6"), 8)
    pn += shift(P("0 B4 .72 2|2 E5 .72 2"), 9) + shift(P("0 E5 .6 3.4"), 10)
    pn += shift(P("0 D5 .52 6|0 D2 .5 7|0 A2 .3 7|.06 F#3 .3 7|.14 A3 .3 7|.22 D4 .3 7"), 11)
    pn += shift(P("7 D2 .4 5|7 D3 .3 5|7.05 A3 .26 5|7.1 F#4 .26 5|7.15 D5 .3 5"), 11)
    add_piano(M, c, pn)
    sympath(M, "pno", -20)
    # 먼지의 흥얼거림: 처음과 마지막 '레'
    s = lambda b: c(b, 0) - c(-1, 0) + 0.05
    M.add("hum", c(-1, 0) - 0.05, robot_hum([(s(b), n, (c(b + d, 0) - c(b, 0)) * 0.97) for b, n, d in [(-1, "D5", .5), (-.5, "E5", .5), (0, "A5", 2.9), (3, "F#5", .5), (3.5, "E5", .5), (4, "B4", 2), (6, "E5", .95)]], 7.6 * bt, 0.55, seed=1), 1, 0.1)
    s2 = lambda b: c(b, 0) - c(31, 0) + 0.05
    M.add("hum", c(31, 0) - 0.05, robot_hum([(s2(b), n, (c(b + d, 0) - c(b, 0)) * 0.98) for b, n, d in [(31, "D5", .5), (31.5, "E5", .5), (32, "A5", 2.95), (35, "F#5", .5), (35.5, "E5", .5), (36, "B4", 2), (38, "E5", 5.9), (44, "D5", 3.6)]], c(49, 0) - c(31, 0), 0.6, seed=2), 1, 0.1)
    # 현
    ch = [(0, 4, ("D3", "A3", "E4", "F#4"), .28), (4, 2, ("G2", "B3", "D4", "F#4"), .3), (6, 2, ("C#3", "A3", "C#4", "E4"), .32), (8, 4, ("B2", "A3", "D4", "F#4"), .36), (12, 2, ("G2", "B3", "D4", "F#4"), .4), (14, 1, ("A2", "A3", "D4", "E4"), .42), (15, 1, ("A2", "A3", "C#4", "E4"), .44),
          (16, 4, ("F#2", "A3", "D4", "F#4"), .5), (20, 2, ("G2", "B3", "D4", "G4"), .55), (22, 2, ("G2", "C#4", "E4", "A4"), .58), (24, 2, ("F#2", "C#4", "E4", "A4"), .6), (26, 2, ("B2", "D4", "F#4", "A4"), .62), (28, 2, ("E3", "B3", "D4", "G4"), .66), (30, 2, ("A2", "C#4", "E4", "G4"), .72),
          (32, 4, ("F#2", "A3", "D4", "F#4"), .82), (36, 2, ("G2", "B3", "D4", "G4"), .8), (38, 2, ("E3", "B3", "D4", "G4"), .7), (40, 2.4, ("A2", "A3", "D4", "G4"), .6), (42.4, 1.6, ("A2", "A3", "C#4", "G4"), .56), (44, 6.5, ("D3", "A3", "D4", "F#4"), .46)]
    fine = lambda t: float(np.interp(t, [c(b, 0) + 0.4 for b, _, _, _ in ch] + [c(46, 0), c(51, 0)], [v for _, _, _, v in ch] + [0.5, 0.18]))
    pad_voices(M, c, ch, ["cello", "viola", "viola", "violin"], players=7, dyn=fine, attack=0.75, release=1.2, pre=0.3, bright=lambda v: 0.95 + 0.3 * v, last=2.6)
    lowc = [(b, d, ("%s" % {"D3": "D2", "E3": "E2", "F#2": "F#1", "G2": "G1", "A2": "A1", "B2": "B1", "C#3": "C#2"}[n[0]],), v * 0.9) for b, d, n, v in ch if b >= 16]
    pad_voices(M, c, lowc, ["bass"], players=4, dyn=lambda t: fine(t) * 0.9, attack=0.6, release=0.9, pre=0.25, gains=[0.8], last=2.6)
    v1 = [(15, "D5", .5, .5), (15.5, "E5", .5, .52), (16, "A5", 3, .66), (19, "F#5", .5, .56), (19.5, "E5", .5, .54), (20, "B5", 2, .72), (22, "A5", 1, .66), (23, "E5", 1, .6), (24, "A5", 1.5, .7), (25.5, "E5", .5, .58), (26, "F#5", 1.5, .66), (27.5, "D5", .5, .56),
          (28, "G5", 1, .7), (29, "F#5", 1, .68), (30, "E5", 1, .72), (31, "D5", .5, .7), (31.5, "E5", .5, .76), (32, "A5", 3, .92), (35, "F#5", .5, .78), (35.5, "E5", .5, .74), (36, "B4", 2, .8), (38, "E5", 5.95, .74), (44, "D5", 5, .44)]
    for i, (b, n, d, v) in enumerate(v1):
        L = c(b + d, 0) - c(b, 0)
        sw = None if d < 5 else ([(0, 0.95), (L * 0.45, 0.8), (L, 0.7)] if b == 38 else [(0, 0.8), (1.0, 1.0), (L, 0.3)])
        M.add("hi", c(b, 0) - 0.09, strings(n, L + 0.07, v, "violin", 9, 0.2 if d < 1 else 0.32, 0.55 if b < 44 else 2.6, 1.05, vib=1.5, pos=-0.2, swell=sw, seed=i + 40))
        if b >= 31 and b < 44:
            M.add("hi", c(b, 0) - 0.09, strings(up(n, 12), L + 0.07, v * 0.6, "violin", 6, 0.3, 0.6, 0.7, vib=1.5, pos=0.2, seed=i + 140), 0.5)
    # 호른의 안쪽 노래
    for b, n, d, v in [(20, "D4", 2, .42), (22, "E4", 2, .42), (24, "C#4", 2, .44), (26, "D4", 2, .44), (28, "G3", 2, .48), (30, "A3", 2, .54), (32, "D4", 4, .6), (36, "D4", 2, .56), (38, "B3", 2, .5), (40, "D4", 2.4, .46), (42.4, "C#4", 1.6, .42), (44, "D4", 5, .4)]:
        L = c(b + d, 0) - c(b, 0)
        M.add("horn", c(b, 0) - 0.05, brass(n, L, v, 2, 0.22, 0.7, dark=1.5, pos=0.35, swell=None if b < 44 else [(0, 1), (L, 0.3)], seed=int(b)))
    # 집에서 듣던 피치카토와 첼레스타가 돌아온다
    bass = [(0, "D2"), (4, "G2"), (6, "C#2"), (8, "B1"), (12, "G2"), (14, "A1"), (16, "F#2"), (18, "A2"), (20, "G2"), (22, "G2"), (23, "E2"), (24, "F#2"), (26, "B1"), (28, "E2"), (30, "A1"), (31, "C#2"), (32, "F#2"), (34, "A2"), (36, "G2"), (38, "E2"), (40, "A1"), (42.4, "A1"), (44, "D2")]
    for i, (b, n) in enumerate(bass):
        if b >= 8:
            M.add("bass", c(b), upright(n, c.v(0.5 + 0.2 * (b >= 16) + 0.08 * (b >= 32)), 1.5 * bt, seed=i))
    arp = {16: "A3 D4 F#4 D4", 18: "A3 D4 F#4 A4", 20: "B3 D4 G4 D4", 22: "C#4 E4 A4 E4", 24: "C#4 E4 A4 E4", 26: "B3 D4 F#4 D4", 28: "B3 E4 G4 E4", 30: "C#4 E4 G4 E4", 32: "A3 D4 F#4 D4", 34: "A3 D4 F#4 A4", 36: "B3 D4 G4 D4", 38: "B3 E4 G4 E4"}
    for b, s in arp.items():
        for k, n in enumerate(s.split()):
            M.add("pizz", c(b + k * 0.5), pizz(n, c.v(0.42 if k else 0.5, 0.08), "viola", 3, seed=b + k), 1, 0.3)
    cel = [(6.5, "E6", .3), (7, "A6", .34), (10.5, "D6", .3), (11, "F#6", .34), (13.5, "B5", .3), (17.5, "D6", .34), (18, "E6", .36), (18.5, "A6", .44), (21, "F#6", .36), (21.5, "E6", .34), (22.5, "C#6", .36), (25, "E6", .36), (27, "F#6", .36), (29.5, "B5", .34), (30.5, "G6", .4),
           (33, "D6", .4), (33.5, "E6", .42), (34, "A6", .52), (37, "G6", .42), (37.5, "D6", .38), (39, "B5", .34), (39.5, "G6", .36)]
    # 맺음: 첼레스타가 주제를 끝까지 부른다. ...미 - 레
    cel += [(45, "D6", .42), (45.5, "E6", .42), (46, "A6", .56), (47.5, "F#6", .42), (48, "E6", .38), (48.5, "B5", .44), (49.5, "E6", .4), (51, "D6", .5)]
    for b, n, v in cel:
        M.add("cel", c(b), celesta(n, c.v(v)), 1, 0.3)
        if b >= 45:
            M.add("cel", c(b), musicbox(n, c.v(v * 0.8)), 1, -0.1)
    for b in range(16, 40):
        if b % 2:
            M.add("brush", c(b), brush_tap(c.v(0.46), seed=b % 5), 1, 0.1)
        M.add("brush", c(b) - 0.04, brush_swirl(0.6, c.v(0.3), seed=b, up=b % 2 == 0), 1, -0.2)
    M.add("perc", c(32, 0) - 1.55, cymbal_swell(1.55, 0.5, True))
    M.add("perc", c(32, 0), timpani("D2", 0.5, 2.6))
    M.add("perc", c(36, 0), timpani("G2", 0.36, 2.0))
    M.add("perc", c(40, 0), timpani("A2", 0.3, 2.0))
    M.add("perc", c(44, 0), timpani("D2", 0.32, 2.6))
    M.add("perc", c(44, 0), triangle(0.3, 2.0), 1, 0.4)
    open_pad(M, mid=-2.5, air=2.0)
    H, C2 = hall(), chamber()
    y = mixdown(M, dict(pno=-20.5, hum=-27, pad=-24, hi=-23, horn=-29, bass=-26, pizz=-29, cel=-26.5, brush=-37, perc=-27),
                dict(pno=[(H, -12), (C2, -14)], hum=[(H, -8)], pad=[(H, -8)], hi=[(H, -7)], horn=[(H, -6)], bass=[(C2, -18)], pizz=[(C2, -9)], cel=[(H, -8)], brush=[(C2, -9)], perc=[(H, -9)]))
    y = y[:, : ns(46.0)]
    return fade(y, 0.01, 1.6), dict(loop=False, lufs=-18)


# ======================================================================
#  memory : 오래된 기억. 유리와 테이프
# ======================================================================
def memory():
    M = Mix(13.6, 2)
    t0 = [0.55, 1.35, 2.15, 4.35, 5.1, 5.9, 8.0]
    vel = [0.55, 0.55, 0.85, 0.6, 0.55, 0.75, 0.7]
    ends = [1.5, 1.6, 3.6, 1.6, 1.7, 3.4, 5.2]
    for t, n, v, d in zip(t0, MOTIF, vel, ends):
        M.add("gl", t, glassy(n, v, d, 0.09, seed=1))
        M.add("mb", t + 0.012, musicbox(up(n, 12), v * 0.6), 1, 0.3)
        # 앞에서 거꾸로 빨려 드는 소리
        w = celesta(up(n, 12), v * 0.5, 0.75)[::-1] * np.linspace(0, 1, ns(0.75)) ** 2
        if t > 0.8:
            M.add("rev", t - 0.75, fade(w, 0.05, 0.004), 1, -0.35)
    for t, d, ns_, v in [(0.0, 4.2, ("D4", "A4", "E5"), .3), (4.0, 3.9, ("G3", "D4", "F#4", "B4"), .32), (7.7, 4.6, ("E4", "G#4", "B4", "F#5"), .3)]:
        for j, n in enumerate(ns_):
            M.add("pad", t, strings(n, d, v, "violin", 6, 1.4, 1.8, 0.6, vib=0.5, width=1.0, seed=int(t) + j, air=3))
            M.add("pad", t + 0.1 * j, glassy(n, 0.25, d + 1, 0.8, seed=5), 0.6)
    for t, n, v in [(3.1, "E7", .3), (3.5, "A6", .26), (6.7, "F#7", .28), (7.1, "D7", .24), (9.2, "B6", .3), (9.7, "E7", .26), (10.5, "G#6", .22), (11.3, "B6", .16)]:
        M.add("mb", t, musicbox(n, v), 1, 0.7 * np.sin(t * 5))
    G = glass()
    y = mixdown(M, dict(gl=-20.5, mb=-23.5, rev=-29, pad=-32), dict(gl=[(G, -9)], mb=[(G, -6)], rev=[(G, -8)], pad=[(G, -7)]))
    y = y[:, : ns(15.5)]
    # 늘어진 테이프: 음정의 출렁임, 좁아진 대역, 잠깐씩 꺼지는 소리, 먼지 낀 잡음
    r = rng_for("tape")
    N = y.shape[-1]
    t = np.arange(N) / SR
    d = 0.012 + 0.0011 * np.sin(TAU * 0.55 * t) + 0.00022 * np.sin(TAU * 5.3 * t + 1) + 0.0007 * slow_noise(N, 0.9, r)
    src = np.clip(np.arange(N) - d * SR, 0, N - 1)
    y = np.stack([np.interp(src, np.arange(N), lp(ch, 7000, 2)) for ch in y])
    y = hp(lp(y, 4300, 2), 150, 1)
    g = np.ones(N)
    for a, L, dep in [(3.72, 0.10, 0.75), (3.93, 0.05, 0.6), (7.45, 0.16, 0.8), (10.15, 0.08, 0.7), (10.42, 0.22, 0.85), (11.9, 0.3, 0.8)]:
        g *= 1 - dep * np.exp(-(((t - a) / (L / 2)) ** 4))
    y *= g
    y = np.tanh(y * 2.2 / np.abs(y).max()) / 2.2 * np.abs(y).max()
    cr = np.zeros(N)
    for i in r.integers(0, N, 90):
        cr[i] = r.normal(0, 1) * r.random() ** 2
    cr = bp(cr, 700, 4000, 1) * 1.2
    hiss = bp(noise(N, r), 800, 5000, 1) * 0.0035 * (1 + 0.3 * slow_noise(N, 2, r))
    y += (cr * 0.12 + hiss * 0.6) * np.abs(y).max() * env_pts(N, [(0, 0), (0.5, 1), (11, 1), (13.8, 0)])
    return fade(y[:, : ns(14.3)], 0.02, 2.0), dict(loop=False, lufs=-20)


# ======================================================================
#  threshold : 2cm 문턱을 넘는 영웅의 7초. 5.0초에 착지
# ======================================================================
HIT = 5.0


def threshold():
    M = Mix(7.0, 3)
    line = [(0.35, "D4", 0.42), (0.75, "E4", 0.42), (1.15, "A4", 1.2), (2.4, "F#4", 0.36), (2.75, "E4", 0.36), (3.1, "B4", 0.78), (3.88, "E5", 0.68)]
    for i, (t, n, d) in enumerate(line):
        v = 0.42 + 0.085 * i
        M.add("horn", t, brass(n, d, v, 4, 0.07, 0.25, dark=0.95, pos=-0.2, seed=i))
        M.add("horn", t, brass(up(n, -12), d, v * 0.8, 3, 0.07, 0.25, dark=1.1, pos=0.25, seed=i + 20))
        M.add("vln", t - 0.05, strings(up(n, 12), d + 0.04, min(1, v + 0.1), "violin", 10, 0.12, 0.35, 1.3, vib=1.6, seed=i))
        M.add("vln", t - 0.05, strings(n, d + 0.04, min(1, v), "violin", 8, 0.12, 0.35, 1.2, vib=1.4, seed=i + 30), 0.7)
    chords = [(0.0, 1.2, ("D3", "A3", "D4"), .32), (1.12, 1.32, ("D3", "A3", "D4", "F#4"), .5), (2.38, 0.76, ("B2", "B3", "D4", "F#4"), .6), (3.08, 0.8, ("G2", "B3", "D4", "G4"), .75), (3.86, 0.68, ("A2", "A3", "D4", "E4"), .95)]
    for i, (t, d, ns_, v) in enumerate(chords):
        for j, n in enumerate(ns_):
            M.add("str", t, strings(n, d, v, ["cello", "viola", "viola", "violin"][j], 7, 0.25 if i else 0.9, 0.3, 1.1, trem=0.5 if i > 1 else 0, trem_rate=13, seed=i * 7 + j))
            if j:
                M.add("choir", t, choir(up(n, 12), d, v, 5, 0.22 if i else 0.8, 0.3, seed=i * 3 + j))
        M.add("str", t, strings(up(ns_[0], -12) if midi(ns_[0]) > 45 else ns_[0], d, v, "bass", 5, 0.25 if i else 0.8, 0.3, 1.0, seed=i))
    # 팀파니 굴리기 → 정적 → 착지
    r = rng_for("roll")
    t = 1.6
    while t < 4.5:
        u = (t - 1.6) / 2.9
        M.add("drum", t + r.normal(0, 0.004), timpani("A2" if t > 3.86 else "D2" if t < 3.08 else "G2", 0.12 + 0.5 * u ** 1.6, 1.0, seed=int(t * 50)))
        t += 0.078
    M.add("cym", 2.3, cymbal_swell(2.25, 0.75, True))
    for tt in (1.15, 3.1):
        M.add("drum", tt, big_drum(0.5 + 0.12 * (tt > 2), 1.4))
    M.add("ting", 4.62, triangle(0.5, 1.0), 1, 0.35)
    M.add("ting", 4.62, celesta("E6", 0.5, 0.5), 0.6, -0.1)
    air = bp(noise(ns(0.5), rng_for("air")), 300, 2200, 1) * np.sin(np.pi * np.linspace(0, 1, ns(0.5)) ** 1.6) ** 2 * 0.25
    M.add("ting", 4.5, air, 0.5, 0)
    # 착지
    for i, (n, v) in enumerate([("D2", 1), ("A2", .95), ("D3", 1), ("F#3", .9), ("A3", .95), ("D4", 1), ("F#4", .9), ("A4", 1)]):
        M.add("hit", HIT, brass(n, 0.34, v * 0.95, 3, 0.012, 0.35, dark=0.8, pos=(i / 7 - 0.5), seed=i + 60))
    for i, n in enumerate(["D3", "A3", "F#4", "A4", "D5", "A5"]):
        M.add("hit", HIT, spicc(n, 1.0, "cello" if i < 2 else "violin", 6, 0.26, seed=i), 1.3)
    M.add("hit", HIT, big_drum(1.0, 1.8), 1.7)
    M.add("hit", HIT, timpani("D2", 1.0, 2.4), 1.5)
    M.add("hit", HIT, cymbal_swell(2.2, 0.8, False), 1.5)
    # 그러고는 아무 일도 없었다는 듯
    M.add("plink", 6.12, pizz("A4", 0.5, "violin", 1), 1, 0.2)
    M.add("plink", 6.3, pizz("D5", 0.42, "violin", 1), 1, 0.2)
    H, C2 = hall(), chamber()
    y = mixdown(M, dict(horn=-22, vln=-24, str=-25.5, choir=-25, drum=-26, cym=-32, ting=-30, hit=-12.5, plink=-28),
                dict(horn=[(H, -8)], vln=[(H, -7)], str=[(H, -8)], choir=[(H, -5)], drum=[(H, -9)], cym=[(H, -10)], ting=[(H, -4)], hit=[(C2, -8), (H, -12)], plink=[(C2, -9)]))
    # 공중에 뜬 0.4초 동안 잔향까지 숨을 참는다
    n = y.shape[-1]
    y *= env_pts(n, [(0, 0.42), (1.1, 0.5), (2.4, 0.62), (3.1, 0.8), (3.9, 1.0), (4.52, 1.12), (4.7, 0.3), (4.985, 0.16), (4.997, 1), (99, 1)])
    return fade(y[:, : ns(7.2)], 0.02, 0.6), dict(loop=False, lufs=-16)


# ======================================================================
#  disaster : 고양이가 남긴 것을 밟고 달렸다
# ======================================================================
def disaster():
    M = Mix(9.8, 2)
    dim = ["D3", "G#3", "B3", "F4", "G#4", "D5"]
    for i, n in enumerate(dim):
        k = "cello" if i < 2 else "viola" if i < 4 else "violin"
        M.add("stab", 0.03, spicc(n, 1.0, k, 6, 0.16, seed=i), 1.2)
        M.add("trem", 0.1, strings(n, 3.7, 0.55, k, 6, 0.05, 0.7, 0.95, trem=0.8, trem_rate=13, vib=0.4, seed=i, swell=[(0, 1), (0.35, 0.45), (2.6, 0.62), (3.6, 0.85)]))
    M.add("stab", 0.03, timpani("D2", 1.0, 2.0), 1.2)
    M.add("stab", 0.03, piano("D2", 0.95, 1.5, True), 0.8)
    M.add("stab", 0.03, piano("G#2", 0.95, 1.5, True), 0.6)
    M.add("stab", 0.03, cymbal_swell(1.4, 0.7, False), 1.2)
    # 흐느끼는 독주 바이올린: 주제의 단조판
    sob = [(0, "D5"), (0.34, "E5"), (0.68, "A5"), (2.0, "F5"), (2.3, "E5"), (2.62, "Bb4"), (3.35, "E5"), (4.0, "Eb5")]
    v = solo_violin(sob + [(4.25, "A4")], 4.7, 0.9, 42, seed=3)
    e = env_pts(len(v), [(0, 0), (0.06, 0.8), (0.3, 0.7), (0.34, 0.55), (0.42, 0.85), (0.68, 0.7), (0.85, 1.0), (1.7, 0.95), (1.96, 0.4), (2.04, 0.85), (2.28, 0.6), (2.6, 0.6), (2.75, 1.0), (3.28, 0.6), (3.45, 1.0), (4.0, 0.9), (4.45, 0.5), (4.65, 0)], 0.03)
    M.add("solo", 0.62, v * e, 1, -0.15)
    # 코맹맹이 트롬본이 거울 음형으로 미끄러진다
    T = 5.05
    ln = [(0, "F3"), (0.42, "E3"), (0.84, "B2"), (1.62, "Bb2"), (2.02, "A2")]
    wah = [(0, 0), (0.12, 1), (0.36, 0.1), (0.42, 0), (0.54, 1), (0.78, 0.1), (0.84, 0), (1.0, 1), (1.3, 0.25), (1.56, 0.1), (1.66, 0.1), (1.8, 0.95), (2.0, 0.2), (2.16, 1), (2.45, 0.15), (2.7, 0.9), (3.0, 0)]
    w = wah_bone(ln, 3.1, wah, 0.9)
    k = len(w)
    amp = env_pts(k, [(0, 0), (0.05, 1), (0.36, 0.7), (0.4, 0.1), (0.46, 1), (0.78, 0.7), (0.82, 0.1), (0.9, 1), (1.5, 0.75), (1.6, 0.12), (1.68, 0.9), (1.98, 0.7), (2.1, 1), (2.8, 0.6), (3.05, 0)], 0.02)
    M.add("bone", T, w * amp, 1, 0.15)
    for b, n in [(0, "D3"), (0, "A3"), (0.84, "G#3"), (0.84, "D4"), (1.62, "G3"), (2.02, "C#4"), (2.02, "G3")]:
        M.add("pz", T + b, pizz(n, 0.5, "cello", 3, seed=int(b * 10)))
    # 데굴데굴
    run = ["A5", "F5", "E5", "C#5", "Bb4", "G4", "E4", "C#4", "Bb3", "G3", "E3"]
    t = 8.0
    for i, n in enumerate(run):
        M.add("pz", t, pizz(n, 0.62 - 0.012 * i, "violin" if midi(n) > 58 else "cello", 2, seed=i), 1, 0.6 - 0.12 * i)
        M.add("pz", t, marimba(n, 0.4, seed=i), 0.5, 0.6 - 0.12 * i)
        t += 0.062 + 0.004 * i
    M.add("end", t + 0.1, upright("D2", 0.9, 0.5), 1.3)
    M.add("end", t + 0.1, pizz("D3", 0.8, "cello", 3))
    M.add("end", t + 0.1, soft_kick(0.9), 0.8)
    M.add("ding", t + 0.62, celesta("E6", 0.5), 1, 0.3)
    R, C2 = room(), chamber()
    y = mixdown(M, dict(stab=-18, trem=-25, solo=-20, bone=-19.5, pz=-23, end=-20, ding=-27),
                dict(stab=[(C2, -7)], trem=[(C2, -8)], solo=[(C2, -7), (hall(), -14)], bone=[(R, -10), (C2, -14)], pz=[(R, -8)], end=[(R, -9)], ding=[(C2, -6)]))
    return fade(y[:, : ns(10.6)], 0.002, 0.8), dict(loop=False, lufs=-17)


CUES = dict(title=title, house=house, house_tense=house_tense, memory=memory, threshold=threshold, snow=snow, morning=morning, disaster=disaster)
