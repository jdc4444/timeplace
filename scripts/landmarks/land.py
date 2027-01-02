"""Finer ground for landmarks that are land themselves: a gorge with its falls, a rock, a canyon with its dam.
python3 land.py <raw folder> [numbers]: reads heights (<n>.npy, see SPOTS) and map lines (<n>.json), writes data/landmarks/<id>-land.gz and prints what
index.json needs. The file holds HALF * 2 / CELL + 1 heights a side, from the northwest, in fifths of a meter over `low`; each is written as its
difference from what its neighbors to the west and north suggest, all low bytes before all high ones."""
import gzip, json, math, sys
import numpy as np
from PIL import Image, ImageDraw
from pathlib import Path
M, HALF, CELL = 111320, 2050, 10; N = 2 * HALF // CELL + 1; OUT = Path(__file__).resolve().parents[2] / 'data' / 'landmarks'
# id, spot, half meters of the raw heights, and how much taller its square is (a survey server keeps degrees square, not meters)
SPOTS = {14: ('machu-picchu', (-13.1631, -72.5450), 2050, False), 142: ('victoria-falls', (-17.9244, 25.8567), 2050, False), 144: ('iguazu-falls', (-25.6953, -54.4367), 2050, False), 158: ('niagara-falls', (43.079, -79.0752), 2200, True),
         152: ('hoover-dam', (36.0161, -114.7377), 2050, True), 148: ('uluru', (-25.3444, 131.0369), 2600, False), 137: ('valley-of-the-kings', (25.7402, 32.6014), 2050, False), 155: ('panama-canal', (8.997, -79.5914), 2050, False), 116: ('potala-palace', (29.6579, 91.11751), 2050, False)}
def take(z, x, y):
    i = np.clip(x, 0, z.shape[1] - 1.001); j = np.clip(y, 0, z.shape[0] - 1.001); a = i.astype(int); b = j.astype(int); u = i - a; v = j - b
    return (z[b, a] * (1 - u) + z[b, a + 1] * u) * (1 - v) + (z[b + 1, a] * (1 - u) + z[b + 1, a + 1] * u) * v
def soften(z, times=1):
    for _ in range(times): p = np.pad(z, 1, 'edge'); z = (p[1:-1, 1:-1] * 4 + 2 * (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) + p[:-2, :-2] + p[:-2, 2:] + p[2:, :-2] + p[2:, 2:]) / 16
    return z
def middle(z, r=2): p = np.pad(z, r, 'edge'); return np.median(np.lib.stride_tricks.sliding_window_view(p, (2 * r + 1, 2 * r + 1)), axis=(2, 3))
def far_from(mask, most=40):
    """Cells to the nearest marked one."""
    d = np.where(mask, 0., 999.)
    for _ in range(most): p = np.pad(d, 1, constant_values=999.); d = np.minimum.reduce([d, p[:-2, 1:-1] + 1, p[2:, 1:-1] + 1, p[1:-1, :-2] + 1, p[1:-1, 2:] + 1, p[:-2, :-2] + 1.414, p[:-2, 2:] + 1.414, p[2:, :-2] + 1.414, p[2:, 2:] + 1.414])
    return d
class Land:
    def __init__(s, raw, n):
        s.n = n; s.id, (s.la, s.lo), half, tall = SPOTS[n]; z = np.load(raw / f'{n}.npy').astype(float); g = np.linspace(-HALF, HALF, N); X, Y = np.meshgrid(g, g[::-1]); k = (z.shape[0] - 1) / 2; up = half / math.cos(math.radians(s.la)) if tall else half
        bad = np.abs(z - middle(z)) > 45; z = np.where(bad, middle(z, 4), z) if n in (142, 144, 14, 155) else z
        s.step = 2 * half / (z.shape[1] - 1)
        for _ in range(int(CELL / s.step / 2)): z = soften(z)
        s.z = take(z, (X / half + 1) * k, (1 - Y / up) * k); s.X, s.Y = X, Y
        f = raw / f'{n}.json'; s.map = json.load(open(f)) if f.exists() else []
    def flat(s, p): return ((p['lon'] - s.lo) * M * math.cos(math.radians(s.la)), (p['lat'] - s.la) * M)
    def lines(s, want):
        for e in s.map:
            if want(e.get('tags', {})):
                for g in ([e['geometry']] if e.get('geometry') else [m.get('geometry') for m in e.get('members', [])]):
                    q = [s.flat(p) for p in g or [] if p]
                    if len(q) > 1: yield q
    def drawn(s, lines, wide=1, fine=2):
        im = Image.new('L', (N * fine, N * fine)); d = ImageDraw.Draw(im)
        for q in lines: d.line([((x + HALF) / CELL * fine, (HALF - y) / CELL * fine) for x, y in q], fill=255, width=wide)
        return np.asarray(im) > 0
    def carve(s, river, walls, reach, rise, level):
        """A gorge: everything within reach of its river and this side of its walls lies near the level of the water."""
        fine = 2; stop = s.drawn(walls, 3); seed = s.drawn(river, 2) & ~stop; d = np.where(seed, 0., 999.); most = int(reach / CELL * fine)
        for _ in range(most): p = np.pad(d, 1, constant_values=999.); d = np.where(stop, 999., np.minimum.reduce([d, p[:-2, 1:-1] + 1, p[2:, 1:-1] + 1, p[1:-1, :-2] + 1, p[1:-1, 2:] + 1]))
        d = d.reshape(N, fine, N, fine).min((1, 3)) * CELL / fine; low = level(s) + np.maximum(0, d - 30) * rise; s.z = np.where(d < 900, np.minimum(s.z, low), s.z); s.cut = d < 900
    def at(s, x, y): return float(take(s.z, np.array([(x + HALF) / CELL]), np.array([(HALF - y) / CELL]))[0])
    def falls(s, lines, tall, every=11, least=9, far=70):
        """Ribbons of water, each from its edge down the steepest way to the foot."""
        out = []; soft = soften(s.z); keep = s.z; slope = lambda x, y: np.array([take(soft, np.array([(x + a + HALF) / CELL]), np.array([(HALF - y - b) / CELL]))[0] - take(soft, np.array([(x - a + HALF) / CELL]), np.array([(HALF - y + b) / CELL]))[0] for a, b in ((8, 0), (0, 8))]) / 16
        for q in lines:
            rest = 0
            for (ax, ay), (bx, by) in zip(q, q[1:]):
                l = math.hypot(bx - ax, by - ay); t = rest
                while t < l:
                    p = np.array([ax + (bx - ax) * t / l, ay + (by - ay) * t / l]); t += every; g = slope(*p); m = np.hypot(*g)
                    if m < .25: continue
                    g = g / m; a = p.copy(); b = p.copy()
                    for _ in range(int(far / 4)):
                        h = slope(*a)
                        if h @ g < .28: break
                        a = a + g * 4
                    for _ in range(int(far / 4)):
                        h = slope(*b)
                        if h @ g < .28: break
                        b = b - g * 4
                    if s.at(*a) - s.at(*b) < least or any(math.dist(a, o[1:3]) < every * .7 for o in out): continue
                    out.append([tall, *(round(float(v), 1) for v in (*a, *b))])
                rest = t - l
        return out
    def write(s):
        low = float(np.floor(s.z.min())); v = np.round((s.z - low) * 5).astype(np.int64); d = v.copy(); d[1:, 1:] = v[1:, 1:] - v[1:, :-1] - v[:-1, 1:] + v[:-1, :-1]; d[0, 1:] = v[0, 1:] - v[0, :-1]; d[1:, 0] = v[1:, 0] - v[:-1, 0]
        d = np.where(d < 0, -2 * d - 1, 2 * d).ravel(); body = gzip.compress(bytes((d & 255).astype(np.uint8)) + bytes((d >> 8).astype(np.uint8)), 9, mtime=0); (OUT / f'{s.id}-land.gz').write_bytes(body); return dict(land=[HALF, N, low]), len(body)
tag = lambda key, *values: lambda t: t.get(key) in values
def made(raw, n):
    s = Land(raw, n); more = {}
    fall = list(s.lines(tag('waterway', 'waterfall'))); cliff = list(s.lines(tag('natural', 'cliff'))); river = list(s.lines(tag('waterway', 'river')))
    if n == 158: more['falls'] = s.falls(fall, 260)
    if n == 142:
        crest = min(y for q in fall for x, y in q) ; line = sorted((p for q in fall for p in q), key=lambda p: p[0]); under = lambda x, y: y < np.interp(x, [p[0] for p in line], [p[1] for p in line]) - 12
        down = [q for r in river for q in cuts(r, under)]; s.carve(down, fall + cliff, 170, .35, lambda s: np.full((N, N), 782.)); s.z = np.where(s.cut, s.z, np.where(far_from(s.cut, 30) < 30, np.maximum(s.z, 872), s.z)); more['falls'] = s.falls(fall, 420)
    if n == 144:
        down = [q for r in river for q in cuts(r, lambda x, y: x < 60)]; s.z = soften(s.z); s.carve(down, fall + cliff, 60, .5, lambda s: np.minimum(s.z, 122.)); more['falls'] = s.falls(fall, 300, least=14)
    if n == 137: b = soften(s.z, 14); s.z = s.z + 1.5 * (soften(s.z, 1) - b)  # the survey from space rounds its cliffs off
    if n == 152:  # the survey measured the dam as ground; make room for its own shape
        r, w = np.hypot(s.X + 66, s.Y + 86), np.degrees(np.arctan2(s.Y + 86, s.X + 66)); face = np.interp(146 - r, [-9, 7, 10, 16, 27, 43, 64, 90, 112], [300, 300, 340, 318, 290, 264, 238, 212, 188]); s.z = np.where((r < 157) & (r > 30) & (w > 2) & (w < 92), np.minimum(s.z, np.maximum(face - 16, 186)), s.z)
    if n == 116: s.z = np.where(np.hypot(s.X / 1.6, s.Y) < 130, np.minimum(s.z, 3702), s.z)  # the survey saw the palace as part of its hill
    if n == 155:  # the survey saw ships and walls; here are the two steps of the locks, and a bank on both sides
        u = np.array([.683, -.7305]); a = (s.X + 22) * u[0] + (s.Y + 34) * u[1]; b = np.abs(-(s.X + 22) * u[1] + (s.Y + 34) * u[0]); level = np.where(a < 0, 17.6, np.where(a < 345, 9.4, 3)); k = np.clip((190 - b) / 110, 0, 1) * np.clip((520 - np.abs(a)) / 120, 0, 1); s.z = soften(s.z, 2); s.z = s.z * (1 - k) + level * k; s.z = np.where((b < 62) & (np.abs(a) < 340), np.minimum(s.z, -4), s.z)
    return s, more
def cuts(line, keep):
    out = [[]]
    for (ax, ay), (bx, by) in zip(line, line[1:]):
        k = max(1, int(math.hypot(bx - ax, by - ay) / 10))
        for i in range(k):
            p = (ax + (bx - ax) * i / k, ay + (by - ay) * i / k)
            if keep(*p): out[-1].append(p)
            elif out[-1]: out.append([])
    return [q for q in out if len(q) > 1]
def shade(z):
    gy, gx = np.gradient(z, CELL); n = 1 / np.sqrt(1 + gx * gx + gy * gy); l = np.clip((.6 * gx * -1 + .55 * gy + .6) * n, 0, 1); h = (z - z.min()) / np.ptp(z); return Image.fromarray(np.uint8(np.clip(l * 200 + h * 55, 0, 255))).convert('RGB')
if __name__ == '__main__':
    raw = Path(sys.argv[1]); ims = []
    for n in map(int, sys.argv[2:] or SPOTS):
        s, more = made(raw, n); facts, size = s.write(); facts.update(more); json.dump(facts, open(raw / f'{n}-land.json', 'w')); im = shade(s.z); d = ImageDraw.Draw(im)
        for _, a, b, c, e in more.get('falls', []): d.line([(a + HALF) / CELL, (HALF - b) / CELL, (c + HALF) / CELL, (HALF - e) / CELL], fill='red')
        ims.append(im.resize((820, 820))); print(s.id, size // 1024, 'KB', facts['land'], round(float(s.z.max())), len(more.get('falls', [])), 'ribbons', flush=True)
    o = Image.new('RGB', (825 * min(4, len(ims)), 825 * ((len(ims) + 3) // 4))); [o.paste(i, (825 * (k % 4), 825 * (k // 4))) for k, i in enumerate(ims)]; o.save(raw / 'land.jpg', quality=88)
