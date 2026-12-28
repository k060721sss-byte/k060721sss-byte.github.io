# 조명 묶음: base(항상) / r(트리·아이방 별) / g(TV·센서등) / b(냉장고)
import bpy, json, os, math
from mathutils import Vector
LVL = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/level.json')))
def lamp(kind, loc, e, col, grp, size=.1, look=None, sy=None, spot=None):
    d = bpy.data.lights.new('L', kind); d.energy = e; d.color = col
    if kind in ('POINT', 'SPOT'): d.shadow_soft_size = size
    if kind == 'SUN': d.angle = size
    if kind == 'SPOT': d.spot_size = math.radians(spot or 100); d.spot_blend = .8
    if kind == 'AREA':
        d.size = size
        if sy: d.shape = 'RECTANGLE'; d.size_y = sy
    o = bpy.data.objects.new('L_'+grp, d); bpy.context.scene.collection.objects.link(o); o.location = loc
    if look is not None: o.rotation_euler = (Vector(look)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o['grp'] = grp; return o
def build():
    W = bpy.data.worlds.new('w'); bpy.context.scene.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.10, .16, .34, 1); W.node_tree.nodes['Background'].inputs[1].default_value = .16
    moon = (.52, .68, 1.0)
    lamp('SUN', (0, 0, 5), 4.2, moon, 'base', .02, look=(.42, 1, 5-.6))                                  # 달빛 창문 무늬
    lamp('AREA', (6.85, -.35, 1.15), 17, (.45, .62, 1.0), 'base', 4.0, look=(6.85, 3, .5), sy=2.0)           # 눈 오는 밤하늘
    lamp('AREA', (1.7, -.3, 1.5), 5, (.45, .62, 1.0), 'base', 1.5, look=(1.8, 3, .3), sy=.95)
    lamp('POINT', (.36, 3.3, .74), 5.5, (1.0, .78, .46), 'base', .14)                                        # 달 무드등
    lamp('POINT', (3.12, .7, .62), 7.5, (1.0, .66, .34), 'base', .1)                                         # 텐트 속
    lamp('AREA', (6.05, 7.66, 1.42), 15, (1.0, .8, .54), 'base', 4.0, look=(6.05, 7.5, 0), sy=.06)           # 싱크대 아래 등
    lamp('POINT', (10.17, 6.4, .33), 1.5, (1.0, .7, .38), 'base', .03)                                       # 복도 취침등
    lamp('AREA', (12.3, 6.44, .02), .55, (1.0, .78, .5), 'base', .8, look=(12.3, 5.6, .0), sy=.02)           # 화장실 문틈
    lamp('AREA', (15.9, 5.62, 1.0), 26, (.62, .78, 1.0), 'base', .7, look=(14.0, 5.75, -.1), sy=1.9)         # 열린 현관 밖
    for i, p in enumerate(LVL['lamps'][::2]): lamp('POINT', (p[0], -p[2], p[1]), 1.5, (1.0, .60, .26), 'r', .03)
    lamp('POINT', (8.72, .52, 1.8), 3.2, (1.0, .72, .36), 'r', .06)
    lamp('AREA', (9.47, 2.68, 1.0), 24, (.75, .88, 1.0), 'g', 1.5, look=(5, 2.3, .3), sy=.85)
    lamp('SPOT', (14.55, 5.85, 2.28), 95, (1.0, .84, .62), 'g', .1, look=(14.5, 5.85, 0), spot=150)
    lamp('AREA', (8.54, 7.5, 1.0), 22, (.95, .98, 1.0), 'b', .42, look=(8.4, 5.2, .1), sy=1.6)
def only(grps, world):
    for o in bpy.context.scene.objects:
        if o.type == 'LIGHT': o.hide_render = o.get('grp') not in grps
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = .16 if world else 0
