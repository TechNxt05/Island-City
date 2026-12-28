"""Preview pictures of a finished build: python render.py <out> <vehicle> <views>"""
import sys, time, bpy, math
from kit import *
import car, fleet, bikes, special
N_ = sys.argv[2]; BK = bikes.BIKES.get(N_); SX = special.SPECIAL.get(N_); SP = None if BK or SX else dict(car.BASE, **fleet.CARS[N_])
t = time.time(); reset(); P = dict(SX(), solids=(), fit=[], inside=[], glass=[]) if SX else car.build(SP) if not BK else (lambda b: dict(solids=(), body=b[0], fit=[], inside=[], glass=[], wheel=b[1], driver=b[1], r=b[2]))(BK()); print('built', round(time.time() - t, 1), 's')
for o in P['solids']: o.hide_render = True
for k, o in list(bpy.data.objects.items()):
    if o.name.startswith('in') and not o.users_collection: pass
if SX: P['wheel'] = P['front']
keep = {o.name for k in ('body', 'fit', 'inside', 'glass') for o in P[k]} | {P['wheel'].name, P['driver'].name} | ({P['back'].name} if SX else set())
for o in list(bpy.data.objects):
    if o.name not in keep: bpy.data.objects.remove(o)
w = P['wheel']
if SX:
    for fb in ('front', 'back'):
        for s in (1, -1): x, y, z = P['pos'][fb]; q = P[fb].copy(); q.location = (-s * x, y, z); q.rotation_euler = (0, 0, 0 if s > 0 else math.pi); bpy.context.scene.collection.objects.link(q)
    bpy.data.objects.remove(P['back'])
for x, y, r in () if SX else (((0, .74, 0), (0, -.74, 0)) if BK else ((-1, SP['WB_F'], 0), (-1, SP['WB_R'], 0), (1, SP['WB_F'], math.pi), (1, SP['WB_R'], math.pi))): q = w.copy(); q.location = (0, y, P['r']) if BK else (x * SP['TRACK'], y, SP['TYRE']); q.rotation_euler = (0, 0, r); bpy.context.scene.collection.objects.link(q)
bpy.data.objects.remove(w)
def shade(n, metal, rough, coat=0, trans=0, emit=0, col=None):
    m = bpy.data.materials[n]; m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = col or m.diffuse_color; b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat; b.inputs['Transmission Weight'].default_value = trans
    if emit: b.inputs['Emission Color'].default_value = m.diffuse_color; b.inputs['Emission Strength'].default_value = emit
for n in MATS: shade(n, 0, .6)
shade('paint', .5, .35, 1, col=(.32, .012, .015, 1)); shade('chrome', 1, .08); shade('darkchrome', 1, .25); shade('alloy', 1, .25); shade('lampin', 1, .3); shade('tail', 0, .1, 1); shade('bulb', 0, .2, 0, 0, 1.5); shade('disc', 1, .4)
for gn, tint in (('glass', .35), ('lens', .95)):
  m = bpy.data.materials[gn]; m.use_nodes = True; N = m.node_tree; N.nodes.clear(); o_ = N.nodes.new('ShaderNodeOutputMaterial'); mx = N.nodes.new('ShaderNodeMixShader'); tr = N.nodes.new('ShaderNodeBsdfTransparent'); gl = N.nodes.new('ShaderNodeBsdfGlossy'); fr = N.nodes.new('ShaderNodeFresnel'); tr.inputs[0].default_value = (tint, tint, tint, 1); gl.inputs['Roughness'].default_value = .02; N.links.new(fr.outputs[0], mx.inputs[0]); N.links.new(tr.outputs[0], mx.inputs[1]); N.links.new(gl.outputs[0], mx.inputs[2]); N.links.new(mx.outputs[0], o_.inputs[0])
bpy.ops.mesh.primitive_plane_add(size=80); g = bpy.context.object; gm = bpy.data.materials.new('ground'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.12, .12, .125, 1); g.data.materials.append(gm)
S = bpy.context.scene; W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; sk = W.node_tree.nodes.new('ShaderNodeTexSky'); sk.sun_elevation = .7; sk.sun_rotation = 2.4; sk.sun_intensity = .3; W.node_tree.links.new(sk.outputs[0], W.node_tree.nodes['Background'].inputs[0]); W.node_tree.nodes['Background'].inputs[1].default_value = .16
S.render.engine = 'CYCLES'; S.cycles.samples = 8; S.cycles.use_denoising = True; S.cycles.max_bounces = 5; S.render.resolution_x, S.render.resolution_y = 640, 360; S.render.threads_mode = 'FIXED'; S.render.threads = 3; S.view_settings.view_transform = 'AgX'
V = {'bike': ((2.0, 2.0, 1.15), (0, 0, .62)), 'biker': ((-2.1, -1.8, 1.25), (0, 0, .62)), 'tfront': ((5.6, 7.6, 2.6), (0, .2, 1.45)), 'trear': ((-5.6, -7.4, 3.0), (0, -.3, 1.45)), 'front': ((3.6, 5.4, 1.5), (0, .3, .62)), 'side': ((7.6, 0, 1.0), (0, 0, .7)), 'rear': ((-3.6, -5.3, 1.9), (0, -.3, .65)), 'wheel': ((-2.7, 2.6, .8), (-.8, 1.1, .6))}
cam = bpy.data.cameras.new('c'); c = bpy.data.objects.new('c', cam); S.collection.objects.link(c); S.camera = c; cam.lens = 52
for n in sys.argv[3:]:
    a, b = V[n]; c.location = a; c.rotation_euler = (Vector(b) - Vector(a)).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = f'{sys.argv[1]}_{N_}_{n}.png'; bpy.ops.render.render(write_still=True); print(n, round(time.time() - t, 1))
