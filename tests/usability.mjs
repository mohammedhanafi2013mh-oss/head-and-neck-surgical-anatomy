// Usability tests: drives the built web app (dist/web) in headless Chromium the
// way a user would (desktop, phone and offline) and writes tests/report/
// (report.html, results.json and screenshots).
//   npm run build:web && node tests/usability.mjs [--quick]
// BROWSER_CHANNEL=chrome uses the installed Chrome instead of Playwright's Chromium.
// Exit code 1 if any check fails.

import { createServer } from "node:http";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, devices } from "playwright";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const WEB = join(ROOT, "dist", "web");
const OUT = join(ROOT, "tests", "report");
const QUICK = process.argv.includes("--quick");
mkdirSync(OUT, { recursive: true });

// ---------- static server for dist/web ----------
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp" };
const server = createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path.endsWith("/")) path += "index.html";
  const file = normalize(join(WEB, path));
  try {
    if (!file.startsWith(WEB) || !statSync(file).isFile()) throw new Error();
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream" });
    res.end(readFileSync(file));
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

// ---------- harness ----------
const results = [];
const shots = [];
// CI has no graphics card, so it renders in software; an installed browser uses the computer's own.
const GL = process.env.BROWSER_CHANNEL ? ["--ignore-gpu-blocklist"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const browser = await chromium.launch({ args: GL, channel: process.env.BROWSER_CHANNEL || undefined });

// ONLY="Case of the day" runs that area alone, while working on it.
async function check(area, name, fn) {
  if (process.env.ONLY && process.env.ONLY !== area) return;
  const t0 = Date.now();
  try {
    const detail = await fn();
    results.push({ area, name, ok: true, ms: Date.now() - t0, detail: detail || "" });
    console.log(`  ✓ ${area} · ${name}${detail ? ` (${detail})` : ""}`);
  } catch (e) {
    results.push({ area, name, ok: false, ms: Date.now() - t0, detail: String(e.message || e).split("\n")[0] });
    console.log(`  ✗ ${area} · ${name}: ${e.message}`);
  }
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };
async function shot(page, file, caption) {
  // Software WebGL is slow; give the frame time to render.
  await page.screenshot({ path: join(OUT, file), timeout: 150000 });
  shots.push({ file, caption });
}
async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 }, ...opts });
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/favicon|404/.test(m.text()) && page.errors.push(m.text()));
  return { ctx, page };
}
// Region meshes load as script tags and hold back the page's load event, so
// navigation waits only for the DOM; ready() then waits for the app itself.
const NAV = { waitUntil: "domcontentloaded", timeout: 90000 };
const ready = (page) => page.waitForFunction(() => document.querySelector("#viewer-loading").hidden && window.ANATOMY?.viewer?.structures.size > 0, null, { timeout: 60000 });
const state = (page) => page.evaluate(() => ({ hash: location.hash, region: document.querySelector("#region-select").value,
  h2: document.querySelector("#panel-body h2")?.textContent || "", structures: window.ANATOMY.viewer.structures.size }));

// ---------- desktop ----------
console.log(`Testing ${BASE}`);
const { ctx, page } = await newPage();
if (process.env.ONLY) await page.goto(BASE, NAV);

await check("Home", "The app opens on the home screen, with a card for every region and the films", async () => {
  const t0 = Date.now();
  await page.goto(BASE, NAV);
  await page.waitForSelector("#home:not([hidden]) .home-card", { timeout: 15000 });
  const ms = Date.now() - t0;
  const n = await page.evaluate(() => ({
    cards: document.querySelectorAll(".home-card").length, regions: window.ANATOMY.catalog.length,
    films: document.querySelectorAll(".home-film").length, layout: getComputedStyle(document.querySelector(".layout")).display,
    wide: document.documentElement.scrollWidth > innerWidth + 1
  }));
  expect(n.cards === n.regions, `${n.cards} cards for ${n.regions} regions`);
  expect(n.films >= 7, `only ${n.films} films on the shelf`);
  expect(n.layout === "none", "the region view shows behind the home screen");
  expect(!n.wide, "the home screen scrolls sideways");
  await page.evaluate(() => document.querySelectorAll("#home img[loading]").forEach((i) => (i.loading = "eager")));
  await page.waitForFunction(() => [...document.querySelectorAll(".home-thumb img")].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 15000 });
  await shot(page, "00-home.png", "Home: every region, the films and where to start");
  return `${(ms / 1000).toFixed(1)} s, ${n.cards} regions, ${n.films} films`;
});
await check("Home", "A film opens straight from the home screen", async () => {
  await page.click(".home-film");
  await page.waitForSelector("#film-dialog[open]");
  const src = await page.$eval("#film-video", (v) => v.currentSrc || v.src);
  expect(/films\/[a-z-]+\/film\.mp4$/.test(src), src);
  await page.click("#film-dialog .dialog-close");
});
await check("First visit", "A region card opens the region within 15 s", async () => {
  const t0 = Date.now();
  await page.click(".home-card");
  await ready(page);
  const ms = Date.now() - t0;
  expect(ms < 15000, `took ${ms} ms`);
  expect(await page.evaluate(() => document.querySelector("#home").hidden && window.ANATOMY.viewer.renderer.domElement.width > 100), "the region view did not replace the home screen");
  return `${(ms / 1000).toFixed(1)} s, ${(await state(page)).structures} structures`;
});
await check("Home", "Back returns home, the logo too, and the last region is offered to continue", async () => {
  const rid = (await state(page)).region;
  await page.goBack();
  await page.waitForSelector("#home:not([hidden])");
  expect((await page.$eval(".home-continue", (a) => a.getAttribute("href"))) === "#" + rid, "Continue does not point to the last region");
  await page.click(".home-continue");
  await page.waitForFunction(() => document.querySelector("#home").hidden);
  expect((await state(page)).region === rid, "Continue opened another region");
  await page.click("a.brand");
  await page.waitForSelector("#home:not([hidden])");
  expect((await page.evaluate(() => location.hash)) === "", "home keeps a region in the address");
  await page.goBack();
  await page.waitForFunction(() => document.querySelector("#home").hidden);
});
await check("First visit", "A dismissible tip points new users to the guide", async () => {
  expect(await page.isVisible("#first-tip"), "tip not shown");
  await shot(page, "01-first-visit.png", "First visit: model, layers, tabs and the one-time tip");
  await page.click("[data-tip-close]");
  expect(!(await page.isVisible("#first-tip")), "tip did not close");
  await page.reload(NAV);
  await ready(page);
  expect(!(await page.isVisible("#first-tip")), "tip came back after dismissing");
});

const regions = await page.$$eval("#region-select option:not([disabled])", (o) => o.map((x) => x.value).filter(Boolean));
// Shared CI machines render 3D in software and vary a lot in speed (the deep neck
// took 10 s locally and 10-31 s on GitHub runners), so CI gets a wider budget.
const REGION_BUDGET = process.env.CI ? 60000 : 30000;
await check("Regions", `All ${regions.length} regions load, each under ${REGION_BUDGET / 1000} s`, async () => {
  const times = [];
  for (const r of QUICK ? regions.slice(0, 3) : regions) {
    const t0 = Date.now();
    await page.selectOption("#region-select", r);
    await page.waitForFunction((id) => location.hash.startsWith("#" + id) && document.querySelector("#viewer-loading").hidden, r, { timeout: 60000 });
    const n = await page.evaluate(() => window.ANATOMY.viewer.structures.size);
    expect(n > 10, `${r}: only ${n} structures`);
    const missing = await page.evaluate((id) => window.ANATOMY.cases.filter((c) => c.region === id)
      .flatMap((c) => c.steps.flatMap((s) => (s.find ? [s.find, ...(s.also || []), ...(s.hide || [])] : [])).filter((x) => !window.ANATOMY.viewer.structures.has(x)).map((x) => `${c.id}: ${x}`)), r);
    expect(!missing.length, `cases ask for structures that are not in the model: ${missing.join(", ")}`);
    times.push([r, Date.now() - t0]);
  }
  const slow = times.filter(([, ms]) => ms > REGION_BUDGET);
  expect(!slow.length, `slow: ${slow.map(([r, ms]) => `${r} ${ms} ms`).join(", ")}`);
  return `slowest ${Math.max(...times.map(([, ms]) => ms)) / 1000} s`;
});

await page.selectOption("#region-select", "parotid");
await ready(page);
await check("Tabs", "Every tab shows content", async () => {
  const tabs = await page.$$eval("[data-tab]", (b) => b.map((x) => x.dataset.tab));
  for (const t of tabs) {
    await page.click(`[data-tab="${t}"]`);
    const len = await page.evaluate(() => document.querySelector("#panel-body").innerText.trim().length);
    expect(len > 80, `${t} tab nearly empty`);
  }
  return tabs.join(", ");
});

await check("Structures", "Opening a structure shows its notes and updates the address", async () => {
  await page.click('[data-tab="structures"]');
  await page.fill("[data-search]", "facial nerve");
  await page.click('.structure-list [data-select="facial_trunk"]');
  const s = await state(page);
  expect(/facial/i.test(s.h2), `heading ${s.h2}`);
  expect(s.hash === "#parotid/facial_trunk", `hash ${s.hash}`);
  return s.hash;
});
await check("Structures", "A shared link opens the same structure", async () => {
  const { ctx: c2, page: p2 } = await newPage();
  await p2.goto(BASE + "#thyroid/rln_right", NAV);
  await ready(p2);
  await p2.waitForSelector("#panel-body h2");
  const s = await state(p2);
  await c2.close();
  expect(s.region === "thyroid" && /recurrent/i.test(s.h2), `${s.region} / ${s.h2}`);
  return s.h2;
});

await check("Tracing", "Trace a course: the tracer reaches every waypoint", async () => {
  await page.click("[data-back]");
  await page.fill("[data-search]", ""); // the quick list shows when the list isn't filtered
  await page.click('.trace-quick [data-select="facial_trunk"]');
  await page.waitForFunction(() => {
    const li = document.querySelectorAll(".course-list li");
    return li.length && document.querySelectorAll(".course-list li.reached").length === li.length;
  }, null, { timeout: 30000 });
  const n = await page.$$eval(".course-list li", (l) => l.length);
  await shot(page, "02-trace.png", "Tracing the facial nerve: pins appear as the tracer passes each branch");
  return `${n} waypoints`;
});

await check("3D model", "Double-click hides a structure; Show hidden restores it", async () => {
  await page.click('[data-tab="overview"]');
  await page.click('[data-view="lateral"]');
  await page.waitForTimeout(800);
  const box = await page.locator("#viewer canvas").first().boundingBox();
  let hid = null;
  for (const [fx, fy] of [[0.5, 0.5], [0.45, 0.55], [0.55, 0.45], [0.4, 0.4], [0.6, 0.6]]) {
    await page.mouse.dblclick(box.x + box.width * fx, box.y + box.height * fy);
    await page.waitForTimeout(400);
    hid = await page.evaluate(() => [...window.ANATOMY.viewer.hidden][0] || null);
    if (hid) break;
  }
  expect(hid, "nothing hidden");
  expect(await page.isVisible("#show-hidden"), "Show hidden button missing");
  await page.click("#show-hidden");
  expect(await page.evaluate(() => window.ANATOMY.viewer.hidden.size === 0), "not restored");
  return `hid ${hid}`;
});
await check("3D model", "Layer chips turn layers off and on", async () => {
  const chip = page.locator("#layer-toggles .chip").nth(1);
  await chip.click();
  expect((await chip.getAttribute("aria-pressed")) === "false", "chip did not switch off");
  await chip.click();
  expect((await chip.getAttribute("aria-pressed")) === "true", "chip did not switch back on");
});
await check("3D model", "View buttons and the labels menu respond", async () => {
  for (const v of ["inferior", "anterior", "reset"]) await page.click(`[data-view="${v}"]`);
  await page.selectOption("#labels-mode", "all");
  const all = await page.$$eval(".label", (l) => l.filter((x) => x.offsetParent).length);
  await page.selectOption("#labels-mode", "off");
  const off = await page.$$eval(".label", (l) => l.filter((x) => x.offsetParent).length);
  await page.selectOption("#labels-mode", "some");
  expect(all > off, `labels all=${all} off=${off}`);
  return `${all} labels with "All", ${off} with "No labels"`;
});

await check("Search", "'/' searches every region and opens the result", async () => {
  await page.keyboard.press("/");
  await page.waitForSelector("#search-dialog[open]");
  await page.fill("#search-all", "recurrent laryngeal");
  await page.waitForSelector("[data-hit]");
  const hits = await page.$$eval("[data-hit] .hit-region", (h) => [...new Set(h.map((x) => x.textContent))]);
  expect(hits.length >= 2, `found in ${hits.join(", ")}`);
  await shot(page, "03-search.png", `Search across all ${regions.length} regions`);
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector("#viewer-loading").hidden && /\/rln/.test(location.hash), null, { timeout: 60000 });
  const s = await state(page);
  return `found in ${hits.length} regions → opened ${s.hash}`;
});
await check("Search", "Esc closes the search", async () => {
  await page.keyboard.press("/");
  await page.waitForSelector("#search-dialog[open]");
  await page.keyboard.press("Escape");
  expect(!(await page.isVisible("#search-dialog")), "still open");
});

await check("Surgery", "Walkthrough steps forward and back", async () => {
  await page.click('[data-tab="surgery"]');
  const first = await page.textContent(".step-card h4");
  await page.click('[data-step="1"]');
  const second = await page.textContent(".step-card h4");
  await page.click('[data-step="-1"]');
  expect(first !== second && (await page.textContent(".step-card h4")) === first, "steps did not change");
  return `"${first}" → "${second}"`;
});
await check("Surgery", "The incision is drawn on the model at the incision step, and cleared after", async () => {
  // The walkthrough is on the thyroid (opened from the search): steps 1–2 draw the Kocher incision.
  const at = () => page.evaluate(() => [window.ANATOMY.viewer.incisionGroup.children.length, document.querySelector(".incision-note")?.textContent || ""]);
  const first = await at();
  expect(first[0] > 0 && /incision/i.test(first[1]), `step 1: ${first}`);
  for (let i = 0; i < 2; i++) await page.click('[data-step="1"]');
  const later = await at();
  expect(later[0] === 0 && !later[1], `step 3 still shows ${later}`);
  for (let i = 0; i < 2; i++) await page.click('[data-step="-1"]');
  return first[1].split(" · ")[0];
});
await check("Surgery", "A region with several operations offers a picker, and each draws its own incision", async () => {
  // The oral cavity has a partial glossectomy and a ranula excision; then back to the thyroid.
  const go = async (id) => {
    await page.selectOption("#region-select", id);
    await page.waitForFunction((r) => location.hash.startsWith("#" + r) && document.querySelector("#viewer-loading").hidden, id, { timeout: 60000 });
  };
  await go("oral_cavity");
  await page.click('[data-tab="surgery"]');
  const names = await page.$$eval("[data-proc]", (b) => b.map((x) => x.textContent));
  expect(names.length >= 2, `operations: ${names}`);
  await page.click('[data-proc="1"]');
  for (let i = 0; i < 2; i++) await page.click('[data-step="1"]');
  const note = await page.evaluate(() => [window.ANATOMY.viewer.incisionGroup.children.length, document.querySelector(".incision-note")?.textContent || ""]);
  expect(note[0] > 0 && note[1], `ranula step 3: ${note}`);
  await go("thyroid");
  return `${names.join(" / ")}: ${note[1].split(" · ")[0]}`;
});
await check("Surgery", "Watch the film opens the operation's narrated film", async () => {
  // Thyroid (where the previous check left the app): a total thyroidectomy film.
  await page.click('[data-tab="surgery"]');
  await page.click("[data-film]");
  await page.waitForSelector("#film-dialog[open]");
  const src = await page.$eval("#film-video", (v) => v.currentSrc || v.src);
  expect(/films\/[a-z-]+\/film\.mp4$/.test(src), src);
  await page.keyboard.press("Escape");
  expect(await page.$eval("#film-dialog", (d) => !d.open), "the film dialog did not close");
  return src.split("/").slice(-2).join("/");
});
await check("3D model", "Lifelike look: switches both ways, keeps the view, and gives way to the operation", async () => {
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await ctx2.newPage(), errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => m.type() === "error" && !/favicon|404/.test(m.text()) && errors.push(m.text()));
  await p.goto(BASE + "#parotid", NAV);
  await ready(p);
  const look = () => p.evaluate(() => {
    const v = window.ANATOMY.viewer;
    return { on: v.lifelike, extras: v.extras.length, dark: getComputedStyle(document.querySelector(".viewer-wrap")).backgroundImage.includes("13, 15, 18"),
      fibres: !!v.structures.get("masseter").root.children[0].geometry.attributes.fib, shown: v.extras.filter((x) => x.visible).length, hidden: [...v.hidden].join(), theta: v.spherical.theta.toFixed(3),
      chip: /Fat/.test(document.querySelector("#layer-toggles").textContent), nerve: v.structures.get("facial_trunk").root.children[0].material.color.getHexString() };
  });
  await p.evaluate(() => { const v = window.ANATOMY.viewer; v.spherical.theta = -1; v.hidden.add("scm"); v.refresh(); });
  const before = await look();
  await p.click("#look-btn");
  await p.waitForFunction(() => window.ANATOMY.viewer.extras.length > 0, null, { timeout: 20000 });
  const life = await look();
  expect(life.on && life.shown === life.extras && life.chip && life.dark && life.fibres && life.nerve !== before.nerve, JSON.stringify(life));
  expect(life.theta === before.theta && life.hidden === "scm", `the view changed: ${JSON.stringify(life)}`);
  await p.click('[data-tab="surgery"]');
  await p.waitForTimeout(400);
  expect((await look()).shown === 0, "the fat covers the operation");
  await p.click('[data-tab="overview"]');
  await p.waitForTimeout(400);
  expect((await look()).shown === life.extras, "the fat did not come back");
  await p.reload(NAV);
  await ready(p);
  expect((await look()).extras === life.extras, "the look was not remembered");
  // Reloading while it is still being prepared isn't a failure either.
  await p.reload(NAV);
  await p.waitForFunction(() => localStorage.getItem("look-opening"), null, { timeout: 5000, polling: 20 }).catch(() => {}); // over already on a fast machine
  await p.reload(NAV);
  await ready(p);
  expect((await look()).on, "reloading while preparing gave up the look");
  await p.click("#look-btn");
  await p.waitForTimeout(400);
  const after = await look();
  expect(!after.on && !after.dark && !after.fibres && !after.extras && !after.chip && after.nerve === before.nerve, JSON.stringify(after));
  // A device that never finished opening the look gets textbook next time.
  // (Wait for the view first: leaving while it is still being prepared clears the mark, as it should.)
  await p.waitForFunction(() => !window.ANATOMY.viewer.preparing && document.querySelector("#viewer-loading").hidden, null, { timeout: 30000 });
  await p.evaluate(() => { localStorage.setItem("look", "lifelike"); localStorage.setItem("look-opening", "1"); });
  await p.reload(NAV);
  await ready(p);
  expect(!(await look()).on, "still lifelike after it failed to open");
  expect(await p.evaluate(() => !localStorage.getItem("look-opening")), "the failed-opening mark was left behind");
  // Every region has the look (without a graphics card, two are enough: each takes long).
  await p.click("#look-btn");
  await ready(p);
  const ids = await p.evaluate(() => window.ANATOMY.catalog.map((r) => r.id));
  const seen = process.env.BROWSER_CHANNEL ? ids : ["thyroid", "skull_base"];
  for (const id of seen) {
    await p.evaluate((h) => { location.hash = "#" + h; }, id);
    await p.waitForFunction((h) => document.querySelector("#region-select").value === h && document.querySelector("#viewer-loading").hidden && !window.ANATOMY.viewer.preparing, id, { timeout: 90000 }).catch(async () => {
      throw new Error(`${id} did not open: ${await p.evaluate(() => JSON.stringify([document.querySelector("#region-select").value, document.querySelector("#viewer-loading").textContent, document.querySelector("#viewer-loading").hidden, window.ANATOMY.viewer.preparing, window.ANATOMY.viewer.renderer.getContext().isContextLost()]))}`);
    });
    await ready(p);
    const s = await p.evaluate(() => ({ on: window.ANATOMY.viewer.studio, button: !document.querySelector("#look-btn").hidden }));
    expect(s.on && s.button, `${id}: ${JSON.stringify(s)}`);
  }
  await ctx2.close();
  expect(!errors.length, errors.join(" | "));
  return `${life.extras} extra surface; ${seen.length} regions opened`;
});
await check("3D model", "Surgeon's-eye views and the drilled mastoidectomy", async () => {
  // The ear: Otoscope sets structures aside and lights from the eye, Reset restores them;
  // the mastoidectomy steps drill the bone away and leaving the walkthrough fills it back.
  const go = async (id) => {
    await page.selectOption("#region-select", id);
    await page.waitForFunction((r) => location.hash.startsWith("#" + r) && document.querySelector("#viewer-loading").hidden, id, { timeout: 60000 });
  };
  await go("temporal_bone");
  const label = await page.textContent('[data-view="special"]');
  await page.click('[data-view="special"]');
  const inScope = await page.evaluate(() => [window.ANATOMY.viewer.hidden.size, window.ANATOMY.viewer.headlight.intensity > 0]);
  await page.click('[data-view="lateral"]');
  const away = await page.evaluate(() => window.ANATOMY.viewer.spherical.radius);
  expect(away > 6, `Lateral after the scope stays ${away} cm from the target`);
  await page.click('[data-view="reset"]');
  const after = await page.evaluate(() => [window.ANATOMY.viewer.hidden.size, window.ANATOMY.viewer.headlight.intensity > 0]);
  expect(inScope[0] > 0 && inScope[1] && after[0] === 0 && !after[1], `${label}: in ${inScope}, after ${after}`);
  // The mastoid opens on its hollow cells, is whole at the incision, and is drilled in three stages.
  const bone = () => page.evaluate(() => {
    const v = window.ANATOMY.viewer, seen = (id) => v.structures.get(id).root.children.filter((o) => o.visible).map((o) => o.userData.only || "all").join();
    return { count: v.drillCount, cells: seen("air_cells"), antrum: seen("antrum") };
  });
  const opened = await bone();
  await page.click('[data-tab="surgery"]');
  await page.click('[data-step="1"]');
  const whole = await bone();
  for (let i = 0; i < 2; i++) await page.click('[data-step="1"]');
  const first = await bone(), drilled = first.count;
  await page.click('[data-step="1"]');
  const second = await bone();
  await page.click('[data-step="1"]');
  const third = await bone();
  await page.click('[data-tab="overview"]');
  const back = await bone();
  expect(whole.count === 0 && drilled > 1 && first.cells === "start" && second.cells === "open" && third.cells === "deep" && opened.cells === "open" && !opened.antrum,
    JSON.stringify({ opened, whole, first, second, third }));
  expect(JSON.stringify(back) === JSON.stringify(opened), `after the operation: ${JSON.stringify(back)}`);
  await go("thyroid");
  return `${label} hides ${inScope[0]} structures; step 4 drills ${drilled} spheres`;
});
await check("3D model", "Render makes a path-traced image and Close returns to the live model", async () => {
  const warnings = [], onWarning = (m) => warnings.push(m.text());
  page.on("console", onWarning);
  await page.click("#photo-btn");
  await page.waitForFunction(() => !!window.ANATOMY.viewer.renderHook || /supported/.test(document.querySelector("#photo-status").textContent), null, { timeout: 60000 });
  const status = await page.textContent("#photo-status");
  expect(!/supported/.test(status), status);
  // Unused parts must stay cut out of the shader: whole, it takes Windows drivers minutes to compile.
  const missed = warnings.filter((w) => w.includes("shader part not found"));
  page.off("console", onWarning);
  expect(!missed.length, missed.join(" | "));
  if (process.env.BROWSER_CHANNEL) { // with a graphics card: wait for the image itself
    const gap = await page.evaluate(() => new Promise((done) => { // the page must not freeze meanwhile
      let last = performance.now(), worst = 0;
      const t = () => { const now = performance.now(); worst = Math.max(worst, now - last); last = now;
        if (/[1-9]/.test(document.querySelector("#photo-status").textContent) || now > t0 + 90000) done(worst); else requestAnimationFrame(t); };
      const t0 = last; t();
    }));
    await page.waitForFunction(() => parseInt(document.querySelector("#photo-status").textContent) >= 5, null, { timeout: 30000 });
    const red = await page.evaluate(() => new Promise((done) => {
      window.ANATOMY.Photo.prototype.download = function () { // reads the picture instead of saving it
        const c = document.createElement("canvas"); c.width = c.height = 100;
        const g = c.getContext("2d"); g.drawImage(this.viewer.renderer.domElement, 0, 0, 100, 100);
        const d = g.getImageData(0, 0, 100, 100).data; let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] > 60 && d[i] > d[i + 1] * 1.3) n++;
        done(n);
      };
      document.querySelector("#photo-save").click();
    }));
    expect(red > 200, `the render is empty (${red} of 10000 points show tissue)`);
    const kept = () => page.evaluate(() => [document.querySelector("#photo-status").textContent, window.ANATOMY.viewer.renderHook !== null]);
    const done = await kept();
    await page.waitForTimeout(700);
    expect(/^Finished/.test(done[0]) && (await kept())[0] === done[0], `saving did not finish the render: "${done[0]}"`);
    await page.evaluate(() => { window.ANATOMY.viewer.spherical.theta += 0.2; });
    await page.waitForFunction(() => /^Rendering|sharpens/.test(document.querySelector("#photo-status").textContent), null, { timeout: 10000 });
    expect(gap < 5000, `the page froze for ${Math.round(gap / 1000)} s`);
  }
  await page.click("#photo-close");
  const after = await page.evaluate(() => [!!window.ANATOMY.viewer.renderHook, document.querySelector("#photo-bar").hidden]);
  expect(!after[0] && after[1], `after close: rendering ${after[0]}, bar hidden ${after[1]}`);
  return status;
});
await check("CT / MRI", "Slices follow the slider; real CT loads", async () => {
  await page.click('[data-tab="sections"]');
  await page.waitForTimeout(1000);
  await page.fill("#section-level", "300");
  await page.dispatchEvent("#section-level", "input");
  await page.click('[data-mode="ct"]');
  await page.waitForFunction(() => !document.querySelector(".section-view canvas.real").hidden, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  await shot(page, "04-ct.png", "CT / MRI tab: the real Visible Human CT at the slice level");
  await page.click('[data-mode="sim"]');
});
await check("CT / MRI", "Real MRI is labelled from the model where its slice crosses the region", async () => {
  // Thyroid, coronal MRI through the neck: the model slice follows the MRI slice.
  await page.click('[data-tab="sections"]');
  await page.click('[data-mode="mri"]');
  await page.click('[data-plane="coronal"]');
  await page.fill("#section-level", "620");
  await page.dispatchEvent("#section-level", "input");
  await page.waitForFunction(() => document.querySelectorAll(".section-mark").length >= 4, null, { timeout: 30000 });
  const names = await page.$$eval(".section-mark", (e) => e.map((x) => x.textContent));
  expect(names.some((n) => /thyroid/i.test(n)), `labels: ${names.join(", ")}`);
  await shot(page, "04b-mri.png", "CT / MRI tab: the real coronal MRI, labelled from the registered model");
  await page.click('[data-mode="sim"]');
  return `${names.length} labels, e.g. ${names.slice(0, 3).join(", ")}`;
});
await check("Quiz", "Answering a question gives feedback", async () => {
  await page.click('[data-tab="quiz"]');
  await page.click('[data-quiz="0:0"]');
  const marked = await page.$$eval(".quiz-opt.correct, .quiz-opt.wrong", (b) => b.length);
  expect(marked > 0, "no feedback");
});
await check("Quiz", "Find it and Name it: answers on the 3D model are marked, with names hidden meanwhile", async () => {
  await page.click('[data-qmode="find"]');
  const target = await page.getAttribute(".q3-prompt", "data-target");
  expect(await page.evaluate(() => window.ANATOMY.viewer.hideNames), "names still shown");
  await page.evaluate((id) => window.ANATOMY.viewer.select(id, true), target); // a tap on the right structure
  await page.waitForSelector(".q3-feedback.correct");
  await page.click('[data-qmode="name"]');
  const t2 = await page.getAttribute(".q3-prompt", "data-target");
  await page.click(`[data-q3-opt="${t2}"]`);
  await page.waitForSelector(".q3-feedback.correct");
  const score = await page.textContent(".q3-score");
  await page.click('[data-qmode="questions"]');
  expect(!(await page.evaluate(() => window.ANATOMY.viewer.hideNames)), "names not restored");
  return score.split(" · ")[0];
});
await check("Structures", "Names in the notes link to other structures, shown together on the model", async () => {
  await page.click('[data-tab="structures"]');
  await page.click('[data-select="rln_right"]');
  const links = await page.$$eval(".rel-link", (e) => e.length);
  const related = await page.$$eval(".rel-toggle", (e) => e.length);
  expect(links > 0 && related > 0, `links ${links}, related ${related}`);
  await page.click(".rel-link");
  const focus = await page.evaluate(() => window.ANATOMY.viewer.focusIds.size);
  expect(focus > 0, "related structure not highlighted");
  await page.click("[data-bookmark]");
  expect((await page.textContent("[data-bookmark]")).includes("Saved"), "bookmark not set");
  const report = await page.getAttribute(".report-link", "href");
  expect(/issues\/new\?title=.*Right%20recurrent/.test(report), `report link: ${report}`);
  await page.click("[data-back]");
  expect(await page.$$eval(".structure-group h3", (h) => h.some((x) => /bookmarks/i.test(x.textContent))), "bookmark not listed");
  await page.keyboard.press("/");
  let heads = [];
  try {
    await page.waitForSelector("#search-dialog[open] .search-head", { timeout: 20000 });
    heads = await page.$$eval(".search-head", (h) => h.map((x) => x.textContent));
  } finally {
    await page.keyboard.press("Escape"); // never leave the dialog over the page
  }
  return `${links} links, ${related} related structures; search shows ${heads.join(" + ")}`;
});
await check("Structures", "Guided dissection peels layers from superficial to deep, with a check at each", async () => {
  await page.click('[data-tab="structures"]');
  await page.click("[data-dissect-start]");
  const shown = () => page.evaluate(() => Object.values(window.ANATOMY.viewer.layerVisible).filter(Boolean).length);
  const before = await shown();
  const target = await page.getAttribute(".q3-prompt", "data-target");
  await page.evaluate((id) => window.ANATOMY.viewer.select(id, true), target);
  await page.waitForSelector(".q3-feedback.correct");
  await page.click('[data-dissect-step="1"]');
  const after = await shown();
  expect(after < before, `layers ${before} -> ${after}`);
  await page.click("[data-dissect-exit]");
  return `${await page.$$eval(".structure-group", (g) => g.length)} groups after exit; layers ${before} -> ${after}`;
});
await check("Surgery", "The operation's structures at risk are listed and tinted on the model", async () => {
  await page.click('[data-tab="surgery"]');
  const items = await page.$$eval(".risk-list li", (e) => e.length);
  const tinted = () => page.evaluate(() => window.ANATOMY.viewer.dangerIds.size);
  const on = await tinted();
  expect(items >= 3 && on === items, `listed ${items}, tinted ${on}`);
  await page.click("[data-risk-toggle]");
  expect((await tinted()) === 0, "still tinted after switching off");
  await page.click("[data-risk-toggle]");
  await page.click('[data-tab="overview"]');
  expect((await tinted()) === 0, "tint left on after leaving Surgery");
  return `${items} structures at risk`;
});
await check("Surgery", "The at-risk tint does not follow you into another region", async () => {
  await page.click('[data-tab="surgery"]');
  await page.selectOption("#region-select", "parotid");
  await page.waitForFunction(() => location.hash.startsWith("#parotid") && document.querySelector("#viewer-loading").hidden, null, { timeout: 60000 });
  const n = await page.evaluate(() => window.ANATOMY.viewer.dangerIds.size);
  expect(n === 0, `${n} structures still tinted`);
});
await check("Home", "A search from home opens a structure of the region visited last", async () => {
  await page.click("a.brand");
  await page.waitForSelector("#home:not([hidden])");
  await page.click("#search-open");
  await page.fill("#search-all", "masseter parotid");
  await page.waitForSelector("[data-hit]");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector("#home").hidden, null, { timeout: 5000 });
  const s = await state(page);
  expect(s.region === "parotid" && /masseter/i.test(s.h2), `${s.region} / ${s.h2}`);
  return s.hash;
});
await check("Home", "Going home while a region loads stays home", async () => {
  await page.route("**/face-meshes.js", async (r) => { await new Promise((ok) => setTimeout(ok, 1000)); await r.continue(); });
  await page.evaluate(() => { delete window.ANATOMY.meshes.face; }); // loaded earlier in this session
  await page.reload(NAV);
  await ready(page);
  await page.selectOption("#region-select", "face");
  await page.click("a.brand");
  await page.waitForFunction(() => window.ANATOMY.meshes.face, null, { timeout: 30000 });
  await page.waitForTimeout(500);
  await page.unroute("**/face-meshes.js");
  const s = await page.evaluate(() => [!document.querySelector("#home").hidden, location.hash]);
  expect(s[0] && s[1] === "", `home ${s[0]}, address ${s[1]}`);
  await page.click('.home-card[href="#parotid"]');
  await page.waitForFunction(() => document.querySelector("#home").hidden && document.querySelector("#viewer-loading").hidden, null, { timeout: 60000 });
});
await check("Guide", "'?' opens the quick guide with offline status", async () => {
  await page.click('[data-tab="overview"]');
  await page.keyboard.press("?");
  await page.waitForSelector("#help-dialog[open]");
  await page.waitForFunction(() => document.querySelector("#install-status").textContent.length > 10);
  await shot(page, "05-guide.png", "Quick guide with install and offline options");
  await page.keyboard.press("Escape");
  return await page.textContent("#install-status");
});
await check("Guide", "'Send the link' shares the website at the open region, or copies it", async () => {
  await page.keyboard.press("?");
  await page.waitForSelector("#help-dialog[open]");
  const sent = await page.evaluate(async () => {
    const out = {}, press = async () => { document.querySelector("#send-link").click(); await new Promise((r) => setTimeout(r, 200)); };
    const set = (o, k, value) => Object.defineProperty(o, k, { value, configurable: true });
    set(navigator, "share", async (d) => { out.shared = d.url; });
    await press();
    set(navigator, "share", undefined);
    set(navigator, "clipboard", { writeText: async (t) => { out.copied = t; } });
    await press();
    out.status = document.querySelector("#send-status").textContent;
    delete navigator.share;
    delete navigator.clipboard;
    return { ...out, hash: location.hash, windows: document.querySelector("#windows-link").href };
  });
  await page.keyboard.press("Escape");
  expect(sent.hash.length > 1 && sent.shared.endsWith("/head-and-neck-surgical-anatomy/" + sent.hash) && sent.copied === sent.shared, JSON.stringify(sent));
  expect(/copied/.test(sent.status) && /releases\/latest$/.test(sent.windows), JSON.stringify(sent));
  return sent.shared;
});
await check("Theme", "Theme button cycles automatic → light → dark and is remembered", async () => {
  const seen = [];
  for (let i = 0; i < 3; i++) {
    await page.click("#theme-toggle");
    seen.push(await page.evaluate(() => document.documentElement.dataset.theme || "auto"));
  }
  expect(seen.join() === "light,dark,auto", seen.join());
  await page.click("#theme-toggle");
  await page.click("#theme-toggle"); // dark
  await page.reload(NAV);
  await ready(page);
  const t = await page.evaluate(() => document.documentElement.dataset.theme);
  expect(t === "dark", `after reload: ${t}`);
  await shot(page, "06-dark.png", "Dark theme");
  await page.click("#theme-toggle");
  return seen.join(" → ");
});
await check("Accessibility", "Every button and control has an accessible name", async () => {
  const unnamed = await page.$$eval("button, select, input", (els) => els.filter((e) => e.offsetParent || e.closest("dialog"))
    .filter((e) => !(e.getAttribute("aria-label") || e.textContent.trim() || e.labels?.length || e.title || e.placeholder))
    .map((e) => e.outerHTML.slice(0, 60)));
  expect(!unnamed.length, unnamed.join(" | "));
});
await check("Accessibility", "Keyboard alone reaches the search button and tabs", async () => {
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press("Tab");
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    seen.add(await page.evaluate(() => document.activeElement.id || document.activeElement.dataset?.tab || document.activeElement.tagName));
    await page.keyboard.press("Tab");
  }
  expect(seen.has("search-open") && seen.has("overview"), [...seen].join(","));
});
await check("Stability", "No script errors during the desktop session", async () => {
  expect(!page.errors.length, page.errors.slice(0, 3).join(" | "));
});
await ctx.close();

// ---------- case of the day ----------
// The date is fixed, so the case is always the same one: the third, "two-am".
const CASE_DAY = "2027-01-02T09:00:00";
// One device pixel per point: CI draws the 3D without a graphics chip, where a frame at
// this phone's full sharpness takes many seconds and holds up every tap. Layout is the same.
// Even so a tap took 14 s there against 0.1 s with a graphics chip, hence the longer wait.
const CASE_PHONE = { ...devices["Pixel 7"], deviceScaleFactor: 1 };
const CASE_WAIT = 120000;
await check("Case of the day", "Every case links to its region: one right answer, sources", async () => {
  const c = await newPage();
  await c.page.goto(BASE, NAV);
  const bad = await c.page.evaluate(async () => {
    const A = window.ANATOMY, out = [];
    const data = [...new Set(A.cases.map((x) => x.region))].map((r) => A.catalog.find((e) => e.id === r).scripts[0]);
    for (const src of data) await new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.body.append(s); });
    for (const x of A.cases) {
      const r = A.regions[x.region];
      if (x.steps.length !== 3) out.push(`${x.id}: ${x.steps.length} steps`);
      for (const s of x.steps) {
        if (s.options && s.options.filter((o) => o.ok).length !== 1) out.push(`${x.id}: "${s.ask}" needs one right answer`);
      }
      if (!r.structures.some((s) => s.id === x.after.see)) out.push(`${x.id}: no structure ${x.after.see}`);
      x.after.refs.forEach((k) => k in r.references || k.length > 40 || out.push(`${x.id}: no reference ${k}`));
    }
    return out;
  });
  const n = await c.page.evaluate(() => window.ANATOMY.cases.length);
  await c.ctx.close();
  expect(!bad.length, bad.join("; "));
  return `${n} cases`;
});
await check("Case of the day", "On a phone: solved from the home screen with taps on the model, and remembered", async () => {
  const c = await newPage({ ...CASE_PHONE, browserName: undefined, defaultBrowserType: undefined });
  const p = c.page;
  p.setDefaultTimeout(CASE_WAIT);
  await p.clock.setFixedTime(new Date(CASE_DAY));
  await p.goto(BASE, NAV);
  await p.waitForSelector(".case-today");
  await shot(p, "08-case-home.png", "Phone: the case of the day on the home screen");
  await p.tap(".case-today > a");
  await ready(p);
  await p.waitForSelector("[data-case-opt]");
  expect((await p.evaluate(() => location.hash)) === "#case/two-am", "the address does not name the case");
  const answer = (i, ok) => p.evaluate(([i, ok]) => window.ANATOMY.cases.find((x) => x.id === "two-am").steps[i].options.findIndex((o) => !!o.ok === ok), [i, ok]);
  await p.tap(`[data-case-opt="${await answer(0, false)}"]`);
  await p.waitForSelector(".case-why.wrong");
  await p.tap("[data-case-next]");
  expect(await p.evaluate(() => window.ANATOMY.viewer.hideNames), "names are shown while asking");
  // A real tap on the muscle, where the model shows it.
  const at = await p.evaluate(() => {
    const v = window.ANATOMY.viewer, q = v.renderer.domElement.getBoundingClientRect();
    v.render(true);
    v.camera.updateMatrixWorld();
    for (let i = 0; i < 900; i++) {
      const x = q.left + q.width * ((i % 30) + 0.5) / 30, y = q.top + q.height * (Math.floor(i / 30) + 0.5) / 30;
      if (document.elementFromPoint(x, y) === v.renderer.domElement && v.pick(x, y) === "sternohyoid") return [x, y];
    }
  });
  expect(at, "the muscle cannot be tapped");
  await p.touchscreen.tap(...at);
  await p.waitForSelector(".case-why.correct");
  await p.tap("[data-case-next]");
  await p.tap(`[data-case-opt="${await answer(2, true)}"]`);
  await p.tap("[data-case-next]");
  await p.waitForSelector(".case-pearl");
  expect((await p.getAttribute(".case-result .stars", "aria-label")) === "2 of 3 stars", "wrong score");
  expect((await p.$$("#panel-body .case-past li")).length === 2, "the two earlier cases are not offered");
  expect(!(await p.$(".reminder")), "the website offers a reminder it cannot give");
  await shot(p, "09-case-end.png", "Phone: how the case ended");
  await p.tap("[data-case-see]");
  await p.waitForSelector("#panel-body [data-back]");
  await p.tap("#case-return");
  await p.waitForSelector(".case-pearl");
  await p.tap("[data-case-leave]");
  await p.waitForSelector(".case-today.done");
  await p.clock.setFixedTime(new Date("2027-01-03T09:00:00"));
  await p.reload(NAV);
  await p.waitForSelector(".case-today:not(.done) .case-streak");
  await c.ctx.close();
  expect(!p.errors.length, p.errors.join(" | "));
});
await check("Case of the day", "In the Android app a reminder can be set, skips a solved day, and opens its case", async () => {
  const c = await newPage({ ...CASE_PHONE, browserName: undefined, defaultBrowserType: undefined });
  const p = c.page;
  p.setDefaultTimeout(CASE_WAIT);
  await p.clock.setFixedTime(new Date(CASE_DAY));
  await p.addInitScript(() => { // stands in for the native side of @capacitor/local-notifications
    window.pending = [];
    window.allow = "denied";
    window.Capacitor = { Plugins: { App: { addListener() {}, minimizeApp() {} }, LocalNotifications: {
      addListener: (name, f) => { window.tapped = f; },
      getPending: async () => ({ notifications: window.pending }),
      cancel: async ({ notifications: n }) => { window.pending = window.pending.filter((x) => !n.some((y) => y.id === x.id)); },
      schedule: async ({ notifications: n }) => { window.pending.push(...JSON.parse(JSON.stringify(n))); },
      checkPermissions: async () => ({ display: window.allow }), requestPermissions: async () => ({ display: window.allow })
    } } };
  });
  await p.goto(BASE, NAV);
  await p.tap("#help-open");
  await p.tap(".reminder [type=checkbox]");
  await p.waitForFunction(() => /blocking/.test(document.querySelector(".reminder [role=status]").textContent));
  expect(!(await p.isChecked(".reminder [type=checkbox]")), "still ticked after the phone refused");
  await p.evaluate(() => { window.allow = "granted"; });
  await p.fill(".reminder [type=time]", "18:30");
  await p.tap(".reminder [type=checkbox]");
  await p.waitForFunction(() => window.pending.length === 14);
  const list = await p.evaluate(() => window.pending.map((n) => ({ ...n, local: new Date(n.schedule.at).toString().slice(0, 21), hook: window.ANATOMY.cases.find((x) => x.id === n.extra.case).hook })));
  expect(/Jan 02 2027 18:30/.test(list[0].local) && list[0].extra.case === "two-am", `first: ${list[0].local} ${list[0].extra.case}`);
  expect(list.every((n) => n.body === n.hook) && new Set(list.map((n) => n.extra.case)).size === 14, "the reminders do not match the cases");
  await p.evaluate(() => localStorage.setItem("cases", JSON.stringify({ solved: { "two-am": 3 }, days: [Date.UTC(2027, 0, 2) / 864e5] })));
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await p.waitForFunction(() => window.pending.length === 13);
  await p.evaluate(() => window.tapped({ notification: window.pending[0] }));
  await p.waitForFunction((id) => location.hash === `#case/${id}` && document.querySelector("[data-case-opt]"), list[1].extra.case);
  await ready(p);
  await c.ctx.close();
  expect(!p.errors.length, p.errors.join(" | "));
  return "14 days ahead";
});

// ---------- phone ----------
const phone = await newPage({ ...devices["iPhone 13"], browserName: undefined, defaultBrowserType: undefined });
await check("Phone", "Fits the screen with no sideways scrolling", async () => {
  await phone.page.goto(BASE + "#submandibular", NAV);
  await ready(phone.page);
  // Compare with the device's screen width: an overflowing page widens innerWidth itself.
  const screenW = phone.page.viewportSize().width;
  const w = [await phone.page.evaluate(() => Math.max(document.documentElement.scrollWidth, innerWidth)), screenW];
  expect(w[0] <= w[1] + 1, `page ${w[0]} px wide on a ${w[1]} px screen`);
  const offscreen = await phone.page.$$eval(".app-header button, .app-header select", (els) => els.filter((e) => e.getBoundingClientRect().right > screen.width + 1).map((e) => e.id));
  expect(!offscreen.length, `controls off-screen: ${offscreen.join(", ")}`);
  expect(!(await phone.page.isVisible("#layer-toggles")), "layer chips cover the model");
  await phone.page.tap("#layers-toggle");
  expect(await phone.page.isVisible("#layer-toggles"), "Layers button does not show the chips");
  await phone.page.tap("#layers-toggle");
  await shot(phone.page, "07-phone.png", "Phone (iPhone 13 size)");
  return `${w[1]} px`;
});
await check("Phone", "Android's back button closes what is open, then goes home, then leaves the app", async () => {
  const ctx2 = await browser.newContext({ ...devices["Pixel 7"], browserName: undefined, defaultBrowserType: undefined });
  const p = await ctx2.newPage();
  await p.addInitScript(() => { // stands in for the native side of @capacitor/app
    window.left = 0;
    window.Capacitor = { Plugins: { App: { addListener: (name, f) => { if (name === "backButton") window.back = f; }, minimizeApp: () => { window.left++; } } } };
  });
  await p.goto(BASE + "#parotid/facial_trunk", NAV);
  await ready(p);
  const at = () => p.evaluate(() => ({ dialog: !!document.querySelector("dialog[open]"), structure: !!document.querySelector("#panel-body [data-back]"),
    home: !document.querySelector("#home").hidden, left: window.left }));
  const back = () => p.evaluate(() => window.back({ canGoBack: true }));
  await p.click("#search-open");
  const seen = [await at()];
  for (let i = 0; i < 4; i++) { await back(); await p.waitForTimeout(300); seen.push(await at()); }
  await ctx2.close();
  const say = seen.map((s) => (s.left ? "left" : s.home ? "home" : s.dialog ? "search" : s.structure ? "structure" : "region")).join(" → ");
  expect(say === "search → structure → region → home → left", say);
  return say;
});
await check("Phone", "In the Android app, Save image hands the picture to the share sheet", async () => {
  const r = await phone.page.evaluate(async () => {
    const calls = [], real = window.Capacitor;
    window.Capacitor = { Plugins: { // stands in for the native side
      Filesystem: { writeFile: async (o) => { calls.push(o); return { uri: "file:///cache/" + o.path }; } },
      Share: { share: async (o) => { calls.push(o); } } } };
    const p = new window.ANATOMY.Photo(window.ANATOMY.viewer, () => {});
    await p.download("test-render.png");
    window.Capacitor = real;
    return [calls[0].path, calls[0].directory, calls[0].data.slice(0, 5), calls[1].files[0]];
  });
  expect(r.join() === "test-render.png,CACHE,iVBOR,file:///cache/test-render.png", r.join()); // iVBOR: a PNG
});
await check("Phone", "Dragging with two fingers pans the model", async () => {
  const cdp = await phone.ctx.newCDPSession(phone.page);
  const b = await phone.page.locator("#viewer canvas").first().boundingBox();
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  const at = (d) => [{ x: x - 40 + d, y, id: 1 }, { x: x + 40 + d, y, id: 2 }];
  const target = () => phone.page.evaluate(() => window.ANATOMY.viewer.target.toArray());
  const t0 = await target();
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
  for (let i = 1; i <= 6; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(i * 10) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  const t1 = await target();
  const moved = Math.hypot(...t0.map((v, i) => v - t1[i]));
  expect(moved > 0.3, `moved ${moved.toFixed(2)} cm`);
  await phone.page.tap('[data-view="reset"]');
  return `${moved.toFixed(1)} cm`;
});
await check("Phone", "Tapping a structure in the list opens it; tabs are reachable", async () => {
  await phone.page.tap('[data-tab="structures"]');
  await phone.page.tap('.structure-list [data-select="smg"]');
  await phone.page.waitForSelector("#panel-body h2");
  const h = await phone.page.textContent("#panel-body h2");
  expect(/submandibular/i.test(h), h);
  await phone.page.tap('[data-tab="refs"]');
  return h;
});
await check("Phone", "Search works on a touch screen", async () => {
  await phone.page.tap("#search-open");
  await phone.page.fill("#search-all", "lingual nerve");
  await phone.page.waitForSelector("[data-hit]");
  await phone.page.tap("[data-hit]");
  await phone.page.waitForFunction(() => /lingual/.test(location.hash), null, { timeout: 60000 });
});
await check("Phone", "A figure opens full screen and zooms so its labels can be read", async () => {
  await phone.page.tap('[data-tab="figures"]');
  await phone.page.tap(".fig-open");
  await phone.page.waitForSelector("#fig-dialog[open] #fig-stage svg");
  const w0 = await phone.page.$eval("#fig-stage svg", (e) => e.getBoundingClientRect().width);
  await phone.page.tap('#fig-dialog [data-zoom="1"]');
  await phone.page.tap('#fig-dialog [data-zoom="1"]');
  const w1 = await phone.page.$eval("#fig-stage svg", (e) => e.getBoundingClientRect().width);
  expect(w1 > w0 * 2, `zoom in: ${Math.round(w0)} → ${Math.round(w1)} px`);
  // The page behind must not scroll sideways while zoomed.
  const pageW = await phone.page.evaluate(() => document.documentElement.scrollWidth);
  expect(pageW <= phone.page.viewportSize().width + 1, `page ${pageW} px wide`);
  await shot(phone.page, "08-phone-figure.png", "Phone: a figure enlarged and zoomed");
  await phone.page.tap("#fig-dialog .dialog-close");
  expect(!(await phone.page.isVisible("#fig-dialog")), "figure did not close");
  return `${Math.round(w0)} → ${Math.round(w1)} px`;
});
await check("Phone", "No script errors on the phone", async () => {
  expect(!phone.page.errors.length, phone.page.errors.slice(0, 3).join(" | "));
});
await phone.ctx.close();

// ---------- offline (installed web app) ----------
if (!QUICK) {
  const off = await newPage();
  await check("Offline", "The guide downloads every region for offline use", async () => {
    await off.page.goto(BASE + "#submandibular", NAV);
    await ready(off.page);
    await off.page.waitForFunction(() => navigator.serviceWorker?.controller || navigator.serviceWorker?.ready, null, { timeout: 20000 });
    await off.page.reload(NAV);
    await ready(off.page);
    await off.page.click("#help-open");
    await off.page.waitForSelector("#offline-btn:not([hidden])", { timeout: 20000 });
    const t0 = Date.now();
    await off.page.click("#offline-btn");
    await off.page.waitForFunction(() => /Everything is downloaded/.test(document.querySelector("#install-status").textContent), null, { timeout: 180000 });
    await off.page.keyboard.press("Escape");
    return `${((Date.now() - t0) / 1000).toFixed(1)} s locally`;
  });
  await check("Offline", "The privacy page opens, and does not replace the app in the offline store", async () => {
    await off.page.goto(BASE + "privacy.html", NAV);
    expect(/Privacy/.test(await off.page.title()), `opened "${await off.page.title()}"`);
    await off.page.waitForTimeout(1000); // the refreshed copy is stored in the background
    await off.page.goto(BASE + "#submandibular", NAV);
    expect(!/Privacy/.test(await off.page.title()), "the app opens on the privacy page");
    await ready(off.page);
  });
  await check("Offline", "With no network the app still opens every region", async () => {
    await off.ctx.setOffline(true);
    await off.page.reload(NAV);
    await ready(off.page);
    for (const r of ["skull_base", "orbit", "deep_neck"]) {
      await off.page.selectOption("#region-select", r);
      await off.page.waitForFunction((id) => location.hash.startsWith("#" + id) && document.querySelector("#viewer-loading").hidden, r, { timeout: 60000 });
    }
    await off.page.click('[data-tab="sections"]');
    await off.page.click('[data-mode="ct"]');
    await off.page.waitForFunction(() => !document.querySelector(".section-view canvas.real").hidden, null, { timeout: 30000 });
    return "skull base, orbit, deep neck and real CT, offline";
  });
  await off.ctx.close();
}

await browser.close();
server.close();

// ---------- report ----------
const passed = results.filter((r) => r.ok).length;
writeFileSync(join(OUT, "results.json"), JSON.stringify({ date: new Date().toISOString(), passed, total: results.length, results, shots }, null, 2));
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
writeFileSync(join(OUT, "report.html"), `<!doctype html><meta charset="utf-8"><title>Usability report</title>
<style>body{font:15px system-ui;margin:24px;max-width:1100px}td,th{padding:6px 10px;border-bottom:1px solid #ddd;text-align:left;vertical-align:top}
.ok{color:#2e7d4f}.bad{color:#b3261e}img{max-width:100%;border:1px solid #ccc;border-radius:8px}figure{margin:18px 0}</style>
<h1>Usability report</h1><p>${passed} of ${results.length} checks passed · ${new Date().toUTCString()}</p>
<table><tr><th></th><th>Area</th><th>Check</th><th>Result</th><th>Time</th></tr>
${results.map((r) => `<tr><td class="${r.ok ? "ok" : "bad"}">${r.ok ? "✓" : "✗"}</td><td>${esc(r.area)}</td><td>${esc(r.name)}</td><td>${esc(r.detail)}</td><td>${(r.ms / 1000).toFixed(1)} s</td></tr>`).join("")}
</table>${shots.map((s) => `<figure><img src="${s.file}" alt=""><figcaption>${esc(s.caption)}</figcaption></figure>`).join("")}`);
console.log(`\n${passed}/${results.length} checks passed. Report: tests/report/report.html`);
process.exit(passed === results.length ? 0 : 1);
