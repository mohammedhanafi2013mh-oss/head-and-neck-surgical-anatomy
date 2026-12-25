// Total thyroidectomy as it happens, on the app's thyroid model: collar incision, flaps,
// the straps held aside, the right lobe rolled over and freed vessel by vessel off the
// recurrent nerve, the isthmus divided, the left lobe removed the same way, closure.
(() => {
  const build = (tl) => {
    const K = FILM_KIT(), { T, v, V, clamp, mix, ease, ramp, during, meshes, deform, hold, clips, where } = K;
    K.setup();
    const F = K.frame([0, 0, 0], [1, 0, 0], [0, 0, 1]);
    const H = K.heights(F, ["platysma", "scm", "larynx", "hyoid", "sternohyoid", "sternothyroid", "sternum", "clavicles", "trachea"].flatMap((id) => meshes(id)), { size: 9.5, step: 0.25, blur: 14, grow: 3, floor: -1 });
    const skin = K.skin(F, H, { line: [[-3.3, -4.1], [-2, -4.3], [-1, -4.38], [0, -4.42], [1, -4.38], [2, -4.3], [3.3, -4.1]], ends: [-3.3, 3.3], open: [7.7, 2.2], reach: [9.2, 4.4], win: { a: 0, b: -1.4, ra: 6.6, rb: 6 }, square: 4.5, spread: 1.9, lift: 0.4, stitches: 13 });
    K.bed(F, (x, y) => -2.1 + 0.05 * Math.sin(x * 2 + y) + Math.max(0, Math.abs(x) - 3.4) * 0.55, [-5.4, 5.4, -7.4, 5.5], 0x8e2f2a);
    for (const id of ["platysma", "nodes_vi", "nodes_lateral", "thymus", "sternum", "clavicles", "superior_thyroid_vein", "superior_thyroid_artery", "middle_thyroid_vein", "inferior_thyroid_veins"]) v.hidden.add(id); v.refresh();

    // ---- the straps, sternomastoids and anterior jugular veins are drawn aside ----
    const away = ["sternohyoid", "sternothyroid", "omohyoid", "ajv", "scm", "ijv"].flatMap((id) => meshes(id).map((m) => {
      const far = { sternohyoid: 2.7, sternothyroid: 2.6, omohyoid: 1.7, ajv: 2.5, scm: 1.5, ijv: 0.55 }[id], back = { sternohyoid: 0.9, sternothyroid: 0.9, omohyoid: 0.8, ajv: 0.6, scm: 0.9, ijv: 0.1 }[id];
      const s = Math.sign(new T.Box3().setFromObject(m).getCenter(new T.Vector3()).x);
      const d = deform(m, (p, k, part) => { const w = Math.exp(-(((p.y - 0.1) / 3.3) ** 4)), thin = id === "ajv" || id === "ijv" ? 1 : 0.62; const x0 = s * (id === "scm" ? 4 : 1.6); p.x = mix(p.x, x0 + (p.x - x0) * thin + s * far, k * w) + s * part * 0.16 * Math.exp(-(((p.y + 1.5) / 4) ** 4)) * (Math.abs(p.x) < 2.6 ? 1 : 0); p.z -= back * k * w; });
      return (k, part) => d(k, id === "scm" || id === "ijv" ? 0 : part);
    }));

    // ---- the gland in two halves, each with the vessels that go with it ----
    const gland = meshes("thyroid")[0], halves = [K.copy(gland), K.copy(gland)]; gland.userData.off = true; gland.visible = false;
    K.cuttable(halves[0]).plane([1, 0, 0], 0.02); K.cuttable(halves[1]).plane([-1, 0, 0], 0.02);
    const Yax = new T.Vector3(0, 1, 0), Zax = new T.Vector3(0, 0, 1);
    // side s: roll 0 to 1 turns the lobe forwards and over; upper pulls the upper pole down; out lifts it away
    // roll 1 to 2: drawn further across the midline, so that Berry's ligament stretches out in view
    const move = (p, s, roll, upper, out, free = 1) => {
      const tug = Math.max(0, roll - 1); roll = Math.min(1, roll);
      const l = s * p.x, w = ease((l - 0.35) / 0.75) * (1 - ease((l - 2.35) / 0.55)) * free, up = ease((p.y - 0.4) / 1.4) * (1 - ease((p.y - 2.3) / 0.8)) * w;
      if (upper) { p.x += s * 0.3 * upper * up; p.y -= 0.5 * upper * up; p.z += 0.25 * upper * up; }
      if (roll) { const c = new T.Vector3(s * 0.95, p.y, 0.5); K.turn(p, c, Yax, -s * 1.5 * roll * w); p.x -= s * 0.75 * roll * w; p.z += 0.35 * roll * w; }
      if (tug) { p.x -= s * 0.62 * tug * w; p.z += 0.3 * tug * w; }
      if (out) { p.x += s * 1.5 * out; p.y += -3.5 * out * out; p.z += 9 * out; }
    };
    halves.forEach((h) => h.material.color.set(0xc2584a));
    const lobe = [-1, 1].map((s, i) => deform(halves[i], (p, r, u, o) => { move(p, s, r, u, 0); if (o) { K.turn(p, new T.Vector3(s, 0, 1), Zax, s * 0.5 * o); p.x += s * 1.6 * o; p.y -= 4 * o * o; p.z += 9 * o; } }));
    const away1 = (p, s, o) => { K.turn(p, new T.Vector3(s, 0, 1), Zax, s * 0.5 * o); p.x += s * 1.6 * o; p.y -= 4 * o * o; p.z += 9 * o; if (o > 0.97) p.z -= 80; };
    // The vessels, drawn as soft strands. The app's superior thyroid vein joins the lower part of the
    // lobe; here it runs with the artery from the upper pole. mine(p): on the lobe's side of the cut.
    const RED = 0xa3241c, BLUE = 0x3a4280, KEYS = ["mtv", "sta", "stv", "ita", "itv"], S = {}, twigs = [];
    for (const s of [-1, 1]) {
      const X = (l) => l.map(([x, y, z]) => [s * x, y, z]), ends = (y0, y1) => where(meshes("ita"), (p) => s * p.x > 0 && s * p.x < 3.05 && p.y > y0 && p.y < y1), up = ends(-0.8, 0), low = ends(-1.4, -0.85);
      const def = {
        mtv: [X([[1.85, 0.3, -0.35], [2.1, 0.22, -0.26], [2.4, 0.12, -0.1], [2.7, 0, 0.08], [2.95, -0.06, 0.12]]), 0.1, 0.12, BLUE, 2.42, 0],
        sta: [X([[1.95, 1.45, -0.1], [2.2, 1.7, -0.06], [2.45, 1.92, -0.02], [2.75, 2.1, 0], [3.0, 2.08, -0.35], [3.2, 1.93, -0.8]]), 0.085, 0.115, RED, 2.42, 0],
        stv: [X([[1.8, 1.45, 0.25], [2.05, 1.75, 0.36], [2.3, 2.1, 0.42], [2.6, 2.6, 0.4], [2.95, 3.1, 0.2]]), 0.09, 0.11, BLUE, 2.2, 0],
        ita: [[...X([[1.8, -0.2, -0.3], [2.1, -0.32, -0.42], [2.5, -0.44, -0.42]]), up], 0.06, 0.1, RED, 2.2, 0],
        itv: [X([[0.86, -1.35, 0.7], [0.82, -1.7, 0.86], [0.78, -2.05, 0.95], [0.72, -2.5, 1.06], [0.65, -3.1, 1.17], [0.59, -4, 1.32], [0.5, -5.2, 1.45], [0.46, -6.4, 1.54], [0.4, -7.7, 1.6]]), 0.1, 0.12, BLUE, 0, -1.95] };
      S[s] = {};
      for (const id of KEYS) {
        const [pts, r0, r1, color, cx, cy] = def[id], w = K.strand(pts, r0, r1, color), mine = cx ? (p) => s * p.x < cx : (p) => p.y > cy;
        let u = 0; while (u < 1 && mine(w.step(u, 0))) u += 0.002; const at = w.step(u, 0), free = id === "itv" ? (p) => ease((p.y + 3.2) / 1.5) : () => 1, off = id === "ita" ? 0.17 : 0.22, cut = K.cuttable(w.mesh);
        const go = (p, q, k, m = mine(p)) => { const back = m ? 1 : 1 - k; move(p, s, q.roll * back, q.upper * back, 0, free(p)); if (m && q.out) away1(p, s, q.out); };
        const cl = clips([-off, off].map((d) => [w.step(u, d).toArray(), [1, 0, 0]]), id === "ita" ? 0.72 : 0.85), Z = new T.Vector3(0, 0, 1);
        const place = (q, k, on) => { cl.set(on); cl.list.forEach((g, i) => { const d = i ? off : -off, m = i === 0, a = w.step(u, d - 0.05), b = w.step(u, d + 0.05); go(a, q, k, m); go(b, q, k, m); g.position.copy(a).add(b).multiplyScalar(0.5); g.quaternion.setFromUnitVectors(Z, b.sub(a).normalize()); g.visible = on > 0.01 && !(m && q.out > 0.97); }); };
        S[s][id] = { at, w, go, place, gap: (k) => cut.ball(0, at.toArray(), (id === "ita" ? 0.1 : 0.14) * k), last: "" };
      }
      const pa = (id) => where(meshes(id, s), () => true);
      twigs.push(K.tube([V(up).lerp(V(X([[2.5, -0.44, -0.42]])[0]), 0.5).toArray(), ...X([[2.2, 0.3, -1.0]]), pa("parathyroid_superior")], 0.05, 0.03, RED), K.tube([low, ...X([[2.0, -1.05, -0.95]]), pa("parathyroid_inferior")], 0.06, 0.03, RED));
    }
    // Berry's ligament: a sheet of short fibres from the trachea and cricoid to the back of the lobe
    const BERRY = [-0.66, -0.58, -0.5, -0.41, -0.33, -0.25, -0.17, -0.08].map((y, i) => ({ y, w: K.strand([[-1.08, y, -0.55], [-1.05, y, -0.8], [-1.0, y + 0.04, -1.15]], 0.05 + 0.012 * (i % 3), 0.06 + 0.01 * (i % 2), [0xe4cfb6, 0xdcc0a6, 0xead9c4][i % 3], { side: T.DoubleSide }) }));
    const berryAt = (y, u, roll) => { const e = new T.Vector3(-1.0, y + 0.04, -1.15); move(e, -1, roll, 0, 0); e.y += 0.05 * Math.sin(y * 31); e.z += 0.05 * Math.sin(y * 47); return new T.Vector3(-1.08, y + 0.03 * Math.sin(y * 23), -0.55).lerp(e, 0.44 + 0.56 * u); }; // from the surface of the cricoid
    BERRY.forEach((b) => { b.cut = K.cuttable(b.w.mesh); });
    const para = ["parathyroid_superior", "parathyroid_inferior"].flatMap((id) => [-1, 1].map((s) => [s, id, deform(meshes(id, s)[0], (p, r) => move(p, s, r, 0, 0))]));

    // ---- instruments ----
    const knife = K.scalpel(0.95), scis = K.jaws("scissors", 0.8), clamp1 = K.jaws("clamp", 0.75), forc = K.jaws("forceps", 0.75), retR = K.retractor(0.5, 0.6), retL = K.retractor(0.5, 0.6), clip = K.jaws("clamp", 0.6);
    const raphe = new T.Mesh(new T.PlaneGeometry(0.34, 7.2, 1, 40), K.mat({ color: 0xe6d3c2, transparent: true, opacity: 0.55, roughness: 0.4 })); K.group.add(raphe); { const p = raphe.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) - 2.2; p.setXYZ(i, p.getX(i), y, where(meshes("sternohyoid"), (q) => Math.abs(q.y - y) < 0.4)[2] + 0.42); } raphe.geometry.computeVertexNormals(); } const rapheCut = K.cuttable(raphe);
    const GLOW = { ajv: 0x3050ff, middle_thyroid_vein: 0x4060ff, ebsln: 0xffc040, parathyroid_superior: 0xffa040, parathyroid_inferior: 0xffa040, rln_right: 0xffc040, rln_left: 0xffc040 };
    const n = (id) => (x) => tl[id][0] + x, I = n("incise"), P = n("flaps"), M = n("straps"), E = n("vein"), U = n("upper"), A = n("para"), N = n("nerve"), B = n("berry"), O = n("other"), C = n("close"), R = n("risk");
    const lin = (t, a, b) => clamp((t - a) / (b - a)), bite = (t, f = 1) => 0.5 + 0.5 * Math.cos(t * 6.283 * f);

    function frame(t) {
      const cut = lin(t, I(1.4), I(7.2)), closing = ramp(t, C(4.0), C(6.6)), open = Math.max(0.02, 0) * 0 + ramp(t, P(0.6), P(12)) * (1 - closing);
      const healed = lin(t, C(6.4), C(8.3)) * (t < R(-0.2) ? 1 : 0), over = ramp(t, R(-0.6), R(0.6)); // the last scene looks at the deep field again
      skin.set(cut, Math.max(open, over), over > 0 ? 0 : healed);
      const along = skin.point(cut); hold(knife, [along.x, along.y, along.z - 0.1], [0.45, -0.55, 0.75], during(t, I(0.5), I(7.8), 0.6));
      // straps
      const mid = ramp(t, M(2.0), M(7.0)), aside = Math.max(ramp(t, M(8.2), M(12.4)) * (1 - ramp(t, C(0.3), C(3.4))), over); away.forEach((f) => f(aside, mid * (1 - ramp(t, C(0.3), C(3.4)))));
      rapheCut.plane([0, 1, 0], mid > 0 ? mix(1.9, -6.4, lin(t, M(2.0), M(7.0))) : 99); raphe.visible = t < M(8) && t > I(0);
      const ry = mix(1.7, -5.2, lin(t, M(2.0), M(7.0))); scis.open(0.6 * bite(t, 1.1));
      let scT = [0.05, ry, 2.5 + 0.25 * Math.sin(ry)], scD = [0.35, -0.75, 0.6], scS = during(t, M(1.3), M(7.6), 0.6);
      // the lobes
      const st = (s) => { // how far each step has gone on this side
        if (s < 0) return { roll: 0.42 * ramp(t, E(0.3), E(2.8)) + 0.3 * ramp(t, A(-0.4), A(1.6)) + 0.28 * ramp(t, N(-0.4), N(1.4)) + ramp(t, B(-0.6), B(1.6)) * (1 - ramp(t, B(17.5), O(0.4))), upper: ramp(t, U(0.5), U(4.5)) * (1 - 0.6 * ramp(t, A(-0.6), A(1))), out: ramp(t, O(4.0), O(5.8)), mtv: [E(5.2), E(6.6)], sta: [U(13.4), U(15.4)], stv: [U(16.6), U(18.6)], ita: [A(14.6), A(17.4)], itv: [B(13.8), B(15.4)], sweep: ramp(t, A(10.2), A(13.2)) };
        return { roll: 0.9 * ramp(t, O(5.4), O(6.8)), upper: 0, out: ramp(t, O(8.4), O(10)), mtv: [O(6.0), O(6.5)], sta: [O(6.3), O(6.9)], stv: [O(6.5), O(7.1)], ita: [O(6.9), O(7.5)], itv: [O(7.2), O(7.8)], sweep: ramp(t, O(6.4), O(7.4)) };
      };
      const Q = { "-1": st(-1), 1: st(1) }; [-1, 1].forEach((s, i) => { const q = Q[s]; lobe[i](q.roll, q.upper, q.out); halves[i].userData.off = q.out > 0.97; halves[i].visible = q.out <= 0.97; });
      for (const s of [-1, 1]) for (const id of KEYS) {
        const q = Q[s], [a, b] = q[id], d = S[s][id], k = ramp(t, b - 0.2, b + 0.5), key = [q.roll, q.upper, q.out, k].map((x) => x.toFixed(4)).join();
        if (key !== d.last) { d.last = key; d.w.bend((p) => d.go(p, q, k)); }
        d.gap(ramp(t, b - 0.25, b)); d.place(q, k, ramp(t, a, a + 0.3));
      }
      { const g = tl.glow.filter((x) => x[0] === "middle_thyroid_vein").reduce((m, x) => Math.max(m, ease((t - x[1]) / 0.5) * ease((x[2] - t) / 0.5)), 0); S[-1].mtv.w.mesh.material.emissive.setHex(GLOW.middle_thyroid_vein).multiplyScalar(0.45 * g); }
      para.forEach(([s, , f]) => f(0.3 * Q[s].roll * (1 - Q[s].sweep)));
      // the instruments follow the work
      const spot = (s, id) => { const p = S[s][id].at.clone(); move(p, s, Q[s].roll, Q[s].upper, 0); return p.toArray(); };
      let cl = null; for (const s of [-1, 1]) for (const id of ["mtv", "sta", "stv", "ita", "itv"]) { const [a, b] = Q[s][id], w = Math.min(ramp(t, a - 0.7, a - 0.1), 1 - ramp(t, b + 0.1, b + 0.6)); if (w > 0.002) cl = [spot(s, id), w, t > a + 0.45, s]; }
      hold(clip, cl ? cl[0] : [0, 0, 0], cl ? [cl[3] * 0.75, -0.45, 0.8] : [0, 0, 1], cl && !cl[2] ? cl[1] : 0); clip.open(cl ? 0.5 * bite(t, 0.8) : 0);
      if (cl && cl[2]) { scT = cl[0]; scD = [cl[3] * 0.75, -0.45, 0.8]; scS = cl[1]; }
      BERRY.forEach((b, i) => { const on = t > N(0) && t < O(4.4); b.w.mesh.visible = on; if (!on) return; const c = B(3.3 + i * 0.42), k = ramp(t, c, c + 0.5); b.w.bend((p, u) => p.copy(berryAt(b.y, u < 0.5 ? u * (1 - 0.45 * k) : 1 - (1 - u) * (1 - 0.3 * k), Q[-1].roll))); b.cut.ball(0, b.w.step(0.5, 0).toArray(), 0.08 * k); });
      scis.scale.setScalar(t > B(2) && t < B(7.4) ? 0.45 : 0.8);
      const be = during(t, B(2.4), B(7.0), 0.6), ber = berryAt(-0.62 + 0.48 * lin(t, B(3.2), B(6.2)), 0.5, Q[-1].roll).toArray(); if (be > 0) { scT = ber; scD = [-0.85, -0.3, 0.75]; scS = be; }
      const isA = during(t, O(0.6), O(3.6), 0.5), iy = mix(-0.95, 0.55, lin(t, O(1.0), O(3.2))); if (isA > 0) { scT = [0, iy, 2.4]; scD = [0.25, -0.8, 0.55]; scS = isA; }
      hold(scis, scT, scD, scS);
      // forceps holding the lobe over; a blade holding the straps
      const grip = V([-1.9, 0.1, 1.3]); move(grip, -1, Q[-1].roll, Q[-1].upper, 0); hold(forc, grip, [0.55, 0.35, 0.85], during(t, E(0.2), O(3.9), 0.7)); forc.open(0.15);
      const hr = Math.min(ramp(t, M(8.0), M(9.2)), 1 - ramp(t, C(0.0), C(0.8))); hold(retR, [-3.25, mix(-0.6, 1.3, ramp(t, N(-0.8), N(1)) * (1 - ramp(t, B(11), B(13)))), 1.0], [-0.85, 0.05, 0.65], hr, Math.PI / 2 * 0); hold(retL, [3.25, -0.6, 1.0], [0.85, 0.05, 0.65], hr, Math.PI);
      const sw = during(t, A(9.8), A(13.6), 0.6), sp = lin(t, A(10.2), A(13.2)); hold(clamp1, [mix(-1.75, -1.2, sp), mix(1.0, -0.9, sp), -0.8], [-0.8, -0.25, 0.8], sw); clamp1.open(0.4 * bite(t, 0.9));
      K.light(t, tl.glow, GLOW, { onTop: ["rln_right", "rln_left", "ebsln", "parathyroid_superior", "parathyroid_inferior"], fade: { trachea: 1 } });
      halves.forEach((h) => { h.material.emissive.setHex(0); });
      for (const id of ["f_"]) void id;
    }
    const pt = (s, id, d = 0, roll = 0, upper = 0) => { const w = S[s][id].w, p = w.step(w.at(S[s][id].at), d); S[s][id].go(p, { roll, upper, out: 0 }, 0); return p.toArray(); };
    window.THYROID_PTS = { f_mtv: pt(-1, "mtv", 0, 0.42), f_berry: berryAt(-0.25, 0.4, 2).toArray(), f_sta: pt(-1, "sta", 0.25, 0.42, 1), f_stv: pt(-1, "stv", 0.5, 0.42, 1), f_ita: pt(-1, "ita", 0.5), f_itv: pt(-1, "itv", -0.05, 2),
      f_ajv: where(meshes("ajv", -1), (p) => Math.abs(p.y + 2.5) < 0.3), f_ps: where(meshes("parathyroid_superior", -1), () => true), f_pi: where(meshes("parathyroid_inferior", -1), () => true), f_psl: where(meshes("parathyroid_superior", 1), () => true), f_pil: where(meshes("parathyroid_inferior", 1), () => true),
      f_rln: where(meshes("rln_right"), (p) => Math.abs(p.y + 1.7) < 0.25), f_rln2: where(meshes("rln_right"), (p) => Math.abs(p.y + 1.0) < 0.15), f_rlnl: where(meshes("rln_left"), (p) => Math.abs(p.y + 2.4) < 0.25), f_ebsln: where(meshes("ebsln"), (p) => p.x < 0 && Math.abs(p.y - 0.9) < 0.15), f_cca: where(meshes("cca"), (p) => p.x < -1.5 && Math.abs(p.y + 0.9) < 0.3), f_cca2: where(meshes("cca"), (p) => p.x < -1.2 && Math.abs(p.y + 1.9) < 0.3) };
    return { frame };
  };
  const points = () => ({ ...window.THYROID_PTS, f_notch: [0, 2.0, 1.9], f_raphe: [0, -2.6, 2.3], f_strap: [-3.7, -1.6, 0.9], f_lobe: [-1.5, -0.3, 1.6], f_ct: [-0.75, -0.2, 0.7], f_tr: [-0.5, -3.0, 0.2], f_isth: [0, -0.4, 2.6] });
  window.FILM_SCENE = { build, points };
})();
