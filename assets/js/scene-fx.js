/* =========================================================
   LIVING AMBIENT PIXEL-ART ENGINE (v4 — Distinct Per-Scene FX)
   Every scene (01..10) gets its own bespoke atmospheric FX:
     01 Blade Runner   : heavy neon rain, street steam, spinner searchlight
     02 LA Overpass    : rain, warm mist, headlight sweep, distant traffic streaks
     03 WarGames Lab   : indoor CRT phosphor sweep, dust motes, WOPR LEDs (no rain)
     04 Twin Pines     : light drizzle, sodium haze, blue flux-capacitor arc crackles
     05 Akira          : Neo-Tokyo crimson/cyan light-bike streaks + rain + beacons
     06 The Matrix     : cascading green pixel digital code rain + fine drizzle
     07 Ghostbusters   : Ecto-1 red/blue rotating siren sweep + rising ecto wisps
     08 The Thing      : horizontal blowing Antarctic blizzard snow + red distress beacon
     09 Poltergeist    : CRT TV snow static grain + VHS sync tear + blue flash bursts
     10 Twin Peaks     : rolling Pacific NW pine fog + drifting golden fireflies/moths
   ========================================================= */

const DEFAULT_FX_TUNE = {
  fireEmbers: 2.0,
  ledCore: 2.0,
  screenShimmer: 2.0,
  neonDip: 1.5,
  waterGlint: 1.5,
  steamPuffs: 2.0,
  presetAmbient: 1.5,
  fireBounce: 1.5,
  ledClusters: 1.8,
  laserBeams: 1.8
};
if (typeof window !== "undefined") {
  window.SetteeFxTune = Object.assign({}, DEFAULT_FX_TUNE, window.SetteeFxTune || {});
  // The one phone test for all scripts: narrow, or a phone on its side. Same query in styles.css, section 0.
  window.SETTEE_PHONE = window.matchMedia("(max-width: 768px), (max-height: 500px) and (pointer: coarse)");
}

class PixelSceneFX {
  constructor(headerCanvas, footerCanvas, emblemCanvas, incarCanvas) {
    this.hCanvas = headerCanvas;
    this.fCanvas = footerCanvas;
    this.eCanvas = emblemCanvas;
    this.cCanvas = incarCanvas;

    this.hCtx = headerCanvas.getContext("2d");
    this.fCtx = footerCanvas.getContext("2d");
    this.eCtx = emblemCanvas ? emblemCanvas.getContext("2d") : null;
    this.cCtx = incarCanvas ? incarCanvas.getContext("2d") : null;

    this.enabled = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.scene = null;
    this.t = 0;

    this.drops = [];
    this.ripples = [];
    this.mist = [];
    this.carDrops = [];
    this.taillights = [];
    this.woprLeds = [];
    this.bikeStreaks = [];
    this.matrixCols = [];
    this.ectoWisps = [];
    this.blizzard = [];
    this.fireflies = [];
    this.dustMotes = [];
    this.warmMotes = [];
    this.crtDust = [];
    this._sceneStars = [];
    this._sceneOceanGlints = [];
    this._sceneAccentRgb = "160, 215, 245";
    this._regionWaterColors = [];
    this._regionLaserColors = [];
    this._regionClusterCache = new Map();
    this._hasWaterRegion = false;
    this.headlightPhase = 0;
    this._transitionRaf = null;

    // 03 WarGames: pixel-locked server-rack LEDs mapped to the two right-hand racks in 03-wargames.jpg
    this.wargamesRackLeds = [
      // Left server rack
      { x: 0.6766, y: 0.3418, color: "72, 255, 148",  speed: 1.15, phase: 0.2, mode: "steady" },
      { x: 0.6975, y: 0.3540, color: "72, 255, 148",  speed: 3.40, phase: 1.7, mode: "activity" },
      { x: 0.7175, y: 0.3660, color: "255, 188, 76",  speed: 2.10, phase: 4.1, mode: "activity" },
      { x: 0.6781, y: 0.4030, color: "255, 78, 86",   speed: 0.85, phase: 0.9, mode: "pulse" },
      { x: 0.6980, y: 0.4150, color: "72, 255, 148",  speed: 4.35, phase: 2.6, mode: "activity" },
      { x: 0.7173, y: 0.3969, color: "72, 255, 148",  speed: 1.65, phase: 5.0, mode: "steady" },
      { x: 0.6755, y: 0.4316, color: "72, 255, 148",  speed: 2.95, phase: 3.3, mode: "activity" },
      { x: 0.7177, y: 0.4284, color: "72, 255, 148",  speed: 1.35, phase: 0.5, mode: "pulse" },
      { x: 0.6802, y: 0.5028, color: "72, 255, 148",  speed: 3.85, phase: 1.2, mode: "activity" },
      { x: 0.6915, y: 0.5108, color: "255, 188, 76",  speed: 0.95, phase: 2.9, mode: "steady" },
      // Right server rack
      { x: 0.7493, y: 0.3867, color: "72, 255, 148",  speed: 2.45, phase: 0.7, mode: "activity" },
      { x: 0.7710, y: 0.3995, color: "72, 255, 148",  speed: 1.05, phase: 3.8, mode: "steady" },
      { x: 0.7922, y: 0.4128, color: "255, 78, 86",   speed: 1.45, phase: 2.1, mode: "pulse" },
      { x: 0.7507, y: 0.4180, color: "255, 78, 86",   speed: 0.72, phase: 4.6, mode: "pulse" },
      { x: 0.7740, y: 0.4336, color: "255, 78, 86",   speed: 2.75, phase: 1.4, mode: "activity" },
      { x: 0.7489, y: 0.4486, color: "72, 255, 148",  speed: 4.10, phase: 5.3, mode: "activity" },
      { x: 0.7700, y: 0.4615, color: "255, 188, 76",  speed: 1.85, phase: 0.4, mode: "steady" },
      { x: 0.7907, y: 0.4753, color: "255, 78, 86",   speed: 1.20, phase: 3.1, mode: "pulse" },
      { x: 0.7756, y: 0.4961, color: "72, 255, 148",  speed: 3.25, phase: 2.2, mode: "activity" }
    ];

    this._imgLayout = null;
    this._footerLayout = null;
    this._footerImg = null;
    this._lightSprites = new Map();
    this.mapStrength = 1; // mapped-light strength; the review page's dial writes it
    this._stageImg = null;
    this._resizeObserver = null;
    this._footerObserver = null;
    this._footerVisible = false;
    this._started = false;
    this._rafId = null;
    this._lastLoopTs = 0;

    this._onResize = () => { if (this._started) this.resize(); };
    this._onImgLoad = () => this._invalidateImageLayout();

    const stageImg = this._getStageImage();
    if (stageImg) {
      this._stageImg = stageImg;
      stageImg.addEventListener("load", this._onImgLoad);
    }

    this.loop = this.loop.bind(this);
    const boot = () => this.start();
    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      window.requestIdleCallback(boot, { timeout: 1800 });
    } else if (typeof setTimeout !== "undefined") {
      setTimeout(boot, 600);
    } else {
      boot();
    }
  }

  start() {
    if (this._started) return;
    this._started = true;
    this.resize();
    this.initParticles();

    if (typeof window !== "undefined") {
      window.addEventListener("resize", this._onResize, { passive: true });
      window.addEventListener("orientationchange", this._onResize, { passive: true });
      if (window.visualViewport) {
        window.visualViewport.addEventListener("resize", this._onResize, { passive: true });
      }
    }

    if (typeof ResizeObserver !== "undefined") {
      this._resizeObserver = new ResizeObserver(() => this.resize());
      if (this.hCanvas && this.hCanvas.parentElement) {
        this._resizeObserver.observe(this.hCanvas.parentElement);
      }
      if (this.fCanvas && this.fCanvas.parentElement && this.fCanvas.parentElement !== (this.hCanvas && this.hCanvas.parentElement)) {
        this._resizeObserver.observe(this.fCanvas.parentElement);
      }
    }

    if (typeof IntersectionObserver !== "undefined" && this.fCanvas && this.fCanvas.parentElement) {
      this._footerObserver = new IntersectionObserver((entries) => {
        this._footerVisible = !!(entries[0] && entries[0].isIntersecting);
      }, { rootMargin: "200px 0px" });
      this._footerObserver.observe(this.fCanvas.parentElement);
    } else {
      this._footerVisible = true;
    }

    if (typeof requestAnimationFrame !== "undefined" && !this._rafId) {
      this._rafId = requestAnimationFrame(this.loop);
    }
  }

  destroy() {
    if (this._rafId && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    this.cancelTransition();
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
    if (typeof window !== "undefined") {
      window.removeEventListener("resize", this._onResize);
      window.removeEventListener("orientationchange", this._onResize);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", this._onResize);
      }
    }
    if (this._stageImg) {
      this._stageImg.removeEventListener("load", this._onImgLoad);
      this._stageImg = null;
    }
  }

  resize() {
    const dpr = Math.min((typeof window !== "undefined" && window.devicePixelRatio) || 1, 2);
    this.dpr = dpr;

    const prevHW = this.hW || 0;
    const prevHH = this.hH || 0;
    const prevFW = this.fW || 0;

    const hParent = this.hCanvas && this.hCanvas.parentElement;
    const fParent = this.fCanvas && this.fCanvas.parentElement;
    const hRect = hParent ? hParent.getBoundingClientRect() : { width: 1440, height: 420 };
    const fRect = fParent ? fParent.getBoundingClientRect() : { width: hRect.width || 1440, height: 140 };

    this.hW = Math.max(1, hRect.width || 1);
    this.hH = Math.max(1, hRect.height || 1);
    if (this.hCanvas) {
      const nw = Math.max(1, Math.round(this.hW * dpr));
      const nh = Math.max(1, Math.round(this.hH * dpr));
      if (this.hCanvas.width !== nw) this.hCanvas.width = nw;
      if (this.hCanvas.height !== nh) this.hCanvas.height = nh;
    }
    if (this.hCtx) {
      this.hCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    this.fW = Math.max(1, fRect.width || 1);
    this.fH = Math.max(1, fRect.height || 1);
    if (this.fCanvas) {
      const fw = Math.max(1, Math.round(this.fW * dpr));
      const fh = Math.max(1, Math.round(this.fH * dpr));
      if (this.fCanvas.width !== fw) this.fCanvas.width = fw;
      if (this.fCanvas.height !== fh) this.fCanvas.height = fh;
    }
    if (this.fCtx) {
      this.fCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    if (this.eCanvas) {
      this.eCanvas.width = 24;
      this.eCanvas.height = 24;
    }

    if (this.cCanvas) {
      this.cW = 240;
      this.cH = 135;
      this.cCanvas.width = this.cW;
      this.cCanvas.height = this.cH;
    }

    this._invalidateImageLayout();
    this._lightSprites.clear();

    // Rescale existing particle positions proportionally so orientation changes / address-bar
    // collapses / mobile hellobar toggles keep particles evenly distributed with zero drift.
    if (prevHW > 1 && prevHH > 1 && (prevHW !== this.hW || prevHH !== this.hH)) {
      const rx = this.hW / prevHW;
      const ry = this.hH / prevHH;
      const rescaleXY = (arr) => {
        if (!arr) return;
        for (let i = 0; i < arr.length; i++) {
          arr[i].x *= rx;
          if (typeof arr[i].y === "number") arr[i].y *= ry;
        }
      };
      rescaleXY(this.drops);
      rescaleXY(this.ectoWisps);
      rescaleXY(this.blizzard);
      rescaleXY(this.snowfall);
      rescaleXY(this.fireflies);
      rescaleXY(this.dustMotes);
      rescaleXY(this.warmMotes);
      rescaleXY(this.crtDust);
      if (this.mist) {
        for (let i = 0; i < this.mist.length; i++) {
          this.mist[i].x *= rx;
        }
      }
    }
    if (prevFW > 1 && prevFW !== this.fW) {
      const frx = this.fW / prevFW;
      if (this.taillights) {
        for (let i = 0; i < this.taillights.length; i++) this.taillights[i].x *= frx;
      }
      if (this.ripples) {
        for (let i = 0; i < this.ripples.length; i++) this.ripples[i].x *= frx;
      }
    }

    this.initMatrixCols();
  }

  initMatrixCols() {
    const s = this.imgScale();
    const colSpacing = Math.max(8, Math.round(10 * Math.max(0.7, s)));
    const count = Math.max(28, Math.floor((this.hW || 480) / colSpacing));
    this.matrixCols = Array.from({ length: count }, (_, i) => ({
      x: i * colSpacing + (i % 2),
      y: Math.random() * (this.hH || 240),
      vy: 0.6 + Math.random() * 1.4,
      len: 5 + Math.floor(Math.random() * 12),
      alpha: 0.14 + Math.random() * 0.24
    }));
  }

  initParticles() {
    const w = this.hW || 1440;
    const h = this.hH || 420;
    const fw = this.fW || w;

    this.drops = Array.from({ length: 160 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      len: 5 + Math.random() * 8,
      vy: 2.0 + Math.random() * 2.4,
      vx: -0.42 - Math.random() * 0.28,
      alpha: 0.14 + Math.random() * 0.24
    }));

    this.ripples = Array.from({ length: 18 }, () => ({
      x: Math.random() * fw,
      y: Math.random() * 48,
      r: Math.random() * 8,
      maxR: 5 + Math.random() * 10,
      speed: 0.06 + Math.random() * 0.07
    }));

    this.mist = Array.from({ length: 28 }, () => ({
      x: Math.random() * w,
      ny: Math.random(),
      w: 36 + Math.random() * 72,
      h: 5 + Math.random() * 10,
      vx: 0.08 + Math.random() * 0.18,
      alpha: 0.03 + Math.random() * 0.055
    }));

    this.taillights = Array.from({ length: 8 }, (_, i) => ({
      x: Math.random() * fw,
      y: 0.75 + (i % 4) * 0.05,
      vx: (i % 2 === 0 ? 0.65 : -0.5) * (0.7 + Math.random() * 0.6),
      len: 10 + Math.floor(Math.random() * 16),
      color: i % 2 === 0 ? "255, 58, 76" : "255, 195, 115"
    }));

    this.woprLeds = Array.from({ length: 64 }, () => ({
      phase: Math.random() * Math.PI * 2,
      speed: 0.6 + Math.random() * 2.4,
      amber: Math.random() > 0.78
    }));

    // 05 Akira: curved light-ribbon pulses flowing along the red taillight arc behind the bike
    this.bikePulses = Array.from({ length: 14 }, (_, i) => ({
      offset: (i % 5 - 2) * 0.0085,
      t: Math.random(),
      speed: 0.34 + Math.random() * 0.28,
      len: 0.14 + Math.random() * 0.16,
      hot: i % 3 === 0,
      alpha: 0.36 + Math.random() * 0.42
    }));

    // 06 Matrix: moody alley grate steam wisps
    this.alleySteam = Array.from({ length: 14 }, () => ({
      x: 0.36 + Math.random() * 0.10,
      y: Math.random(),
      vy: 0.10 + Math.random() * 0.12,
      w: 14 + Math.random() * 22,
      h: 4 + Math.random() * 5,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.04 + Math.random() * 0.06
    }));

    // 07 Ghostbusters: eerie rising ecto-plasma wisps
    this.ectoWisps = Array.from({ length: 18 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vy: 0.22 + Math.random() * 0.32,
      phase: Math.random() * Math.PI * 2,
      size: 2 + Math.floor(Math.random() * 3),
      alpha: 0.16 + Math.random() * 0.24
    }));

    // 08 The Thing: multi-depth horizontal blowing Antarctic blizzard snow
    this.blizzard = Array.from({ length: 280 }, (_, i) => {
      const near = i % 4 === 0;
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: near ? (3.8 + Math.random() * 3.4) : (1.5 + Math.random() * 2.3),
        vy: near ? (0.85 + Math.random() * 1.15) : (0.4 + Math.random() * 0.75),
        len: near ? (4 + Math.floor(Math.random() * 5)) : (2 + Math.floor(Math.random() * 2)),
        size: near ? 2 : 1,
        alpha: near ? (0.48 + Math.random() * 0.42) : (0.22 + Math.random() * 0.30)
      };
    });

    // Runtime `snow` preset: gentle falling snow, two depths (near = bigger/brighter/faster)
    this.snowfall = Array.from({ length: 220 }, (_, i) => {
      const near = i % 3 === 0;
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vy: near ? (0.55 + Math.random() * 0.35) : (0.22 + Math.random() * 0.22),
        sway: near ? (0.35 + Math.random() * 0.3) : (0.15 + Math.random() * 0.2),
        phase: Math.random() * Math.PI * 2,
        size: near ? 2 : 1,
        alpha: near ? (0.55 + Math.random() * 0.35) : (0.28 + Math.random() * 0.25)
      };
    });

    // 10 Twin Peaks: drifting golden fireflies / diner moths
    this.fireflies = Array.from({ length: 24 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.28,
      vy: (Math.random() - 0.5) * 0.18,
      phase: Math.random() * Math.PI * 2,
      speed: 1.2 + Math.random() * 2.0,
      warm: Math.random() > 0.25
    }));

    // 03 WarGames: floating dust motes in CRT glow
    this.dustMotes = Array.from({ length: 34 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.10,
      vy: -0.05 - Math.random() * 0.10,
      phase: Math.random() * Math.PI * 2
    }));

    // Preset ambient: sparse drifting warm motes + ultra-faint CRT dust
    this.warmMotes = Array.from({ length: 22 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.08,
      vy: -0.04 - Math.random() * 0.09,
      phase: Math.random() * Math.PI * 2,
      speed: 0.9 + Math.random() * 1.4,
      size: Math.random() > 0.72 ? 2 : 1
    }));

    this.crtDust = Array.from({ length: 20 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.07,
      vy: -0.03 - Math.random() * 0.07,
      phase: Math.random() * Math.PI * 2,
      speed: 1.1 + Math.random() * 1.3
    }));

    this.carDrops = Array.from({ length: 45 }, () => ({
      x: Math.random() * 192,
      y: Math.random() * 108,
      r: Math.random() > 0.7 ? 2 : 1,
      vy: 0.08 + Math.random() * 0.22
    }));

    this.initMatrixCols();
  }

  setScene(sceneConfig) {
    this.scene = sceneConfig;
    this._invalidateImageLayout();
    this._buildSceneFxCache(sceneConfig);
  }

  _tune(key) {
    const t = (typeof window !== "undefined" && window.SetteeFxTune) || DEFAULT_FX_TUNE;
    const v = t[key];
    return (typeof v === "number" && Number.isFinite(v) && v >= 0) ? v : 1;
  }

  _parseHexRgb(hex, fallback) {
    if (typeof hex !== "string") return fallback;
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return fallback;
    const n = parseInt(m[1], 16);
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
  }

  _buildSceneFxCache(sc) {
    this._sceneStars = [];
    this._sceneOceanGlints = [];
    this._regionWaterColors = [];
    this._regionLaserColors = [];
    this._regionClusterCache.clear();
    this._hasWaterRegion = false;
    this._sceneAccentRgb = this._parseHexRgb(sc && sc.accent, "160, 215, 245");
    if (!sc) return;

    // Deterministic FNV-1a seed from scene slug/id (computed once per scene switch)
    const key = String(sc.slug || sc.id || "scene");
    let h = 0x811c9dc5;
    for (let i = 0; i < key.length; i++) {
      h ^= key.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    const nextRand = () => {
      h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
      return h / 0x100000000;
    };

    for (let i = 0; i < 18; i++) {
      this._sceneStars.push({
        x: 0.03 + nextRand() * 0.94,
        y: 0.04 + nextRand() * 0.30,
        phase: nextRand() * Math.PI * 2,
        speed: 0.65 + nextRand() * 1.45,
        size: nextRand() > 0.78 ? 2 : 1,
        warm: nextRand() > 0.72
      });
    }

    for (let i = 0; i < 14; i++) {
      this._sceneOceanGlints.push({
        x: 0.05 + nextRand() * 0.90,
        y: 0.68 + nextRand() * 0.27,
        w: 5 + Math.floor(nextRand() * 14),
        phase: nextRand() * Math.PI * 2,
        speed: 0.8 + nextRand() * 1.4
      });
    }

    const regions = Array.isArray(sc.mapRegions) ? sc.mapRegions : [];
    const lights = Array.isArray(sc.mapLights) ? sc.mapLights : [];
    for (let i = 0; i < regions.length; i++) {
      const reg = regions[i];
      if (!reg || !Array.isArray(reg.box)) {
        this._regionWaterColors.push(this._sceneAccentRgb);
        this._regionLaserColors.push(this._sceneAccentRgb);
        continue;
      }
      if (reg.kind === "water") {
        this._hasWaterRegion = true;
        const rcx = (reg.box[0] + reg.box[2]) * 0.5;
        const rcy = (reg.box[1] + reg.box[3]) * 0.5;
        let bestColor = this._sceneAccentRgb;
        let bestDist = Infinity;
        for (let j = 0; j < lights.length; j++) {
          const L = lights[j];
          const d = (L.x - rcx) * (L.x - rcx) + (L.y - rcy) * (L.y - rcy);
          if (d < bestDist && L.color) {
            bestDist = d;
            bestColor = L.color;
          }
        }
        this._regionWaterColors.push(bestColor);
        this._regionLaserColors.push(this._sceneAccentRgb);
      } else if (reg.kind === "laser") {
        const mx = (reg.box[0] + reg.box[2]) * 0.5;
        const my = (reg.box[1] + reg.box[3]) * 0.5;
        let bestColor = this._sceneAccentRgb;
        let bestDist = 0.09; // within 0.30 normalized radius
        for (let j = 0; j < lights.length; j++) {
          const L = lights[j];
          if (!L.color) continue;
          const dm = (L.x - mx) * (L.x - mx) + (L.y - my) * (L.y - my);
          const d1 = (L.x - reg.box[0]) * (L.x - reg.box[0]) + (L.y - reg.box[1]) * (L.y - reg.box[1]);
          const d2 = (L.x - reg.box[2]) * (L.x - reg.box[2]) + (L.y - reg.box[3]) * (L.y - reg.box[3]);
          const d = Math.min(dm, d1, d2);
          if (d < bestDist) {
            bestDist = d;
            bestColor = L.color;
          }
        }
        this._regionWaterColors.push(this._sceneAccentRgb);
        this._regionLaserColors.push(bestColor);
      } else {
        this._regionWaterColors.push(this._sceneAccentRgb);
        this._regionLaserColors.push(this._sceneAccentRgb);
      }
    }
  }

  /* Deterministically seed 12-22 pinpoint LEDs for a `led_cluster` (C) region box.
     Cached per scene + region geometry so per-frame drawing has zero allocations. */
  _getClusterLeds(regIndex, reg) {
    const slug = (this.scene && (this.scene.slug || this.scene.id)) || "scene";
    const key = `${slug}|${regIndex}|${reg.box[0]},${reg.box[1]},${reg.box[2]},${reg.box[3]}`;
    const cached = this._regionClusterCache.get(key);
    if (cached) return cached;
    if (this._regionClusterCache.size >= 64) this._regionClusterCache.clear();

    let h = 0x811c9dc5;
    for (let i = 0; i < key.length; i++) {
      h ^= key.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    const nextRand = () => {
      h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
      return h / 0x100000000;
    };

    const rcx = (reg.box[0] + reg.box[2]) * 0.5;
    const rcy = (reg.box[1] + reg.box[3]) * 0.5;
    const lights = (this.scene && Array.isArray(this.scene.mapLights)) ? this.scene.mapLights : [];
    let nearColor = null;
    let bestDist = 0.08;
    for (let j = 0; j < lights.length; j++) {
      const L = lights[j];
      if (!L.color) continue;
      const d = (L.x - rcx) * (L.x - rcx) + (L.y - rcy) * (L.y - rcy);
      if (d < bestDist) {
        bestDist = d;
        nearColor = L.color;
      }
    }

    const palette = ["255, 188, 76", "72, 238, 255", "255, 76, 88", "235, 248, 255", "72, 255, 148"];
    const count = 12 + Math.floor(nextRand() * 11); // 12..22 LEDs
    const cols = Math.max(3, Math.round(Math.sqrt(count * 1.4)));
    const rows = Math.max(2, Math.ceil(count / cols));
    const leds = [];
    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const rx = Math.min(0.95, Math.max(0.05, (col + 0.25 + nextRand() * 0.5) / cols));
      const ry = Math.min(0.95, Math.max(0.05, (row + 0.25 + nextRand() * 0.5) / rows));
      const useNear = nearColor && nextRand() < 0.45;
      const color = useNear ? nearColor : palette[Math.floor(nextRand() * palette.length)];
      leds.push({
        rx,
        ry,
        color,
        speed: 0.9 + nextRand() * 3.6,
        phase: nextRand() * Math.PI * 2,
        mode: i % 3, // 0=activity blink, 1=pulse, 2=steady-with-dip
        big: nextRand() > 0.72
      });
    }
    this._regionClusterCache.set(key, leds);
    return leds;
  }

  setEnabled(val) {
    this.enabled = val;
    if (!val) {
      if (this.hCtx) this.hCtx.clearRect(0, 0, this.hW, this.hH);
      if (this.fCtx) this.fCtx.clearRect(0, 0, this.fW, this.fH);
    }
  }

  // Hit stop: the scene effects hold their last drawn frame for ms (a live blip landing). Transitions run on
  // their own loop and are not held.
  hitStop(ms) {
    if (typeof performance === "undefined") return;
    this._holdUntil = performance.now() + ms;
  }

  loop(ts) {
    this._rafId = requestAnimationFrame(this.loop);
    if (typeof document !== "undefined" && document.hidden) return;
    if (ts && this._holdUntil && ts < this._holdUntil) return;
    const isMobile = typeof window !== "undefined" && window.SETTEE_PHONE.matches;
    const minStep = isMobile ? 42 : 16;
    if (ts && this._lastLoopTs && (ts - this._lastLoopTs) < minStep) return;
    this._lastLoopTs = ts || 0;
    this.t += isMobile ? 0.032 : 0.016;
    if (this.scene) {
      if (this.enabled) {
        this.drawHeader();
        if (this._footerVisible) this.drawFooter();
        if (this.cCtx && !this.cCanvas.closest(".hidden")) {
          this.drawInCar();
        }
      }
      if (this.eCtx && this._footerVisible) this.drawEmblem();
    }
  }

  _getStageImage() {
    if (this._stageImg && this._stageImg.isConnected !== false) return this._stageImg;
    const parent = this.hCanvas && this.hCanvas.parentElement;
    if (parent && typeof parent.querySelector === "function") {
      const img = parent.querySelector("#header-backdrop, #hero-bg-img, .scene-backdrop");
      if (img) return img;
    }
    if (typeof document !== "undefined") {
      return document.getElementById("header-backdrop") || document.getElementById("hero-bg-img") || null;
    }
    return null;
  }

  _invalidateImageLayout() {
    this._imgLayout = null;
    this._footerLayout = null;
    this._footerImg = null;
  }

  _parsePositionAxis(token, freeSpace, defaultRatio) {
    if (!token) return freeSpace * defaultRatio;
    const t = String(token).trim().toLowerCase();
    if (t === "left" || t === "top") return 0;
    if (t === "center") return freeSpace * 0.5;
    if (t === "right" || t === "bottom") return freeSpace;
    if (t.endsWith("%")) {
      const pct = parseFloat(t);
      return Number.isFinite(pct) ? freeSpace * (pct / 100) : freeSpace * defaultRatio;
    }
    if (t.endsWith("px")) {
      const px = parseFloat(t);
      return Number.isFinite(px) ? px : freeSpace * defaultRatio;
    }
    const num = parseFloat(t);
    return Number.isFinite(num) ? num : freeSpace * defaultRatio;
  }

  _getComputedObjectPosition(img) {
    let posStr = "";
    if (img) {
      if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
        try {
          posStr = window.getComputedStyle(img).objectPosition || "";
        } catch (_) {
          posStr = "";
        }
      }
      if (!posStr && img.style && img.style.objectPosition) {
        posStr = img.style.objectPosition;
      }
    }
    const parts = posStr.trim() ? posStr.trim().split(/\s+/) : [];
    return {
      tokenX: parts[0] || "",
      tokenY: parts.length > 1 ? parts[1] : (parts.length === 1 ? "50%" : "")
    };
  }

  _getImageLayout() {
    const w = this.hW || 1;
    const h = this.hH || 1;
    const img = this._getStageImage();
    const natW = (img && img.naturalWidth > 0) ? img.naturalWidth : 0;
    const natH = (img && img.naturalHeight > 0) ? img.naturalHeight : 0;
    const imgAspect = (natW > 0 && natH > 0) ? (natW / natH) : (16 / 9);

    if (
      this._imgLayout &&
      this._imgLayout.w === w &&
      this._imgLayout.h === h &&
      this._imgLayout.natW === natW &&
      this._imgLayout.natH === natH
    ) {
      return this._imgLayout;
    }

    const stageAspect = w / h;
    let drawW, drawH;
    if (stageAspect > imgAspect) {
      drawW = w;
      drawH = w / imgAspect;
    } else {
      drawH = h;
      drawW = h * imgAspect;
    }

    const { tokenX, tokenY } = this._getComputedObjectPosition(img);
    const ox = this._parsePositionAxis(tokenX, w - drawW, 0.5);
    const oy = this._parsePositionAxis(tokenY, h - drawH, 0.46);

    this._imgLayout = {
      w,
      h,
      natW,
      natH,
      imgAspect,
      drawW,
      drawH,
      ox,
      oy,
      scale: drawW / 1440
    };
    return this._imgLayout;
  }

  /* Actual rendered artwork scale relative to the 1440px desktop reference width.
     Used to scale pixel-locked FX (glows, K.I.T.T. scanner, WarGames LEDs, trails, etc.). */
  imgScale() {
    return this._getImageLayout().scale;
  }

  /* Map normalized artwork coordinates (ix, iy) to exact canvas CSS-pixel (x, y)
     matching the stage image's actual natural aspect ratio and computed object-position
     with CSS `object-fit: cover` at EVERY viewport aspect ratio and mobile crop! */
  imgToCanvas(ix, iy) {
    const layout = this._getImageLayout();
    return [layout.ox + ix * layout.drawW, layout.oy + iy * layout.drawH];
  }

  /* ---------- MAPPED LIGHTS (scene.mapLights, picture coordinates) ---------- */

  /* #footer-backdrop, looked up once and again only if it leaves the document. */
  _getFooterImage() {
    if (!this._footerImg || this._footerImg.isConnected === false) {
      this._footerImg = typeof document !== "undefined" ? document.getElementById("footer-backdrop") : null;
    }
    return this._footerImg;
  }

  /* object-fit: cover layout of #footer-backdrop on the footer canvas. 16:9 until the
     lazy-loaded picture has a natural size. Cached like the hero layout. */
  _getFooterLayout() {
    const map = typeof window !== "undefined" ? window.SetteeSceneMap : null;
    if (!map) return null;
    const w = this.fW || 1;
    const h = this.fH || 1;
    const img = this._getFooterImage();
    const natW = (img && img.naturalWidth > 0) ? img.naturalWidth : 0;
    const natH = (img && img.naturalHeight > 0) ? img.naturalHeight : 0;
    const c = this._footerLayout;
    if (c && c.w === w && c.h === h && c.natW === natW && c.natH === natH) return c;

    const imgAspect = (natW > 0 && natH > 0) ? (natW / natH) : (16 / 9);
    const { tokenX, tokenY } = this._getComputedObjectPosition(img);
    const isPx = (tok) => /px$/i.test(String(tok).trim());
    const posX = isPx(tokenX) ? 0.5 : this._parsePositionAxis(tokenX, 1, 0.5);
    const posY = isPx(tokenY) ? 0.8 : this._parsePositionAxis(tokenY, 1, 0.8);
    const layout = map.coverLayout(w, h, imgAspect, posX, posY);
    if (isPx(tokenX)) layout.ox = parseFloat(tokenX) || 0;
    if (isPx(tokenY)) layout.oy = parseFloat(tokenY) || 0;
    this._footerLayout = Object.assign(layout, { w, h, natW, natH });
    return this._footerLayout;
  }

  /* Ids 01-12 keep their hand-made effects and never get mapped lights. */
  _mapLightsAllowed() {
    const sc = this.scene;
    if (!sc || !Array.isArray(sc.mapLights) || sc.mapLights.length === 0) return false;
    const n = /^\d+$/.test(String(sc.id)) ? parseInt(sc.id, 10) : NaN;
    return !(n >= 1 && n <= 12);
  }

  /* Ids 01-12 keep their hand-made effects and never get mapped regions. */
  _mapRegionsAllowed() {
    const sc = this.scene;
    if (!sc || !Array.isArray(sc.mapRegions) || sc.mapRegions.length === 0) return false;
    const n = /^\d+$/.test(String(sc.id)) ? parseInt(sc.id, 10) : NaN;
    return !(n >= 1 && n <= 12);
  }

  /* True when the picture element currently shows this scene's image. Guards the
     transition window: the hero picture swaps before setScene() (384 ms later) and the
     footer picture at 272 ms, so lights are tied to the picture, not only to the scene. */
  _imgShowsScene(img) {
    const slug = this.scene && this.scene.slug;
    if (!img || !slug) return false;
    // URL contract: <cdn>/<slug>-<width>.webp (live) or local <path>/<slug>.jpg (preview).
    const src = img.currentSrc || img.src || "";
    return src.indexOf("/" + slug + "-") !== -1 || src.indexOf("/" + slug + ".") !== -1;
  }

  /* One small off-screen glow per shape + colour, painted once and stamped every frame.
     Cleared on resize(). "round": radial falloff. "rect": soft rectangle whose flat
     middle covers the inner 4/6 of the sprite (two gradients multiplied, no pixel loop). */
  _getLightSprite(shape, color) {
    const key = shape + "|" + color;
    let sprite = this._lightSprites.get(key);
    if (sprite) return sprite;
    if (typeof document === "undefined") return null;
    if (this._lightSprites.size >= 64) this._lightSprites.clear();
    const size = shape === "rect" ? 64 : 128;
    sprite = document.createElement("canvas");
    sprite.width = size;
    sprite.height = size;
    const g = sprite.getContext("2d");
    if (!g) return null;
    if (shape === "rect") {
      const gx = g.createLinearGradient(0, 0, size, 0);
      gx.addColorStop(0, `rgba(${color}, 0)`);
      gx.addColorStop(1 / 6, `rgba(${color}, 1)`);
      gx.addColorStop(5 / 6, `rgba(${color}, 1)`);
      gx.addColorStop(1, `rgba(${color}, 0)`);
      g.fillStyle = gx;
      g.fillRect(0, 0, size, size);
      const gy = g.createLinearGradient(0, 0, 0, size);
      gy.addColorStop(0, "rgba(0, 0, 0, 0)");
      gy.addColorStop(1 / 6, "rgba(0, 0, 0, 1)");
      gy.addColorStop(5 / 6, "rgba(0, 0, 0, 1)");
      gy.addColorStop(1, "rgba(0, 0, 0, 0)");
      g.globalCompositeOperation = "destination-in";
      g.fillStyle = gy;
      g.fillRect(0, 0, size, size);
    } else {
      const r = size / 2;
      const gr = g.createRadialGradient(r, r, 0, r, r, r);
      gr.addColorStop(0, `rgba(${color}, 1)`);
      gr.addColorStop(1, `rgba(${color}, 0)`);
      g.fillStyle = gr;
      g.fillRect(0, 0, size, size);
    }
    this._lightSprites.set(key, sprite);
    return sprite;
  }

  /* Firelight ambient wall-bounce & shadow flicker (0 extra bytes in sceneMaps!).
     Synced deterministically to the scene's F lights. Reuses cached radial sprite +
     low-alpha fillRect edge bands (zero per-frame gradient allocations). */
  _drawFireBounce(ctx, layout, w, h, strength, map, tuneBounce) {
    const lights = this.scene && this.scene.mapLights;
    if (!Array.isArray(lights) || lights.length === 0 || !(tuneBounce > 0)) return;
    let count = 0;
    let sumX = 0;
    let sumY = 0;
    let sumLevel = 0;
    let bounceColor = null;
    let leadPhase = 0;
    for (let i = 0; i < lights.length; i++) {
      const L = lights[i];
      if (!L || L.kind !== "F") continue;
      if (count === 0) {
        bounceColor = L.color || "255, 152, 64";
        leadPhase = L.phase || 0;
      }
      sumX += L.x;
      sumY += L.y;
      sumLevel += map.lightLevel("F", this.t, L.speed, L.phase);
      count++;
    }
    if (count === 0) return;

    const avgLevel = sumLevel / count; // ~0.6..1.0
    const breath = 0.5 + 0.5 * Math.sin(this.t * 1.35 + leadPhase);
    // Normalize organic flicker into 0..1
    const flickerNorm = Math.min(1, Math.max(0, (avgLevel - 0.62) / 0.36 * 0.72 + breath * 0.28));

    const cx = Math.min(w, Math.max(0, layout.ox + (sumX / count) * layout.drawW));
    const cy = Math.min(h, Math.max(0, layout.oy + (sumY / count) * layout.drawH));

    // 1. Subtle warm ambient wall-bounce wash (reuses cached round sprite, zero gradients)
    const sprite = this._getLightSprite("round", bounceColor);
    if (sprite) {
      const rad = Math.max(w * 0.44, h * 0.92);
      const washA = Math.min(0.22, (0.038 + 0.062 * flickerNorm) * strength * tuneBounce);
      if (washA > 0.004) {
        ctx.globalAlpha = washA;
        ctx.drawImage(sprite, cx - rad, cy - rad, rad * 2, rad * 2);
      }
    }

    // 2. Gently breathing dark-edge shadow flicker (pure low-alpha fillRect edge bands)
    ctx.globalAlpha = 1;
    const shadowA = Math.min(0.16, (0.022 + 0.044 * (1 - flickerNorm)) * strength * tuneBounce);
    if (shadowA > 0.004) {
      const bandX = Math.max(12, Math.round(w * 0.09));
      const bandY = Math.max(8, Math.round(h * 0.11));
      const leftBias = cx > w * 0.5 ? 1.15 : 0.75;
      const rightBias = cx <= w * 0.5 ? 1.15 : 0.75;
      // Outer + inner stepped bands for soft shadow falloff without gradient allocation
      const outer = `rgba(10, 5, 3, ${shadowA.toFixed(3)})`;
      const inner = `rgba(10, 5, 3, ${(shadowA * 0.45).toFixed(3)})`;
      const lw = Math.round(bandX * leftBias);
      const rw = Math.round(bandX * rightBias);
      ctx.fillStyle = outer;
      ctx.fillRect(0, 0, lw, h);
      ctx.fillRect(w - rw, 0, rw, h);
      ctx.fillRect(lw, 0, Math.max(0, w - lw - rw), Math.round(bandY * 0.7));
      ctx.fillRect(lw, h - bandY, Math.max(0, w - lw - rw), bandY);
      ctx.fillStyle = inner;
      ctx.fillRect(lw, 0, Math.round(lw * 0.75), h);
      ctx.fillRect(w - rw - Math.round(rw * 0.75), 0, Math.round(rw * 0.75), h);
    }
  }

  /* Stamp the scene's mapped lights through `layout` (picture -> canvas CSS px),
     plus subtle per-kind pixel-art micro-FX (fire embers, LED cores, screen shimmer, neon dip). */
  _drawMapLights(ctx, layout, w, h, strength, max) {
    const map = typeof window !== "undefined" ? window.SetteeSceneMap : null;
    if (!map || !ctx || !layout || !(strength > 0) || !this._mapLightsAllowed()) return;
    const prevAlpha = ctx.globalAlpha;
    const isMobile = w < 600;
    const scale = layout.drawW / 1440;
    const tuneFire = this._tune("fireEmbers");
    const tuneBounce = this._tune("fireBounce");
    const tuneLed = this._tune("ledCore");
    const tuneScreen = this._tune("screenShimmer");
    const tuneNeon = this._tune("neonDip");
    try {
      if (tuneBounce > 0) {
        this._drawFireBounce(ctx, layout, w, h, strength, map, tuneBounce);
      }
      const visible = map.pickVisible(this.scene.mapLights, layout, w, h, max);
      for (let i = 0; i < visible.length; i++) {
        const light = visible[i];
        const k = map.KIND[light.kind] || map.KIND.L;
        const level = map.lightLevel(light.kind, this.t, light.speed, light.phase);
        let a = k.alpha * level * strength;

        // Neon ballast micro-dip: occasional brief subtle voltage sag
        if (light.kind === "N" && tuneNeon > 0) {
          const dipWave = Math.sin(this.t * 3.7 + light.phase) * Math.sin(this.t * 11.3 + light.phase * 1.7);
          if (dipWave > 0.92) {
            a *= Math.max(0.55, 1 - 0.30 * Math.min(1.5, tuneNeon));
          }
        }
        if (!(a > 0)) continue;

        const sprite = this._getLightSprite(light.box ? "rect" : "round", light.color);
        if (!sprite) continue;

        let cx, cy, rad, bl, bt, bw, bh;
        if (light.box) {
          bl = layout.ox + light.box.l * layout.drawW;
          bt = layout.oy + light.box.t * layout.drawH;
          bw = (light.box.r - light.box.l) * layout.drawW;
          bh = (light.box.b - light.box.t) * layout.drawH;
          cx = bl + bw * 0.5;
          cy = bt + bh * 0.5;
          rad = Math.max(4, Math.min(bw, bh) * 0.5);
          // Rectangular box glow stays slightly softer so large boxes never wash out pixel art
          ctx.globalAlpha = Math.min(0.65, a * 0.85);
          ctx.drawImage(sprite, bl - bw * 0.25, bt - bh * 0.25, bw * 1.5, bh * 1.5);
        } else {
          rad = Math.max(2, light.r * layout.drawW * k.spread);
          cx = layout.ox + light.x * layout.drawW;
          cy = layout.oy + light.y * layout.drawH;
          ctx.globalAlpha = Math.min(1, a);
          ctx.drawImage(sprite, cx - rad, cy - rad, rad * 2, rad * 2);
        }

        // Per-kind subtle pixel-art micro-FX (pure fillRect, zero allocations/gradients)
        ctx.globalAlpha = 1;
        if (light.kind === "F" && tuneFire > 0) {
          // Subtle vertical flame-core wobble + 2-4 tiny rising warm pixel embers
          const pxSz = isMobile ? 1 : (scale > 0.7 ? 2 : 1);
          const wobbleY = Math.sin(this.t * light.speed * 1.9 + light.phase) * Math.max(1, Math.min(2.5, rad * 0.08));
          const coreA = Math.min(0.52, 0.26 * level * strength * tuneFire);
          ctx.fillStyle = `rgba(${light.color}, ${coreA.toFixed(3)})`;
          ctx.fillRect(Math.round(cx - pxSz * 0.5), Math.round(cy + wobbleY - pxSz * 0.5), pxSz, pxSz);

          const emberCount = isMobile ? 2 : (3 + (i & 1));
          const riseH = Math.max(12, Math.min(44, rad * 1.15));
          const driftW = Math.max(2, Math.min(10, rad * 0.22));
          for (let e = 0; e < emberCount; e++) {
            const prog = (this.t * (0.26 + e * 0.065) + light.phase * 0.31 + e * 0.37) % 1;
            const ex = Math.round(cx + Math.sin(this.t * 2.0 + light.phase + e * 2.3) * driftW + (e - 1) * 1.5);
            const ey = Math.round(cy - prog * riseH);
            if (ex < 0 || ex >= w || ey < 0 || ey >= h) continue;
            const ea = Math.min(0.68, Math.sin(prog * Math.PI) * 0.44 * strength * tuneFire);
            if (ea < 0.02) continue;
            ctx.fillStyle = e === 0
              ? `rgba(255, 214, 130, ${ea.toFixed(3)})`
              : `rgba(${light.color}, ${ea.toFixed(3)})`;
            const es = (e === 0 && !isMobile && prog < 0.55) ? 2 : 1;
            ctx.fillRect(ex, ey, es, es);
          }
        } else if ((light.kind === "B" || light.kind === "V") && tuneLed > 0) {
          // Crisp 1-2px pixel-locked LED core dot inside the soft halo (WarGames-style)
          const ledSz = isMobile ? 1 : (scale > 0.75 ? 2 : 1);
          const lx = Math.round(cx - ledSz * 0.5);
          const ly = Math.round(cy - ledSz * 0.5);
          const auraA = Math.min(0.32, 0.14 * level * strength * tuneLed);
          const coreBase = light.kind === "B" ? 0.68 : 0.52;
          const coreA = Math.min(0.92, coreBase * level * strength * tuneLed);
          ctx.fillStyle = `rgba(${light.color}, ${auraA.toFixed(3)})`;
          ctx.fillRect(lx - 1, ly - 1, ledSz + 2, ledSz + 2);
          ctx.fillStyle = `rgba(${light.color}, ${coreA.toFixed(3)})`;
          ctx.fillRect(lx, ly, ledSz, ledSz);
        } else if (light.kind === "S" && tuneScreen > 0) {
          // Subtle phosphor scanbar drifting inside the screen box or radius
          const sx = light.box ? bl : cx - Math.min(18, rad * 0.45);
          const sy = light.box ? bt : cy - Math.min(14, rad * 0.35);
          const sw = light.box ? bw : Math.min(36, rad * 0.9);
          const sh = light.box ? bh : Math.min(28, rad * 0.7);
          if (sw >= 3 && sh >= 3) {
            const prog = (this.t * 0.36 + light.phase * 0.25) % 1;
            const scanY = Math.round(sy + prog * sh);
            const scanA = Math.min(0.30, 0.14 * level * strength * tuneScreen);
            ctx.fillStyle = `rgba(${light.color}, ${scanA.toFixed(3)})`;
            ctx.fillRect(Math.round(sx), scanY, Math.max(2, Math.round(sw)), 1);
            // Faint secondary phosphor shimmer line
            if (Math.sin(this.t * 6.8 + light.phase) > 0.72) {
              const sy2 = Math.round(sy + ((prog + 0.47) % 1) * sh);
              ctx.fillStyle = `rgba(235, 250, 255, ${(scanA * 0.65).toFixed(3)})`;
              ctx.fillRect(Math.round(sx + sw * 0.1), sy2, Math.max(2, Math.round(sw * 0.8)), 1);
            }
          }
        } else if (light.kind === "N" && tuneNeon > 0) {
          // Crisp inner neon filament core highlight
          const filW = light.box
            ? Math.max(4, Math.min(24, Math.round(bw * 0.45)))
            : Math.max(3, Math.min(10, Math.round(rad * 0.28)));
          const filH = isMobile ? 1 : (scale > 0.85 ? 2 : 1);
          const filA = Math.min(0.42, 0.20 * level * strength * tuneNeon);
          ctx.fillStyle = `rgba(${light.color}, ${filA.toFixed(3)})`;
          ctx.fillRect(Math.round(cx - filW * 0.5), Math.round(cy - filH * 0.5), filW, filH);
        }
      }
    } catch (_) {
      // a bad light list must never stop the other effects: drop it for this scene
      if (this.scene) this.scene.mapLights = null;
    } finally {
      ctx.globalAlpha = prevAlpha;
    }
  }

  /* Draw region FX: water (W), steam (S), pinpoint LED clusters (C), and laser beams (R).
     Zero per-frame gradients; pure fillRect / stroke micro-FX. */
  _drawMapRegions(ctx, layout, w, h, strength) {
    if (!ctx || !layout || !(strength > 0) || !this._mapRegionsAllowed()) return;
    const regions = this.scene.mapRegions;
    const isMobile = w < 600;
    const scale = layout.drawW / 1440;
    const tuneWater = this._tune("waterGlint");
    const tuneSteam = this._tune("steamPuffs");
    const tuneLedCluster = this._tune("ledClusters");
    const tuneLaser = this._tune("laserBeams");
    if (tuneWater <= 0 && tuneSteam <= 0 && tuneLedCluster <= 0 && tuneLaser <= 0) return;

    for (let r = 0; r < regions.length; r++) {
      const reg = regions[r];
      if (!reg || !Array.isArray(reg.box)) continue;

      // Laser beams (R) use vector [x1, y1, x2, y2] which may be reversed or axis-aligned
      if (reg.kind === "laser") {
        if (tuneLaser <= 0) continue;
        const x1 = layout.ox + reg.box[0] * layout.drawW;
        const y1 = layout.oy + reg.box[1] * layout.drawH;
        const x2 = layout.ox + reg.box[2] * layout.drawW;
        const y2 = layout.oy + reg.box[3] * layout.drawH;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len < 3) continue;
        const minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
        const minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
        if (maxX < -12 || minX > w + 12 || maxY < -12 || minY > h + 12) continue;

        const rgb = this._regionLaserColors[r] || this._sceneAccentRgb;
        const hum = 0.80 + 0.14 * Math.sin(this.t * 4.6 + r * 1.73) + 0.06 * Math.sin(this.t * 13.7 + r * 2.9);
        const outerA = Math.min(0.32, 0.14 * hum * strength * tuneLaser);
        const midA = Math.min(0.58, 0.28 * hum * strength * tuneLaser);
        const coreA = Math.min(0.92, 0.56 * hum * strength * tuneLaser);

        ctx.save();
        ctx.lineCap = "round";
        // Outer glow stroke
        ctx.strokeStyle = `rgba(${rgb}, ${outerA.toFixed(3)})`;
        ctx.lineWidth = isMobile ? 3 : 5;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        // Mid bloom stroke
        ctx.strokeStyle = `rgba(${rgb}, ${midA.toFixed(3)})`;
        ctx.lineWidth = isMobile ? 1.5 : 2.2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        // Crisp 1px bright core
        ctx.strokeStyle = `rgba(255, 246, 252, ${coreA.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();

        // Faint animated shimmer / dust motes drifting along the beam
        const moteCount = isMobile ? 3 : 6;
        const nx = -dy / len;
        const ny = dx / len;
        for (let m = 0; m < moteCount; m++) {
          const prog = (this.t * (0.24 + (m % 3) * 0.09) + m / moteCount + r * 0.17) % 1;
          const jitter = Math.sin(this.t * 3.1 + m * 2.4 + r) * (isMobile ? 1.0 : 1.6);
          const mx = Math.round(x1 + dx * prog + nx * jitter);
          const my = Math.round(y1 + dy * prog + ny * jitter);
          if (mx < 0 || mx >= w || my < 0 || my >= h) continue;
          const ma = Math.min(0.65, 0.34 * Math.sin(prog * Math.PI) * strength * tuneLaser);
          if (ma < 0.02) continue;
          ctx.fillStyle = (m & 1) === 0
            ? `rgba(255, 248, 255, ${ma.toFixed(3)})`
            : `rgba(${rgb}, ${ma.toFixed(3)})`;
          ctx.fillRect(mx, my, 1, 1);
        }

        // Tiny twinkling 4-point pixel specular mirror glint at both endpoints
        for (let ep = 0; ep < 2; ep++) {
          const ex = Math.round(ep === 0 ? x1 : x2);
          const ey = Math.round(ep === 0 ? y1 : y2);
          if (ex < -6 || ex > w + 6 || ey < -6 || ey > h + 6) continue;
          const tw = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(this.t * (3.1 + ep * 1.15) + r * 2.3 + ep * 1.9));
          const arm = isMobile ? (tw > 0.72 ? 3 : 2) : Math.round(2 + tw * 3);
          const glintA = Math.min(0.88, 0.46 * tw * strength * tuneLaser);
          const haloA = Math.min(0.45, 0.24 * tw * strength * tuneLaser);
          ctx.fillStyle = `rgba(${rgb}, ${haloA.toFixed(3)})`;
          ctx.fillRect(ex - arm, ey, arm * 2 + 1, 1);
          ctx.fillRect(ex, ey - arm, 1, arm * 2 + 1);
          ctx.fillStyle = `rgba(255, 250, 255, ${glintA.toFixed(3)})`;
          const innerArm = Math.max(1, arm - 1);
          ctx.fillRect(ex - innerArm, ey, innerArm * 2 + 1, 1);
          ctx.fillRect(ex, ey - innerArm, 1, innerArm * 2 + 1);
        }
        continue;
      }

      const bx = layout.ox + reg.box[0] * layout.drawW;
      const by = layout.oy + reg.box[1] * layout.drawH;
      const bw = (reg.box[2] - reg.box[0]) * layout.drawW;
      const bh = (reg.box[3] - reg.box[1]) * layout.drawH;
      if (bw < 4 || bh < 3 || bx + bw < 0 || bx > w || by + bh < 0 || by > h) continue;

      if (reg.kind === "water" && tuneWater > 0) {
        const rgb = this._regionWaterColors[r] || this._sceneAccentRgb;
        const barCount = Math.min(isMobile ? 6 : 11, Math.max(4, Math.floor(bh / 4)));
        ctx.save();
        ctx.beginPath();
        ctx.rect(bx, by, bw, bh);
        ctx.clip();
        for (let i = 0; i < barCount; i++) {
          const frac = (i + 0.5) / barCount;
          const yOff = by + bh * (0.08 + frac * frac * 0.84);
          const seed = (i * 73 + r * 31) % 100;
          const xBase = bx + bw * (0.08 + (seed / 100) * 0.72);
          const drift = Math.sin(this.t * (0.85 + (i % 4) * 0.25) + i * 1.7 + r) * Math.min(10, bw * 0.08);
          const barW = Math.max(4, Math.round(bw * (0.09 + ((i * 29 + r * 13) % 100) / 500)));
          const barH = (!isMobile && frac > 0.62 && (i & 1) === 1) ? 2 : 1;
          const shimmer = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(this.t * (1.3 + (i % 5) * 0.32) + i * 2.13 + r));
          const a = Math.min(0.42, 0.19 * shimmer * strength * tuneWater);
          const rx = Math.round(xBase + drift);
          const ry = Math.round(yOff);
          ctx.fillStyle = `rgba(${rgb}, ${a.toFixed(3)})`;
          ctx.fillRect(rx, ry, barW, barH);
          if (shimmer > 0.78) {
            const specW = Math.max(2, Math.round(barW * 0.35));
            ctx.fillStyle = `rgba(235, 248, 255, ${(a * 0.55).toFixed(3)})`;
            ctx.fillRect(rx + Math.round((barW - specW) * 0.5), ry, specW, 1);
          }
        }
        ctx.restore();
      } else if (reg.kind === "steam" && tuneSteam > 0) {
        const puffCount = isMobile ? 4 : 7;
        ctx.save();
        ctx.beginPath();
        ctx.rect(bx, by, bw, bh);
        ctx.clip();
        for (let i = 0; i < puffCount; i++) {
          const prog = (this.t * (0.14 + (i % 3) * 0.04) + i / puffCount + r * 0.19) % 1;
          const lane = 0.16 + ((i * 61 + r * 23) % 68) / 100;
          const sway = Math.sin(this.t * 0.85 + i * 1.9 + r) * Math.min(8, bw * 0.10);
          const px = Math.round(bx + bw * lane + sway);
          const py = Math.round(by + bh * (0.94 - prog * 0.90));
          const grow = 0.75 + prog * 0.65;
          const pw = Math.max(4, Math.round(Math.min(18, bw * 0.14) * grow));
          const ph = Math.max(2, Math.round(Math.min(6, bh * 0.07) * grow));
          const a = Math.min(0.24, 0.13 * Math.sin(prog * Math.PI) * strength * tuneSteam);
          if (a < 0.015) continue;
          ctx.fillStyle = `rgba(215, 230, 245, ${a.toFixed(3)})`;
          ctx.fillRect(px - Math.round(pw * 0.5), py, pw, ph);
          ctx.fillStyle = `rgba(225, 238, 250, ${(a * 0.72).toFixed(3)})`;
          ctx.fillRect(px - Math.round(pw * 0.32), py - Math.max(1, Math.round(ph * 0.6)), Math.max(3, Math.round(pw * 0.64)), Math.max(1, Math.round(ph * 0.7)));
        }
        ctx.restore();
      } else if (reg.kind === "led_cluster" && tuneLedCluster > 0) {
        const leds = this._getClusterLeds(r, reg);
        const drawCount = isMobile ? Math.max(6, leds.length >> 1) : leds.length;
        for (let i = 0; i < drawCount; i++) {
          const led = leds[i];
          const lx = Math.round(bx + led.rx * bw);
          const ly = Math.round(by + led.ry * bh);
          if (lx < -2 || lx >= w + 2 || ly < -2 || ly >= h + 2) continue;
          let on;
          if (led.mode === 0) {
            const s1 = Math.sin(this.t * led.speed + led.phase);
            const s2 = Math.sin(this.t * (led.speed * 2.17) + led.phase * 1.6);
            on = (s1 * s2) > 0.10 ? 0.90 : 0.12;
          } else if (led.mode === 1) {
            on = 0.18 + 0.76 * (0.5 + 0.5 * Math.sin(this.t * led.speed + led.phase));
          } else {
            const dip = Math.sin(this.t * led.speed * 2.9 + led.phase) > 0.86;
            on = dip ? 0.22 : 0.78;
          }
          const coreA = Math.min(0.92, 0.54 * on * strength * tuneLedCluster);
          if (coreA < 0.02) continue;
          const sz = (!isMobile && led.big && scale > 0.75) ? 2 : 1;
          if (!isMobile && on > 0.55) {
            const auraA = Math.min(0.28, coreA * 0.28);
            ctx.fillStyle = `rgba(${led.color}, ${auraA.toFixed(3)})`;
            ctx.fillRect(lx - 1, ly - 1, sz + 2, sz + 2);
          }
          ctx.fillStyle = `rgba(${led.color}, ${coreA.toFixed(3)})`;
          ctx.fillRect(lx, ly, sz, sz);
        }
      }
    }
  }

  /* ---------- TOP HEADER: DISTINCT PER-SCENE LIVING FX ---------- */
  drawHeader() {
    const ctx = this.hCtx;
    if (!ctx) return;
    const w = this.hW, h = this.hH;
    ctx.clearRect(0, 0, w, h);

    const id = this.scene.id;
    const fx = this.scene.fx;
    const layout = this._getImageLayout();
    const s = layout.scale; // 1.0 at 1440px desktop, ~0.34 at 390x275 mobile
    const widthFactor = Math.min(1.25, Math.max(0.32, w / 1000));

    // 1. Breathing volumetric light glow / neon fluorescent hum & gentle ballast flicker
    //    (supports `imgSpace: true` so lights lock pixel-exact onto 16:9 artwork objects!)
    //    For Scene 15 (Terminator), override the mispositioned fast-strobing index.html glows
    //    with subtle, artwork-locked neon tube + time-portal glows (no flashing block on brick).
    const glows = id === "15"
      ? [
          { x: 0.325, y: 0.600, r: 0.22, color: "92, 210, 255", alpha: 0.14, speed: 1.9, phase: 0.0, flicker: false, imgSpace: true },
          { x: 0.772, y: 0.300, r: 0.18, color: "255, 62, 157", alpha: 0.12, speed: 1.4, phase: 1.1, flicker: false, imgSpace: true },
          { x: 0.861, y: 0.260, r: 0.18, color: "74, 224, 255", alpha: 0.12, speed: 1.6, phase: 2.4, flicker: false, imgSpace: true },
          { x: 0.465, y: 0.480, r: 0.12, color: "255, 62, 157", alpha: 0.10, speed: 1.3, phase: 3.5, flicker: false, imgSpace: true }
        ]
      : fx.glows;

    if (glows) {
      // Scene 04 (Twin Pines) sodium lamps & car lights should hum smoothly without harsh glitch drop-outs
      const allowStutter = id !== "04" && id !== "15";
      for (const g of glows) {
        const [cx, cy] = g.imgSpace ? this.imgToCanvas(g.x, g.y) : [w * g.x, h * g.y];
        const rad = g.imgSpace
          ? Math.max(10, 480 * s * g.r)
          : Math.max(10, Math.min(w, h) * g.r * 1.1);
        if (cx + rad < 0 || cx - rad > w || cy + rad < 0 || cy - rad > h) continue;
        const hum = 0.76 + 0.24 * Math.sin(this.t * g.speed + g.phase);
        const stutter = allowStutter && g.flicker && (Math.sin(this.t * 21.3 + g.phase) > 0.93 || Math.sin(this.t * 11.7 + g.phase * 1.9) > 0.96) ? 0.72 : 1.0;
        const alpha = Math.min(0.36, g.alpha * 1.45 * hum * stutter);
        const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, rad);
        grad.addColorStop(0, `rgba(${g.color}, ${alpha})`);
        grad.addColorStop(1, `rgba(${g.color}, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(Math.floor(cx - rad), Math.floor(cy - rad), Math.ceil(rad * 2), Math.ceil(rad * 2));
      }
    }

    // 1b. Mapped lights + region boxes (scene.mapLights / scene.mapRegions), unless footer-only
    if (!this.scene.mapFooterOnly && this._imgShowsScene(this._getStageImage())) {
      if (this._mapLightsAllowed()) {
        this._drawMapLights(ctx, layout, w, h, this.mapStrength, w < 600 ? 5 : 10);
      }
      if (this._mapRegionsAllowed()) {
        this._drawMapRegions(ctx, layout, w, h, this.mapStrength);
      }
    }

    // 1c. Subtle preset ambient micro-FX (stars, warm motes, ocean glint, CRT dust)
    const tuneAmb = this._tune("presetAmbient");
    if (tuneAmb > 0) {
      const isMob = w < 600;
      const isIndoor = this.scene.mapSetting === "in";
      if (fx.twinkleStars && !isIndoor && this._sceneStars.length) {
        const starCount = isMob ? Math.min(9, this._sceneStars.length) : this._sceneStars.length;
        for (let i = 0; i < starCount; i++) {
          const st = this._sceneStars[i];
          const sx = Math.round(st.x * w);
          const sy = Math.round(st.y * h);
          const tw = 0.20 + 0.80 * (0.5 + 0.5 * Math.sin(this.t * st.speed + st.phase));
          const a = Math.min(0.75, 0.38 * tw * tuneAmb);
          const sz = isMob ? 1 : st.size;
          ctx.fillStyle = st.warm
            ? `rgba(255, 240, 206, ${a.toFixed(3)})`
            : `rgba(226, 242, 255, ${a.toFixed(3)})`;
          ctx.fillRect(sx, sy, sz, sz);
        }
      }
      if (fx.warmMotes && this.warmMotes.length) {
        const moteCount = Math.min(this.warmMotes.length, isMob ? 10 : Math.max(12, Math.round(this.warmMotes.length * widthFactor)));
        const indoorMult = isIndoor ? 0.45 : 1;
        for (let i = 0; i < moteCount; i++) {
          const m = this.warmMotes[i];
          m.x += m.vx + Math.sin(this.t * 0.55 + m.phase) * 0.04;
          m.y += m.vy;
          if (m.y < -2) { m.y = h + 2; m.x = Math.random() * w; }
          if (m.x < 0) m.x = w;
          if (m.x > w) m.x = 0;
          const pulse = 0.5 + 0.5 * Math.sin(this.t * m.speed + m.phase);
          const a = Math.min(0.45, (0.07 + 0.14 * pulse) * indoorMult * tuneAmb);
          const sz = isMob ? 1 : m.size;
          ctx.fillStyle = `rgba(255, 202, 134, ${a.toFixed(3)})`;
          ctx.fillRect(Math.floor(m.x), Math.floor(m.y), sz, sz);
        }
      }
      if (fx.oceanGlint && !isIndoor && !this._hasWaterRegion && this._sceneOceanGlints.length) {
        const glintCount = isMob ? Math.min(7, this._sceneOceanGlints.length) : this._sceneOceanGlints.length;
        for (let i = 0; i < glintCount; i++) {
          const gl = this._sceneOceanGlints[i];
          const gx = Math.round(gl.x * w + Math.sin(this.t * 0.7 + gl.phase) * 3);
          const gy = Math.round(gl.y * h);
          const gw = Math.max(3, Math.round(gl.w * Math.max(0.5, s)));
          const sh = 0.5 + 0.5 * Math.sin(this.t * gl.speed + gl.phase);
          const a = Math.min(0.38, 0.18 * sh * sh * tuneAmb);
          ctx.fillStyle = `rgba(195, 232, 255, ${a.toFixed(3)})`;
          ctx.fillRect(gx, gy, gw, (!isMob && i % 3 === 0) ? 2 : 1);
        }
      }
      if (fx.crtDust && this.crtDust.length) {
        const dustCount = Math.min(this.crtDust.length, isMob ? 10 : Math.max(12, Math.round(this.crtDust.length * widthFactor)));
        const indoorMult = isIndoor ? 0.55 : 1;
        for (let i = 0; i < dustCount; i++) {
          const m = this.crtDust[i];
          m.x += m.vx + Math.sin(this.t * 0.6 + m.phase) * 0.035;
          m.y += m.vy;
          if (m.y < -2) { m.y = h + 2; m.x = Math.random() * w; }
          if (m.x < 0) m.x = w;
          if (m.x > w) m.x = 0;
          const pulse = 0.5 + 0.5 * Math.sin(this.t * m.speed + m.phase);
          const a = Math.min(0.32, (0.05 + 0.09 * pulse) * indoorMult * tuneAmb);
          ctx.fillStyle = `rgba(175, 238, 232, ${a.toFixed(3)})`;
          ctx.fillRect(Math.floor(m.x), Math.floor(m.y), 1, 1);
        }
      }
    }

    // 2. Scene 01 & 26: Hovering LAPD Spinner cruiser silhouette in upper-right fog casting a sweeping searchlight
    if (fx.searchlight) {
      const driftX = 0.83 + Math.sin(this.t * 0.26) * 0.055;
      const driftY = 0.14 + Math.cos(this.t * 0.42) * 0.018;
      const [ox, oy] = this.imgToCanvas(driftX, driftY);
      const u = Math.max(0.65, s * 1.45);
      const sweepAng = Math.sin(this.t * 0.48) * 0.46;
      const sweepThrow = Math.min(w * 0.55, 720 * s);
      const tx = ox + Math.sin(sweepAng - 0.52) * sweepThrow;
      const ty = h * 0.98;
      const topHalf = Math.max(1.2, 2.2 * u);
      const botHalf = Math.max(12, 32 * u);

      // Volumetric searchlight cone originating directly from the hovering cruiser's belly
      const grad = ctx.createLinearGradient(ox, oy + 2 * u, tx, ty);
      grad.addColorStop(0, "rgba(205, 244, 255, 0.26)");
      grad.addColorStop(0.55, "rgba(120, 220, 255, 0.09)");
      grad.addColorStop(1, "rgba(120, 220, 255, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ox - topHalf, oy + 2 * u);
      ctx.lineTo(ox + topHalf, oy + 2 * u);
      ctx.lineTo(tx + botHalf, ty);
      ctx.lineTo(tx - botHalf, ty);
      ctx.closePath();
      ctx.fill();

      // Tiny crisp pixel Spinner silhouette + blinking red/blue nav lights so the beam has a clear source
      const sx = Math.round(ox), sy = Math.round(oy);
      const px = Math.max(1, Math.round(u));
      ctx.fillStyle = "rgba(14, 18, 28, 0.92)";
      ctx.fillRect(sx - 6 * px, sy - 2 * px, 12 * px, 3 * px);
      ctx.fillRect(sx - 3 * px, sy - 3 * px, 6 * px, px);
      // Belly spotlight lens
      ctx.fillStyle = "rgba(235, 252, 255, 0.95)";
      ctx.fillRect(sx - px, sy + px, 2 * px, px);
      // Alternating subtle red/blue police wingtip nav lights
      const navRed = Math.sin(this.t * 5.2) > 0;
      ctx.fillStyle = navRed ? "rgba(255, 62, 92, 0.92)" : "rgba(56, 220, 255, 0.35)";
      ctx.fillRect(sx - 6 * px, sy - px, px, px);
      ctx.fillStyle = !navRed ? "rgba(56, 220, 255, 0.92)" : "rgba(255, 62, 92, 0.35)";
      ctx.fillRect(sx + 5 * px, sy - px, px, px);
    }

    // 3. Scene 07 & 23: Toned-down atmospheric Ecto-1 / cruiser alternating red/blue lightbar pulse
    if (fx.sirenSweep) {
      const phase = Math.sin(this.t * 2.1);
      const redA = Math.max(0, phase) * 0.11;
      const blueA = Math.max(0, -phase) * 0.12;
      const [rx, ry] = this.imgToCanvas(0.578, 0.556);
      const [bx, by] = this.imgToCanvas(0.552, 0.542);
      const rad = Math.max(24, layout.drawW * 0.24);
      if (redA > 0.01 && rx + rad >= 0 && rx - rad <= w) {
        const gR = ctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
        gR.addColorStop(0, `rgba(255, 55, 78, ${redA})`);
        gR.addColorStop(1, "rgba(255, 55, 78, 0)");
        ctx.fillStyle = gR;
        ctx.fillRect(Math.floor(rx - rad), Math.floor(ry - rad), Math.ceil(rad * 2), Math.ceil(rad * 2));
      }
      if (blueA > 0.01 && bx + rad >= 0 && bx - rad <= w) {
        const gB = ctx.createRadialGradient(bx, by, 2, bx, by, rad);
        gB.addColorStop(0, `rgba(70, 170, 255, ${blueA})`);
        gB.addColorStop(1, "rgba(70, 170, 255, 0)");
        ctx.fillStyle = gB;
        ctx.fillRect(Math.floor(bx - rad), Math.floor(by - rad), Math.ceil(rad * 2), Math.ceil(rad * 2));
      }
    }

    // 4. Blinking / flickering pixel lights (rooftop beacons, road lamps, skyscraper windows)
    //    Scene 03 (WarGames) skips the legacy generic blinks in index.html and renders tiny
    //    1px-2px server-rack LEDs locked directly onto the two right-hand racks via imgToCanvas.
    if (id === "03") {
      const ledSize = Math.max(1, Math.min(3, Math.round(2.1 * s)));
      const pad = Math.max(1, Math.round(1.1 * s));
      for (const led of this.wargamesRackLeds) {
        const [lx, ly] = this.imgToCanvas(led.x, led.y);
        const px = Math.round(lx);
        const py = Math.round(ly);
        if (px < -pad || px >= w + pad || py < -pad || py >= h + pad) continue;
        let on;
        if (led.mode === "activity") {
          const s1 = Math.sin(this.t * led.speed + led.phase);
          const s2 = Math.sin(this.t * (led.speed * 2.37) + led.phase * 1.7);
          on = (s1 * s2) > 0.12 ? 0.88 : 0.14;
        } else if (led.mode === "pulse") {
          on = 0.20 + 0.72 * (0.5 + 0.5 * Math.sin(this.t * led.speed + led.phase));
        } else {
          // Steady status LED with occasional brief read/write dip
          const dip = Math.sin(this.t * led.speed * 3.1 + led.phase) > 0.88;
          on = dip ? 0.28 : 0.78;
        }
        // Subtle 1px tight aura + crisp 1px-2px LED core (zero blocky halo)
        ctx.fillStyle = `rgba(${led.color}, ${(0.16 * on).toFixed(3)})`;
        ctx.fillRect(px - pad, py - pad, ledSize + pad * 2, ledSize + pad * 2);
        ctx.fillStyle = `rgba(${led.color}, ${(0.92 * on).toFixed(3)})`;
        ctx.fillRect(px, py, ledSize, ledSize);
      }
    } else if (fx.blinks) {
      for (const b of fx.blinks) {
        const wave = Math.sin(this.t * b.speed + b.phase);
        let on;
        if (b.flicker) {
          const dip = Math.sin(this.t * 23.1 + b.phase * 2.7) > 0.88 || Math.sin(this.t * 13.7 + b.phase) > 0.92;
          on = dip ? 0.22 : (0.72 + 0.28 * (0.5 + 0.5 * wave));
        } else {
          on = b.soft ? (0.20 + 0.80 * (0.5 + 0.5 * wave)) : (wave > 0.12 ? 1 : 0.08);
        }
        const [fxX, fxY] = b.imgSpace ? this.imgToCanvas(b.x, b.y) : [w * b.x, h * b.y];
        const bScale = b.imgSpace ? s : Math.max(0.45, Math.min(1.2, w / 1200));
        const sz = Math.max(1, Math.round((b.size || 2) * 1.35 * bScale));
        const halo = Math.max(1, Math.round(3.5 * bScale));
        const px = Math.round(fxX);
        const py = Math.round(fxY);
        if (px + sz + halo < 0 || px - halo > w || py + sz + halo < 0 || py - halo > h) continue;
        ctx.fillStyle = `rgba(${b.color}, ${0.28 * on})`;
        ctx.fillRect(px - halo, py - halo, sz + halo * 2, sz + halo * 2);
        ctx.fillStyle = `rgba(${b.color}, ${0.95 * on})`;
        ctx.fillRect(px, py, sz, sz);
      }
    }

    // 5. Drifting feathered mist / steam / pine fog (soft elliptical gradients — zero hard rectangular blocks)
    if (fx.mist) {
      const mistAmp = typeof fx.mist === "number" ? fx.mist : 1;
      const mistScale = Math.max(0.55, s * 1.35);
      const mistCount = Math.min(this.mist.length, Math.max(10, Math.round(this.mist.length * widthFactor)));
      for (let i = 0; i < mistCount; i++) {
        const m = this.mist[i];
        const mw = m.w * mistScale;
        const mh = m.h * mistScale;
        m.x += m.vx * (fx.blizzardSnow ? 3.5 : 1) * Math.max(0.65, s);
        if (m.x > w + mw) m.x = -mw;
        const my = h * (0.44 + m.ny * 0.52);
        const rx = mw * 0.65;
        const ry = Math.max(4, mh * 0.85);
        const a = Math.min(0.11, m.alpha * mistAmp * 0.72);
        ctx.save();
        ctx.translate(m.x + rx, my + ry);
        ctx.scale(1, ry / rx);
        const mg = ctx.createRadialGradient(0, 0, 1, 0, 0, rx);
        mg.addColorStop(0, `rgba(${fx.mistColor}, ${a})`);
        mg.addColorStop(1, `rgba(${fx.mistColor}, 0)`);
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 6. Diagonal pixel rain (wet scenes only)
    if (fx.rain > 0) {
      const count = Math.min(this.drops.length, Math.max(14, Math.floor(this.drops.length * fx.rain * widthFactor)));
      const dropPx = Math.max(1, Math.round(1.35 * s));
      const lenScale = Math.max(0.65, s * 1.15);
      const speedScale = Math.max(0.75, Math.min(1.2, s * 1.15));
      for (let i = 0; i < count; i++) {
        const d = this.drops[i];
        d.x += d.vx * speedScale;
        d.y += d.vy * speedScale;
        const dLen = d.len * lenScale;
        if (d.y > h + dLen) {
          d.y = -dLen;
          d.x = Math.random() * (w + 40);
        }
        if (d.x < -10) d.x = w + 10;

        ctx.fillStyle = `rgba(${fx.rainColor}, ${d.alpha})`;
        const steps = Math.max(3, Math.ceil(dLen));
        const slope = d.vx / d.vy;
        for (let k = 0; k < steps; k++) {
          ctx.fillRect(Math.floor(d.x + slope * k), Math.floor(d.y - k), dropPx, dropPx);
        }
      }
    }

    // 7. Scene 03: WarGames floating dust motes in CRT beam
    if (fx.dustMotes) {
      const moteCount = Math.min(this.dustMotes.length, Math.max(14, Math.round(this.dustMotes.length * widthFactor)));
      const moteSz = Math.max(1, Math.round(1.4 * s));
      for (let i = 0; i < moteCount; i++) {
        const m = this.dustMotes[i];
        m.x += m.vx + Math.sin(this.t * 0.7 + m.phase) * 0.05;
        m.y += m.vy;
        if (m.y < 0) { m.y = h; m.x = Math.random() * w; }
        if (m.x < 0) m.x = w;
        if (m.x > w) m.x = 0;
        const a = 0.15 + 0.25 * (0.5 + 0.5 * Math.sin(this.t * 1.9 + m.phase));
        ctx.fillStyle = `rgba(125, 255, 179, ${a})`;
        ctx.fillRect(Math.floor(m.x), Math.floor(m.y), moteSz, moteSz);
      }
    }

    // 8. Scene 04: Twin Pines flux-capacitor electric arc flickers + flash
    if (fx.fluxArcs) {
      const trigger = Math.sin(this.t * 9.3) * Math.sin(this.t * 2.9);
      if (trigger > 0.78) {
        const arcScale = Math.max(0.5, s);
        let ax = Math.floor(w * (0.56 + (Math.sin(this.t * 19) * 0.07)));
        let ay = Math.floor(h * 0.34);
        ctx.fillStyle = "rgba(110, 240, 255, 0.22)";
        ctx.fillRect(Math.floor(ax - 18 * arcScale), Math.floor(ay - 12 * arcScale), Math.ceil(40 * arcScale), Math.ceil(26 * arcScale));
        ctx.fillStyle = "rgba(200, 252, 255, 0.95)";
        const segSz = Math.max(1, Math.round(2 * arcScale));
        for (let seg = 0; seg < 12; seg++) {
          ax += Math.floor((Math.random() - 0.35) * 7 * arcScale);
          ay += Math.floor((Math.random() - 0.5) * 5 * arcScale);
          ctx.fillRect(ax, ay, segSz, segSz);
        }
      }
    }

    // 9. Scene 05: Akira curved red laser light trails mapped pixel-exact to the 16:9 overpass artwork
    if (fx.bikeStreaks) {
      // Cubic Bezier in original 16:9 artwork space:
      // P0 = bike tail (0.592, 0.554), P1 = lower bend (0.688, 0.486),
      // P2 = outer apex (0.742, 0.352), P3 = upper trail fade (0.698, 0.222)
      const pt = (u, off) => {
        const inv = 1 - u;
        const p0x = 0.592 + off * 0.35, p0y = 0.554 + off * 0.9;
        const p1x = 0.690 + off * 0.95, p1y = 0.486 + off * 0.55;
        const p2x = 0.742 + off * 1.0,  p2y = 0.352 + off * 0.35;
        const p3x = 0.698 + off * 0.65, p3y = 0.222;
        const ix = inv * inv * inv * p0x + 3 * inv * inv * u * p1x + 3 * inv * u * u * p2x + u * u * u * p3x;
        const iy = inv * inv * inv * p0y + 3 * inv * inv * u * p1y + 3 * inv * u * u * p2y + u * u * u * p3y;
        return this.imgToCanvas(ix, iy);
      };

      // Subtle breathing red aura directly over the painted taillight ribbon
      const auraPulse = 0.16 + 0.10 * Math.sin(this.t * 3.6);
      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = `rgba(255, 34, 70, ${auraPulse})`;
      ctx.lineWidth = Math.max(2.5, 16 * s);
      ctx.beginPath();
      for (let k = 0; k <= 28; k++) {
        const [px, py] = pt(k / 28, 0);
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Animated high-energy crimson & white-core pulses streaming back along the bike's trail
      for (const b of this.bikePulses) {
        b.t = (b.t + b.speed * 0.016) % 1;
        const u0 = b.t;
        const u1 = Math.min(1, b.t + b.len);
        const fade = Math.sin(u0 * Math.PI);
        ctx.strokeStyle = b.hot
          ? `rgba(255, 224, 232, ${b.alpha * fade})`
          : `rgba(255, 38, 76, ${b.alpha * fade})`;
        ctx.lineWidth = b.hot ? Math.max(1.0, 2.2 * s) : Math.max(1.4, 3.6 * s);
        ctx.beginPath();
        const segs = 12;
        for (let k = 0; k <= segs; k++) {
          const u = u0 + (u1 - u0) * (k / segs);
          const [px, py] = pt(u, b.offset);
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 10. Scene 06: Moody Matrix — sparse ghostly emerald code drops + rising alley grate steam
    if (fx.matrixCode) {
      const gw = Math.max(1, Math.round(1.5 * s));
      const gh = Math.max(2, Math.round(2.8 * s));
      const stepY = Math.max(3, Math.round(4.5 * s));
      for (let i = 0; i < this.matrixCols.length; i += 2) {
        const col = this.matrixCols[i];
        col.y += col.vy * 0.65;
        if (col.y - col.len * stepY > h) {
          col.y = -Math.random() * 70;
        }
        const cx = Math.floor(col.x);
        const hy = Math.floor(col.y);
        if (hy >= 0 && hy < h) {
          ctx.fillStyle = `rgba(145, 235, 185, ${col.alpha * 0.85})`;
          ctx.fillRect(cx, hy, gw, gh);
        }
        for (let k = 1; k < col.len; k++) {
          const gy = hy - k * stepY;
          if (gy < 0 || gy >= h) continue;
          const fade = (1 - k / col.len) * col.alpha * 0.52;
          ctx.fillStyle = `rgba(38, 175, 102, ${fade})`;
          ctx.fillRect(cx, gy, gw, gh);
        }
      }
      // Rising steam wisps mapped directly to the wet alley sidewalk grate (0.41, 0.66)
      for (const st of this.alleySteam) {
        st.y = (st.y + st.vy * 0.016) % 1;
        const [gx, gy] = this.imgToCanvas(st.x, 0.68 - st.y * 0.24);
        const sx = Math.floor(gx + Math.sin(this.t * 0.9 + st.phase) * 10 * s);
        const sw = Math.max(5, Math.round(st.w * s));
        const sh = Math.max(2, Math.round(st.h * s));
        const a = st.alpha * Math.sin(st.y * Math.PI);
        ctx.fillStyle = `rgba(155, 205, 185, ${a})`;
        ctx.fillRect(sx - Math.floor(sw / 2), Math.floor(gy), sw, sh);
      }
    }

    // 11. Scene 07: Ghostbusters rising ecto-plasma ghostly wisps
    if (fx.ectoWisps) {
      const wispCount = Math.min(this.ectoWisps.length, Math.max(8, Math.round(this.ectoWisps.length * widthFactor)));
      const pad = Math.max(1, Math.round(2.4 * s));
      for (let i = 0; i < wispCount; i++) {
        const e = this.ectoWisps[i];
        e.y -= e.vy;
        if (e.y < -10) { e.y = h + 8; e.x = Math.random() * w; }
        const ex = Math.floor(e.x + Math.sin(this.t * 1.6 + e.phase) * 7 * Math.max(0.6, s));
        const ey = Math.floor(e.y);
        const sz = Math.max(1, Math.round(e.size * Math.max(0.55, s * 1.2)));
        const pulse = 0.55 + 0.45 * Math.sin(this.t * 2.5 + e.phase);
        ctx.fillStyle = `rgba(110, 255, 165, ${e.alpha * 1.6 * pulse})`;
        ctx.fillRect(ex, ey, sz, sz);
        ctx.fillStyle = `rgba(110, 255, 165, ${e.alpha * 0.5 * pulse})`;
        ctx.fillRect(ex - pad, ey - pad, sz + pad * 2, sz + pad * 2);
      }
    }

    // 12. Scene 08 / 17 / 19: Blowing blizzard snow (flakes + wind streaks)
    if (fx.blizzardSnow) {
      const snowCount = Math.min(this.blizzard.length, Math.max(70, Math.round(this.blizzard.length * widthFactor)));
      const snowScale = Math.max(0.55, Math.min(1.25, s * 1.15));
      for (let i = 0; i < snowCount; i++) {
        const fl = this.blizzard[i];
        fl.x += fl.vx * snowScale;
        fl.y += (fl.vy + Math.sin(this.t * 2.2 + fl.x * 0.02) * 0.3) * snowScale;
        if (fl.x > w + 10) { fl.x = -10; fl.y = Math.random() * h; }
        if (fl.y > h + 4) { fl.y = -4; fl.x = Math.random() * w; }
        ctx.fillStyle = `rgba(235, 246, 255, ${fl.alpha})`;
        const flLen = Math.max(1, Math.round(fl.len * snowScale));
        const flSz = Math.max(1, Math.round(fl.size * snowScale));
        ctx.fillRect(Math.floor(fl.x), Math.floor(fl.y), flLen, flSz);
      }
    } else if (fx.snow > 0) {
      // 12b. Runtime `snow` preset: gentle falling snow (blizzardSnow wins if both are set)
      const count = Math.min(this.snowfall.length, Math.max(40, Math.floor(this.snowfall.length * fx.snow * widthFactor)));
      const fallScale = Math.max(0.6, Math.min(1.2, s * 1.1));
      for (let i = 0; i < count; i++) {
        const fl = this.snowfall[i];
        fl.y += fl.vy * fallScale;
        fl.x += (0.12 + Math.sin(this.t * 0.9 + fl.phase) * fl.sway) * fallScale;
        if (fl.y > h + 3) { fl.y = -3; fl.x = Math.random() * w; }
        if (fl.x > w + 3) fl.x = -3;
        else if (fl.x < -3) fl.x = w + 3;
        ctx.fillStyle = `rgba(235, 246, 255, ${fl.alpha})`;
        const flSz = Math.max(1, Math.round(fl.size * s));
        ctx.fillRect(Math.floor(fl.x), Math.floor(fl.y), flSz, flSz);
      }
    }

    // 13. Scene 09: Poltergeist CRT TV snow static + spooky blue burst + VHS sync tear
    if (fx.tvStatic) {
      const dots = Math.max(80, Math.min(360, Math.round((w * h) / 2200)));
      const dotH = Math.max(1, Math.round(1.2 * s));
      for (let i = 0; i < dots; i++) {
        const sx = Math.floor(Math.random() * w);
        const sy = Math.floor(Math.random() * h);
        const bright = Math.random() > 0.45 ? 250 : 180;
        const a = 0.12 + Math.random() * 0.28;
        ctx.fillStyle = `rgba(${bright}, ${Math.min(255, bright + 8)}, 255, ${a})`;
        ctx.fillRect(sx, sy, Math.random() > 0.6 ? dotH * 2 : dotH, dotH);
      }
      if (Math.sin(this.t * 7.3) > 0.55) {
        const ty = Math.floor(((this.t * 54) % h));
        ctx.fillStyle = "rgba(210, 232, 255, 0.22)";
        ctx.fillRect(0, ty, w, Math.max(2, Math.round(4 * Math.max(0.6, s))));
      }
      if (Math.sin(this.t * 17.1) * Math.cos(this.t * 5.9) > 0.86) {
        ctx.fillStyle = "rgba(150, 205, 255, 0.18)";
        ctx.fillRect(0, 0, w, h);
      }
    }

    // 14. Scene 10 & 18: Twin Peaks / E.T. drifting golden fireflies & diner moths
    if (fx.fireflies) {
      const ffCount = Math.min(this.fireflies.length, Math.max(10, Math.round(this.fireflies.length * widthFactor)));
      const core = Math.max(1, Math.round(2.4 * s));
      const pad = Math.max(1, Math.round(2.4 * s));
      for (let i = 0; i < ffCount; i++) {
        const f = this.fireflies[i];
        f.x += f.vx + Math.sin(this.t * 0.9 + f.phase) * 0.18;
        f.y += f.vy + Math.cos(this.t * 1.1 + f.phase) * 0.14;
        if (f.x < 0) f.x = w;
        if (f.x > w) f.x = 0;
        if (f.y < h * 0.18) f.y = h * 0.88;
        if (f.y > h * 0.92) f.y = h * 0.22;
        const glow = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(this.t * f.speed + f.phase));
        const rgb = f.warm ? "255, 205, 115" : "96, 232, 215";
        const px = Math.floor(f.x), py = Math.floor(f.y);
        ctx.fillStyle = `rgba(${rgb}, ${0.34 * glow})`;
        ctx.fillRect(px - pad, py - pad, core + pad * 2, core + pad * 2);
        ctx.fillStyle = `rgba(${rgb}, ${0.98 * glow})`;
        ctx.fillRect(px, py, core, core);
      }
    }

    // 15. Scene 11: Knight Rider K.I.T.T. — perspective-masked 6-segment red LED scanner centered in nose grille
    if (fx.kittScanner) {
      const [x0, y0] = this.imgToCanvas(0.741, 0.494);
      const [x1, y1] = this.imgToCanvas(0.758, 0.502);
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const slitH = Math.max(1.4, len * 0.16);

      // Ping-pong active head (0..1) + trailing direction
      const phase = this.t * 3.4;
      const u = 0.5 + 0.5 * Math.sin(phase);
      const dir = Math.cos(phase) >= 0 ? 1 : -1;

      ctx.save();
      ctx.translate(x0, y0);
      ctx.rotate(ang);

      // Clip strictly to K.I.T.T.'s angled nose scanner aperture
      ctx.beginPath();
      ctx.rect(-1, -slitH * 0.7, len + 2, slitH * 1.4);
      ctx.clip();

      // Darken the static painted red inside the slot so the live LEDs own the illumination
      ctx.fillStyle = "rgba(18, 4, 6, 0.72)";
      ctx.fillRect(0, -slitH * 0.55, len, slitH * 1.1);

      // 6 discrete perspective LED bars with authentic trailing red phosphor decay
      const segs = 6;
      const segW = len / segs;
      const gap = Math.min(0.9, segW * 0.22);
      const headPos = u * (segs - 1);
      for (let i = 0; i < segs; i++) {
        const delta = (headPos - i) * dir; // positive = behind head (tail), negative = ahead
        let brightness = 0.06;
        if (Math.abs(delta) < 0.75) {
          brightness = 1.0 - Math.abs(delta) * 0.35;
        } else if (delta > 0 && delta < 3.2) {
          brightness = Math.pow(1 - delta / 3.2, 1.9) * 0.78;
        } else if (delta < 0 && delta > -1.1) {
          brightness = (1 + delta / 1.1) * 0.25;
        }
        const sx = i * segW + gap * 0.5;
        const sw = Math.max(0.75, segW - gap);
        ctx.fillStyle = `rgba(255, 22, 34, ${Math.min(1, brightness * 0.95)})`;
        ctx.fillRect(sx, -slitH * 0.45, sw, slitH * 0.9);
        if (brightness > 0.72) {
          ctx.fillStyle = `rgba(255, 130, 110, ${(brightness - 0.72) * 1.9})`;
          ctx.fillRect(sx + sw * 0.15, -slitH * 0.22, sw * 0.7, slitH * 0.44);
        }
      }
      ctx.restore();

      // Subtle, unclipped elliptical red reflection on the asphalt directly beneath K.I.T.T.'s nose
      const [rx, ry] = this.imgToCanvas(0.741 + u * 0.017, 0.546);
      const rad = Math.max(8, 34 * s);
      ctx.save();
      ctx.translate(rx, ry);
      ctx.scale(1.55, 0.42);
      const rGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, rad);
      rGrad.addColorStop(0, "rgba(255, 24, 38, 0.14)");
      rGrad.addColorStop(0.55, "rgba(255, 24, 38, 0.05)");
      rGrad.addColorStop(1, "rgba(255, 24, 38, 0)");
      ctx.fillStyle = rGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 16. Scene 12: Alien // Nostromo — legacy two-vent dot emitters removed
    //     (artwork already has painted corridor cryo-steam; two fillRect vent columns read as stray glitch dots).

    // 17. CRT phosphor scanline sweep (WarGames / Poltergeist / Nostromo)
    if (fx.crtSweep) {
      const scanY = Math.floor((this.t * 22) % h);
      ctx.fillStyle = `rgba(${fx.pulseColor || "64, 255, 145"}, 0.08)`;
      ctx.fillRect(0, scanY, w, Math.max(1, Math.round(2 * Math.max(0.6, s))));
    }

    // 18. Slow passing headlight sweep (LA Overpass / Nakatomi / Jurassic)
    if (fx.headlightSweep) {
      this.headlightPhase = (this.headlightPhase + 0.0032) % 1;
      if (this.headlightPhase < 0.28) {
        const halfBand = Math.max(28, w * 0.06);
        const px = (this.headlightPhase / 0.28) * (w + halfBand * 2) - halfBand;
        const grad = ctx.createLinearGradient(px - halfBand, 0, px + halfBand, 0);
        grad.addColorStop(0, "rgba(255, 220, 160, 0)");
        grad.addColorStop(0.5, "rgba(255, 205, 130, 0.09)");
        grad.addColorStop(1, "rgba(255, 220, 160, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, Math.floor(h * 0.56), w, Math.floor(h * 0.44));
      }
    }
  }

  /* ---------- COMPLEMENTARY LOWER-WORLD FOOTER (ALL 10 SCENES) ---------- */
  drawFooter() {
    const ctx = this.fCtx;
    const w = this.fW, h = this.fH;
    ctx.clearRect(0, 0, w, h);

    const id = this.scene.id;
    const fx = this.scene.fx;
    const horizonY = Math.floor(h * 0.72);

    if (id === "01") {
      // BLADE RUNNER: Wet neon puddle strip + rising pixel steam from street grates
      for (let i = 0; i < 6; i++) {
        const gx = Math.floor(w * (0.12 + i * 0.15));
        const shimmer = 0.08 + 0.06 * Math.sin(this.t * 2.2 + i * 1.4);
        ctx.fillStyle = i % 2 === 0 ? `rgba(255, 62, 157, ${shimmer})` : `rgba(56, 232, 255, ${shimmer})`;
        ctx.fillRect(gx - 18, horizonY + 4 + (i % 3) * 4, 36, 2);
        ctx.fillRect(gx - 10, horizonY + 8 + (i % 3) * 4, 20, 1);
      }
      for (let v = 0; v < 2; v++) {
        const vx = Math.floor(w * (v === 0 ? 0.22 : 0.79));
        for (let p = 0; p < 5; p++) {
          const prog = ((this.t * 0.22 + p * 0.2 + v * 0.4) % 1);
          const py = Math.floor(h - 4 - prog * (h * 0.34));
          const px = vx + Math.floor(Math.sin(this.t * 1.5 + p) * 4);
          ctx.fillStyle = `rgba(200, 225, 255, ${(1 - prog) * 0.14})`;
          ctx.fillRect(px - 3, py, 7, 2);
        }
      }
    } else if (id === "02") {
      // LA OVERPASS: Distant highway light streaks + slow blinking skyline beacons
      ctx.fillStyle = "rgba(255, 179, 71, 0.08)";
      ctx.fillRect(0, horizonY, w, 1);
      for (const car of this.taillights) {
        car.x += car.vx;
        if (car.x > w + 20) car.x = -20;
        if (car.x < -20) car.x = w + 20;
        const cy = Math.floor(h * car.y);
        ctx.fillStyle = `rgba(${car.color}, 0.55)`;
        ctx.fillRect(Math.floor(car.x), cy, 2, 1);
        ctx.fillStyle = `rgba(${car.color}, 0.18)`;
        ctx.fillRect(Math.floor(car.x - Math.sign(car.vx) * car.len), cy, car.len, 1);
      }
      [0.18, 0.52, 0.84].forEach((bx, i) => {
        const on = Math.sin(this.t * 1.6 + i * 2.1) > 0.25 ? 0.85 : 0.1;
        ctx.fillStyle = `rgba(255, 68, 88, ${on})`;
        ctx.fillRect(Math.floor(w * bx), horizonY - 6, 2, 2);
      });
    } else if (id === "03") {
      // WARGAMES: WOPR-style slow-blinking mainframe LED bar across bottom edge
      const cols = Math.min(48, Math.floor(w / 8));
      const startX = Math.floor((w - cols * 8) / 2);
      const baseY = h - 18;
      for (let i = 0; i < cols; i++) {
        const led = this.woprLeds[i % this.woprLeds.length];
        const on = Math.sin(this.t * led.speed + led.phase) > 0.2;
        ctx.fillStyle = on
          ? (led.amber ? "rgba(255, 190, 70, 0.55)" : "rgba(57, 255, 136, 0.48)")
          : "rgba(57, 255, 136, 0.08)";
        ctx.fillRect(startX + i * 8, baseY + (i % 2) * 5, 3, 2);
      }
    } else if (id === "04") {
      // TWIN PINES: Warm sodium-vapor tarmac pools
      [0.16, 0.50, 0.84].forEach((lx, i) => {
        const hum = 0.75 + 0.25 * Math.sin(this.t * 1.4 + i);
        const cx = w * lx, cy = h - 10;
        const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 48);
        grad.addColorStop(0, `rgba(255, 168, 72, ${0.22 * hum})`);
        grad.addColorStop(1, "rgba(255, 168, 72, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(Math.floor(cx - 48), Math.floor(cy - 28), 96, 38);
      });
    } else if (id === "05") {
      // AKIRA: Crimson taillight reflection streaks pulsing along wet overpass below
      for (let i = 0; i < 6; i++) {
        const p = (this.t * 0.45 + i * 0.17) % 1;
        const fxX = Math.floor(w * (0.2 + p * 0.65));
        const fy = Math.floor(horizonY + 4 + (i % 3) * 5);
        ctx.fillStyle = `rgba(255, 36, 74, ${0.24 * Math.sin(p * Math.PI)})`;
        ctx.fillRect(fxX, fy, 28, 2);
      }
    } else if (id === "06") {
      // THE MATRIX: Moody warm phonebooth puddle shimmer + subtle dark-emerald drops
      const hum = 0.65 + 0.35 * Math.sin(this.t * 2.4);
      const grad = ctx.createRadialGradient(w * 0.65, h - 10, 2, w * 0.65, h - 10, 56);
      grad.addColorStop(0, `rgba(255, 198, 92, ${0.18 * hum})`);
      grad.addColorStop(1, "rgba(255, 198, 92, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(Math.floor(w * 0.65 - 56), h - 42, 112, 42);
      for (let i = 0; i < this.matrixCols.length; i += 4) {
        const col = this.matrixCols[i];
        const py = Math.floor((col.y * 0.55) % h);
        ctx.fillStyle = "rgba(38, 175, 102, 0.09)";
        ctx.fillRect(Math.floor(col.x), py, 1, 4);
      }
    } else if (id === "07") {
      // GHOSTBUSTERS: Alternating red & blue curb siren reflections
      const phase = Math.sin(this.t * 4.2);
      const isRed = phase > 0;
      const cx = w * (isRed ? 0.65 : 0.35);
      const grad = ctx.createRadialGradient(cx, h - 8, 2, cx, h - 8, 70);
      grad.addColorStop(0, isRed ? `rgba(255, 55, 75, ${0.22 * Math.abs(phase)})` : `rgba(74, 168, 255, ${0.24 * Math.abs(phase)})`);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(Math.floor(cx - 70), h - 42, 140, 42);
    } else if (id === "08") {
      // THE THING: Low blowing Antarctic snow streaks + red beacon pulse
      for (let i = 0; i < 45; i++) {
        const s = this.blizzard[i];
        ctx.fillStyle = `rgba(220, 240, 255, ${s.alpha * 0.7})`;
        ctx.fillRect(Math.floor(s.x % w), Math.floor(horizonY + (s.y % (h - horizonY))), s.len + 2, 1);
      }
      const on = Math.sin(this.t * 1.3) > 0.2 ? 0.6 : 0.08;
      ctx.fillStyle = `rgba(255, 55, 75, ${on})`;
      ctx.fillRect(Math.floor(w * 0.74), horizonY - 4, 2, 2);
    } else if (id === "09") {
      // POLTERGEIST: Shimmering TV static horizon band
      for (let i = 0; i < 65; i++) {
        ctx.fillStyle = `rgba(205, 225, 255, ${0.08 + Math.random() * 0.18})`;
        ctx.fillRect(Math.floor(Math.random() * w), Math.floor(horizonY + Math.random() * (h - horizonY)), 2, 1);
      }
    } else if (id === "11") {
      // KNIGHT RIDER: Sweeping red K.I.T.T. scanner bar across the footer horizon
      const u = 0.5 + 0.5 * Math.sin(this.t * 3.8);
      const sx = Math.floor(w * (0.28 + u * 0.44));
      const grad = ctx.createLinearGradient(sx - 28, 0, sx + 28, 0);
      grad.addColorStop(0, "rgba(255, 36, 56, 0)");
      grad.addColorStop(0.5, "rgba(255, 42, 62, 0.45)");
      grad.addColorStop(1, "rgba(255, 36, 56, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(sx - 28, horizonY + 6, 56, 2);
    } else if (id === "12") {
      // NOSTROMO: Industrial amber bulkhead glow + rising cryo-steam
      const hum = 0.7 + 0.3 * Math.sin(this.t * 1.4);
      const grad = ctx.createRadialGradient(w * 0.62, h - 8, 2, w * 0.62, h - 8, 60);
      grad.addColorStop(0, `rgba(255, 162, 64, ${0.18 * hum})`);
      grad.addColorStop(1, "rgba(255, 162, 64, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(Math.floor(w * 0.62 - 60), h - 38, 120, 38);
    } else if (id === "10") {
      // TWIN PEAKS: Warm Double R amber + turquoise reflections + slow mist
      [0.28, 0.72].forEach((lx, i) => {
        const hum = 0.75 + 0.25 * Math.sin(this.t * 1.2 + i * 1.7);
        const cx = w * lx, cy = h - 8;
        const rgb = i === 0 ? "255, 154, 82" : "64, 212, 196";
        const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 56);
        grad.addColorStop(0, `rgba(${rgb}, ${0.20 * hum})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(Math.floor(cx - 56), Math.floor(cy - 28), 112, 36);
      });
    }

    // Mapped lights & region boxes at 40% of hero strength (never ids 01-12)
    if (this._imgShowsScene(this._getFooterImage())) {
      const fLayout = this._getFooterLayout();
      if (this._mapLightsAllowed()) {
        this._drawMapLights(ctx, fLayout, w, h, this.mapStrength * 0.4, w < 600 ? 5 : 10);
      }
      if (this._mapRegionsAllowed()) {
        this._drawMapRegions(ctx, fLayout, w, h, this.mapStrength * 0.4);
      }
    }

    // Subtle puddle ripples for wet/rainy scenes
    if (fx.rain > 0.25) {
      for (const r of this.ripples) {
        r.r += r.speed;
        if (r.r > r.maxR) {
          r.r = 0.5;
          r.x = Math.random() * w;
          r.y = horizonY + Math.random() * (h - horizonY - 4);
        }
        const alpha = (1 - r.r / r.maxR) * 0.22;
        ctx.fillStyle = `rgba(${fx.pulseColor}, ${alpha})`;
        const rx = Math.floor(r.x), ry = Math.floor(r.y), rad = Math.floor(r.r);
        ctx.fillRect(rx - rad, ry, rad * 2, 1);
      }
    }
  }

  /* ---------- 24x24 ANIMATED PIXEL EMBLEM FOR ALL 10 SCENES ---------- */
  drawEmblem() {
    const ctx = this.eCtx;
    ctx.clearRect(0, 0, 24, 24);
    const id = this.scene.id;
    const pulse = 0.5 + 0.5 * Math.sin(this.t * 2.4);

    if (id === "01") {
      // Neon noodle bowl / steam
      ctx.fillStyle = "#38e8ff";
      ctx.fillRect(5, 14, 14, 2);
      ctx.fillRect(7, 16, 10, 3);
      ctx.fillRect(9, 19, 6, 1);
      const off = Math.floor(this.t * 2.5) % 3;
      ctx.fillStyle = `rgba(255, 79, 163, ${0.5 + 0.5 * pulse})`;
      ctx.fillRect(8, 10 - off, 1, 3);
      ctx.fillRect(12, 9 - ((off + 1) % 3), 1, 3);
      ctx.fillRect(15, 10 - ((off + 2) % 3), 1, 3);
    } else if (id === "02") {
      // 80s wedge car rear taillights
      ctx.fillStyle = "#8a94a8";
      ctx.fillRect(5, 11, 14, 5);
      ctx.fillRect(7, 8, 10, 3);
      ctx.fillStyle = `rgba(255, 75, 92, ${0.65 + 0.35 * pulse})`;
      ctx.fillRect(6, 12, 4, 2);
      ctx.fillRect(14, 12, 4, 2);
      ctx.fillStyle = "#ffb347";
      ctx.fillRect(10, 12, 4, 1);
    } else if (id === "03") {
      // CRT terminal with blinking cursor
      ctx.fillStyle = "#546070";
      ctx.fillRect(4, 5, 16, 12);
      ctx.fillStyle = "#08140d";
      ctx.fillRect(6, 7, 12, 8);
      ctx.fillStyle = "#39e681";
      ctx.fillRect(7, 9, 6, 1);
      ctx.fillRect(7, 11, 4, 1);
      if (Math.sin(this.t * 4) > 0) ctx.fillRect(12, 11, 2, 1);
      ctx.fillStyle = "#546070";
      ctx.fillRect(9, 17, 6, 2);
      ctx.fillRect(6, 19, 12, 1);
    } else if (id === "04") {
      // Twin Pines sodium lamp + fog beam
      ctx.fillStyle = "#70788a";
      ctx.fillRect(11, 6, 2, 14);
      ctx.fillRect(8, 6, 8, 1);
      ctx.fillStyle = `rgba(255, 168, 72, ${0.6 + 0.4 * pulse})`;
      ctx.fillRect(9, 7, 6, 2);
      ctx.fillStyle = `rgba(92, 225, 230, ${0.18 + 0.14 * pulse})`;
      ctx.fillRect(7, 10, 10, 2);
      ctx.fillRect(5, 13, 14, 2);
    } else if (id === "05") {
      // Akira Neo-Tokyo red light-bike streak
      const shift = Math.floor(this.t * 8) % 4;
      ctx.fillStyle = "rgba(255, 45, 78, 0.45)";
      ctx.fillRect(3, 13, 10 + shift, 2);
      ctx.fillStyle = "#ff2d4e";
      ctx.fillRect(12, 11, 7, 4);
      ctx.fillStyle = "#3ce8ff";
      ctx.fillRect(17, 11, 2, 2);
    } else if (id === "06") {
      // Matrix falling green code columns
      [6, 11, 16].forEach((x, i) => {
        const y = Math.floor((this.t * (7 + i * 2) + i * 5) % 16) + 4;
        ctx.fillStyle = "rgba(54, 240, 132, 0.35)";
        ctx.fillRect(x, Math.max(4, y - 5), 2, 5);
        ctx.fillStyle = "#c8ffdf";
        ctx.fillRect(x, y, 2, 2);
      });
    } else if (id === "07") {
      // Ghostbusters Ecto-1 alternating red/blue lightbar
      const isRed = Math.sin(this.t * 5) > 0;
      ctx.fillStyle = "#8d96a8";
      ctx.fillRect(5, 13, 14, 4);
      ctx.fillStyle = isRed ? "#ff4155" : "rgba(255, 65, 85, 0.22)";
      ctx.fillRect(6, 9, 5, 3);
      ctx.fillStyle = !isRed ? "#4aa8ff" : "rgba(74, 168, 255, 0.22)";
      ctx.fillRect(13, 9, 5, 3);
    } else if (id === "08") {
      // The Thing Outpost 31 tower + blowing snow
      ctx.fillStyle = "#78c6ff";
      ctx.fillRect(11, 8, 2, 11);
      ctx.fillRect(8, 17, 8, 2);
      ctx.fillStyle = Math.sin(this.t * 2.4) > 0 ? "#ff4155" : "rgba(255, 65, 85, 0.2)";
      ctx.fillRect(11, 6, 2, 2);
      const sx = Math.floor(this.t * 14) % 18;
      ctx.fillStyle = "rgba(230, 244, 255, 0.7)";
      ctx.fillRect(3 + sx, 11, 3, 1);
      ctx.fillRect(3 + ((sx + 9) % 18), 14, 2, 1);
    } else if (id === "09") {
      // Poltergeist glowing static CRT TV
      ctx.fillStyle = "#5f6b82";
      ctx.fillRect(4, 6, 16, 12);
      ctx.fillStyle = "#182236";
      ctx.fillRect(6, 8, 12, 8);
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#dfeaff" : "#7aaeff";
        ctx.fillRect(6 + Math.floor(Math.random() * 11), 8 + Math.floor(Math.random() * 7), 1, 1);
      }
    } else if (id === "11") {
      // Knight Rider sweeping red K.I.T.T. scanner emblem
      ctx.fillStyle = "#181a24";
      ctx.fillRect(3, 9, 18, 6);
      const sx = 5 + Math.floor((0.5 + 0.5 * Math.sin(this.t * 4.2)) * 12);
      ctx.fillStyle = "rgba(255, 42, 62, 0.35)";
      ctx.fillRect(Math.max(4, sx - 2), 11, 6, 2);
      ctx.fillStyle = "#ff2d42";
      ctx.fillRect(sx, 11, 2, 2);
    } else if (id === "12") {
      // Nostromo green MU-TH-UR monitor + amber warning light
      ctx.fillStyle = "#4d5866";
      ctx.fillRect(4, 6, 16, 12);
      ctx.fillStyle = "#08160e";
      ctx.fillRect(6, 8, 12, 8);
      ctx.fillStyle = "#39e681";
      ctx.fillRect(7, 10, 8, 1);
      ctx.fillRect(7, 12, 5, 1);
      ctx.fillStyle = Math.sin(this.t * 2.2) > 0 ? "#ffa240" : "rgba(255, 162, 64, 0.2)";
      ctx.fillRect(15, 13, 2, 2);
    } else {
      // Twin Peaks Double R steaming coffee cup
      ctx.fillStyle = "#dfe4ee";
      ctx.fillRect(6, 12, 10, 7);
      ctx.fillRect(16, 13, 2, 4);
      ctx.fillStyle = "#ff9a52";
      ctx.fillRect(7, 13, 8, 2);
      const off = Math.floor(this.t * 2) % 3;
      ctx.fillStyle = `rgba(64, 212, 196, ${0.45 + 0.5 * pulse})`;
      ctx.fillRect(9, 9 - off, 1, 2);
      ctx.fillRect(12, 8 - ((off + 1) % 3), 1, 2);
    }
  }

  /* ---------- SCENE 02 IN-CAR WINDSHIELD STREAM PREVIEW ---------- */
  drawInCar() {
    const ctx = this.cCtx;
    const w = this.cW, h = this.cH;
    ctx.fillStyle = "#06080f";
    ctx.fillRect(0, 0, w, h);

    const grad = ctx.createLinearGradient(0, h * 0.25, 0, h * 0.72);
    grad.addColorStop(0, "#0b1020");
    grad.addColorStop(0.55, "#1b1420");
    grad.addColorStop(1, "#07090e");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 6; i++) {
      const z = ((this.t * 0.42 + i / 6) % 1);
      const spread = 12 + z * 88;
      const y = 44 - z * 34;
      const r = 1 + z * 4;
      ctx.fillStyle = `rgba(255, 178, 72, ${0.15 + z * 0.65})`;
      ctx.fillRect(Math.floor(w / 2 - spread), Math.floor(y), Math.ceil(r), Math.ceil(r));
      ctx.fillRect(Math.floor(w / 2 + spread), Math.floor(y), Math.ceil(r), Math.ceil(r));
    }

    const sway = Math.sin(this.t * 0.8) * 4;
    const bokeh = (cx, cy, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.floor(cx - 4), Math.floor(cy - 2), 8, 4);
      ctx.fillRect(Math.floor(cx - 2), Math.floor(cy - 4), 4, 8);
    };
    bokeh(w * 0.36 + sway, h * 0.56, "rgba(255, 42, 72, 0.32)");
    bokeh(w * 0.44 + sway, h * 0.56, "rgba(255, 42, 72, 0.32)");
    bokeh(w * 0.62 - sway * 0.5, h * 0.54, "rgba(255, 180, 90, 0.28)");

    ctx.fillStyle = "#040508";
    ctx.fillRect(0, h - 18, w, 18);

    for (const d of this.carDrops) {
      d.y += d.vy;
      if (d.y > h - 18) { d.y = 0; d.x = Math.random() * w; }
      ctx.fillStyle = "rgba(180, 215, 255, 0.28)";
      ctx.fillRect(Math.floor(d.x), Math.floor(d.y), d.r, d.r);
    }

    const wipe = (this.t * 0.25) % 1;
    if (wipe < 0.14) {
      const ang = Math.sin((wipe / 0.14) * Math.PI) * 1.4;
      ctx.strokeStyle = "rgba(18, 22, 30, 0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w * 0.28, h - 14);
      ctx.lineTo(w * 0.28 + Math.cos(-Math.PI + ang) * 58, h - 14 + Math.sin(-Math.PI + ang) * 58);
      ctx.stroke();
    }
  }

  /* =========================================================
     DEMOSCENE CANVAS TRANSITIONS (bladecollectivedemoscene-inspired)
     Exposes:
       fxEngine.runTransition(name, canvas, accent, accent2, opts) -> boolean
         opts.flip = true mirrors the sideways sweeps (dither, checker) so they run right to left
       fxEngine.cancelTransition()
       PixelSceneFX.TRANSITIONS = [{ id, label }, ...]
     Supported names: "dither", "copper", "plasma", "crt", "checker"
     ========================================================= */

  cancelTransition() {
    if (this._transitionRaf) {
      cancelAnimationFrame(this._transitionRaf);
      this._transitionRaf = null;
    }
  }

  _getCoverCrop(img, dstW, dstH) {
    if (!img || !img.complete || !img.naturalWidth || !img.naturalHeight) return null;
    const natW = img.naturalWidth;
    const natH = img.naturalHeight;
    const imgAspect = natW / natH;
    const dstAspect = dstW / dstH;
    const { tokenX, tokenY } = this._getComputedObjectPosition(img);
    let sx = 0, sy = 0, sw = natW, sh = natH;
    if (dstAspect > imgAspect) {
      const drawH = dstW / imgAspect;
      const oy = this._parsePositionAxis(tokenY, dstH - drawH, 0.46);
      sh = natW / dstAspect;
      sy = Math.max(0, Math.min(natH - sh, (-oy / drawH) * natH));
    } else {
      const drawW = dstH * imgAspect;
      const ox = this._parsePositionAxis(tokenX, dstW - drawW, 0.5);
      sw = natH * dstAspect;
      sx = Math.max(0, Math.min(natW - sw, (-ox / drawW) * natW));
    }
    return { sx, sy, sw, sh };
  }

  _drawPrevSlice(ctx, img, crop, dx, dy, dw, dh, w, h, srcDx = dx, srcDy = dy, srcDw = dw, srcDh = dh) {
    if (crop) {
      try {
        const sx = crop.sx + (srcDx / w) * crop.sw;
        const sy = crop.sy + (srcDy / h) * crop.sh;
        const sw = Math.max(0.5, (srcDw / w) * crop.sw);
        const sh = Math.max(0.5, (srcDh / h) * crop.sh);
        ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
        return;
      } catch (_) {
        // Fallback to dark matte if image is cross-origin tainted or mid-decode
      }
    }
    ctx.fillStyle = "rgba(8, 10, 15, 0.94)";
    ctx.fillRect(dx, dy, dw, dh);
  }

  runTransition(name, canvas, accent = "#ff4fa3", accent2 = "#5ce1e6", opts = {}) {
    if (!canvas) return false;
    const runners = {
      dither: this.runDitherTransition,
      copper: this.runCopperTransition,
      plasma: this.runPlasmaTransition,
      crt: this.runCrtTransition,
      checker: this.runCheckerTransition
    };
    const fn = runners[name];
    if (!fn) return false;

    this.cancelTransition();
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width / 3));
    const h = Math.max(100, Math.round(rect.height / 3));
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    const prevImg = opts.prevImg || document.getElementById("header-backdrop-prev");
    const crop = this._getCoverCrop(prevImg, w, h);

    fn.call(this, ctx, w, h, accent || "#ff4fa3", accent2 || "#5ce1e6", prevImg, crop, !!opts.flip);
    return true;
  }

  /* 1. COPPER: Amiga Copper-list metallic raster bars sweeping vertically to reveal the new scene */
  runCopperTransition(ctx, w, h, accent, accent2, prevImg, crop) {
    let start = 0; // set on the first drawn frame, so a late first frame still starts at zero
    const dur = 880;
    const barCount = 5;
    const barH = Math.max(5, Math.round(h * 0.048));
    const palette = [accent, accent2, accent, accent2, accent];

    const step = (now) => {
      if (!start) start = now;
      const raw = Math.min(1, (now - start) / dur);
      const p = 1 - Math.pow(1 - raw, 3); // fast start, soft landing (ease-out cubic)
      ctx.clearRect(0, 0, w, h);

      // Wipe front sweeps from -barBlock to h + barBlock; below wipeY still shows outgoing scene
      const blockH = barCount * (barH + 2);
      const wipeY = -blockH * 0.3 + p * (h + blockH * 1.4);

      const remY = Math.max(0, Math.floor(wipeY));
      if (remY < h) {
        this._drawPrevSlice(ctx, prevImg, crop, 0, remY, w, h - remY, w, h);
      }

      // Draw gleaming stacked Amiga copper raster bars with specular white scanline core
      for (let b = 0; b < barCount; b++) {
        const wave = Math.sin(raw * Math.PI * 3.5 + b * 0.9) * 2.5;
        const by = Math.floor(wipeY - b * (barH + 1) + wave);
        if (by + barH < 0 || by > h) continue;

        const grad = ctx.createLinearGradient(0, by, 0, by + barH);
        grad.addColorStop(0.0, "rgba(8, 10, 16, 0.92)");
        grad.addColorStop(0.28, palette[b]);
        grad.addColorStop(0.50, "#ffffff");
        grad.addColorStop(0.72, palette[b]);
        grad.addColorStop(1.0, "rgba(8, 10, 16, 0.92)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, by, w, barH);

        // Crisp 1px raster scanline glint along the bar center
        ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
        ctx.fillRect(0, by + Math.floor(barH / 2), w, 1);
      }

      if (raw < 1) {
        this._transitionRaf = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, w, h);
        this._transitionRaf = null;
      }
    };
    this._transitionRaf = requestAnimationFrame(step);
  }

  /* 2. PLASMA: 90s demoscene interference-wave plasma burn dissolve */
  runPlasmaTransition(ctx, w, h, accent, accent2, prevImg, crop) {
    let start = 0; // set on the first drawn frame
    const dur = 1024;
    const cell = Math.max(5, Math.round(Math.min(w, h) / 26));
    const cols = Math.ceil(w / cell);
    const rows = Math.ceil(h / cell);
    const cx = cols * 0.5;
    const cy = rows * 0.5;

    // Precompute normalized 0..1 plasma reveal map for silky 60fps playback
    const field = new Float32Array(cols * rows);
    let minV = Infinity, maxV = -Infinity;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const dist = Math.hypot(c - cx, r - cy);
        const v =
          Math.sin(c * 0.24) +
          Math.sin(r * 0.28) +
          Math.sin((c + r) * 0.17) +
          Math.sin(dist * 0.30);
        field[r * cols + c] = v;
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
      }
    }
    const span = Math.max(0.001, maxV - minV);
    for (let i = 0; i < field.length; i++) {
      field[i] = (field[i] - minV) / span;
    }

    const step = (now) => {
      if (!start) start = now;
      const raw = Math.min(1, (now - start) / dur);
      const p = 1 - Math.pow(1 - raw, 3); // fast start, soft landing (ease-out cubic)
      const thresh = -0.14 + p * 1.28;
      const edgeW = 0.13;
      const shimmer = now * 0.006;

      ctx.clearRect(0, 0, w, h);

      for (let r = 0; r < rows; r++) {
        const dy = r * cell;
        const dh = Math.min(cell, h - dy);
        for (let c = 0; c < cols; c++) {
          const v = field[r * cols + c] + 0.04 * Math.sin(shimmer + (c - r) * 0.35);
          if (v < thresh - edgeW) continue; // Revealed new scene underneath

          const dx = c * cell;
          const dw = Math.min(cell, w - dx);

          if (v > thresh + edgeW * 0.4) {
            // Still showing outgoing scene tile
            this._drawPrevSlice(ctx, prevImg, crop, dx, dy, dw, dh, w, h);
          } else {
            // Glowing neon plasma burn contour
            const edgeT = (v - (thresh - edgeW)) / (edgeW * 1.4);
            if (edgeT > 0.68) {
              ctx.fillStyle = "#ffffff";
            } else if (edgeT > 0.34) {
              ctx.fillStyle = accent2;
            } else {
              ctx.fillStyle = accent;
            }
            ctx.globalAlpha = Math.max(0.25, Math.min(0.96, 1 - Math.abs(edgeT - 0.55) * 1.4));
            ctx.fillRect(dx, dy, dw, dh);
            ctx.globalAlpha = 1;
          }
        }
      }

      if (raw < 1) {
        this._transitionRaf = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, w, h);
        this._transitionRaf = null;
      }
    };
    this._transitionRaf = requestAnimationFrame(step);
  }

  /* 3. CRT: Authentic CRT power-cycle collapse to phosphor dot + chromatic degauss bloom */
  runCrtTransition(ctx, w, h, accent, accent2, prevImg, crop) {
    let start = 0; // set on the first drawn frame
    const dur = 840;
    const midY = h * 0.5;
    const midX = w * 0.5;

    const step = (now) => {
      if (!start) start = now;
      const raw = Math.min(1, Math.max(0, (now - start) / dur));
      ctx.clearRect(0, 0, w, h);

      if (raw < 0.46) {
        // Phase 1: Power-off vertical squash -> horizontal beam -> blazing center dot
        const t = raw / 0.46;
        ctx.fillStyle = "rgba(5, 7, 12, 0.96)";
        ctx.fillRect(0, 0, w, h);

        if (t < 0.62) {
          const sq = 1 - Math.pow(t / 0.62, 2.2);
          const drawH = Math.max(2, h * sq);
          const drawY = midY - drawH * 0.5;
          this._drawPrevSlice(ctx, prevImg, crop, 0, drawY, w, drawH, w, h, 0, 0, w, h);
          // Bright phosphor compression flash
          ctx.fillStyle = `rgba(255, 255, 255, ${(1 - sq) * 0.65})`;
          ctx.fillRect(0, drawY, w, drawH);
        } else {
          const hSq = 1 - Math.pow((t - 0.62) / 0.38, 1.8);
          const lineW = Math.max(4, w * hSq);
          const lineH = Math.max(2, 3 * (1 - (t - 0.62)));
          ctx.fillStyle = accent2;
          ctx.fillRect(midX - lineW * 0.5, midY - lineH, lineW, lineH * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(midX - lineW * 0.46, midY - 1, lineW * 0.92, 2);
        }
      } else {
        // Phase 2: Power-on phosphor bloom + expanding degauss ring revealing new scene
        const t = (raw - 0.46) / 0.54;
        const ease = 1 - Math.pow(1 - t, 3);
        const openH = h * Math.min(1, ease * 1.06);
        const topH = Math.max(0, midY - openH * 0.5);

        // Dark CRT shutters parting top & bottom
        if (topH > 0.5) {
          ctx.fillStyle = "rgba(5, 7, 12, 0.96)";
          ctx.fillRect(0, 0, w, topH);
          ctx.fillRect(0, h - topH, w, topH);
          // Glowing phosphor scanline rims
          ctx.fillStyle = accent2;
          ctx.fillRect(0, topH - 1, w, 2);
          ctx.fillRect(0, h - topH - 1, w, 2);
        }

        // Expanding chromatic degauss ring
        const ringR = Math.max(4, Math.hypot(midX, midY) * ease * 1.15);
        const ringA = (1 - t) * 0.55;
        if (ringA > 0.02) {
          ctx.save();
          ctx.lineWidth = Math.max(2, (1 - t) * 7);
          ctx.strokeStyle = accent;
          ctx.globalAlpha = ringA;
          ctx.beginPath();
          ctx.arc(midX, midY, ringR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = accent2;
          ctx.globalAlpha = ringA * 0.8;
          ctx.beginPath();
          ctx.arc(midX, midY, Math.max(2, ringR - 4), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Brief phosphor boot bloom flash fading out
        const bloom = Math.max(0, (1 - t * 2.1) * 0.35);
        if (bloom > 0.01) {
          ctx.fillStyle = `rgba(220, 248, 255, ${bloom})`;
          ctx.fillRect(0, 0, w, h);
        }
      }

      if (raw < 1) {
        this._transitionRaf = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, w, h);
        this._transitionRaf = null;
      }
    };
    this._transitionRaf = requestAnimationFrame(step);
  }

  /* 4. CHECKER: SMPTE 301 / Demoscene diagonal-wave checkerboard tile flip */
  runCheckerTransition(ctx, w, h, accent, accent2, prevImg, crop, flip = false) {
    let start = 0; // set on the first drawn frame
    const dur = 944;
    const mx = (x, wd) => (flip ? w - x - wd : x); // mirror at draw time; picture pieces keep their true place
    const cols = 12;
    const rows = Math.max(5, Math.round((h / w) * cols));
    const tileW = w / cols;
    const tileH = h / rows;

    const step = (now) => {
      if (!start) start = now;
      const raw = Math.min(1, Math.max(0, (now - start) / dur));
      ctx.clearRect(0, 0, w, h);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          // Diagonal sweep + checkerboard parity stagger
          const diag = (c / cols + r / rows) * 0.5;
          const parity = ((c + r) % 2) * 0.12;
          const delay = diag * 0.52 + parity;
          const local = Math.max(0, Math.min(1, (raw - delay) / 0.34));
          if (local >= 1) continue; // Tile finished flipping — new scene visible

          const dx = c * tileW;
          const dy = r * tileH;
          // 3D horizontal flip compression (1 -> 0)
          const scaleX = Math.cos(local * Math.PI * 0.5);
          const drawW = Math.max(1, tileW * scaleX);
          const drawX = dx + (tileW - drawW) * 0.5;

          this._drawPrevSlice(ctx, prevImg, crop, mx(drawX, drawW + 0.6), dy, drawW + 0.6, tileH + 0.6, w, h, mx(dx, tileW), dy, tileW, tileH);

          // Neon specular glint as tile reaches edge-on angle
          if (local > 0.15) {
            const glint = Math.sin(local * Math.PI) * 0.72;
            ctx.fillStyle = (c + r) % 2 === 0 ? accent : accent2;
            ctx.globalAlpha = glint;
            const glintW = Math.max(1.5, drawW * 0.22);
            ctx.fillRect(mx(drawX, glintW), dy, glintW, tileH + 0.6);
            ctx.globalAlpha = 1;
          }
        }
      }

      if (raw < 1) {
        this._transitionRaf = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, w, h);
        this._transitionRaf = null;
      }
    };
    this._transitionRaf = requestAnimationFrame(step);
  }

  /* 5. DITHER: Ordered 4x4 Bayer dither wave sweep with RGB chromatic fringe */
  runDitherTransition(ctx, w, h, accent, accent2, prevImg, crop, flip = false) {
    let start = 0; // set on the first drawn frame
    const dur = 944;
    const mx = (x, wd) => (flip ? w - x - wd : x); // mirror at draw time; picture pieces keep their true place
    const cell = 2;
    const cols = Math.ceil(w / cell);
    const rows = Math.ceil(h / cell);
    const bandW = 0.21;
    const bayer4 = [
       0 / 16,  8 / 16,  2 / 16, 10 / 16,
      12 / 16,  4 / 16, 14 / 16,  6 / 16,
       3 / 16, 11 / 16,  1 / 16,  9 / 16,
      15 / 16,  7 / 16, 13 / 16,  5 / 16
    ];

    const step = (now) => {
      if (!start) start = now;
      const raw = Math.min(1, (now - start) / dur);
      const p = 1 - Math.pow(1 - raw, 3); // fast start, soft landing (ease-out cubic)
      const wavePos = -bandW - 0.06 + p * (1.0 + bandW * 2.0 + 0.12);

      ctx.clearRect(0, 0, w, h);

      // Fast path: draw the untouched outgoing region ahead of the wave in one slice
      // Max diagonal + ripple offset is ~0.18, so anything past (wavePos + bandW + 0.05) / 0.86 is guaranteed untouched
      const safeU = wavePos + bandW + 0.055;
      const safeX = Math.max(0, Math.min(w, Math.ceil((safeU / 0.86) * w / cell) * cell));
      if (safeX < w) {
        this._drawPrevSlice(ctx, prevImg, crop, mx(safeX, w - safeX), 0, w - safeX, h, w, h);
      }

      const maxCol = Math.min(cols, Math.ceil(safeX / cell));
      const minCol = Math.max(0, Math.floor(((wavePos - bandW - 0.20) / 0.86) * cols));

      for (let r = 0; r < rows; r++) {
        const ny = r / rows;
        const dy = r * cell;
        const dh = Math.min(cell, h - dy);
        const ripple =
          0.032 * Math.sin(ny * 8.5 + raw * 9.5) +
          0.015 * Math.cos(ny * 15.0 - raw * 6.5);
        const rowDiag = ny * 0.14 + ripple;
        const bRow = (r & 3) << 2;

        for (let c = minCol; c < maxCol; c++) {
          const u = (c / cols) * 0.86 + rowDiag;
          const dist = u - wavePos;
          if (dist < -bandW) continue; // Fully revealed new scene

          const dx = c * cell;
          const dw = Math.min(cell, w - dx);

          if (dist > bandW) {
            this._drawPrevSlice(ctx, prevImg, crop, mx(dx, dw), dy, dw, dh, w, h);
            continue;
          }

          // Inside active dither wave band: t in [0..1] (0 = trailing edge, 0.5 = crest, 1 = leading edge)
          const t = (dist + bandW) / (2 * bandW);
          const b = bayer4[bRow | (c & 3)];

          // 1. Ordered Bayer dissolve from outgoing scene to incoming scene
          if (t > b) {
            this._drawPrevSlice(ctx, prevImg, crop, mx(dx, dw), dy, dw, dh, w, h);
          }

          // 2. Luminous Bayer dither wave crest + RGB chromatic fringe
          const crest = 1 - Math.abs(t - 0.5) * 2; // 0 at edges, 1 at crest
          const density = crest * crest * 1.18;

          if (density > b) {
            // Subtle 1-cell chromatic aberration fringe flanking the crest
            if (crest > 0.22 && crest < 0.88) {
              ctx.globalAlpha = crest * 0.62;
              if (t > 0.52 && dx + cell < w) {
                ctx.fillStyle = "#ff6b35";
                ctx.fillRect(mx(dx + cell, dw), dy, dw, dh);
              } else if (t < 0.48 && dx - cell >= 0) {
                ctx.fillStyle = "#38e8ff";
                ctx.fillRect(mx(dx - cell, dw), dy, dw, dh);
              }
            }

            if (crest > 0.66) {
              ctx.fillStyle = "#ffffff";
              ctx.globalAlpha = 0.78 + crest * 0.20;
            } else if (t >= 0.5) {
              ctx.fillStyle = accent;
              ctx.globalAlpha = 0.35 + crest * 0.60;
            } else {
              ctx.fillStyle = accent2;
              ctx.globalAlpha = 0.35 + crest * 0.60;
            }
            ctx.fillRect(mx(dx, dw), dy, dw, dh);
            ctx.globalAlpha = 1;
          }
        }
      }

      if (raw < 1) {
        this._transitionRaf = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, w, h);
        this._transitionRaf = null;
      }
    };
    this._transitionRaf = requestAnimationFrame(step);
  }
}

PixelSceneFX.TRANSITIONS = [
  { id: "dither", label: "DITHER" },
  { id: "copper", label: "COPPER" },
  { id: "plasma", label: "PLASMA" },
  { id: "crt", label: "CRT" },
  { id: "checker", label: "CHECKER" }
];

if (typeof window !== "undefined") {
  window.PixelSceneFX = PixelSceneFX;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = PixelSceneFX;
}
