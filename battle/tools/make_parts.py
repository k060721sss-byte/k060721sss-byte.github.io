# 파츠 그림 정리: img/파츠/<유닛>/*.png → img/parts/ (배경 제거·여백 자르기·크기 맞춤·팀색 버전)
#
#  넣는 법
#    img/파츠/기사/몸통.png   (필수) 팔 없는 몸, 오른쪽 보는 옆모습
#    img/파츠/기사/무기.png   (필수) 무기 하나만
#    img/파츠/기사/방패.png   (선택) 그 밖의 파츠는 이름 아무거나 — 조립 위치는 art.js에서 정함
#  흰 배경이든 투명 배경이든 됨. 다 넣었으면:  python tools/make_parts.py
#
#  결과
#    img/parts/<type>_<part>.png, <type>_body_red.png, <type>_body_blue.png, <type>_body_dark.png(적)
#    img/parts/parts.js  (게임이 어떤 파츠가 있는지 아는 목록 — 손으로 고치지 말 것)
import sys, json, glob, os
import cv2, numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'img', '파츠')
OUT = os.path.join(ROOT, 'img', 'parts')
MAX_SIDE = 220          # 정리된 그림의 긴 변 최대 픽셀 (몸통은 높이 기준)
TEAM_HUE = {'red': 3, 'blue': 219}

UNIT_IDS = {'검사': 'swordsman', '궁수': 'archer', '기사': 'knight', '힐러': 'healer', '방패병': 'shield', '거북이': 'turtle', '고릴라': 'gorilla'}
PART_IDS = {'몸통': 'body', '무기': 'weapon', '방패': 'shield', '모자': 'hat', '망토': 'cape'}

# 팀전에서 빨강/파랑으로 바꿀 몸 색 범위 (색상 lo~hi도, 채도 최소, 밝기 최소).
# 적지 않으면 몸통에서 가장 많이 쓰인 색을 자동으로 찾음
BODY_HUE = {
    # 2026-12-04 사람 4종도 새 그림체(무기 든 한 장 그림) — 색 바꾸지 않음, 팀색은 게임에서 덧칠
    'knight': (0, 0, 2, 2),
    'shield': (0, 0, 2, 2),
    'healer': (0, 0, 2, 2),
    'archer': (0, 0, 2, 2),
    'turtle': (0, 0, 2, 2),             # 사실풍 그림이라 팀색 바꾸지 않음 (발밑 고리로 구분)
    'gorilla': (0, 0, 2, 2),            # 〃
}
HOLE_BODIES = {'knight', 'shield', 'healer', 'archer'}  # 무기까지 든 한 장 그림: 활 시위 안쪽 같은 갇힌 흰 배경도 지움
# 팔 따로 움직이기: 몸통 그림에서 팔 부분을 잘라 <id>_arm.png 로 (몸통과 같은 크기, 게임에서 어깨를 축으로 회전)
#  poly : 팔 영역 다각형 (몸통 결과 그림의 너비·높이에 대한 0~1 비율)
#  keep_above : 이 높이(비율)보다 위쪽 팔(어깨)은 몸통에도 남겨 둠 — 팔을 들어도 어깨에 구멍이 안 보이게
ARM_CUT = {
    'gorilla': {'poly': [(150, 114), (165, 100), (205, 93), (240, 100), (240, 220), (186, 220), (186, 202), (176, 168), (162, 128), (156, 122)],
                'base': (240, 220), 'keep_above': 128},
}
DARK_GRAY = 0.36   # 적(스테이지 모드) 몸 색: 진회색 #555 근처 밝기


def hsv(a):
    return cv2.cvtColor(a, cv2.COLOR_RGB2HSV_FULL).astype(float)  # H 0-255


def hue_mask(a, lo, hi, smin, vmin):
    h = hsv(a); H = h[..., 0] / 255 * 360; S = h[..., 1] / 255; V = h[..., 2] / 255
    return (H >= lo) & (H <= hi) & (S >= smin) & (V >= vmin)


def recolor(a, mask, hue_deg, sat_min=0.55):
    h = hsv(a)
    h[..., 0] = np.where(mask, hue_deg / 360 * 255, h[..., 0])
    h[..., 1] = np.where(mask, np.maximum(h[..., 1], sat_min * 255), h[..., 1])
    return cv2.cvtColor(h.clip(0, 255).astype(np.uint8), cv2.COLOR_HSV2RGB_FULL)


def load_part(path, clear_holes):
    im = Image.open(path)
    rgba = np.asarray(im.convert('RGBA'))
    a = rgba[..., :3].copy()
    alpha = rgba[..., 3]
    if alpha.min() < 250:                       # 이미 투명 배경
        return a, alpha > 128
    ai = a.astype(int); mx = ai.max(2); mn = ai.min(2)
    light = ((mx - mn < 30) & (mn > 110)).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(light, connectivity=4)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border))
    if clear_holes:
        # 테두리 안에 갇힌 흰 배경(활과 시위 사이 등)도 지움: 거의 순백이고 평평한 덩어리만
        for i in range(1, n):
            if i in border or st[i][4] < 200: continue
            px = mn[lab == i]
            if px.mean() > 238 and px.std() < 6: bg |= lab == i
    k = max(3, round(min(a.shape[:2]) / 300)) | 1       # 흰 테두리 번짐 제거 (그림 크기에 비례)
    fg = cv2.erode((~bg).astype(np.uint8), np.ones((k, k), np.uint8)).astype(bool)
    # 잡티 제거: 가장 큰 덩어리의 0.5% 미만인 조각은 버림
    n, lab, st, _ = cv2.connectedComponentsWithStats(fg.astype(np.uint8), connectivity=8)
    if n > 1:
        big = st[1:, 4].max()
        keep = [i for i in range(1, n) if st[i][4] >= big * 0.005]
        fg = np.isin(lab, keep)
    return a, fg


def bbox(m):
    ys, xs = np.nonzero(m)
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def save(a, m, box, scale, path):
    x0, y0, x1, y1 = box
    rgba = np.dstack([a, m * 255]).astype(np.uint8)[y0:y1, x0:x1]
    im = Image.fromarray(rgba, 'RGBA')
    w, h = max(1, round((x1 - x0) * scale)), max(1, round((y1 - y0) * scale))
    im.resize((w, h), Image.LANCZOS).save(path)
    return w, h


def auto_hue(a, m):
    h = hsv(a)[m]; H = h[:, 0] / 255 * 360; S = h[:, 1] / 255; V = h[:, 2] / 255
    ok = (S > 0.12) & (V > 0.25)
    if ok.sum() < 50: return None
    hist, _ = np.histogram(H[ok], bins=36, range=(0, 360))
    c = (hist.argmax() + 0.5) * 10
    return (c - 25, c + 25, 0.12, 0.25)


def to_dark(a, mask):
    # 몸 색 → 진회색 (명암은 유지)
    h = hsv(a)
    if mask.any():
        med = np.median(h[..., 2][mask]) or 1
        h[..., 2] = np.where(mask, np.clip(h[..., 2] / med * DARK_GRAY * 255, 0, 255), h[..., 2])
        h[..., 1] = np.where(mask, h[..., 1] * 0.08, h[..., 1])
    return cv2.cvtColor(h.clip(0, 255).astype(np.uint8), cv2.COLOR_HSV2RGB_FULL)


def cut_arm(uid, cfg, parts):
    from PIL import ImageDraw, ImageChops
    path = os.path.join(OUT, f'{uid}_body.png')
    im = Image.open(path).convert('RGBA')
    bw, bh = cfg['base']; sx, sy = im.width / bw, im.height / bh
    m = Image.new('L', im.size, 0)
    ImageDraw.Draw(m).polygon([(x * sx, y * sy) for x, y in cfg['poly']], fill=255)
    below = Image.new('L', im.size, 0)
    ImageDraw.Draw(below).rectangle([0, cfg['keep_above'] * sy, im.width, im.height], fill=255)
    arm = Image.new('RGBA', im.size, (0, 0, 0, 0)); arm.paste(im, (0, 0), m)
    body = Image.new('RGBA', im.size, (0, 0, 0, 0))
    body.paste(im, (0, 0), ImageChops.invert(ImageChops.multiply(m, below)))
    body.save(path); arm.save(os.path.join(OUT, f'{uid}_arm.png'))
    parts['arm'] = [im.width, im.height]
    print(f'  {uid}: 팔 따로 자름 ({uid}_arm.png)')


def main():
    os.makedirs(OUT, exist_ok=True)
    found = {}
    for udir in sorted(glob.glob(os.path.join(SRC, '*'))):
        if not os.path.isdir(udir): continue
        uname = os.path.basename(udir)
        uid = UNIT_IDS.get(uname, uname)
        files = sorted(glob.glob(os.path.join(udir, '*.png')))
        names = {os.path.splitext(os.path.basename(f))[0]: f for f in files}
        if '몸통' not in names:
            print(f'[건너뜀] {uname}: 몸통.png 없음'); continue
        parts = {}
        for pname, f in names.items():
            pid = PART_IDS.get(pname, pname)
            is_body = pid == 'body'
            a, m = load_part(f, clear_holes=not is_body or uid in HOLE_BODIES)
            box = bbox(m)
            bw, bh = box[2] - box[0], box[3] - box[1]
            scale = min(1, MAX_SIDE / (bh if is_body else max(bw, bh)))
            w, h = save(a, m, box, scale, os.path.join(OUT, f'{uid}_{pid}.png'))
            parts[pid] = [w, h]
            if is_body:
                rng = BODY_HUE.get(uid) or auto_hue(a, m)
                if rng:
                    lo, hi = rng[0] % 360, rng[1] % 360
                    if lo <= hi: hm = hue_mask(a, lo, hi, rng[2], rng[3])
                    else: hm = hue_mask(a, lo, 360, rng[2], rng[3]) | hue_mask(a, 0, hi, rng[2], rng[3])
                    hm &= m
                else:
                    hm = np.zeros(m.shape, bool)
                for t, hue in TEAM_HUE.items():
                    save(recolor(a, hm, hue), m, box, scale, os.path.join(OUT, f'{uid}_body_{t}.png'))
                save(to_dark(a, hm), m, box, scale, os.path.join(OUT, f'{uid}_body_dark.png'))
                print(f'  {uname} 몸통: 팀색 바꿀 색 범위 {tuple(round(x) if i < 2 else x for i, x in enumerate(rng)) if rng else "없음"}')
        if uid in ARM_CUT and 'body' in parts:
            cut_arm(uid, ARM_CUT[uid], parts)
        if 'weapon' not in parts: print(f'  [주의] {uname}: 무기.png 없음 — 몸통만 그림')
        found[uid] = parts
        print(f'[완료] {uname} ({uid}): {", ".join(f"{k} {v[0]}x{v[1]}" for k, v in parts.items())}')

    with open(os.path.join(OUT, 'parts.js'), 'w', encoding='utf-8') as fp:
        fp.write('// tools/make_parts.py 가 만든 파일 — 손으로 고치지 말 것\n')
        fp.write('// 유닛별로 정리된 파츠 그림과 크기(px)\n')
        fp.write('const PART_FILES = {\n')
        for uid, parts in found.items():
            fp.write(f'  {json.dumps(uid)}: {json.dumps(parts, ensure_ascii=False)},\n')
        fp.write('};\n')
    print(f'\n{len(found)}개 유닛 정리 완료 → img/parts/')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
