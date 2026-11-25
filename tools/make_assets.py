"""HANGING WEIGHT — build the game's character/prop meshes in Blender and bake their textures.

    blender -b --factory-startup --python tools/make_assets.py

Writes assets/models/<name>.json (flat-shaded triangles per part, pivot-relative, three.js axes)
and tools/bakes/m_<name>_raw.png (baked colour x AO). tools/crunch.py then palette-crunches the PNGs.
PSX budgets: Grader ~500 tris / 256px, props 100-300 tris / 128px.
"""
import bpy, bmesh, json, os, random
from math import sin, cos, pi, radians
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_M = os.path.join(ROOT, 'assets', 'models'); OUT_T = os.path.join(ROOT, 'tools', 'bakes')
os.makedirs(OUT_M, exist_ok=True); os.makedirs(OUT_T, exist_ok=True)
random.seed(7)

for o in list(bpy.data.objects): bpy.data.objects.remove(o)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 24

# ------------------------------------------------------------------ node helpers
def N(nt, t, **kw):
    n = nt.nodes.new(t)
    for k, v in kw.items(): setattr(n, k, v)
    return n
def sock(n, ident, outputs=False):
    for s in (n.outputs if outputs else n.inputs):
        if s.identifier == ident: return s
    raise KeyError(ident + ' on ' + n.bl_idname + ': ' + str([s.identifier for s in (n.outputs if outputs else n.inputs)]))
def put(nt, s, v):
    if hasattr(v, 'is_linked') or hasattr(v, 'links'): nt.links.new(v, s)
    else: s.default_value = v
def rgb(nt, c):
    n = N(nt, 'ShaderNodeRGB'); n.outputs[0].default_value = (c[0], c[1], c[2], 1); return n.outputs[0]
def objco(nt): return N(nt, 'ShaderNodeTexCoord').outputs['Object']
def mapping(nt, vec, loc=(0, 0, 0), scale=(1, 1, 1)):
    n = N(nt, 'ShaderNodeMapping'); n.inputs['Location'].default_value = loc; n.inputs['Scale'].default_value = scale
    nt.links.new(vec, n.inputs['Vector']); return n.outputs[0]
def noise(nt, vec, scale, detail=2.0):
    n = N(nt, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    nt.links.new(vec, n.inputs['Vector']); return n.outputs[0]
def ramp(nt, fac, stops):
    n = N(nt, 'ShaderNodeValToRGB'); cr = n.color_ramp
    while len(cr.elements) < len(stops): cr.elements.new(0.5)
    for e, (p, c) in zip(cr.elements, stops):
        e.position = p; e.color = (c, c, c, 1) if isinstance(c, (int, float)) else (c[0], c[1], c[2], 1)
    nt.links.new(fac, n.inputs[0]); return n.outputs[0]
def mix(nt, fac, a, b, blend='MIX'):
    n = N(nt, 'ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = blend
    put(nt, sock(n, 'Factor_Float'), fac); put(nt, sock(n, 'A_Color'), a); put(nt, sock(n, 'B_Color'), b)
    return sock(n, 'Result_Color', True)
def math(nt, op, a, b=0.0):
    n = N(nt, 'ShaderNodeMath'); n.operation = op; put(nt, n.inputs[0], a); put(nt, n.inputs[1], b); n.use_clamp = True; return n.outputs[0]
def sep_z(nt, vec, axis=2):
    n = N(nt, 'ShaderNodeSeparateXYZ'); nt.links.new(vec, n.inputs[0]); return n.outputs[axis]
def zramp(nt, lo, hi, axis=2):
    """0 at height lo, 1 at height hi (object space)"""
    z = sep_z(nt, objco(nt), axis)
    n = N(nt, 'ShaderNodeMapRange'); put(nt, n.inputs[0], z); n.inputs[1].default_value = lo; n.inputs[2].default_value = hi
    return n.outputs[0]
def blob(nt, pos, r):
    v = mapping(nt, objco(nt), loc=(-pos[0] / r, -pos[1] / r, -pos[2] / r), scale=(1 / r, 1 / r, 1 / r))
    g = N(nt, 'ShaderNodeTexGradient'); g.gradient_type = 'SPHERICAL'; nt.links.new(v, g.inputs[0]); return g.outputs[0]
def wave(nt, vec, scale, dist=2.0, direction='Z'):
    n = N(nt, 'ShaderNodeTexWave'); n.wave_type = 'BANDS'; n.bands_direction = direction
    n.inputs['Scale'].default_value = scale; n.inputs['Distortion'].default_value = dist
    nt.links.new(vec, n.inputs['Vector']); return n.outputs[0]

def material(name, build):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = N(nt, 'ShaderNodeOutputMaterial'); bsdf = N(nt, 'ShaderNodeBsdfDiffuse'); nt.links.new(bsdf.outputs[0], out.inputs[0])
    nt.links.new(build(nt), bsdf.inputs['Color']); return m

BLOOD = (0.16, 0.012, 0.012); BLOOD_D = (0.06, 0.004, 0.006)
def with_blood(nt, base, lo, hi, amount=0.5, scale=6.0):
    co = objco(nt)
    m1 = ramp(nt, noise(nt, co, scale, 3.0), [(0.62 - amount * 0.3, 0.0), (0.66 - amount * 0.3, 1.0)])
    m2 = ramp(nt, noise(nt, mapping(nt, co, loc=(3, 1, 7)), scale * 4.5, 1.0), [(0.66, 0.0), (0.7, 1.0)])
    grad = zramp(nt, hi, lo)
    mask = math(nt, 'MAXIMUM', math(nt, 'MULTIPLY', m1, grad), math(nt, 'MULTIPLY', m2, 0.8))
    bl = mix(nt, noise(nt, co, 14.0), rgb(nt, BLOOD), rgb(nt, BLOOD_D))
    return mix(nt, mask, base, bl)
def grime(nt, base, dark, scale=9.0, amt=0.6):
    return mix(nt, math(nt, 'MULTIPLY', ramp(nt, noise(nt, objco(nt), scale, 4.0), [(0.4, 0.0), (0.7, 1.0)]), amt), base, rgb(nt, dark))

MAT = {}
MAT['apron'] = material('M_apron', lambda nt: with_blood(nt, grime(nt, rgb(nt, (0.62, 0.6, 0.52)), (0.3, 0.27, 0.2)), 0.5, 1.7, 0.95, 5.0))
MAT['shirt'] = material('M_shirt', lambda nt: with_blood(nt, grime(nt, rgb(nt, (0.045, 0.05, 0.06)), (0.015, 0.016, 0.018)), 0.9, 1.8, 0.35))
MAT['glove'] = material('M_glove', lambda nt: with_blood(nt, grime(nt, rgb(nt, (0.6, 0.42, 0.03)), (0.25, 0.16, 0.02)), 0.8, 1.25, 1.0, 9.0))
MAT['trouser'] = material('M_trouser', lambda nt: with_blood(nt, grime(nt, rgb(nt, (0.03, 0.03, 0.035)), (0.012, 0.01, 0.01)), 0.1, 0.9, 0.5))
MAT['boot'] = material('M_boot', lambda nt: with_blood(nt, rgb(nt, (0.012, 0.012, 0.014)), 0.0, 0.25, 0.9, 12.0))
def head_mat(nt):
    co = objco(nt)
    paper = mix(nt, noise(nt, mapping(nt, co, scale=(1, 1, 6)), 9.0, 4.0), rgb(nt, (0.42, 0.33, 0.2)), rgb(nt, (0.6, 0.5, 0.34)))
    twine = ramp(nt, wave(nt, co, 4.2, 1.5), [(0.0, 0.0), (0.86, 0.0), (0.93, 1.0)])
    paper = mix(nt, twine, paper, rgb(nt, (0.78, 0.72, 0.56)))
    eyes = math(nt, 'MAXIMUM', blob(nt, (-0.068, -0.245, 1.975), 0.085), blob(nt, (0.072, -0.245, 1.965), 0.075))
    drip = math(nt, 'MULTIPLY', ramp(nt, noise(nt, mapping(nt, co, scale=(22, 22, 1.2)), 3.0, 1.0), [(0.5, 0.0), (0.58, 1.0)]),
                math(nt, 'MULTIPLY', zramp(nt, 1.99, 1.86), ramp(nt, sep_z(nt, co, 1), [(0.3, 1.0), (0.42, 0.0)])))
    stain = ramp(nt, noise(nt, mapping(nt, co, loc=(5, 5, 5)), 5.0, 2.0), [(0.6, 0.0), (0.7, 1.0)])
    c = mix(nt, math(nt, 'MULTIPLY', stain, 0.7), paper, rgb(nt, (0.12, 0.03, 0.025)))
    c = mix(nt, math(nt, 'MULTIPLY', drip, 0.9), c, rgb(nt, (0.07, 0.008, 0.008)))
    return mix(nt, ramp(nt, eyes, [(0.0, 0.0), (0.25, 0.85), (0.55, 1.0)]), c, rgb(nt, (0.012, 0.002, 0.002)))
MAT['head'] = material('M_head', head_mat)
MAT['steel'] = material('M_steel', lambda nt: with_blood(nt, grime(nt, rgb(nt, (0.34, 0.36, 0.37)), (0.1, 0.07, 0.05), 20.0), -5, 5, 0.9, 16.0))
MAT['wood'] = material('M_wood', lambda nt: grime(nt, rgb(nt, (0.17, 0.09, 0.04)), (0.05, 0.02, 0.01), 14.0))
def skin_mat(nt):
    co = objco(nt)
    base = mix(nt, noise(nt, co, 5.0, 3.0), rgb(nt, (0.62, 0.36, 0.3)), rgb(nt, (0.78, 0.58, 0.5)))
    base = mix(nt, math(nt, 'MULTIPLY', ramp(nt, noise(nt, mapping(nt, co, loc=(2, 2, 2)), 3.5, 2.0), [(0.52, 0.0), (0.62, 1.0)]), 0.8), base, rgb(nt, (0.3, 0.05, 0.05)))
    return mix(nt, zramp(nt, -1.5, -2.0), base, rgb(nt, BLOOD))          # blood runs down to the neck
def cut_mat(nt):
    co = objco(nt)
    meat = mix(nt, noise(nt, co, 12.0, 3.0), rgb(nt, (0.2, 0.012, 0.014)), rgb(nt, (0.42, 0.04, 0.04)))
    ribs = ramp(nt, wave(nt, mapping(nt, co, loc=(0, 0, 0.02)), 7.0, 0.6), [(0.0, 0.0), (0.72, 0.0), (0.82, 1.0)])
    spine = ramp(nt, sep_z(nt, mapping(nt, co, scale=(1, 1, 1)), 0), [(0.48, 1.0), (0.5, 0.0), (0.52, 1.0)])   # x≈0 line (coords are 0-centred → remap below)
    c = mix(nt, math(nt, 'MULTIPLY', ribs, 0.7), meat, rgb(nt, (0.55, 0.42, 0.3)))
    return c
MAT['skin'] = material('M_skin', skin_mat)
MAT['cut'] = material('M_cut', cut_mat)
def wrap_mat(nt):
    co = objco(nt)
    film = mix(nt, wave(nt, mapping(nt, co, scale=(0.6, 0.6, 1)), 7.5, 4.0), rgb(nt, (0.3, 0.3, 0.27)), rgb(nt, (0.66, 0.66, 0.6)))
    film = mix(nt, math(nt, 'MULTIPLY', noise(nt, co, 20.0, 2.0), 0.35), film, rgb(nt, (0.85, 0.85, 0.8)))
    seep = math(nt, 'MULTIPLY', ramp(nt, noise(nt, mapping(nt, co, scale=(1, 1, 0.5)), 4.5, 3.0), [(0.46, 0.0), (0.58, 1.0)]), math(nt, 'ADD', zramp(nt, -0.6, -1.9), 0.25))
    return mix(nt, seep, film, mix(nt, noise(nt, co, 9.0), rgb(nt, (0.2, 0.012, 0.014)), rgb(nt, (0.07, 0.006, 0.008))))
MAT['wrap'] = material('M_wrap', wrap_mat)
MAT['rope'] = material('M_rope', lambda nt: mix(nt, wave(nt, objco(nt), 60.0, 0.5), rgb(nt, (0.4, 0.32, 0.18)), rgb(nt, (0.2, 0.15, 0.08))))
def barrel_mat(nt):
    co = objco(nt)
    paint = mix(nt, noise(nt, co, 7.0, 3.0), rgb(nt, (0.03, 0.09, 0.16)), rgb(nt, (0.05, 0.16, 0.26)))
    rust = ramp(nt, noise(nt, mapping(nt, co, loc=(4, 1, 0)), 6.0, 4.0), [(0.5, 0.0), (0.62, 1.0)])
    rust = math(nt, 'MAXIMUM', math(nt, 'MULTIPLY', rust, 0.9), zramp(nt, 0.16, 0.0))
    c = mix(nt, rust, paint, mix(nt, noise(nt, co, 25.0), rgb(nt, (0.2, 0.07, 0.02)), rgb(nt, (0.07, 0.025, 0.01))))
    band = ramp(nt, zramp(nt, 0.5, 0.62), [(0.0, 0.0), (0.02, 1.0), (0.98, 1.0), (1.0, 0.0)])
    return mix(nt, math(nt, 'MULTIPLY', band, 0.85), c, rgb(nt, (0.55, 0.42, 0.03)))
MAT['barrel'] = material('M_barrel', barrel_mat)

# ------------------------------------------------------------------ mesh helpers
class Asset:
    def __init__(self, name, mats):
        self.name = name; self.bm = bmesh.new(); self.mats = mats; self.pivots = {}; self.pnames = []
        self.L = self.bm.faces.layers.int.new('part')
    def part(self, name, pivot):
        if name not in self.pivots: self.pivots[name] = pivot; self.pnames.append(name)
        return self.pnames.index(name)
    def tag(self, faces, part, mat):
        mi = self.mats.index(mat)
        for f in faces: f[self.L] = part; f.material_index = mi
    def loft(self, part, mat, rings, sides=6, rot=0.0, jit=0.0, caps=(True, True)):
        """rings: (z, rx, ry, cx, cy) bottom→top"""
        R = []
        for (z, rx, ry, cx, cy) in rings:
            vs = []
            for i in range(sides):
                a = rot + 2 * pi * i / sides; j = 1 + (random.random() - 0.5) * jit
                vs.append(self.bm.verts.new((cx + cos(a) * rx * j, cy + sin(a) * ry * j, z)))
            R.append(vs)
        fs = []
        for j in range(len(R) - 1):
            for i in range(sides):
                fs.append(self.bm.faces.new((R[j][i], R[j][(i + 1) % sides], R[j + 1][(i + 1) % sides], R[j + 1][i])))
        if caps[0]: fs.append(self.bm.faces.new(R[0][::-1]))
        if caps[1]: fs.append(self.bm.faces.new(R[-1]))
        self.tag(fs, part, mat); return fs
    def box(self, part, mat, c, s):
        hx, hy, hz = s[0] / 2, s[1] / 2, s[2] / 2
        v = [self.bm.verts.new((c[0] + x * hx, c[1] + y * hy, c[2] + z * hz)) for z in (-1, 1) for y in (-1, 1) for x in (-1, 1)]
        idx = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
        fs = [self.bm.faces.new([v[i] for i in q]) for q in idx]; self.tag(fs, part, mat); return fs
    def quadstrip(self, part, mat, rows):
        """rows: list of lists of points, same length; makes a grid"""
        V = [[self.bm.verts.new(p) for p in r] for r in rows]; fs = []
        for j in range(len(V) - 1):
            for i in range(len(V[j]) - 1): fs.append(self.bm.faces.new((V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i])))
        self.tag(fs, part, mat); return fs
    def finish(self):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        me = bpy.data.meshes.new('SM_' + self.name); self.bm.to_mesh(me); self.bm.free()
        ob = bpy.data.objects.new('SM_' + self.name, me); scene.collection.objects.link(ob)
        for m in self.mats: me.materials.append(MAT[m])
        self.ob = ob; return ob

def unwrap(ob, margin=0.03):
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=radians(60), island_margin=margin)
    bpy.ops.object.mode_set(mode='OBJECT')

def bake(ob, size, name):
    img = bpy.data.images.new(name + '_bake', size, size, alpha=False)
    for slot in ob.material_slots:
        nt = slot.material.node_tree; n = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'BAKE'; n.image = img
        for o in nt.nodes: o.select = False
        n.select = True; nt.nodes.active = n
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bs = scene.render.bake; bs.margin = 10; bs.use_pass_direct = False; bs.use_pass_indirect = False; bs.use_pass_color = True
    bpy.ops.object.bake(type='DIFFUSE')
    d = np.array(img.pixels[:], dtype=np.float32).reshape(size, size, 4).copy()
    bpy.ops.object.bake(type='AO')
    ao = np.array(img.pixels[:], dtype=np.float32).reshape(size, size, 4)
    d[..., :3] *= (0.45 + 0.55 * ao[..., :1])
    img.pixels = d.ravel().tolist(); img.filepath_raw = os.path.join(OUT_T, 'm_' + name + '_raw.png'); img.file_format = 'PNG'; img.save()
    print('baked', name, size)

def export(asset):
    ob = asset.ob; me = ob.data; me.calc_loop_triangles()
    uv = me.uv_layers.active.data; part = me.attributes['part'].data
    parts = {n: {'pivot': None, 'p': [], 'n': [], 'uv': []} for n in asset.pnames}
    conv = lambda v: (v[0], v[2], -v[1])
    for n in asset.pnames: parts[n]['pivot'] = [round(x, 4) for x in conv(asset.pivots[n])]
    tris = 0
    for t in me.loop_triangles:
        pn = asset.pnames[part[t.polygon_index].value]; P = parts[pn]; pv = asset.pivots[pn]; nrm = conv(me.polygons[t.polygon_index].normal)
        for li in t.loops:
            co = me.vertices[me.loops[li].vertex_index].co; c = conv((co[0] - pv[0], co[1] - pv[1], co[2] - pv[2]))
            P['p'] += [round(c[0], 4), round(c[1], 4), round(c[2], 4)]; P['n'] += [round(nrm[0], 3), round(nrm[1], 3), round(nrm[2], 3)]
            u = uv[li].uv; P['uv'] += [round(u[0], 4), round(u[1], 4)]
        tris += 1
    with open(os.path.join(OUT_M, asset.name + '.json'), 'w') as f: json.dump({'name': asset.name, 'tris': tris, 'order': asset.pnames, 'parts': parts}, f, separators=(',', ':'))
    print('exported', asset.name, tris, 'tris')

# ------------------------------------------------------------------ THE GRADER  (faces -Y, feet on z=0, ~2.1 m)
g = Asset('grader', ['apron', 'shirt', 'glove', 'trouser', 'boot', 'head', 'steel', 'wood'])
hips = g.part('hips', (0, 0, 1.0))
g.loft(hips, 'trouser', [(0.86, 0.2, 0.14, 0, 0), (1.0, 0.22, 0.155, 0, 0), (1.08, 0.215, 0.15, 0, 0)], 8, pi / 8)
g.quadstrip(hips, 'apron', [[(-0.27, -0.175, 0.5), (-0.09, -0.21, 0.48), (0.09, -0.21, 0.5), (0.27, -0.175, 0.52)],
                            [(-0.26, -0.185, 0.8), (-0.09, -0.215, 0.8), (0.09, -0.215, 0.8), (0.26, -0.185, 0.8)],
                            [(-0.245, -0.165, 1.06), (-0.085, -0.19, 1.06), (0.085, -0.19, 1.06), (0.245, -0.165, 1.06)]])
torso = g.part('torso', (0, 0, 1.04))
g.loft(torso, 'shirt', [(1.02, 0.215, 0.15, 0, 0), (1.25, 0.23, 0.17, 0, -0.01), (1.5, 0.275, 0.185, 0, -0.035), (1.68, 0.3, 0.175, 0, -0.065), (1.77, 0.15, 0.12, 0, -0.08)], 8, pi / 8)
g.quadstrip(torso, 'apron', [[(-0.245, -0.165, 1.04), (-0.085, -0.19, 1.04), (0.085, -0.19, 1.04), (0.245, -0.165, 1.04)],
                             [(-0.24, -0.2, 1.3), (-0.08, -0.225, 1.3), (0.08, -0.225, 1.3), (0.24, -0.2, 1.3)],
                             [(-0.19, -0.235, 1.62), (-0.065, -0.262, 1.62), (0.065, -0.262, 1.62), (0.19, -0.235, 1.62)]])
g.quadstrip(torso, 'apron', [[(-0.19, -0.235, 1.62), (-0.14, -0.245, 1.62)], [(-0.12, -0.16, 1.775), (-0.075, -0.17, 1.775)]])     # neck straps
g.quadstrip(torso, 'apron', [[(0.14, -0.245, 1.62), (0.19, -0.235, 1.62)], [(0.075, -0.17, 1.775), (0.12, -0.16, 1.775)]])
head = g.part('head', (0, -0.08, 1.77))
g.loft(head, 'head', [(1.75, 0.085, 0.09, 0, -0.08), (1.83, 0.135, 0.15, 0.005, -0.085), (1.96, 0.165, 0.175, -0.005, -0.09), (2.07, 0.15, 0.16, 0.01, -0.085), (2.14, 0.085, 0.09, 0.02, -0.07), (2.19, 0.03, 0.03, 0.035, -0.06)], 8, pi / 8, 0.1)
for sx, nm in ((-1, 'R'), (1, 'L')):                      # character's right is -X (it faces -Y)
    x = sx * 0.345
    ua = g.part('uarm' + nm, (x, -0.06, 1.66))
    g.loft(ua, 'shirt', [(1.29, 0.066, 0.066, x, -0.06), (1.48, 0.082, 0.08, x, -0.06), (1.68, 0.09, 0.085, x - sx * 0.02, -0.06)], 6)
    fa = g.part('farm' + nm, (x, -0.06, 1.3))
    g.loft(fa, 'shirt', [(1.12, 0.058, 0.058, x, -0.06), (1.31, 0.068, 0.068, x, -0.06)], 6)
    g.loft(fa, 'glove', [(0.86, 0.045, 0.06, x, -0.07), (0.93, 0.06, 0.075, x, -0.07), (1.03, 0.058, 0.062, x, -0.06), (1.14, 0.068, 0.068, x, -0.06)], 6)
    lx = sx * 0.115
    th = g.part('thigh' + nm, (lx, 0, 1.0))
    g.loft(th, 'trouser', [(0.5, 0.082, 0.085, lx, 0), (0.75, 0.1, 0.105, lx, 0), (1.0, 0.11, 0.115, lx, 0)], 6)
    sh = g.part('shin' + nm, (lx, 0, 0.52))
    g.loft(sh, 'trouser', [(0.3, 0.075, 0.08, lx, 0.005), (0.54, 0.086, 0.09, lx, 0)], 6)
    g.loft(sh, 'boot', [(0.07, 0.085, 0.095, lx, 0), (0.33, 0.092, 0.098, lx, 0.005)], 6)
    g.box(sh, 'boot', (lx, -0.07, 0.055), (0.17, 0.33, 0.11))
# cleaver (right hand): grip along Y, blade forward (-Y) and down
cl = g.part('cleaver', (0, 0, 0))
g.box(cl, 'wood', (0, 0.0, 0), (0.035, 0.15, 0.04))
g.box(cl, 'steel', (0, -0.245, -0.035), (0.012, 0.34, 0.15))
g.box(cl, 'steel', (0, -0.085, -0.005), (0.016, 0.03, 0.07))
# meat hook on a short chain (left hand), dangling in -Z
hk = g.part('hook', (0, 0, 0))
g.box(hk, 'wood', (0, 0, 0), (0.14, 0.035, 0.035))
pts = [(0, 0, 0), (0, 0, -0.34), (0, -0.03, -0.44), (0, -0.09, -0.5), (0, -0.16, -0.48), (0, -0.2, -0.4), (0, -0.2, -0.33)]
for a, b in zip(pts[:-1], pts[1:]):
    c = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
    g.box(hk, 'steel', c, (0.022, abs(b[1] - a[1]) + 0.022, abs(b[2] - a[2]) + 0.022))
g.finish(); unwrap(g.ob, 0.025); bake(g.ob, 256, 'grader'); export(g)

# ------------------------------------------------------------------ PIG CARCASS  (hook at origin, hangs in -Z)
cz = Asset('carcass', ['skin', 'cut', 'steel'])
b = cz.part('body', (0, 0, 0))
fs = cz.loft(b, 'skin', [(-1.98, 0.06, 0.06, 0, -0.01), (-1.9, 0.15, 0.12, 0, -0.01), (-1.6, 0.27, 0.18, 0, 0), (-1.2, 0.32, 0.2, 0, 0), (-0.8, 0.29, 0.18, 0, 0), (-0.5, 0.23, 0.15, 0, 0), (-0.36, 0.2, 0.13, 0, 0)], 8, pi / 8, 0.06)
front = [f for f in fs if f.normal.y < -0.55 and -1.85 < f.calc_center_median().z < -0.45]
if not front:
    cz.bm.normal_update(); front = [f for f in fs if f.normal.y < -0.55 and -1.85 < f.calc_center_median().z < -0.45]
r = bmesh.ops.inset_region(cz.bm, faces=front, thickness=0.035, depth=-0.06, use_even_offset=True)
cz.tag(front, b, 'cut')
for sx in (-1, 1):
    cz.loft(b, 'skin', [(-0.42, 0.085, 0.08, sx * 0.11, 0), (-0.22, 0.055, 0.05, sx * 0.1, 0), (-0.07, 0.03, 0.03, sx * 0.075, 0)], 5)
    cz.box(b, 'skin', (sx * 0.17, -0.2, -1.52), (0.085, 0.3, 0.09))                 # forelegs
cz.box(b, 'steel', (0, 0, -0.07), (0.22, 0.025, 0.025)); cz.box(b, 'steel', (0, 0, -0.035), (0.022, 0.022, 0.07))
cz.finish(); unwrap(cz.ob, 0.03); bake(cz.ob, 128, 'carcass'); export(cz)

# ------------------------------------------------------------------ WRAPPED BODY  (hung by the ankles from origin)
hb = Asset('body', ['wrap', 'rope', 'steel'])
p = hb.part('body', (0, 0, 0))
hb.loft(p, 'wrap', [(-1.0, 0.2, 0.125, 0, 0), (-0.58, 0.135, 0.095, 0, 0.005), (-0.17, 0.09, 0.062, 0, 0), (-0.1, 0.1, 0.07, 0, -0.02)], 8, pi / 8, 0.05)                 # legs bound together
hb.loft(p, 'wrap', [(-1.66, 0.2, 0.12, 0, 0), (-1.5, 0.21, 0.135, 0, -0.01), (-1.22, 0.17, 0.115, 0, 0), (-1.0, 0.2, 0.125, 0, 0)], 8, pi / 8, 0.05)                         # torso
hb.loft(p, 'wrap', [(-1.97, 0.07, 0.08, 0.01, -0.02), (-1.9, 0.105, 0.118, 0.01, -0.02), (-1.78, 0.1, 0.11, 0, -0.01), (-1.7, 0.06, 0.06, 0, 0), (-1.66, 0.07, 0.07, 0, 0)], 6, 0, 0.06)   # head
for sx in (-1, 1):
    hb.loft(p, 'wrap', [(-2.2, 0.035, 0.035, sx * 0.3, -0.05), (-1.95, 0.045, 0.045, sx * 0.285, -0.03), (-1.62, 0.06, 0.06, sx * 0.24, 0)], 5)                              # arms dangling past the head
hb.loft(p, 'rope', [(-0.19, 0.1, 0.075, 0, 0), (-0.13, 0.1, 0.075, 0, 0)], 6)
hb.box(p, 'steel', (0, 0, -0.05), (0.022, 0.022, 0.1))
hb.finish(); unwrap(hb.ob, 0.03); bake(hb.ob, 128, 'body'); export(hb)

# ------------------------------------------------------------------ BARREL
br = Asset('barrel', ['barrel'])
p = br.part('body', (0, 0, 0))
br.loft(p, 'barrel', [(0, 0.28, 0.28, 0, 0), (0.03, 0.3, 0.3, 0, 0), (0.3, 0.29, 0.29, 0, 0), (0.32, 0.305, 0.305, 0, 0), (0.58, 0.305, 0.305, 0, 0), (0.6, 0.29, 0.29, 0, 0), (0.87, 0.3, 0.3, 0, 0), (0.9, 0.28, 0.28, 0, 0)], 8, pi / 8)
br.finish(); unwrap(br.ob, 0.04); bake(br.ob, 128, 'barrel'); export(br)


# ================================================================== second pass: weapon, finale machine, set dressing
MAT['rustm'] = material('M_rustm', lambda nt: mix(nt, ramp(nt, noise(nt, objco(nt), 5.0, 4.0), [(0.42, 0.0), (0.62, 1.0)]), mix(nt, noise(nt, objco(nt), 30.0), rgb(nt, (0.2, 0.21, 0.2)), rgb(nt, (0.32, 0.33, 0.32))), mix(nt, noise(nt, objco(nt), 18.0), rgb(nt, (0.22, 0.07, 0.02)), rgb(nt, (0.08, 0.03, 0.012)))))
MAT['dial'] = material('M_dial', lambda nt: grime(nt, rgb(nt, (0.7, 0.68, 0.58)), (0.3, 0.24, 0.14), 6.0, 0.5))
MAT['gunsteel'] = material('M_gunsteel', lambda nt: grime(nt, rgb(nt, (0.07, 0.075, 0.085)), (0.16, 0.08, 0.04), 22.0, 0.5))
MAT['gore'] = material('M_gore', lambda nt: mix(nt, noise(nt, objco(nt), 16.0, 3.0), rgb(nt, (0.12, 0.008, 0.01)), rgb(nt, (0.38, 0.03, 0.03))))

def remap(faces, f):
    vs = set()
    for fc in faces: vs.update(fc.verts)
    for v in vs: v.co = f(v.co.x, v.co.y, v.co.z)

# ---- SHOTGUN (sawn-off side-by-side; muzzle toward -Y, grip at origin)
sg = Asset('shotgun', ['gunsteel', 'wood'])
p = sg.part('gun', (0, 0, 0))
for sx in (-1, 1):
    fs = sg.loft(p, 'gunsteel', [(0.13, 0.0165, 0.0165, sx * 0.0175, 0.045), (0.56, 0.0165, 0.0165, sx * 0.0175, 0.045)], 6)
    remap(fs, lambda x, y, z: (x, -z, y))
sg.box(p, 'gunsteel', (0, -0.06, 0.04), (0.052, 0.15, 0.062))                    # receiver
sg.box(p, 'gunsteel', (0, -0.02, 0.0), (0.012, 0.07, 0.03))                       # trigger guard
sg.box(p, 'wood', (0, -0.3, 0.018), (0.05, 0.22, 0.034))                          # fore-end
fs = sg.loft(p, 'wood', [(0.0, 0.024, 0.036, 0, 0.035), (0.1, 0.022, 0.034, 0, 0.02), (0.2, 0.026, 0.04, 0, -0.03)], 6)   # sawn grip, drooping
remap(fs, lambda x, y, z: (x, z + 0.015, y))
sg.finish(); unwrap(sg.ob, 0.04); bake(sg.ob, 128, 'shotgun'); export(sg)

# ---- GRINDER: two counter-rotating augers (long axis X), each its own part for spinning
gr = Asset('grinder', ['steel', 'rustm', 'gore'])
for nm, yy in (('augerA', -0.34), ('augerB', 0.34)):
    pa = gr.part(nm, (0, yy, 0))
    fs = gr.loft(pa, 'rustm', [(-1.45, 0.13, 0.13, 0, 0), (1.45, 0.13, 0.13, 0, 0)], 6)
    remap(fs, lambda x, y, z, yy=yy: (z, y + yy, x))
    for i in range(9):
        a = i * 0.9 + (0.4 if nm == 'augerB' else 0); x = -1.25 + i * 0.31
        c = cos(a) * 0.2; s2 = sin(a) * 0.2
        fs = gr.box(pa, 'steel' if i % 3 else 'gore', (x, yy + c, s2), (0.05, 0.17, 0.17))
bed = gr.part('bed', (0, 0, 0))
gr.box(bed, 'gore', (0, 0, -0.26), (3.0, 1.5, 0.08))
gr.finish(); unwrap(gr.ob, 0.03); bake(gr.ob, 128, 'grinder'); export(gr)

# ---- CAGE (holding crate with a door ajar)
cg = Asset('cage', ['rustm'])
p = cg.part('body', (0, 0, 0)); W2, D2, H2 = 0.5, 0.5, 1.35
for x in (-W2, W2):
    for y in (-D2, D2): cg.box(p, 'rustm', (x, y, H2 / 2), (0.045, 0.045, H2))
for z in (0.03, H2):
    cg.box(p, 'rustm', (0, -D2, z), (2 * W2, 0.04, 0.04)); cg.box(p, 'rustm', (0, D2, z), (2 * W2, 0.04, 0.04))
    cg.box(p, 'rustm', (-W2, 0, z), (0.04, 2 * D2, 0.04)); cg.box(p, 'rustm', (W2, 0, z), (0.04, 2 * D2, 0.04))
for i in range(1, 5):
    t = -W2 + i * (2 * W2 / 5)
    cg.box(p, 'rustm', (t, D2, H2 / 2), (0.018, 0.018, H2)); cg.box(p, 'rustm', (-W2, t, H2 / 2), (0.018, 0.018, H2)); cg.box(p, 'rustm', (W2, t, H2 / 2), (0.018, 0.018, H2))
    if i != 2 and i != 3: cg.box(p, 'rustm', (t, -D2, H2 / 2), (0.018, 0.018, H2))
cg.box(p, 'rustm', (0, 0, 0.02), (2 * W2, 2 * D2, 0.025))
cg.finish(); unwrap(cg.ob, 0.03); bake(cg.ob, 64, 'cage'); export(cg)

# ---- HANGING SCALE (top hook at origin; dial faces -Y)
sc = Asset('scale', ['dial', 'rustm', 'gore'])
p = sc.part('body', (0, 0, 0))
sc.box(p, 'rustm', (0, 0, -0.1), (0.02, 0.02, 0.2))
fs = sc.loft(p, 'rustm', [(-0.045, 0.25, 0.25, 0, 0), (0.045, 0.25, 0.25, 0, 0)], 10, pi / 10, 0, (False, False))
remap(fs, lambda x, y, z: (x, z, y - 0.45))
fs = sc.loft(p, 'dial', [(0.0, 0.001, 0.001, 0, 0), (0.0005, 0.225, 0.225, 0, 0)], 10, pi / 10, 0, (False, False))
remap(fs, lambda x, y, z: (x, -0.05 - z, y - 0.45))
fs = sc.loft(p, 'rustm', [(0.0, 0.001, 0.001, 0, 0), (0.0005, 0.25, 0.25, 0, 0)], 10, pi / 10, 0, (False, False))
remap(fs, lambda x, y, z: (x, 0.045 + z, y - 0.45))
sc.box(p, 'gore', (0.07, -0.058, -0.52), (0.022, 0.012, 0.2))                     # needle, past the red line
sc.box(p, 'rustm', (0, 0, -0.84), (0.016, 0.016, 0.3)); sc.box(p, 'rustm', (0, -0.035, -1.0), (0.016, 0.085, 0.016)); sc.box(p, 'rustm', (0, -0.07, -0.965), (0.016, 0.016, 0.07))
sc.finish(); unwrap(sc.ob, 0.04); bake(sc.ob, 64, 'scale'); export(sc)

# ---- MEAT CART (tub trolley)
ct = Asset('cart', ['steel', 'gore', 'rustm'])
p = ct.part('body', (0, 0, 0))
ct.box(p, 'steel', (0, 0, 0.42), (0.9, 0.56, 0.03)); ct.box(p, 'gore', (0, 0, 0.44), (0.84, 0.5, 0.012))
for (cx, cy, sx, sy) in ((0, -0.28, 0.9, 0.025), (0, 0.28, 0.9, 0.025), (-0.45, 0, 0.025, 0.56), (0.45, 0, 0.025, 0.56)): ct.box(p, 'steel', (cx, cy, 0.6), (sx, sy, 0.36))
for x in (-0.4, 0.4):
    for y in (-0.24, 0.24): ct.box(p, 'rustm', (x, y, 0.23), (0.035, 0.035, 0.4)); ct.box(p, 'rustm', (x, y, 0.05), (0.04, 0.1, 0.1))
ct.box(p, 'rustm', (0.52, 0, 0.82), (0.03, 0.5, 0.03)); ct.box(p, 'rustm', (0.5, -0.24, 0.72), (0.03, 0.03, 0.22)); ct.box(p, 'rustm', (0.5, 0.24, 0.72), (0.03, 0.03, 0.22))
ct.finish(); unwrap(ct.ob, 0.03); bake(ct.ob, 64, 'cart'); export(ct)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'tools', 'assets.blend'))
print('ASSETS DONE')
