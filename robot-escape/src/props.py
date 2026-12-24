# 움직이는 소품들. 각 물건은 원점 기준 노드 하나. → assets/props.glb
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bl import *
import bl
D = S+'/decal/'; reset(); sin, cos, pi = math.sin, math.cos, math.pi; Mx = Matrix
trim = mat('p_trim', '#f2ece2', .45); oak = mat('p_oak', '#c89a66', .45, diff='oak_veneer_01', nor='oak_veneer_01', uv=.9); black = mat('p_black', '#17171a', .45); metal = mat('p_metal', '#b9bcc0', .3, 1); brass = mat('p_brass', '#d2a24c', .3, 1)
steel = mat('p_steel', '#c9ccd0', .38, .85); white = mat('p_white', '#f4f1ea', .35); cream = mat('p_cream', '#efe3cd', .5); red = mat('p_red', '#c4412c', .45); orange = mat('p_orange', '#ee8a2c', .55); blue = mat('p_blue', '#3b76ab', .5); navy = mat('p_navy', '#2b3f5c', .6); green = mat('p_green', '#4c8a55', .55); yellow = mat('p_yellow', '#ecb535', .5); grey = mat('p_grey', '#8b8f95', .7); rubber = mat('p_rubber', '#f3efe6', .8)
ribbed = mat('p_ribbed', '#dfeaf0', .25, alpha=.4); glass = mat('p_glass', '#cfe2ee', .08, alpha=.2); knit = mat('p_knit', '#f0b9b0', .95, nor='knitted_fleece', uv=.12, nstr=1.4); feltG = mat('p_felt', '#9aa0a8', .95, nor='curly_teddy_natural', uv=.1, nstr=1.2)
led = mat('p_led', '#7dffb0', .5, emit='#6dffa8', estr=3); paper = mat('p_paper', '#fbfaf6', .9, nor='rough_linen', uv=.3, nstr=.6); steelD = mat('p_steel_dark', '#39424c', .42, .3); ribbon = mat('p_ribbon', '#c4412c', .4); kraft = mat('p_kraft', '#fbf3e4', .7)
cur = [None]
class P:
    def __init__(s, n): s.n = n
    def __enter__(s): bl.OBJS.clear(); cur[0] = s.n; return s.n
    def __exit__(s, *a): join(list(bl.OBJS), s.n); bl.OBJS.clear()
with P('kid_door') as g:   # 경첩 원점, 문짝은 -Y로 0.8
    box(-.02, .02, -.795, -.004, .012, 2.03, trim, g, .006, 3); [box(-.026, .026, -.68, -.12, z, z+h, trim, g, .014, 3) for z, h in ((.2, .75), (1.12, .72))]
    for q in (-1, 1): cyl(0, 0, 0, .012, .026, brass, g, 20, M=T(q*.02, -.73, 1.0, ry=90*q)); tube([(q*.02, -.73, 1.0), (q*.065, -.73, 1.0), (q*.07, -.6, 1.0)], .009, brass, g)
    decal((-.0275, -.2, 1.42), (0, -.34, 0), (0, 0, .24), mat('p_family', '#ffffff', .85, img=D+'family.png'), g)
with P('slide_door') as g:  # 폭 .64 (y 0..-.64), 두께 x
    for a, b, c, d in ((-.64, 0, .02, .09), (-.64, 0, 1.93, 1.99), (-.64, -.6, .02, 1.99), (-.04, 0, .02, 1.99), (-.62, 0, .93, .96)): box(-.017, .017, a, b, c, d, black, g, .004)
    grid(1, 1, lambda u, v: (0, -.6+.56*u, .09+1.85*v), ribbed, g, smooth=0)
with P('lever') as g:  # 중문 손잡이. 원점이 회전축
    cyl(0, 0, 0, .012, .03, brass, g, 24, M=T(-.017, 0, 0, ry=-90)); tube([(-.02, 0, 0), (-.07, 0, 0), (-.075, .02, 0), (-.075, .15, -.004)], .011, brass, g, 12)
with P('front_door') as g:
    box(-.03, .03, -.89, -.005, .01, 2.02, steelD, g, .006, 3); box(-.037, .037, -.78, -.1, .25, 1.75, steelD, g, .02, 3); box(-.075, -.03, -.84, -.76, .92, 1.2, black, g, .014, 3); box(-.079, -.074, -.825, -.775, 1.02, 1.17, mat('p_lockpad', '#22303a', .2, emit='#5fb7ff', estr=.6), g, .004); tube([(-.05, -.8, .95), (-.1, -.8, .95), (-.1, -.68, .95)], .012, metal, g, 12); cyl(0, 0, 0, .02, .016, metal, g, 16, M=T(-.045, -.44, 1.48, ry=90))
    box(-.055, -.03, -.5, -.44, .0, .1, metal, g, .008)  # 말굽
with P('fridge_door') as g:  # 경첩 원점, +X로 .475
    box(.0, .474, 0, .055, .06, 1.84, steel, g, .012, 3); tube([(.44, -.035, .8), (.44, -.035, 1.3)], .01, metal, g); [box(.04, .43, .055, .16, z, z+.09, glass, g, .01) for z in (.3, .72, 1.15)]
    for x, z, r, h, m in ((.1, .32, .04, .22, white), (.2, .32, .038, .2, green), (.31, .32, .042, .24, orange), (.12, .74, .03, .13, yellow), (.22, .74, .03, .15, red), (.33, .74, .035, .12, cream), (.15, 1.17, .03, .1, blue), (.3, 1.17, .04, .1, red)): cyl(x, .11, z, z+h, r, m, g, 16)
HB = mat('p_blocks', '#ffffff', .55, img=D+'blocks.png')
for k in range(6):
    with P(f'block{k}') as g:
        bm = rbox_bm(.078, .078, .078, .006, 2); bmesh.ops.translate(bm, vec=(0, 0, -.039), verts=bm.verts); uvl = bm.loops.layers.uv.new('UVMap'); bm.normal_update()
        for f in bm.faces:
            n = f.normal; ax = max(range(3), key=lambda i: abs(n[i])); i = (ax*2+(n[ax] > 0)+k) % 6
            for l in f.loops:
                c = l.vert.co; u, v = {0: (c.y*(1 if n.x > 0 else -1), c.z), 1: (-c.x*(1 if n.y > 0 else -1), c.z), 2: (c.x, c.y)}[ax]; l[uvl].uv = ((i % 3+.5+u/.082)/3, 1-(i//3+.5-v/.082)/2)
        finish(bm, 'b', HB, g, uvmode='keep')
with P('ball') as g:
    ball(0, 0, 0, .085, red, g, 32); [lathe([(.0853*cos(a), .0853*sin(a)) for a in [t*.05-.12 for t in range(6)]], m, g, 0, 0, 0, 40, M=T(rx=r)) for m, r in ((cream, 0), (cream, 90))]
with P('mouse') as g:   # 고양이 장난감 쥐
    ball(0, 0, .034, .034, feltG, g, 24, sx=1, sy=1.75, sz=1); [ball(q*.024, -.03, .062, .017, knit, g, 14, sy=.35) for q in (-1, 1)]; [ball(q*.013, -.052, .043, .0045, black, g, 8) for q in (-1, 1)]; ball(0, -.0595, .034, .0055, knit, g, 8)
    tube([(0, .055, .03), (.01, .085, .018), (.035, .11, .008), (.03, .14, .006), (-.01, .155, .006)], .0035, knit, g, 6); [tube([(q*.01, -.054, .034), (q*.035, -.058, .036+d)], .0007, black, g, 4) for q in (-1, 1) for d in (0, .008)]
with P('sock') as g:
    pts = [(0, .045, .02), (0, .02, .019), (0, 0, .017), (.002, -.02, .017), (.01, -.04, .018), (.03, -.052, .017), (.05, -.055, .013)]
    tube(pts, lambda u: .0175+.004*sin(u*3)-(.008*max(0, u-.8)*5), knit, g, 16); tube([(0, .036, .02), (0, .052, .0205)], .0205, white, g, 16); [ball(.004*q, -.004+.02*q, .034, .004, white, g, 8, sz=.4) for q in (-1, 0, 1)]
with P('crayon') as g:
    M = T(0, 0, .011, 25, ry=90); lathe([(0, 0), (.0105, 0), (.0108, .002), (.0108, .062), (.0102, .064), (.0102, .066), (.004, .08), (.0025, .082), (0, .082)], orange, g, seg=24, M=M @ Mx.Translation((0, 0, -.04))); lathe([(.0111, .01), (.0111, .055)], cream, g, seg=24, M=M @ Mx.Translation((0, 0, -.04)))
with P('lanyard') as g:
    tube([(.0+.11*cos(a)*(1+.25*sin(a*2)), .1+.075*sin(a)+.02*sin(a*3), .004+.003*sin(a*2)) for a in [i*2*pi/40 for i in range(41)]], .0042, navy, g, 6); box(-.03, .03, -.075, .005, .002, .005, white, g, .0015, rz=8); box(-.022, .006, -.05, -.015, .005, .0056, blue, g, 0, rz=8); [box(-.022, .02, -.066+i*.007, -.063+i*.007, .005, .0055, grey, g, 0, rz=8) for i in range(2)]
with P('tissue') as g:
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=.034)
    for v in bm.verts: n = v.co.normalized(); d = abs(noise.noise(n*2.6))+.6*abs(noise.noise(n*5.5+Vector((3, 1, 2)))); v.co = n*(.024+.024*d); v.co.z = v.co.z*.8+.022
    finish(bm, 't', paper, g, smooth=22)
with P('tooth') as g:
    ball(0, 0, .013, .0085, white, g, 18, sz=.8); [ball(q*.0035, 0, .006, .0045, white, g, 10, sz=1.4) for q in (-1, 1)]
with P('mandarin') as g:
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=16, radius=.034)
    for v in bm.verts: q = max(0, abs(v.co.z)/.034-.75); v.co.z *= .84-.35*q; v.co += v.co.normalized()*.0007*noise.noise(v.co*260)
    finish(bm, 'm', mat('p_mandarin', '#f28a1e', .45, nor='curly_teddy_natural', uv=.05, nstr=.35), g, smooth=80); lathe([(0, .0285), (.006, .028), (.007, .0265)], green, g, seg=8)
with P('book') as g:    # 그림책, 표지 위
    W, H_ = .235, .315; box(-W/2, W/2, -H_/2, H_/2, 0, .004, blue, g, .002); box(-W/2+.004, W/2-.005, -H_/2+.005, H_/2-.005, .004, .018, paper, g, .001); box(-W/2, W/2, -H_/2, H_/2, .018, .022, blue, g, .002); decal((-W/2+.001, -H_/2+.001, .0224), (W-.002, 0, 0), (0, H_-.002, 0), mat('p_book', '#ffffff', .45, img=D+'book.png'), g); cyl(0, 0, 0, H_, .011, blue, g, 16, M=T(-W/2, H_/2, .011, rx=90))
with P('newbox') as g:  # '신형' 상자. 라벨은 앞면(-Y)
    box(-.27, .27, -.2, .2, 0, .36, kraft, g, .008, 3); box(-.262, .262, -.012, .012, .3602, .3612, mat('p_tape', '#d9c39a', .4), g, 0); decal((-.235, -.2012, .085), (.47, 0, 0), (0, 0, .193), mat('p_label', '#ffffff', .6, img=D+'label.png'), g)
with P('ribbon') as g:
    box(-.005, .235, -.2065, -.2025, .0, .366, ribbon, g, .001); box(-.005, .235, -.205, .204, .36, .3655, ribbon, g, .001); box(-.005, .235, .2015, .2055, 0, .366, ribbon, g, .001); box(-.275, .275, -.05, .05, .366, .369, ribbon, g, .001); [box(q*.2725-.0025, q*.2725+.0025, -.05, .05, 0, .368, ribbon, g, .001) for q in (-1, 1)]
    for q in (-1, 1):
        for k, L_ in ((1, .15), (.72, .11)):
            def lp(u, v, q=q, k=k, L_=L_): a = u*2*pi; r = .045*k; return (.115+q*(L_*.5*(1-cos(a))), (v-.5)*.085*(.45+.55*sin(a/2))+.012*(1-k), .372+r*sin(a)*(.6+.4*sin(a/2))+.055*k*sin(a/2))
            grid(28, 4, lp, ribbon, g, thick=.003)
        grid(10, 3, lambda u, v, q=q: (.115+q*(.02+.12*u), -.03-.15*u*.6+(v-.5)*.06, .372+.03*sin(u*pi)-.002), ribbon, g, thick=.003)
    ball(.115, 0, .405, .026, ribbon, g, 16, sy=1.3)
with P('dock') as g:    # 충전대: 등판 x=0, 앞 +X
    box(0, .1, -.15, .15, 0, .3, white, g, .03, 4); box(.095, .104, -.11, .11, .05, .2, black, g, .012, 3); box(.0, .3, -.16, .16, 0, .012, white, g, .005, 2); [box(.12, .2, q*.07-.014, q*.07+.014, .012, .015, brass, g, .002) for q in (-1, 1)]; ball(.101, 0, .25, .005, led, g, 10); tube([(.02, .14, .03), (.0, .2, .01), (.0, .45, .01), (-.0, .6, .012)], .004, white, g, 6)
def shoe(g, L_=.27, up=white, so=rubber, accent=None, hi=0, x=0, rz=0, y=0):
    M = T(x, y, 0, rz); W = L_*.36
    def out(t): a = t*2*pi; yy = -cos(a)*.5*L_; f = (yy/L_+.5); w = W*.5*(.86+.2*sin(f*pi*1.5+2.7))*abs(sin(a))**.62*(1 if sin(a) > 0 else -1); return w+.012*L_/.27*sin(f*pi*1.0+2.2), yy
    n = 40; bm = bmesh.new(); rings = []
    for k, (z, s_) in enumerate(((0, .97), (.004, 1.0), (.022*L_/.27, 1.0), (.028*L_/.27, .985), (.028*L_/.27, .93))): rings.append([bm.verts.new(M @ Vector((out(i/n)[0]*s_, out(i/n)[1]*s_, z))) for i in range(n)])
    for a, b in zip(rings, rings[1:]): [bm.faces.new((a[i], a[(i+1) % n], b[(i+1) % n], b[i])) for i in range(n)]
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1]); finish(bm, 'sole', so, g)
    bm = bmesh.new(); rings = []; top = .1*L_/.27+hi; zz = .026*L_/.27
    for k in range(13):
        v = k/12; ring = []
        for i in range(n):
            ox, oy = out(i/n); f = oy/L_+.5   # f=0 앞코, 1 뒤꿈치
            ht = zz+(top-zz)*(.42+.58*min(1, max(0, (f-.16)/.4))**1.2); open_ = .30+.7*1
            e = v; sh = (1-e**2.6*(.62 if f > .33 else .9)); cy = .16*L_*e**2.4; yy = oy*(1-e**3*.42)*(.97)+cy; ring.append(bm.verts.new(M @ Vector((ox*sh*.96, yy, zz+(ht-zz)*sin(e*pi/2)**.9))))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]): [bm.faces.new((a[i], a[(i+1) % n], b[(i+1) % n], b[i])) for i in range(n)]
    r2 = [bm.verts.new(v.co+Vector((0, 0, -.045*L_/.27-hi*.6))) for v in rings[-1]]; [bm.faces.new((rings[-1][i], rings[-1][(i+1) % n], r2[(i+1) % n], r2[i])) for i in range(n)]; bm.faces.new(r2); finish(bm, 'upper', up, g, smooth=70)
    if accent:
        for i in range(4): t = i/3; y0 = -.13*L_+t*.2*L_; z0 = .062*L_/.27+t*.03*L_/.27+hi*0; tube([M @ Vector((-.022*L_/.27*1.1, y0, z0+.004)), M @ Vector((0, y0-.004, z0+.013)), M @ Vector((.022*L_/.27*1.1, y0, z0+.004))], .0028*L_/.27, accent, g, 6)
for n_, a in (('sneaker', dict(up=mat('p_sneak', '#3f6a94', .8, nor='rough_linen', uv=.1), accent=white)), ('sneaker_w', dict(L_=.235, up=white, accent=red)), ('boot_kid', dict(L_=.18, up=yellow, so=black, hi=.085)), ('loafer', dict(L_=.28, up=mat('p_leather', '#2a1c14', .3), so=black)), ('slide', dict(L_=.25, up=grey, so=black))):
    with P(n_) as g: shoe(g, **a)
with P('poop') as g:    # 참사의 씨앗
    pm = mat('p_poop', '#5b3a1e', .35); z = 0
    pts = []
    for i in range(70): t = i/69; r = .036*(1-t)**.9; a = t*5.2*pi; pts.append((r*cos(a), r*sin(a), .013+.062*t**1.05))
    tube(pts, lambda u: .0155*(1-u)**.55+.0015, pm, g, 12); tube([(.05, -.02, .009), (.075, -.035, .009), (.095, -.03, .008)], lambda u: .0095*(1-abs(u-.45)*.9), pm, g, 10)
with P('ornament') as g: ball(0, 0, 0, .034, mat('p_orn', '#c4412c', .12, .5), g, 28); cyl(0, 0, .03, .042, .009, brass, g, 14)
with P('cup') as g: lathe([(0, 0), (.028, 0), (.03, .004), (.04, .095), (.038, .096), (.028, .008), (0, .007)], mat('p_cup', '#7fb6d9', .4), g, seg=28)
with P('star_find') as g: ball(0, 0, 0, .01, led, g)
for o in bpy.data.objects: o['x'] = 1
bpy.ops.export_scene.gltf(filepath=S+'/props_raw.glb', export_apply=True, export_yup=True, export_extras=False)
print({o.name: (len(o.data.polygons), [round(x, 3) for x in o.dimensions]) for o in bpy.data.objects if o.type == 'MESH'})
