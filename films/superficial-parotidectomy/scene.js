// Superficial parotidectomy as it happens, on the app's parotid model (right side): Blair
// incision, flap, the tail off sternomastoid, the way to the facial nerve trunk, and the
// superficial gland peeled forwards off the nerve. The nerve is drawn as one tree, on the
// course of the model's branches; the gland is divided along the plane it lies in.
// Model space in centimetres: -x lateral (towards the surgeon), y up, +z anterior.
(() => {
  const build = (tl) => {
    const K = FILM_KIT(), { T, v, V, clamp, mix, ease, ramp, during, deform, hold, clips } = K, MID = 4.88;
    K.setup(); v.layerVisible.tissue = false; // no loose fat over the digastric
    const right = (id) => K.meshes(id, -1, MID), F = K.frame([0, 0, 0], [0, -1, 0], [-1, 0, 0]); // along the incision: down the neck; across it: forwards
    const at = (h, y, z) => new T.Vector3(-h, y, z);
    for (const id of ["auricle", "platysma", "parotid_nodes", "facial_trunk", "temporal_branch", "zygomatic_branch", "buccal_branch", "mmn", "cervical_branch", "great_auricular", "occipital_artery"]) v.hidden.add(id); v.refresh();
    right("parotid").slice(1).forEach((m) => { m.userData.off = true; m.visible = false; }); // the accessory gland
    const gland = right("parotid")[0];
    right("ejv").slice(1).forEach((m) => { m.userData.off = true; m.visible = false; }); // the vein behind the ear
    right("facial_vein").slice(1).forEach((m) => { m.userData.off = true; m.visible = false; }); for (const id of ["sta", "retromandibular"]) for (const m of right(id)) K.cuttable(m).plane(...(id === "sta" ? [[0, 1, -1], 4.9] : [[0, 1, 0], 3.5])); // no vessels standing out of the scalp

    // ---- the plane of the nerve: just outside masseter, sinking to the trunk behind the jaw ----
    const deepH = K.heights(F, ["masseter", "mandible", "zygomatic", "temporal", "facial_muscles", "temporalis"].flatMap(right), { size: 6.5, step: 0.25, blur: 8 });
    const plane = (y, z) => { const w = ease((-0.35 - z) / 0.9), low = 0.34 + 0.28 * (y - 0.7); return mix(deepH(-y, z) + 0.1, low, w); };
    // ---- the gland in two layers, above and below that plane ----
    const LUMP = [-0.75, 0.15]; // where the tumour is, y and z
    const grow = (p, G) => { const f = clamp((-p.x - plane(p.y, p.z)) / 0.5), back = ease((-0.6 - p.z) / 1) * ease((p.y + 1.9) / 1) * ease((2.3 - p.y) / 1); p.z -= 0.6 * back; const r = Math.hypot(p.y - LUMP[0], p.z - LUMP[1]); p.x -= f * (0.28 + 0.85 * Math.exp(-((r / 0.68) ** 2.6))); return p; };
    const layer = (up) => {
      const m = K.copy(gland), g = m.geometry, P = g.attributes.position, q = new T.Vector3(); m.updateWorldMatrix(true, false); const M = m.matrixWorld, I = M.clone().invert(), thin = new Uint8Array(P.count);
      for (let i = 0; i < P.count; i++) { q.fromBufferAttribute(P, i).applyMatrix4(M); grow(q); const s = plane(q.y, q.z); if (up ? -q.x < s + 0.02 : -q.x > s - 0.11) { thin[i] = 1; q.x = up ? -(s + 0.02) : -(s - 0.11); } q.applyMatrix4(I); P.setXYZ(i, q.x, q.y, q.z); }
      return [m, thin];
    };
    const [upper, flat1] = layer(true), [lower, flat2] = layer(false); gland.userData.off = true; gland.visible = false; lower.geometry.computeVertexNormals();
    for (const [mesh, flat] of [[upper, flat1], [lower, flat2]]) { // leave out the parts of a layer that have no thickness
      const g = mesh.geometry, ix = g.index.array, P = g.attributes.position, cell = new Map(), q = new T.Vector3(), M = mesh.matrixWorld;
      const yz = (i) => { q.fromBufferAttribute(P, i).applyMatrix4(M); return Math.round(q.y / 0.2) + "," + Math.round(q.z / 0.2); };
      for (let i = 0; i < P.count; i++) if (!flat[i]) cell.set(yz(i), 1);
      const keep = []; for (let i = 0; i < ix.length; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]]; if (t.some((k) => !flat[k]) || t.every((k) => cell.has(yz(k)))) keep.push(...t); } g.setIndex(keep);
    }
    // peel(p): the layer turned up like a page, from the back to the line z = zf; out lifts it away
    const RR = 1.45, peel = (p, zf, out) => {
      const s = plane(p.y, Math.max(p.z, -2.2)), h = Math.max(0, -p.x - s), d = zf + 0.12 * p.y - p.z;
      if (d > 0) { const a = Math.min(d / RR, 1.75), over = d - a * RR, r = Math.max(0.2, RR - h), base = plane(p.y, p.z + d) + RR; p.z = p.z + d - r * Math.sin(a) - over * Math.cos(a); p.x = -(base - r * Math.cos(a) + over * Math.sin(a)); }
      if (out) { p.x -= 9 * out; p.y -= 3 * out * out; p.z += 2.4 * out; }
    };
    const lift = deform(upper, (p, one, zf, out) => peel(p, zf, out));

    // ---- skin, and the ear from the temporal bone model ----
    const H = K.heights(F, [upper, ...["masseter", "mandible", "zygomatic", "temporal", "scm", "platysma", "facial_muscles", "temporalis", "digastric_post", "smg"].flatMap(right)], { size: 7.5, step: 0.25, blur: 12, grow: 2 });
    const skin = K.skin(F, H, { line: [[-3.5, -0.95], [-2.5, -0.82], [-1.5, -0.86], [-0.6, -1.0], [-0.1, -1.3], [0.45, -2.05], [1.0, -2.5], [1.8, -2.5], [2.6, -1.95], [3.3, -1.3], [3.9, -0.5]], ends: [-3.5, 3.9], open: [3.8, 1.65], reach: [6.2, 3], win: { a: -0.4, b: -0.3, ra: 5.9, rb: 5.2 }, square: 4.5, spread: 0.5, lift: 0.36, stitches: 17 });
    K.bed(F, (a, b) => -1.5 + 0.08 * Math.sin(a * 2 + b), [-3.4, 5, -4.6, 3.2], 0x7e2a26);
    const D = ANATOMY.meshes["temporal-bone-ear"], bin = Uint8Array.from(atob(D.data), (c) => c.charCodeAt(0)).buffer, e = D.header.meshes[0], ear = new T.Mesh(new T.BufferGeometry(), K.mat({ color: 0xd99c7c, roughness: 0.62, sheen: 0.3, clearcoat: 0.06, clearcoatRoughness: 0.5 }));
    { const q = new Int16Array(bin, e.positions, e.vertexCount * 3), p = new Float32Array(q.length), off = [-0.118, 2.566, -2.737]; for (let i = 0; i < q.length; i++) { const k = i % 3; p[i] = D.header.min[k] + (q[i] + 32768) / 65535 * (D.header.max[k] - D.header.min[k]) + off[k]; } ear.geometry.setAttribute("position", new T.BufferAttribute(p, 3)); ear.geometry.setIndex(new T.BufferAttribute(new Uint16Array(bin, e.indices, e.indexCount), 1)); ear.geometry.computeVertexNormals(); ear.castShadow = ear.receiveShadow = true; K.group.add(ear); }
    const plug = new T.Mesh(new T.SphereGeometry(1, 32, 24), K.mat({ color: 0x7c4636, roughness: 0.7 })); plug.scale.set(0.14, 0.62, 0.62); plug.position.set(-1.62, 1.95, -2.15); K.group.add(plug);
    const earTo = (p, k) => { const w = k * (1 - ease((p.y + 0.1) / 2.6)); p.z -= 1.75 * w; p.y += 0.95 * w; p.x -= 0.55 * w; p.z -= 0.45 * k * ease((p.y - 0.5) / 1.5) * (1 - ease((p.y - 3) / 2)); }, earParts = [ear, plug].map((m) => deform(m, earTo)), earMove = (k) => earParts.forEach((f) => f(k)); // the lobule drawn up and back

    // ---- sternomastoid held back, off the digastric ----
    const scm = right("scm").map((m) => deform(m, (p, k) => { const w = Math.exp(-(((p.y + 1.9) / 2.3) ** 4)) * k * ease((p.z + 5.5) / 3); p.z -= 0.95 * w; p.x -= 0.1 * w; }));

    // ---- the facial nerve, great auricular nerve ----
    const NERVE = 0xf3e3ae, on = (l, up = 0.03) => l.map(([y, z]) => at(plane(y, z) + up, y, z).toArray()), nerve = (pts, r0, r1) => K.strand(pts, r0, r1, NERVE, { roughness: 0.42 });
    const pes = [0.75, -1.6], A = [1.35, -0.72], L = [-0.1, -0.9], N = {
      trunk: [nerve([[0.3, 1.75, -3.0], [0.12, 1.1, -2.85], [-0.06, 0.82, -2.5], [-0.24, 0.74, -2.05], ...on([pes])], 0.15, 0.135)],
      up: [nerve(on([pes, [1.05, -1.2], A]), 0.115, 0.1)], down: [nerve(on([pes, [0.35, -1.3], L]), 0.115, 0.1)],
      temporal: [nerve(on([A, [2.0, -0.4], [2.9, 0.15], [3.9, 0.9], [5.0, 1.8]]), 0.08, 0.045), nerve(on([[2.0, -0.4], [2.65, 0.5], [3.5, 1.6], [4.5, 2.8]]), 0.065, 0.04)],
      zygomatic: [nerve(on([A, [1.72, 0.1], [2.25, 1.2], [2.8, 2.5], [3.2, 3.7]]), 0.08, 0.045), nerve(on([[1.72, 0.1], [1.72, 1.0], [1.8, 2.2], [1.95, 3.3], [2.0, 4.2]]), 0.065, 0.04)],
      buccal: [nerve(on([A, [1.05, 0.15], [0.9, 1.3], [0.78, 2.5], [0.4, 3.6], [0.1, 4.5]]), 0.08, 0.045), nerve(on([L, [-0.12, 0.1], [-0.25, 1.2], [-0.5, 2.4], [-0.95, 3.5], [-1.3, 4.3]]), 0.075, 0.045)],
      mmn: [nerve(on([L, [-0.85, -0.55], [-2.0, -0.1], [-3.0, 0.6], [-3.45, 1.7], [-3.3, 2.8], [-2.95, 3.9]]), 0.08, 0.045)],
      cervical: [nerve(on([[-0.85, -0.55], [-2.0, -0.75], [-3.2, -0.6], [-3.6, -0.5]]), 0.065, 0.04)] };
    // the vein just deep to the nerve, in the bed of the gland; it joins the external jugular
    right("retromandibular").slice(0, 3).forEach((m) => { m.userData.off = true; m.visible = false; });
    const vein = K.strand([[-0.25, 1.35, -1.28], ...on([[0.8, -1.2], [0.1, -1.2], [-0.6, -1.28], [-1.15, -1.55]], -0.13), [-0.05, -1.7, -2.08]], 0.13, 0.15, 0x3a4280);
    const ga = [K.strand([[0.35, -5.2, -2.95], [-0.1, -3.9, -2.95], [-0.42, -2.8, -2.98], [-0.7, -1.7, -3.05], [-0.8, -0.9, -3.2], [-0.78, -0.2, -3.4]], 0.13, 0.08, NERVE), K.strand([[-0.62, -2.1, -3.02], [-0.6, -1.5, -2.5], [-0.62, -0.95, -1.95], [-0.7, -0.45, -1.4]], 0.08, 0.06, NERVE)]; // the front branch goes to the gland
    for (const [p, r] of [[N.trunk[0].step(1, 0), 0.135], [N.up[0].step(1, 0), 0.105], [N.down[0].step(1, 0), 0.105]]) { const m = new T.Mesh(new T.SphereGeometry(r, 20, 16), N.trunk[0].mesh.material); m.position.copy(p); m.castShadow = true; K.group.add(m); }
    const gaCut = K.cuttable(ga[1].mesh);
    // the ear canal's cartilage, with the tragal pointer at its lower edge
    const canal = new T.Mesh(new T.SphereGeometry(1, 40, 28), K.mat({ color: 0xd9d2bf, roughness: 0.45, clearcoat: 0.2 })); canal.scale.set(0.75, 0.5, 0.48); canal.position.set(-0.95, 2.05, -2.0); canal.castShadow = canal.receiveShadow = true; K.group.add(canal);
    const pointer = new T.Mesh(new T.SphereGeometry(0.34, 32, 24), K.mat({ color: 0xd9d2bf, roughness: 0.45, clearcoat: 0.2 })); { const g = pointer.geometry.attributes.position; for (let i = 0; i < g.count; i++) { const y = g.getY(i), f = y < 0 ? 1 + 0.9 * y / 0.34 * 0.55 : 1; g.setXYZ(i, g.getX(i) * f, y < 0 ? y * 2 : y, g.getZ(i) * f); } pointer.geometry.computeVertexNormals(); } pointer.scale.set(0.8, 1, 0.95); pointer.position.set(-1.0, 1.72, -1.92); pointer.castShadow = pointer.receiveShadow = true; K.group.add(pointer);
    // soft tissue over the trunk, spread apart bit by bit
    const veil = K.bed(F, (a, b) => { const y = -a, c = Math.hypot((y - 0.4) / 1.6, (b + 2.0) / 1.0); return 0.62 + 0.18 * (y - 0.6) - 1.3 * ease((c - 0.5) / 0.65) - 6 * Math.max(0, c - 0.95) + 0.012 * Math.sin(y * 4.3 + 2.2 * Math.sin(b * 3.1)) + 0.01 * Math.sin(b * 8.7 + 2.6 * Math.sin(y * 2.7 + 1)) + 0.006 * Math.sin(y * 17 + 3 * Math.sin(b * 6)); }, [-2.1, 2.3, -3.3, -0.7], 0xc78f62, { rough: 0.55, wet: 0.35 }), veilCut = K.cuttable(veil);
    const HOLES = [[0.95, -2.35, 0.62], [0.65, -1.95, 0.72], [0.2, -2.1, 0.75], [1.2, -1.85, 0.66], [-0.3, -1.85, 0.8], [0.6, -1.45, 0.75], [-0.6, -1.4, 0.8], [1.5, -1.5, 0.8], [0.2, -2.7, 0.7], [1.5, -2.6, 0.8]];

    // ---- the parotid duct, tied in front of the gland; a drain ----
    const duct = K.cuttable(right("parotid_duct")[0]), ductAt = [-0.98, 0.35, 2.12], ductClips = clips([[[-1.08, 0.38, 1.9], [0.25, -0.1, 1]], [[-0.8, 0.27, 2.45], [0.35, -0.2, 1]]], 0.85);
    const drain = K.tube([[-0.75, 0.6, -0.9], [-0.7, -0.6, -0.9], [-0.35, -1.9, -1.4], [-0.35, -3.2, -2.6], [-0.85, -4.1, -3.4], [-1.6, -4.7, -3.9]], 0.13, 0.13, 0xe9ecef, { roughness: 0.25, transparent: true, opacity: 0.9 }); drain.visible = false;

    // ---- instruments ----
    const knife = K.scalpel(0.8), scis = K.jaws("scissors", 0.62), hae = K.jaws("clamp", 0.6), forc = K.jaws("forceps", 0.65), retA = K.retractor(0.42, 0.8), retP = K.retractor(0.42, 0.8);
    const probe = (() => { const g = new T.Group(), n = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 2.4, 12), K.steel), h = new T.Mesh(new T.CylinderGeometry(0.17, 0.12, 7, 20), K.mat({ color: 0x2f6fb0, roughness: 0.4 })); n.position.y = 1.2; h.position.y = 5.8; g.add(n, h); g.scale.setScalar(0.75); return K.top(g); })();
    const n = (id) => (x) => tl[id][0] + x, I = n("incise"), P = n("flap"), Q = n("tail"), G = n("pointer"), U = n("trunk"), E = n("peel"), X = n("vein"), B = n("branch"), C = n("close"), R = n("risk");
    const PEEL = [[Q(10), Q(15.5), -1.7], [G(1), G(8), -1.35], [U(3), U(9), -1.1], [E(1), E(4.4), -0.55], [E(5), E(12.8), 0.75], [X(1), X(6.5), 1.0], [B(1), B(6.6), 1.9]]; // how far forwards the gland is turned up
    const lin = (t, a, b) => clamp((t - a) / (b - a)), bite = (t, f = 1) => 0.5 + 0.5 * Math.cos(t * 6.283 * f);
    const GLOW = { retromandibular: 0x3050ff, parotid_duct: 0x60a0ff, digastric_post: 0xff5030 }, glowOf = (t, id) => tl.glow.filter((x) => x[0] === id).reduce((m, x) => Math.max(m, ease((t - x[1]) / 0.5) * ease((x[2] - t) / 0.5)), 0);
    const pathAt = (list, k) => { const c = Math.min(list.length - 1e-6, k * list.length), i = c | 0; return list[i][0].step(c - i, 0); };

    function frame(t) {
      const cut = lin(t, I(1.3), I(6.6)), over = ramp(t, R(-0.6), R(0.6)), closing = ramp(t, C(10), C(14)), open = ramp(t, P(0.6), P(8.5)) * (1 - closing);
      skin.set(cut, Math.max(open, over), over > 0 ? 0 : lin(t, C(14), C(17.6)));
      const k = skin.point(cut); hold(knife, [k.x + 0.08, k.y, k.z], [-0.8, 0.4, 0.45], during(t, I(0.4), I(7.0), 0.6));
      const back = Math.max(ramp(t, P(2), P(8)) * (1 - ramp(t, C(9.5), C(12.5))), over); earMove(back);
      const held = Math.max(ramp(t, Q(9.8), Q(14)) * (1 - ramp(t, C(8.5), C(11))), over); scm.forEach((f) => f(held));
      // scissors: under the flap, then along the tail, then down the canal cartilage
      let sT = [-1.9, 0, 0], sD = [-0.85, 0.1, -0.5], sS = 0;
      const u1 = during(t, P(1.2), P(14.6), 0.7); if (u1 > 0) { const z = mix(-0.7, 2.3, lin(t, P(1.6), P(8.5))), y = 0.4 + 1.5 * Math.sin((t - P(0)) * 0.55); sT = at(H(-y, z) + 0.12, y, z).toArray(); sS = u1; }
      const u2 = during(t, Q(9.8), Q(16.2), 0.6); if (u2 > 0) { const q = lin(t, Q(10.2), Q(15.6)), y = mix(-2.2, 0.3, q), z = mix(-1.0, -2.0, q); sT = at(0.35 + 0.35 * q, y, z).toArray(); sD = [-0.9, -0.2, -0.15]; sS = u2; }
      const u3 = during(t, G(0.6), G(8.2), 0.6); if (u3 > 0) { const q = lin(t, G(1), G(7.6)); sT = [mix(-1.5, -0.75, q), mix(2.2, 1.0, q), -1.45]; sD = [-0.95, -0.1, 0.25]; sS = u3; }
      const front = PEEL.reduce((z, [a, b, z1]) => mix(z, z1, ramp(t, a, b)), -2.6), out = ramp(t, B(13.6), B(16)); lift(1, front, out); upper.userData.off = out > 0.97; upper.visible = out <= 0.97;
      gaCut.ball(0, [-0.6, -1.35, -2.35], 0.16 * ramp(t, Q(7.8), Q(8.2))); ga[1].mesh.visible = t < G(1);
      if (ga[1].mesh.visible) { const d = ramp(t, Q(8.2), Q(10.5)); ga[1].bend((p, u) => { if (u > 0.4) { p.z += 0.5 * d * (u - 0.4); p.x -= 0.3 * d * (u - 0.4); } }); }
      const u4 = during(t, Q(6.9), Q(8.8), 0.5); if (u4 > 0) { sT = [-0.62, -1.35, -2.35]; sD = [-0.9, 0.1, 0.35]; sS = u4; }
      // spreading over the trunk
      HOLES.forEach(([y, z, r], i) => { const a = i < 6 ? U(0.6 + i * 1.05) : U(6.4 + (i - 6) * 0.5), g = ramp(t, a, a + 1.1); veilCut.ball(i, at(0.62 + 0.18 * (y - 0.6), y, z).toArray(), r * g); }); veil.visible = t < U(9.5) || (t > C(9) && over === 0 && false);
      const hk = lin(t, U(0.6), U(7.4)), hi = Math.min(5, Math.floor(hk * 6)), hp = HOLES[hi], hs = during(t, U(0.1), U(7.6), 0.6);
      let hT = at(0.45, mix(hp[0], 0.7, 0.35), hp[1]).toArray(), hD = [-0.95, 0.15, 0.2], hS = hs, hO = 0.9 * (0.5 - 0.5 * Math.cos(hk * 6 * 6.283));
      // over the nerve: the haemostat tunnels along each division, scissors follow
      const RUN = [[E(1.0), E(4.6), [N.trunk[0], ...N.up]], [E(5.2), E(9.0), [N.up[0], N.zygomatic[0]]], [E(9.4), E(13.0), [N.down[0], N.buccal[1]]], [X(0.8), X(6.8), [N.down[0], N.mmn[0]]], [B(1.0), B(4.4), [N.temporal[0]]], [B(4.6), B(7.0), [N.buccal[0]]]];
      for (const [a, b, s] of RUN) { const w = during(t, a - 0.4, b + 0.4, 0.5); if (w <= 0) continue; const q = lin(t, a, b), list = s.map((x) => [x]), lim = a >= E(5) ? 0.72 : 1, p = pathAt(list, q * lim), p2 = pathAt(list, Math.max(0, q * lim - 0.14)); hT = [p.x - 0.16, p.y, p.z]; hD = [-0.75, 0.05, -0.62]; hS = w; hO = 0.55 * bite(t, 0.8); sT = [p2.x - 0.3, p2.y - 0.12, p2.z]; sD = [-0.85, -0.45, -0.3]; sS = w; break; }
      const u5 = during(t, B(8.1), B(9.2), 0.4); if (u5 > 0) { sT = ductAt; sD = [-0.9, -0.3, 0.3]; sS = u5; }
      scis.open(0.55 * bite(t, 1)); hold(scis, sT, sD, sS, 0.4); hae.open(hO); hold(hae, hT, hD, hS, Math.PI / 2);
      // nerve stimulator
      const s1 = during(t, U(21.2), U(25.4), 0.6), s2 = during(t, C(0.4), C(4.2), 0.6), s3 = Math.max(s1, s2), sp = N.trunk[0].step(0.72, 0); hold(probe, [sp.x - 0.1, sp.y, sp.z], [-0.85, -0.35, -0.3], s3);
      const pulse = s3 * (0.55 + 0.45 * Math.sin(t * 7)), run = (d) => { const c = s2 > 0 ? ((t - C(1)) * 3.2) % 7 : -9; return s2 * Math.exp(-((d - c) ** 2) * 0.8); };
      // ligated duct, drain
      ductClips.set(ramp(t, B(6.9), B(7.4))); duct.ball(0, ductAt, 0.16 * ramp(t, B(8.4), B(8.8))); drain.visible = t > C(4.4) && over === 0; if (drain.visible) drain.material.opacity = 0.9 * ramp(t, C(4.4), C(5.4));
      // forceps on the edge of the gland; blades on the flaps
      const grip = new T.Vector3(-(plane(0.1, -1.6) + 0.45), 0.1, -1.7); peel(grip, front, 0); hold(forc, grip, [-0.62, -0.22, 0.75], during(t, G(0.4), B(13.2), 0.7)); forc.open(0.12);
      const hr = during(t, P(9), C(9.4), 0.9); hold(retA, [-1.35, 0.6, 3.05], [-0.5, 0.1, 0.85], hr, -Math.PI / 2); hold(retP, [-0.75, -1.9, -3.35], [-0.55, -0.15, -0.85], during(t, Q(1.0), C(9.4), 0.9), Math.PI / 2);
      K.light(t, tl.glow, GLOW);
      for (const [id, list] of Object.entries(N)) { const g = Math.max(glowOf(t, "n_" + id), glowOf(t, "n_all")), d = { trunk: 0, up: 1.2, down: 1.2 }[id] ?? 2.6; for (const s of list) s.mesh.material.emissive.setHex(0xffb020).multiplyScalar(0.3 * g + 0.35 * run(d) + (id === "trunk" ? 0.3 * pulse : 0)); }
      vein.mesh.material.emissive.setHex(0x3050ff).multiplyScalar(0.4 * glowOf(t, "retromandibular"));
      ga.forEach((s) => s.mesh.material.emissive.setHex(0xffb020).multiplyScalar(0.3 * glowOf(t, "n_ga")));
      canal.visible = pointer.visible = t > P(1) || over > 0; pointer.material.emissive.setHex(0x40a0ff).multiplyScalar(0.25 * glowOf(t, "pointer"));
    }
    const s = (id, i, u) => N[id][i].step(u, 0).toArray(), top = (y, z, h = 0.1) => at(H(-y, z) + h, y, z).toArray();
    window.PAROTID_PTS = { f_ear: [-3.4, 1.6, -2.6], f_neck: top(-3.0, -1.4, 0.4), f_gland: top(1.2, 0.3), f_lump: top(...LUMP, 0.1), f_front: s("buccal", 0, 0.5), f_ga: ga[0].step(0.45, 0).toArray(), f_ejv: K.where(right("ejv"), (p) => Math.abs(p.y + 2.9) < 0.3 && p.z > -3), f_scm: [-0.45, -1.6, -3.7], f_pointer: [-1.05, 1.15, -1.92], f_dig: K.where(right("digastric_post"), (p) => p.x > 0 && Math.abs(p.y + 1.9) < 0.2 && p.x < 1.5), f_mast: [-1.2, 1.0, -3.5], f_trunk: s("trunk", 0, 0.7), f_pes: s("trunk", 0, 1), f_up: s("up", 0, 0.7), f_down: s("down", 0, 0.7), f_tem: s("temporal", 0, 0.45), f_zyg: s("zygomatic", 0, 0.55), f_buc: s("buccal", 0, 0.45), f_mmn: s("mmn", 0, 0.35), f_mmn2: s("mmn", 0, 0.5), f_rmv: vein.step(0.62, 0).toArray(), f_tem1: s("temporal", 0, 0.3), f_zyg1: s("zygomatic", 0, 0.14), f_buc1: s("buccal", 0, 0.12), f_duct: ductAt, f_drain: [-0.35, -3.2, -2.6] };
    return { frame };
  };
  window.FILM_SCENE = { build, points: () => window.PAROTID_PTS };
})();
