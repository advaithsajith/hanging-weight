"""Quick QA render of the baked assets: blender -b tools/assets.blend --python tools/preview.py"""
import bpy, os
from math import radians
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
s = bpy.context.scene
pos = {'SM_grader': (9, 0, 0), 'SM_carcass': (9, 0, 2.25), 'SM_body': (9, 0, 2.3), 'SM_barrel': (9, 0, 0), 'SM_shotgun': (-1.3, -2.5, 1.7), 'SM_grinder': (0.6, 0, 0.4), 'SM_cage': (-1.5, 0, 0), 'SM_scale': (0.2, 0, 2.5), 'SM_cart': (2.5, 0, 0.9)}
import math
bpy.data.objects['SM_shotgun'].rotation_euler = (0, 0, math.radians(70)); bpy.data.objects['SM_grinder'].rotation_euler = (math.radians(25), 0, 0); bpy.data.objects['SM_cart'].rotation_euler = (0, 0, math.radians(30)); bpy.data.objects['SM_cage'].rotation_euler = (0, 0, math.radians(25))
for n, p in pos.items(): bpy.data.objects[n].location = p
cam = bpy.data.cameras.new('CAM_qa'); co = bpy.data.objects.new('CAM_qa', cam); s.collection.objects.link(co)
co.location = (0.6, -6.2, 1.25); co.rotation_euler = (radians(90), 0, radians(2)); cam.lens = 42; s.camera = co
for nm, loc, e, col in (('LGT_key', (-2.5, -4, 3.2), 900, (1, 0.92, 0.8)), ('LGT_rim', (2.5, 3, 2.5), 700, (1, 0.15, 0.1))):
    l = bpy.data.lights.new(nm, 'POINT'); l.energy = e; l.color = col; o = bpy.data.objects.new(nm, l); o.location = loc; s.collection.objects.link(o)
s.world = bpy.data.worlds.new('W'); s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[0].default_value = (0.01, 0.01, 0.012, 1)
s.render.engine = 'CYCLES'; s.cycles.samples = 24; s.cycles.use_denoising = False
s.render.resolution_x = 760; s.render.resolution_y = 520; s.render.filepath = os.path.join(ROOT, 'tools', 'qa_assets.png')
bpy.ops.render.render(write_still=True)
