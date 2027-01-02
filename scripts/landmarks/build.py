"""Makes data/landmarks/: the shapes of landmarks whose own city map has none, or a poor one.
    python3 build.py <folder with osm/ and soft/> [numbers in top-landmarks.json]
osm/<n>.json are OpenStreetMap's buildings round a landmark (Overpass, `out geom`); soft/ holds open models after soften.py.
The rest is built here from published sizes. x is east, y north, z up, in meters from the landmark's spot on the map."""
import json, math, os, sys
import numpy as np
import shapely.geometry as sg
from shapely.ops import unary_union
from shape import *
from osm import read, site, draw, meters
HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.join(HERE, '../../data'); RAW = sys.argv[1]
LIST = json.load(open(f'{DATA}/top-landmarks.json')); MAKE, MORE = {}, {}
at = lambda n: (LIST[n]['lat'], LIST[n]['lng'])
osm = lambda n: f'{RAW}/osm/{n}.json'
def mark(n, slug, **more):
    def keep(f): MAKE[n] = (slug, f); MORE[n] = more; return f
    return keep
def found(n, key): return next(g for g, t, k in read(osm(n), at(n)) if k == key)
def dressed(rows, *a, **more):
    """`site`, with openings in every wall."""
    Shape.dress = staticmethod(rows) if callable(rows) else rows
    try: return site(*a, **more)
    finally: Shape.dress = None
def floors(first, w, h, every, step, paint): return lambda tall: [(first + i * every, w, h, step, paint) for i in range(int(max(0, tall - first) / every) + 1)]
def hull(s, more=1.5): return [sg.MultiPoint([p[:2] for l in s.tris.values() for t in l for p in t]).convex_hull.buffer(more).simplify(.8)]
SKETCH = 'https://sketchfab.com/3d-models/'
STONE, WARM, PALE, SAND, LEAD = '#cfc5b0', '#d9cba9', '#e9e3d6', '#d8be90', '#8d979b'

@mark(45, 'pantheon', view=[175,.29,132,18,67,-2.5,28])
def _(s):
    from pantheon import make
    make(s)
    return hull(s, .35)

@mark(1, 'statue-of-liberty', by='gravityjack', href=SKETCH + '84094e8d5e724b5c882cf576ca12e44e', far=300)
def _(s):
    b, g = site(osm(1), at(1), 90, lambda g, t, k: g.distance(sg.Point(0, 0)) < 40, wall='#cdbfa4', roof='#bdb199')
    s.add(b); s.add(soft(f'{RAW}/soft/1_1.gz', 1.01, {'#1b2a23': '#5f9482', '#71a08a': '#79ac98', '#80b29a': '#8fc0aa'}), (0, 0, 46), 130); return g
@mark(10, 'sydney-opera-house', by='Nickardiamond', href=SKETCH + '317b2d540f0a4f7e8d87dd3b0372712d')
def _(s):
    p = found(10, 'r9596872').buffer(0); s.block(p, 0, 5.5, '#c9a68c', '#d3b7a0')
    k = 4.9; s.add(soft(f'{RAW}/soft/10_0.gz', k, lambda c: '#f4f0e6' if int(c[1:3], 16) > 0x90 else '#c7ab94' if int(c[1:3], 16) > 0x60 else '#8c7466', lambda t, c: max(np.linalg.norm(t[0] - t[1]), np.linalg.norm(t[0] - t[2])) < 14 and t[:, 0].max() < 26 and t[:, 1].max() < 14 and t[:, 2].max() < 16), (0, 0, 2), 90); return [p.buffer(2)]
@mark(15, 'christ-the-redeemer', by='juang3d', href=SKETCH + 'd143e5357efd42529777438d0f72c79c', far=900)
def _(s): s.block(round_(0, 0, 13, 20), -14, .6, '#b9b1a3'); s.add(soft(f'{RAW}/soft/15_2.gz', 3.24, lambda c: '#dfddd3'), (0, 0, .6), 90); return [round_(0, 0, 16)]
@mark(21, 'guggenheim-museum', by='vSpline', href=SKETCH + '11551548e9784079bd6e2f4d6eecbe96')
def _(s): s.add(soft(f'{RAW}/soft/21_3.gz', 77, lambda c: '#efeae0'), (2, -1, 0), -119); return [found(21, 'w170149134').buffer(1)]
@mark(68, 'trevi-fountain', by='miguelbandera', href=SKETCH)
def _(s): s.add(soft(f'{RAW}/soft/68_1.gz', 1.3, lambda c: calm('#' + ''.join('%02x' % min(255, int(int(c[i:i + 2], 16) * 1.25 + 14)) for i in (1, 3, 5))), lambda t, c: t[:, 2].min() > -3.4 and np.ptp(t, axis=0).max() < 9), (0, 0, -.6), 70); return [rect(0, 2, 40, 30, -20)]
@mark(76, 'stonehenge', by='hermes3', href=SKETCH + '7e7febabef2045a68755cc39c8c7c91f')
def _(s): s.add(soft(f'{RAW}/soft/76_2.gz', 1, lambda c: '#b5ad9d' if int(c[1:3], 16) > 0x80 else '#9d9586' if int(c[1:3], 16) > 0x60 else '#857e71', lambda t, c: int(c[1:3], 16) - int(c[5:7], 16) < 0x45 and np.hypot(*t[:, :2].mean(0)) < 26 and t[:, 2].max() > -54.3 and t[:, 2].mean() > -54.8 and abs(np.cross(t[1] - t[0], t[2] - t[0])[2]) < .96 * np.linalg.norm(np.cross(t[1] - t[0], t[2] - t[0])) + (9 if t[:, 2].mean() > -53.4 else 0), -55.3)); return []
@mark(96, 'belem-tower', by='stahlmandesign', href=SKETCH)
def _(s): s.add(soft(f'{RAW}/soft/96_0.gz', (1.5, 1.35, 1.12), lambda c: '#' + ''.join('%02x' % min(244, int(int(c[i:i + 2], 16) * .45 + k)) for i, k in ((1, 158), (3, 150), (5, 132)))), (2, 0, -1), -99); return [found(96, 'w24341353').buffer(3)]
@mark(113, 'temple-of-heaven', by='Catipo', href=SKETCH + '44a3933b6acd4ce3bcbcfcd54ec88da1')
def _(s):
    s.add(soft(f'{RAW}/soft/113_1.gz', 3.55, {'#2b2b46': '#34477a', '#505050': '#8f3b2e', '#b1b1b1': '#ddd8cc', '#9e8d71': '#b0784a', '#ebdddd': '#eee9df', '#dad1d1': '#e6e0d4', '#fede70': '#d9b04e'}, lambda t, c: np.ptp(t, axis=0).max() < 9), (0, 0, 0), 2)
    for k, w, d in (('w43921133', 42, 13), ('w43921111', 42, 13)): c = found(113, k).centroid; hall(s, c.x, c.y, 0, w, d, 6.5, 7, 92, roof='#3c5a86', base=1.5)
    for k, w, d in (('w43921137', 34, 13), ('w43921140', 29, 11), ('w43921136', 24, 9)): c = found(113, k).centroid; hall(s, c.x, c.y, 0, w, d, 6.5, 7.5, 2, roof='#3c5a86', base=3)
    return [round_(0, 0, 47), *(found(113, k).buffer(2) for k in ('w43921133', 'w43921111', 'w43921137', 'w43921140', 'w43921136'))]
@mark(119, 'prambanan', by='imanboer', href=SKETCH + 'cdd1b1ad94044be58d5fff6ae2485b37')
def _(s):
    a = soft(f'{RAW}/soft/119_0.gz', 1, lambda c: '#%02x%02x%02x' % tuple(int(int(c[i:i + 2], 16) * .8 + 52) for i in (1, 3, 5))); g = []
    for x, y, z in ((-47, 2, .8), (-48, 39, .58), (-48, -35, .58), (1, 2, .48), (1, 37, .42), (1, -33, .42), (-22, 52, .3), (-22, -49, .3)): s.add(a, (x, y, 1.4), 0, z); g.append(round_(x, y, 24 * z + 3))
    s.block(rect(-29, 0, 110, 112), -2, 1.4, '#a89f8f', '#b9ae97'); return [rect(-29, 0, 114, 116)]
@mark(126, 'lotus-temple', by='jvillar', href=SKETCH + '0a81d18db3c947fbbdc8d60edd1ef323')
def _(s):
    f = f'{RAW}/soft/126_5.gz'; low = {'#67361c': '#c8a78a', '#4b210b': '#b98f70', '#6d6865': '#cfc8ba', '#d8d8d8': '#f0eee8', '#e6e6e6': '#f6f4ee', '#333632': '#7f9a66', '#a3b0bc': '#8fb3c6', '#5c5153': '#b9b0a4', '#364b53': '#7a9f9f'}
    pool = lambda t, c: c in ('#a3b0bc', '#364b53') and t[:, 2].max() < -.1 and np.ptp(t[:, 2]) < .25
    whole = json.load(gzip.open(f, 'rt')); P = np.array([r[:9] for r in whole]).reshape(-1, 3); mid = (P.min(0) + P.max(0)) / 2
    for r in whole:
        t = np.array(r[:9]).reshape(3, 3); c = low.get(r[9], r[9]) if r[9] not in ('#a3b0bc', '#364b53') or pool(t, r[9]) else '#f6f4ee'; s.tri(*(tuple((q - (mid[0], mid[1], P[:, 2].min())) * 5.6 + (0, 0, -4)) for q in t), c)
    return [round_(0, 0, 68)]
@mark(136, 'abu-simbel', by='jerryfisher', href=SKETCH + '29bbce1d03be426daae2faad20700fae')
def _(s):
    k = 12.5; f = soft(f'{RAW}/soft/136_1.gz', k, lambda c: '#' + ''.join('%02x' % min(240, int(int(c[i:i + 2], 16) * .62 + k)) for i, k in ((1, 92), (3, 74), (5, 52))), lambda t, c: c != '#707d9a' and np.ptp(t, axis=0).max() < .9); s.add(f, (-20, -51, -3), 76)
    hill(s, [(-74, -37, 52, 46, 40, -14), (62, 74, 40, 30, 24, -50)], '#cda777')
    for i in range(6):  # Nefertari's temple: six standing figures in their niches
        x, y = spot(84, 36, -55, -14 + i * 5.6 + (1.6 if i > 2 else -1.6) * .5, 0); s.box(x, y, 0, 3, 2.2, 1, '#c9a272', -55); s.tube([(x, y, 1), (x, y, 7), (x, y, 8.6), (x, y, 10.4)], [1.15, 1.25, .65, .8], '#d3ad80', 8)
    panel(s, sg.box(-17, -1, 17, 13).difference(unary_union([arch(-14 + i * 5.6 + (.8 if i > 2 else -.8), 0, 3.4, 11) for i in range(6)])), (82.6, 38.2), -55, 3, '#cfa877'); return hull(s, 2)
@mark(146, 'moai-of-tongariki', by='shaz13', href=SKETCH + 'b23893296170472e98bc3d1bc5ec8434', far=500)
def _(s):
    data = soft(f'{RAW}/soft/146_3.gz', 1); one = []
    for a, b in ((-9, -.45), (-.45, .5), (.5, 9)):
        t = Shape(); rows = [q for l in data.tris.values() for q in l if a < np.mean([p[0] for p in q]) < b]; m = np.mean([p[0] for q in rows for p in q]); h = max(p[2] for q in rows for p in q)
        for q in rows: t.tri(*(((p[0] - m) / h, p[1] / h, p[2] / h) for p in q), '#8b8378')
        one.append(t)
    s.block(rect(0, 0, 100, 7, 59), -1.5, 1.6, '#8d877c'); s.block(rect(*spot(0, 0, 59, 0, 7), 96, 8, 59), -1.5, .6, '#9a9385')
    for i, h in enumerate([5.6, 6.4, 7.2, 6.6, 7.8, 6.9, 5.9, 7.4, 8.6, 6.8, 7.9, 7.1, 6.2, 7.6, 6.5]):
        x, y = spot(0, 0, 59, -45 + i * 6.4, 0); s.add(one[i % 3], (x, y, 1.6), 59 + 180, h * 1.0)
        if i == 13: s.turned(x, y, [(1.25, h + 1.5), (1.35, h + 2.6), (.7, h + 3), (.7, h + 3.5)], '#8f4a38', 12)
    return []
def hill(s, lumps, paint, seed=3):
    """Mounds of rock: (x, y, half length, half width, height, turn)."""
    rng = np.random.default_rng(seed)
    for x, y, a, b, h, t in lumps:
        w = 1 + .12 * (rng.random((7, 26)) - .5); rings = []
        for k in range(7):
            r, z = (math.cos(k / 6 * math.pi / 2) ** .55, h * math.sin(k / 6 * math.pi / 2)) if k < 6 else (.12, h)
            rings.append([(*spot(x, y, t, a * r * math.cos(u) * w[k][j], b * r * math.sin(u) * w[k][j]), z - 2 * (k == 0)) for j, u in enumerate(np.linspace(0, 2 * math.pi, 26, endpoint=False))])
        s.loft(rings, paint)

# ---- What the map's own volunteers drew ----
@mark(12, 'forbidden-city', drape=1, far=700)
def _(s):
    b, g = site(osm(12), at(12), 640, lambda g, t, k: True if g.area > 40 else None, wall='#9c4a3a', roof='#cf9f48', paints=None, least=6); s.add(b); return g
@mark(17, 'el-castillo', far=500)
def _(s): b, g = site(osm(17), at(17), 90, wall='#c9c0a8', roof='#bfb59c'); s.add(b); return g
@mark(18, 'pyramid-of-the-sun', far=900)
def _(s): b, g = site(osm(18), at(18), 200, wall='#b9a184', roof='#ab9478'); s.add(b); return g
@mark(22, 'hagia-sophia')
def _(s): b, g = site(osm(22), at(22), 95, wall='#d3a08a', roof='#8f9a9f'); s.add(b); return g
@mark(26, 'acropolis', far=420)
def _(s):
    b, g = site(osm(26), at(26), 175, wall='#e2d6bb', roof='#d9ccb0', least=.3, paints=None); s.add(b); return g
@mark(32, 'field-of-miracles')
def _(s):
    b, g = dressed(lambda tall: [(.8, 2.9, min(11, tall * .5), 4, '#d3cab6'), (4.2, .9, 2.8, 4, '#82807a'), (tall * .5 + 2.4, 1.5, min(6, tall * .22), 2.2, '#cfc6b2'), (tall * .78 + .8, 1.2, tall * .13, 1.9, '#c9c0ad')] if tall > 9 else [(.5, 1.5, tall * .7, 2.1, '#a9a294')], osm(32), at(32), 210, lambda g, t, k: None if g.centroid.x < 30 else False, wall='#eee8db', roof='#b9b6ae'); s.add(b); return g
@mark(33, 'kremlin', drape=1, far=800)
def _(s): b, g = site(osm(33), at(33), 480, lambda g, t, k: False if math.hypot(g.centroid.x - 352, g.centroid.y - 116) < 70 else None, wall='#e6ddc6', roof='#8f9f8f', least=5); s.add(b); return g
@mark(34, 'neuschwanstein', far=900)
def _(s): b, g = dressed(floors(3.2, 1.15, 2.5, 4.7, 3.5, '#6b7078'), osm(34), at(34), 110, wall='#ece8de', roof='#5f6a78'); s.add(b); return g
@mark(35, 'versailles')
def _(s): b, g = site(osm(35), at(35), 330, lambda g, t, k: True if t.get('name', '').startswith('Château de V') or k == 'r1149002' else None, wall='#e2cfa6', roof='#6d747c', kind='windows'); s.add(b); return g
class Silver(dict):
    """Brown and orange turned to the pale steel the towers wear; the rest as the map says."""
    def __bool__(self): return True
    def get(self, c, other=None):
        r, g, b = (int(c[i:i + 2], 16) for i in (1, 3, 5)); return '#b3b8b8' if r > b + 25 and g > b + 8 else other if other is not None else c
@mark(41, 'shanghai-tower')
def _(s): b, g = site(osm(41), at(41), 260, wall='#b9c6cc', roof='#b4bdc2', kind='glass', paints=Silver()); s.add(b); return g
@mark(47, 'blue-mosque')
def _(s): b, g = dressed(floors(3, 1.5, 3, 5.6, 4.4, '#7d858c'), osm(47), at(47), 100, wall='#d6d1c5', roof='#8d9aa3'); s.add(b); return g
@mark(50, 'lincoln-memorial')
def _(s): b, g = site(osm(50), at(50), 60, wall='#eeebe3', roof='#e3e0d7'); s.add(b); return g
@mark(52, 'us-capitol')
def _(s): b, g = site(osm(52), at(52), 130, wall='#efece5', roof='#b8c2bc', paints=None); s.add(b); return g
@mark(86, 'atomium')
def _(s): b, g = site(osm(86), at(86), 70, wall='#c5ccd1', roof='#c5ccd1'); s.add(b); return g
@mark(91, 'chambord', far=600)
def _(s): b, g = dressed(floors(2.6, 1.5, 3, 6.2, 5, '#7b7f85'), osm(91), at(91), 260, wall='#e8dfca', roof='#66707b'); s.add(b); return g
@mark(94, 'royal-palace-of-madrid')
def _(s): b, g = site(osm(94), at(94), 260, wall='#e6e0d2', roof='#a9aaa5', kind='windows'); s.add(b); return g
@mark(95, 'prado')
def _(s): b, g = site(osm(95), at(95), 130, lambda g, t, k: None if g.centroid.x < 60 and g.centroid.y < 130 else False, wall='#c98d73', roof='#b2aca1', kind='windows'); s.add(b); return g
@mark(99, 'st-basils')
def _(s):
    b, g = site(osm(99), at(99), 60, wall='#b5533f', roof='#4f8a72')
    # Each of its towers wears a dome of its own colors, in stripes or scales
    P = np.array([q for l in b.tris.values() for t in l for q in t if q[2] > 24]); tops = []
    for q in P[np.argsort(-P[:, 2])]:
        if all(math.hypot(q[0] - a, q[1] - c) > 5 for a, c, _ in tops): tops.append(tuple(q))
    pairs = [('#3f6fa8', '#eef0ea'), ('#3e8a5c', '#e2bd4c'), ('#b8433a', '#ece3d0'), ('#3e8a5c', '#b8433a'), ('#3f6fa8', '#3e8a5c'), ('#d9a53f', '#3e8a5c'), ('#c2513f', '#3f7fa6'), ('#4a8f9f', '#ece3d0'), ('#8f4a86', '#e2bd4c'), ('#3e8a5c', '#eef0ea')]
    print('  towers', [tuple(round(float(v)) for v in t) for t in tops])
    for (paint, kind), list_ in b.tris.items():
        for t in list_:
            m = np.mean(t, axis=0); n = min(range(len(tops)), key=lambda i: math.hypot(m[0] - tops[i][0], m[1] - tops[i][1])); a, c, top = tops[n]; r = math.hypot(m[0] - a, m[1] - c); gold = paint[1:3] > 'b8' and paint[5:7] < '70'
            if n and not gold and r < 4.6 and top - 15 < m[2] < top - 2.5: s.tri(*t, pairs[(n - 1) % len(pairs)][int((math.degrees(math.atan2(m[1] - c, m[0] - a)) + m[2] * 7) // 22.5) % 2], kind)
            else: s.tri(*t, paint, kind)
    return g
@mark(100, 'winter-palace')
def _(s): b, g = site(osm(100), at(100), 320, wall='#8fb3a2', roof='#9aa39d', kind='windows'); s.add(b); return g
@mark(117, 'shwedagon')
def _(s):
    b, g = site(osm(117), at(117), 170, lambda g, t, k: False if g.distance(sg.Point(0, 0)) < 30 else None, wall='#d8b25a', roof='#d4a544'); s.add(b); gold = '#dcae45'
    for k, (r, h) in enumerate(((36, 2), (31, 6), (27, 10), (23.5, 14), (20.5, 18))): s.turned(0, 0, [(r, h - 4), (r * .96, h)], gold, 8, turn=22.5)
    s.turned(0, 0, [(17.5, 18), (17, 22), (15.4, 23), (15, 27), (13.4, 28), (12.6, 33), (11, 39), (8.6, 45), (6.8, 49), (6.9, 51), (5.6, 53), (5.9, 55), (4.6, 58), (4.9, 60), (3.7, 64), (4, 66), (3.1, 71), (3.4, 74), (2.6, 81), (1.5, 88), (2.3, 89), (1.7, 93), (.5, 95), (.3, 99)], gold, 28)
    for i in range(64): a = 2 * math.pi * i / 64; s.turned(39.5 * math.cos(a), 39.5 * math.sin(a), [(1.9, 0), (1.7, 2), (1.2, 3), (1, 5), (.3, 8), (.05, 10)], gold, 6)
    return [*g, round_(0, 0, 42)]
@mark(125, 'red-fort', drape=1, far=500)
def _(s):
    red = '#b0604a'; b, g = site(osm(125), at(125), 420, wall=red, roof='#e9e3d6'); s.add(b)
    w = [e for e in json.load(open(osm(125))) if e.get('tags', {}).get('barrier') == 'city_wall' or (e.get('tags', {}).get('barrier') == 'wall' and e.get('tags', {}).get('historic'))]
    for e in w:
        if e.get('geometry'): battlement(s, line(e, 125), 0, 16, 3.5, red, 1.8, 1.8)
    x, y = -96, -32; s.box(x, y, 0, 14, 26, 26, red)
    for v in (-16, 16): s.turned(x - 3, y + v, [(6.5, 0), (6, 27), (6.8, 27.5), (6.8, 29)], red, 8, turn=22.5); chhatri(s, x - 3, y + v, 29, 4.6, '#efeae0')
    for i in range(7): chhatri(s, x - 2, y - 9.6 + i * 3.2, 26, 1.3, '#efeae0')
    return g
@mark(129, 'abraj-al-bait', far=900)
def _(s): b, g = site(osm(129), at(129), 190, lambda g, t, k: None if g.centroid.y < 120 else False, wall='#dfd2b8', roof='#cbbd9f', kind='windows'); s.add(b); return g
def chhatri(s, x, y, z, r, paint):
    for i in range(8): a = math.pi * (i + .5) / 4; s.turned(x + r * .86 * math.cos(a), y + r * .86 * math.sin(a), [(r * .1, z), (r * .1, z + r)], paint, 5)
    s.turned(x, y, [(r * 1.25, z + r), (r * 1.25, z + r * 1.12), (r * .9, z + r * 1.2)], paint, 8); s.dome(x, y, z + r * 1.2, r * .85, r * 1.15, paint, 12, 'bulb')
def line(e, n):
    from osm import M
    la, lo = at(n); return [((p['lon'] - lo) * M * math.cos(math.radians(la)), (p['lat'] - la) * M) for p in e['geometry']]

def main():
    want = [int(a) for a in sys.argv[2:]] or sorted(MAKE); os.makedirs(f'{DATA}/landmarks', exist_ok=True); path = f'{DATA}/landmarks/index.json'
    index = {m['n']: m for m in json.load(open(path))} if os.path.exists(path) else {}
    hosted = {int(k): v for k, v in json.load(open(f'{RAW}/hosted.json')).items()}; M = 111320
    for n in want:
        slug, f = MAKE[n]; s = Shape(); s.fine = 10 if n in (1, 10, 15, 21, 22, 45, 63, 68, 76, 86, 87, 108, 113, 119, 122, 126, 136, 143, 146, 153, 47, 164) else 1; ground = [p for g in f(s) for p in parts(g)]; more = dict(MORE[n])
        if n in hosted: more['city'] = hosted[n]; more['foot'] = foot(hosted[n], at(n))
        la, lo = more.pop('spot', None) or at(n); k = M * math.cos(math.radians(la)); facts = f'{RAW}/new/land/{n}-land.json'
        if os.path.exists(facts): more.update(json.load(open(facts)))
        if s.count(): s.write(f'{DATA}/landmarks/{slug}.gz')
        else: more['bald'] = 1
        index[n] = dict(n=n, id=slug, name=LIST[n]['name'], at=[la, lo], clear=[[[round(la + y / M, 6), round(lo + x / k, 6)] for x, y, *_ in p.simplify(.5).exterior.coords[:-1]] for p in ground if p.area > 4], **more)
        if s.count(): print(n, slug, s.count(), os.path.getsize(f'{DATA}/landmarks/{slug}.gz') // 1024, 'kB', [round(float(v)) for v in s.size()[1] - s.size()[0]], more.get('foot', ''))
        json.dump([index[i] for i in sorted(index)], open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
def foot(city, spot_):
    """The height of a hosted city's ground at a spot, over that city's own zero."""
    import urllib.request
    keep = f'{RAW}/city'; os.makedirs(keep, exist_ok=True); p = f"{keep}/{city.replace('/', '_')}.json"
    def get(u):
        b = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0', 'Accept-Encoding': 'gzip'}), timeout=40).read(); return json.loads(gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b)
    if not os.path.exists(p):
        d = get(f'https://opencities.dev/places/{city}/place.json'); q = d['squares']; b = get(f"{d['files']}/squares/{q['made']}/{'base-steps' if q.get('floorSteps') else 'base-packed' if q.get('packed') else 'base'}.json")
        h = b.get('hills'); json.dump({'center': d['center'], 'hills': h and {k: h[k] for k in ('half', 'across', 'steps')}}, open(p, 'w'))
    d = json.load(open(p)); h = d['hills']
    if not h: return 0
    n = h['across']; up = np.cumsum(h['steps']).reshape(n, n) / 10; cell = 2 * h['half'] / (n - 1)
    c = ((spot_[1] - d['center'][1]) * 111320 * math.cos(math.radians(d['center'][0])) + h['half']) / cell; r = (h['half'] - (spot_[0] - d['center'][0]) * 111320) / cell; i, j = int(c), int(r); u, v = c - i, r - j
    return round(float((up[j, i] * (1 - u) + up[j, i + 1] * u) * (1 - v) + (up[j + 1, i] * (1 - u) + up[j + 1, i + 1] * u) * v), 1)
if __name__ == '__main__':
    from more import *
    import more as extra; extra.join(globals()); import wild; wild.join(globals()); wild.lands(); main()
