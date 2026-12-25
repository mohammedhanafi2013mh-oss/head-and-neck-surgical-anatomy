"""Mastoid bone with hollow air cells, and a natural ear, for the temporal bone region.

  blender -b --factory-startup --python tools/lifelike_ear.py -- mastoid
  blender -b --factory-startup --python tools/lifelike_ear.py -- ear

Reads data/temporal-bone-meshes.js and writes:
  data/temporal-bone-mastoid.js  the bone between the air cells: a solid block with
             the cells and fine marrow pores hollowed out, opened from the side
             in three stages: "start" (the first drilling), "open" (down to the
             sinus) and "deep" (cells cleared to the antrum and facial nerve)
  data/temporal-bone-ear.js      the auricle with a closed back and a round lobe
The cells are the ones sculpted by export_zanatomy.py, not from a scan.
"""
import base64, json, os, sys, time
import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lifelike_parotid as lp
from lifelike_parotid import Grid, blur, read_meshes

lp.HW = 22
STAGES = {"start": 0.3, "open": 0.6, "deep": 0.6}  # how deep the bowl is below the outer surface
# What the operation drills away by its last step (the "drill" spheres in data/temporal-bone.js).
DRILLED = [(-1.6, 0.5, -0.9, 0.8), (-1.6, -0.4, -1.2, 0.8), (-1.6, -1.3, -1.4, 0.7), (-1.0, 0.55, -1.2, 0.7), (-1.0, -0.4, -1.6, 0.75),
           (-0.6, 0.65, -0.6, 0.55), (-0.15, 0.72, -0.3, 0.42), (-0.6, -1.0, -1.0, 0.65)]
RIM, FLOOR = 0.3, 0.3  # the width of its sloping edge, and the bone left at its bottom
CLEAR = {"sigmoid": 0.05, "facial_nerve": 0.05, "labyrinth": 0.05, "cochlea": 0.05, "chorda": 0.03, "eac": 0.05,
         "incus": 0.06, "malleus": 0.06, "tympanic_membrane": 0.05, "stapedius": 0.03, "ijv": 0.05}


def build(meshes):
    cells = [(v, t) for id, v, t in meshes if id in ("air_cells", "antrum")]
    every = np.concatenate([v for v, _ in cells])
    print("cells from", every.min(0), "to", every.max(0))
    g = Grid(every.min(0) - 0.2, every.max(0) + 0.2, 0.018)
    print("grid", g.n, flush=True)
    d = np.minimum(*[g.distance(v, t) for v, t in cells])
    reach = 0.32
    solid = g.offset(d, reach) + reach - 0.05       # one block round all the cells
    for id, v, t in meshes:
        if id == "temporal":
            solid = np.maximum(solid, g.distance(v, t) + 0.015)  # inside the cortex
        elif id in CLEAR:
            solid = np.maximum(solid, CLEAR[id] - g.distance(v, t))
    solid = blur(solid, 2)
    rng = np.random.default_rng(7)
    # Air cells: irregular, a little smaller than sculpted, so the bone between them has some body.
    hollow = blur(d, 2) + 0.05 * (g.noise(rng, 0.16) - 0.5) + 0.03 * (g.noise(rng, 0.07) - 0.5)
    # Marrow pores in what is left.
    pores = np.full_like(d, 1.0)
    thick = np.minimum(hollow, -solid)
    ax = [g.lo[i] + np.arange(g.n[i]) * g.vx for i in range(3)]
    where = np.argwhere(thick > 0.03)
    made = 0
    for i, j, k in where[rng.permutation(len(where))[:26000]]:
        r = min(rng.uniform(0.022, 0.05), thick[i, j, k] - 0.012)
        if r < 0.022 or pores[i, j, k] < r + 0.012:
            continue
        w = int(np.ceil((r + 0.045) / g.vx))
        box = tuple(slice(max(0, c - w), c + w + 1) for c in (i, j, k))
        x, y, z = (ax[a][box[a]] - ax[a][c] for a, c in enumerate((i, j, k)))
        e = np.sqrt(x[:, None, None] ** 2 + y[None, :, None] ** 2 + z[None, None, :] ** 2)
        pores[box] = np.minimum(pores[box], e - r)
        made += 1
    print("pores", made, flush=True)
    bone = np.maximum(solid, -np.minimum(hollow, pores))
    out = {name: blur(np.maximum(bone, bowl(g, solid, ax[0], depth)), 1) for name, depth in STAGES.items()}
    for x, y, z, r in DRILLED:
        away = r - np.sqrt((ax[0] - x)[:, None, None] ** 2 + (ax[1] - y)[None, :, None] ** 2 + (ax[2] - z)[None, None, :] ** 2)
        out["deep"] = np.maximum(out["deep"], away.astype(np.float32))
    out["deep"] = blur(out["deep"], 2)
    return g, out


def bowl(g, solid, x, depth):
    """A saucer cut from the side (-x): an even depth below the outer surface, less towards the edge."""
    inside = solid < 0
    there = inside.any(0)
    outer = np.where(there, x[inside.argmax(0)], 0).astype(np.float32)
    inner = np.where(there, x[len(x) - 1 - inside[::-1].argmax(0)], 0).astype(np.float32)
    weight = there.astype(np.float32)
    def soft(a, r):
        return mean(a[None].repeat(1, 0), r, (1, 2))[0]
    r = int(0.3 / g.vx)
    level = soft(outer, r) / np.maximum(soft(weight, r), 1e-3)
    edge = np.clip((soft(weight, int(RIM / g.vx)) - 0.62) / 0.36, 0, 1)
    floor = soft(inner, 4) / np.maximum(soft(weight, 4), 1e-3) - FLOOR
    cut = soft(np.minimum(level + depth * edge - 0.08 * (1 - edge), np.maximum(floor, outer - 0.05)), 2)
    return cut[None] - x[:, None, None]


def lobe(g, d, v):
    """A round, soft lobe in place of the sharp corner at the bottom of the ear."""
    low = v[(v[:, 1] < -1.7) & (v[:, 2] > -0.2) & (v[:, 0] < -1.5)]
    c = low.mean(0)
    _, _, axes = np.linalg.svd(low - c, full_matrices=False)
    n = axes[2]  # across the lobe
    X = np.stack(np.meshgrid(*[g.lo[i] + np.arange(g.n[i]) * g.vx for i in range(3)], indexing="ij"), -1).astype(np.float32)
    print("lobe at", c, "across", n)
    X, Y, Z = np.meshgrid(*[(g.lo[i] + np.arange(g.n[i]) * g.vx).astype(np.float32) for i in range(3)], indexing="ij")
    # Round off the outline below the concha, without the corner in front.
    outline = np.sqrt(((Z - 0.45) / 1.18) ** 2 + ((Y + 1.7) / 1.02) ** 2)
    d = smooth_max(d, np.where(Y < -1.7, (outline - 1) * 1.02, np.maximum(np.abs(Z - 0.45) / 1.18 - 1, -1)  * 1.02 - (Y + 1.7) * 0.6), 0.12)
    # A soft cushion in the middle of it.
    a, b, e = X - c[0], Y - (c[1] + 0.2), Z - c[2]
    across = a * n[0] + b * n[1] + e * n[2]
    flat = np.sqrt(np.maximum(a * a + b * b + e * e - across ** 2, 0))
    ball = (np.sqrt((flat / 0.66) ** 2 + (across / 0.23) ** 2) - 1) * 0.2
    return -smooth_max(-d, -ball, 0.25)


def smooth_max(a, b, k):
    h = np.clip(0.5 + 0.5 * (a - b) / k, 0, 1)
    return b * (1 - h) + a * h + k * h * (1 - h)


def auricle(meshes):
    by = {id: (v, t) for id, v, t in meshes}
    v, t = by["auricle"]
    g = Grid(v.min(0) - 0.5, v.max(0) + 0.5, 0.03)
    d = g.distance(v, t)
    reach = 0.5
    closed = g.offset(d, reach) + reach + 0.03
    x = g.lo[0] + np.arange(g.n[0]) * g.vx
    inside = d < 0
    outer = np.where(inside.any(0), x[inside.argmax(0)], 99).astype(np.float32)
    behind = outer[None] + 0.07 - x[:, None, None]      # only fill on the side of the head
    f = blur(np.minimum(d, np.maximum(closed, behind)), 3)
    f = lobe(g, f, v)
    f = smooth_max(f, np.broadcast_to((x + 1.2)[:, None, None], f.shape).astype(np.float32), 0.15)  # where it meets the head
    # The ear canal stays open.
    e = by["eac"][0]
    bins = [e[(e[:, 0] >= a) & (e[:, 0] < a + 0.2)] for a in np.arange(e[:, 0].min(), e[:, 0].max(), 0.2)]
    axis = np.array([b.mean(0) for b in bins if len(b) > 8])
    way = np.full(tuple(g.n), 9.0, np.float32)
    grid = [g.lo[i] + np.arange(g.n[i]) * g.vx for i in range(3)]
    for a, b in zip(axis[:-1], axis[1:]):
        for s in np.linspace(0, 1, 5):
            p = a + (b - a) * s
            way = np.minimum(way, np.sqrt((grid[0] - p[0])[:, None, None] ** 2 + (grid[1] - p[1])[None, :, None] ** 2 + (grid[2] - p[2])[None, None, :] ** 2))
    return g, blur(np.maximum(f, 0.33 - way), 2)


def mean(a, r, axes=(0, 1, 2)):
    """The mean over a box r voxels each way, twice (close to a round blur)."""
    for ax in axes * 2:
        c = np.cumsum(np.pad(a, [(r + 1, r) if k == ax else (0, 0) for k in range(3)], mode="edge"), ax, dtype=np.float64)
        n = c.shape[ax]
        a = ((np.take(c, range(2 * r + 1, n), ax) - np.take(c, range(n - 2 * r - 1), ax)) / (2 * r + 1)).astype(np.float32)
    return a


def shade(g, field, v, looks):
    """How open each vertex is (0-255): the share of air round it, near and further off."""
    n = g.n // 2
    air = np.clip(field / g.vx * 0.5 + 0.5, 0, 1).astype(np.float32)
    air = air[:n[0] * 2, :n[1] * 2, :n[2] * 2].reshape(n[0], 2, n[1], 2, n[2], 2).mean((1, 3, 5))
    out = 1.0
    at = np.clip((v - g.lo) / g.vx / 2 - 0.25, 0, n - 1.001)
    i = at.astype(int)
    f = at - i
    for r, gain in looks:
        a, near = mean(air, r), 0
        for k in range(8):
            o = np.array([k >> 2, k >> 1 & 1, k & 1])
            near = near + a[tuple((i + o).T)] * np.prod(np.where(o, f, 1 - f), 1)
        out = out * np.clip(near * gain, 0, 1) ** 0.75
    return np.round(out * 255).astype(np.uint8)


def mesh(g, field, triangles, smallest):
    """The surface as a light triangle mesh, without loose crumbs."""
    p, q = g.surface(field)
    t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]).astype(np.int32)
    me = bpy.data.meshes.new("bone")
    me.vertices.add(len(p)); me.vertices.foreach_set("co", p.astype(np.float32).ravel())
    me.loops.add(t.size); me.loops.foreach_set("vertex_index", t.ravel())
    me.polygons.add(len(t)); me.polygons.foreach_set("loop_start", np.arange(len(t), dtype=np.int32) * 3)
    me.update(calc_edges=True)
    ob = bpy.data.objects.new("bone", me)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.modifiers.new("d", "DECIMATE").ratio = min(1, triangles / len(t))
    bpy.ops.object.modifier_apply(modifier="d")
    v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
    me.calc_loop_triangles()
    t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", t); t = t.reshape(-1, 3)
    piece = np.arange(len(v))
    while True:  # every vertex takes the lowest number it is joined to
        new = piece.copy()
        low = piece[t].min(1)
        for c in range(3):
            np.minimum.at(new, t[:, c], low)
        new = new[new]
        if (new == piece).all():
            break
        piece = new
    keep = np.bincount(piece, minlength=len(v))[piece] >= smallest
    t = t[keep[t].all(1)]
    number = np.cumsum(keep) - 1
    return v[keep], number[t].astype(np.uint32).ravel()


def stage(name):
    print(f"{time.time() - START:5.1f} s  {name}", flush=True)


START = time.time()
def write(name, note, meshes):
    lo = np.min([v.min(0) for _, v, _, _ in meshes], 0)
    hi = np.max([v.max(0) for _, v, _, _ in meshes], 0)
    data, header = b"", {"min": lo.tolist(), "max": hi.tolist(), "meshes": []}
    for id, v, t, ao in meshes:
        assert len(v) < 65536
        at = {}
        for key, raw in (("positions", np.round((v - lo) / (hi - lo) * 65535 - 32768).astype("<i2").tobytes()),
                         ("indices", t.astype("<u2").tobytes()), ("ao", ao.tobytes())):
            at[key] = len(data)
            data += raw + b"\0" * (-len(raw) % 4)
        header["meshes"].append({"id": id, "name": id, "vertexCount": len(v), "indexCount": len(t), "indexType": "u16", **at})
    path = os.path.join(lp.ROOT, "data", name + ".js")
    with open(path, "w", encoding="utf8", newline="\n") as f:
        f.write("// Generated by tools/lifelike_ear.py from Z-Anatomy meshes (CC BY-SA 4.0),\n"
                f"// based on BodyParts3D (CC BY-SA 2.1 JP). {note} Do not edit by hand.\n"
                "window.ANATOMY = window.ANATOMY || { regions: {} };\nwindow.ANATOMY.meshes = window.ANATOMY.meshes || {};\n"
                f'window.ANATOMY.meshes["{name}"] = ' + json.dumps({"header": header, "data": base64.b64encode(data).decode()}) + ";\n")
    print("WRITTEN", name, os.path.getsize(path) // 1024, "KB")


def finished(id, g, field, triangles, smallest, looks=((1, 1.6), (4, 1.45))):
    v, t = mesh(g, field, triangles, smallest)
    ao = shade(g, field, v, looks)
    stage(f"{id}: {len(v)} vertices, {len(t) // 3} triangles, openness {np.percentile(ao, [5, 25, 50, 75])}")
    return id, v, t, ao


bpy.ops.wm.read_factory_settings(use_empty=True)
source = list(read_meshes("temporal-bone", False))
if "mastoid" in sys.argv:
    grid, stages = build(source)
    stage("carved")
    write("temporal-bone-mastoid", "The air cells are sculpted, not scanned.",
          [finished(name, grid, field, 50000, 60) for name, field in stages.items()])
if "ear" in sys.argv:
    grid, field = auricle(source)
    write("temporal-bone-ear", "The back and the lobe are sculpted.", [finished("auricle", grid, field, 24000, 400, ((6, 1.75),))])
