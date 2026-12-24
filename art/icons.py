"""5분만 홈 아이콘 세 개 (우체통·책·현미경). 쓰는 법: python icons.py <이름> <크기px> <샘플수> <나올 폴더>"""
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix, Euler
NAME, PX, SPP, OUT = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
bpy.ops.wm.read_factory_settings(use_empty=True)
import addon_utils; addon_utils.enable('cycles')
sc = bpy.context.scene; R = math.radians

def lin(h): return tuple((lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)((h >> s & 255) / 255) for s in (16, 8, 0)) + (1,)
mats = {}
def mat(h, rough=.42, coat=.25):
    k = (h, rough, coat)
    if k not in mats:
        m = bpy.data.materials.new(hex(h)); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = lin(h); b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat
        b.inputs['Coat Roughness'].default_value = .25; mats[k] = m
    return mats[k]
root = bpy.data.objects.new('root', None); sc.collection.objects.link(root)
def put(me, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0, sub=0, par=None):
    o = bpy.data.objects.new('o', me); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = [R(a) for a in rot]; o.parent = par or root
    me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 6; b.limit_method = 'ANGLE'; b.angle_limit = R(40); b.harden_normals = False
    if sub: o.modifiers.new('s', 'SUBSURF').render_levels = sub
    return o
def bm2(f):
    b = bmesh.new(); f(b); me = bpy.data.meshes.new('m'); b.to_mesh(me); b.free(); return me
def box(w, d, h, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=.06, par=None):
    return put(bm2(lambda b: bmesh.ops.create_cube(b, size=1, matrix=Matrix.Diagonal((w, d, h, 1)))), m, loc, rot, bevel, 0, par)
def cyl(r, h, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=.05, r2=None, par=None):
    return put(bm2(lambda b: bmesh.ops.create_cone(b, cap_ends=True, segments=64, radius1=r, radius2=r if r2 is None else r2, depth=h)), m, loc, rot, bevel, 0, par)
def ball(r, m, loc, par=None, k=(1, 1, 1)):
    return put(bm2(lambda b: bmesh.ops.create_uvsphere(b, u_segments=48, v_segments=24, radius=r, matrix=Matrix.Diagonal((*k, 1)))), m, loc, par=par)
def prism(pts, depth, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=.06, par=None):  # (x, z) 윤곽을 y 방향으로 두껍게
    def f(b):
        a = [b.verts.new((x, -depth / 2, z)) for x, z in pts]; c = [b.verts.new((x, depth / 2, z)) for x, z in pts]; n = len(pts)
        b.faces.new(a); b.faces.new(c[::-1])
        for i in range(n): b.faces.new((a[i], c[i], c[(i + 1) % n], a[(i + 1) % n]))
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
    return put(bm2(f), m, loc, rot, bevel, 0, par)
def tube(pts, r, m, par=None):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 10; cu.use_fill_caps = True; cu.resolution_u = 24
    s = cu.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1)
    for p, c in zip(s.bezier_points, pts): p.co = c; p.handle_left_type = p.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('t', cu); sc.collection.objects.link(o); cu.materials.append(m); o.parent = par or root; return o

RED, DRED, CREAM, INK, YEL, BLUE, GREEN = mat(0xff4d3d), mat(0xc9281f), mat(0xfff6e6, .6, 0), mat(0x1d1b22, .5), mat(0xffd23f), mat(0x3f7cf4), mat(0x35c08a)

def mailbox():
    w, h = 1.5, 1.15
    def arch(w, h, n=28): return [(-w / 2, 0), (w / 2, 0)] + [(w / 2 * math.cos(math.pi * i / n), h + w / 2 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    prism(arch(w, h), 1.25, RED, (0, 0, .75), bevel=.09)                       # 몸통
    prism(arch(w + .2, h), .2, DRED, (0, -.56, .75), bevel=.07)                # 앞 테두리
    prism(arch(w - .16, h - .02), .1, RED, (0, -.66, .84), bevel=.045)         # 앞문
    box(1.04, .1, .24, INK, (0, -.69, 2.02), bevel=.05)                        # 투입구
    e = bpy.data.objects.new('e', None); sc.collection.objects.link(e); e.parent = root; e.location = (.02, -.86, 2.1); e.rotation_euler = (R(-24), R(-5), 0)
    box(.84, .05, .62, CREAM, (0, 0, .16), bevel=.02, par=e)                   # 꽂힌 편지
    prism([(-.4, .45), (.4, .45), (0, .1)], .03, mat(0xf0dcc0, .6, 0), (0, -.035, 0), bevel=.012, par=e)
    ball(.085, RED, (0, -.055, .15), e, (1, .5, 1))
    box(.92, .08, .5, CREAM, (0, -.7, 1.3), bevel=.035)                        # 이름표
    box(.6, .05, .075, RED, (0, -.75, 1.39), bevel=.02); box(.4, .05, .075, RED, (0, -.75, 1.22), bevel=.02)
    box(.62, .62, .7, DRED, (0, 0, .5), bevel=.07); box(1.25, 1.1, .2, INK, (0, 0, .22), bevel=.08)  # 다리·받침
    return (30, 14), 1.0

def book():
    W, D, N = 1.4, 1.75, 40; TH = .3
    def z(t): return TH + .3 * math.sin(math.pi * min(1, t)) ** .75 * (1 - .4 * t) - .1 * (1 - t) ** 8
    for s in (-1, 1):
        pts = [(s * W * i / N, z(i / N)) for i in range(N + 1)]
        prism(pts + [(s * W, .03), (0, .03)], D, CREAM, bevel=.02)             # 종이 묶음
        for k in range(1, 4):                                                  # 종이 결
            q = [(s * (W + .006) * i / N, .03 + (z(i / N) - .03) * k / 4) for i in range(3, N + 1)]
            prism(q + [(x, y - .022) for x, y in q[::-1]], D + .014, mat(0xd8c3a0, .7, 0), bevel=0)
        for r in range(3):                                                     # 글줄 (작게 봐도 보이게 굵게)
            if s < 0 and r < 2: continue
            q = [(s * W * i / N, z(i / N) + .004) for i in range(8, 34 if r < 2 or s < 0 else 23)]
            prism(q + [(x, y + .02) for x, y in q[::-1]], .17, mat(0x5b5766, .7, 0), (0, .5 - r * .48, 0), bevel=0)
        if s < 0:                                                              # 왼쪽 그림 (빨간 단추)
            q = [(s * W * i / N, z(i / N) + .004) for i in range(8, 34)]; prism(q + [(x, y + .025) for x, y in q[::-1]], .78, YEL, (0, .3, 0), bevel=0)
            ball(.27, RED, (-W * .52, .3, z(.52) + .05), k=(1, 1, .75))
        box(W + .17, D + .34, .15, BLUE, (s * (W + .17) / 2, 0, -.045), bevel=.06)
    prism([(-.13, 0), (.13, 0), (.13, -.62), (0, -.46), (-.13, -.62)], .06, RED, (.3, -D / 2 - .19, .1), (8, 0, 0), bevel=.02)  # 책갈피
    return (-20, 40), 1.0

def micro():
    WHT, GRY = mat(0xf4f1fb, .4), mat(0x8d86a3, .4); PUR = mat(0x7a5cf0)
    prism([(-1.0, 0), (1.1, 0), (1.1, .36), (-1.0, .36)], 1.35, PUR, (0, 0, 0), bevel=.13)
    tube([(.72, 0, .25), (1.05, 0, 1.0), (.86, 0, 1.85), (.3, 0, 2.3)], .27, PUR)
    box(1.4, 1.0, .18, INK, (-.12, 0, 1.0), bevel=.05); box(.55, .3, .2, PUR, (.75, 0, 1.0), bevel=.05)
    box(.75, .34, .05, mat(0xbfe9ff, .15, .6), (-.35, -.08, 1.09), bevel=.015); ball(.1, GREEN, (-.37, -.08, 1.13), k=(1, 1, .5))
    e = bpy.data.objects.new('e', None); sc.collection.objects.link(e); e.parent = root; e.location = (-.02, 0, 2.15); e.rotation_euler = (0, R(20), 0)
    cyl(.42, 1.2, WHT, (0, 0, .15), par=e, bevel=.07); cyl(.45, .2, YEL, (0, 0, .28), par=e, bevel=.05)
    cyl(.29, .4, WHT, (0, 0, .92), par=e); cyl(.38, .26, INK, (0, 0, 1.13), par=e, bevel=.06)
    cyl(.19, .32, GRY, (0, 0, -.58), par=e, bevel=.04, r2=.28); cyl(.3, .14, INK, (0, 0, -.44), par=e, bevel=.04)
    cyl(.33, .22, YEL, (.98, -.32, 1.3), (90, 0, 0), bevel=.06); cyl(.14, .3, INK, (.98, -.35, 1.3), (90, 0, 0), bevel=.03)
    return (-14, 14), 1.0

(yaw, pitch), k = {'mailbox': mailbox, 'book': book, 'micro': micro}[NAME]()
root.rotation_euler = (0, 0, R(yaw))
# 카메라: 물건에 맞춰 자동으로 채운다 (직교)
cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam; cd.type = 'ORTHO'
q = Euler((R(90 - pitch), 0, 0)); cam.rotation_euler = q; bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get(); Q = q.to_matrix(); P = []
for o in sc.objects:
    if o.type in ('MESH', 'CURVE'):
        ev = o.evaluated_get(dg); me = ev.to_mesh(); P += [Q.transposed() @ (ev.matrix_world @ v.co) for v in me.vertices]; ev.to_mesh_clear()
lo = [min(p[i] for p in P) for i in range(3)]; hi = [max(p[i] for p in P) for i in range(3)]
cam.location = Q @ Vector(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, hi[2] + 5)); cd.ortho_scale = max(hi[0] - lo[0], hi[1] - lo[1]) * 1.04
mid = Q @ Vector(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2))
def light(d, e, size, col=(1, 1, 1)):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = size; l.color = col; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o)
    o.location = mid + Vector(d); o.rotation_euler = (-Vector(d)).to_track_quat('-Z', 'Y').to_euler()
light((-3.5, -4, 5), 330, 2.2, (1, .96, .9)); light((4.5, -3, 1.5), 110, 4, (.85, .9, 1)); light((1, 4, 4), 200, 3)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.93, .94, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .5
sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.cycles.device = 'CPU'
sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x = sc.render.resolution_y = PX
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = os.path.join(OUT, NAME + '.png')
bpy.ops.render.render(write_still=True)
