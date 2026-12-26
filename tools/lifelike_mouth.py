"""The open mouth: a natural tongue, and the lining and lips that enclose it.

  blender -b --factory-startup --python tools/lifelike_mouth.py

Reads data/oral-cavity-meshes.js as tools/export_zanatomy.py made it, puts the
tongue, soft palate, uvula and pillars back into it (so run this once after each
export; --source FILE reads an untouched copy instead), and writes
data/oral-cavity-lining.js:
  lining  the wet inside of cheeks, palate edge, fauces and throat; it faces the
          mouth only, so from outside the model it does not hide anything
  lips    the red of the lips
  face    the skin round them
These are sculpted, not scanned. Needs Blender 5.3. Centimetres, as in the app.
"""
import base64, json, os, sys
import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lifelike_parotid import Grid, HW, ROOT, blur, pack, read_meshes

VX = 0.06
SOURCE = sys.argv[sys.argv.index("--source") + 1] if "--source" in sys.argv else os.path.join(ROOT, "data", "oral-cavity-meshes.js")
# Seen in the mouth as they are, or not shown by default.
BARE = {"mandible", "maxilla", "hard_palate", "tongue", "soft_palate", "palatoglossus", "palatopharyngeus", "tonsils", "ranula", "lingual_vein", "sublingual_ducts", "wharton", "orbicularis_oris", "genioglossus", "hyoglossus"}


def curve(x, xs, ys):
    """A smooth curve through points (xs rising)."""
    xs, ys = np.array(xs, float), np.array(ys, float)
    m = np.gradient(ys, xs)
    i = np.clip(np.searchsorted(xs, x) - 1, 0, len(xs) - 2)
    h = xs[i + 1] - xs[i]
    t = np.clip((x - xs[i]) / h, 0, 1)
    return ((1 + 2 * t) * (1 - t) ** 2 * ys[i] + t * (1 - t) ** 2 * h * m[i]
            + t * t * (3 - 2 * t) * ys[i + 1] + t * t * (t - 1) * h * m[i + 1])


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def both(*fields):
    """Inside all of them."""
    out = fields[0]
    for f in fields[1:]:
        out = np.maximum(out, f)
    return out


def axes(g):
    return [(g.lo[k] + np.arange(g.n[k]) * g.vx).reshape([-1 if j == k else 1 for j in range(3)]).astype(np.float32) for k in range(3)]


def tongue():
    g = Grid([-2.4, -4.6, -3.2], [2.4, 0.4, 3.2], 0.05)
    x, y, z = axes(g)
    Z = [-2.6, -2.35, -1.9, -1.3, -0.5, 0.35, 1.0, 1.6, 2.0, 2.2]
    top = curve(z, Z, [-2.5, -1.7, -1.0, -0.6, -0.62, -0.98, -1.42, -1.92, -2.28, -2.55])
    LOW = [-2.9, -3.2, -3.45, -3.7, -3.85, -3.75, -3.45, -3.1, -2.85, -2.65]
    low = curve(z, Z, LOW)
    WIDE = [0.35, 0.95, 1.3, 1.6, 1.74, 1.68, 1.5, 1.2, 0.8, 0.25]
    wide = curve(z, Z, WIDE)
    groove = 0.13 * np.exp(-(x / 0.16) ** 2) * np.clip((z + 1.9) / 0.6, 0, 1) * np.clip((2.0 - z) / 0.8, 0, 1)
    side = 0.05 * np.exp(-((np.abs(x) / wide - 0.5) / 0.22) ** 2)  # each half swells a little
    mid, half = (top + low) / 2, (top - low) / 2
    r = (np.abs(x / wide) ** 2.5 + np.abs((y - mid) / half) ** 2.3) ** (1 / 2.4)
    f = (r - 1) * np.minimum(wide, half) + np.where(y > mid, groove - side, 0)
    f = np.maximum(f, np.maximum(z - 2.22, -2.62 - z))
    rng = np.random.default_rng(3)
    f = blur(f.astype(np.float32) + 0.05 * (g.noise(rng, 0.9) - 0.5), 3)
    fin = both(np.abs(x) - 0.045 - 0.05 * np.clip(-2.9 - y, 0, 1), y + 2.6, -3.7 - y, z - 1.62 + 0.5 * (y + 3.4), 0.4 - z)  # frenulum
    f = smin(f, blur(np.broadcast_to(fin, f.shape).astype(np.float32), 1), 0.12)
    for k in range(-3, 4):  # circumvallate papillae: a V pointing back
        px, pz = k * 0.27, -1.85 + abs(k) * 0.2
        py = float(curve(np.array([pz]), Z, [-2.5, -1.7, -1.0, -0.6, -0.62, -0.98, -1.42, -1.92, -2.28, -2.55])[0])
        wd, lo = float(curve(np.array([pz]), Z, WIDE)[0]), float(curve(np.array([pz]), Z, LOW)[0])
        py = (py + lo) / 2 + (py - lo) / 2 * (1 - abs(px / wd) ** 2.5) ** (1 / 2.3) - 0.03
        d = np.sqrt((x - px) ** 2 + ((y - py) / 0.75) ** 2 + (z - pz) ** 2) - 0.1
        f = smin(f, d, 0.05)
    return pack("tongue", g, f, 12000, 500)


def palate(meshes):
    """Soft palate, uvula and pillars as one sheet of mucosa, cut up again by structure."""
    g = Grid([-2.6, -3.5, -3.8], [2.6, 2.9, 0.2], 0.045)
    x, y, z = axes(g)
    part_ = {}
    for name, id, v, t in meshes:
        key = {"Soft palate (sculpted)": "velum"}.get(name) or (name.startswith("Palatoglossal arch") and "front") or (name.startswith("Palatopharyngeal arch") and "back")
        if key:
            d = g.distance(v, t)
            part_[key] = np.minimum(part_[key], d) if key in part_ else d
    drop = None  # the uvula: broad at its root, tapering to a rounded tip
    P = [(0.95, -2.2, 0.36), (0.6, -2.32, 0.3), (0.25, -2.46, 0.26), (-0.05, -2.58, 0.24), (-0.32, -2.68, 0.24)]
    for (y0, z0, r0), (y1, z1, r1) in zip(P, P[1:]):
        dy, dz = y1 - y0, z1 - z0
        k = np.clip(((y - y0) * dy + (z - z0) * dz) / (dy * dy + dz * dz), 0, 1)
        d = np.sqrt(x ** 2 + (y - y0 - k * dy) ** 2 + (z - z0 - k * dz) ** 2) - r0 - k * (r1 - r0)
        drop = d if drop is None else smin(drop, d, 0.05)
    velum = smin(part_["velum"], drop.astype(np.float32), 0.45)
    arches = smin(part_["front"] - 0.02, part_["back"] - 0.02, 0.12)
    f = blur(smin(velum, arches, 0.5), 4)
    _, v, t = pack("velum", g, f, 26000, 800)
    tri = t.reshape(-1, 3)
    own = lambda a, v: sample(g, a, v)
    soft, rest = split(v, tri, own(velum - arches - 0.04, v))
    front, back = split(*rest, own(part_["front"] - part_["back"], rest[0]))
    out = [("Soft palate (sculpted)", *soft)]
    for name, part in (("Palatoglossal arch (sculpted)", front), ("Palatopharyngeal arch (sculpted)", back)):
        r, l = split(*part, part[0][:, 0])
        out += [(name + ".r", *r), (name + ".l", *l)]
    print("PALATE")
    return (v, tri), [(name, *flat(*m)) for name, *m in out]


def mouth(meshes):
    g = Grid([-5.2, -6.2, -5.2], [5.2, 4.2, 6.4], VX)
    x, y, z = axes(g)
    ax = np.abs(x)
    gums = np.full(tuple(g.n), HW * VX, np.float32)
    folds = gums.copy()  # the lining runs up onto these, so they rise out of it
    under = gums.copy()  # what lies beneath the lining: it drapes over these
    for name, id, v, t in meshes:
        if id == "gingiva" or name.startswith(("Upper", "Lower")):
            gums = np.minimum(gums, g.distance(v, t))
        elif "Palatopharyngeus muscle" not in name and id in ("palatoglossus", "palatopharyngeus", "soft_palate"):
            folds = smin(folds, g.distance(v, t), 0.35)
        elif id not in BARE:
            under = np.minimum(under, g.distance(v, t))
    # Between the jaws: as wide as the arches, which lie further back below.
    back = z + 1.4 * np.clip(-y / 3.0, 0, 1)
    arch = curve(back, [-2.5, -1.0, 0.0, 1.0, 2.0, 3.0, 4.0, 4.6, 5.0], [3.1, 3.3, 3.4, 3.35, 3.2, 2.9, 2.35, 1.6, 0.4])
    roof, floor = 2.3, -3.45
    oral = both((ax - arch) * 0.8, back - 4.95, -0.75 - z - 0.35 * np.clip(ax - 1.5, 0, 2), y - roof, floor - y)
    # The throat: fauces, tonsil bed, back wall.
    w = curve(z, [-4.2, -3.6, -2.9, -2.2, -1.6, -1.1, -0.6, 0.2], [1.2, 1.5, 1.42, 1.3, 1.5, 1.66, 1.9, 2.3])
    throat = both(ax - w, -3.75 - z + 0.12 * x * x, z - 0.2, y - 3.4, -5.4 - y)
    air = smin(oral.astype(np.float32), throat.astype(np.float32), 0.45)
    air = smin(air, gums - 0.2, 0.3)
    air = -smin(-air, under - 0.15, 0.15)
    air = blur(air, 5)
    air = blur(-smin(-air, folds + 0.07, 0.75), 2)
    air = g.offset(air, 0)
    # Floor of the mouth: a papilla either side of the frenulum, where the
    # submandibular duct opens, and the fold over the sublingual gland behind it.
    papilla = np.sqrt((ax - 0.2) ** 2 + (y + 3.42) ** 2 + (z - 1.55) ** 2) - 0.13
    k = np.clip(((ax - 0.25) * 1.0 + (1.4 - z) * 1.3) / 2.69, 0, 1)
    fold_ = np.sqrt((ax - 0.25 - k) ** 2 + (y + 3.48) ** 2 + (z - 1.4 + 1.3 * k) ** 2) - 0.2
    air = -smin(smin(-air, papilla, 0.12), fold_, 0.25)
    # Parotid duct papilla, on the cheek by the upper second molar.
    cheek = np.sqrt((ax - 3.42) ** 2 + (y - 0.35) ** 2 + (z - 0.6) ** 2) - 0.17
    air = -smin(-air, cheek, 0.15).astype(np.float32)
    # The mouth's opening, seen from in front; hole = distance from its edge.
    gape = ((ax / 2.8) ** 2.2 + (np.abs(y + 1.35) / 2.55) ** 2.1) ** (1 / 2.15)
    hole = (gape - 1) * 2.2
    upper = np.clip((y + 1.35) / 0.6, 0, 1)
    corner = np.clip(1 - (ax / 2.85) ** 2, 0, 1)
    # The red of the lips: a bow above, fuller below, thin at the corners.
    red = 0.22 + corner * (upper * (0.3 + 0.16 * np.exp(-((ax - 0.42) / 0.3) ** 2) - 0.05 * np.exp(-(x / 0.16) ** 2)) + (1 - upper) * 0.36)
    full = np.exp(-((hole - 0.45 * red) / 0.55) ** 2)
    philtrum = upper * np.clip((hole - 0.5) / 0.3, 0, 1) * (0.07 * np.exp(-((ax - 0.42) / 0.16) ** 2) - 0.11 * np.exp(-(x / 0.22) ** 2))
    fold = (1 - upper) * 0.14 * np.exp(-((hole - 1.25) / 0.3) ** 2) * np.exp(-(x / 1.6) ** 2)  # under the lower lip
    edge = np.clip((1.9 - hole) / 0.35, 0, 1)
    thick = 0.2 + (0.2 + 0.24 * full + philtrum - fold) * np.sqrt(edge)
    wall = np.maximum(air - thick, -air)
    ahead = z > 3.4 - 1.2 * np.clip(-y / 3.0, 0, 1) - 0.75 * np.clip(ax - 1, 0, 2)  # the front wall only, not the floor of the mouth
    f = np.where(ahead, np.maximum(wall, -hole), wall)
    f = blur(f.astype(np.float32), 4)
    id, v, t = pack("shell", g, f, 60000, 3000)
    tri = t.reshape(-1, 3)
    lining, rest = split(v, tri, sample(g, air, v) - 0.13)
    out, _ = split(*rest, np.maximum(sample(g, hole, rest[0]) - 1.75, 0.9 - rest[0][:, 2]))
    lips, skin = split(*out, sample(g, hole - red, out[0]))
    return ("lining", *flat(*lining)), ("lips", *flat(*lips)), ("face", *flat(*skin))


def sample(g, a, p):
    """A field at points, between the voxels."""
    a = np.broadcast_to(a, tuple(g.n))
    q = np.clip((p - g.lo) / g.vx, 0, g.n - 1.001)
    i = q.astype(int)
    f = q - i
    out = 0
    for k in range(8):
        o = np.array([k & 1, k >> 1 & 1, k >> 2])
        out = out + a[tuple((i + o).T)] * np.prod(np.where(o, f, 1 - f), 1)
    return out


def split(v, tri, s):
    """Cut a surface along the zero line of a field: (below, above)."""
    s = np.where(np.abs(s) < 1e-4, 1e-4, s)
    v, extra, low, high = list(v), {}, [], []

    def mid(a, b):
        key = (min(a, b), max(a, b))
        if key not in extra:
            t = s[a] / (s[a] - s[b])
            extra[key] = len(v)
            v.append(v[a] + (v[b] - v[a]) * t)
        return extra[key]

    for T in tri.tolist():
        neg = [s[i] < 0 for i in T]
        if all(neg) or not any(neg):
            (low if neg[0] else high).append(T)
            continue
        k = neg.index(True) if sum(neg) == 1 else neg.index(False)
        a, b, c = T[k], T[(k + 1) % 3], T[(k + 2) % 3]
        ab, ac = mid(a, b), mid(a, c)
        one, two = (low, high) if neg[k] else (high, low)
        one.append([a, ab, ac])
        two += [[ab, b, c], [ab, c, ac]]
    v = np.array(v, np.float32)
    return (v, np.array(low).reshape(-1, 3)), (v, np.array(high).reshape(-1, 3))


def flat(v, tri):
    used, back = np.unique(tri, return_inverse=True)
    print("MESH", len(used), "vertices", len(tri), "triangles")
    return v[used], back.astype(np.uint32).ravel()


def light(id, v):
    """How much light reaches a point: less towards the throat."""
    if id == "tongue":
        top = np.interp(v[:, 2], [-2.6, -1.3, 0.4, 2.2], [-2.5, -0.6, -1.0, -2.55])
        shade = np.interp(v[:, 2], [-2.6, -1.8, -0.5], [0.45, 0.75, 1.0]) * np.interp(v[:, 1] - top, [-1.6, -0.5], [0.5, 1])
        return np.round(shade * 255).astype(np.uint8)
    if id in ("lips", "face"):
        return np.full(len(v), 255, np.uint8)
    deep = np.interp(v[:, 2], [-3.9, -3.0, -1.6, 0.5, 3.0], [0.42, 0.5, 0.72, 0.92, 1.0])
    low = np.interp(v[:, 1], [-5.0, -2.5], [0.3, 1.0])
    return np.round(deep * low * 255).astype(np.uint8)


def put(data, meshes, lo, hi, names=None):
    out = []
    for id, v, t, ao in meshes:
        e = {"id": id, "name": (names or {}).get(id, id), "vertexCount": len(v), "indexCount": len(t), "positions": len(data), "indexType": "u16"}
        q = np.round(np.clip((v - lo) / (hi - lo), 0, 1) * 65535 - 32768).astype("<i2").tobytes()
        data += q + b"\0" * (-len(q) % 4)
        e["indices"] = len(data)
        i = t.astype("<u2").tobytes()
        data += i + b"\0" * (-len(i) % 4)
        e["ao"] = len(data)
        data += ao.tobytes() + b"\0" * (-len(ao) % 4)
        out.append(e)
    return data, out


def named():
    text = open(SOURCE, encoding="utf8").read()
    h = json.loads(text[text.index('{"header"'):text.rindex("}") + 1])["header"]["meshes"]
    for m, (id, v, t) in zip(h, read_meshes("oral-cavity", right_only=False, path=SOURCE)):
        yield m["name"], id, v, t


def write_region(new):
    """The region's file again, with these meshes (by name) in place of the exporter's."""
    text = open(SOURCE, encoding="utf8", newline="").read()
    a, b = text.index('{"header"'), text.rindex("}") + 1
    packed = json.loads(text[a:b])
    h, old = packed["header"], base64.b64decode(packed["data"])
    lo, hi = np.array(h["min"]), np.array(h["max"])
    data, size, kept = b"", {"u16": 2, "u32": 4}, []
    for m in h["meshes"]:
        if m["name"] == "Uvula (sculpted)":  # now part of the soft palate
            continue
        if m["name"] in new:
            v, t = new[m["name"]]
            data, e = put(data, [(m["id"], v, t, light(m["id"], v))], lo, hi)
            kept.append({**m, **e[0], "name": m["name"]})
            continue
        for key, n in (("positions", m["vertexCount"] * 6), ("indices", m["indexCount"] * size[m["indexType"]]), ("ao", m["vertexCount"])):
            if key in m:
                piece = old[m[key]:m[key] + n]
                m[key] = len(data)
                data += piece + b"\0" * (-n % 4)
        kept.append(m)
    assert set(new) <= {m["name"] for m in kept}, "a mesh to replace is missing"
    h["meshes"] = kept
    packed["data"] = base64.b64encode(data).decode()
    with open(os.path.join(ROOT, "data", "oral-cavity-meshes.js"), "w", encoding="utf8", newline="") as f:
        f.write(text[:a] + json.dumps(packed) + text[b:])


def write_lining(meshes):
    lo = np.min([v.min(0) for _, v, _ in meshes], 0)
    hi = np.max([v.max(0) for _, v, _ in meshes], 0)
    data, entries = put(b"", [(id, v, t, light(id, v)) for id, v, t in meshes], lo, hi)
    packed = {"header": {"min": lo.tolist(), "max": hi.tolist(), "meshes": entries}, "data": base64.b64encode(data).decode()}
    with open(os.path.join(ROOT, "data", "oral-cavity-lining.js"), "w", encoding="utf8", newline="\n") as f:
        f.write("// Generated by tools/lifelike_mouth.py: the lining of the mouth and the lips, sculpted round\n"
                "// Z-Anatomy meshes (CC BY-SA 4.0), based on BodyParts3D (CC BY-SA 2.1 JP). Do not edit by hand.\n"
                "window.ANATOMY = window.ANATOMY || { regions: {} };\nwindow.ANATOMY.meshes = window.ANATOMY.meshes || {};\n"
                'window.ANATOMY.meshes["oral-cavity-lining"] = ' + json.dumps(packed) + ";\n")


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    source = list(named())
    whole, velum = palate(source)
    _, v, t = tongue()
    write_region({"Tongue (sculpted)": (v, t), **{name: (v, t) for name, v, t in velum}})
    # The lining meets the new palate, not the exporter's.
    done = {name for name, _, _ in velum} | {"Uvula (sculpted)"}
    write_lining(mouth([m for m in source if m[0] not in done] + [("velum", "soft_palate", *whole)]))
    print("WRITTEN")
