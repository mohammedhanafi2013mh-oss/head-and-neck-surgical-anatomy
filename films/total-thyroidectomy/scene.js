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
    K.bed(F, (x, y) => -2.1 + 0.05 * Math.sin(x * 2 + y) + Math.max(0, Math.abs(x) - 3.4) * 0.9, [-4.7, 4.7, -7.4, 5.5], 0x8e2f2a);
    for (const id of ["platysma", "nodes_vi", "nodes_lateral", "thymus", "sternum", "clavicles"]) v.hidden.add(id); v.refresh();

    // ---- the straps, sternomastoids and anterior jugular veins are drawn aside ----
    const away = ["sternohyoid", "sternothyroid", "omohyoid", "ajv", "scm"].flatMap((id) => meshes(id).map((m) => {
      const far = { sternohyoid: 2.7, sternothyroid: 2.6, omohyoid: 1.7, ajv: 2.5, scm: 1.5 }[id], back = { sternohyoid: 0.9, sternothyroid: 0.9, omohyoid: 0.8, ajv: 0.6, scm: 0.9 }[id];
      const s = Math.sign(new T.Box3().setFromObject(m).getCenter(new T.Vector3()).x);
      const d = deform(m, (p, k, part) => { const w = Math.exp(-(((p.y - 0.1) / 3.3) ** 4)), thin = id === "ajv" ? 1 : 0.62; const x0 = s * (id === "scm" ? 4 : 1.6); p.x = mix(p.x, x0 + (p.x - x0) * thin + s * far, k * w) + s * part * 0.16 * Math.exp(-(((p.y + 1.5) / 4) ** 4)) * (Math.abs(p.x) < 2.6 ? 1 : 0); p.z -= back * k * w; });
      return (k, part) => d(k, id === "scm" ? 0 : part);
    }));

    // ---- the gland in two halves, each with the vessels that go with it ----
    const gland = meshes("thyroid")[0], halves = [K.copy(gland), K.copy(gland)]; gland.userData.off = true; gland.visible = false;
    K.cuttable(halves[0]).plane([1, 0, 0], 0.02); K.cuttable(halves[1]).plane([-1, 0, 0], 0.02);
    const Yax = new T.Vector3(0, 1, 0), Zax = new T.Vector3(0, 0, 1);
    // side s: roll 0 to 1 turns the lobe forwards and over; upper pulls the upper pole down; out lifts it away
    const move = (p, s, roll, upper, out, free = 1) => {
      const l = s * p.x, w = ease((l - 0.35) / 0.75) * (1 - ease((l - 2.35) / 0.55)) * free, up = ease((p.y - 0.4) / 1.4) * (1 - ease((p.y - 2.3) / 0.8)) * w;
      if (upper) { p.x += s * 0.3 * upper * up; p.y -= 0.5 * upper * up; p.z += 0.25 * upper * up; }
      if (roll) { const c = new T.Vector3(s * 0.95, p.y, 0.5); K.turn(p, c, Yax, -s * 1.15 * roll * w); p.x -= s * 0.35 * roll * w; p.z += 0.25 * roll * w; }
      if (out) { p.x += s * 1.5 * out; p.y += -3.5 * out * out; p.z += 9 * out; }
    };
    halves.forEach((h) => h.material.color.set(0xc2584a));
    const lobe = [-1, 1].map((s, i) => deform(halves[i], (p, r, u, o) => { move(p, s, r, u, 0); if (o) { K.turn(p, new T.Vector3(s, 0, 1), Zax, s * 0.5 * o); p.x += s * 1.6 * o; p.y -= 4 * o * o; p.z += 9 * o; } }));
    // A vessel to one side: beyond x = cut it goes with the lobe, and is left out in a small gap once divided.
    const cuts = [];
    function vessel(id, side, test, at, gap = 0.16) { // test(p): is this point on the lobe's side of the cut?
      for (const m of meshes(id)) {
        const box = new T.Box3().setFromObject(m); if (side < 0 ? box.min.x > -0.4 : box.max.x < 0.4) continue;
        let c = cuts.find((x) => x.m === m); if (!c) { c = { m, cut: K.cuttable(m), n: 0, rules: [] }; c.d = deform(m, (p, ...k) => { for (const [i, r] of c.rules.entries()) if (r.s * p.x > 0) { const mine = r.test(p); const [ro, up, out] = k.slice(i * 3, i * 3 + 3); if (out > 0.0001 && !mine) return; move(p, r.s, ro, up, 0); if (mine && out) { p.x += r.s * 1.6 * out; p.y -= 4 * out * out; p.z += 9 * out; } return; } }); cuts.push(c); }
        const n = c.n++; c.rules.push({ s: side, test }); const point = at || where([m], (p) => side * p.x > 0 && Math.abs(side * p.x - 2.2) < 0.15);
        return { point, n, gap: (k) => c.cut.ball(n, point, gap * k), c, i: c.rules.length - 1 };
      }
      throw new Error("no vessel " + id + side);
    }
    const S = {};
    for (const s of [-1, 1]) {
      const near = (id, f) => { try { return where(meshes(id), f); } catch { return null; } };
      const sta = near("superior_thyroid_artery", (p) => Math.abs(s * p.x - 2.25) < 0.14), mtv = near("middle_thyroid_vein", (p) => Math.abs(s * p.x - 2.55) < 0.1), ita = near("ita", (p) => Math.abs(s * p.x - 3.0) < 0.12);
      const stv = near("superior_thyroid_vein", (p) => s * p.x > 0 && Math.abs(p.y - 1.75) < 0.15), itv = near("inferior_thyroid_veins", (p) => s * p.x > 0 && Math.abs(p.y + 1.85) < 0.12);
      S[s] = { pts: { sta, mtv, ita, stv, itv },
        sta: vessel("superior_thyroid_artery", s, (p) => s * p.x < 2.25, sta), mtv: vessel("middle_thyroid_vein", s, (p) => s * p.x < 2.55, mtv), ita: vessel("ita", s, (p) => s * p.x < 3.0, ita),
        stv: vessel("superior_thyroid_vein", s, (p) => p.y < 1.75, stv), itv: vessel("inferior_thyroid_veins", s, (p) => p.y > -1.85, itv) };
    }
    const para = ["parathyroid_superior", "parathyroid_inferior"].flatMap((id) => [-1, 1].map((s) => [s, id, deform(meshes(id, s)[0], (p, r) => move(p, s, r, 0, 0))]));
    const clipOn = (p, d, off, size) => [V(p).addScaledVector(V(d).normalize(), off).toArray(), d, size];
    const pair = (p, d, size = 0.9) => clips([clipOn(p, d, 0.24), clipOn(p, d, -0.24)], size);
    const CL = {}; for (const s of [-1, 1]) { const q = S[s].pts; CL[s] = { mtv: pair(q.mtv, [1, 0.1, 0]), sta: pair(q.sta, [1, 0.1, 0.2], 1), stv: pair(q.stv, [0.2, 1, 0]), ita: pair(q.ita, [1, 0.3, 0], 1), itv: pair(q.itv, [0, 1, 0], 1) }; }

    // ---- instruments ----
    const knife = K.scalpel(0.95), scis = K.jaws("scissors", 0.8), clamp1 = K.jaws("clamp", 0.75), forc = K.jaws("forceps", 0.75), retR = K.retractor(0.6, 0.8), retL = K.retractor(0.6, 0.8), clip = K.jaws("clamp", 0.6);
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
        if (s < 0) return { roll: 0.42 * ramp(t, E(0.3), E(2.8)) + 0.3 * ramp(t, A(-0.4), A(1.6)) + 0.28 * ramp(t, N(-0.4), N(1.4)), upper: ramp(t, U(0.5), U(4.5)) * (1 - 0.6 * ramp(t, A(-0.6), A(1))), out: ramp(t, O(4.0), O(5.8)), mtv: [E(5.2), E(6.6)], sta: [U(13.4), U(15.4)], stv: [U(16.6), U(18.6)], ita: [A(14.6), A(17.4)], itv: [B(13.8), B(15.4)], sweep: ramp(t, A(10.2), A(13.2)) };
        return { roll: 0.9 * ramp(t, O(5.4), O(6.8)), upper: 0, out: ramp(t, O(8.4), O(10)), mtv: [O(6.0), O(6.5)], sta: [O(6.3), O(6.9)], stv: [O(6.5), O(7.1)], ita: [O(6.9), O(7.5)], itv: [O(7.2), O(7.8)], sweep: ramp(t, O(6.4), O(7.4)) };
      };
      const Q = { "-1": st(-1), 1: st(1) }; [-1, 1].forEach((s, i) => { const q = Q[s]; lobe[i](q.roll, q.upper, q.out); halves[i].userData.off = q.out > 0.97; halves[i].visible = q.out <= 0.97; });
      for (const c of cuts) c.d(...c.rules.flatMap((r) => { const q = Q[r.s]; return [q.roll, q.upper, q.out]; }));
      for (const s of [-1, 1]) for (const id of ["mtv", "sta", "stv", "ita", "itv"]) {
        const [a, b] = Q[s][id], on = ramp(t, a, a + 0.3); S[s][id].gap(ramp(t, b - 0.25, b)); CL[s][id].set(on);
        // the clips ride with the tissue until the cut is made
        CL[s][id].list.forEach((g, k) => { const p = g.userData.home || (g.userData.home = g.position.clone()), mine = S[s][id].c.rules[S[s][id].i].test(p), w = p.clone(); if (!mine || Q[s].out < 0.001) move(w, s, Q[s].roll * (mine || Q[s].out < 0.001 ? 1 : 0), Q[s].upper * (mine || Q[s].out < 0.001 ? 1 : 0), 0); if (mine && Q[s].out > 0) { move(w, s, Q[s].roll, Q[s].upper, 0); w.x += s * 1.6 * Q[s].out; w.y -= 4 * Q[s].out ** 2; w.z += 9 * Q[s].out; } g.position.copy(w); g.visible = on > 0.01 && Q[s].out < 0.97; });
      }
      para.forEach(([s, , f]) => f(Q[s].roll * (1 - Q[s].sweep)));
      // the instruments follow the work
      const spot = (s, id) => { const p = V(S[s][id].point); move(p, s, Q[s].roll, Q[s].upper, 0); return p.toArray(); };
      let cl = null; for (const s of [-1, 1]) for (const id of ["mtv", "sta", "stv", "ita", "itv"]) { const [a, b] = Q[s][id], w = Math.min(ramp(t, a - 0.7, a - 0.1), 1 - ramp(t, b + 0.1, b + 0.6)); if (w > 0.002) cl = [spot(s, id), w, t > a + 0.45, s]; }
      hold(clip, cl ? cl[0] : [0, 0, 0], cl ? [cl[3] * 0.75, -0.45, 0.8] : [0, 0, 1], cl && !cl[2] ? cl[1] : 0); clip.open(cl ? 0.5 * bite(t, 0.8) : 0);
      if (cl && cl[2]) { scT = cl[0]; scD = [cl[3] * 0.75, -0.45, 0.8]; scS = cl[1]; }
      const be = during(t, B(2.4), B(7.0), 0.6), ber = [-0.98, -0.15 + 0.35 * Math.sin(lin(t, B(2.6), B(6.6)) * 5), 0.15]; if (be > 0) { scT = ber; scD = [-0.85, -0.3, 0.75]; scS = be; }
      const isA = during(t, O(0.6), O(3.6), 0.5), iy = mix(-0.95, 0.55, lin(t, O(1.0), O(3.2))); if (isA > 0) { scT = [0, iy, 2.4]; scD = [0.25, -0.8, 0.55]; scS = isA; }
      hold(scis, scT, scD, scS);
      // forceps holding the lobe over; a blade holding the straps
      const grip = V([-1.9, 0.1, 1.3]); move(grip, -1, Q[-1].roll, Q[-1].upper, 0); hold(forc, grip, [0.55, 0.35, 0.85], during(t, E(0.2), O(3.9), 0.7)); forc.open(0.15);
      const hr = Math.min(ramp(t, M(8.0), M(9.2)), 1 - ramp(t, C(0.0), C(0.8))); hold(retR, [-3.25, -0.6, 1.0], [-0.85, 0.05, 0.65], hr, Math.PI / 2 * 0); hold(retL, [3.25, -0.6, 1.0], [0.85, 0.05, 0.65], hr, Math.PI);
      const sw = during(t, A(9.8), A(13.6), 0.6), sp = lin(t, A(10.2), A(13.2)); hold(clamp1, [mix(-1.75, -1.2, sp), mix(1.0, -0.9, sp), -0.8], [-0.8, -0.25, 0.8], sw); clamp1.open(0.4 * bite(t, 0.9));
      K.light(t, tl.glow, GLOW, { onTop: ["rln_right", "rln_left", "ebsln", "parathyroid_superior", "parathyroid_inferior"], fade: { trachea: 1 } });
      halves.forEach((h) => { h.material.emissive.setHex(0); });
      for (const id of ["f_"]) void id;
    }
    const pt = (s, id) => S[s].pts[id];
    window.THYROID_PTS = { f_mtv: pt(-1, "mtv"), f_sta: V(pt(-1, "sta")).add(V([-0.45, 0, 0])).toArray(), f_stv: V(pt(-1, "stv")).add(V([0, 0.6, 0])).toArray(), f_ita: pt(-1, "ita"), f_itv: pt(-1, "itv"),
      f_ajv: where(meshes("ajv", -1), (p) => Math.abs(p.y + 2.5) < 0.3), f_ps: where(meshes("parathyroid_superior", -1), () => true), f_pi: where(meshes("parathyroid_inferior", -1), () => true), f_psl: where(meshes("parathyroid_superior", 1), () => true), f_pil: where(meshes("parathyroid_inferior", 1), () => true),
      f_rln: where(meshes("rln_right"), (p) => Math.abs(p.y + 2.4) < 0.25), f_rln2: where(meshes("rln_right"), (p) => Math.abs(p.y + 1.0) < 0.15), f_rlnl: where(meshes("rln_left"), (p) => Math.abs(p.y + 2.4) < 0.25), f_ebsln: where(meshes("ebsln"), (p) => p.x < 0 && Math.abs(p.y - 0.9) < 0.15), f_cca: where(meshes("cca"), (p) => p.x < -1.5 && Math.abs(p.y - 0.4) < 0.3), f_cca2: where(meshes("cca"), (p) => p.x < -1.2 && Math.abs(p.y + 2.6) < 0.3) };
    return { frame };
  };
  const points = () => ({ ...window.THYROID_PTS, f_notch: [0, 2.0, 1.9], f_raphe: [0, -2.6, 2.3], f_strap: [-3.7, -1.6, 0.9], f_lobe: [-1.5, -0.3, 1.6], f_ct: [-0.75, -0.2, 0.7], f_tr: [-0.5, -3.0, 0.2], f_berry: [-0.98, -0.15, 0.1], f_isth: [0, -0.4, 2.6] });
  window.FILM_SCENE = { build, points };
})();
