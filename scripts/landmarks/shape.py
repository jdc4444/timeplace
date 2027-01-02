"""Shapes for landmarks, as triangles with a color and a kind of wall. Lengths are meters: x east, y north, z up.
A shape is written the way OpenCities writes its models (see landmark-models.js)."""
import gzip, json, math
import numpy as np
import shapely.geometry as sg
from shapely.ops import unary_union, split as cut_by
from shapely import constrained_delaunay_triangles

NAMES = dict(white='#eeece6', black='#33312f', grey='#a5a39e', gray='#a5a39e', red='#a8503f', brown='#8a6a4f', beige='#dccfb4', yellow='#dfc27a', green='#6f8f7c', blue='#5b7f9f', gold='#d3aa4c', golden='#d3aa4c',
             silver='#c3c6c7', orange='#cf8a52', pink='#d9a79a', tan='#cdb48c', maroon='#7b3b34', lightgrey='#c9c8c4', lightgray='#c9c8c4', darkgrey='#77757a', darkgray='#77757a', cream='#ece2c8', sandstone='#d6be94', sand='#d9c6a0')
STUFF = dict(sandstone='#d6be94', limestone='#ddd3bd', marble='#efece5', brick='#ab6a52', glass='#a9bfc9', copper='#7fa491', gold='#d3aa4c', concrete='#c4c1ba', stone='#cfc6b4', metal='#aeb3b5', steel='#aeb3b5', wood='#8a6a4f',
             roof_tiles='#a9654c', slate='#6e7278', tile='#a9654c', tiles='#a9654c', plaster='#e6ddca', granite='#b9b2aa', eternit='#9d9b97', lead='#8d9396', bronze='#8a7a52')

def color(text, other=None):
    text = (text or '').strip().lower()
    if text.startswith('#') and len(text) == 4: text = '#' + ''.join(c * 2 for c in text[1:])
    if text.startswith('#') and len(text) == 7: return text
    return NAMES.get(text, NAMES.get(text.replace('light', '').replace('dark', '').strip('_ '), other))

class Shape:
    def __init__(self): self.tris = {}
    def tri(self, a, b, c, paint, kind='plain'): self.tris.setdefault((paint, kind), []).append((a, b, c))
    def quad(self, a, b, c, d, paint, kind='plain'): self.tri(a, b, c, paint, kind); self.tri(a, c, d, paint, kind)
    fine = 1  # steps to a decimeter; 10 for statues and scans, which need their centimeters
    def add(self, other, at=(0, 0, 0), turn=0, size=1):
        """Another shape, grown, turned counterclockwise by degrees and moved."""
        s = np.ones(3) * size; c, n = math.cos(math.radians(turn)), math.sin(math.radians(turn))
        f = lambda p: (p[0] * s[0] * c - p[1] * s[1] * n + at[0], p[0] * s[0] * n + p[1] * s[1] * c + at[1], p[2] * s[2] + at[2])
        for k, list_ in other.tris.items(): self.tris.setdefault(k, []).extend((f(a), f(b), f(c_)) for a, b, c_ in list_)
        return self
    # ---- Outlines raised ----
    def flat(self, poly, z, paint, kind='plain', up=True):
        for p in parts(poly):
            for t in parts(constrained_delaunay_triangles(p)):
                a, b, c = (np.array(q[:2]) for q in list(t.exterior.coords)[:3])
                if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) != up: b, c = c, b
                f = z if callable(z) else (lambda x, y: z)
                self.tri((*a, f(*a)), (*b, f(*b)), (*c, f(*c)), paint, kind)
    def walls(self, poly, low, high, paint, kind='plain'):
        for p in parts(poly):
            p = sg.polygon.orient(p)
            for r in [p.exterior, *p.interiors]:
                q = list(r.coords)
                for (ax, ay, *_), (bx, by, *_) in zip(q, q[1:]):
                    f = (lambda v, x, y: v(x, y) if callable(v) else v)
                    a0, b0, a1, b1 = f(low, ax, ay), f(low, bx, by), f(high, ax, ay), f(high, bx, by)
                    if b1 > b0 + .01: self.tri((ax, ay, a0), (bx, by, b0), (bx, by, b1), paint, kind)
                    if a1 > a0 + .01: self.tri((ax, ay, a0), (bx, by, b1), (ax, ay, a1), paint, kind)
                    if self.dress: self.open_(ax, ay, bx, by, max(a0, b0), min(a1, b1))
    dress = None  # rows of openings that every wall gets: (sill over the wall's foot, width, height, from one to the next, paint), or a function that gives them for a wall's height
    def open_(self, ax, ay, bx, by, low, high):
        long_ = math.hypot(bx - ax, by - ay); u, v = (bx - ax) / max(long_, 1e-9), (by - ay) / max(long_, 1e-9)
        for sill, w, h, step, paint in (self.dress(high - low) if callable(self.dress) else self.dress):
            if low + sill + h > high - .35 or long_ < w * 1.45: continue
            n = max(1, int((long_ - w * .4) / step)); gap = long_ / n
            for i in range(n):
                q = list(arch(gap * (i + .5), low + sill, w, h, steps=4).exterior.coords)[:-1]; q = [(ax + a * u + v * .07, ay + a * v - u * .07, z) for a, z in q]
                for j in range(1, len(q) - 1): self.tri(q[0], q[j], q[j + 1], paint)
    def block(self, poly, low, high, paint, roof=None, kind='plain', under=True):
        self.walls(poly, low, high, paint, kind); self.flat(poly, high, roof or paint)
        if under and low > .5: self.flat(poly, low, paint, up=False)
        return self
    def box(self, x, y, z, w, d, h, paint, turn=0, **more):
        """A box with its foot at z, its middle at x, y."""
        return self.block(rect(x, y, w, d, turn), z, z + h, paint, **more)
    def loft(self, rings, paint, kind='plain', top=True, under=False):
        """A skin over rings of equally many points, from the lowest up."""
        for lo, hi in zip(rings, rings[1:]):
            n = len(lo)
            for i in range(n):
                a, b, c, d = lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]
                if math.dist(a, b) > .01: self.tri(a, b, c, paint, kind)
                if math.dist(c, d) > .01: self.tri(a, c, d, paint, kind)
        for ring, on, flip in ((rings[-1], top, 1), (rings[0], under, -1)):
            m = tuple(np.mean(ring, axis=0))
            if on and math.dist(ring[0], m) > .02:
                for i in range(len(ring)): self.tri(m, *(ring[i], ring[(i + 1) % len(ring)])[::flip], paint, 'plain')
        return self
    def turned(self, x, y, profile, paint, sides=20, kind='plain', turn=0, top=True, squash=1):
        """A body of revolution from (radius, height) pairs, from the bottom up."""
        ang = [2 * math.pi * i / sides + math.radians(turn) for i in range(sides)]
        return self.loft([[(x + r * math.cos(a), y + r * math.sin(a) * squash, z) for a in ang] for r, z in profile], paint, kind, top)
    def dome(self, x, y, z, r, h, paint, sides=24, shape='dome', steps=7):
        return self.turned(x, y, profile(shape, r, h, z, steps), paint, sides)
    def tube(self, points, r, paint, sides=8, kind='plain'):
        """A round bar along a path, its thickness one number or one a point."""
        P = [np.array(p, float) for p in points]; R = r if hasattr(r, '__len__') else [r] * len(P); rings = []; side = None
        for i, p in enumerate(P):
            d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; d /= np.linalg.norm(d) or 1
            side = np.cross(d, [0, 0, 1] if abs(d[2]) < .95 else [0, 1, 0]) if side is None else side - d * np.dot(side, d)
            side /= np.linalg.norm(side); other = np.cross(side, d)
            rings.append([tuple(p + R[i] * (side * math.cos(t) - other * math.sin(t))) for t in np.linspace(0, 2 * math.pi, sides, endpoint=False)][::-1])
        return self.loft(rings, paint, kind, True, True)
    def roof(self, poly, z, h, paint, shape='gabled', wall=None, along=None, over=0, kind='plain'):
        """A pitched roof over an outline. `along` is the compass direction of its ridge, else its long way."""
        for p in parts(poly.buffer(over, join_style=2) if over else poly): pitched(self, p, z, h, paint, shape, wall or paint, along, kind)
        return self
    # ---- Writing ----
    def size(self):
        v = np.array([p for l in self.tris.values() for t in l for p in t]); return v.min(0), v.max(0)
    def count(self): return sum(map(len, self.tris.values()))
    def write(self, path):
        at, corners, faces = {}, [], []
        last = (0, 0, 0)
        for (paint, kind), list_ in self.tris.items():
            out = []
            for t in list_:
                ids = []
                for p in t:
                    k = tuple(int(round(v * 10 * self.fine)) for v in p)
                    if k not in at: at[k] = len(at); corners += [k[0] - last[0], k[2] - last[1], k[1] - last[2]]; last = (k[0], k[2], k[1])
                    ids.append(at[k])
                if len(set(ids)) == 3: out += ids
            if out: faces.append([paint, kind, *out])
        data = json.dumps({'corners': corners, 'faces': faces, **({'fine': self.fine} if self.fine > 1 else {})}, separators=(',', ':')).encode()
        open(path, 'wb').write(gzip.compress(data, 9, mtime=0)); return len(at)

def parts(g): return [] if g.is_empty else [g] if g.geom_type == 'Polygon' else [p for p in getattr(g, 'geoms', []) if p.geom_type == 'Polygon' and p.area > 1e-6]
def rect(x, y, w, d, turn=0):
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    return sg.Polygon([(x + a * w / 2 * c - b * d / 2 * s, y + a * w / 2 * s + b * d / 2 * c) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
def round_(x, y, r, sides=24, turn=0): return sg.Polygon([(x + r * math.cos(2 * math.pi * i / sides + math.radians(turn)), y + r * math.sin(2 * math.pi * i / sides + math.radians(turn))) for i in range(sides)])
def profile(shape, r, h, z, steps=7):
    if shape == 'onion':
        pts = [(1, 0), (1.14, .1), (1.2, .2), (1.15, .31), (1, .42), (.75, .53), (.48, .63), (.26, .73), (.12, .84), (0, 1)]
    elif shape == 'bulb':  # a Mughal or Persian dome, wider than its drum and drawn to a point
        pts = [(1, 0), (1.09, .12), (1.13, .25), (1.1, .38), (1, .5), (.83, .62), (.6, .73), (.36, .83), (.15, .91), (0, 1)]
    elif shape == 'bell':
        pts = [(1, 0), (.98, .05), (.83, .1), (.74, .22), (.68, .38), (.55, .5), (.36, .6), (.24, .68), (.17, .8), (.07, .92), (0, 1)]
    else: pts = [(math.cos(t), math.sin(t)) for t in np.linspace(0, math.pi / 2, steps + 1)]
    return [(max(0, a * r), z + b * h) for a, b in pts]

def frame(p, along=None):
    """The middle of an outline, its ridge's way and the way across it, and half its length and width."""
    box = list(p.minimum_rotated_rectangle.exterior.coords)[:4]; e, f = np.subtract(box[1], box[0]), np.subtract(box[2], box[1])
    u = e if np.hypot(*e) >= np.hypot(*f) else f; u = u / np.hypot(*u)
    if along == 'across': u = np.array([-u[1], u[0]])
    elif along is not None:
        w = np.array([math.sin(math.radians(along)), math.cos(math.radians(along))]); o = np.array([-u[1], u[0]]); u = u if abs(u @ w) >= abs(o @ w) else o
    o = np.array([-u[1], u[0]]); q = np.array(p.exterior.coords)[:, :2]; a, b = q @ u, q @ o
    return (u * (a.max() + a.min()) / 2 + o * (b.max() + b.min()) / 2), u, o, (a.max() - a.min()) / 2, (b.max() - b.min()) / 2
def pieces(p, lines):
    out = [p]
    for l in lines: out = [g for q in out for g in parts(cut_by(q, l))]
    return out

def pitched(s, p, z, h, paint, shape, wall, along, kind):
    p = sg.polygon.orient(p); ring = np.array(p.exterior.coords)[:-1, :2]; c = np.array(p.centroid.coords[0])
    if shape in ('dome', 'onion', 'bulb', 'bell', 'pyramidal', 'cone', 'round_dome'):
        if shape in ('pyramidal', 'cone'): steps = [(1, 0), (0, 1)]
        else: steps = profile(shape, 1, 1, 0, 6)
        if len(ring) > 60: ring = np.array(p.simplify(.3).exterior.coords)[:-1, :2]
        return s.loft([[(*(c + (q - c) * r), z + h * t) for q in ring] for r, t in steps], paint)
    m, u, o, L, W = frame(p, along); line = lambda at, way: sg.LineString([at - way * 9999, at + way * 9999])
    across = lambda x, y: abs((np.array([x, y]) - m) @ o) / max(W, .01); along_ = lambda x, y: L - abs((np.array([x, y]) - m) @ u)
    if shape == 'skillion': f = lambda x, y: z + h * ((np.array([x, y]) - m) @ o + W) / (2 * W); bits = [p]
    elif shape == 'round': f = lambda x, y: z + h * math.sqrt(max(0, 1 - across(x, y) ** 2)); bits = pieces(p, [line(m + o * W * t, u) for t in (-.94, -.8, -.6, -.35, 0, .35, .6, .8, .94)])
    elif shape in ('hipped', 'half-hipped') and len(ring) <= 5 or shape == 'hipped' and p.area > .85 * 4 * L * W:
        f = lambda x, y: z + h * min(1 - across(x, y), max(0, along_(x, y)) / W); diag = [line(m + u * sgn * (L - W), (u * sgn + o * k) / 1.41421356) for sgn in (1, -1) for k in (1, -1)] if L > W * 1.02 else [line(m, (u + o * k) / 1.41421356) for k in (1, -1)]
        bits = pieces(p, [line(m, u), *diag])
    elif shape in ('hipped', 'mansard', 'gambrel', 'half-hipped'):
        # Slopes up from every side to a level top
        inner = p.buffer(-min(W * .45, h * (.5 if shape == 'mansard' else 1.1)), join_style=2)
        if inner.is_empty: return pitched(s, p, z, h, paint, 'pyramidal', wall, along, kind)
        s.flat(inner, z + h, paint); near = lambda x, y: z if p.exterior.distance(sg.Point(x, y)) < .05 or any(r.distance(sg.Point(x, y)) < .05 for r in p.interiors) else z + h
        return s.flat(p.difference(inner), near, paint)
    else: f = lambda x, y: z + h * (1 - across(x, y)); bits = pieces(p, [line(m, u)])
    for b in bits: s.flat(b, f, paint)
    s.walls(unary_union(bits) if shape == 'skillion' else densify(p, bits), z, f, wall, kind)
def densify(p, bits):
    """The outline with a corner wherever a roof's folds meet it."""
    extra = [q for b in bits for q in b.exterior.coords if p.exterior.distance(sg.Point(q)) < .01]; out = []
    ring = list(p.exterior.coords)
    for a, b in zip(ring, ring[1:]):
        on = sorted({(round(math.dist(a, q), 3), q) for q in extra if sg.LineString([a, b]).distance(sg.Point(q)) < .01}); out += [a] + [q for d, q in on if .02 < d < math.dist(a, b) - .02]
    return sg.Polygon(out, p.interiors)

# ---- Pieces many landmarks share ----
def panel(s, poly, at, turn, deep, paint, kind='plain', side=None):
    """An upright sheet: an outline in (along, up), its middle line at `at`, as thick as `deep`."""
    c, n = math.cos(math.radians(turn)), math.sin(math.radians(turn)); z0 = at[2] if len(at) > 2 else 0
    f = lambda u, z, d: (at[0] + u * c - d * n, at[1] + u * n + d * c, z0 + z)
    for p in parts(poly):
        p = sg.polygon.orient(p)
        for t in parts(constrained_delaunay_triangles(p)):
            a, b, e = list(sg.polygon.orient(t).exterior.coords)[:3]
            s.tri(f(*a, -deep / 2), f(*b, -deep / 2), f(*e, -deep / 2), paint, kind); s.tri(f(*a, deep / 2), f(*e, deep / 2), f(*b, deep / 2), paint, kind)
        for r in [p.exterior, *p.interiors]:
            q = list(r.coords)
            for a, b in zip(q, q[1:]): s.quad(f(*a, -deep / 2), f(*a, deep / 2), f(*b, deep / 2), f(*b, -deep / 2), side or paint)
def arch(u, z, w, h, pointed=False, steps=7):
    """An opening: its middle, its sill, its width and height."""
    r = w / 2
    if pointed: top = [(u + r * math.cos(t) * (1 if t < math.pi / 2 else 1), z + h - r * 1.25 + r * 1.25 * math.sin(t) ** .8) for t in np.linspace(0, math.pi, 2 * steps + 1)]
    else: top = [(u + r * math.cos(t), z + h - r + r * math.sin(t)) for t in np.linspace(0, math.pi, steps + 1)]
    return sg.Polygon([(u - r, z), (u + r, z), *top])
def spot(x, y, turn, u, v):
    """A point `u` along and `v` across from x, y."""
    c, n = math.cos(math.radians(turn)), math.sin(math.radians(turn)); return x + u * c - v * n, y + u * n + v * c
def column(s, x, y, z, r, h, paint, sides=10, cap=True):
    s.turned(x, y, [(r, z), (r * .84, z + h * (.94 if cap else 1))], paint, sides)
    if cap: s.turned(x, y, [(r * .9, z + h * .94), (r * 1.3, z + h * .97), (r * 1.3, z + h)], paint, sides)
def temple(s, x, y, z, turn, w, d, n, m, h, paint, steps=3, pediment=True, cella=.55, roof=None, missing=lambda i, j: False, top=2.2, r=None):
    """A temple with n by m columns round it; w goes along `turn`."""
    for i in range(steps): s.box(x, y, z + i * .5, w + (steps - i) * 1.4, d + (steps - i) * 1.4, .5, paint, turn)
    z += steps * .5; r = r or h * .09; a, b = w / 2 - r * 1.4, d / 2 - r * 1.4; full = True
    for i in range(n):
        for j in range(m):
            if i in (0, n - 1) or j in (0, m - 1):
                if missing(i, j): full = False; continue
                column(s, *spot(x, y, turn, -a + 2 * a * i / (n - 1), -b + 2 * b * j / (m - 1)), z, r, h, paint)
    if cella: s.box(x, y, z, w * (1 - .22 * (d / w if w > d else 1)) * .86, d * cella, h, paint, turn)
    if top: s.block(rect(x, y, w, d, turn).difference(rect(x, y, w - r * 5, d - r * 5, turn)) if not full or not roof else rect(x, y, w, d, turn), z + h, z + h + top, paint)
    if roof: s.roof(rect(x, y, w + .8, d + .8, turn), z + h + top, min(w, d) * .14, roof, 'gabled', wall=paint)
    return z + h + top
def eaves(s, x, y, z, w, d, h, paint, turn=0, out=2.2, lift=.9, ridge=.45, gable=True, trim=None):
    """A hall's wide tiled roof with turned-up corners, its ridge along `turn`."""
    def ring(a, b, zz, up):
        q = []
        for (sx, sy), (tx, ty) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
            for k in range(6): t = k / 6; q.append((*spot(x, y, turn, (sx + (tx - sx) * t) * a, (sy + (ty - sy) * t) * b), zz + up * abs(2 * t - 1) ** 3))
        return q
    A, B = w / 2 + out, d / 2 + out; long_ = max(0, A - B) if w >= d else 0
    rows = [(1, 0), (.72, .2), (.45, .46), (.22, .74), (0, 1)]
    rings = [ring(long_ + (A - long_) * (k if not gable else max(k, .42 if t > .46 else k)), B * max(k, .004), z + h * t, lift * k ** 4) for k, t in rows]
    s.loft([ring(A * .9, B * .88, z + .02, 0), rings[0]], trim or paint, top=False, under=True); s.loft(rings, paint, top=True)
    if ridge and long_: s.box(x, y, z + h - .15, 2 * (long_ + (A - long_) * (.42 if gable else 0)), ridge * 1.3, ridge * 1.6, trim or paint, turn)
def hall(s, x, y, z, w, d, h, roof_h, turn=0, wall='#8f3b2e', roof='#c9973f', base=1.5, stone='#e3ddd0', out=2.4, tiers=1, **more):
    """A hall of wood on a stone base under one or more wide roofs."""
    if base: s.box(x, y, z, w + 5, d + 5, base, stone, turn); z += base
    for i in range(tiers):
        k = 1 - i * .16; s.box(x, y, z, w * k, d * k, h if i == 0 else h * .42, wall, turn)
        if i == 0:
            n = max(3, int(w // 4.5))
            for j in range(n + 1):
                for v in (-d / 2 - .5, d / 2 + .5): s.turned(*spot(x, y, turn, -w / 2 + w * j / n, v), [(.34, z), (.34, z + h)], wall, 6)
        z += h if i == 0 else h * .42
        if i < tiers - 1:  # a skirt of tiles round the next storey
            a, b = rect(x, y, w * k + out * 2, d * k + out * 2, turn), rect(x, y, w * (k - .16), d * (k - .16), turn); lo, hi = [(*p, z) for p in list(a.exterior.coords)[:4]], [(*p, z + roof_h * .32) for p in list(b.exterior.coords)[:4]]
            s.loft([lo, hi], roof, top=False, under=True); z += roof_h * .26
        else: eaves(s, x, y, z, w * k, d * k, roof_h, roof, turn, out, **more)
    return z + roof_h
def battlement(s, line, low, high, thick, paint, merlon=1.6, top=1.4, step=8, closed=False):
    """A wall along a line with teeth on top."""
    L = sg.LineString(line); n = max(1, int(L.length / step)); q = [L.interpolate(i / n, normalized=True).coords[0] for i in range(n + 1)]
    for a, b in zip(q, q[1:]):
        m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); l = math.dist(a, b); t = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
        if l < .05: continue
        s.box(*m, low, l + .1, thick, high - low, paint, t)
        for k in range(int(l // (merlon * 2))):
            for v in (-thick / 2 + .25, thick / 2 - .25): s.box(*spot(*m, t, -l / 2 + merlon * (2 * k + 1), v), high, merlon, .5, top, paint, t)
def obelisk(s, x, y, z, w, h, paint, turn=0): s.loft([[(*spot(x, y, turn, a * w / 2 * k, b * w / 2 * k), z + t) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for k, t in ((1, 0), (.68, h * .93), (.02, h))], paint, top=False)
def pylon(s, x, y, z, turn, w, d, h, gate, gate_h, paint):
    """An Egyptian gateway: two leaning towers and a lower door between them."""
    for sg_ in (-1, 1):
        l = (w - gate) / 2; m = sg_ * (gate + l) / 2
        s.loft([[(*spot(x, y, turn, m + a * l / 2 * k, b * d / 2 * k2), z + t) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for k, k2, t in ((1, 1, 0), (.9, .68, h * .94), (.95, .82, h * .97), (.95, .82, h))], paint)
    s.box(x, y, z + gate_h * .8, gate + 1, d * .7, gate_h * .2, paint, turn)
def soft(path, size=1, paints=None, keep=None, zero=None, middle=None):
    """An open model made light by soften.py, its foot at z 0 and its middle at 0, 0."""
    s = Shape(); data = json.load(gzip.open(path, 'rt')); rows = [(r[:9], r[9]) for r in data if keep is None or keep(np.array(r[:9]).reshape(3, 3), r[9])]
    P = np.array([r for r, _ in rows]).reshape(-1, 3); lo, hi = P.min(0), P.max(0); z = lo[2] if zero is None else zero; m = (lo + hi) / 2 if middle is None else middle; k = np.ones(3) * size
    for r, paint in rows:
        t = [tuple((np.array(r[i:i + 3]) - (m[0], m[1], z)) * k) for i in (0, 3, 6)]; s.tri(*t, paints(paint) if callable(paints) else (paints or {}).get(paint, paint))
    return s
def calm(paint, least=.72):
    """A color from the map without its glare."""
    import colorsys
    r, g, b = (int(paint[i:i + 2], 16) / 255 for i in (1, 3, 5)); h, l, a = colorsys.rgb_to_hls(r, g, b); a *= least if a > .35 else 1; l = .16 + l * .8
    return '#%02x%02x%02x' % tuple(int(v * 255) for v in colorsys.hls_to_rgb(h, l, a))
