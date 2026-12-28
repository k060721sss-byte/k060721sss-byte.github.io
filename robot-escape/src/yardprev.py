import bpy, math, sys, os; from mathutils import Vector
S = '/tmp/claude-0/s/183381342805/scratchpad'; bpy.ops.wm.open_mainfile(filepath=S+'/yard.blend'); s = bpy.context.scene
W = s.world; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.09, .14, .3, 1); W.node_tree.nodes['Background'].inputs[1].default_value = 1
bpy.ops.mesh.primitive_plane_add(size=120); g = bpy.context.object; g.data.materials.append(bpy.data.materials['snow'])
for p in ((-3.05, -3.25, 2.9), (4.53, 3.23, 2.9), (0, -9, 2.3)): d = bpy.data.lights.new('l', 'POINT'); d.energy = 160; d.color = (1, .72, .38); d.shadow_soft_size = .1; o = bpy.data.objects.new('l', d); o.location = p; s.collection.objects.link(o)
s.render.engine = 'CYCLES'; s.cycles.samples = 20; s.cycles.use_denoising = True; s.render.threads_mode = 'FIXED'; s.render.threads = 2; s.view_settings.view_transform = 'AgX'; s.view_settings.exposure = 1; s.render.resolution_x = 800; s.render.resolution_y = 450
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(c); s.camera = c; c.data.angle = 1.2; a, b = Vector((-.5, -8, .7)), Vector((1, 4, .9)); c.location = a; c.rotation_euler = (b-a).to_track_quat('-Z', 'Y').to_euler(); s.render.filepath = S+'/pv/yard.png'; bpy.ops.render.render(write_still=True)
