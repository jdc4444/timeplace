"""Run by Blender: blender -b --factory-startup -P merlion.py -- out.gz [picture.jpg]
The Merlion, sculpted here: a lion's head with its mane on the scaled, curling body of a fish. 8.6 m high, looking along +x."""
import bpy, sys, math, json, gzip
import numpy as np
from mathutils import Vector, Matrix
a = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True); col = bpy.context.scene.collection
def ball(c, r, turn=0, lean=0, seg=28):
    """An ellipsoid; turn about z and lean about y, in degrees."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=c, rotation=(0, math.radians(lean), math.radians(turn))); bpy.context.object.scale = r if hasattr(r, '__len__') else (r,) * 3
def smooth(p, n):
    p = np.array(p, float); t = np.linspace(0, len(p) - 1, n); out = []
    for x in t:
        i = min(int(x), len(p) - 2); f = x - i; q = [p[max(i - 1, 0)], p[i], p[i + 1], p[min(i + 2, len(p) - 1)]]
        out.append(.5 * (2 * q[1] + (q[2] - q[0]) * f + (2 * q[0] - 5 * q[1] + 4 * q[2] - q[3]) * f * f + (3 * q[1] - q[0] - 3 * q[2] + q[3]) * f ** 3))
    return np.array(out)
def tube(p, n=26, seg=18, flat=1):
    """x, y, z, radius along a line; `flat` narrows it sideways (y)."""
    q = smooth(p, n); v, f = [], []
    for i, (x, y, z, r) in enumerate(q):
        d = Vector(q[min(i + 1, n - 1)][:3] - q[max(i - 1, 0)][:3]).normalized(); s = d.cross(Vector((0, 1, 0))); s = s.normalized() if s.length > .05 else Vector((1, 0, 0)); u = s.cross(d).normalized()
        v += [Vector((x, y, z)) + (s * math.cos(t) + u * math.sin(t) * flat) * max(r, .01) for t in np.linspace(0, 2 * math.pi, seg, endpoint=False)]
    f = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(n - 1) for j in range(seg)] + [tuple(range(seg))[::-1], tuple(range((n - 1) * seg, n * seg))]
    m = bpy.data.meshes.new('t'); m.from_pydata(v, [], f); col.objects.link(bpy.data.objects.new('t', m)); return q
# The body: down the back, round at the foot, and the tail up again in front
spine = [(-.15, 0, 6.1, 1.0), (-.25, 0, 5.1, 1.12), (-.5, 0, 4.0, 1.12), (-.55, 0, 2.9, 1.02), (-.2, 0, 1.95, .88), (.55, 0, 1.55, .7), (1.15, 0, 1.95, .5), (1.3, 0, 2.55, .34)]
body = tube(spine, 50, 30, .9)
for i in range(6, 46):  # its scales, in rows that step like roof tiles
    x, y, z, r = body[i]
    if z > 5.1: continue
    d = Vector(body[i + 1][:3] - body[i - 1][:3]).normalized(); s = d.cross(Vector((0, 1, 0))).normalized(); u = s.cross(d).normalized(); k = max(7, int(r * 15))
    for j in range(k):
        t = 2 * math.pi * (j + .5 * (i % 2)) / k; n = s * math.cos(t) + u * math.sin(t) * .9; p = Vector((x, y, z)) + n * r * .985; w = 2 * math.pi * r / k * .58
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=5, location=p); o = bpy.context.object; o.matrix_world = Matrix.Translation(p) @ (n * .9 - d * .35).to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Diagonal((w, w * 1.15, .09, 1))
for k, h in ((-.75, 1.25), (-.38, 1.6), (0, 1.75), (.38, 1.6), (.75, 1.25)): tube([(1.28, 0, 2.4, .2), (1.3 + .1 * abs(k), k * .6, 2.4 + h * .5, .2), (1.45, k * 1.15, 2.4 + h, .07)], 10, 10)  # the fan of the tail
for s in (-1, 1): tube([(.55, s * .8, 3.6, .2), (.95, s * 1.0, 3.2, .17), (1.15, s * 1.12, 2.65, .05)], 8, 10); tube([(.5, s * .85, 3.3, .17), (.8, s * 1.05, 2.8, .14), (.9, s * 1.15, 2.35, .05)], 8, 10)
# The chest and the head
ball((.15, 0, 4.7), (.85, .98, 1.35), 0, -8, 64); ball((.1, 0, 7.0), (1.2, 1.08, 1.12)); ball((.75, 0, 6.95), (.75, .82, .62))
ball((1.25, 0, 6.72), (.8, .68, .5), 0, 6, 48); ball((1.68, 0, 6.66), (.46, .58, .42), 0, 0, 48); ball((2.02, 0, 6.86), (.17, .3, .17))  # muzzle and nose
for s in (-1, 1):
    ball((1.68, s * .3, 6.48), (.42, .33, .34)); ball((.98, s * .42, 7.42), (.34, .26, .15), s * -18, 14); ball((1.2, s * .4, 7.17), .15); ball((.75, s * .62, 6.5), (.7, .42, .6), s * -12, 0, 48); ball((.1, s * .78, 8.0), (.2, .26, .36), 0, -12)
    for k in (0, 1): tube([(1.62 - k * .32, s * .3, 6.42, .1), (1.66 - k * .32, s * .31, 6.05 + k * .1, .02)], 4, 8)  # teeth
tube([(.95, 0, 7.5, .2), (1.4, 0, 7.15, .17), (1.9, 0, 6.95, .15)], 8, 10)
ball((1.05, 0, 5.74), (.78, .56, .27), 0, 14, 48); ball((1.5, 0, 5.72), (.3, .36, .19)); ball((.55, 0, 5.75), (.6, .7, .42)); ball((1.15, 0, 5.98), (.5, .28, .08), 0, 14)  # lower jaw and tongue
# The mane falls in long locks from the brow over the shoulders
for s in (-1, 1):
    for i in range(9):
        f = i / 8; y0 = .12 + .5 * (1 - f) ; x0 = .8 - 1.2 * f
        out = 1.28 - .72 * f ** 2; back = .68 - 1.85 * f; low = 4.75 - .55 * math.sin(f * 2.6) + (i % 2) * .22
        tube([(x0, s * y0, 8.02 + .1 * math.sin(f * 3), .17), (back * .85 + .05, s * (out * .82), 7.75, .24), (back, s * out, 6.85, .27), (back - .02, s * (out + .1), 5.9, .25), (back + .1, s * (out + .02), 5.2, .19), (back + .18, s * (out + .1), low, .03)], 20, 10)
ball((-.45, 0, 6.5), (1.0, 1.05, 1.5))
for i in range(5): tube([(-.5, (i - 2) * .18, 8.0, .18), (-1.25, (i - 2) * .32, 7.3, .25), (-1.45, (i - 2) * .4, 6.2, .26), (-1.42, (i - 2) * .42, 5.2, .2), (-1.5, (i - 2) * .45, 4.5, .03)], 18, 10)
# The crest of a wave carries it
for r, z, h in ((2.1, .25, .5), (1.75, .7, .42)): ball((0, 0, z), (r, r * .9, h))
for ring, r, z, n in ((0, 1.95, .3, 9), (1, 1.5, .75, 7)):  # curling crests
    for i in range(n):
        t = 2 * math.pi * (i + .5 * ring) / n; u = Vector((math.cos(t), .9 * math.sin(t), 0)); w = Vector((-math.sin(t), .9 * math.cos(t), 0))
        tube([(*(u * r + w * k * .75 * r / 1.9 + Vector((0, 0, z + h))), q) for k, h, q in ((-.9, 0, .22), (-.3, .12, .3), (.25, .34, .26), (.5, .6, .17), (.25, .68, .1), (.12, .52, .05))], 14, 10)
for o in bpy.context.scene.objects: o.select_set(True); bpy.context.view_layer.objects.active = o
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True) if False else None
bpy.ops.object.join(); o = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .034; bpy.ops.object.modifier_apply(modifier='r')
m = o.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = 7; bpy.ops.object.modifier_apply(modifier='s')
m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, 42000 / (2 * len(o.data.polygons))); m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
me = o.data; me.calc_loop_triangles(); v = np.array([p.co for p in me.vertices]); rows = []
for t in me.loop_triangles:
    q = v[list(t.vertices)]; z = q[:, 2].mean(); rows.append([*(round(float(x), 3) for x in q.ravel()), '#d5dcdc' if z < .95 and np.hypot(*q[:, :2].mean(0)) > .9 else '#eeebe2'])
gzip.open(a[0], 'wt').write(json.dumps(rows)); print('MERLION', len(rows), v.min(0), v.max(0))
if len(a) > 1:
    s = bpy.context.scene; s.render.engine = 'BLENDER_WORKBENCH'; s.display.shading.show_cavity = True; s.display.shading.light = 'STUDIO'; s.render.resolution_x, s.render.resolution_y = 620, 800
    for i, (t, r) in enumerate(((-90, .05), (-45, .1), (0, .05))):
        c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); col.objects.link(c); d = Vector((math.cos(math.radians(t)) * math.cos(r), math.sin(math.radians(t)) * math.cos(r), math.sin(r))); c.location = Vector((0, 0, 4.3)) + d * 24; c.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); s.camera = c; s.render.filepath = a[1].replace('.png', f'{i}.png'); bpy.ops.render.render(write_still=True)
