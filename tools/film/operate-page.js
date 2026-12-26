// Runs in the app's page for tools/film/operate.mjs: moves the camera, draws the
// scene at a moment of the film, and puts the labels and subtitles on top.
(() => {
  const v = ANATOMY.viewer, clamp = (x) => Math.max(0, Math.min(1, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const FONT = '"Segoe UI", Inter, system-ui, sans-serif';
  let film, scene, out, d, points;
  window.startFilm = (f) => {
    film = f; const a = f.at, c = f.clears || [];
    scene = window.FILM_SCENE.build({ ...a, glow: f.glow, clear: [c[0], c[1]] });
    out = document.createElement("canvas"); out.width = f.size[0]; out.height = f.size[1]; d = out.getContext("2d"); d.scale(f.size[0] / f.W, f.size[1] / f.H); d.imageSmoothingQuality = "high"; // laid out on 1920 x 1080
    points = window.FILM_SCENE.points ? window.FILM_SCENE.points() : {};
  };
  // Smooth camera through the keys (monotone in time, no overshoot past a hold).
  function camera(t) {
    const K = film.camera.map((k) => [k[0], [k[1], k[2], k[3], ...k[4]]]);
    if (t <= K[0][0]) return K[0][1]; if (t >= K.at(-1)[0]) return K.at(-1)[1];
    const i = K.findIndex((k) => k[0] > t) - 1, [t0, a] = K[i], [t1, b] = K[i + 1], h = t1 - t0, s = (t - t0) / h;
    return a.map((x, j) => {
      const slope = (m) => { if (m <= 0 || m >= K.length - 1) return 0; const l = (K[m][1][j] - K[m - 1][1][j]) / (K[m][0] - K[m - 1][0]), r = (K[m + 1][1][j] - K[m][1][j]) / (K[m + 1][0] - K[m][0]); return l * r <= 0 ? 0 : 2 * l * r / (l + r); };
      const s2 = s * s, s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * x + (s3 - 2 * s2 + s) * h * slope(i) + (3 * s2 - 2 * s3) * b[j] + (s3 - s2) * h * slope(i + 1);
    });
  }
  const text = (s, x, y, size, weight, color, a = 1) => { d.globalAlpha = a; d.font = `${weight} ${size}px ${FONT}`; d.fillStyle = color; d.fillText(s, x, y); d.globalAlpha = 1; };
  const box = (x, y, w, h, r, fill, line, a, lw = 2) => { d.globalAlpha = a; d.beginPath(); d.roundRect(x, y, w, h, r); d.fillStyle = fill; d.fill(); if (line) { d.lineWidth = lw; d.strokeStyle = line; d.stroke(); } d.globalAlpha = 1; };
  window.filmFrame = (t) => {
    const { W, H } = film, c = camera(t);
    v.stopFly && v.stopFly(); Object.assign(v.spherical, { theta: c[0], phi: c[1], radius: c[2] }); v.target.set(c[3], c[4], c[5]);
    const S = scene.frame(t) || { k: 0 }; v.render(); v.dirty = false; // S.k: how far the picture has changed over to the endoscope
    const g = d.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, W * 0.7); g.addColorStop(0, "#262e3a"); g.addColorStop(1, "#0a0d12"); d.fillStyle = g; d.fillRect(0, 0, W, H);
    const mix = (a, b) => a + (b - a) * S.k, N = { x: mix(0, 64), y: mix(0, 176), w: mix(W, 656), h: mix(H, 369) }, C = { x: 1306, y: 516, r: 498 };
    d.save(); if (S.k > 0) { d.beginPath(); d.roundRect(N.x, N.y, N.w, N.h, 20 * S.k); d.clip(); d.fillStyle = "#151b24"; d.fillRect(N.x, N.y, N.w, N.h); }
    d.drawImage(v.renderer.domElement, N.x, N.y, N.w, N.h); d.restore();
    if (S.k > 0) {
      d.globalAlpha = S.k; d.lineWidth = 2; d.strokeStyle = "rgba(255,255,255,.35)"; d.beginPath(); d.roundRect(N.x, N.y, N.w, N.h, 20 * S.k); d.stroke(); text("Where the endoscope is", N.x + 20, N.y + 28, 24, 600, "rgba(255,255,255,.8)", S.k);
      d.globalAlpha = S.k; d.beginPath(); d.arc(C.x, C.y, C.r + 6, 0, 7); d.fillStyle = "#000"; d.fill(); d.save(); d.beginPath(); d.arc(C.x, C.y, C.r, 0, 7); d.clip(); d.drawImage(S.canvas, C.x - C.r, C.y - C.r, C.r * 2, C.r * 2); d.restore(); d.globalAlpha = 1; if (S.lens) text(S.lens, W - 180, 60, 28, 600, "rgba(255,255,255,.75)", S.k);
    }
    if (window.FILM_CLEAN) { // a poster: the picture alone, without words; an endoscope view fills it
      if (S.k > 0.5) d.drawImage(S.canvas, 0, S.canvas.height * (1 - H / W) / 2, S.canvas.width, S.canvas.height * H / W, 0, 0, W, H);
      return out.toDataURL("image/jpeg", 0.9);
    }
    // labels, each pushed clear of the ones above it
    const L = film.labels.filter((l) => t > l.a && t < l.b).map((l) => {
      if (S.points && S.points[l.who]) { const [x, y] = S.project(S.points[l.who]); return { ...l, scope: true, x: C.x + x * C.r, y: C.y - y * C.r, al: ease((t - l.a) / 0.4) * ease((l.b - t) / 0.4) * ease((0.97 - Math.hypot(x, y)) / 0.08) }; }
      const p = points[l.who] ? new THREE.Vector3(...points[l.who]) : v.structures.get(l.who).anchor.clone(); p.project(v.camera);
      return { ...l, x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H, al: ease((t - l.a) / 0.4) * ease((l.b - t) / 0.4) };
    }).sort((a, b) => a.y - b.y);
    let last = { l: 0, r: 0 };
    d.textBaseline = "middle";
    for (const l of L) {
      d.font = `600 30px ${FONT}`; const w = d.measureText(l.name).width + 40, right = l.x > (l.scope ? C.x : W * 0.47), k = right ? "r" : "l";
      const bx = l.scope ? (right ? Math.min(W - w - 40, Math.max(l.x + 90, C.x + 190)) : Math.max(760, Math.min(l.x - 90 - w, C.x - 190 - w))) : right ? Math.min(W - w - 50, Math.max(l.x + 130, W * 0.66)) : Math.max(50, Math.min(l.x - 130 - w, W * 0.34 - w)), by = Math.min(H - 250, Math.max(l.y - 26, last[k] + 66, 190)); last[k] = by;
      const col = l.risk ? "#ff9a4d" : "#ffffff"; d.globalAlpha = l.al; d.lineWidth = 3; d.strokeStyle = col; d.beginPath(); d.moveTo(l.x, l.y); d.lineTo(right ? bx : bx + w, by + 26); d.stroke();
      d.beginPath(); d.arc(l.x, l.y, 8, 0, 7); d.fillStyle = col; d.fill(); d.globalAlpha = 1;
      box(bx, by, w, 52, 26, "rgba(12,16,22,.86)", col, l.al); text(l.name, bx + 20, by + 27, 30, 600, col, l.al);
    }
    // heading, subtitles, title
    const segs = film.segments, seg = segs.find((s) => t < film.at[s.id][1]) || segs.at(-1), i = segs.indexOf(seg), [s0, s1] = film.at[seg.id];
    if (seg.title) {
      const a = (segs[i - 1]?.title === seg.title ? 1 : ease((t - s0) / 0.5)) * (segs[i + 1]?.title === seg.title ? 1 : ease((s1 - t) / 0.3));
      d.shadowColor = "rgba(0,0,0,.8)"; d.shadowBlur = 14; text(seg.title, 64, 78, 50, 700, "#fff", a); d.shadowBlur = 0;
      const names = [...new Set(segs.filter((s) => s.title).map((s) => s.title))], n = names.indexOf(seg.title); names.forEach((_, k) => box(66 + k * 46, 122, 36, 6, 3, k <= n ? "#ff9a4d" : "rgba(255,255,255,.3)", null, 1));
    }
    const say = film.says.find((s) => s.text && t > s.t - 0.1 && t < s.t + s.b - s.a + 0.25);
    if (say) {
      const a = ease((t - say.t + 0.1) / 0.25) * ease((say.t + say.b - say.a + 0.25 - t) / 0.25); d.font = `500 38px ${FONT}`;
      const lines = [""]; for (const w of say.text.split(" ")) { const x = (lines.at(-1) + " " + w).trim(); if (d.measureText(x).width < W * 0.66) lines[lines.length - 1] = x; else lines.push(w); }
      if (S.k > 0.5) { // beside the endoscope picture, so nothing covers it
        d.font = `500 34px ${FONT}`; const L2 = [""]; for (const w of say.text.split(" ")) { const x = (L2.at(-1) + " " + w).trim(); if (d.measureText(x).width < 640) L2[L2.length - 1] = x; else L2.push(w); }
        L2.forEach((l, k) => text(l, 66, 600 + k * 49, 34, 500, "#fff", a));
      } else {
      const ww = Math.max(...lines.map((l) => d.measureText(l).width)) + 56, hh = lines.length * 52 + 26, y0 = H - 56 - hh;
      box((W - ww) / 2, y0, ww, hh, 16, "rgba(0,0,0,.66)", null, a); d.textAlign = "center"; lines.forEach((l, k) => text(l, W / 2, y0 + 40 + k * 52, 38, 500, "#fff", a)); d.textAlign = "left"; }
    }
    const [, e] = film.at.title; const ta = ease(t / 0.6) * ease((e - t) / 0.7);
    if (ta > 0) { d.fillStyle = `rgba(6,9,13,${0.5 * ta})`; d.fillRect(0, 0, W, H); text(film.title, 110, H * 0.44, 92, 700, "#fff", ta); text(film.subtitle, 114, H * 0.44 + 88, 42, 500, "#ff9a4d", ta); }
    text("Head & Neck Surgical Anatomy · for education only", W - 640, H - 26, 24, 500, "rgba(255,255,255,.55)");
    const end = ease((t - film.END + 0.7) / 0.7); if (end > 0) { d.fillStyle = `rgba(0,0,0,${end})`; d.fillRect(0, 0, W, H); }
    return out.toDataURL("image/jpeg", 0.93);
  };
})();
