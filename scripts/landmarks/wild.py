"""Landmarks that are land, and what people built on it. The ground comes from land.py; here stand the dam, the bridge, the walls. Heights are meters above the sea less `zero`."""
import json, math
import numpy as np, shapely.geometry as sg
from shapely import constrained_delaunay_triangles
from shape import *
M = 111320
def join(world): globals().update({k: v for k, v in world.items() if not k.startswith('__')})
def height(n):
    """The ground of land.py under a landmark's spot."""
    import importlib, sys; from pathlib import Path
    land = importlib.import_module('land'); return land.made(Path(f'{RAW}/new/land'), n)[0]
def mapped(n):
    la, lo = at(n); out = {}
    for e in json.load(open(f'{RAW}/new/land/{n}.json')):
        g = e.get('geometry') or next((m['geometry'] for m in e.get('members', []) if m.get('geometry')), None)
        if g: out[e['type'][0] + str(e['id'])] = ([((p['lon'] - lo) * M * math.cos(math.radians(la)), (p['lat'] - la) * M) for p in g if p], e.get('tags', {}))
    return out
DUST = dict(walls=['#cdb592', '#bfa98a', '#d8c6a6', '#c7b08e', '#b9a283', '#d2bf9f'], roofs=['#b9a88e', '#a8987f', '#c6b79d'], road='#8d8478', green='#7d7f55')
def along(s, line, high, thick, paint, low=-1.2):
    """A wall that follows the ground, with a corner every few meters."""
    L = sg.LineString(line); n = max(1, round(L.length / 6)); q = [np.array(L.interpolate(i / n, normalized=True).coords[0]) for i in range(n + 1)]
    for a, b in zip(q, q[1:]):
        d = b - a; l = np.hypot(*d)
        if l < .2: continue
        k = np.array([-d[1], d[0]]) / l * thick / 2; f = lambda p, v, h: (*(p + k * v), h)
        for v in (-1, 1): e, g = (a, b) if v < 0 else (b, a); s.quad(f(e, v, low), f(g, v, low), f(g, v, high), f(e, v, high), paint)
        s.quad(f(a, -1, high), f(b, -1, high), f(b, 1, high), f(a, 1, high), paint)
def sheet(s, poly, at_, turn, paint):
    """An upright outline seen from its front only."""
    c, n = math.cos(math.radians(turn)), math.sin(math.radians(turn)); f = lambda p: (at_[0] + p[0] * c, at_[1] + p[0] * n, at_[2] + p[1])
    for p in parts(poly.simplify(.04)):
        for t in parts(constrained_delaunay_triangles(p)): a, b, e = list(sg.polygon.orient(t).exterior.coords)[:3]; s.tri(f(a), f(b), f(e), paint)
def ship(s, at_, water, long_, wide, hull, boxes):
    """A freighter, its bow the way the meters run down."""
    import random; r = random.Random(7); h, w = long_ / 2, wide / 2; ring = lambda k, e: [(-h - e, 0), (-h + 9, -w * .55 * k), (-h + 30, -w * k), (h - 6, -w * k), (h, -w * .8 * k), (h, w * .8 * k), (h - 6, w * k), (-h + 30, w * k), (-h + 9, w * .55 * k)]
    lay = lambda q, z_: [(*at_(a, b), z_) for a, b in q]
    s.loft([lay(ring(.93, -3), water - 3), lay(ring(1, 0), water + 1.5)], '#8c3b32', top=False); s.loft([lay(ring(1, 0), water + 1.5), lay(ring(1, 3), water + 11)], hull); s.flat(sg.Polygon([p[:2] for p in lay(ring(1, 2.8), 0)]), water + 11.05, '#8a5a4c')
    box = lambda a0, a1, b0, b1, z0, z1, paint, roof=None: s.block(sg.Polygon([at_(a0, b0), at_(a1, b0), at_(a1, b1), at_(a0, b1)]), z0, z1, paint, roof)
    top = water + 11; box(h - 44, h - 30, -w + 1, w - 1, top, top + 21, '#eeebe3'); box(h - 47, h - 42, -w, w, top + 18, top + 21.5, '#e4e0d7'); box(h - 28, h - 20, -4, 4, top, top + 24, '#26496b')
    if boxes:
        paints = ['#a2483a', '#3f6385', '#c9a25a', '#4f7a63', '#c8c5bd', '#8b4a3d', '#55606b', '#d0743f']; rows = int((wide - 1) // 2.5)
        for a in np.arange(-h + 34, h - 62, 13.4):
            for i in range(0, rows, 2):
                n = r.choice((4, 5, 5, 6))
                for k in range(n): b = -rows * 1.25 + i * 2.5; box(a, a + 12.4, b, b + 4.9, top + k * 2.6, top + k * 2.6 + 2.55, r.choice(paints))
    else:
        for a in np.arange(-h + 34, h - 66, 25): box(a, a + 20, -w * .62, w * .62, top, top + 2.2, '#9b5a4c'); box(a + 21.4, a + 23, -.8, .8, top, top + 17, '#d7c27a')
MOSQUE = (1, -150.93, 14.75, .12)  # size, turn and place at which its six minarets stand on the mapped ones
def lands():
    @mark(164, 'chartres', far=500)
    def _(s):
        """Notre-Dame of Chartres in its own measure: a runs from the west front to the apse, b to the south. Sizes as published: nave 16.4 m wide, 37 m to the vault, towers 105 and 113 m."""
        u = np.array([.679, .734]); o = np.array([u[1], -u[0]]); west = np.array([-40., -43.]) - u * 8; turn = math.degrees(math.atan2(u[1], u[0])); P = lambda a, b: tuple(west + u * a + o * b); R = lambda a0, a1, b0, b1: sg.Polygon([P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)])
        ST, LT, DK, GL, CU = '#d3c7aa', '#dfd5bb', '#b5a98c', '#3d4556', '#86ad9a'
        def face(a, b, way, z0, shapes_, paint, out=.12):
            """Openings drawn on a wall: way 0 looks west, 1 south, 2 east, 3 north; each an outline in (along, up)."""
            x, y = P(a, b); d = {0: -u, 1: o, 2: u, 3: -o}[way]; t = math.degrees(math.atan2(d[1], d[0])) + 90
            for q in shapes_: sheet(s, q, (x + d[0] * out, y + d[1] * out, z0), t, paint)
        def light(a, b, way, z0, w, h, n=1, gap=0): face(a, b, way, z0, [arch((i - (n - 1) / 2) * (w + gap), -.35, w + .9, h + .8, True, 3) for i in range(n)], LT, .16); face(a, b, way, z0, [arch((i - (n - 1) / 2) * (w + gap), 0, w, h, True, 3) for i in range(n)], GL, .3)
        def rose(a, b, way, z0, r):
            c = sg.Point(0, 0).buffer(r, 5); ring = c.difference(sg.Point(0, 0).buffer(r - .7, 5)); face(a, b, way, z0, [c], GL, .2); face(a, b, way, z0, [ring, sg.Point(0, 0).buffer(r * .2, 2)], LT, .55)
            face(a, b, way, z0, [sg.LineString([(r * .2 * math.cos(w), r * .2 * math.sin(w)), (r * .95 * math.cos(w), r * .95 * math.sin(w))]).buffer(.16, cap_style=2) for w in np.arange(12) * math.pi / 6], LT, .4)
            face(a, b, way, z0, [sg.Point(r * .74 * math.cos(w), r * .74 * math.sin(w)).buffer(.42, 1) for w in (np.arange(12) + .5) * math.pi / 6], LT, .4)
        def pin(a, b, z, r, h, paint=LT): s.turned(*P(a, b), [(r, z), (r, z + h * .35), (r * 1.25, z + h * .38), (.05, z + h)], paint, 4, turn=turn + 45)
        def pier(a, b, w, d, z1, way): s.block(R(a - w / 2, a + w / 2, b - d / 2, b + d / 2), 0, z1 * .62, ST); k = d * .2 * way; s.block(R(a - w / 2, a + w / 2, b - d * .3 - k, b + d * .3 - k), z1 * .62, z1, ST); pin(a, b - k, z1, w * .42, 6)
        def flyer(a, b0, b1, z0, z1):
            for dz in (0, 3.4):
                line = [(b0 + (b1 - b0) * t, z0 + dz + (z1 - z0) * (1 - (1 - t) ** 1.7)) for t in np.linspace(0, 1, 7)]
                for (p, h), (q, i) in zip(line, line[1:]): s.quad((*P(a - .6, p), h), (*P(a - .6, q), i), (*P(a + .6, q), i), (*P(a + .6, p), h), LT); s.quad((*P(a + .6, p), h - 1.1), (*P(a + .6, q), i - 1.1), (*P(a - .6, q), i - 1.1), (*P(a - .6, p), h - 1.1), DK); [s.quad((*P(a + e, p), h - 1.1), (*P(a + e, q), i - 1.1), (*P(a + e, q), i), (*P(a + e, p), h), ST) or s.quad((*P(a + e, p), h), (*P(a + e, q), i), (*P(a + e, q), i - 1.1), (*P(a + e, p), h - 1.1), ST) for e in (-.6, .6)]
        N, AI, CH, TR, AP = 8.2, 16.4, 22.5, 69, 117  # half widths of nave, aisles and choir; middle of the transept; middle of the apse
        rnd = lambda r, z, n=14: [(*P(AP + r * math.cos(w), r * math.sin(w)), z) for w in np.linspace(-math.pi / 2, math.pi / 2, n)]
        half = lambda r, n=14: sg.Polygon([p[:2] for p in rnd(r, 0, n)]).buffer(.02)
        # Nave, choir and apse under one long copper roof
        s.block(R(12, AP, -N, N), 0, 37.6, ST); s.block(half(N), 0, 37.6, ST)
        for b in (-N, N): s.block(R(14, AP, b - .5, b + .5), 37.6, 39.2, LT)
        ridge = [(*P(12, 0), 51), (*P(AP, 0), 51)]
        for b, k in ((-N - .4, 1), (N + .4, -1)): q = ((*P(12, b), 38.4), (*P(AP, b), 38.4), ridge[1], ridge[0]); s.quad(*(q if k < 0 else q[::-1]), CU)
        s.tri((*P(12, N), 38.4), (*P(12, 0), 51), (*P(12, -N), 38.4), ST); g = rnd(N + .4, 38.4)
        for p, q in zip(g, g[1:]): s.tri(p, q, ridge[1], CU); 
        # Aisles, the wider choir, the ring of chapels behind it
        for b0, b1, a0, a1 in ((N, AI, 15, TR - 16), (N, CH, TR + 16, AP)):
            for k in (-1, 1):
                q = R(a0, a1, k * b0, k * b1); s.walls(q.buffer(0), 0, 14.6, ST); e = [(*P(a0, k * b1), 14.6), (*P(a1, k * b1), 14.6), (*P(a1, k * b0), 19.5), (*P(a0, k * b0), 19.5)]; s.quad(*(e if k > 0 else e[::-1])[::1 if k < 0 else -1][::-1], '#9aa79d') if 0 else [s.quad(*e, '#8fa79b'), s.quad(*e[::-1], '#8fa79b')]
                for a in (a0, a1): f = [(*P(a, k * b1), 14.6), (*P(a, k * b0), 19.5), (*P(a, k * b0), 14.6)]; s.tri(*f, ST); s.tri(*f[::-1], ST)
        s.walls(half(CH), 0, 14.6, ST); w0, w1 = rnd(CH, 14.6), rnd(N, 20)
        for i in range(13): s.quad(w0[i], w0[i + 1], w1[i + 1], w1[i], '#8fa79b'); s.quad(w1[i], w1[i + 1], w0[i + 1], w0[i], '#8fa79b')
        for w in np.radians((-62, -31, 0, 31, 62)):
            big = abs(math.degrees(w)) in (0, 62); r = 5.6 if big else 4; x, y = P(AP + (CH + 1.5) * math.cos(w), (CH + 1.5) * math.sin(w)); s.turned(x, y, [(r, 0), (r, 14), (r + .4, 14.2), (.2, 20)], ST, 12)
            s.turned(x, y, [(r + .45, 13.6), (r + .45, 14.3), (.2, 20.2)], '#8fa79b', 12)
            for dw in (-.9, 0, .9): v = math.atan2(u[1], u[0]) - w + dw; panel(s, arch(0, 0, 1.5, 7.4, True), (x + (r + .02) * math.cos(v), y + (r + .02) * math.sin(v), 4.6), math.degrees(v) + 90, .3, GL)
        # Bays: buttresses, flyers, tall windows with a small rose above each pair
        nave = np.linspace(17, TR - 17, 7); choir = np.linspace(TR + 18, AP - 1, 5)
        for list_, side in ((nave, AI), (choir, CH)):
            for a in list_:
                for k in (-1, 1): pier(a, k * (side + 2.2), 1.9, 5, 27, k); flyer(a, k * (side + 1), k * (N + .1), 22, 29.5)
            for a, c in zip(list_, list_[1:]):
                for k in (-1, 1): m = (a + c) / 2; light(m, k * N, 2 - k, 21.5, 2, 9.4, 2, .5); rose(m, k * N, 2 - k, 34, 1.9); light(m, k * side, 2 - k, 4, 2.7, 8.4)
        for w in np.radians((-72, -46, -15.5, 15.5, 46, 72)):
            x = lambda r: (AP + r * math.cos(w), r * math.sin(w)); q = np.array(P(*x(CH - 1))); e = np.array(P(*x(N))); d = (e - q) / np.hypot(*(e - q)); n_ = np.array([-d[1], d[0]]) * .6
            s.box(*P(*x(CH - .5)), 0, 4.4, 1.8, 27, ST, math.degrees(math.atan2(d[1], d[0]))); pin(*x(CH - .5), 27, .8, 6)
            line = [(q + (e - q) * t, 22 + 8 * (1 - (1 - t) ** 1.7)) for t in np.linspace(0, 1, 6)]
            for (p, h), (r, i) in zip(line, line[1:]): [s.quad((*(p - n_ * f), h - c), (*(r - n_ * f), i - c), (*(r + n_ * f), i - c), (*(p + n_ * f), h - c), LT) for f, c in ((1, 0), (-1, 1.1))]; [s.quad((*(p + n_ * f), h - 1.1), (*(r + n_ * f), i - 1.1), (*(r + n_ * f), i), (*(p + n_ * f), h), ST) or s.quad((*(p + n_ * f), h), (*(r + n_ * f), i), (*(r + n_ * f), i - 1.1), (*(p + n_ * f), h - 1.1), ST) for f in (-1, 1)]
        for w in np.radians((-60, -30, 0, 30, 60)): v = math.atan2(u[1], u[0]) - w; x, y = P(AP + N * .985 * math.cos(w), N * .985 * math.sin(w)); panel(s, arch(0, 0, 2.5, 13, True), (x, y, 22.5), math.degrees(v) + 90, .5, GL)
        # The transept, each end with a rose, five lights and a deep porch of three doors
        s.block(R(TR - N, TR + N, -32, 32), 0, 37.6, ST); s.roof(R(TR - N - .4, TR + N + .4, -32, 32), 38.2, 12.8, CU, 'gabled', ST, along=(90 - turn + 90) % 180)
        for k in (-1, 1):
            way = 2 - k; s.block(R(TR - 16, TR - N, k * 16, k * 32) if k > 0 else R(TR - 16, TR - N, -32, -16), 0, 16, ST, '#8fa79b'); s.block(R(TR + N, TR + 16, 16, 32) if k > 0 else R(TR + N, TR + 16, -32, -16), 0, 16, ST, '#8fa79b')
            rose(TR, k * 32, way, 29.5, 5.6); light(TR, k * 32, way, 13.2, 1.9, 8.6, 5, .7); s.block(R(TR - N, TR + N, k * 32 - .5, k * 32 + .5), 36.4, 38.6, LT)
            for a in (TR - 11.8, TR + 11.8):  # towers that never got their spires
                s.block(R(a - 3.7, a + 3.7, k * 28 - 4.2, k * 28 + 4.2), 0, 46, ST, '#9a9078')
                for z_ in (18, 32): light(a, k * 32.2, way, z_, 1.5, 10, 2, .9); light(a - 3.7 if a < TR else a + 3.7, k * 28, 0 if a < TR else 2, z_, 1.5, 10, 2, .9)
                for e in (-3, 3): s.block(R(a + e - .8, a + e + .8, k * 32.4 - .9, k * 32.4 + .9), 0, 40, LT)
            s.block(R(TR - 17, TR + 17, k * 35.2 - 3.2, k * 35.2 + 3.2), 0, 1.4, DK)
            for a, w in ((TR - 11, 5.2), (TR, 7), (TR + 11, 5.2)):
                top = 8.8 if w > 6 else 7.4; sh = sg.box(-w / 2 - 1.9, 0, w / 2 + 1.9, top + .6).union(sg.Polygon([(-w / 2 - 1.9, top + .6), (w / 2 + 1.9, top + .6), (0, top + 5.4)])).difference(arch(0, 0, w, top, True)); x, y = P(a, k * 35.2); panel(s, sh, (x, y, 1.4), turn, 6.2, ST, side='#a99d82'); face(a, k * 32.6, way, 1.4, [arch(0, 0, w * .5, top * .6, True)], '#5f4b3a', .4)
                x0, x1 = P(a - w / 2 - 1.9, k * 35.2), 0
                for z_, k2 in ((0, 1),): r0, r1 = [(*P(a + e, k * 35.2 - 3.3), z) for e, z in ((-w / 2 - 2.2, top + 1.8), (0, top + 7), (w / 2 + 2.2, top + 1.8))], [(*P(a + e, k * 35.2 + 3.3), z) for e, z in ((-w / 2 - 2.2, top + 1.8), (0, top + 7), (w / 2 + 2.2, top + 1.8))]; [(s.quad(r0[i], r0[i + 1], r1[i + 1], r1[i], '#a7a392'), s.quad(r1[i], r1[i + 1], r0[i + 1], r0[i], '#a7a392')) for i in (0, 1)]
        # West front between the towers: three doors, three lights, the rose, a row of kings
        s.block(R(1.5, 14, -8, 8), 0, 46, ST); s.tri((*P(1.5, -7.6), 46), (*P(1.5, 7.6), 46), (*P(1.5, 0), 52.5), ST); s.tri((*P(1.6, 7.6), 46), (*P(1.6, -7.6), 46), (*P(1.6, 0), 52.5), ST)
        rose(1.5, 0, 0, 30, 6.2); light(1.5, 0, 0, 12.6, 2.7, 9.6, 3, 1.4); face(1.5, 0, 0, 0, [arch(b, .6, w + 1.6, h + 1.4, True) for b, w, h in ((-5, 2.9, 7), (0, 3.6, 8.2), (5, 2.9, 7))], LT, .5); face(1.5, 0, 0, 0, [arch(b, .6, w, h, True) for b, w, h in ((-5, 2.9, 7), (0, 3.6, 8.2), (5, 2.9, 7))], '#57463a', .8)
        face(1.5, 0, 0, 38.4, [arch(b, 0, .75, 3, True, 3) for b in np.linspace(-6.8, 6.8, 13)], DK, .35)
        for z_ in (11.2, 23.6, 37.6, 42.6, 45.6): s.block(R(.9, 1.8, -8, 8), z_, z_ + .6, LT)
        for k, rows, body in ((1, ((3, 9, 1), (16, 10, 2), (31, 11, 2)), 46), (-1, ((3, 9, 1), (16, 10, 2), (31, 12, 2), (48.5, 11.5, 2)), 62)):  # k 1 is the old plain tower, -1 the one with the lace spire
            b = k * 16; p = '#cabf9f' if k > 0 else ST; s.block(R(.5, 16.5, b - 8, b + 8), 0, 46, p, DK); s.block(R(1.2, 15.8, b - 7.3, b + 7.3), 46, body, p, DK) if body > 46 else None
            for z_, h, n in rows:
                off = .7 if z_ > 46 else 0
                for way, (x, y) in {0: (.5 + off, b), 2: (16.5 - off, b), 2 - k: (8.5, b + k * (8 - off)), **({2 + k: (8.5, b - k * (8 - off))} if z_ > 46 else {})}.items():
                    light(x, y, way, z_, 2.2 if n > 1 else 1.5, h, n, 2.4)
            for z_ in (14, 28.5, 45.2, 61.4): s.block(R(.1, 16.9, b - 8.4, b + 8.4).difference(R(1.6, 15.4, b - 6.9, b + 6.9)), z_, z_ + .8, LT) if z_ < body else None
            for a_ in (1.1, 15.9):
                for e in (-7.4, 7.4):
                    for z0, z1, w in ((0, 14, 1.9), (14, 29, 1.6), (29, body - .5, 1.3)): s.block(R(a_ - w, a_ + w, b + e - w, b + e + w), z0, z1, p)
            c = P(8.5, b); oc = turn + 22.5
            if k > 0:
                s.turned(*c, [(7.6, 46), (7.4, 60), (7.9, 60.6)], p, 8, turn=oc)
                for i in range(8):
                    v = math.radians(turn + 45 * i); x, y = c[0] + 7 * math.cos(v), c[1] + 7 * math.sin(v); panel(s, sg.Polygon([(-2.4, 0), (2.4, 0), (2.4, 9), (0, 20 if i % 2 else 17), (-2.4, 9)]), (x, y, 46), math.degrees(v) + 90, .9, LT); panel(s, arch(0, 0, 1.9, 10, True), (x + .4 * math.cos(v), y + .4 * math.sin(v), 47), math.degrees(v) + 90, .5, GL)
                s.turned(*c, [(7.3, 60), (.25, 103.5), (.25, 105)], '#c2b798', 8, turn=oc)
                for z_ in np.arange(64, 100, 3.2): r = 7.3 * (1 - (z_ - 60) / 43.6) + .14; s.turned(*c, [(r, z_), (r, z_ + .35)], DK, 8, turn=oc, top=False)
                for a_ in (1.4, 15.6):
                    for e in (-7, 7): pin(a_, b + e, 46, 1.2, 12, p)
            else:
                s.turned(*c, [(6, 62), (5.8, 74), (6.4, 74.6)], ST, 8, turn=oc)
                for i in range(8):
                    v = math.radians(turn + 45 * i); panel(s, arch(0, 0, 2.3, 9.6, True), (c[0] + 5.5 * math.cos(v), c[1] + 5.5 * math.sin(v), 63.5), math.degrees(v) + 90, .7, GL); panel(s, sg.Polygon([(-2, 0), (2, 0), (0, 6)]), (c[0] + 5.7 * math.cos(v), c[1] + 5.7 * math.sin(v), 74), math.degrees(v) + 90, .4, LT)
                    w = math.radians(oc + 45 * i); s.turned(c[0] + 6.3 * math.cos(w), c[1] + 6.3 * math.sin(w), [(.6, 62), (.55, 76), (.05, 83)], LT, 4)
                s.turned(*c, [(4.3, 74), (4.1, 85), (4.6, 85.5)], ST, 8, turn=oc); s.turned(*c, [(3.9, 85), (.25, 112), (.2, 114.5)], ST, 8, turn=oc)
                for i in range(8):
                    w = math.radians(oc + 45 * i); s.turned(c[0] + 4.4 * math.cos(w), c[1] + 4.4 * math.sin(w), [(.45, 76), (.4, 87), (.05, 92)], LT, 4)
                    for z_ in np.arange(87, 111, 2.4): r = 3.9 * (1 - (z_ - 85) / 27.4) + .1; s.box(c[0] + r * math.cos(w), c[1] + r * math.sin(w), z_, .55, .4, .6, LT, math.degrees(w))
                for a_ in (1.6, 15.4):
                    for e in (-6.8, 6.8): pin(a_, b + e, 62, 1.1, 15); s.tube([(*P(a_ + (8.5 - a_) * .1, b + e * .9), 70), (*P(8.5 + (a_ - 8.5) * .5, b + e * .5), 76)], .35, LT, 4)
        return [found(164, 'w102809767').buffer(1), R(-1, 145, -40, 40).buffer(1)]
    @mark(34, 'neuschwanstein', far=900)
    def _(s):
        """The castle from its mapped parts, in the colors of its limestone, brick and slate, with courses, parapets and the crag it stands on."""
        import random; from shapely.ops import unary_union
        tone = {'#f44e25': '#b06a4c', '#001a1a': '#4c5560', '#2b303b': '#4c5560', '#000000': '#4c5560', '#f2ebc0': '#e3d5b2', '#008000': '#56646b'}
        b, g = dressed(floors(3.4, 1.25, 2.7, 4.7, 3.4, '#4d535c'), osm(34), at(34), 110, lambda g, t, k: None, wall='#ebe6da', roof='#4c5560')
        pole = lambda f: max(q[2] for q in f) > 53 and all(math.hypot(q[0] + 37, q[1] + 34) < 1.9 for q in f)  # a chimney mapped without a height
        for (paint, kind), list_ in b.tris.items(): s.tris.setdefault((tone.get(paint.lower(), paint), kind), []).extend(f for f in list_ if not pole(f))
        band = lambda key, zs, paint='#d3ccbc', out=.35: [s.block(found(34, key).buffer(0).buffer(out, join_style=2).difference(found(34, key).buffer(0).buffer(-.4)), z, z + .5, paint) for z in zs]
        band('w223110819', (4, 17.5, 33.4)); band('w223140032', (4, 17.5, 32.4)); band('w1573767747', (10, 20, 30, 45.4), out=.6); band('w221599097', (52.2,), out=.7); band('w221599098', (10, 20, 27.5), out=.5); band('w223140028', (14, 28, 41.5), out=.6); band('w223311650', (8, 18, 30)); band('w223110820', (5.5, 16), '#dccaa6')
        for key, z in (('w1573767747', 46), ('w221599098', 33), ('w1573767743', 38)):  # battlements
            e = found(34, key).buffer(.5).exterior; n = int(e.length // 2)
            for i in range(n): q = e.interpolate((i + .5) / n, normalized=True); s.box(q.x, q.y, z, .9, .9, 1.3, '#ebe6da')
        whole = unary_union([x for x in g if x.area > 20]).buffer(0); r = random.Random(34); old = None
        for out, top in ((1.5, -.3), (5, -5), (9, -13), (15, -24)):  # the crag, in rough steps
            e = whole.buffer(out + 6).buffer(-6).simplify(2); e = max(parts(e), key=lambda q: q.area).exterior; ring = [(q.x + r.uniform(-1.4, 1.4) * (out > 2), q.y + r.uniform(-1.4, 1.4) * (out > 2), top + r.uniform(-1.6, 1.2) * (out > 2)) for q in (e.interpolate(i / 64, normalized=True) for i in range(64))]
            c0 = min(range(64), key=lambda i: abs(math.atan2(ring[i][1], ring[i][0]))); ring = ring[c0:] + ring[:c0]
            if old is None: s.flat(sg.Polygon([p[:2] for p in ring]).buffer(0), -.3, '#a9a597')
            else:
                for i in range(64): k = (i + 1) % 64; pa = ('#8f8b80', '#9b978b', '#858278')[i % 3]; s.quad(ring[i], ring[k], old[k], old[i], pa); s.quad(old[i], old[k], ring[k], ring[i], pa)
            old = ring
        return g
    @mark(116, 'potala-palace', far=900, rock=dict(kind='tuff', color='#9a8468'), style='nepal')
    def _(s):
        """The Potala on its hill: white walls that lean inward, the red palace in the middle, gilded roofs, stairs that climb the front. Heights are over 3645 m, the town's ground."""
        zero = 3645; l = height(116); MORE[116]['lift'] = round(zero - l.at(0, 0), 1); W, R, G, B = '#f1ece1', '#8a3c31', '#d4a63c', '#3c2a26'; t = 10; c = lambda u, v: spot(-15, 6, t, u, v)
        def ring(u0, u1, v0, v1): return ((u0, v0), (u1, v0), (u1, v1), (u0, v1))
        def hall_(u0, u1, v0, v1, low, high, paint, lean=.1, rows=99, step=4.1, lip=True, first=.3):
            k = (high - low) * lean; lo, hi = ring(u0, u1, v0, v1), ring(u0 + k, u1 - k, v0 + k, v1 - k); s.loft([[(*c(*p), low) for p in lo], [(*c(*p), high) for p in hi]], paint)
            for side in range(4):
                (a0, b0), (a1, b1), (e0, f0), (e1, f1) = lo[side], lo[(side + 1) % 4], hi[side], hi[(side + 1) % 4]; L = math.hypot(a1 - a0, b1 - b0); n = int((L - 2 * k - 3) // step); out = (((0, -1), (1, 0), (0, 1), (-1, 0))[side])
                for r_, z in enumerate(np.arange(high - 5.6, low + (high - low) * first, -5)):
                    if r_ >= rows: break
                    q = (z - low) / (high - low); q1 = (z + 3 - low) / (high - low); big = r_ == 0
                    for i in range(n):
                        f = (k + 1.5 + (L - 2 * k - 3) * (i + .5) / n) / L; w = (1.15 if big else .85) / L
                        def at2(x, qq, o=.14): u, v = a0 + (a1 - a0) * x, b0 + (b1 - b0) * x; d = k * qq; return c(u - out[0] * (d - o), v - out[1] * (d - o))
                        x0, x1 = f - w, f + w; s.quad((*at2(x0 - .5 * w, q), z - .25), (*at2(x1 + .5 * w, q), z - .25), (*at2(x1 + .15 * w, q1), z + 3), (*at2(x0 - .15 * w, q1), z + 3), B)
                        s.quad((*at2(x0 * .6 + x1 * .4, q, .2), z + .5), (*at2(x1 * .6 + x0 * .4, q, .2), z + .5), (*at2(x1 * .6 + x0 * .4, q1, .2), z + 2.4), (*at2(x0 * .6 + x1 * .4, q1, .2), z + 2.4), '#b98a4b') if big else None
                        s.quad((*at2(x0 - .5 * w, q1, .8), z + 3), (*at2(x1 + .5 * w, q1, .8), z + 3), (*at2(x1 + .5 * w, q1, .1), z + 3.5), (*at2(x0 - .5 * w, q1, .1), z + 3.5), '#e7ddc8')
            if lip:  # the dark red band of brushwood under each roof, between two white lines
                P = lambda o: sg.Polygon([c(*p) for p in ring(u0 + k - o, u1 - k + o, v0 + k - o, v1 - k + o)]); s.block(P(.35), high - .2, high + .5, '#e9dfcb'); s.block(P(.2), high + .5, high + 2.6, '#6e2b26'); s.block(P(.5).difference(P(-1.1)), high + 2.6, high + 3.5, '#e9dfcb'); s.flat(P(-1), high + 2.7, '#b9ab93')
        # Foot walls, then the wings, then the palaces
        hall_(-172, -112, -34, 22, 24, 66, W, .14); hall_(-132, -50, -30, 34, 22, 84, W, .11); hall_(-60, -34, -36, 30, 20, 98, W, .1, step=4.6)
        hall_(-46, 44, -42, 36, 14, 74, W, .15, rows=5); hall_(-38, 38, -30, 40, 60, 112, R, .06, step=3.9); hall_(36, 62, -34, 32, 18, 103, W, .09, step=4.6)
        hall_(52, 128, -30, 42, 20, 95, W, .1); hall_(66, 112, -12, 38, 80, 106, W, .05); hall_(118, 176, -26, 32, 20, 72, W, .12); hall_(160, 196, -18, 22, 22, 54, W, .12)
        for u, v, r, h in ((-172, -8, 17, 62), (184, 2, 15, 58), (150, 30, 12, 60)):
            s.turned(*c(u, v), [(r * 1.28, 14), (r, h), (r + .3, h), (r + .3, h + 2.4), (r + .6, h + 2.4), (r + .6, h + 3.2), (r - .6, h + 3.2)], W, 22); s.turned(*c(u, v), [(r + .34, h + .3), (r + .34, h + 2.3)], '#6e2b26', 22, top=False)
        s.box(*c(2, -25.2), 88, 20, .6, 20, '#e6c372', t); [s.box(*c(2, -25.6), 90 + i * 5.2, 17, .5, 2.6, B, t) for i in range(4)]  # the curtained balconies down the middle
        for u, v, w, d, z in ((-24, 24, 17, 11, 115), (-1, 26, 21, 12, 116), (23, 22, 16, 11, 115), (-26, -8, 12, 9, 115), (-8, -10, 9, 8, 115), (10, -9, 9, 8, 115), (27, -7, 12, 9, 115), (88, 26, 14, 9, 109)):
            s.box(*c(u, v), z - 2, w, d, 6.4, R, t); s.box(*c(u, v), z + 3.6, w + 1, d + 1, .8, '#e0bd62', t); eaves(s, *c(u, v), z + 4.4, w, d, 5.4, G, t, 2, .9, trim='#b98a2c'); s.turned(*c(u, v), [(.9, z + 9.6), (.5, z + 11), (.8, z + 11.6), (.05, z + 13.6)], G, 8)
        for u in (-34, 34, -12, 14, 60, 120, -60, -124): z = 116 if abs(u) < 40 else 98 if u in (60, 120) else 90; s.turned(*c(u, -24 if abs(u) < 40 else -18), [(1, z - 3), (1, z + 2.6), (1.25, z + 2.8), (.1, z + 4.4)], G if abs(u) < 40 else '#4a3430', 8)
        # Two stairs zigzag up the hill between low walls, laid on the ground itself
        deep = lambda x, y: max(l.at(x + a, y + b_) for a in (-2, 0, 2) for b_ in (-2, 0, 2)) - zero
        for legs in (((-100, -80), (-18, -70), (-92, -58), (-44, -44)), ((126, -80), (44, -70), (118, -58), (68, -44))):
            for (a0, b0), (a1, b1) in zip(legs, legs[1:]):
                n = 30
                for k in range(n):
                    (x0, y0), (x1, y1) = (c(a0 + (a1 - a0) * f, b0 + (b1 - b0) * f) for f in (k / n, (k + 1) / n)); q = sg.LineString([(x0, y0), (x1, y1)]); h = deep((x0 + x1) / 2, (y0 + y1) / 2) + .6
                    s.block(q.buffer(3.6, cap_style=2), h - 26, h, W, '#cfc5b0', under=False); s.block(q.parallel_offset(3.6, 'right' if a1 > a0 else 'left').buffer(.5, cap_style=2), h - 26, h + 1.3, W, '#8b7a68', under=False)
        return [found(116, 'w31475419').buffer(3), sg.Polygon([c(*p) for p in ring(-110, 124, -72, -20)])]
    @mark(47, 'blue-mosque', by='LazyReptile5397', href='https://sketchfab.com/3d-models/0eb01a4add014f518ca69dddff9f59cf', terms='CC BY-SA 4.0')
    def _(s):
        lead = {'#9ba0a3', '#8a8b89', '#636364'}; paint = lambda c_: '#8b959b' if c_ in lead else {'#c9c3ba': '#d2cabb', '#c1bbb2': '#cbc3b4', '#d0cbc3': '#d8d1c3', '#b0ada9': '#bdb6a8', '#ae988c': '#b9a796', '#a07165': '#a98473', '#e6e6e6': '#dfc06a'}.get(c_, c_)
        s.add(soft(f'{RAW}/soft/bluem.gz', 1, paint, None, 0, (0, 0)), (*MOSQUE[2:], .1), MOSQUE[1], MOSQUE[0]); return [*hull(s, 1)]
    @mark(158, 'niagara-falls', far=1500, rock=dict(kind='beds', color='#8b8578'))
    def _(s): return []
    @mark(142, 'victoria-falls', far=1500, rock=dict(kind='beds', color='#6d5b4d'))
    def _(s): return []
    @mark(144, 'iguazu-falls', far=1500, style='fiordland', rock=dict(kind='beds', color='#6a4a3c'))
    def _(s): return []
    @mark(148, 'uluru', far=2200, dry=1, look=dict(DUST, ground='#b4693f', wild='#a9683f', road='#8a5a40', rock='#b05a34', green='#8c7f4c', country=True, clear=16000), rock=dict(kind='domes', color='#b4592f'))
    def _(s): return []
    @mark(137, 'valley-of-the-kings', far=900, dry=1, drape=1, look=dict(DUST, ground='#d3b88c', wild='#cdb083', rock='#cfae7f', country=True), rock=dict(kind='tuff', color='#c39c68'))
    def _(s):
        out = []
        for id_, (q, t) in mapped(137).items():
            if max(abs(v) for p in q for v in p) > 900: continue
            if t.get('barrier') == 'wall': along(s, q, .7, .8, '#dccaa6')
            elif 'building' in t and len(q) > 3:
                b = sg.Polygon(q).buffer(0); out.append(b.buffer(1))
                s.block(b, -2, 2.6, '#cdb78f', '#bda681')
        return out
    @mark(14, 'machu-picchu', far=1500, drape=1, style='fiordland', rock=dict(kind='granite', color='#8f8b7c'))
    def _(s):
        all_ = []; houses = []; far = lambda q: max(abs(v) for p in q for v in p) > 620
        for id_, (q, t) in mapped(14).items():
            if far(q): continue
            if t.get('barrier') in ('retaining_wall', 'wall'): along(s, q, 1.5 if t['barrier'] == 'wall' else .9, .9, '#aaa595', -2.6); all_.append(sg.LineString(q).buffer(9))
            elif t.get('building') == 'ruins' and len(q) > 3:
                b = sg.Polygon(q).buffer(0)
                for p in parts(b):
                    all_.append(p.buffer(9)); houses.append(p.buffer(1)); inner = p.buffer(-.85, join_style=2); s.flat(inner, .15, '#7f8a58') if not inner.is_empty else None; w = p.difference(inner)
                    s.walls(w, -2.5, 3.1, '#a39d8c'); s.flat(w, 3.1, '#bdb7a5')
                    m, u, o, L, W = frame(p)
                    if L > 3.2 and W > 2 and p.area > .8 * 4 * L * W:  # its two gables still stand
                        for k in (-1, 1):
                            c = m + u * k * (L - .45); panel(s, sg.Polygon([(-W, 3), (W, 3), (.3, 3 + W * 1.05), (-.3, 3 + W * 1.05)]), (*c, 0), math.degrees(math.atan2(o[1], o[0])), .8, '#aaa493')
        return [p for p in parts(unary_union(all_).buffer(6).buffer(-4).simplify(1.5)) if p.area > 60]
    @mark(155, 'panama-canal', far=1200)
    def _(s):
        """Miraflores Locks: two lanes side by side, two steps of a pair each, 33.5 m wide."""
        l = height(155); MORE[155]['lift'] = round(-l.at(0, 0) - 10, 1); z = lambda v: v + 10; u = np.array([.683, -.7305]); u = u / np.hypot(*u); o = np.array([-u[1], u[0]]); mid = np.array([-22, -34]); turn = math.degrees(math.atan2(u[1], u[0]))
        at_ = lambda a, b: tuple(mid + u * a + o * b); bar = lambda a0, a1, b0, b1: sg.Polygon([at_(a0, b0), at_(a1, b0), at_(a1, b1), at_(a0, b1)])
        grey, pale = '#b9b5aa', '#c9c5ba'; steps = [(-345, 0, 16.5, 18.2), (0, 345, 8.2, 10), (345, 470, 1.2, 4.6)]; LANE = 24.5; wide = 33.5
        for a0, a1, water, top in steps:
            for b0, b1 in ((-LANE - wide / 2 - 14, -LANE - wide / 2), (-LANE + wide / 2, LANE - wide / 2), (LANE + wide / 2, LANE + wide / 2 + 14)):
                if a0 == 345 and b0 != -LANE + wide / 2: continue
                s.block(bar(a0, a1, b0, b1), z(-6), z(top), grey, pale)
                for b in (b0 + 2.5, b1 - 2.5): s.block(bar(a0, a1, b - .5, b + .5), z(top), z(top + .25), '#77736b')
            if a0 < 345:
                for b in (-LANE, LANE): s.flat(bar(a0, a1, b - wide / 2, b + wide / 2), z(water), '#3b6f78')
        s.block(bar(-620, -345, -6, 6), z(6), z(18), grey, pale)
        for a, top in ((-345, 18), (-318, 18), (-14, 18), (10, 18), (318, 10), (343, 10)):  # mitered gates point upstream
            for b in (-LANE, LANE):
                tip = at_(a - 7, b)
                for k in (-1, 1):
                    e = at_(a, b + k * wide / 2); q = sg.LineString([e, tip]).buffer(1.1, cap_style=2); s.block(q, z(-4), z(top), '#4d565b', '#8e8c84')
        # The control house on the middle wall
        c = at_(28, 0); s.dress = floors(1.2, 1.5, 2.4, 4, 3.4, '#5d6a70'); s.box(*c, z(10), 36, 11, 13, '#efeadd', turn); s.dress = None; s.roof(rect(*c, 39, 14, turn), z(23), 3.2, '#b3573f', 'hipped')
        for a in range(-300, 330, 75):
            for b in (-LANE - wide / 2 - 11, LANE + wide / 2 + 11): top = 18.2 if a < 0 else 10; x, y = at_(a, b); s.turned(x, y, [(.35, z(top)), (.2, z(top + 21))], '#cfd0cc', 6); s.box(x, y, z(top + 20.6), 5, 1, .8, '#e6e6e0', turn)
        ship(s, lambda a, b: at_(a + 172, b + LANE), z(8.2), 268, 30.5, '#26496b', True); ship(s, lambda a, b: at_(a - 175, b - LANE), z(16.5), 190, 27, '#7e3a32', False)
        for a, top in ((70, 10), (275, 10), (-262, 18.2), (-90, 18.2)):  # the locomotives that hold them
            for b in (-3.5, 3.5) if top == 10 else (-4, -44): x, y = at_(a, b if top == 10 else b); s.box(x, y, z(top), 9, 2.6, 3, '#d3d6d6', turn)
        return [bar(-350, 350, -LANE - wide / 2 - 16, LANE + wide / 2 + 16)]
    @mark(152, 'hoover-dam', far=1500, dry=1, look=dict(DUST, ground='#a98a6a', wild='#9f8365', rock='#8f6d52', water='#2f6f86', country=True), rock=dict(kind='tuff', color='#8f6d52'))
    def _(s):
        zero = 190; l = height(152); MORE[152]['lift'] = round(zero - l.at(0, 0), 1); g = mapped(152); z = lambda v: v - zero; wall = '#cfc6b2'; crest = z(376)
        # The crest is part of a circle; the road over it gives its middle
        p = np.array(g['w100867332'][0][3:] + g['w746055186'][0][:-2]); A = np.c_[2 * p, np.ones(len(p))]; cx, cy, k = np.linalg.lstsq(A, (p ** 2).sum(1), rcond=None)[0]; R = math.sqrt(k + cx * cx + cy * cy)
        a = np.unwrap(np.arctan2(p[:, 1] - cy, p[:, 0] - cx)); a0, a1 = a.min() - .28, a.max() + .28; print('   crest', round(cx), round(cy), round(R), np.degrees([a0, a1]).round())
        T = np.linspace(a0, a1, 49); on = lambda r, t, h: (cx + r * math.cos(t), cy + r * math.sin(t), h)
        rows = [(7, 0), (7.6, 12), (10, 30), (16, 55), (27, 82), (43, 108), (64, 134), (90, 158), (112, 184)]
        for t, u in zip(T, T[1:]):
            for (r0, d0), (r1, d1) in zip(rows, rows[1:]): s.quad(on(R - r1, u, crest - d1), on(R - r1, t, crest - d1), on(R - r0, t, crest - d0), on(R - r0, u, crest - d0), wall)
            s.quad(on(R + 7, t, crest), on(R + 7, t, crest - 70), on(R + 7, u, crest - 70), on(R + 7, u, crest), wall); s.quad(on(R - 7, t, crest), on(R + 7, t, crest), on(R + 7, u, crest), on(R - 7, u, crest), '#77736c')
            for r in (R - 7.4, R + 7): s.quad(on(r, t, crest + 1.2), on(r, u, crest + 1.2), on(r, u, crest), on(r, t, crest), '#ddd5c3'); s.quad(on(r, u, crest + 1.2), on(r, t, crest + 1.2), on(r, t, crest), on(r, u, crest), '#ddd5c3')
        for t, w in ((a0, -1), (a1, 1)):  # where the arch meets the canyon, the crest runs on into the rock
            d = np.array([-math.sin(t), math.cos(t)]) * w; e = np.array(on(R, t, 0)[:2]); k = next((k for k in range(4, 130, 4) if l.at(*(e + d * k)) > 374), 60); print('   wing', w, k, round(l.at(*e)), round(l.at(*(e + d * k))))
            s.block(sg.LineString([e - d * 2, e + d * (k + 6)]).buffer(7.4, cap_style=2), crest - 75, crest, wall, '#77736c')
        for k in (.33, .44, .56, .67):  # the towers that stand out of the crest
            t = a0 + (a1 - a0) * k; x, y, _ = on(R - 9, t, 0); s.box(x, y, crest - 22, 9, 13, 34, '#d9d1be', math.degrees(t)); s.box(x, y, crest + 12, 7, 10, 2.5, '#c8bea8', math.degrees(t))
        for id_ in ('w120468642', 'w120468643', 'w120468644', 'w242824653'):
            c = sg.Polygon(g[id_][0]).centroid; s.turned(c.x, c.y, [(9.4, z(300)), (9.2, z(376)), (10.6, z(377)), (10.6, z(380)), (8, z(381)), (7.4, z(391)), (5, z(393)), (4.4, z(397)), (0, z(399))], '#d5ccb8', 12)
            for i in range(12): w = 2 * math.pi * i / 12; s.box(c.x + 9.9 * math.cos(w), c.y + 9.9 * math.sin(w), z(300), 1.6, 1.1, 74, '#e0d8c6', math.degrees(w))
        s.dress = floors(6, 2.4, 9, 40, 6.5, '#4d5a63'); s.block(sg.Polygon(g['w743151512'][0]).buffer(0), z(196), z(232), '#d2c9b5', '#a9a294'); s.dress = None
        for id_ in ('w89604268', 'w160693668', 'w89604272', 'w742662200', 'w743741967', 'w89604273'):
            q = sg.Polygon(g[id_][0]).buffer(0); h = l.at(q.centroid.x, q.centroid.y); s.block(q, z(h - 12), z(h + 11), '#c9b595', '#b7a88e')
        # The bridge: two roads on one pair of concrete arches
        b = sg.Polygon(g['w1041460706'][0]).buffer(0); m, u, o, L, W = frame(b); ends = [l.at(*(m + u * L * k)) for k in (-.97, .97)]; deck = z(max(ends) + 2); s.block(b, deck - 2.4, deck, '#b9b4aa', '#6d6c6b'); print('   bridge', round(2 * L), 'm, deck', round(max(ends)))
        span = 161.5; line = lambda x, v, h: (*(m + u * x + o * v), h); foot = deck - 92; rise = lambda x: foot + 84 * (1 - (x / span) ** 2)
        for v in (-9, 9): s.tube([line(x, v, rise(x)) for x in np.linspace(-span, span, 25)], [3.4 - .9 * (1 - abs(x) / span) for x in np.linspace(-span, span, 25)], '#c9c3b6', 4)
        for x in np.arange(-L + 22, L - 10, 37):
            low = rise(x) if abs(x) < span else z(l.at(*(m + u * x)) - 4)
            if deck - low > 5:
                for v in (-9, 9): q = m + u * x + o * v; s.box(*q, low, 3, 4.5, deck - 2.4 - low, '#c3bdb0', math.degrees(math.atan2(u[1], u[0])))
        return [b.buffer(1), sg.Polygon(g['w743151512'][0]).buffer(2), sg.Polygon([on(R + 9, t, 0)[:2] for t in T] + [on(R - 100, t, 0)[:2] for t in T[::-1]]).buffer(0), *(sg.Polygon(g[i][0]).buffer(1) for i in ('w120468642', 'w120468643', 'w120468644', 'w242824653', 'w89604268', 'w160693668', 'w89604272', 'w742662200', 'w743741967', 'w89604273'))]
    V = {116: (8, .16, 300, 50, 320, -5, -10), 164: (62, .17, 215, 44, 150, 15, 15), 47: (152, .3, 215, 20, 150, -8, 8), 34: (42, .3, 170, 24, 104, -4, -6), 158: (194, .28, 900, 20, 760, -60, -160), 142: (322, .36, 1150, -30, 1100, -160, 20), 144: (150, .36, 1100, 0, 900, -115, 330), 148: (28, .1, 2900, 90, 2700, 0, -130), 137: (222, .2, 620, 40, 420, -90, -90), 14: (335, .33, 430, 0, 290, 0, 20), 152: (36, .52, 335, 100, 246, -30, -20), 155: (338, .3, 430, 12, 330, 50, -95)}
    for n, v in V.items(): MORE[n]['view'] = v
    for k in ('lift', 'bare'): MORE[116].pop(k, None)
    MORE[34]['bare'] = 80
