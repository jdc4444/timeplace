"""OpenStreetMap's buildings and building parts, with their heights, roofs and colors, as one shape (ODbL)."""
import json, math, re
import shapely.geometry as sg
from shapely.ops import polygonize, unary_union
from shape import Shape, calm, color, STUFF, pitched, profile, parts
M = 111320

def meters(t):
    if t is None: return None
    m = re.match(r"\s*(-?[\d.]+)\s*('|ft|feet)?", str(t).replace(',', '.'))
    try: return float(m[1]) * (.3048 if m[2] else 1) if m else None
    except ValueError: return None
def outline(e, at):
    f = lambda g: [((p['lon'] - at[1]) * M * math.cos(math.radians(at[0])), (p['lat'] - at[0]) * M) for p in g]
    try:
        if e['type'] == 'way':
            q = f(e['geometry']); return sg.Polygon(q).buffer(0) if len(q) > 3 and q[0] == q[-1] else None
        if e['type'] == 'relation':
            rings = {}
            for m in e.get('members', []):
                if m['type'] == 'way' and m.get('geometry'): rings.setdefault('inner' if m['role'] == 'inner' else 'outer', []).append(sg.LineString(f(m['geometry'])))
            g = unary_union(list(polygonize(unary_union(rings['outer'])))) if rings.get('outer') else None
            return g.difference(unary_union(list(polygonize(unary_union(rings['inner']))))) if g and rings.get('inner') else g
    except Exception: return None
def read(path, at):
    """Everything with an outline, once each: (outline, tags, id)."""
    seen, out = set(), []
    for e in json.load(open(path)):
        k = e['type'][0] + str(e['id'])
        if k in seen or not e.get('tags'): continue
        seen.add(k); g = outline(e, at)
        if g is not None and g.area > .05: out.append((g, e['tags'], k))
    return out
HIGH = dict(flat=0, skillion=.3, gabled=.45, hipped=.45, pyramidal=.5, cone=.6, dome=.5, onion=.65, round=.35, mansard=.25, gambrel=.5)
ALIAS = {'half-dome': 'dome', 'side_hipped': 'hipped', 'basilical': 'gabled', 'crosspitched': 'hipped', 'many': 'flat', 'circular': 'round', 'spherical': 'dome', 'saltbox': 'gabled', 'hipped-and-gabled': 'hipped', 'pyramid': 'pyramidal', 'conical': 'cone', 'complex': 'flat', 'dutch_gabled': 'mansard', 'quadruple_saltbox': 'hipped'}

def draw(s, g, t, wall='#dcd3c0', roof='#b9b4aa', kind='plain', tall=None, paints=None, least=0):
    """One part. `paints` may change what the map says: old color to new."""
    shape = ALIAS.get(t.get('roof:shape', 'flat'), t.get('roof:shape', 'flat'))
    if shape not in HIGH: shape = 'flat'
    own = color(t.get('building:colour') or t.get('colour'), STUFF.get(t.get('building:material') or t.get('building:facade:material'), None)) or wall
    top = color(t.get('roof:colour'), STUFF.get(t.get('roof:material'), None)) or (roof if shape != 'flat' or 'building:colour' not in t else own)
    own, top = calm(own), calm(top)
    if paints: own, top = paints.get(own, own), paints.get(top, top)
    box = list(g.minimum_rotated_rectangle.exterior.coords) if g.area else []; wide = min(math.dist(box[0], box[1]), math.dist(box[1], box[2]))
    levels = meters(t.get('building:levels')); rh = meters(t.get('roof:height'))
    high = meters(t.get('height')); low = meters(t.get('min_height'))
    if low is None: low = (meters(t.get('building:min_level')) or 0) * 3.3
    if high is None: high = levels * 3.3 + (meters(t.get('roof:levels')) or 0) * 3 if levels else (tall or 7)
    if rh is None: rh = (meters(t.get('roof:levels')) or 0) * 3 or HIGH[shape] * wide
    if t.get('roof:angle') and meters(t.get('roof:angle')) and shape in ('gabled', 'hipped', 'skillion'): rh = math.tan(math.radians(min(75, meters(t['roof:angle'])))) * wide * (1 if shape == 'skillion' else .5)
    rh = max(0, min(rh, high - low)) if shape != 'flat' else 0
    if high - low < .05: return
    eave = high - rh
    if kind == 'windows' and eave - low < 15: kind = 'plain'  # the engine gives a low wall a shop front
    g = g.simplify(.12 if g.area > 30 else .07 if g.area > 1.2 else .03)
    if least and g.area * (high - low) < least: return
    for p in parts(g):
        if eave > low + .02: s.walls(p, low, eave, own, kind)
        if low > .5: s.flat(p, low, own, up=False)
        if rh < .05: s.flat(p, high, top)
        elif shape == 'skillion': lean(s, p, eave, rh, top, own, t.get('roof:direction') or t.get('direction'), kind)
        else: pitched(s, p, eave, rh, top, shape, own, 'across' if t.get('roof:orientation') == 'across' else None if shape not in ('gabled', 'round', 'hipped') else ridge(t), kind)
POINTS = {n: i * 22.5 for i, n in enumerate('N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split())}
def bearing(d): return None if d is None else POINTS.get(str(d).upper(), meters(d))
def ridge(t): d = bearing(t.get('roof:direction')); return None if d is None else d + 90
def lean(s, p, z, h, top, own, to, kind):
    """A single slope, down towards `to`."""
    d = bearing(to)
    if d is None: return pitched(s, p, z, h, top, 'skillion', own, None, kind)
    w = (-math.sin(math.radians(d)), -math.cos(math.radians(d))); far = [x * w[0] + y * w[1] for x, y, *_ in p.exterior.coords]; a, b = min(far), max(far)
    f = lambda x, y: z + h * (x * w[0] + y * w[1] - a) / max(b - a, .01)
    s.flat(p, f, top); s.walls(p, z, f, own, kind)

def site(path, at, reach=220, keep=None, **look):
    """All that stands within `reach` meters and is drawn in parts, or that `keep` asks for. Gives the shape and the ground it takes."""
    s, all_ = Shape(), read(path, at); near = sg.Point(0, 0).buffer(reach)
    bits = [(g, t, k) for g, t, k in all_ if 'building:part' in t and t['building:part'] != 'no' and g.centroid.within(near)]
    import shapely
    tree = shapely.STRtree([g for g, _, _ in bits]) if bits else None; taken = []; used = set()
    for g, t, k in all_:
        if 'building' not in t or t['building'] == 'no' or 'building:part' in t or not g.intersects(near): continue
        ins = [i for i in tree.query(g) if bits[i][0].representative_point().within(g.buffer(.3)) and g.area > bits[i][0].area * .9] if tree is not None else []
        want = keep(g, t, k) if keep else None
        if want is False: used.update(ins); continue
        covered = sum(bits[i][0].area for i in ins) / g.area
        if not ins and not want: continue
        taken.append(g); tall = meters(t.get('height')) or (meters(t.get('building:levels')) or 0) * 3.3 or None
        base = {a: b for a, b in t.items() if a in ('building:colour', 'roof:colour', 'building:material', 'roof:material')}
        for i in ins:
            if i not in used: used.add(i); draw(s, bits[i][0], {**base, **bits[i][1]}, tall=tall, **look)
        if covered < .55:  # parts over a body that nobody drew as a part of its own
            low = {k_: v for k_, v in t.items() if not k_.startswith('roof:') or not ins}
            if ins:
                floors = [meters(bits[i][1].get('min_height')) for i in ins if meters(bits[i][1].get('min_height'))]
                low['height'] = str(min([tall or 8, *floors]))
            draw(s, g, low, **look)
    for i, (g, t, k) in enumerate(bits):
        if i not in used: taken.append(g); draw(s, g, t, **look)
    return s, parts(unary_union([g.buffer(1) for g in taken]).simplify(.8)) if taken else []
