// Makes the Google Play pictures in packaging/play-store/: phone (1080 x 1920) and tablet
// (1440 x 2560) screenshots of the running app under a short headline, and the feature graphic.
//   node tools/store_shots.mjs [phone|tablet|feature] [numbers...]
// Needs Playwright; BROWSER_CHANNEL=chrome uses the installed Chrome (and its graphics card).
import fs from "node:fs"; import { createRequire } from "node:module"; import { pathToFileURL } from "node:url";
const { chromium } = createRequire(process.cwd() + "/x.js")("playwright");
const OUT = "packaging/play-store/", [KIND = "phone", ...ONLY] = process.argv.slice(2), tablet = KIND === "tablet";
const [W, H] = tablet ? [1440, 2560] : [1080, 1920], VW = tablet ? 820 : 390, HEAD = tablet ? 380 : 300, PAD = tablet ? 90 : 60;
const scale = (W - 2 * PAD) / VW, VH = Math.floor((H - HEAD) / scale) + 1;
const click = (p, s) => p.click(s, { timeout: 15000 }), wait = (p, ms) => p.waitForTimeout(ms);
const life = async (p) => { await click(p, "#look-btn"); await p.waitForFunction(() => ANATOMY.viewer.studio && !ANATOMY.viewer.preparing && document.querySelector("#viewer-loading").hidden, null, { timeout: 40000 }); await wait(p, 500); };
const view = (p, theta, phi, zoom = 1) => p.evaluate(([a, b, z]) => { const v = ANATOMY.viewer; v.stopFly && v.stopFly(); if (a !== null) v.spherical.theta = a; if (b !== null) v.spherical.phi = b; v.spherical.radius *= z; v.refresh(); }, [theta, phi, zoom]);
const top = (p) => p.evaluate(() => window.scrollTo(0, 0));
const SHOTS = [
  ["parotid", "Head and neck anatomy in 3D", "15 regions, lifelike or textbook colours", async (p) => { await life(p); }],
  ["films", "Watch the operation, step by step", "7 narrated surgery films", null],
  ["ear", "Inside the temporal bone", "Ossicles, inner ear and facial nerve", async (p) => { await life(p); }, "temporal_bone"],
  ["surgery", "Know what is at risk", "16 operations on the model", async (p) => { await life(p); await click(p, '[data-tab="surgery"]'); for (let i = 0; i < 5; i++) await click(p, '[data-step="1"]'); await top(p); await wait(p, 1500); }, "thyroid"],
  ["scope", "See it as the surgeon does", "Laryngoscope, endoscope and otoscope views", async (p) => { await life(p); await click(p, '[data-view="special"]'); await top(p); }, "larynx"],
  ["trace", "Trace nerves and vessels", "Follow the facial nerve to every branch", async (p) => { await click(p, '[data-tab="structures"]'); await click(p, '.trace-quick [data-select="facial_trunk"]'); await p.getByText("Trace the course").first().click(); await top(p); await wait(p, 4500); }, "parotid"],
  ["mri", "Compare with real CT and MRI", "Labelled slices matched to the model", async (p) => { await click(p, '[data-tab="sections"]'); await click(p, '[data-mode="mri"]'); await click(p, '[data-plane="coronal"]'); await p.evaluate(() => { const s = document.querySelector('#panel-body input[type="range"]') || document.querySelector('#sections-ui input[type="range"]'); s.value = +s.min + 0.56 * (s.max - s.min); s.dispatchEvent(new Event("input", { bubbles: true })); }); await wait(p, 1500); await p.evaluate(() => document.querySelector('[data-mode="mri"]').scrollIntoView({ block: "start" })); }, "thyroid"],
  ["quiz", "Test yourself on the model", "Find it, name it, and exam questions", async (p) => { await life(p); await click(p, '[data-tab="quiz"]'); await click(p, '[data-qmode="find"]'); }, "submandibular"],
];
const b64 = (f, t = "image/jpeg") => `data:${t};base64,` + fs.readFileSync(f).toString("base64");
const b = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined, args: ["--ignore-gpu-blocklist"] });
const css = `*{margin:0;box-sizing:border-box}body{font-family:"Segoe UI",Inter,system-ui,sans-serif;color:#fff;background:radial-gradient(ellipse at 50% 0,#1f6275,#0c2f3b 75%);overflow:hidden}`;
async function paint(html, w, h, out) { const p = await b.newPage({ viewport: { width: w, height: h } }); await p.setContent(`<style>${css}</style>${html}`); await p.waitForTimeout(300); await p.screenshot({ path: out }); await p.close(); console.log(out); }
if (KIND === "feature") {
  await paint(`<style>.i{position:absolute;right:0;top:0;width:660px;height:500px;object-fit:cover;-webkit-mask:linear-gradient(90deg,transparent,#000 38%)}.t{position:absolute;left:56px;top:96px}</style>
    <img class="i" src="${b64("films/superficial-parotidectomy/poster.jpg")}"><div class="t"><img src="${b64("icons/icon-512.png", "image/png")}" style="width:76px;border-radius:18px"><h1 style="font-size:54px;line-height:1.1;margin:22px 0 16px;text-shadow:0 2px 14px #0c2f3b">Head &amp; Neck<br>Surgical Anatomy</h1><p style="font-size:25px;line-height:1.5;color:#cfe6ec;text-shadow:0 1px 8px #0c2f3b">3D models · surgery films · CT &amp; MRI</p></div>`, 1024, 500, OUT + "feature-graphic.png");
} else for (const [i, [name, title, sub, act, region = name]] of SHOTS.entries()) {
  if (ONLY.length && !ONLY.includes(String(i + 1))) continue;
  const head = `<div style="height:${HEAD}px;padding:0 40px;display:flex;flex-direction:column;justify-content:center;text-align:center"><h1 style="font-size:${tablet ? 78 : 59}px;line-height:1.12;letter-spacing:-.5px">${title}</h1><p style="font-size:${tablet ? 44 : 35}px;margin-top:16px;color:#cfe6ec">${sub}</p></div>`;
  let body;
  if (act) {
    const c = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: scale, isMobile: true, hasTouch: true }), p = await c.newPage();
    await p.addInitScript(() => { localStorage.setItem("guideSeen", "1"); localStorage.setItem("tipSeen", "1"); });
    await p.goto(pathToFileURL(process.cwd() + "/index.html").href + "#" + region);
    await p.waitForFunction(() => window.ANATOMY?.viewer?.structures?.size > 0 && document.querySelector("#viewer-loading").hidden && !ANATOMY.viewer.preparing, null, { timeout: 60000 });
    await act(p, view); await p.evaluate(() => { document.querySelector("#first-tip")?.setAttribute("hidden", ""); }); await wait(p, 1500);
    body = `<img style="display:block;margin:0 auto;width:${W - 2 * PAD}px;border-radius:44px 44px 0 0;box-shadow:0 0 0 6px rgba(255,255,255,.18),0 20px 70px rgba(0,0,0,.5)" src="data:image/png;base64,${(await p.screenshot()).toString("base64")}">`; await c.close();
  } else body = [["neck-dissection", "Neck dissection"], ["superficial-parotidectomy", "Parotidectomy"], ["total-laryngectomy", "Total laryngectomy"]].map(([f, n]) => `<div style="position:relative;width:${W - 2 * PAD}px;height:${Math.floor((H - HEAD) / 3) - 26}px;margin:0 auto 26px;border-radius:32px;overflow:hidden;box-shadow:0 12px 40px rgba(0,0,0,.45)"><img style="width:100%;height:100%;object-fit:cover" src="${b64(`films/${f}/poster.jpg`)}"><b style="position:absolute;left:30px;bottom:24px;font-size:${tablet ? 46 : 38}px;padding:8px 24px 11px;border-radius:40px;background:rgba(8,14,18,.78)">▶ ${n}</b></div>`).join("");
  await paint(head + body, W, H, `${OUT}screenshots/${KIND}-${i + 1}-${name}.png`);
}
await b.close();
