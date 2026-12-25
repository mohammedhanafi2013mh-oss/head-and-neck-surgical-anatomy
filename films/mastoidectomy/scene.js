// The operating field of the mastoidectomy film: drapes, skin that opens along
// the incision, the auricle folding forwards, and a burr that takes the bone away
// as it moves. Everything is a function of the film's time, so any frame can be
// drawn on its own. Loaded into the running app by tools/film/operate.mjs.
// Model space in centimetres: -x lateral (towards the surgeon), y up, +z anterior.
(() => {
  const T = THREE, v = ANATOMY.viewer, V = (a) => new T.Vector3(...a);
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const mix = (a, b, k) => a + (b - a) * k;
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

  // ---- surfaces as height maps: x of the first thing met from the side ----
  const N = 81, LO = -8, STEP = 0.2;
  const at = (g, y, z) => {
    const a = clamp((y - LO) / STEP, 0, N - 1.001), b = clamp((z - LO) / STEP, 0, N - 1.001), i = a | 0, j = b | 0;
    const p = a - i, q = b - j, k = i * N + j;
    return mix(mix(g[k], g[k + 1], q), mix(g[k + N], g[k + N + 1], q), p);
  };
  function heights(meshes, blur, grow = 0) { // grow: widen what stands out by this many cells first
    const rc = new T.Raycaster(), g = new Float32Array(N * N), known = new Uint8Array(N * N), dir = new T.Vector3(1, 0, 0);
    const seen = meshes.map((m) => [m, m.visible, m.material.side]);
    meshes.forEach((m) => { m.visible = true; m.material.side = T.DoubleSide; m.updateWorldMatrix(true, false); });
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const y = LO + i * STEP, z = LO + j * STEP;
      if (y < -3 || y > 5 || z < -5 || z > 6) continue;
      rc.set(new T.Vector3(-9, y, z), dir);
      const h = rc.intersectObjects(meshes, false)[0];
      if (h) { g[i * N + j] = h.point.x; known[i * N + j] = 1; }
    }
    seen.forEach(([m, vis, side]) => { m.visible = vis; m.material.side = side; });
    let sum = 0, n = 0; g.forEach((x, k) => { if (known[k]) { sum += x; n++; } });
    g.forEach((x, k) => { if (!known[k]) g[k] = sum / n; });
    g.known = known;
    for (let n = 0; n < grow; n++) { const o = g.slice(); for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) { const k = i * N + j; for (const q of [k - 1, k + 1, k - N, k + N]) if (known[q] && o[q] < g[k]) g[k] = o[q]; } }
    const pass = (free) => {
      const o = g.slice();
      for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) {
        const k = i * N + j; if (!free && known[k]) continue;
        g[k] = (o[k] * 2 + o[k - 1] + o[k + 1] + o[k - N] + o[k + N]) / 6;
      }
    };
    for (let k = 0; k < 160; k++) pass(false);
    for (let k = 0; k < blur; k++) pass(true);
    return g;
  }

  // ---- bone taken away along a spiral, up to where the burr has got to ----
  function trim(mesh, keepLateral, x) { // hide one side of a plane across the ear canal once "on" is set
    const m = mesh.material, u = { uTrim: { value: 0 } }, prev = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.customProgramCacheKey = () => key + "-film-trim" + keepLateral + x;
    m.onBeforeCompile = (s, r) => {
      prev.call(m, s, r); Object.assign(s.uniforms, u);
      s.vertexShader = "varying float vTrim;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vTrim = position.x;");
      s.fragmentShader = "varying float vTrim; uniform float uTrim;\n" + s.fragmentShader.replace("void main() {", `void main() { if (uTrim > 0.5 && vTrim ${keepLateral ? ">" : "<"} ${x.toFixed(3)}) discard;`);
    };
    m.needsUpdate = true; return u.uTrim;
  }
  function cuttable(mesh) {
    const m = mesh.material, u = {
      uBalls: { value: Array.from({ length: 8 }, () => new T.Vector4()) }, uBallN: { value: 0 },
      uFrom: { value: new T.Vector4() }, uGo: { value: new T.Vector4(-1, 1, 0, 0) }
    };
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.customProgramCacheKey = () => key + "-film-cut";
    m.onBeforeCompile = (s, r) => {
      prev.call(m, s, r); Object.assign(s.uniforms, u);
      s.vertexShader = "varying vec3 vCut;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vCut = (modelMatrix * vec4(position, 1.0)).xyz;");
      s.fragmentShader = "varying vec3 vCut; uniform vec4 uBalls[8]; uniform int uBallN; uniform vec4 uFrom; uniform vec4 uGo;\n" + s.fragmentShader.replace("void main() {", `void main() {
        if (uGo.x > 0.0) {
          bool inside = uBallN == 0;
          for (int i = 0; i < 8; i++) { if (i >= uBallN) break; if (distance(vCut, uBalls[i].xyz) < uBalls[i].w) inside = true; }
          if (inside) {
            vec2 q = vCut.yz - uFrom.xy, d = uFrom.zw; // smallest disc, sliding along d as it grows, that holds q
            q += 0.045 * vec2(sin(vCut.z * 17.0 + vCut.y * 7.0), sin(vCut.y * 19.0 - vCut.z * 5.0));
            float a = 1.0 - dot(d, d), b = dot(q, d), need = (-b + sqrt(b * b + a * dot(q, q))) / a;
            vec2 c = q - d * need;
            if (need <= uGo.x - uGo.y * fract((uGo.z - atan(c.y, c.x)) / 6.2831853)) discard;
          }
        }`);
    };
    m.needsUpdate = true;
    return u;
  }
  // A spiral drilling pass: centre slides from "from" to "to" as the disc grows to R.
  function pass(spec) {
    const d = [(spec.to[0] - spec.from[0]) / spec.R, (spec.to[1] - spec.from[1]) / spec.R];
    return {
      at(t) {
        const k = clamp((t - spec.t0) / (spec.t1 - spec.t0)), R = mix(spec.r0, spec.R + spec.pitch, Math.pow(k, 0.8));
        const phi = 2 * Math.PI * R / spec.pitch, r = Math.max(0, R - spec.pitch * 0.55);
        return { k, R, phi, y: spec.from[0] + d[0] * r + Math.cos(phi) * r, z: spec.from[1] + d[1] * r + Math.sin(phi) * r };
      },
      set(u, t) {
        const s = this.at(t);
        u.uFrom.value.set(spec.from[0], spec.from[1], d[0], d[1]);
        u.uGo.value.set(t <= spec.t0 ? -1 : t >= spec.t1 ? 99 : s.R, spec.pitch, s.phi, 0);
      }
    };
  }

  function build(tl) {
    const part = (id, only) => { let r; v.structures.get(id).root.traverse((o) => { if (o.isMesh && (o.userData.only || null) === only) r = o; }); return r; };
    const temporal = part("temporal", null), cells = { start: part("air_cells", "start"), open: part("air_cells", "open"), deep: part("air_cells", "deep") };
    const auricle = v.structures.get("auricle").root, ear = part("auricle", null), eac = part("eac", null);
    const steps = ANATOMY.regions.temporal_bone.procedure.steps, balls = steps[7].drill;
    const hBone = heights([temporal], 3), hStart = heights([cells.start], 5), hOpen = heights([cells.open], 5), hDeep = heights([cells.deep], 5), hSkin = heights([temporal], 26, 3);
    const uBone = cuttable(temporal), uStart = cuttable(cells.start), uOpen = cuttable(cells.open);
    const earOff = [], eacOff = trim(eac, false, 0.05); auricle.traverse((o) => o.isMesh && earOff.push(trim(o, true, -0.75)));
    balls.slice(0, 8).forEach((b, i) => uBone.uBalls.value[i].set(...b)); uBone.uBallN.value = Math.min(8, balls.length);
    const mat = (o) => new T.MeshPhysicalMaterial(Object.assign({ side: T.DoubleSide }, o));

    // ---- skin and drapes: one sheet, split along the incision ----
    const inc = new T.CatmullRomCurve3(ANATOMY.regions.temporal_bone.incisions[0].points.map(V)).getPoints(80);
    const incZ = (y) => { // z of the incision at a height; straight on past its ends
      if (y >= inc[0].y) return inc[0].z; if (y <= inc[80].y) return inc[80].z;
      for (let i = 0; i < 80; i++) if (y <= inc[i].y && y >= inc[i + 1].y) return mix(inc[i].z, inc[i + 1].z, (inc[i].y - y) / (inc[i].y - inc[i + 1].y));
      return inc[80].z;
    };
    const TOP = 2.55, BOT = -2.15, WY = 0.25, WZ = -0.75;
    const skinCol = new T.Color(0xd99c7c), fat = new T.Color(0xe2b45c), red = new T.Color(0x9c2f28), cloth = new T.Color(0x2b6a70);
    const edgeOf = (y, z) => { const a = Math.abs(y - WY) / 3.75, b = Math.abs(z - WZ) / 3.7; return Math.pow(Math.pow(a, 5) + Math.pow(b, 5), 0.2); }; // 1 on the drape's edge
    const skinX = (y, z) => at(hSkin, y, z) - 0.4;
    const field = new T.Group(); v.scene.add(field);
    const sheets = [-1, 1].map((side) => {
      const ny = 320, ns = 240, pos = new Float32Array(ny * ns * 3), col = new Float32Array(ny * ns * 3), idx = [];
      for (let i = 0; i < ny - 1; i++) for (let j = 0; j < ns - 1; j++) { const k = i * ns + j; side > 0 ? idx.push(k, k + 1, k + ns, k + 1, k + ns + 1, k + ns) : idx.push(k, k + ns, k + 1, k + 1, k + ns, k + ns + 1); }
      const g = new T.BufferGeometry(); g.setIndex(idx);
      g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("color", new T.BufferAttribute(col, 3));
      const mesh = new T.Mesh(g, mat({ vertexColors: true, roughness: 0.62, sheen: 0.3, clearcoat: 0.06, clearcoatRoughness: 0.5 }));
      mesh.receiveShadow = mesh.castShadow = true; mesh.frustumCulled = false; field.add(mesh);
      return { side, mesh, ny, ns, pos, col };
    });
    // Rows of the sheets: fine over the window, coarse out over the drapes.
    const rowY = (k) => { const q = (k - 0.5) * 2, a = Math.abs(q); return WY + Math.sign(q) * (a < 0.8 ? a / 0.8 * 4.2 : mix(4.2, 14, (a - 0.8) / 0.2)); };
    // Muscle in the bed of the wound where there is no bone, drilled through with it; behind the cells, dark dura.
    const sheet = (x, y0, y1, z0, z1, m) => {
      const pos = [], idx = [], ny = 90, nz = 90;
      for (let i = 0; i < ny; i++) for (let j = 0; j < nz; j++) { const y = mix(y0, y1, i / (ny - 1)), z = mix(z0, z1, j / (nz - 1)); pos.push(x(y, z), y, z); if (i < ny - 1 && j < nz - 1) { const k = i * nz + j; idx.push(k, k + 1, k + nz, k + 1, k + nz + 1, k + nz); } }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const o = new T.Mesh(g, m); o.receiveShadow = true; field.add(o); return o;
    };
    const bed = sheet((y, z) => at(hBone, y, z) + 0.07 + 0.02 * Math.sin(y * 9 + z * 3) , -3.1, 3.2, -4.6, 1.6, mat({ color: 0x8a2c25, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4 })), uBed = cuttable(bed);
    balls.slice(0, 8).forEach((b, i) => uBed.uBalls.value[i].set(b[0], b[1], b[2], b[3] + 0.12)); uBed.uBallN.value = Math.min(8, balls.length);
    sheet((y, z) => 1.45 + 0.08 * (z + 1.5) * (z + 1.5) * -1, -2.6, 3.8, -5, 0.6, mat({ color: 0x4a2a28, roughness: 0.6 }));
    let lastSkin = "";
    function openSkin(cut, wide) { // cut: how far the blade has gone, 0 to 1; wide: how far it is held open
      const key = cut.toFixed(4) + wide.toFixed(4); if (key === lastSkin) return; lastSkin = key;
      const c = new T.Color(), low = mix(TOP, BOT, cut), wall = 6;
      for (const s of sheets) {
        for (let i = 0; i < s.ny; i++) {
          const y = rowY(i / (s.ny - 1)), z0 = incZ(y), on = y < TOP && y > low;
          const mid = (TOP + low) / 2, half = Math.max(0.01, (TOP - low) / 2), arch = on ? Math.pow(Math.max(0, 1 - Math.pow((y - mid) / half, 2)), 0.55) : 0;
          const w = arch * (0.07 * Math.min(1, half / 0.5) + wide * (s.side > 0 ? 2.75 : 1.35));
          for (let j = 0; j < s.ns; j++) {
            const k = (i * s.ns + j) * 3, q0 = Math.max(0, (j - wall) / (s.ns - 1 - wall)), f = q0 < 0.85 ? 0.4 * Math.pow(q0 / 0.85, 1.25) : mix(0.4, 1, (q0 - 0.85) / 0.15), run = s.side > 0 ? 15 - z0 : z0 + 15;
            let d = f * run; const REACH = s.side > 0 ? 4.6 : 2.9;
            const d2 = d < REACH ? mix(w, REACH, d / REACH) : d, z = z0 + s.side * Math.max(d2, w);
            const e = edgeOf(y, z), drape = ease((e - 0.985) / 0.03), bunch = wide * arch * 0.32 * Math.exp(-d * 1.6);
            let x = skinX(y, z) - bunch - drape * (0.16 + 0.05 * Math.sin(y * 2.3 + z * 1.1) + 0.05 * Math.sin(z * 3.1 - y * 1.3)) + Math.max(0, e - 1.05) * 0.5;
            if (j < wall && arch > 0) { // the cut edge, down through fat and muscle to bone
              const q = 1 - j / wall; x = mix(x, at(hBone, y, z) - 0.02, Math.min(1, arch * 3) * q);
              c.copy(q < 0.2 ? skinCol : q < 0.55 ? fat : red);
            } else {
              c.copy(skinCol).multiplyScalar(0.96 + 0.08 * hash(i >> 1, j >> 1));
              if (d < 0.35 && arch > 0) c.lerp(red, 0.35 * (1 - d / 0.35) * arch);
              c.lerp(cloth, drape); if (drape > 0.5) c.multiplyScalar(0.9 + 0.2 * hash(i, j));
            }
            s.pos.set([x, y, z], k); s.col.set([c.r, c.g, c.b], k);
          }
        }
        s.mesh.geometry.attributes.position.needsUpdate = s.mesh.geometry.attributes.color.needsUpdate = true;
        s.mesh.geometry.computeVertexNormals();
        const n = s.mesh.geometry.attributes.normal.array; // no crease where the skin is whole
        for (let i = 0; i < s.ny; i++) { const y = rowY(i / (s.ny - 1)); if (y < TOP + 0.1 && y > low - 0.1 && cut > 0) continue; for (let j = 0; j < wall + 4; j++) for (let q = 0; q < 3; q++) n[(i * s.ns + j) * 3 + q] = n[(i * s.ns + wall + 4) * 3 + q]; }
      }
    }

    // ---- instruments: tip at the origin, handle along +y ----
    const steel = mat({ color: 0xc9ced4, metalness: 0.9, roughness: 0.28 }), dark = mat({ color: 0x3a4048, metalness: 0.7, roughness: 0.4 });
    const tube = (r0, r1, y0, y1, m) => { const o = new T.Mesh(new T.CylinderGeometry(r1, r0, y1 - y0, 28), m); o.position.y = (y0 + y1) / 2; o.castShadow = true; return o; };
    function burr(diamond) {
      const g = new T.Group(), R = diamond ? 0.2 : 0.3, geo = new T.SphereGeometry(R, 64, 40), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const q = new T.Vector3().fromBufferAttribute(p, i), a = Math.atan2(q.z, q.x), h = q.y / R;
        q.multiplyScalar(diamond ? 1 + 0.03 * hash(i, 3) : 1 - 0.1 * Math.pow(0.5 + 0.5 * Math.sin(a * 10 + h * 1.6), 3) * (1 - h * h)); p.setXYZ(i, q.x, q.y, q.z);
      }
      geo.computeVertexNormals();
      const head = new T.Mesh(geo, diamond ? mat({ color: 0xc9a65a, metalness: 0.55, roughness: 0.55 }) : steel); head.castShadow = true;
      g.add(head, tube(0.06, 0.06, R * 0.8, 3.4, steel), tube(0.08, 0.17, 3.4, 4.3, steel), tube(0.17, 0.2, 4.3, 4.6, dark), tube(0.2, 0.21, 4.6, 9, steel));
      g.head = head; g.R = R; field.add(g); return g;
    }
    const cutting = burr(false), diamond = burr(true);
    const sucker = new T.Group(); field.add(sucker);
    { const c = new T.CatmullRomCurve3([[0, 0, 0], [0, 1.2, 0], [0.1, 2.4, 0], [0.6, 4, 0], [1.6, 7, 0]].map(V)), o = new T.Mesh(new T.TubeGeometry(c, 50, 0.045, 18), steel); o.castShadow = true; sucker.add(o); }
    const knife = new T.Group(); field.add(knife);
    { const s = new T.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.3, 0.25, 0.27, 0.85); s.lineTo(0.02, 0.95); s.lineTo(0, 0);
      const b = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false }), steel), h = new T.Mesh(new T.BoxGeometry(0.28, 5.5, 0.09), dark); h.position.set(0.14, 3.6, 0.01); b.castShadow = h.castShadow = true; knife.add(b, h); }
    for (const g of [cutting, diamond, sucker]) g.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.renderOrder = 30; } }); // drawn after a nerve shown through bone
    const Y = new T.Vector3(0, 1, 0);
    const hold = (g, p, dir, show) => { g.visible = show > 0.001; if (!g.visible) return; const d = V(dir).normalize(); g.quaternion.setFromUnitVectors(Y, d); g.position.set(...p).addScaledVector(d, (1 - show) * 7); };
    const shown = (t, a, b, f = 0.7) => ease((t - a) / f + 1) * ease((b - t) / f + 1);

    // ---- when things happen (tl gives the start and end of each step) ----
    const P1 = pass({ from: [0.7, -0.75], to: [0.15, -1.8], R: 2.4, r0: 0.05, pitch: 0.42, t0: tl.saucer[0] + 0.8, t1: tl.saucer[1] - 0.4 });
    const P2 = pass({ from: [0.3, -1.0], to: [0.3, -1.6], R: 2.4, r0: 0.05, pitch: 0.8, t0: tl.limits[0] + 0.3, t1: tl.limits[1] - 1.0 });
    const P3 = pass({ from: [0.6, -0.5], to: [0.5, -1.2], R: 2.7, r0: 0.05, pitch: 1.2, t0: tl.antrum[0] + 0.2, t1: tl.antrum[0] + 3.6 });
    for (const id of ["ijv", "scm", "digastric_post"]) v.hide(id);
    v.landmarks.group.visible = false; ["ijv", "scm"].forEach((id) => v.hidden.add(id));
    v.setLayers(Object.keys(v.layerVisible)); v.setFocus([]); v.setDanger([]); v.setDrill([], "start");
    const base = new Map();
    for (const [id, s] of v.structures) s.root.traverse((o) => { if (o.isMesh) base.set(o, { id, e: o.material.emissive.clone(), op: o.material.opacity }); });
    const seeThrough = (o, op) => { const m = o.material, tr = op < 0.995; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = op; m.depthWrite = !tr || op > 0.6; o.castShadow = op > 0.6; };
    const GLOW = { facial_nerve: 0xffc400, chorda: 0xffa040, labyrinth: 0x4fa8ff, incus: 0xff8a3d, sigmoid: 0x3a5cff };

    const ON_TOP = new Set(["facial_nerve", "chorda", "incus"]);

    function frame(t) {
      // the incision, and the auricle folded forwards
      const cut = ease((t - tl.incise[0]) / (tl.incise[1] - tl.incise[0])), wide = ease((t - tl.retract[0]) / (tl.retract[1] - tl.retract[0]));
      openSkin(cut, wide);
      const turn = new T.Quaternion().setFromAxisAngle(Y, 1.15 * wide), hinge = new T.Vector3(-1.5, 0, 1.5);
      auricle.quaternion.copy(turn); auricle.position.copy(hinge).sub(hinge.clone().applyQuaternion(turn)); auricle.position.x -= 0.15 * wide; auricle.position.z += 1.0 * wide;
      earOff.forEach((u) => { u.value = +(wide > 0.02); }); eacOff.value = +(wide > 0.02);
      const ci = clamp(cut) * 80, a = inc[Math.min(79, ci | 0)], b = inc[Math.min(80, (ci | 0) + 1)], ky = mix(a.y, b.y, ci % 1), kz = mix(a.z, b.z, ci % 1);
      hold(knife, [skinX(ky, kz) + 0.12, ky, kz], [-0.6, 0.75, -0.35], shown(t, tl.incise[0] - 0.3, tl.incise[1] + 0.1));
      // the drilling
      P1.set(uBone, t); P1.set(uBed, t); P2.set(uStart, t); P3.set(uOpen, t);
      cells.start.visible = t < tl.limits[1] - 1.0; cells.open.visible = t >= tl.limits[0] && t < tl.antrum[1] - 0.4; cells.deep.visible = t >= tl.antrum[0];
      const jig = [0.03 * Math.sin(t * 9), 0.03 * Math.cos(t * 7.3)];
      const run = [[P1, tl.saucer, hBone, hStart], [P2, tl.limits, hStart, hOpen], [P3, tl.antrum, hOpen, hDeep]].find(([, s]) => t < s[1] + 0.6) || null;
      const onBone = (y, z) => { if (y < 0.75 && z > -0.5) return false; /* the canal wall stays up */ for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (!hBone.known[Math.round((y + a * 0.25 - LO) / STEP) * N + Math.round((z + b * 0.25 - LO) / STEP)]) return false; return true; };
      let tip = null, show = 0;
      if (run) {
        const [p, s, h0, h1] = run, q = p.at(t); const go = (y, z, k) => { q.y = mix(q.y, y, k); q.z = mix(q.z, z, k); };
        if (p === P2) { // at the tegmen, then over the sinus, as each is named
          const u = t - s[0], w = 0.32 * Math.sin(t * 2.4); go(1.25, -0.75 + w, ease((u - 0.3) / 0.6)); go(0.15 + w * 1.6, -2.35 - w * 0.5, ease((u - 3.3) / 1.0));
        }
        if (p === P3) go(0.6 + 0.14 * Math.sin(t * 2.6), -0.62 + 0.12 * Math.cos(t * 2.1), ease((t - s[0] - 3.2) / 0.9)); // the antrum last
        for (let n = 0; n < 40 && !onBone(q.y, q.z); n++) { q.y = mix(q.y, 0.3, 0.04); q.z = mix(q.z, -1.5, 0.04); } show = shown(t, s[0] + 0.6, s[1] - 0.5, 0.6);
        const x = mix(at(h0, q.y, q.z), at(h1, q.y, q.z), 0.35); tip = [x - 0.1, q.y + jig[0], q.z + jig[1]];
      }
      hold(cutting, tip || [0, 0, 0], [-0.62, 0.72, -0.34], tip ? show : 0); cutting.head.rotation.y = t * 47;
      let stip = tip && [tip[0] - 0.05, tip[1] - 0.42, tip[2] - 0.3], sshow = show;
      const dk = tl.diamond, ds = shown(t, dk[0] + 0.3, dk[1] - 0.4, 0.6); // the diamond burr strokes along the line of the nerve
      if (ds > 0) { const k = 0.5 - 0.5 * Math.cos((t - dk[0]) * 2.1), y = mix(-0.1, -1.0, k), z = mix(-0.42, -0.4, k); tip = [at(hDeep, y, z) - 0.12, y, z]; stip = [tip[0] - 0.05, y - 0.35, z - 0.45]; sshow = ds; }
      hold(diamond, tip || [0, 0, 0], [-0.62, 0.72, -0.34], ds); diamond.head.rotation.y = t * 47;
      hold(sucker, stip || [0, 0, 0], [-0.6, -0.72, -0.34], stip ? sshow : 0);
      // what is being named: the bone clears and the structure lights up
      const clear = Math.max(ease((t - tl.clear[0]) / 1.2) * (1 - ease((t - tl.clear[1]) / 1.2)), 0.85 * ease((t - tl.risk[0] - 1) / 1.2));
      for (const [o, b0] of base) {
        if (b0.id === "temporal") seeThrough(o, mix(1, 0.3, clear)); else if (b0.id === "air_cells") seeThrough(o, mix(1, 0.13, clear)); else seeThrough(o, 1);
        o.material.emissive.copy(b0.e);
        const g = tl.glow.filter((x) => x[0] === b0.id).reduce((m, x) => Math.max(m, ease((t - x[1]) / 0.6) * ease((x[2] - t) / 0.6)), 0);
        if (g > 0 && GLOW[b0.id]) o.material.emissive.add(new T.Color(GLOW[b0.id]).multiplyScalar(g * (0.42 + 0.1 * Math.sin(t * 4))));
        if (ON_TOP.has(b0.id)) { // shown through the bone while it is named
          const top = g > 0.02; if (top) seeThrough(o, (0.55 + 0.44 * g) * (b0.id === "facial_nerve" ? 1 - 0.65 * ease((t - tl.diamond[0]) / 0.8) * (1 - ease((t - tl.risk[0] - 0.8) / 0.8)) : 1)); // beneath the bone while that is thinned
          if (o.material.depthTest === top) { o.material.depthTest = !top; o.renderOrder = top ? 20 : 0; o.material.needsUpdate = true; }
        }
      }
    }
    return { frame, field };
  }
  const P = ANATOMY.meshes.temporal_bone.header.points, C = ANATOMY.meshes.temporal_bone.header.courses;
  const tipOf = () => { // the lowest bone met from the side, behind the ear canal
    let best = [0, 9, 0]; const q = new T.Vector3();
    v.structures.get("temporal").root.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (q.z > -1.3 && q.z < -0.4 && q.x < -0.2 && q.y < best[1]) best = [q.x, q.y, q.z]; } });
    return best;
  };
  const points = () => ({ f_henle: P.spine_of_henle, f_macewen: P.suprameatal_triangle, f_mastoid_tip: tipOf(), f_tegmen: P.tegmen, f_lscc: P.lscc, f_smf: C.facial_nerve.points.smf, facial_genu: C.facial_nerve.points.genu, facial_mastoid: [0.36, -0.75, -0.31], chorda: C.chorda.points.origin });
  window.FILM_SCENE = { build, points };
})();
