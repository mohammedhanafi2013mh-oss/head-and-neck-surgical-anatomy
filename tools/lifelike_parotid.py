"""Extra meshes for the "Lifelike" look of the parotid region.

  blender -b --factory-startup --python tools/lifelike_parotid.py

Reads data/parotid-meshes.js and writes data/parotid-lifelike.js:
  fat      the hollows between gland, muscles and bone, filled (not from a scan)
  auricle  the separate parts of the ear joined into one surface
Needs Blender 5.3 (its Python has numpy and openvdb). Centimetres, as in the app.
"""
import base64, json, os
import bmesh, bpy
import numpy as np
import openvdb as vdb

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
# What the fat lies between, and what is left out because it is not on screen by default.
SOLID = {"mandible", "temporal", "zygomatic", "masseter", "pterygoids", "scm", "digastric_post", "stylohyoid", "parotid", "smg"}
SKIP = {"platysma", "facial_muscles", "auricle", "atlas", "stylopharyngeus", "temporalis"}
HW = 14  # voxels of distance kept on each side of a surface


def read_meshes(name="parotid", right_only=True, path=None):
    text = open(path or os.path.join(ROOT, "data", name + "-meshes.js"), encoding="utf8").read()
    packed = json.loads(text[text.index("{\"header\""):text.rindex("}") + 1])
    h, data = packed["header"], base64.b64decode(packed["data"])
    lo, hi = np.array(h["min"]), np.array(h["max"])
    for m in h["meshes"]:
        q = np.frombuffer(data, "<i2", m["vertexCount"] * 3, m["positions"]).reshape(-1, 3)
        v = (q.astype(np.float64) + 32768) * (hi - lo) / 65535 + lo
        t = np.frombuffer(data, "<u4" if m["indexType"] == "u32" else "<u2", m["indexCount"], m["indices"]).reshape(-1, 3)
        middle = (v[:, 0].min() + v[:, 0].max()) / 2
        if not right_only or middle < 4.9 or m["id"] in ("mandible", "atlas"):  # the right side
            yield m["id"], v.astype(np.float32), t.astype(np.uint32)


class Grid:
    """A box of voxels; distances are arrays over it."""

    def __init__(self, lo, hi, voxel):
        self.lo, self.vx = np.array(lo), voxel
        self.n = np.ceil((np.array(hi) - self.lo) / voxel).astype(int)

    def distance(self, v, tris=None, quads=None):
        g = vdb.FloatGrid.createLevelSetFromPolygons(
            (v - self.lo).astype(np.float32),
            triangles=tris if tris is not None else np.zeros((0, 3), np.uint32),
            quads=quads if quads is not None else np.zeros((0, 4), np.uint32),
            transform=vdb.createLinearTransform(self.vx), halfWidth=HW)
        a = np.empty(tuple(self.n), np.float32)
        g.copyToArray(a, ijk=(0, 0, 0))
        return a

    def surface(self, field):
        """The zero surface of a field, closed at the walls of the box."""
        g = vdb.FloatGrid()
        g.background = 1.0
        g.transform = vdb.createLinearTransform(self.vx)
        g.copyFromArray(np.pad(field, 1, constant_values=1.0).astype(np.float32), ijk=(-1, -1, -1))
        p, q = g.convertToQuads(0.0)
        return p + self.lo, q.astype(np.uint32)

    def offset(self, field, by):
        """Distance to the surface of a field grown by this much."""
        p, q = self.surface(field - by)
        return self.distance(p, None, q)

    def noise(self, rng, cell):
        out = rng.random(tuple(np.ceil(self.n * self.vx / cell).astype(int) + 2))
        for ax in range(3):
            x = np.arange(self.n[ax]) * self.vx / cell
            i = x.astype(int)
            shape = [1, 1, 1]
            shape[ax] = -1
            f = ((x - i) ** 2 * (3 - 2 * (x - i))).reshape(shape)
            out = np.take(out, i, ax) * (1 - f) + np.take(out, i + 1, ax) * f
        return out.astype(np.float32)


def blur(a, times):
    for _ in range(times):
        for ax in range(3):
            a = (np.roll(a, 1, ax) + 2 * a + np.roll(a, -1, ax)) / 4
    return a


def fat(meshes):
    g = Grid([-4.6, -8.5, -7.0], [3.2, 7.0, 7.6], 0.06)
    solid = np.full(tuple(g.n), HW * g.vx, np.float32)
    clear = solid.copy()  # nerves, vessels, ducts and nodes keep a gap round them
    for id, v, t in meshes:
        if id in SKIP:
            continue
        d = g.distance(v, t)
        if id in SOLID:
            solid = np.minimum(solid, d)
        else:
            clear = np.minimum(clear, d)
    reach = 0.65  # hollows up to twice this wide are filled
    rng = np.random.default_rng(4)
    y = (g.lo[1] + np.arange(g.n[1]) * g.vx).reshape(1, -1, 1)
    lobules = np.abs(g.noise(rng, 0.42) - 0.5) * 2
    top = g.offset(solid, reach) + reach + 0.06 + 0.12 * g.noise(rng, 1.6) - 0.05 * lobules
    top += np.maximum(0, (y - 1.2) * 0.35)  # none in the temple
    f = np.maximum(np.maximum(top, -0.03 - solid), 0.05 - clear)
    f = g.offset(blur(f + 0.09, 2), 0) - 0.12  # shrink, then grow back: no thin fringes
    return pack("fat", g, blur(np.maximum(f, 0.03 - clear), 1), 26000, 1500)


def ear(meshes):
    g = Grid([-6.2, -4.5, -9.0], [2.5, 7.5, 1.5], 0.05)
    d = np.full(tuple(g.n), HW * g.vx, np.float32)
    for id, v, t in meshes:
        if id == "auricle":
            part = g.distance(v, t)
            # Some parts are open sheets, which have no inside: give them a thickness.
            d = np.minimum(d, np.minimum(part, np.abs(part) - 0.06))
    reach = 0.6
    f = np.minimum(d, g.offset(d, reach) + reach + 0.03)  # bridge the gaps between the parts
    return pack("auricle", g, blur(f, 2), 9000, 400)


def pack(id, grid, field, triangles, smallest):
    p, q = grid.surface(field)
    me = bpy.data.meshes.new(id)
    me.from_pydata(p.tolist(), [], q.tolist())
    ob = bpy.data.objects.new(id, me)
    bpy.context.collection.objects.link(ob)
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    seen, drop = set(), []
    for v in bm.verts:  # crumbs
        if v.index in seen:
            continue
        seen.add(v.index)
        stack, piece = [v], []
        while stack:
            a = stack.pop()
            piece.append(a)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b.index not in seen:
                    seen.add(b.index)
                    stack.append(b)
        if len(piece) < smallest:
            drop += piece
    bmesh.ops.delete(bm, geom=drop, context="VERTS")
    bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.4, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    bpy.context.view_layer.objects.active = ob
    mod = ob.modifiers.new("d", "DECIMATE")
    mod.ratio = min(1, triangles / max(1, len(me.polygons)))
    bpy.ops.object.modifier_apply(modifier="d")
    v = np.array([c for x in me.vertices for c in x.co], np.float32).reshape(-1, 3)
    t = np.array([i for f in me.polygons for i in f.vertices], np.uint32)
    print("MESH", id, len(v), "vertices", len(t) // 3, "triangles")
    return id, v, t


def write(meshes):
    lo = np.min([v.min(0) for _, v, _ in meshes], 0)
    hi = np.max([v.max(0) for _, v, _ in meshes], 0)
    data, header = b"", {"min": lo.tolist(), "max": hi.tolist(), "meshes": []}
    for id, v, t in meshes:
        q = np.round((v - lo) / (hi - lo) * 65535 - 32768).astype("<i2").tobytes()
        at = len(data)
        data += q + b"\0" * (-len(q) % 4)
        header["meshes"].append({"id": id, "name": id, "vertexCount": len(v), "indexCount": len(t),
                                 "positions": at, "indexType": "u16", "indices": len(data)})
        i = t.astype("<u2").tobytes()
        data += i + b"\0" * (-len(i) % 4)
    with open(os.path.join(ROOT, "data", "parotid-lifelike.js"), "w", encoding="utf8", newline="\n") as f:
        f.write("// Generated by tools/lifelike_parotid.py from Z-Anatomy meshes (CC BY-SA 4.0),\n"
                "// based on BodyParts3D (CC BY-SA 2.1 JP). The fat is calculated, not scanned. Do not edit by hand.\n"
                "window.ANATOMY = window.ANATOMY || { regions: {} };\nwindow.ANATOMY.meshes = window.ANATOMY.meshes || {};\n"
                'window.ANATOMY.meshes["parotid-lifelike"] = ' + json.dumps({"header": header, "data": base64.b64encode(data).decode()}) + ";\n")


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    source = list(read_meshes())
    write([fat(source), ear(source)])
    print("WRITTEN")
