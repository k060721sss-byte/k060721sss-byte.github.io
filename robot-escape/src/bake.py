# 빛 굽기.  bake.py uv | bake.py <kid|living|kitchen|hall|probe> <base|r|g|b> 해상도 샘플수
import sys, os, bpy, bmesh, math, numpy as np, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lights
S = '/tmp/claude-0/s/183381342805/scratchpad'; A = sys.argv[1:]; s = bpy.context.scene
os.makedirs(S+'/lm', exist_ok=True)
if A[0] == 'uv':
    bpy.ops.wm.open_mainfile(filepath=S+'/house.blend')
    f = bpy.data.objects['H_free']; keep = [i for i, m in enumerate(f.data.materials) if m.name == 'needles']
    c = f.copy(); c.data = f.data.copy(); c.name = 'needles_only'; bpy.context.scene.collection.objects.link(c)
    bm = bmesh.new(); bm.from_mesh(c.data); bmesh.ops.delete(bm, geom=[x for x in bm.faces if x.material_index not in keep], context='FACES'); bm.to_mesh(c.data); bm.free()
    for g in ('kid', 'living', 'kitchen', 'hall'):
        o = bpy.data.objects['H_'+g]; me = o.data; u = me.uv_layers.new(name='LM'); me.uv_layers.active = u
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, scale_to_bounds=False, correct_aspect=False)
        bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale()
        bm = bmesh.from_edit_mesh(me); L = bm.loops.layers.uv['LM']; w = bm.faces.layers.float['lw']
        for fc in bm.faces:
            k = fc[w]
            for l in fc.loops: l[L].uv *= k
        bmesh.update_edit_mesh(me); t = time.time()
        bpy.ops.uv.pack_islands(rotate=True, rotate_method='AXIS_ALIGNED', scale=True, margin_method='FRACTION', margin=.0022, shape_method='AABB' if len(me.polygons) > 30000 else 'CONVEX')
        bpy.ops.object.mode_set(mode='OBJECT'); q = np.empty(len(me.loops)*2, 'f'); me.uv_layers['LM'].data.foreach_get('uv', q); q = q.reshape(-1, 2)
        area = 0
        for p in me.polygons:
            v = q[p.loop_start:p.loop_start+p.loop_total]; x, y = v[:, 0], v[:, 1]; area += abs(np.dot(x, np.roll(y, 1))-np.dot(y, np.roll(x, 1)))/2
        print(g, 'pack', round(time.time()-t, 1), 's 사용률', round(area, 3), q.min(), q.max())
    bpy.ops.wm.save_as_mainfile(filepath=S+'/house_uv.blend'); sys.exit()
g, grp, res, spp = A[0], A[1], int(A[2]), int(A[3])
bpy.ops.wm.open_mainfile(filepath=S+'/house_uv.blend'); s = bpy.context.scene; lights.build(); lights.only([grp], grp == 'base')
bpy.data.objects['H_free'].hide_render = True; bpy.data.objects['needles_only'].hide_render = False
for m in bpy.data.materials:
    if m.use_nodes and 'Principled BSDF' in m.node_tree.nodes: m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
s.render.engine = 'CYCLES'; c = s.cycles; c.samples = spp; c.use_denoising = False; c.use_adaptive_sampling = False; c.max_bounces = 4; c.diffuse_bounces = 4; c.glossy_bounces = 1; c.transparent_max_bounces = 6; c.caustics_reflective = False; c.sample_clamp_indirect = 3; c.sample_clamp_direct = 12
s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ.get('TH', '4'))
if g == 'probe':
    X0, X1, Y0, Y1 = -.1, 15.5, -.1, 8.1; bm = bmesh.new(); v = [bm.verts.new(p) for p in ((X0, Y0, .22), (X1, Y0, .22), (X1, Y1, .22), (X0, Y1, .22))]; f = bm.faces.new(v); L = bm.loops.layers.uv.new('LM')
    for l, uv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[L].uv = uv
    me = bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free(); m = bpy.data.materials.new('probe'); m.use_nodes = True; me.materials.append(m); o = bpy.data.objects.new('P', me); s.collection.objects.link(o)
    for a in ('visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_shadow'): setattr(o, a, False)
    W_, H_ = res, int(res*8.2/15.6)
else: o = bpy.data.objects['H_'+g]; W_ = H_ = res
img = bpy.data.images.new('bk', W_, H_, float_buffer=True, alpha=False); img.colorspace_settings.name = 'Non-Color'
for m in o.data.materials:
    n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n
    for x in m.node_tree.nodes: x.select = x == n
o.data.uv_layers.active = o.data.uv_layers['LM']; o.data.uv_layers['LM'].active_render = False
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
t = time.time(); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=max(3, res//256), margin_type='EXTEND', use_clear=True, uv_layer='LM')
a = np.empty(W_*H_*4, 'f'); img.pixels.foreach_get(a); a = a.reshape(H_, W_, 4)[:, :, :3]; np.save(f'{S}/lm/{g}_{grp}.npy', a.astype('f2')); print('BAKED', g, grp, res, spp, round(time.time()-t, 1), 's  mean', a.mean(), 'p99.5', np.percentile(a, 99.5))
