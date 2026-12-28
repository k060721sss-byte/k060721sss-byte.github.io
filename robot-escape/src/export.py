import bpy; S = '/tmp/claude-0/s/183381342805/scratchpad'
bpy.ops.wm.open_mainfile(filepath=S+'/house_uv.blend'); bpy.data.objects.remove(bpy.data.objects['needles_only'])
for o in bpy.data.objects:
    if o.type == 'MESH':
        for a in ('lw',):
            if a in o.data.attributes: o.data.attributes.remove(o.data.attributes[a])
        if 'LM' in o.data.uv_layers: o.data.uv_layers.active = o.data.uv_layers['UVMap']; o.data.uv_layers['UVMap'].active_render = True
        for k in list(o.keys()): del o[k]
print({o.name: [u.name for u in o.data.uv_layers] for o in bpy.data.objects if o.type == 'MESH'})
bpy.ops.export_scene.gltf(filepath=S+'/house_raw.glb', export_apply=False, export_yup=True, export_vertex_color='MATERIAL', export_image_quality=92)
