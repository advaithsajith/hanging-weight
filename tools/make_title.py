"""HANGING WEIGHT — the title, built in Blender: steel letters hanging from meat hooks on a rail.

    blender -b --factory-startup --python tools/make_title.py

Renders tools/bakes/title_raw.png (transparent). tools/title_crunch.py turns it into the PS1-sized
assets/ui/title.png used on the title screen and the larger one used on the itch cover.
"""
import bpy, os, random
from math import radians, pi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'tools', 'bakes'); os.makedirs(OUT, exist_ok=True)
random.seed(22)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
scene = bpy.context.scene
col = scene.collection
font = bpy.data.fonts.load(r'C:\Windows\Fonts\impact.ttf')


# ---------------- materials ----------------
def mat(name, base, dark, blood_amt, rough=0.55, metal=0.25, rust=0.5, z0=-0.15, z1=-1.1):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    bsdf = N['Principled BSDF']; bsdf.inputs['Roughness'].default_value = rough; bsdf.inputs['Metallic'].default_value = metal
    tc = N.new('ShaderNodeTexCoord')
    def noise(scale, detail, loc=(0, 0, 0)):
        mp = N.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = loc; L.new(tc.outputs['Object'], mp.inputs['Vector'])
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; L.new(mp.outputs[0], n.inputs['Vector']); return n.outputs[0]
    def ramp(fac, a, b):
        r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = a; r.color_ramp.elements[1].position = b; L.new(fac, r.inputs[0]); return r.outputs[0]
    def mix(fac, c1, c2):
        n = N.new('ShaderNodeMix'); n.data_type = 'RGBA'
        s = {x.identifier: x for x in n.inputs}
        if hasattr(fac, 'links'): L.new(fac, s['Factor_Float'])
        else: s['Factor_Float'].default_value = fac
        for key, c in (('A_Color', c1), ('B_Color', c2)):
            if hasattr(c, 'links'): L.new(c, s[key])
            else: s[key].default_value = (c[0], c[1], c[2], 1)
        return [x for x in n.outputs if x.identifier == 'Result_Color'][0]
    def mul(a, b):
        n = N.new('ShaderNodeMath'); n.operation = 'MULTIPLY'; n.use_clamp = True
        for i, v in enumerate((a, b)):
            if hasattr(v, 'links'): L.new(v, n.inputs[i])
            else: n.inputs[i].default_value = v
        return n.outputs[0]
    paint = mix(noise(3.0, 4.0), base, dark)
    rusted = mix(mul(ramp(noise(5.0, 6.0, (3, 1, 2)), 0.5, 0.66), rust), paint, (0.16, 0.05, 0.015))
    # blood: heavier toward the bottom of each letter (object Z), streaked
    sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs[0])
    mr = N.new('ShaderNodeMapRange'); L.new(sep.outputs['Z'], mr.inputs[0]); mr.inputs[1].default_value = z0; mr.inputs[2].default_value = z1
    mp2 = N.new('ShaderNodeMapping'); mp2.inputs['Scale'].default_value = (9, 9, 0.7); L.new(tc.outputs['Object'], mp2.inputs['Vector'])
    st = N.new('ShaderNodeTexNoise'); st.inputs['Scale'].default_value = 2.2; st.inputs['Detail'].default_value = 2; L.new(mp2.outputs[0], st.inputs['Vector'])
    bmask = mul(mul(ramp(st.outputs[0], 0.42, 0.56), mr.outputs[0]), blood_amt * 2.2)
    colr = mix(bmask, rusted, (0.11, 0.004, 0.006))
    L.new(colr, bsdf.inputs['Base Color'])
    rr = N.new('ShaderNodeMapRange'); L.new(bmask, rr.inputs[0]); rr.inputs[3].default_value = rough; rr.inputs[4].default_value = 0.18; L.new(rr.outputs[0], bsdf.inputs['Roughness'])
    return m

M_BONE = mat('M_title_bone', (0.72, 0.68, 0.56), (0.5, 0.46, 0.36), 0.75, rust=0.25, z0=-0.62, z1=-1.02)
M_RED = mat('M_title_red', (0.36, 0.012, 0.012), (0.12, 0.004, 0.004), 0.5, rough=0.4, metal=0.1, rust=0.35)
M_IRON = mat('M_title_iron', (0.06, 0.055, 0.05), (0.02, 0.02, 0.02), 0.0, rough=0.6, metal=0.8, rust=0.9)


# ---------------- pieces ----------------
def letter(ch, size, material):
    cu = bpy.data.curves.new('T_' + ch, 'FONT'); cu.body = ch; cu.font = font; cu.size = size; cu.extrude = 0.075; cu.bevel_depth = 0.012; cu.bevel_resolution = 1
    cu.align_x = 'CENTER'; cu.align_y = 'TOP'
    ob = bpy.data.objects.new('SM_title_' + ch, cu); col.objects.link(ob); ob.rotation_euler = (radians(90), 0, 0)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.convert(target='MESH'); bpy.ops.object.transform_apply(rotation=True)
    ob.data.materials.append(material)
    return ob

def chain(x, y, z0, z1, parent=None):
    """links from z0 (bottom) up to z1"""
    z, i, obs = z0, 0, []
    while z < z1:
        bpy.ops.mesh.primitive_torus_add(major_radius=0.05, minor_radius=0.013, major_segments=8, minor_segments=5, location=(x, y, z + 0.05), rotation=(radians(90), 0, radians(90) if i % 2 else 0))
        o = bpy.context.object; o.scale.z = 1.0; o.scale.y = 1.25 if not i % 2 else 1.0; o.data.materials.append(M_IRON); obs.append(o); z += 0.082; i += 1
    return obs

def hook(x, y, z):
    """meat hook whose point sits at z, shank rising above it"""
    obs = []
    bpy.ops.mesh.primitive_torus_add(major_radius=0.075, minor_radius=0.017, major_segments=10, minor_segments=5, location=(x, y, z + 0.075), rotation=(radians(90), 0, 0))
    o = bpy.context.object; o.data.materials.append(M_IRON); obs.append(o)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.017, depth=0.2, vertices=6, location=(x + 0.075, y, z + 0.17))
    o = bpy.context.object; o.data.materials.append(M_IRON); obs.append(o)
    return obs

def row(word, size, material, top_z, y, gap, rail_z, drop_jit):
    letters = [letter(ch, size, material) for ch in word]
    bpy.context.view_layer.update()
    widths = [l.dimensions.x for l in letters]; total = sum(widths) + gap * (len(word) - 1); x = -total / 2
    for l, w in zip(letters, widths):
        cx = x + w / 2; x += w + gap
        dz = (random.random() - 0.5) * drop_jit; tilt = radians((random.random() - 0.5) * 9)
        # the letter hangs from its top centre
        piv = bpy.data.objects.new('EMPTY_' + l.name, None); col.objects.link(piv); piv.location = (cx, y, top_z + dz + 0.1)
        l.parent = piv; l.location = (0, 0, -0.1)
        parts = hook(0, 0, -0.16) + chain(0.075, 0, 0.08, 0.12)
        for p in parts: p.parent = piv
        piv.rotation_euler = (0, tilt, 0)
        # straight chain from the rail down to the pivot (drawn behind the upper row)
        chain(cx + 0.075, y, top_z + dz + 0.2, rail_z)
        # a drip or two
        for _ in range(random.randint(0, 2)):
            bpy.ops.mesh.primitive_cone_add(vertices=5, radius1=0.02, radius2=0.004, depth=0.1 + random.random() * 0.22, location=(0, 0, 0))
            d = bpy.context.object; d.rotation_euler = (radians(180), 0, 0); d.data.materials.append(M_RED); d.parent = piv
            d.location = ((random.random() - 0.5) * w * 0.7, -0.04, -size * 0.74 - 0.1 - d.dimensions.z / 2)
    return total

RAIL_Z = 3.22
row('HANGING', 1.3, M_BONE, 2.74, 0.0, 0.11, RAIL_Z, 0.1)
row('WEIGHT', 1.7, M_RED, 1.62, 0.22, 0.08, RAIL_Z, 0.16)
bpy.ops.mesh.primitive_cube_add(location=(0, 0.1, RAIL_Z + 0.09)); rail = bpy.context.object; rail.scale = (2.75, 0.09, 0.09); rail.data.materials.append(M_IRON)
for sx in (-1, 1):
    bpy.ops.mesh.primitive_cube_add(location=(sx * 2.6, 0.1, RAIL_Z + 0.3)); b = bpy.context.object; b.scale = (0.05, 0.05, 0.22); b.data.materials.append(M_IRON)

# ---------------- camera, light, render ----------------
cam = bpy.data.cameras.new('CAM_title'); cam.type = 'ORTHO'; cam.ortho_scale = 5.9
co = bpy.data.objects.new('CAM_title', cam); col.objects.link(co); co.location = (0, -12, 1.95); co.rotation_euler = (radians(90), 0, 0); scene.camera = co
def light(name, kind, loc, energy, color, size=2.0, rot=None):
    l = bpy.data.lights.new(name, kind); l.energy = energy; l.color = color
    if kind == 'AREA': l.size = size
    o = bpy.data.objects.new(name, l); o.location = loc; col.objects.link(o)
    if rot: o.rotation_euler = rot
    return o
light('LGT_key', 'AREA', (-2.5, -6, 5.5), 900, (1.0, 0.9, 0.74), 3.0, (radians(52), 0, radians(-22)))
light('LGT_fill', 'AREA', (4, -7, 0.5), 160, (0.6, 0.72, 0.9), 4.0, (radians(84), 0, radians(30)))
light('LGT_under', 'POINT', (0, -2.2, -0.9), 500, (1.0, 0.12, 0.06))
light('LGT_back', 'POINT', (0, 2.5, 2.2), 800, (1.0, 0.1, 0.05))
scene.world = bpy.data.worlds.new('W'); scene.world.use_nodes = True; scene.world.node_tree.nodes['Background'].inputs[0].default_value = (0.004, 0.004, 0.006, 1)
scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = 48
try: scene.cycles.use_denoising = True
except Exception: pass
scene.render.film_transparent = True
scene.render.resolution_x = 1800; scene.render.resolution_y = 1150; scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'
scene.render.filepath = os.path.join(OUT, 'title_raw.png')
bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'tools', 'title.blend'))
print('TITLE DONE')
