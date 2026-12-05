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

    this.resize();
    window.addEventListener("resize", () => this.resize());
    this.initParticles();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const cell = Math.max(2, Math.round(dpr * 1.5));

    const hRect = this.hCanvas.parentElement.getBoundingClientRect();
    this.hW = Math.max(320, Math.min(2560, Math.round((hRect.width * dpr) / cell)));
    this.hH = Math.max(120, Math.min(1440, Math.round((hRect.height * dpr) / cell)));
    this.hCanvas.width = this.hW;
    this.hCanvas.height = this.hH;

    const fRect = this.fCanvas.parentElement.getBoundingClientRect();
    this.fW = Math.max(320, Math.min(2560, Math.round((fRect.width * dpr) / cell)));
    this.fH = Math.max(120, Math.min(1080, Math.round((fRect.height * dpr) / cell)));
    this.fCanvas.width = this.fW;
    this.fCanvas.height = this.fH;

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

    this.initMatrixCols();
  }

  initMatrixCols() {
    const colSpacing = 7;
    const count = Math.max(32, Math.floor((this.hW || 480) / colSpacing));
    this.matrixCols = Array.from({ length: count }, (_, i) => ({
      x: i * colSpacing + (i % 2),
      y: Math.random() * (this.hH || 240),
      vy: 0.45 + Math.random() * 1.15,
      len: 5 + Math.floor(Math.random() * 12),
      alpha: 0.14 + Math.random() * 0.24
    }));
  }

  initParticles() {
    this.drops = Array.from({ length: 120 }, () => ({
      x: Math.random() * 800,
      y: Math.random() * 300,
      len: 4 + Math.random() * 6,
      vy: 1.5 + Math.random() * 1.9,
      vx: -0.32 - Math.random() * 0.22,
      alpha: 0.14 + Math.random() * 0.24
    }));

    this.ripples = Array.from({ length: 18 }, () => ({
      x: Math.random() * 600,
      y: Math.random() * 48,
      r: Math.random() * 8,
      maxR: 5 + Math.random() * 10,
      speed: 0.06 + Math.random() * 0.07
    }));

    this.mist = Array.from({ length: 28 }, () => ({
      x: Math.random() * 700,
      y: Math.random() * 160,
      w: 28 + Math.random() * 60,
      h: 4 + Math.random() * 8,
      vx: 0.06 + Math.random() * 0.14,
      alpha: 0.03 + Math.random() * 0.055
    }));

    this.taillights = Array.from({ length: 8 }, (_, i) => ({
      x: Math.random() * 600,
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
      w: 10 + Math.random() * 18,
      h: 3 + Math.random() * 4,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.04 + Math.random() * 0.06
    }));

    // 07 Ghostbusters: eerie rising ecto-plasma wisps
    this.ectoWisps = Array.from({ length: 18 }, () => ({
      x: Math.random() * 700,
      y: Math.random() * 260,
      vy: 0.16 + Math.random() * 0.25,
      phase: Math.random() * Math.PI * 2,
      size: 2 + Math.floor(Math.random() * 3),
      alpha: 0.16 + Math.random() * 0.24
    }));

    // 08 The Thing: multi-depth horizontal blowing Antarctic blizzard snow
    this.blizzard = Array.from({ length: 240 }, (_, i) => {
      const near = i % 4 === 0;
      return {
        x: Math.random() * 800,
        y: Math.random() * 320,
        vx: near ? (3.0 + Math.random() * 2.8) : (1.2 + Math.random() * 1.9),
        vy: near ? (0.7 + Math.random() * 1.0) : (0.35 + Math.random() * 0.65),
        len: near ? (3 + Math.floor(Math.random() * 4)) : (1 + Math.floor(Math.random() * 2)),
        size: near ? 2 : 1,
        alpha: near ? (0.48 + Math.random() * 0.42) : (0.22 + Math.random() * 0.30)
      };
    });

    // 10 Twin Peaks: drifting golden fireflies / diner moths
    this.fireflies = Array.from({ length: 24 }, () => ({
      x: Math.random() * 700,
      y: Math.random() * 260,
      vx: (Math.random() - 0.5) * 0.22,
      vy: (Math.random() - 0.5) * 0.14,
      phase: Math.random() * Math.PI * 2,
      speed: 1.2 + Math.random() * 2.0,
      warm: Math.random() > 0.25
    }));

    // 03 WarGames: floating dust motes in CRT glow
    this.dustMotes = Array.from({ length: 34 }, () => ({
      x: Math.random() * 700,
      y: Math.random() * 260,
      vx: (Math.random() - 0.5) * 0.08,
      vy: -0.04 - Math.random() * 0.08,
      phase: Math.random() * Math.PI * 2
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
  }

  setEnabled(val) {
    this.enabled = val;
    if (!val) {
      this.hCtx.clearRect(0, 0, this.hW, this.hH);
      this.fCtx.clearRect(0, 0, this.fW, this.fH);
    }
  }

  loop() {
    this.t += 0.016;
    if (this.scene) {
      if (this.enabled) {
        this.drawHeader();
        this.drawFooter();
        if (this.cCtx && !this.cCanvas.closest(".hidden")) {
          this.drawInCar();
        }
      }
      if (this.eCtx) this.drawEmblem();
    }
    requestAnimationFrame(this.loop);
  }

  /* Map normalized 16:9 artwork coordinates (ix, iy) to exact canvas (x, y)
     matching CSS `object-fit: cover; object-position: center 46%` at any viewport! */
  imgToCanvas(ix, iy) {
    const w = this.hW, h = this.hH;
    const imgAspect = 16 / 9;
    const stageAspect = w / h;
    let rw, rh, ox, oy;
    if (stageAspect > imgAspect) {
      rw = w;
      rh = w / imgAspect;
      ox = 0;
      oy = (h - rh) * 0.46;
    } else {
      rh = h;
      rw = h * imgAspect;
      ox = (w - rw) * 0.5;
      oy = 0;
    }
    return [ox + ix * rw, oy + iy * rh];
  }

  /* ---------- TOP HEADER: DISTINCT PER-SCENE LIVING FX ---------- */
  drawHeader() {
    const ctx = this.hCtx;
    const w = this.hW, h = this.hH;
    ctx.clearRect(0, 0, w, h);

    const id = this.scene.id;
    const fx = this.scene.fx;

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
        const rad = Math.min(w, h) * g.r * 1.15;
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

    // 2. Scene 01: Hovering LAPD Spinner cruiser silhouette in upper-right fog casting a real sweeping searchlight
    if (fx.searchlight) {
      const driftX = 0.83 + Math.sin(this.t * 0.26) * 0.055;
      const driftY = 0.14 + Math.cos(this.t * 0.42) * 0.018;
      const [ox, oy] = this.imgToCanvas(driftX, driftY);
      const sweepAng = Math.sin(this.t * 0.48) * 0.46;
      const tx = ox + Math.sin(sweepAng - 0.52) * w * 0.50;
      const ty = h * 0.98;

      // Volumetric searchlight cone originating directly from the hovering cruiser's belly
      const grad = ctx.createLinearGradient(ox, oy + 2, tx, ty);
      grad.addColorStop(0, "rgba(205, 244, 255, 0.26)");
      grad.addColorStop(0.55, "rgba(120, 220, 255, 0.09)");
      grad.addColorStop(1, "rgba(120, 220, 255, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ox - 2, oy + 2);
      ctx.lineTo(ox + 2, oy + 2);
      ctx.lineTo(tx + 32, ty);
      ctx.lineTo(tx - 32, ty);
      ctx.closePath();
      ctx.fill();

      // Tiny crisp pixel Spinner silhouette + blinking red/blue nav lights so the beam has a clear source
      const sx = Math.floor(ox), sy = Math.floor(oy);
      ctx.fillStyle = "rgba(14, 18, 28, 0.92)";
      ctx.fillRect(sx - 6, sy - 2, 12, 3);
      ctx.fillRect(sx - 3, sy - 3, 6, 1);
      // Belly spotlight lens
      ctx.fillStyle = "rgba(235, 252, 255, 0.95)";
      ctx.fillRect(sx - 1, sy + 1, 2, 1);
      // Alternating subtle red/blue police wingtip nav lights
      const navRed = Math.sin(this.t * 5.2) > 0;
      ctx.fillStyle = navRed ? "rgba(255, 62, 92, 0.92)" : "rgba(56, 220, 255, 0.35)";
      ctx.fillRect(sx - 6, sy - 1, 1, 1);
      ctx.fillStyle = !navRed ? "rgba(56, 220, 255, 0.92)" : "rgba(255, 62, 92, 0.35)";
      ctx.fillRect(sx + 5, sy - 1, 1, 1);
    }

    // 3. Scene 07: Toned-down atmospheric Ecto-1 alternating red/blue lightbar pulse (anchored to bay)
    if (fx.sirenSweep) {
      const phase = Math.sin(this.t * 2.1);
      const redA = Math.max(0, phase) * 0.11;
      const blueA = Math.max(0, -phase) * 0.12;
      const [rx, ry] = this.imgToCanvas(0.578, 0.556);
      const [bx, by] = this.imgToCanvas(0.552, 0.542);
      if (redA > 0.01) {
        const gR = ctx.createRadialGradient(rx, ry, 2, rx, ry, w * 0.24);
        gR.addColorStop(0, `rgba(255, 55, 78, ${redA})`);
        gR.addColorStop(1, "rgba(255, 55, 78, 0)");
        ctx.fillStyle = gR;
        ctx.fillRect(Math.floor(rx - w * 0.24), Math.floor(ry - w * 0.24), Math.ceil(w * 0.48), Math.ceil(w * 0.48));
      }
      if (blueA > 0.01) {
        const gB = ctx.createRadialGradient(bx, by, 2, bx, by, w * 0.24);
        gB.addColorStop(0, `rgba(70, 170, 255, ${blueA})`);
        gB.addColorStop(1, "rgba(70, 170, 255, 0)");
        ctx.fillStyle = gB;
        ctx.fillRect(Math.floor(bx - w * 0.24), Math.floor(by - w * 0.24), Math.ceil(w * 0.48), Math.ceil(w * 0.48));
      }
    }

    // 4. Blinking / flickering pixel lights (rooftop beacons, road lamps, skyscraper windows)
    //    Scene 03 (WarGames) skips the legacy generic blinks in index.html and renders tiny
    //    1px-2px server-rack LEDs locked directly onto the two right-hand racks via imgToCanvas.
    if (id === "03") {
      const ledSize = w > 720 ? 2 : 1;
      for (const led of this.wargamesRackLeds) {
        const [lx, ly] = this.imgToCanvas(led.x, led.y);
        const px = Math.round(lx);
        const py = Math.round(ly);
        if (px < 0 || px >= w || py < 0 || py >= h) continue;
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
        ctx.fillRect(px - 1, py - 1, ledSize + 2, ledSize + 2);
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
        const px = Math.floor(fxX);
        const py = Math.floor(fxY);
        const sz = Math.max(2, b.size || 2);
        ctx.fillStyle = `rgba(${b.color}, ${0.28 * on})`;
        ctx.fillRect(px - 3, py - 3, sz + 6, sz + 6);
        ctx.fillStyle = `rgba(${b.color}, ${0.95 * on})`;
        ctx.fillRect(px, py, sz, sz);
      }
    }

    // 5. Drifting feathered mist / steam / pine fog (soft elliptical gradients — zero hard rectangular blocks)
    if (fx.mist) {
      const mistAmp = typeof fx.mist === "number" ? fx.mist : 1;
      for (const m of this.mist) {
        m.x += m.vx * (fx.blizzardSnow ? 3.5 : 1);
        if (m.x > w + m.w) m.x = -m.w;
        const my = h * 0.44 + (m.y % (h * 0.52));
        const rx = m.w * 0.65;
        const ry = Math.max(4, m.h * 0.85);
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
      const count = Math.floor(this.drops.length * fx.rain);
      for (let i = 0; i < count; i++) {
        const d = this.drops[i];
        d.x += d.vx;
        d.y += d.vy;
        if (d.y > h) {
          d.y = -d.len;
          d.x = Math.random() * (w + 40);
        }
        if (d.x < -10) d.x = w + 10;

        ctx.fillStyle = `rgba(${fx.rainColor}, ${d.alpha})`;
        const steps = Math.ceil(d.len);
        for (let s = 0; s < steps; s++) {
          ctx.fillRect(Math.floor(d.x + (d.vx / d.vy) * s), Math.floor(d.y - s), 1, 1);
        }
      }
    }

    // 7. Scene 03: WarGames floating dust motes in CRT beam
    if (fx.dustMotes) {
      for (const m of this.dustMotes) {
        m.x += m.vx + Math.sin(this.t * 0.7 + m.phase) * 0.05;
        m.y += m.vy;
        if (m.y < 0) { m.y = h; m.x = Math.random() * w; }
        if (m.x < 0) m.x = w;
        if (m.x > w) m.x = 0;
        const a = 0.15 + 0.25 * (0.5 + 0.5 * Math.sin(this.t * 1.9 + m.phase));
        ctx.fillStyle = `rgba(125, 255, 179, ${a})`;
        ctx.fillRect(Math.floor(m.x), Math.floor(m.y), 1, 1);
      }
    }

    // 8. Scene 04: Twin Pines flux-capacitor electric arc flickers + flash
    if (fx.fluxArcs) {
      const trigger = Math.sin(this.t * 9.3) * Math.sin(this.t * 2.9);
      if (trigger > 0.78) {
        let ax = Math.floor(w * (0.56 + (Math.sin(this.t * 19) * 0.07)));
        let ay = Math.floor(h * 0.34);
        ctx.fillStyle = "rgba(110, 240, 255, 0.22)";
        ctx.fillRect(ax - 18, ay - 12, 40, 26);
        ctx.fillStyle = "rgba(200, 252, 255, 0.95)";
        for (let seg = 0; seg < 12; seg++) {
          ax += Math.floor((Math.random() - 0.35) * 7);
          ay += Math.floor((Math.random() - 0.5) * 5);
          ctx.fillRect(ax, ay, 2, 2);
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
      ctx.lineWidth = Math.max(4, w * 0.011);
      ctx.beginPath();
      for (let s = 0; s <= 28; s++) {
        const [px, py] = pt(s / 28, 0);
        if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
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
        ctx.lineWidth = b.hot ? 1.5 : 2.4;
        ctx.beginPath();
        const segs = 12;
        for (let s = 0; s <= segs; s++) {
          const u = u0 + (u1 - u0) * (s / segs);
          const [px, py] = pt(u, b.offset);
          if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 10. Scene 06: Moody Matrix — sparse ghostly emerald code drops + rising alley grate steam
    if (fx.matrixCode) {
      for (let i = 0; i < this.matrixCols.length; i += 2) {
        const col = this.matrixCols[i];
        col.y += col.vy * 0.55;
        if (col.y - col.len * 3 > h) {
          col.y = -Math.random() * 70;
        }
        const cx = Math.floor(col.x);
        const hy = Math.floor(col.y);
        if (hy >= 0 && hy < h) {
          ctx.fillStyle = `rgba(145, 235, 185, ${col.alpha * 0.85})`;
          ctx.fillRect(cx, hy, 1, 2);
        }
        for (let k = 1; k < col.len; k++) {
          const gy = hy - k * 3;
          if (gy < 0 || gy >= h) continue;
          const fade = (1 - k / col.len) * col.alpha * 0.52;
          ctx.fillStyle = `rgba(38, 175, 102, ${fade})`;
          ctx.fillRect(cx, gy, 1, 2);
        }
      }
      // Rising steam wisps mapped directly to the wet alley sidewalk grate (0.41, 0.66)
      for (const s of this.alleySteam) {
        s.y = (s.y + s.vy * 0.016) % 1;
        const [gx, gy] = this.imgToCanvas(s.x, 0.68 - s.y * 0.24);
        const sx = Math.floor(gx + Math.sin(this.t * 0.9 + s.phase) * 8);
        const a = s.alpha * Math.sin(s.y * Math.PI);
        ctx.fillStyle = `rgba(155, 205, 185, ${a})`;
        ctx.fillRect(sx - Math.floor(s.w / 2), Math.floor(gy), Math.floor(s.w), Math.floor(s.h));
      }
    }

    // 11. Scene 07: Ghostbusters rising ecto-plasma ghostly wisps
    if (fx.ectoWisps) {
      for (const e of this.ectoWisps) {
        e.y -= e.vy;
        if (e.y < -10) { e.y = h + 8; e.x = Math.random() * w; }
        const ex = Math.floor(e.x + Math.sin(this.t * 1.6 + e.phase) * 7);
        const ey = Math.floor(e.y);
        const pulse = 0.55 + 0.45 * Math.sin(this.t * 2.5 + e.phase);
        ctx.fillStyle = `rgba(110, 255, 165, ${e.alpha * 1.6 * pulse})`;
        ctx.fillRect(ex, ey, e.size, e.size);
        ctx.fillStyle = `rgba(110, 255, 165, ${e.alpha * 0.5 * pulse})`;
        ctx.fillRect(ex - 2, ey - 2, e.size + 4, e.size + 4);
      }
    }

    // 12. Scene 08: The Thing blowing Antarctic blizzard snow (flakes + wind streaks)
    if (fx.blizzardSnow) {
      for (const s of this.blizzard) {
        s.x += s.vx;
        s.y += s.vy + Math.sin(this.t * 2.2 + s.x * 0.02) * 0.3;
        if (s.x > w + 10) { s.x = -10; s.y = Math.random() * h; }
        if (s.y > h + 4) { s.y = -4; s.x = Math.random() * w; }
        ctx.fillStyle = `rgba(235, 246, 255, ${s.alpha})`;
        ctx.fillRect(Math.floor(s.x), Math.floor(s.y), s.len, s.size);
      }
    }

    // 13. Scene 09: Poltergeist CRT TV snow static + spooky blue burst + VHS sync tear
    if (fx.tvStatic) {
      const dots = 240;
      for (let i = 0; i < dots; i++) {
        const sx = Math.floor(Math.random() * w);
        const sy = Math.floor(Math.random() * h);
        const bright = Math.random() > 0.45 ? 250 : 180;
        const a = 0.12 + Math.random() * 0.28;
        ctx.fillStyle = `rgba(${bright}, ${Math.min(255, bright + 8)}, 255, ${a})`;
        ctx.fillRect(sx, sy, Math.random() > 0.6 ? 2 : 1, 1);
      }
      if (Math.sin(this.t * 7.3) > 0.55) {
        const ty = Math.floor(((this.t * 54) % h));
        ctx.fillStyle = "rgba(210, 232, 255, 0.22)";
        ctx.fillRect(0, ty, w, 4);
      }
      if (Math.sin(this.t * 17.1) * Math.cos(this.t * 5.9) > 0.86) {
        ctx.fillStyle = "rgba(150, 205, 255, 0.18)";
        ctx.fillRect(0, 0, w, h);
      }
    }

    // 14. Scene 10: Twin Peaks drifting golden fireflies & diner moths
    if (fx.fireflies) {
      for (const f of this.fireflies) {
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
        ctx.fillRect(px - 2, py - 2, 5, 5);
        ctx.fillStyle = `rgba(${rgb}, ${0.98 * glow})`;
        ctx.fillRect(px, py, 2, 2);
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
      const slitH = Math.max(2.0, len * 0.16);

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
        const sx = i * segW + 0.4;
        const sw = Math.max(1, segW - 0.9);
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
      const rad = Math.max(16, w * 0.024);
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
      ctx.fillRect(0, scanY, w, 2);
    }

    // 16. Slow passing headlight sweep (LA Overpass / Akira)
    if (fx.headlightSweep) {
      this.headlightPhase = (this.headlightPhase + 0.0032) % 1;
      if (this.headlightPhase < 0.28) {
        const px = (this.headlightPhase / 0.28) * (w + 100) - 50;
        const grad = ctx.createLinearGradient(px - 44, 0, px + 44, 0);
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
       fxEngine.cancelTransition()
       PixelSceneFX.TRANSITIONS = [{ id, label }, ...]
     Supported names: "copper", "plasma", "crt", "checker"
     ========================================================= */

  cancelTransition() {
    if (this._transitionRaf) {
      cancelAnimationFrame(this._transitionRaf);
      this._transitionRaf = null;
    }
  }

  _getCoverCrop(img, dstW, dstH) {
    if (!img || !img.complete || !img.naturalWidth || !img.naturalHeight) return null;
    const imgAspect = img.naturalWidth / img.naturalHeight;
    const dstAspect = dstW / dstH;
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (dstAspect > imgAspect) {
      sh = img.naturalWidth / dstAspect;
      sy = (img.naturalHeight - sh) * 0.46;
    } else {
      sw = img.naturalHeight * dstAspect;
      sx = (img.naturalWidth - sw) * 0.5;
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

    fn.call(this, ctx, w, h, accent || "#ff4fa3", accent2 || "#5ce1e6", prevImg, crop);
    return true;
  }

  /* 1. COPPER: Amiga Copper-list metallic raster bars sweeping vertically to reveal the new scene */
  runCopperTransition(ctx, w, h, accent, accent2, prevImg, crop) {
    const start = performance.now();
    const dur = 1100;
    const barCount = 5;
    const barH = Math.max(5, Math.round(h * 0.048));
    const palette = [accent, accent2, accent, accent2, accent];

    const step = (now) => {
      const raw = Math.min(1, (now - start) / dur);
      const p = 0.5 - 0.5 * Math.cos(raw * Math.PI);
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
    const start = performance.now();
    const dur = 1280;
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
      const raw = Math.min(1, (now - start) / dur);
      const p = 0.5 - 0.5 * Math.cos(raw * Math.PI);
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
    const start = performance.now();
    const dur = 1050;
    const midY = h * 0.5;
    const midX = w * 0.5;

    const step = (now) => {
      const raw = Math.min(1, (now - start) / dur);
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
  runCheckerTransition(ctx, w, h, accent, accent2, prevImg, crop) {
    const start = performance.now();
    const dur = 1180;
    const cols = 12;
    const rows = Math.max(5, Math.round((h / w) * cols));
    const tileW = w / cols;
    const tileH = h / rows;

    const step = (now) => {
      const raw = Math.min(1, (now - start) / dur);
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

          this._drawPrevSlice(ctx, prevImg, crop, drawX, dy, drawW + 0.6, tileH + 0.6, w, h, dx, dy, tileW, tileH);

          // Neon specular glint as tile reaches edge-on angle
          if (local > 0.15) {
            const glint = Math.sin(local * Math.PI) * 0.72;
            ctx.fillStyle = (c + r) % 2 === 0 ? accent : accent2;
            ctx.globalAlpha = glint;
            ctx.fillRect(drawX, dy, Math.max(1.5, drawW * 0.22), tileH + 0.6);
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
  { id: "copper", label: "COPPER" },
  { id: "plasma", label: "PLASMA" },
  { id: "crt", label: "CRT" },
  { id: "checker", label: "CHECKER" }
];

window.PixelSceneFX = PixelSceneFX;
