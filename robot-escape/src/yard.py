# 눈 내리는 아파트 마당 → assets/yard.glb  (바닥 눈은 게임이 직접 그린다)
import sys, os, math, random, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bl import *
import bl
from PIL import Image, ImageDraw, ImageFilter
D = S+'/decal/'; reset(); sin, cos, pi = math.sin, math.cos, math.pi; R = random.Random(3)
snow = mat('snow', '#f4f7fd', .75, nor='white_plaster_02', uv=.8, nstr=.5); bark = mat('y_bark', '#4a3528', .9); fir = mat('y_fir', '#2f5a45', .8); firL = mat('y_fir2', '#3d6f52', .8)
red = mat('y_red', '#d2452f', .4); yel = mat('y_yellow', '#f0b429', .4); blu = mat('y_blue', '#3a7fb5', .4); steel = mat('y_steel', '#8f98a3', .4, .8); dark = mat('y_dark', '#2b323b', .55); wood = mat('y_wood', '#9a6a43', .7, diff='oak_veneer_01', nor='oak_veneer_01', uv=.9); black = mat('y_black', '#16171b', .5)
lampM = mat('y_lamp', '#fff0cc', .5, emit='#ffd38a', estr=8); conc = mat('y_conc', '#a7a49e', .85, nor='white_plaster_02', uv=1.6); brick = mat('y_brick', '#b88468', .85, nor='white_plaster_02', uv=1.2); carrot = mat('y_carrot', '#ee8433', .6); warmW = mat('y_warm', '#ffe1ac', .5, emit='#ffcf8a', estr=2.4); knit = mat('y_knit', '#c4412c', .95, nor='knitted_fleece', uv=.2, nstr=1.4)
CO = []
def cc(x, y, r): CO.append(dict(x=round(x, 3), z=round(-y, 3), r=r))
def cap(x, y, z, sx, sy, h, rz=0, seed=0, r=None):   # 물건 위에 얹힌 눈
    bm = rbox_bm(sx, sy, h, min(h*.95, sx*.45, sy*.45) if r is None else r, 3)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .12], cuts=3, use_grid_fill=True); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    for v in bm.verts:
        n = noise.noise(Vector((v.co.x*3+seed, v.co.y*3, seed*2.1))); k = v.co.z/h; v.co.z += n*h*.3*k; v.co.x *= 1+.03*n; v.co.y *= 1+.03*n
        if k < .2: v.co.z -= .03*max(0, noise.noise(Vector((v.co.x*7, v.co.y*7, seed))))
    finish(bm, 'cap', snow, 'y', smooth=80, M=T(x, y, z, rz))
def firtree(x, y, k, sd):
    cyl(x, y, 0, .5*k, .07*k, bark, 'y', 10); cc(x, y, .3*k); rr = random.Random(sd); n = 22
    for t in range(4):
        z0 = (.32+t*.42)*k; r0 = (.72-t*.155)*k; h = .72*k; ph = rr.random()*6
        def ring(r, z, w): return [((r*(1+w*sin(i*2*pi/n*7+ph)+.05*rr.uniform(-1, 1)))*cos(i*2*pi/n), (r*(1+w*sin(i*2*pi/n*7+ph)))*sin(i*2*pi/n), z+(.05*k*sin(i*2*pi/n*7+ph+1) if w else 0)) for i in range(n)]
        for m, pr in ((fir if t % 2 else firL, ((r0*.25, z0+.1*k, 0), (r0, z0, .09), (r0*.96, z0+.05*k, .09), (r0*.3, z0+h*.72, .02))), (snow, ((r0*.93, z0+.062*k, .1), (r0*.9, z0+.115*k, .1), (r0*.62, z0+h*.42, .05), (r0*.24, z0+h*.82, 0), (.01, z0+h, 0)))):
            bm = bmesh.new(); rs = [[bm.verts.new(p) for p in ring(*q)] for q in pr]
            for a, b in zip(rs, rs[1:]): [bm.faces.new((a[i], a[(i+1) % n], b[(i+1) % n], b[i])) for i in range(n)]
            finish(bm, 'fir', m, 'y', smooth=70, M=T(x, y, 0, rr.random()*90))
for x, y, k, sd in ((-10.4, 3.2, 1.5, 1), (-11.6, -1.4, 1.9, 2), (-9.6, 8.6, 1.7, 3), (-4.9, 10.9, 1.45, 4), (1.2, 11.8, 1.9, 5), (9.9, 8.9, 1.8, 6), (11.4, 3.6, 1.5, 7), (10.9, -2.2, 1.9, 8), (8.4, -7.2, 1.3, 9), (-8.7, -6.9, 1.45, 10), (13.5, 6.8, 2.1, 11), (-13.4, 5.9, 2.2, 12), (4.8, 13.2, 1.6, 13), (-1.8, 13.6, 2.1, 14)): firtree(x, y, k, sd)
# 가로등
def lamp(x, y, ang):
    cyl(x, y, 0, .12, .14, dark, 'y', 24); cyl(x, y, .1, 2.9, .045, dark, 'y', 16); a = math.radians(ang); tube([(x, y, 2.85), (x+.12*cos(a), y+.12*sin(a), 3.1), (x+.42*cos(a), y+.42*sin(a), 3.16)], .03, dark, 'y', 12); hx, hy = x+.5*cos(a), y+.5*sin(a)
    lathe([(.0, .16), (.06, .15), (.2, .03), (.205, 0), (.17, .0)], dark, 'y', hx, hy, 3.02, 28); ball(hx, hy, 3.01, .1, lampM, 'y', 20, sz=.8); cap(hx, hy, 3.13, .36, .36, .1, seed=x); cc(x, y, .16); return [round(hx, 3), 2.98, round(-hy, 3)]
LP = [lamp(-3.4, -3.6, 45), lamp(5.0, 3.4, 200)]
# 미끄럼틀
def slide(x, y, rz):
    M = T(x, y, 0, rz); q = lambda a, b, c: M @ Vector((a, b, c))
    for a in (-.36, .36):
        for b in (.0, .72): tube([q(a, b, 0), q(a, b, 1.95 if b else 1.75)], .035, yel, 'y', 14); p = q(a, b, 0); cc(p.x, p.y, .06)
    bm = rbox_bm(.8, .8, .06, .02, 3); finish(bm, 'pl', wood, 'y', M=M @ Matrix.Translation((0, .36, 1.08))); [tube([q(sx*.36, 0, z), q(sx*.36, .72, z)], .02, yel, 'y', 10) for sx in (-1, 1) for z in (1.4, 1.7)]
    grid(8, 26, lambda u, v: tuple(q((u-.5)*.56, -.02-1.95*v, 1.1*(1-v)**1.25*(1-.12*sin(v*pi))+.1+.13*max(0, abs(u-.5)*2-.72)/.28)), red, 'y', thick=.02, name='slide')
    grid(6, 20, lambda u, v: tuple(q((u-.5)*.4, -.08-1.6*v, 1.1*(1-v*.86)**1.25*(1-.12*sin(v*.86*pi))+.125+.05*sin(u*pi)*(1+.3*sin(v*9)))), snow, 'y', name='ss')
    for i in range(5): tube([q(-.3, .78+.02*(4-i)*4, .16+i*.21), q(.3, .78+.02*(4-i)*4, .16+i*.21)], .022, steel, 'y', 10)
    for a in (-.3, .3): tube([q(a, 1.14, 0), q(a, .78, 1.12)], .028, yel, 'y', 12); p = q(a, 1.14, 0); cc(p.x, p.y, .06)
    bm = bmesh.new(); V = [bm.verts.new(p) for p in ((-.52, -.12, 1.92), (.52, -.12, 1.92), (.52, .84, 1.92), (-.52, .84, 1.92), (0, -.12, 2.42), (0, .84, 2.42))]; [bm.faces.new([V[i] for i in f]) for f in ((0, 1, 4), (2, 3, 5), (0, 4, 5, 3), (1, 2, 5, 4), (0, 3, 2, 1))]; finish(bm, 'roof', blu, 'y', smooth=0, M=M)
    for sg in (-1, 1): grid(12, 12, lambda u, v, sg=sg: tuple(q(sg*(.02+.53*u), -.15+1.02*v, 2.46-.5*u+.09*sin(min(1, (1-u)*6)*pi/2)*sin(min(1, min(v, 1-v)*7)*pi/2)+.02*sin(v*11+u*5))), snow, 'y', name='rs')
    for k in range(3): p = q(0, -.5-k*.6, 0); cc(p.x, p.y, .3)
slide(5.9, 7.0, -28)
# 그네
def swing(x, y, rz):
    M = T(x, y, 0, rz); q = lambda a, b, c: M @ Vector((a, b, c))
    for a in (-1.15, 1.15):
        for b in (-.6, .6): tube([q(a*1.06, b, 0), q(a, 0, 2.05)], .035, blu, 'y', 12); p = q(a*1.06, b, 0); cc(p.x, p.y, .06)
    tube([q(-1.25, 0, 2.05), q(1.25, 0, 2.05)], .04, blu, 'y', 14)
    for c, m, sw in ((-.5, red, .16), (.5, yel, -.05)):
        for s_ in (-.17, .17): tube([q(c+s_, 0, 2.03), q(c+s_, sw, .47)], .007, steel, 'y', 6)
        bm = rbox_bm(.42, .17, .03, .012, 2); finish(bm, 'seat', m, 'y', M=M @ Matrix.Translation((c, sw, .45))); p = q(c, sw, 0); cap(p.x, p.y, .478, .38, .15, .065, rz, seed=c)
    p = q(0, 0, 0); cap(p.x, p.y, 2.08, 2.4, .1, .055, rz, seed=4)
swing(-6.1, 5.6, 32)
# 벤치
def bench(x, y, rz):
    M = T(x, y, 0, rz)
    for i in range(3): bm = rbox_bm(1.5, .12, .035, .01, 2); finish(bm, 'b', wood, 'y', M=M @ Matrix.Translation((0, -.15+i*.14, .42)))
    for i in range(2): bm = rbox_bm(1.5, .035, .12, .01, 2); finish(bm, 'b', wood, 'y', M=M @ Matrix.Translation((0, .19+i*.02, .56+i*.16)))
    for a in (-.6, .6): tube([M @ Vector((a, -.18, 0)), M @ Vector((a, -.17, .42)), M @ Vector((a, .16, .42)), M @ Vector((a, .24, .86))], .02, dark, 'y', 10); tube([M @ Vector((a, .2, 0)), M @ Vector((a, .16, .42))], .02, dark, 'y', 10)
    p = M @ Vector((0, -.02, 0)); cap(p.x, p.y, .455, 1.46, .4, .13, rz, seed=x); p = M @ Vector((0, .22, 0)); cap(p.x, p.y, .84, 1.5, .08, .06, rz, seed=y)
    for a in (-.5, 0, .5): p = M @ Vector((a, 0, 0)); cc(p.x, p.y, .27)
bench(-6.7, -1.0, 80); bench(1.0, 8.4, 6)
# 눈사람: 아이가 만들다 만 것
X, Y = 3.3, -2.6
def blob(x, y, z, r, sd):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=r)
    for v in bm.verts: v.co *= 1+.05*noise.noise(v.co*4/r*.5+Vector((sd, 0, 0)))+.012*noise.noise(v.co*18/r*.5)
    finish(bm, 'blob', snow, 'y', smooth=80, M=T(x, y, z))
blob(X, Y, .3, .38, 1); blob(X+.02, Y, .83, .27, 2); cc(X, Y, .4); fx, fy = -.75, .66
sx = lambda a, b, h, r: (X+.02+r*(fx*cos(a)-fy*sin(a))*cos(b), Y+r*(fy*cos(a)+fx*sin(a))*cos(b), h+r*sin(b))
for a in (-.36, .36): ball(*sx(a, .22, .83, .262), .024, black, 'y', 12)
p = Vector(sx(0, .04, .83, .25)); tube([p, p+Vector((fx, fy, .06)).normalized()*.2], lambda u: .026*(1-u)+.003, carrot, 'y', 12); [ball(*sx(a, -.24-.12*(1-abs(a)/.4), .83, .262), .013, black, 'y', 8) for a in (-.4, -.2, 0, .2, .4)]; [ball(*sx(0, b, .3, .375), .022, black, 'y', 10) for b in (.15, .5)]
lathe([(.235, -.12), (.255, -.1), (.255, -.04), (.23, .0), (.2, -.0)], knit, 'y', X+.02, Y, .72, 36); tube([(X+.02+fx*.2+fy*.1, Y+fy*.2-fx*.1, .66), (X+fx*.33+fy*.13, Y+fy*.33-fx*.13, .5), (X+fx*.36+fy*.14, Y+fy*.36-fx*.14, .34)], .035, knit, 'y', 10)
lathe([(0, .2), (.12, .2), (.13, .19), (.17, .0), (.18, -.005), (.165, -.01), (0, 0)], blu, 'y', X+.02, Y, 1.03, 28, M=T(X+.04, Y-.01, 1.045, rx=9, ry=6)); [tube([(X+q*fy*.3, Y-q*fx*.3, .62), (X+q*fy*.62, Y-q*fx*.62, .86), (X+q*fy*.78, Y-q*fx*.78, .84)], .014, bark, 'y', 7) for q in (-1, 1)]; tube([(X+fy*.6, Y-fx*.6, .85), (X+fy*.68, Y-fx*.68, 1.0)], .01, bark, 'y', 6)
# 우리 동 현관 (뒤쪽 y=-9.4). 게임은 (0,-8.3)에서 출발
Yb = -9.6
box(-14, -1.35, Yb-1, Yb, 0, 9, brick, 'y', 0); box(1.35, 14, Yb-1, Yb, 0, 9, brick, 'y', 0); box(-1.35, 1.35, Yb-1, Yb, 2.5, 9, brick, 'y', 0); box(-1.35, 1.35, Yb-2.6, Yb-2.5, 0, 2.5, warmW, 'y', 0); box(-1.35, -1.25, Yb-2.6, Yb, 0, 2.5, conc, 'y', 0); box(1.25, 1.35, Yb-2.6, Yb, 0, 2.5, conc, 'y', 0)
box(-1.7, 1.7, Yb-.1, Yb+1.25, 2.5, 2.66, conc, 'y', .02, 2); cap(0, Yb+.58, 2.65, 3.36, 1.32, .2, seed=2); [cyl(q*1.55, Yb+1.1, 0, 2.5, .05, dark, 'y', 14) for q in (-1, 1)]; [cc(q*1.55, Yb+1.1, .1) for q in (-1, 1)]; ball(0, Yb+.6, 2.47, .09, lampM, 'y', 16, sz=.5); box(-1.3, 1.3, Yb-.05, Yb+.02, 2.38, 2.5, dark, 'y', .01)
for q in (-1, 1): box(q*.98-.3, q*.98+.3, Yb-.06, Yb, .05, 2.38, mat('y_glass', '#a8c6d8', .1, alpha=.35), 'y', .004); box(q*.68-.02, q*.68+.02, Yb-.07, Yb+.01, 0, 2.38, dark, 'y', .004)
win = mat('y_win', '#1c2740', .2); 
for i in range(10):
    for f in range(3):
        x = -12.4+i*2.75; z = 1.1+f*2.7
        if abs(x) < 1.7 and f == 0: continue
        box(x-.72, x+.72, Yb-.03, Yb+.04, z, z+1.35, (warmW if (i*7+f*3) % 5 == 0 else win), 'y', .01); box(x-.8, x+.8, Yb, Yb+.1, z-.08, z, conc, 'y', .01); cap(x, Yb+.07, z, 1.55, .12, .06, seed=i+f)
# 울타리
for i in range(30):
    a = math.radians(-24+i*7.9); x, y = 12.6*cos(a), 12.6*sin(a)+.5
    if y < -8.6: continue
    M = T(x, y, 0, math.degrees(a)+90); bm = rbox_bm(1.76, .5, .52, .16, 4); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=1, use_grid_fill=True)
    for v in bm.verts: v.co += Vector(noise.noise_vector(v.co*5+Vector((i, 0, 0))))*.05
    finish(bm, 'hedge', fir, 'y', smooth=80, M=M); cap(x, y, .45, 1.74, .56, .2, math.degrees(a)+90, seed=i)
# 눈 덮인 차
def car(x, y, rz, m):
    M = T(x, y, 0, rz)
    for (sx, sy, sz), (px, pz), r, mm in (((3.6, 1.6, .55), (0, .28), .16, m), ((2.0, 1.42, .5), (-.1, .78), .2, black)): bm = rbox_bm(sx, sy, sz, r, 4); finish(bm, 'car', mm, 'y', M=M @ Matrix.Translation((px, 0, pz)))
    for a in (-1.12, 1.12):
        for b in (-.76, .76): cyl(0, 0, 0, .18, .3, black, 'y', 22, .04, M=M @ T(a, b-.09, .3, rx=-90))
    for px, sx, sy, z, h in ((-.1, 1.95, 1.4, 1.26, .24), (1.33, .85, 1.5, .82, .14), (-1.5, .55, 1.5, .82, .14)): p = M @ Vector((px, 0, 0)); cap(p.x, p.y, z, sx, sy, h, rz, seed=x+px)
    [ball(0, 0, 0, .08, lampM if False else mat('y_head', '#e9eef5', .2), 'y', 12, M=M @ Matrix.Translation((1.79, b, .58)) @ Matrix.Diagonal((.3, 1.3, 1, 1))) for b in (-.55, .55)]
car(-13.9, -5.4, 78, blu); car(14.6, -6.0, 104, red); car(15.2, .6, 95, mat('y_car', '#d9dce1', .3))
# 먼 아파트 단지 (창 불빛은 텍스처)
def facade(n, seed):
    rr = random.Random(seed); W, H = 512, 1024; im = Image.new('RGB', (W, H), '#232c44'); em = Image.new('RGB', (W, H), '#000'); d, e = ImageDraw.Draw(im), ImageDraw.Draw(em)
    for f in range(18):
        for c in range(6):
            x, y = 14+c*83, 18+f*56; d.rectangle([x, y, x+68, y+34], fill='#121a30'); d.rectangle([x-3, y+36, x+71, y+41], fill='#39445f')
            if rr.random() < .36: k = rr.choice(('#ffd48a', '#ffe8c0', '#ffc071', '#cfe0ff')); a = rr.random(); p = [x+(34 if a > .7 else 0), y, x+(68 if a > .35 else 33), y+34]; d.rectangle(p, fill=k); e.rectangle(p, fill=k); d.line([x+34, y, x+34, y+34], fill='#121a30', width=2); e.line([x+34, y, x+34, y+34], fill='#000', width=2)
    im.save(D+f'fac{n}.png'); em.save(D+f'face{n}.png')
for n in (0, 1): facade(n, n+5)
FM = []
for n in (0, 1):
    m = mat(f'y_fac{n}', '#ffffff', .8, img=D+f'fac{n}.png'); nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(D+f'face{n}.png'); uv = [x for x in nt.nodes if x.type == 'UVMAP'][0]; b = nt.nodes['Principled BSDF']; nt.links.new(uv.outputs[0], t.inputs[0]); nt.links.new(t.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.6; FM.append(m)
def tower(x, y, w, dp, h, rz, n, num):
    M = T(x, y, 0, rz)
    for s_ in (-1, 1): grid(1, 1, lambda u, v: tuple(M @ Vector(((u-.5)*w*-s_, s_*dp/2, v*h))), FM[n], 'y', uvs=True, smooth=0)
    for s_ in (-1, 1): grid(1, 1, lambda u, v: tuple(M @ Vector((s_*w/2, (u-.5)*dp*s_, v*h))), dark, 'y', smooth=0)
    p = M @ Vector((0, 0, 0)); bm = rbox_bm(w+.6, dp+.6, .8, .1, 2); finish(bm, 'top', conc, 'y', M=M @ Matrix.Translation((0, 0, h))); cap(p.x, p.y, h+.7, w+.5, dp+.5, .9, rz, seed=x, r=.5)
for i, a in enumerate(((-34, 24, 18, 8, 42, 25), (-10, 40, 20, 8, 46, 4), (16, 39, 20, 8, 40, -8), (38, 22, 18, 8, 44, -35), (-42, -4, 18, 8, 38, 70), (45, -6, 18, 8, 42, -80))): tower(*a, i % 2, i)
json.dump({'circles': CO, 'lamps': LP, 'start': [0, 8.3]}, open(os.path.join(os.path.dirname(__file__), '../assets/yard.json'), 'w'), separators=(',', ':'))
o = join(list(bl.OBJS), 'yard'); print('yard tris', sum(len(p.vertices)-2 for p in o.data.polygons), len(o.data.materials))
# 구석 그늘(AO)을 꼭짓점 색으로 굽기
s = bpy.context.scene; bpy.ops.mesh.primitive_plane_add(size=120); g = bpy.context.object; g.name = 'gnd'
s.world = bpy.data.worlds.new('w'); s.world.light_settings.distance = 1.6; s.render.engine = 'CYCLES'; s.cycles.samples = 48; s.render.threads_mode = 'FIXED'; s.render.threads = 2
ca = o.data.color_attributes.new('AO', 'BYTE_COLOR', 'POINT'); o.data.color_attributes.active_color = ca; o.data.attributes.active_color_name = 'AO'; o.data.color_attributes.render_color_index = 0
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
bpy.data.objects.remove(g)
for m in o.data.materials:   # 내보내기에 색 속성이 실리도록 재질에 곱하기로 물린다
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; v = nt.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'AO'; i = b.inputs['Base Color']; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
    if i.is_linked: nt.links.new(i.links[0].from_socket, mx.inputs[6])
    else: mx.inputs[6].default_value = i.default_value
    nt.links.new(v.outputs[0], mx.inputs[7]); nt.links.new(mx.outputs[2], i)
bpy.ops.wm.save_as_mainfile(filepath=S+'/yard.blend'); bpy.ops.export_scene.gltf(filepath=S+'/yard_raw.glb', export_apply=False, export_yup=True, export_vertex_color='MATERIAL')
