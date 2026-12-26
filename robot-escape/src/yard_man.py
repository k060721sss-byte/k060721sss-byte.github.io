# 눈사람 겉면. 줄인 모델은 각져 보여서, 울퉁불퉁한 정도만 표로 뽑아 게임이 촘촘한 공에 입힌다 → assets/yard.json 의 man
import json, base64, os
from math import sin, cos, pi
from mathutils import noise, Vector
W, H = 72, 44; f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'yard.json'); j = json.load(open(f)); out = []
for sd in (1, 2):
    b = bytearray()
    for y in range(H + 1):
        for x in range(W + 1):
            u, v = x / W, y / H; p = Vector((-cos(u*2*pi)*sin(v*pi), cos(v*pi), sin(u*2*pi)*sin(v*pi))); d = Vector((p.x, -p.z, p.y))   # three → 블렌더 축
            k = .05*noise.noise(d*2+Vector((sd, 0, 0)))+.012*noise.noise(d*9); b.append(max(0, min(255, round((k/.14+.5)*255))))
    out.append(base64.b64encode(bytes(b)).decode())
j['man'] = dict(w=W, h=H, d=out); json.dump(j, open(f, 'w'), separators=(',', ':')); print(len(open(f).read()))
