# 집 전체 만들기: 아이방 → 거실·주방 → 복도 → 현관.  bl/v/bin/python house.py
# 결과: scratchpad/house.blend(굽기용), assets/level.json(충돌·구역), assets/props.glb(움직이는 물건)
import sys, os, json, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bl import *
import bl
D = S+'/decal/'; R = random.Random(11); s = reset()
sin, cos, pi = math.sin, math.cos, math.pi
LV = {'solids': [], 'circles': [], 'under': [], 'rugs': [], 'walls': []}
def col(x0, x1, y0, y1, z0=0, z1=2, wall=False, tag=None):
    LV['solids'].append(dict(x0=round(x0, 3), x1=round(x1, 3), z0=round(-y1, 3), z1=round(-y0, 3), y0=z0, y1=z1, **({'wall': 1} if wall else {}), **({'tag': tag} if tag else {})))
def ccol(x, y, r, z0=0, z1=2, tag=None): LV['circles'].append(dict(x=x, z=-y, r=r, y0=z0, y1=z1, **({'tag': tag} if tag else {})))
def under(x0, x1, y0, y1, h): LV['under'].append(dict(x0=x0, x1=x1, z0=-y1, z1=-y0, h=h))

# ───────── 재질
floor = mat('floor', '#d9b48a', diff='laminate_floor_02', nor='laminate_floor_02', rgh='laminate_floor_02', uv=1.9, size=1024, nstr=.8)
wallK = mat('wall_kid', '#cfe0d6', .85, nor='white_plaster_02', uv=1.6, nstr=.25)
wallL = mat('wall', '#e9ded0', .85, nor='white_plaster_02', uv=1.6, nstr=.25)
wallH = mat('wall_hall', '#e3d3bd', .85, nor='white_plaster_02', uv=1.6, nstr=.25)
ceil = mat('ceil', '#efe9e0', .9)
trim = mat('trim', '#f2ece2', .45)
oak = mat('oak', '#c89a66', .45, diff='oak_veneer_01', nor='oak_veneer_01', uv=.9)
mocha = mat('mocha', '#7d5a44', .5, diff='mocha_oak_veneer', nor='mocha_oak_veneer', uv=.9, tint=True)
walnut = mat('walnut', '#8a5c3e', .42, diff='wood_floor', nor='oak_veneer_01', uv=1.2)
boucle = mat('boucle', '#e7dccb', .95, nor='curly_teddy_natural', uv=.45, nstr=1.4, sheen=.4)
knitR = mat('knit_red', '#b8452f', .95, nor='knitted_fleece', uv=.3, nstr=1.3)
knitN = mat('knit_navy', '#2f4a66', .95, nor='poly_wool_herringbone', uv=.3, nstr=1.2)
knitC = mat('knit_cream', '#efe2cb', .95, nor='knitted_fleece', uv=.3, nstr=1.3)
must = mat('mustard', '#d99a2b', .9, nor='ribbed_corduroy', uv=.3)
linen = mat('linen', '#d8cdbd', .9, nor='rough_linen', uv=.5, nstr=1.2)
terryB = mat('terry_blue', '#7fa3bf', .95, nor='terry_cloth', uv=.25, nstr=1.4)
terryP = mat('terry_pink', '#e3a39a', .95, nor='terry_cloth', uv=.25, nstr=1.4)
terryW = mat('terry_white', '#f1ece2', .95, nor='terry_cloth', uv=.25, nstr=1.4)
blackG = mat('black_gloss', '#0b0c10', .12); black = mat('black', '#1a1a1d', .5); metal = mat('metal', '#b9bcc0', .32, 1); brass = mat('brass', '#d2a24c', .3, 1)
steel = mat('steel', '#c9ccd0', .38, .85); white = mat('white', '#f4f1ea', .35); cream = mat('cream', '#efe3cd', .5)
marble = mat('marble', '#e8e0d2', .25, diff='marble_01', nor='marble_01', uv=1.4)
counter = mat('counter', '#efeae1', .2)
kgreen = mat('kitchen_green', '#5f7a68', .5); red = mat('red', '#c4412c', .45); orange = mat('orange', '#e8883a', .55); yellow = mat('yellow', '#ecb535', .5)
green = mat('green', '#4c8a55', .6); leaf = mat('leaf', '#3f7a4c', .55); blue = mat('blue', '#3b76ab', .5); purple = mat('purple', '#8461ab', .5); terracotta = mat('terracotta', '#b9694a', .8); soil = mat('soil', '#3a2a20', .95)
glass = mat('glass', '#cfe2ee', .08, alpha=.16); ribbed = mat('ribbed_glass', '#dfeaf0', .3, alpha=.42)
rug = mat('rug', '#ffffff', .95, img=D+'rug.png', nor='curly_teddy_natural', uv=1); rugK = mat('rug_kid', '#e9c46f', .95, nor='curly_teddy_natural', uv=.4, nstr=1.6)
tentM = mat('tent', '#f4e7d2', .9, img=D+'tent.png', nor='rough_linen', uv=.6); blan = mat('blanket', '#31507e', .92, img=D+'blanket.png', nor='rough_linen', uv=.62)
warm = mat('glow_warm', '#ffd9a0', .6, emit='#ffc27a', estr=5); moonM = mat('glow_moon', '#fff3d0', .7, emit='#ffe6b0', estr=3.2); cool = mat('glow_cool', '#dce9ff', .6, emit='#cfe0ff', estr=2.5); ledG = mat('glow_green', '#7dffb0', .5, emit='#6dffa8', estr=3); strip = mat('glow_strip', '#ffe2b8', .6, emit='#ffd9a8', estr=3)
growthM = mat('growth', '#ffffff', .7, img=D+'growth.png'); famM = mat('family', '#ffffff', .85, img=D+'family.png'); notM = mat('notice', '#ffffff', .85, img=D+'notice.png')
ph = [mat(f'photo{i}', '#ffffff', .4, img=D+f'photo{i}.png') for i in (1, 2, 3)]
skin = mat('skin', '#f2c6a4', .6); hair = mat('hair', '#2e2119', .6)
K, L, C, H = 'kid', 'living', 'kitchen', 'hall'   # 라이트맵 묶음
ZH = 2.36

# ───────── 바닥·벽
def floor_slab(x0, x1, y0, y1, g, m=floor, z=0, w=1.5): 
    n = max(1, int((x1-x0)/.6)); k = max(1, int((y1-y0)/.6))
    return grid(n, k, lambda u, v: (x0+(x1-x0)*u, y0+(y1-y0)*v, z), m, g, w, name='floor', smooth=0)
floor_slab(-.05, 3.88, -.05, 3.65, K); floor_slab(3.88, 9.66, -.05, 4.9, L); floor_slab(3.88, 9.66, 4.9, 8.05, C); floor_slab(9.66, 13.2, 5.15, 6.55, H, w=1.7)
def wall(x0, x1, y0, y1, m, g, holes=(), z1=ZH, w=.55, solid=True, z0=0):
    """축에 나란한 벽. holes: (a0,a1,z0,z1) 긴 방향 기준"""
    alongx = (x1-x0) > (y1-y0); a0, a1 = (x0, x1) if alongx else (y0, y1); cuts = sorted(holes)
    def seg(p, q, za, zb, base):
        if q-p < .001 or zb-za < .001: return
        (box(p, q, y0, y1, za, zb, m, g, 0, w=w, name='wall') if alongx else box(x0, x1, p, q, za, zb, m, g, 0, w=w, name='wall'))
        if solid and za < .3: col(*((p, q, y0, y1) if alongx else (x0, x1, p, q)), za, zb, wall=True)
        if base and za < .01:  # 걸레받이
            t = .012
            (box(p, q, y0-t, y1+t, 0, .07, trim, g, .004, 1, w=.8, name='base') if alongx else box(x0-t, x1+t, p, q, 0, .07, trim, g, .004, 1, w=.8, name='base'))
    p = a0
    for h0, h1, hz0, hz1 in cuts:
        seg(p, h0, z0, z1, True); seg(h0, h1, z0, hz0, True); seg(h0, h1, hz1, z1, False); p = h1
    seg(p, a1, z0, z1, True)
def frame(x0, x1, y0, y1, z0, z1, t, m, g, axis):  # 문·창틀
    if axis == 'x':  # x 방향 벽에 난 구멍
        for a, b in ((x0, x0+t), (x1-t, x1)): box(a, b, y0, y1, z0, z1, m, g, .006)
        box(x0, x1, y0, y1, z1-t, z1, m, g, .006)
    else:
        for a, b in ((y0, y0+t), (y1-t, y1)): box(x0, x1, a, b, z0, z1, m, g, .006)
        box(x0, x1, y0, y1, z1-t, z1, m, g, .006)
# 아이방
wall(-.12, 0, -.12, 3.72, wallK, K); wall(0, 3.8, 3.6, 3.72, wallK, K); wall(0, 3.8, -.12, 0, wallK, K, holes=[(.9, 2.5, .95, 1.95)])
wall(3.8, 3.86, -.12, 3.72, wallK, K, holes=[(2.45, 3.25, 0, 2.05)]); wall(3.88, 3.94, -.12, 3.72, wallL, L, holes=[(2.45, 3.25, 0, 2.05)], solid=False)
frame(3.76, 3.98, 2.41, 3.29, 0, 2.09, .045, trim, K, 'y')
# 거실·주방
wall(3.86, 9.6, -.12, 0, wallL, L, holes=[(4.8, 8.9, .06, 2.12)]); wall(9.6, 9.72, -.12, 5.2, wallL, L); wall(3.82, 3.94, 3.72, 8.0, wallL, C)
wall(3.82, 9.72, 8.0, 8.12, wallL, C); wall(9.6, 9.72, 6.5, 8.0, wallL, C)
box(9.6, 9.72, 5.2, 6.5, 2.1, ZH, wallL, C, 0, w=.5)
# 복도·현관 (북쪽 벽에 화장실 문, 남쪽 벽에 안방 문은 장식)
wall(9.72, 13.3, 6.5, 6.62, wallH, H); wall(9.72, 13.3, 5.08, 5.2, wallH, H); wall(13.3, 15.3, 6.8, 6.92, wallH, H, z0=-.12); wall(13.3, 15.3, 4.78, 4.9, wallH, H, z0=-.12)
wall(13.2, 13.3, 6.5, 6.92, wallH, H, z0=-.12); wall(13.2, 13.3, 4.78, 5.2, wallH, H, z0=-.12); wall(15.3, 15.42, 4.78, 6.92, wallH, H, holes=[(5.35, 6.25, -.12, 2.0)], z0=-.12)
box(-.1, 9.72, -.1, 8.1, ZH, ZH+.05, ceil, L, 0, w=.16, name='ceil'); box(9.72, 15.42, 4.78, 6.92, ZH, ZH+.05, ceil, H, 0, w=.2, name='ceil')
# 현관 바닥: 윗단 마루, 아랫단 타일
box(13.2, 13.75, 4.9, 6.8, -.12, 0, floor, H, .006, 2, 1.6, 'upper'); box(13.72, 13.77, 4.9, 6.8, -.05, .001, oak, H, .006, 2, 1.4, 'nosing')
floor_slab(13.7, 15.45, 4.8, 6.9, H, marble, -.12, 1.8)

# ───────── 아이방 살림
def legs(xs, ys, h, r, m, g, z0=0, tag=None):
    for x in xs:
        for y in ys: cyl(x, y, z0, h, r*.75, m, g, 14, r2=r); ccol(x, y, r, 0, h, tag)
# 침대 + 자는 아이
box(.6, 2.62, .04, 1.02, .17, .3, oak, K, .02, 3); legs((.68, 2.54), (.1, .95), .18, .032, oak, K); box(.56, .64, .02, 1.04, .1, .82, oak, K, .03, 3); box(2.58, 2.64, .02, 1.04, .1, .48, oak, K, .025, 3)
cushion(1.61, .53, .29, 1.92, .94, .17, terryW, K, .02, .06, wr=.004); cushion(.86, .52, .45, .36, .62, .13, knitC, K, .05, seed=3); under(.6, 2.62, .04, 1.02, .17)
def bl_fn(u, v):
    x = 1.02+u*1.56; y = -.0+v*1.12; e = abs(v-.5)*2
    body = .17*math.exp(-((y-.5)/.2)**2)*(1-.25*u)*(1 if u < .93 else (1-u)/.07); z = .475+body
    z += .012*noise.noise(Vector((x*6, y*6, 1)))+.02*noise.noise(Vector((x*2.4, y*3, 4)))
    if e > .86: k = (e-.86)/.14; z -= .26*k; y += (.03 if v > .5 else 0)*k+.012*sin(x*22)*k
    return (x, max(y, .015), z)
grid(56, 44, bl_fn, blan, K, thick=.012, name='blanket')
ball(.88, .52, .645, .125, skin, K, 24, sx=.95, sy=1, sz=.9); ball(.86, .52, .672, .133, hair, K, 24, sx=1, sy=1.04, sz=.86)
for a in range(7): ball(.8+.06*cos(a), .42+.035*a, .75+.01*sin(a*3), .035, hair, K, 8)
# 책상
box(.14, 1.32, 3.0, 3.57, .56, .6, oak, K, .012, 3); legs((.2, 1.26), (3.06, 3.52), .57, .024, oak, K); box(.2, .62, 3.1, 3.56, .4, .55, white, K, .01); ball(.41, 3.08, .475, .014, brass, K, 10)
ball(.36, 3.3, .735, .13, moonM, K, 28); cyl(.36, 3.3, .6, .62, .07, oak, K); cyl(.95, 3.38, .6, .7, .04, red, K); [tube([(.95+.012*i, 3.38, .62), (.95+.03*i, 3.38+.01*i, .8)], .005, m, K, 6) for i, m in ((-1, yellow), (0, blue), (1, green))]
box(.62, .88, 3.12, 3.32, .6, .625, blue, K, .003); box(.64, .87, 3.13, 3.31, .625, .645, yellow, K, .003, rz=8); under(.14, 1.32, 3.0, 3.57, .56)
box(.55, .87, 2.6, 2.92, .3, .335, yellow, K, .015, 3); legs((.59, .83), (2.64, 2.88), .31, .018, oak, K); box(.55, .87, 2.58, 2.61, .42, .62, yellow, K, .012); [cyl(x, 2.595, .32, .6, .012, oak, K) for x in (.6, .82)]
# 책장
x0, x1 = 1.5, 2.72; col(x0, x1, 3.24, 3.6)
for z in (0, .02, .3, .58, .86): box(x0, x1, 3.25, 3.58, z, z+.022, oak, K, .004)
for x in (x0, x0+.61, x1-.022): box(x, x+.022, 3.25, 3.58, 0, .88, oak, K, .004)
box(x0, x1, 3.56, 3.59, 0, .88, white, K, .002)
bk = [red, blue, yellow, green, purple, cream, orange, knitN, terracotta, white]
for z in (.045, .325, .605):
    for sx in (x0+.03, x0+.64):
        x = sx; end = sx+R.uniform(.34, .54)
        while x < end: t = R.uniform(.014, .036); h = R.uniform(.15, .235); box(x, x+t, 3.29, 3.29+R.uniform(.16, .2), z, z+h, R.choice(bk), K, .003, 1, w=.6, name='bk', ry=R.choice((0, 0, 0, 4))); x += t+.0015
ball(2.0, 3.4, .13, .075, orange, K, 16); ball(2.62, 3.4, .39, .06, blue, K, 16); cushion(1.62, 3.4, .885, .16, .16, .2, knitR, K, .02, seed=5)
# 인디언 텐트 (안에 전구)
def tent_fn(u, v):
    a = math.radians(-215+u*290); r = .56*(1-v)+.05*v+.012*sin(a*4+v*3); k = 1-.03*sin(v*pi)*abs(sin(a*2)); return (3.12+r*k*cos(a), .68+r*k*sin(a), .01+1.32*v)
grid(40, 16, tent_fn, tentM, K, thick=.006, name='tent')
for a in (35, 125, 215, 305): t = math.radians(a); tube([(3.12+.6*cos(t), .68+.6*sin(t), 0), (3.12-.1*cos(t), .68-.1*sin(t), 1.55)], .014, oak, K, 8)
cushion(3.12, .66, .0, .74, .74, .1, must, K, .03, seed=8); cushion(3.3, .52, .1, .3, .3, .1, terryB, K, .05, rz=20, rx=24, seed=9); ccol(3.12, .68, .56)
for i in range(16): a = math.radians(-205+i*18); h = .5+.22*sin(i*1.1); r = .56*(1-h/1.33)+.06; ball(3.12+r*cos(a), .68+r*sin(a), h, .014, warm, K, 8, w=.2)
# 곰인형
def bear(x, y, z, k, rz, g):
    M = T(x, y, z, rz, s=k); b = mat('bear', '#a9764a', .95, nor='curly_teddy_natural', uv=.2, nstr=1.6)
    for p, r, sc, m in (((0, 0, .15), .15, (1, .85, 1.05), b), ((0, -.01, .38), .125, (1.05, .95, .95), b), ((-.1, 0, .49), .045, (1, .6, 1), b), ((.1, 0, .49), .045, (1, .6, 1), b), ((0, -.115, .355), .05, (1.1, .8, .85), cream), ((-.15, -.05, .2), .055, (1, 1, 1.7), b), ((.15, -.05, .2), .055, (1, 1, 1.7), b), ((-.09, -.16, .055), .06, (1, 1.6, .95), b), ((.09, -.16, .055), .06, (1, 1.6, .95), b), ((0, -.155, .37), .016, (1.3, .8, 1), black), ((-.05, -.115, .405), .012, (1, 1, 1), black), ((.05, -.115, .405), .012, (1, 1, 1), black)):
        ball(0, 0, 0, r, m, g, 20, M=M @ Matrix.Translation(p) @ Matrix.Diagonal((*sc, 1)))
bear(3.42, 3.36, 0, .8, 150-180, K); ccol(3.42, 3.36, .16)
lathe([(0, .0), (.74, .0), (.76, .006), (.755, .014), (.72, .017), (0, .017)], rugK, K, 1.85, 2.0, 0, 64, 1.3, 'rugk'); LV['rugs'].append(dict(x=1.85, z=-2.0, r=.76, h=.016))
decal((3.795, 3.5, 0), (0, -.2, 0), (0, 0, 1.3), growthM, K, 'growth', 2.5)  # 문 옆 키재기: 먼지 키 9.5cm
frame(.86, 2.54, -.12, .02, .91, 1.99, .04, trim, K, 'x'); box(.84, 2.56, -.05, .06, .9, .93, trim, K); box(1.68, 1.72, -.06, -.02, .95, 1.95, trim, K); box(.9, 2.5, -.06, -.02, 1.43, 1.46, trim, K)
def curtain(xa, xb, y, z0, z1, m, g, f=9, amp=.035, ax='x'):
    def fn(u, v):
        a = xa+(xb-xa)*u; o = amp*sin(u*f*2*pi)*(1-.35*v)+.01*sin(u*31+v*4); return (a, y+o, z0+(z1-z0)*v) if ax == 'x' else (y+o, a, z0+(z1-z0)*v)
    grid(int(f*10), 8, fn, m, g, .7, thick=.006, name='curtain')
curtain(.55, .92, .07, .72, 2.1, must, K, 5); curtain(2.48, 2.85, .07, .72, 2.1, must, K, 5); tube([(.5, .07, 2.12), (2.9, .07, 2.12)], .012, brass, K)
# 액자 대신 아이 그림
decal((.012, 1.73, 1.1), (0, .62, 0), (0, 0, .44), famM, K, 'family2', 1)
CR = {n: mat('crayon_'+n, '#ffffff', .9, img=D+f'crayon_{n}.png') for n in ('home', 'map', 'cat')}
decal((.004, 1.39, .3), (0, .72, 0), (0, 0, .512), CR['home'], 'free', 'cr'); decal((3.884, 3.72, .3), (0, .86, 0), (0, 0, .44), CR['cat'], 'free', 'cr'); decal((13.1, 5.204, .085), (-1.96, 0, 0), (0, 0, .49), CR['map'], 'free', 'cr')

# ───────── 거실
def sofa(x0, x1, y0, y1):
    box(x0, x1, y0, y1, .13, .24, walnut, L, .015, 3); legs((x0+.08, x1-.08), (y0+.1, y1-.1), .14, .026, walnut, L); n = 2; w = (y1-y0-.36)/n
    for i in range(n): cushion((x0+x1)/2+.1, y0+.18+w*(i+.5), .23, x1-x0-.24, w-.01, .2, boucle, L, .035, .075, seed=i+20, w=1.2); cushion(x0+.24, y0+.18+w*(i+.5), .4, .24, w-.03, .42, boucle, L, .02, .1, ry=-9, seed=i+30)
    for y in (y0+.09, y1-.09): cushion((x0+x1)/2, y, .2, x1-x0-.02, .19, .4, boucle, L, .012, .085, seed=int(y*10))
    cushion(x0+.1, (y0+y1)/2, .2, .2, y1-y0-.02, .6, boucle, L, .012, .085, seed=44)
    cushion(x0+.42, y0+.42, .45, .13, .42, .4, knitR, L, .05, ry=-20, rz=-12, seed=50); cushion(x0+.44, y1-.4, .45, .13, .4, .38, knitN, L, .05, ry=-22, rz=14, seed=51); under(x0, x1, y0, y1, .13)
sofa(3.98, 4.96, .25, 2.15)
def throw(u, v): x = 4.98-.02-.95*(1-v)*0; return (0, 0, 0)
RX0, RX1, RY0, RY1 = 5.1, 7.75, .3, 2.5
grid(26, 22, lambda u, v: (RX0+(RX1-RX0)*u, RY0+(RY1-RY0)*v, .014+.0025*noise.noise(Vector((u*9, v*8, 0)))), rug, L, 1.7, thick=.012, name='rug', uvs=True); LV['rugs'].append(dict(x0=RX0, x1=RX1, z0=-RY1, z1=-RY0, h=.014))
for i in range(74): 
    y = RY0+.02+(RY1-RY0-.04)*i/73
    for x, sg in ((RX0, -1), (RX1, 1)): tube([(x, y, .012), (x+sg*.03, y+R.uniform(-.006, .006), .008), (x+sg*.062, y+R.uniform(-.014, .014), .004)], .0035, knitC, L, 4, .15, cap=False)
# 커피 테이블 + 귤 그릇
TX, TY = 6.35, 1.4
lathe([(0, 0), (.5, 0), (.525, .012), (.53, .025), (.52, .038), (.5, .042), (0, .042)], oak, L, TX, TY, .335, 56, name='ctable')
for a in (45, 135, 225, 315): t = math.radians(a); tube([(TX+.42*cos(t), TY+.42*sin(t), 0), (TX+.33*cos(t), TY+.33*sin(t), .34)], lambda u: .015+.01*u, oak, L, 12); ccol(TX+.42*cos(t), TY+.42*sin(t), .022, 0, .34, 'ctable')
under(TX-.5, TX+.5, TY-.5, TY+.5, .33)
lathe([(0, .008), (.07, 0), (.08, .008), (.16, .07), (.165, .078), (.155, .078), (.075, .02), (0, .018)], cream, L, TX-.08, TY+.08, .377, 36)
lathe([(0, 0), (.035, 0), (.04, .008), (.042, .08), (.038, .082), (.036, .012), (0, .01)], blue, L, TX+.26, TY-.18, .377, 24); tube([(TX+.3, TY-.18, .44), (TX+.335, TY-.18, .435), (TX+.335, TY-.18, .4), (TX+.3, TY-.18, .395)], .006, blue, L, 8)
box(TX-.02, TX+.02, TY-.42, TY-.26, .377, .393, black, L, .006, rz=30); box(TX+.05, TX+.24, TY+.18, TY+.42, .377, .392, red, L, .003, rz=-20)
# TV장
box(9.14, 9.58, 1.65, 3.72, .06, .42, oak, L, .012, 3); box(9.2, 9.56, 1.75, 3.62, 0, .06, black, L, 0); col(9.14, 9.6, 1.65, 3.72)
for i in range(4): box(9.125, 9.145, 1.67+i*.512, 2.17+i*.512, .085, .4, walnut, L, .006); box(9.11, 9.127, 1.9+i*.512, 1.94+i*.512, .3, .312, brass, L, .003)
box(9.5, 9.55, 1.9, 3.46, .56, 1.45, blackG, L, .008); box(9.42, 9.55, 2.45, 2.9, .42, .435, black, L, .004); box(9.5, 9.54, 2.6, 2.76, .43, .6, black, L, .004)
box(9.3, 9.42, 1.98, 2.36, .42, .47, black, L, .01); cyl(9.35, 3.55, .42, .6, .045, terracotta, L); [tube([(9.35, 3.55, .58), (9.35+.05*cos(a), 3.55+.05*sin(a), .8), (9.35+.14*cos(a), 3.55+.14*sin(a), .86+.02*a)], .006, leaf, L, 5) for a in (0, 1.3, 2.6, 3.9, 5.2)]
ball(9.55, 1.9+.02, .575, .004, ledG, L, 6, w=.1)
# 통창 (벽 두께 안) + 레일 + 커튼
frame(4.76, 8.94, -.13, .03, .0, 2.16, .05, trim, L, 'x'); box(4.8, 8.9, -.12, .03, 0, .06, trim, L, .008)
for x in (6.14, 7.52): box(x-.03, x+.03, -.09, -.03, .06, 2.12, trim, L, .006)
box(4.8, 8.9, -.09, -.03, .06, .1, trim, L, .004); curtain(4.45, 5.0, .1, .02, 2.2, linen, L, 7, .045); curtain(8.72, 9.4, .1, .02, 2.2, linen, L, 8, .045); tube([(4.3, .1, 2.22), (9.5, .1, 2.22)], .015, brass, L)
# 화분
def plant(x, y, g, k=1.0):
    lathe([(0, 0), (.12*k, 0), (.13*k, .01), (.165*k, .28*k), (.175*k, .3*k), (.16*k, .3*k), (.15*k, .27*k), (0, .27*k)], terracotta, g, x, y, 0, 32); cyl(x, y, .26*k, .275*k, .15*k, soil, g)
    for i in range(11):
        a = i*2.4; h = (.55+.09*(i % 5))*k; r = (.14+.05*(i % 3))*k; e = Vector((x+r*cos(a), y+r*sin(a), .27*k+h)); tube([(x, y, .27*k), (x+r*.35*cos(a), y+r*.35*sin(a), .27*k+h*.6), e], .006, leaf, g, 5, .3)
        def lf(u, v, a=a, e=e): l = .3*k*u; w = .085*k*sin(pi*min(1, u*1.02))**.8*(v-.5)*2; return (e.x+l*cos(a)-w*sin(a), e.y+l*sin(a)+w*cos(a), e.z+.1*k*sin(u*2.4)-.13*k*u*u+abs(v-.5)*.03)
        grid(8, 4, lf, leaf, g, .5, thick=.003, name='leaf')
    ccol(x, y, .16*k)
plant(9.25, 4.35, L, 1.15)
# 고양이 방석, 화장실, 스크래처
lathe([(0, .02), (.24, .02), (.27, .035), (.31, .085), (.36, .1), (.4, .075), (.41, .035), (.385, 0), (0, 0)], knitN, L, 7.15, 3.5, 0, 48, name='catbed'); LV['circles'].append(dict(x=7.15, z=-3.5, r=.4, y0=0, y1=.1, tag='catbed')); cushion(7.15, 3.5, .02, .52, .52, .05, terryW, L, .012, seed=61)
lathe([(0, 0), (.22, 0), (.235, .01), (.26, .15), (.27, .165), (.25, .165), (.235, .03), (0, .03)], white, L, 4.42, 4.4, 0, 40); cyl(4.42, 4.4, .02, .1, .235, mat('litter', '#c9b89c', .98, nor='white_plaster_02', uv=.3, nstr=2), L, 32); ccol(4.42, 4.4, .27)
box(4.95, 5.2, 4.55, 4.8, 0, .04, oak, L, .01); cyl(5.075, 4.675, .04, .62, .045, knitC, L, 20); cyl(5.075, 4.675, .62, .66, .12, oak, L); ccol(5.075, 4.675, .13)
# 벽 액자들
for i, (y, z, w, h) in enumerate(((3.95, 1.2, .36, .45), (4.45, 1.32, .36, .45), (4.45, .78, .36, .45))): box(9.575, 9.605, y-w/2-.03, y+w/2+.03, z-.03, z+h+.03, (walnut, oak, walnut)[i], L, .008); decal((9.573, y+w/2, z), (0, -w, 0), (0, 0, h), ph[i], L, 'ph', 1)

# ───────── 주방
box(3.96, 8.12, 7.46, 8.0, 0, .1, black, C, 0); col(3.94, 8.16, 7.42, 8.0); box(3.95, 8.14, 7.42, 8.0, .88, .92, counter, C, .008, 3)
xs = [3.96, 4.56, 5.16, 5.96, 6.76, 7.36, 8.13]
for a, b in zip(xs, xs[1:]): box(a+.004, b-.004, 7.42, 7.99, .1, .875, kgreen, C, .008); box(a+.1, b-.1, 7.398, 7.408, .79, .802, brass, C, .004); [box(x-.005, x+.005, 7.4, 7.425, .79, .802, brass, C, 0, 1) for x in (a+.12, b-.12)]
for a, b in zip(xs, xs[1:]): box(a+.004, b-.004, 7.66, 8.0, 1.45, 2.2, cream, C, .008)
box(4.0, 8.1, 7.7, 7.74, 1.435, 1.45, strip, C, 0, w=.3); box(3.95, 8.14, 7.985, 8.0, .92, 1.45, mat('tile', '#dfe6df', .2), C, 0)
lathe([(0, 0), (.13, 0), (.15, .02), (.155, .14), (.13, .2), (.06, .225), (0, .23)], white, C, 4.35, 7.72, .92, 32); box(4.29, 4.41, 7.56, 7.6, .97, 1.05, black, C, .01); ball(4.35, 7.565, 1.03, .006, ledG, C, 6, w=.1)  # 전기밥솥
lathe([(0, 0), (.09, 0), (.1, .015), (.085, .16), (.05, .19), (0, .2)], red, C, 7.75, 7.72, .92, 28); tube([(7.75, 7.62, .96), (7.75, 7.55, 1.0), (7.75, 7.56, 1.1), (7.75, 7.66, 1.1)], .01, black, C)
box(5.25, 5.88, 7.52, 7.9, .921, .926, blackG, C, .002); box(6.1, 6.62, 7.5, 7.88, .915, .925, steel, C, .004); tube([(6.36, 7.92, .92), (6.36, 7.92, 1.2), (6.36, 7.86, 1.25), (6.36, 7.74, 1.24), (6.36, 7.72, 1.18)], .012, metal, C, 10)
# 냉장고 (왼문은 움직이는 소품)
FX0, FX1, FY = 8.3, 9.25, 7.26; col(FX0, FX1, FY, 8.0)
for a, b, c, d, e, f in ((FX0, FX0+.03, FY+.06, 7.98, .04, 1.85), (FX1-.47, FX1, FY+.06, 7.98, .04, 1.85), (FX0, FX1, FY+.06, 7.98, 1.82, 1.85), (FX0, FX1, FY+.06, 7.98, .04, .08), (FX0, FX1, 7.94, 7.98, .04, 1.85)): box(a, b, c, d, e, f, steel if a != FX0 or b != FX1 else white, C, .004)
box(FX1-.465, FX1-.002, FY, FY+.055, .06, 1.84, steel, C, .012, 3); tube([(FX1-.44, FY-.035, .8), (FX1-.44, FY-.035, 1.3)], .01, metal, C); box(FX0+.05, FX1-.05, FY+.1, 7.9, 0, .04, black, C, 0)
for z in (.42, .78, 1.14, 1.48): box(FX0+.035, FX0+.475, FY+.12, 7.93, z, z+.012, glass, C, 0, w=.4)
for x, z, r, h, m in ((8.4, .435, .045, .2, white), (8.52, .435, .04, .17, orange), (8.65, .435, .045, .22, green), (8.42, .795, .06, .1, red), (8.6, .795, .07, .12, kgreen), (8.42, 1.155, .05, .16, yellow), (8.56, 1.155, .06, .09, white), (8.68, 1.155, .035, .2, blue), (8.5, 1.495, .08, .12, cream), (8.55, .09, .12, .2, red)): cyl(x, 7.6, z, z+h, r, m, C, 18)
decal((FX1-.4, FY-.002, .34), (.32, 0, 0), (0, 0, .228), famM, C, 'family', 2); decal((FX1-.36, FY-.002, .98), (.2, 0, 0), (0, 0, .25), notM, C, 'notice', 1.5)
for x, z, m in ((FX1-.24, .565, red), (FX1-.26, 1.225, yellow)): ball(x, FY-.006, z, .014, m, C, 10, sy=.5)
# 식탁·의자
box(5.0, 6.75, 5.45, 6.35, .7, .735, walnut, C, .014, 3, 1.2); legs((5.1, 6.65), (5.55, 6.25), .71, .034, walnut, C)
def chair(x, y, rz):
    M = T(x, y, 0, rz); q = lambda a, b, z=0: M @ Vector((a, b, z))
    bm = rbox_bm(.42, .42, .035, .015, 3); finish(bm, 'seat', walnut, C, 1, M=M @ Matrix.Translation((0, 0, .43))); cushion(0, 0, 0, .38, .38, .045, linen, C, .012, seed=int(x*9), M=M @ Matrix.Translation((0, 0, .46)))
    for a in (-.17, .17):
        for b in (-.17, .17): p = q(a*1.08, b*1.08); tube([q(a*1.08, b*1.08, 0), q(a, b, .44)], lambda u: .011+.006*u, walnut, C, 10); ccol(p.x, p.y, .017, 0, .44)
        tube([q(a, .18, .44), q(a*1.02, .23, .84)], .014, walnut, C, 10)
    for z in (.62, .74, .82): tube([q(-.18, .2+(z-.44)*.1, z), q(0, .235+(z-.44)*.1, z), q(.18, .2+(z-.44)*.1, z)], .013, walnut, C, 8)
    under(p.x-.4, p.x+.05, p.y-.4, p.y+.05, .43)
chair(5.42, 5.3, 180); chair(6.3, 5.34, 184); chair(5.45, 6.5, -4); chair(6.36, 6.58, 12); under(5.0, 6.75, 5.45, 6.35, .7)
lathe([(0, 0), (.07, 0), (.09, .02), (.13, .16), (.125, .16), (.08, .03), (0, .02)], cream, C, 5.85, 5.9, .735, 32); [ball(5.85+.05*cos(a), 5.9+.05*sin(a), .87, .045, (red, green, red)[i], C, 14) for i, a in enumerate((0, 2.1, 4.2))]
cyl(5.85, 5.9, 1.72, ZH, .004, black, C, 6); lathe([(.03, .16), (.06, .15), (.2, .0), (.21, .0), (.07, .165), (.03, .18), (0, .18)], kgreen, C, 5.85, 5.9, 1.55, 36)
# 빨래건조대: 엄마 눈을 피하는 가림막
RX, RY = 7.75, 4.98
for x in (RX-.5, RX+.5):
    tube([(x, RY-.26, 0), (x, RY+.2, .82)], .009, white, C); tube([(x, RY+.26, 0), (x, RY-.2, .82)], .009, white, C)
    for y in (RY-.26, RY+.26): ccol(x, y, .014, 0, .8)
for k in range(5): y = RY-.2+k*.1; tube([(RX-.52, y, .82), (RX+.52, y, .82)], .006, white, C, 6)
def cloth(x0, x1, y, m, h0, h1, sd):
    def fn(u, v): t = (v-.5)*2; dz = abs(t); L_ = h1 if t > 0 else h0; o = .012*sin(u*9+sd)*dz+.008*noise.noise(Vector((u*5, v*5, sd))); return (x0+(x1-x0)*u+.01*sin(v*7+sd)*dz, y+(.02+.012*dz if t > 0 else -.02-.012*dz)*(1 if dz > .06 else dz/.06)+o, .83-L_*max(0, dz-.04))
    grid(14, 28, fn, m, C, 1, thick=.004, name='cloth')
cloth(RX-.48, RX-.1, RY-.2, terryB, .5, .62, 1); cloth(RX-.04, RX+.2, RY-.2, terryW, .34, .4, 2); cloth(RX+.24, RX+.48, RY-.2, terryP, .44, .5, 3); cloth(RX-.46, RX-.12, RY+.2, must, .52, .42, 4); cloth(RX-.05, RX+.46, RY+.2, knitC, .6, .66, 5); LV['screen'] = dict(x0=RX-.5, x1=RX+.5, z0=-(RY+.25), z1=-(RY-.25))

# ───────── 복도
def fakedoor(xc, y, out, g):
    w = .82; box(xc-w/2-.05, xc+w/2+.05, y-.015 if out < 0 else y-.02, y+.02 if out < 0 else y+.015, 0, 2.08, trim, g, .006); box(xc-w/2, xc+w/2, y-.03, y+.03, .008, 2.03, mocha, g, .008)
    for z in (.25, 1.1): box(xc-w/2+.12, xc+w/2-.12, y-.036, y+.036, z, z+(.7 if z < 1 else .75), mocha, g, .012)
    tube([(xc+w/2-.07, y+out*.03, .98), (xc+w/2-.07, y+out*.075, .98), (xc+w/2-.18, y+out*.08, .98)], .009, brass, g)
fakedoor(12.3, 6.5, -1, H); fakedoor(10.6, 5.2, 1, H); box(11.85, 12.75, 6.485, 6.5, 0, .012, strip, H, 0, w=.3)
box(10.14, 10.2, 6.478, 6.5, .22, .3, white, H, .006); box(10.148, 10.192, 6.462, 6.48, .3, .36, warm, H, .008, w=.4)  # 콘센트 취침등
for i, (x, z, w, h) in enumerate(((11.6, .95, .3, .375), (12.0, 1.12, .26, .325))): box(x-w/2-.025, x+w/2+.025, 5.195, 5.222, z-.025, z+h+.025, (oak, walnut)[i], H, .006); decal((x+w/2, 5.224, z), (-w, 0, 0), (0, 0, h), ph[i], H, 'ph', 1.2)
runM = mat('runner', '#ffffff', .95, img=D+'runner.png', nor='curly_teddy_natural', uv=1)
grid(48, 10, lambda u, v: (10.05+2.75*u, 5.56+.584*v, .007+.0012*sin(u*40+v*3)), runM, H, 1.6, thick=.006, name='runner', uvs=True); LV['rugs'].append(dict(x0=10.05, x1=12.8, z0=-6.144, z1=-5.56, h=.01))
box(13.18, 13.32, 5.2, 6.5, -.001, .02, metal, H, .006, 3, 2, 'sill')
box(13.21, 13.29, 5.2, 6.5, 2.0, 2.1, black, H, .006); box(13.2, 13.3, 5.2, 6.5, 2.1, ZH, wallH, H, 0, w=.4)
for y in (5.2, 5.84, 6.47): box(13.24, 13.285, y, y+.03, .02, 2.0, black, H, .003) if y > 5.3 else None
box(13.245, 13.28, 5.85, 6.48, .02, .07, black, H, .004); decal((13.262, 6.48, .07), (0, -.62, 0), (0, 0, 1.93), ribbed, H, 'rg', .6); col(13.22, 13.3, 5.86, 6.5)
# ───────── 현관
box(13.85, 15.15, 6.46, 6.79, .1, 1.0, white, H, .008); [box(13.86+i*.43, 14.28+i*.43, 6.445, 6.465, .11, .99, cream, H, .006) for i in range(3)]; col(13.85, 15.15, 6.46, 6.8, .1, 1); box(13.85, 15.15, 6.44, 6.79, 1.0, 1.025, oak, H, .005); under(13.85, 15.15, 6.46, 6.8, .2)
cyl(14.95, 5.02, -.12, .34, .09, terracotta, H, 24); ccol(14.95, 5.02, .1, -.12, .4); [tube([(14.95+dx, 5.02+dy, -.08), (14.95+dx*2, 5.02+dy*2, .62)], .012, m, H, 8) for dx, dy, m in ((-.02, .01, knitN), (.03, -.02, red))]
# 빨간 눈썰매 (벽에 기댐)
def sled(u, v): a = (u-.5)*.38; b = v*.78; e = max(abs(u-.5)*2, 0); z = .02+.05*max(0, e-.75)*4*.5+.22*max(0, v-.78)**1.3*3; M = T(14.1, 4.98, -.11, 180, 74); return tuple(M @ Vector((a, b, z)))
grid(20, 24, sled, red, H, 1, thick=.008, name='sled'); col(13.86, 14.34, 4.9, 5.1, -.12, .7)
box(15.28, 15.45, 5.3, 5.36, -.12, 2.05, mat('door_frame', '#39424c', .5), H, .006); box(15.28, 15.45, 6.24, 6.3, -.12, 2.05, mat('door_frame'), H, .006); box(15.28, 15.45, 5.3, 6.3, 2.0, 2.06, mat('door_frame'), H, .006); box(15.28, 15.45, 5.35, 6.25, -.125, -.105, metal, H, .004)
cyl(14.55, 5.85, ZH-.03, ZH+.01, .13, mat('sensor_lamp', '#fff6e6', .5), H, 28)

# ───────── 크리스마스트리 (가지 하나하나, 라이트맵 없이)
TX2, TY2 = 8.72, .82
def tree():
    bm = bmesh.new(); vc = bm.loops.layers.float_color.new('Col'); rr = random.Random(5); H_ = 1.72; N = 13000
    for i in range(N):
        t = 1-math.sqrt(1-rr.random()*.985); lay = (t*7) % 1; r0 = (1-t)*.6*(.72+.28*(1-lay)); a = rr.random()*2*pi; r = r0*(.35+.65*rr.random()**.45); z = .24+t*(H_-.24)-.1*(r/(r0+.01))*(1-t)
        p = Vector((r*cos(a), r*sin(a), z)); d = Vector((cos(a+rr.uniform(-.7, .7)), sin(a+rr.uniform(-.7, .7)), rr.uniform(-.35, .75))).normalized(); l = rr.uniform(.05, .095)*(1.1-.4*t); sd = d.cross(Vector((rr.random(), rr.random(), rr.random()))).normalized()*.0068
        v = [bm.verts.new(p-sd), bm.verts.new(p+sd), bm.verts.new(p+d*l)]; f = bm.faces.new(v); dep = min(1, r/(r0+.001)); g = .25+.75*dep; sn = rr.random() < .06
        for lp, k in zip(f.loops, (.7, .7, 1.25)): lp[vc] = ((.85*k, .92*k, .95*k, 1) if sn else (.09*g*k, .27*g*k+.02, .15*g*k, 1))
    me = bpy.data.meshes.new('tree'); bm.to_mesh(me); bm.free(); m = mat('needles', '#ffffff', .8); nt = m.node_tree; vn = nt.nodes.new('ShaderNodeVertexColor'); vn.layer_name = 'Col'; nt.links.new(vn.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
    me.materials.append(m); o = bpy.data.objects.new('tree', me); s.collection.objects.link(o); o.location = (TX2, TY2, 0); o['g'] = 'free'; return o
tree(); N0 = len(OBJS)
cyl(TX2, TY2, 0, .32, .035, walnut, L); lathe([(0, 0), (.15, 0), (.17, .02), (.19, .2), (.18, .21), (0, .2)], cream, L, TX2, TY2, 0, 32); lathe([(.12, .05), (.3, .03), (.46, .006), (.47, .0), (.0, .0)], knitR, L, TX2, TY2, 0, 40); ccol(TX2, TY2, .42)
rr = random.Random(9); LAMPS = []; free = lambda o: o.__setitem__('g', 'free')
for i in range(74):
    t = (i+.5)/74; a = i*2.39996; z = .34+t*1.28; r = (1-(z-.24)/1.48)*.6*.96; p = (TX2+r*cos(a), TY2+r*sin(a), z); c = ('#ffb45a', '#ffcf87', '#ffa24a')[i % 3]
    if i % 3: o = ball(*p, .0105, mat('bulb%d' % (i % 3), c, .5, emit=c, estr=9), 'free', 8); LAMPS.append(p)
    else: o = ball(p[0], p[1], p[2]-.02, rr.uniform(.026, .036), (red, brass, cream, knitN)[i//3 % 4] if i//3 % 4 != 3 else blue, 'free', 16)
for yy, x0, x1 in ((6.482, 10.3, 11.8), (6.482, 12.85, 13.15), (5.218, 11.15, 13.1)):
    n = int((x1-x0)/.17); pts = []
    for i in range(n+1):
        u = i/n; sg = abs(sin(u*pi*max(1, round((x1-x0)/.8)))); p = (x0+(x1-x0)*u, yy, 1.42-.13*sg); pts.append(p); c = ('#ffb45a', '#ffcf87', '#ffa24a')[i % 3]; ball(p[0], p[1], p[2]-.02, .0115, mat('bulb%d' % (i % 3), c, .5, emit=c, estr=9), 'free', 8)
        if i % 2 == 0: LAMPS += [(p[0], yy+(-.05 if yy > 6 else .05), p[2]-.03)]
    tube(pts, .003, green, 'free', 5)
def star(x, y, z, r):
    bm = bmesh.new(); c1, c2 = bm.verts.new((0, -.022, 0)), bm.verts.new((0, .022, 0)); v = [bm.verts.new((r*(1 if k % 2 == 0 else .45)*sin(k*pi/5), 0, r*(1 if k % 2 == 0 else .45)*cos(k*pi/5))) for k in range(10)]
    for k in range(10): bm.faces.new((c1, v[k], v[(k+1) % 10])); bm.faces.new((c2, v[(k+1) % 10], v[k]))
    finish(bm, 'star', mat('star', '#ffd98a', .3, emit='#ffc65c', estr=6), 'free', smooth=0, M=T(x, y, z, 30))
star(TX2, TY2, 1.8, .1)
def gift(x, y, sx, sy, sz, m, rb, rz, g=L):
    box(x-sx/2, x+sx/2, y-sy/2, y+sy/2, 0, sz, m, g, .008, 3, rz=rz); M = T(x, y, 0, rz)
    for a, b in ((.03, sy+.006), (sx+.006, .03)): bm = rbox_bm(a, b, sz+.004, .003, 1); finish(bm, 'rb', rb, g, M=M)
    for sg in (-1, 1): tube([M @ Vector((0, 0, sz)), M @ Vector((sg*.05, .01, sz+.05)), M @ Vector((sg*.085, 0, sz+.03)), M @ Vector((sg*.045, -.01, sz+.005)), M @ Vector((0, 0, sz+.004))], .009, rb, g, 8)
gift(8.25, 1.25, .26, .22, .17, red, cream, 20); gift(8.62, 1.5, .2, .2, .22, knitN, brass, -14); gift(9.2, 1.32, .24, .16, .12, cream, red, 8); col(8.1, 8.4, 1.1, 1.4, 0, .2); col(8.5, 8.74, 1.37, 1.63, 0, .25); col(9.05, 9.35, 1.2, 1.44, 0, .15)

# ───────── 저장
for o in OBJS:
    if o['g'] == 'free' and o.name.split('.')[0] in ('ball', 'star'): pass
def solidjson(): 
    LV['lamps'] = [[round(p[0], 3), round(p[2], 3), round(-p[1], 3)] for p in LAMPS]
    json.dump(LV, open(os.path.join(os.path.dirname(__file__), '../assets/level.json'), 'w'), separators=(',', ':'))
solidjson()
groups = {}
for o in s.objects:
    if o.type != 'MESH': continue
    groups.setdefault(o['g'], []).append(o)
for g, os_ in groups.items():
    for o in os_:   # 라이트맵 가중치를 면 속성으로
        a = o.data.attributes.new('lw', 'FLOAT', 'FACE'); a.data.foreach_set('value', [float(o.get('w', 1))]*len(o.data.polygons))
        if o.name != 'tree' and 'UVMap' not in o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
    j = join(os_, 'H_'+g); print(g, 'tris', sum(len(p.vertices)-2 for p in j.data.polygons), 'mats', len(j.data.materials))
bpy.ops.wm.save_as_mainfile(filepath=S+'/house.blend')
