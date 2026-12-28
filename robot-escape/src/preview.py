import sys, os, bpy, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lights; from mathutils import Vector
S = '/tmp/claude-0/s/183381342805/scratchpad'
bpy.ops.wm.open_mainfile(filepath=S+'/house.blend'); lights.build(); s = bpy.context.scene
s.render.engine = 'CYCLES'; c = s.cycles; c.samples = int(os.environ.get('SPP', '16')); c.use_denoising = True; c.max_bounces = 5; s.render.threads_mode = 'FIXED'; s.render.threads = 1
s.view_settings.view_transform = 'AgX'; s.view_settings.exposure = float(os.environ.get('EV', '1.2')); s.render.resolution_x = 480; s.render.resolution_y = 270; lights.only(os.environ.get('G', 'base,r,g,b').split(','), True)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam; cam.data.angle = math.radians(68); cam.data.clip_start = .02
V = {'kid': ((.35, 1.9, .42), (3.6, 2.4, .2)), 'kid2': ((3.5, 2.6, .5), (.6, 1.2, .3)), 'live': ((4.1, 3.0, .45), (9.0, 1.6, .45)), 'live2': ((8.9, 4.4, .5), (4.6, .9, .3)), 'kit': ((5.2, 4.3, .4), (8.6, 7.4, .5)), 'kit2': ((9.2, 5.9, .45), (4.4, 6.9, .4)), 'hall': ((9.5, 5.85, .4), (14, 5.85, .4)), 'gate': ((12.4, 5.6, .35), (15.3, 5.9, .2)), 'sofa': ((5.6, 1.9, .16), (4.2, .8, .12))}
for k in (sys.argv[1:] or V):
    a, b = V[k]; cam.location = a; cam.rotation_euler = (Vector(b)-Vector(a)).to_track_quat('-Z', 'Y').to_euler(); s.render.filepath = f"{S}/pv/{os.environ.get('P', '')}{k}.png"; bpy.ops.render.render(write_still=True)
