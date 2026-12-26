// Films an operation as it happens on the model: opens the app, loads the film's
// scene.js, and draws every frame (field, instruments, labels, subtitles) in the page.
//   node tools/film/operate.mjs <film dir> <work dir> [--stills 1.5,20,... [--clean]] [--workers 3]
// timeline.json gives the narration (pieces of one recording, <film dir>/voice.mp3),
// the camera, the labels and the glow. Needs Playwright and ffmpeg.
// Run it from the repository; it opens index.html there, or the address in APP_URL.
import fs from "node:fs"; import { spawnSync } from "node:child_process"; import { createRequire } from "node:module"; import { pathToFileURL } from "node:url";
const { chromium } = createRequire(process.cwd() + "/x.js")("playwright");
const [FILM, WORK, ...A] = process.argv.slice(2), opt = (k, d) => A.includes(k) ? A[A.indexOf(k) + 1] : d;
const tl = JSON.parse(fs.readFileSync(`${FILM}/timeline.json`)), W = 1920, H = 1080, FPS = 30, LEAD = 0.45, GAP = 0.55;
// Lay the narration end to end; each segment's start and end follow from it.
let t = 0; const at = {}, says = [];
for (const s of tl.segments) { at[s.id] = [t]; t += LEAD; for (const [a, b, text] of s.say) { says.push({ a, b, t, text, id: s.id }); t += b - a + 0.12; } t += s.gap ?? GAP; at[s.id].push(t); }
const END = t, abs = (id, x) => at[id][0] + x;
const film = { ...tl, at, says, END, W, H, size: [1280, 720],
  camera: tl.camera.map(([id, k, ...c]) => [at[id][0] + k * (at[id][1] - at[id][0]), ...c]),
  labels: tl.labels.map(([id, a, b, who, name, risk]) => ({ a: abs(id, a), b: abs(id, b), who, name, risk })),
  glow: tl.glow.map(([who, id, a, b]) => [who, abs(id, a), abs(id, b)]), clears: (tl.clear || []).map(([id, x]) => abs(id, x)) };
console.log("length", END.toFixed(1), "s", Object.entries(at).map(([k, v]) => k + " " + v[0].toFixed(1)).join(", "));
async function open(b) {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  p.on("pageerror", (e) => console.log("PAGE ERROR", String(e))); p.on("console", (m) => /error/i.test(m.type()) && console.log("console", m.text().slice(0, 900)));
  await p.addInitScript(() => { localStorage.setItem("guideSeen", "1"); localStorage.setItem("labelMode", "off"); });
  await p.goto((process.env.APP_URL || pathToFileURL(process.cwd() + "/index.html").href) + "#" + tl.region);
  const ready = () => p.waitForFunction(() => window.ANATOMY?.viewer?.structures?.size > 0 && document.querySelector("#viewer-loading").hidden && !ANATOMY.viewer.preparing, null, { timeout: 90000 });
  await ready();
  if (tl.borrow) { // structures of another region's model, moved into this one's coordinates and handed to the scene as window.BORROWED
    for (const f of tl.borrow.files) await p.addScriptTag({ path: f });
    await p.evaluate(({ from, to, ids, off }) => {
      const m = ANATOMY.models[to], build = m.build;
      m.build = function (T, h) { window.BORROWED = Object.fromEntries(h.fromMeshes(from, ANATOMY.models[from].look).filter((x) => ids.includes(x.id)).map((x) => [x.id, x.objects.map((o) => { o.position.set(...off); return o; })])); return build.call(this, T, h); };
    }, { ...tl.borrow, to: tl.region });
  }
  await p.click("#look-btn"); await p.waitForTimeout(400); await ready();
  await p.addStyleTag({ content: ".viewer-wrap{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:9999;border-radius:0!important;border:0!important}" });
  await p.waitForTimeout(700); if (tl.kit) await p.addScriptTag({ path: new URL("./kit.js", import.meta.url).pathname.replace(/^\/(\w:)/, "$1") });
  for (const f of [tl.scene].flat()) await p.addScriptTag({ path: `${FILM}/${f}` }); await p.addScriptTag({ path: new URL("./operate-page.js", import.meta.url).pathname.replace(/^\/(\w:)/, "$1") });
  await p.evaluate((f) => window.startFilm(f), film);
  return p;
}
const shot = async (p, t, out) => fs.writeFileSync(out, Buffer.from((await p.evaluate((t) => window.filmFrame(t), t)).split(",")[1], "base64"));
// The pieces of the recording (16-bit mono WAV), each with a short fade, laid out at their times.
function narrate(out) {
  spawnSync("ffmpeg", ["-v", "error", "-y", "-i", `${FILM}/voice.mp3`, "-ar", "48000", "-ac", "1", "-c:a", "pcm_s16le", `${WORK}/full.wav`], { stdio: "inherit" });
  const w = fs.readFileSync(`${WORK}/full.wav`), rate = w.readUInt32LE(24), from = w.indexOf("data") + 8, n = Math.ceil(END * rate), o = Buffer.alloc(44 + n * 2), fade = rate * 0.04;
  w.copy(o, 0, 0, 12); o.write("fmt ", 12); [[16, 4], [1, 2], [1, 2], [rate, 4], [rate * 2, 4], [2, 2], [16, 2]].reduce((p, [x, k]) => o.writeUIntLE(x, p, k), 16); o.write("data", 36); o.writeUInt32LE(n * 2, 40); o.writeUInt32LE(36 + n * 2, 4);
  for (const s of says) { const a = Math.round(s.a * rate), m = Math.round((s.b - s.a) * rate), t0 = Math.round(s.t * rate); for (let i = 0; i < m; i++) o.writeInt16LE(Math.round(w.readInt16LE(from + (a + i) * 2) * Math.min(1, i / fade, (m - i) / fade)), 44 + (t0 + i) * 2); }
  fs.writeFileSync(out, o);
}
if (A.includes("--sound")) { narrate(`${WORK}/narration.wav`); process.exit(0); }
const b = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined, args: ["--ignore-gpu-blocklist"] });
if (opt("--stills")) {
  const p = await open(b); let i = 0; fs.mkdirSync(`${WORK}/stills`, { recursive: true });
  if (A.includes("--clean")) await p.evaluate(() => { window.FILM_CLEAN = true; });
  for (const x of opt("--stills").split(",").map(Number)) await shot(p, x, `${WORK}/stills/${String(i++).padStart(2, "0")}.jpg`);
  if (opt("--ask")) console.log(JSON.stringify(await p.evaluate(opt("--ask"))));
} else {
  const total = Math.round(END * FPS), n = +opt("--workers", 3); fs.mkdirSync(`${WORK}/frames`, { recursive: true });
  let next = 0, done = 0; const started = Date.now();
  const pages = []; for (let i = 0; i < n; i++) pages.push(await open(b)); // one at a time: a small web server can stall otherwise
  await Promise.all(pages.map(async (p) => { while (next < total) { const i = next++, f = `${WORK}/frames/${String(i).padStart(5, "0")}.jpg`; if (!fs.existsSync(f)) await shot(p, i / FPS, f); if (++done % 300 === 0) console.log(done, "/", total, Math.round((Date.now() - started) / 1000) + "s"); } }));
  narrate(`${WORK}/narration.wav`);
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-framerate", FPS, "-i", `${WORK}/frames/%05d.jpg`, "-i", `${WORK}/narration.wav`, "-map", "0:v", "-map", "1:a",
    "-c:v", "libx264", "-preset", "medium", "-crf", "24", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", `${WORK}/film.mp4`], { stdio: "inherit" });
  console.log("film.mp4", r.status, fs.statSync(`${WORK}/film.mp4`).size / 1e6, "MB");
}
await b.close();
