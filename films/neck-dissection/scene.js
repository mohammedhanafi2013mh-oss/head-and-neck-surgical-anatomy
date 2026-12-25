// Modified radical neck dissection, levels I to V, as it happens on the app's lateral neck model
// (left side). The fat and nodes that are removed are not in the model: they are drawn as a
// fatty sheet lying on the deep structures, swept off them step by step as one specimen.
// Field: a backwards towards trapezius, b up towards the jaw, h out of the wound (centimetres).
(() => {
  const build = (tl) => {
    const K = FILM_KIT(), { T, v, V, clamp, mix, ease, ramp, during, deform, hold, clips } = K;
    K.setup(); v.layerVisible.tissue = false;
    const left = (id) => K.meshes(id, 1, -3.5), O = [0.3, 0, 0], F = K.frame(O, [0.36, 0, -0.93], [0.93, 0.06, 0.36]), W = (a, b, h) => F.from(a, b, h), P3 = (l) => l.map((q) => W(...q).toArray());
    const dir = (a, b, h) => W(a, b, h).sub(V(O)).toArray(), put = (p, q) => p.copy(W(...q));
    for (const id of ["platysma", "nodes_ia", "nodes_ib", "nodes_iia", "nodes_iii", "nodes_iv", "nodes_vi", "nodes_va", "nodes_vb", "phrenic", "accessory", "thoracic_duct", "great_auricular", "ajv", "hypoglossal"]) v.hidden.add(id); v.refresh();
    const drop = (m) => { m.userData.off = true; m.visible = false; }; K.meshes("mandible").sort((x, y) => y.geometry.attributes.position.count - x.geometry.attributes.position.count).slice(1).forEach(drop); // the teeth left("thyrocervical").filter((m) => /supra/i.test(m.name) || new T.Box3().setFromObject(m).max.x > 7).forEach(drop);

    // ---- heights: the deep structures, the floor of level I, the skin ----
    const hollow = (a, b) => 0.75 * ease((a - 0.4) / 1.6) * ease((b + 5.5) / 1.5); // the posterior triangle lies a little lower than its edges
    const deep0 = K.heights(F, ["ijv", "cca", "ica", "scalenus_anterior", "scalenes", "levator_scapulae", "splenius", "strap", "thyroid", "digastric", "stylohyoid", "larynx", "hyoid", "brachial_plexus", "thyrocervical"].flatMap((id) => id === "larynx" || id === "hyoid" || id === "thyroid" ? K.meshes(id) : left(id)), { size: 8, step: 0.25, blur: 8, grow: 1 }), deep = (a, b) => Math.min(deep0(a, b), H(a, b) - 0.16 - hollow(a, b));
    const H0 = K.heights(F, [...K.meshes("platysma"), ...K.meshes("mandible"), ...["scm", "parotid", "splenius", "levator_scapulae", "strap", "digastric"].flatMap(left)], { size: 12, step: 0.4, blur: 12, grow: 1, floor: -1.5 }), H = (a, b) => { const h = H0(a, b); return h < 2.2 ? h : 2.2 + 1.5 * (1 - Math.exp(-(h - 2.2) / 1.5)); };
    const skin = K.skin(F, H, { line: [[-6.2, -1.9], [-4.2, -2.5], [-1.6, -2.8], [0.8, -2.5], [2.4, -1.5], [3.4, 0.2], [4.0, 2.4], [4.4, 4.2]], ends: [-6.2, 4.4], open: [9.3, 2.6], reach: [13, 5], win: { a: -1.1, b: 1.5, ra: 6.7, rb: 7.1 }, square: 4.2, spread: 1.0, lift: 0.45, thick: 0.6, stitches: 20 });
    // The model is not dressed: whatever would stand out of the skin is pressed in under it, keeping its order.
    const roof = (a, b) => H(a, b) - 0.16 - 2.2 * ease((Math.max(Math.abs(a + 1.1) / 6.7, Math.abs(b - 1.5) / 7.1) - 0.9) / 0.2), FLOOR = ["scalenus_anterior", "scalenes", "levator_scapulae", "splenius", "brachial_plexus", "thyrocervical"], under = (a, b, h, low = 0) => { const c = roof(a, b) - low * hollow(a, b), x = (c - h) / 0.16; return x > 12 ? h : c - 0.16 * Math.log(1 + Math.exp(x)); };
    for (const id of v.structures.keys()) if (!v.hidden.has(id)) for (const m of K.meshes(id)) if (!m.userData.off) deform(m, (p) => { const [a, b, h] = F.to(p); put(p, [a, b, under(a, b, h, FLOOR.includes(id) ? 1 : 0)]); })(1);
    K.bed(F, (a, b) => Math.min(-1.7 + 0.1 * Math.sin(a * 2 + b), deep(a, b) - 0.5, H(a, b) - 1.3), [-9, 8, -8, 9.5], 0x7e2a26);
    K.bed(F, (a, b) => mix(H(a, b) - 0.85, Math.min(deep(a, b), H(a, b)) - 0.9, ease((a + 6.2) / 1.6)) + 0.016 * Math.sin(a * 11 + 2 * Math.sin(b * 0.6 + a)) + 0.012 * Math.sin(a * 25 + 1.5 * Math.sin(b)) + 0.012 * Math.sin(a * 4.7 + b), [-9, -4.3, -7.5, 2.4], 0xa8463c, { rough: 0.4, wet: 0.5, n: 150 });

    const grain = (a, b, f) => 0.016 * Math.sin(a * f + 2 * Math.sin(b * 0.7 + a)) + 0.012 * Math.sin(a * f * 2.3 + 1.5 * Math.sin(b * 0.9)) + 0.01 * Math.sin(a * f * 0.43 + b);
    K.bed(F, (a, b) => mix(-2.1, H(a, b) - 0.8, ease((a - 0.12 * b - 3.7) / 1.3)) + grain(a + 0.35 * b, b, 13), [3.4, 8.5, -7, 9.5], 0xa23c34, { rough: 0.4, wet: 0.5, n: 170 }); // front edge of trapezius
    // ---- the fatty sheet with the nodes ----
    const FAT = 0xdfbf86, lob = (a, b) => 0.085 * K.lobules(a, b, 0.42) + 0.035 * K.lobules(a + 3, b * 1.1, 0.19) + 0.07 * Math.sin(a * 1.7 + b * 0.9) * Math.sin(b * 1.3 - a * 0.6), rim = (a, b, [a0, a1, b0, b1, apex], w = 1.0) => { const j = 0.22 * Math.sin(b * 2.3) + 0.14 * Math.sin(b * 5.1 + 1), k = 0.22 * Math.sin(a * 2.1 + 2) + 0.14 * Math.sin(a * 4.7); if (apex) a1 = mix(a1, apex, clamp((b + 3.5) / 9)); a += j; b += k; return Math.min(ease((a - a0) / w), ease((a1 - a) / w), ease((b - b0) / w), ease((b1 - b) / w)); };
    const cloth = (box, t0, base = deep) => { const m = K.bed(F, (a, b) => { const e = rim(a, b, box); return Math.min(base(a, b) - 0.7 + e * (0.7 + t0), H(a, b) - 0.25) + e * lob(a, b); }, box, FAT, { rough: 0.45, wet: 0.45, n: 190 }); m.castShadow = true; return m; };
    const push = (x, f, w = 0.35) => 0.88 * w * Math.log(1 + Math.exp((f - x) / w)); // how far a point below f is swept towards f
    // s: back = everything behind this line is swept forwards to it; low = everything below is swept up; front = level I swept back; up = lifted out
    const sweep = (p, s, kind) => {
      const [a, b, h] = F.to(p), t = h - deep(a, b); let a1 = a, b1 = b, w = 0;
      if (kind !== "one") { const d = push(-a, -s.back); a1 -= d; w += d; } else { const d = push(a, s.front); a1 += d; b1 -= 0.25 * d; w += d; }
      { const d = push(b1, s.low); b1 += d; w += d; }
      let h1 = (w > 0.02 ? mix(h, deep(a1, b1) + t, ease(w / 0.6)) : h) + 0.4 * (w / 0.7) * Math.exp(1 - w / 0.7) * ease((t + 0.3) / 0.5) - 0.75 * ease((w - 0.9) / 1.2);
      if (s.out) { a1 -= 3 * s.out; b1 -= 2.5 * s.out * s.out; h1 += 9 * s.out; } return put(p, [a1, b1, h1]);
    };
    const sheets = [["mid", cloth([-3.9, 1.0, -5.7, 6.9], 0.34)], ["mid", cloth([0.2, 6.2, -5.7, 6.9, 2.6], 0.42)], ["one", cloth([-7.3, -2.3, 1.3, 5.2], 0.5)]].map(([kind, m]) => ({ kind, m, cut: K.cuttable(m), move: deform(m, (p, one, back, low, front, out) => sweep(p, { back, low, front, out }, kind)) }));
    const NODES = [[-1.0, 5.9], [-2.4, 4.6], [-1.6, 3.4], [-2.6, 2.2], [-1.2, 1.2], [-2.7, 0.1], [-1.8, -1.0], [-3.0, -2.0], [-2.0, -2.9], [-2.8, -4.0], [1.8, 2.6], [2.8, 0.6], [1.9, -1.2], [3.4, -1.6], [2.4, -3.1], [-6.2, 2.4, 1], [-5.4, 3.0, 1], [-4.2, 2.6, 1], [-3.6, 3.7, 1]].map(([a, b, one], i) => {
      const m = new T.Mesh(new T.SphereGeometry(0.18 + 0.045 * (i % 3), 22, 16), K.mat({ color: 0xc58a72, roughness: 0.4, clearcoat: 0.4 })); m.scale.set(0.8, 1.35, 0.8); m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), F.out); m.rotateZ(i); m.castShadow = m.receiveShadow = true; K.group.add(m); return { m, size: m.scale.clone(), p: W(a, b, deep(a, b) + (one ? 0.55 : 0.44)), kind: one ? "one" : "mid" }; });

    // ---- nerves and vessels drawn for the film ----
    const NERVE = 0xf3e3ae, BLUE = 0x3a4280, nerve = (pts, r0, r1, c = NERVE) => K.strand(P3(pts), r0, r1, c, { roughness: 0.42 }), on = (l, up) => l.map(([a, b]) => [a, b, deep(a, b) + up]);
    const acc = nerve([[-0.3, 9.2, 0], [-0.75, 8.1, 0.75], [-0.6, 7.1, 1.0], [0.0, 5.7, 1.0], [0.75, 4.0, 0.75], ...on([[1.4, 2.6], [2.2, 1.0], [3.1, -0.6], [4.1, -2.1], [5.2, -3.4]], 0.24)], 0.13, 0.1);
    const hyp = nerve([[-0.5, 8.4, -0.6], [-0.75, 6.6, 0.5], [-0.85, 5.6, 1.25], [-1.35, 4.75, 1.3], [-2.2, 4.35, 0.75], [-3.1, 4.3, 0.1], [-4.3, 4.35, -0.05], [-5.4, 4.7, 0.1]], 0.12, 0.09);
    const phr = nerve(on([[-0.7, 2.4], [-0.95, 1.0], [-1.15, -0.6], [-1.35, -2.4], [-1.5, -4.0], [-1.65, -5.4]], 0.2), 0.085, 0.08);
    const gan = nerve([[-0.4, 1.4, 0.5], [0.25, 2.0, 0.8], [0.45, 3.0, 1.45], [0.6, 4.2, 1.85], [0.6, 5.4, 2.1], [0.75, 7.0, 2.2], [0.9, 8.4, 2.4]].map(([a, b, h]) => [a, b, under(a, b, h)]), 0.1, 0.08);
    const supra = [[[0.2, 1.7], [1.0, 0.4], [1.1, -2.2], [0.8, -4.8]], [[0.2, 1.8], [1.6, 0.4], [2.2, -2.4], [2.4, -4.6]], [[0.25, 1.9], [2.2, 0.9], [3.6, -1.4], [4.4, -3.6]]].map((l) => nerve(on(l, 0.68), 0.06, 0.045));
    const supraCut = supra.map((s) => K.cuttable(s.mesh));
    const trib = K.strand(P3([[-1.75, 4.5, 0.25], [-2.3, 4.75, 0.55], [-2.9, 4.9, 0.7], [-3.6, 4.8, 0.7]]), 0.13, 0.12, BLUE), tribCut = K.cuttable(trib.mesh), tribClip = clips([[trib.step(0.2, 0).toArray(), dir(-1, 0.4, 0.4)], [trib.step(0.52, 0).toArray(), dir(-1, 0.2, 0.2)]], 0.9);
    const duct = nerve([[-2.35, -5.6, -1.3], [-2.1, -4.5, -0.7], [-1.8, -3.85, 0.35], [-2.0, -3.95, 0.85], [-2.5, -4.6, 0.75], [-2.9, -5.3, 0.45]], 0.1, 0.1, 0xece2c4), ductClip = clips([[duct.step(0.55, 0).toArray(), dir(-0.6, -0.7, 0.2)], [duct.step(0.66, 0).toArray(), dir(-0.6, -0.8, -0.1)]], 0.85);
    const lump = [[0, 0, 0, 0.5], [0.5, 0.25, -0.05, 0.42], [-0.4, 0.3, 0, 0.4], [0.2, -0.35, 0.05, 0.4]].map(([a, b, h, r], i) => { const g = new T.SphereGeometry(r, 40, 30), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const f = 1 + 0.16 * K.lobules(p.getX(k) + 5 + i, p.getY(k) + p.getZ(k) * 0.8, 0.22); p.setXYZ(k, p.getX(k) * f, p.getY(k) * f, p.getZ(k) * f); } g.computeVertexNormals(); const m = new T.Mesh(g, sheets[0].m.material); m.castShadow = m.receiveShadow = true; K.group.add(m); return { m, o: [a, b, h] }; });
    const fv = ["facial_artery", "facial_vein"].map((id) => left(id)[0]), fvCut = fv.map((m) => K.cuttable(m)), fvAt = fv.map((m) => K.where([m], (p) => { const [a, , h] = F.to(p); return Math.abs(a + 5.2) < 0.25 && h > 1; })), fvClip = clips(fvAt.flatMap((p) => { const q = F.to(V(p)); return [[W(q[0] - 0.24, q[1] + 0.1, q[2] + 0.15).toArray(), dir(-1, 0.3, 0.6)], [W(q[0] + 0.24, q[1], q[2] - 0.15).toArray(), dir(-1, 0, 0.6)]]; }), 0.9);

    // ---- muscles and vein moved ----
    const scmTo = (p, k, k2 = 0) => { let [a, b, h] = F.to(p); const w = Math.exp(-(((b - 2.2) / 6.2) ** 4)); a += (k > 0 ? 2.6 : 1.1) * k * w; { const w2 = k2 * Math.exp(-(((b + 3.4) / 4.6) ** 4)), e = 3.4 * w2, c = ax(b) + (a - F.to(p)[0]); a = c + (a - c) * (1 - 0.5 * w2); a += Math.max(0, e - (k > 0 ? 1.9 * k * w : 0)); h += 0.22 * e; } h += 0.35 * Math.abs(k) * w; return put(p, [a, b, h]); };
    const scm = [...left("scm"), ...left("ejv")].map((m) => deform(m, scmTo)), omo = left("omohyoid").map((m) => deform(m, (p, k) => { let [a, b, h] = F.to(p); b -= 0.8 * k * Math.exp(-(((a + 1) / 3) ** 4)); put(p, [a, b, h]); }));
    const dig = ["digastric", "stylohyoid"].flatMap(left).map((m) => deform(m, (p, k) => { let [a, b, h] = F.to(p); const w = Math.exp(-(((a + 1.4) / 1.8) ** 4)); put(p, [a, b + 0.95 * k * w, h + 0.15 * k * w]); }));
    const ijv = left("ijv").map((m) => deform(m, (p, k) => { let [a, b, h] = F.to(p); const w = Math.exp(-(((b - 1) / 3.6) ** 4)); put(p, [a - 0.75 * k * w, b, h + 0.1 * k * w]); }));
    // the fascia of sternomastoid, peeled from its front edge to its back
    const top = K.heights(F, [...left("scm"), ...left("ejv")], { size: 8, step: 0.25, blur: 6 }), ax = (b) => -1.0 + 0.27 * (b - 2.2) + (b < -2 ? 0.25 * (b + 2) : 0);
    const film = K.bed(F, (a, b) => 0, [-1.75, 1.75, -4.8, 7.4], 0xeed7c0, { rough: 0.3, wet: 0.7 }); { const p = film.geometry.attributes.position, q = new T.Vector3(); for (let i = 0; i < p.count; i++) { const [s, b] = F.to(q.fromBufferAttribute(p, i)); put(q, [ax(b) + s * 0.8, b, top(ax(b) + s * 0.8, b) + 0.07 - 0.5 * ease((Math.abs(s) - 1.35) / 0.4)]); p.setXYZ(i, q.x, q.y, q.z); } film.geometry.computeVertexNormals(); } film.material.transparent = true; film.material.opacity = 0.5; film.material.depthWrite = false; film.castShadow = false;
    const filmMove = deform(film, (p, one, k) => { let [a, b, h] = F.to(p); const f = ax(b) - 1.7 + 3.3 * k, d = push(a, f, 0.2); put(p, [a + d, b, d > 0.02 ? mix(h, top(a + d, b) + 0.12 + 0.1 * Math.sin(b * 5 + a * 6), ease(d / 0.4)) : h]); });

    // ---- instruments ----
    const knife = K.scalpel(1.1), scis = K.jaws("scissors", 0.95), hae = K.jaws("clamp", 0.95), hae2 = K.jaws("clamp", 0.95), forc = K.jaws("forceps", 1), retS = K.retractor(0.75, 1.3), retD = K.retractor(0.6, 0.8); for (const g of [retS, retD]) g.traverse((o) => { if (o.isMesh) { o.material.metalness = 0.25; o.material.color.setHex(0xaeb5bd); o.material.emissive.setHex(0x343a42); } });
    const drains = [[[-2.2, 2.6], [-2.4, 0], [-2.4, -2.6], [-3.4, -4.2]], [[1.8, 2.4], [1.4, 0], [0.9, -2.4], [0.4, -4.2]]].map((l, i) => { const m = K.tube([...P3(on(l, 0.45)), ...P3([[i ? 0.2 : -4.0, -5.2, 2.6], [i ? 0.1 : -4.6, -6.4, 3.9], [i ? 0.2 : -5.0, -8, 4.6]])], 0.15, 0.15, 0xe9ecef, { roughness: 0.25, transparent: true, opacity: 0.92 }); return m; });
    const n = (id) => (x) => tl[id][0] + x, I = n("incise"), P = n("flaps"), A = n("one"), S = n("scm"), N = n("acc"), Q = n("post"), G = n("sweep"), D = n("low"), U = n("up"), C = n("close"), R = n("risk");
    const lin = (t, a, b) => clamp((t - a) / (b - a)), bite = (t, f = 1) => 0.5 + 0.5 * Math.cos(t * 6.283 * f), step = (t, x0, L) => L.reduce((x, [a, b, y]) => mix(x, y, ramp(t, a, b)), x0);
    const glowOf = (t, id) => tl.glow.filter((x) => x[0] === id).reduce((m, x) => Math.max(m, ease((t - x[1]) / 0.5) * ease((x[2] - t) / 0.5)), 0), lit = (s, g, c = 0xffb020) => s.mesh.material.emissive.setHex(c).multiplyScalar(0.32 * g);
    const GLOW = { hypoglossal: 0xffb020, vagus: 0xffb020, mmn: 0xffb020, brachial_plexus: 0xffb020, sympathetic: 0xffb020, ejv: 0x3050ff, ijv: 0x2030a0, digastric: 0xff5030 };

    // the way through the fat along the accessory nerve: in the front sheet, then the back one
    const HF = [0.17, 0.22, 0.27, 0.32, 0.37, 0.42].map((u) => acc.step(u, 0)), HB = Array.from({ length: 15 }, (_, i) => 0.42 + 0.036 * i).map((u) => acc.step(u, 0));
    const HX = [0.3, 0.37, 0.44, 0.51, 0.58, 0.65].map((u) => hyp.step(u, 0)); const onFat = (p) => { const [a, b] = F.to(p); return W(a, b, deep(a, b) + 0.45).toArray(); };

    const TCA = left("thyrocervical").filter((m) => !m.userData.off);
    function frame(t) {
      const over = ramp(t, R(-0.6), R(0.6)), shut = ramp(t, C(5.6), C(7.6)), cut = lin(t, I(1.2), I(12)), open = ramp(t, P(0.6), P(9.6)) * (1 - shut);
      skin.set(cut, Math.max(open, over), over > 0 ? 0 : lin(t, C(7.4), C(9.4))); const k = skin.point(cut); hold(knife, k, dir(0.55, 0.5, 0.75), during(t, I(0.4), I(12.4), 0.6));
      // the specimen
      const s = { front: step(t, -8.5, [[A(4), A(10.4), -5.0], [A(13), A(20), -2.9]]), back: step(t, 7, [[Q(11.6), Q(20.6), 1.3], [G(0.5), G(4.2), -1.95], [U(0.6), U(8), -2.8]]), low: step(t, -8, [[D(3), D(5), -4.1], [U(0.6), U(8.2), 1.6]]), out: ramp(t, C(0.4), C(2.6)) }, gone = s.out > 0.97 || over > 0;
      for (const c of sheets) { c.m.visible = !gone && !(c === sheets[1] && s.back < -0.1); if (c.m.visible) c.move(1, c.kind === "one" ? 9 : s.back, s.low, s.front, s.out); }
      for (const c of NODES) { c.m.visible = !gone && t > P(0); if (c.m.visible) { sweep(c.m.position.copy(c.p), s, c.kind); const e = c.kind === "one" ? s.front - F.to(c.p)[0] : Math.max(F.to(c.p)[0] - s.back, s.low - F.to(c.p)[1]), z = 1 - ease((e - 0.1) / 0.9); c.m.visible = z > 0.05; c.m.scale.copy(c.size).multiplyScalar(Math.max(z, 0.01)); } }
      HX.forEach((p, i) => sheets[0].cut.ball(6 + i, onFat(p), 0.5 * ramp(t, N(15.6 + i * 0.3), N(16.4 + i * 0.3))));
      HF.forEach((p, i) => sheets[0].cut.ball(i, onFat(p), 0.62 * ramp(t, N(2.6 + i * 0.95), N(3.8 + i * 0.95)))); HB.forEach((p, i) => sheets[1].cut.ball(i, onFat(p), 0.46 * ramp(t, Q(0.8 + i * 0.55), Q(1.8 + i * 0.55))));
      // level IIb goes under the nerve
      const m2 = ramp(t, N(10.8), N(15.6)), lp = W(mix(0.75, -1.55, m2), mix(6.6, 4.6, m2), mix(0.75, 0.62, m2) - 0.85 * Math.sin(Math.PI * m2)); sweep(lp, { ...s, back: Math.min(s.back, 1.3) }, "mid"); lump.forEach((l) => { l.m.visible = !gone && t > S(0); l.m.position.copy(lp).add(W(...l.o).sub(V(O))); });
      // muscles, vein
      const s2 = Math.max(ramp(t, G(-0.3), G(2.2)) * (1 - ramp(t, C(4), C(6))), over), sk = Math.max(step(t, 0, [[S(12.2), S(16), 1], [Q(-0.4), Q(1.6), -0.5], [G(-0.3), G(2), 1], [C(4), C(6), 0]]), over); scm.forEach((f) => f(sk, s2)); omo.forEach((f) => f(Math.max(step(t, 0, [[D(-0.5), D(1.5), 1], [C(4), C(6), 0]]), over)));
      gan.bend((p) => scmTo(p, sk, s2)); lit(gan, glowOf(t, "gan"));
      const dk = Math.max(ramp(t, N(0.4), N(2.6)) * (1 - ramp(t, C(3), C(5))), over); dig.forEach((f) => f(dk)); const vk = Math.max(ramp(t, U(8.6), U(10.4)) * (1 - ramp(t, C(3), C(5))), over); ijv.forEach((f) => f(vk));
      const pk = lin(t, S(1.6), S(11.4)); film.visible = t > P(1) && t < S(12.6); if (film.visible) filmMove(1, pk); film.material.opacity = 0.5 * (1 - ramp(t, S(11.4), S(12.5)));
      // vessels tied and cut
      fvClip.set(ramp(t, A(13.4), A(13.9))); fvCut.forEach((c, i) => c.ball(0, fvAt[i], 0.2 * ramp(t, A(14.8), A(15.2))));
      tribClip.set(ramp(t, U(3.4), U(3.8))); tribCut.ball(0, trib.step(0.36, 0).toArray(), 0.17 * ramp(t, U(5.0), U(5.4))); trib.mesh.visible = t > S(0); if (t > U(5.4)) tribCut.ball(1, trib.step(0.8, 0).toArray(), 0.75 * ramp(t, C(0.2), C(0.6)));
      ductClip.set(ramp(t, D(14.6), D(15.0))); duct.mesh.visible = t > G(0); lit(duct, glowOf(t, "duct"));
      supra.forEach((x, i) => { supraCut[i].ball(0, x.step(0.24, 0).toArray(), 0.2 * ramp(t, Q(21.6 + i * 0.9), Q(21.9 + i * 0.9))); x.mesh.visible = t > P(2) && t < Q(25.4) && over === 0; });
      lit(acc, glowOf(t, "acc")); lit(phr, glowOf(t, "phr")); lit(hyp, glowOf(t, "hypoglossal"));
      // ---- instruments ----
      let sT = W(0, 0, 2), sD = dir(0.4, -0.5, 0.8), sS = 0, hT = W(0, 0, 2), hD = dir(-0.45, -0.6, 0.75), hS = 0;
      const useS = (a, b, p, d) => { const w = during(t, a, b, 0.5); if (w > 0) { sT = p.isVector3 ? p : W(...p); if (d) sD = d; sS = w; } }, useH = (a, b, p, d) => { const w = during(t, a, b, 0.5); if (w > 0) { hT = p.isVector3 ? p : W(...p); if (d) hD = d; hS = w; } };
      { const b = mix(-1.8, 4.6, lin(t, P(1.2), P(9))), a = -1.4 + 3 * Math.sin((t - P(0)) * 0.7); useS(P(0.8), P(9.8), [a, b, H(a, b) + 0.1], dir(0.2, -0.75, 0.65)); }
      { const a = Math.max(s.front - 0.1, -6.3 + 0.5 * Math.sin(t * 0.9)), b = 3.1 + 0.8 * Math.sin(t * 1.3); useS(A(3.2), A(11), [a, b, deep(a, b) + 0.5], dir(-0.35, -0.7, 0.65)); useS(A(15.6), A(20.4), [a, b, deep(a, b) + 0.5], dir(-0.35, -0.7, 0.65)); }
      const fa = V(fvAt[0]).lerp(V(fvAt[1]), 0.5); useH(A(12.6), A(14.2), fa, dir(-0.2, -0.6, 0.8)); useS(A(14.2), A(15.5), fa, dir(-0.2, -0.6, 0.8));
      { const b = 1.4 + 3.6 * Math.cos((t - S(0)) * 0.85), a = ax(b) - 1.5 + 3.2 * pk; useS(S(1.2), S(11.8), [a, b, top(a, b) + 0.15], dir(0.55, -0.35, 0.75)); }
      useH(N(2.4), N(9.4), acc.step(mix(0.17, 0.42, lin(t, N(2.8), N(8.8))), 0), dir(-0.5, -0.5, 0.75)); useS(N(10.4), N(15.8), lp.clone().add(W(0.3, 0.2, 0.3).sub(V(O))), dir(0.35, 0.45, 0.8));
      useH(Q(0.6), Q(9.6), acc.step(mix(0.44, 0.92, lin(t, Q(1), Q(9))), 0), dir(0.3, -0.6, 0.75));
      { const a = s.back + 0.5, b = -0.4 + 2.2 * Math.sin(t * 1.1); useS(Q(11.2), Q(20.8), [a, b, deep(a, b) + 0.3], dir(0.55, -0.35, 0.75)); const i = clamp(Math.floor((t - Q(21.5)) / 0.9), 0, 2); useS(Q(21.0), Q(24.4), supra[i].step(0.24, 0), dir(0.5, -0.4, 0.8)); }
      { const b = -3.9 + 0.2 * Math.sin(t); useH(D(0.6), D(4.6), [-2.4, b, 1.0], dir(-0.35, -0.75, 0.65)); useS(D(2.8), D(4.8), [-1.8, -4.4, 1.0], dir(0.45, -0.7, 0.65)); useH(D(13.4), D(15.6), duct.step(0.6, 0), dir(0.35, -0.6, 0.75)); }
      { const q = lin(t, U(0.8), U(7.8)), b = mix(-3.6, 3.6, q), a = mix(-2.8, -1.6, q); useS(U(5.9), U(8.4), [a + 0.2, b, 0.7], dir(0.6, -0.4, 0.75)); useS(U(0.6), U(2.8), [a + 0.2, b, 0.7], dir(0.6, -0.4, 0.75)); useH(U(2.8), U(4.2), trib.step(0.36, 0), dir(0.2, -0.65, 0.75)); useS(U(4.4), U(5.8), trib.step(0.36, 0), dir(0.35, -0.55, 0.75)); }
      hae.open(0.5 * bite(t, 0.8)); hold(hae, hT, hD, hS, 0.4); scis.open(0.55 * bite(t, 1)); hold(scis, sT, sD, sS, 0.4);
      hold(hae2, W(-3.0, -4.2, 0.9), dir(-0.55, -0.55, 0.65), during(t, D(1.6), D(5.4), 0.6), 0.4); hae2.open(0);
      const grip = sweep(W(-1.4, 0.6, deep(-1.4, 0.6) + 0.45), { ...s, out: 0 }, "mid"); hold(forc, grip, dir(-0.8, 0.15, 0.6), Math.max(during(t, G(0.2), G(5), 0.7), during(t, U(0.2), C(0.8), 0.7))); forc.open(0.2);
      const rs = Math.max(during(t, S(13.2), Q(-0.6), 0.8), during(t, G(1.2), C(4), 0.8)); hold(retS, W(-0.1 + 0.35, 1.2, 1.4), dir(0.85, 0.05, 0.55), rs, 0); hold(retD, W(-1.4, 6.9, 1.2), dir(-0.1, 0.8, 0.6), during(t, N(0.8), Q(-0.6), 0.8), -Math.PI / 2);
      drains.forEach((m, i) => { m.visible = t > C(3.4 + i * 0.5) && over === 0 && t < R(-0.05); m.material.opacity = 0.92 * ramp(t, C(3.4 + i * 0.5), C(4.2 + i * 0.5)); });
      K.light(t, tl.glow, GLOW, { onTop: ["sympathetic", "vagus"] }); if (t < Q(12) && over === 0) TCA.forEach((m) => { m.visible = false; });
    }
    const p = (x, u) => x.step(u, 0).toArray(), f = (a, b, h) => W(a, b, h).toArray(), df = (a, b, h = 0.45) => f(a, b, deep(a, b) + h), wh = (id, t0) => K.where(left(id), (q) => t0(...F.to(q))), moved = (q, k) => scmTo(V(q), k).toArray();
    window.NECK_PTS = { f_inc: skin.point(0.45).toArray(), f_ejv: wh("ejv", (a, b) => Math.abs(b - 1.6) < 0.3), f_gan: p(gan, 0.35), f_mmn: wh("mmn", (a, b) => Math.abs(b - 4.6) < 0.25), f_scm: f(-0.9, 1.6, 1.6), f_scmr: moved(f(-0.6, 0.4, 1.5), 1), f_l1: df(-4.6, 2.7, 0.6), f_smg: wh("smg", () => true), f_dig: wh("digastric", (a, b, h) => a > -2.2 && a < -1.2 && b < 6), f_hypo: p(hyp, 0.45), f_hypo1: p(hyp, 0.82), f_nodes: df(-1.9, 1.4, 0.6), f_low: df(-2.3, -2.2, 0.6), f_acc1: p(acc, 0.3), f_acc2: p(acc, 0.62), f_acc3: p(acc, 0.27), f_iib: f(0.75, 6.7, 1.3), f_erb: f(0.4, 2.0, 1.2), f_v: df(2.9, -1.0, 0.6), f_phr: p(phr, 0.5), f_phr2: p(phr, 0.4), f_bp: wh("brachial_plexus", (a, b) => Math.abs(a - 2.2) < 0.3 && Math.abs(b + 3.5) < 0.35), f_sa: f(-0.9, -1.9, 0.9), f_tca: wh("thyrocervical", (a, b, h) => Math.abs(a - 0.4) < 0.2 && Math.abs(b + 2.1) < 0.4 && h > 1.2), f_duct: p(duct, 0.5), f_ijv2: wh("ijv", (a, b) => Math.abs(b + 4) < 0.3), f_ijv: wh("ijv", (a, b) => Math.abs(b + 0.6) < 0.3), f_trib: p(trib, 0.2), f_vag: wh("vagus", (a, b) => Math.abs(b - 1.5) < 0.4), f_cca: wh("cca", (a, b) => Math.abs(b + 0.6) < 0.3), f_sym: wh("sympathetic", (a, b) => Math.abs(b - 0.4) < 0.4), f_drain: df(-2.4, -2.6, 0.5), f_lev: df(2.9, 1.2, 0) };
    return { frame };
  };
  window.FILM_SCENE = { build, points: () => window.NECK_PTS };
})();
