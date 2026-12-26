"""로봇청소기 탈출 - 모든 소리를 만들어 robot-escape/audio/ 에 mp3 와 index.json 으로 저장한다.

쓰는 법:  python audio.py            전부
          python audio.py house ui   이름을 골라서 (index.json 의 나머지는 그대로 둔다)
          python audio.py --loops    고리 지점만 다시 계산
필요한 것: numpy, scipy, ffmpeg(libmp3lame). 인터넷 샘플 없음.

고리(loop) 소리는 앞뒤에 여분을 붙여 두었다. [loopStart, loopEnd) 밖의 여분도 같은 고리의 연장이라
브라우저가 mp3 앞의 인코더 지연(약 25~50ms)을 잘라 내든 아니든 이음매가 생기지 않는다.
"""
import sys, time, tempfile
from audio_dsp import *

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "audio")
PRE = 0.2   # 고리 앞 여분(초)
POST = 0.25  # 고리 뒤 여분(초)

# 음악: (표본율, 평균 kbps, 추천 gain)
MUSIC_ENC = dict(title=(32000, 72, 0.8), house=(32000, 88, 0.75), house_tense=(32000, 60, 0.75), memory=(32000, 64, 0.9), threshold=(32000, 88, 0.95),
                 snow=(32000, 74, 0.9), morning=(32000, 84, 0.95), disaster=(32000, 80, 0.85))


def lay_out(y, meta):
    """(파일에 담을 소리, loopStart, loopEnd)"""
    if not meta.get("loop"):
        return y, None, None
    if "intro" in meta:  # 들머리 + 고리
        a = ns(meta["intro"])
        return y, meta["intro"], meta["intro"] + meta["L"]
    n = y.shape[-1]
    return np.concatenate([y[:, -ns(PRE):], y, y[:, : ns(POST)]], 1), PRE, PRE + n / SR


def build_music(name):
    import audio_music as am
    y, meta = am.CUES[name]()
    if "intro" in meta:
        a, post = ns(meta["intro"]), ns(3.0)
        y = np.concatenate([y, y[:, a : a + post]], 1)
        y = master(y, meta["lufs"], False, drive=0.35)[:, : a + ns(meta["L"]) + ns(POST)]
    else:
        # house 와 house_tense 는 겹쳐 틀므로 봉우리를 더 낮게 잡는다
        y = master(y, meta["lufs"], bool(meta.get("loop")), drive=0.35, ceil=-3.5 if name.startswith("house") else -1.5)
    return lay_out(y, meta)


def save(name, x, ls, le, sr, kbps, mono, gain, index):
    path = os.path.join(OUT, name + ".mp3")
    write_mp3(x, path, sr, kbps, mono, tmp=tempfile.gettempdir())
    d = read_mp3(path)
    e = dict(file=name + ".mp3", dur=round(d.shape[-1] / SR, 3), loop=ls is not None, loopStart=round(ls, 5) if ls is not None else 0,
             loopEnd=round(le, 5) if le is not None else round(d.shape[-1] / SR, 3), gain=gain)
    index[name] = e
    print("%-12s %6.2fs %4d kbps %7.1f KB  peak %5.1f dB  LUFS %5.1f" % (name, e["dur"], os.path.getsize(path) * 8 / e["dur"] / 1000, os.path.getsize(path) / 1024, 20 * np.log10(np.abs(d).max() + 1e-9), lufs(d if not mono else d)), flush=True)
    return d


SYNC = {"house": ("house", "house_tense"), "house_tense": ("house", "house_tense")}  # 고리 지점이 똑같아야 하는 짝


def tune_loop(group, base, index):
    """mp3 압축 잡음 때문에 생기는 아주 작은 어긋남까지 줄이도록 고리 지점을 함께 옮긴다 (길이는 그대로).
    1/300초 격자라 44.1k 와 48k 어느 쪽에서도 정확히 표본 위에 놓인다.
    첫 박보다 앞쪽으로만 옮기므로 loopStart 에서 재생을 시작해도 첫 음의 머리가 잘리지 않는다"""
    group = [g for g in group if g in index and os.path.exists(os.path.join(OUT, g + ".mp3"))]
    ls, le = base
    R = 48000
    xs = [read_mp3(os.path.join(OUT, g + ".mp3"), R) for g in group]
    best = None
    a, L = int(round(ls * R)), int(round((le - ls) * R))
    for k in range(-36, -1):
        i = a + k * 160
        cost = 0
        for x in xs:
            if i < 3600 or i + L + 2880 > x.shape[-1]:
                cost = 9e9
                break
            e = x[:, i - 4 : i + 5] - x[:, i + L - 4 : i + L + 5]
            rms = np.sqrt((x[:, i - 2400 : i + 2400] ** 2).mean()) + 1e-6
            cost += (np.abs(e).mean() + 6 * np.abs(np.diff(e, axis=-1)).mean()) / rms
        if best is None or cost < best[0]:
            best = (cost, i)
    for g in group:
        index[g]["loopStart"] = round(best[1] / R, 6)
        index[g]["loopEnd"] = round((best[1] + L) / R, 6)
    print("   loop %s  %.6f .. %.6f  cost %.4f" % ("+".join(group), best[1] / R, (best[1] + L) / R, best[0]), flush=True)


def retune(index):
    """이미 만들어 둔 mp3 의 고리 지점만 다시 고른다"""
    import audio_music as am, audio_sfx as sx
    for n in [k for k, v in index.items() if v["loop"] and k != "house_tense"]:
        if n == "snow":
            b = (15.0, 75.0)
        else:
            L = {"title": 24.0, "house": am.HOUSE_L}.get(n) or sx.SFX[n][1]
            b = (PRE, PRE + L)
        tune_loop(SYNC.get(n, (n,)), b, index)


def main(names):
    import audio_sfx as sx
    os.makedirs(OUT, exist_ok=True)
    ip = os.path.join(OUT, "index.json")
    index = json.load(open(ip)) if os.path.exists(ip) else {}
    allnames = list(MUSIC_ENC) + list(sx.SFX)
    if names == ["--loops"]:
        retune(index)
        names = []
        allnames_todo = []
    else:
        allnames_todo = names or allnames
    for n in allnames_todo:
        if n in MUSIC_ENC:
            sr, kb, g = MUSIC_ENC[n]
            x, ls, le = build_music(n)
            save(n, x, ls, le, sr, kb, False, g, index)
        else:
            x, ls, le, sr, kb, g = sx.build(n, PRE, POST)
            save(n, x, ls, le, sr, kb, True, g, index)
        if ls is not None:
            tune_loop(SYNC.get(n, (n,)), (ls, le), index)
    index = {k: index[k] for k in allnames if k in index}
    with open(ip, "w") as f:
        f.write("{\n" + ",\n".join(' %s: %s' % (json.dumps(k), json.dumps(v)) for k, v in index.items()) + "\n}\n")
    tot = sum(os.path.getsize(os.path.join(OUT, v["file"])) for v in index.values())
    print("total %.3f MB (%d files)" % (tot / 1e6, len(index)))


if __name__ == "__main__":
    main(sys.argv[1:])
