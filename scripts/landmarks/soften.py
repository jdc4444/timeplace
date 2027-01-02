"""Run by Blender: blender -b --factory-startup -P soften.py -- in.glb out.gz triangles [colors]
An open model made light: fewer triangles, and one color a triangle read from its picture. Units and axes stay its own, z up."""
import bpy, sys, json, gzip, math
import numpy as np
src, out, want, colors = (sys.argv[sys.argv.index('--') + 1:] + ['10'])[:4]; want, colors = int(want), int(colors)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
pix = {}
def image(mat):
    """The color of a material: a picture as an array, or one color."""
    if mat is None: return None, (.8, .8, .8)
    if mat.name in pix: return pix[mat.name]
    b = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if mat.use_nodes else None; img = None; c = tuple(b.inputs['Base Color'].default_value)[:3] if b else (.8, .8, .8)
    todo = [b.inputs['Base Color']] if b else []
    while todo:
        s = todo.pop()
        for l in s.links:
            if l.from_node.type == 'TEX_IMAGE' and l.from_node.image: img = l.from_node.image
            else: todo += list(l.from_node.inputs)
    if img is None and mat.use_nodes: img = next((n.image for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and not b), None)
    a = None
    if img and img.size[0]: a = np.empty(img.size[0] * img.size[1] * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(img.size[1], img.size[0], 4)[:, :, :3]
    else: c = tuple(v ** (1 / 2.2) for v in c)
    pix[mat.name] = (a, c); return pix[mat.name]
obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']; total = sum(len(o.data.polygons) for o in obs); tris = []
for o in obs: o.data = o.data.copy()
if len(obs) > 60 or (total > want and len(obs) > 1):
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); obs = [obs[0]]
for o in obs:
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    if total > want:
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=max(o.dimensions) / max(o.matrix_world.median_scale, 1e-9) * (1e-3 if want < 20000 and total > 400000 else 1e-4)); bpy.ops.object.mode_set(mode='OBJECT')
        print('WELD', len(o.data.vertices), len(o.data.polygons), sum(1 for e in o.data.edges if e.is_loose))
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = max(.0005, want / total); m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    me = o.data; me.calc_loop_triangles(); uv = me.uv_layers.active; mw = np.array(o.matrix_world); flip = np.linalg.det(mw[:3, :3]) < 0
    v = np.array([p.co for p in me.vertices]) @ mw[:3, :3].T + mw[:3, 3] if len(me.vertices) else []
    for t in me.loop_triangles:
        a, c = image(me.materials[t.material_index] if t.material_index < len(me.materials) else None)
        if a is not None and uv:
            q = np.array([uv.data[l].uv for l in t.loops]); m = q.mean(0); h, w = a.shape[:2]; c = np.mean([a[int((p[1] % 1) * h) % h, int((p[0] % 1) * w) % w] for p in (m, *(m * .5 + r * .5 for r in q))], axis=0)
        i, j, k = t.vertices; tris.append([v[i], v[k], v[j]] if flip else [v[i], v[j], v[k]]); tris[-1].append(c)
P = np.array([np.r_[t[0], t[1], t[2]] for t in tris]); C = np.array([t[3] for t in tris], float)
# A few colors stand for all
rng = np.random.default_rng(1); mid = C[rng.choice(len(C), min(colors, len(C)), replace=False)]
for _ in range(20):
    near = np.argmin(((C[:, None] - mid[None]) ** 2).sum(2), axis=1); mid = np.array([C[near == i].mean(0) if (near == i).any() else mid[i] for i in range(len(mid))])
hexes = ['#%02x%02x%02x' % tuple(int(max(0, min(1, x)) * 255) for x in m) for m in mid]
gzip.open(out, 'wt').write(json.dumps([[*(round(float(x), 5) for x in p), hexes[n]] for p, n in zip(P, near)]))
print('SOFT', out, len(P), P.reshape(-1, 3).min(0).round(2), P.reshape(-1, 3).max(0).round(2), hexes)
