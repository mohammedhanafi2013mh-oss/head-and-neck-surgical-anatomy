// A small Three.js viewer: orbit/zoom/pan, click-to-select, hover labels,
// layer visibility and highlighting. Region models register builder functions
// on window.ANATOMY.models and get the material helpers below.

(function () {
  const V3 = (p) => new THREE.Vector3(p[0], p[1], p[2]);

  // Material recipes per tissue type: wet, slightly glossy soft tissue,
  // matte bone, glossy vessels.
  const TISSUE = {
    bone: { color: 0xd8c9a5, roughness: 0.7, clearcoat: 0.08 },
    spongy: { color: 0xdccba6, roughness: 0.65, clearcoat: 0.15 }, // cut bone with hollow cells
    muscle: { color: 0xa63c3c, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.6, sheenColor: 0xff9a8f },
    gland: { color: 0xd8a06a, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5, sheen: 0.4, sheenColor: 0xffd6a8 },
    duct: { color: 0xf1e2b0, roughness: 0.35, clearcoat: 0.5 },
    artery: { color: 0xc4201f, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 },
    vein: { color: 0x2d4a9e, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 },
    nerve: { color: 0xf0d064, roughness: 0.4, clearcoat: 0.4, sheen: 0.5, sheenColor: 0xfff2c0 },
    node: { color: 0x86ad6a, roughness: 0.5, clearcoat: 0.3 },
    cartilage: { color: 0xe7c3b4, roughness: 0.45, clearcoat: 0.3, sheen: 0.4, sheenColor: 0xffe2d6 },
    // Moist lining (tongue, palate, gums): glossy, with fine papillae.
    mucosa: { color: 0xdc8f8a, roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.25, sheen: 0.35, sheenColor: 0xffc4bd },
    // Fascial spaces: translucent volumes around their contents.
    space: { color: 0x7fb8e6, roughness: 0.85, clearcoat: 0 },
    // Skin (auricle, ear canal): soft sheen, fine pores, and a faint warm glow
    // in the shadows standing in for light scattered under the surface.
    lip: { color: 0xc9716a, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.3, sheenColor: 0xffc4bd },
    face: { color: 0xc4998a, roughness: 0.6, clearcoat: 0.08, clearcoatRoughness: 0.55, sheen: 0.35, sheenColor: 0xffb89c },
    skin: { color: 0xe0ae94, roughness: 0.52, clearcoat: 0.12, clearcoatRoughness: 0.45, sheen: 0.8, sheenColor: 0xffc2ad, emissive: 0x3a1408 },
    // Thin glistening membrane (eardrum): pearly, with a sharp light reflex.
    membrane: { color: 0xd9d3cf, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, sheen: 0.5, sheenColor: 0xf4eee8 }
  };

  // The "Lifelike" look: colours nearer to the operating field, with fibre
  // bundles, lobules, fat and fine vessels drawn in the shader (LIFE below).
  // On while a region is built that way; see load().
  let lifelike = null;
  const LIFELIKE_TISSUE = {
    bone: { color: 0xcbbb9f, roughness: 0.62, clearcoat: 0.16, clearcoatRoughness: 0.45 },
    spongy: { color: 0xe2cfa8, roughness: 0.6, clearcoat: 0.3, clearcoatRoughness: 0.4 },
    tooth: { color: 0xf8e6d0, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.15 },
    muscle: { color: 0xa9483d, roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.36, sheen: 0.3, sheenColor: 0xffb0a0 },
    gland: { color: 0xd6ad7c, roughness: 0.52, clearcoat: 0.4, clearcoatRoughness: 0.35, sheen: 0.2, sheenColor: 0xffd6b8 },
    duct: { color: 0xdccbb0, roughness: 0.4, clearcoat: 0.5 },
    artery: { color: 0xb03a30, roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.28 },
    vein: { color: 0x4a4f7c, roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.25 },
    nerve: { color: 0xeadfba, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3, sheen: 0.2, sheenColor: 0xfff6dc },
    node: { color: 0xb08a72, roughness: 0.5, clearcoat: 0.4 },
    cartilage: { color: 0xdcb8a6, roughness: 0.5, clearcoat: 0.25 },
    lip: { color: 0xa95a53, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.35, sheen: 0.3, sheenColor: 0xffc4bd },
    face: { color: 0xb48d7c, roughness: 0.56, clearcoat: 0.22, clearcoatRoughness: 0.42, sheen: 0.2, sheenColor: 0xffcdbd },
    skin: { color: 0xd3a68e, roughness: 0.55, clearcoat: 0.1, clearcoatRoughness: 0.5, sheen: 0.4, sheenColor: 0xffc2ad },
    fat: { color: 0xd9b469, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 0.2, sheenColor: 0xfff0c8 },
    mucosa: { color: 0xc97a72, roughness: 0.45, clearcoat: 0.7, clearcoatRoughness: 0.22, sheen: 0.25, sheenColor: 0xffc4bd },
    tongue: { color: 0xba625e, roughness: 0.55, clearcoat: 0.5, clearcoatRoughness: 0.35, sheen: 0.3, sheenColor: 0xffc4bd },
    tonsil: { color: 0xc06a62, roughness: 0.45, clearcoat: 0.65, clearcoatRoughness: 0.25 },
    thyroid: { color: 0x8c4636, roughness: 0.42, clearcoat: 0.65, clearcoatRoughness: 0.25 },
    parathyroid: { color: 0xb9813f, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25 },
    brain: { color: 0xd9bfae, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.25 },
    fascia: { color: 0xd9d3c8, roughness: 0.4, clearcoat: 0.55, clearcoatRoughness: 0.3 },
    sclera: { color: 0xe9e4da, roughness: 0.25, clearcoat: 0.9, clearcoatRoughness: 0.1 },
    iris: { color: 0x6b4a2c, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.1 },
    pupil: { color: 0x07080a, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.08 },
    cornea: { color: 0xf4f8fa, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, opacity: 0.12 }
  };

  // Structures whose tissue is told apart only in the lifelike look, in every region.
  const LIFE_KIND = {};
  const NAMED = [[/tooth|incisor|canine|premolar/i, "tooth"], [/^cornea/i, "cornea"], [/^lens/i, "pupil"]]; // by the mesh's own name
  const TENDON = {}; // how much of a muscle's ends is tendon: little where it ends in skin, lining or a midline raphe
  const each = (table, value, ids) => ids.split(" ").forEach((id) => { table[id] = value; });
  each(LIFE_KIND, "thyroid", "thyroid");
  each(LIFE_KIND, "parathyroid", "parathyroid_superior parathyroid_inferior pituitary");
  each(LIFE_KIND, "fat", "thymus orbit_contents");
  each(LIFE_KIND, "tonsil", "tonsils");
  each(LIFE_KIND, "tongue", "tongue");
  each(LIFE_KIND, "mucosa", "nasopharynx nasal_mucosa vestibular_folds");
  each(LIFE_KIND, "brain", "brainstem");
  each(LIFE_KIND, "bone", "cochlea labyrinth");
  each(LIFE_KIND, "cartilage", "larynx oesophagus_trachea");
  each(LIFE_KIND, "sclera", "globe");
  each(LIFE_KIND, "iris", "inner_eye");
  each(LIFE_KIND, "space", "triangle");
  each(LIFE_KIND, "fascia", "investing_fascia galea tmj_capsule sphenomandibular stylomandibular pterygospinous thyrohyoid_membrane cricothyroid_membrane quadrangular_membrane vocal_folds tarsi lockwood annulus tentorium");
  each(TENDON, 0.02, "frontalis occipitalis temporoparietalis orbicularis_oculi corrugator procerus nasalis depressor_septi orbicularis_oris levator_labii zygomaticus_minor zygomaticus_major levator_anguli_oris risorius depressor_anguli_oris depressor_labii mentalis facial_muscles platysma constrictor constrictors superior_constrictor pharynx laryngopharynx oesophagus genioglossus hyoglossus styloglossus salpingopharyngeus stylopharyngeus mylohyoid pca lca interarytenoid thyroarytenoid cricothyroid");
  const ACROSS = {}; // these run across towards the midline, not along the muscle's length
  each(ACROSS, [1, 0.02, 0], "constrictor constrictors superior_constrictor mylohyoid");
  each(TENDON, 0.06, "sternohyoid sternothyroid thyrohyoid strap geniohyoid trapezius levator_scapulae splenius");

  // How much baked ambient occlusion darkens the most enclosed surfaces (0–1).
  const AO_STRENGTH = 0.75;

  const helpers = {
    V3,

    tissue(kind, opts = {}) {
      const t = (lifelike && LIFELIKE_TISSUE[kind]) || TISSUE[kind] || TISSUE.muscle;
      const opacity = t.opacity ?? opts.opacity ?? 1;
      const m = new THREE.MeshPhysicalMaterial({
        color: opts.color ?? t.color,
        roughness: t.roughness,
        metalness: 0,
        clearcoat: t.clearcoat || 0,
        clearcoatRoughness: t.clearcoatRoughness ?? 0.3,
        ior: t.ior ?? 1.4, // soft tissue reflects like water (~1.33–1.45), not glass (1.5)
        transparent: opacity < 1,
        opacity,
        depthWrite: opacity >= 1,
        side: THREE.DoubleSide
      });
      // Sheen takes a number from r133; older builds lack sheenColor.
      if (t.emissive) m.emissive.setHex(t.emissive);
      if (t.sheen && "sheenColor" in m) {
        m.sheen = t.sheen;
        m.sheenColor.setHex(t.sheenColor);
        m.sheenRoughness = 0.6;
      }
      if (lifelike && LIFE[kind] && kind !== "duct" && opts.color !== undefined) m.color.lerp(new THREE.Color(t.color), kind === "node" ? 0.5 : 0.8); // keep a hint of the region's own colour (the level, for nodes)
      if (SURFACE[kind] || SCATTER[kind]) patchTissue(m, kind);
      return m;
    },

    // Point muscle fibres along the mesh's longest axis (first principal
    // component of its vertices), which follows the muscle's line of pull.
    setFiberDirection(mesh) {
      const pos = mesh.geometry.attributes.position;
      const mean = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) mean.x += pos.getX(i), mean.y += pos.getY(i), mean.z += pos.getZ(i);
      mean.divideScalar(pos.count);
      const c = [0, 0, 0, 0, 0, 0]; // xx xy xz yy yz zz
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) - mean.x, y = pos.getY(i) - mean.y, z = pos.getZ(i) - mean.z;
        c[0] += x * x; c[1] += x * y; c[2] += x * z; c[3] += y * y; c[4] += y * z; c[5] += z * z;
      }
      let v = new THREE.Vector3(1, 1, 1).normalize();
      for (let k = 0; k < 30; k++) {
        v = new THREE.Vector3(
          c[0] * v.x + c[1] * v.y + c[2] * v.z,
          c[1] * v.x + c[3] * v.y + c[4] * v.z,
          c[2] * v.x + c[4] * v.y + c[5] * v.z
        ).normalize();
      }
      mesh.material.userData.fiber.copy(v);
    },

    // Decode a region's packed meshes (from tools/export_zanatomy.py) into
    // one entry per structure id, shaded by the model's `look` table.
    fromMeshes(key, look) {
      const { header, data } = window.ANATOMY.meshes[key];
      const text = atob(data);
      const bytes = new Uint8Array(text.length);
      for (let i = 0; i < bytes.length; i++) bytes[i] = text.charCodeAt(i);
      const bin = bytes.buffer;
      const lo = header.min, hi = header.max;
      const scale = [0, 1, 2].map((i) => (hi[i] - lo[i]) / 65535);
      const byId = new Map();
      for (const m of header.meshes) {
        const q = new Int16Array(bin, m.positions, m.vertexCount * 3);
        const pos = new Float32Array(q.length);
        for (let i = 0; i < q.length; i++) {
          const axis = i % 3;
          pos[i] = (q[i] + 32768) * scale[axis] + lo[axis];
        }
        const Index = m.indexType === "u32" ? Uint32Array : Uint16Array;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        const style = look[m.id] || { kind: "muscle" };
        // A lifelike-only tissue (LIFE_KIND) replaces the region's colour, which is a textbook one.
        const named = (NAMED.find(([re]) => re.test(m.name)) || [])[1];
        const life = lifelike && (named || LIFE_KIND[m.id]), kind = life || style.kind;
        if (lifelike && kind === "node") { // bean-like, not perfect balls
          for (let i = 0; i < pos.length; i += 3) {
            const x = pos[i], y = pos[i + 1], z = pos[i + 2];
            pos[i] += 0.05 * Math.sin(y * 6 + z * 4); pos[i + 1] += 0.07 * Math.sin(z * 7 + x * 5); pos[i + 2] += 0.07 * Math.sin(x * 6 + y * 5);
          }
        }
        geo.setIndex(new THREE.BufferAttribute(new Index(bin, m.indices, m.indexCount), 1));
        geo.computeVertexNormals();
        geo.computeBoundingBox();
        const material = helpers.tissue(kind, (life && life !== "space") || (lifelike && kind === "duct" && !/^route_|(frontal|maxillary|sphenoid)_drainage/.test(m.id)) ? { ...style, color: undefined, ...(named === "tooth" && { opacity: 1 }) } : named === "tooth" ? { ...style, color: 0xf1ead9, opacity: 1 } : style); // teeth stay solid in a see-through jaw
        if (style.front) material.userData.front = material.transparent = true;
        if (style.inside) material.side = THREE.FrontSide; // a lining: seen from within only
        if (lifelike && lifelike.boneTone && kind === "bone") material.userData.tone.value = lifelike.boneTone;
        if (lifelike && style.life) material.color.setHex(style.life); // its own lifelike colour
        if (style.drill) addDrill(material);
        const aoStrength = style.ao ?? AO_STRENGTH; // a structure deep inside others can ask for less
        if (m.ao !== undefined && aoStrength > 0) {
          // Baked ambient occlusion (tools/export_zanatomy.py): darken folds,
          // crevices and contact areas through the vertex colour.
          const ao = new Uint8Array(bin, m.ao, m.vertexCount);
          const col = new Float32Array(m.vertexCount * 3);
          for (let i = 0; i < m.vertexCount; i++) {
            const shade = 1 - aoStrength * (1 - Math.pow(ao[i] / 255, 1.3));
            col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = shade;
          }
          geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
          material.vertexColors = true;
        }
        const mesh = new THREE.Mesh(geo, material);
        if (kind === "muscle") {
          helpers.setFiberDirection(mesh);
          if (lifelike) layFibres(mesh, { dir: ACROSS[m.id], straight: m.id in ACROSS, ...(TENDON[m.id] && { tendon: [TENDON[m.id], TENDON[m.id]] }), ...(lifelike.fibres && lifelike.fibres[m.id]) });
        } else if (lifelike && ["gland", "tonsil"].includes(kind)) {
          if (kind === "tonsil") mesh.userData.lumps = 0.045; // pitted by its crypts, not knobbly
          lobulate(mesh);
        }
          else if (kind === "brain") soften(mesh);
        if (!byId.has(m.id)) byId.set(m.id, []);
        byId.get(m.id).push(mesh);
      }
      return [...byId].map(([id, objects]) => ({ id, label: helpers.labelPoint(objects[0]), objects }));
    },

    // A vertex near the middle of the mesh, so labels sit on the structure
    // even for long curved vessels and nerves.
    labelPoint(mesh) {
      const centre = mesh.geometry.boundingBox.getCenter(new THREE.Vector3());
      const pos = mesh.geometry.attributes.position;
      const v = new THREE.Vector3();
      let best = 0, bestD = Infinity;
      for (let i = 0; i < pos.count; i += 3) {
        const d = v.fromBufferAttribute(pos, i).distanceToSquared(centre);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      v.fromBufferAttribute(pos, best);
      return [v.x, v.y, v.z];
    }
  };

  // Lifelike muscle: coordinates that run with the fibres. The muscle is cut into
  // slices along its line of pull; each point is placed by where it lies in its
  // slice, so fibres bend with the belly and gather where it narrows.
  // opts: dir (line of pull, towards the upper end), straight (parallel fibres, for sheets), tendon ([lower, upper] share).
  function layFibres(mesh, opts = {}) {
    const pos = mesh.geometry.attributes.position, n = pos.count, N = 18;
    const d = opts.dir ? V3(opts.dir).normalize() : mesh.material.userData.fiber.clone();
    if (d.y < 0) d.negate();
    const P = Array.from({ length: n }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i));
    const mean = P.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(n);
    // Widest direction across the pull, then the thickness.
    const a0 = new THREE.Vector3(1, 0, 0).cross(d).normalize(), b0 = d.clone().cross(a0);
    let aa = 0, ab = 0, bb = 0;
    const q = new THREE.Vector3();
    for (const p of P) { q.subVectors(p, mean); const x = q.dot(a0), y = q.dot(b0); aa += x * x; ab += x * y; bb += y * y; }
    const turn = 0.5 * Math.atan2(2 * ab, aa - bb);
    const u = a0.clone().multiplyScalar(Math.cos(turn)).addScaledVector(b0, Math.sin(turn)), v = d.clone().cross(u);
    const S = P.map((p) => p.dot(d)), lo = Math.min(...S), hi = Math.max(...S), step = (hi - lo) / (N - 1) || 1;
    let slices = Array.from({ length: N }, () => ({ min: Infinity, max: -Infinity, y: 0, w: 0 }));
    P.forEach((p, i) => {
      const s = slices[Math.round((S[i] - lo) / step)], x = p.dot(u);
      s.min = Math.min(s.min, x); s.max = Math.max(s.max, x); s.y += p.dot(v); s.w++;
    });
    const full = slices.filter((s) => s.w > 2).map((s) => s);
    slices = slices.map((s, i) => (s.w > 2 ? s : full.reduce((best, f) => (Math.abs(slices.indexOf(f) - i) < Math.abs(slices.indexOf(best) - i) ? f : best), full[0])))
      .map((s) => [(s.min + s.max) / 2, (s.max - s.min) / 2, s.y / s.w]);
    for (let k = 0; k < 3; k++) slices = slices.map((s, i) => s.map((x, j) => (slices[Math.max(0, i - 1)][j] + 2 * x + slices[Math.min(N - 1, i + 1)][j]) / 4));
    const typical = slices.reduce((a, s) => a + s[1], 0) / N;
    const fib = new Float32Array(n * 3);
    P.forEach((p, i) => {
      if (opts.straight) return fib.set([p.dot(u), p.dot(v), S[i]], i * 3);
      const f = (S[i] - lo) / step, k = Math.min(N - 2, Math.floor(f)), t = f - k;
      const [cx, w, cy] = slices[k].map((x, j) => x * (1 - t) + slices[k + 1][j] * t);
      fib[i * 3] = (p.dot(u) - cx) * (typical / Math.max(w, typical * 0.35));
      fib[i * 3 + 1] = p.dot(v) - cy;
      fib[i * 3 + 2] = S[i];
    });
    mesh.geometry.setAttribute("fib", new THREE.BufferAttribute(fib, 3));
    mesh.material.userData.span.set(lo, hi);
    if (opts.tendon) mesh.material.userData.tendon.set(...opts.tendon);
  }

  // A finer mesh of the same shape, up to about 24,000 triangles.
  function refine(mesh) {
    const g = mesh.geometry;
    let pos = [...g.attributes.position.array], col = g.attributes.color ? [...g.attributes.color.array] : null, idx = [...g.index.array];
    const long = Math.max(...g.boundingBox.getSize(new THREE.Vector3()).toArray());
    for (let pass = 0; pass < 4 && idx.length / 3 < 24000 && Math.sqrt((long * long) / (idx.length / 6)) > 0.045; pass++) {
      const mid = new Map(), next = [];
      const half = (a, b) => {
        const key = a < b ? a * 1e6 + b : b * 1e6 + a;
        if (!mid.has(key)) {
          mid.set(key, pos.length / 3);
          for (let j = 0; j < 3; j++) pos.push((pos[a * 3 + j] + pos[b * 3 + j]) / 2);
          if (col) for (let j = 0; j < 3; j++) col.push((col[a * 3 + j] + col[b * 3 + j]) / 2);
        }
        return mid.get(key);
      };
      for (let i = 0; i < idx.length; i += 3) {
        const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]], ab = half(a, b), bc = half(b, c), ca = half(c, a);
        next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
      }
      idx = next;
    }
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    if (col) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.deleteAttribute("normal");
    g.computeVertexNormals();
  }

  // Lifelike brain: hard creases of the coarse model rounded off (Taubin
  // smoothing, which keeps the size).
  function soften(mesh) {
    const g = mesh.geometry, p = g.attributes.position.array, n = p.length / 3, idx = g.index.array;
    // Join vertices that share a place, so the surface has no seams.
    const at = new Map();
    const first = Array.from({ length: n }, (_, i) => {
      const key = ((Math.round(p[i * 3] * 500) + 8192) * 16384 + Math.round(p[i * 3 + 1] * 500) + 8192) * 16384 + Math.round(p[i * 3 + 2] * 500) + 8192;
      if (!at.has(key)) at.set(key, i);
      return at.get(key);
    });
    for (let i = 0; i < idx.length; i++) idx[i] = first[idx[i]];
    const sum = new Float32Array(n * 3), count = new Uint16Array(n);
    for (const share of [0.5, -0.52, 0.5, -0.52, 0.5, -0.52, 0.5, -0.52, 0.5, -0.52, 0.5, -0.52, 0.5, -0.52, 0.5, -0.52]) {
      sum.fill(0); count.fill(0);
      for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) {
        const a = idx[i + k], b = idx[i + (k + 1) % 3];
        for (let j = 0; j < 3; j++) { sum[a * 3 + j] += p[b * 3 + j]; sum[b * 3 + j] += p[a * 3 + j]; }
        count[a]++; count[b]++;
      }
      for (let i = 0; i < n; i++) if (count[i]) for (let j = 0; j < 3; j++) p[i * 3 + j] += share * (sum[i * 3 + j] / count[i] - p[i * 3 + j]);
    }
    g.computeVertexNormals();
    g.computeBoundingBox();
  }

  // Lifelike gland: a finer mesh, raised into rounded lobules. The attribute
  // "lump" keeps the height (0 in the grooves, 1 on top) for the colour.
  function lobulate(mesh) {
    refine(mesh);
    const g = mesh.geometry;
    const rand = (x, y, z, k) => { const t = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 19.3) * 43758.5453; return t - Math.floor(t); };
    // Each cell's centre is worked out once: neighbouring vertices share cells.
    const centres = new Map();
    const centre = (X, Y, Z) => {
      const key = ((X + 512) * 1024 + Y + 512) * 1024 + Z + 512;
      let c = centres.get(key);
      if (!c) centres.set(key, c = [X + rand(X, Y, Z, 0) * 0.85, Y + rand(X, Y, Z, 1) * 0.85, Z + rand(X, Y, Z, 2) * 0.85]);
      return c;
    };
    const height = (x, y, z) => { // rounded cells: 1 at a centre, 0 at the border
      const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
      let a = 81, b = 81; // squared distances to the nearest two centres
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        const c = centre(i + dx, j + dy, k + dz);
        const ex = c[0] - x, ey = c[1] - y, ez = c[2] - z, e = ex * ex + ey * ey + ez * ez;
        if (e < a) { b = a; a = e; } else if (e < b) b = e;
      }
      const t = Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) / 0.55);
      return Math.sqrt(t * (2 - t));
    };
    const p = g.attributes.position, nrm = g.attributes.normal, lump = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const l = height(x * 2.3, y * 2.3, z * 2.3) * 0.65 + height(x * 5 + 9, y * 5, z * 5) * 0.35;
      lump[i] = l;
      const up = (l - 0.6) * (mesh.userData.lumps ?? 0.1);
      p.setXYZ(i, x + nrm.getX(i) * up, y + nrm.getY(i) * up, z + nrm.getZ(i) * up);
    }
    g.setAttribute("lump", new THREE.BufferAttribute(lump, 1));
    g.computeVertexNormals();
    g.computeBoundingBox();
  }

  // Procedural surface relief, added to the standard shader as bump mapping
  // from a height field in object space (centimetres): fibre bundles on
  // muscle, lobules on glands, fine grain on bone.
  const SURFACE = {
    muscle: { strength: 0.012, height: "fibers(p)" },
    gland: { strength: 0.03, height: "lobules(p)" },
    mucosa: { strength: 0.0025, height: "vnoise(p * 22.0) * 0.75 + vnoise(p * 48.0) * 0.25" },
    bone: { strength: 0.01, height: "vnoise(p * 7.0) * 0.6 + vnoise(p * 19.0) * 0.4" },
    node: { strength: 0.01, height: "vnoise(p * 9.0)" },
    skin: { strength: 0.0022, height: "vnoise(p * 45.0) * 0.6 + vnoise(p * 95.0) * 0.25 + vnoise(p * 12.0) * 0.15" }
  };

  const NOISE_GLSL = `
    varying vec3 vObjPos;
    uniform vec3 uFiber;
    uniform float uBump;
    float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float vnoise(vec3 p) {
      vec3 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
        mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y),
        f.z);
    }
    // Long thin streaks: high frequency across the fibre, low along it.
    float fibers(vec3 p) {
      float along = dot(p, uFiber);
      vec3 across = p - along * uFiber;
      return vnoise(across * 9.0 + uFiber * along * 0.6) * 0.7 + vnoise(across * 22.0 + uFiber * along * 1.5) * 0.3;
    }
    // Rounded lobules with a little fine texture.
    float lobules(vec3 p) {
      float n = vnoise(p * 4.5);
      return smoothstep(0.25, 0.75, n) * 0.8 + vnoise(p * 14.0) * 0.2;
    }
    vec3 bumpNormal(vec3 surfPos, vec3 surfNorm, float h) {
      vec3 sx = dFdx(surfPos), sy = dFdy(surfPos);
      vec3 r1 = cross(sy, surfNorm), r2 = cross(surfNorm, sx);
      float det = dot(sx, r1);
      vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
      return normalize(abs(det) * surfNorm - grad);
    }
  `;

  // Subsurface scattering, approximated per tissue: light carried under the
  // surface reaches past the shadow line and comes back out tinted (wrap
  // lighting). wrap is how far round it reaches (0 = hard plastic edge);
  // color is the tint of the scattered light, red where blood fills the tissue.
  const SCATTER = {
    face: { wrap: 0.3, color: 0xff7a62 },
    skin: { wrap: 0.5, color: 0xff5a3c },
    fat: { wrap: 0.5, color: 0xffa040 },
    muscle: { wrap: 0.35, color: 0xff3a28 },
    gland: { wrap: 0.4, color: 0xff7a48 },
    lip: { wrap: 0.45, color: 0xff4a3c },
    mucosa: { wrap: 0.45, color: 0xff4a3c },
    cartilage: { wrap: 0.4, color: 0xffa080 },
    membrane: { wrap: 0.4, color: 0xffd6c8 },
    nerve: { wrap: 0.3, color: 0xffc860 },
    node: { wrap: 0.35, color: 0xb8d088 },
    duct: { wrap: 0.3, color: 0xffeab8 },
    artery: { wrap: 0.25, color: 0xff2414 },
    vein: { wrap: 0.2, color: 0x6a6cff },
    tooth: { wrap: 0.3, color: 0xffe2c0 },
    spongy: { wrap: 0.3, color: 0xffb070 },
    bone: { wrap: 0.12, color: 0xffd8a8 },
    tongue: { wrap: 0.45, color: 0xff4a3c },
    tonsil: { wrap: 0.45, color: 0xff4a3c },
    thyroid: { wrap: 0.35, color: 0xff5a38 },
    parathyroid: { wrap: 0.4, color: 0xff9040 },
    brain: { wrap: 0.45, color: 0xff9080 },
    fascia: { wrap: 0.4, color: 0xffd6c8 },
    sclera: { wrap: 0.4, color: 0xffd0c0 },
    iris: { wrap: 0.2, color: 0xa0b8ff }
  };
  // Lifelike surfaces: each sets h (relief), c (colour) and wet (0 dry – 1 moist)
  // at the object-space point p, in centimetres.
  const rgb = (hex) => { const c = new THREE.Color(hex); return `vec3(${[c.r, c.g, c.b].map((v) => v.toFixed(4))})`; };
  // The random numbers come from a small 3D texture: one lookup per noise value
  // instead of eight calculated hashes.
  let noiseTexture = null;
  function noise3D() {
    if (noiseTexture) return noiseTexture;
    const N = 32, d = new Uint8Array(N * N * N * 4);
    let x = 123456789;
    for (let i = 0; i < d.length; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; d[i] = x >>> 24; }
    const t = noiseTexture = new THREE.Data3DTexture(d, N, N, N);
    t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }
  const LIFE_GLSL = `
    varying vec3 vObjPos;
    varying vec3 vFib;
    varying float vLump;
    uniform float uBump;
    uniform float uTone;
    uniform vec2 uSpan;
    uniform vec2 uTendon;
    uniform highp sampler3D uNoise;
    vec4 vnoise4(vec3 p) {
      vec3 i = floor(p), f = fract(p);
      return texture(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 32.0);
    }
    float vnoise(vec3 p) { return vnoise4(p).x; }
    float fbm(vec3 p) { return vnoise(p) * 0.55 + vnoise(p * 2.13 + 7.1) * 0.3 + vnoise(p * 4.37 + 3.7) * 0.15; }
    // Rounded cells: x = distance to the nearest centre, y = to the border, z = a value per cell.
    vec3 cells(vec3 p) {
      vec3 i = floor(p), f = fract(p);
      float a = 9.0, b = 9.0, id = 0.0;
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
        vec3 g = vec3(x, y, z), n = i + g;
        vec3 o = texelFetch(uNoise, ivec3(n) & 31, 0).xyz;
        float d = length(g + o * 0.85 - f);
        if (d < a) { b = a; a = d; id = o.x; } else b = min(b, d);
      }
      return vec3(a, b - a, id);
    }
    // Fine surface vessels (0-1): lengths that taper and fade out, so they don't close into rings.
    float vessels(vec3 p, float px) {
      float m = fbm(p * 1.3 + 41.0), m2 = fbm(p * 2.0 + 77.0);
      float on = smoothstep(0.5, 0.66, m), on2 = smoothstep(0.52, 0.66, m2);
      float a = abs(fbm(p * 1.6 + 3.0) - 0.5), b = abs(fbm(p * 3.0 + 17.0) - 0.5);
      return max((1.0 - smoothstep(0.0, 0.009 * on + px * 0.5 + 0.001, a)) * on, (1.0 - smoothstep(0.0, 0.01 * on2 + px * 0.6 + 0.001, b)) * on2 * 0.7);
    }
    vec3 bumpNormal(vec3 surfPos, vec3 surfNorm, float h) {
      vec3 sx = dFdx(surfPos), sy = dFdy(surfPos);
      vec3 r1 = cross(sy, surfNorm), r2 = cross(surfNorm, sx);
      float det = dot(sx, r1);
      vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
      return normalize(abs(det) * surfNorm - grad);
    }`;
  const LIFE = {
    muscle: { strength: 0.02, code: `
      // vFib: across the muscle (x, y) and along it (z), see layFibres().
      vec2 ax = vFib.xy + (vnoise4(vec3(vFib.xy * 0.7, vFib.z * 0.6)).xy - 0.5) * 0.16;
      float along = vFib.z;
      float f1 = 1.0 - smoothstep(0.02, 0.07, px), f2 = 1.0 - smoothstep(0.008, 0.03, px);
      float bundle = vnoise(vec3(ax * 6.5, along * 0.3));
      float fine = mix(0.5, vnoise(vec3(ax * 21.0, along * 0.7)), f1), hair = mix(0.5, vnoise(vec3(ax * 55.0, along * 1.2)), f2);
      float cleft = 1.0 - smoothstep(0.0, 0.12, abs(bundle - 0.42));  // between bundles
      h = bundle * 0.5 + fine * 0.35 + hair * 0.15 - cleft * 0.25;
      c *= 0.78 + 0.32 * fine + 0.2 * hair;
      c = mix(c, c * vec3(0.66, 0.52, 0.5), cleft * 0.6);
      c = mix(c, c * vec3(1.12, 0.86, 0.82), smoothstep(0.4, 0.75, fbm(p * 0.7)) * 0.6);
      // Connective tissue: fine pale lines between the fibres.
      float line = smoothstep(0.5, 0.9, vnoise(vec3(ax * 34.0 + 5.0, along * 0.14))) * f1;
      c = mix(c, ${rgb(0xe8c0b0)}, line * 0.3);
      // White tendon, its fibres reaching into the muscle by different lengths.
      vec2 e = vec2(along - uSpan.x, uSpan.y - along) / max(uSpan.y - uSpan.x, 0.001);
      vec2 t = 1.0 - smoothstep(uTendon * 0.35, uTendon, e + uTendon * ((bundle - 0.5) * 0.7 + (vnoise(vec3(ax * 21.0, along * 0.7)) - 0.5) * 0.9));
      float tendon = max(t.x, t.y);
      c = mix(c, ${rgb(0xe9e0d2)} * (0.78 + 0.2 * fine + 0.14 * hair), tendon * 0.92);
      wet = 0.6 + 0.4 * fbm(p * 1.3 + 21.0);` },
    // The lobules themselves are in the shape, see lobulate(); this colours them.
    gland: { strength: 0.022, code: `
      vec3 w = p + (vnoise4(p * 6.0).xyz - 0.5) * 0.12;
      vec3 k = cells(w * 6.0);
      float f2 = 1.0 - smoothstep(0.03, 0.09, px), deep = 1.0 - vLump;
      h = (1.0 - k.x * k.x) * 0.6 * f2 + vnoise(p * 26.0) * 0.12 * f2;
      c *= 0.86 + 0.2 * vLump + 0.14 * (k.z - 0.5) * f2;
      c = mix(c, ${rgb(0xb98058)}, deep * 0.55);
      c = mix(c, ${rgb(0xc9886c)}, smoothstep(0.45, 0.75, fbm(p * 1.4)) * 0.35);
      c = mix(c, ${rgb(0xecd3a2)}, smoothstep(0.55, 0.95, vLump) * 0.35);
      wet = 0.5 + 0.4 * vnoise(p * 2.0);` },
    // Dry ivory bone: stained in the hollows, polished on the ridges, with fine
    // pores and shallow pits. No hairlines: they would read as fractures.
    bone: { strength: 0.013, code: `
      float f2 = 1.0 - smoothstep(0.012, 0.045, px), f1 = 1.0 - smoothstep(0.03, 0.12, px), open = 1.0;
      #ifdef USE_COLOR
        open = vColor.r;                                               // baked occlusion: 1 on ridges, low in hollows
      #endif
      float broad = fbm(p * 0.9), mottle = fbm(p * 3.4 + 7.0), grain = fbm(p * 15.0);
      float pore = smoothstep(0.64, 0.86, vnoise(p * 34.0)) * smoothstep(0.38, 0.66, fbm(p * 1.9 + 40.0)) * f2;
      float pit = smoothstep(0.7, 0.88, vnoise(p * 13.0 + 3.0)) * smoothstep(0.45, 0.7, fbm(p * 1.4 + 23.0)) * f1;
      h = mottle * 0.5 + grain * 0.35 * f2 + broad * 0.4 - pore * 0.28 - pit * 0.3;
      c *= 0.9 + 0.13 * mottle + 0.1 * (grain - 0.5) * f2;
      c = mix(c, ${rgb(0xb89a72)} * (0.4 + 0.6 * open), smoothstep(0.46, 0.74, broad) * 0.38);   // older, yellower areas
      c = mix(c, c * vec3(1.02, 0.8, 0.6), (1.0 - smoothstep(0.3, 0.85, open)) * 0.75);            // brown in the hollows
      c = mix(c, ${rgb(0xe6dcc8)}, smoothstep(0.86, 1.0, open) * smoothstep(0.5, 0.75, mottle) * 0.3); // worn ridges
      c *= 1.0 - pore * 0.3 - pit * 0.24;
      wet = 0.25 + 0.55 * smoothstep(0.4, 0.7, fbm(p * 1.2 + 31.0));` },
    // Cut mastoid bone: cream where it is open, pink-brown lining deep in the cells.
    spongy: { strength: 0.008, code: `
      float f2 = 1.0 - smoothstep(0.004, 0.02, px), open = 1.0;
      #ifdef USE_COLOR
        open = vColor.r;
      #endif
      float mottle = fbm(p * 2.4 + 7.0), grain = fbm(p * 30.0);
      h = grain * f2 + fbm(p * 11.0) * 0.6;
      c *= 0.9 + 0.16 * mottle + 0.1 * (grain - 0.5) * f2;
      c = mix(c, ${rgb(0xb9877a)}, (1.0 - smoothstep(0.35, 0.95, open)) * 0.75);
      c = mix(c, ${rgb(0xf0e2c2)}, smoothstep(0.9, 1.0, open) * 0.35);
      wet = 1.3 - open;` },
    tooth: { strength: 0.002, code: `
      h = fbm(p * 8.0);
      c *= 0.94 + 0.1 * fbm(p * 4.0);
      wet = 0.9;` },
    node: { strength: 0.012, code: `
      h = fbm(p * 8.0);
      c *= 0.8 + 0.4 * fbm(p * 5.0);
      c = mix(c, ${rgb(0x9a3a30)}, smoothstep(0.5, 0.8, fbm(p * 3.0 + 8.0)) * 0.4);
      wet = 0.8;` },
    nerve: { strength: 0.006, code: `
      h = fbm(p * 14.0);
      c *= 0.86 + 0.22 * fbm(p * 9.0);
      c = mix(c, ${rgb(0xb8483a)}, smoothstep(0.6, 0.72, vnoise(p * 7.0 + 8.0)) * 0.12);
      wet = 0.8;` },
    artery: { strength: 0.006, code: `
      h = fbm(p * 9.0);
      c *= 0.92 + 0.16 * fbm(p * 6.0);
      c = mix(c, ${rgb(0xc4685a)}, smoothstep(0.35, 0.85, fbm(p * 2.2)) * 0.32); // pale outer coat
      wet = 0.8;` },
    vein: { strength: 0.006, code: `
      h = fbm(p * 7.0);
      c = mix(c, ${rgb(0x7a5672)}, smoothstep(0.3, 0.85, fbm(p * 1.7)) * 0.4);
      wet = 0.85;` },
    skin: { strength: 0.0024, code: `
      float f2 = 1.0 - smoothstep(0.006, 0.02, px);
      h = (vnoise(p * 45.0) * 0.6 + vnoise(p * 95.0) * 0.25) * f2 + vnoise(p * 12.0) * 0.15;
      c *= 0.9 + 0.2 * fbm(p * 6.0);
      c = mix(c, ${rgb(0xb8604c)}, smoothstep(0.45, 0.8, fbm(p * 1.1)) * 0.22);
      wet = 0.7;` },
    fat: { strength: 0.03, code: `
      vec3 w = p + (vnoise4(p * 3.0).xyz - 0.5) * 0.3;
      vec3 k = cells(w * 3.4);
      float f2 = 1.0 - smoothstep(0.03, 0.09, px);
      h = (1.0 - k.x * k.x) * 0.7 * f2 + fbm(p * 2.0) * 0.3;
      c *= 0.88 + 0.22 * k.z;
      c = mix(c, ${rgb(0xe6cd92)}, smoothstep(0.4, 0.7, fbm(p * 1.5)) * 0.5);
      c = mix(c, ${rgb(0xb9724a)}, (1.0 - smoothstep(0.0, 0.25, k.y)) * 0.3 * f2);
      c = mix(c, ${rgb(0xa8382c)}, (1.0 - smoothstep(0.012, 0.03 + px, k.y)) * smoothstep(0.5, 0.65, fbm(p * 1.2 + 27.0)) * 0.55);
      wet = 0.5 + 0.5 * fbm(p * 2.2 + 5.0);` },
    // Thyroid: smooth, red-brown and full of blood, faintly nodular under a thin
    // capsule with fine vessels.
    thyroid: { strength: 0.02, code: `
      float f2 = 1.0 - smoothstep(0.02, 0.07, px);
      vec3 w = p + (vnoise4(p * 3.0).xyz - 0.5) * 0.25;
      vec3 k = cells(w * 5.0);
      h = fbm(p * 3.0) * 0.8 + (1.0 - k.x * k.x) * 0.25 * f2 + vnoise(p * 30.0) * 0.06 * f2;
      c *= 0.82 + 0.34 * fbm(p * 2.2) + 0.1 * (k.z - 0.5) * f2;
      c = mix(c, c * vec3(0.7, 0.55, 0.55), (1.0 - smoothstep(0.0, 0.2, k.y)) * 0.3 * f2);
      c = mix(c, ${rgb(0x6a1f24)}, vessels(p, px) * 0.6);
      c = mix(c, ${rgb(0xc98a78)}, smoothstep(0.5, 0.85, fbm(p * 1.1 + 5.0)) * 0.25);
      wet = 0.7 + 0.3 * fbm(p * 2.0);` },
    parathyroid: { strength: 0.008, code: `
      h = fbm(p * 7.0);
      c *= 0.85 + 0.3 * fbm(p * 5.0);
      c = mix(c, ${rgb(0x9a4a30)}, smoothstep(0.5, 0.8, fbm(p * 6.0 + 8.0)) * 0.35);
      wet = 0.85;` },
    // Brainstem: soft, pale and moist, streaked by its tracts, with fine pial vessels.
    brain: { strength: 0.012, code: `
      float f2 = 1.0 - smoothstep(0.01, 0.04, px);
      h = fbm(p * vec3(5.0, 1.4, 5.0)) + 0.2 * fbm(p * 14.0) * f2;
      c *= 0.88 + 0.22 * fbm(p * vec3(6.0, 1.5, 6.0));
      c = mix(c, ${rgb(0xc99a8c)}, smoothstep(0.45, 0.8, fbm(p * 1.3)) * 0.45);
      c = mix(c, ${rgb(0x9a3438)}, vessels(p, px) * 0.6);
      wet = 0.85;` },
    // Cartilage: bluish pearl, warmer and yellower where it has begun to ossify.
    cartilage: { strength: 0.006, code: `
      h = fbm(p * 4.0) * 0.7 + fbm(p * 14.0) * 0.3;
      c = mix(c, ${rgb(0xd5d3c9)}, 0.5) * (0.88 + 0.2 * fbm(p * 3.0));
      c = mix(c, ${rgb(0xcfae80)}, smoothstep(0.42, 0.75, fbm(p * 0.9 + 4.0)) * 0.5);
      c = mix(c, ${rgb(0xc98d80)}, smoothstep(0.5, 0.8, fbm(p * 1.6 + 13.0)) * 0.3);
      wet = 0.6 + 0.4 * fbm(p * 1.5);` },
    // Skin of the lower face: pores, uneven colour, redder towards the lips and
    // a little darker where a beard would grow.
    face: { strength: 0.0065, code: `
      float f3 = 1.0 - smoothstep(0.006, 0.02, px), f2 = 1.0 - smoothstep(0.012, 0.04, px), f1 = 1.0 - smoothstep(0.03, 0.1, px);
      vec3 q = p + (vnoise4(p * 5.0).xyz - 0.5) * 0.12;
      vec3 k = cells(q * 21.0), l = cells(q * vec3(24.0, 31.0, 24.0) + (vnoise4(p * 40.0).xyz - 0.5) * 0.9);
      float pore = (1.0 - smoothstep(0.06, 0.24, k.x)) * smoothstep(0.25, 0.7, k.z);
      float line = (1.0 - smoothstep(0.0, 0.4, l.y)) * (0.4 + 0.6 * vnoise(p * 7.0));                    // the fine net of skin lines
      vec2 m = vec2(p.x / 2.8, (p.y + 1.35) / 2.55);
      float r = length(m), round = atan(m.x, m.y);                     // r is 1 at the edge of the mouth
      float near = 1.0 - smoothstep(1.2, 1.5, r);
      float crease = smoothstep(0.62, 0.9, vnoise(vec3(round * 22.0, r * 2.5, 2.0)));  // creases running out from the lips
      h = -pore * 0.4 * f2 - line * 0.12 * f3 + (vnoise(p * 60.0) - 0.5) * 0.12 * f3 - crease * near * 0.4 * f1 + fbm(p * 9.0) * 0.45 * f1 + fbm(p * 1.8) * 0.8;
      c *= 0.88 + 0.2 * fbm(p * 2.4) + 0.12 * (fbm(p * 13.0) - 0.5) * f1;
      c = mix(c, ${rgb(0xa35a4c)}, smoothstep(0.42, 0.8, fbm(p * 0.9 + 3.0)) * 0.4 + near * 0.28);   // blood under the skin
      c = mix(c, ${rgb(0xb0705f)}, smoothstep(0.5, 0.72, fbm(p * 4.6 + 11.0)) * 0.3);               // fine mottling
      c = mix(c, ${rgb(0x99463f)}, vessels(p * 1.6, px * 1.6) * 0.16 * f1);
      vec3 s = cells(vec3(p.x * 13.0 + p.y * 2.0, p.y * 8.0, p.z * 13.0) + 9.0);                     // shaved beard
      float beard = smoothstep(1.15, 1.45, r) * smoothstep(0.35, 0.65, fbm(p * 0.8 + 30.0));
      c = mix(c, ${rgb(0x4b3a36)}, (1.0 - smoothstep(0.05, 0.17, s.x)) * beard * 0.4 * f2 + beard * 0.1);
      c *= 1.0 - pore * 0.18 * f2 - line * 0.04 * f3 - crease * near * 0.04;
      wet = 0.3 + 1.3 * smoothstep(0.3, 0.75, fbm(p * 1.5 + 4.0)) * (0.8 + 0.4 * vnoise(p * 30.0));` },
    // Lips: fine creases running from the mouth outwards.
    lip: { strength: 0.012, code: `
      float f2 = 1.0 - smoothstep(0.01, 0.04, px);
      h = fbm(vec3(atan(p.x, p.y + 1.4) * 26.0, length(p.xy + vec2(0.0, 1.4)) * 1.6, p.z)) * 0.8 * f2 + fbm(p * 3.0) * 0.4;
      float edge = length(vec2(p.x / 2.8, (p.y + 1.35) / 2.55));
      c *= 0.84 + 0.26 * fbm(p * 2.4) + 0.12 * h;
      c = mix(c, ${rgb(0x8a3f3c)}, (1.0 - smoothstep(1.0, 1.12, edge)) * 0.35); // wetter and redder within
      wet = 0.5 + 0.7 * fbm(p * 2.0);` },
    // Lining of the mouth and throat: wet, with vessels showing through.
    mucosa: { strength: 0.004, code: `
      float f2 = 1.0 - smoothstep(0.006, 0.02, px);
      h = fbm(p * 8.0) * 0.8 + vnoise(p * 40.0) * 0.2 * f2;
      c *= 0.88 + 0.22 * fbm(p * 2.4);
      c = mix(c, ${rgb(0xe0aa9c)}, smoothstep(0.45, 0.8, fbm(p * 1.2 + 9.0)) * 0.4);
      c = mix(c, ${rgb(0x9c2c34)}, vessels(p * 1.2, px * 1.2) * 0.45);
      wet = 0.75 + 0.35 * fbm(p * 3.0);` },
    // Tongue: a velvet of fine papillae with redder dots among them.
    tongue: { strength: 0.012, code: `
      float f2 = 1.0 - smoothstep(0.02, 0.06, px);
      vec3 k = cells(p * 13.0), r = cells(p * 3.6 + 5.0);
      float dot1 = 1.0 - smoothstep(0.12, 0.2, r.x);
      h = (1.0 - k.x * k.x) * 0.6 * f2 + dot1 * 0.35 * f2 + fbm(p * 2.0) * 0.6;
      c *= 0.86 + 0.24 * fbm(p * 2.0) + 0.08 * (k.z - 0.5) * f2;
      c = mix(c, ${rgb(0xe2bdb0)}, (1.0 - smoothstep(0.1, 0.6, k.x)) * smoothstep(0.35, 0.7, fbm(p * 1.1 + 3.0)) * 0.45);
      c = mix(c, ${rgb(0xb0403c)}, dot1 * 0.5 * f2);
      wet = 0.6 + 0.5 * fbm(p * 2.6 + 7.0);` },
    tonsil: { strength: 0.012, code: `
      h = fbm(p * 9.0);
      c *= 0.84 + 0.22 * vLump + 0.1 * fbm(p * 5.0);
      c = mix(c, ${rgb(0x7d2a2c)}, (1.0 - vLump) * 0.3);
      wet = 0.9;` },
    // Fascia, ligament and membrane: white, glistening, faintly fibrous.
    fascia: { strength: 0.006, code: `
      h = fbm(p * vec3(12.0, 2.0, 12.0));
      c *= 0.86 + 0.24 * fbm(p * vec3(14.0, 1.6, 14.0));
      c = mix(c, ${rgb(0xcfa698)}, smoothstep(0.45, 0.8, fbm(p * 1.4)) * 0.3);
      wet = 0.6 + 0.4 * fbm(p * 2.0);` },
    sclera: { strength: 0.002, code: `
      h = fbm(p * 6.0);
      c *= 0.94 + 0.1 * fbm(p * 3.0);
      c = mix(c, ${rgb(0xb8483e)}, vessels(p * 2.0, px * 2.0) * 0.5);
      wet = 1.0;` },
    iris: { strength: 0.002, code: `
      h = fbm(p * 12.0);
      c *= 0.7 + 0.6 * fbm(p * 9.0);` },
    duct: { strength: 0.005, code: `
      h = fbm(p * 10.0);
      c *= 0.86 + 0.22 * fbm(p * 6.0);
      wet = 0.8;` }
  };

  const DIFFUSE_LINE = "reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );";
  const SCATTER_LINES = `float wrapNL = saturate( ( dot( geometryNormal, directLight.direction ) + uScatterWrap ) / ( 1.0 + uScatterWrap ) );
  vec3 scattered = directLight.color * uScatterColor * max( wrapNL - dotNL, 0.0 );
  reflectedLight.directDiffuse += ( irradiance + scattered ) * BRDF_Lambert( material.diffuseColor );`;

  // Shader additions for a tissue: scattering (above) and relief (SURFACE).
  function patchTissue(material, kind) {
    const life = lifelike && LIFE[kind];
    const spec = life || SURFACE[kind], sss = SCATTER[kind];
    material.userData.fiber = new THREE.Vector3(0, 1, 0);
    material.userData.tone = { value: 1 };
    material.userData.span = new THREE.Vector2(-1e6, 1e6); // ends of the muscle along the fibre
    material.userData.tendon = new THREE.Vector2(0.12, 0.12); // how much of each end is tendon
    material.customProgramCacheKey = () => (life ? "life-" : "tissue-") + kind;
    material.onBeforeCompile = (shader) => {
      if (sss) {
        shader.uniforms.uScatterWrap = { value: sss.wrap };
        shader.uniforms.uScatterColor = { value: new THREE.Color(sss.color) };
        shader.fragmentShader = "uniform float uScatterWrap;\nuniform vec3 uScatterColor;\n" + shader.fragmentShader.replace(
          "#include <lights_physical_pars_fragment>",
          THREE.ShaderChunk.lights_physical_pars_fragment.replace(DIFFUSE_LINE, SCATTER_LINES)
        );
      }
      if (!spec) return;
      shader.uniforms.uFiber = { value: material.userData.fiber };
      shader.uniforms.uBump = { value: spec.strength };
      shader.vertexShader = "varying vec3 vObjPos;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n  vObjPos = position;"
      );
      if (life) {
        shader.uniforms.uTone = material.userData.tone;
        shader.uniforms.uSpan = { value: material.userData.span };
        shader.uniforms.uTendon = { value: material.userData.tendon };
        shader.vertexShader = "attribute vec3 fib;\nvarying vec3 vFib;\nattribute float lump;\nvarying float vLump;\n" + shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n  vFib = fib;\n  vLump = lump;"
        );
        shader.uniforms.uNoise = { value: noise3D() };
        shader.fragmentShader = LIFE_GLSL + shader.fragmentShader
          .replace("#include <color_fragment>", `#include <color_fragment>
        float h = 0.0, wet = 1.0;
        {
          vec3 p = vObjPos, c = diffuseColor.rgb;
          float px = length(fwidth(p));                                // size of a pixel here: detail finer than it fades out
          ${life.code}
          diffuseColor.rgb = c * uTone;
        }`)
          .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        normal = bumpNormal(-vViewPosition, normal, uBump * h);`)
          .replace("#include <lights_physical_fragment>", `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= wet;
        #endif`);
        return;
      }
      shader.fragmentShader = NOISE_GLSL + shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          vec3 p = vObjPos;
          normal = bumpNormal(-vViewPosition, normal, uBump * (${spec.height}));
        }`
      );
    };
  }

  // Drilled bone (surgery steps): fragments inside any of up to MAX_DRILL
  // spheres (x, y, z and radius, in model centimetres) are cut away from
  // materials whose look asks for it (drill: true), leaving the structures
  // inside the cavity in view.
  const MAX_DRILL = 8;
  let drillUniforms = null;
  function addDrill(material) {
    drillUniforms = drillUniforms || {
      uDrill: { value: Array.from({ length: MAX_DRILL }, () => new THREE.Vector4()) },
      uDrillN: { value: 0 }
    };
    const prev = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + "-drill";
    material.onBeforeCompile = (shader, renderer) => {
      prev.call(material, shader, renderer);
      Object.assign(shader.uniforms, drillUniforms);
      shader.vertexShader = "varying vec3 vDrillPos;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n  vDrillPos = (modelMatrix * vec4(position, 1.0)).xyz;"
      );
      shader.fragmentShader = `varying vec3 vDrillPos;\nuniform vec4 uDrill[${MAX_DRILL}];\nuniform int uDrillN;\n` +
        shader.fragmentShader.replace("void main() {", `void main() {
          for (int i = 0; i < ${MAX_DRILL}; i++) {
            if (i >= uDrillN) break;
            if (distance(vDrillPos, uDrill[i].xyz) < uDrill[i].w) discard;
          }`);
    };
  }

  // A soft studio for image-based lighting: dim walls with a few bright
  // panels, prefiltered into an environment map.
  function studio() {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: 0x4d4844, side: THREE.BackSide })));
    const panel = (x, y, z, w, h, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    };
    panel(0, 9.5, 0, 12, 12, 5);
    panel(-9.5, 3, 4, 6, 8, 3.5);
    panel(9, 2, -5, 5, 8, 2);
    panel(0, -3, 9.5, 8, 4, 1.2);
    return s;
  }

  // ---------- viewer ----------
  class Viewer {
    constructor(container, opts) {
      this.container = container;
      this.onSelect = opts.onSelect || (() => {});
      this.structures = new Map(); // id -> { root, layer, label, name }
      this.layerVisible = {};
      this.focusIds = new Set();
      this.lifelike = false; // the look asked for; regions without one stay as they are
      this.extras = []; // tissue that is only scenery: fat, the lining of the mouth
      this.extraLayers = [];
      // Materials of the last region. Freed once the next one has drawn, so that it can
      // take over their compiled shaders instead of waiting seconds for new ones.
      this.oldMaterials = [];
      this.dangerIds = new Set(); // structures at risk in the current operation, tinted orange
      this.hideNames = false; // quiz mode: no labels or hover names
      this.selectedId = null;
      this.labelMode = "some"; // "off" | "some" (pins and the selected structure) | "all"
      this.hidden = new Set(); // structures hidden by double-clicking them
      this.opacityOverride = new Map(); // id -> opacity while a surgeon's-eye view is shown (enterScope)

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      if ("outputColorSpace" in this.renderer) this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      else this.renderer.outputEncoding = THREE.sRGBEncoding;
      // Soft shadows from the key light (opaque structures cast them).
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(studio(), 0.04).texture;
      container.appendChild(this.renderer.domElement);

      // The round field of a scope, shown in surgeon's-eye views.
      this.scopeMask = document.createElement("div");
      this.scopeMask.className = "scope-mask";
      this.scopeMask.hidden = true;
      container.appendChild(this.scopeMask);

      this.labelLayer = document.createElement("div");
      this.labelLayer.className = "labels";
      container.appendChild(this.labelLayer);

      // Three.js r155+ uses physical light units; older builds need ~1/π the intensity.
      const L = Number(THREE.REVISION) >= 155 ? 1 : 1 / Math.PI;
      this.hemi = new THREE.HemisphereLight(0xffffff, 0x6b5a50, 0.26 * L);
      this.scene.add(this.hemi);
      // The key light follows the camera (above and to the left of the eye),
      // so its shadows always fall where they can be seen. See render().
      const key = new THREE.DirectionalLight(0xfff4e8, 1.75 * L);
      key.position.set(-10, 8, 12);
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.04;
      key.shadow.radius = 4;
      this.scene.add(key, key.target);
      this.key = key;
      this.extent = { centre: new THREE.Vector3(), radius: 20 };
      const fill = new THREE.DirectionalLight(0xe8eeff, 0.4 * L);
      fill.position.set(8, -4, -6);
      this.scene.add(fill);
      this.fill = fill;
      // A light at the eye for endoscope, otoscope and laryngoscope views,
      // fading with distance as a scope's light does. See setHeadlight().
      this.headlight = new THREE.PointLight(0xfff6ea, 0, 0, 2);
      this.lightScale = L;
      this.headlightPower = 4 * L;
      this.scene.add(this.headlight);
      this.roomLights = [this.hemi, key, fill].map((l) => [l, l.intensity]);

      this.target = new THREE.Vector3();
      this.spherical = { radius: 24, theta: 1.0, phi: 1.75 };
      this.home = null;

      // Course tracing: pins at named points (foramina, origins, branches),
      // a path line and a tracer that runs along it. Drawn over everything so
      // a nerve can be followed through bone.
      this.landmarks = this.makePinGroup();
      this.coursePins = this.makePinGroup();
      this.trail = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x3fd0ff, depthTest: false, transparent: true, opacity: 0.9 }));
      this.trail.renderOrder = 1001;
      this.trail.visible = false;
      this.tracer = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), new THREE.MeshBasicMaterial({ color: 0x3fd0ff, depthTest: false }));
      this.tracer.renderOrder = 1002;
      this.tracer.visible = false;
      this.scene.add(this.trail, this.tracer);

      // Surgical incisions for the current walkthrough step, drawn in skin-marker
      // purple on the outer surface of the model (see showIncisions).
      this.incisionPins = this.makePinGroup();
      this.incisionGroup = new THREE.Group();
      this.scene.add(this.incisionGroup);

      this.raycaster = new THREE.Raycaster();
      this.pointer = new THREE.Vector2();
      this.bindControls();

      new ResizeObserver(() => this.resize()).observe(container);
      this.resize();
      // Draw only when something changed: the camera (compared each frame)
      // or anything that calls invalidate(). Saves battery on phones.
      this.dirty = true;
      let lastView = "";
      const loop = () => {
        if (this.renderHook && this.renderHook()) { // a path-traced render (photo.js) has the canvas
          requestAnimationFrame(loop);
          return;
        }
        if (this.preparing) {
          this.prepare();
          requestAnimationFrame(loop);
          return;
        }
        const { radius, theta, phi } = this.spherical;
        const view = [radius, theta, phi, this.target.x, this.target.y, this.target.z].join();
        if (this.dirty || view !== lastView) {
          this.dirty = false;
          lastView = view;
          this.render();
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    load(region, model) {
      this.hidden.clear();
      this.onHiddenChange && this.onHiddenChange(0);
      this.clearCourse();
      this.showIncisions([]);
      this.setDrill([]);
      this.setHeadlight(false);
      this.opacityOverride = new Map();
      this.scopeSaved = null;
      this.camera.fov = 35;
      this.camera.updateProjectionMatrix();
      this.setPins(this.landmarks, []);
      for (const s of this.structures.values()) {
        this.scene.remove(s.root);
        s.label.remove();
        s.root.traverse((o) => {
          if (!o.isMesh) return;
          o.geometry.dispose();
          this.oldMaterials.push(o.material);
        });
      }
      for (const x of this.extras) {
        this.scene.remove(x);
        x.geometry.dispose();
        this.oldMaterials.push(x.material);
      }
      this.extras = [];
      this.extraLayers = [];
      this.structures.clear();
      this.layerVisible = {};
      this.focusIds = new Set();
      this.dangerIds = new Set();
      this.selectedId = null;
      const meta = Object.fromEntries(region.structures.map((s) => [s.id, s]));
      const life = this.lifelike && (region.lifelike || {}); // region.lifelike: extra meshes, fibre directions and boneTone (darker for broad pale bone)
      lifelike = life || null;
      this.setStudio(!!life);
      this.window = model.window || [];
      const built = model.build(THREE, helpers);
      if (region.scenery) this.addLifelike(region.scenery, built); // in both looks
      if (life) this.addLifelike(life, built);
      this.setDrill();
      lifelike = null;
      for (const item of built) {
        const info = meta[item.id];
        if (!info) continue;
        const root = new THREE.Group();
        for (const obj of item.objects) root.add(obj);
        root.traverse((o) => {
          if (o.isMesh) {
            o.userData.id = item.id;
            o.userData.baseOpacity = o.material.opacity;
            o.userData.baseEmissive = o.material.emissive.getHex();
            o.userData.baseTransparent = o.material.transparent;
          }
        });
        this.scene.add(root);
        const label = document.createElement("button");
        label.className = "label";
        label.textContent = info.name;
        label.addEventListener("click", () => this.select(item.id, true));
        this.labelLayer.appendChild(label);
        this.structures.set(item.id, {
          root,
          layer: info.layer,
          name: info.name,
          label,
          anchor: V3(item.label)
        });
      }
      for (const l of [...region.layers, ...this.extraLayers]) this.layerVisible[l.id] = l.defaultOn;
      // Fit the key light's shadow camera to the region.
      const box = new THREE.Box3();
      for (const s of this.structures.values()) box.expandByObject(s.root);
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      this.extent = { centre: sphere.center, radius: sphere.radius || 20 };
      const cam = this.key.shadow.camera, r = this.extent.radius;
      Object.assign(cam, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: r * 4 });
      cam.updateProjectionMatrix();
      this.home = model.camera;
      this.resetView();
      this.fadedReady = false;
      this.refresh();
      this.preparing = "new";
      this.onPreparing && this.onPreparing(true);
    }

    // Before drawing a new model, or structures that have just been faded: ask the
    // graphics driver for all the shaders at once and wait without blocking.
    // Drawing straight away would compile them one by one and freeze the page,
    // for half a minute on a slow phone.
    prepare() {
      if (this.preparing !== "compiling") {
        this.preparing = "compiling";
        this.render(true);
        this.renderer.compile(this.scene, this.camera);
      }
      if (!this.shadersReady()) return;
      this.preparing = false;
      this.dirty = true;
      this.onPreparing && this.onPreparing(false);
    }

    shadersReady() {
      return this.renderer.info.programs.every((p) => p.isReady());
    }

    // The extra tissue of the lifelike look (region.lifelike): better shapes for
    // some structures, and fat between them. The fat is scenery, not a
    // structure: no notes, no label, and taps go through to what lies behind.
    addLifelike(life, built) {
      const add = (mesh) => {
        mesh.receiveShadow = true;
        this.extras.push(mesh);
        this.scene.add(mesh);
      };
      for (const item of life.meshes ? helpers.fromMeshes(life.meshes, life.look) : []) {
        const same = built.find((b) => b.id === item.id);
        if (!same) {
          item.objects.forEach(add);
          continue;
        }
        for (const o of same.objects) { o.geometry.dispose(); o.material.dispose(); }
        Object.assign(same, item);
      }
      if (this.extras.length && life.meshes) this.extraLayers = [{ id: "tissue", label: life.label || "Fat", defaultOn: true }];
    }

    setLayer(id, on) {
      this.layerVisible[id] = on;
      this.refresh();
    }

    setLayers(ids) {
      for (const k of Object.keys(this.layerVisible)) this.layerVisible[k] = ids.includes(k);
      this.refresh();
    }

    setFocus(ids) {
      this.focusIds = new Set(ids || []);
      this.refresh();
    }

    setDanger(ids) {
      this.dangerIds = new Set(ids || []);
      this.refresh();
    }

    // Glide to one structure, framed with some of its surroundings.
    frameStructure(id) {
      if (!this.structures.has(id)) return;
      const box = this.boxOf(id);
      this.flyTo(box.getCenter(new THREE.Vector3()).toArray(), Math.max(9, box.getSize(new THREE.Vector3()).length() * 2.2));
    }

    boxOf(id) {
      const box = new THREE.Box3();
      this.structures.get(id).root.traverse((o) => o.isMesh && box.union(o.geometry.boundingBox));
      return box;
    }

    select(id, notify) {
      this.selectedId = id;
      if (id && this.hidden.delete(id)) this.onHiddenChange && this.onHiddenChange(this.hidden.size);
      if (id) {
        const s = this.structures.get(id);
        if (s && !this.layerVisible[s.layer]) {
          this.layerVisible[s.layer] = true;
          this.onLayerForced && this.onLayerForced(s.layer);
        }
      }
      this.refresh();
      if (notify) this.onSelect(id);
    }

    invalidate() {
      this.dirty = true;
    }

    // Hide one structure (double-click or double-tap on it); showHidden() brings them all back.
    hide(id) {
      if (!id) return;
      this.hidden.add(id);
      if (this.selectedId === id) this.select(null, true);
      else this.refresh();
      this.onHiddenChange && this.onHiddenChange(this.hidden.size);
    }

    showHidden() {
      this.hidden.clear();
      this.refresh();
      this.onHiddenChange && this.onHiddenChange(0);
    }

    // Meshes marked userData.only: "cast" is never drawn here (the slices use it), "picked"
    // only while its structure is selected, and a stage name only at that stage.
    showParts(s, picked = s.picked) {
      s.picked = picked;
      s.root.traverse((o) => {
        const only = o.userData.only;
        if (only) o.visible = only === "picked" ? !!picked : only === this.cavity;
      });
    }

    refresh() {
      this.dirty = true;
      const dimOthers = this.focusIds.size > 0 || this.selectedId;
      for (const [id, s] of this.structures) {
        s.root.visible = !!this.layerVisible[s.layer] && !this.hidden.has(id);
        const danger = this.dangerIds.has(id);
        const highlighted = id === this.selectedId || this.focusIds.has(id) || danger;
        this.showParts(s, id === this.selectedId);
        s.root.traverse((o) => {
          if (!o.isMesh) return;
          const m = o.material;
          if (danger && id !== this.selectedId) m.emissive.setHex(DANGER).multiplyScalar(0.55);
          else if (highlighted) m.emissive.copy(m.color).multiplyScalar({ start: 0.08, open: 0.08, deep: 0.08, picked: 0.6 }[o.userData.only] ?? 0.35); // a glow would fill hollow bone
          else m.emissive.setHex(o.userData.baseEmissive || 0);
          let opacity = this.opacityOverride.get(id) ?? o.userData.baseOpacity;
          if (dimOthers && !highlighted && s.layer !== "bone") opacity = Math.min(opacity, 0.2);
          if (dimOthers && !highlighted && s.layer === "bone") opacity = Math.min(opacity, 0.4);
          m.opacity = opacity;
          if (opacity < 1 && !m.transparent && !this.fadedReady) { // the first fade needs its own shaders
            this.fadedReady = true;
            this.preparing = this.preparing || "faded";
          }
          // three.js draws see-through tissue one side at a time and leaves the
          // material on a one-sided shader: ask for the right one again.
          if (m.transparent !== opacity < 1) m.needsUpdate = true;
          m.transparent = opacity < 1;
          m.depthWrite = opacity >= 1;
          o.castShadow = opacity >= 1; // translucent and dimmed structures cast no shadow
          o.receiveShadow = true;
        });
        s.label.classList.toggle("is-hidden", !s.root.visible || this.hideNames || this.labelMode === "off" || (this.labelMode === "some" && !highlighted));
        s.label.classList.toggle("is-active", highlighted && !danger);
        s.label.classList.toggle("is-danger", danger);
      }
      // The fat would hide what is being pointed out, or asked for in a quiz.
      for (const x of this.extras) {
        x.visible = x.userData.shown = !!this.layerVisible.tissue && !this.hideNames && !dimOthers && !this.dangerIds.size;
        x.castShadow = x.material.side !== THREE.FrontSide; // a lining would shut out the light
      }
      if (this.onRefresh) this.onRefresh();
    }

    resetView() {
      this.stopFly();
      this.setHeadlight(false);
      const h = this.home || { target: [0, 0, 0], radius: 24, theta: 1, phi: 1.7 };
      this.target.copy(V3(h.target));
      Object.assign(this.spherical, { radius: h.radius, theta: h.theta, phi: h.phi });
    }

    // A surgeon's-eye view (otoscope, endoscope, laryngoscope): its own camera
    // ({at: [theta, phi, radius, target]}), layers, hidden structures and
    // opacities, lit from the eye. leaveScope() puts the rest back.
    enterScope(spec) {
      if (!this.scopeSaved) this.scopeSaved = { ...this.layerVisible };
      this.setView(...spec.at);
      this.camera.fov = spec.fov || 35; // scopes see wider than the eye
      this.camera.updateProjectionMatrix();
      this.headlightPower = (spec.light || 4) * this.lightScale; // brighter for a scope held further back
      if (spec.layers) for (const k of Object.keys(this.layerVisible)) this.layerVisible[k] = spec.layers.includes(k);
      this.opacityOverride = new Map(Object.entries(spec.opacity || {}));
      this.setTints(spec.tint || {});
      for (const id of spec.hide || []) this.hidden.add(id);
      this.onHiddenChange && this.onHiddenChange(this.hidden.size);
      this.setHeadlight(true);
      this.refresh();
    }

    leaveScope() {
      if (!this.scopeSaved) return;
      Object.assign(this.layerVisible, this.scopeSaved);
      this.scopeSaved = null;
      // The scope sits close to its target; the ordinary views need the usual distance back.
      if (this.home) {
        this.target.copy(V3(this.home.target));
        this.spherical.radius = this.home.radius;
      }
      this.camera.fov = 35;
      this.camera.updateProjectionMatrix();
      this.opacityOverride = new Map();
      this.setTints({});
      this.hidden.clear();
      this.onHiddenChange && this.onHiddenChange(0);
      this.setHeadlight(false);
      this.refresh();
    }

    // Recolour structures while a view needs it (e.g. turbinate bone seen
    // through its lining); {} gives every structure its own colour back.
    setTints(map) {
      for (const [id, s] of this.structures) {
        s.root.traverse((o) => {
          if (!o.isMesh) return;
          if (o.userData.baseColor === undefined) o.userData.baseColor = o.material.color.getHex();
          o.material.color.setHex(map[id] ?? o.userData.baseColor);
        });
      }
    }

    // Scope light on: the room lights drop to a glow and the field turns round.
    // The lifelike look stands in a dark studio, with a light from behind that
    // picks out the edges (it moves with the camera, see render()).
    setStudio(on) {
      this.studio = on;
      this.container.parentElement.classList.toggle("studio", on);
      this.roomLights[2][1] = (on ? 2.2 : 0.4) * this.lightScale;
      this.fill.intensity = this.roomLights[2][1];
      if (!on) this.fill.position.set(8, -4, -6);
    }

    setHeadlight(on) {
      this.headlight.intensity = on ? this.headlightPower : 0;
      for (const [light, base] of this.roomLights) light.intensity = on ? base * 0.12 : base;
      this.scopeMask.hidden = !on;
      this.renderer.setClearColor(0x000000, on ? 1 : 0); // gaps read as dark airway, not the page

      this.dirty = true;
    }

    // Cut away drillable bone inside these spheres ([x, y, z, radius] each); [] fills it back.
    // cavity: which stage of an opened bone to show (see showParts). Without
    // arguments, the opening the model starts with.
    setDrill(spheres = this.window || [], cavity = "open") {
      this.cavity = cavity;
      for (const s of this.structures.values()) this.showParts(s);
      if (!drillUniforms) return;
      const list = spheres.slice(0, MAX_DRILL);
      list.forEach((d, i) => drillUniforms.uDrill.value[i].set(d[0], d[1], d[2], d[3]));
      drillUniforms.uDrillN.value = this.drillCount = list.length;
      this.dirty = true;
    }

    // A view is a direction, optionally with a distance and a point to look at.
    setView(theta, phi, radius, target) {
      this.stopFly();
      this.spherical.theta = theta;
      this.spherical.phi = phi;
      if (radius) this.spherical.radius = radius;
      if (target) this.target.copy(V3(target));
    }

    resize() {
      const w = this.container.clientWidth, h = this.container.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);
      this.dirty = true;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }

    // placeOnly: set the camera and lights for this frame without drawing.
    render(placeOnly = false) {
      const { radius, theta, phi } = this.spherical;
      this.camera.position.set(
        this.target.x + radius * Math.sin(phi) * Math.sin(theta),
        this.target.y + radius * Math.cos(phi),
        this.target.z + radius * Math.sin(phi) * Math.cos(theta)
      );
      this.camera.lookAt(this.target);
      if (this.headlight.intensity) this.headlight.position.copy(this.camera.position);
      const { centre, radius: r } = this.extent;
      const eye = this.camera.position.clone().sub(this.target).normalize();
      const up = this.camera.up.clone().sub(eye.clone().multiplyScalar(eye.dot(this.camera.up))).normalize();
      const left = up.clone().cross(eye).normalize();
      this.key.position.copy(centre).addScaledVector(eye.add(up.multiplyScalar(0.7)).add(left.multiplyScalar(0.5)).normalize(), r * 2);
      this.key.target.position.copy(centre);
      if (this.studio) {
        const back = this.camera.position.clone().sub(this.target).normalize().negate();
        this.fill.position.copy(back.multiplyScalar(0.9)).addScaledVector(left, -1).addScaledVector(this.camera.up, 0.55).multiplyScalar(r);
      }
      // The skin of the face is there when looked at from in front, and fades as the
      // model turns to the side or below, where it would cover what lies beneath.
      const ahead = Math.sin(phi) * Math.cos(theta);
      for (const x of this.extras) {
        if (!x.material.userData.front) continue;
        const o = THREE.MathUtils.smoothstep(ahead, 0.64, 0.8);
        x.visible = x.userData.shown && o > 0.01;
        x.material.opacity = o;
        x.material.depthWrite = x.castShadow = o > 0.6;
      }
      if (placeOnly) return;
      this.renderer.render(this.scene, this.camera);
      for (const m of this.oldMaterials.splice(0)) m.dispose();
      this.positionLabels();
    }

    positionLabels() {
      const w = this.container.clientWidth, h = this.container.clientHeight;
      const v = new THREE.Vector3();
      for (const g of [this.landmarks, this.coursePins, this.incisionPins]) {
        for (const pin of g.pins) {
          v.copy(pin.mesh.position).project(this.camera);
          const show = pin.mesh.visible && g.group.visible && v.z <= 1 && this.labelMode !== "off";
          pin.label.style.display = show ? "" : "none";
          if (show) pin.label.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(8px, -50%)`;
        }
      }
      for (const s of this.structures.values()) {
        if (s.label.classList.contains("is-hidden")) continue;
        v.copy(s.anchor).project(this.camera);
        const behind = v.z > 1;
        s.label.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -100%)`;
        s.label.style.opacity = behind ? 0 : "";
      }
    }

    // ---------- course tracing ----------

    makePinGroup() {
      const group = new THREE.Group();
      group.renderOrder = 1000;
      this.scene.add(group);
      return { group, pins: [] };
    }

    // pins: [{ p: [x, y, z], label, kind }]; kind "foramen" pins are smaller and paler.
    setPins(g, pins) {
      for (const pin of g.pins) {
        g.group.remove(pin.mesh);
        pin.mesh.geometry.dispose();
        pin.mesh.material.dispose();
        pin.label.remove();
      }
      g.pins = pins.map((q) => {
        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(q.kind === "foramen" ? 0.11 : 0.14, 16, 12),
          new THREE.MeshBasicMaterial({ color: q.kind === "foramen" ? 0xffe08a : q.kind === "incision" ? 0x7b2fd0 : 0xffc23d, depthTest: false })
        );
        mesh.renderOrder = 1000;
        mesh.position.set(...q.p);
        g.group.add(mesh);
        const label = document.createElement("span");
        label.className = "pin-label" + (q.kind ? ` is-${q.kind}` : "");
        label.textContent = q.label;
        this.labelLayer.appendChild(label);
        return { mesh, label, p: mesh.position };
      });
      this.dirty = true;
    }

    setLandmarks(pins) {
      this.setPins(this.landmarks, pins.map((q) => ({ ...q, kind: "foramen" })));
    }

    // Show a structure's course: the whole path as a line and every waypoint pinned.
    showCourse(path, pins) {
      this.stopTrace();
      this.setPins(this.coursePins, pins);
      this.curve = path && path.length > 1 ? new THREE.CatmullRomCurve3(path.map((q) => new THREE.Vector3(...q))) : null;
      if (this.curve) {
        // A thin tube along the path; its index buffer runs along the path,
        // so drawing a prefix of it draws the path up to the tracer.
        this.trailSegments = Math.max(60, Math.round(this.curve.getLength() * 20));
        this.trail.geometry.dispose();
        this.trail.geometry = new THREE.TubeGeometry(this.curve, this.trailSegments, 0.05, 6, false);
        this.trailCount = this.trail.geometry.index.count;
        this.trail.geometry.setDrawRange(0, this.trailCount);
        this.trail.material.opacity = 0.55;
        // Where along the path each pin sits, for revealing them during a trace.
        const samples = this.curve.getSpacedPoints(200);
        for (const pin of this.coursePins.pins) {
          let best = 0, bd = Infinity;
          samples.forEach((q, i) => { const d = q.distanceToSquared(pin.p); if (d < bd) { bd = d; best = i; } });
          pin.t = best / 200;
        }
      }
      this.trail.visible = !!this.curve;
      // Foramen pins would crowd the course's own pins; hide them meanwhile.
      this.landmarks.group.visible = !this.curve && pins.length < 2;
      this.dirty = true;
    }

    // Move the camera so the whole course is in view.
    frameCourse() {
      if (!this.curve) return;
      const box = new THREE.Box3().setFromPoints(this.curve.getSpacedPoints(50));
      const size = box.getSize(new THREE.Vector3()).length();
      this.flyTo(box.getCenter(new THREE.Vector3()).toArray(), Math.max(10, size * 2.4));
    }

    clearCourse() {
      this.stopTrace();
      this.setPins(this.coursePins, []);
      this.curve = null;
      this.trail.visible = false;
      this.landmarks.group.visible = true;
      this.dirty = true;
    }

    // Run a tracer along the course from its start, drawing the path and
    // revealing each pin as it is reached.
    trace(onPin) {
      if (!this.curve) return;
      this.stopTrace();
      const length = this.curve.getLength();
      const duration = Math.min(8000, Math.max(3000, length * 450));
      const start = performance.now();
      const reached = new Set();
      for (const pin of this.coursePins.pins) pin.mesh.visible = false;
      this.tracer.visible = true;
      this.trail.material.opacity = 0.95;
      const step = (now) => {
        // rAF timestamps can be slightly earlier than performance.now() at the start.
        const t = Math.min(1, Math.max(0, (now - start) / duration));
        this.tracer.position.copy(this.curve.getPointAt(t));
        this.trail.geometry.setDrawRange(0, Math.round(t * this.trailSegments) * 36);
        this.coursePins.pins.forEach((pin, i) => {
          if (!reached.has(i) && pin.t <= t + 0.005) {
            reached.add(i);
            pin.mesh.visible = true;
            if (onPin) onPin(i);
          }
        });
        this.dirty = true;
        if (t < 1) this.traceFrame = requestAnimationFrame(step);
        else this.traceFrame = null;
      };
      this.traceFrame = requestAnimationFrame(step);
    }

    stopTrace() {
      if (this.traceFrame) cancelAnimationFrame(this.traceFrame);
      this.traceFrame = null;
      this.tracer.visible = false;
      for (const pin of this.coursePins.pins) pin.mesh.visible = true;
      if (this.curve) {
        this.trail.geometry.setDrawRange(0, this.trailCount);
        this.trail.material.opacity = 0.55;
      }
      this.dirty = true;
    }

    // Incisions: each has control points (app space) and a direction into the
    // body for every point, either towards a vertical axis ({axis: [x, z]}, for
    // the neck and face) or towards a point ({toward: [x, y, z]}, for the scalp
    // and tongue). The line is laid on the first surface a ray from outside meets
    // along that direction, among the structures in "onto" (default: all except
    // fascial spaces), so it follows the outer surface of the model; there is no
    // skin layer ("lay": false keeps the points as given, "view": [theta, phi]
    // sets the camera). Drawn as a purple tube with its name pinned at the middle.
    showIncisions(list) {
      for (const m of [...this.incisionGroup.children]) {
        this.incisionGroup.remove(m);
        m.geometry.dispose();
        m.material.dispose();
      }
      const pins = [];
      const ray = new THREE.Raycaster();
      const centres = [];
      const outward = new THREE.Vector3();
      for (const inc of list || []) {
        const targets = [];
        for (const [id, s] of this.structures) {
          if (inc.onto ? !inc.onto.includes(id) : s.layer === "spaces") continue;
          s.root.traverse((o) => o.isMesh && targets.push(o));
        }
        const base = new THREE.CatmullRomCurve3(inc.points.map((q) => V3(q)), !!inc.closed);
        const n = Math.max(24, Math.round(base.getLength() * 5));
        const samples = base.getSpacedPoints(n);
        // Distance along each ray to the surface, smoothed (median, then mean)
        // so a ray that slips past one muscle onto a deeper one can't make the line jump.
        const rays = samples.map((p) => {
          const dir = inc.toward ? V3(inc.toward).sub(p) : new THREE.Vector3(inc.axis[0] - p.x, 0, inc.axis[1] - p.z);
          dir.normalize();
          outward.sub(dir);
          const start = p.clone().addScaledVector(dir, -40);
          let t = null;
          if (inc.lay !== false) {
            ray.set(start, dir);
            const hit = ray.intersectObjects(targets, false)[0];
            if (hit) t = hit.distance;
          }
          return { p, dir, start, t };
        });
        const known = rays.map((r, i) => (r.t === null ? null : i)).filter((i) => i !== null);
        const filled = rays.map((r, i) => {
          if (r.t !== null || !known.length) return r.t;
          const before = known.filter((k) => k < i).pop(), after = known.find((k) => k > i);
          return rays[before !== undefined ? before : after].t;
        });
        const win = (arr, i, h) => arr.slice(Math.max(0, i - h), i + h + 1);
        const median = filled.map((t, i) => (t === null ? null : win(filled, i, 3).sort((a, b) => a - b)[Math.min(3, Math.floor(win(filled, i, 3).length / 2))]));
        const laid = rays.map((r, i) => {
          if (median[i] === null) return r.p;
          const w = win(median, i, 2);
          const t = w.reduce((a, b) => a + b, 0) / w.length;
          return r.start.clone().addScaledVector(r.dir, t - 0.12);
        });
        if (inc.closed) laid.pop();
        const curve = new THREE.CatmullRomCurve3(laid, !!inc.closed);
        const segs = Math.max(48, laid.length * 3);
        const line = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, 0.07, 8, !!inc.closed),
          new THREE.MeshBasicMaterial({ color: 0x7b2fd0 }));
        line.renderOrder = 999;
        // A faint copy drawn through everything, so the line can be found from any side.
        const ghost = new THREE.Mesh(line.geometry.clone(),
          new THREE.MeshBasicMaterial({ color: 0x7b2fd0, transparent: true, opacity: 0.25, depthTest: false }));
        ghost.renderOrder = 998;
        this.incisionGroup.add(line, ghost);
        const mid = curve.getPointAt(inc.closed ? 0.25 : 0.5);
        pins.push({ p: mid.toArray(), label: inc.name, kind: "incision" });
        centres.push(...laid);
      }
      this.setPins(this.incisionPins, pins);
      if (centres.length) {
        // Face the incision from outside and fit it in view.
        const box = new THREE.Box3().setFromPoints(centres);
        const c = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3()).length();
        const view = (list.find((i) => i.view) || {}).view;
        if (view) [this.spherical.theta, this.spherical.phi] = view;
        else {
          outward.normalize();
          this.spherical.theta = Math.atan2(outward.x, outward.z);
          this.spherical.phi = Math.min(2.6, Math.max(0.5, Math.acos(Math.max(-1, Math.min(1, outward.y)))));
        }
        this.flyTo(c.toArray(), Math.max(16, size * 2.2));
      }
      this.dirty = true;
    }

    // Glide the camera's target to a point and close in on it.
    flyTo(p, radius) {
      this.stopFly();
      const from = this.target.clone(), to = new THREE.Vector3(...p);
      const r0 = this.spherical.radius, r1 = radius || Math.min(r0, 12);
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / 600), e = t * t * (3 - 2 * t);
        this.target.lerpVectors(from, to, e);
        this.spherical.radius = r0 + (r1 - r0) * e;
        this.flyFrame = t < 1 ? requestAnimationFrame(step) : null;
      };
      this.flyFrame = requestAnimationFrame(step);
    }

    // Cancel a camera glide (a new one, a region change or the user grabbing the view).
    stopFly() {
      if (this.flyFrame) cancelAnimationFrame(this.flyFrame);
      this.flyFrame = null;
    }

    // One of these structures within a fingertip of the last tap, if any.
    nearTap(ids, px = 16) {
      const at = this.tapAt;
      if (!at) return null;
      for (const r of [0, px / 2, px]) for (let a = 0; a < 8; a++) {
        const id = this.pick(at.x + r * Math.cos((a * Math.PI) / 4), at.y + r * Math.sin((a * Math.PI) / 4), ids);
        if (ids.includes(id)) return id;
      }
      return null;
    }

    // want: ids to take even where a sheet would be looked through.
    pick(clientX, clientY, want = []) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const meshes = [];
      for (const s of this.structures.values()) if (s.root.visible) s.root.traverse((o) => o.isMesh && o.visible && meshes.push(o));
      // Ignore hits on geometry cut away by the section's clipping planes.
      const hits = this.raycaster.intersectObjects(meshes, false).filter((h) =>
        !(h.object.material.clippingPlanes || []).some((pl) => pl.distanceToPoint(h.point) < 0));
      // Prefer small structures (nerves, vessels) over the translucent sheets and
      // spaces around them: skip one when something solid lies just behind it.
      const sheet = (h) => ["spaces", "fascia"].includes(this.structures.get(h.object.userData.id).layer) ||
        h.object.userData.baseOpacity < 0.5;
      for (let i = 0; i < hits.length; i++) {
        if (sheet(hits[i]) && !want.includes(hits[i].object.userData.id) && hits.slice(i + 1).some((h) => !sheet(h) && h.distance - hits[i].distance < 4)) continue;
        return hits[i].object.userData.id;
      }
      return null;
    }

    bindControls() {
      const el = this.renderer.domElement;
      el.style.touchAction = "none";
      const pointers = new Map();
      let mode = null, last = null, downAt = null, pinchStart = 0, radiusStart = 0, pinchMid = null, lastTap = null;

      // Slide the view by a screen distance.
      const pan = (dx, dy) => {
        const scale = this.spherical.radius * 0.0015;
        const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 0);
        const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 1);
        this.target.addScaledVector(right, -dx * scale).addScaledVector(up, dy * scale);
      };
      // Surgeon's-eye views start closer in than the usual limit.
      const nearest = () => (this.scopeSaved ? 1 : 6);

      el.addEventListener("pointerdown", (e) => {
        this.stopFly();
        el.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        downAt = e.button === 0 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; // a right-click only pans
        if (pointers.size === 2) {
          const [a, b] = [...pointers.values()];
          pinchStart = Math.hypot(a.x - b.x, a.y - b.y);
          pinchMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          radiusStart = this.spherical.radius;
          mode = "pinch";
        } else {
          mode = e.button === 2 || e.shiftKey ? "pan" : "rotate";
        }
        last = { x: e.clientX, y: e.clientY };
      });

      el.addEventListener("pointermove", (e) => {
        if (!pointers.has(e.pointerId)) {
          this.hover(e);
          return;
        }
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (mode === "pinch" && pointers.size === 2) {
          const [a, b] = [...pointers.values()];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          this.spherical.radius = clamp(radiusStart * (pinchStart / d), nearest(), 60);
          const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          pan(mid.x - pinchMid.x, mid.y - pinchMid.y);
          pinchMid = mid;
          return;
        }
        const dx = e.clientX - last.x, dy = e.clientY - last.y;
        last = { x: e.clientX, y: e.clientY };
        if (mode === "rotate") {
          this.spherical.theta -= dx * 0.008;
          this.spherical.phi = clamp(this.spherical.phi - dy * 0.008, 0.1, Math.PI - 0.1);
        } else if (mode === "pan") pan(dx, dy);
      });

      const end = (e) => {
        pointers.delete(e.pointerId);
        if (downAt && pointers.size === 0 && e.type === "pointerup") {
          const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
          if (moved < 6 && performance.now() - downAt.t < 500) {
            // A second tap within 350 ms on the same spot hides the structure;
            // a single tap selects it.
            const now = performance.now(), id = this.pick(e.clientX, e.clientY);
            if (lastTap && now - lastTap.t < 350 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 20) {
              this.hide(id || lastTap.id);
              lastTap = null;
            } else {
              this.tapAt = { x: e.clientX, y: e.clientY };
              this.select(id, true);
              this.tapAt = null;
              lastTap = { x: e.clientX, y: e.clientY, t: now, id };
            }
          }
        }
        if (pointers.size === 0) mode = null;
        downAt = null;
      };
      el.addEventListener("pointerup", end);
      el.addEventListener("pointercancel", end);
      el.addEventListener("contextmenu", (e) => e.preventDefault());
      el.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          this.spherical.radius = clamp(this.spherical.radius * Math.exp(e.deltaY * 0.001), nearest(), 60);
        },
        { passive: false }
      );

      this.tooltip = document.createElement("div");
      this.tooltip.className = "tooltip";
      this.container.appendChild(this.tooltip);
      el.addEventListener("pointerleave", () => (this.tooltip.style.opacity = 0));
    }

    hover(e) {
      if (e.pointerType !== "mouse") return;
      if (this.hideNames) {
        this.tooltip.style.opacity = 0;
        return;
      }
      const id = this.pick(e.clientX, e.clientY);
      const rect = this.container.getBoundingClientRect();
      if (id) {
        this.tooltip.textContent = this.structures.get(id).name;
        this.tooltip.style.transform = `translate(${e.clientX - rect.left + 14}px, ${e.clientY - rect.top + 14}px)`;
        this.tooltip.style.opacity = 1;
        this.renderer.domElement.style.cursor = "pointer";
      } else {
        this.tooltip.style.opacity = 0;
        this.renderer.domElement.style.cursor = "";
      }
    }
  }

  const DANGER = 0xff5a1f; // structures at risk: warning orange

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  window.ANATOMY = window.ANATOMY || { regions: {} };
  window.ANATOMY.models = window.ANATOMY.models || {};
  window.ANATOMY.Viewer = Viewer;
})();
