// Building blocks for the operation films (films/<name>/scene.js): skin and drapes that
// open along an incision, instruments, clips, and tissue that is moved, cut or lit up.
// Everything is set from the film's time, so any frame can be drawn on its own.
window.FILM_KIT = () => {
  const T = THREE, v = ANATOMY.viewer, V = (a) => a.isVector3 ? a.clone() : new T.Vector3(...a);
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k;
  const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const ramp = (t, a, b) => ease((t - a) / Math.max(1e-6, b - a)); // 0 before a, 1 after b
  const during = (t, a, b, f = 0.7) => ramp(t, a, a + f) * (1 - ramp(t, b - f, b)); // up after a, down before b
  const group = new T.Group(); v.scene.add(group);
  const mat = (o) => new T.MeshPhysicalMaterial(Object.assign({ side: T.DoubleSide }, o));
  // The meshes of a structure; side -1 or 1 keeps those left or right of x = mid.
  function meshes(id, side = 0, mid = 0) {
    const r = [], s = v.structures.get(id); if (!s) throw new Error("no structure " + id);
    s.root.updateWorldMatrix(true, true);
    s.root.traverse((o) => { if (o.isMesh && (!side || Math.sign(new T.Box3().setFromObject(o).getCenter(new T.Vector3()).x - mid) === side)) r.push(o); });
    return r;
  }
  // The middle of the points of some meshes that pass a test, e.g. a vessel where it crosses a plane.
  function where(list, test) { const c = new T.Vector3(), q = new T.Vector3(); let n = 0; for (const m of list) { m.updateWorldMatrix(true, false); const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (test(q)) { c.add(q); n++; } } } if (!n) throw new Error("nothing there"); return c.divideScalar(n).toArray(); }
  // The operating field: a runs along the incision, b across it, out towards the surgeon.
  function frame(o, a, out) {
    const A = V(a).normalize(), O = V(out).normalize(), B = O.clone().cross(A).normalize(); A.copy(B).cross(O).normalize();
    const c = V(o);
    return { o: c, a: A, b: B, out: O, to: (p) => { const q = V(p).sub(c); return [q.dot(A), q.dot(B), q.dot(O)]; }, from: (x, y, z) => c.clone().addScaledVector(A, x).addScaledVector(B, y).addScaledVector(O, z) };
  }
  // Height of the first surface met from outside, over the field, smoothed.
  function heights(F, list, { size = 9, step = 0.25, blur = 10, grow = 0, floor = null } = {}) {
    const N = Math.round(2 * size / step) + 1, g = new Float32Array(N * N).fill(-1e9), known = new Uint8Array(N * N), q = new T.Vector3();
    for (const m of list) { // each triangle drawn on to the grid, keeping the highest
      m.updateWorldMatrix(true, false); const p = m.geometry.attributes.position, ix = m.geometry.index, n = p.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const r = F.to(q.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); a[i * 3] = (r[0] + size) / step; a[i * 3 + 1] = (r[1] + size) / step; a[i * 3 + 2] = r[2]; }
      for (let t = 0, e = ix ? ix.count : n; t < e; t += 3) {
        const [A, B, C] = [0, 1, 2].map((k) => (ix ? ix.getX(t + k) : t + k) * 3), x0 = a[A], y0 = a[A + 1], x1 = a[B] - x0, y1 = a[B + 1] - y0, x2 = a[C] - x0, y2 = a[C + 1] - y0, d = x1 * y2 - x2 * y1; if (Math.abs(d) < 1e-12) continue;
        for (let i = Math.max(0, Math.ceil(x0 + Math.min(0, x1, x2))), i1 = Math.min(N - 1, Math.floor(x0 + Math.max(0, x1, x2))); i <= i1; i++) for (let j = Math.max(0, Math.ceil(y0 + Math.min(0, y1, y2))), j1 = Math.min(N - 1, Math.floor(y0 + Math.max(0, y1, y2))); j <= j1; j++) {
          const u = ((i - x0) * y2 - (j - y0) * x2) / d, w = ((j - y0) * x1 - (i - x0) * y1) / d; if (u < -1e-6 || w < -1e-6 || u + w > 1.000001) continue;
          const h = a[A + 2] + u * (a[B + 2] - a[A + 2]) + w * (a[C + 2] - a[A + 2]), k = i * N + j; known[k] = 1; if (h > g[k]) g[k] = h;
        }
      }
    }
    if (floor !== null) g.forEach((x, k) => { if (!known[k] || x < floor) { g[k] = floor; known[k] = 1; } });
    let sum = 0, n = 0; g.forEach((x, k) => { if (known[k]) { sum += x; n++; } }); g.forEach((x, k) => { if (!known[k]) g[k] = sum / n; });
    for (let q = 0; q < grow; q++) { const o = g.slice(); for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) { const k = i * N + j; g[k] = Math.max(o[k], o[k - 1], o[k + 1], o[k - N], o[k + N]); } }
    const pass = (free) => { const o = g.slice(); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const k = i * N + j; if (!free && known[k]) continue; g[k] = (o[k] * 2 + o[i * N + Math.max(0, j - 1)] + o[i * N + Math.min(N - 1, j + 1)] + o[Math.max(0, i - 1) * N + j] + o[Math.min(N - 1, i + 1) * N + j]) / 6; } };
    for (let k = 0; k < 200; k++) pass(false); for (let k = 0; k < blur; k++) pass(true);
    return (x, y) => {
      const a = clamp((x + size) / step, 0, N - 1.001), b = clamp((y + size) / step, 0, N - 1.001), i = a | 0, j = b | 0, p = a - i, q = b - j, k = i * N + j;
      return mix(mix(g[k], g[k + 1], q), mix(g[k + N], g[k + N + 1], q), p);
    };
  }
  // Skin inside a window in the drapes, split along an incision given as [a, b] points.
  function skin(F, H, { line, ends, open, reach = [5, 5], win, square = 2, spread = 0, lift = 0.35, thick = 0.55, stitches = 0 }) {
    const L = line.slice().sort((p, q) => p[0] - q[0]);
    const at = (x) => { if (x <= L[0][0]) return L[0][1]; if (x >= L.at(-1)[0]) return L.at(-1)[1]; const i = L.findIndex((p) => p[0] > x); const k = (x - L[i - 1][0]) / (L[i][0] - L[i - 1][0]), s = k * k * (3 - 2 * k); return mix(L[i - 1][1], L[i][1], mix(k, s, 0.5)); };
    const col0 = new T.Color(0xd99c7c), fat = new T.Color(0xe2b45c), red = new T.Color(0x9c2f28), cloth = new T.Color(0x2b6a70), scar = new T.Color(0x9a4a3a);
    const wall = 6, na = 300, nb = 230, FAR = 22;
    const edge = (x, y) => Math.pow(Math.pow(Math.abs(x - win.a) / win.ra, 5) + Math.pow(Math.abs(y - win.b) / win.rb, 5), 0.2);
    const top = (x, y) => H(x, y) + lift;
    const rowA = (k) => { const q = (k - 0.5) * 2, m = Math.abs(q); return win.a + Math.sign(q) * (m < 0.82 ? m / 0.82 * win.ra * 1.12 : mix(win.ra * 1.12, FAR, (m - 0.82) / 0.18)); };
    const sheets = [-1, 1].map((side) => {
      const pos = new Float32Array(na * nb * 3), col = new Float32Array(na * nb * 3), idx = [];
      for (let i = 0; i < na - 1; i++) for (let j = 0; j < nb - 1; j++) { const k = i * nb + j; side > 0 ? idx.push(k, k + nb, k + 1, k + 1, k + nb, k + nb + 1) : idx.push(k, k + 1, k + nb, k + 1, k + nb + 1, k + nb); }
      const g = new T.BufferGeometry(); g.setIndex(idx); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("color", new T.BufferAttribute(col, 3));
      const m = new T.Mesh(g, mat({ vertexColors: true, roughness: 0.62, sheen: 0.3, clearcoat: 0.06, clearcoatRoughness: 0.5 })); m.receiveShadow = m.castShadow = true; m.frustumCulled = false; group.add(m);
      return { side, m, pos, col };
    });
    const threads = []; for (let i = 0; i < stitches; i++) { // stitches across the closed wound
      const x = mix(ends[0], ends[1], (i + 0.5) / stitches), y = at(x), pts = []; for (let k = 0; k <= 8; k++) { const y1 = y + (k / 8 - 0.5) * 0.46; pts.push(F.from(x + (k / 8 - 0.5) * 0.08, y1, top(x, y1) + 0.05 * Math.sin(Math.PI * k / 8) + 0.01)); }
      const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, 0.022, 8), mat({ color: 0x1d2a44, roughness: 0.4 })); m.castShadow = true; group.add(m); threads.push(m);
    }
    let last = "";
    function set(cut, wide, healed = 0) { const grow = spread * wide * (cut >= 1 ? 1 : 0); // cut: 0 to 1 along the line; wide: how far it is held open; healed: stitches in, 0 to 1
      threads.forEach((m, i) => { m.visible = healed * stitches > i + 0.5; });
      const key = [cut, wide].map((x) => x.toFixed(4)).join(); if (key === last) return; last = key;
      const c = new T.Color(), a0 = ends[0], a1 = mix(ends[0], ends[1], cut), lo = Math.min(a0, a1) - grow, hi = Math.max(a0, a1) + grow, mid = (lo + hi) / 2, half = Math.max(0.01, (hi - lo) / 2);
      for (const s of sheets) {
        for (let i = 0; i < na; i++) {
          const x = rowA(i / (na - 1)), y0 = at(x), on = cut > 0 && x > lo && x < hi, arch = on ? Math.pow(Math.max(0, 1 - Math.abs((x - mid) / half) ** mix(2, square, wide)), 1 / mix(2, square, wide)) : 0;
          const w = arch * (0.06 * Math.min(1, half / 0.5) + wide * open[s.side > 0 ? 0 : 1]), RR = Math.max(reach[s.side > 0 ? 0 : 1], 0.1);
          for (let j = 0; j < nb; j++) {
            const k = (i * nb + j) * 3, q0 = Math.max(0, (j - wall) / (nb - 1 - wall)), f = q0 < 0.86 ? 0.36 * Math.pow(q0 / 0.86, 1.2) : mix(0.36, 1, (q0 - 0.86) / 0.14);
            const d = f * FAR, d2 = d < RR ? mix(w, RR, d / RR) : d, y = y0 + s.side * Math.max(d2, w), e = edge(x, y), drape = ease((e - 0.985) / 0.03);
            let h = top(x, y) + wide * arch * 0.35 * Math.exp(-d * 1.4) + drape * (0.16 + 0.05 * Math.sin(x * 2.3 + y * 1.1) + 0.05 * Math.sin(y * 3.1 - x * 1.3)) - Math.max(0, e - 1.05) * 0.5;
            if (j < wall && arch > 0) { const q = 1 - j / wall; h -= thick * q * Math.min(1, arch * 3); c.copy(q < 0.2 ? col0 : q < 0.62 ? fat : red); }
            else { c.copy(col0).multiplyScalar(0.96 + 0.08 * hash(i >> 1, j >> 1)); if (d < 0.3 && arch > 0.15) c.lerp(wide > 0.03 ? red : scar, 0.4 * (1 - d / 0.3)); c.lerp(cloth, drape); if (drape > 0.5) c.multiplyScalar(0.9 + 0.2 * hash(i, j)); }
            const p = F.from(x, y, h); s.pos.set([p.x, p.y, p.z], k); s.col.set([c.r, c.g, c.b], k);
          }
        }
        const g = s.m.geometry; g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; g.computeVertexNormals();
        const n = g.attributes.normal.array;
        for (let i = 0; i < na; i++) { const x = rowA(i / (na - 1)); if (cut > 0 && x > lo - 0.1 && x < hi + 0.1) continue; for (let j = 0; j < wall + 4; j++) for (let q = 0; q < 3; q++) n[(i * nb + j) * 3 + q] = n[(i * nb + wall + 4) * 3 + q]; }
      }
    }
    return { sheets: sheets.map((x) => x.m), threads, set, at, top, point: (k) => { const x = mix(ends[0], ends[1], clamp(k)), y = at(x); return F.from(x, y, top(x, y)); } };
  }
  // A smooth backing deep in the field, so gaps between structures read as tissue.
  function bed(F, h, size, color, { rough = 0.5, wet = 0.3, n = 80 } = {}) {
    const pos = [], idx = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = mix(size[0], size[1], i / (n - 1)), y = mix(size[2], size[3], j / (n - 1)), p = F.from(x, y, h(x, y)); pos.push(p.x, p.y, p.z); if (i < n - 1 && j < n - 1) { const k = i * n + j; idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, mat({ color, roughness: rough, clearcoat: wet, clearcoatRoughness: 0.4 })); m.receiveShadow = true; group.add(m); return m;
  }
  // Lobules of fat: 0 in the clefts, 1 on the top of a lobule about r wide.
  function lobules(x, y, r = 0.4) { const u = x / r, w = y / r, i = Math.floor(u), j = Math.floor(w); let d = 9, e = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const q = Math.hypot(i + a + hash(i + a, j + b) - u, j + b + hash(j + b + 7, i + a + 3) - w); if (q < d) { e = d; d = q; } else if (q < e) e = q; } return ease((e - d) * 1.6); }
  // ---- cutting: parts of a mesh are left out inside balls, or beyond a plane ----
  function cuttable(mesh) {
    const own = mesh.material, m = mesh.material = own.clone(), n = 16; /* its own material: others may share the old one */ m.onBeforeCompile = own.onBeforeCompile; const k0 = own.customProgramCacheKey(); m.customProgramCacheKey = () => k0; const u = { uBall: { value: Array.from({ length: n }, () => new T.Vector4(0, 0, 0, 0)) }, uPl: { value: new T.Vector4(0, 0, 0, 0) } };
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.customProgramCacheKey = () => key + "-kit-cut";
    m.onBeforeCompile = (s, r) => {
      prev.call(m, s, r); Object.assign(s.uniforms, u);
      s.vertexShader = "varying vec3 vKit; attribute vec3 rest;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vKit = rest;");
      s.fragmentShader = `varying vec3 vKit; uniform vec4 uBall[${n}]; uniform vec4 uPl;\n` + s.fragmentShader.replace("void main() {", `void main() { for (int i = 0; i < ${n}; i++) if (uBall[i].w > 0.0 && distance(vKit, uBall[i].xyz) < uBall[i].w) discard; if (dot(uPl.xyz, uPl.xyz) > 0.0 && dot(vKit, uPl.xyz) > uPl.w) discard;`);
    };
    m.needsUpdate = true;
    const g = mesh.geometry; if (!g.attributes.rest) { const p = g.attributes.position, a = new Float32Array(p.count * 3), q = new T.Vector3(); mesh.updateWorldMatrix(true, false); for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); a.set([q.x, q.y, q.z], i * 3); } g.setAttribute("rest", new T.BufferAttribute(a, 3)); }
    return { ball: (i, p, r) => u.uBall.value[i].set(...p, r), plane: (nrm, w) => u.uPl.value.set(...nrm, w) };
  }
  // A second copy of a mesh with its own material, e.g. to take one half away.
  function copy(mesh) {
    const m = new T.Mesh(mesh.geometry.clone(), mesh.material.clone()); m.material.onBeforeCompile = mesh.material.onBeforeCompile; const k = mesh.material.customProgramCacheKey(); m.material.customProgramCacheKey = () => k;
    m.castShadow = m.receiveShadow = true; m.userData = { ...mesh.userData }; mesh.parent.add(m); m.position.copy(mesh.position); m.quaternion.copy(mesh.quaternion); m.scale.copy(mesh.scale); m.updateWorldMatrix(true, false); return m;
  }
  // ---- moving: fn(p, k) changes a world-space point in place ----
  function deform(mesh, fn) {
    const g = mesh.geometry, p = g.attributes.position; mesh.updateWorldMatrix(true, false);
    const M = mesh.matrixWorld.clone(), I = M.clone().invert(), n = p.count, base = new Float32Array(n * 3), q = new T.Vector3();
    for (let i = 0; i < n; i++) { q.fromBufferAttribute(p, i).applyMatrix4(M); base.set([q.x, q.y, q.z], i * 3); }
    const n0 = g.attributes.normal.array.slice(); let last = "0"; mesh.frustumCulled = false;
    return (...k) => {
      const key = k.map((x) => (+x).toFixed(4)).join(); if (key === last) return; last = key;
      for (let i = 0; i < n; i++) { q.set(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]); fn(q, ...k); q.applyMatrix4(I); p.setXYZ(i, q.x, q.y, q.z); }
      p.needsUpdate = true; if (k.every((x) => Math.abs(x) < 1e-4)) { g.attributes.normal.array.set(n0); g.attributes.normal.needsUpdate = true; } else smooth(g);
    };
  }
  function smooth(g) { // normals averaged over points that share a place, so seams don't show
    if (!g.userData.same) { const p = g.attributes.rest || g.attributes.position, m = new Map(), s = new Int32Array(p.count); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((x) => Math.round(x * 2000)).join(); if (!m.has(k)) m.set(k, m.size); s[i] = m.get(k); } g.userData.same = s; g.userData.places = m.size; }
    g.computeVertexNormals(); const n = g.attributes.normal, s = g.userData.same, a = new Float32Array(g.userData.places * 3);
    for (let i = 0; i < n.count; i++) { a[s[i] * 3] += n.getX(i); a[s[i] * 3 + 1] += n.getY(i); a[s[i] * 3 + 2] += n.getZ(i); }
    for (let i = 0; i < n.count; i++) { const k = s[i] * 3, l = Math.hypot(a[k], a[k + 1], a[k + 2]) || 1; n.setXYZ(i, a[k] / l, a[k + 1] / l, a[k + 2] / l); }
  }
  const pull = (p, c, r, d, k) => { const e = k * Math.exp(-((p.x - c[0]) ** 2 + (p.y - c[1]) ** 2 + (p.z - c[2]) ** 2) / (r * r)); p.x += d[0] * e; p.y += d[1] * e; p.z += d[2] * e; };
  const turn = (p, c, axis, ang) => { p.sub(c).applyAxisAngle(axis, ang).add(c); };
  // Move whole meshes: turned about a point, then shifted.
  function rigid(list, c, axis) { const C = V(c), A = V(axis).normalize(), rest = list.map((m) => { const w = m.position.clone(); return [m, w, m.quaternion.clone()]; }); return (ang, d) => { const Q = new T.Quaternion().setFromAxisAngle(A, ang); rest.forEach(([m, p0, q0]) => { m.quaternion.copy(Q).multiply(q0); m.position.copy(p0).sub(C).applyQuaternion(Q).add(C).add(V(d)); }); }; }

  // A small vessel or band drawn for the film: through some points, from one width to another.
  function tube(pts, r0, r1, color, o = {}) { const c = new T.CatmullRomCurve3(pts.map(V)), n = 40, g = new T.TubeGeometry(c, n, 1, 10), p = g.attributes.position; for (let i = 0; i <= n; i++) { const w = c.getPointAt(i / n), r = mix(r0, r1, i / n); for (let j = 0; j <= 10; j++) { const q = i * 11 + j; p.setXYZ(q, w.x + (p.getX(q) - w.x) * r, w.y + (p.getY(q) - w.y) * r, w.z + (p.getZ(q) - w.z) * r); } } g.computeVertexNormals(); const m = new T.Mesh(g, mat({ color, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4, ...o })); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m); return m; }
  // A tube that can be bent: bend(fn) moves the points along its middle and the wall follows, so it
  // never shears or flattens. at(p) finds the place along it nearest to p, step(u, d) goes d further.
  function strand(pts, r0, r1, color, o = {}) {
    const m = tube(pts, r0, r1, color, o), c = new T.CatmullRomCurve3(pts.map(V)), len = c.getLength(), n = Math.max(24, Math.min(160, Math.ceil(len / 0.045))), sides = 10;
    m.geometry.dispose(); m.geometry = new T.TubeGeometry(c, n, 1, sides); const g = m.geometry, p = g.attributes.position, N = g.attributes.normal;
    const mid = Array.from({ length: n + 1 }, (_, i) => c.getPointAt(i / n)), now = mid.map((q) => q.clone()), t = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), w = new T.Vector3();
    const wall = () => { a.set(0.31, 0.42, 0.85); for (let i = 0; i <= n; i++) { t.copy(now[Math.min(n, i + 1)]).sub(now[Math.max(0, i - 1)]); if (t.lengthSq() < 1e-12) t.set(0, 1, 0); t.normalize(); a.addScaledVector(t, -a.dot(t)); if (a.lengthSq() < 1e-6) a.set(t.y, -t.x, 0.01); a.normalize(); b.crossVectors(t, a); const r = mix(r0, r1, i / n); for (let j = 0; j <= sides; j++) { const f = (j / sides) * Math.PI * 2; w.copy(a).multiplyScalar(-Math.cos(f)).addScaledVector(b, Math.sin(f)); const q = i * (sides + 1) + j; N.setXYZ(q, w.x, w.y, w.z); p.setXYZ(q, now[i].x + w.x * r, now[i].y + w.y * r, now[i].z + w.z * r); } } p.needsUpdate = N.needsUpdate = true; };
    wall(); g.setAttribute("rest", new T.BufferAttribute(p.array.slice(), 3));
    return { mesh: m, len, at: (x) => { let k = 0, d = 1e9; mid.forEach((q, i) => { const e = q.distanceTo(V(x)); if (e < d) { d = e; k = i; } }); return k / n; }, step: (u, d) => c.getPointAt(clamp(u + d / len)), bend: (fn) => { mid.forEach((q, i) => { now[i].copy(q); fn(now[i], i / n); }); wall(); } };
  }
  // ---- instruments: tip at the origin, handle along +y ----
  const steel = mat({ color: 0xc9ced4, metalness: 0.9, roughness: 0.28 }), dark = mat({ color: 0x3a4048, metalness: 0.7, roughness: 0.4 }), gold = mat({ color: 0xd8b25a, metalness: 0.8, roughness: 0.35 });
  const top = (g) => { g.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.renderOrder = 30; o.castShadow = true; } }); g.visible = false; group.add(g); return g; };
  const Y = new T.Vector3(0, 1, 0);
  function scalpel(k = 1) {
    const g = new T.Group(), s = new T.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.3, 0.25, 0.27, 0.85); s.lineTo(0.02, 0.95); s.lineTo(0, 0);
    const h = new T.Mesh(new T.BoxGeometry(0.28, 9, 0.09), dark); h.position.set(0.14, 5.3, 0.01); g.add(new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false }), steel), h); g.scale.setScalar(k); return top(g);
  }
  // Two jaws that open (0 to 1): "scissors", "clamp" (artery forceps) or "forceps" (tissue forceps).
  function jaws(kind, k = 1) {
    const g = new T.Group(), J = [-1, 1].map((s) => {
      const a = new T.Group(), len = kind === "scissors" ? 2.0 : 1.7, pts = kind === "forceps" ? [[0, 0, 0], [s * 0.1, 1.2, 0], [s * 0.26, 4, 0], [s * 0.1, 9, 0]] : [[0, 0, 0], [s * 0.05, len * 0.6, 0], [s * 0.04, len, 0], [-s * 0.12, len + 1.5, 0], [-s * 0.42, 9, 0], [-s * 0.62, 14, 0]];
      const c = new T.CatmullRomCurve3(pts.map(V)), t = new T.Mesh(new T.TubeGeometry(c, 60, 0.085, 10), steel), p = t.geometry.attributes.position; // slimmer towards the tip
      for (let i = 0; i <= 60; i++) { const w = c.getPointAt(i / 60), f = clamp(0.35 + w.y * 0.45, 0.35, 1); for (let j = 0; j <= 10; j++) { const q = i * 11 + j; p.setXYZ(q, w.x + (p.getX(q) - w.x) * f, w.y + (p.getY(q) - w.y) * f, w.z + (p.getZ(q) - w.z) * f * (kind === "scissors" && w.y < len ? 0.5 : 1)); } }
      t.geometry.computeVertexNormals(); const piv = kind === "forceps" ? 9 : len; t.position.y = -piv; a.position.y = piv; a.add(t); g.add(a); return [a, s];
    });
    if (kind !== "forceps") { const r = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 0.2, 16), dark); r.rotation.x = Math.PI / 2; r.position.y = kind === "scissors" ? 2 : 1.7; g.add(r); }
    g.scale.setScalar(k); top(g); g.open = (x) => J.forEach(([a, s]) => { a.rotation.z = (kind === "forceps" ? -s * 0.03 : s * 0.2) * -x * -1; }); g.open(0); return g;
  }
  function retractor(k = 1, w = 0.9) { // a right-angled blade: hooks tissue at the origin, handle rising along +y
    const s = new T.Shape(); s.moveTo(0, -1.0); s.quadraticCurveTo(0.12, 0, 0.35, 0.35); s.lineTo(0.35, 11); s.lineTo(0.47, 11); s.lineTo(0.47, 0.3); s.quadraticCurveTo(0.24, -0.1, 0.13, -1.02); s.lineTo(0, -1.0);
    const m = new T.Mesh(new T.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 12 }), steel); m.position.z = -w / 2; const g = new T.Group(); g.add(m); g.scale.setScalar(k); return top(g);
  }
  function sucker(k = 1) { const c = new T.CatmullRomCurve3([[0, 0, 0], [0, 1.5, 0], [0.1, 3, 0], [0.7, 5, 0], [2, 9, 0]].map(V)), g = new T.Group(); g.add(new T.Mesh(new T.TubeGeometry(c, 50, 0.07, 16), steel)); g.scale.setScalar(k); return top(g); }
  // Put a tool's tip at p, pointing back along dir; show slides it in from outside. roll turns it about its length.
  function hold(g, p, dir, show, roll = 0) {
    g.visible = show > 0.002; if (!g.visible) return; const d = V(dir).normalize();
    g.quaternion.setFromUnitVectors(Y, d).multiply(new T.Quaternion().setFromAxisAngle(Y, roll)); g.position.copy(V(p)).addScaledVector(d, (1 - show) * 9);
  }
  function clips(list, size = 1) { // small titanium clips: [point, direction of the vessel]
    const ms = list.map(([p, d]) => { const g = new T.Group(), D = V(d).normalize(), m = new T.Mesh(new T.TorusGeometry(0.15 * size, 0.04 * size, 10, 28), steel); m.scale.set(1, 1, 1.6); g.add(m); g.position.copy(V(p)); g.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), D); m.castShadow = true; m.scale.multiplyScalar(1); g.visible = false; group.add(g); return g; });
    return { set: (on) => ms.forEach((m) => { m.visible = on > 0.01; m.scale.setScalar(mix(1.8, 1, clamp(on))); }), list: ms };
  }
  // ---- light: opacity and glow of everything, from lists given per frame ----
  const base = new Map(); let known = false;
  function remember() { known = true; for (const [id, s] of v.structures) s.root.traverse((o) => { if (o.isMesh && !base.has(o)) base.set(o, { id, e: o.material.emissive.clone(), op: o.userData.baseOpacity ?? o.material.opacity }); }); }
  function light(t, glow, colors, { fade = {}, onTop = [], solid = true } = {}) {
    if (!known) remember();
    for (const [o, b] of base) {
      const g = glow.filter((x) => x[0] === b.id).reduce((m, x) => Math.max(m, ease((t - x[1]) / 0.5) * ease((x[2] - t) / 0.5)), 0), m = o.material, f = fade[b.id];
      const lit = onTop.includes(b.id) && g > 0.02, op = lit ? Math.max(0.55 + 0.44 * g, 0) : f !== undefined ? f : solid ? 1 : b.op;
      if (o.userData.off) { o.visible = false; continue; } o.visible = op > 0.01;
      const tr = op < 0.995; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = op; m.depthWrite = !tr || op > 0.6; o.castShadow = op > 0.6;
      if (m.depthTest === lit) { m.depthTest = !lit; o.renderOrder = lit ? 20 : 0; m.needsUpdate = true; }
      m.emissive.copy(b.e); if (g > 0 && colors[b.id]) m.emissive.add(new T.Color(colors[b.id]).multiplyScalar(g * (0.4 + 0.1 * Math.sin(t * 4))));
    }
  }
  function setup(hidden = []) { v.landmarks.group.visible = false; v.setLayers(Object.keys(v.layerVisible)); v.setFocus([]); v.setDanger([]); v.hidden.clear(); hidden.forEach((id) => v.hidden.add(id)); v.refresh(); v.scene.updateMatrixWorld(true); }
  const anchor = (id) => v.structures.get(id).anchor.toArray();
  return { T, v, V, clamp, mix, ease, ramp, during, hash, group, mat, meshes, frame, heights, skin, bed, lobules, cuttable, copy, deform, pull, turn, rigid, where, tube, strand, scalpel, jaws, retractor, sucker, hold, clips, light, setup, anchor, steel, dark, gold, top };
};
