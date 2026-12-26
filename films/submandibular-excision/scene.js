// Submandibular gland excision as it happens, on the app's submandibular model (right side):
// low crease incision, platysma flap, the facial vein tied low and lifted with the fascia and
// the marginal mandibular nerve, the artery, mylohyoid held forwards, the lingual nerve let go
// from the gland, the hypoglossal nerve, the duct, and the gland out. The gland is drawn a
// little larger than the model's; nerves and vessels follow the model's courses, moved apart
// enough to be told from each other.
// Field: a forwards along the jaw, b up towards the cheek, h out of the wound (centimetres).
(() => {
  const build = (tl) => {
    const K = FILM_KIT(), { T, v, V, clamp, mix, ease, ramp, during, deform, hold, clips } = K, MID = 2.38;
    K.setup(); v.layerVisible.tissue = false;
    const right = (id) => K.meshes(id, -1, MID), F = K.frame([0, 0, 0], [4.5, -3.2, 7], [-0.64, -0.7, 0.32]);
    const W = (a, b, h) => F.from(a, b, h), P3 = (l) => l.map((q) => W(...q).toArray()), dir = (a, b, h) => W(a, b, h).toArray(); // the field's origin is the model's
    const put = (p, q) => p.copy(W(...q));
    for (const id of ["platysma", "nodes", "facial_vein", "facial_artery", "submental_artery", "lingual_nerve", "hypoglossal", "wharton", "nerve_mylohyoid", "mmn", "sublingual"]) v.hidden.add(id); v.refresh();

    // ---- the gland ----
    const own = right("smg")[0], gland = K.copy(own); own.userData.off = true; own.visible = false;
    { const g = gland.geometry, p = g.attributes.position, q = new T.Vector3(), M = gland.matrixWorld, I = M.clone().invert(); for (let i = 0; i < p.count; i++) { let [a, b, h] = F.to(q.fromBufferAttribute(p, i).applyMatrix4(M)); a = 0.15 + (a - 0.4) * 1.12; b = -0.9 + (b + 0.2) * 1.62; h = 0.24 + (h + 0.05) * 1.5; put(q, [a, b, h]).applyMatrix4(I); p.setXYZ(i, q.x, q.y, q.z); } g.computeVertexNormals(); gland.material.color.offsetHSL(-0.01, 0.06, 0.13); }
    const C0 = [0.3, -0.9, 0.4];
    // s = { p1: drawn down and back, p2: further back, out: lifted away }
    const go = (p, s) => {
      let [a, b, h] = F.to(p); const r = 0.55 * s.p1 + 0.15 * s.p2, y = b - C0[1], z = h - C0[2]; b = C0[1] + y * Math.cos(r) + z * Math.sin(r) * -1; h = C0[2] + z * Math.cos(r) + y * Math.sin(r);
      a += -0.95 * s.p1 - 1.1 * s.p2 - 1.5 * s.out; b += -1.2 * s.p1 - 0.25 * s.p2 - 4 * s.out * s.out; h += 0.3 * s.p1 + 0.45 * s.p2 + 9 * s.out; return put(p, [a, b, h]);
    };
    const moveGland = deform(gland, (p, one, p1, p2, out) => go(p, { p1, p2, out }));

    // ---- skin; the fascia over the gland ----
    const jaw = K.heights(F, ["mandible", "masseter"].flatMap(right).concat(K.meshes("mandible").slice(0, 1)), { size: 5.5, step: 0.25, blur: 5 });
    const cover = K.heights(F, [gland, ...K.meshes("mandible"), ...["masseter", "digastric_ant", "digastric_post", "mylohyoid", "scm"].flatMap(right)], { size: 6, step: 0.2, blur: 10, grow: 2 });
    const H = K.heights(F, [gland, ...K.meshes("platysma"), ...K.meshes("mandible"), ...K.meshes("hyoid"), ...["masseter", "scm", "digastric_ant", "digastric_post"].flatMap(right)], { size: 7, step: 0.25, blur: 14, grow: 2 });
    const skin = K.skin(F, H, { line: [[-2.7, -2.15], [-1.6, -2.45], [-0.4, -2.62], [0.8, -2.65], [1.9, -2.5], [2.9, -2.2]], ends: [-2.7, 2.9], open: [3.55, 0.75], reach: [6, 3], win: { a: 0.2, b: -0.5, ra: 4.9, rb: 4.1 }, square: 4.2, spread: 0.5, lift: 0.32, stitches: 12 });
    K.bed(F, (a, b) => -0.95 - 0.35 * Math.max(0, -a - 0.4) - 0.7 * ease((-1.9 - b) / 0.6) + 0.05 * Math.sin(a * 3 + b * 2), [-5, 4.6, -5, 2], 0x8a332c);
    const top = (l, up = 0.1) => l.map(([a, b]) => [a, b, Math.max(cover(a, b), b > 0.3 ? jaw(a, b) : -9) + up]);
    const FT = 0.75, gather = (b, k) => b + 0.86 * k * 0.3 * Math.log(1 + Math.exp((FT - b) / 0.3)); // the fascia, drawn up under the skin flap
    const sheet = K.bed(F, (a, b) => cover(a, b) + 0.06 + 0.02 * Math.sin(a * 5 + b * 3), [-4.2, 3.6, -2.2, 1.6], 0xe8c9ae, { rough: 0.35, wet: 0.6 }); sheet.material.transparent = true; sheet.material.opacity = 0.42; sheet.material.depthWrite = false; sheet.castShadow = false;
    const lift = (p, k, up = 0, wrinkle = 0) => { let [a, b, h] = F.to(p); const b1 = gather(b, k), w = k * ease((b1 - b) / 1.2); return put(p, [a, b1 + wrinkle * 0.03 * k * Math.sin(a * 9 + b * 6), mix(h, Math.max(cover(a, b1), jaw(a, b1)) + 0.12 + up + wrinkle * 0.05 * Math.sin(b * 14 + a * 3), Math.min(1, w * 1.5))]); };
    const sheetMove = deform(sheet, (p, one, k) => lift(p, k, 0, 1));

    // ---- nerves and vessels ----
    const NERVE = 0xf3e3ae, RED = 0xa3241c, BLUE = 0x3a4280, nerve = (pts, r0, r1) => K.strand(P3(pts), r0, r1, NERVE, { roughness: 0.42 });
    const mmn = nerve(top([[-3.9, 1.5], [-2.9, 0.7], [-2.0, 0.18], [-1.0, -0.08], [0, -0.05], [1.0, 0.15], [2.0, 0.55], [2.9, 1.1]], 0.12), 0.075, 0.06);
    const vein = K.strand(P3([[-3.4, -1.5, -0.4], [-2.6, -1.75, 0.55], ...top([[-1.9, -1.5], [-1.2, -0.95], [-0.65, -0.3], [-0.3, 0.45], [-0.2, 1.1], [-0.1, 1.8]], 0.02)]), 0.14, 0.13, BLUE), vAt = vein.at(W(...top([[-1.75, -1.4]], 0.02)[0]));
    const art = K.strand(P3([[-3.2, -1.3, -0.9], [-2.5, -0.8, -0.45], [-1.8, -0.1, 0.15], [-1.1, 0.25, 0.8], ...top([[-0.62, 0.42], [-0.45, 0.95], [-0.4, 1.7]], 0.06)]), 0.125, 0.11, RED), aAt = 0.62, aLow = 0.2;
    const lingual = nerve([[-3.2, 1.4, -2.6], [-2.1, 0.75, -1.5], [-1.1, 0.42, -0.75], [-0.2, 0.18, -0.45], [0.4, 0.02, -0.36], [1.1, -0.1, -0.34], [1.8, -0.14, -0.38], [2.7, 0.1, -0.6]], 0.115, 0.085), LV = 0.3; // the V lies over a = LV
    const hypo = nerve([[-3.2, -0.9, -2.0], [-2.2, -1.25, -1.25], [-1.2, -1.22, -0.62], [-0.2, -1.2, -0.28], [0.8, -1.36, 0.0], [1.8, -1.12, 0.05], [2.7, -0.7, -0.1]], 0.12, 0.08);
    const vv = [0.17, -0.17].map((d, i) => K.strand(P3([[-2.6, -1.25, -1.5], [-1.2, -1.22, -0.64], [-0.2, -1.2, -0.3], [0.8, -1.36, -0.02], [1.9, -1.08, 0.02]].map(([a, b, h]) => [a, b + d + 0.03 * Math.sin(a * 4 + i), h - 0.05])), 0.05, 0.035, BLUE));
    const duct = K.strand(P3([[0.35, -0.7, 0.05], [0.8, -0.64, 0.1], [1.4, -0.6, 0.06], [2.1, -0.44, -0.04], [2.9, -0.1, -0.25]]), 0.115, 0.09, 0xd9c7a6), dAt = 0.62;
    const nmh = nerve([[-2.4, 0.8, -1.4], [-1.2, 0.4, -0.25], [-0.2, 0.05, 0.22], [0.8, -0.3, 0.62], [1.7, -0.7, 0.85]], 0.05, 0.035);
    const ganglion = new T.Mesh(new T.SphereGeometry(0.17, 24, 18), K.mat({ color: 0xead6a0, roughness: 0.45, clearcoat: 0.3 })); ganglion.scale.set(1.3, 0.9, 0.9); ganglion.castShadow = true; K.group.add(ganglion);
    const twig = [-0.22, 0.02, 0.24].map((d) => nerve([[LV + d * 0.6, -0.1, -0.35], [LV + d, -0.35, -0.2], [LV + d * 1.4, -0.6, 0]], 0.045, 0.04));
    const cuts = { vein: K.cuttable(vein.mesh), art: K.cuttable(art.mesh), duct: K.cuttable(duct.mesh), nmh: K.cuttable(nmh.mesh) }; twig.forEach((s, i) => { cuts["t" + i] = K.cuttable(s.mesh); });
    const pair = (s, u, d = 0.21, size = 0.85) => { const c = clips([[s.step(u, -d).toArray(), [1, 0, 0]], [s.step(u, d).toArray(), [1, 0, 0]]], size), Z = new T.Vector3(0, 0, 1); return (on, fn) => { c.set(on); c.list.forEach((g, i) => { const e = i ? d : -d, a = s.step(u, e - 0.05), b = s.step(u, e + 0.05), w = (e + 0) / s.len; fn(a, u + w); fn(b, u + w); g.position.copy(a).add(b).multiplyScalar(0.5); g.quaternion.setFromUnitVectors(Z, b.sub(a).normalize()); g.visible = on > 0.01 && F.to(g.position)[2] < 7; }); }; };
    const cv = pair(vein, vAt), ca = pair(art, aAt), ca2 = pair(art, aLow), cd = pair(duct, dAt);

    // ---- muscles held aside ----
    const scmA = right("scm").map((m) => deform(m, (p, k) => { let [a, b, h] = F.to(p); const w = Math.exp(-(((b + 1.2) / 2.6) ** 4)); a -= 0.95 * k * w; put(p, [a, b, h]); }));
    const mylo = right("mylohyoid").map((m) => deform(m, (p, k) => { let [a, b, h] = F.to(p); const w = 1 - ease((a + 0.2) / 3.4); a += 1.75 * k * w; h += 0.25 * k * w; put(p, [a, b, h]); }));
    const dig = right("digastric_ant").concat(right("digastric_post")).map((m) => deform(m, (p, k) => { let [a, b, h] = F.to(p); const w = ease((a + 1.8) / 1.4) * (1 - ease((a - 2.6) / 1.6)); b -= 0.62 * k * w; h -= 0.1 * k * w; put(p, [a, b, h]); }));

    // ---- instruments ----
    const knife = K.scalpel(0.8), scis = K.jaws("scissors", 0.6), hae = K.jaws("clamp", 0.6), forc = K.jaws("forceps", 0.65), retA = K.retractor(0.42, 0.9), retM = K.retractor(0.36, 0.5); for (const g of [retA, retM]) g.traverse((o) => { if (o.isMesh) o.material.metalness = 0.4; });
    const drain = K.tube(P3([[0.9, -0.2, 0], [0, -0.7, 0.1], [-1.2, -1.4, 0.9], [-2.0, -1.95, H(-2, -1.95) + 0.1], [-2.75, -2.3, H(-2.75, -2.3) + 0.5], [-3.5, -2.9, H(-3.5, -2.9) + 0.55], [-4.6, -3.6, H(-4.6, -3.6) + 0.6]]), 0.12, 0.12, 0xe9ecef, { roughness: 0.25, transparent: true, opacity: 0.9 });
    const n = (id) => (x) => tl[id][0] + x, I = n("incise"), Fp = n("flap"), S = n("fascia"), A = n("artery"), M = n("free"), L = n("lingual"), Y = n("hypo"), D = n("duct"), C = n("close"), R = n("risk");
    const lin = (t, a, b) => clamp((t - a) / (b - a)), bite = (t, f = 1) => 0.5 + 0.5 * Math.cos(t * 6.283 * f);
    const glowOf = (t, id) => tl.glow.filter((x) => x[0] === id).reduce((m, x) => Math.max(m, ease((t - x[1]) / 0.5) * ease((x[2] - t) / 0.5)), 0), lit = (s, g, c = 0xffb020) => s.mesh.material.emissive.setHex(c).multiplyScalar(0.32 * g);

    function frame(t) {
      const over = ramp(t, R(-0.6), R(0.6)), shut = ramp(t, C(2.6), C(4.4)), cut = lin(t, I(1.2), I(9.4)), open = ramp(t, Fp(1.2), Fp(7.4)) * (1 - shut);
      skin.set(cut, Math.max(open, over), over > 0 ? 0 : lin(t, C(4.3), C(6.0)));
      const k = skin.point(cut); hold(knife, k, dir(0.75, 0.35, 0.8), during(t, I(0.4), I(9.8), 0.6));
      const up = Math.max(ramp(t, S(16.6), S(21.4)) * (1 - ramp(t, C(1.6), C(3))), over); // the fascia, the vein and the nerve lifted together
      const line = lin(t, S(0.8), S(4.0)); sheetMove(1, Math.max(0.05 * ramp(t, S(1), S(4)), up)); sheet.visible = t > Fp(1) || over > 0; sheet.material.opacity = 0.42 * (1 - 0.35 * up);
      const q = { p1: 0.35 * ramp(t, M(0.6), M(4)) + 0.65 * ramp(t, L(0.3), L(2.6)), p2: ramp(t, Y(0.2), Y(2.4)) - 1.6 * ramp(t, D(8.6), D(10)), out: ramp(t, D(14.2), D(16.4)) }, gone = q.out > 0.97;
      moveGland(1, q.p1, q.p2, q.out); gland.userData.off = gone; gland.visible = !gone;
      const back = Math.max(ramp(t, M(11.2), M(14)) * (1 - ramp(t, C(0.6), C(2))), over); mylo.forEach((f) => f(back)); { const e = Math.max(ramp(t, S(5), S(7.5)) * (1 - ramp(t, C(1), C(3))), over); scmA.forEach((f) => f(e)); } dig.forEach((f) => f(back));
      // facial vein: tied low, its upper end goes up with the fascia
      const vk = ramp(t, S(9.8), S(10.2)), vf = (p, u) => { if (u > vAt) lift(p, up, 0.08); }; vein.bend(vf); cuts.vein.ball(0, vein.step(vAt, 0).toArray(), 0.15 * vk); cv(ramp(t, S(7.6), S(8.0)), vf); lit(vein, glowOf(t, "vein"), 0x3050ff);
      mmn.bend((p) => lift(p, up, 0.12)); lit(mmn, glowOf(t, "mmn"));
      // facial artery: divided at the jaw, later behind the gland; the piece between goes with the gland
      const ak = ramp(t, A(8.0), A(8.4)), ak2 = ramp(t, D(11.8), D(12.2)), af = (p, u) => { if (u > aAt) return; const w = ease((u - 0.02) / 0.42), f = p.clone(); go(f, { p1: q.p1, p2: q.p2, out: 0 }); p.lerp(f, ak * w * (u > aLow ? 1 : 0.8)); if (u > aLow && q.out > 0) { const e = p.clone(); go(e, { p1: 0, p2: 0, out: q.out }); p.copy(e); } };
      art.bend(af); cuts.art.ball(0, art.step(aAt, 0).toArray(), 0.14 * ak); cuts.art.ball(1, art.step(aLow, 0).toArray(), 0.14 * ak2); if (gone) cuts.art.ball(2, art.step((aAt + aLow) / 2, 0).toArray(), (aAt - aLow) / 2 * art.len); else cuts.art.ball(2, [0, 0, 0], 0); ca(ramp(t, A(5.4), A(5.8)), af); ca2(ramp(t, D(9.8), D(10.2)), af); lit(art, glowOf(t, "artery"), 0xff4030);
      // lingual nerve, pulled into a V by the ganglion until the branches are divided
      const freeV = ramp(t, L(15.6), L(17.0)), dv = 0.72 * ramp(t, L(0.3), L(2.6)) * (1 - 0.5 * Math.max(freeV, over)), tent = (p) => { let [a, b, h] = F.to(p); const w = Math.exp(-Math.abs(a - LV) / 0.55 * (1 - 0.35 * Math.exp(-(((a - LV) / 0.2) ** 2)))); put(p, [a, b - dv * w, h + 0.42 * dv * w]); };
      lingual.bend(tent); lit(lingual, glowOf(t, "lingual"));
      const g0 = W(LV, 0.04, -0.37); tent(g0); { const [a, b, h] = F.to(g0); put(g0, [a, b - 0.14, h + 0.05]); } ganglion.position.copy(g0); ganglion.material.emissive.setHex(0xffb020).multiplyScalar(0.3 * glowOf(t, "ganglion"));
      const deepOn = t > M(9) || over > 0;
      twig.forEach((s, i) => { const d = (i - 1) * 0.24, e = go(W(0.5 + d * 1.5, 0.15, 0.05), { ...q, out: 0 }), c = ramp(t, L(12 + i * 1.1), L(12.4 + i * 1.1)); s.mesh.visible = deepOn && t < Y(1.2) && over === 0; if (!s.mesh.visible) return; s.bend((p, u) => { const x = u < 0.5 ? u * (1 - 0.5 * c) : 1 - (1 - u) * (1 - 0.5 * c); p.copy(g0).lerp(e, x); }); cuts["t" + i].ball(0, s.step(0.5, 0).toArray(), 0.07 * c); });
      lit(hypo, glowOf(t, "hypo")); 
      // duct: followed forwards, tied, cut
      const dk = ramp(t, D(7.4), D(7.8)), df = (p, u) => { const f = p.clone(), m = u < dAt; const w = m ? mix(1 - ease(u / 0.6), 1, 0.5 * dk) : 0; go(f, { p1: q.p1, p2: q.p2, out: 0 }); p.lerp(f, w); if (m && q.out) go(p, { p1: 0, p2: 0, out: q.out }); };
      duct.bend(df); cuts.duct.ball(0, duct.step(dAt, 0).toArray(), 0.14 * dk); if (gone) cuts.duct.ball(1, duct.step(0.25, 0).toArray(), duct.len * 0.36); else cuts.duct.ball(1, [0, 0, 0], 0); cd(ramp(t, D(4.8), D(5.2)), df); lit(duct, glowOf(t, "duct"), 0x6a4a18);
      nmh.mesh.visible = t < M(12) && t > M(0); cuts.nmh.ball(0, nmh.step(0.66, 0).toArray(), 0.12 * ramp(t, M(8.4), M(8.8))); lit(nmh, glowOf(t, "nmh"));
      // ---- instruments follow the work ----
      let sT = W(0, 0, 2), sD = dir(0.5, -0.5, 0.8), sS = 0, hT = W(0, 0, 2), hD = dir(-0.55, -0.6, 0.75), hS = 0;
      const useS = (a, b, p, d) => { const w = during(t, a, b, 0.5); if (w > 0) { sT = p.isVector3 ? p : W(...p); if (d) sD = d; sS = w; } }, useH = (a, b, p, d) => { const w = during(t, a, b, 0.5); if (w > 0) { hT = p.isVector3 ? p : W(...p); if (d) hD = d; hS = w; } };
      const follow = (s, u, f) => { const p = s.step(u, 0); if (f) f(p, u); return p; };
      { const z = mix(-2.3, 0.6, lin(t, Fp(1.6), Fp(7.2))), a = 0.2 + 1.5 * Math.sin((t - Fp(0)) * 0.75); useS(Fp(1.2), Fp(7.8), [a, z, cover(a, z) + 0.25], dir(0.35, -0.75, 0.6)); }
      { const a = mix(-1.7, 1.9, line); useS(S(0.5), S(4.4), [a, -1.95, cover(a, -1.95) + 0.08]); }
      useH(S(6.8), S(8.8), follow(vein, vAt)); useS(S(9.0), S(10.8), follow(vein, vAt)); useH(S(14.6), C(0.2) * 0 + S(16.4), follow(vein, vAt + 0.05, vf));
      useH(A(4.6), A(6.4), follow(art, aAt), dir(0.5, -0.65, 0.75)); useS(A(7.2), A(9), follow(art, aAt), dir(0.5, -0.65, 0.75));
      { const u = lin(t, M(1), M(7.4)); useS(M(0.6), M(7.8), [mix(-1.0, 1.9, u), mix(-1.95, -1.1, u) + 0.2 * Math.sin(u * 9), mix(0.5, 1.1, u)], dir(0.45, -0.7, 0.7)); useS(M(8.0), M(9.2), follow(nmh, 0.66), dir(0.6, -0.5, 0.75)); }
      twig.forEach((s, i) => { useH(L(9.2 + i * 0.8), L(10.0 + i * 0.8), g0.clone().lerp(go(W(0.5 + (i - 1) * 0.36, 0.15, 0.05), { ...q, out: 0 }), 0.5), dir(0.55, -0.5, 0.8)); }); useS(L(11.4), L(15.2), g0.clone().lerp(go(W(0.5 + (clamp(Math.floor((t - L(12)) / 1.1), 0, 2) - 1) * 0.36, 0.15, 0.05), { ...q, out: 0 }), 0.5), dir(0.6, -0.45, 0.8));
      { const u = lin(t, Y(9.6), Y(17)); useS(Y(9.2), Y(17.4), [mix(0.5, -1.0, u), mix(-0.6, -1.0, u), 0.55], dir(0.6, -0.35, 0.85)); }
      useH(D(0.8), D(4.0), follow(duct, mix(0.15, 0.6, lin(t, D(1), D(3.8))), df), dir(0.6, -0.5, 0.8)); useH(D(4.2), D(5.8), follow(duct, dAt), dir(0.6, -0.5, 0.8)); useS(D(6.6), D(8.4), follow(duct, dAt), dir(0.6, -0.55, 0.75));
      useH(D(9.0), D(10.8), follow(art, aLow, af), dir(-0.2, -0.7, 0.8)); useS(D(11.0), D(12.8), follow(art, aLow, af), dir(-0.2, -0.7, 0.8));
      hae.open(0.5 * bite(t, 0.8)); hold(hae, hT, hD, hS, 0.4); scis.open(0.55 * bite(t, 1)); hold(scis, sT, sD, sS, 0.4);
      const grip = go(W(-0.9, -1.0, 1.3), { ...q, out: 0 }); hold(forc, grip, dir(-0.6, -0.35, 0.85), during(t, M(0.2), D(14), 0.7)); forc.open(0.2);
      const hr = Math.max(during(t, Fp(7.0), C(1.6), 0.8), 0); hold(retA, W(0.4, 0.85, 2.0), dir(0.1, 0.8, 0.6), hr, -Math.PI / 2); const rm = during(t, M(11), C(0.6), 0.8); hold(retM, W(mix(0.3, 2.15, back), -0.75, 0.75), dir(0.85, -0.05, 0.55), rm, 0);
      drain.visible = t > C(1.2) && over === 0 && t < R(-0.1); if (drain.visible) drain.material.opacity = 0.9 * ramp(t, C(1.2), C(2));
      for (const s of [lingual, hypo, duct, ...vv]) s.mesh.visible = deepOn; ganglion.visible = deepOn;
      K.light(t, tl.glow, {});
    }
    const p = (s, u) => s.step(u, 0).toArray(), pf = (a, b, h) => W(a, b, h).toArray(), G = (a, b, h, p1, p2) => go(W(a, b, h), { p1, p2, out: 0 }).toArray(), hi = (s, u) => lift(s.step(u, 0), 1, 0.12).toArray();
    window.SMG_PTS = { f_inc: skin.point(0.55).toArray(), f_jaw: pf(1.6, 0.8, H(1.6, 0.8) + 0.3), f_mmn: p(mmn, 0.55), f_mmnup: hi(mmn, 0.6), f_gland: pf(0.7, -1.0, 1.4), f_vein: p(vein, vAt + 0.12), f_veinup: hi(vein, vAt + 0.25), f_art: p(art, aAt + 0.06), f_art2: p(art, aLow - 0.06), f_nmh: p(nmh, 0.72), f_dig: pf(0.9, -1.45, 0.6), f_dig2: pf(0.9, -2.0, 0.5), f_mylo: pf(2.3, -0.4, 0.8), f_ling: pf(0.75, -0.42, -0.2), f_ling2: pf(0.85, -0.3, -0.25), f_gang: pf(LV, -0.8, 0), f_hypo: p(hypo, 0.72), f_duct: p(duct, 0.45), f_glandm: G(0.3, -0.9, 1.2, 1, 0) };
    return { frame };
  };
  window.FILM_SCENE = { build, points: () => window.SMG_PTS };
})();
