"""Landmarks nobody has drawn in parts, built from their published sizes."""
def join(g): globals().update({k: v for k, v in g.items() if not k.startswith('__')}); shapes()

def shapes():
    E = lambda s: (lambda b: b(s))
    @mark(96, 'belem-tower')
    def _(s):
        p, t = '#e9dfc8', 9 * -1 + 90  # its bastion points into the river, just west of south
        q = lambda u, v: spot(1, 1, -99, u, v); s.loft([[(*q(a, b), z) for a, b in ((-9, -12.5), (9, -12.5), (19, -6), (19, 6), (9, 12.5), (-9, 12.5))] for z in (-2, 8.5)], p)
        ring = [q(a, b) for a, b in ((-9, -12.5), (9, -12.5), (19, -6), (19, 6), (9, 12.5), (-9, 12.5))]; battlement(s, ring, 8.5, 9.8, .8, p, 1.1, 1.1)
        for a, b in ((9, -12.5), (19, -6), (19, 6), (9, 12.5), (-8, -12.5), (-8, 12.5)): s.turned(*q(a, b), [(.5, 4.5), (1.5, 6.3), (1.5, 11), (1.7, 11.2), (1.5, 12.2), (.9, 13.4), (.1, 14.4)], p, 10)
        s.box(*q(-15, 0), -2, 12.5, 12.5, 27, p, -99); s.box(*q(-15, 0), 19.5, 14.6, 14.6, 1.6, p, -99); c = [q(-15 + a * 7, b * 7) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))]; battlement(s, c, 21, 22, .6, p, 1, 1.1)
        for a in (-1, 1):
            for b in (-1, 1):
                s.turned(*q(-15 + a * 7, b * 7), [(.5, 17.5), (1.5, 19.5), (1.5, 24), (1.7, 24.2), (1.4, 25.2), (.1, 27)], p, 10); s.turned(*q(-15 + a * 4, b * 4), [(.4, 27), (1, 28), (1, 30), (.9, 31), (.1, 32.5)], p, 8)
        s.box(*q(-15, 0), 25, 9, 9, 4, p, -99); s.box(*q(-8.2, 0), 13, 2, 9, 4.5, '#dcd0b5', -99)
        for k in (-3.2, 0, 3.2): s.box(*q(-7.2, k), 13.6, .3, 1.6, 2.9, '#6f6758', -99)
        for k in (-6, -2, 2, 6):
            for w in (-1, 1): s.box(*q(k, w * 12.45), 3, 1.6, .5, 1.8, '#6f6758', -99)
        return [found(96, 'w24341353').buffer(3)]
    @mark(119, 'prambanan', by='imanboer', href=SKETCH + 'cdd1b1ad94044be58d5fff6ae2485b37')
    def _(s):
        tint = lambda c: '#%02x%02x%02x' % tuple(int(int(c[i:i + 2], 16) * .8 + 56) for i in (1, 3, 5)); a, b = soft(f'{RAW}/soft/119_0.gz', 1, tint), soft(f'{RAW}/soft/119_small.gz', 1, tint)
        s.add(a, (-47, 2, 1.4), 0, .8)
        for x, y, z in ((-48, 39, .58), (-48, -35, .58), (1, 2, .48), (1, 37, .42), (1, -33, .42), (-22, 52, .3), (-22, -49, .3)): s.add(b, (x, y, 1.4), 0, z)
        s.block(rect(-29, 0, 110, 112), -2, 1.4, '#a89f8f', '#b9ae97'); gone = [rect(-29, 0, 114, 116)]
        for i, (g, t, k) in enumerate(read(osm(119), at(119))):  # the small shrines around them, most of them fallen
            x, y = g.centroid.x, g.centroid.y
            if t.get('building') != 'temple' or g.area > 130 or gone[0].contains(g.centroid): continue
            m_, u, o, A, B = frame(max(parts(g), key=lambda q: q.area)); r = math.degrees(math.atan2(u[1], u[0])); gone.append(g.buffer(1)); s.box(x, y, -1, 2 * A, 2 * B, 2.1, '#8f8778', r)
            if i % 11 == 0: [s.box(x, y, z, k * A, k * B, h, '#8a8274', r) for z, k, h in ((1, 1.5, 4), (5, 1.25, 1.6), (6.6, .95, 1.6), (8.2, .65, 1.6))]; s.turned(x, y, [(.8, 9.8), (.6, 11), (.05, 12.4)], '#8a8274', 8)
            else: s.turned(x, y, [(min(A, B) * .6, 1), (min(A, B) * .35, 1.9), (.2, 2.3)], '#9c9484', 6)
        return gone
    @mark(11, 'great-wall-at-mutianyu', drape=1, far=1400)
    def _(s):
        p = '#b8ab95'; n = 0
        for e in json.load(open(osm(11))):
            t = e.get('tags', {})
            if t.get('barrier') in ('city_wall', 'wall') and e.get('geometry') and len(e['geometry']) > 2 or t.get('historic') in ('citywalls', 'city_wall') and e['type'] == 'way': battlement(s, line(e, 11), -2, 6.2, 5.4, p, 1.3, 1.5, 6); n += 1
        for g, t, k in read(osm(11), at(11)):
            if 'building' in t and 50 < g.area < 400 and (math.hypot(g.centroid.x, g.centroid.y) < 130 or 'ower' in (t.get('name:en') or t.get('name', '')) or 'lou' in (t.get('name:en') or '')):
                c = g.centroid; m, u, o, a, b = frame(g); w = math.degrees(math.atan2(u[1], u[0])); a, b = min(a, 7), min(b, 6); s.box(c.x, c.y, -2, 2 * a, 2 * b, 12, p, w); q = [spot(c.x, c.y, w, i * a, j * b) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))]; battlement(s, q, 10, 10.6, .6, p, 1.1, 1.3)
                for i in (-.5, .5):
                    for j in (-1, 1): s.box(*spot(c.x, c.y, w, i * a, j * (b + .02)), 5.6, 1.1, .2, 2, '#5d564b', w)
                s.roof(rect(c.x, c.y, a * 1.1, b * 1.1, w), 10, 3.4, '#7d7669', 'gabled', wall=p)
        return []
    @mark(59, 'hollywood-sign', far=900)
    def _(s):
        t, w, h = .0, 2.6, 14; sh = {}
        sh['H'] = (9.4, [sg.box(0, 0, w, h), sg.box(6.8, 0, 9.4, h), sg.box(0, 5.7, 9.4, 8.3)]); sh['L'] = (8, [sg.box(0, 0, w, h), sg.box(0, 0, 8, w)]); sh['W'] = (13, [sg.Polygon([(0, h), (2.6, h), (4.4, 4), (5.4, h), (7.6, h), (8.6, 4), (10.4, h), (13, h), (9.8, 0), (7.4, 0), (6.5, 5.5), (5.6, 0), (3.2, 0)])])
        o = sg.Polygon([(5 + 5 * math.cos(a), 7 + 7 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 20, endpoint=False)]); sh['O'] = (10, [o.difference(sg.Polygon([(5 + 2.4 * math.cos(a), 7 + 4.4 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 16, endpoint=False)]))]); sh['Y'] = (10, [sg.Polygon([(0, h), (2.9, h), (5, 8.6), (7.1, h), (10, h), (6.3, 6), (6.3, 0), (3.7, 0), (3.7, 6)])])
        sh['D'] = (9.6, [sg.Polygon([(0, 0), (4.5, 0), (8, 2), (9.6, 7), (8, 12), (4.5, 14), (0, 14)]).difference(sg.Polygon([(2.6, 2.5), (4.3, 2.5), (6.2, 4), (7, 7), (6.2, 10), (4.3, 11.5), (2.6, 11.5)]))])
        u = -54
        for i, c in enumerate('HOLLYWOOD'):
            wide, ps = sh[c]; x, y = spot(0, 0, 12, u + wide / 2, [0, 3, 4, 3, 1, 1, 2, 3, 4][i]); panel(s, unary_union(ps), (*spot(x, y, 12, -wide / 2, 0), 3 + [0, 0, 0, 0, 0, 0, 1, 4, 8][i]), 12, 1, '#f7f5f0')
            for k in (.2, .8): s.tube([(*spot(x, y, 12, (k - .5) * wide, 0), 3.4), (*spot(x, y, 12, (k - .5) * wide, 1), -14)], .25, '#8b8b86', 5)
            u += wide + 2.3
        return []
    @mark(65, 'metropolitan-museum')
    def _(s):
        p = max(parts(found(65, 'r3698894')), key=lambda q: q.area).buffer(0); st, t = '#e6ddca', -119 + 90; face = -29  # Fifth Avenue looks on its long east-southeast side
        s.block(p, 0, 17, st, '#c8c4ba', kind='stone'); m, u, o, A, B = frame(p); w = math.degrees(math.atan2(u[1], u[0])); d = np.array([math.sin(math.radians(119)), math.cos(math.radians(119))]); edge = max(np.array(c[:2]) @ d for c in p.exterior.coords)
        f = lambda a, b: tuple(np.array(m) + d * (edge - np.array(m) @ d + b) + u * a); long_ = w
        for a in (-95, -60, 60, 95): s.roof(rect(*f(a, -42), 30, 46, long_), 17, 5, '#a9bdc3', 'hipped')
        s.box(*f(0, -16), 0, 46, 34, 24, st, long_); s.box(*f(0, -16), 24, 48, 36, 1.4, st, long_); s.box(*f(0, -18), 25.4, 40, 26, 3, '#d4cbb8', long_)
        for a in (-72, 72): s.box(*f(a, -14), 0, 78, 26, 19, st, long_, kind='stone'); s.box(*f(a, -14), 19, 80, 28, 1.2, st, long_)
        for a in (-20.5, -16.5, -7.2, -3.8, 3.8, 7.2, 16.5, 20.5): column(s, *f(a, 2), 4, 1.05, 15.6, '#efe8d8', 12)
        for a in (-18.5, -5.5, 5.5, 18.5): s.box(*f(a, 1.4), 19.6, 6, 4, 3.4, '#efe8d8', long_); s.box(*f(a, 1.4), 23, 4, 3, 3, '#e3d9c4', long_)
        for a in (-12, 0, 12): panel(s, arch(0, 4, 6.4, 13.4), (*f(a, 1.1), 0), long_, .5, '#6d675c')
        for k in range(8): s.box(*f(0, 4 + (8 - k) * .9), 0, 42 + (8 - k) * 1.2, 5 + (8 - k) * 1.8, .5 * (k + 1), '#d9d2c3', long_)
        return [p.buffer(1)]
    @mark(72, 'pompeii', drape=1, far=800)
    def _(s):
        g = []
        for p, t, k in read(osm(72), at(72)):
            if 'building' not in t or p.area < 12 or t.get('building') in ('roof',): continue
            for q in parts(p):
                c = (q.centroid.x * 7 + q.centroid.y * 13) % 1; i = q.buffer(-.7); s.block(q.difference(i), -1, 2.4 + 2.2 * c, ['#b99a7c', '#c4a98a', '#ad8a6e'][int(c * 3)], '#d0bda1'); s.flat(i, .25, '#cbb798'); g.append(q)
                if q.area > 300:
                    a = i.buffer(-3.2)
                    for r in parts(a): s.block(r.difference(r.buffer(-.5)), 0, 2.6, '#b6967a', '#c9b497')
        near = unary_union([q.buffer(1) for q in g]); import shapely; shapely.prepare(near); n = 0
        for e in json.load(open(osm(72))):
            if (e.get('tags') or {}).get('barrier') != 'wall' or not e.get('geometry'): continue
            la, lo = at(72); q = [((v['lon'] - lo) * 111320 * math.cos(math.radians(la)), (v['lat'] - la) * 111320) for v in e['geometry']]
            for a, b in zip(q, q[1:]):
                d = math.dist(a, b); x, y = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
                if d < 1 or math.hypot(x, y) > 560: continue
                v = (x * 3 + y * 7) % 1; n += 1; s.box(x, y, -.6, d + .4, .55, 2.6 + 1.8 * v, ['#b99a7c', '#c4a98a', '#ad8a6e'][int(v * 3)], math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])))
        print('  walls', n)
        return g
    @mark(90, 'pont-du-gard', far=900)
    def _(s):
        p, t = '#d9bd8c', -42; x, y = 6, -6
        def tier(z, h, long_, n, w, deep, off=0, foot=0):
            b = sg.box(-long_ / 2, z - foot, long_ / 2, z + h); step = long_ / n; b = b.difference(unary_union([arch(-long_ / 2 + step * (i + .5), z - foot - 1, w, h + foot + 1 - min(2.4, h * .2)) for i in range(n)])); panel(s, b, (*spot(x, y, t, off, 0), 0), t, deep, p)
            s.box(*spot(x, y, t, off, 0), z + h - .6, long_, deep + 1, .6, '#cfb282', t)
        tier(-4, 22, 142, 6, 19, 6.4, 0, 6); tier(18, 20, 242, 11, 17.4, 4.6, 0, 4); tier(38, 7.4, 262, 35, 5.2, 3.1); s.box(*spot(x, y, t, 0, 0), 45.4, 264, 3.6, .6, p, t)
        s.box(*spot(x, y, t, 0, 5), 16.8, 150, 4, 1.2, p, t); return []
    @mark(98, 'dubrovnik-city-walls', drape=1, far=700)
    def _(s):
        p = '#d8cbb0'
        for e in json.load(open(osm(98))):
            t = e.get('tags', {})
            if e['type'] == 'way' and e.get('geometry') and (t.get('barrier') == 'city_wall' or t.get('historic') in ('citywalls', 'city_wall')):
                q = line(e, 98); L = sg.LineString(q).simplify(1)
                if L.length > 25: battlement(s, list(L.coords), -3, 11, 3.6, p, 1.2, 1.2, 9)
        for k, h in (('w172454061', 20), ('w165354386', 18), ('w172461166', 15), ('w843280380', 15)):
            g = found(98, k); s.block(g.simplify(.5), -4, h, p, '#cabb9c')
            for r in parts(g.simplify(1)): battlement(s, list(r.exterior.coords), h, h + .6, .9, p, 1.3, 1.4)
        c = found(98, 'w172454061').centroid; s.turned(c.x, c.y, [(10.5, 18), (10, 25), (11.2, 26), (11.2, 27.6)], p, 24); battlement(s, [(c.x + 10.9 * math.cos(a), c.y + 10.9 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 25)], 27.6, 28, .7, p, .9, 1.3); s.turned(c.x, c.y, [(4, 27), (3.8, 32.5)], p, 14)
        return [found(98, k).buffer(1) for k in ('w172454061', 'w165354386', 'w172461166')]
    @mark(105, 'meiji-shrine')
    def _(s):
        g, w = '#7fa193', '#8a6b50'; t = -5; c = lambda u, v: spot(0, 5, t, u, v); k = dict(wall=w, roof=g, stone='#cdc8bc', trim='#6f9184')
        hall(s, *c(0, -6), 0, 26, 17, 6, 8.5, t, base=1.2, **k); hall(s, *c(0, 17), 0, 15, 10, 6, 7, t, base=1.2, **k); hall(s, *c(0, 46), 0, 15, 11, 7, 8.5, t, base=2, **k); hall(s, *c(0, -58), 0, 21, 9, 7.5, 7, t, base=.8, **k)
        for a in (-1, 1):
            for m in (-1, 0, 1): hall(s, *c(a * 31, -18 + m * 24), 0, 24, 6, 3.6, 3.6, t + 90, base=.4, **k)
            hall(s, *c(a * 21, -56), 0, 19, 6, 3.6, 3.6, t, base=.4, **k); hall(s, *c(a * 20, 16), 0, 18, 7, 4, 4, t, base=.6, **k); hall(s, *c(a * 31, 34), 0, 16, 7, 4, 4, t + 90, base=.5, **k)
        return [found(105, 'r3603909').buffer(4), rect(*c(0, -4), 78, 130, t)]
    @mark(108, 'himeji-castle', far=500)
    def _(s):
        W, R, st = '#f3f1ea', '#a3a8aa', '#a79f90'; t = -5
        def keep(x, y, z, sizes, hs, base, turn=t):
            (w, d) = sizes[0]; s.loft([[(*spot(x, y, turn, a * (w / 2 + o), b * (d / 2 + o)), zz) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for o, zz in ((base * .42, z - base - 3), (base * .14, z - base * .4), (0, z))], st)
            for i, ((w, d), h) in enumerate(zip(sizes, hs)):
                s.box(x, y, z, w, d, h, W, turn)
                for j in range(max(2, int(w // 4))):
                    for v in (-1, 1): s.box(*spot(x, y, turn, -w / 2 + (j + .5) * w / max(2, int(w // 4)), v * (d / 2 + .03)), z + h * .42, 1.1, .1, 1.3, '#55554f', turn)
                z += h
                if i < len(sizes) - 1:
                    nw, nd = sizes[i + 1]; lo, hi = [(*p, z - .5) for p in list(rect(x, y, w + 3.6, d + 3.6, turn).exterior.coords)[:4]], [(*p, z + 1.9) for p in list(rect(x, y, nw, nd, turn).exterior.coords)[:4]]; s.loft([lo, hi], R, top=False, under=True)
                    if i % 2 == 0:
                        for v in (-1, 1): s.roof(rect(*spot(x, y, turn, 0, v * (d / 2 + .2)), w * .42, 3.2, turn), z - .3, 3.6, R, 'gabled', wall=W, along='across')
                    z += .9
                else: eaves(s, x, y, z, w, d, 5.4, R, turn, 1.9, .8)
        keep(0, 0, 0, [(26, 20), (24, 18), (19.5, 15), (15.5, 11.5), (12, 9)], [5.6, 5, 5, 4.4, 4.4], 14)
        for (x, y) in ((-27, 2), (-25, 25), (2, 27)): keep(x, y, -2, [(11, 9), (9.5, 7.6), (7, 5.6)], [4.6, 3.6, 3.4], 11)
        for x, y, w, d in ((-15.5, 1, 9, 7), (-26, 13, 7, 14), (-11, 26, 16, 7), (2, 16, 7, 13)): s.box(x, y, -15, w, d, 19, W, t); eaves(s, x, y, 4, max(w, d), min(w, d), 3, R, t if w > d else t + 90, 1.2, .4)
        for q in ([(-60, -60), (20, -62), (62, -30), (58, 40), (10, 62), (-52, 52), (-66, 0), (-60, -60)],):
            for a, b in zip(q, q[1:]): m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); r = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])); s.box(*m, -26, math.dist(a, b) + 3, 4, 9, st, r); s.box(*m, -17, math.dist(a, b), 1.2, 2.6, W, r); s.roof(rect(*m, math.dist(a, b) + 1, 2.6, r), -14.4, 1, R, 'gabled')
        return [round_(-8, 8, 44)]
    @mark(114, 'summer-palace', far=800)
    def _(s):
        t = 0; red, gold, green = '#9a4535', '#cfa047', '#4f7f68'; s.loft([[(*spot(0, -2, t, a * (24 + o), b * (23 + o)), z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for o, z in ((5, -24), (0, 2))], '#b9a78c')
        for v in (-1, 1): s.loft([[(*spot(v * 9, -27, t, a * 1.6, b), -24 + 0) for a, b in ((-1, -12), (1, -12), (1, 2), (-1, 2))], [(*spot(v * 9, -27, t, a * 1.6, b), z) for a, b, z in ((-1, -12, -23), (1, -12, -23), (1, 2, 2), (-1, 2, 2))]], '#d6c8ad')
        z = 2; r = 12.5
        for i, h in enumerate((8, 6.4, 6.4, 3.6)):
            s.turned(0, 0, [(r, z), (r, z + h)], red, 8, turn=22.5, kind='plain')
            for j in range(8): a = math.pi * (j + .5) / 4; s.turned((r + 1.6) * math.cos(a), (r + 1.6) * math.sin(a), [(.4, z), (.4, z + h)], '#8a3a2c', 6)
            z += h; nr = r - (1.7 if i < 3 else 0); last = i == 3
            s.turned(0, 0, [(r + 3.4, z - .8), (r + 2.2, z), (nr + .2, z + 2)] if not last else [(r + 3.4, z - .6), (r + 1.6, z + .4), (r * .55, z + 3.4), (r * .2, z + 6.4), (.9, z + 7.4), (1.1, z + 8.4), (.1, z + 9.8)], gold if i % 2 == 0 or last else green, 8, turn=22.5, top=False); z += 1.5; r = nr
        for x, y, w, d, h in ((0, -44, 30, 13, 6), (0, -76, 28, 12, 6), (-34, -50, 13, 9, 5), (34, -50, 13, 9, 5), (0, 40, 26, 11, 9)): hall(s, x, y, -24 if y < 0 else 4, w, d, h, 6.5, t, wall=red, roof=gold, trim=green)
        return [round_(0, 0, 30), rect(0, -60, 60, 46)]
    @mark(115, 'terracotta-army', far=400)
    def _(s):
        g = []
        for p, t, k in read(osm(115), at(115)):
            if 'building' in t and p.area > 900 and math.hypot(p.centroid.x, p.centroid.y) < 330:
                for q in parts(p): m, u, o, A, B = frame(q); s.walls(q, 0, 7, '#cdbfa6', 'windows'); s.roof(q, 7, min(14, B * .42), '#b6b3aa', 'round' if p.area > 4000 else 'hipped', wall='#cdbfa6'); g.append(q)
        return g
    @mark(116, 'potala-palace', far=900)
    def _(s):
        W, R, G = '#f2ede2', '#8c3a30', '#d2a640'; t = 10; c = lambda u, v: spot(-15, 6, t, u, v)
        def wall(u, v, w, d, low, high, paint, lean=.09, kind='plain', lip=True):
            n = int(w // 5)
            for i in range(n):  # rows of dark windows, as on the real walls
                for z in np.arange(low + (high - low) * .45, high - 3, 6.2): k = (z - low) * lean; s.box(*c(u - w / 2 + k + (i + .5) * (w - 2 * k) / n, v - d / 2 + k - .05), z, 1.5, .5, 2.6, '#5b4a42', t)
            s.loft([[(*c(u + a * (w / 2 - k), v + b * (d / 2 - k)), z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for k, z in ((0, low), ((high - low) * lean, high))], paint, kind)
            if lip: k = (high - low) * lean; s.box(*c(u, v), high, w - 2 * k + .8, d - 2 * k + .8, 2.2, '#7a3129', t); s.box(*c(u, v), high + 2.2, w - 2 * k + 1.2, d - 2 * k + 1.2, .6, '#e9dfc8', t)
        wall(-118, 0, 96, 46, -45, 26, W); wall(-62, 2, 60, 58, -50, 36, W); wall(0, -6, 86, 74, -62, 30, W); wall(2, 6, 72, 52, 20, 66, R, .05); wall(62, 2, 62, 58, -48, 40, W); wall(112, 4, 72, 50, -45, 34, W); wall(146, 0, 30, 36, -45, 18, W)
        wall(-38, -6, 24, 60, -55, 44, W, .07); wall(40, -4, 20, 58, -52, 50, W, .07)
        for u, h in ((-160, 20), (158, 16)): s.turned(*c(u, 0), [(16, -45), (12, h), (12.6, h), (12.6, h + 2.5)], W, 20)
        for u, v, w in ((-20, 12, 15), (2, 14, 18), (23, 12, 14), (-8, -8, 11), (14, -8, 11)): s.box(*c(u, v), 68, w, 9, 4, R, t); eaves(s, *c(u, v), 72, w, 9, 5, G, t, 1.8, .6)
        for a, b, z0, z1 in ((-96, -28, -62, -30), (-28, -96, -30, -4), (30, 104, -62, -30), (104, 36, -30, 0)):  # the long stairs that climb its face
            for k in range(14): u = a + (b - a) * (k + .5) / 14; z = z0 + (z1 - z0) * (k + 1) / 14; s.box(*c(u, -52 if z1 < -20 else -46), -70, abs(b - a) / 14 + .1, 7, z + 70, '#e6dfd0', t)
        return [found(116, 'w31475419').buffer(2)]
    @mark(118, 'borobudur', far=700)
    def _(s):
        p, q = '#a69e90', '#948c7e'; lay = {k: g for g, _, k in read(osm(118), at(118))}; z = -1
        for k, h in (('r22176009', 4), ('r22176010', 7.5), ('r22176011', 11), ('r22176012', 14.5), ('r22176013', 17.5), ('r22176014', 20)):
            g = unary_union([sg.Polygon(r.exterior) for r in parts(lay[k])]).simplify(.4); s.block(g, z, h, p, '#b3ab9c'); s.block(g.difference(g.buffer(-1.3)), h, h + 1.5, q); i = 0
            L = g.exterior if g.geom_type == 'Polygon' else max(g.geoms, key=lambda e: e.area).exterior; n = int(L.length // 7)
            for j in range(n): c = L.interpolate((j + .5) / n, normalized=True); s.turned(c.x, c.y, [(1, h + 1.4), (1.1, h + 2), (.7, h + 2.9), (.2, h + 3.6), (.05, h + 4.6)], q, 6)
            z = h
        c = unary_union([sg.Polygon(r.exterior) for r in parts(lay['r22176014'])]).centroid; x, y = c.x, c.y
        for r, h in ((26, 21.6), (20, 23.2), (14, 24.8)): s.turned(x, y, [(r, h - 2), (r, h)], p, 36)
        bell = [(1.75, 0), (1.8, .5), (1.55, .6), (1.6, 1), (1.45, 1.8), (1.05, 2.6), (.5, 3), (.42, 3.1), (.42, 3.5), (.1, 4.8)]
        for r, h, n in ((23.5, 21.6, 32), (17.6, 23.2, 24), (11.6, 24.8, 16)):
            for i in range(n): a = 2 * math.pi * i / n; s.turned(x + r * math.cos(a), y + r * math.sin(a), [(k, h + v) for k, v in bell], q, 10)
        s.turned(x, y, [(7.6, 24.8), (7.8, 26), (6.6, 26.3), (6.8, 27.4), (6.4, 30), (5, 32.4), (2.8, 33.8), (1.5, 34), (1.5, 35.4), (.9, 38), (.2, 41)], p, 28); return [sg.Polygon(r.exterior).buffer(2) for r in parts(lay['r22176009'])]
    @mark(122, 'merlion', by='Wan_Jun_Shen', href='https://sketchfab.com/3d-models/f71520e907ec43718e60694e201cd251')
    def _(s):
        t = 20; c = lambda u, v, z: (*spot(0, 0, t, u, v), z); s.block(rect(*spot(0, 0, t, -.2, 0), 8.6, 6, t), -2, .5, '#b9b4a8', '#c9c4b6')
        s.add(soft(f'{RAW}/soft/122_w.gz', 4.3, {'#616060': '#6b7379', '#272623': '#4a5055', '#3b3a38': '#565d62', '#4a4d50': '#5f6f7d', '#918c85': '#a39e95', '#767370': '#8a8782', '#b9b3ac': '#c4beb4', '#c9c4bd': '#cfc9bf', '#a6a099': '#b4aea4'}), (0, 0, .5), t + 90)
        q = [c(1.75 + k * 1.05, 0, 6.95 + .3 * k - .2 * k * k) for k in range(8)]; s.tube(q, [.1, .12, .15, .18, .22, .27, .33, .4], '#dcebf0', 9); return []
    @mark(123, 'supertree-grove')
    def _(s):
        grove = []  # where the map has each of their trunks, with its height
        for g, t, k in sorted(read(osm(123), at(123)), key=lambda e: -(meters(e[1].get('height')) or 0)):
            x, y, h = g.centroid.x, g.centroid.y, meters(t.get('height')) or 0
            if 'building' not in t or not 60 < g.area < 620 or not (math.hypot(x - 37, y - 38) < 90 or math.hypot(x - 244, y - 88) < 32) or t.get('building:levels') or any(math.hypot(x - a, y - b) < 9 for a, b, _ in grove): continue
            grove.append((x, y, h if h > 20 else 27))
        print('  supertrees', len(grove))
        for x, y, h in grove:
            r = h * .055 + .6; s.turned(x, y, [(r * 1.5, -1), (r, h * .12), (r * .86, h * .5), (r, h * .7), (r * 1.3, h * .78)], '#7d5f7a', 12); s.turned(x, y, [(r * 1.56, 0), (r * 1.08, h * .12), (r * .96, h * .45)], '#6f8f63', 12, top=False)
            R = h * .3; n = 20
            for i in range(n):
                a = 2 * math.pi * i / n; f = lambda k, z: (x + k * math.cos(a), y + k * math.sin(a), z); s.tube([f(r * .95, h * .3), f(r * .9, h * .62), f(r * 1.6, h * .78), f(R * .55, h * .9), f(R * .86, h * .97), f(R, h)], [.16, .2, .24, .24, .2, .14], '#b27fa6', 5); b = a + math.pi / n; g = lambda k, z: (x + k * math.cos(b), y + k * math.sin(b), z); s.tube([f(R * .5, h * .885), g(R * .74, h * .945), g(R, h)], .13, '#b27fa6', 4)
            for k, z in ((.98, .995), (.72, .94), (.5, .885)): s.tube([(x + R * k * math.cos(a), y + R * k * math.sin(a), h * z) for a in np.linspace(0, 2 * math.pi, 25)], .16, '#c697bb', 4)
            if h == grove[0][2]: s.turned(x, y, [(R * .34, h * .96), (R * .42, h * 1.0), (R * .42, h * 1.03), (R * .2, h * 1.05)], '#d8d4d6', 18)
        w = [(37 + 38 * math.cos(a), 38 + 38 * math.sin(a), 22) for a in np.linspace(1.2, 4.6, 22)]; s.tube(w, .7, '#d9a441', 6); return [round_(37, 38, 92), round_(244, 88, 34)]
    @mark(128, 'sigiriya', far=1400, by='renuja', href='https://sketchfab.com/3d-models/c2454da8ad4141929a871a325bba7f51')
    def _(s):
        top = max(parts(found(128, 'w23810659')), key=lambda q: q.area).centroid; a = Shape(); rng = np.random.default_rng(3)
        # It comes without colors: bare rock gets its bands and dark water stains, ledges their grass, the top its brick
        for t in (t for l in soft(f'{RAW}/soft/128_r.gz', (135, 135, 205)).tris.values() for t in l):
            p = np.array(t); n = np.cross(p[1] - p[0], p[2] - p[0]); n = n / (np.linalg.norm(n) + 1e-9); x, y, z = p.mean(0); g = math.atan2(y, x * 1.4)
            stain = math.sin(g * 17 + 2 * math.sin(g * 5) + z * .006) + .6 * math.sin(g * 41 + z * .01)
            if z > 150 and n[2] > .55: c = '#a8705a' if math.sin(x * .09) * math.sin(y * .08 + 1) > .25 else '#82935c'
            elif n[2] > .6: c = '#76874f'
            elif z < 26 + 9 * math.sin(g * 6): c = '#7f8057'
            else: c = '#8b6f55' if stain > .85 else '#a98a68' if stain > .2 else '#bd9266' if stain > -.7 else '#c8a276'
            a.tri(*t, c)
        s.add(a, (top.x, top.y, 0), 90); return []
    @mark(130, 'sheikh-zayed-mosque', far=700)
    def _(s):
        p, t = '#f5f3ee', 12; x, y = -32, -11; c = lambda u, v: spot(x, y, t, u, v); gold = '#d2aa54'
        def dome(u, v, z, r, h): s.turned(*c(u, v), [(r * .96, z), (r * .96, z + r * .45), (r, z + r * .5)], p, 20, top=False); s.dome(*c(u, v), z + r * .5, r, h, p, 20, 'bulb', 8); s.turned(*c(u, v), [(r * .05 + .1, z + r * .5 + h * .97), (r * .07 + .15, z + r * .5 + h * 1.08), (.05, z + r * .5 + h * 1.25)], gold, 6)
        s.box(x, y, -2, 252, 192, 3, '#e7e3da', t); b = rect(*c(0, 0), 238, 180, t); yard = rect(*c(28, 0), 152, 116, t); hall_ = rect(*c(-86, 0), 62, 178, t); s.block(b.difference(yard), 1, 13, p, kind='plain'); s.block(hall_, 1, 21, p); s.flat(yard, 1.15, '#fbfaf6')
        for v, r, h, z in ((0, 16.2, 30, 31), (-46, 12, 21, 27), (46, 12, 21, 27)): s.box(*c(-86, v), 20, r * 2.5, r * 2.5, z - 20, p, t); dome(-86, v, z, r, h)
        for i in range(15):
            for v in (-76, 76): dome(-46 + i * 11.2, v, 13, 3.6, 5.4)
        for j in range(-5, 6):
            dome(110, j * 12, 13, 3.6, 5.4)
            for u in (-111, -61): dome(u, j * 15, 21, 3.4, 5)
        for u in (-50, 108):
            for v in (-64, 64): s.box(*c(u, v), 1, 9, 9, 34, p, t); s.turned(*c(u, v), [(4.4, 35), (4.1, 62), (5.4, 63.5), (5.4, 65), (3.4, 65), (3.2, 86), (4.2, 87.5), (4.2, 89), (2.3, 89), (2.2, 97), (2.9, 98.5), (1.6, 101), (.2, 104)], p, 16); s.turned(*c(u, v), [(1.1, 101.5), (1, 103), (.1, 107)], gold, 8)
        for v in (-1, 1):  # the arcade round the court
            k = sg.box(-76, 1, 76, 12).difference(unary_union([arch(-70.5 + i * 10.1, 1, 6.6, 8.6) for i in range(15)])); panel(s, k, (*c(28, v * 58.6), 0), t, .9, '#fbfaf6'); panel(s, k, (*c(28, v * 90.6), 0), t, .9, p)
        s.box(*c(112, 0), 1, 22, 34, 24, p, t); dome(112, 0, 25, 8, 13); panel(s, arch(0, 1, 11, 18), (*c(123.2, 0), 0), t + 90, .6, '#b9c3c0'); return [b.buffer(4), round_(-32, -11, 300)]
    @mark(133, 'baalbek', far=600)
    def _(s):
        p = '#cfae7c'; J, B = found(133, 'w244881408'), found(133, 'w244881407'); t = 14; x, y = J.centroid.x, J.centroid.y; s.box(x, y, -6, 90, 49, 13, '#bf9f70', t)
        for i in range(6): a, b = spot(x, y, t, 4 + i * 4.9, -20); column(s, a, b, 7, 1.15, 19.9, p, 12)
        s.box(*spot(x, y, t, 16.2, -20), 26.9, 27.5, 3.2, 3.6, p, t)
        for i, (u, v) in enumerate(((-30, 12), (-20, 15), (30, 14), (-36, -12), (12, 16), (22, 8))): s.turned(*spot(x, y, t, u, v), [(1.1, 7), (1.05, 8.5 + i % 3 * 2)], p, 10)
        x, y = B.centroid.x, B.centroid.y; s.box(x, y, -2, 68, 36, 6, '#bf9f70', t); z = temple(s, x, y, 4, t, 62, 31, 15, 8, 16.5, p, 1, cella=.56, top=3.2, missing=lambda i, j: (j == 0 and i in (3, 4, 5, 9, 10)) or (i == 14 and j not in (0, 7)), r=.95)
        for k, h in (('w244881402', 9), ('w244881403', 8)):
            for q in parts(found(133, k)): s.block(q.difference(q.buffer(-2.2)), -1, h, p); i = q.buffer(-7); L = i.exterior if i.geom_type == 'Polygon' and not i.is_empty else None; n = int(L.length // 7) if L else 0; [s.turned(*L.interpolate((j + .5) / n, normalized=True).coords[0], [(.6, 0), (.55, 7)], p, 8) for j in range(0, n, 2)]
        return [J.buffer(2), B.buffer(4)]
    @mark(138, 'karnak', far=900)
    def _(s):
        p, r = '#d3b184', '#c29f72'; t = -29; c = lambda u, v: spot(-38, 15, t, u, v)  # u runs inward from the river
        pylon(s, *c(-128, 0), -1, t + 90, 113, 15, 34, 8, 20, p); pylon(s, *c(-34, 0), -1, t + 90, 98, 14, 30, 8, 24, p); pylon(s, *c(34, 0), -1, t + 90, 90, 12, 22, 7, 18, p); pylon(s, *c(60, 0), -1, t + 90, 60, 8, 14, 6, 12, p)
        for v in (-50, 50): s.box(*c(-80, v), -1, 92, 2.6, 15, p, t); s.box(*c(0, v), -1, 56, 2.6, 17, p, t); s.box(*c(95, v * .9), -1, 125, 2.4, 9, r, t)
        for i in range(18):
            for v in (-42, 42): s.turned(*c(-119 + i * 4.6, v), [(1.25, 0), (1.1, 10), (1.5, 11), (1.5, 12)], p, 9)
        for v in (-42, 42): s.box(*c(-80, v), 12, 80, 3, 1.6, p, t)
        for i in range(6):
            for v in (-4.6, 4.6): s.turned(*c(-20 + i * 8, v), [(1.75, 0), (1.65, 16.6), (2.9, 19.6), (2.9, 20.2), (1.5, 20.2), (1.5, 21)], p, 14)
        for v in (-4.6, 4.6): s.box(*c(0, v), 21, 46, 2.6, 1.8, p, t)
        for i in range(9):
            for j in range(7):
                for w in (-1, 1): s.turned(*c(-23 + i * 5.7, w * (11 + j * 5.2)), [(1.35, 0), (1.25, 11), (1.55, 11.8), (1.2, 13), (1.3, 13.8)], r, 9)
        for w in (-1, 1):
            for j in range(0, 7): s.box(*c(0, w * (11 + j * 5.2)), 13.8, 48, 1.9, 1.3, p, t)
        obelisk(s, *c(46, 8), 0, 2, 20, '#c99c84', t); obelisk(s, *c(70, 8), 0, 2.6, 29.6, '#c99c84', t); s.box(*c(95, 0), 0, 34, 16, 9, p, t); s.box(*c(152, 0), 0, 16, 42, 8, p, t)
        for i in range(10):
            for v in (-5, 5): s.turned(*c(139 + i * 3, v * 1.6), [(.8, 0), (.7, 6), (1, 7)], p, 8)
        for i in range(20):
            for v in (-9, 9): s.box(*c(-142 - i * 4.4, v), 0, 3.6, 1.4, 1.8, r, t); s.turned(*c(-144 - i * 4.4, v), [(.5, 1.6), (.6, 2.4), (.1, 3)], r, 6)
        s.block(rect(*c(75, -95), 120, 77, t), -.5, .5, '#9fb3b0', '#86a6ad'); return [rect(*c(10, 0), 320, 112, t)]
    @mark(139, 'luxor-temple', far=600)
    def _(s):
        p, r = '#d3b184', '#c29f72'; t = 49; c = lambda u, v: spot(-28, -26, t, u, v)  # u runs out to the gate, a little east of north
        pylon(s, *c(138, 4), -1, t + 90, 65, 10, 24, 6, 17, p); obelisk(s, *c(150, -7), 0, 2.5, 25, '#cf9d84', t)
        for v in (-11, 11, -20, 20):
            x, y = c(146.5, 4 + v)
            if abs(v) < 12: s.box(x, y, 0, 4.6, 4, 7.5, '#a89684', t); s.box(*c(144.9, 4 + v), 7.5, 2.4, 4.4, 4.6, '#a89684', t); s.dome(*c(145, 4 + v), 11.8, 1.3, 3, '#a89684', 8)
            else: s.tube([(x, y, 0), (x, y, 5), (x, y, 8), (x, y, 9), (x, y, 11.5)], [1.4, 1.5, 1.7, .8, .8], '#b8a48c', 8)
        for u, w, h in ((106, 52, 13), (-4, 48, 12)):
            for v in (-26, 26): s.box(*c(u, v + 2), -1, w + 6, 2, h, r, t)
            for v in (-22, -17.5, 17.5, 22):
                for i in range(11 if u > 50 else 12): s.turned(*c(u - w / 2 + i * w / 11, v + 2), [(1.05, 0), (1.15, 2), (1, 8), (1.25, 8.8), (.9, 10), (1, 10.6)], p, 9)
            for v in (-19.8, 19.8): s.box(*c(u, v + 2), 10.6, w + 2, 6.4, 1.2, p, t)
        for i in range(7):
            for v in (-5, 5): s.turned(*c(34 + i * 7, v + 2), [(1.75, 0), (1.6, 14.6), (2.9, 17.6), (2.9, 18.2), (1.3, 18.2), (1.3, 19.4)], p, 12)
        for v in (-5, 5): s.box(*c(55, v + 2), 19.4, 47, 2.6, 1.9, p, t); s.box(*c(55, v * 2.2 + 2), -1, 50, 1.8, 9, r, t)
        for i in range(8):
            for j in range(4): s.turned(*c(-34 - j * 5, -16 + i * 5 + 2), [(1.05, 0), (1, 8), (1.25, 8.8), (.9, 10.4)], p, 8)
        s.box(*c(-42, 2), 10.4, 20, 41, 1, p, t); s.box(*c(-78, 2), -1, 48, 38, 9, r, t); s.box(*c(-80, 2), 8, 24, 18, 3, p, t); return [rect(*c(20, 2), 240, 56, t)]
    @mark(140, 'hassan-ii-mosque', far=700)
    def _(s):
        p, g = '#e9dfca', '#5f9280'; H = found(140, 'r6002963'); t = -2; x, y = H.centroid.x, H.centroid.y; c = lambda u, v: spot(0, 0, t, u, v)
        s.block(H.simplify(1), -6, 2, '#d9cfba', '#e6dfd0'); s.box(*c(0, 62), 2, 96, 186, 30, p, t, kind='stone'); s.box(*c(0, 62), 32, 60, 180, 22, p, t, kind='stone'); s.roof(rect(*c(0, 62), 64, 184, t), 54, 11, g, 'hipped')
        for v in (-1, 1): s.roof(rect(*c(v * 39, 62), 18, 186, t), 32, 5, g, 'gabled', wall=p)
        for v in (-1, 1): panel(s, sg.box(-90, 2, 90, 24).difference(unary_union([arch(-82 + i * 16.4, 2, 9, 16, True) for i in range(11)])), (*c(v * 49, 62), 0), t + 90, 2, '#efe7d6')
        s.box(*c(0, -40), 0, 25, 25, 172, p, t); s.box(*c(0, -40), 168, 26.4, 26.4, 5, g, t); s.box(*c(0, -40), 173, 14, 14, 24, p, t); s.box(*c(0, -40), 194, 15, 15, 3, g, t); s.roof(rect(*c(0, -40), 14, 14, t), 197, 7, g, 'pyramidal')
        for k, r in ((204, 1.6), (206.5, 1.2), (208.5, .8)): s.turned(*c(0, -40), [(.2, k - r), (r, k), (.2, k + r)], '#d2aa54', 10)
        for q in range(4):
            a = t + 90 * q
            for z, h in ((30, 46), (84, 46), (138, 26)): panel(s, arch(0, z, 15, h, True), (*spot(*c(0, -40), a, 0, -12.6), 0), a, .5, '#cdd6c6' if z != 84 else '#dcd6bf')
        return [H.buffer(2)]
    @mark(153, 'dubai-frame')
    def _(s):
        t = -22; gold, glass = '#d3ad5b', '#cfd8da'; f = sg.box(-47.5, 0, 47.5, 150).difference(sg.box(-31, 12, 31, 136)); inner = sg.box(-32.5, 10.5, 32.5, 137.5).difference(sg.box(-30.5, 12.5, 30.5, 135.5))
        panel(s, f, (2, 0), t, 8, '#c39a4b'); panel(s, sg.box(-45.5, 2, 45.5, 148).difference(sg.box(-33, 10, 33, 138)), (2, 0), t, 8.8, glass, 'glass'); panel(s, inner, (2, 0), t, 9.6, gold); panel(s, sg.box(-47.6, -.1, 47.6, 150.2).difference(sg.box(-45.4, 2, 45.4, 148)), (2, 0), t, 9.6, gold)
        for k in range(24):  # the rings that cover it
            for u in (-39.3, 39.3):
                c = sg.Point(u, 6 + k * 6).buffer(3.3, 5); panel(s, c.difference(sg.Point(u, 6 + k * 6).buffer(2.5, 5)), (2, 0), t, 10, gold); d = sg.Point(u, 6 + k * 6).buffer(1.3, 4); panel(s, d, (2, 0), t, 9.8, gold)
        for k in range(10):
            for z in (143, 5.6): c = sg.Point(-29.5 + k * 6.55, z).buffer(3.3, 5); panel(s, c.difference(sg.Point(-29.5 + k * 6.55, z).buffer(2.5, 5)), (2, 0), t, 10, gold)
        s.box(2, 0, 0, 100, 24, 6, '#e6e2d8', t, kind='glass'); return [found(153, 'w386649647').buffer(4)]
    @mark(157, 'uss-arizona-memorial', far=900)
    def _(s):
        w, t = '#f4f3ee', -55; q = sg.Polygon([(-28, 6.5), (-28, 1.8), (28, 1.8), (28, 6.5), (20, 6.2), (8, 4.9), (0, 4.5), (-8, 4.9), (-20, 6.2)]).buffer(0); k = unary_union([sg.box(-7.5 + i * 2.2, 2.7, -6.2 + i * 2.2, 4.2) for i in range(7)]); panel(s, q.difference(k), (-1, -2), t, 9, w)
        s.box(-1, -2, .6, 50, 8, 1.2, '#dcd9cf', t); h = found(157, 'w165627403'); s.block(h.simplify(1).buffer(-1), -1.5, .15, '#6f7f78', '#7d8c82'); s.turned(*spot(-17, -7, 37, 24, 0), [(5, 0), (5, 1)], '#7b5f4a', 16); s.tube([(*spot(-1, -2, t, 0, 0), 4), (*spot(-1, -2, t, 0, 0), 20)], .15, '#e9e7e0', 6); return [found(157, 'w51804371').buffer(2)]
    @mark(159, 'cinderella-castle', far=500)
    def _(s): b, g = site(osm(159), at(159), 55, lambda g, t, k: None if g.centroid.within(sg.Point(0, 0).buffer(30)) else False, wall='#dcdcdc', roof='#5f7fae'); s.add(b); return [*g, round_(0, 0, 72)]
    @mark(160, 'guggenheim-bilbao')
    def _(s):
        T, L = ['#cfc8b8', '#c2bbab', '#d8d2c3'], '#e2cfa4'; P = found(160, 'w118499485'); s.block(P.simplify(.8), -3, 9, L, '#c9c4b6'); c = lambda u, v: spot(-21, 19, 27, u, v)
        def sail(u, v, w, d, h, turn, lean=(0, 0), twist=18, k=0, top=.72, low=2):  # a leaning, twisting tower of titanium
            rings = []
            for i in range(9):
                f = i / 8; r = 1 + .16 * math.sin(f * math.pi) - (1 - top) * f ** 2; a = turn + twist * f; rings.append([(*spot(*c(u + lean[0] * f ** 1.6, v + lean[1] * f ** 1.6), a, w / 2 * r * math.copysign(abs(math.cos(q)) ** .7, math.cos(q)), d / 2 * r * math.copysign(abs(math.sin(q)) ** .7, math.sin(q))), low + (h - low) * f + 2.4 * math.sin(q * 2 + k) * f ** 2) for q in np.linspace(0, 2 * math.pi, 24, endpoint=False)])
            s.loft(rings, T[k % 3])
        for a in ((0, 8, 30, 26, 50, 20, (3, 4), 24, 0), (-16, 20, 26, 17, 42, 60, (-5, 6), 20, 1), (18, 22, 28, 15, 38, -18, (6, 5), -22, 2), (4, 32, 22, 12, 46, 8, (2, 8), 16, 1), (-34, 4, 30, 18, 30, 12, (-6, 0), 18, 2), (36, 8, 30, 18, 28, -8, (6, -2), -14, 0), (-56, 14, 26, 18, 23, 34, (-6, 4), 16, 0), (12, -12, 26, 18, 30, 40, (4, -4), 20, 1), (58, 24, 34, 15, 19, 18, (8, 2), 8, 2), (82, 32, 36, 13, 16, 14, (6, 3), 6, 0), (-10, -18, 24, 16, 26, -20, (-3, -5), -18, 2)): sail(*a)
        x, y = c(4, 46); s.box(x, y, -2, 3, 3, 28, L, 27); s.box(x, y, 26, 26, 10, 1, '#c9c6bd', 27)
        for u in (-4, 3, 10): s.box(*c(u, 36), 2, 5, 3, 30, '#9fb4bd', 27 + u, kind='glass')
        s.box(*c(-40, -36), 0, 34, 22, 18, L, 27, kind='windows'); s.box(*c(-62, -14), 0, 22, 26, 16, '#7f9fc0', 27, kind='windows'); s.box(122, 25, 0, 8, 12, 46, L, 27); return [P.buffer(2), sg.Point(122, 25).buffer(16)]
    @mark(164, 'chartres', far=500)
    def _(s):
        b, g = site(osm(164), at(164), 60, wall='#d9ceb4', roof='#7fa393'); s.add(b); m, u, o, A, B = frame(max(parts(found(164, 'w102809767')), key=lambda q: q.area)); u = u if u[1] < 0 else -u; w = math.degrees(math.atan2(u[1], u[0]))
        # Its two unequal spires stand at the west end, the plain one of 105 m to the south and the flamboyant one of 113 m to the north
        west = np.array(m) + u * (A - 9)
        for side, body, tip, p in ((1, 48, 105, '#cfc4ab'), (-1, 62, 113, '#d9ceb4')):
            x, y = west + np.array([-u[1], u[0]]) * side * 15.5; s.box(x, y, 0, 15, 15, body, p, w, kind='plain')
            for z0, z1 in ((14, 30), (33, body - 2)):
                for f_ in range(4):
                    for e_ in (-3, 3): panel(s, arch(0, 0, 2.3, z1 - z0), (*spot(x, y, w + 90 * f_, e_, -7.6), z0), w + 90 * f_, .3, '#8d8470')
            for a in (-1, 1):
                for c in (-1, 1): s.turned(*spot(x, y, w, a * 6, c * 6), [(1.3, body), (1.2, body + 7), (.1, body + 14)], p, 6)
            if side < 0: s.turned(x, y, [(6.2, body), (5.9, body + 13)], p, 8, turn=w + 22.5); body += 13
            s.turned(x, y, [(6.8, body), (.3, tip)], p, 8, turn=w + 22.5)
        s.box(*(west - u * 1), 0, 13, 17, 38, '#d9ceb4', w); return g
    @mark(165, 'bagan', drape=1, far=900, dry=1, shared=1)
    def _(s):
        brick = ['#b5714f', '#a9684a', '#bd7f5b', '#a3765a']
        def pagoda(x, y, w, d, h, t, p, tip='#c99a6a', body=.34):
            z = -1.5; k = 1
            s.box(x, y, z, w, d, h * body + 1.5, p, t); z = h * body
            for i in range(3): k -= .17; s.box(x, y, z, w * k, d * k, h * .085, p, t); z += h * .085
            r = min(w, d) * k * .46; f = h - z; s.turned(x, y, [(r, z), (r * .98, z + f * .12), (r * .8, z + f * .28), (r * .66, z + f * .42), (r * .36, z + f * .55), (r * .22, z + f * .68), (.05, z + f)], tip, 10)
            if w > 11:
                for i in (-1, 1):
                    for j in (-1, 1): c = spot(x, y, t, i * w * .42, j * d * .42); s.turned(*c, [(w * .05, h * body), (w * .045, h * body + w * .07), (.05, h * body + w * .2)], p, 6)
        for g, t, k in read(osm(165), at(165)):
            if 'ruins' not in (t.get('historic'), t.get('building')) and not t.get('building') == 'temple': continue
            c = g.centroid
            if math.hypot(c.x, c.y) > 1750 or g.area < 14 or g.area > 4200 or any(math.hypot(c.x - a, c.y - b_) < 45 for a, b_ in ((0, 0), (-509, -229))): continue
            m_, u, o, A, B = frame(max(parts(g), key=lambda q: q.area)); w, d = 2 * A, 2 * B; v = (c.x * 3 + c.y * 7) % 1; big = min(w, d)
            if w / max(d, .1) > 2.6: s.box(c.x, c.y, -1, w, d, 3.4, brick[int(v * 4)], math.degrees(math.atan2(u[1], u[0]))); continue
            pagoda(c.x, c.y, w, d, big * (1.05 - .25 * min(1, big / 50)) + 3 * v, math.degrees(math.atan2(u[1], u[0])), brick[int(v * 4)], brick[int(v * 17) % 4] if v < .8 else '#e6dcc6', .3 + .12 * v)
        # Ananda, white with its gilded tower, a Greek cross 88 m across and 51 m high
        W, G = '#ece5d6', '#d9ae4c'; s.box(0, 0, -1, 53, 53, 11.5, W, 0, kind='plain')
        for a in range(4):
            x, y = spot(0, 0, 90 * a, 35, 0); s.box(x, y, -1, 18, 15, 10, W, 90 * a); s.roof(rect(x, y, 18, 15, 90 * a), 9, 5, W, 'gabled', along=90 - 90 * a); s.turned(*spot(0, 0, 90 * a, 30, 0), [(2.4, 12), (2, 15), (.1, 21)], W, 8)
        z = 10.5
        for i, k in enumerate((47, 40, 33, 26, 20)): s.box(0, 0, z, k, k, 3.3, W); z += 3.3; [s.turned(a * k * .46, b_ * k * .46, [(1.3, z), (1.1, z + 1.6), (.05, z + 5)], W, 6) for a in (-1, 1) for b_ in (-1, 1)]
        s.loft([[(a * r, b_ * r, h) for a, b_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for r, h in ((7, z), (6.8, z + 4), (5.6, z + 9), (3.6, z + 13), (2.2, z + 15))], G); s.turned(0, 0, [(2.2, z + 15), (2.4, z + 16), (1.3, z + 19), (.5, z + 22), (.05, 51.5)], G, 12)
        # Thatbyinnyu, 61 m, the tallest on the plain
        x, y = -509, -229; s.box(x, y, -1, 58, 46, 14, W); s.box(x + 32, y, -1, 12, 18, 12, W); s.box(x, y, 13, 44, 38, 4, W); s.box(x, y, 17, 32, 32, 17, W); s.box(x, y, 34, 26, 26, 3.5, W); s.box(x, y, 37.5, 19, 19, 3.5, W); s.loft([[(x + a * r, y + b_ * r, h) for a, b_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for r, h in ((5.6, 41), (5.4, 45), (4.2, 50), (2, 54))], W); s.turned(x, y, [(2, 54), (1, 57), (.05, 61)], G, 10)
        return [rect(0, 0, 92, 92), rect(x, y, 66, 50)]
    @mark(87, 'mont-saint-michel', drape=0, far=900, bare=185, shave=215, by='Drones-Center', href='https://sketchfab.com/3d-models/1ee28153b0954635999a2c897c0fad59')
    def _(s):
        # The whole island from the air, its spire over the surveyed one; fitted to the outlines of its houses
        k, t = 98.85, -89.85; a = soft(f'{RAW}/soft/87.gz', k, zero=0, middle=(0, 0)); s.add(a, (-8.15, 4.75, 0), t)
        pts = [c[:2] for l in s.tris.values() for q in l for c in q]; return [sg.MultiPoint(pts[::40]).convex_hull.buffer(3)]
    @mark(63, 'mount-rushmore', far=900, bare=95, lift=-58, by='jerryfisher', href='https://sketchfab.com/3d-models/72a2247ea9b04208aad85cec397c4c1d')
    def _(s):
        a = Shape()  # granite: gray, warm where it is fresh, dark in its cracks and where water runs
        for t in (t for l in soft(f'{RAW}/soft/63_j.gz', .86).tris.values() for t in l):
            p = np.array(t); n = np.cross(p[1] - p[0], p[2] - p[0]); n = n / (np.linalg.norm(n) + 1e-9); x, y, z = p.mean(0); g = math.sin(x * .31 + 1.3 * math.sin(z * .11)) + .7 * math.sin(x * .83 + z * .05) + .5 * math.sin(z * .6 + x * .12)
            talus = n[2] > .45 and z < 40; lit = float(n @ (-.55, -.42, .72)); k = round(max(0, min(1, .42 + .5 * lit + (.03 * g if z < 45 else 0))) * 11) / 11  # it is seen in the morning sun, which reaches every face
            a.tri(*t, '#%02x%02x%02x' % tuple(int(u + (v - u) * k) for u, v in zip((84, 77, 71), (205, 194, 180))))
        s.add(a, (16, -16, 22), 45)
        # broken rock under it, down to wherever the hillside is
        foot_ = sg.MultiPoint([c[:2] for l in s.tris.values() for t in l for c in t if c[2] < 55]).convex_hull; n = 72; rng = np.random.default_rng(5)
        ring = lambda g, z, r: [(q.x + (rng.random() - .5) * r, q.y + (rng.random() - .5) * r, z + (rng.random() - .5) * r * .6 if z else 0) for q in (g.exterior.interpolate(i / n, normalized=True) for i in range(n))]
        w = [ring(foot_.buffer(16), 0, 5), ring(foot_.buffer(5), 14, 4), ring(foot_.buffer(-3), 27, 2)]
        for i, c in enumerate(('#8f887b', '#9c9388')):
            for j in range(n): s.quad(w[i][j], w[i][(j + 1) % n], w[i + 1][(j + 1) % n], w[i + 1][j], c)
        return []
    @mark(143, 'lalibela', far=600, bare=80, pit=12, spot=(12.03165, 39.04117), by='benkreimer', href='https://sketchfab.com/3d-models/54a014ba8ad849b48625377347b6144a')
    def _(s):
        k = .365; near = lambda t, c: np.hypot(*(t.mean(0)[:2] - (3, 3))) < 62 and max(np.linalg.norm(t[i] - t[i - 1]) for i in range(3)) < 16
        a = soft(f'{RAW}/soft/143_0.gz', k, lambda c: '#' + ''.join('%02x' % min(235, int(int(c[i:i + 2], 16) * .7 + b)) for i, b in ((1, 74), (3, 58), (5, 46))), near); s.add(a)
        rng = np.random.default_rng(2); q = [(15.5 * math.copysign(abs(math.cos(v)) ** .45, math.cos(v)), 15.5 * math.copysign(abs(math.sin(v)) ** .45, math.sin(v))) for v in np.linspace(0, 2 * math.pi, 41)[:-1]]
        ring = lambda o, z, r=0: [(x * o + (rng.random() - .5) * r, y * o + (rng.random() - .5) * r, z + (rng.random() - .5) * r * .5) for x, y in q]
        w = [ring(1.02, 0), ring(1.05, 4, .8), ring(1.04, 8, .8), ring(1.07, 12.2, .5)]
        for i, c in enumerate(('#8d6a4c', '#9c7655', '#a98360')):
            for j in range(40): s.quad(w[i][(j + 1) % 40], w[i][j], w[i + 1][j], w[i + 1][(j + 1) % 40], c)
        outer = [(80 * math.cos(v), 80 * math.sin(v), 12.05) for v in np.linspace(0, 2 * math.pi, 41)[:-1]]; mid_ = [((w[3][j][0] * 1.7), (w[3][j][1] * 1.7), 12.3) for j in range(40)]
        for j in range(40): i = (j + 1) % 40; s.quad(w[3][j], mid_[j], mid_[i], w[3][i], '#b5a070'); s.quad(mid_[j], outer[j], outer[i], mid_[i], '#b9ad7c')
        s.flat(sg.Polygon(q), .35, '#a27f5c'); return [round_(0, 0, 80)]
    @mark(22, 'hagia-sophia', by='mikaillbayramm18', href='https://sketchfab.com/3d-models/04b270ff57b34b10a787eadb7081366e')
    def _(s):
        t = -33.6; paint = {'#8c8a86': '#8a9094', '#7f7d7a': '#7c8387', '#ddae93': '#d09a80', '#e5e1d8': '#d9d3c7', '#ede9e2': '#dfd9cd', '#252f33': '#3c474c'}  # its dome over the real one, its apse to the southeast
        s.add(soft(f'{RAW}/soft/22_m.gz', 1, paint), (*spot(4.9, 1.8, t, (58.17 - 69.6) / 2, (50.72 - 67.45) / 2), 0), t); return [found(22, 'w109862851').buffer(1), *hull(s, 1)]
    @mark(68, 'trevi-fountain', by='miguelbandera', href='https://sketchfab.com/3d-models/60b0cdcb08e04d779dbe9c98da17185f')
    def _(s):
        # The scan of its front and rocks, 49 m wide, before Palazzo Poli; it looks a little west of south
        t = -15; c = lambda u, v: spot(1, 9, t, u, v); k = 1.55
        s.add(soft(f'{RAW}/soft/trevi.gz', 1, None), (*c(0, 8.4 * -k + 1.5), -.6), t + 90, k)
        s.box(*c(0, 11), 0, 49, 15, 23, '#dcc9a8', t); s.roof(rect(*c(0, 11), 50, 16, t), 23, 3, '#b0694c', 'hipped')
        b = sg.Polygon([c(u, v) for u, v in ((-16, -9), (-14, -17), (-8, -23), (0, -24), (8, -23), (14, -17), (16, -9), (17, 0), (-17, 0))]); s.flat(b, 1.1, '#7fc0cb')
        return [rect(*c(0, 11), 50, 16.5, t), b.buffer(2)]
    views()

def views():
    """How each is looked at: compass way, height of the eye in radians, distance, height aimed at over its foot, width to fit, and meters east and north of its spot."""
    V = {63: (318, .05, 125, 74, 100, 16, -16), 143: (20, .72, 74, 7, 50), 1: (330, .16, 250, 42, 105), 10: (165, .2, 300, 22, 185), 11: (252, .22, 380, 16), 12: (0, .25, 480, 18), 15: (262, .1, 150, 14, 60), 17: (30, .13, 165, 14, 80), 18: (62, .17, 560, 22, 300), 21: (119, .2, 190, 20, 80), 22: (118, .2, 250, 24, 150), 26: (45, .22, 420, 0, 160),
         33: (20, .24, 800, 20), 34: (150, .17, 290, 24, 130), 35: (296, .25, 640, 10, 420), 41: (117, .12, 1850, 270), 47: (350, .22, 270, 26, 129), 50: (305, .15, 150, 14, 83), 52: (90, .15, 400, 36, 230), 59: (350, .17, 190, 10, 118), 68: (38, .6, 56, 9, 50),
         72: (335, .27, 360, 0), 76: (45, .2, 80, 3, 36), 86: (10, .17, 300, 50, 105), 87: (318, .09, 345, 66, 250), 90: (48, .13, 300, 26, 270), 91: (140, .15, 330, 20, 182), 94: (70, .2, 400, 12, 200), 95: (140, .34, 250, 6, 200), 98: (20, .3, 760, 0), 99: (115, .12, 135, 28, 57), 100: (335, .2, 430, 10, 250), 105: (355, .3, 210, 4, 90),
         108: (20, .15, 165, 12, 90), 113: (8, .18, 190, 14, 100), 114: (338, .12, 300, 16, 110), 115: (62, .2, 230, 4, 190, 150, 60), 116: (350, .1, 480, 14, 340), 117: (50, .2, 280, 42, 125), 118: (40, .24, 220, 10, 144), 119: (90, .13, 190, 18, 115, -24, 0), 122: (205, .08, 27, 4.6, 13, 1.5, .5), 123: (318, .13, 200, 24, 120, 37, 38),
         125: (92, .18, 340, 8, 330, 20, -30), 126: (20, .14, 160, 12, 120), 128: (93, .16, 760, 80, 340), 129: (173, .13, 1500, 270), 130: (285, .2, 420, 20, 260, -30, -10), 133: (20, .22, 290, 6, 220), 136: (290, .1, 190, 12, 150, 8, -2), 138: (100, .28, 380, 4, 240, -20, 10), 139: (214, .22, 260, 6, 150, 15, 12),
         140: (160, .12, 520, 70, 230), 146: (112, .07, 62, 4, 76), 153: (40, .1, 360, 74, 100), 157: (35, .16, 120, 3, 60), 159: (0, .12, 150, 24, 60), 160: (200, .2, 290, 16, 200), 164: (62, .16, 330, 42, 130), 165: (246, .13, 270, 14, 190)}
    X = {17: dict(bare=130), 18: dict(dry=1), 72: dict(bare=560), 76: dict(bare=260), 105: dict(bare=70), 114: dict(bare=60, lift=15), 115: dict(bare=260), 116: dict(lift=14, bare=200), 118: dict(bare=110, lift=-4), 87: dict(bare=185, shave=215), 90: dict(bare=190, shave=0), 119: dict(bare=90), 126: dict(bare=90), 128: dict(shave=270), 133: dict(dry=1), 136: dict(dry=1), 138: dict(dry=1), 139: dict(dry=1), 18: dict(dry=1), 26: dict(bare=120, also={'Parthenon': (45, .17, 190, 8, 90)}), 99: dict(bare=60), 113: dict(bare=120), 108: dict(bare=70), 12: dict(bare=0)}
    for n, v in V.items():
        if n in MORE: MORE[n]['view'] = v
    for n, x in X.items(): MORE[n].update(x)

