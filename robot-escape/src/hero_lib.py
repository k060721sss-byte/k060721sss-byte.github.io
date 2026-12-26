"""주인공(로봇·고양이) 공용 도구: 메시 만들기, 재질, 미리보기 렌더, GLB 내보내기."""
import bpy, math, os, subprocess, sys
import numpy as np
from mathutils import Vector, Matrix

SCR = '/tmp/claude-0/s/183381342805/scratchpad'
PREV = SCR + '/prev_hero'
TMP = SCR + '/hero_tmp'
HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.normpath(os.path.join(HERE, '..', 'assets'))
GLTF_NODE = SCR + '/web/node_modules'
for d in (PREV, TMP):
    os.makedirs(d, exist_ok=True)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.unit_settings.system = 'METRIC'
    return s


def srgb(h, a=1.0):
    """'#rrggbb' → 선형 RGBA"""
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in c) + (a,)


def lin2srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= .0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - .055)


def srgb2lin(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= .04045, x / 12.92, np.power((x + .055) / 1.055, 2.4))


def mesh_obj(name, verts, faces, mat=None, smooth=True, uvs=None, parent=None, loc=None, sharp=None):
    """uvs: 정점별 (N,2) 또는 루프별 (L,2)"""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(int(i) for i in f) for f in faces])
    me.validate(clean_customdata=False)
    me.update()
    if smooth:
        me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    if uvs is not None:
        uvs = np.asarray(uvs, np.float32)
        lay = me.uv_layers.new(name='UVMap')
        li = np.empty(len(me.loops), int)
        me.loops.foreach_get('vertex_index', li)
        data = uvs if len(uvs) == len(li) and len(uvs) != len(me.vertices) else uvs[li]
        lay.data.foreach_set('uv', data.astype(np.float32).ravel())
    if sharp is not None:
        me.set_sharp_from_angle(angle=math.radians(sharp))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if mat:
        me.materials.append(mat)
    if parent:
        ob.parent = parent
    if loc is not None:
        ob.location = loc
    return ob


def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    o.data.name = name
    return o


def bsdf(mat):
    return next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')


def material(name, color=(.8, .8, .8, 1), rough=.5, metal=0., emit=None, emit_s=0., alpha=None, coat=0., coat_r=.05, spec=.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = bsdf(m)
    b.inputs['Base Color'].default_value = color
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Specular IOR Level'].default_value = spec
    if emit:
        b.inputs['Emission Color'].default_value = emit
        b.inputs['Emission Strength'].default_value = emit_s
    if coat:
        b.inputs['Coat Weight'].default_value = coat
        b.inputs['Coat Roughness'].default_value = coat_r
    if alpha is not None:
        b.inputs['Alpha'].default_value = alpha
    return m


def image_from(arr, name, srgb_space=True):
    """arr: (H,W,3|4) 0..1, 위가 첫 줄. PNG로 저장해 불러온다."""
    from PIL import Image
    p = f'{TMP}/{name}.png'
    a = (np.clip(arr, 0, 1) * 255 + .5).astype(np.uint8)
    Image.fromarray(a).save(p)
    im = bpy.data.images.load(p, check_existing=False)
    im.name = name
    im.colorspace_settings.name = 'sRGB' if srgb_space else 'Non-Color'
    return im


def tex_node(mat, image):
    n = mat.node_tree.nodes.new('ShaderNodeTexImage')
    n.image = image
    return n


def use_base_tex(mat, image, alpha=False):
    b = bsdf(mat)
    n = tex_node(mat, image)
    mat.node_tree.links.new(n.outputs['Color'], b.inputs['Base Color'])
    if alpha:
        mat.node_tree.links.new(n.outputs['Alpha'], b.inputs['Alpha'])
    return n


def use_orm_tex(mat, image):
    """R=AO(내보낼 때만 쓰임) G=거칠기 B=금속"""
    nt = mat.node_tree
    b = bsdf(mat)
    n = tex_node(mat, image)
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(n.outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs['Green'], b.inputs['Roughness'])
    nt.links.new(sep.outputs['Blue'], b.inputs['Metallic'])
    g = bpy.data.node_groups.get('glTF Material Output')
    if not g:
        g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
        g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    gn = nt.nodes.new('ShaderNodeGroup')
    gn.node_tree = g
    nt.links.new(sep.outputs['Red'], gn.inputs['Occlusion'])
    return n


# ---------------------------------------------------------------- 잡음
def _hash(ix, iy, iz, seed):
    h = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + iz.astype(np.int64) * 2147483647 + seed * 1274126177) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return ((h ^ (h >> 16)) & 0xffffff) / 0xffffff


def vnoise(p, seed=0):
    """값 잡음 0..1, p: (...,3)"""
    p = np.asarray(p, np.float64)
    i = np.floor(p).astype(np.int64)
    f = p - i
    f = f * f * f * (f * (f * 6 - 15) + 10)
    r = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                r = r + w * _hash(i[..., 0] + dx, i[..., 1] + dy, i[..., 2] + dz, seed)
    return r


def fbm(p, seed=0, oct=4, gain=.5):
    p = np.asarray(p, np.float64)
    a, s, t = 1., 0., 0.
    for o in range(oct):
        s = s + a * vnoise(p * 2 ** o, seed + o * 17)
        t += a
        a *= gain
    return s / t


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- 미리보기
def studio(target=(0, 0, .05), size=.4, ground=True, ground_z=0., world=(.010, .016, .040)):
    s = bpy.context.scene
    for o in [o for o in s.objects if o.get('studio') and o.name != '_cam']:
        bpy.data.objects.remove(o)
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.render.threads_mode = 'FIXED'
    s.render.threads = 2
    s.cycles.use_denoising = True
    s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.max_bounces = 6
    s.cycles.caustics_reflective = False
    s.cycles.caustics_refractive = False
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.view_settings.exposure = 0.0
    w = bpy.data.worlds.new('w')
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (*world, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
    T = Vector(target)
    k = size / .4

    def area(name, loc, sz, power, col):
        l = bpy.data.lights.new(name, 'AREA')
        l.shape = 'DISK'
        l.size = sz * k
        l.energy = power * k * k
        l.color = col
        o = bpy.data.objects.new(name, l)
        o.location = T + Vector(loc) * k
        o.rotation_euler = (T - o.location).to_track_quat('-Z', 'Y').to_euler()
        s.collection.objects.link(o)
        o['studio'] = 1
        return o
    area('key', (-.75, -.85, .95), .6, 30, (1, .86, .70))
    area('fill', (1.1, -.6, .45), 1.1, 13, (.60, .74, 1))
    area('rim', (.55, 1.05, .75), .6, 26, (.70, .82, 1))
    area('back', (-.9, .9, .55), .6, 14, (1, .76, .52))
    if ground:
        m = material('_ground', (.030, .042, .085, 1), .5)
        g = mesh_obj('_ground', [(-6, -6, ground_z), (6, -6, ground_z), (6, 6, ground_z), (-6, 6, ground_z)], [(0, 1, 2, 3)], m)
        g['studio'] = 1


def shot(path, cam, target, fov=35, res=(640, 480), samples=40):
    s = bpy.context.scene
    c = bpy.data.objects.get('_cam')
    if not c:
        cd = bpy.data.cameras.new('_cam')
        c = bpy.data.objects.new('_cam', cd)
        s.collection.objects.link(c)
        c['studio'] = 1
        cd.clip_start = .01
    c.data.angle = math.radians(fov)
    c.location = cam
    d = Vector(target) - Vector(cam)
    if abs(d.normalized().z) > .999:
        c.rotation_euler = (0, 0, math.pi)  # 위에서: 뒤에서 앞을 보는 방향이 위
    else:
        c.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    s.camera = c
    s.render.resolution_x, s.render.resolution_y = res
    s.render.resolution_percentage = 100
    s.cycles.samples = samples
    s.render.image_settings.file_format = 'PNG'
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return path


def sheet(paths, out, cols, labels=None):
    from PIL import Image, ImageDraw
    ims = [Image.open(p).convert('RGB') for p in paths]
    w, h = ims[0].size
    rows = (len(ims) + cols - 1) // cols
    S = Image.new('RGB', (cols * w, rows * h))
    for i, im in enumerate(ims):
        S.paste(im, ((i % cols) * w, (i // cols) * h))
        if labels:
            ImageDraw.Draw(S).text(((i % cols) * w + 6, (i // cols) * h + 4), labels[i], fill=(255, 230, 160))
    S.save(out)
    return out


# ---------------------------------------------------------------- 내보내기
def export_glb(path, objs, anim=False, vcol=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.hide_set(False)
        o.select_set(True)
    kw = dict(filepath=path, export_format='GLB', use_selection=True, export_apply=not anim, export_yup=True,
              export_texcoords=True, export_normals=True, export_materials='EXPORT', export_image_format='AUTO',
              export_animations=anim, export_skins=anim, export_morph=False, export_cameras=False, export_lights=False)
    if vcol:
        kw.update(export_vertex_color='NAME', export_vertex_color_name=vcol, export_all_vertex_colors=False)
    else:
        kw.update(export_vertex_color='NONE')
    if anim:
        kw.update(export_animation_mode='ACTIONS', export_force_sampling=True, export_optimize_animation_size=True,
                  export_anim_slide_to_zero=True, export_rest_position_armature=True, export_def_bones=False)
    bpy.ops.export_scene.gltf(**kw)


def pack(src, dst, *args):
    env = dict(os.environ, HERO_NODE_MODULES=GLTF_NODE)
    r = subprocess.run(['node', HERE + '/hero_pack.mjs', src, dst, *args], env=env, capture_output=True, text=True)
    print(r.stdout, r.stderr[-3000:])
    if r.returncode:
        raise SystemExit('pack 실패')
