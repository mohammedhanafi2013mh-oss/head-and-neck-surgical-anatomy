// UI wiring: tabs, structure cards, surgical walkthrough, figures, quiz, references.

(function () {
  const { regions, models, figures, catalog, Viewer, Sections } = window.ANATOMY;

  const LAYER_COLORS = {
    superficial: "#d98b7a",
    tissue: "#dcc07a",
    bone: "#d9cca9",
    muscle: "#b5524a",
    gland: "#e2a86b",
    artery: "#d62f2f",
    vein: "#3c5fb8",
    nerve: "#e6c21f",
    lymph: "#6fb36a",
    context: "#b9a48f",
    foramina: "#e8c14a",
    spaces: "#5fb3ff",
    fascia: "#b8b0d6",
    brain: "#c9a0b8",
    membrane: "#a79fcf",
    deep: "#7e9bb8",
    joint: "#9fb7c9",
    globe: "#d8d2c4",
    sinus: "#7fc4f0",
    duct: "#2fb7a0",
    cartilage: "#c9d6e0",
    mucosa: "#e0a4a0",
    pharynx: "#c96f7a",
    external: "#e0a48e",
    middle: "#c08a5a",
    inner: "#8fb7d8",
    pathology: "#86aee6",
    route: "#ff6a2a"
  };

  const $ = (sel, el = document) => el.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  const state = {
    region: null,
    tab: "overview",
    selected: null,
    proc: 0, // which operation, when a region has several (region.procedures)
    step: 0,
    showRisk: true, // tint the operation's structures at risk on the model
    riskOpen: true, // the list of structures at risk is expanded
    relFocus: new Set(), // related structures shown with the open structure
    relFor: null,
    quiz: {},
    quizOrder: null, // the options of each question, shuffled (their positions in the data)
    quizMode: "questions", // "questions" | "find" (tap it on the model) | "name" (name the highlighted one)
    q3: null,
    dissect: null, // guided dissection in the Structures tab: { stage, ask: { id, answered, picked } }
    search: "",
    case: null // the case being played (js/cases.js): { id, i, over, steps: [{ order, picked, missed, right, answered }] }
  };

  try { state.showRisk = localStorage.getItem("showRisk") !== "0"; } catch (e) {}

  const viewer = new Viewer($("#viewer"), {
    onSelect: (id) => {
      // In the model quizzes a tap is an answer (Find it), or is ignored so the
      // highlighted structure stays (Name it).
      if (state.tab === "quiz" && state.quizMode !== "questions" && state.q3) {
        if (state.quizMode === "find" && !state.q3.answered && id) answerQuiz3d(id);
        else viewer.select(state.selected, false);
        return;
      }
      if (state.tab === "case") {
        if (caseAsks()) answerCaseTap(id);
        if (state.selected !== id) viewer.select(state.selected, false);
        return;
      }
      // Guided dissection: a tap answers the "find it" check at this layer.
      const ask = state.tab === "structures" && !state.selected && state.dissect && state.dissect.ask;
      if (ask && !ask.answered && id) {
        ask.answered = true;
        ask.picked = id;
        viewer.frameStructure(ask.id);
        render();
        return;
      }
      state.selected = id;
      if (id && state.tab !== "surgery" && state.tab !== "sections") {
        state.tab = "structures";
      }
      render();
    }
  });
  viewer.onLayerForced = () => renderLayerToggles();
  window.ANATOMY.viewer = viewer;

  // Cross-sections live in one persistent element, moved in and out of the
  // CT / MRI tab so its WebGL canvas survives re-renders.
  const sectionsUi = $("#sections-ui");
  const sections = new Sections(viewer, sectionsUi, {
    loadScript: (src) => (loaded.has(src) ? Promise.resolve() : loadScript(src).then(() => loaded.add(src))),
    onPick: (id) => {
      state.selected = id;
      viewer.select(id, false);
      showSectionSelection();
    }
  });
  // "Show hidden" appears once a structure has been hidden by double-clicking it.
  const showHiddenBtn = $("#show-hidden");
  viewer.onHiddenChange = (n) => {
    showHiddenBtn.hidden = n === 0;
    showHiddenBtn.textContent = `Show hidden (${n})`;
  };
  showHiddenBtn.addEventListener("click", () => viewer.showHidden());
  viewer.onRefresh = () => {
    syncLandmarks();
    if (sections.active) sections.update();
  };
  window.ANATOMY.sections = sections;

  function showSectionSelection() {
    const el = $("#section-selected");
    const s = state.selected && state.region.structures.find((x) => x.id === state.selected);
    el.innerHTML = s ? `Selected: <strong>${esc(s.name)}</strong> · <button type="button" data-notes>View notes</button>` : "";
    const btn = $("[data-notes]", el);
    if (btn) btn.addEventListener("click", () => {
      state.tab = "structures";
      sections.setActive(false);
      render();
    });
  }

  // ---------- region ----------
  const select = $("#region-select");
  const homeOpt = document.createElement("option");
  homeOpt.value = "";
  homeOpt.textContent = "Home · all regions";
  select.appendChild(homeOpt);
  for (const r of catalog) {
    const opt = document.createElement("option");
    opt.value = r.id;
    opt.textContent = r.title;
    select.appendChild(opt);
  }
  const soon = document.createElement("option");
  soon.disabled = true;
  soon.textContent = "More regions coming…";
  select.appendChild(soon);
  select.addEventListener("change", () => (select.value ? loadRegion(select.value) : showHome()));

  // Each region's content, meshes and model load on first use, as plain
  // script tags so the app still works from file://.
  const loaded = new Set();
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = src;
      el.onload = resolve;
      el.onerror = () => reject(new Error(`Couldn't load ${src}`));
      document.body.appendChild(el);
    });
  }

  // Bumped on every request, so a slow load that finishes after a later one is dropped.
  let loadSeq = 0;
  async function loadRegion(id, structureId, caseId) {
    hideHome(); // the viewer needs its size before the model loads
    stopPhoto();
    const seq = ++loadSeq;
    const entry = catalog.find((r) => r.id === id) || catalog[0];
    select.value = entry.id;
    const loading = $("#viewer-loading");
    loading.textContent = `Loading ${entry.title}…`;
    loading.hidden = false;
    try {
      for (const src of viewer.lifelike && typeof entry.lifelike === "string" ? [...entry.scripts, entry.lifelike] : entry.scripts) {
        if (!loaded.has(src)) {
          await loadScript(src);
          loaded.add(src);
          if (seq !== loadSeq) return;
        }
      }
    } catch (err) {
      if (seq !== loadSeq) return;
      loading.textContent = `${err.message}. Check that the data folder sits next to index.html.`;
      return;
    }
    state.region = regions[entry.id];
    state.regionId = entry.id;
    try { localStorage.setItem("lastRegion", entry.id); } catch (e) {}
    state.model = models[entry.id];
    landmarksShown = null;
    state.selected = null;
    state.proc = 0;
    state.step = 0;
    shownIncisions = ""; // viewer.load() clears the drawn incisions
    state.quiz = {};
    state.quizOrder = null;
    state.q3 = null;
    state.dissect = null;
    state.relFocus = new Set();
    state.search = "";
    if (["surgery", "case"].includes(state.tab)) state.tab = "overview";
    state.case = null;
    if (caseId) {
      state.case = newCase(caseId);
      state.tab = "case";
    }
    $("#region-subtitle").textContent = `${state.region.title} · ${state.region.subtitle}`;
    if (structureId && state.region.structures.some((s) => s.id === structureId)) {
      state.selected = structureId;
      state.tab = "structures";
    }
    viewer.load(state.region, state.model);
    lookBtn.hidden = !viewer.renderer.capabilities.isWebGL2;
    sections.rebuild(state.model, entry.id);
    sections.setActive(state.tab === "sections");
    renderLayerToggles();
    renderViewButtons();
    if (caseId) setCaseStage();
    render();
    if (!caseId) showFirstTip();
  }

  // The address bar points to the region and, in Structures, the open structure
  // (#parotid/facial_trunk), so a link opens the same view. A case has its own (#case/lost-octave).
  function syncHash() {
    const h = state.tab === "case" ? "#case/" + state.case.id : "#" + state.regionId + (state.tab === "structures" && state.selected ? "/" + state.selected : "");
    if (location.hash !== h) history.replaceState(null, "", h);
  }
  const parseHash = () => location.hash.slice(1).split("/");
  window.addEventListener("hashchange", () => {
    const [rid, sid] = parseHash();
    if (!rid) return showHome();
    if (rid === "case") return openCase(sid);
    if (rid !== state.regionId) return loadRegion(rid, sid);
    if (state.tab === "case") {
      state.tab = "overview";
      if (home.hidden) render();
    }
    if (!home.hidden) { // back to the region that is still loaded
      leaveHome();
      render();
    }
    if (sid && state.region.structures.some((s) => s.id === sid)) openStructure(sid);
  });
  // From the home screen to the region that is still loaded.
  function leaveHome() {
    hideHome();
    select.value = state.regionId;
    $("#region-subtitle").textContent = `${state.region.title} · ${state.region.subtitle}`;
  }
  function openStructure(id) {
    if (!home.hidden) leaveHome();
    if (state.tab === "surgery") exitWalkthrough();
    state.selected = id;
    state.tab = "structures";
    state.search = "";
    sections.setActive(false);
    render();
  }

  // ---------- courses and foramina ----------

  // Mesh header data for the current region: traced courses and named points.
  const header = () => window.ANATOMY.meshes[state.regionId].header;

  // A structure's course: its path and the waypoints its notes describe.
  function courseFor(s) {
    const c = s && s.course && (header().courses || {})[s.id];
    if (!c) return null;
    const steps = s.course.filter((x) => c.points[x.key]).map((x) => ({ ...x, p: c.points[x.key] }));
    return { path: c.path, steps };
  }

  const pinFor = (s) => s && s.pin && (header().points || {})[s.pin];
  const short = (name) => name.replace(/ \(.*\)$/, "");

  // Pins for every foramen while the "Foramina" layer is on.
  let landmarksShown = null;
  function syncLandmarks() {
    if (!state.region) return;
    const on = !!viewer.layerVisible.foramina;
    if (on === landmarksShown) return;
    landmarksShown = on;
    viewer.setLandmarks(on ? state.region.structures.filter((s) => pinFor(s) && s.landmark !== false).map((s) => ({ p: pinFor(s), label: short(s.name) })) : []);
  }

  // Show the selected structure's course (or its pin) on the model.
  let shownCourse = null;
  function syncCourse() {
    const s = state.tab === "structures" && state.selected && state.region.structures.find((x) => x.id === state.selected);
    const course = courseFor(s);
    if (course) {
      const fresh = shownCourse !== s.id;
      viewer.showCourse(course.path, course.steps.map((x) => ({ p: x.p, label: x.label })));
      if (fresh) viewer.frameCourse();
    }
    else if (pinFor(s)) {
      viewer.showCourse(null, [{ p: pinFor(s), label: short(s.name) }]);
      if (shownCourse !== s.id) viewer.flyTo(pinFor(s), 10);
    } else viewer.clearCourse();
    shownCourse = course || pinFor(s) ? s.id : null;
  }

  // ---------- viewer controls ----------

  // A region can rename a view button (e.g. "From above" for the larynx).
  function renderViewButtons() {
    const names = { lateral: "Lateral", inferior: "Inferior", anterior: "Anterior" };
    document.querySelectorAll("[data-view]").forEach((b) => {
      const v = b.dataset.view;
      if (names[v]) b.textContent = (state.model.viewLabels || {})[v] || names[v];
    });
    // An optional surgeon's-eye view (otoscope, endoscope, laryngoscope), lit from the eye.
    const special = document.querySelector('[data-view="special"]');
    special.hidden = !state.model.views.special;
    special.textContent = (state.model.viewLabels || {}).special || "";
  }
  // Phones: show or hide the layer chips.
  $("#layers-toggle").addEventListener("click", (e) => {
    const bar = e.currentTarget.parentElement;
    const open = bar.classList.toggle("open");
    e.currentTarget.setAttribute("aria-expanded", String(open));
    e.currentTarget.textContent = open ? "Layers ▴" : "Layers ▾";
  });

  const defaultLayers = () => [...state.region.layers, ...viewer.extraLayers].filter((l) => l.defaultOn).map((l) => l.id);
  function renderLayerToggles() {
    const box = $("#layer-toggles");
    box.innerHTML = "";
    for (const l of [...state.region.layers, ...viewer.extraLayers]) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.setAttribute("aria-pressed", String(!!viewer.layerVisible[l.id]));
      b.innerHTML = `<span class="dot" style="background:${LAYER_COLORS[l.id]}"></span>${esc(l.label)}`;
      b.addEventListener("click", () => {
        viewer.setLayer(l.id, !viewer.layerVisible[l.id]);
        renderLayerToggles();
      });
      box.appendChild(b);
    }
  }

  document.querySelectorAll("[data-view]").forEach((b) =>
    b.addEventListener("click", () => {
      const v = b.dataset.view;
      if (!state.model) return;
      viewer.leaveScope();
      if (v === "reset") viewer.resetView();
      else if (v === "special") viewer.enterScope(state.model.views.special);
      else viewer.setView(...state.model.views[v]); // [theta, phi, radius?, target?]
      renderLayerToggles();
    })
  );
  // Render: a path-traced, physically based image of the current view (photo.js).
  let photo = null;
  const photoBar = $("#photo-bar"), photoStatus = $("#photo-status");
  function stopPhoto() {
    if (!photo) return;
    photo.stop();
    photo = null;
    photoBar.hidden = true;
    $("#photo-btn").setAttribute("aria-pressed", "false");
  }
  $("#photo-btn").addEventListener("click", async () => {
    if (photo) return stopPhoto();
    photoStatus.textContent = "Preparing the render…";
    photoBar.hidden = false;
    $("#photo-btn").setAttribute("aria-pressed", "true");
    const p = new window.ANATOMY.Photo(viewer, (n, finished) => {
      photoStatus.textContent = finished ? `Finished · ${n} samples` : n < 0 ? "Preparing the render… the first one can take a minute" : n < 2 ? "Rendering…" : `${n} samples · sharpens as it runs`;
    });
    p.onError = () => { photoStatus.textContent = "The image couldn't be saved."; };
    photo = p;
    try {
      await p.start();
    } catch (e) {
      console.warn(e);
      if (photo === p) stopPhoto();
      photoBar.hidden = false;
      photoStatus.textContent = "Rendering isn't supported on this device.";
      setTimeout(() => { if (!photo) photoBar.hidden = true; }, 4000);
    }
  });
  $("#photo-close").addEventListener("click", stopPhoto);
  $("#photo-save").addEventListener("click", () => {
    if (photo) photo.saveAs = `${state.region.id}-render.png`;
  });

  // Textbook colours or lifelike tissue. A region's entry in the catalog can name a file of extra meshes for it. Remembered per browser.
  const lookBtn = $("#look-btn");
  const syncLook = () => lookBtn.setAttribute("aria-pressed", String(viewer.lifelike));
  try {
    // If the lifelike look never finished opening last time (too much for this device), go back to textbook.
    if (localStorage.getItem("look-opening")) localStorage.setItem("look", "textbook");
    localStorage.removeItem("look-opening");
    viewer.lifelike = localStorage.getItem("look") === "lifelike" && viewer.renderer.capabilities.isWebGL2;
  } catch (e) {}
  syncLook();
  // Leaving or reloading early on isn't a failure; a crash, or giving up after a long wait, is.
  let openingSince = 0;
  window.addEventListener("pagehide", () => {
    if (openingSince && performance.now() - openingSince < 20000) try { localStorage.removeItem("look-opening"); } catch (e) {}
  });
  viewer.onPreparing = (busy) => {
    openingSince = busy ? openingSince || performance.now() : 0;
    const loading = $("#viewer-loading");
    loading.textContent = "Preparing the 3D view…";
    loading.hidden = !busy;
    try {
      if (busy && viewer.studio) localStorage.setItem("look-opening", "1");
      else localStorage.removeItem("look-opening");
    } catch (e) {}
  };
  lookBtn.addEventListener("click", async () => {
    const id = state.regionId, src = catalog.find((r) => r.id === id).lifelike;
    if (typeof src === "string" && !loaded.has(src)) {
      lookBtn.disabled = true;
      try {
        await loadScript(src);
        loaded.add(src);
      } catch (e) {
        lookBtn.title = "Couldn't load. Check your connection and try again.";
        return;
      } finally {
        lookBtn.disabled = false;
      }
      if (state.regionId !== id) return; // another region was opened meanwhile
    }
    stopPhoto();
    viewer.lifelike = !viewer.lifelike;
    try { localStorage.setItem("look", viewer.lifelike ? "lifelike" : "textbook"); } catch (e) {}
    syncLook();
    // Build the model again in the other look, and leave everything else as it was.
    const eye = { ...viewer.spherical }, target = viewer.target.clone();
    const layers = { ...viewer.layerVisible }, hidden = [...viewer.hidden];
    viewer.load(state.region, state.model);
    for (const k in layers) if (k in viewer.layerVisible) viewer.layerVisible[k] = layers[k];
    hidden.forEach((h) => viewer.hidden.add(h));
    viewer.onHiddenChange(hidden.length);
    landmarksShown = null;
    shownIncisions = "";
    sections.rebuild(state.model, id);
    sections.setActive(state.tab === "sections");
    renderLayerToggles();
    render();
    viewer.stopFly();
    Object.assign(viewer.spherical, eye);
    viewer.target.copy(target);
    viewer.refresh();
  });

  // Labels on the 3D model: off, some (pins and the selected structure) or all. Remembered per browser.
  const labelsMode = $("#labels-mode");
  try {
    const saved = localStorage.getItem("labelMode");
    if (["off", "some", "all"].includes(saved)) labelsMode.value = saved;
  } catch (e) {}
  const applyLabelMode = () => {
    viewer.labelMode = labelsMode.value;
    viewer.dirty = true;
    viewer.refresh();
  };
  labelsMode.addEventListener("change", () => {
    try { localStorage.setItem("labelMode", labelsMode.value); } catch (e) {}
    applyLabelMode();
  });
  applyLabelMode();

  // ---------- tabs ----------
  document.querySelectorAll("[data-tab]").forEach((b) =>
    b.addEventListener("click", () => {
      const leavingSurgery = state.tab === "surgery" && b.dataset.tab !== "surgery";
      if (state.dissect && b.dataset.tab !== "structures") exitDissection();
      state.tab = b.dataset.tab;
      if (b.dataset.tab === "structures") state.selected = state.selected || null;
      if (leavingSurgery) exitWalkthrough();
      sections.setActive(state.tab === "sections");
      render();
    })
  );

  function render() {
    if (!state.region) return;
    if (state.tab === "structures" && state.selected) rememberViewed(state.regionId, state.selected);
    if (state.relFor !== state.selected) {
      state.relFocus = new Set(); // related structures belong to the structure they were opened from
      state.relFor = state.selected;
    }
    document.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === state.tab)));
    const body = $("#panel-body");
    const r = state.region;
    document.body.classList.toggle("in-case", state.tab === "case");
    $("#case-return").hidden = !state.case || state.tab === "case";
    const views = { overview, structures, surgery, sections: sectionsTab, figures: figuresTab, quiz, refs, case: caseView };
    if (body.contains(sectionsUi)) {
      sectionsUi.hidden = true;
      document.body.appendChild(sectionsUi);
    }
    body.innerHTML = views[state.tab](r);
    if (state.tab === "sections") {
      $("#section-slot").appendChild(sectionsUi);
      sectionsUi.hidden = false;
      showSectionSelection();
      sections.resize();
    }
    wire(body);
    const dissectAsk = state.tab === "structures" && !state.selected && state.dissect && state.dissect.ask;
    viewer.hideNames = (state.tab === "quiz" && state.quizMode !== "questions") || (state.tab === "case" && !caseStep().answered) || !!(dissectAsk && !dissectAsk.answered);
    if (state.tab === "surgery") applyStep();
    else if (state.tab === "structures" && state.dissect && !state.selected) applyDissection();
    else {
      const rel = state.tab === "structures" && state.selected ? [...state.relFocus] : [];
      if (rel.length || viewer.focusIds.size) viewer.setFocus(rel);
      viewer.select(state.selected, false);
    }
    syncCourse();
    syncHash();
  }

  // ---------- views ----------
  function overview(r) {
    const o = r.overview;
    return `
      <h2>${esc(r.title)}</h2>
      <p class="aka">${esc(r.subtitle)}</p>
      <p>${esc(o.intro)}</p>
      <h3>Boundaries</h3>
      <dl class="def-list">${o.boundaries.map((b) => `<dt>${esc(b.label)}</dt><dd>${esc(b.text)}</dd>`).join("")}</dl>
      <h3>Contents</h3>
      <ul>${o.contents.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
      <div class="callout pearl"><div class="callout-title">Key surgical points</div>
        <ul>${o.keyPoints.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></div>
      ${refChips(o.refs)}
      ${provenance(`${r.title} › Overview`, r.id, r)}`;
  }

  function structures(r) {
    if (state.selected) return structureCard(r.structures.find((s) => s.id === state.selected));
    if (state.dissect) return dissection(r);
    const q = state.search.toLowerCase();
    const groups = r.layers
      .map((l) => ({
        l,
        items: r.structures.filter((s) => s.layer === l.id && (!q || (s.name + " " + (s.aka || "")).toLowerCase().includes(q)))
      }))
      .filter((g) => g.items.length);
    // Nerves and vessels with a traced course, for one-tap tracing.
    const traced = q ? [] : r.structures.filter((s) => courseFor(s));
    return `
      <input class="search" type="search" placeholder="Search structures…" value="${esc(state.search)}" data-search>
      ${(() => {
        const mine = q ? [] : store.get("bookmarks").filter((b) => b.region === r.id).map((b) => r.structures.find((s) => s.id === b.id)).filter(Boolean);
        return mine.length ? `<div class="structure-group"><h3>★ Your bookmarks</h3><div class="focus-list">${mine
          .map((s) => `<button data-select="${s.id}">${esc(short(s.name))}</button>`).join("")}</div></div>` : "";
      })()}
      ${!q && r.dissection ? `<div class="structure-group dissect-start"><button type="button" data-dissect-start>▶ Dissect layer by layer</button>
        <span class="muted small">Peel the region from superficial to deep, with a quick check at each layer.</span></div>` : ""}
      ${traced.length ? `<div class="structure-group trace-quick"><h3>Trace a course</h3>
        <p class="muted small">Nerves and vessels of surgical importance: tap one to follow its path and branches on the model.</p>
        <div class="focus-list">${traced
          .map((s) => `<button data-select="${s.id}" data-autotrace><span class="dot" style="background:${LAYER_COLORS[s.layer]}"></span>${esc(short(s.name))}</button>`)
          .join("")}</div></div>` : ""}
      ${groups
        .map(
          (g) => `<div class="structure-group"><h3>${esc(g.l.label)}</h3><ul class="structure-list">
            ${g.items
              .map((s) => `<li><button data-select="${s.id}"><span class="dot" style="background:${LAYER_COLORS[s.layer]}"></span>${esc(s.name)}</button></li>`)
              .join("")}
          </ul></div>`
        )
        .join("") || `<p class="muted">No matches.</p>`}`;
  }

  // ---------- bookmarks and recently viewed (kept on this device) ----------
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const isBookmarked = (region, id) => store.get("bookmarks").some((b) => b.region === region && b.id === id);
  function toggleBookmark(region, id) {
    const list = store.get("bookmarks");
    const i = list.findIndex((b) => b.region === region && b.id === id);
    if (i >= 0) list.splice(i, 1);
    else list.unshift({ region, id });
    store.set("bookmarks", list);
  }
  function rememberViewed(region, id) {
    const list = store.get("recent").filter((b) => !(b.region === region && b.id === id));
    list.unshift({ region, id });
    store.set("recent", list.slice(0, 12));
  }

  // ---------- content provenance ----------
  // Every structure, overview and operation ends with its review status and a
  // link that opens a pre-filled GitHub issue naming exactly where the error is.
  const REPO = "https://github.com/mohammedhanafi2013mh-oss/head-and-neck-surgical-anatomy";
  const SITE = "https://mohammedhanafi2013mh-oss.github.io/head-and-neck-surgical-anatomy/";
  function reportUrl(where, hash) {
    const body = [
      `**Where:** ${where}`,
      `**Link:** ${SITE}${hash ? "#" + hash : ""}`,
      "",
      "**What is wrong:**",
      "",
      "",
      "**Suggested correction, with a source (textbook, paper or guideline):**",
      ""
    ].join("\n");
    return `${REPO}/issues/new?title=${encodeURIComponent("Content: " + where)}&body=${encodeURIComponent(body)}`;
  }
  // region.review / structure.review / procedure.review: { by, date } once a specialist has checked it.
  function reviewNote(...items) {
    const rev = items.find((x) => x && x.review)?.review;
    return rev
      ? `Reviewed by ${esc(rev.by)}${rev.date ? `, ${esc(rev.date)}` : ""}`
      : "Not yet reviewed by a specialist: check against the references before teaching from it";
  }
  function provenance(where, hash, ...items) {
    return `<div class="content-meta"><span>${reviewNote(...items)}</span>
      <a class="report-link" href="${esc(reportUrl(where, hash))}" target="_blank" rel="noopener">⚑ Report an error</a></div>`;
  }

  // ---------- links between structures ----------
  // Names of the region's structures found in a structure's notes become
  // buttons: tapping one shows it on the model together with the open structure.
  let linkCache = null;
  function linker() {
    const r = state.region;
    if (linkCache && linkCache.region === r) return linkCache;
    const map = new Map();
    const add = (phrase, id) => {
      const k = phrase.trim().toLowerCase();
      if (k.length >= 4 && !map.has(k)) map.set(k, id);
    };
    for (const s of r.structures) {
      const forms = [s.name, short(s.name), s.name.replace(/\s*\([^)]*\)/g, ""), ...(s.aka || "").split(/[,;]/)];
      for (const f of forms) {
        if (!f || !f.trim()) continue;
        add(f, s.id);
        if (/ies$/i.test(f)) add(f.replace(/ies$/i, "y"), s.id); // arteries -> artery
        else if (/[^s]s$/i.test(f)) add(f.slice(0, -1), s.id); // glands -> gland
      }
    }
    const phrases = [...map.keys()].sort((a, b) => b.length - a.length);
    const re = new RegExp(`\\b(${phrases.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "gi");
    linkCache = { region: r, map, re, mentions: null };
    return linkCache;
  }

  // Text with the names of other structures turned into buttons; ids found go into `found`.
  function linkify(text, selfId, found) {
    const { map, re } = linker();
    let out = "", last = 0;
    for (const m of String(text).matchAll(re)) {
      const id = map.get(m[0].toLowerCase());
      if (!id || id === selfId) continue;
      out += esc(text.slice(last, m.index)) + `<button type="button" class="rel-link" data-rel="${id}">${esc(m[0])}</button>`;
      last = m.index + m[0].length;
      found && found.add(id);
    }
    return out + esc(String(text).slice(last));
  }

  const noteTexts = (s) => [s.summary || "", ...(s.relations || []), ...Object.values(s.supply || {}), ...(s.surgical || []), ...(s.danger || []), ...(s.variations || [])];

  // Structures whose notes mention each structure.
  function mentionsOf(id) {
    const L = linker();
    if (!L.mentions) {
      L.mentions = new Map();
      for (const s of state.region.structures) {
        const found = new Set();
        for (const x of noteTexts(s)) linkify(x, s.id, found);
        for (const t of found) {
          if (!L.mentions.has(t)) L.mentions.set(t, new Set());
          L.mentions.get(t).add(s.id);
        }
      }
    }
    return L.mentions.get(id) || new Set();
  }

  function structureCard(s) {
    const found = new Set();
    const link = (x) => linkify(x, s.id, found);
    const list = (items) => `<ul>${items.map((i) => `<li>${link(i)}</li>`).join("")}</ul>`;
    const supply = Object.entries(s.supply || {});
    return `
      <button class="back" data-back>← All structures</button>
      <div class="card-head"><h2>${esc(s.name)}</h2><button type="button" class="bookmark" data-bookmark aria-pressed="${isBookmarked(state.regionId, s.id)}"
        title="Bookmarks are kept on this device">${isBookmarked(state.regionId, s.id) ? "★ Saved" : "☆ Save"}</button></div>
      ${s.aka ? `<p class="aka">${esc(s.aka)}</p>` : ""}
      ${viewer.structures.has(s.id) ? "" : pinFor(s) ? `<p class="aka">Shown as a pin on the 3D model.</p>` : `<p class="aka">Not shown in the 3D model yet.</p>`}
      ${s.drawn === "redrawn" ? `<p class="aka">Z-Anatomy's model places this structure inaccurately here, so its path in this region was redrawn for this app in its usual position.</p>`
        : s.drawn ? `<p class="aka">Z-Anatomy has no model of this structure. Its 3D path was drawn for this app from the surrounding anatomy.</p>` : ""}
      <p>${link(s.summary || "")}</p>
      ${courseHtml(courseFor(s))}
      ${s.relations?.length ? `<h3>Relations</h3>${list(s.relations)}` : ""}
      ${supply.length ? `<h3>Supply & function</h3><dl class="def-list">${supply.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${link(v)}</dd>`).join("")}</dl>` : ""}
      ${s.surgical?.length ? `<div class="callout pearl"><div class="callout-title">Surgical relevance</div>${list(s.surgical)}</div>` : ""}
      ${s.danger?.length ? `<div class="callout danger"><div class="callout-title">Danger points</div>${list(s.danger)}</div>` : ""}
      ${s.variations?.length ? `<h3>Variations</h3>${list(s.variations)}` : ""}
      ${relatedHtml(s, found)}
      ${refChips(s.refs)}
      ${provenance(`${state.region.title} › ${s.name}`, `${state.regionId}/${s.id}`, s, state.region)}`;
  }

  // Structures named in these notes, and those whose notes name this one.
  function relatedHtml(s, found) {
    const ids = [...new Set([...found, ...mentionsOf(s.id)])].filter((id) => id !== s.id);
    if (!ids.length) return "";
    const byId = Object.fromEntries(state.region.structures.map((x) => [x.id, x]));
    const inModel = ids.filter((id) => viewer.structures.has(id));
    return `<div class="related"><h3>Related structures</h3>
      <p class="muted small">Tap a name here or in the notes to see it on the model with ${esc(short(s.name))}; › opens its notes.</p>
      <div class="rel-items">${ids
        .map((id) => `<span class="rel-item"><button type="button" class="rel-toggle" data-rel="${id}" aria-pressed="${state.relFocus.has(id)}"${viewer.structures.has(id) ? "" : " disabled title=\"Not in the 3D model\""}><span class="dot" style="background:${LAYER_COLORS[byId[id].layer]}"></span>${esc(short(byId[id].name))}</button><button type="button" class="rel-open" data-select="${id}" aria-label="Open ${esc(short(byId[id].name))}">›</button></span>`)
        .join("")}</div>
      ${inModel.length > 1 ? `<div class="rel-actions"><button type="button" data-rel-all>Show all on the model</button>${state.relFocus.size ? `<button type="button" data-rel-clear>Clear</button>` : ""}</div>` : ""}
    </div>`;
  }

  // ---------- guided dissection ----------
  // Stage i shows the "keep" layers and every layer from order[i] down, with
  // order[i] (the one now on top) highlighted; Next removes it.
  function dissectStages(r) {
    const d = r.dissection;
    return d.order
      .map((id) => ({ layer: r.layers.find((l) => l.id === id), items: r.structures.filter((s) => s.layer === id) }))
      .filter((x) => x.layer && x.items.length);
  }

  function newAsk(stage) {
    const pool = stage.items.filter((s) => viewer.structures.has(s.id) && !viewer.hidden.has(s.id));
    return pool.length ? { id: pool[Math.floor(Math.random() * pool.length)].id, answered: false, picked: null } : null;
  }

  function dissection(r) {
    const stages = dissectStages(r);
    const k = Math.min(state.dissect.stage, stages.length - 1);
    const st = stages[k];
    const ask = state.dissect.ask;
    const byId = Object.fromEntries(r.structures.map((s) => [s.id, s]));
    let check = "";
    if (ask) {
      const name = esc(short(byId[ask.id].name));
      check = !ask.answered
        ? `<div class="q3-card dissect-check"><p class="q3-prompt" data-target="${ask.id}">Quick check: tap the <strong>${name}</strong> on the model</p>
            <div class="q3-actions"><button type="button" data-dissect-reveal>Show me</button></div></div>`
        : `<div class="q3-feedback ${ask.picked === ask.id ? "correct" : "wrong"}"><p><strong>${ask.picked === ask.id ? "✓ Correct" : ask.picked ? "✗ Not quite" : "Here it is"}</strong>${
            ask.picked && ask.picked !== ask.id && byId[ask.picked] ? `: that was ${esc(short(byId[ask.picked].name))}` : ""}. Highlighted: <strong>${name}</strong>.</p></div>`;
    }
    return `
      <button class="back" data-dissect-exit>← All structures</button>
      <h2>Dissect: ${esc(r.title)}</h2>
      <p class="muted">From superficial to deep. The highlighted layer is the one on top; Next lifts it away to show what lies beneath. Tap a name to read about it.</p>
      <div class="steps-nav">
        <span class="count">Layer ${k + 1} of ${stages.length}</span>
        <button data-dissect-step="-1" ${k === 0 ? "disabled" : ""}>← Prev</button>
        <button data-dissect-step="1" ${k === stages.length - 1 ? "disabled" : ""}>Next →</button>
      </div>
      <div class="step-card">
        <h4><span class="dot" style="background:${LAYER_COLORS[st.layer.id]}"></span> ${esc(st.layer.label)}</h4>
        <div class="focus-list">${st.items.map((s) => `<button data-select="${s.id}">${esc(short(s.name))}</button>`).join("")}</div>
        ${check}
      </div>
      <div class="step-dots">${stages.map((_, i) => `<span class="${i <= k ? "on" : ""}"></span>`).join("")}</div>`;
  }

  function applyDissection() {
    const r = state.region, stages = dissectStages(r);
    const k = Math.min(state.dissect.stage, stages.length - 1);
    const shown = [...r.dissection.keep, ...stages.slice(k).map((x) => x.layer.id)];
    viewer.setLayers(shown);
    viewer.setFocus(stages[k].items.map((s) => s.id));
    const ask = state.dissect.ask;
    viewer.select(ask && ask.answered ? ask.id : null, false);
    renderLayerToggles();
  }

  function exitDissection() {
    state.dissect = null;
    viewer.setFocus([]);
    viewer.setLayers(defaultLayers());
    renderLayerToggles();
  }

  function courseHtml(course) {
    if (!course) return "";
    return `<div class="course"><div class="course-head"><h3>Course</h3><button type="button" class="trace-btn" data-trace>▶ Trace the course</button></div>
      <ol class="course-list">${course.steps
        .map((x, i) => `<li data-step-i="${i}"><button type="button" data-pin="${i}">${esc(x.label)}</button>${x.text ? ` <span>${esc(x.text)}</span>` : ""}</li>`)
        .join("")}</ol>
      <p class="muted small">Pins mark each point on the model; the line shows the path, drawn through bone so it can be followed.</p></div>`;
  }

  // A region has one operation (region.procedure) or a choice of several (region.procedures).
  const procedureOf = (r) => (r.procedures ? r.procedures[state.proc] || r.procedures[0] : r.procedure);

  function surgery(r) {
    const p = procedureOf(r);
    const st = p.steps[state.step];
    const names = Object.fromEntries(r.structures.map((s) => [s.id, s.name]));
    const picker = r.procedures && r.procedures.length > 1
      ? `<div class="proc-pick">${r.procedures
          .map((q, i) => `<button type="button" data-proc="${i}" aria-pressed="${i === state.proc}">${esc(q.short || q.title)}</button>`)
          .join("")}</div>`
      : "";
    return `
      ${picker}
      <h2>${esc(p.title)}</h2>
      <p class="muted">${esc(p.intro || "Step through the operation. The model shows the layers you would see at each stage and highlights the key structures.")}</p>
      ${p.film ? `<button type="button" class="film-btn primary" data-film>▶ Watch the film <span class="small">(${esc(p.film.length)})</span></button>` : ""}
      <div class="steps-nav">
        <span class="count">Step ${state.step + 1} of ${p.steps.length}</span>
        <button data-step="-1" ${state.step === 0 ? "disabled" : ""}>← Prev</button>
        <button data-step="1" ${state.step === p.steps.length - 1 ? "disabled" : ""}>Next →</button>
      </div>
      ${riskHtml(p, names)}
      <div class="step-card">
        <h4>${esc(st.title)}</h4>
        <p>${esc(st.text)}</p>
        <div class="focus-list">${st.focus.map((id) => `<button data-select="${id}"${riskIds(p).includes(id) ? ` class="risk" title="At risk in this operation"` : ""}>${riskIds(p).includes(id) ? "⚠ " : ""}${esc(names[id])}</button>`).join("")}</div>
        ${stepIncisions(st).map((i) => `<p class="incision-note"><span class="swatch" aria-hidden="true"></span><span><strong>${esc(i.name)}</strong>${i.note ? ` · ${esc(i.note)}` : ""}</span></p>`).join("")}
      </div>
      <div class="step-dots">${p.steps.map((_, i) => `<span class="${i <= state.step ? "on" : ""}"></span>`).join("")}</div>
      <h3>${esc(p.complicationsTitle || "Complications")}</h3>
      <div class="callout danger"><ul>${p.complications.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></div>
      ${refChips(p.refs)}
      ${provenance(`${r.title} › ${p.title}, step ${state.step + 1}: ${st.title}`, r.id, p, r)}`;
  }

  const riskIds = (p) => (p.atRisk || []).map((a) => a.id);

  // The operation's structures at risk, each with what injury to it causes.
  function riskHtml(p, names) {
    if (!p.atRisk?.length) return "";
    return `<details class="risk-box"${state.riskOpen ? " open" : ""}><summary>⚠ Structures at risk (${p.atRisk.length})</summary>
      <label class="risk-toggle"><input type="checkbox" data-risk-toggle${state.showRisk ? " checked" : ""}> Highlight them on the model (orange)</label>
      <ul class="risk-list">${p.atRisk
        .map((a) => `<li><button type="button" data-select="${a.id}">${esc(short(names[a.id] || a.id))}</button><span>${esc(a.why)}</span></li>`)
        .join("")}</ul></details>`;
  }

  function sectionsTab() {
    return `
      <h2>Cross-sections</h2>
      <p class="muted">Slice the 3D model at any level and compare it with how the anatomy looks on CT and MRI.</p>
      <div id="section-slot"></div>`;
  }

  function figuresTab(r) {
    return r.figures
      .map((f) => `<figure><button type="button" class="fig-open" data-fig="${esc(f.svg)}" data-title="${esc(f.title)}" aria-label="Enlarge: ${esc(f.title)}">${figures[f.svg]}<span class="fig-hint" aria-hidden="true">Tap to enlarge</span></button><figcaption>${esc(f.title)}. Original schematic, not to scale.</figcaption></figure>`)
      .join("");
  }

  function quiz(r) {
    const modes = [["questions", "Questions"], ["find", "Find it on the model"], ["name", "Name it"]];
    const picker = `<div class="proc-pick quiz-modes">${modes
      .map(([m, label]) => `<button type="button" data-qmode="${m}" aria-pressed="${state.quizMode === m}">${label}</button>`)
      .join("")}</div>`;
    return picker + (state.quizMode === "questions" ? quizQuestions(r) : quiz3d(r));
  }

  // ---------- case of the day ----------
  // js/cases.js holds the stories. The same case comes up for everyone on the
  // same date. What was solved, and on which days, stays on this device.
  const { cases, casesStart } = window.ANATOMY;
  const dayNumber = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); // whole days, in the phone's own time zone
  const today = () => dayNumber(new Date());
  const firstDay = dayNumber(new Date(casesStart + "T12:00:00"));
  const caseOn = (day) => cases[(((day - firstDay) % cases.length) + cases.length) % cases.length];
  function caseLog() {
    const empty = { solved: {}, days: [] }; // solved: { case id: best stars }; days: when that day's case was finished
    try { return { ...empty, ...JSON.parse(localStorage.getItem("cases")) }; } catch (e) { return empty; }
  }
  function caseStreak(log = caseLog()) {
    const days = new Set(log.days);
    let d = days.has(today()) ? today() : today() - 1, n = 0;
    while (days.has(d)) { n++; d--; }
    return n;
  }
  const stars = (n, of = 3) => `<span class="stars" role="img" aria-label="${n} of ${of} stars">${"★".repeat(n)}<span>${"★".repeat(of - n)}</span></span>`;

  const newCase = (id) => ({ id, i: 0, over: false,
    steps: cases.find((c) => c.id === id).steps.map((s) => ({ order: s.options && shuffled(s.options.map((_, j) => j)), picked: null, missed: null, right: false, answered: false })) });
  const theCase = () => cases.find((c) => c.id === state.case.id);
  const caseStep = () => state.case.steps[state.case.i];
  const caseAsks = () => !state.case.over && !caseStep().answered && !!theCase().steps[state.case.i].find; // waiting for a tap on the model

  function openCase(id) {
    const c = cases.find((x) => x.id === id);
    if (!c) return showHome();
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    if (!state.case || state.case.id !== id) return loadRegion(c.region, null, id);
    // Still loaded: carry on where it was left.
    if (state.tab === "surgery") exitWalkthrough();
    if (!home.hidden) leaveHome();
    sections.setActive(false);
    state.tab = "case";
    setCaseStage();
    render();
  }

  // The model for the current step: the region's usual layers plus the one that
  // holds the answer. What would cover the answer is lifted off (step.hide), and
  // the model is turned to the side it can be seen from (step.view).
  function setCaseStage() {
    const s = theCase().steps[state.case.i], st = caseStep();
    const layers = new Set(defaultLayers());
    layers.delete("foramina"); // their name pins would give answers away
    for (const id of [s.find, ...(s.also || [])]) if (viewer.structures.has(id)) layers.add(viewer.structures.get(id).layer);
    viewer.hidden.clear();
    for (const id of s.hide || []) viewer.hidden.add(id);
    viewer.onHiddenChange(viewer.hidden.size);
    viewer.setLayers([...layers]);
    renderLayerToggles();
    viewer.resetView();
    if (s.view) {
      const [theta, phi, radius] = s.view;
      viewer.setView(theta, phi, radius);
      // Close in on a small one, a little off centre so as not to point at it.
      if (radius) viewer.target.lerp(viewer.boxOf(s.find).getCenter(new THREE.Vector3()), 0.7);
    }
    state.selected = null;
    if (st.answered && s.find) {
      state.selected = s.find;
      viewer.frameStructure(s.find);
    }
  }

  function answerCaseTap(id) {
    const s = theCase().steps[state.case.i], st = caseStep();
    const right = [s.find, ...(s.also || [])];
    if (id !== "show" && !right.includes(id)) id = viewer.nearTap(right) || id; // a finger is wider than a nerve
    if (!id) return; // a tap on nothing
    const ok = right.includes(id);
    // One wrong tap is allowed before the answer is shown, but it costs the star.
    if (!ok && !st.missed && id !== "show") {
      st.missed = id;
      viewer.select(null, false);
      return render();
    }
    st.answered = true;
    st.picked = id;
    st.right = ok && !st.missed;
    state.selected = ok ? id : s.find;
    viewer.frameStructure(state.selected);
    render();
    showCaseAnswer();
  }

  function finishCase() {
    const n = state.case.steps.filter((s) => s.right).length;
    const log = caseLog();
    log.solved[state.case.id] = Math.max(n, log.solved[state.case.id] || 0);
    if (caseOn(today()).id === state.case.id && !log.days.includes(today())) log.days = [...log.days, today()].slice(-400);
    try { localStorage.setItem("cases", JSON.stringify(log)); } catch (e) {}
    state.case.over = true;
    syncReminders(); // today's is no longer needed
  }

  // On a phone the answer appears below the fold.
  function showCaseAnswer() {
    const el = $("#panel-body .case-why");
    if (el) el.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  function caseView(r) {
    const c = theCase(), cs = state.case, st = caseStep(), s = c.steps[cs.i];
    const name = (id) => esc(short((r.structures.find((x) => x.id === id) || { name: "something else" }).name));
    const isToday = caseOn(today()).id === c.id;
    const head = `<div class="case-head">
        <span class="home-eyebrow">${isToday ? "Case of the day" : "Case"}</span>
        <span class="case-dots" role="img" aria-label="${cs.over ? "Finished" : `Step ${cs.i + 1} of ${c.steps.length}`}">${cs.steps.map((x, i) => `<i class="${x.answered ? (x.right ? "right" : "missed") : ""}${i === cs.i && !cs.over ? " now" : ""}"></i>`).join("")}</span>
        <button type="button" data-case-leave>Close</button>
      </div>
      <h2>${esc(c.title)}</h2>`;
    if (cs.over) return head + caseEnd(c, r);

    const scene = c.scene.map((p) => `<p>${esc(p)}</p>`).join("");
    const story = cs.i === 0 ? `<div class="case-scene">${scene}</div>` : `<details class="case-story"><summary>Read the story again</summary>${scene}</details>`;
    let ask = `<p class="case-ask">${esc(s.ask)}</p>`;
    if (s.options) {
      ask += st.order.map((j) => {
        const o = s.options[j], cls = st.answered ? (o.ok ? " correct" : j === st.picked ? " wrong" : "") : "";
        return `<button type="button" class="quiz-opt${cls}" data-case-opt="${j}"${st.answered ? " disabled" : ""}>${esc(o.t)}</button>`;
      }).join("");
    } else if (!st.answered) {
      ask += `${st.missed ? `<p class="case-miss" role="status">That's the <strong>${name(st.missed)}</strong>. One more try.</p>` : ""}
        <p class="muted small">Tap it on the 3D model. Drag to turn it; names are hidden${s.hide ? ", and what lies in front has been lifted off" : ""}.</p>
        <details class="case-hint"><summary>Give me a hint</summary><p>${esc(s.hint)}</p></details>
        <div class="q3-actions"><button type="button" data-case-show>Show me</button></div>`;
    }
    let why = "";
    if (st.answered) {
      const good = s.options ? s.options.find((o) => o.ok) : null, picked = s.options && s.options[st.picked];
      const text = !s.options
        ? `<p><strong>${st.right ? "✓ That's it" : st.picked === s.find || (s.also || []).includes(st.picked) ? "✓ Got it, second time" : "Here it is"}</strong>: ${name(state.selected)}.</p><p>${esc(s.why)}</p>`
        : picked.ok ? `<p><strong>✓ Yes.</strong> ${esc(good.why)}</p>`
        : `<p><strong>Not this time.</strong> ${esc(picked.why)}</p><p><strong>Better: ${esc(good.t.replace(/[.”"]+$/, ""))}.</strong> ${esc(good.why)}</p>`;
      why = `<div class="q3-feedback case-why ${st.right ? "correct" : "wrong"}" role="status">${text}
        <div class="q3-actions"><button type="button" class="primary" data-case-next>${cs.i < c.steps.length - 1 ? "What happens next →" : "How it ended →"}</button></div></div>`;
    }
    return head + story + ask + why;
  }

  function caseEnd(c, r) {
    const n = state.case.steps.filter((s) => s.right).length, streak = caseStreak(), see = r.structures.find((x) => x.id === c.after.see);
    const line = ["A hard one. Now you know it.", "You got there.", "Sharp. Just one slip.", "Perfect. Your patient is lucky."][n];
    return `<div class="case-result">${stars(n)}<span><strong>${line}</strong>${streak > 1 ? `<br><span class="muted">${streak} days in a row</span>` : ""}</span></div>
      <p class="case-ending">${esc(c.after.end)}</p>
      <div class="case-pearl"><strong>Remember</strong><p>${esc(c.after.pearl)}</p></div>
      ${c.after.more ? `<p>${esc(c.after.more)}</p>` : ""}
      <div class="q3-actions">
        <button type="button" class="primary" data-case-share>Challenge a colleague</button>
        <button type="button" data-case-see="${see.id}">Read about the ${esc(short(see.name).replace(/^[A-Z](?=[a-z])/, (x) => x.toLowerCase()))}</button>
        <button type="button" data-case-again>Play again</button>
      </div>
      <p class="small" data-case-status role="status"></p>
      <div data-case-reminder></div>
      ${pastCases(c.id)}
      <details class="case-refs"><summary>Sources</summary><ul>${c.after.refs.map((x) => `<li>${esc(r.references[x] || x)}</li>`).join("")}</ul></details>
      <p class="muted small">An invented story, for education only. Follow your own hospital's guidelines with real patients.</p>
      ${provenance(`Case: ${c.title}`, `case/${c.id}`, c)}`;
  }

  // The cases of the days before today, newest first. Later ones stay a surprise.
  function pastCases(except) {
    const t = today(), solved = caseLog().solved;
    const n = Math.max(0, Math.min(cases.length - 1, t - firstDay));
    const list = Array.from({ length: n }, (_, i) => caseOn(t - 1 - i)).filter((c) => c.id !== except);
    const now = caseOn(t);
    if (except && now.id !== except) list.unshift(now);
    return list.length ? `<details class="case-past"><summary>${except ? "More cases" : "Earlier cases"} (${list.length})</summary><ul>${list.map((c) =>
      `<li><a href="#case/${c.id}"><span>${esc(c.title)}</span>${solved[c.id] !== undefined ? stars(solved[c.id]) : `<span class="muted small">${c === now ? "Today's" : "New to you"}</span>`}</a></li>`).join("")}</ul></details>` : "";
  }

  // Top of the home screen.
  function caseCard() {
    const day = today(), c = caseOn(day), log = caseLog(), done = log.days.includes(day), streak = caseStreak(log);
    return `<section class="case-today${done ? " done" : ""}" data-day="${day}" aria-label="Case of the day">
      <a href="#case/${c.id}">
        <span class="home-eyebrow">Case of the day${streak ? ` <span class="case-streak">${streak} ${streak === 1 ? "day" : "days in a row"}</span>` : ""}</span>
        <strong>${esc(done ? c.title : c.hook)}</strong>
        ${done ? `<span class="case-go">${stars(log.solved[c.id] || 0)} Solved. A new case tomorrow.</span>` : `<span class="case-go"><b>Take the case</b> 2 minutes, on the 3D model</span>`}
      </a>
      ${pastCases()}
    </section>`;
  }

  function wireCase(body) {
    const on = (sel, f) => { const b = $(sel, body); if (b) b.addEventListener("click", f); };
    const top = () => {
      $("#panel-body").scrollTop = 0;
      window.scrollTo(0, 0);
    };
    body.querySelectorAll("[data-case-opt]").forEach((b) => b.addEventListener("click", () => {
      const st = caseStep();
      st.answered = true;
      st.picked = Number(b.dataset.caseOpt);
      st.right = !!theCase().steps[state.case.i].options[st.picked].ok;
      render();
      showCaseAnswer();
    }));
    on("[data-case-show]", () => answerCaseTap("show"));
    on("[data-case-next]", () => {
      if (state.case.i < state.case.steps.length - 1) {
        state.case.i++;
        setCaseStage();
      } else finishCase();
      render();
      top();
      if (state.case.over) $(".case-pearl").scrollIntoView({ block: "nearest" }); // on a phone the model is above it
    });
    on("[data-case-leave]", showHome);
    on("[data-case-again]", () => {
      state.case = newCase(state.case.id);
      setCaseStage();
      render();
      top();
    });
    on("[data-case-see]", (e) => openStructure(e.currentTarget.dataset.caseSee));
    on("[data-case-share]", () => {
      const c = theCase(), n = state.case.steps.filter((s) => s.right).length;
      share({ title: c.title, text: `${c.hook}\nI got ${n} of 3. Can you do better?`, url: `${SITE}#case/${c.id}` }, "Challenge a colleague", $("[data-case-status]", body), "Paste it into a message.");
    });
    const slot = $("[data-case-reminder]", body);
    if (slot && !reminderTime()) renderReminder(slot);
  }
  $("#case-return").addEventListener("click", () => openCase(state.case.id));

  // The reminder, in the Android app only: the phone itself shows a line of that
  // day's story at the time you choose. Two weeks are laid out at a time, and
  // again whenever the app opens, so it falls silent if you stop using the app.
  const reminders = window.Capacitor?.Plugins?.LocalNotifications;
  const REMIND_DAYS = 14;
  const reminderTime = () => { try { return localStorage.getItem("caseReminder"); } catch (e) { return null; } };
  let reminding = Promise.resolve(); // one change at a time
  function syncReminders() {
    if (!reminders) return reminding;
    return (reminding = reminding.then(async () => {
      const { notifications: old = [] } = await reminders.getPending();
      if (old.length) await reminders.cancel({ notifications: old.map((n) => ({ id: n.id })) });
      const time = reminderTime();
      if (!time || (await reminders.checkPermissions()).display !== "granted") return;
      const [h, m] = time.split(":").map(Number), now = new Date(), done = caseLog().days.includes(today());
      const list = [];
      for (let i = 0; i < REMIND_DAYS; i++) {
        const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, h, m);
        if (at <= now || (i === 0 && done)) continue;
        const c = caseOn(dayNumber(at));
        // allowWhileIdle: a phone left on the bedside table overnight still shows it.
        list.push({ id: i + 1, title: "Case of the day", body: c.hook, largeBody: c.hook, schedule: { at, allowWhileIdle: true }, extra: { case: c.id } });
      }
      if (list.length) await reminders.schedule({ notifications: list });
    }).catch((e) => console.warn(e)));
  }
  function renderReminder(slot) {
    slot.hidden = !reminders;
    if (!reminders) return;
    const time = reminderTime();
    slot.innerHTML = `<div class="reminder">
      <h3>Remind me of the case of the day</h3>
      <div class="reminder-row"><label><input type="checkbox" ${time ? "checked" : ""}> Every day at</label> <input type="time" aria-label="Time of the reminder" value="${time || "08:00"}"></div>
      <p class="muted small" role="status">${time ? "It may come a few minutes late." : "One line of the day's story, once a day, and none on days you have already solved it."}</p>
    </div>`;
    const box = $("[type=checkbox]", slot), at = $("[type=time]", slot), status = $("[role=status]", slot);
    const change = async () => {
      let on = box.checked && !!at.value;
      if (on && (await reminders.requestPermissions()).display !== "granted") {
        on = box.checked = false;
        status.textContent = "Your phone is blocking notifications from this app. Allow them in the phone's Settings, under Apps, then try again.";
      } else status.textContent = on ? `You'll get a line of the story every day at ${at.value}. It may come a few minutes late.` : "No reminders.";
      try { on ? localStorage.setItem("caseReminder", at.value) : localStorage.removeItem("caseReminder"); } catch (e) {}
      await syncReminders();
    };
    box.addEventListener("change", change);
    at.addEventListener("change", () => { if (box.checked) change(); });
  }

  // ---------- quizzes on the model ----------
  // Progress is kept in this browser: per region and structure, [right, seen, last answer right].
  const PROGRESS_KEY = "quiz3d";
  function progress() {
    try { return JSON.parse(localStorage.getItem(PROGRESS_KEY)) || {}; } catch (e) { return {}; }
  }
  function record(id, ok) {
    const all = progress();
    const mine = (all[state.regionId] = all[state.regionId] || {});
    const [right = 0, seen = 0] = mine[id] || [];
    mine[id] = [right + (ok ? 1 : 0), seen + 1, ok ? 1 : 0];
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(all)); } catch (e) {}
  }
  // Structures in the 3D model that can be asked about.
  const quizPool = () => state.region.structures.filter((s) => viewer.structures.has(s.id) && s.layer !== "route" && !viewer.hidden.has(s.id));
  const known = (rec) => rec && rec[0] >= 2 && rec[2] === 1;

  // Next structure: unseen and missed ones come up more often; not one of the last few.
  function nextQuiz3d() {
    const pool = quizPool();
    if (!pool.length) return (state.q3 = null);
    const mine = progress()[state.regionId] || {};
    const prev = state.q3 || { correct: 0, total: 0, recent: [] };
    const recent = prev.recent || [];
    const weight = (s) => {
      const rec = mine[s.id];
      if (!rec) return 3;
      return 1 + 4 * (1 - rec[0] / rec[1]) + (rec[2] ? 0 : 2) + (known(rec) ? -0.6 : 0);
    };
    const cands = pool.filter((s) => !recent.includes(s.id));
    const list = cands.length ? cands : pool;
    let x = Math.random() * list.reduce((a, s) => a + weight(s), 0);
    const target = list.find((s) => (x -= weight(s)) <= 0) || list[list.length - 1];
    // Name it: three other structures, from the same layer where possible.
    const others = pool.filter((s) => s.id !== target.id);
    const same = shuffled(others.filter((s) => s.layer === target.layer));
    const rest = shuffled(others.filter((s) => s.layer !== target.layer));
    const options = shuffled([target, ...same.concat(rest).slice(0, 3)]).map((s) => s.id);
    state.q3 = { target: target.id, options, answered: false, picked: null, correct: prev.correct, total: prev.total, recent: [target.id, ...recent].slice(0, 4) };
    if (!viewer.layerVisible[target.layer]) {
      viewer.setLayer(target.layer, true);
      renderLayerToggles();
    }
    state.selected = state.quizMode === "name" ? target.id : null;
    if (state.quizMode === "name") viewer.frameStructure(target.id);
  }

  function answerQuiz3d(id) {
    const q = state.q3;
    q.answered = true;
    q.picked = id;
    const ok = id === q.target;
    q.total += 1;
    if (ok) q.correct += 1;
    record(q.target, ok);
    state.selected = q.target;
    if (!ok || state.quizMode === "find") viewer.frameStructure(q.target);
    render();
  }

  function quiz3d(r) {
    if (!state.q3 || !viewer.structures.has(state.q3.target)) nextQuiz3d();
    const q = state.q3;
    if (!q) return `<p class="muted">This region has no structures in the 3D model to ask about.</p>`;
    // Name it shows the answer's structure highlighted; Find it only once answered.
    state.selected = state.quizMode === "name" || q.answered ? q.target : null;
    const byId = Object.fromEntries(r.structures.map((s) => [s.id, s]));
    const t = byId[q.target];
    const mine = progress()[state.regionId] || {};
    const pool = quizPool();
    const nKnown = pool.filter((s) => known(mine[s.id])).length;
    const ok = q.answered && q.picked === q.target;
    const intro = state.quizMode === "find"
      ? `<p class="muted">Tap the structure on the 3D model. Labels and hover names are off while you play; rotate and zoom as usual.</p>`
      : `<p class="muted">Which structure is highlighted on the 3D model? Labels are off while you play.</p>`;
    const prompt = state.quizMode === "find"
      ? `<p class="q3-prompt" data-target="${q.target}">Find the <strong>${esc(short(t.name))}</strong></p>`
      : `<p class="q3-prompt" data-target="${q.target}">Name the highlighted structure</p>
         <div class="q3-options">${q.options
           .map((id) => {
             const cls = q.answered ? (id === q.target ? " correct" : id === q.picked ? " wrong" : "") : "";
             return `<button type="button" class="quiz-opt${cls}" data-q3-opt="${id}"${q.answered ? " disabled" : ""}>${esc(short(byId[id].name))}</button>`;
           })
           .join("")}</div>`;
    const feedback = !q.answered ? (state.quizMode === "find"
      ? `<div class="q3-actions"><button type="button" data-q3-reveal>Show me</button><button type="button" data-q3-skip>Skip</button></div>` : "")
      : `<div class="q3-feedback ${ok ? "correct" : "wrong"}">
          <p><strong>${ok ? "✓ Correct" : q.picked ? "✗ Not quite" : "Here it is"}</strong>${!ok && q.picked && byId[q.picked]
            ? `: you chose ${esc(short(byId[q.picked].name))}` : ""}. Highlighted on the model: <strong>${esc(short(t.name))}</strong>.</p>
          ${t.summary ? `<p>${esc(t.summary)}</p>` : ""}
          <div class="q3-actions"><button type="button" data-q3-next>Next →</button><button type="button" data-select="${t.id}">Open its notes</button></div>
        </div>`;
    return `
      <h2>${state.quizMode === "find" ? "Find it on the model" : "Name it"}</h2>
      ${intro}
      <div class="q3-card">${prompt}${feedback}</div>
      <p class="muted small q3-score">This session: ${q.correct} / ${q.total} · Known in this region: ${nKnown} of ${pool.length} structures (right twice, and last time). Progress is saved on this device.</p>
      ${nKnown || Object.keys(mine).length ? `<button type="button" class="quiz-opt" data-q3-reset>Reset progress for this region</button>` : ""}`;
  }

  function shuffled(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function quizQuestions(r) {
    const answered = Object.keys(state.quiz).length;
    const correct = r.quiz.filter((q, i) => state.quiz[i] === q.answer).length;
    state.quizOrder = state.quizOrder || r.quiz.map((q) => shuffled(q.options.map((_, j) => j)));
    return `
      <h2>Self-test</h2>
      <p class="muted">${answered ? `<span class="score">${correct} / ${answered} correct</span>` : `${r.quiz.length} questions`}</p>
      ${r.quiz
        .map((q, i) => {
          const picked = state.quiz[i];
          const done = picked !== undefined;
          return `<div class="quiz-q"><p>${i + 1}. ${esc(q.q)}</p>
            ${state.quizOrder[i]
              .map((j) => {
                let cls = "";
                if (done && j === q.answer) cls = "correct";
                else if (done && j === picked) cls = "wrong";
                return `<button class="quiz-opt ${cls}" data-quiz="${i}:${j}" ${done ? "disabled" : ""}>${esc(q.options[j])}</button>`;
              })
              .join("")}
            ${done ? `<p class="quiz-explain">${esc(q.explain)}</p>` : ""}</div>`;
        })
        .join("")}
      ${answered ? `<button class="quiz-opt" data-quiz-reset>Reset quiz</button>` : ""}`;
  }

  function refs(r) {
    return `
      <h2>References</h2>
      <ol class="refs-list">${Object.entries(r.references).map(([id, t]) => `<li id="ref-${id}">${esc(t)}</li>`).join("")}</ol>
      <p class="note">Percentages and anatomical figures are quoted from these sources. Check them against the original papers before teaching or publishing. The 3D model and diagrams are original schematics made for this app.</p>`;
  }

  function refChips(ids = []) {
    if (!ids.length) return "";
    const keys = Object.keys(state.region.references);
    return `<div class="ref-chips">${ids
      .map((id) => {
        const t = state.region.references[id];
        const short = t.split(".")[0].split(",")[0].replace(/ et al$/, "");
        return `<button class="ref-chip" data-ref="${id}" title="${esc(t)}">[${keys.indexOf(id) + 1}] ${esc(short)}</button>`;
      })
      .join("")}</div>`;
  }

  // ---------- events inside the panel ----------
  function wire(body) {
    if (state.tab === "case") wireCase(body);
    body.querySelectorAll("[data-select]").forEach((b) =>
      b.addEventListener("click", () => {
        state.selected = b.dataset.select;
        state.autoTrace = "autotrace" in b.dataset;
        if (state.tab === "surgery") {
          viewer.select(state.selected, false);
          return;
        }
        state.tab = "structures";
        render();
      })
    );
    const course = state.tab === "structures" && courseFor(state.region.structures.find((x) => x.id === state.selected));
    const trace = $("[data-trace]", body);
    if (trace && course) trace.addEventListener("click", () => {
      body.querySelectorAll("[data-step-i]").forEach((li) => li.classList.remove("reached"));
      viewer.trace((i) => {
        const li = body.querySelector(`[data-step-i="${i}"]`);
        if (li) li.classList.add("reached");
      });
    });
    // Picked from the "Trace a course" list: start the tracer straight away.
    if (state.autoTrace) {
      state.autoTrace = false;
      // After render() has shown the course on the model.
      if (trace && course) setTimeout(() => trace.isConnected && trace.click(), 0);
    }
    body.querySelectorAll("[data-pin]").forEach((b) =>
      b.addEventListener("click", () => {
        if (course) viewer.flyTo(course.steps[Number(b.dataset.pin)].p, 9);
      })
    );
    const back = $("[data-back]", body);
    if (back) back.addEventListener("click", () => {
      state.selected = null;
      render();
    });
    const search = $("[data-search]", body);
    if (search) {
      search.addEventListener("input", () => {
        state.search = search.value;
        const pos = search.selectionStart;
        render();
        const s = $("[data-search]");
        s.focus();
        s.setSelectionRange(pos, pos);
      });
    }
    body.querySelector("[data-film]")?.addEventListener("click", () => {
      const p = procedureOf(state.region);
      openFilm(p.film, p.title);
    });
    body.querySelectorAll("[data-proc]").forEach((b) =>
      b.addEventListener("click", () => {
        state.proc = Number(b.dataset.proc);
        state.step = 0;
        state.selected = null;
        render();
      })
    );
    body.querySelectorAll("[data-step]").forEach((b) =>
      b.addEventListener("click", () => {
        state.step += Number(b.dataset.step);
        state.selected = null;
        render();
      })
    );
    body.querySelectorAll("[data-rel]").forEach((b) =>
      b.addEventListener("click", () => {
        const id = b.dataset.rel;
        if (state.relFocus.has(id)) state.relFocus.delete(id);
        else {
          state.relFocus.add(id);
          const s = viewer.structures.get(id);
          if (s && !viewer.layerVisible[s.layer]) {
            viewer.setLayer(s.layer, true);
            renderLayerToggles();
          }
        }
        render();
      })
    );
    const relAll = $("[data-rel-all]", body);
    if (relAll) relAll.addEventListener("click", () => {
      body.querySelectorAll(".rel-toggle:not([disabled])").forEach((b) => state.relFocus.add(b.dataset.rel));
      for (const id of state.relFocus) {
        const s = viewer.structures.get(id);
        if (s) viewer.layerVisible[s.layer] = true;
      }
      renderLayerToggles();
      render();
    });
    const relClear = $("[data-rel-clear]", body);
    if (relClear) relClear.addEventListener("click", () => {
      state.relFocus.clear();
      render();
    });
    const riskBox = $(".risk-box", body);
    if (riskBox) riskBox.addEventListener("toggle", () => (state.riskOpen = riskBox.open));
    const riskToggle = $("[data-risk-toggle]", body);
    if (riskToggle) riskToggle.addEventListener("change", () => {
      state.showRisk = riskToggle.checked;
      try { localStorage.setItem("showRisk", state.showRisk ? "1" : "0"); } catch (e) {}
      applyStep();
    });
    const bm = $("[data-bookmark]", body);
    if (bm) bm.addEventListener("click", () => {
      toggleBookmark(state.regionId, state.selected);
      render();
    });
    const dStart = $("[data-dissect-start]", body);
    if (dStart) dStart.addEventListener("click", () => {
      state.dissect = { stage: 0, ask: newAsk(dissectStages(state.region)[0]) };
      render();
    });
    const dExit = $("[data-dissect-exit]", body);
    if (dExit) dExit.addEventListener("click", () => {
      exitDissection();
      render();
    });
    body.querySelectorAll("[data-dissect-step]").forEach((b) =>
      b.addEventListener("click", () => {
        const stages = dissectStages(state.region);
        state.dissect.stage = Math.max(0, Math.min(stages.length - 1, state.dissect.stage + Number(b.dataset.dissectStep)));
        state.dissect.ask = newAsk(stages[state.dissect.stage]);
        render();
      })
    );
    const dReveal = $("[data-dissect-reveal]", body);
    if (dReveal) dReveal.addEventListener("click", () => {
      state.dissect.ask.answered = true;
      viewer.frameStructure(state.dissect.ask.id);
      render();
    });
    body.querySelectorAll("[data-qmode]").forEach((b) =>
      b.addEventListener("click", () => {
        state.quizMode = b.dataset.qmode;
        if (state.quizMode !== "questions") nextQuiz3d();
        else state.selected = null;
        render();
      })
    );
    body.querySelectorAll("[data-q3-opt]").forEach((b) => b.addEventListener("click", () => answerQuiz3d(b.dataset.q3Opt)));
    const reveal = $("[data-q3-reveal]", body);
    if (reveal) reveal.addEventListener("click", () => answerQuiz3d(null));
    const skip = $("[data-q3-skip]", body);
    if (skip) skip.addEventListener("click", () => {
      nextQuiz3d();
      render();
    });
    const next = $("[data-q3-next]", body);
    if (next) next.addEventListener("click", () => {
      nextQuiz3d();
      render();
    });
    const q3reset = $("[data-q3-reset]", body);
    if (q3reset) q3reset.addEventListener("click", () => {
      const all = progress();
      delete all[state.regionId];
      try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(all)); } catch (e) {}
      render();
    });
    body.querySelectorAll("[data-quiz]").forEach((b) =>
      b.addEventListener("click", () => {
        const [i, j] = b.dataset.quiz.split(":").map(Number);
        state.quiz[i] = j;
        const qs = state.region.quiz;
        if (qs.every((q, k) => state.quiz[k] !== undefined)) { // finished: keep the best score for the home screen
          const best = bestScores(), right = qs.filter((q, k) => state.quiz[k] === q.answer).length;
          if (!(best[state.regionId] >= right)) {
            best[state.regionId] = right;
            try { localStorage.setItem("quizBest", JSON.stringify(best)); } catch (e) {}
          }
        }
        render();
      })
    );
    const reset = $("[data-quiz-reset]", body);
    if (reset) reset.addEventListener("click", () => {
      state.quiz = {};
      state.quizOrder = null;
      render();
    });
    body.querySelectorAll("[data-ref]").forEach((b) =>
      b.addEventListener("click", () => {
        if (state.tab === "surgery") exitWalkthrough();
        state.tab = "refs";
        sections.setActive(false);
        render();
        const li = document.getElementById("ref-" + b.dataset.ref);
        li.scrollIntoView({ block: "center" });
        li.classList.add("flash");
      })
    );
  }

  // ---------- surgical walkthrough ↔ viewer ----------
  // The incisions a step draws on the model (region.incisions, named by step.incision).
  const stepIncisions = (st) => {
    const ids = [].concat(st.incision || []);
    return (state.region.incisions || []).filter((i) => ids.includes(i.id));
  };

  let shownIncisions = "";
  function applyStep() {
    const p = procedureOf(state.region);
    const st = p.steps[state.step];
    viewer.setLayers(st.show);
    viewer.setDanger(state.showRisk ? riskIds(p) : []);
    viewer.setFocus(st.focus);
    viewer.setDrill(st.drill || [], st.cavity);
    viewer.select(state.selected, false);
    // Redraw (and re-frame) only when the step's incisions change.
    const inc = stepIncisions(st);
    const key = inc.map((i) => i.id).join();
    if (key !== shownIncisions) {
      shownIncisions = key;
      viewer.showIncisions(inc);
    }
    renderLayerToggles();
  }

  function exitWalkthrough() {
    shownIncisions = "";
    viewer.showIncisions([]);
    viewer.setDanger([]);
    viewer.setFocus([]);
    viewer.setDrill();
    viewer.setLayers(defaultLayers());
    renderLayerToggles();
  }

  // ---------- search across every region ----------
  // The first search loads each region's notes (not its meshes) to build the index.
  const searchDialog = $("#search-dialog");
  const searchInput = $("#search-all");
  const searchResults = $("#search-results");
  let searchIndex = null, hits = [], active = 0;
  async function buildIndex() {
    if (searchIndex) return searchIndex;
    searchResults.innerHTML = `<li class="muted">Loading the index…</li>`;
    for (const entry of catalog) {
      const src = entry.scripts[0];
      if (!loaded.has(src)) {
        await loadScript(src);
        loaded.add(src);
      }
    }
    searchIndex = catalog.flatMap((entry) =>
      regions[entry.id].structures.map((s) => ({
        region: entry.id, regionTitle: entry.title, id: s.id, name: s.name, aka: s.aka || "", layer: s.layer,
        traced: !!s.course, text: (s.name + " " + (s.aka || "")).toLowerCase()
      }))
    );
    return searchIndex;
  }
  function runSearch() {
    const q = searchInput.value.trim().toLowerCase();
    if (!searchIndex) return;
    if (!q) {
      // Bookmarks and recently viewed structures, from every region.
      const find = (b) => searchIndex.find((x) => x.region === b.region && x.id === b.id);
      const marks = store.get("bookmarks").map(find).filter(Boolean);
      const recent = store.get("recent").map(find).filter(Boolean).filter((x) => !marks.includes(x)).slice(0, 8);
      hits = [...marks, ...recent];
      active = 0;
      const row = (x, i) => `<li role="option" id="hit-${i}" aria-selected="${i === active}" data-hit="${i}">
          <span class="dot" style="background:${LAYER_COLORS[x.layer] || "#999"}"></span>
          <span class="hit-name">${esc(x.name)}</span><span class="hit-region muted">${esc(x.regionTitle)}</span></li>`;
      searchResults.innerHTML = `<li class="muted">Type to search ${searchIndex.length} structures in ${catalog.length} regions.</li>` +
        (marks.length ? `<li class="search-head">★ Bookmarks</li>` + marks.map((x, i) => row(x, i)).join("") : "") +
        (recent.length ? `<li class="search-head">Recently viewed</li>` + recent.map((x, i) => row(x, marks.length + i)).join("") : "");
      searchInput.setAttribute("aria-activedescendant", hits.length ? "hit-0" : "");
      return;
    }
    const words = q.split(/\s+/);
    const score = (x) => (x.name.toLowerCase().startsWith(q) ? 0 : x.name.toLowerCase().includes(q) ? 1 : 2) + (x.region === state.regionId ? -0.5 : 0);
    hits = searchIndex.filter((x) => words.every((w) => x.text.includes(w) || x.regionTitle.toLowerCase().includes(w)))
      .sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name)).slice(0, 50);
    active = 0;
    searchResults.innerHTML = hits.length
      ? hits.map((x, i) => `<li role="option" id="hit-${i}" aria-selected="${i === active}" data-hit="${i}">
          <span class="dot" style="background:${LAYER_COLORS[x.layer] || "#999"}"></span>
          <span class="hit-name">${esc(x.name)}${x.traced ? ` <span class="hit-tag">trace</span>` : ""}</span>
          <span class="hit-region muted">${esc(x.regionTitle)}</span></li>`).join("")
      : `<li class="muted">No matches.</li>`;
    searchInput.setAttribute("aria-activedescendant", hits.length ? "hit-0" : "");
  }
  function moveActive(d) {
    if (!hits.length) return;
    active = (active + d + hits.length) % hits.length;
    searchResults.querySelectorAll("[data-hit]").forEach((li, i) => li.setAttribute("aria-selected", String(i === active)));
    const li = $(`#hit-${active}`, searchResults);
    li.scrollIntoView({ block: "nearest" });
    searchInput.setAttribute("aria-activedescendant", li.id);
  }
  function openHit(i) {
    const x = hits[i];
    if (!x) return;
    searchDialog.close();
    if (x.region === state.regionId) openStructure(x.id);
    else {
      if (state.tab === "surgery") state.tab = "overview";
      loadRegion(x.region, x.id);
    }
  }
  async function openSearch() {
    if (searchDialog.open) return;
    searchDialog.showModal();
    searchInput.value = ""; // start afresh, showing bookmarks and recently viewed
    searchInput.focus();
    try {
      await buildIndex();
    } catch (err) {
      searchResults.innerHTML = `<li class="muted">Couldn't load the index. Check the connection, then close and reopen the search.</li>`;
      return;
    }
    runSearch();
  }
  $("#search-open").addEventListener("click", openSearch);
  searchInput.addEventListener("input", runSearch);
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); moveActive(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); moveActive(-1); }
    else if (e.key === "Enter") { e.preventDefault(); openHit(active); }
    // A search field clears itself on Esc; here Esc closes the search instead.
    else if (e.key === "Escape") { e.preventDefault(); searchDialog.close(); }
  });
  searchResults.addEventListener("click", (e) => {
    const li = e.target.closest("[data-hit]");
    if (li) openHit(Number(li.dataset.hit));
  });

  // Keyboard: "/" or Ctrl/Cmd-K searches, "?" opens the guide (not while typing).
  document.addEventListener("keydown", (e) => {
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
    if (((e.key === "/" && !typing) || (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey))) && !searchDialog.open) {
      e.preventDefault();
      openSearch();
    } else if (e.key === "?" && !typing && !helpDialog.open) {
      e.preventDefault();
      openHelp();
    }
  });

  // ---------- theme ----------
  const THEMES = ["auto", "light", "dark"];
  const themeBtn = $("#theme-toggle");
  function applyTheme(t) {
    if (t === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
    const label = `Theme: ${t === "auto" ? "automatic" : t}`;
    themeBtn.setAttribute("aria-label", label);
    themeBtn.title = label;
    themeBtn.dataset.mode = t;
  }
  let theme = "auto";
  try { theme = THEMES.includes(localStorage.getItem("theme")) ? localStorage.getItem("theme") : "auto"; } catch (e) {}
  applyTheme(theme);
  themeBtn.addEventListener("click", () => {
    theme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
    try { localStorage.setItem("theme", theme); } catch (e) {}
    applyTheme(theme);
  });

  // ---------- quick guide, install and offline ----------
  const helpDialog = $("#help-dialog");
  const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const isNativeShell = !!(window.Capacitor || /Electron/.test(navigator.userAgent));
  const canCache = "serviceWorker" in navigator && "caches" in window && /^https?:$/.test(location.protocol) && !isNativeShell;
  let installPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installPrompt = e;
    $("#install-btn").hidden = false;
  });
  $("#install-btn").addEventListener("click", async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    $("#install-btn").hidden = true;
  });

  // Files of the whole app, listed at build time (tools/build_web.mjs); absent when run from the source folder.
  async function precacheList() {
    try {
      const r = await fetch("precache.json", { cache: "no-store" });
      return r.ok ? r.json() : null;
    } catch (e) {
      return null;
    }
  }
  async function offlineStatus() {
    const status = $("#install-status");
    if (isNativeShell || location.protocol === "file:") {
      status.textContent = "This copy runs from files on your device, so everything already works offline.";
      return;
    }
    if (!canCache) {
      status.textContent = "This browser can't store the app for offline use.";
      return;
    }
    const list = await precacheList();
    if (!list || !navigator.serviceWorker.controller) {
      // Not served as the installable app (or its offline worker isn't running yet).
      status.textContent = "For offline use, install the app from its web address or from the project's Releases page.";
      return;
    }
    const cache = await caches.open(list.cache);
    const have = (await Promise.all(list.files.map((f) => cache.match(f)))).filter(Boolean).length;
    status.textContent = have >= list.files.length
      ? "Everything is downloaded: the app works offline."
      : `Regions you open are kept for offline use (${have} of ${list.files.length} files so far, ${Math.round(list.bytes / 1e6)} MB in total).`;
    $("#offline-btn").hidden = have >= list.files.length;
  }
  $("#offline-btn").addEventListener("click", async () => {
    const list = await precacheList();
    if (!list) return;
    const btn = $("#offline-btn"), bar = $("#offline-progress");
    btn.disabled = true;
    bar.hidden = false;
    bar.max = list.files.length;
    const cache = await caches.open(list.cache);
    let done = 0, failed = 0;
    for (const f of list.files) {
      try {
        if (!(await cache.match(f))) await cache.add(f);
      } catch (e) {
        failed++;
      }
      bar.value = ++done;
    }
    bar.hidden = true;
    btn.disabled = false;
    if (failed) $("#install-status").textContent = `${failed} files couldn't be downloaded. Check the connection and try again.`;
    else offlineStatus();
  });
  function openHelp() {
    hideFirstTip(true);
    $("#ios-hint").hidden = !(/iPhone|iPad|iPod/.test(navigator.userAgent) && !isStandalone());
    offlineStatus();
    renderReminder($("#reminder-slot"));
    $("#send-status").textContent = "";
    helpDialog.showModal();
  }
  $("#help-open").addEventListener("click", openHelp);

  // "Use on a computer": sends the website's address, at the region and structure on screen.
  // The Android app leaves out the Windows download, as Google Play apps shouldn't link to
  // installers; the website it sends has it.
  $("#computer-help").hidden = /Electron/.test(navigator.userAgent);
  $("#windows-link").hidden = $("#windows-note").hidden = !!window.Capacitor;
  $("#send-link").addEventListener("click", () =>
    share({ title: "Head & Neck Surgical Anatomy", url: SITE + location.hash }, "Send the link", $("#send-status"), "Paste it into a message or email to yourself."));
  // The phone's share sheet, or the clipboard where there is none.
  async function share(link, dialogTitle, status, copied) {
    const native = window.Capacitor?.Plugins?.Share;
    status.textContent = "";
    try {
      if (native) return void await native.share({ ...link, dialogTitle });
      if (navigator.share) return void await navigator.share(link);
    } catch (e) {
      if (e?.name === "AbortError" || /cancell?ed/i.test(e?.message || "")) return; // closed without choosing
      console.warn(e);
    }
    try {
      await navigator.clipboard.writeText(link.text ? `${link.text}\n${link.url}` : link.url);
      status.textContent = `${link.text ? "Copied" : "Link copied"}. ${copied}`;
    } catch (e) {
      status.textContent = `The address to share: ${link.url}`;
    }
  }

  // Feedback goes to the app's Google Play page from the Android app (testers can write to the
  // developer privately there), and to the project's page from everywhere else.
  const feedbackLink = $("#feedback-link");
  if (window.Capacitor) {
    feedbackLink.href = "https://play.google.com/store/apps/details?id=io.github.mohammedhanafi2013mhoss.hnanatomy";
    $("#feedback-note").textContent = "Opens the app's page on Google Play. Testers: scroll down to \"Private feedback to developer\". Only the developer reads it.";
  } else {
    feedbackLink.href = `${REPO}/issues/new?title=${encodeURIComponent("Feedback: ")}`;
    $("#feedback-note").textContent = "Opens the project's page on GitHub (needs a free account, and is public).";
  }

  // Narrated films of the operations. The web app on GitHub Pages carries
  // them; the installed apps and the downloadable web app don't (they would
  // add tens of MB each), so a film that fails to load there plays from the website.
  const filmDialog = $("#film-dialog"), filmVideo = $("#film-video");
  function openFilm(film, title) {
    $("#film-title").textContent = title;
    filmVideo.onerror = () => {
      if (filmVideo.src.startsWith(SITE)) return;
      filmVideo.poster = film.poster ? SITE + film.poster : "";
      filmVideo.src = SITE + film.src;
      filmVideo.play().catch(() => {});
    };
    filmVideo.poster = film.poster || "";
    filmVideo.src = film.src;
    filmDialog.showModal();
    filmVideo.play().catch(() => {});
  }
  filmDialog.addEventListener("close", () => {
    filmVideo.onerror = null;
    filmVideo.pause();
    filmVideo.removeAttribute("src");
    filmVideo.load(); // stops the download
  });

  // Figures open full screen, where they can be zoomed (pinch, Ctrl+wheel or
  // the + and − buttons) and dragged, so the labels are readable on a phone.
  const figDialog = $("#fig-dialog"), figStage = $("#fig-stage");
  let figZoom = 1, figSvg = null;
  function setFigZoom(z, cx, cy) {
    if (!figSvg) return;
    const old = figZoom;
    figZoom = Math.min(5, Math.max(1, z));
    // Keep the point under the fingers (or the middle) still while zooming.
    const rect = figStage.getBoundingClientRect();
    const px = cx === undefined ? rect.width / 2 : cx - rect.left;
    const py = cy === undefined ? rect.height / 2 : cy - rect.top;
    const fx = (figStage.scrollLeft + px) / old, fy = (figStage.scrollTop + py) / old;
    figSvg.style.width = `${figFitWidth() * figZoom}px`;
    figStage.scrollLeft = fx * figZoom - px;
    figStage.scrollTop = fy * figZoom - py;
  }
  // Zoom 1 shows the whole figure: as wide as the screen, or as tall, whichever fits.
  function figFitWidth() {
    const vb = figSvg.viewBox.baseVal;
    const aspect = vb && vb.height ? vb.width / vb.height : 4 / 3;
    return Math.max(1, Math.min(figStage.clientWidth, figStage.clientHeight * aspect));
  }
  function openFigure(key, title) {
    $("#fig-title").textContent = title;
    figStage.innerHTML = figures[key] || "";
    figSvg = figStage.querySelector("svg");
    figZoom = 1;
    figDialog.showModal();
    if (figSvg) figSvg.style.width = `${figFitWidth()}px`;
    figStage.scrollTo(0, 0);
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".fig-open");
    if (b) openFigure(b.dataset.fig, b.dataset.title);
  });
  figDialog.querySelectorAll("[data-zoom]").forEach((b) =>
    b.addEventListener("click", () => setFigZoom(figZoom * (b.dataset.zoom === "1" ? 1.5 : 1 / 1.5))));
  figStage.addEventListener("wheel", (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    setFigZoom(figZoom * Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
  }, { passive: false });
  // Pinch with two fingers; drag with one finger or the mouse.
  const figPts = new Map();
  let pinchDist = 0, dragFrom = null;
  figStage.addEventListener("pointerdown", (e) => {
    figPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    figStage.setPointerCapture(e.pointerId);
    if (figPts.size === 1) dragFrom = { x: e.clientX, y: e.clientY, l: figStage.scrollLeft, t: figStage.scrollTop };
    if (figPts.size === 2) { dragFrom = null; const [a, b] = [...figPts.values()]; pinchDist = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  figStage.addEventListener("pointermove", (e) => {
    if (!figPts.has(e.pointerId)) return;
    figPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (figPts.size === 2 && pinchDist) {
      e.preventDefault();
      const [a, b] = [...figPts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      setFigZoom(figZoom * (d / pinchDist), (a.x + b.x) / 2, (a.y + b.y) / 2);
      pinchDist = d;
    } else if (dragFrom) {
      figStage.scrollLeft = dragFrom.l - (e.clientX - dragFrom.x);
      figStage.scrollTop = dragFrom.t - (e.clientY - dragFrom.y);
    }
  });
  const figUp = (e) => {
    figPts.delete(e.pointerId);
    if (figPts.size < 2) pinchDist = 0;
    // After a pinch, the finger left on the screen carries on dragging.
    const rest = [...figPts.values()][0];
    dragFrom = rest ? { x: rest.x, y: rest.y, l: figStage.scrollLeft, t: figStage.scrollTop } : null;
  };
  figStage.addEventListener("pointerup", figUp);
  figStage.addEventListener("pointercancel", figUp);
  window.addEventListener("resize", () => { if (figDialog.open) setFigZoom(figZoom); });
  figDialog.addEventListener("close", () => { figStage.innerHTML = ""; figSvg = null; figPts.clear(); });

  // Dialogs close on a click outside their box.
  for (const d of [searchDialog, helpDialog, filmDialog, figDialog]) {
    d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
  }

  // A one-time, non-blocking tip pointing new users to the guide.
  const firstTip = $("#first-tip");
  function showFirstTip() {
    let seen = true;
    try { seen = !!localStorage.getItem("guideSeen"); } catch (e) {}
    firstTip.hidden = seen;
  }
  function hideFirstTip(remember) {
    firstTip.hidden = true;
    if (remember) try { localStorage.setItem("guideSeen", "1"); } catch (e) {}
  }
  $("[data-tip-guide]", firstTip).addEventListener("click", openHelp);
  $("[data-tip-close]", firstTip).addEventListener("click", () => hideFirstTip(true));

  // ---------- home ----------
  // Every region as a card (picture, what it covers, your progress), the films,
  // and the region you were last in. Shown when the address has no region.
  const home = $("#home");
  const meta = window.ANATOMY.meta || {};
  function bestScores() {
    try { return JSON.parse(localStorage.getItem("quizBest")) || {}; } catch (e) { return {}; }
  }
  const namedIn = (id) => Object.values(progress()[id] || {}).filter(known).length;
  const thumb = (id) => `<img src="icons/regions/${id}.webp" alt="" loading="lazy" decoding="async">`;

  function regionCard(entry, all, best) {
    const m = meta[entry.id] || { structures: 0, questions: 0, operations: [] };
    const named = Math.min(m.structures, Object.values(all[entry.id] || {}).filter(known).length);
    const score = best[entry.id];
    const progressHtml = named || score !== undefined
      ? `<span class="home-progress" title="Structures you have named correctly in the model quizzes">
           <span class="home-bar"><span style="width:${m.structures ? Math.round((named / m.structures) * 100) : 0}%"></span></span>
           <span>${named} of ${m.structures} named${score !== undefined ? ` · quiz ${score}/${m.questions}` : ""}</span>
         </span>`
      : "";
    return `<a class="home-card" href="#${entry.id}">
      <span class="home-thumb">${thumb(entry.id)}${m.film ? `<span class="home-badge">▶ Film</span>` : ""}</span>
      <span class="home-card-body">
        <strong>${esc(entry.title)}</strong>
        <span class="muted">${esc(entry.blurb || "")}</span>
        <span class="home-meta muted">${m.structures} structures${m.traced ? ` · ${m.traced} traced` : ""}</span>
        ${progressHtml}
      </span>
    </a>`;
  }

  function renderHome() {
    const all = progress(), best = bestScores();
    const metas = catalog.map((e) => meta[e.id]).filter(Boolean);
    const sum = (k) => metas.reduce((n, m) => n + m[k], 0);
    const films = catalog.filter((e) => meta[e.id] && meta[e.id].film);
    const named = catalog.reduce((n, e) => n + Math.min((meta[e.id] || {}).structures || 0, namedIn(e.id)), 0);
    let last = null;
    try { last = catalog.find((e) => e.id === localStorage.getItem("lastRegion")) || null; } catch (e) {}
    const lastMeta = last && meta[last.id];

    home.innerHTML = `
      ${caseCard()}
      <div class="home-hero">
        <div class="home-hero-text">
          <h2>The surgical anatomy of the head and neck, in 3D</h2>
          <p class="muted">Rotate each region, peel it layer by layer, trace nerves and vessels, step through the operations and test yourself.</p>
          <button type="button" class="home-search" data-home-search>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>
            <span>Search every region: nerve, artery, space, foramen…</span><kbd>/</kbd>
          </button>
          <p class="home-stats muted"><span><strong>${catalog.length}</strong> regions</span><span><strong>${sum("structures")}</strong> structures</span><span><strong>${sum("traced")}</strong> traced courses</span><span><strong>${metas.reduce((n, m) => n + m.operations.length, 0)}</strong> operations</span><span><strong>${films.length}</strong> films</span></p>
        </div>
        ${last ? `<a class="home-continue" href="#${last.id}">
          <span class="home-thumb">${thumb(last.id)}</span>
          <span class="home-card-body">
            <span class="home-eyebrow">Continue</span>
            <strong>${esc(last.title)}</strong>
            <span class="muted">${esc(last.blurb || "")}</span>
            ${named ? `<span class="home-meta muted">${named} of ${sum("structures")} structures named so far, across all regions</span>` : ""}
          </span>
          <span class="home-go" aria-hidden="true">→</span>
        </a>` : `<a class="home-continue" href="#${catalog[0].id}">
          <span class="home-thumb">${thumb(catalog[0].id)}</span>
          <span class="home-card-body">
            <span class="home-eyebrow">Start here</span>
            <strong>${esc(catalog[0].title)}</strong>
            <span class="muted">A small region with three nerves at risk: a good first one to explore.</span>
          </span>
          <span class="home-go" aria-hidden="true">→</span>
        </a>`}
      </div>

      ${films.length ? `<h3 class="home-heading">Operations on film <span class="muted">narrated, step by step on the model</span></h3>
      <div class="home-films">${films.map((e) => {
        const f = meta[e.id].film;
        return `<button type="button" class="home-film" data-home-film="${e.id}">
          <span class="home-poster"><img src="${esc(f.poster)}" alt="" loading="lazy" decoding="async" data-poster><span class="home-play" aria-hidden="true">▶</span><span class="home-length">${esc(f.length)}</span></span>
          <strong>${esc(f.title.replace(/ \(.*\)$/, ""))}</strong>
          <span class="muted">${esc(e.title)}</span>
        </button>`;
      }).join("")}</div>` : ""}

      ${(window.ANATOMY.groups || []).map((g) => {
        const cards = catalog.filter((e) => e.group === g.id);
        return cards.length ? `<h3 class="home-heading">${esc(g.title)}</h3><div class="home-grid">${cards.map((e) => regionCard(e, all, best)).join("")}</div>` : "";
      }).join("")}`;

    $("[data-home-search]", home).addEventListener("click", openSearch);
    home.querySelectorAll("[data-home-film]").forEach((b) =>
      b.addEventListener("click", () => openFilm(meta[b.dataset.homeFilm].film, meta[b.dataset.homeFilm].film.title))
    );
    // The installed apps don't carry the films: their posters come from the website.
    home.querySelectorAll("img[data-poster]").forEach((img) =>
      img.addEventListener("error", () => {
        if (!img.src.startsWith(SITE)) img.src = SITE + img.getAttribute("src");
        else img.hidden = true;
      })
    );
  }

  function showHome() {
    loadSeq++; // a region still loading must not open behind the home screen
    $("#viewer-loading").hidden = true;
    stopPhoto();
    if (state.region && state.tab === "surgery") exitWalkthrough();
    filmDialog.open && filmDialog.close();
    renderHome();
    home.hidden = false;
    document.body.classList.add("at-home");
    select.value = "";
    $("#region-subtitle").textContent = "Interactive 3D atlas";
    if (location.hash.length > 1) history.pushState(null, "", location.pathname + location.search);
    window.scrollTo(0, 0);
  }
  function hideHome() {
    if (home.hidden) return;
    home.hidden = true;
    document.body.classList.remove("at-home");
  }

  // Left open overnight: a new day brings a new case.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    const card = $(".case-today", home);
    if (!home.hidden && card && Number(card.dataset.day) !== today()) renderHome();
    syncReminders();
  });
  syncReminders();
  // Tapping a reminder opens its case, also when that starts the app.
  if (reminders) reminders.addListener("localNotificationActionPerformed", (e) => openCase(e.notification?.extra?.case));

  if (canCache) navigator.serviceWorker.register("sw.js").catch(() => {});

  // Android's back button: close what is open, step out of a structure, then go
  // home. False when already home with nothing open: the app then goes to the
  // background, as Android apps do.
  function goBack() {
    if (document.fullscreenElement) return document.exitFullscreen(), true;
    const dialog = document.querySelector("dialog[open]");
    if (dialog) return dialog.close(), true;
    if (!home.hidden) return false;
    if (photo) return stopPhoto(), true;
    if (state.case && state.tab !== "case") return openCase(state.case.id), true; // reading notes during a case
    const out = state.tab === "structures" && document.querySelector("#panel-body [data-back], #panel-body [data-dissect-exit]");
    if (out) return out.click(), true;
    showHome();
    return true;
  }
  const nativeApp = window.Capacitor?.Plugins?.App; // only in the Android app
  if (nativeApp) nativeApp.addListener("backButton", () => { if (!goBack()) nativeApp.minimizeApp(); });

  if (parseHash()[0] === "case") openCase(parseHash()[1]);
  else if (parseHash()[0]) loadRegion(...parseHash());
  else showHome();
})();
