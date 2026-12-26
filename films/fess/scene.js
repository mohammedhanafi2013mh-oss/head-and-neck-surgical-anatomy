// Functional endoscopic sinus surgery as the surgeon sees it: the endoscope's picture
// (scope.js) opens step by step, while the model beside it shows where the scope is.
(() => {
  const build = (tl) => {
    const K = FILM_KIT(), { T, v, V, clamp, mix, ease, ramp, during } = K, S = FESS_SCOPE(1060);
    K.setup(["frontal_drainage", "maxillary_drainage", "sphenoid_drainage", "orbit_contents", "v2", "greater_palatine", "sphenopalatine", "cn1", "nasal_mucosa", "nasopharynx"]);
    // the scope and the instrument in the model
    const rod = (r, c) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, 1, 20), new T.MeshStandardMaterial({ color: c, metalness: 0.6, roughness: 0.3, emissive: c, emissiveIntensity: 0.25, depthTest: false, transparent: true })); m.renderOrder = 40; m.visible = false; K.group.add(m); return m; };
    const scopeRod = rod(0.16, 0xdfe6ee), toolRod = rod(0.07, 0xffb347), beam = new T.Mesh(new T.ConeGeometry(0.62, 1.0, 32, 1, true), new T.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.4, depthTest: false, side: T.DoubleSide })); beam.renderOrder = 39; beam.visible = false; K.group.add(beam);
    const Y = new T.Vector3(0, 1, 0), lay = (m, a, b) => { const d = V(b).sub(V(a)); m.position.copy(V(a)).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(Y, d.clone().normalize()); m.scale.set(1, d.length(), 1); };
    const at = (id, x) => tl[id][0] + x;
    // where the scope is, looks and which way is up; a fixed rate in between, eased by the curve below
    const P = [ // [time, position, looks at, up, light, angle of the lens]
      [at("nose", -0.6), [0.74, -2.0, 3.7], [0.68, -1.1, 0], 1.7, 0], [at("nose", 4.2), [0.74, -1.55, 2.75], [0.5, -0.9, 0], 1.5, 0], [at("nose", 9.6), [0.74, -0.95, 2.2], [0.55, -0.3, 0], 1.35, 0], [at("nose", 13), [0.52, -0.3, 1.55], [0.35, 0.05, -0.3], 1.1, 0], [at("nose", 18), [0.47, -0.18, 1.32], [0.18, 0.22, -0.4], 1, 0],
      [at("unc", 2.6), [0.45, -0.12, 1.25], [0.0, 0.15, 0.1], 1, 0], [at("unc", 5.6), [0.45, -0.2, 1.05], [-0.1, -0.1, -0.3], 1, 0], [at("unc", 8), [0.55, -0.1, 1.45], [-0.25, -0.05, 0.35], 1.05, 30],
      [at("max", 1.6), [0.45, -0.2, 0.55], [-0.35, -0.3, -0.45], 0.9, 30], [at("max", 7.5), [0.48, -0.2, 0.42], [-0.5, -0.45, -0.75], 0.95, 30], [at("max", 12.6), [0.52, -0.08, 0.85], [-0.4, -0.2, -0.35], 1, 30],
      [at("ant", 1.2), [0.45, -0.02, 0.8], [0.12, 0.55, -0.4], 1, 0], [at("ant", 7), [0.4, 0.12, 0.66], [0.02, 0.85, -0.8], 1, 0], [at("ant", 10.8), [0.38, 0.2, 0.5], [0.05, 0.8, -1.0], 1, 0],
      [at("post", 0.6), [0.3, 0.2, 0.42], [0.42, 0.42, -1.1], 1, 0], [at("post", 3.2), [0.34, 0.24, 0.16], [0.4, 0.55, -1.2], 0.95, 0], [at("post", 7.2), [0.34, 0.45, -0.5], [0.2, 1.0, -2.0], 1, 0], [at("post", 12.6), [0.38, 0.72, -0.85], [0.02, 1.32, -2.1], 0.95, 0],
      [at("sph", 1.0), [0.4, 0.95, -0.92], [0.62, 1.2, -1.9], 0.95, 0], [at("sph", 5.6), [0.44, 0.98, -1.08], [0.7, 1.32, -2.05], 0.95, 0], [at("sph", 8.0), [0.5, 1.08, -1.3], [0.82, 1.5, -2.3], 0.85, 0], [at("sph", 13.1), [0.52, 1.02, -1.3], [0.62, 1.35, -2.6], 0.95, 0], [at("sph", 15.7), [0.62, 1.25, -2.0], [0.3, 1.38, -3.6], 1, 0], [at("sph", 24.1), [0.68, 1.28, -2.15], [0.42, 1.42, -3.6], 1, 0],
      [at("skull", 1.6), [0.45, 1.0, -1.7], [0.45, 2.0, -2.9], 0.95, 45], [at("skull", 5.6), [0.3, 0.9, -0.7], [0.18, 1.9, -1.7], 1, 45], [at("skull", 11), [0.24, 0.72, 0.12], [0.16, 1.85, -0.75], 0.95, 45],
      [at("front", 1.6), [0.34, 0.62, 0.1], [0.1, 1.5, 0.75], 0.95, 70], [at("front", 8), [0.32, 0.95, 0.15], [0.26, 2.3, 0.95], 1, 70], [at("front", 12), [0.3, 1.3, 0.42], [0.27, 2.7, 1.12], 1.1, 70]
    ].map(([t, p, l, li, a]) => [t, [...p, ...l, li, a]]);
    const along = (t) => { // smooth through the keys, no overshoot
      if (t <= P[0][0]) return P[0][1]; if (t >= P.at(-1)[0]) return P.at(-1)[1];
      const i = P.findIndex((k) => k[0] > t) - 1, [t0, a] = P[i], [t1, b] = P[i + 1], h = t1 - t0, s = (t - t0) / h, s2 = s * s, s3 = s2 * s;
      return a.map((x, j) => { const m = (q) => { if (q <= 0 || q >= P.length - 1) return 0; const l = (P[q][1][j] - P[q - 1][1][j]) / (P[q][0] - P[q - 1][0]), r = (P[q + 1][1][j] - P[q][1][j]) / (P[q + 1][0] - P[q][0]); return l * r <= 0 ? 0 : 2 * l * r / (l + r); }; return (2 * s3 - 3 * s2 + 1) * x + (s3 - 2 * s2 + s) * h * m(i) + (3 * s2 - 2 * s3) * b[j] + (s3 - s2) * h * m(i + 1); });
    };
    const path = (pts, k) => { const c = new T.CatmullRomCurve3(pts.map(V)); return c.getPointAt(clamp(k)).toArray(); };
    const lin = (t, a, b) => clamp((t - a) / (b - a)), bite = (t, f = 1) => 0.5 + 0.5 * Math.cos(t * 6.28 * f);
    // the instruments: [kind, from, to, tip(t), extras(t), where the shaft enters]
    const n = (id) => (x) => at(id, x), N = n("nose"), U = n("unc"), M = n("max"), A = n("ant"), B = n("post"), H = n("sph"), Q = n("skull"), F = n("front");
    const jig = (t, a) => [a * Math.sin(t * 5.1), a * Math.cos(t * 4.3), a * Math.sin(t * 3.7 + 1)], plus = (p, q) => p.map((x, i) => x + q[i]);
    const tools = [
      [5, N(11.2), N(14.2), (t) => [mix(0.5, 0.68, ramp(t, N(11.8), N(13.6))), 0.24, 0.62], () => ({}), [-0.36, -0.4]],
      [1, U(0.4), U(2.7), (t) => { const y = mix(1.1, -0.8, lin(t, U(0.9), U(2.5))), back = 0.62 * Math.pow(Math.max(0, 0.35 - y), 1.5) + 0.25 * ease((y - 0.5) / 0.7); return [-0.18, y + 0.03, 0.57 - back * 0.6]; } /* at the end of the cut */, () => ({}), [-0.34, -0.42]],
      [3, U(2.9), U(6.0), (t) => path([[0.06, -0.72, -0.2], [0.05, -0.1, 0.12], [0.08, 0.5, 0.2], [-0.02, 1.0, 0.25]], lin(t, U(3.2), U(5.4))), (t) => ({ open: bite(t, 1.3), held: 0.9 * (1 - bite(t, 1.3)) }), [-0.34, -0.42]],
      [5, M(1.0), M(3.4), (t) => [mix(0.05, -0.36, ramp(t, M(1.3), M(2.4))), -0.31, -0.49], () => ({}), [0.36, -0.42]],
      [3, M(3.7), M(8.0), (t) => { const k = lin(t, M(4.0), M(7.6)); return [-0.26 + 0.05 * bite(t, 1.2), mix(-0.34, -0.5, k) + 0.14 * k * Math.sin(t * 2.7), mix(-0.55, -1.0, k) + 0.2 * k * Math.cos(t * 2.7)]; }, (t) => ({ open: bite(t, 1.2), held: 0.8 * (1 - bite(t, 1.2)) }), [0.36, -0.42]],
      [2, A(0.5), A(9.6), (t) => { const k = lin(t, A(1.0), A(8.6)); return plus(path([[0.22, 0.45, 0.12], [0.2, 0.6, -0.1], [0.1, 1.05, -0.2], [0.24, 1.4, -0.5], [0.05, 1.3, -0.8], [0.2, 0.7, -0.9]], k), jig(t, 0.05)); }, () => ({}), [-0.32, -0.46]],
      [2, B(0.8), B(7.0), (t) => { const k = lin(t, B(2.2), B(6.6)); return plus(path([[0.46, 0.6, -1.0], [0.4, 0.6, -1.4], [0.3, 1.0, -1.7], [0.1, 1.35, -1.8], [0.35, 1.0, -1.95]], k), jig(t, 0.04)); }, () => ({}), [-0.32, -0.46]],
      [3, H(1.7), H(6.0), (t) => { const k = lin(t, H(2.2), H(5.7)); return [0.64 + 0.03 * Math.sin(t * 5), mix(0.98, 1.6, k), -1.62 - 0.32 * Math.abs(Math.sin(k * 7.8))]; }, (t) => ({ open: bite(t, 1.3), held: 0.8 * (1 - bite(t, 1.3)) }), [-0.34, -0.42]],
      [5, H(7.9), H(10.3), (t) => [0.89, 1.54, mix(-2.0, -2.32, ramp(t, H(8.3), H(9.5)))], () => ({}), [-0.2, -0.46]],
      [3, H(10.5), H(13.9), (t) => { const k = lin(t, H(10.8), H(13.6)); return [0.85 - 0.25 * k + 0.24 * k * Math.sin(t * 3), 1.45 - 0.2 * k + 0.26 * k * Math.cos(t * 3), -2.24 + 0.05 * bite(t, 1.4)]; }, (t) => ({ open: bite(t, 1.4), held: 0.7 * (1 - bite(t, 1.4)) }), [-0.34, -0.42]],
      [4, Q(2.2), Q(8.4), (t) => { const k = lin(t, Q(2.6), Q(8.0)); return [0.2 + 0.22 * Math.sin(t * 2.6), 1.78 + 0.02 * Math.cos(t * 5), mix(-2.0, -0.9, k)]; }, () => ({}), [-0.3, -0.5]],
      [4, F(1.8), F(8.4), (t) => { const k = lin(t, F(2.2), F(8.0)); return plus(path([[0.14, 1.25, 0.6], [0.05, 1.6, 0.75], [0.32, 1.95, 0.85], [0.2, 2.15, 1.0]], k), jig(t, 0.05)); }, () => ({}), [-0.3, -0.5]]
    ];
    const glows = [ // [index in scope.js, from, to]
      [10, N(4.4), N(6.8)], [9, N(7.0), N(9.0)], [11, N(9.0), N(10.8)], [1, N(14.0), N(16.2)], [2, N(16.0), N(18.3)], [0, U(6.4), U(11.4)], [0, M(8.4), M(13.0)], [2, A(0.4), A(1.8)], [4, A(5.4), A(11.0)], [3, B(0.2), B(3.0)], [9, B(0.2), B(3.0)],
      [12, H(0.3), H(2.4)], [8, H(15.1), H(24.3)], [7, H(16.3), H(24.3)], [5, Q(4.6), Q(8.4)], [6, Q(8.2), Q(11.8)]];
    const pts = { s_it: [0.32, -1.3, 1.25], s_mt: [0.72, 0.42, 1.02], s_sep: [1.18, -0.4, 0.9], s_unc: [0.02, 0.1, 0.42], s_bulla: [0.24, 0.3, 0.08], s_ost: [-0.32, -0.3, -0.5], s_nld: [-0.28, 0.05, 0.85], s_font: [-0.32, -0.5, -1.15], s_floor: [-0.32, 0.12, -0.35], s_lam: [-0.32, 0.65, -0.55], s_st: [0.66, 1.12, -1.6], s_bl: [0.12, 0.75, -1.05], s_mt2: [0.76, 0.0, -0.55], s_onodi: [-0.12, 1.45, -2.15], s_so: [0.9, 1.55, -2.27], s_ica: [0.2, 1.1, -3.55], s_opt: [0.06, 1.97, -3.3], s_iss: [1.28, 1.35, -3.1], s_roof: [0.35, 2.0, -1.35], s_aea: [0.2, 1.88, -0.8], s_agger: [0.0, 1.35, 0.7], s_fs: [0.24, 3.2, 1.35] };
    const BONE = { frontal: 0.16, ethmoid: 0.34, maxilla: 0.2, sphenoid: 0.22, vomer: 0.25, nasal_bones: 0.35, palatine: 0.2, inferior_concha: 0.5, septal_cartilage: 0.2, upper_lateral: 0.18, alar: 0.18, pituitary: 0.5, frontal_sinus: 0.55, sphenoid_sinus: 0.55, maxillary_sinus: 0.3, anterior_ethmoid: 0.7, middle_ethmoid: 0.7, posterior_ethmoid: 0.7 };
    const GLOW = { ica: 0xff5030, cn2: 0xffb040, ethmoidal_arteries: 0xff4020, orbit_contents: 0xc08040, nasolacrimal: 0x40ff90 };
    function frame(t) {
      K.light(t, tl.glow, GLOW, { fade: BONE, onTop: Object.keys(GLOW) });
      const k = ease((t - tl.nose[0] + 0.7) / 1.2) * (1 - ease((t - tl.risk[0] + 0.5) / 1.2));
      if (k <= 0) { scopeRod.visible = toolRod.visible = beam.visible = false; return { k: 0 }; }
      const c = along(t), pos = c.slice(0, 3), look = c.slice(3, 6), dir = V(look).sub(V(pos)).normalize(), g = {};
      for (const [i, a, b] of glows) g[i] = Math.max(g[i] || 0, during(t, a, b, 0.6));
      const tool = tools.find(([, a, b]) => t > a && t < b); let q = {};
      if (tool) { const [kind, a, b, tip, more, from] = tool, near = Math.min(ease((t - a) / 0.5), ease((b - t) / 0.45)), R = dir.clone().cross(Y).normalize(), Up = R.clone().cross(dir), away = V(pos).addScaledVector(R, from[0] * 1.1).addScaledVector(Up, from[1] * 1.1).addScaledVector(dir, -0.1); q = { tool: kind, tip: away.lerp(V(tip(t)), near).toArray(), from, ...more(t) }; }
      const up = ease((t - F(-0.7)) / 1.6);
      S.draw({ t, pos, look, up: [0, mix(1, 0.35, up), mix(0.0001, 0.95, up)], fov: 86, light: c[6], glow: g, blood: 0.32 * ramp(t, U(1), U(5)) * (1 - 0.5 * ramp(t, Q(2), Q(8))), ...q,
        steps: { Med: ramp(t, N(11.8), N(13.6)), Cut: lin(t, U(0.9), U(2.5)), Unc: lin(t, U(3.2), U(5.4)), Max: ramp(t, M(4.0), M(7.6)), Ant: ease(lin(t, A(1.0), A(8.6))), Post: ease(lin(t, B(2.2), B(6.6))), Sup: lin(t, H(2.2), H(5.7)), Sph: ramp(t, H(10.8), H(13.6)), Clean: lin(t, Q(2.6), Q(8.2)), Fro: lin(t, F(2.4), F(8.0)) } });
      // the model: scope, beam and instrument
      const nostril = [0.62, -2.45, 4.6], back = V(pos).sub(V(nostril)).normalize(), tail = V(nostril).addScaledVector(back, -5); scopeRod.visible = beam.visible = true; lay(scopeRod, tail, pos); beam.position.copy(V(pos)).addScaledVector(dir, 0.55); beam.quaternion.setFromUnitVectors(Y, dir.clone().negate());
      toolRod.visible = !!q.tool; if (q.tool) lay(toolRod, V(nostril).add(new T.Vector3(-0.2, -0.3, 0)).addScaledVector(back, -4), q.tip);
      scopeRod.material.opacity = k; toolRod.material.opacity = k; beam.material.opacity = 0.35 * k;
      const lens = P.filter((x) => x[0] <= t + 0.8).at(-1)?.[1][7] ?? 0;
      return { k, canvas: S.canvas, points: pts, project: S.project, lens: `${lens}° scope` };
    }
    return { frame };
  };
  const points = () => ({ f_cribriform: [0.92, 2.8, -0.02], f_lamina: [-0.3, 1.0, -0.6], f_aef: [0.1, 2.08, -0.8] });
  window.FILM_SCENE = { build, points };
})();
