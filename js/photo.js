// Path-traced "Render" of the current view (three-gpu-pathtracer, MIT):
// light is traced bouncing between the structures, so shadows are soft,
// crevices darken by themselves and wet surfaces reflect a studio of soft
// boxes. The image refines while it stays on screen; moving the model starts
// it again. The libraries load only the first time a render is asked for.

(function () {
  const LIBS = ["vendor/three-mesh-bvh.js", "vendor/three-gpu-pathtracer.js"];
  let loading = null;

  // three-gpu-pathtracer's browser build takes FullScreenQuad from the global
  // THREE (it lives in three's examples, not in three.min.js): the same
  // class, from three/examples/jsm/postprocessing/Pass.js. It also reads
  // the scene's background and environment rotations, added in three r162.
  function shimThree() {
    for (const k of ["backgroundRotation", "environmentRotation"]) {
      if (k in THREE.Scene.prototype || k in new THREE.Scene()) continue;
      Object.defineProperty(THREE.Scene.prototype, k, {
        get() { return this["_" + k] || (this["_" + k] = new THREE.Euler()); },
        set(v) { this["_" + k] = v; },
        configurable: true
      });
    }
    if (THREE.FullScreenQuad) return;
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
    THREE.FullScreenQuad = class {
      constructor(material) { this._mesh = new THREE.Mesh(geometry, material); }
      dispose() {}
      render(renderer) { renderer.render(this._mesh, camera); }
      get material() { return this._mesh.material; }
      set material(m) { this._mesh.material = m; }
    };
  }

  function load() {
    if (loading) return loading;
    shimThree();
    loading = LIBS.reduce((p, src) => p.then(() => new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error("Could not load " + src));
      document.head.appendChild(s);
    })), Promise.resolve()).catch((e) => { loading = null; throw e; }); // allow a retry
    return loading;
  }

  // A photographic studio as an environment, in the camera's frame so it turns
  // with the view: a large soft box above and to the left, a smaller fill on
  // the right, a rim light behind, dim warm walls and a floor bounce.
  function studio() {
    const tex = new ThreePathTracer.ProceduralEquirectTexture(256, 128);
    const d = new THREE.Vector3();
    const boxes = [
      [new THREE.Vector3(-0.45, 0.65, 0.6).normalize(), 0.8, new THREE.Color(7.5, 7.1, 6.6)],
      [new THREE.Vector3(0.75, 0.15, 0.6).normalize(), 0.88, new THREE.Color(1.6, 1.75, 1.95)],
      [new THREE.Vector3(0.2, 0.5, -0.85).normalize(), 0.9, new THREE.Color(2.6, 2.6, 2.7)]
    ];
    tex.generationCallback = (polar, uv, coord, color) => {
      d.setFromSpherical(polar);
      const up = d.y * 0.5 + 0.5;
      color.setRGB(0.16 + 0.12 * up, 0.15 + 0.11 * up, 0.14 + 0.1 * up); // dim walls, lighter above
      for (const [dir, cos, c] of boxes) {
        const k = d.dot(dir);
        if (k > cos) color.lerp(c, Math.min(1, (k - cos) / 0.04)); // soft-edged panel
      }
    };
    tex.update();
    return tex;
  }

  // The path tracer's shader covers far more than these models use: textures,
  // lamps, fog, glass, thin films, camera blur. Windows graphics drivers took
  // minutes to compile all of it, and nothing can stop a compile once begun.
  // Cut the unused parts out before the first one starts.
  function slim(material) {
    const cuts = [
      [/if \( material\.\w*[mM]ap != - 1 \)/g, "if ( false )"], // textures
      [/if \( material\.fogVolume \)/g, "if ( false )"],
      [/if \( surf\.volumeParticle \)/g, "if ( false )"],
      [/\blights\.count\b/g, "0u"],
      [/if\( lightsDenom != 0\.0 && rand\( 5 \) < float\( 0u \) \/ lightsDenom \)/g, "if ( false )"],
      [/= material\.transmission;/g, "= 0.0;"],
      [/if \( transmissionWeight > 0\.0 && wi\.z < 0\.0 \)/g, "if ( false )"],
      [/wi = transmissionDirection\( wo, surf \);/g, "wi = wo;"],
      [/vec3 iridescenceF = evalIridescence\([^;]*;/g, ""],
      [/F = mix\( F, iridescenceF,\s+surf\.iridescence \);/g, ""]
    ];
    let text = material.fragmentShader;
    for (const [from, to] of cuts) {
      const next = text.replace(from, to);
      if (next === text) console.warn("Render: shader part not found, left in:", from.source);
      text = next;
    }
    material.fragmentShader = text;
    // Set at once: changed one by one, each would start another full compile.
    Object.assign(material.defines, { FEATURE_DOF: 0, FEATURE_FOG: 0 });
  }

  const ENOUGH = 500; // samples; more makes no visible difference and drains the battery

  class Photo {
    constructor(viewer, onProgress) {
      this.viewer = viewer;
      this.onProgress = onProgress;
      this.stopped = false;
    }

    async start() {
      await load();
      if (this.stopped) return; // closed while the libraries loaded
      const v = this.viewer;
      // Only what is on screen: visible structures, without pins, labels or traces.
      const scene = new THREE.Scene();
      for (const s of v.structures.values()) {
        if (!s.root.visible) continue;
        const copy = s.root.clone(true);
        copy.children.filter((o) => !o.visible).forEach((o) => copy.remove(o));
        copy.traverse((o) => {
          if (!o.isMesh || !o.material) return;
          // Baked occlusion would darken twice: path tracing finds it by itself.
          // On a copy: changing the model's own materials would recompile them all.
          if (o.material.vertexColors) {
            o.material = o.material.clone();
            o.material.vertexColors = false;
          }
        });
        scene.add(copy);
      }
      for (const x of v.extras) if (x.visible) scene.add(x.clone());
      scene.environment = this.env = studio();
      this.scene = scene;

      const pt = new ThreePathTracer.WebGLPathTracer(v.renderer);
      slim(pt._pathTracer.material);
      pt.bounces = 6;
      pt.filterGlossyFactor = 0.5;
      pt.minSamples = 1;
      pt.renderDelay = 0;
      pt.fadeDuration = 300;
      pt.tiles.set(2, 2);
      pt.renderScale = Math.min(1, 1.5 / Math.max(1, window.devicePixelRatio)); // phones: fewer pixels, faster
      pt.rasterizeScene = false; // the viewer itself draws until the first sample
      pt.setScene(scene, v.camera);
      // Compile in the background: drawing first would freeze the page. The shader
      // depends on where it draws, so set that target, or it is compiled twice.
      const target = v.renderer.getRenderTarget();
      v.renderer.setRenderTarget(pt._pathTracer._primaryTarget);
      pt._pathTracer._compileFunction();
      v.renderer.setRenderTarget(target);
      this.pt = pt;
      this.lastView = "";
      v.renderHook = () => this.frame();
    }

    frame() {
      const v = this.viewer, pt = this.pt;
      if (pt.isCompiling) { // the model stays live meanwhile
        this.onProgress(-1);
        return false;
      }
      v.labelLayer.hidden = true;
      const { radius, theta, phi } = v.spherical;
      const view = [radius, theta, phi, v.target.x, v.target.y, v.target.z, v.renderer.domElement.width].join();
      const moved = view !== this.lastView;
      if (this.finished && !moved && !this.saveAs && !document.hidden && !this.wasHidden) return true; // the picture stays up
      this.wasHidden = document.hidden; // drawn again on return: the screen may have been cleared
      v.render(true); // places the camera; draws nothing
      if (moved) {
        this.lastView = view;
        this.finished = pt.pausePathTracing = false;
        this.scene.environmentRotation.copy(v.camera.rotation);
        pt.updateCamera();
        pt.updateEnvironment();
      }
      pt.renderSample();
      const n = Math.floor(pt.samples);
      const name = this.saveAs;
      if (n >= ENOUGH || (name && n >= 1)) this.finished = pt.pausePathTracing = true;
      this.onProgress(n, this.finished);
      if (name && n >= 1) {
        this.saveAs = null;
        this.download(name);
      }
      return true;
    }

    // Save the image as it stands, on the page's background colour.
    download(name) {
      const src = this.viewer.renderer.domElement;
      const c = document.createElement("canvas");
      c.width = src.width;
      c.height = src.height;
      const g = c.getContext("2d");
      g.fillStyle = getComputedStyle(this.viewer.container).backgroundColor || "#f4f1ec";
      if (g.fillStyle === "rgba(0, 0, 0, 0)") g.fillStyle = getComputedStyle(document.body).backgroundColor;
      if (this.viewer.studio) g.fillStyle = "#1b1f23"; // the lifelike look's dark background
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(src, 0, 0);
      const data = c.toDataURL("image/png");
      const native = window.Capacitor?.Plugins;
      if (native?.Filesystem && native.Share) return this.share(native, name, data);
      const a = document.createElement("a");
      a.href = data;
      a.download = name;
      a.click();
    }

    // Android apps can't download from the page: hand the picture to the phone's
    // share sheet, to keep in Photos or Files or to send.
    async share({ Filesystem, Share }, name, data) {
      try {
        const file = await Filesystem.writeFile({ path: name, data: data.split(",")[1], directory: "CACHE" });
        await Share.share({ files: [file.uri], dialogTitle: "Save or send the image" });
      } catch (e) {
        if (/cancell?ed/i.test(e?.message || "")) return; // closed without choosing
        console.warn(e);
        this.onError && this.onError();
      }
    }

    stop() {
      this.stopped = true;
      const v = this.viewer;
      v.renderHook = null;
      v.labelLayer.hidden = false;
      v.dirty = true;
      try {
        this.pt && this.pt.dispose();
      } catch (e) {
        // A render stopped before its first sample has parts not yet made.
      }
      if (this.env) this.env.dispose();
      this.pt = this.scene = null;
    }
  }

  window.ANATOMY = window.ANATOMY || { regions: {} };
  window.ANATOMY.Photo = Photo;
})();
