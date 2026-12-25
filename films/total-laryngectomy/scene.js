// Total laryngectomy, as it happens on the app's larynx model. The jaw muscles, jaw,
// submandibular glands and sternomastoids come from the lateral neck model (same body, moved
// into place). The pharynx, the tumour and the stoma are drawn for the film.
// Field: a to the patient's left, b up towards the chin, h out of the neck (centimetres).
(() => {
  const build = (tl) => {
    const K = FILM_KIT(), { T, v, V, clamp, mix, ease, ramp, during, deform, hold, clips } = K;
    K.setup(["laryngopharynx", "ebsln"]); v.layerVisible.tissue = false; v.refresh();
    const F = K.frame([0, 0, 0], [1, 0, 0], [0, -0.35, 0.937]), W = (a, b, h) => F.from(a, b, h), dir = (a, b, h) => W(a, b, h).toArray(), P3 = (l) => l.map((q) => V(q).toArray());
    const M = K.meshes, loan = (id) => window.BORROWED[id]; window.BORROWED.mandible = window.BORROWED.mandible.sort((x, y) => y.geometry.attributes.position.count - x.geometry.attributes.position.count).slice(0, 1); /* no teeth */ for (const l of Object.values(window.BORROWED)) for (const m of l) { m.castShadow = m.receiveShadow = true; Object.assign(m.material, { transparent: false, opacity: 1, depthWrite: true }); K.group.add(m); m.updateWorldMatrix(true, false); }

    // ---- skin, and everything kept under it ----
    const H0 = K.heights(F, [...["sternohyoid", "thyroid", "hyoid", "omohyoid"].flatMap((id) => M(id)), ...["scm", "mandible", "digastric", "mylohyoid", "smg", "sternum", "clavicle"].flatMap(loan)], { size: 11, step: 0.35, blur: 24, grow: 1, floor: 0 }), H = (a, b) => { const c = 2.2 + 0.24 * Math.log(1 + Math.exp((b - 2.4) / 0.4)) + 0.3 * Math.log(1 + Math.exp((-2.4 - b) / 0.67)), x = (c - H0(a, b)) / 0.2; return x > 12 ? H0(a, b) : c - 0.2 * Math.log(1 + Math.exp(x)); };
    const skin = K.skin(F, H, { line: [[-4.7, 0.6], [-4.0, -1.8], [-2.7, -3.7], [-1.2, -4.45], [0, -4.6], [1.2, -4.45], [2.7, -3.7], [4.0, -1.8], [4.7, 0.6]], ends: [-4.7, 4.7], open: [8.1, 0.75], reach: [10.5, 3], win: { a: 0, b: -0.9, ra: 5.9, rb: 5.3 }, square: 4.4, spread: 0.5, lift: 0.4, thick: 0.55, stitches: 24 });
    const under = (a, b, h) => { const c = H(a, b) - 0.14 - 2.2 * ease((Math.max(Math.abs(a) / 5.9, Math.abs(b + 0.9) / 5.3) - 0.92) / 0.2), x = (c - h) / 0.16; return x > 12 ? h : c - 0.16 * Math.log(1 + Math.exp(x)); }, press = (m) => deform(m, (p) => { const [a, b, h] = F.to(p); p.copy(W(a, b, under(a, b, h))); })(1);
    for (const id of v.structures.keys()) if (!v.hidden.has(id)) M(id).forEach(press); Object.values(window.BORROWED).flat().forEach(press);
    K.bed(F, (a, b) => Math.min(-2.05 - 0.37 * b + 0.1 * Math.abs(a), H(a, b) - 1.2), [-7, 7, -8, 6.5], 0x7e2a26, { n: 120 });
    const scm = loan("scm").map((m) => { const c = m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox), s = Math.sign(c.getCenter(new T.Vector3()).x + m.position.x); return deform(m, (p, k) => { p.x += s * 1.1 * k * Math.exp(-(((p.y + 2.2) / 4.6) ** 4)); const [a, b, h] = F.to(p); p.copy(W(a, b, under(a, b, h + 0.02) - 0.12 * k)); }); });

    M("vertebrae").forEach((m) => { m.position.z -= 0.3; });
    // ---- the specimen: everything that leaves with the larynx ----
    const BEV = new T.Vector3(0, 1, 0.55), CUT = -3.35, bev = BEV.toArray(), un = bev.map((x) => -x);
    const spec = [], take = (m) => { spec.push([m, m.position.clone(), m.quaternion.clone()]); return m; };
    ["hyoid", "thyroid_cartilage", "cricoid", "arytenoids", "epiglottis", "thyrohyoid_membrane", "cricothyroid_membrane", "quadrangular_membrane", "pca", "lca", "interarytenoid", "thyroarytenoid", "cricothyroid", "thyrohyoid", "vocal_folds", "vestibular_folds"].flatMap((id) => M(id)).forEach(take);
    const trachUp = M("trachea").map((m) => { const low = K.copy(m); K.cuttable(m).plane(un, -CUT); K.cuttable(low).plane(bev, CUT); take(m); return low; });
    const strapCut = { sternohyoid: -4.6, sternothyroid: -4.5, omohyoid: -2.75 }, stubs = [], squash = [];
    for (const [id, y] of Object.entries(strapCut)) for (const m of M(id)) { const low = K.copy(m), top = id === "sternothyroid" ? 0 : 1.7; K.cuttable(m).plane([0, -1, 0], -y); K.cuttable(low).plane([0, 1, 0], y); stubs.push(deform(low, (p, k) => { p.y -= 0.55 * k * ease((p.y + 8) / 4); p.z -= 0.15 * k; })); squash.push(deform(m, (p, k) => { if (p.y < top) { const d = top - p.y; p.y = top - d * (1 - (id === "sternothyroid" ? 0.97 : 0.68) * k); p.z += 0.12 * k * Math.min(1, d); } })); take(m); }
    const lobeR = M("thyroid")[0], lobeL = K.copy(lobeR); K.cuttable(lobeR).plane([1, 0, 0], 0.34); K.cuttable(lobeL).plane([-1, 0, 0], -0.34); for (const m of [lobeR, lobeL]) m.material.color.lerp(new T.Color(0xd06a58), 0.5); const lobeOff = deform(lobeL, (p, k) => { p.x += 1.15 * k * ease((p.x + 0.1) / 0.8) + 0.25 * k; p.y = mix(p.y, -1.1, 0.72 * k * (1 - ease((p.x - 1.6) / 0.9))); p.z -= 0.35 * k * ease((p.z + 0.5) / 2); }), lobeGap = deform(lobeR, (p, k) => { p.x -= 0.22 * k * Math.exp(-(((p.x - 0.34) / 0.35) ** 2)); }); take(lobeR);
    const tumour = new T.Mesh(new T.SphereGeometry(0.4, 48, 36), K.mat({ color: 0xc98f74, roughness: 0.55, clearcoat: 0.3 })); { const p = tumour.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 + 0.35 * K.lobules(p.getX(i) + 3, p.getY(i) + p.getZ(i) * 0.9, 0.17); p.setXYZ(i, p.getX(i) * f * 0.85, p.getY(i) * f * 0.7, p.getZ(i) * f * 1.1); } tumour.material.emissive.setHex(0x3a160c); tumour.geometry.computeVertexNormals(); tumour.scale.setScalar(1.2); tumour.position.set(-0.4, -0.12, 0.1); tumour.castShadow = tumour.receiveShadow = true; K.group.add(tumour); take(tumour); }
    // turn about the long axis, lift of the lower end, tilt of the upper end, delivery
    const X = new T.Vector3(1, 0, 0), Yv = new T.Vector3(0, 1, 0), C1 = V([0, 3.0, -0.5]), C2 = V([0, -1.6, -0.9]), Mx = new T.Matrix4(), R = new T.Matrix4(), S = new T.Matrix4(), about = (ax, ang, c) => { R.makeRotationAxis(ax, ang); S.makeTranslation(-c.x, -c.y, -c.z); R.multiply(S); S.makeTranslation(c.x, c.y, c.z); return S.multiply(R).clone(); };
    const pose = (turn, low, top, out) => { Mx.identity().premultiply(about(Yv, turn, V([0, 0, -0.6]))).premultiply(about(X, -low, C1)).premultiply(about(X, top, C2)); S.makeTranslation(1.2 * out, 1.5 * ease((top - 0.95) / 0.55) - 1.5 * out * out, 9 * out + 0.7 * ease(top / 0.8)); Mx.premultiply(S); const q = new T.Quaternion().setFromRotationMatrix(Mx); for (const [m, p0, q0] of spec) { m.position.copy(p0).applyMatrix4(Mx); m.quaternion.copy(q).multiply(q0); } };

    // ---- the pharynx: a tube round the back of the larynx, open in front until it is closed ----
    const NU = 72, NV = 110, Y0 = -7, Y1 = 3.5, ph = new T.Mesh(new T.BufferGeometry(), K.mat({ vertexColors: true, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.35 })), zc = (y) => mix(-0.98, -1.5, ease((-1.4 - y) / 1.1)) - 0.12 * Math.max(0, -3 - y), rz = (y) => mix(0.4, 0.26, ease((-1.4 - y) / 1.1)), rx = (y) => mix(0.95, 0.72, ease((-1.4 - y) / 1.1)), rise = (y) => 1.35 * ease((y - 2.2) / 1.1);
    const tube = (u, y) => [rx(y) * (1 + 0.5 * ease((y - 2.2) / 1.1)) * Math.sin(u * Math.PI * (y < -2.2 ? 1 : 0.985)), y, zc(y) - rz(y) * Math.cos(u * Math.PI * (y < -2.2 ? 1 : 0.985)) + rise(y) * ease((Math.abs(u) - 0.5) / 0.5)];
    { const n = (NU + 1) * 2, idx = []; for (let j = 0; j < NV; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); } const g = ph.geometry; g.setIndex(idx); g.setAttribute("position", new T.BufferAttribute(new Float32Array((NV + 1) * n * 3), 3)); const col = new Float32Array((NV + 1) * n * 3), c = new T.Color(); for (let j = 0; j <= NV; j++) for (let i = 0; i < n; i++) { c.set(i <= NU ? 0xe39a92 : 0xa8443a).multiplyScalar(0.94 + 0.1 * K.hash(i >> 1, j >> 1)); col.set([c.r, c.g, c.b], (j * n + i) * 3); } g.setAttribute("color", new T.BufferAttribute(col, 3)); ph.castShadow = ph.receiveShadow = true; ph.frustumCulled = false; K.group.add(ph); }
    const q = new T.Vector3(), q2 = new T.Vector3(); let phKey = "";
    // free: how far down the mucosa has been cut from the larynx (y); strip: left piriform mucosa pushed off the lamina; shut: closed from below up to this y
    const pharynx = (free, strip, shut, key) => {
      const k = [free, strip, shut, key].map((x) => x.toFixed(3)).join(); if (k === phKey) return; phKey = k; const P = ph.geometry.attributes.position, n = (NU + 1) * 2, ring = [];
      for (let j = 0; j <= NV; j++) {
        const y = mix(Y0, Y1, j / NV), c = Math.max(ease((-1.2 - y) / 1.1), ease((shut - y) / 0.7)), rel = ease((y - free) / 0.7);
        for (let i = 0; i <= NU; i++) {
          const u = i / NU * 2 - 1, m = Math.abs(u), o = tube(u, y), wide = 1.68 * (1 - 0.18 * ease((y - 2.4) / 1)); q.set(wide * Math.sin(1.25 * u) / Math.sin(1.25), y, -1.3 + 0.72 * Math.pow(m, 2.4));
          const hang = (1 - rel) * ease((m - 0.55) / 0.45) * (1 - c); if (hang > 0) { const st = u > 0 ? strip : 0; q2.set(Math.sign(u) * mix(1.5, 2.0, st), y, mix(-0.15, -1.45, st) - (y < -0.5 ? 0.5 * ease((-0.5 - y) / 0.8) : 0)).applyMatrix4(Mx); q.lerp(q2, hang); }
          else q.z += 0.04 * Math.sin(y * 7 + u * 3) * m * (1 - c);
          q.lerp(q2.set(o[0], o[1], o[2]), c); ring[i] = [q.x, q.y, q.z];
        }
        for (let i = 0; i <= NU; i++) { const a = ring[Math.max(0, i - 1)], b = ring[Math.min(NU, i + 1)], e = ring[i], tx = b[0] - a[0], tz = b[2] - a[2], l = Math.hypot(tx, tz) || 1, th = 0.13; P.setXYZ(j * n + i, e[0], e[1], e[2]); P.setXYZ(j * n + (n - 1 - i), e[0] + tz / l * th, e[1], e[2] - tx / l * th); }
      }
      P.needsUpdate = true; ph.geometry.computeVertexNormals();
    };
    // the constrictors: on the larynx until cut, then lying back, at the end closed over the tube
    const far = new Float32Array(60).fill(0.3), bin = (y) => clamp(Math.round((y + 3) * 6), 0, 59); M("constrictors").forEach((m) => { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); for (let d = -2; d <= 2; d++) { const k = clamp(bin(q.y) + d, 0, 59); far[k] = Math.max(far[k], Math.abs(q.x)); } } }); const wide = (y) => { const f = (y + 3) * 6, i = clamp(Math.floor(f), 0, 58); return mix(far[i], far[i + 1], clamp(f - i)); };
    const constr = M("constrictors").map((m) => deform(m, (p, turn, low, top, out, cut, wrap) => {
      const m0 = Math.abs(p.x); if (p.y < 4) p.z = mix(p.z, Math.min(p.z, -1.5), 1 - ease((m0 - 1.35) / 0.5)); const w = ease((m0 - 0.9) / 1.1) * (1 - cut); if (cut > 0) { const e = cut * ease((m0 - 1.2) / 0.9); p.x -= Math.sign(p.x) * 0.25 * e; p.z = mix(p.z, Math.min(p.z, -1.15), cut * ease((3.4 - p.y) / 1.5)) - 0.2 * e; }
      if (w > 0) { q.copy(p).applyMatrix4(Mx); p.lerp(q, w); }
      if (wrap > 0) { const f = wrap * ease((p.y + 2.2) / 0.5) * ease((2.7 - p.y) / 0.7); if (f > 0) { const s = Math.sign(p.x) || 1, y = p.y, a = clamp(m0 / wide(y)) * Math.PI * 0.985; q.set(s * (rx(y) + 0.24) * Math.sin(a), y, zc(y) - (rz(y) + 0.24) * Math.cos(a)); p.lerp(q, f); } }
    }));

    // ---- trachea, stoma ----
    const stumpTo = (p, k) => { const w = ease((p.y + 6.4) / 2.6) * k; p.y -= 1.7 * w; p.z += 0.75 * w; }, stump = trachUp.map((m) => deform(m, stumpTo));
    const back = new T.Mesh(new T.PlaneGeometry(1.7, 3.9, 30, 50), K.mat({ color: 0xd98f86, roughness: 0.4, clearcoat: 0.5 })); { const p = back.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), k = (p.getY(i) + 1.95) / 3.9, y = mix(-6.4, -2.5 - 0.35 * (x / 0.85) ** 2, k); p.setXYZ(i, x, y, zc(y) + rz(y) + 0.2 + 0.32 * (x / 0.85) ** 2 + 0.012 * Math.sin(y * 16)); } back.geometry.computeVertexNormals(); back.castShadow = back.receiveShadow = true; K.group.add(back); stump.push(deform(back, stumpTo)); } // the soft back wall, which the model's trachea lacks
    const front = (y) => zc(y) + rz(y) + rise(y), stomaB = -4.62, stomaP = W(0, stomaB, H(0, stomaB) + 0.4), out = V(dir(0, 0, 1));
    skin.sheets.forEach((m) => m.geometry.setAttribute("rest", m.geometry.attributes.position)); const hole = skin.sheets.map((m) => K.cuttable(m));
    const stoma = new T.Group(); { const pink = K.mat({ color: 0xcf7d72, roughness: 0.4, clearcoat: 0.5, side: T.DoubleSide }), ring = new T.Mesh(new T.TorusGeometry(0.72, 0.13, 20, 64), pink), well = new T.Mesh(new T.CylinderGeometry(0.72, 0.62, 2.2, 48, 12, true), pink), dark = new T.Mesh(new T.CircleGeometry(0.66, 40), K.mat({ color: 0x250908, roughness: 0.9 })); well.rotation.x = Math.PI / 2; well.position.z = -1.1; dark.position.z = -2.0; stoma.add(ring, well, dark); for (let i = 0; i < 4; i++) { const r = new T.Mesh(new T.TorusGeometry(0.68 - i * 0.015, 0.045, 10, 48), pink); r.position.z = -0.35 - i * 0.38; stoma.add(r); } for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, c = new T.CatmullRomCurve3([0.62, 0.78, 0.95].map((r, k) => new T.Vector3(r * Math.cos(a), r * Math.sin(a), k === 1 ? 0.17 : 0.06))), s = new T.Mesh(new T.TubeGeometry(c, 8, 0.024, 6), K.mat({ color: 0x1d2a44, roughness: 0.4 })); stoma.add(s); } stoma.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); stoma.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), out); stoma.position.copy(stomaP); K.group.add(stoma); }
    const mark = new T.Mesh(new T.TorusGeometry(0.72, 0.03, 8, 60), K.mat({ color: 0x2a2f7a, roughness: 0.6 })); mark.quaternion.copy(stoma.quaternion); mark.position.copy(stomaP).addScaledVector(out, 0.02); { const p = mark.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = stomaB + p.getY(i); p.setZ(i, p.getZ(i) + H(a, b) - H(0, stomaB)); } } K.group.add(mark);
    const tube1 = K.tube([[0, -6, -0.85], [0, -4.6, -0.5], [0, -3.5, -0.2], [0.1, -3.2, 0.8], [0.5, -4.2, 2.6], [1.2, -6.2, 4.6], [1.8, -8.6, 6]], 0.36, 0.36, 0xdfe8ea, { roughness: 0.2, transparent: true, opacity: 0.85 });

    // ---- sutures, voice prosthesis, myotomy ----
    const ties = [], stitch = (a, b) => { const m = K.tube([a, V(a).lerp(V(b), 0.5).add(V([0, 0, 0.07])).toArray(), b], 0.026, 0.026, 0x23407a, { roughness: 0.4 }); m.visible = false; return m; };
    for (let y = -1.3; y < 2.5; y += 0.24) ties.push(stitch([-0.17, y - 0.03, front(y) + 0.02], [0.17, y + 0.03, front(y) + 0.02])); const TIE1 = ties.length;
    for (let i = 0; i < 9; i++) { const u0 = 0.98 - Math.abs(i - 4) * 0.075, s = Math.sign(i - 4) || 1, [x, , z] = tube(s * u0, 2.85); ties.push(stitch([x, 2.72, z - 0.02], [x, 3.02, z + 0.06])); }
    const ties2 = []; for (let y = -1.5; y < 2.2; y += 0.3) { const z = zc(y) + rz(y) + 0.27; ties2.push(stitch([-0.2, y - 0.03, z], [0.2, y + 0.03, z])); }
    const TEP = [0, -2.95, zc(-2.95) + rz(-2.95) + 0.27], valve = new T.Group(); { const w = K.mat({ color: 0xf2efe6, roughness: 0.3, clearcoat: 0.5 }), a = new T.Mesh(new T.TorusGeometry(0.17, 0.05, 12, 36), w), b = new T.Mesh(new T.CircleGeometry(0.15, 30), K.mat({ color: 0x5b6f8c, roughness: 0.4 })); b.position.z = -0.03; valve.add(a, b); valve.traverse((o) => { if (o.isMesh) o.castShadow = true; }); valve.rotation.x = -0.35; K.group.add(valve); }
    const slit = new T.Mesh(new T.SphereGeometry(1, 40, 30), K.mat({ color: 0xf0b8ae, roughness: 0.3, clearcoat: 0.6 })); { const y = -2.5, o = tube(0.72, y); slit.position.set(o[0] + 0.07, y, o[2] + 0.11); slit.castShadow = slit.receiveShadow = true; K.group.add(slit); }

    // ---- suprahyoid muscles, vessels and nerves ----
    const supra = ["digastric", "mylohyoid"].flatMap(loan).map((m) => deform(m, (p, k) => { const w = Math.exp(-(((p.x) / 2.3) ** 4)) * ease((p.z - 0.9) / 0.6) * (1 - ease((p.z - 2.2) / 2.6)); p.y += 0.5 * k * w; p.z += 0.75 * k * w; }));
    const mid = (id, s) => { const m = M(id), all = []; m.forEach((x) => { const p = x.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) { q.fromBufferAttribute(p, i).applyMatrix4(x.matrixWorld); if (q.x * s > 0) all.push(q.toArray()); } }); return all; };
    const near = (id, s, f) => mid(id, s).reduce((b, p) => (f(p) < f(b) ? p : b)), PED = [1, -1].map((s) => ({ s, a: near("superior_laryngeal_artery", s, (p) => Math.abs(Math.abs(p[0]) - 2.25)), n: near("sln", s, (p) => (p[1] > 3 ? 9 : 0) + Math.abs(Math.abs(p[0]) - 2.1)) })), pedCut = ["superior_laryngeal_artery", "sln"].map((id) => M(id).map((m) => K.cuttable(m)));
    const pedClip = PED.map((x) => clips([[V(x.a).add(V([x.s * 0.22, 0, -0.05])).toArray(), [x.s, 0.2, 0]], [V(x.a).add(V([-x.s * 0.2, 0, 0.05])).toArray(), [x.s, 0.2, 0]]], 0.85));
    const rln = ["rln_left", "rln_right"].flatMap((id) => M(id)).map((m) => K.cuttable(m));

    // ---- instruments ----
    const knife = K.scalpel(1.05), scis = K.jaws("scissors", 0.95), hae = K.jaws("clamp", 0.95), forc = K.jaws("forceps", 1), hook = K.retractor(0.55, 0.7), elev = K.sucker(1); hook.traverse((o) => { if (o.isMesh) { o.material.metalness = 0.25; o.material.color.setHex(0xaeb5bd); o.material.emissive.setHex(0x343a42); } });
    const drains = [-1, 1].map((s) => K.tube([[s * 1.7, 1.4, -0.6], [s * 1.9, -0.6, -0.4], [s * 2.3, -2.4, 0.5], ...[[s * 3.3, -4.2, H(s * 3.3, -4.2) + 0.55], [s * 4.1, -5.3, H(s * 4.1, -5.3) + 0.7], [s * 4.8, -7, H(s * 4.8, -7) + 1]].map((x) => W(...x).toArray())], 0.14, 0.14, 0xe9ecef, { roughness: 0.25, transparent: true, opacity: 0.92 }));
    const at = (id) => (x) => tl[id][0] + x, I = at("incise"), A = at("flaps"), G = at("gland"), U = at("supra"), N = at("constr"), Q = at("trachea"), E = at("enter"), J = at("voice"), C = at("close"), Z = at("stoma"), D = at("risk");
    const lin = (t, a, b) => clamp((t - a) / (b - a)), bite = (t, f = 1) => 0.5 + 0.5 * Math.cos(t * 6.283 * f), step = (t, x0, L) => L.reduce((x, [a, b, y]) => mix(x, y, ramp(t, a, b)), x0);
    const GLOW = { cca: 0xff2020, ijv: 0x3050ff, vagus: 0xffb020, sln: 0xffb020, superior_laryngeal_artery: 0xff2020, hyoid: 0x806020, thyroid: 0x903020 };
    const place = (p) => V(p).applyMatrix4(Mx);

    function frame(t) {
      const over = ramp(t, D(-0.6), D(0.6)), cut = lin(t, I(1.2), I(8.6)), shut = ramp(t, Z(0.2), Z(2.4)), open = Math.max(ramp(t, A(0.5), A(5.4)) * (1 - shut), over);
      skin.set(cut, open, over > 0 ? 0 : lin(t, Z(2.6), Z(5.8))); hold(knife, skin.point(cut), dir(0.45, -0.75, 0.7), during(t, I(0.4), I(9), 0.6));
      const st = over > 0 ? 0 : ramp(t, Z(1.6), Z(2.8)); stoma.visible = st > 0.02; stoma.position.copy(stomaP).addScaledVector(out, -0.5 * (1 - st)); hole.forEach((c) => c.ball(0, stomaP.toArray(), 0.74 * st)); if (st > 0) skin.threads.forEach((m, i) => { const x = mix(-4.7, 4.7, (i + 0.5) / 24); if (Math.abs(x) < 1.0) m.visible = false; }); trachUp.forEach((m) => { m.userData.off = st > 0.6; }); back.visible = st < 0.6; mark.visible = t > I(9.6) && t < A(0.6);
      // the larynx
      const turn = step(t, 0, [[N(0.3), N(2.2), -0.75], [N(16.4), N(18), 0]]), low = step(t, 0, [[Q(5), Q(6.8), 0.22], [Q(9.8), Q(13.4), 0.46], [E(0.3), E(2.2), 0.06]]), top = step(t, 0, [[E(2.6), E(9.8), 0.95], [E(9.8), E(11.6), 1.5]]), away = ramp(t, E(16.6), E(18.8)), gone = away > 0.98 || over > 0;
      pose(turn, low, top, away); for (const [m] of spec) m.userData.off = gone;
      tumour.visible = !gone; const s = ramp(t, A(11.6), A(13.6)); stubs.forEach((f) => f(s)); squash.forEach((f) => f(s)); lobeGap(ramp(t, G(1.6), G(2.6))); lobeOff(step(t, 0, [[G(1.6), G(2.6), 0.18], [G(9.4), G(14.2), 1]]));
      supra.forEach((f) => f(ramp(t, U(6.4), U(10.6)))); scm.forEach((f) => f(open));
      const cCut = ramp(t, N(2.6), N(6.8)); constr.forEach((f) => f(turn, low, top, away, cCut, ramp(t, C(7.0), C(9.6))));
      const free = step(t, 3.6, [[E(3.4), E(6.2), 2.6], [E(11), E(16.4), -2.4]]), strip = ramp(t, N(8.4), N(15.4)), closed = t < C(0) ? -9 : step(t, -2.4, [[C(0.8), C(5.6), 3.0], [C(5.4), C(7.2), 4.4]]); pharynx(free, strip, closed, turn + 3 * low + 7 * top + 11 * away);
      ties.forEach((m, i) => { m.visible = t > (i < TIE1 ? C(1.4 + 4.0 * i / TIE1) : C(5.8 + 1.3 * (i - TIE1) / 9)) && t < (over > 0 ? D(20) : Z(3)) && !(i < TIE1 && t > C(8.2)); });
      ties2.forEach((m, i) => { m.visible = t > C(9.6 + 2.6 * i / ties2.length) && t < (over > 0 ? D(20) : Z(3)); });
      // vessels, nerves
      pedCut.forEach((l, k) => l.forEach((c) => PED.forEach((x, i) => { c.ball(i, k ? x.n : x.a, 0.13 * ramp(t, U(17.4 + i * 1.4), U(17.7 + i * 1.4))); c.ball(2 + i, [x.s * 1.45, 1.1, 0.1], 1.0 * ramp(t, N(0), N(0.3))); }))); pedClip.forEach((c, i) => c.set(ramp(t, U(15 + i * 1.2), U(15.4 + i * 1.2)) * (gone ? 0 : 1))); pedClip.forEach((c) => { c.list[1].visible = c.list[1].visible && t < N(0.1); });
      rln.forEach((c) => c.plane(t > Q(8) ? [0, 1, 0] : [0, 0, 0], -3.6));
      // trachea
      const up = Math.max(ramp(t, J(9), J(11)) * 0.35, ramp(t, C(9.6), C(12))); stump.forEach((f) => f(up)); tube1.visible = t > Q(7) && t < J(0.2); tube1.material.opacity = 0.85 * ramp(t, Q(7), Q(8)) * (1 - ramp(t, J(-0.6), J(0.1)));
      const vk = ramp(t, J(5.6), J(7.4)); valve.visible = vk > 0.01 && (t < Z(2.4) || over > 0); { const p = V(TEP); stumpTo(p, up); p.z += 5 * (1 - vk); valve.position.copy(p); }
      const my = ramp(t, J(10), J(14.6)); slit.visible = my > 0.01; slit.scale.set(0.2 * my + 0.02, 0.5 * Math.min(1, my * 1.6), 0.09);
      drains.forEach((m) => { m.visible = t > Z(-0.1) && t < Z(6.2) + 60 && over === 0; m.material.opacity = 0.92 * ramp(t, Z(-0.1), Z(0.8)); });

      // ---- instruments ----
      let sT = V([0, 0, 3]), sD = dir(0.4, -0.5, 0.8), sS = 0, hT = V([0, 0, 3]), hD = dir(-0.45, -0.6, 0.75), hS = 0, fT = V([0, 0, 3]), fD = dir(-0.6, 0.1, 0.8), fS = 0, eT = V([0, 0, 3]), eS = 0;
      const useS = (a, b, p, d) => { const w = during(t, a, b, 0.5); if (w > 0) { sT = V(p); if (d) sD = d; sS = w; } }, useH = (a, b, p, d) => { const w = during(t, a, b, 0.5); if (w > 0) { hT = V(p); if (d) hD = d; hS = w; } }, useF = (a, b, p, d) => { const w = during(t, a, b, 0.6); if (w > 0) { fT = V(p); if (d) fD = d; fS = w; } };
      { const b = mix(-4, 2.6, lin(t, A(0.8), A(5))), a = 2.4 * Math.sin((t - A(0)) * 1.1); useS(A(0.4), A(5.4), W(a, b, H(a, b) + 0.1), dir(0.2, -0.8, 0.6)); }
      { const k = lin(t, A(9.4), A(12)), x = mix(-2.2, 2.2, k); useS(A(8.6), A(12.4), [x, -4.5, 1.25 - 0.1 * Math.abs(x)], dir(0.3, -0.75, 0.65)); }
      useH(G(0.2), G(1.4), [0.33, -2.0, 1.2], dir(-0.3, -0.7, 0.7)); useS(G(1.2), G(2.9), [0.34, -2.0, 1.2], dir(0.35, -0.65, 0.7)); { const k = lin(t, G(9.4), G(14.2)); useS(G(9), G(14.6), [mix(0.5, 1.5, k), mix(-1.8, -0.6, 0.5 + 0.5 * Math.sin(t * 1.4)), mix(1.0, 0.4, k)], dir(0.5, -0.5, 0.75)); useF(G(9), G(14.8), [mix(1.0, 2.2, k), -1.4, mix(0.95, 0.5, k)], dir(0.85, -0.1, 0.5)); }
      { const x = 1.9 * Math.sin(lin(t, U(0.8), U(10.6)) * Math.PI * 2 - Math.PI / 2); useS(U(0.4), U(11), [x, 2.75 - 0.05 * x * x, 2.35 - 0.28 * x * x], dir(0.25, 0.35, 0.85)); }
      { const i = t < U(16.6) ? 0 : 1; useH(U(12.2), U(15.2), V(PED[0].a).add(V([0.1, 0, 0.1])), dir(0.75, -0.25, 0.65)); useS(U(16.6), U(20.2), t < U(18.4) ? PED[0].a : PED[1].a, dir(t < U(18.4) ? 0.7 : -0.7, -0.3, 0.65)); }
      { const y = mix(1.8, -1.4, lin(t, N(2.6), N(6.6))); useS(N(2.2), N(7), place([2.1, y, -1.15 - 0.05 * y]), dir(0.75, -0.3, 0.6)); useF(N(0.2), N(17.4), place([-1.2, 1.4, 1.2]), dir(-0.75, 0.25, 0.6)); const yy = 0.4 + 1.1 * Math.sin((t - N(8)) * 1.1); eS = during(t, N(7.8), N(16.2), 0.6); eT = place([1.55, yy, mix(-0.9, -0.2, 0.5 + 0.5 * Math.sin(t * 2.3))]); }
      { const x = mix(-1.0, 1.0, lin(t, Q(1.2), Q(4.4))); if (during(t, Q(0.4), Q(4.9), 0.5) > 0) hold(knife, [x, CUT - 0.55 * (0.25 - 0.3 * x * x) + 0.02, 0.28 - 0.35 * x * x], dir(0.45, -0.55, 0.75), during(t, Q(0.4), Q(4.9), 0.5)); }
      { const y = mix(-3.1, -1.7, lin(t, Q(9.8), Q(13.6))); useS(Q(9.6), Q(14), [0.3 * Math.sin(t * 2), y, -0.95], dir(0.35, -0.75, 0.6)); useF(Q(4.6), E(1.4), place([-0.3, -3.0, 0.1]), dir(-0.5, 0.35, 0.8)); }
      { const x = 0.9 * Math.sin((t - E(3)) * 1.3); useS(E(2.4), E(6.4), [x, 3.1, 1.0 - 0.3 * x * x], dir(0.3, -0.5, 0.8)); useF(E(4.6), E(16.8), place([0, 2.95, 0.75]), dir(-0.3, 0.3, 0.9)); const y = mix(2.4, -1.6, lin(t, E(11), E(16))), sd = Math.floor((t - E(11)) / 1.3) % 2 ? -1 : 1; useS(E(10.8), E(16.4), [sd * 1.45, y, -0.55], dir(0.45 * sd, -0.45, 0.8)); }
      useH(J(1), J(5.2), V(TEP).add(V([0, 0, 0.1 - 0.5 * ramp(t, J(2), J(3.4))])), dir(0.1, -0.55, 0.8)); useS(J(9.4), J(15), V(slit.position).add(V([0, mix(0.4, -0.4, lin(t, J(10), J(14.4))), 0.08])), dir(0.6, -0.4, 0.75));
      { const y = clamp(mix(-1.3, 2.5, lin(t, C(1.4), C(5.4)))); const k = lin(t, C(1.4), C(5.4)), yy = mix(-1.3, 2.5, k); useH(C(0.8), C(5.8), [0.15 + 0.12 * Math.sin(t * 5), yy, front(yy) + 0.1], dir(0.45, -0.6, 0.75)); useH(C(5.8), C(7.4), [mix(-1, 1, lin(t, C(5.9), C(7.2))), 2.95, 0.55], dir(0.35, -0.7, 0.7)); }
      hae.open(0.4 * bite(t, 0.8)); hold(hae, hT, hD, hS, 0.4); scis.open(0.55 * bite(t, 1)); hold(scis, sT, sD, sS, 0.4); forc.open(0.2); hold(forc, fT, fD, fS); hold(elev, eT, dir(0.7, -0.35, 0.65), eS);
      hold(hook, W(0, 3.0, 2.2), dir(0.1, 0.75, 0.7), during(t, U(-0.4), U(11.2), 0.7), -Math.PI / 2);
      K.light(t, tl.glow, GLOW, { onTop: ["vagus"] });
    }
    const pt = (x) => V(x).toArray(), sp = (x) => { pose(-0.75, 0, 0, 0); return place(x).toArray(); }, tilt = (x) => { pose(0, 0.06, 1.5, 0); return place(x).toArray(); }, wh = (id, s, f) => near(id, s, (p) => Math.abs(f(p)));
    window.LARYNX_PTS = { l_inc: skin.point(0.62).toArray(), l_mark: W(0.6, stomaB - 0.4, H(0.6, stomaB - 0.4) + 0.45).toArray(), l_strap: [0.9, -2.6, 1.15], l_strapL: [-0.8, -0.2, 1.75], l_isth: [0.3, -1.9, 1.3], l_lobeR: [-1.3, -1.0, 0.85], l_lobeL: [2.35, -1.2, 0.35], l_hyoid: [0.9, 1.75, 2.2], l_supra: [0.7, 2.3, 3.4], l_ped: PED[0].a, l_sln: PED[0].n, l_lam: sp([2.05, 0.3, -0.7]), l_con: [1.49, 0.6, -1.08], l_pir: sp([1.95, 0.35, -1.38]), l_tr: [0.55, -4.2, 0.1], l_oes: [0.4, -2.25, -1.1], l_epi: (() => { pose(0, 0.06, 0.95, 0); return place([0, 2.6, 0.8]).toArray(); })(), l_tum: tilt([-0.45, 0.25, 0.1]), l_muc: [1.3, 0.8, -0.8], l_ton: [0.3, 3.5, 2.2], l_valve: TEP, l_myo: slit.position.toArray(), l_seam: [0.1, 0.8, front(0.8) + 0.05], l_seam2: [0.12, 0.3, front(0.3) + 0.3], l_con2: [0.6, 0.2, -0.45], l_stoma: stomaP.clone().add(W(0.75, 0, 0.1)).toArray(), l_cca: wh("cca", 1, (p) => p[1] + 0.5), l_ijv: wh("ijv", -1, (p) => p[1] + 0.8), l_vag: wh("vagus", 1, (p) => p[1] - 1.4) };
    pose(0, 0, 0, 0); return { frame };
  };
  window.FILM_SCENE = { build, points: () => window.LARYNX_PTS };
})();
