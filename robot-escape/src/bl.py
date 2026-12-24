# 블렌더 공용 도구: 둥근 상자, 회전체, 관, 천 같은 걸 월드 좌표로 바로 만든다
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, noise
S = '/tmp/claude-0/s/183381342805/scratchpad'
TEX = S + '/tex/'

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.unit_settings.system = 'METRIC'
    return s

_m = {}
def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return [(x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4) for x in c] + [1]

def small(path, size):
    # 텍스처를 줄여서 저장해 둔다
    import os
    from PIL import Image
    out = f'{S}/tex/{size}_{os.path.basename(path)}'
    if not os.path.exists(out): Image.open(path).convert('RGB').resize((size, size), Image.LANCZOS).save(out, quality=94)
    return out

def mat(name, color='#ffffff', rough=.6, metal=0, diff=None, nor=None, rgh=None, uv=1.0, size=512, nstr=1.0, emit=None, estr=1, alpha=None, img=None, sheen=0, coat=0, tint=False):
    """uv: 텍스처 한 장이 덮는 길이(m)"""
    if name in _m: return _m[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links
    m['uvs'] = uv
    b.inputs['Base Color'].default_value = srgb(color); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    uvn = nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map = 'UVMap'
    def tex(p, cs):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(p, check_existing=True); t.image.colorspace_settings.name = cs
        L.new(uvn.outputs[0], t.inputs[0]); return t
    if img:
        t = tex(img, 'sRGB'); L.new(t.outputs[0], b.inputs['Base Color'])
        if alpha == 'tex': L.new(t.outputs[1], b.inputs['Alpha'])
    if diff:
        t = tex(small(TEX+diff+'_diff.jpg', size), 'sRGB')
        if tint:
            mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
            L.new(t.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = srgb(color); L.new(mx.outputs[2], b.inputs['Base Color'])
        else: L.new(t.outputs[0], b.inputs['Base Color'])
    if nor:
        t = tex(small(TEX+nor+'_nor.jpg', size), 'Non-Color'); n = nt.nodes.new('ShaderNodeNormalMap'); n.uv_map = 'UVMap'; n.inputs[0].default_value = nstr
        L.new(t.outputs[0], n.inputs[1]); L.new(n.outputs[0], b.inputs['Normal'])
    if rgh:
        t = tex(small(TEX+rgh+'_rough.jpg', size), 'Non-Color'); s = nt.nodes.new('ShaderNodeSeparateColor'); L.new(t.outputs[0], s.inputs[0]); L.new(s.outputs[1], b.inputs['Roughness'])
    if emit:
        b.inputs['Emission Color'].default_value = srgb(emit); b.inputs['Emission Strength'].default_value = estr
    if isinstance(alpha, (int, float)): b.inputs['Alpha'].default_value = alpha
    if sheen: b.inputs['Sheen Weight'].default_value = sheen
    if coat: b.inputs['Coat Weight'].default_value = coat
    m.use_backface_culling = False
    _m[name] = m; return m

OBJS = []
def finish(bm, name, m, group, weight=1.0, smooth=35, uvmode='box', M=None):
    if M is not None: bm.transform(M)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    uvl = bm.loops.layers.uv.get('UVMap') or bm.loops.layers.uv.new('UVMap')
    k = 1/(m.get('uvs', 1) or 1)
    if uvmode == 'box':
        for f in bm.faces:
            n = f.normal; ax = max(range(3), key=lambda i: abs(n[i]))
            for l in f.loops:
                c = l.vert.co
                l[uvl].uv = ((c.x, c.y) if ax == 2 else (c.y, c.z) if ax == 0 else (c.x, c.z)); l[uvl].uv *= k
    bm.to_mesh(me); bm.free()
    me.materials.append(m)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    o['g'] = group; o['w'] = weight
    if smooth:
        for p in me.polygons: p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(smooth))
    OBJS.append(o); return o

def T(x=0, y=0, z=0, rz=0, rx=0, ry=0, s=1):
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Rotation(math.radians(ry), 4, 'Y') @ Matrix.Rotation(math.radians(rx), 4, 'X') @ Matrix.Scale(s, 4)

def rbox_bm(sx, sy, sz, r=.01, seg=2, sub=0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    r = min(r, .499*min(sx, sy, sz))
    if r > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    if sub: bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=sub, use_grid_fill=True)
    bmesh.ops.translate(bm, vec=(0, 0, sz/2), verts=bm.verts)
    return bm

def box(x0, x1, y0, y1, z0, z1, m, g, r=.008, seg=2, w=1.0, name='box', rz=0, rx=0, ry=0):
    bm = rbox_bm(x1-x0, y1-y0, z1-z0, r, seg)
    return finish(bm, name, m, g, w, M=T((x0+x1)/2, (y0+y1)/2, z0, rz, rx, ry))

def cushion(cx, cy, z, sx, sy, sz, m, g, puff=.03, r=None, rz=0, rx=0, ry=0, seed=0, w=1.0, wr=.006, M=None):
    bm = rbox_bm(sx, sy, sz, r or min(sx, sy, sz)*.42, 4)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .12], cuts=6, use_grid_fill=True)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    rnd = Vector((seed*3.1, seed*1.7, seed))
    for v in bm.verts:
        u, t, h = v.co.x/(sx/2), v.co.y/(sy/2), (v.co.z-sz/2)/(sz/2)
        f = max(0, 1-u*u)*max(0, 1-t*t)
        v.co.z += h*puff*f
        v.co += Vector(noise.noise_vector(v.co*6+rnd))*wr
    return finish(bm, 'cushion', m, g, w, smooth=60, M=M or T(cx, cy, z, rz, rx, ry))

def lathe(prof, m, g, x=0, y=0, z=0, seg=32, w=1.0, name='lathe', M=None, smooth=40):
    """prof: [(r,z),...]"""
    bm = bmesh.new(); rings = []
    for r, h in prof:
        if r < 1e-5: rings.append([bm.verts.new((0, 0, h))]); continue
        rings.append([bm.verts.new((r*math.cos(2*math.pi*i/seg), r*math.sin(2*math.pi*i/seg), h)) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i+1) % seg
            q = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]; u = []
            [u.append(v) for v in q if v not in u]
            if len(u) > 2: bm.faces.new(u)
    return finish(bm, name, m, g, w, smooth, M=M or T(x, y, z))

def cyl(x, y, z0, z1, r, m, g, seg=20, bev=.004, w=1.0, M=None, r2=None):
    r2 = r if r2 is None else r2; h = z1-z0; b = min(bev, r*.4, abs(h)*.4)
    return lathe([(0, 0), (r-b, 0), (r-b*.3, b*.3), (r, b), (r2, h-b), (r2-b*.3, h-b*.3), (r2-b, h), (0, h)], m, g, x, y, z0, seg, w, 'cyl', M)

def tube(pts, r, m, g, seg=8, w=1.0, closed=False, name='tube', cap=True):
    bm = bmesh.new(); pts = [Vector(p) for p in pts]; n = len(pts); rings = []
    up = Vector((0, 0, 1)); prev = None
    for i, p in enumerate(pts):
        a = pts[(i-1) % n] if closed or i else pts[0]; b = pts[(i+1) % n] if closed or i < n-1 else pts[-1]
        t = (b-a).normalized() if (b-a).length else Vector((0, 0, 1))
        s = t.cross(prev if prev and abs(t.dot(prev)) < .99 else (up if abs(t.z) < .95 else Vector((1, 0, 0)))).normalized(); u = s.cross(t).normalized(); prev = u
        rr = r(i/(n-1)) if callable(r) else r
        rings.append([bm.verts.new(p+(s*math.cos(2*math.pi*k/seg)+u*math.sin(2*math.pi*k/seg))*rr) for k in range(seg)])
    for i in range(n if closed else n-1):
        a, b = rings[i], rings[(i+1) % n]
        for k in range(seg): bm.faces.new((a[k], a[(k+1) % seg], b[(k+1) % seg], b[k]))
    if cap and not closed:
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    return finish(bm, name, m, g, w, 50)

def grid(nx, ny, fn, m, g, w=1.0, thick=0, name='grid', smooth=60, uvs=None):
    """fn(u,v)->(x,y,z), 0..1. uvs=True면 0..1 UV"""
    bm = bmesh.new(); V = [[bm.verts.new(fn(i/nx, j/ny)) for i in range(nx+1)] for j in range(ny+1)]
    uvl = bm.loops.layers.uv.new('UVMap')
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((V[j][i], V[j][i+1], V[j+1][i+1], V[j+1][i]))
            if uvs:
                for l, (a, b) in zip(f.loops, ((i, j), (i+1, j), (i+1, j+1), (i, j+1))): l[uvl].uv = (a/nx, b/ny)
    if thick:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); r = bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    return finish(bm, name, m, g, w, smooth, 'keep' if uvs else 'box')

def decal(p0, du, dv, m, g, name='decal', w=1.0):
    """p0에서 du(가로), dv(세로)로 펼친 그림판. UV 0..1"""
    p0, du, dv = Vector(p0), Vector(du), Vector(dv)
    return grid(1, 1, lambda u, v: p0+du*u+dv*v, m, g, w, name=name, smooth=0, uvs=True)

def ball(x, y, z, r, m, g, seg=20, w=1.0, sx=1, sy=1, sz=1, M=None):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg//2), radius=r); bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    return finish(bm, 'ball', m, g, w, 80, M=M or T(x, y, z))

def join(objs, name):
    objs = [o for o in objs if o]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = name
    return o
