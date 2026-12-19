/* Mouse or touch: no focus ring around what was clicked. The Tab key brings it back for keyboard users (styles.css). */
    addEventListener("pointerdown", () => document.documentElement.setAttribute("data-pointer", ""), true);
    addEventListener("keydown", (e) => { if (e.key === "Tab") document.documentElement.removeAttribute("data-pointer"); }, true);

/* Soft, warm, damped Web Audio tactile micro-clicks (on by default, toggle via SFX) */
    const tactileAudio = {
      enabled: true,
      ctx: null,
      _lastBlipIdx: -1,
      _nextIdx: -1,
      _nextBuf: null,
      _loading: false,
      _gestureLocked: false,
      _armed: false,
      onStateChange: null,
      _blipClips: [
        "https://live.sett.ee/audio/blip-01-fresh-blip-loaded.mp3",
        "https://live.sett.ee/audio/blip-02-update-received.mp3",
        "https://live.sett.ee/audio/blip-03-fresh-content.mp3",
        "https://live.sett.ee/audio/blip-04-incoming-blip.mp3",
        "https://live.sett.ee/audio/blip-05-blip-inbound.mp3",
        "https://live.sett.ee/audio/blip-06-microblog-received.mp3",
        "https://live.sett.ee/audio/blip-07-new-blip.mp3",
        "https://live.sett.ee/audio/blip-08-hot-off-the-wire.mp3",
        "https://live.sett.ee/audio/blip-09-signal-locked.mp3",
        "https://live.sett.ee/audio/blip-10-blip-dropped.mp3",
        "https://live.sett.ee/audio/blip-11-fresh-signal.mp3",
        "https://live.sett.ee/audio/blip-12-blip-alert.mp3"
      ],
      tick(freq = 520, dur = 0.022, gainVal = 0.032) {
        if (!this.enabled) return;
        this._tone(freq, freq * 0.55, dur, gainVal, "triangle", 0);
      },
      /* Sound is "unlocked" only when the shared context is really running (never inferred from an event). */
      isUnlocked() {
        return !!(this.ctx && this.ctx.state === "running");
      },
      /* One shared AudioContext, created lazily (never at page load without a gesture). */
      _ensureCtx() {
        if (!this.ctx) {
          this.ctx = new (window.AudioContext || window.webkitAudioContext)();
          this.ctx.addEventListener("statechange", () => {
            if (this.isUnlocked() && !this._nextBuf) this._loadNextClip();
            if (this.onStateChange) this.onStateChange();
          });
          if (this.onStateChange) this.onStateChange();
        }
        return this.ctx;
      },
      /* Make sure the context exists and ask it to run (call from inside a user gesture). */
      unlock() {
        if (!this.enabled) return;
        try {
          const ctx = this._ensureCtx();
          if (ctx.state !== "running") { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); }
        } catch (_) {}
      },
      /* Lifetime capture listeners: every real gesture re-arms. _gestureLocked lets the SFX button tell
         "clicked while LOCKED" apart from "clicked while ON" (pointerdown runs before the button's click). */
      armListeners() {
        if (this._armed) return;
        this._armed = true;
        const onGesture = () => { this._gestureLocked = !this.isUnlocked(); this.unlock(); };
        ["pointerdown", "keydown", "touchend"].forEach((ev) => {
          document.addEventListener(ev, onGesture, { capture: true, passive: true });
        });
        // Bubble phase = after the SFX button's own click handler: the flag never outlives the click it belongs to.
        document.addEventListener("click", () => { this._gestureLocked = false; });
        // Firefox says when the site may play without a gesture (per-site "allow audio"): warm the context at load
        // so the first blip is not lost to a slow audio start, and the button reads SFX:ON straight away.
        try {
          if (navigator.getAutoplayPolicy && navigator.getAutoplayPolicy("audiocontext") === "allowed") this.unlock();
        } catch (_) {}
      },
      lockedForToggle() {
        return !this.isUnlocked() || this._gestureLocked;
      },
      /* Fetch + decode only the next clip (never the same clip twice in a row). Failure leaves no buffer. */
      _loadNextClip() {
        if (this._loading || !this.ctx) return;
        const list = this._blipClips;
        let idx = Math.floor(Math.random() * list.length);
        if (list.length > 1 && idx === this._lastBlipIdx) idx = (idx + 1) % list.length;
        this._nextIdx = idx;
        this._nextBuf = null;
        this._loading = true;
        const ctx = this.ctx;
        try {
          fetch(list[idx])
            .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); })
            .then((ab) => ctx.decodeAudioData(ab))
            .then((buf) => { if (this._nextIdx === idx) this._nextBuf = buf; })
            .catch(() => {})
            .then(() => { this._loading = false; });
        } catch (_) { this._loading = false; }
      },
      /* One tab per live event: the tab that gets the Web Lock "settee-sfx:<key>" plays and holds it 15 s, so other
         tabs of this origin skip that event. No key or no navigator.locks: play as before. */
      _oneTab(key, play) {
        if (!key || !navigator.locks || !navigator.locks.request) { play(); return; }
        try {
          let asked = false; // a request the browser rejects before asking any tab must not cost the sound
          navigator.locks.request("settee-sfx:" + key, { ifAvailable: true }, (lock) => {
            asked = true;
            if (!lock) return;
            play();
            return new Promise((resolve) => setTimeout(resolve, 15000));
          }).catch(() => { if (!asked) play(); });
        } catch (_) { play(); }
      },
      /* Random snappy hyper-commentator stinger at 10% volume when a live Blip arrives.
         Bounded wait (~2 s) for the context to start (zero-click "site allows sound" case) and for the clip to
         decode; after that: chime if the context runs, else silence for good (nothing fires on a later click). */
      blipVoice(key) {
        if (!this.enabled) return;
        let ctx;
        try {
          ctx = this._ensureCtx();
          if (ctx.state !== "running") { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); }
        } catch (_) { return; }
        if (!this._nextBuf) this._loadNextClip();
        const t0 = Date.now();
        const attempt = () => {
          if (!this.enabled) return;
          const running = ctx.state === "running";
          if (!(running && this._nextBuf) && Date.now() - t0 < 2000) { setTimeout(attempt, 100); return; }
          if (!running) return;
          this._oneTab(key, () => {
            const buf = this._nextBuf;
            if (buf) {
              try {
                const src = ctx.createBufferSource();
                const g = ctx.createGain();
                g.gain.value = 0.10;
                src.buffer = buf;
                src.connect(g);
                g.connect(ctx.destination);
                src.start();
                this._lastBlipIdx = this._nextIdx;
                this._nextBuf = null;
              } catch (_) { this.chime(); }
            } else {
              this.chime();
            }
            this._loadNextClip();
          });
        };
        attempt();
      },
      /* Warm, chill two-note chime when a live Post arrives (or fallback) */
      chime() {
        if (!this.enabled) return;
        this._tone(587.33, 587.33, 0.16, 0.045, "sine", 0);      // D5
        this._tone(880.00, 872.00, 0.28, 0.040, "triangle", 0.11); // A5
      },
      _tone(f1, f2, dur, gainVal, type, delay) {
        try {
          this._ensureCtx();
          if (this.ctx.state === "suspended") this.ctx.resume();
          const now = this.ctx.currentTime + delay;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(f1, now);
          osc.frequency.exponentialRampToValueAtTime(f2, now + dur);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(gainVal, now + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
          osc.connect(g);
          g.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + dur + 0.02);
        } catch (_) {}
      }
    };

    const SCENES = [
      {
        id: "01", slug: "01-bladerunner", name: "BLADE RUNNER",
        blipLabel: ":: NEON SIGN // RECENT BLIPS",
        footerTag: "SCENE 01: BLADE RUNNER NOIR",
        accent: "#ff4fa3", accent2: "#5ce1e6",
        fx: {
          rain: 1.0, rainColor: "185, 225, 255", mist: 1.0, mistColor: "190, 210, 240",
          pulseColor: "255, 62, 157", searchlight: true,
          glows: [
            { x: 0.40, y: 0.32, r: 0.24, color: "255, 62, 157", alpha: 0.16, speed: 1.8, phase: 0, flicker: true, imgSpace: true },
            { x: 0.608, y: 0.155, r: 0.22, color: "255, 180, 90", alpha: 0.15, speed: 1.3, phase: 1.5, flicker: true, imgSpace: true },
            { x: 0.42, y: 0.34, r: 0.20, color: "56, 232, 255", alpha: 0.11, speed: 2.1, phase: 2.4, flicker: false, imgSpace: true }
          ],
          blinks: [
            { x: 0.608, y: 0.155, color: "255, 200, 120", speed: 1.8, phase: 0.4, size: 2, flicker: true, imgSpace: true },
            { x: 0.560, y: 0.675, color: "255, 195, 110", speed: 2.2, phase: 1.1, size: 2, soft: true, imgSpace: true }
          ]
        }
      },
      {
        id: "02", slug: "02-overpass", name: "LA OVERPASS 1985",
        blipLabel: ":: HWY MATRIX // RECENT BLIPS",
        footerTag: "SCENE 02: LA OVERPASS 1985",
        accent: "#ff5a67", accent2: "#ffb347",
        fx: {
          rain: 0.68, rainColor: "215, 210, 205", mist: 0.9, mistColor: "255, 190, 120",
          pulseColor: "255, 75, 92", headlightSweep: true,
          glows: [
            { x: 0.42, y: 0.55, r: 0.25, color: "255, 58, 72", alpha: 0.14, speed: 1.6, phase: 0.5, flicker: false },
            { x: 0.74, y: 0.26, r: 0.28, color: "255, 176, 72", alpha: 0.13, speed: 0.9, phase: 2.0, flicker: false }
          ],
          blinks: [
            { x: 0.31, y: 0.19, color: "255, 50, 70", speed: 1.2, phase: 0.0, size: 1, soft: false },
            { x: 0.52, y: 0.14, color: "255, 50, 70", speed: 1.5, phase: 1.7, size: 1, soft: false },
            { x: 0.64, y: 0.21, color: "255, 200, 120", speed: 0.8, phase: 3.0, size: 1, soft: true }
          ]
        }
      },
      {
        id: "03", slug: "03-wargames", name: "WARGAMES LAB",
        blipLabel: ":: CRT TERMINAL // RECENT BLIPS",
        footerTag: "SCENE 03: WARGAMES TERMINAL",
        accent: "#39e681", accent2: "#7dffb3",
        fx: {
          rain: 0, mist: false,
          pulseColor: "57, 255, 136", crtSweep: true, dustMotes: true,
          glows: [
            { x: 0.46, y: 0.48, r: 0.30, color: "57, 255, 136", alpha: 0.14, speed: 2.2, phase: 0, flicker: true },
            { x: 0.64, y: 0.46, r: 0.22, color: "255, 190, 90", alpha: 0.10, speed: 1.0, phase: 1.2, flicker: false }
          ],
          blinks: [
            { x: 0.38, y: 0.54, color: "57, 255, 136", speed: 3.2, phase: 0.1, size: 1, soft: false },
            { x: 0.42, y: 0.56, color: "255, 190, 70", speed: 2.1, phase: 1.4, size: 1, soft: false },
            { x: 0.55, y: 0.52, color: "57, 255, 136", speed: 2.8, phase: 2.7, size: 1, soft: false },
            { x: 0.72, y: 0.60, color: "255, 70, 80", speed: 1.3, phase: 0.8, size: 1, soft: false }
          ]
        }
      },
      {
        id: "04", slug: "04-twinpines", name: "TWIN PINES 1985",
        blipLabel: ":: MALL MARQUEE // RECENT BLIPS",
        footerTag: "SCENE 04: TWIN PINES MALL",
        accent: "#ff9e44", accent2: "#5ce1e6",
        fx: {
          rain: 0.22, rainColor: "235, 215, 190", mist: 1.1, mistColor: "255, 215, 160",
          pulseColor: "255, 158, 68", fluxArcs: false,
          glows: [
            // Flickering parking-lot sodium lamps
            { x: 0.292, y: 0.278, r: 0.22, color: "255, 172, 76", alpha: 0.16, speed: 1.7, phase: 0.3, flicker: true, imgSpace: true },
            { x: 0.818, y: 0.195, r: 0.22, color: "255, 172, 76", alpha: 0.15, speed: 1.3, phase: 2.1, flicker: true, imgSpace: true },
            { x: 0.674, y: 0.072, r: 0.18, color: "255, 172, 76", alpha: 0.13, speed: 1.9, phase: 4.0, flicker: true, imgSpace: true },
            // DeLorean headlights & taillights animated flicker
            { x: 0.568, y: 0.556, r: 0.16, color: "255, 224, 150", alpha: 0.17, speed: 3.1, phase: 0.8, flicker: true, imgSpace: true },
            { x: 0.696, y: 0.586, r: 0.11, color: "255, 62, 58", alpha: 0.18, speed: 2.6, phase: 1.4, flicker: true, imgSpace: true },
            // Neon mall marquee hum
            { x: 0.405, y: 0.185, r: 0.20, color: "92, 225, 230", alpha: 0.13, speed: 2.2, phase: 1.8, flicker: true, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "05", slug: "05-akira", name: "AKIRA // NEO-TOKYO",
        blipLabel: ":: NEO-TOKYO // RECENT BLIPS",
        footerTag: "SCENE 05: AKIRA 1988",
        accent: "#ff2d4e", accent2: "#3ce8ff",
        fx: {
          rain: 0.55, rainColor: "200, 220, 255", mist: 0.85, mistColor: "255, 80, 110",
          pulseColor: "255, 45, 78", bikeStreaks: true, headlightSweep: false,
          glows: [
            // Overpass warm sodium streetlamps flickering along the curve
            { x: 0.340, y: 0.452, r: 0.17, color: "255, 168, 78", alpha: 0.15, speed: 1.8, phase: 0.5, flicker: true, imgSpace: true },
            { x: 0.470, y: 0.372, r: 0.16, color: "255, 168, 78", alpha: 0.14, speed: 2.1, phase: 1.9, flicker: true, imgSpace: true },
            { x: 0.582, y: 0.262, r: 0.14, color: "255, 168, 78", alpha: 0.13, speed: 1.5, phase: 3.1, flicker: true, imgSpace: true },
            // Bike headlight beam glow on wet road
            { x: 0.538, y: 0.576, r: 0.13, color: "230, 245, 255", alpha: 0.16, speed: 3.2, phase: 0.2, flicker: true, imgSpace: true },
            // Red taillight glow
            { x: 0.60, y: 0.54, r: 0.18, color: "255, 45, 78", alpha: 0.16, speed: 2.4, phase: 0, flicker: false, imgSpace: true }
          ],
          blinks: [
            // Overpass streetlamp bulbs
            { x: 0.340, y: 0.452, color: "255, 195, 105", speed: 2.0, phase: 0.2, size: 2, flicker: true, imgSpace: true },
            { x: 0.470, y: 0.372, color: "255, 195, 105", speed: 2.3, phase: 1.4, size: 2, flicker: true, imgSpace: true },
            { x: 0.582, y: 0.262, color: "255, 195, 105", speed: 1.7, phase: 2.6, size: 2, flicker: true, imgSpace: true },
            { x: 0.538, y: 0.576, color: "245, 252, 255", speed: 3.5, phase: 0.0, size: 2, flicker: true, imgSpace: true },
            // Distant Neo-Tokyo skyscraper beacons & windows twinkling on the right
            { x: 0.855, y: 0.160, color: "60, 232, 255", speed: 1.6, phase: 0.8, size: 2, soft: true, imgSpace: true },
            { x: 0.902, y: 0.310, color: "255, 190, 95", speed: 2.1, phase: 2.2, size: 2, soft: true, imgSpace: true },
            { x: 0.950, y: 0.480, color: "255, 58, 86", speed: 1.4, phase: 1.1, size: 2, soft: false, imgSpace: true }
          ]
        }
      },
      {
        id: "06", slug: "06-matrix", name: "THE MATRIX // PHONEBOOTH",
        blipLabel: ":: HARDLINE // RECENT BLIPS",
        footerTag: "SCENE 06: THE MATRIX 1999",
        accent: "#36f084", accent2: "#8affb9",
        fx: {
          rain: 0.45, rainColor: "110, 175, 138", mist: 0.85, mistColor: "48, 128, 86",
          pulseColor: "54, 240, 132", matrixCode: true, crtSweep: false,
          glows: [
            { x: 0.65, y: 0.55, r: 0.24, color: "255, 198, 92", alpha: 0.16, speed: 1.4, phase: 0.2, flicker: true },
            { x: 0.79, y: 0.17, r: 0.22, color: "54, 220, 128", alpha: 0.13, speed: 1.9, phase: 1.4, flicker: true }
          ],
          blinks: [
            { x: 0.79, y: 0.15, color: "90, 240, 155", speed: 1.6, phase: 0, size: 2, soft: true }
          ]
        }
      },
      {
        id: "07", slug: "07-ghostbusters", name: "GHOSTBUSTERS // HOOK & LADDER 8",
        blipLabel: ":: FIREHOUSE // RECENT BLIPS",
        footerTag: "SCENE 07: GHOSTBUSTERS 1984",
        accent: "#ff4155", accent2: "#4aa8ff",
        fx: {
          rain: 0.30, rainColor: "195, 215, 245", mist: 0.85, mistColor: "150, 220, 195",
          pulseColor: "74, 168, 255", sirenSweep: true, ectoWisps: true,
          glows: [
            { x: 0.650, y: 0.495, r: 0.16, color: "255, 190, 95", alpha: 0.12, speed: 1.2, phase: 0.3, flicker: true, imgSpace: true }
          ],
          blinks: [
            { x: 0.552, y: 0.542, color: "74, 168, 255", speed: 2.1, phase: 0, size: 2, soft: true, imgSpace: true },
            { x: 0.578, y: 0.556, color: "255, 55, 75", speed: 2.1, phase: 3.14, size: 2, soft: true, imgSpace: true },
            { x: 0.650, y: 0.495, color: "255, 200, 110", speed: 1.8, phase: 1.1, size: 2, flicker: true, imgSpace: true }
          ]
        }
      },
      {
        id: "08", slug: "08-thething", name: "THE THING // OUTPOST 31",
        blipLabel: ":: OUTPOST 31 // RECENT BLIPS",
        footerTag: "SCENE 08: THE THING 1982",
        accent: "#78c6ff", accent2: "#ffb35c",
        fx: {
          rain: 0, mist: 1.35, mistColor: "175, 218, 255",
          pulseColor: "120, 198, 255", blizzardSnow: true,
          glows: [{ x: 0.66, y: 0.56, r: 0.26, color: "255, 175, 85", alpha: 0.14, speed: 1.2, phase: 0, flicker: false }],
          blinks: [{ x: 0.74, y: 0.16, color: "255, 55, 75", speed: 1.3, phase: 0.5, size: 2, soft: false }]
        }
      },
      {
        id: "09", slug: "09-poltergeist", name: "POLTERGEIST // CRT STATIC",
        blipLabel: ":: CHANNEL 03 // RECENT BLIPS",
        footerTag: "SCENE 09: POLTERGEIST 1982",
        accent: "#bcd4ff", accent2: "#7aaeff",
        fx: {
          rain: 0, mist: false,
          pulseColor: "188, 212, 255", tvStatic: true, crtSweep: true,
          glows: [{ x: 0.66, y: 0.54, r: 0.34, color: "175, 210, 255", alpha: 0.16, speed: 6.5, phase: 0, flicker: true }],
          blinks: []
        }
      },
      {
        id: "10", slug: "10-twinpeaks", name: "TWIN PEAKS // DOUBLE R DINER",
        blipLabel: ":: DOUBLE R // RECENT BLIPS",
        footerTag: "SCENE 10: TWIN PEAKS 1990",
        accent: "#ff9a52", accent2: "#40d4c4",
        fx: {
          rain: 0, mist: false,
          pulseColor: "255, 154, 82", fireflies: true,
          glows: [
            { x: 0.64, y: 0.52, r: 0.28, color: "255, 165, 80", alpha: 0.14, speed: 1.0, phase: 0, flicker: false },
            { x: 0.72, y: 0.42, r: 0.22, color: "64, 212, 196", alpha: 0.12, speed: 1.8, phase: 1.4, flicker: true }
          ],
          blinks: []
        }
      },
      {
        id: "11", slug: "11-knightrider", name: "KNIGHT RIDER // K.I.T.T. 1982",
        blipLabel: ":: K.I.T.T. // RECENT BLIPS",
        footerTag: "SCENE 11: KNIGHT RIDER 1982",
        accent: "#ff2d42", accent2: "#ffb35c",
        fx: {
          rain: 0, mist: 0.45, mistColor: "110, 125, 175",
          pulseColor: "255, 45, 66", kittScanner: true,
          glows: [
            { x: 0.256, y: 0.432, r: 0.16, color: "255, 185, 88", alpha: 0.15, speed: 1.5, phase: 0.2, flicker: true, imgSpace: true },
            { x: 0.340, y: 0.420, r: 0.16, color: "255, 185, 88", alpha: 0.14, speed: 1.9, phase: 1.6, flicker: true, imgSpace: true },
            { x: 0.150, y: 0.398, r: 0.12, color: "85, 225, 255", alpha: 0.12, speed: 2.6, phase: 0.8, flicker: true, imgSpace: true }
          ],
          blinks: [
            { x: 0.256, y: 0.432, color: "255, 210, 120", speed: 1.8, phase: 0.4, size: 2, flicker: true, imgSpace: true },
            { x: 0.340, y: 0.420, color: "255, 210, 120", speed: 2.1, phase: 1.7, size: 2, flicker: true, imgSpace: true },
            { x: 0.150, y: 0.398, color: "255, 85, 105", speed: 2.8, phase: 0.9, size: 2, flicker: true, imgSpace: true }
          ]
        }
      },
      {
        id: "12", slug: "12-nostromo", name: "ALIEN // NOSTROMO 1979",
        blipLabel: ":: MU-TH-UR // RECENT BLIPS",
        footerTag: "SCENE 12: NOSTROMO 1979",
        accent: "#ffa240", accent2: "#39e681",
        fx: {
          rain: 0, mist: false,
          pulseColor: "57, 230, 129", cryoSteam: true, crtSweep: true,
          glows: [
            { x: 0.825, y: 0.520, r: 0.22, color: "57, 230, 129", alpha: 0.17, speed: 2.3, phase: 0.0, flicker: true, imgSpace: true },
            { x: 0.268, y: 0.225, r: 0.18, color: "255, 162, 64", alpha: 0.16, speed: 1.4, phase: 0.8, flicker: true, imgSpace: true },
            { x: 0.625, y: 0.315, r: 0.18, color: "255, 162, 64", alpha: 0.15, speed: 1.7, phase: 2.1, flicker: true, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "13", slug: "13-tron-arcade", name: "TRON // FLYNN'S ARCADE 1982",
        blipLabel: ":: FLYNN'S // RECENT BLIPS",
        footerTag: "SCENE 13: TRON 1982",
        accent: "#38e8ff", accent2: "#ff9a3c",
        fx: {
          rain: 0.65, rainColor: "170, 230, 255", mist: 0.35, mistColor: "120, 220, 255",
          pulseColor: "56, 232, 255", crtSweep: false, headlightSweep: false,
          glows: [
            { x: 0.62, y: 0.44, r: 0.26, color: "56, 232, 255", alpha: 0.15, speed: 2.0, phase: 0.0, flicker: true, imgSpace: true },
            { x: 0.72, y: 0.50, r: 0.22, color: "255, 154, 60", alpha: 0.14, speed: 1.5, phase: 1.4, flicker: true, imgSpace: true }
          ],
          blinks: [
            { x: 0.58, y: 0.38, color: "56, 232, 255", speed: 2.8, phase: 0.3, size: 2, soft: true, imgSpace: true },
            { x: 0.74, y: 0.46, color: "255, 154, 60", speed: 2.1, phase: 1.6, size: 2, soft: true, imgSpace: true }
          ]
        }
      },
      {
        id: "14", slug: "14-lostboys-pier", name: "THE LOST BOYS // SANTA CARLA 1987",
        blipLabel: ":: BOARDWALK // RECENT BLIPS",
        footerTag: "SCENE 14: THE LOST BOYS 1987",
        accent: "#ffb35c", accent2: "#40d4c4",
        fx: {
          rain: 0, mist: 0.85, mistColor: "175, 200, 225",
          pulseColor: "255, 179, 92", crtSweep: false, headlightSweep: false,
          glows: [
            { x: 0.66, y: 0.46, r: 0.28, color: "255, 179, 92", alpha: 0.14, speed: 1.3, phase: 0.0, flicker: false, imgSpace: true },
            { x: 0.78, y: 0.38, r: 0.24, color: "64, 212, 196", alpha: 0.12, speed: 1.8, phase: 1.9, flicker: true, imgSpace: true }
          ],
          blinks: [
            { x: 0.60, y: 0.44, color: "255, 210, 120", speed: 2.2, phase: 0.0, size: 1, soft: true, imgSpace: true },
            { x: 0.68, y: 0.41, color: "255, 210, 120", speed: 2.2, phase: 1.2, size: 1, soft: true, imgSpace: true },
            { x: 0.76, y: 0.38, color: "255, 90, 110", speed: 2.2, phase: 2.4, size: 1, soft: true, imgSpace: true }
          ]
        }
      },
      {
        id: "15", slug: "15-terminator-technoir", name: "THE TERMINATOR // TECH NOIR 1984",
        blipLabel: ":: TECH NOIR // RECENT BLIPS",
        footerTag: "SCENE 15: THE TERMINATOR 1984",
        accent: "#ff3e9d", accent2: "#5ce1e6",
        fx: {
          rain: 0.9, rainColor: "180, 220, 255", mist: 0.4, mistColor: "140, 200, 255",
          pulseColor: "255, 62, 157", crtSweep: false, headlightSweep: false,
          glows: [
            { x: 0.62, y: 0.42, r: 0.28, color: "255, 62, 157", alpha: 0.15, speed: 2.4, phase: 0.0, flicker: true, imgSpace: true },
            { x: 0.76, y: 0.60, r: 0.24, color: "74, 180, 255", alpha: 0.15, speed: 4.5, phase: 1.1, flicker: true, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "16", slug: "16-diehard-nakatomi", name: "DIE HARD // NAKATOMI PLAZA 1988",
        blipLabel: ":: NAKATOMI // RECENT BLIPS",
        footerTag: "SCENE 16: DIE HARD 1988",
        accent: "#ffb84d", accent2: "#78b8ff",
        fx: {
          rain: 0, mist: 0.35, mistColor: "160, 185, 220",
          pulseColor: "255, 184, 77", crtSweep: false, headlightSweep: true,
          glows: [
            { x: 0.68, y: 0.58, r: 0.28, color: "255, 184, 77", alpha: 0.14, speed: 1.2, phase: 0.0, flicker: false, imgSpace: true }
          ],
          blinks: [
            { x: 0.74, y: 0.18, color: "255, 50, 70", speed: 1.4, phase: 0.0, size: 2, soft: false, imgSpace: true },
            { x: 0.56, y: 0.64, color: "255, 195, 80", speed: 1.8, phase: 1.2, size: 1, soft: true, imgSpace: true },
            { x: 0.80, y: 0.64, color: "255, 195, 80", speed: 1.8, phase: 2.4, size: 1, soft: true, imgSpace: true }
          ]
        }
      },
      {
        id: "17", slug: "17-shining-overlook", name: "THE SHINING // OVERLOOK",
        blipLabel: ":: ROOM 237 // RECENT BLIPS",
        footerTag: "SCENE 17: THE SHINING 1980",
        accent: "#ffb35c", accent2: "#7ec8ff",
        fx: {
          rain: 0, mist: 0.95, mistColor: "175, 210, 245",
          pulseColor: "255, 179, 92", blizzardSnow: true,
          glows: [
            { x: 0.52, y: 0.48, r: 0.28, color: "255, 179, 92", alpha: 0.15, speed: 1.1, phase: 0.0, flicker: false, imgSpace: true },
            { x: 0.72, y: 0.52, r: 0.20, color: "255, 195, 110", alpha: 0.12, speed: 1.5, phase: 1.4, flicker: true, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "18", slug: "18-et-forest", name: "E.T. // MOONLIT FOREST",
        blipLabel: ":: REDWOODS // RECENT BLIPS",
        footerTag: "SCENE 18: E.T. 1982",
        accent: "#7ce0ff", accent2: "#ffc46b",
        fx: {
          rain: 0, mist: 1.0, mistColor: "145, 210, 245",
          pulseColor: "124, 224, 255", fireflies: true,
          glows: [
            { x: 0.48, y: 0.28, r: 0.30, color: "124, 224, 255", alpha: 0.14, speed: 0.9, phase: 0.0, flicker: false, imgSpace: true },
            { x: 0.62, y: 0.60, r: 0.22, color: "255, 196, 107", alpha: 0.14, speed: 1.6, phase: 1.2, flicker: false, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "19", slug: "19-gremlins-snow", name: "GREMLINS // KINGSTON FALLS",
        blipLabel: ":: KINGSTON // RECENT BLIPS",
        footerTag: "SCENE 19: GREMLINS 1984",
        accent: "#ff5c6c", accent2: "#ffcf6e",
        fx: {
          rain: 0, mist: 0.55, mistColor: "190, 210, 235",
          pulseColor: "255, 92, 108", blizzardSnow: true,
          glows: [
            { x: 0.44, y: 0.44, r: 0.24, color: "255, 207, 110", alpha: 0.15, speed: 1.8, phase: 0.3, flicker: true, imgSpace: true },
            { x: 0.68, y: 0.50, r: 0.22, color: "255, 92, 108", alpha: 0.13, speed: 1.4, phase: 1.9, flicker: false, imgSpace: true }
          ],
          blinks: [
            { x: 0.40, y: 0.38, color: "255, 220, 125", speed: 2.2, phase: 0.0, size: 1, soft: true, imgSpace: true },
            { x: 0.48, y: 0.38, color: "255, 92, 108", speed: 2.2, phase: 1.1, size: 1, soft: true, imgSpace: true }
          ]
        }
      },
      {
        id: "20", slug: "20-close-encounters", name: "CLOSE ENCOUNTERS // DEVILS TOWER",
        blipLabel: ":: FIVE TONES // RECENT BLIPS",
        footerTag: "SCENE 20: CLOSE ENCOUNTERS 1977",
        accent: "#c96eff", accent2: "#ffd166",
        fx: {
          rain: 0, mist: 0.70, mistColor: "180, 130, 230",
          pulseColor: "201, 110, 255",
          glows: [
            { x: 0.54, y: 0.24, r: 0.34, color: "201, 110, 255", alpha: 0.17, speed: 1.6, phase: 0.0, flicker: true, imgSpace: true },
            { x: 0.64, y: 0.66, r: 0.20, color: "255, 209, 102", alpha: 0.15, speed: 1.2, phase: 1.7, flicker: false, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "21", slug: "21-bttf-clocktower", name: "BTTF // CLOCK TOWER 1955",
        blipLabel: ":: 10:04 PM // RECENT BLIPS",
        footerTag: "SCENE 21: BACK TO THE FUTURE 1985",
        accent: "#4ce2ff", accent2: "#ffd269",
        fx: {
          rain: 1.0, rainColor: "185, 232, 255", mist: 0.65, mistColor: "120, 210, 255",
          pulseColor: "76, 226, 255",
          glows: [
            { x: 0.50, y: 0.24, r: 0.28, color: "76, 226, 255", alpha: 0.17, speed: 3.4, phase: 0.2, flicker: true, imgSpace: true },
            { x: 0.50, y: 0.44, r: 0.24, color: "255, 210, 105", alpha: 0.15, speed: 1.4, phase: 1.5, flicker: false, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "22", slug: "22-jurassic-fence", name: "JURASSIC PARK // PADDOCK",
        blipLabel: ":: 10,000V // RECENT BLIPS",
        footerTag: "SCENE 22: JURASSIC PARK 1993",
        accent: "#ff3b4e", accent2: "#ffd15c",
        fx: {
          rain: 1.0, rainColor: "180, 215, 235", mist: 0.80, mistColor: "110, 155, 140",
          pulseColor: "255, 59, 78", headlightSweep: true,
          glows: [
            { x: 0.56, y: 0.38, r: 0.22, color: "255, 59, 78", alpha: 0.16, speed: 2.0, phase: 0.0, flicker: true, imgSpace: true },
            { x: 0.42, y: 0.60, r: 0.24, color: "255, 209, 92", alpha: 0.14, speed: 1.3, phase: 1.3, flicker: false, imgSpace: true }
          ],
          blinks: [
            { x: 0.56, y: 0.34, color: "255, 59, 78", speed: 1.8, phase: 0.0, size: 2, soft: false, imgSpace: true },
            { x: 0.72, y: 0.36, color: "255, 59, 78", speed: 1.8, phase: 1.6, size: 2, soft: false, imgSpace: true }
          ]
        }
      },
      {
        id: "23", slug: "23-robocop-detroit", name: "ROBOCOP // OLD DETROIT",
        blipLabel: ":: OCP METRO // RECENT BLIPS",
        footerTag: "SCENE 23: ROBOCOP 1987",
        accent: "#ff8c42", accent2: "#4aa8ff",
        fx: {
          rain: 0.25, rainColor: "195, 215, 240", mist: 0.95, mistColor: "255, 155, 95",
          pulseColor: "255, 140, 66", sirenSweep: true,
          glows: [
            { x: 0.58, y: 0.46, r: 0.28, color: "255, 140, 66", alpha: 0.16, speed: 1.4, phase: 0.0, flicker: true, imgSpace: true },
            { x: 0.36, y: 0.56, r: 0.22, color: "74, 168, 255", alpha: 0.14, speed: 2.2, phase: 1.5, flicker: true, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "24", slug: "24-miami-vice", name: "MIAMI VICE // OCEAN DRIVE",
        blipLabel: ":: OCEAN DR // RECENT BLIPS",
        footerTag: "SCENE 24: MIAMI VICE 1984",
        accent: "#ff5ec4", accent2: "#4df3ff",
        fx: {
          rain: 0, mist: 0.35, mistColor: "255, 120, 210",
          pulseColor: "255, 94, 196",
          glows: [
            { x: 0.46, y: 0.36, r: 0.28, color: "255, 94, 196", alpha: 0.16, speed: 1.5, phase: 0.0, flicker: true, imgSpace: true },
            { x: 0.68, y: 0.42, r: 0.26, color: "77, 243, 255", alpha: 0.15, speed: 1.8, phase: 1.4, flicker: false, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "25", slug: "25-bigtrouble", name: "BIG TROUBLE // CHINATOWN",
        blipLabel: ":: PORK CHOP // RECENT BLIPS",
        footerTag: "SCENE 25: BIG TROUBLE 1986",
        accent: "#36ff9f", accent2: "#ff4757",
        fx: {
          rain: 0.65, rainColor: "175, 240, 210", mist: 0.75, mistColor: "60, 225, 155",
          pulseColor: "54, 255, 159",
          glows: [
            { x: 0.54, y: 0.44, r: 0.28, color: "54, 255, 159", alpha: 0.16, speed: 1.9, phase: 0.2, flicker: true, imgSpace: true },
            { x: 0.38, y: 0.36, r: 0.22, color: "255, 71, 87", alpha: 0.15, speed: 1.3, phase: 1.6, flicker: false, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "26", slug: "26-goonies-coast", name: "THE GOONIES // ASTORIA COVE",
        blipLabel: ":: ASTORIA // RECENT BLIPS",
        footerTag: "SCENE 26: THE GOONIES 1985",
        accent: "#88c0e8", accent2: "#ffb85c",
        fx: {
          rain: 0.20, rainColor: "190, 218, 240", mist: 1.1, mistColor: "160, 195, 225",
          pulseColor: "136, 192, 232", searchlight: true,
          glows: [
            { x: 0.66, y: 0.40, r: 0.26, color: "255, 184, 92", alpha: 0.15, speed: 1.2, phase: 0.0, flicker: false, imgSpace: true },
            { x: 0.44, y: 0.54, r: 0.22, color: "136, 192, 232", alpha: 0.12, speed: 1.0, phase: 1.8, flicker: false, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "27", slug: "27-jaws-amity", name: "JAWS // AMITY HARBOR",
        blipLabel: ":: AMITY // RECENT BLIPS",
        footerTag: "SCENE 27: JAWS 1975",
        accent: "#58b8e8", accent2: "#ff9b54",
        fx: {
          rain: 0, mist: 0.95, mistColor: "145, 185, 220",
          pulseColor: "88, 184, 232",
          glows: [
            { x: 0.68, y: 0.44, r: 0.24, color: "255, 155, 84", alpha: 0.15, speed: 1.1, phase: 0.3, flicker: true, imgSpace: true },
            { x: 0.32, y: 0.56, r: 0.22, color: "88, 184, 232", alpha: 0.12, speed: 0.9, phase: 1.7, flicker: false, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "28", slug: "28-elmstreet", name: "ELM STREET // MIDNIGHT",
        blipLabel: ":: 1428 ELM // RECENT BLIPS",
        footerTag: "SCENE 28: ELM STREET 1984",
        accent: "#ff6b4a", accent2: "#ffd07b",
        fx: {
          rain: 0, mist: 1.05, mistColor: "155, 165, 195",
          pulseColor: "255, 107, 74",
          glows: [
            { x: 0.38, y: 0.34, r: 0.28, color: "255, 195, 102", alpha: 0.16, speed: 2.3, phase: 0.4, flicker: true, imgSpace: true },
            { x: 0.64, y: 0.48, r: 0.20, color: "255, 107, 74", alpha: 0.13, speed: 1.4, phase: 1.9, flicker: false, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "29", slug: "29-beetlejuice", name: "BEETLEJUICE // HILLTOP",
        blipLabel: ":: MAITLAND // RECENT BLIPS",
        footerTag: "SCENE 29: BEETLEJUICE 1988",
        accent: "#b86bff", accent2: "#4dff9e",
        fx: {
          rain: 0, mist: 1.0, mistColor: "150, 125, 195",
          pulseColor: "184, 107, 255",
          glows: [
            { x: 0.52, y: 0.34, r: 0.26, color: "77, 255, 158", alpha: 0.16, speed: 1.6, phase: 0.2, flicker: true, imgSpace: true },
            { x: 0.42, y: 0.46, r: 0.28, color: "184, 107, 255", alpha: 0.14, speed: 1.2, phase: 1.5, flicker: false, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "30", slug: "30-breakfastclub", name: "BREAKFAST CLUB // LIBRARY",
        blipLabel: ":: SHERMER // RECENT BLIPS",
        footerTag: "SCENE 30: BREAKFAST CLUB 1985",
        accent: "#ffb85c", accent2: "#7ab8ff",
        fx: {
          rain: 0, mist: 0.45, mistColor: "215, 185, 145",
          pulseColor: "255, 184, 92", fireflies: true,
          glows: [
            { x: 0.50, y: 0.26, r: 0.30, color: "122, 184, 255", alpha: 0.12, speed: 0.9, phase: 0.0, flicker: false, imgSpace: true },
            { x: 0.36, y: 0.58, r: 0.22, color: "255, 184, 92", alpha: 0.15, speed: 1.4, phase: 1.2, flicker: true, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "31", slug: "31-escape-ny", name: "ESCAPE FROM NY // BRIDGE",
        blipLabel: ":: 1997 NYC // RECENT BLIPS",
        footerTag: "SCENE 31: ESCAPE FROM NY 1981",
        accent: "#ff7e42", accent2: "#8ec5ff",
        fx: {
          rain: 0, mist: 0.9, mistColor: "135, 145, 170",
          pulseColor: "255, 126, 66", searchlight: true,
          glows: [
            { x: 0.34, y: 0.62, r: 0.24, color: "255, 126, 66", alpha: 0.17, speed: 2.2, phase: 0.5, flicker: true, imgSpace: true },
            { x: 0.66, y: 0.58, r: 0.22, color: "255, 154, 82", alpha: 0.15, speed: 1.8, phase: 1.9, flicker: true, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "32", slug: "32-fifth-element", name: "FIFTH ELEMENT // SKY LANES",
        blipLabel: ":: 2263 NYC // RECENT BLIPS",
        footerTag: "SCENE 32: FIFTH ELEMENT 1997",
        accent: "#ff8c38", accent2: "#4ce6ff",
        fx: {
          rain: 0.18, rainColor: "160, 225, 255", mist: 0.85, mistColor: "110, 155, 210",
          pulseColor: "76, 230, 255",
          glows: [
            { x: 0.48, y: 0.46, r: 0.28, color: "255, 140, 56", alpha: 0.16, speed: 1.6, phase: 0.3, flicker: true, imgSpace: true },
            { x: 0.72, y: 0.38, r: 0.26, color: "76, 230, 255", alpha: 0.15, speed: 1.9, phase: 1.4, flicker: false, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "33", slug: "33-topgun-deck", name: "TOP GUN // FLIGHT DECK",
        blipLabel: ":: MIRAMAR // RECENT BLIPS",
        footerTag: "SCENE 33: TOP GUN 1986",
        accent: "#ff844b", accent2: "#ff5ca8",
        fx: {
          rain: 0, mist: 0.75, mistColor: "190, 140, 185",
          pulseColor: "255, 132, 75",
          glows: [
            { x: 0.54, y: 0.56, r: 0.26, color: "255, 152, 76", alpha: 0.16, speed: 1.5, phase: 0.2, flicker: true, imgSpace: true },
            { x: 0.76, y: 0.30, r: 0.20, color: "255, 68, 92", alpha: 0.15, speed: 2.0, phase: 1.3, flicker: true, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "34", slug: "34-taxidriver", name: "TAXI DRIVER // 1976 NYC",
        blipLabel: ":: MIDTOWN // RECENT BLIPS",
        footerTag: "SCENE 34: TAXI DRIVER 1976",
        accent: "#ff4757", accent2: "#ffd15c",
        fx: {
          rain: 0.55, rainColor: "205, 195, 220", mist: 0.95, mistColor: "180, 170, 190",
          pulseColor: "255, 71, 87",
          glows: [
            { x: 0.34, y: 0.38, r: 0.26, color: "255, 71, 87", alpha: 0.16, speed: 1.7, phase: 0.1, flicker: true, imgSpace: true },
            { x: 0.56, y: 0.56, r: 0.24, color: "255, 209, 92", alpha: 0.15, speed: 1.3, phase: 1.6, flicker: true, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "35", slug: "35-standbyme", name: "STAND BY ME // TRESTLE",
        blipLabel: ":: CASTLE ROCK // RECENT BLIPS",
        footerTag: "SCENE 35: STAND BY ME 1986",
        accent: "#ff9a44", accent2: "#7ec8e3",
        fx: {
          rain: 0, mist: 0.75, mistColor: "135, 165, 195",
          pulseColor: "255, 154, 68", fireflies: true,
          glows: [
            { x: 0.34, y: 0.66, r: 0.24, color: "255, 148, 62", alpha: 0.17, speed: 2.4, phase: 0.4, flicker: true, imgSpace: true },
            { x: 0.68, y: 0.44, r: 0.22, color: "255, 220, 150", alpha: 0.13, speed: 1.1, phase: 1.8, flicker: false, imgSpace: true }
          ],
          blinks: []
        }
      },
      {
        id: "36", slug: "36-halloween-1978", name: "HALLOWEEN // HADDONFIELD",
        blipLabel: ":: HADDONFIELD // RECENT BLIPS",
        footerTag: "SCENE 36: HALLOWEEN 1978",
        accent: "#ff8533", accent2: "#7bb3e8",
        fx: {
          rain: 0, mist: 0.70, mistColor: "130, 155, 195",
          pulseColor: "255, 133, 51",
          glows: [
            { x: 0.36, y: 0.56, r: 0.22, color: "255, 133, 51", alpha: 0.16, speed: 2.1, phase: 0.3, flicker: true, imgSpace: true },
            { x: 0.64, y: 0.52, r: 0.22, color: "255, 148, 66", alpha: 0.15, speed: 1.8, phase: 1.7, flicker: true, imgSpace: true }
          ],
          blinks: []
        }
      }
    ];

    const app = {
      scenes: SCENES,
      sceneIdx: 0,
      liveViewers: 0,
      cmdkOpen: false,
      _cmdkIndex: null,
      _cmdkLoading: false,
      mode: "channels",
      tone: "dark",
      fxOn: true,
      blipIdx: 0,
      rantPage: 0,
      rantPerPage: 5,
      rantFilter: "all",
      fxEngine: null,
      cutScenes: new Set(JSON.parse(localStorage.getItem("settee_cut_scenes") || "[]")),
      titleFont: "geist",
      bodyFont: "inter",
      bodyTone: "crisp",
      logoStyle: "auto",
      cycleSeconds: 60,
      transitionStyle: "mix",
      transitionMixIdx: 0,
      cycleTimer: null,
      transitionTimer: null,
      transitionRaf: null,
      drawerOpen: false,

      init() {
        this.loadSettings();
        this.fxEngine = new PixelSceneFX(
          document.getElementById("header-fx"),
          document.getElementById("footer-fx"),
          document.getElementById("footer-emblem-canvas"),
          document.getElementById("incar-canvas")
        );
        this.fxEngine.setEnabled(this.fxOn);
        const stageEl = document.getElementById("scene-stage");
        if (stageEl) stageEl.classList.toggle("fx-off", !this.fxOn);
        this.initSceneSlider();
        this.initHeroSwipe();
        this.initSomaPlayer();
        this.initSomaPjax();
        this.initSidebarReorder();
        this.initTopDrawer();
        this.initMediaModal();
        try { this.syncHeroBlip(); } catch (_) {}
        try { this.initCommandPalette(); } catch (_) {}
        try { this.initInlineHlsVideos(); } catch (_) {}
        try { this.initDitherThumbFallbacks(); } catch (_) {}
        this.bindEvents();
        this.applySettingsUI();
        try { this.renderRantings(); } catch (_) {}
        try { this.renderBlip(); } catch (_) {}
        try { this.renderVisuals(); } catch (_) {}
        try { this.startLivePulses(); } catch (_) {}
        if (window.SETTEE_LIVE_WORKER) {
          try { this.hydrateLiveBlips(window.SETTEE_LIVE_WORKER); } catch (_) {}
          try { this.connectLiveBlipStream(window.SETTEE_LIVE_WORKER); } catch (_) {}
        }
        this.updateReviewCount();
        const _isSubpage = window.location.pathname !== "/" && window.location.pathname !== "/index.html";
        const _startIdx = this.pickInitialSceneIndex();
        this.goToScene(_startIdx, true);
        const _stageEl = document.getElementById("scene-stage");
        if (_stageEl && _isSubpage) {
          _stageEl.classList.add("is-home-link");
          _stageEl.title = "Back to sett.ee home";
          _stageEl.addEventListener("click", (ev) => { if (!ev.target.closest("button, a, #hero-blip-slot")) window.location.href = "/"; });
        }
        this.scheduleAutoCycle();
        const deferBg = window.requestIdleCallback || ((fn) => setTimeout(fn, 600));
        deferBg(() => {
          this.loadExtraScenes();
          this.initUpdatesCard();
          try { this.probeBlipMediaDimensions((window.SETTEE_DATA && window.SETTEE_DATA.blips) || []); } catch (_) {}
        }, { timeout: 1500 });
      },

      resolveRequestedSceneIndex() {
        const matchScene = (raw) => {
          if (!raw) return -1;
          const val = String(raw).trim().toLowerCase();
          if (!val) return -1;
          const byExact = SCENES.findIndex((s) => s.slug.toLowerCase() === val || s.id === val || String(Number(s.id)) === val);
          if (byExact >= 0) return byExact;
          return SCENES.findIndex((s) => s.slug.toLowerCase().includes(val));
        };
        try {
          const qs = new URLSearchParams(window.location.search);
          const qScene = qs.get("scene");
          if (qScene) {
            const idx = matchScene(qScene);
            if (idx >= 0) return idx;
          }
        } catch (_) {}
        try {
          const h = (window.location.hash || "").replace(/^#/, "").trim();
          if (h) {
            const m = /^scene=(.+)$/i.exec(h);
            if (m) {
              const idx = matchScene(decodeURIComponent(m[1]));
              if (idx >= 0) return idx;
            } else if (/^\d{2}(?:-[a-z0-9-]+)?$/i.test(h)) {
              const idx = matchScene(h);
              if (idx >= 0) return idx;
            }
          }
        } catch (_) {}
        return -1;
      },

      pickInitialSceneIndex() {
        const requested = this.resolveRequestedSceneIndex();
        if (requested >= 0) {
          try { sessionStorage.setItem("settee_last_idx", String(requested)); } catch (_) {}
          return requested;
        }
        const edgeId = (
          document.documentElement.dataset.edgeScene ||
          document.getElementById("scene-stage")?.dataset.edgeScene ||
          ""
        ).trim();
        if (edgeId) {
          const edgeIdx = SCENES.findIndex((s) => s.id === edgeId || s.slug === edgeId);
          if (edgeIdx >= 0) {
            try { sessionStorage.setItem("settee_last_idx", String(edgeIdx)); } catch (_) {}
            return edgeIdx;
          }
        }
        const isSubpage = window.location.pathname !== "/" && window.location.pathname !== "/index.html";
        if (!isSubpage) {
          return this.nextKeptIndex(0, 1);
        }
        let prevIdx = -1;
        try { prevIdx = Number(sessionStorage.getItem("settee_last_idx") ?? -1); } catch (_) {}
        let pick = Math.floor(Math.random() * SCENES.length);
        if (pick === prevIdx && SCENES.length > 1) pick = (pick + 1) % SCENES.length;
        const chosen = this.nextKeptIndex(pick, 1);
        try { sessionStorage.setItem("settee_last_idx", String(chosen)); } catch (_) {}
        return chosen;
      },

      async initUpdatesCard() {
        const verEl = document.getElementById("updates-ver");
        const sumEl = document.getElementById("updates-summary");
        const dateEl = document.getElementById("updates-date");
        const cntEl = document.getElementById("updates-counter");
        const prevBtn = document.getElementById("updates-prev");
        const nextBtn = document.getElementById("updates-next");
        const hasCard = !!(verEl && sumEl);
        let liveVersion = "";

        let entries = [
          { v: "v1.3.1", date: "2026-12-06", short: "Compact SITE UPDATES sidebar card reading /changelog.json" }
        ];
        let idx = 0;

        const render = () => {
          const item = entries[idx] || entries[0];
          if (!hasCard || !item) return;
          verEl.textContent = item.v || "";
          sumEl.textContent = item.short || "";
          if (dateEl) dateEl.textContent = item.date || "";
          if (cntEl) cntEl.textContent = `${idx + 1}/${entries.length}`;
        };

        if (prevBtn) prevBtn.onclick = () => {
          idx = (idx - 1 + entries.length) % entries.length;
          render();
          tactileAudio.tick(580, 0.02, 0.025);
        };
        if (nextBtn) nextBtn.onclick = () => {
          idx = (idx + 1) % entries.length;
          render();
          tactileAudio.tick(520, 0.02, 0.025);
        };

        try {
          const res = await fetch("/changelog.json", { credentials: "omit" });
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data?.entries) && data.entries.length) {
              entries = data.entries;
              idx = 0;
              liveVersion = String(data.version || data.entries[0].v || "").slice(0, 40);
            }
          }
        } catch (_) {}
        render();
        // Release tag, bottom right of the hero (every page; only once the live changelog has answered)
        const stage = document.getElementById("scene-stage");
        if (stage && liveVersion && !document.getElementById("scene-version")) {
          const tag = document.createElement("div");
          tag.id = "scene-version";
          tag.className = "scene-version";
          tag.setAttribute("aria-hidden", "true");
          const txt = document.createElement("span");
          txt.className = "micro";
          txt.textContent = liveVersion;
          tag.appendChild(txt);
          stage.appendChild(tag);
        }
      },

      async loadExtraScenes() {
        const workerBase = (window.SETTEE_LIVE_WORKER || "https://live.sett.ee").replace(/\/+$/, "");
        const FX_PRESETS = {
          rain:  { rain: 0.72, rainColor: "180, 220, 255", mist: 0.65, mistColor: "170, 200, 235", glows: [{ x: 0.5, y: 0.36, r: 0.28, color: "92, 225, 230", alpha: 0.12, speed: 1.4, phase: 0, imgSpace: true }] },
          snow:  { snow: 0.75, mist: 0.55, mistColor: "200, 220, 250", glows: [{ x: 0.5, y: 0.4, r: 0.26, color: "160, 210, 255", alpha: 0.11, speed: 1.1, phase: 0.5, imgSpace: true }] },
          stars: { mist: 0.35, mistColor: "150, 185, 240", twinkleStars: true, glows: [{ x: 0.55, y: 0.28, r: 0.32, color: "251, 191, 36", alpha: 0.12, speed: 0.9, phase: 0, imgSpace: true }] },
          neon:  { mist: 0.50, mistColor: "190, 160, 235", glows: [{ x: 0.42, y: 0.35, r: 0.28, color: "255, 43, 214", alpha: 0.14, speed: 1.6, phase: 0, flicker: true, imgSpace: true }] },
          fog:   { mist: 0.95, mistColor: "175, 195, 220", glows: [{ x: 0.48, y: 0.42, r: 0.30, color: "148, 195, 235", alpha: 0.11, speed: 1.0, phase: 1.1, imgSpace: true }] },
          warm:  { mist: 0.55, mistColor: "235, 185, 140", warmMotes: true, glows: [{ x: 0.52, y: 0.38, r: 0.30, color: "249, 115, 22", alpha: 0.13, speed: 1.2, phase: 0.4, imgSpace: true }] },
          ocean: { mist: 0.70, mistColor: "160, 210, 240", oceanGlint: true, glows: [{ x: 0.50, y: 0.45, r: 0.28, color: "56, 189, 248", alpha: 0.12, speed: 1.1, phase: 0.8, imgSpace: true }] },
          crt:   { mist: 0.35, mistColor: "140, 220, 200", crtDust: true, glows: [{ x: 0.50, y: 0.44, r: 0.26, color: "0, 240, 255", alpha: 0.13, speed: 2.2, phase: 0, flicker: true, imgSpace: true }] }
        };
        try {
          const res = await fetch(`${workerBase}/api/scenes`, { credentials: "omit" });
          if (!res.ok) return;
          const data = await res.json();
          const extras = Array.isArray(data?.extraScenes) ? data.extraScenes : [];
          // Scene effects map: lights per slug (scene-map.js). No key, a non-object or a
          // missing SetteeSceneMap = every scene keeps its preset exactly as before.
          const maps = (data && typeof data.sceneMaps === "object" && !Array.isArray(data.sceneMaps) && data.sceneMaps) || {};
          const sceneMap = window.SetteeSceneMap || null;
          const decode = (slug) => {
            if (!sceneMap || !Object.prototype.hasOwnProperty.call(maps, slug)) return null;
            return sceneMap.decodeEntry(slug, maps[slug]);
          };
          const existing = new Set(SCENES.map(s => s.slug));
          const builtIns = SCENES.slice();
          let added = 0;
          for (const item of extras) {
            if (!item || !item.slug || existing.has(item.slug)) continue;
            const preset = FX_PRESETS[item.fx] || FX_PRESETS.neon;
            let decoded = null, fx = preset;
            try {
              decoded = decode(item.slug);
              if (decoded) fx = sceneMap.buildSceneFx(preset, decoded);
            } catch (_) { decoded = null; fx = preset; }
            existing.add(item.slug);
            SCENES.push({
              id: String(item.id),
              slug: item.slug,
              name: item.name,
              blipLabel: `:: ${item.name} // RECENT BLIPS`,
              footerTag: `SCENE ${item.id}: ${item.name} (${item.year || ""})`.trim(),
              accent: item.accent || "#00f0ff",
              accent2: item.accent2 || "#fbbf24",
              fx,
              mapLights: decoded ? decoded.lights : null,
              mapRegions: decoded ? decoded.regions : null,
              mapSetting: decoded ? decoded.setting : null,
              image: `assets/scenes/${item.slug}.jpg`,
              look: "ambient",
              titleFont: "plex",
              tone: "dark"
            });
            added++;
          }
          // Built-in scenes 13-36: lights in the footer only, hero fx untouched. 01-12 never.
          for (const sc of builtIns) {
            const n = /^\d+$/.test(String(sc.id)) ? parseInt(sc.id, 10) : NaN;
            if (!(n >= 13 && n <= 36)) continue;
            try {
              const decoded = decode(sc.slug);
              if (!decoded) continue;
              sc.mapLights = decoded.lights;
              sc.mapRegions = decoded.regions;
              sc.mapSetting = decoded.setting;
              sc.mapFooterOnly = true;
            } catch (_) {}
          }
          if (added > 0) {
            this.syncSceneSlider();
            const cur = SCENES[this.sceneIdx] || SCENES[0];
            const numEl = document.getElementById("scene-num");
            if (numEl && cur) numEl.textContent = `#${cur.id}/${String(SCENES.length).padStart(2, "0")}`;
          }
        } catch (_) {}
      },

      loadSettings() {
        try {
          const saved = JSON.parse(localStorage.getItem("settee_settings") || "{}");
          if (saved.titleFont) this.titleFont = saved.titleFont;
          if (saved.bodyFont) this.bodyFont = saved.bodyFont;
          if (saved.bodyTone) this.bodyTone = saved.bodyTone;
          if (saved.logoStyle !== undefined) this.logoStyle = String(saved.logoStyle);
          if (typeof saved.cycleSeconds === "number") this.cycleSeconds = saved.cycleSeconds;
          if (typeof saved.scenePaused === "boolean") this.scenePaused = saved.scenePaused;
          if (saved.transitionStyle && saved.transitionStyle !== "blinds" && saved.transitionStyle !== "katana" && saved.transitionStyle !== "techtech") {
            this.transitionStyle = saved.transitionStyle;
          }
          if (typeof saved.fxOn === "boolean") this.fxOn = saved.fxOn;
          if (typeof saved.sfxOn === "boolean") tactileAudio.enabled = saved.sfxOn;
          if (saved.tone === "dark" || saved.tone === "paper") this.tone = saved.tone;
        } catch (_) {}
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches && !localStorage.getItem("settee_settings")) {
          this.cycleSeconds = 0;
        }
        const setHtmlAttr = (k, v) => { if (document.documentElement.getAttribute(k) !== v) document.documentElement.setAttribute(k, v); };
        setHtmlAttr("data-title-font", this.titleFont);
        setHtmlAttr("data-body-font", this.bodyFont);
        setHtmlAttr("data-body-tone", this.bodyTone);
        setHtmlAttr("data-tone", this.tone);
      },

      saveSettings() {
        try {
          localStorage.setItem("settee_settings", JSON.stringify({
            titleFont: this.titleFont,
            bodyFont: this.bodyFont,
            bodyTone: this.bodyTone,
            logoStyle: this.logoStyle,
            cycleSeconds: this.cycleSeconds,
            scenePaused: !!this.scenePaused,
            transitionStyle: this.transitionStyle,
            fxOn: !!this.fxOn,
            sfxOn: !!tactileAudio.enabled,
            tone: this.tone
          }));
        } catch (_) {}
      },

      applySettingsUI() {
        const fontLabels = { plex: "PLEX", dmsans: "DM SANS", geist: "GEIST", newsreader: "NEWSREADER", instrument: "INSTRUMENT" };
        const setHtmlAttr = (k, v) => { if (document.documentElement.getAttribute(k) !== v) document.documentElement.setAttribute(k, v); };
        setHtmlAttr("data-title-font", this.titleFont);
        setHtmlAttr("data-body-font", this.bodyFont);
        setHtmlAttr("data-body-tone", this.bodyTone);
        setHtmlAttr("data-tone", this.tone);
        const fLabel = document.getElementById("settings-font-current");
        if (fLabel) fLabel.textContent = fontLabels[this.titleFont] || this.titleFont.toUpperCase();
        document.querySelectorAll("[data-font-btn]").forEach(b => b.classList.toggle("active", b.dataset.fontBtn === this.titleFont));
        document.querySelectorAll("[data-body-font]").forEach(b => b.classList.toggle("active", b.dataset.bodyFont === this.bodyFont));
        document.querySelectorAll("[data-body-tone]").forEach(b => b.classList.toggle("active", b.dataset.bodyTone === this.bodyTone));
        const bStat = document.getElementById("settings-body-status");
        if (bStat) bStat.textContent = `${this.bodyFont.toUpperCase()} / ${this.bodyTone.toUpperCase()}`;
        document.querySelectorAll("[data-logo-btn]").forEach(b => b.classList.toggle("active", b.dataset.logoBtn === String(this.logoStyle)));
        const logoNames = ["TESSERACT", "OCTAHEDRON", "MONOLITH", "ICOSAHEDRON", "TORUS", "3D SETTEE", "DNA HELIX", "CRT TERMINAL", "PYRAMID", "SATURN", "VHS TAPE", "STARFIGHTER"];
        const lStat = document.getElementById("settings-logo-status");
        if (lStat) lStat.textContent = this.logoStyle === "auto" ? "AUTO" : `${String(Number(this.logoStyle) + 1).padStart(2, "0")} · ${logoNames[Number(this.logoStyle)] || ""}`;
        this.applyLogoStyle();
        document.querySelectorAll("[data-cycle-btn]").forEach(b => b.classList.toggle("active", Number(b.dataset.cycleBtn) === this.cycleSeconds));
        document.querySelectorAll("[data-tr-btn]").forEach(b => b.classList.toggle("active", b.dataset.trBtn === this.transitionStyle));
        const cStat = document.getElementById("settings-cycle-status");
        if (cStat) cStat.textContent = (this.scenePaused || this.cycleSeconds <= 0) ? "PAUSED" : `AUTO ${this.cycleSeconds}S`;
        const pBtn = document.getElementById("scene-pause-btn");
        if (pBtn) {
          const paused = !!this.scenePaused || this.cycleSeconds <= 0;
          pBtn.classList.toggle("is-paused", paused);
          pBtn.setAttribute("aria-pressed", paused ? "true" : "false");
          pBtn.title = paused ? "Resume scene rotation" : "Pause scene rotation";
        }
        const fxLabel = this.fxOn ? "FX:ON" : "FX:OFF";
        const fxBtn = document.getElementById("fx-toggle-btn");
        const dFxBtn = document.getElementById("drawer-fx-btn");
        if (fxBtn) { fxBtn.textContent = fxLabel; fxBtn.classList.toggle("accent-active", this.fxOn); }
        if (dFxBtn) dFxBtn.textContent = fxLabel;
        const stageEl = document.getElementById("scene-stage");
        if (stageEl) stageEl.classList.toggle("fx-off", !this.fxOn);
        this.applySfxUI();
        const toneLabel = this.tone === "dark" ? "DARK" : "PAPER";
        const toneBtn = document.getElementById("tone-toggle-btn");
        const dToneBtn = document.getElementById("drawer-tone-btn");
        if (toneBtn) toneBtn.textContent = toneLabel;
        if (dToneBtn) dToneBtn.textContent = toneLabel;
      },

      // SFX:OFF / SFX:LOCKED (enabled, browser still blocks sound) / SFX:ON (context really running).
      // Called by applySettingsUI and on every AudioContext statechange. LOCKED is display-only, never saved.
      applySfxUI() {
        const on = tactileAudio.enabled;
        const locked = on && !tactileAudio.isUnlocked();
        const label = !on ? "SFX:OFF" : (locked ? "SFX:LOCKED" : "SFX:ON");
        ["sfx-toggle-btn", "drawer-sfx-btn"].forEach((id) => {
          const b = document.getElementById(id);
          if (!b) return;
          if (b._sfxTitle === undefined) b._sfxTitle = b.getAttribute("title");
          if (b.textContent !== label) b.textContent = label;
          if (locked) b.title = "Your browser blocks sound until you click, tap or press a key on this page";
          else if (b._sfxTitle) b.title = b._sfxTitle;
          else b.removeAttribute("title");
          if (id === "sfx-toggle-btn") b.classList.toggle("accent-active", on);
        });
      },

      initTopDrawer() {
        const root = document.getElementById("top-drawer-root");
        const bodyEl = document.getElementById("top-drawer-body");
        const handle = document.getElementById("top-drawer-handle");
        const backdrop = document.getElementById("top-drawer-backdrop");
        const closeBtn = document.getElementById("top-drawer-close");
        if (!root || !handle) return;
        requestAnimationFrame(() => root.classList.add("is-ready"));
        const setOpen = (open) => {
          this.drawerOpen = !!open;
          root.classList.toggle("is-open", this.drawerOpen);
          if (bodyEl) {
            bodyEl.setAttribute("aria-hidden", this.drawerOpen ? "false" : "true");
            bodyEl.inert = !this.drawerOpen;
          }
          handle.setAttribute("aria-expanded", this.drawerOpen ? "true" : "false");
          try { handle.blur(); } catch (_) {}
          tactileAudio.tick(this.drawerOpen ? 560 : 420, 0.024, 0.03);
        };
        handle.onclick = () => setOpen(!this.drawerOpen);
        backdrop.onclick = () => setOpen(false);
        closeBtn.onclick = () => setOpen(false);
        if (!this._escDrawerBound) {
          this._escDrawerBound = true;
          document.addEventListener("keydown", (e) => {
            if (e.key !== "Escape") return;
            if (this.modalOpen || this.cmdkOpen || document.querySelector(".post-ai-menu[open]")) return;
            const ae = document.activeElement;
            if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.tagName === "SELECT" || ae.isContentEditable)) {
              ae.blur();
            }
            e.preventDefault();
            setOpen(!this.drawerOpen);
          }, true);
        }
      },

      scheduleAutoCycle() {
        clearTimeout(this.cycleTimer);
        const bar = document.getElementById("scene-cycle-bar");
        const fill = document.getElementById("scene-cycle-fill");
        if (!bar || !fill) return;
        fill.style.transition = "none";
        fill.style.width = "0%";
        if (this.scenePaused || this.cycleSeconds <= 0) {
          bar.classList.remove("is-active");
          return;
        }
        bar.classList.add("is-active");
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            fill.style.transition = `width ${this.cycleSeconds}s linear`;
            fill.style.width = "100%";
          });
        });
        this.cycleTimer = setTimeout(() => {
          if (document.hidden || this.modalOpen) {
            this.scheduleAutoCycle();
            return;
          }
          let rand = Math.floor(Math.random() * SCENES.length);
          if (rand === this.sceneIdx) rand = (rand + 1) % SCENES.length;
          const next = this.nextKeptIndex(rand, 1);
          if (next !== this.sceneIdx) {
            this.goToScene(next, false, true);
          } else {
            this.scheduleAutoCycle();
          }
        }, this.cycleSeconds * 1000);
      },

      // flip = true mirrors the sideways sweeps (dither, pixel, checker): right to left, for a forward swipe
      runCanvasTransition(style, flip = false) {
        const canvas = document.getElementById("transition-canvas");
        if (!canvas) return;
        cancelAnimationFrame(this.transitionRaf);
        if (this.fxEngine && typeof this.fxEngine.cancelTransition === "function") {
          this.fxEngine.cancelTransition();
        }
        const rect = canvas.parentElement.getBoundingClientRect();
        const w = Math.max(240, Math.round(rect.width / 3));
        const h = Math.max(100, Math.round(rect.height / 3));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent-2").trim() || "#5ce1e6";
        const accentMain = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#ff4fa3";

        if (this.fxEngine && typeof this.fxEngine.runTransition === "function") {
          if (this.fxEngine.runTransition(style, canvas, accentMain, accent, { flip })) return;
        }

        if (style === "doom") {
          // Authentic DOOM random-walk vertical column melt (ported from bladecollectivedemoscene pool.js)
          const cols = Math.min(72, Math.max(32, Math.round(w / 8)));
          const colW = w / cols;
          const delays = [Math.random() * 0.22];
          for (let c = 1; c < cols; c++) {
            delays.push(Math.min(0.28, Math.max(0, delays[c - 1] + 0.035 * (Math.floor(Math.random() * 3) - 1))));
          }
          const hPrev = document.getElementById("header-backdrop-prev");
          let start = 0; // set on the first drawn frame
          const dur = 920;
          const step = (now) => {
            if (!start) start = now;
            const p = Math.min(1, Math.max(0, (now - start) / dur));
            ctx.clearRect(0, 0, w, h);
            for (let c = 0; c < cols; c++) {
              const t = Math.min(1, Math.max(0, (p - delays[c]) / 0.72));
              const dropY = h * t * t;
              if (dropY >= h) continue;
              const x = c * colW;
              if (hPrev && hPrev.complete && hPrev.naturalWidth) {
                const sx = (c / cols) * hPrev.naturalWidth;
                const sw = hPrev.naturalWidth / cols;
                try {
                  ctx.drawImage(hPrev, sx, 0, sw, hPrev.naturalHeight, x, dropY, colW + 0.8, h);
                } catch (_) {
                  ctx.fillStyle = "rgba(8, 10, 15, 0.92)";
                  ctx.fillRect(x, dropY, colW + 0.8, h - dropY);
                }
              } else {
                ctx.fillStyle = "rgba(8, 10, 15, 0.92)";
                ctx.fillRect(x, dropY, colW + 0.8, h - dropY);
              }
              ctx.fillStyle = c % 2 === 0 ? accent : accentMain;
              ctx.fillRect(x, Math.max(0, dropY - 2), colW + 0.8, 2);
            }
            if (p < 1) this.transitionRaf = requestAnimationFrame(step);
            else ctx.clearRect(0, 0, w, h);
          };
          this.transitionRaf = requestAnimationFrame(step);
          return;
        }

        if (style !== "pixel") {
          ctx.clearRect(0, 0, w, h);
          return;
        }

        // Gradient-sized Pixel Wave: fine pixels at edges swell into chunky mosaic blocks at the wave crest
        let start = 0; // set on the first drawn frame, so a late first frame still starts at zero
        const dur = 1400;
        const baseStep = 14;
        const mx = (x, wd) => (flip ? w - x - wd : x);
        const cols = Math.ceil(w / baseStep);
        const rows = Math.ceil(h / baseStep);
        const jitter = Array.from({ length: cols * rows }, () => (Math.random() - 0.5) * 0.14);

        const step = (now) => {
          if (!start) start = now;
          const rawP = Math.min(1, (now - start) / dur);
          // Fast start, soft landing (ease-out cubic)
          const p = 1 - Math.pow(1 - rawP, 3);
          ctx.clearRect(0, 0, w, h);

          // Wave front travels across X from -0.22 to 1.48, so the whole band has left the picture at the end
          // (mirrored at draw time when flip is set)
          const waveCenter = -0.22 + p * 1.70;
          const waveHalfWidth = 0.34;

          for (let r = 0; r < rows; r++) {
            const ny = r / rows;
            for (let c = 0; c < cols; c++) {
              const nx = c / cols;
              // Slight organic diagonal curvature + subtle per-cell jitter
              const diagX = nx * 0.88 + ny * 0.18 + jitter[r * cols + c];
              const dist = Math.abs(diagX - waveCenter);
              if (dist > waveHalfWidth) continue;

              // Smooth bell curve (0 at edges -> 1 at wave crest)
              const intensity = Math.pow(Math.cos((dist / waveHalfWidth) * (Math.PI / 2)), 1.4);
              // Gradient of pixel sizes: tiny 2px at leading/trailing edge -> chunky 15px at crest
              const pxSize = Math.max(2, Math.round(2 + intensity * (baseStep + 1)));
              const cx = c * baseStep + Math.floor((baseStep - pxSize) / 2);
              const cy = r * baseStep + Math.floor((baseStep - pxSize) / 2);

              if (intensity > 0.78) {
                ctx.fillStyle = "rgba(8, 10, 15, 0.72)";
              } else if (intensity > 0.45) {
                ctx.fillStyle = (c + r) % 3 === 0 ? accent : "rgba(10, 12, 18, 0.52)";
              } else {
                ctx.fillStyle = (c + r) % 2 === 0 ? accentMain : accent;
              }
              ctx.globalAlpha = Math.min(0.82, intensity * 0.85);
              ctx.fillRect(mx(cx, pxSize), cy, pxSize, pxSize);
            }
          }
          ctx.globalAlpha = 1;

          if (rawP < 1) {
            this.transitionRaf = requestAnimationFrame(step);
          } else {
            ctx.clearRect(0, 0, w, h);
          }
        };
        this.transitionRaf = requestAnimationFrame(step);
      },

      nextKeptIndex(startIdx, dir = 1) {
        for (let step = 0; step < SCENES.length; step++) {
          const i = (startIdx + step * dir + SCENES.length) % SCENES.length;
          if (!this.cutScenes.has(SCENES[i].id)) return i;
        }
        return 0;
      },

      updateReviewCount() {
        const kept = SCENES.length - this.cutScenes.size;
        const btn = document.getElementById("copy-review-btn");
        if (btn) btn.textContent = `KEPT ${kept}/${SCENES.length}`;
        const dCount = document.getElementById("drawer-kept-count");
        if (dCount) dCount.textContent = `${kept}/${SCENES.length}`;
      },

      initSceneSlider() {
        const slider = document.getElementById("scene-slider");
        const tip = document.getElementById("scene-scrub-tip");
        if (!slider) return;
        slider.min = "0";
        slider.max = String(Math.max(0, SCENES.length - 1));
        slider.value = String(this.sceneIdx);

        const updateVisual = (idx, showTip) => {
          const max = Math.max(1, SCENES.length - 1);
          const pct = (idx / max) * 100;
          slider.style.setProperty("--scrub-pct", `${pct}%`);
          if (tip) {
            const sc = SCENES[idx] || SCENES[0];
            tip.textContent = `#${sc.id} ${sc.name}`;
            tip.style.left = `${pct}%`;
            tip.classList.toggle("is-visible", !!showTip);
          }
        };

        // this._scrubReq: latest preview wins; goToScene bumps it when the sharp image lands so a late preview cannot.
        let lastPreviewIdx = this.sceneIdx;
        let previewed = false;
        const previewScene = (idx) => {
          const sc = SCENES[idx];
          if (!sc || idx === lastPreviewIdx) return;
          lastPreviewIdx = idx;
          previewed = true;
          const myReq = (this._scrubReq = (this._scrubReq || 0) + 1);
          this.dropPendingTransition(); // drop any pending sharp swap / transition for an older scene
          const cdnBase = (window.SETTEE_SCENE_CDN || "assets/scenes-sharp").replace(/\/+$/, "");
          const fastUrl = `${cdnBase}/${sc.slug}-1440w.webp`;
          const pre = new Image();
          pre.crossOrigin = "anonymous"; // same CORS mode as #header-backdrop, so the hero reuses this download
          pre.src = fastUrl;
          const apply = () => {
            if (myReq !== this._scrubReq) return;
            const hBg = document.getElementById("header-backdrop");
            if (hBg) {
              hBg.srcset = "";
              hBg.src = fastUrl;
            }
            document.documentElement.setAttribute("data-scene", sc.id);
            document.documentElement.style.setProperty("--accent", sc.accent);
            document.documentElement.style.setProperty("--accent-2", sc.accent2);
          };
          // swapHeroSharp waits for this, so the preview does not share bandwidth with the sharp download
          if (pre.decode) this._previewReady = pre.decode().then(apply).catch(apply);
          else pre.onload = apply;
        };

        slider.addEventListener("pointerdown", () => {
          lastPreviewIdx = this.sceneIdx;
          this.isScrubbing = true;
          clearTimeout(this.cycleTimer);
        });

        slider.addEventListener("input", () => {
          this.isScrubbing = true;
          const idx = Number(slider.value);
          updateVisual(idx, true);
          const sc = SCENES[idx];
          if (sc) {
            const numEl = document.getElementById("scene-num");
            const nameEl = document.getElementById("scene-name");
            if (numEl) numEl.textContent = `#${sc.id}/${String(SCENES.length).padStart(2, "0")}`;
            if (nameEl) nameEl.textContent = sc.name;
          }
          previewScene(idx);
        });

        const finishScrub = () => {
          if (!this.isScrubbing) return;
          this.isScrubbing = false;
          const idx = Number(slider.value);
          updateVisual(idx, false);
          const hadPreview = previewed;
          previewed = false;
          if (idx !== this.sceneIdx) {
            this.goToScene(idx, true, false, true);
          } else {
            // Scrubbed away and back: the hero may show a 1440w preview of the current scene; bring the sharp one back.
            // goToScene also re-syncs FX and footer in case a transition was dropped mid-way.
            if (hadPreview) this.goToScene(idx, true, false, true);
            this.scheduleAutoCycle();
          }
        };

        slider.addEventListener("change", finishScrub);
        slider.addEventListener("pointerup", () => {
          finishScrub();
          if (tip) setTimeout(() => tip.classList.remove("is-visible"), 180);
        });
        slider.addEventListener("blur", () => {
          this.isScrubbing = false;
          if (tip) tip.classList.remove("is-visible");
        });
        updateVisual(this.sceneIdx, false);
      },

      syncSceneSlider() {
        const slider = document.getElementById("scene-slider");
        if (!slider || this.isScrubbing) return;
        slider.max = String(Math.max(0, SCENES.length - 1));
        slider.value = String(this.sceneIdx);
        const max = Math.max(1, SCENES.length - 1);
        slider.style.setProperty("--scrub-pct", `${(this.sceneIdx / max) * 100}%`);
      },

      // A finger's sideways swipe: 1 = next (to the left), -1 = previous, 0 = not a swipe
      swipeDir(dx, dy, dt) {
        return dt < 700 && Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.35 ? (dx < 0 ? 1 : -1) : 0;
      },

      // Phone Recent Blips panel (over the header). "hidden" goes on only after the closing move (styles.css: 0.28 s).
      setBlipPanel(open) {
        const panel = document.getElementById("mobile-hellobar-panel");
        const toggle = document.getElementById("mobile-hellobar-toggle");
        if (!panel || !toggle || open === !!this.blipPanelOpen) return;
        this.blipPanelOpen = open;
        clearTimeout(this._blipPanelT);
        if (open) {
          panel.classList.remove("hidden");
          void panel.offsetHeight; // the sheet has to be drawn up there once before it can come down
        } else {
          this._blipPanelT = setTimeout(() => panel.classList.add("hidden"), 300);
        }
        panel.classList.toggle("is-open", open);
        document.documentElement.classList.toggle("blip-panel-open", open);
        document.getElementById("mobile-hb-caret").textContent = open ? "CLOSE" : "OPEN";
        toggle.setAttribute("aria-expanded", String(open));
        panel.setAttribute("aria-hidden", String(!open));
        panel.inert = !open;
      },

      // Previous / next in that panel, by button or swipe; picture and text come in from the side they are going to
      stepPanelBlip(dir) {
        this.blipIdx += dir;
        try { this.renderBlip(); } catch (_) {}
        tactileAudio.tick(500, 0.018, 0.025);
        this.slidePanelBlip([
          { transform: `translateX(${dir * 40}px)`, opacity: 0 },
          { transform: "none", opacity: 1 }
        ]);
      },
      markPanelText() {
        const el = document.getElementById("mobile-blip-text");
        el.classList.toggle("has-more", el.scrollHeight - el.clientHeight - el.scrollTop > 4);
      },
      slidePanelBlip(frames) {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        ["mobile-blip-media", "mobile-blip-text"].forEach((id) => {
          document.getElementById(id).animate(frames, { duration: 280, easing: "cubic-bezier(0.2, 0.9, 0.3, 1.15)" });
        });
      },
      initPanelSwipe() {
        const panel = document.getElementById("mobile-hellobar-panel");
        if (!panel) return;
        const moved = ["mobile-blip-media", "mobile-blip-text"].map((id) => document.getElementById(id));
        const still = window.matchMedia("(prefers-reduced-motion: reduce)");
        let from = null, shift = 0, swipedAt = 0;
        moved[1].addEventListener("scroll", () => this.markPanelText(), { passive: true });
        if (window.ResizeObserver) new ResizeObserver(() => this.markPanelText()).observe(moved[1]); // panel opened, phone turned
        const follow = (x) => {
          shift = x;
          moved.forEach((el) => { el.style.transform = x ? `translateX(${x}px)` : ""; });
        };
        const letGo = () => {
          const back = shift;
          from = null;
          follow(0);
          return back;
        };
        panel.addEventListener("touchstart", (e) => {
          letGo();
          if (e.touches.length === 1) from = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
        }, { passive: true });
        panel.addEventListener("touchmove", (e) => {
          if (!from) return;
          const dx = e.touches[0].clientX - from.x, dy = e.touches[0].clientY - from.y;
          if (!still.matches && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.35) follow(Math.max(-40, Math.min(40, dx * 0.4)));
        }, { passive: true });
        panel.addEventListener("touchend", (e) => {
          if (!from) return;
          const t = e.changedTouches[0];
          const dir = this.swipeDir(t.clientX - from.x, t.clientY - from.y, Date.now() - from.t);
          const back = letGo();
          if (dir) {
            swipedAt = Date.now();
            this.stepPanelBlip(dir);
          } else if (back) {
            this.slidePanelBlip([{ transform: `translateX(${back}px)` }, { transform: "none" }]);
          }
        }, { passive: true });
        panel.addEventListener("touchcancel", letGo, { passive: true });
        // A browser may still send a click after the swipe: it must not open the picture or a link
        panel.addEventListener("click", (e) => {
          if (Date.now() - swipedAt < 350) { e.preventDefault(); e.stopPropagation(); }
        }, true);
      },

      initHeroSwipe() {
        const stage = document.getElementById("scene-stage");
        if (!stage || stage.dataset.swipeBound) return;
        stage.dataset.swipeBound = "1";
        let startX = 0, startY = 0, startT = 0, tracking = false;
        stage.addEventListener("touchstart", (e) => {
          if (!e.touches || e.touches.length !== 1) return;
          if (e.target.closest("button, a, input, select")) return;
          startX = e.touches[0].clientX;
          startY = e.touches[0].clientY;
          startT = Date.now();
          tracking = true;
        }, { passive: true });

        stage.addEventListener("touchend", (e) => {
          if (!tracking || !e.changedTouches || !e.changedTouches.length) return;
          tracking = false;
          const dx = e.changedTouches[0].clientX - startX;
          const dy = e.changedTouches[0].clientY - startY;
          const dt = Date.now() - startT;
          const dir = this.swipeDir(dx, dy, dt);
          if (dir) {
            this._justSwiped = true;
            setTimeout(() => { this._justSwiped = false; }, 350);
            this.goToScene(this.nextKeptIndex(this.sceneIdx + dir, dir), false, false, false, dir);
          }
        }, { passive: true });

        // Mac trackpad (and horizontal wheel) two-finger swipe over the 8-bit hero area
        // Toggle overscroll-behavior-x: none on <html> while hovering hero so Firefox/Safari/Chrome
        // on macOS suppress native two-finger Back/Forward history navigation.
        stage.addEventListener("pointerenter", () => {
          document.documentElement.classList.add("hero-swipe-hover");
        }, { passive: true });
        stage.addEventListener("pointerleave", () => {
          document.documentElement.classList.remove("hero-swipe-hover");
        }, { passive: true });

        let wheelAccum = 0;
        let wheelLocked = false;
        let wheelFiredAt = 0;
        let wheelFiredDir = 0;
        let wheelLastAbs = 0;
        let wheelIdleTimer = null;

        stage.addEventListener("wheel", (e) => {
          if (e.ctrlKey || e.metaKey) return;
          if (e.target && e.target.closest("input, select, textarea")) return;
          const scale = e.deltaMode === 1 ? 20 : (e.deltaMode === 2 ? 100 : 1);
          const dx = e.deltaX * scale;
          const dy = e.deltaY * scale;
          const ax = Math.abs(dx);
          const ay = Math.abs(dy);
          if (ax === 0 || ax < ay) return;

          // Consume even the very first horizontal deltaX event so Firefox/macOS doesn't latch history swipe
          e.preventDefault();
          if (ax < 1 || ax <= ay * 1.1) return;

          clearTimeout(wheelIdleTimer);
          wheelIdleTimer = setTimeout(() => {
            wheelAccum = 0;
            wheelLocked = false;
            wheelLastAbs = 0;
          }, 160);

          const now = Date.now();
          const dir = dx > 0 ? 1 : -1;

          if (wheelLocked) {
            const reversed = dir !== wheelFiredDir && (now - wheelFiredAt) > 200 && ax >= 10;
            const reaccelerated = dir === wheelFiredDir && (now - wheelFiredAt) > 340 && ax > wheelLastAbs + 14 && ax >= 22;
            wheelLastAbs = ax;
            if (!reversed && !reaccelerated) return;
            wheelLocked = false;
            wheelAccum = 0;
          }

          if (wheelAccum !== 0 && Math.sign(dx) !== Math.sign(wheelAccum)) {
            wheelAccum = 0;
          }
          wheelAccum += dx;
          wheelLastAbs = ax;

          if (Math.abs(wheelAccum) >= 48) {
            wheelLocked = true;
            wheelAccum = 0;
            wheelFiredAt = now;
            wheelFiredDir = dir;
            this.goToScene(this.nextKeptIndex(this.sceneIdx + dir, dir), false, false, false, dir);
          }
        }, { passive: false });
      },

      initSomaPlayer() {
        const FALLBACK_CHANNELS = [
          { id: "groovesalad", title: "Groove Salad", description: "a nicely chilled plate of ambient/downtempo beats and grooves.", listeners: "" },
          { id: "defcon", title: "DEF CON Radio", description: "music for hacking. the def con year-round channel.", listeners: "" },
          { id: "dronezone", title: "Drone Zone", description: "served best chilled, safe with most medications. atmospheric textures.", listeners: "" },
          { id: "spacestation", title: "Space Station Soma", description: "tune in, turn on, space out. spaced-out ambient and mid-tempo electronica.", listeners: "" },
          { id: "vaporwaves", title: "Vaporwaves", description: "all vaporwave. all the time.", listeners: "" },
          { id: "secretagent", title: "Secret Agent", description: "the soundtrack for your stylish, mysterious, dangerous life.", listeners: "" },
          { id: "lush", title: "Lush", description: "sensuous and mellow female vocals, many with an electronic influence.", listeners: "" },
          { id: "sonicuniverse", title: "Sonic Universe", description: "transcending the world of jazz with eclectic, avant-garde takes.", listeners: "" },
          { id: "deepspaceone", title: "Deep Space One", description: "deep ambient electronic, experimental and space music.", listeners: "" },
          { id: "synphaera", title: "Synphaera Radio", description: "focused on modern synthesizer, electronic and ambient soundscapes.", listeners: "" }
        ];

        if (!this._soma) {
          let prefs = { channel: "groovesalad", volume: 0.05, muted: false };
          try {
            const saved = JSON.parse(localStorage.getItem("settee_soma_prefs") || "{}");
            if (saved.channel) prefs.channel = String(saved.channel);
            if (typeof saved.muted === "boolean") prefs.muted = saved.muted;
          } catch (_) {}

          const audio = new Audio();
          audio.preload = "none";
          audio.crossOrigin = "anonymous";
          audio.volume = prefs.volume;
          audio.muted = prefs.muted;
          this._somaAudio = audio;

          const st = {
            channels: FALLBACK_CHANNELS.slice(),
            prefs,
            audio,
            isPlaying: false,
            active: false,
            triedBackup: false,
            statusText: "READY // 128K MP3",
            savePrefs() {
              try { localStorage.setItem("settee_soma_prefs", JSON.stringify(st.prefs)); } catch (_) {}
            },
            getChannel(id) {
              return st.channels.find(c => c.id === id) || st.channels[0];
            },
            streamUrl(id, backup = false) {
              return `https://${backup ? "ice1" : "ice2"}.somafm.com/${encodeURIComponent(id)}-128-mp3`;
            },
            syncBarVisibility() {
              let showDesktop = false;
              if (st.active) {
                const card = document.getElementById("soma-card") || document.querySelector(".soma-player-card");
                const cardMissingOrPast = !card || card.offsetParent === null || card.getBoundingClientRect().bottom <= 36;
                showDesktop = !!cardMissingOrPast;
              }
              const hb = document.getElementById("soma-hellobar");
              if (hb && hb.hidden === showDesktop) {
                hb.hidden = !showDesktop;
                hb.classList.toggle("is-active", showDesktop);
              }
              document.documentElement.classList.toggle("soma-hb-visible", showDesktop);
              const mobStrip = document.getElementById("mobile-soma-strip");
              if (mobStrip) {
                mobStrip.classList.toggle("hidden", !st.active);
              }
            },
            updateReadout(stateLabel) {
              if (stateLabel) st.statusText = stateLabel;
              const ch = st.getChannel(st.prefs.channel);
              const stationTitle = (ch ? ch.title : st.prefs.channel).toUpperCase();

              // Sidebar card (if present on current page)
              const select = document.getElementById("soma-channel-select");
              const playBtn = document.getElementById("soma-play-btn");
              const muteBtn = document.getElementById("soma-mute-btn");
              const volSlider = document.getElementById("soma-vol");
              const statusEl = document.getElementById("soma-status");
              const trackEl = document.getElementById("soma-track");
              const listenersEl = document.getElementById("soma-listeners");
              const eqEl = document.getElementById("soma-eq");

              if (select && ch && select.value !== ch.id && st.channels.some(c => c.id === ch.id)) {
                select.value = ch.id;
              }
              if (listenersEl) {
                listenersEl.textContent = ch && ch.listeners ? `${ch.listeners} ON` : (st.isPlaying ? "ON AIR" : "LIVE");
              }
              if (trackEl && ch) {
                const info = ch.lastPlaying || ch.description || ch.title;
                trackEl.textContent = String(info).toLowerCase();
              }
              if (statusEl) statusEl.textContent = st.statusText;
              if (playBtn) {
                playBtn.textContent = st.isPlaying ? "■ STOP" : "▶ PLAY";
                playBtn.setAttribute("aria-pressed", st.isPlaying ? "true" : "false");
                playBtn.classList.toggle("is-playing", st.isPlaying);
              }
              if (eqEl) eqEl.classList.toggle("is-active", st.isPlaying);
              if (muteBtn) {
                muteBtn.textContent = st.audio.muted ? "MUTE" : "VOL";
                muteBtn.setAttribute("aria-pressed", st.audio.muted ? "true" : "false");
                muteBtn.classList.toggle("is-muted", st.audio.muted);
              }
              if (volSlider) volSlider.value = String(st.prefs.volume);

              // Desktop HelloBar (#soma-hellobar)
              const hbStation = document.getElementById("soma-hb-station");
              const hbDot = document.getElementById("soma-hb-dot");
              const hbPlay = document.getElementById("soma-hb-play");
              const hbMute = document.getElementById("soma-hb-mute");
              if (hbStation) hbStation.textContent = stationTitle;
              if (hbDot) hbDot.classList.toggle("is-playing", st.isPlaying);
              if (hbPlay) {
                hbPlay.textContent = st.isPlaying ? "❚❚ PAUSE" : "▶ PLAY";
                hbPlay.setAttribute("aria-pressed", st.isPlaying ? "true" : "false");
                hbPlay.classList.toggle("is-playing", st.isPlaying);
              }
              if (hbMute) {
                hbMute.textContent = st.audio.muted ? "MUTE" : "VOL";
                hbMute.setAttribute("aria-pressed", st.audio.muted ? "true" : "false");
                hbMute.classList.toggle("is-muted", st.audio.muted);
              }

              // Mobile Unified Combo Strip (#mobile-soma-strip inside #mobile-hellobar)
              const mobStation = document.getElementById("mobile-soma-station");
              const mobDot = document.getElementById("mobile-soma-dot");
              const mobPlay = document.getElementById("mobile-soma-play");
              const mobMute = document.getElementById("mobile-soma-mute");
              if (mobStation) mobStation.textContent = stationTitle;
              if (mobDot) mobDot.classList.toggle("is-playing", st.isPlaying);
              if (mobPlay) {
                mobPlay.textContent = st.isPlaying ? "❚❚" : "▶";
                mobPlay.setAttribute("aria-pressed", st.isPlaying ? "true" : "false");
                mobPlay.classList.toggle("is-playing", st.isPlaying);
              }
              if (mobMute) {
                mobMute.textContent = st.audio.muted ? "MUTE" : "VOL";
                mobMute.setAttribute("aria-pressed", st.audio.muted ? "true" : "false");
                mobMute.classList.toggle("is-muted", st.audio.muted);
              }

              st.syncBarVisibility();
            },
            populateSelect() {
              const select = document.getElementById("soma-channel-select");
              if (!select) return;
              const currentVal = st.prefs.channel;
              select.innerHTML = st.channels.map(c =>
                `<option value="${c.id.replace(/"/g, "&quot;")}">${c.title}</option>`
              ).join("");
              if (st.channels.some(c => c.id === currentVal)) {
                select.value = currentVal;
              } else {
                select.value = st.channels[0].id;
                st.prefs.channel = select.value;
              }
              st.updateReadout(st.isPlaying ? `ON AIR // ${select.value.toUpperCase()}` : st.statusText);
            },
            startStream(backup = false) {
              const id = st.prefs.channel || st.channels[0].id;
              st.active = true;
              st.triedBackup = backup;
              st.audio.src = st.streamUrl(id, backup);
              st.updateReadout("TUNING // BUFFERING...");
              st.audio.play().then(() => {
                st.isPlaying = true;
                st.updateReadout(`ON AIR // ${id.toUpperCase()}`);
              }).catch(() => {
                if (!st.triedBackup) {
                  st.startStream(true);
                } else {
                  st.isPlaying = false;
                  st.updateReadout("STREAM BLOCKED // RETRY");
                }
              });
            },
            pauseStream() {
              st.audio.pause();
              st.audio.removeAttribute("src");
              st.audio.load();
              st.isPlaying = false;
              st.updateReadout("PAUSED // 128K MP3");
            },
            stopAndClose() {
              st.audio.pause();
              st.audio.removeAttribute("src");
              st.audio.load();
              st.isPlaying = false;
              st.active = false;
              st.updateReadout("STOPPED // 128K MP3");
            },
            toggleMute() {
              st.audio.muted = !st.audio.muted;
              st.prefs.muted = st.audio.muted;
              st.savePrefs();
              st.updateReadout();
              tactileAudio.tick(st.audio.muted ? 360 : 580, 0.02, 0.025);
            },
            stepChannel(dir) {
              if (!st.channels.length) return;
              const idx = Math.max(0, st.channels.findIndex(c => c.id === st.prefs.channel));
              const next = st.channels[(idx + dir + st.channels.length) % st.channels.length];
              st.prefs.channel = next.id;
              st.savePrefs();
              tactileAudio.tick(540, 0.02, 0.025);
              if (st.isPlaying) st.startStream(false);
              else st.updateReadout("READY // 128K MP3");
            }
          };

          audio.addEventListener("error", () => {
            if (st.isPlaying && !st.triedBackup) {
              st.startStream(true);
            } else if (st.isPlaying) {
              st.isPlaying = false;
              st.updateReadout("SIGNAL LOST // RETRY");
            }
          });

          // Bind persistent Desktop HelloBar controls once
          const hbPrev = document.getElementById("soma-hb-prev");
          const hbNext = document.getElementById("soma-hb-next");
          const hbPlay = document.getElementById("soma-hb-play");
          const hbMute = document.getElementById("soma-hb-mute");
          const hbClose = document.getElementById("soma-hb-close");
          if (hbPrev) hbPrev.onclick = () => st.stepChannel(-1);
          if (hbNext) hbNext.onclick = () => st.stepChannel(1);
          if (hbPlay) hbPlay.onclick = () => {
            tactileAudio.tick(st.isPlaying ? 420 : 620, 0.022, 0.03);
            if (st.isPlaying) st.pauseStream();
            else st.startStream(false);
          };
          if (hbMute) hbMute.onclick = () => st.toggleMute();
          if (hbClose) hbClose.onclick = () => {
            tactileAudio.tick(380, 0.022, 0.03);
            st.stopAndClose();
          };

          // Bind persistent Mobile Unified Combo Strip controls once
          const mobPlay = document.getElementById("mobile-soma-play");
          const mobMute = document.getElementById("mobile-soma-mute");
          const mobClose = document.getElementById("mobile-soma-close");
          if (mobPlay) mobPlay.onclick = () => {
            tactileAudio.tick(st.isPlaying ? 420 : 620, 0.022, 0.03);
            if (st.isPlaying) st.pauseStream();
            else st.startStream(false);
          };
          if (mobMute) mobMute.onclick = () => st.toggleMute();
          if (mobClose) mobClose.onclick = () => {
            tactileAudio.tick(380, 0.022, 0.03);
            st.stopAndClose();
          };

          let somaBarRaf = 0;
          const onSomaViewport = () => {
            if (!st.active || somaBarRaf) return;
            somaBarRaf = requestAnimationFrame(() => { somaBarRaf = 0; st.syncBarVisibility(); });
          };
          window.addEventListener("scroll", onSomaViewport, { passive: true });
          window.addEventListener("resize", onSomaViewport, { passive: true });

          this._soma = st;

          // Defer live SomaFM channel directory fetch past initial paint/TBT window
          let channelsLoaded = false;
          const loadSomaChannels = () => {
            if (channelsLoaded) return;
            channelsLoaded = true;
            fetch("https://somafm.com/channels.json")
              .then(r => r.ok ? r.json() : null)
              .then(data => {
                if (!data || !Array.isArray(data.channels) || !data.channels.length) return;
                st.channels = data.channels
                  .filter(c => c && c.id && c.title)
                  .sort((a, b) => Number(b.listeners || 0) - Number(a.listeners || 0))
                  .map(c => ({
                    id: c.id,
                    title: c.title,
                    description: c.description || "",
                    lastPlaying: c.lastPlaying || "",
                    listeners: c.listeners || ""
                  }));
                st.populateSelect();
                st.updateReadout();
              })
              .catch(() => {});
          };
          const selEl = document.getElementById("soma-channel-select");
          if (selEl) selEl.addEventListener("pointerdown", loadSomaChannels, { once: true, passive: true });
          setTimeout(loadSomaChannels, 4000);
        }

        const st = this._soma;
        const select = document.getElementById("soma-channel-select");
        const playBtn = document.getElementById("soma-play-btn");
        const muteBtn = document.getElementById("soma-mute-btn");
        const volSlider = document.getElementById("soma-vol");

        if (select && playBtn && muteBtn && volSlider) {
          volSlider.value = String(st.prefs.volume);
          st.populateSelect();

          playBtn.onclick = () => {
            tactileAudio.tick(st.isPlaying ? 420 : 620, 0.022, 0.03);
            if (st.isPlaying) st.stopAndClose();
            else st.startStream(false);
          };

          muteBtn.onclick = () => st.toggleMute();

          volSlider.oninput = () => {
            const v = Number(volSlider.value);
            st.audio.volume = v;
            if (v > 0 && st.audio.muted) { st.audio.muted = false; st.prefs.muted = false; }
            st.prefs.volume = v;
            st.savePrefs();
            st.updateReadout();
          };

          select.onchange = () => {
            st.prefs.channel = select.value;
            st.savePrefs();
            tactileAudio.tick(540, 0.02, 0.025);
            if (st.isPlaying) st.startStream(false);
            else st.updateReadout("READY // 128K MP3");
          };
        }

        st.updateReadout();
      },

      initSomaPjax() {
        if (this._somaPjaxBound) return;
        this._somaPjaxBound = true;
        this._pjaxReqId = 0;

        document.addEventListener("click", (e) => {
          const audio = this._somaAudio;
          if (!audio || audio.paused) return;
          if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

          const link = e.target && e.target.closest ? e.target.closest("a[href]") : null;
          if (!link) return;
          if (link.hasAttribute("download")) return;
          const target = (link.getAttribute("target") || "").toLowerCase();
          if (target === "_blank" || (target && target !== "_self")) return;

          const rawHref = (link.getAttribute("href") || "").trim();
          if (!rawHref || rawHref.startsWith("#") || /^(mailto:|tel:|javascript:)/i.test(rawHref)) return;

          let url;
          try {
            url = new URL(link.href, window.location.href);
          } catch (_) {
            return;
          }
          if (url.origin !== window.location.origin) return;
          if (url.pathname.includes("/feed.") || url.pathname.includes("/podcast.")) return;
          if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return;

          e.preventDefault();
          this.pjaxNavigate(url.href, true);
        });

        window.addEventListener("popstate", (e) => {
          const audio = this._somaAudio;
          if (audio && !audio.paused) {
            this.pjaxNavigate(window.location.href, false);
          } else if (e.state && e.state.somaPjax) {
            window.location.reload();
          }
        });
      },

      // Recent Blips under the logo on pages without the box: the home box itself (same ids, so renderBlip and
      // bindMainEvents drive it unchanged). Only one #scene-blip-sign may exist: a page with its own box empties the slot.
      // A box is kept from the page just left (state and hover bindings intact), else built from the page's template.
      syncHeroBlip(oldBox) {
        const slot = document.getElementById("hero-blip-slot");
        if (!slot) return;
        const main = document.querySelector("main#main-content, main.page-wrap, main");
        let box = slot.querySelector("#scene-blip-sign");
        if (main && main.querySelector("#scene-blip-sign")) {
          if (box) box.remove();
          slot.hidden = true;
          return;
        }
        if (!box) {
          const tpl = document.getElementById("hero-blip-tpl");
          if (oldBox && !oldBox.isConnected) box = oldBox;
          else if (tpl && tpl.content.firstElementChild) box = tpl.content.firstElementChild.cloneNode(true);
          if (box) {
            box.removeAttribute("style");
            slot.appendChild(box);
          }
        }
        slot.hidden = !box;
      },

      async pjaxNavigate(url, pushState = true) {
        const reqId = ++this._pjaxReqId;
        try {
          const res = await fetch(url, {
            headers: { "X-Requested-With": "SomaPJAX" },
            credentials: "same-origin"
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const ct = res.headers.get("content-type") || "";
          if (ct && !ct.includes("text/html")) throw new Error("Non-HTML response");
          const html = await res.text();
          if (reqId !== this._pjaxReqId) return;

          const doc = new DOMParser().parseFromString(html, "text/html");
          const newMain = doc.querySelector("main#main-content, main.page-wrap, main");
          const curMain = document.querySelector("main#main-content, main.page-wrap, main");
          if (!newMain || !curMain) throw new Error("Missing <main>");

          // Inject any page-specific stylesheets not yet in document.head (e.g. /css/post-page.css)
          const existingHrefs = new Set(
            Array.from(document.head.querySelectorAll('link[rel="stylesheet"]'))
              .map(l => l.href)
              .filter(Boolean)
          );
          doc.head.querySelectorAll('link[rel="stylesheet"]').forEach((linkEl) => {
            const raw = linkEl.getAttribute("href");
            if (!raw) return;
            let resolved;
            try { resolved = new URL(raw, url).href; } catch (_) { resolved = raw; }
            if (existingHrefs.has(resolved)) return;
            const clone = document.createElement("link");
            clone.rel = "stylesheet";
            clone.href = resolved;
            document.head.appendChild(clone);
            existingHrefs.add(resolved);
          });

          const importedMain = document.importNode(newMain, true);
          const oldBlipBox = curMain.querySelector("#scene-blip-sign");
          curMain.replaceWith(importedMain);
          try { this.syncHeroBlip(oldBlipBox); } catch (_) {}

          if (doc.title) document.title = doc.title;
          if (pushState) {
            history.pushState({ somaPjax: true, url }, doc.title || "", url);
          }

          // Execute inline scripts inside the newly swapped <main> (TOC, audio slot, window.SETTEE_DATA)
          importedMain.querySelectorAll("script").forEach((oldScript) => {
            const fresh = document.createElement("script");
            for (const attr of oldScript.attributes) {
              fresh.setAttribute(attr.name, attr.value);
            }
            fresh.textContent = oldScript.textContent;
            oldScript.replaceWith(fresh);
          });

          // Re-hydrate home/shared widgets without interrupting live SomaFM audio
          try { try { this.renderBlip(); } catch (_) {} } catch (_) {}
          try { try { this.renderRantings(); } catch (_) {} } catch (_) {}
          try { try { this.renderVisuals(); } catch (_) {} } catch (_) {}
          try { this.initSidebarReorder(); } catch (_) {}
          try { this.initInlineHlsVideos(); } catch (_) {}
          try { this.initDitherThumbFallbacks(); } catch (_) {}
          try { this.bindMainEvents(); } catch (_) {}
          try { this.initSomaPlayer(); } catch (_) {}
          try { this.initUpdatesCard(); } catch (_) {}
          try { window.initAiUsageCard(); } catch (_) {} // both skip a card that is already started
          try { window.initWhoopCard(); } catch (_) {}

          window.scrollTo({ top: 0, behavior: "smooth" });
          window.dispatchEvent(new CustomEvent("settee:page"));
        } catch (_) {
          window.location.href = url;
        }
      },

      initSidebarReorder() {
        const container = document.getElementById("sidebar-sortable");
        if (!container) return;

        // Read persisted sidebar config (order + collapsed) from localStorage with cookie fallback
        const readSidebarCfg = () => {
          let order = null;
          let collapsed = [];
          try {
            const cookieMatch = document.cookie.match(/(?:^|;\s*)settee_sidebar_cfg=([^;]+)/);
            if (cookieMatch) {
              const parsed = JSON.parse(decodeURIComponent(cookieMatch[1]));
              if (parsed && Array.isArray(parsed.order)) order = parsed.order;
              if (parsed && Array.isArray(parsed.collapsed)) collapsed = parsed.collapsed;
            }
          } catch (_) {}
          try {
            const lsOrder = JSON.parse(localStorage.getItem("settee_sidebar_order") || "null");
            if (Array.isArray(lsOrder) && lsOrder.length) order = lsOrder;
            const lsCol = JSON.parse(localStorage.getItem("settee_sidebar_collapsed") || "null");
            if (Array.isArray(lsCol)) collapsed = lsCol;
          } catch (_) {}
          return { order, collapsed: new Set(collapsed) };
        };

        const saveSidebarCfg = () => {
          const blocks = [...container.querySelectorAll(":scope > .sidebar-block")];
          const order = blocks.map(el => el.dataset.blockId).filter(Boolean);
          const collapsed = blocks
            .filter(el => el.classList.contains("is-collapsed"))
            .map(el => el.dataset.blockId)
            .filter(Boolean);
          try {
            localStorage.setItem("settee_sidebar_order", JSON.stringify(order));
            localStorage.setItem("settee_sidebar_collapsed", JSON.stringify(collapsed));
          } catch (_) {}
          try {
            const payload = encodeURIComponent(JSON.stringify({ order, collapsed }));
            document.cookie = `settee_sidebar_cfg=${payload}; path=/; max-age=31536000; SameSite=Lax`;
          } catch (_) {}
        };

        // Restore persisted order & collapsed state (Recent Blips stays strictly locked above)
        const cfg = readSidebarCfg();
        if (Array.isArray(cfg.order) && cfg.order.length) {
          cfg.order.forEach((id) => {
            const el = container.querySelector(`[data-block-id="${id}"]`);
            if (el) container.appendChild(el);
          });
        }

        // Ease a card between its open and closed height, content fading along. .is-collapsed flips at once (state, ARIA, storage);
        // .is-closing only keeps the content painted until the card has shut.
        const easing = new WeakMap();
        const easeCard = (block) => {
          const from = block.offsetHeight;
          easing.get(block)?.forEach((a) => a.cancel());
          block.classList.remove("is-easing", "is-closing");
          block.classList.toggle("is-collapsed");
          const to = block.offsetHeight;
          if (from === to || !block.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
          block.classList.add("is-easing");
          const closing = to < from;
          if (closing) block.classList.add("is-closing");
          const timing = { duration: 340, easing: "cubic-bezier(0.45, 0, 0.2, 1)" };
          const anim = block.animate([{ height: from + "px" }, { height: to + "px" }], timing);
          const fades = [...block.children].slice(1).map((el) => el.animate([{ opacity: closing ? 1 : 0 }, { opacity: closing ? 0 : 1 }], timing));
          const all = [anim, ...fades];
          easing.set(block, all);
          anim.onfinish = () => {
            if (easing.get(block) !== all) return;
            easing.delete(block);
            block.classList.remove("is-easing", "is-closing");
          };
        };

        let dragEl = null;
        let allowDrag = false;
        const saveOrder = saveSidebarCfg;

        container.querySelectorAll(":scope > .sidebar-block").forEach((block) => {
          const bid = block.dataset.blockId || "";
          if (bid && cfg.collapsed.has(bid)) {
            block.classList.add("is-collapsed");
          }

          // Inject crisp collapse/expand toggle button beside drag handle
          const handle = block.querySelector(".sidebar-drag-handle");
          if (handle && handle.parentElement && !block.querySelector(".sidebar-collapse-btn")) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "sidebar-collapse-btn micro";
            const syncBtn = () => {
              const col = block.classList.contains("is-collapsed");
              btn.textContent = col ? "+" : "−";
              btn.title = col ? "Expand card" : "Collapse card";
              btn.setAttribute("aria-expanded", col ? "false" : "true");
            };
            syncBtn();
            btn.addEventListener("click", (ev) => {
              ev.stopPropagation();
              easeCard(block);
              syncBtn();
              saveSidebarCfg();
              tactileAudio.tick(block.classList.contains("is-collapsed") ? 420 : 580, 0.02, 0.028);
            });
            handle.before(btn);
          }
          block.addEventListener("pointerdown", (e) => {
            allowDrag = !e.target.closest("select, input, button, a, option");
          });

          block.addEventListener("dragstart", (e) => {
            if (!allowDrag || e.target.closest("select, input, button, a")) {
              e.preventDefault();
              return;
            }
            dragEl = block;
            block.classList.add("is-dragging");
            if (e.dataTransfer) {
              e.dataTransfer.effectAllowed = "move";
              try { e.dataTransfer.setData("text/plain", block.dataset.blockId || ""); } catch (_) {}
            }
          });

          block.addEventListener("dragover", (e) => {
            if (!dragEl || dragEl === block) return;
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
            block.classList.add("drag-over");
          });

          block.addEventListener("dragleave", () => {
            block.classList.remove("drag-over");
          });

          block.addEventListener("drop", (e) => {
            e.preventDefault();
            block.classList.remove("drag-over");
            if (!dragEl || dragEl === block) return;
            const rect = block.getBoundingClientRect();
            const after = (e.clientY - rect.top) > rect.height / 2;
            if (after) block.after(dragEl);
            else block.before(dragEl);
            saveOrder();
            tactileAudio.tick(600, 0.022, 0.03);
          });

          block.addEventListener("dragend", () => {
            block.classList.remove("is-dragging");
            container.querySelectorAll(".drag-over").forEach(el => el.classList.remove("drag-over"));
            dragEl = null;
            allowDrag = false;
          });
        });
      },

      /* Slider release: keep the 1440w preview on the hero and swap in the sharp image only once it is loaded
         and decoded (same srcset/sizes/CORS mode as #header-backdrop, so the hero reuses the cached file).
         A newer scene change bumps _trReqId and a stale sharp image never lands; landing bumps _scrubReq so a late preview cannot either. */
      /* A scene change outside the animated path drops any pending transition (its guarded timeouts then no-op),
         so clear the two classes those timeouts would have removed. */
      dropPendingTransition() {
        this._trReqId = (this._trReqId || 0) + 1;
        if (this._endBlipJolt) this._endBlipJolt();
        cancelAnimationFrame(this.transitionRaf);
        if (this.fxEngine && typeof this.fxEngine.cancelTransition === "function") this.fxEngine.cancelTransition();
        const trCanvas = document.getElementById("transition-canvas");
        if (trCanvas) trCanvas.getContext("2d").clearRect(0, 0, trCanvas.width, trCanvas.height);
        const hFx = document.getElementById("header-fx");
        const fBg = document.getElementById("footer-backdrop");
        if (hFx) hFx.classList.remove("fx-morphing");
        if (fBg) fBg.classList.remove("fade-out");
      },

      swapHeroSharp(s) {
        const hBg = document.getElementById("header-backdrop");
        if (!hBg || !s) return;
        const reqId = (this._trReqId = (this._trReqId || 0) + 1);
        const cdn = window.SETTEE_SCENE_CDN;
        const srcset = [
          `${cdn}/${s.slug}-1440w.webp 1440w`,
          `${cdn}/${s.slug}-2880w.webp 2880w`,
          `${cdn}/${s.slug}-3840w.webp 3840w`
        ].join(", ");
        const fallback = `${cdn}/${s.slug}-2880w.webp`;
        const land = () => {
          if (this._trReqId !== reqId) return;
          this._scrubReq = (this._scrubReq || 0) + 1;
          hBg.srcset = srcset;
          hBg.src = fallback;
        };
        Promise.resolve(this._previewReady).then(() => {
          if (this._trReqId !== reqId) return;
          const pre = new Image();
          pre.crossOrigin = "anonymous";
          pre.sizes = hBg.sizes;
          pre.srcset = srcset;
          pre.src = fallback;
          if (pre.decode) pre.decode().then(land, land);
          else { pre.onload = land; pre.onerror = land; }
        });
      },

      // swipeDir: +1 / -1 only from a trackpad or touch swipe (forward / back); 0 for buttons, keys, slider, auto-cycler.
      // A forward swipe mirrors the sideways sweeps so they follow the fingers (right to left).
      goToScene(idx, instant = false, fromAuto = false, afterPreview = false, swipeDir = 0) {
        const prevScene = SCENES[this.sceneIdx] || SCENES[0];
        if (!afterPreview) this._scrubReq = (this._scrubReq || 0) + 1; // a late slider preview must not paint over this scene
        this.sceneIdx = (idx + SCENES.length) % SCENES.length;
        const s = SCENES[this.sceneIdx];
        if (!instant && !fromAuto) tactileAudio.tick(340, 0.035, 0.04);

        const root = document.documentElement.style;
        root.setProperty("--tr-from", prevScene.accent);
        root.setProperty("--tr-to", s.accent);
        root.setProperty("--accent", s.accent);
        root.setProperty("--accent-2", s.accent2);
        document.documentElement.setAttribute("data-scene", s.id);
        const blipLabelEl = document.getElementById("scene-blip-label");
        if (blipLabelEl) blipLabelEl.textContent = "RECENT BLIPS";

        // Dual-layer high-detail pixel-art header + complementary footer transitions
        const stage = document.getElementById("scene-stage");
        const hPrev = document.getElementById("header-backdrop-prev");
        const hBg = document.getElementById("header-backdrop");
        const fBg = document.getElementById("footer-backdrop");
        const hFx = document.getElementById("header-fx");
        const base = s.slug;
        const isMobile = window.SETTEE_PHONE.matches;
        const sceneNum = /^\d+$/.test(String(s.id || "")) ? parseInt(s.id, 10) : NaN;
        const has720 = sceneNum >= 1 && sceneNum <= 36;
        const srcsetParts = [];
        if (has720) srcsetParts.push(`${window.SETTEE_SCENE_CDN}/${base}-720w.webp 720w`);
        srcsetParts.push(
          `${window.SETTEE_SCENE_CDN}/${base}-1440w.webp 1440w`,
          `${window.SETTEE_SCENE_CDN}/${base}-2880w.webp 2880w`,
          `${window.SETTEE_SCENE_CDN}/${base}-3840w.webp 3840w`
        );
        const srcset = srcsetParts.join(", ");
        const fallback = isMobile
          ? `${window.SETTEE_SCENE_CDN}/${base}-${has720 ? "720w" : "1440w"}.webp`
          : `${window.SETTEE_SCENE_CDN}/${base}-2880w.webp`;

        const trClasses = ["is-transitioning", "tr-doom", "tr-crossfade", "tr-scanline", "tr-vhs", "tr-pixel", "tr-dither", "tr-copper", "tr-plasma", "tr-crt", "tr-checker"];
        stage.classList.remove(...trClasses);
        clearTimeout(this.transitionTimer);
        if (this._endBlipJolt) this._endBlipJolt(); // a blip jolt still shaking ends here: no shake under a scene change
        // Stop a canvas effect still in flight: runCanvasTransition only cancels it when the NEXT effect is a canvas
        // effect too, so without this it kept drawing the older picture over a crossfade, scanline or VHS change.
        cancelAnimationFrame(this.transitionRaf);
        if (this.fxEngine && typeof this.fxEngine.cancelTransition === "function") this.fxEngine.cancelTransition();
        const trCanvas = document.getElementById("transition-canvas");
        if (trCanvas) trCanvas.getContext("2d").clearRect(0, 0, trCanvas.width, trCanvas.height);

        if (!instant && hBg.src) {
          const styles = ["dither", "doom", "pixel", "copper", "plasma", "crt", "checker", "crossfade", "scanline", "vhs"];
          const chosen = this.transitionStyle === "mix"
            ? styles[this.transitionMixIdx++ % styles.length]
            : (styles.includes(this.transitionStyle) ? this.transitionStyle : "doom");

          // Preload + decode the next backdrop before starting animation so there is zero pop or bounce
          const reqId = (this._trReqId = (this._trReqId || 0) + 1);
          const pre = new Image();
          pre.srcset = srcset;
          pre.src = fallback;
          const runTransition = () => {
            if (this._trReqId !== reqId) return;
            if (this._endBlipJolt) this._endBlipJolt(); // a blip that landed while the new picture was loading
            hPrev.srcset = hBg.srcset;
            hPrev.src = hBg.src;
            hBg.srcset = srcset;
            hBg.src = fallback;
            void stage.offsetWidth;
            stage.classList.add("is-transitioning", `tr-${chosen}`);

            // Gently fade FX out, swap to new scene's FX at midpoint, then fade back in
            if (hFx) hFx.classList.add("fx-morphing");
            setTimeout(() => {
              if (this._trReqId !== reqId) return;
              this.fxEngine.setScene(s);
              if (hFx) hFx.classList.remove("fx-morphing");
            }, 384);

            if (["pixel", "doom", "dither", "copper", "plasma", "crt", "checker"].includes(chosen)) {
              this.runCanvasTransition(chosen, swipeDir > 0);
            }

            fBg.classList.add("fade-out");
            setTimeout(() => {
              if (this._trReqId !== reqId) return;
              fBg.srcset = srcset;
              fBg.src = fallback;
              fBg.classList.remove("fade-out");
            }, 272);

            this.transitionTimer = setTimeout(() => {
              stage.classList.remove(...trClasses);
            }, 1520);
          };

          if (pre.decode) {
            pre.decode().then(runTransition, runTransition);
          } else {
            pre.onload = runTransition;
            pre.onerror = runTransition;
          }
        } else {
          if (afterPreview) this.swapHeroSharp(s);
          else {
            this.dropPendingTransition(); // a pending sharp swap for an older scene must not land over this one
            const curSrc = hBg.getAttribute("src") || "";
            if (!curSrc || !curSrc.includes(`${s.slug}-`)) {
              hBg.srcset = srcset;
              hBg.src = fallback;
            }
          }
          const applyFooterBg = () => { fBg.srcset = srcset; fBg.src = fallback; };
          if (!this._footerBgLoaded && "IntersectionObserver" in window && fBg) {
            if (!this._footerBgObs) {
              this._footerBgObs = new IntersectionObserver((entries) => {
                if (entries[0] && entries[0].isIntersecting) {
                  this._footerBgLoaded = true;
                  this._footerBgObs.disconnect();
                  if (this._pendingFooterBg) this._pendingFooterBg();
                }
              }, { rootMargin: "240px 0px" });
              this._footerBgObs.observe(fBg);
            }
            this._pendingFooterBg = applyFooterBg;
          } else {
            applyFooterBg();
          }
          requestAnimationFrame(() => this.fxEngine.setScene(s));
        }

        document.getElementById("scene-num").textContent = `#${s.id}/${String(SCENES.length).padStart(2, "0")}`;
        document.getElementById("scene-name").textContent = s.name;
        const cornerBadge = document.getElementById("scene-corner-badge");
        if (cornerBadge) cornerBadge.innerHTML = `<strong style="color:var(--accent);">#${s.id}</strong> <span>${s.name}</span>`;
        document.getElementById("footer-scene-tag").textContent = s.footerTag;

        this.syncSceneSlider();
        this.updateChannelVisibility();
        if (!instant) this.scheduleAutoCycle();
      },

      initWireLogo3D() {
        if (this._wire3d) return this._wire3d;
        const logoEl = document.getElementById("site-wire-logo");
        const emblemG = document.getElementById("wire-emblem-edges");
        const wordBackG = document.getElementById("wire-word-back");
        const wordStrutG = document.getElementById("wire-word-struts");
        const wordFrontG = document.getElementById("wire-word-front");
        if (!logoEl || !emblemG || !wordFrontG) return null;

        const NS = "http://www.w3.org/2000/svg";
        const mkLine = (g) => {
          const el = document.createElementNS(NS, "line");
          g.appendChild(el);
          return el;
        };

        // 6 procedural 3D wireframe polyhedra: { verts: [[x,y,z]], edges: [[a,b,accentFlag]] }
        const buildTesseract = () => {
          const verts = [];
          for (const s of [0.88, 0.44]) {
            for (const x of [-s, s]) for (const y of [-s, s]) for (const z of [-s, s]) verts.push([x, y, z]);
          }
          const cubeEdges = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
          const edges = [
            ...cubeEdges.map(([a,b]) => [a, b, 0]),
            ...cubeEdges.map(([a,b]) => [a+8, b+8, 1]),
            ...[0,1,2,3,4,5,6,7].map(i => [i, i+8, 1])
          ];
          return { verts, edges };
        };
        const buildOctahedron = () => {
          const verts = [[0,-1.08,0],[0,1.08,0],[0.92,0,0],[-0.92,0,0],[0,0,0.92],[0,0,-0.92]];
          const edges = [
            [0,2,0],[0,3,0],[0,4,0],[0,5,0],
            [1,2,0],[1,3,0],[1,4,0],[1,5,0],
            [2,4,0],[4,3,0],[3,5,0],[5,2,0]
          ];
          const ringStart = verts.length;
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            verts.push([Math.cos(a) * 1.18, Math.sin(a) * 0.24, Math.sin(a) * 1.18]);
            edges.push([ringStart + i, ringStart + ((i + 1) % 8), 1]);
          }
          return { verts, edges };
        };
        const buildMonolith = () => {
          const verts = [];
          for (const x of [-0.46, 0.46]) for (const y of [-1.06, 1.06]) for (const z of [-0.22, 0.22]) verts.push([x, y, z]);
          const edges = [[0,1,0],[2,3,0],[4,5,0],[6,7,0],[0,2,0],[1,3,0],[4,6,0],[5,7,0],[0,4,0],[1,5,0],[2,6,0],[3,7,0]];
          for (const yy of [-0.46, 0, 0.46]) {
            const b = verts.length;
            verts.push([-0.68, yy, -0.36], [0.68, yy, -0.36], [0.68, yy, 0.36], [-0.68, yy, 0.36]);
            edges.push([b, b+1, 1], [b+1, b+2, 1], [b+2, b+3, 1], [b+3, b, 1]);
          }
          return { verts, edges };
        };
        const buildIcosahedron = () => {
          const t = (1 + Math.sqrt(5)) / 2;
          const raw = [
            [-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],
            [0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],
            [t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]
          ];
          const scale = 1.06 / Math.hypot(1, t);
          const verts = raw.map(([x,y,z]) => [x*scale, y*scale, z*scale]);
          const faces = [
            [0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],
            [1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],
            [3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],
            [4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]
          ];
          const seen = new Set();
          const edges = [];
          for (const f of faces) {
            for (let i = 0; i < 3; i++) {
              const a = f[i], b = f[(i + 1) % 3];
              const key = a < b ? `${a}-${b}` : `${b}-${a}`;
              if (!seen.has(key)) {
                seen.add(key);
                const isBelt = (Math.abs(verts[a][1]) < 0.6 && Math.abs(verts[b][1]) < 0.6) ? 1 : 0;
                edges.push([a, b, isBelt]);
              }
            }
          }
          return { verts, edges };
        };
        const buildTorus = () => {
          const R = 0.78, r = 0.28, segU = 8, segV = 4;
          const verts = [], edges = [];
          for (let i = 0; i < segU; i++) {
            const u = (i / segU) * Math.PI * 2;
            const cu = Math.cos(u), su = Math.sin(u);
            for (let j = 0; j < segV; j++) {
              const v = (j / segV) * Math.PI * 2;
              const rr = R + r * Math.cos(v);
              verts.push([rr * cu, r * Math.sin(v), rr * su]);
            }
          }
          for (let i = 0; i < segU; i++) {
            const ni = (i + 1) % segU;
            for (let j = 0; j < segV; j++) {
              const nj = (j + 1) % segV;
              const idx = i * segV + j;
              edges.push([idx, ni * segV + j, j === 2 ? 1 : 0]);
              if (i % 2 === 0) edges.push([idx, i * segV + nj, 0]);
            }
          }
          return { verts, edges };
        };
        const buildSettee = () => {
          // True 3D wireframe mid-century settee (sofa): seat, backrest, arms, 4 legs
          const verts = [
            // Seat frame (0..3)
            [-0.95, 0.22, -0.42], [0.95, 0.22, -0.42], [0.95, 0.22, 0.44], [-0.95, 0.22, 0.44],
            // Seat base (4..7)
            [-0.95, 0.44, -0.42], [0.95, 0.44, -0.42], [0.95, 0.44, 0.44], [-0.95, 0.44, 0.44],
            // Backrest top (8..9)
            [-0.95, -0.58, -0.46], [0.95, -0.58, -0.46],
            // Left & right armrests (10..13)
            [-0.95, -0.14, -0.42], [-0.95, -0.14, 0.44],
            [0.95, -0.14, -0.42], [0.95, -0.14, 0.44],
            // 4 legs feet (14..17)
            [-0.86, 0.82, -0.34], [0.86, 0.82, -0.34], [0.86, 0.82, 0.36], [-0.86, 0.82, 0.36],
            // Center cushion seam (18..19)
            [0, 0.22, -0.42], [0, 0.22, 0.44]
          ];
          const edges = [
            [0,1,1],[1,2,1],[2,3,1],[3,0,1],[18,19,1],
            [4,5,0],[5,6,0],[6,7,0],[7,4,0],
            [0,4,0],[1,5,0],[2,6,0],[3,7,0],
            [0,8,0],[1,9,0],[8,9,0],
            [0,10,0],[10,11,0],[11,3,0],
            [1,12,0],[12,13,0],[13,2,0],
            [4,14,0],[5,15,0],[6,16,0],[7,17,0]
          ];
          return { verts, edges };
        };

        const buildDnaHelix = () => {
          const verts = [], edges = [], steps = 8;
          for (let i = 0; i < steps; i++) {
            const t = (i / (steps - 1)) * Math.PI * 2.2;
            const y = -0.98 + (i / (steps - 1)) * 1.96;
            const r = 0.56;
            verts.push([Math.cos(t) * r, y, Math.sin(t) * r]);
            verts.push([Math.cos(t + Math.PI) * r, y, Math.sin(t + Math.PI) * r]);
            edges.push([i * 2, i * 2 + 1, 1]);
            if (i > 0) {
              edges.push([(i - 1) * 2, i * 2, 0]);
              edges.push([(i - 1) * 2 + 1, i * 2 + 1, 0]);
            }
          }
          return { verts, edges };
        };
        const buildCrtTerminal = () => {
          // 1980s 3D wireframe CRT monitor + inner glowing screen + slanted keyboard base
          const verts = [
            [-0.82,-0.82,-0.55],[0.82,-0.82,-0.55],[0.82,0.34,-0.55],[-0.82,0.34,-0.55],
            [-0.82,-0.82,0.45],[0.82,-0.82,0.45],[0.82,0.34,0.45],[-0.82,0.34,0.45],
            [-0.62,-0.62,0.46],[0.62,-0.62,0.46],[0.62,0.14,0.46],[-0.62,0.14,0.46],
            [-0.90,0.46,0.22],[0.90,0.46,0.22],[0.94,0.82,0.86],[-0.94,0.82,0.86]
          ];
          const edges = [
            [0,1,0],[1,2,0],[2,3,0],[3,0,0],[4,5,0],[5,6,0],[6,7,0],[7,4,0],
            [0,4,0],[1,5,0],[2,6,0],[3,7,0],
            [8,9,1],[9,10,1],[10,11,1],[11,8,1],
            [12,13,0],[13,14,0],[14,15,0],[15,12,0],[7,12,0],[6,13,0]
          ];
          return { verts, edges };
        };
        const buildPyramid = () => {
          // Stepped Mayan Tyrell megapyramid + floating capstone
          const verts = [
            [-1.02,0.78,-1.02],[1.02,0.78,-1.02],[1.02,0.78,1.02],[-1.02,0.78,1.02],
            [-0.64,0.08,-0.64],[0.64,0.08,-0.64],[0.64,0.08,0.64],[-0.64,0.08,0.64],
            [-0.32,-0.54,-0.32],[0.32,-0.54,-0.32],[0.32,-0.54,0.32],[-0.32,-0.54,0.32],
            [0,-1.05,0]
          ];
          const edges = [
            [0,1,0],[1,2,0],[2,3,0],[3,0,0],
            [4,5,1],[5,6,1],[6,7,1],[7,4,1],
            [8,9,0],[9,10,0],[10,11,0],[11,8,0],
            [0,4,0],[1,5,0],[2,6,0],[3,7,0],
            [4,8,0],[5,9,0],[6,10,0],[7,11,0],
            [8,12,1],[9,12,1],[10,12,1],[11,12,1]
          ];
          return { verts, edges };
        };
        const buildSaturn = () => {
          // 3D wireframe planet core + wide tilted accretion rings
          const verts = [[0,-0.52,0],[0,0.52,0]], edges = [];
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            verts.push([Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52]);
            edges.push([0, 2 + i, 0], [1, 2 + i, 0], [2 + i, 2 + ((i + 1) % 6), 0]);
          }
          for (const [rad, acc] of [[0.86, 1], [1.18, 1]]) {
            const base = verts.length;
            for (let i = 0; i < 10; i++) {
              const a = (i / 10) * Math.PI * 2;
              verts.push([Math.cos(a) * rad, Math.sin(a) * rad * 0.26, Math.sin(a) * rad]);
              edges.push([base + i, base + ((i + 1) % 10), acc]);
            }
          }
          return { verts, edges };
        };
        const buildVhsTape = () => {
          // 3D wireframe cassette / VHS shell with twin reel hubs
          const verts = [
            [-1.02,-0.60,-0.20],[1.02,-0.60,-0.20],[1.02,0.60,-0.20],[-1.02,0.60,-0.20],
            [-1.02,-0.60,0.20],[1.02,-0.60,0.20],[1.02,0.60,0.20],[-1.02,0.60,0.20]
          ];
          const edges = [
            [0,1,0],[1,2,0],[2,3,0],[3,0,0],[4,5,0],[5,6,0],[6,7,0],[7,4,0],
            [0,4,0],[1,5,0],[2,6,0],[3,7,0]
          ];
          for (const cx of [-0.42, 0.42]) {
            const b = verts.length;
            for (let i = 0; i < 6; i++) {
              const a = (i / 6) * Math.PI * 2;
              verts.push([cx + Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0.21]);
              edges.push([b + i, b + ((i + 1) % 6), 1]);
            }
          }
          return { verts, edges };
        };
        const buildStarfighter = () => {
          // Classic 80s Elite / Star Wars delta-wing wireframe vector interceptor
          const verts = [
            [0, 0, 1.18],           // 0 nose
            [-0.28, -0.18, 0.12],   // 1 cockpit L
            [0.28, -0.18, 0.12],    // 2 cockpit R
            [-0.32, 0.16, -0.78],   // 3 hull rear L
            [0.32, 0.16, -0.78],    // 4 hull rear R
            [0, -0.22, -0.72],      // 5 dorsal fin base
            [0, -0.58, -0.88],      // 6 dorsal fin tip
            [-1.16, 0.14, -0.68],   // 7 wingtip L
            [1.16, 0.14, -0.68]     // 8 wingtip R
          ];
          const edges = [
            [0,1,0],[0,2,0],[1,2,1],[0,7,0],[0,8,0],
            [1,5,0],[2,5,0],[1,3,0],[2,4,0],[3,4,1],
            [3,7,0],[4,8,0],[5,6,1],[6,3,0],[6,4,0],
            [1,7,1],[2,8,1]
          ];
          return { verts, edges };
        };

        const MESHES = [
          buildTesseract(), buildOctahedron(), buildMonolith(), buildIcosahedron(),
          buildTorus(), buildSettee(), buildDnaHelix(), buildCrtTerminal(),
          buildPyramid(), buildSaturn(), buildVhsTape(), buildStarfighter()
        ];

        // Procedural 3D extruded wireframe vector glyph definitions for "sett.ee"
        // Each stroke is [x1, y1, x2, y2, isAccent] in local pixel units centered around x=0..98, y=-7..7
        const wordSegs = [];
        const addPoly = (ox, pts, accent = 0) => {
          for (let i = 0; i < pts.length - 1; i++) {
            wordSegs.push([ox + pts[i][0], pts[i][1], ox + pts[i+1][0], pts[i+1][1], accent]);
          }
        };
        const addSeg = (ox, x1, y1, x2, y2, accent = 0) => wordSegs.push([ox + x1, y1, ox + x2, y2, accent]);
        // s (ox=2)
        addPoly(2, [[11,-5],[2,-5],[0,-3],[0,-1],[2,0],[9,0],[11,1.5],[11,4],[9,6],[0,6]]);
        // e (ox=18)
        addPoly(18, [[11,-1.5],[11,-4],[9,-5],[2,-5],[0,-3],[0,4],[2,6],[10,6]]);
        addSeg(18, 0, -0.5, 11, -0.5);
        // t (ox=34)
        addPoly(34, [[4,-8.5],[4,4.5],[5.5,6],[9.5,6]]);
        addSeg(34, 0, -4.5, 9, -4.5);
        // t (ox=47)
        addPoly(47, [[4,-8.5],[4,4.5],[5.5,6],[9.5,6]]);
        addSeg(47, 0, -4.5, 9, -4.5);
        // . (3D accent diamond at ox=60)
        addPoly(60, [[2.5,2.2],[4.8,4.2],[2.5,6.2],[0.2,4.2],[2.5,2.2]], 1);
        // e (ox=69)
        addPoly(69, [[11,-1.5],[11,-4],[9,-5],[2,-5],[0,-3],[0,4],[2,6],[10,6]]);
        addSeg(69, 0, -0.5, 11, -0.5);
        // e (ox=85)
        addPoly(85, [[11,-1.5],[11,-4],[9,-5],[2,-5],[0,-3],[0,4],[2,6],[10,6]]);
        addSeg(85, 0, -0.5, 11, -0.5);

        // Extract unique corner vertices for sparse, clean 3D depth struts
        const strutPts = [];
        const seenStrut = new Set();
        wordSegs.forEach(([x1, y1, x2, y2, acc], i) => {
          if (i % 2 === 0 || acc) {
            const k = `${x1},${y1}`;
            if (!seenStrut.has(k)) { seenStrut.add(k); strutPts.push([x1, y1, acc]); }
          }
        });

        const wordBackLines = wordSegs.map(() => mkLine(wordBackG));
        const wordStrutLines = strutPts.map(() => mkLine(wordStrutG));
        const wordFrontLines = wordSegs.map(() => mkLine(wordFrontG));

        let emblemLines = [];
        let activeMeshIdx = 0;
        let hovered = false;
        let pointerX = 0, pointerY = 0;
        let rx = 0.36, ry = 0.52;
        let wRx = 0.08, wRy = -0.12;
        let burstVel = 0;
        let scanPhase = -1; // 0..1 sweeps across sett.ee on scene change
        let isVisible = true;
        const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        const syncEmblemPool = (mesh) => {
          while (emblemLines.length < mesh.edges.length) emblemLines.push(mkLine(emblemG));
          for (let i = 0; i < emblemLines.length; i++) {
            emblemLines[i].style.display = i < mesh.edges.length ? "" : "none";
          }
        };

        const project3D = (x, y, z, aX, aY, scale, cx, cy, fov) => {
          const cyA = Math.cos(aY), syA = Math.sin(aY);
          const x1 = x * cyA - z * syA;
          const z1 = x * syA + z * cyA;
          const cxA = Math.cos(aX), sxA = Math.sin(aX);
          const y2 = y * cxA - z1 * sxA;
          const z2 = y * sxA + z1 * cxA;
          const p = fov / (fov + z2);
          return [cx + x1 * scale * p, cy + y2 * scale * p, z2];
        };

        const renderFrame = (dt) => {
          const mesh = MESHES[activeMeshIdx] || MESHES[0];
          const baseSpin = hovered ? 1.05 : 0.19;
          ry += (baseSpin + burstVel) * dt;
          rx += ((hovered ? (0.32 + pointerY * 0.55) : 0.36 + Math.sin(ry * 0.5) * 0.12) - rx) * Math.min(1, dt * 5);
          burstVel *= Math.pow(0.08, dt);
          if (burstVel < 0.005) burstVel = 0;

          // Project emblem
          const proj = mesh.verts.map(([x, y, z]) => project3D(x, y, z, rx, ry, 11.4, 21, 17, 4.4));
          for (let i = 0; i < mesh.edges.length; i++) {
            const [a, b, acc] = mesh.edges[i];
            const pa = proj[a], pb = proj[b];
            const zAvg = (pa[2] + pb[2]) * 0.5;
            const depth = Math.max(0.24, Math.min(1, 0.64 - zAvg * 0.28));
            const line = emblemLines[i];
            line.setAttribute("x1", pa[0].toFixed(1));
            line.setAttribute("y1", pa[1].toFixed(1));
            line.setAttribute("x2", pb[0].toFixed(1));
            line.setAttribute("y2", pb[1].toFixed(1));
            line.setAttribute("stroke", acc ? "var(--accent-2)" : "currentColor");
            line.setAttribute("stroke-width", (acc ? 1.15 : 1.05).toFixed(2));
            line.setAttribute("stroke-opacity", (acc ? Math.min(1, depth + 0.15) : depth).toFixed(2));
          }

          // Project 3D extruded "sett.ee" wordmark (minimal rest tilt, smooth interactive hover tilt)
          const targetWRx = hovered ? (-pointerY * 0.26) : 0.07;
          const targetWRy = hovered ? (pointerX * 0.28) : -0.10;
          wRx += (targetWRx - wRx) * Math.min(1, dt * 7);
          wRy += (targetWRy - wRy) * Math.min(1, dt * 7);
          if (scanPhase >= 0) {
            scanPhase += dt * 1.15;
            if (scanPhase > 1.25) scanPhase = -1;
          }

          const depthZ = hovered ? 3.2 : 2.1;
          const wordStyle = activeMeshIdx % 4; // 0: VECTOR, 1: BLOCKY, 2: CYBER ITALIC, 3: NEON RIDGE
          const shearX = wordStyle === 2 ? -0.22 : 0;
          const projW = (x, y, z) => project3D(x - 49 + y * shearX, y, z, wRx, wRy, 1.02, 54, 15.5, 190);
          for (let i = 0; i < wordSegs.length; i++) {
            const [x1, y1, x2, y2, acc] = wordSegs[i];
            const f1 = projW(x1, y1, -depthZ), f2 = projW(x2, y2, -depthZ);
            const b1 = projW(x1, y1, depthZ), b2 = projW(x2, y2, depthZ);
            const normX = ((x1 + x2) * 0.5) / 98;
            const scanHit = scanPhase >= 0 && Math.abs(normX - scanPhase) < 0.16;
            const topRidge = wordStyle === 3 && y1 <= -4.5 && y2 <= -4.5;

            const bl = wordBackLines[i];
            bl.setAttribute("x1", b1[0].toFixed(1)); bl.setAttribute("y1", b1[1].toFixed(1));
            bl.setAttribute("x2", b2[0].toFixed(1)); bl.setAttribute("y2", b2[1].toFixed(1));
            bl.setAttribute("stroke", acc || hovered || scanHit || wordStyle === 1 ? "var(--accent-2)" : "currentColor");
            bl.setAttribute("stroke-width", wordStyle === 1 ? "1.15" : "0.95");
            bl.setAttribute("stroke-opacity", hovered || scanHit ? "0.52" : (wordStyle === 1 ? "0.34" : "0.26"));

            const fl = wordFrontLines[i];
            fl.setAttribute("x1", f1[0].toFixed(1)); fl.setAttribute("y1", f1[1].toFixed(1));
            fl.setAttribute("x2", f2[0].toFixed(1)); fl.setAttribute("y2", f2[1].toFixed(1));
            fl.setAttribute("stroke", acc || scanHit || topRidge ? "var(--accent-2)" : "currentColor");
            fl.setAttribute("stroke-width", acc ? "1.65" : (wordStyle === 1 ? "1.6" : "1.4"));
            fl.setAttribute("stroke-opacity", acc ? "1" : "0.97");
          }
          for (let i = 0; i < strutPts.length; i++) {
            const [x, y, acc] = strutPts[i];
            const f = projW(x, y, -depthZ), b = projW(x, y, depthZ);
            const sl = wordStrutLines[i];
            sl.setAttribute("x1", f[0].toFixed(1)); sl.setAttribute("y1", f[1].toFixed(1));
            sl.setAttribute("x2", b[0].toFixed(1)); sl.setAttribute("y2", b[1].toFixed(1));
            sl.setAttribute("stroke", acc || hovered ? "var(--accent-2)" : "currentColor");
            sl.setAttribute("stroke-width", "0.8");
            sl.setAttribute("stroke-opacity", hovered ? "0.42" : "0.18");
          }
        };

        logoEl.addEventListener("pointerenter", () => { hovered = true; });
        logoEl.addEventListener("pointerleave", () => { hovered = false; pointerX = 0; pointerY = 0; });
        logoEl.addEventListener("pointermove", (e) => {
          const r = logoEl.getBoundingClientRect();
          pointerX = Math.max(-1, Math.min(1, ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1));
          pointerY = Math.max(-1, Math.min(1, ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1));
        });

        if ("IntersectionObserver" in window) {
          const io = new IntersectionObserver((entries) => {
            isVisible = !!(entries[0] && entries[0].isIntersecting);
          }, { threshold: 0.01 });
          io.observe(logoEl);
        }

        syncEmblemPool(MESHES[0]);
        renderFrame(0.016);

        let lastTs = 0;
        const tick = (ts) => {
          if (!reducedMotion) requestAnimationFrame(tick);
          if (!isVisible || document.hidden) { lastTs = ts; return; }
          const minStep = (hovered || burstVel > 0 || scanPhase >= 0) ? 16 : 66;
          if (lastTs && (ts - lastTs) < minStep) return;
          const dt = lastTs ? Math.min(0.08, (ts - lastTs) / 1000) : 0.016;
          lastTs = ts;
          renderFrame(dt);
        };
        if (!reducedMotion) {
          const startLoop = () => requestAnimationFrame(tick);
          if (window.SETTEE_PHONE.matches && "requestIdleCallback" in window) {
            window.requestIdleCallback(startLoop, { timeout: 2200 });
          } else {
            setTimeout(startLoop, 0);
          }
        }

        this._wire3d = {
          setStyle(idx, triggerBurst = false) {
            const next = ((Number(idx) || 0) % MESHES.length + MESHES.length) % MESHES.length;
            if (next !== activeMeshIdx) {
              activeMeshIdx = next;
              syncEmblemPool(MESHES[activeMeshIdx]);
            }
            if (triggerBurst && !reducedMotion) {
              burstVel = 4.2;
              scanPhase = 0;
            }
            if (reducedMotion) renderFrame(0.016);
          }
        };
        return this._wire3d;
      },

      pickSceneLogoIndex(scene) {
        const s = (scene && (scene.slug || scene.name) || "").toLowerCase();
        if (/blade|tron|matrix|akira|fifth|ghost-in|recall|cyberpunk|neuromancer/.test(s)) return 0; // Tesseract
        if (/bttf|twin-pines|close-encounters|2001|et\b|donnie|primer|tenet/.test(s)) return 1; // Flux Octahedron
        if (/wargames|terminator|robocop|sneakers|hackers|antitrust|severance|devs/.test(s)) return 2; // Mainframe Monolith
        if (/alien|nostromo|thing|jaws|escape|prometheus|abyss/.test(s)) return 3; // Orbital Icosahedron
        if (/knight|miami|taxi|mad-max|drive|baby-driver|fury/.test(s)) return 4; // Scanner Torus
        if (/ghostbusters|breakfast|goonies|stand-by|beetlejuice|elm-street|halloween|big-trouble|twin-peaks|settee/.test(s)) return 5; // 3D Settee
        if (/gattaca|jurassic|ex-machina|annihilation|the-fly|re-animator|scanners|substance/.test(s)) return 6; // DNA Helix
        if (/videodrome|poltergeist|real-genius|weird-science|mr-robot|halt-catch|black-mirror|lain|pi\b/.test(s)) return 7; // CRT Terminal
        if (/dune|stargate|metropolis|br2049|bladerunner|fifth|arrival/.test(s)) return 8; // Pyramid
        if (/interstellar|solaris|gravity|ad-astra|event-horizon|contact|moon\b|martian|sunshine|hail-mary/.test(s)) return 9; // Saturn / Black Hole
        if (/stranger|guardians|kung-fury|almost-famous|waynes|ferris|lostboys|bill-and-ted/.test(s)) return 10; // VHS Tape
        if (/starwars|empire|jedi|last-starfighter|battlestar|topgun|maverick|cowboy-bebop|firefly|expanse|galaxy/.test(s)) return 11; // Starfighter
        return this.sceneIdx % 12;
      },

      applyLogoStyle() {
        const el = document.getElementById("site-wire-logo");
        if (!el) return;
        const scene = SCENES[this.sceneIdx] || SCENES[0];
        const idx = this.logoStyle === "auto" ? this.pickSceneLogoIndex(scene) : Number(this.logoStyle || 0);
        const prev = el.getAttribute("data-logo-style");
        el.setAttribute("data-logo-style", String(idx));
        const engine = this.initWireLogo3D();
        if (engine) engine.setStyle(idx, prev !== null && prev !== String(idx));
      },

      updateChannelVisibility() {
        // Keep all 16 scenes on the unified Homepage layout (LA Overpass 2-col & WarGames split saved for post/now layouts)
        const activeChannel = 0;
        document.querySelectorAll("[data-channel]").forEach((sec) => {
          const ch = Number(sec.dataset.channel);
          sec.classList.toggle("hidden", !(this.mode === "all" || ch === activeChannel));
        });
        this.applyLogoStyle();
      },

      formatPostDate(r) {
        if (r && r.dateDisplay) return r.dateDisplay;
        const raw = (r && r.date ? String(r.date) : "").split("//")[0].trim();
        if (!raw) return "";
        const m = raw.match(/^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})$/);
        if (m) {
          const mon = m[2].slice(0, 3);
          const capMon = mon.charAt(0).toUpperCase() + mon.slice(1).toLowerCase();
          return `${capMon} ${parseInt(m[1], 10)}, ${m[3]}`;
        }
        const d = new Date(raw);
        if (!isNaN(d.getTime())) {
          return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
        }
        return raw;
      },

      renderRantings() {
        const container = document.getElementById("rant-list");
        if (!container) return;
        const pageInfo = document.getElementById("rant-page-info");
        const all = (window.SETTEE_DATA && window.SETTEE_DATA.rantings) || [];
        const filtered = this.rantFilter === "all"
          ? all
          : all.filter(r => (r.media || []).includes(this.rantFilter));

        const totalPages = Math.max(1, Math.ceil(filtered.length / this.rantPerPage));
        this.rantPage = Math.min(this.rantPage, totalPages - 1);

        // Preserve Hugo server-rendered page 1 DOM on initial boot (eliminates mobile CLS = 0.253 -> 0.000!)
        if (this.rantFilter === "all" && this.rantPage === 0 && container.dataset.ssr === "1" && container.children.length > 0) {
          container.dataset.ssr = "0";
          this.attachTitleInteractions(container);
          if (pageInfo) pageInfo.textContent = `1 / ${totalPages}`;
          return;
        }
        container.dataset.ssr = "0";

        const slice = filtered.slice(this.rantPage * this.rantPerPage, (this.rantPage + 1) * this.rantPerPage);

        if (!slice.length) {
          container.innerHTML = `<div class="micro" style="color:var(--muted);">NO MATCHING POSTS</div>`;
          if (pageInfo) pageInfo.textContent = `1 / 1`;
          return;
        }

        container.innerHTML = `<ul class="post-list">${slice.map((r, idx) => {
          const title = String(r.title || "").trim();
          const safeTitle = title.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
          const dateLabel = this.formatPostDate(r);
          const isoAttr = r.isoDate ? ` datetime="${r.isoDate}"` : "";
          return `
            <li class="post-row">
              <a class="post-title-link" href="${r.url}" title="${safeTitle}" data-original="${safeTitle}" data-fx="${idx % 3}">
                <span class="post-title-text">${safeTitle}</span>
                ${dateLabel ? `<time class="post-date"${isoAttr}>${dateLabel}</time>` : ""}
              </a>
            </li>
          `;
        }).join("")}</ul>`;

        this.attachTitleInteractions(container);
        if (pageInfo) pageInfo.textContent = `${this.rantPage + 1} / ${totalPages}`;
      },

      /* Gliding magnetic hover pill + gentle eased textual re-order + soft audio tick */
      attachTitleInteractions(root) {
        const stage = document.getElementById("posts-stage");
        const pill = document.getElementById("glide-pill");
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const glyphs = "abcdefghijklmnopqrstuvwxyz0123456789/·";
        const easeInOut = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

        stage.onmouseleave = () => pill.classList.remove("visible");

        root.querySelectorAll(".post-title-link").forEach((el) => {
          const textEl = el.querySelector(".post-title-text");
          if (!textEl) return;
          const orig = el.dataset.original || textEl.textContent;
          const fxType = Number(el.dataset.fx || 0);
          let rafId = null;

          el.addEventListener("mouseenter", () => {
            // 1. Glide the magnetic pill smoothly behind this row
            const stageRect = stage.getBoundingClientRect();
            const rowRect = el.getBoundingClientRect();
            pill.style.transform = `translateY(${rowRect.top - stageRect.top + 4}px)`;
            pill.style.height = `${Math.max(32, rowRect.height - 8)}px`;
            pill.classList.add("visible");

            // 2. Soft tactile tick (if SFX enabled)
            tactileAudio.tick(520 + (fxType * 45), 0.018, 0.024);

            // 3. Gentle eased textual re-ordering wave
            if (reduced) return;
            if (rafId) cancelAnimationFrame(rafId);
            const start = performance.now();
            const duration = 440;
            if (fxType === 2) el.classList.add("glitch-chroma");

            const step = (now) => {
              const rawT = Math.min(1, (now - start) / duration);
              const t = easeInOut(rawT);
              const chars = orig.split("");
              const len = chars.length;
              const center = t * (len + 6) - 3;
              const radius = 3.0 * Math.sin(rawT * Math.PI);

              if (radius > 0.2) {
                for (let i = 0; i < len - 1; i++) {
                  const dist = Math.abs(i - center);
                  if (dist < radius && chars[i] !== " " && chars[i + 1] !== " ") {
                    if (fxType === 0 || fxType === 2) {
                      if ((i + Math.floor(rawT * 9)) % 2 === 0) {
                        const tmp = chars[i];
                        chars[i] = chars[i + 1];
                        chars[i + 1] = tmp;
                        i++;
                      }
                    } else if (dist < radius * 0.6) {
                      chars[i] = glyphs[(i * 7 + Math.floor(now / 50)) % glyphs.length];
                    }
                  }
                }
              }

              textEl.textContent = chars.join("");
              if (rawT < 1) {
                rafId = requestAnimationFrame(step);
              } else {
                textEl.textContent = orig;
                el.classList.remove("glitch-chroma");
                rafId = null;
              }
            };
            rafId = requestAnimationFrame(step);
          });

          el.addEventListener("mouseleave", () => {
            if (rafId) cancelAnimationFrame(rafId);
            textEl.textContent = orig;
            el.classList.remove("glitch-chroma");
          });
        });
      },

      formatTimeAgo(rawDate) {
        if (!rawDate) return "";
        if (String(rawDate).toUpperCase() === "JUST NOW") return "JUST NOW";
        // Parse Micro.blog format like "30 Nov 2026 // 10:17" or ISO timestamp
        let d;
        if (rawDate instanceof Date) {
          d = rawDate;
        } else {
          const cleaned = String(rawDate).replace("//", "").trim();
          d = new Date(cleaned);
        }
        if (isNaN(d.getTime())) return "";
        const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
        if (diffSec < 60) return "JUST NOW";
        const mins = Math.floor(diffSec / 60);
        if (mins < 60) return `${mins}M AGO`;
        const hrs = Math.floor(mins / 60);
        if (hrs < 24) return `${hrs}H AGO`;
        const days = Math.floor(hrs / 24);
        if (days < 14) return `${days}D AGO`;
        const wks = Math.floor(days / 7);
        if (wks < 8) return `${wks}W AGO`;
        const mos = Math.floor(days / 30);
        return `${mos}MO AGO`;
      },

      isBlipWithinLastHour(rawDate) {
        if (!rawDate) return false;
        if (String(rawDate).toUpperCase() === "JUST NOW") return true;
        let d;
        if (rawDate instanceof Date) {
          d = rawDate;
        } else {
          const cleaned = String(rawDate).replace("//", "").trim();
          d = new Date(cleaned);
        }
        if (isNaN(d.getTime())) return false;
        const diffMs = Date.now() - d.getTime();
        return diffMs >= 0 && diffMs < 3600000;
      },

      decodeBlipText(raw) {
        let s = String(raw || "");
        if (!s.includes("&")) return s;
        if (!this._entityEl) this._entityEl = document.createElement("textarea");
        for (let i = 0; i < 2 && s.includes("&"); i++) {
          this._entityEl.innerHTML = s;
          const next = this._entityEl.value;
          if (next === s) break;
          s = next;
        }
        return s;
      },

      // Split blip text into [{ text }, { text, href }]. Worker `links` ({ text, href, start }) are placed at
      // `start` when it verifies against this (re-decoded) text, else by a sequential whole-word search;
      // links never overlap (earlier wins). Bare http(s) URLs in the remaining text are linked too.
      blipTextSegments(raw, links) {
        const isHttp = (h) => {
          try { const p = new URL(h).protocol; return p === "https:" || p === "http:"; } catch (_) { return false; }
        };
        const isWord = (ch) => !!ch && /[\p{L}\p{N}]/u.test(ch);
        const ranges = [];
        if (Array.isArray(links)) {
          let from = 0;
          for (const l of links) {
            const label = l && typeof l.text === "string" ? this.decodeBlipText(l.text) : "";
            if (!label || typeof l.href !== "string" || !isHttp(l.href)) continue;
            let at = -1;
            if (Number.isInteger(l.start) && l.start >= 0 && raw.substr(l.start, label.length) === label) {
              at = l.start;
            } else {
              for (let k = raw.indexOf(label, from); k >= 0; k = raw.indexOf(label, k + 1)) {
                if (!isWord(raw[k - 1]) && !isWord(raw[k + label.length])) { at = k; break; }
              }
            }
            const end = at + label.length;
            if (at < 0 || ranges.some((r) => at < r.end && end > r.start)) continue;
            ranges.push({ start: at, end, href: l.href });
            from = Math.max(from, end);
          }
        }
        ranges.sort((a, b) => a.start - b.start);
        const all = [];
        const addBareUrls = (s, e) => {
          const re = /https?:\/\/[^\s<>"']+/gi;
          const gap = raw.slice(s, e);
          let m;
          while ((m = re.exec(gap))) {
            const url = m[0].replace(/[.,;:!?)\]}]+$/, "");
            if (url.endsWith("…") || !isHttp(url)) continue;
            all.push({ start: s + m.index, end: s + m.index + url.length, href: url });
          }
        };
        let cur = 0;
        for (const r of ranges) {
          addBareUrls(cur, r.start);
          all.push(r);
          cur = r.end;
        }
        addBareUrls(cur, raw.length);
        const out = [];
        let pos = 0;
        for (const r of all) {
          if (r.start > pos) out.push({ text: raw.slice(pos, r.start) });
          out.push({ text: raw.slice(r.start, r.end), href: r.href });
          pos = r.end;
        }
        if (pos < raw.length) out.push({ text: raw.slice(pos) });
        return out;
      },

      // Micro.blog cuts long link labels ("humbleha.us/apps/humb…"). When the label minus its ellipsis is a
      // prefix of the href, return the full href without its scheme (real case kept); else null (label stays).
      blipLinkLabel(label, href) {
        const m = /^(.*?)(…|\.\.\.)$/su.exec(String(label || ""));
        if (!m) return null;
        const noScheme = (s) => s.replace(/^https?:\/\//i, "");
        const cut = noScheme(m[1]).toLowerCase();
        const full = noScheme(String(href || ""));
        return cut && full.toLowerCase().startsWith(cut) ? full : null;
      },

      // Fill el with lowercased blip text; link labels become real <a> (createElement/textContent only, SECURITY-AUDIT.md #3).
      // Skips the rebuild when el still holds the nodes it built for the same blip, so a focused link keeps focus.
      fillBlipText(el, b, fallback) {
        if (!el) return;
        const key = JSON.stringify([b && b.id, b && b.text, b && b.links, fallback]);
        const kids = el.childNodes;
        if (el._blipKey === key && el._blipNodes && kids.length === el._blipNodes.length &&
            el._blipNodes.every((n, i) => kids[i] === n)) return;
        const raw = this.decodeBlipText((b && b.text) || fallback).replace(/\r\n?/g, "\n").replace(/\n{2,}/g, "\n").trim();
        const emojiRe = /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)/gu;
        const appendNormalizedText = (parent, text) => {
          const parts = text.split(emojiRe);
          for (let i = 0; i < parts.length; i++) {
            const chunk = parts[i];
            if (!chunk) continue;
            if (i % 2 === 1) {
              const span = document.createElement("span");
              span.className = "blip-emoji";
              span.textContent = chunk;
              parent.appendChild(span);
            } else {
              parent.appendChild(document.createTextNode(chunk));
            }
          }
        };
        el.textContent = "";
        for (const seg of this.blipTextSegments(raw, b && b.links)) {
          if (!seg.href) {
            appendNormalizedText(el, seg.text.toLowerCase());
            continue;
          }
          const a = document.createElement("a");
          a.className = "blip-text-link";
          a.href = seg.href;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          const fullAddr = this.blipLinkLabel(seg.text, seg.href);
          if (fullAddr) a.classList.add("is-address");
          appendNormalizedText(a, fullAddr || seg.text.toLowerCase());
          a.addEventListener("click", (e) => e.stopPropagation());
          el.appendChild(a);
        }
        el._blipKey = key;
        el._blipNodes = Array.from(el.childNodes);
      },

      // ":: RECENT BLIPS" label: click / Enter / Space jumps back to the newest blip (same tick as prev/next).
      bindBlipHomeLabel(el) {
        if (!el) return;
        const home = () => { this.blipIdx = 0; try { this.renderBlip(); } catch (_) {} tactileAudio.tick(500, 0.018, 0.025); };
        el.onclick = home;
        el.onkeydown = (e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); home(); }
        };
      },

      escAttr(str) {
        return String(str == null ? "" : str)
          .replace(/&/g, "&amp;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;");
      },

      safeNavUrl(url) {
        if (!url || typeof url !== "string") return "";
        const s = url.trim();
        return /^(\/(?!\/)|https?:\/\/)/i.test(s) ? s : "";
      },

      proxyBlipThumb(url) {
        if (!url || typeof url !== "string") return "";
        const raw = url.trim();
        if (!raw) return "";
        if (/^https?:\/\/micro\.blog\/photos\//i.test(raw)) return raw;
        let abs = raw;
        if (/^sett\.ee\/uploads\//i.test(abs)) abs = `https://${abs}`;
        else if (abs.startsWith("/uploads/")) abs = `https://sett.ee${abs}`;
        else if (/^\/(?!\/)/.test(abs)) return abs;
        let parsed;
        try { parsed = new URL(abs); } catch (_) { return ""; }
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
        const host = parsed.hostname.toLowerCase();
        const isMicroBlogUpload =
          host === "uploads.micro.blog" ||
          host.endsWith(".uploads.micro.blog") ||
          (host === "sett.ee" && parsed.pathname.startsWith("/uploads/"));
        if (!isMicroBlogUpload) return parsed.href;
        if (/\.(svg|mp4|webm|mov|m4v|m3u8|mp3|m4a|wav|ogg|aac|opus)(\?|$)/i.test(parsed.pathname)) return parsed.href;
        return `https://micro.blog/photos/600x/${encodeURIComponent(parsed.href)}`;
      },

      normBlipUrl(u) {
        return String(u || "").replace(/^https?:\/\/[^/]+/i, "").replace(/\/+$/, "").trim().toLowerCase();
      },

      probeBlipMediaDimensions(blips) {
        if (!Array.isArray(blips) || !blips.length) return;
        if (!this._dimCache) this._dimCache = new Map();
        const probeOne = (b) => {
          if (!b || (b._natW > 0 && b._natH > 0)) return;
          const m = b.media || (b.image ? { type: "IMG", thumb: b.image, src: b.image } : null);
          if (!m) return;
          const rawUrl = m.thumb || (/\.(mp4|webm|mov|m4v|m3u8|mp3|m4a|wav|ogg|aac|opus)(\?|$)/i.test(m.src || "") ? "" : m.src) || "";
          if (!rawUrl || this.parseYouTubeId(rawUrl) || this.parseSpotifyEmbed(rawUrl)) return;
          const url = this.proxyBlipThumb(rawUrl) || rawUrl;
          const cached = this._dimCache.get(url);
          if (cached) {
            b._natW = cached.w;
            b._natH = cached.h;
            b._isTall = cached.isTall;
            return;
          }
          if (this._dimCache.has(url)) return; // already in-flight (null sentinel)
          this._dimCache.set(url, null);
          const img = new Image();
          img.decoding = "async";
          img.onload = () => {
            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
              const entry = { w: img.naturalWidth, h: img.naturalHeight, isTall: img.naturalHeight > img.naturalWidth * 1.05 };
              this._dimCache.set(url, entry);
              b._natW = entry.w;
              b._natH = entry.h;
              b._isTall = entry.isTall;
            }
          };
          img.src = url;
        };
        // Probe first 8 blips immediately (most likely to be opened), then the rest when idle
        blips.slice(0, 8).forEach(probeOne);
        if (blips.length > 8) {
          const defer = window.requestIdleCallback || ((fn) => setTimeout(fn, 250));
          defer(() => blips.slice(8).forEach(probeOne), { timeout: 2000 });
        }
      },

      getCachedMediaDims(b, fallbackUrl) {
        if (b && b._natW > 0 && b._natH > 0) {
          return { w: b._natW, h: b._natH, isTall: b._natH > b._natW * 1.05 };
        }
        if (!this._dimCache) return null;
        const candidates = [];
        if (fallbackUrl) {
          candidates.push(fallbackUrl);
          const proxied = this.proxyBlipThumb(fallbackUrl);
          if (proxied && proxied !== fallbackUrl) candidates.push(proxied);
        }
        if (b && b.media && b.media.thumb) {
          candidates.push(b.media.thumb);
          const proxied = this.proxyBlipThumb(b.media.thumb);
          if (proxied && proxied !== b.media.thumb) candidates.push(proxied);
        }
        for (const u of candidates) {
          const hit = this._dimCache.get(u);
          if (hit && hit.w > 0 && hit.h > 0) {
            if (b) { b._natW = hit.w; b._natH = hit.h; b._isTall = hit.isTall; }
            return hit;
          }
        }
        return null;
      },

      renderBlip() {
        const blips = (window.SETTEE_DATA && window.SETTEE_DATA.blips) || [];
        if (!blips.length) return;
        this.blipIdx = (this.blipIdx + blips.length) % blips.length;
        const b = blips[this.blipIdx];

        // A letter animation still running would end by writing its own blip's text under this one's picture
        if (this._vbRaf) { cancelAnimationFrame(this._vbRaf); this._vbRaf = null; document.querySelectorAll(".vestaboard-flapping").forEach((el) => el.classList.remove("vestaboard-flapping")); }

        const text = this.decodeBlipText(b.text || "(visual blip)").replace(/\r\n?/g, "\n").replace(/\n{2,}/g, "\n").trim().toLowerCase();
        const counterText = `${this.blipIdx + 1}/${blips.length}`;
        const cleanDate = (b.date || "2026").split("//")[0].trim().toUpperCase();
        const ago = this.formatTimeAgo(b.timestamp || b.date);
        const dateLine = ago && ago !== cleanDate ? `${cleanDate} · ${ago}` : cleanDate;
        const isRecentHour = this.isBlipWithinLastHour(b.timestamp || b.date);

        // Full-width media ABOVE text (supports image, video, audio, youtube, spotify -> opens slick lightbox modal!)
        const m = b.media || (b.image ? { type: "IMG", thumb: b.image, src: b.image, url: b.url } : null);
        let mediaHtml = "";
        let thumbUrl = "";
        if (m && (m.thumb || m.src)) {
          const kind = (m.type || "IMG").toUpperCase();
          const isPlayable = ["YT", "YOUTUBE", "VID", "VIDEO", "AUD", "AUDIO", "SPOTIFY"].includes(kind);
          const expandText = isPlayable ? "▶ PLAY" : "⤢ VIEW";
          const rawThumbUrl = m.thumb || (!isPlayable ? m.src : "");
          thumbUrl = rawThumbUrl ? this.proxyBlipThumb(rawThumbUrl) : "";
          const isVideoThumb = isPlayable && /\.(mp4|webm|mov|m4v|m3u8)(\?|$)/i.test(m.src || m.url || "");
          const visualInner = thumbUrl
            ? `<img src="${this.escAttr(thumbUrl)}" alt="" loading="lazy" />`
            : `<div class="blip-media-placeholder micro" style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;min-height:84px;background:linear-gradient(135deg,rgba(20,28,42,0.95),rgba(11,14,20,0.98));color:var(--accent-2);letter-spacing:0.14em;">▶ ${kind}</div>`;
          mediaHtml = `
            <button type="button" class="blip-media-slot" data-open-blip-modal="true" title="Open ${kind} preview">
              ${visualInner}
              <span class="blip-media-badge micro">${kind}</span>
              <span class="blip-media-expand micro">${expandText}</span>
            </button>
          `;
        }

        // Desktop Recent Blips (left column top, only present on home page & post sidebar)
        const signEl = document.getElementById("scene-blip-sign");
        const sCounter = document.getElementById("scene-blip-counter");
        const sText = document.getElementById("scene-blip-text");
        const sDate = document.getElementById("scene-blip-date");
        const desktopMediaEl = document.getElementById("scene-blip-media");
        const sameRenderedBlip = !!(
          signEl &&
          b.url &&
          signEl.dataset.blipUrl &&
          this.normBlipUrl(signEl.dataset.blipUrl) === this.normBlipUrl(b.url) &&
          sText &&
          sText.textContent.replace(/\s+/g, " ").trim().toLowerCase() === text.replace(/\s+/g, " ").trim()
        );
        if (signEl) signEl.dataset.blipUrl = b.url || "";
        if (sCounter && sCounter.textContent !== counterText) sCounter.textContent = counterText;
        if (sText) {
          const hasInteractiveText = (Array.isArray(b.links) && b.links.length > 0) || /https?:\/\//i.test(text) || /\p{Extended_Pictographic}/u.test(text);
          if (!sameRenderedBlip || hasInteractiveText) {
            this.fillBlipText(sText, b, "(visual blip)");
          }
        }
        if (sDate) {
          if (sDate.textContent !== dateLine) sDate.textContent = dateLine;
          sDate.classList.toggle("is-recent-hour", isRecentHour);
        }
        const curDesktopImg = desktopMediaEl ? desktopMediaEl.querySelector("img") : null;
        const sameDesktopMedia = desktopMediaEl && (
          sameRenderedBlip && ((Boolean(mediaHtml) === Boolean(desktopMediaEl.children.length))) ||
          (!mediaHtml && !desktopMediaEl.children.length && desktopMediaEl.textContent === "") ||
          (mediaHtml && thumbUrl && curDesktopImg && curDesktopImg.getAttribute("src") === thumbUrl && desktopMediaEl.querySelector("[data-open-blip-modal]"))
        );
        if (desktopMediaEl && !sameDesktopMedia) desktopMediaEl.innerHTML = mediaHtml;

        // "Back to the newest" box: only there once you have moved on; hand its focus over before it goes
        ["scene", "mobile"].forEach((p) => {
          const first = document.getElementById(p + "-blip-first");
          if (!first) return;
          if (this.blipIdx === 0 && document.activeElement === first) document.getElementById(p + "-blip-prev")?.focus();
          first.hidden = this.blipIdx === 0;
        });

        // Phone Recent Blips bar + panel (always outside <main>)
        const mAgo = document.getElementById("mobile-hb-ago");
        const mPrev = document.getElementById("mobile-hb-preview");
        const mCounter = document.getElementById("mobile-blip-counter");
        const mText = document.getElementById("mobile-blip-text");
        const mDate = document.getElementById("mobile-blip-date");
        const mobileMediaEl = document.getElementById("mobile-blip-media");
        if (mAgo) mAgo.textContent = ago || "BLIP";
        if (mPrev) mPrev.textContent = text;
        if (mCounter) mCounter.textContent = counterText;
        if (mText) {
          this.fillBlipText(mText, b, "(visual blip)");
          if (this._panelBlip !== b) mText.scrollTop = 0;
          this._panelBlip = b;
          this.markPanelText();
        }
        if (mDate) {
          mDate.textContent = dateLine;
          mDate.classList.toggle("is-recent-hour", isRecentHour);
        }
        if (mobileMediaEl) mobileMediaEl.innerHTML = mediaHtml;

        // Bind modal click + dark video poster auto-fix on rendered media slots
        const videoSrcUrl = m && (m.src || m.url || "");
        const isVideoCard = !!(videoSrcUrl && /\.(mp4|webm|mov|m4v|m3u8)(\?|$)/i.test(videoSrcUrl));
        [desktopMediaEl, mobileMediaEl].filter(Boolean).forEach((wrap) => {
          const btn = wrap.querySelector("[data-open-blip-modal]");
          if (btn) btn.onclick = () => { this._modalFromPanel = wrap === mobileMediaEl; this.openMediaModal(b); };
          if (isVideoCard && btn) {
            const imgEl = btn.querySelector("img");
            if (imgEl) this.maybeFixDarkVideoPoster(imgEl, videoSrcUrl, btn, { fallbackOnTaint: true });
            else this.mountVideoPosterFallback(videoSrcUrl, btn);
          }
        });
        this.bindBlipHoverPlay(desktopMediaEl, isVideoCard ? videoSrcUrl : "");

        // Exact per-post crosspost URLs
        const cp = b.crossposts || {};
        const links = [];
        if (cp.x)    links.push(`<a href="${cp.x}" target="_blank" rel="noopener" title="View exact post on X">X</a>`);
        if (cp.bsky) links.push(`<a href="${cp.bsky}" target="_blank" rel="noopener" title="View exact post on Bluesky">BSKY</a>`);
        if (cp.hive) links.push(`<a href="${cp.hive}" target="_blank" rel="noopener" title="View exact post on Hive">HIVE</a>`);
        if (b.url)   links.push(`<a href="${b.url}" target="_blank" rel="noopener" title="Permalink on sett.ee">SETT.EE</a>`);
        const linksHtml = links.join("");

        const sCp = document.getElementById("scene-blip-crossposts");
        const mCp = document.getElementById("mobile-blip-crossposts");
        if (sCp && sCp._lastLinksHtml !== linksHtml) {
          sCp.innerHTML = linksHtml;
          sCp._lastLinksHtml = linksHtml;
        }
        if (mCp && mCp._lastLinksHtml !== linksHtml) {
          mCp.innerHTML = linksHtml;
          mCp._lastLinksHtml = linksHtml;
        }

        const preview = document.getElementById("chill-blip-preview");
        if (preview) preview.textContent = text;
      },

      initDitherThumbFallbacks() {
        const checkImg = (img) => {
          const slot = img.closest(".blip-media-slot");
          if (!slot) return;
          const kind = (slot.dataset.mediaType || slot.querySelector(".blip-media-badge")?.textContent || "MEDIA").trim().toUpperCase();
          slot.setAttribute("data-media-label", kind);
          const isDeadYt = /ytimg\.com|youtube\.com/i.test(img.src || "") && img.naturalWidth > 0 && img.naturalWidth <= 120 && img.naturalHeight <= 90;
          if ((img.complete && img.naturalWidth === 0) || isDeadYt) {
            slot.classList.add("is-dither-fallback");
          }
        };
        const bindAll = () => {
          document.querySelectorAll(".blip-media-slot img").forEach((img) => {
            if (img.dataset.ditherGuard === "1") return;
            img.dataset.ditherGuard = "1";
            img.addEventListener("error", () => {
              const slot = img.closest(".blip-media-slot");
              if (slot) {
                const kind = (slot.dataset.mediaType || slot.querySelector(".blip-media-badge")?.textContent || "MEDIA").trim().toUpperCase();
                slot.setAttribute("data-media-label", kind);
                slot.classList.add("is-dither-fallback");
              }
            });
            img.addEventListener("load", () => checkImg(img));
            if (img.complete) checkImg(img);
          });
        };
        bindAll();
        // Re-check when More Signals switcher re-renders cards
        const relSw = document.getElementById("related-switcher");
        if (relSw && !relSw.dataset.ditherBound) {
          relSw.dataset.ditherBound = "1";
          relSw.addEventListener("click", () => setTimeout(bindAll, 30));
        }
      },

      initInlineHlsVideos() {
        const vids = Array.from(document.querySelectorAll("video")).filter((v) => {
          if (v.dataset.hlsBound === "1") return false;
          const s = v.getAttribute("src") || v.querySelector("source")?.getAttribute("src") || "";
          return /\.m3u8(\?|$)/i.test(s);
        });
        if (!vids.length) return;
        const needPolyfill = vids.filter((v) => !v.canPlayType("application/vnd.apple.mpegurl"));
        if (!needPolyfill.length) {
          vids.forEach((v) => { v.dataset.hlsBound = "1"; });
          return;
        }
        const loadHls = () => {
          if (window.Hls) return Promise.resolve(window.Hls);
          if (!window._setteeHlsPromise) {
            window._setteeHlsPromise = new Promise((res, rej) => {
              const s = document.createElement("script");
              s.src = "https://cdn.jsdelivr.net/npm/hls.js@1";
              s.onload = () => res(window.Hls);
              s.onerror = rej;
              document.head.appendChild(s);
            });
          }
          return window._setteeHlsPromise;
        };
        loadHls().then((Hls) => {
          if (!Hls || !Hls.isSupported()) return;
          needPolyfill.forEach((v) => {
            if (v.dataset.hlsBound === "1") return;
            const srcEl = v.querySelector("source");
            const url = v.getAttribute("src") || srcEl?.getAttribute("src") || "";
            if (!url) return;
            v.dataset.hlsBound = "1";
            v.removeAttribute("src");
            if (srcEl) srcEl.remove();
            const hls = new Hls({ autoStartLoad: false });
            hls.loadSource(url);
            hls.attachMedia(v);
            let started = false;
            const start = () => { if (!started) { started = true; hls.startLoad(); } };
            v.addEventListener("play", start, { once: true });
            v.addEventListener("pointerdown", start, { once: true });
          });
        }).catch(() => {});
      },

      initMediaModal() {
        const modal = document.getElementById("media-modal");
        const backdrop = document.getElementById("media-modal-backdrop");
        const closeBtn = document.getElementById("media-modal-close");
        const prevBtn = document.getElementById("media-modal-prev");
        const nextBtn = document.getElementById("media-modal-next");
        if (!modal) return;
        if (backdrop) backdrop.onclick = () => this.closeMediaModal();
        if (closeBtn) closeBtn.onclick = () => this.closeMediaModal();
        if (prevBtn) prevBtn.onclick = () => this.stepModalBlip(-1);
        if (nextBtn) nextBtn.onclick = () => this.stepModalBlip(1);
        window.addEventListener("keydown", (e) => {
          if (e.key === "Escape" && this.modalOpen) this.closeMediaModal();
        });
        document.addEventListener("click", (e) => {
          const btn = e.target.closest("[data-open-archive-modal]");
          if (!btn) return;
          e.preventDefault();
          const type = btn.dataset.mediaType || "IMG";
          const src = btn.dataset.mediaSrc || "";
          const thumb = btn.dataset.mediaThumb || "";
          const url = btn.dataset.mediaUrl || "#";
          this.openMediaModal({
            date: btn.dataset.mediaDate || "",
            text: btn.dataset.mediaCaption || "",
            url,
            image: thumb || null,
            media: { type, thumb: thumb || null, src, url },
            crossposts: {},
          });
        });
      },

      stepModalBlip(dir) {
        const blips = (window.SETTEE_DATA && window.SETTEE_DATA.blips) || [];
        if (!blips.length) return;
        this.blipIdx = (this.blipIdx + dir + blips.length) % blips.length;
        try { try { this.renderBlip(); } catch (_) {} } catch (_) {}
        const nextB = blips[this.blipIdx];
        if (nextB) this.openMediaModal(nextB);
      },

      parseYouTubeId(url) {
        if (!url) return null;
        const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/);
        return m ? m[1] : null;
      },

      parseSpotifyEmbed(url) {
        if (!url) return null;
        const m = url.match(/open\.spotify\.com\/(track|album|playlist|episode|show)\/([A-Za-z0-9]+)/);
        return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator&theme=0` : null;
      },

      isVideoBlip(b) {
        if (!b) return false;
        const m = b.media || null;
        if (!m) return false;
        const url = m.src || m.url || "";
        const rawType = (m.type || "").toUpperCase();
        if (this.parseYouTubeId(url)) return true;
        return /\.(mp4|webm|mov|m4v|m3u8)(\?|$)/i.test(url) || rawType === "VID" || rawType === "VIDEO" || rawType === "YT" || rawType === "YOUTUBE";
      },

      pickSignageStyle() {
        const styles = [
          "sign-transit",
          "sign-diner",
          "sign-amber-led",
          "sign-crt",
          "sign-gallery",
          "sign-cinema"
        ];
        let idx = Math.floor(Math.random() * styles.length);
        if (styles.length > 1 && idx === this._lastSignageIdx) idx = (idx + 1) % styles.length;
        this._lastSignageIdx = idx;
        return { cls: styles[idx] };
      },

      // Desktop: resting the mouse on the Recent Blips picture plays its video there, silent and looped; moving off
      // stops it and drops the download. A click still opens the modal. Not for touch or reduced motion.
      bindBlipHoverPlay(wrap, src) {
        if (!wrap || (wrap.dataset.hoverSrc === src && wrap.onpointerenter)) return;
        this.stopBlipHoverPlay();
        wrap.dataset.hoverSrc = src;
        wrap.onpointerenter = (e) => { if (e.pointerType === "mouse") this.startBlipHoverPlay(wrap); };
        wrap.onpointerleave = () => this.stopBlipHoverPlay();
        // Press and drag sideways on the playing video to scrub; let go and it plays on from there.
        // A plain click (no drag) still opens the modal.
        wrap.onpointerdown = (e) => {
          const run = this._blipHover;
          if (e.pointerType !== "mouse" || e.button !== 0 || !run || !run.vid) return;
          run.drag = { x: e.clientX, on: false, id: e.pointerId };
        };
        wrap.onpointermove = (e) => {
          const run = this._blipHover;
          const d = run && run.drag;
          if (!d || d.id !== e.pointerId) return;
          if (!d.on) {
            if (Math.abs(e.clientX - d.x) < 6) return;
            d.on = true;
            try { wrap.setPointerCapture(e.pointerId); } catch (_) {}
            wrap.classList.add("is-scrubbing");
            run.vid.pause();
          }
          this.scrubBlipHover(run, wrap, e.clientX);
        };
        wrap.onpointerup = wrap.onpointercancel = (e) => {
          const run = this._blipHover;
          const d = run && run.drag;
          if (!d || d.id !== e.pointerId) return;
          run.drag = null;
          if (!d.on) return;
          wrap.classList.remove("is-scrubbing");
          // the click that follows this release is the end of the drag, not a request to open the modal
          const eat = (c) => { c.preventDefault(); c.stopPropagation(); };
          wrap.addEventListener("click", eat, { capture: true, once: true });
          setTimeout(() => wrap.removeEventListener("click", eat, true), 0); // no click came (released elsewhere): drop the blocker
          const p = run.vid.play(); if (p) p.catch(() => {});
          if (e.type === "pointerup" && !wrap.matches(":hover")) this.stopBlipHoverPlay();
        };
        wrap.ondragstart = (e) => { if (this._blipHover) e.preventDefault(); };
        if (src && window.matchMedia("(hover: hover) and (pointer: fine)").matches && wrap.matches(":hover")) this.startBlipHoverPlay(wrap); // arrow keys changed the blip under the mouse
      },
      startBlipHoverPlay(wrap) {
        this.stopBlipHoverPlay();
        const src = wrap.dataset.hoverSrc;
        const slot = wrap.querySelector(".blip-media-slot");
        if (!src || !slot || this.modalOpen || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const run = { vid: null, hls: null };
        this._blipHover = run;
        run.timer = setTimeout(() => {
          const v = run.vid = document.createElement("video");
          v.className = "blip-hover-video";
          v.muted = v.loop = v.playsInline = true;
          v.tabIndex = -1;
          v.setAttribute("aria-hidden", "true");
          v.addEventListener("playing", () => v.classList.add("is-on"), { once: true });
          const thumb = slot.querySelector("img");
          if (thumb) thumb.after(v); else slot.prepend(v);
          const bar = document.createElement("span");
          bar.className = "blip-hover-bar";
          bar.setAttribute("aria-hidden", "true");
          run.bar = bar.appendChild(document.createElement("span"));
          v.after(bar);
          v.addEventListener("timeupdate", () => {
            if (run.drag && run.drag.on) return;
            if (isFinite(v.duration) && v.duration > 0) run.bar.style.transform = `scaleX(${v.currentTime / v.duration})`;
          });
          const play = () => { const p = v.play(); if (p) p.catch(() => {}); };
          if (!/\.m3u8(\?|$)/i.test(src) || v.canPlayType("application/vnd.apple.mpegurl")) { v.src = src; play(); return; }
          this.ensureHls().then((Hls) => {
            if (this._blipHover !== run || !Hls || !Hls.isSupported()) return;
            run.hls = new Hls({ capLevelToPlayerSize: true, maxBufferLength: 8, maxMaxBufferLength: 12 });
            run.hls.loadSource(src);
            run.hls.attachMedia(v);
            run.hls.on(Hls.Events.MANIFEST_PARSED, play);
          }).catch(() => {});
        }, 180);
      },
      scrubBlipHover(run, wrap, x) {
        const v = run.vid;
        if (!v || !isFinite(v.duration) || v.duration <= 0) return;
        const r = wrap.getBoundingClientRect();
        const f = Math.min(1, Math.max(0, (x - r.left) / r.width));
        v.currentTime = f * v.duration;
        if (run.bar) run.bar.style.transform = `scaleX(${f})`;
      },
      stopBlipHoverPlay() {
        const run = this._blipHover;
        this._blipHover = null;
        if (!run) return;
        clearTimeout(run.timer);
        if (run.hls) run.hls.destroy();
        if (run.vid) { run.vid.pause(); run.vid.removeAttribute("src"); run.vid.load(); run.vid.remove(); }
        if (run.bar) run.bar.parentNode.remove();
        document.querySelectorAll(".is-scrubbing").forEach((el) => el.classList.remove("is-scrubbing"));
      },

      ensureHls() {
        if (window.Hls) return Promise.resolve(window.Hls);
        if (!window._setteeHlsPromise) {
          window._setteeHlsPromise = new Promise((res, rej) => {
            const s = document.createElement("script");
            s.src = "https://cdn.jsdelivr.net/npm/hls.js@1";
            s.onload = () => res(window.Hls);
            s.onerror = rej;
            document.head.appendChild(s);
          });
        }
        return window._setteeHlsPromise;
      },

      isCanvasDarkOrBlank(sourceEl) {
        const w = 32, h = 18;
        if (!this._lumaCanvas) {
          this._lumaCanvas = document.createElement("canvas");
          this._lumaCanvas.width = w;
          this._lumaCanvas.height = h;
        }
        const ctx = this._lumaCanvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return false;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(sourceEl, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data; // throws SecurityError if CORS-tainted
        const n = w * h;
        let sum = 0, sumSq = 0;
        for (let i = 0; i < data.length; i += 4) {
          const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          sum += lum;
          sumSq += lum * lum;
        }
        const mean = sum / n;
        const std = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
        return mean < 18 && std < 14;
      },

      mountVideoPosterFallback(videoUrl, containerEl) {
        if (!containerEl || !document.contains(containerEl)) return;
        if (containerEl.querySelector(".blip-video-poster-fallback")) return;
        const v = document.createElement("video");
        v.className = "blip-video-poster-fallback";
        v.muted = true;
        v.playsInline = true;
        v.preload = "auto";
        v.setAttribute("aria-hidden", "true");
        v.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;z-index:1;opacity:0;transition:opacity 180ms ease;";
        const isHls = /\.m3u8(\?|$)/i.test(videoUrl);
        let hlsInst = null;
        let revealed = false;
        const reveal = () => {
          if (revealed) return;
          revealed = true;
          v.style.opacity = "1";
          try { v.pause(); } catch (_) {}
          if (hlsInst) { try { hlsInst.stopLoad(); } catch (_) {} }
        };
        const seekToBright = () => {
          const target = Number.isFinite(v.duration) && v.duration > 0 ? Math.min(2.0, Math.max(0.8, v.duration * 0.2)) : 2.0;
          try { v.currentTime = target; } catch (_) { reveal(); }
        };
        v.addEventListener("loadedmetadata", seekToBright, { once: true });
        v.addEventListener("seeked", reveal, { once: true });
        // Ensure badges stay above the video preview layer
        containerEl.querySelectorAll(".blip-media-badge, .blip-media-expand, .video-rail-play, .video-rail-now").forEach((el) => {
          if (!el.style.zIndex) el.style.zIndex = "2";
        });
        const refImg = containerEl.querySelector("img");
        if (refImg && refImg.parentNode === containerEl) {
          containerEl.insertBefore(v, refImg.nextSibling);
        } else {
          containerEl.insertBefore(v, containerEl.firstChild);
        }
        if (isHls) {
          if (v.canPlayType("application/vnd.apple.mpegurl")) {
            v.src = videoUrl;
          } else {
            this.ensureHls().then((Hls) => {
              if (!Hls || !Hls.isSupported() || !document.contains(v)) return;
              hlsInst = new Hls({ maxBufferLength: 6, maxMaxBufferLength: 10, capLevelToPlayerSize: true });
              hlsInst.loadSource(videoUrl);
              hlsInst.attachMedia(v);
            }).catch(() => {});
          }
        } else {
          v.src = videoUrl;
        }
      },

      maybeFixDarkVideoPoster(imgEl, videoUrl, containerEl, opts = {}) {
        if (!imgEl || !videoUrl || !/\.(mp4|webm|mov|m4v|m3u8)(\?|$)/i.test(videoUrl)) return;
        const fallbackOnTaint = !!opts.fallbackOnTaint;
        if (imgEl.dataset.vposterChecked === videoUrl) return;
        imgEl.dataset.vposterChecked = videoUrl;
        const cacheKey = `settee_vposter_${videoUrl}`;
        try {
          const cached = sessionStorage.getItem(cacheKey);
          if (cached && cached.startsWith("data:image/")) {
            imgEl.src = cached;
            return;
          }
        } catch (_) {}

        const runCheck = () => {
          if (!document.contains(imgEl) || !imgEl.naturalWidth) return;
          let isDark = false;
          try {
            isDark = this.isCanvasDarkOrBlank(imgEl);
          } catch (_) {
            // Micro.blog poster CDNs send no CORS headers, so pixels can't be read.
            // NEVER force crossorigin on the visible <img> (that blocks the image entirely).
            // On the main Recent Blips card, overlay a CORS-free paused <video> frame (Option C);
            // it stays invisible until seeked, so the real poster remains as a safe base.
            if (fallbackOnTaint) this.mountVideoPosterFallback(videoUrl, containerEl);
            return;
          }
          if (!isDark) return;
          this._extractBrightVideoFrame(imgEl, videoUrl, containerEl, cacheKey);
        };

        if (imgEl.complete && imgEl.naturalWidth > 0) runCheck();
        else {
          imgEl.addEventListener("load", runCheck, { once: true });
          if (fallbackOnTaint) {
            imgEl.addEventListener("error", () => this.mountVideoPosterFallback(videoUrl, containerEl), { once: true });
          }
        }
      },

      _extractBrightVideoFrame(imgEl, videoUrl, containerEl, cacheKey) {
        if (!this._vposterInFlight) this._vposterInFlight = new Map();
        const existing = this._vposterInFlight.get(videoUrl);
        if (existing) {
          existing.then((res) => {
            if (res && res.dataUrl && document.contains(imgEl)) imgEl.src = res.dataUrl;
            else if (res && res.fallback) this.mountVideoPosterFallback(videoUrl, containerEl);
          });
          return;
        }

        const job = new Promise((resolve) => {
          const v = document.createElement("video");
          v.muted = true;
          v.playsInline = true;
          v.crossOrigin = "anonymous";
          v.preload = "auto";
          const isHls = /\.m3u8(\?|$)/i.test(videoUrl);
          let hlsInst = null;
          let settled = false;
          let seekAttempt = 0;

          const cleanup = () => {
            if (hlsInst) { try { hlsInst.destroy(); } catch (_) {} hlsInst = null; }
            try { v.pause(); v.removeAttribute("src"); v.load(); } catch (_) {}
          };
          const finish = (result) => {
            if (settled) return;
            settled = true;
            clearTimeout(timeoutId);
            cleanup();
            resolve(result);
          };
          const timeoutId = setTimeout(() => finish(null), 9000);

          const capture = () => {
            if (settled) return;
            const vw = v.videoWidth || 640;
            const vh = v.videoHeight || 360;
            try {
              const stillDark = this.isCanvasDarkOrBlank(v);
              if (stillDark && seekAttempt === 0) {
                seekAttempt = 1;
                const t2 = Number.isFinite(v.duration) && v.duration > 0 ? Math.min(5.0, Math.max(2.5, v.duration * 0.45)) : 3.5;
                v.currentTime = t2;
                return;
              }
              const outW = Math.min(640, vw);
              const outH = Math.max(1, Math.round(outW * (vh / vw)));
              const c = document.createElement("canvas");
              c.width = outW;
              c.height = outH;
              const ctx = c.getContext("2d");
              ctx.drawImage(v, 0, 0, outW, outH);
              const dataUrl = c.toDataURL("image/jpeg", 0.82);
              try { sessionStorage.setItem(cacheKey, dataUrl); } catch (_) {}
              finish({ dataUrl });
            } catch (_) {
              // SecurityError / CORS blocked canvas read -> Option C paused video fallback
              finish({ fallback: true });
            }
          };

          v.addEventListener("loadedmetadata", () => {
            const t1 = Number.isFinite(v.duration) && v.duration > 0 ? Math.min(2.0, Math.max(0.5, v.duration * 0.2)) : 1.5;
            try { v.currentTime = t1; } catch (_) { finish({ fallback: true }); }
          }, { once: true });
          v.addEventListener("seeked", capture);
          v.addEventListener("error", () => finish({ fallback: true }), { once: true });

          if (isHls) {
            if (v.canPlayType("application/vnd.apple.mpegurl")) {
              v.src = videoUrl;
            } else {
              this.ensureHls().then((Hls) => {
                if (settled || !Hls || !Hls.isSupported()) { finish(null); return; }
                hlsInst = new Hls({ maxBufferLength: 6, maxMaxBufferLength: 10, capLevelToPlayerSize: true });
                hlsInst.on(Hls.Events.ERROR, (_e, data) => { if (data && data.fatal) finish({ fallback: true }); });
                hlsInst.loadSource(videoUrl);
                hlsInst.attachMedia(v);
              }).catch(() => finish(null));
            }
          } else {
            v.src = videoUrl;
          }
        });

        this._vposterInFlight.set(videoUrl, job);
        job.then((res) => {
          this._vposterInFlight.delete(videoUrl);
          if (res && res.dataUrl && document.contains(imgEl)) imgEl.src = res.dataUrl;
          else if (res && res.fallback) this.mountVideoPosterFallback(videoUrl, containerEl);
        });
      },

      applyVideoAspectRatio(wrap, w, h) {
        if (!wrap || !w || !h || w <= 0 || h <= 0) return;
        const ratio = w / h;
        if (!Number.isFinite(ratio) || ratio < 0.25 || ratio > 4) return;
        wrap.style.setProperty("--video-ar", `${Math.round(w)} / ${Math.round(h)}`);
        wrap.style.setProperty("--video-ar-num", ratio.toFixed(4));
      },

      buildVideoRail(currentBlip, blips) {
        const videoEntries = [];
        blips.forEach((item, index) => {
          if (this.isVideoBlip(item)) videoEntries.push({ blip: item, index });
        });
        if (videoEntries.length < 2) return null;

        const curKey = currentBlip.url || currentBlip.id || (currentBlip.media && currentBlip.media.src) || "";
        const isActiveEntry = ({ blip, index }) => {
          const itemKey = blip.url || blip.id || (blip.media && blip.media.src) || "";
          return (curKey && itemKey === curKey) || index === this.blipIdx;
        };

        // Two tiles on phones (four broke the modal in Firefox on mobile), four on desktop. The one playing is always among them.
        const maxTiles = window.SETTEE_PHONE.matches ? 2 : 4;
        let shownEntries = videoEntries;
        if (videoEntries.length > maxTiles) {
          const activePos = videoEntries.findIndex(isActiveEntry);
          const start = Math.max(0, activePos - maxTiles + 1);
          shownEntries = videoEntries.slice(start, start + maxTiles);
        }

        const wrap = document.createElement("div");
        wrap.id = "media-modal-video-rail";
        wrap.className = "media-modal-video-rail-wrap";
        const head = document.createElement("div");
        head.className = "media-modal-video-rail-head";
        const title = document.createElement("span");
        title.textContent = `RECENT VIDEOS (${shownEntries.length})`;
        head.appendChild(title);

        const rail = document.createElement("div");
        rail.className = "media-modal-video-rail";
        rail.setAttribute("role", "list");

        let activeBtn = null;

        shownEntries.forEach(({ blip, index }) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "video-rail-item";
          btn.setAttribute("role", "listitem");
          const isActive = isActiveEntry({ blip, index });
          if (isActive) {
            btn.classList.add("is-active");
            activeBtn = btn;
          }

          const thumbWrap = document.createElement("div");
          thumbWrap.className = "video-rail-thumb";
          const m = blip.media || {};
          const thumbSrc = m.thumb ? this.proxyBlipThumb(m.thumb) : "";
          const vidUrl = m.src || m.url || "";
          if (thumbSrc) {
            const img = document.createElement("img");
            img.src = thumbSrc;
            img.alt = "";
            img.loading = "lazy";
            thumbWrap.appendChild(img);
            if (vidUrl && /\.(mp4|webm|mov|m4v|m3u8)(\?|$)/i.test(vidUrl)) {
              this.maybeFixDarkVideoPoster(img, vidUrl, thumbWrap);
            }
          }
          const badge = document.createElement("span");
          badge.className = "video-rail-play";
          badge.textContent = isActive ? "NOW" : "▶";
          thumbWrap.appendChild(badge);

          const label = document.createElement("span");
          label.className = "video-rail-label";
          const txt = this.decodeBlipText(blip.text || "video blip").replace(/\s+/g, " ").trim();
          label.textContent = txt || "video blip";

          btn.appendChild(thumbWrap);
          btn.appendChild(label);
          btn.onclick = () => {
            this.blipIdx = index;
            try { this.renderBlip(); } catch (_) {}
            this.openMediaModal(blip);
          };
          rail.appendChild(btn);
        });

        wrap.appendChild(head);
        wrap.appendChild(rail);
        if (activeBtn) {
          requestAnimationFrame(() => {
            try { activeBtn.scrollIntoView({ inline: "nearest", block: "nearest" }); } catch (_) {}
          });
        }
        return wrap;
      },

      openMediaModal(b) {
        this.stopBlipHoverPlay();
        const modal = document.getElementById("media-modal");
        const stage = document.getElementById("media-modal-stage");
        if (!modal || !stage || !b) return;

        if (this._modalHls) {
          try { this._modalHls.destroy(); } catch (_) {}
          this._modalHls = null;
        }

        const blips = (window.SETTEE_DATA && window.SETTEE_DATA.blips) || [];
        const m = b.media || (b.image ? { type: "IMG", thumb: b.image, src: b.image, url: b.url } : null);
        const dialog = modal.querySelector(".media-modal-dialog");
        const foot = modal.querySelector(".media-modal-foot");
        const oldRail = modal.querySelector("#media-modal-video-rail");
        if (oldRail) oldRail.remove();
        if (dialog) dialog.classList.remove("is-wide", "is-spotify", "is-tall-split", "is-textonly", "is-video-mode");

        const mountVideoRail = (railEl) => {
          if (!railEl) return;
          const linksEl = foot ? foot.querySelector(".media-modal-links") : null;
          if (foot && linksEl) foot.insertBefore(railEl, linksEl);
          else if (foot) foot.appendChild(railEl);
          else stage.appendChild(railEl);
        };

        const openSeq = (this._modalOpenSeq = (this._modalOpenSeq || 0) + 1);
        let waitForImageBeforeReveal = null;

        let kindLabel = "BLIP";
        let targetHref = b.url || "#";
        let sourceLabel = "SETT.EE ↗";
        stage.innerHTML = "";
        stage.style.removeProperty("--img-ar");
        stage.style.removeProperty("--img-ar-num");

        if (m && (m.src || m.thumb || m.url)) {
          const url = m.src || m.url || b.url || "";
          const rawType = (m.type || "").toUpperCase();
          const ytId = this.parseYouTubeId(url);
          const spotifyEmbed = this.parseSpotifyEmbed(url);
          const isVideoFile = /\.(mp4|webm|mov|m4v|m3u8)(\?|$)/i.test(url) || rawType === "VID" || rawType === "VIDEO";
          const isAudioFile = /\.(mp3|m4a|wav|ogg|aac|opus)(\?|$)/i.test(url) || rawType === "AUD" || rawType === "AUDIO";

          if (ytId) {
            kindLabel = "YOUTUBE";
            if (dialog) dialog.classList.add("is-video-mode");
            const playerWrap = document.createElement("div");
            playerWrap.className = "media-modal-video-player";
            const isShort = /\/shorts\//i.test(url);
            this.applyVideoAspectRatio(playerWrap, isShort ? 9 : 16, isShort ? 16 : 9);
            playerWrap.innerHTML = `<iframe class="media-modal-embed" src="https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen title="YouTube video"></iframe>`;
            stage.appendChild(playerWrap);
            mountVideoRail(this.buildVideoRail(b, blips));
          } else if (spotifyEmbed) {
            kindLabel = "SPOTIFY";
            if (dialog) dialog.classList.add("is-spotify");
            stage.innerHTML = `<iframe class="media-modal-embed is-spotify" src="${spotifyEmbed}" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" title="Spotify player"></iframe>`;
          } else if (isVideoFile) {
            kindLabel = "VIDEO";
            if (dialog) dialog.classList.add("is-video-mode");
            const isHls = /\.m3u8(\?|$)/i.test(url);
            const playerWrap = document.createElement("div");
            playerWrap.className = "media-modal-video-player";
            const cachedVidDims = this.getCachedMediaDims(b, m.thumb || "");
            if (cachedVidDims) {
              this.applyVideoAspectRatio(playerWrap, cachedVidDims.w, cachedVidDims.h);
            } else {
              this.applyVideoAspectRatio(playerWrap, 16, 9);
            }

            const vidEl = document.createElement("video");
            vidEl.controls = true;
            vidEl.autoplay = true;
            vidEl.playsInline = true;
            vidEl.preload = "auto";
            if (m.thumb) {
              vidEl.poster = m.thumb;
              if (!cachedVidDims) {
                const probe = new Image();
                probe.onload = () => {
                  if (probe.naturalWidth > 0 && probe.naturalHeight > 0) {
                    if (!this._dimCache) this._dimCache = new Map();
                    const entry = { w: probe.naturalWidth, h: probe.naturalHeight, isTall: probe.naturalHeight > probe.naturalWidth * 1.05 };
                    this._dimCache.set(m.thumb, entry);
                    b._natW = entry.w; b._natH = entry.h; b._isTall = entry.isTall;
                    if (!vidEl.videoWidth && stage.contains(playerWrap)) {
                      this.applyVideoAspectRatio(playerWrap, entry.w, entry.h);
                    }
                  }
                };
                probe.src = m.thumb;
              }
            }
            vidEl.addEventListener("loadedmetadata", () => {
              if (vidEl.videoWidth > 0 && vidEl.videoHeight > 0) {
                b._natW = vidEl.videoWidth;
                b._natH = vidEl.videoHeight;
                b._isTall = vidEl.videoHeight > vidEl.videoWidth * 1.05;
                if (stage.contains(playerWrap)) {
                  this.applyVideoAspectRatio(playerWrap, vidEl.videoWidth, vidEl.videoHeight);
                }
              }
            });
            if (!isHls) vidEl.src = url;
            playerWrap.appendChild(vidEl);
            stage.appendChild(playerWrap);

            mountVideoRail(this.buildVideoRail(b, blips));

            if (isHls) {
              if (vidEl.canPlayType("application/vnd.apple.mpegurl")) {
                vidEl.src = url;
                vidEl.play().catch(() => {});
              } else {
                const loadHls = () => {
                  if (window.Hls) return Promise.resolve(window.Hls);
                  if (!window._setteeHlsPromise) {
                    window._setteeHlsPromise = new Promise((res, rej) => {
                      const s = document.createElement("script");
                      s.src = "https://cdn.jsdelivr.net/npm/hls.js@1";
                      s.onload = () => res(window.Hls);
                      s.onerror = rej;
                      document.head.appendChild(s);
                    });
                  }
                  return window._setteeHlsPromise;
                };
                loadHls().then((Hls) => {
                  if (!Hls || !Hls.isSupported() || !stage.contains(vidEl)) return;
                  const hls = new Hls({
                    enableWorker: true,
                    lowLatencyMode: false,
                    startLevel: -1,
                    capLevelToPlayerSize: true,
                    maxBufferLength: 15,
                    maxMaxBufferLength: 30,
                    backBufferLength: 15
                  });
                  this._modalHls = hls;
                  hls.loadSource(url);
                  hls.attachMedia(vidEl);
                  hls.on(Hls.Events.MANIFEST_PARSED, () => { vidEl.play().catch(() => {}); });
                  hls.on(Hls.Events.ERROR, (_ev, data) => {
                    if (!data || !data.fatal) return;
                    if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
                      hls.startLoad();
                    } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
                      hls.recoverMediaError();
                    }
                  });
                }).catch(() => {});
              }
            }
          } else if (isAudioFile) {
            kindLabel = "AUDIO";
            stage.innerHTML = `<div style="padding:28px 20px;width:100%;max-width:520px;display:flex;flex-direction:column;align-items:center;gap:16px;">${m.thumb ? `<img src="${this.escAttr(m.thumb)}" alt="" style="max-height:220px;border-radius:8px;" />` : ""}<audio src="${this.escAttr(url)}" controls autoplay style="width:100%;"></audio></div>`;
          } else {
            kindLabel = rawType === "YT" ? "YOUTUBE" : (rawType || "IMAGE");
            const imgSrc = m.src || m.thumb;
            const imgEl = document.createElement("img");
            imgEl.src = imgSrc;
            imgEl.alt = "";
            const applyImgLayout = (w, h) => {
              if (!dialog || !stage.contains(imgEl) || !w || !h) return;
              if (!this._dimCache) this._dimCache = new Map();
              const isTall = h > w * 1.05;
              this._dimCache.set(imgSrc, { w, h, isTall });
              b._natW = w;
              b._natH = h;
              b._isTall = isTall;
              if (isTall) {
                stage.style.setProperty("--img-ar", `${w} / ${h}`);
                stage.style.setProperty("--img-ar-num", (w / h).toFixed(4));
                dialog.classList.add("is-tall-split");
              } else {
                stage.style.removeProperty("--img-ar");
                stage.style.removeProperty("--img-ar-num");
                dialog.classList.remove("is-tall-split");
              }
            };
            stage.appendChild(imgEl);
            const cachedDims = this.getCachedMediaDims(b, imgSrc);
            if (cachedDims) {
              applyImgLayout(cachedDims.w, cachedDims.h);
            } else if (imgEl.complete && imgEl.naturalWidth > 0) {
              applyImgLayout(imgEl.naturalWidth, imgEl.naturalHeight);
            } else {
              waitForImageBeforeReveal = new Promise((resolve) => {
                let done = false;
                const finish = () => {
                  if (done) return;
                  done = true;
                  if (imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
                    applyImgLayout(imgEl.naturalWidth, imgEl.naturalHeight);
                  }
                  resolve();
                };
                imgEl.addEventListener("load", finish, { once: true });
                imgEl.addEventListener("error", finish, { once: true });
                if (typeof imgEl.decode === "function") imgEl.decode().then(finish, finish);
                setTimeout(finish, 220);
              });
            }
          }

          targetHref = b.url || m.url || m.src || m.thumb || "#";
          const isExternalYt = !!(ytId && /youtu/i.test(targetHref));
          const isExternalSpotify = !!(spotifyEmbed && /spotify/i.test(targetHref));
          sourceLabel = isExternalYt ? "YOUTUBE ↗"
            : isExternalSpotify ? "SPOTIFY ↗"
            : "SETT.EE ↗";
          const capEl = document.getElementById("media-modal-caption");
          this.fillBlipText(capEl, b, "");
          if (capEl) {
            const capLen = this.decodeBlipText((b && b.text) || "").trim().length;
            capEl.classList.toggle("is-long", capLen > 220);
          }
        } else {
          if (dialog) dialog.classList.add("is-textonly");
          const signage = this.pickSignageStyle();
          const board = document.createElement("div");
          board.className = `media-modal-signage ${signage.cls}`;

          const tag = document.createElement("div");
          tag.className = "media-modal-signage-tag";
          let signageDateTime = (b.date || "").trim().toUpperCase();
          if (!signageDateTime.includes("//") && b.timestamp) {
            const dt = new Date(b.timestamp);
            if (!Number.isNaN(dt.getTime())) {
              const months = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
              const dd = String(dt.getDate()).padStart(2, "0");
              const hh = String(dt.getHours()).padStart(2, "0");
              const mm = String(dt.getMinutes()).padStart(2, "0");
              signageDateTime = `${dd} ${months[dt.getMonth()]} ${dt.getFullYear()} // ${hh}:${mm}`;
            }
          }
          tag.textContent = signageDateTime || "BLIP";

          const txtBox = document.createElement("div");
          txtBox.className = "media-modal-textonly";
          const rawLen = this.decodeBlipText((b && b.text) || "").trim().length;
          if (rawLen > 0 && rawLen < 110) txtBox.classList.add("is-short");
          else if (rawLen > 240) txtBox.classList.add("is-long");
          this.fillBlipText(txtBox, b, "(blip)");

          board.appendChild(tag);
          board.appendChild(txtBox);
          stage.appendChild(board);
          document.getElementById("media-modal-caption").textContent = "";
          targetHref = b.url || "#";
          sourceLabel = "SETT.EE ↗";
        }

        document.getElementById("media-modal-type").textContent = kindLabel;
        const modalDateEl = document.getElementById("media-modal-date");
        if (modalDateEl) {
          modalDateEl.textContent = (b.date || "").split("//")[0].trim().toUpperCase();
          modalDateEl.classList.toggle("is-recent-hour", this.isBlipWithinLastHour(b.timestamp || b.date));
        }
        const counterEl = document.getElementById("media-modal-counter");
        if (counterEl && blips.length) counterEl.textContent = `${this.blipIdx + 1}/${blips.length}`;

        const srcLink = document.getElementById("media-modal-source");
        if (srcLink) {
          srcLink.href = targetHref;
          srcLink.textContent = sourceLabel;
          srcLink.hidden = !targetHref || targetHref === "#";
        }

        const cp = b.crossposts || {};
        const links = [];
        if (cp.x)    links.push(`<a href="${this.escAttr(cp.x)}" target="_blank" rel="noopener">X</a>`);
        if (cp.bsky) links.push(`<a href="${this.escAttr(cp.bsky)}" target="_blank" rel="noopener">BSKY</a>`);
        if (cp.hive) links.push(`<a href="${this.escAttr(cp.hive)}" target="_blank" rel="noopener">HIVE</a>`);
        document.getElementById("media-modal-crossposts").innerHTML = links.join("");

        const revealModal = () => {
          if (this._modalOpenSeq !== openSeq) return;
          this.modalOpen = true;
          modal.classList.add("is-open");
          modal.setAttribute("aria-hidden", "false");
          modal.inert = false;
          tactileAudio.tick(620, 0.025, 0.032);
        };

        if (waitForImageBeforeReveal && !this.modalOpen) {
          waitForImageBeforeReveal.then(revealModal);
        } else {
          revealModal();
        }
      },

      closeMediaModal() {
        const modal = document.getElementById("media-modal");
        const stage = document.getElementById("media-modal-stage");
        if (!modal) return;
        if (this._modalHls) {
          try { this._modalHls.destroy(); } catch (_) {}
          this._modalHls = null;
        }
        this.modalOpen = false;
        modal.classList.remove("is-open");
        modal.setAttribute("aria-hidden", "true");
        modal.inert = true;
        setTimeout(() => {
          if (!this.modalOpen && stage) stage.innerHTML = "";
          if (!this.modalOpen) {
            const oldRail = modal.querySelector("#media-modal-video-rail");
            if (oldRail) oldRail.remove();
          }
        }, 260);
        tactileAudio.tick(420, 0.02, 0.028);
        // Opened from the phone panel: that closes too, and the focus goes back to the bar
        if (this._modalFromPanel) {
          this._modalFromPanel = false;
          this.setBlipPanel(false);
          document.getElementById("mobile-hellobar-toggle")?.focus({ preventScroll: true });
        }
      },

      animateVestaboardReveal(finalText, blip) {
        const targets = [
          document.getElementById("scene-blip-text"),
          document.getElementById("mobile-blip-text")
        ].filter(Boolean);
        if (!targets.length) return;
        const text = String(finalText || "(visual blip)").toLowerCase();
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          targets.forEach(el => { if (blip) this.fillBlipText(el, blip, "(visual blip)"); else el.textContent = text; });
          return;
        }
        if (this._vbRaf) cancelAnimationFrame(this._vbRaf);
        const drum = "abcdefghijklmnopqrstuvwxyz0123456789/·:-";
        const chars = text.split("");
        const len = chars.length;
        const start = performance.now();
        const totalDur = Math.min(1350, Math.max(580, len * 11 + 360));
        const flipWindow = 280;
        targets.forEach(el => el.classList.add("vestaboard-flapping"));

        const step = (now) => {
          const elapsed = now - start;
          const out = new Array(len);
          let allSettled = true;
          for (let i = 0; i < len; i++) {
            const ch = chars[i];
            if (ch === " " || ch === "\n") {
              out[i] = ch;
              continue;
            }
            const settleAt = (i / Math.max(1, len)) * (totalDur - flipWindow) + flipWindow;
            const startAt = Math.max(0, settleAt - flipWindow);
            if (elapsed >= settleAt) {
              out[i] = ch;
            } else if (elapsed < startAt) {
              allSettled = false;
              out[i] = drum[(i * 5 + Math.floor(elapsed / 65)) % drum.length];
            } else {
              allSettled = false;
              const tick = Math.floor((elapsed - startAt) / 38);
              out[i] = drum[(i * 7 + tick * 3) % drum.length];
            }
          }
          const rendered = out.join("");
          targets.forEach(el => { el.textContent = rendered; });
          if (!allSettled && elapsed < totalDur + 40) {
            this._vbRaf = requestAnimationFrame(step);
          } else {
            targets.forEach(el => {
              if (blip) this.fillBlipText(el, blip, "(visual blip)"); else el.textContent = text;
              el.classList.remove("vestaboard-flapping");
            });
            this._vbRaf = null;
          }
        };
        this._vbRaf = requestAnimationFrame(step);
      },

      // The guided tour keeps its video blip in the box: what arrives meanwhile waits, in order
      holdBlips() { this._blipQueue = this._blipQueue || []; },
      releaseBlips() {
        const queue = this._blipQueue || [];
        this._blipQueue = null;
        queue.forEach((show) => show());
      },

      pushLiveBlip(newBlip) {
        if (!newBlip) return;
        if (this._blipQueue) { this._blipQueue.push(() => this.pushLiveBlip(newBlip)); return; }
        if (!window.SETTEE_DATA) window.SETTEE_DATA = { blips: [], rantings: [] };
        const key = newBlip.id || newBlip.url;
        if (key && window.SETTEE_DATA.blips.some((b) => (b.id && b.id === key) || (b.url && b.url === key))) return;
        window.SETTEE_DATA.blips.unshift(newBlip);
        window.SETTEE_DATA.blips = window.SETTEE_DATA.blips.slice(0, 25);
        try { this.probeBlipMediaDimensions([newBlip]); } catch (_) {}
        this.blipIdx = 0;
        try { try { this.renderBlip(); } catch (_) {} } catch (_) {}
        try { try { this.renderVisuals(); } catch (_) {} } catch (_) {}
        this.animateVestaboardReveal(newBlip.text || "(visual blip)", newBlip);
        const sign = document.getElementById("scene-blip-sign");
        if (sign) {
          // Glow: snaps on, holds, fades softly (the two classes carry the two curves; see styles.css).
          clearTimeout(this._blipFlashT);
          clearTimeout(this._blipFlashOutT);
          sign.classList.remove("blip-flash-out");
          sign.classList.add("blip-flash");
          this._blipFlashT = setTimeout(() => {
            sign.classList.add("blip-flash-out");
            sign.classList.remove("blip-flash");
            this._blipFlashOutT = setTimeout(() => sign.classList.remove("blip-flash-out"), 950);
          }, 420);
        }
        try { this.blipJuice(sign); } catch (_) {}
        try { window.dispatchEvent(new CustomEvent("settee:new-blip", { detail: newBlip })); } catch (_) {}
        tactileAudio.blipVoice(key ? "blip:" + key : "");
      },

      // Blip juice, only when a LIVE blip lands: one squash-and-settle pop of the Recent Blips box and one hero
      // jolt (the picture and its effects layer shake while the effects hold a frame). Nothing in a hidden tab or
      // with reduced motion; no jolt with FX:OFF or while a scene change runs.
      blipJuice(sign) {
        if (document.hidden) return;
        if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const out = "cubic-bezier(0.33, 1, 0.68, 1)";
        if (sign && typeof sign.animate === "function") {
          if (this._blipPop) this._blipPop.cancel();
          this._blipPop = sign.animate([
            { transform: "scale(1, 1)", easing: out },
            { transform: "scale(1.07, 0.93)", offset: 0.2, easing: out },
            { transform: "scale(1, 1)" }
          ], { duration: 420 });
        }
        const stage = document.getElementById("scene-stage");
        const pic = document.getElementById("header-backdrop");
        const fxc = document.getElementById("header-fx");
        if (!stage || !pic || !this.fxOn || this.isScrubbing || stage.classList.contains("is-transitioning")) return;
        // Only on a page that shows the blip (the box on wide screens, the top bar on phones): no jolt without a visible cause.
        const mobilePreview = document.getElementById("mobile-hb-preview");
        const mobileBar = document.getElementById("mobile-hellobar-toggle");
        const shown = [sign, mobilePreview, mobileBar].some((el) => el && el.getClientRects().length > 0);
        if (!shown) return;
        const phone = window.SETTEE_PHONE.matches;
        const amp = phone ? 4 : 7;
        const dur = phone ? 200 : 260;
        if (this.fxEngine && typeof this.fxEngine.hitStop === "function") this.fxEngine.hitStop(140);
        // Overscale slightly while shaking so edges never expose #scene-stage's dark background without a second image decode.
        const minDim = Math.max(1, Math.min(stage.clientWidth || window.innerWidth || 390, stage.clientHeight || 275));
        const dirs = [[1, 0.4], [-1, -0.6], [0.7, 0.8], [-0.8, 0.3], [0.5, -0.5], [-0.3, 0.2], [0.2, -0.1]];
        let t0 = 0; // set on the first drawn frame: a frame's timestamp can be older than a clock read taken here
        cancelAnimationFrame(this._blipJoltRaf);
        const end = () => {
          cancelAnimationFrame(this._blipJoltRaf);
          if (this.fxEngine && typeof this.fxEngine.hitStop === "function") this.fxEngine.hitStop(0);
          pic.style.transform = "";
          if (fxc) fxc.style.transform = "";
          this._endBlipJolt = null;
        };
        const step = (now) => {
          if (!t0) t0 = now;
          const el = Math.max(0, now - t0);
          const t = el / dur;
          if (t >= 1) return end();
          const d = dirs[Math.floor(el / 36) % dirs.length];
          const a = amp * (1 - t);
          const dx = Math.round(d[0] * a);
          const dy = Math.round(d[1] * a);
          const pad = (dx || dy) ? (a + 1.5) : a;
          const scale = 1 + (2 * pad) / minDim;
          const tf = `translate3d(${dx}px, ${dy}px, 0) scale(${scale.toFixed(4)})`;
          pic.style.transform = tf;
          if (fxc) fxc.style.transform = tf;
          this._blipJoltRaf = requestAnimationFrame(step);
        };
        this._endBlipJolt = end;
        this._blipJoltRaf = requestAnimationFrame(step);
      },

      pushLivePost(newPost) {
        if (!newPost || !newPost.title) return;
        if (!window.SETTEE_DATA) window.SETTEE_DATA = { blips: [], rantings: [] };
        if (!Array.isArray(window.SETTEE_DATA.rantings)) window.SETTEE_DATA.rantings = [];
        const normUrl = String(newPost.url || "").replace(/\/+$/, "");
        const alreadyKnown = window.SETTEE_DATA.rantings.some(
          (p) => p && String(p.url || "").replace(/\/+$/, "") === normUrl
        );
        if (!alreadyKnown) {
          window.SETTEE_DATA.rantings.unshift({
            date: newPost.date || "",
            title: newPost.title,
            url: newPost.url || "/",
            media: Array.isArray(newPost.media) ? newPost.media : []
          });
          // Live-prepend into homepage #rant-list if present
          if (document.getElementById("rant-list")) {
            try { this.renderRantings(); } catch (_) {}
          }
        }
        // Don't alert if reader is already on that exact post URL
        const curPath = (window.location.pathname || "/").replace(/\/+$/, "");
        let postPath = "";
        try { postPath = new URL(newPost.url, window.location.origin).pathname.replace(/\/+$/, ""); } catch (_) {}
        if (postPath && curPath === postPath) return;

        // Show live clickable alert card in left sidebar (works on single posts & homepage)
        const alertEl = document.getElementById("live-post-alert");
        if (alertEl) {
          alertEl.innerHTML = "";
          const head = document.createElement("div");
          head.className = "live-post-alert-head micro";
          const label = document.createElement("span");
          label.style.cssText = "display:inline-flex;align-items:center;gap:6px;";
          label.innerHTML = '<span class="dot-live-sm"></span> NEW POST LIVE';
          const closeBtn = document.createElement("button");
          closeBtn.type = "button";
          closeBtn.className = "text-btn micro";
          closeBtn.setAttribute("aria-label", "Dismiss new post notice");
          closeBtn.textContent = "×";
          closeBtn.onclick = () => { alertEl.hidden = true; };
          head.appendChild(label);
          head.appendChild(closeBtn);

          const link = document.createElement("a");
          link.className = "live-post-alert-title";
          link.href = newPost.url || "/";
          link.textContent = newPost.title;

          const foot = document.createElement("div");
          foot.className = "live-post-alert-foot micro";
          const stamp = document.createElement("span");
          stamp.textContent = "JUST PUBLISHED";
          const cta = document.createElement("a");
          cta.href = newPost.url || "/";
          cta.className = "text-btn micro";
          cta.style.color = "var(--accent-2)";
          cta.textContent = "READ →";
          foot.appendChild(stamp);
          foot.appendChild(cta);

          alertEl.appendChild(head);
          alertEl.appendChild(link);
          alertEl.appendChild(foot);
          alertEl.hidden = false;
          alertEl.classList.add("blip-flash");
          setTimeout(() => alertEl.classList.remove("blip-flash"), 1400);
        }
        // Also log into AI Real-Time Pulse if visible
        const aiLog = document.getElementById("home-ai-log");
        if (aiLog) {
          const d = new Date();
          const hhmm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
          const line = document.createElement("div");
          const ts = document.createElement("span");
          ts.style.color = "var(--accent)";
          ts.textContent = hhmm + " ";
          line.appendChild(ts);
          line.appendChild(document.createTextNode(`NEW POST // ${String(newPost.title).slice(0, 34).toUpperCase()}`));
          aiLog.prepend(line);
        }
        if (tactileAudio.enabled && tactileAudio.isUnlocked()) {
          tactileAudio._oneTab(normUrl ? "post:" + normUrl : "", () => tactileAudio.chime());
        } else {
          tactileAudio.chime();
        }
      },

      async hydrateLiveBlips(workerEndpoint) {
        try {
          const res = await fetch(`${workerEndpoint}/api/blips`, { cache: "no-store" });
          if (!res.ok) return;
          const live = await res.json();
          if (!Array.isArray(live) || !live.length) return;
          if (this._blipQueue) await new Promise((show) => this._blipQueue.push(show));
          if (!window.SETTEE_DATA) window.SETTEE_DATA = { blips: [], rantings: [] };
          const existing = Array.isArray(window.SETTEE_DATA.blips) ? window.SETTEE_DATA.blips : [];
          const seen = new Set();
          const merged = [...live, ...existing].filter((b) => {
            const k = (b && (b.url || b.id || b.text)) || "";
            if (!k || seen.has(k)) return false;
            seen.add(k);
            return true;
          }).sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0)).slice(0, 25);
          window.SETTEE_DATA.blips = merged;
          try { this.probeBlipMediaDimensions(merged); } catch (_) {}
          this.blipIdx = 0;
          try { try { this.renderBlip(); } catch (_) {} } catch (_) {}
          try { try { this.renderVisuals(); } catch (_) {} } catch (_) {}
        } catch (_) {}
      },

      connectLiveBlipStream(workerEndpoint) {
        if (!workerEndpoint) return;
        const onBlip = (payload) => {
          if (payload && (payload.text || payload.image || payload.media)) {
            this.pushLiveBlip(payload);
          }
        };
        const connectSSE = () => {
          if (!window.EventSource) return;
          try {
            const es = new EventSource(`${workerEndpoint}/api/blips/stream`);
            es.addEventListener("blip", (e) => {
              try { onBlip(JSON.parse(e.data)); } catch (_) {}
            });
          } catch (_) {}
        };
        if (!window.WebSocket) {
          connectSSE();
          return;
        }
        const wsUrl = workerEndpoint.replace(/^http/i, "ws").replace(/\/+$/, "") + "/api/blips/ws";
        let retryMs = 2000;
        let openedOnce = false;
        let pingTimer = null;
        const connectWS = () => {
          try {
            const ws = new WebSocket(wsUrl);
            ws.addEventListener("open", () => {
              const wasReconnect = openedOnce;
              openedOnce = true;
              retryMs = 2000;
              if (wasReconnect && this.hydrateLiveBlips) this.hydrateLiveBlips(workerEndpoint);
              clearInterval(pingTimer);
              pingTimer = setInterval(() => {
                if (ws.readyState === WebSocket.OPEN) ws.send("ping");
              }, 45000);
            });
            ws.addEventListener("message", (e) => {
              if (e.data === "pong") return;
              try {
                const msg = JSON.parse(e.data);
                if (msg && msg.type === "hello" && typeof msg.viewers === "number") this.updateLiveViewers(msg.viewers);
                if (msg && msg.type === "presence" && typeof msg.viewers === "number") this.updateLiveViewers(msg.viewers);
                if (msg && msg.type === "blip" && msg.blip) onBlip(msg.blip);
                if (msg && msg.type === "post" && msg.post) this.pushLivePost(msg.post);
              } catch (_) {}
            });
            ws.addEventListener("close", () => {
              clearInterval(pingTimer);
              this.updateLiveViewers(0);
              if (!openedOnce) {
                connectSSE();
                return;
              }
              setTimeout(connectWS, retryMs);
              retryMs = Math.min(30000, retryMs * 2);
            });
            ws.addEventListener("error", () => {
              try { ws.close(); } catch (_) {}
            });
          } catch (_) {
            connectSSE();
          }
        };
        connectWS();
      },

      updateLiveViewers(count) {
        const el = document.getElementById("live-viewers-pill");
        const n = Number(count);
        const safe = Number.isFinite(n) && n >= 1 ? Math.floor(n) : 0;
        this.liveViewers = safe;
        if (!el) return;
        if (safe >= 1) {
          el.textContent = "";
          const prefix = document.createElement("span");
          prefix.className = "live-viewers-prefix";
          prefix.textContent = "LIVE // ";
          el.appendChild(prefix);
          el.appendChild(document.createTextNode(`${safe} READING`));
          el.hidden = false;
        } else {
          el.hidden = true;
          el.textContent = "";
        }
      },

      initCommandPalette() {
        const modal = document.getElementById("cmdk-modal");
        const trigger = document.getElementById("cmdk-trigger");
        if (!modal) return;

        // Ensure closed + inert state on boot (matches perf-gate check #7)
        modal.hidden = true;
        modal.inert = true;
        modal.setAttribute("aria-hidden", "true");

        // Self-hydrate inner DOM if template only provided the shell
        if (!modal.querySelector("#cmdk-input")) {
          modal.innerHTML =
            '<div class="cmdk-backdrop" id="cmdk-backdrop" data-cmdk-close="true"></div>' +
            '<div class="cmdk-dialog" role="dialog" aria-modal="true" aria-label="Command palette">' +
              '<div class="cmdk-head">' +
                '<span class="cmdk-prompt micro" aria-hidden="true">&gt;_</span>' +
                '<input type="search" id="cmdk-input" class="cmdk-input" placeholder="Search essays, blips, 365 scenes, or actions..." autocomplete="off" spellcheck="false" aria-label="Search essays, blips, scenes, and actions" />' +
                '<button type="button" class="cmdk-close micro" id="cmdk-close" data-cmdk-close="true" aria-label="Close command palette">ESC</button>' +
              '</div>' +
              '<div class="cmdk-results" id="cmdk-results" role="listbox" aria-label="Search results"></div>' +
              '<div class="cmdk-foot micro">' +
                '<span id="cmdk-status">READY</span>' +
                '<span class="cmdk-hints">↑↓ NAV · ↵ OPEN · ESC CLOSE</span>' +
              '</div>' +
            '</div>';
        }

        const input = modal.querySelector("#cmdk-input");
        const resultsEl = modal.querySelector("#cmdk-results") || modal.querySelector("#cmdk-list");
        const statusEl = modal.querySelector("#cmdk-status");
        const closeBtn = modal.querySelector("#cmdk-close");
        const backdrop = modal.querySelector("#cmdk-backdrop") || modal.querySelector(".cmdk-backdrop");
        if (!input || !resultsEl) return;

        let activeIdx = 0;
        let flatItems = [];
        let lastFocused = null;
        let statusFlashTimer = null;

        const setStatus = (msg, temporary) => {
          if (!statusEl) return;
          if (statusFlashTimer) {
            clearTimeout(statusFlashTimer);
            statusFlashTimer = null;
          }
          statusEl.textContent = msg;
          if (temporary) {
            statusFlashTimer = setTimeout(() => {
              statusFlashTimer = null;
              if (this.cmdkOpen) updateCountStatus();
            }, 1800);
          }
        };

        const updateCountStatus = () => {
          if (!statusEl) return;
          if (this._cmdkLoading) {
            statusEl.textContent = "LOADING INDEX...";
            return;
          }
          const total = flatItems.length;
          statusEl.textContent = total === 1 ? "1 MATCH" : `${total} MATCHES`;
        };

        const copyString = (text) => {
          if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
            return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
          }
          return fallbackCopy(text);
        };

        const fallbackCopy = (text) => new Promise((resolve, reject) => {
          try {
            const ta = document.createElement("textarea");
            ta.value = text;
            ta.setAttribute("readonly", "");
            ta.style.position = "fixed";
            ta.style.top = "-9999px";
            ta.style.left = "-9999px";
            document.body.appendChild(ta);
            ta.select();
            const ok = document.execCommand("copy");
            document.body.removeChild(ta);
            if (ok) resolve();
            else reject(new Error("copy failed"));
          } catch (err) {
            reject(err);
          }
        });

        const getActions = () => [
          {
            group: "ACTIONS",
            badge: "AI",
            title: "Copy llms.txt URL",
            meta: "https://sett.ee/llms.txt",
            search: "copy llms.txt url ai agent markdown context",
            run: () => {
              copyString("https://sett.ee/llms.txt")
                .then(() => setStatus("COPIED llms.txt URL \u2713", true))
                .catch(() => setStatus("COPY FAILED", true));
              tactileAudio.tick(640, 0.022, 0.03);
            }
          },
          {
            group: "ACTIONS",
            badge: "MCP",
            title: "Open live.sett.ee/mcp",
            meta: "Remote MCP server descriptor",
            search: "open live.sett.ee/mcp model context protocol agent api",
            run: () => {
              window.open("https://live.sett.ee/mcp", "_blank", "noopener");
              closeCmdk();
            }
          },
          {
            group: "ACTIONS",
            badge: this.fxOn ? "ON" : "OFF",
            title: "Toggle FX",
            meta: `Scene ambient effects (${this.fxOn ? "currently on" : "currently off"})`,
            search: "toggle fx ambient effects rain mist glow canvas",
            run: () => {
              if (typeof this.toggleFx === "function") this.toggleFx();
              renderResults(input.value);
              setStatus(`FX ${this.fxOn ? "ON" : "OFF"}`, true);
            }
          },
          {
            group: "ACTIONS",
            badge: tactileAudio.enabled ? "ON" : "OFF",
            title: "Toggle SFX",
            meta: `Tactile sound effects (${tactileAudio.enabled ? "currently on" : "currently off"})`,
            search: "toggle sfx sound audio clicks voice mute unmute",
            run: () => {
              if (typeof this.toggleSfx === "function") this.toggleSfx();
              renderResults(input.value);
              setStatus(`SFX ${tactileAudio.enabled ? "ON" : "OFF"}`, true);
            }
          }
        ];

        const matchesTokens = (haystack, tokens) => {
          if (!tokens.length) return true;
          const h = String(haystack || "").toLowerCase();
          for (let i = 0; i < tokens.length; i++) {
            if (h.indexOf(tokens[i]) === -1) return false;
          }
          return true;
        };

        const syncActive = () => {
          const rows = resultsEl.querySelectorAll(".cmdk-item");
          rows.forEach((row, idx) => {
            const on = idx === activeIdx;
            row.classList.toggle("is-active", on);
            row.setAttribute("aria-selected", on ? "true" : "false");
            if (on) row.scrollIntoView({ block: "nearest" });
          });
        };

        const executeItem = (idx) => {
          const item = flatItems[idx];
          if (!item || typeof item.run !== "function") return;
          item.run();
        };

        const renderResults = (rawQuery) => {
          const q = String(rawQuery || "").trim().toLowerCase();
          const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
          const groups = [];

          // 1. Quick AI / Tinkerer Actions
          const actions = getActions().filter((a) => matchesTokens(`${a.title} ${a.meta} ${a.search}`, tokens));
          if (actions.length) groups.push({ label: "ACTIONS", items: actions });

          // 2. Essays & Blips from lazy-loaded /search-index.json
          const indexArr = Array.isArray(this._cmdkIndex) ? this._cmdkIndex : [];
          const postMatches = [];
          const maxPosts = q ? 12 : 6;
          for (let i = 0; i < indexArr.length && postMatches.length < maxPosts; i++) {
            const it = indexArr[i];
            if (!it || !it.u || it.k === "thing") continue;
            const cats = Array.isArray(it.c) ? it.c.join(" ") : (it.c || "");
            const hay = `${it.t || ""} ${it.s || ""} ${cats} ${it.d || ""} ${it.k || ""}`;
            if (!matchesTokens(hay, tokens)) continue;
            const isBlip = it.k === "blip";
            postMatches.push({
              group: "DISPATCHES",
              badge: isBlip ? "BLIP" : "ESSAY",
              title: it.t || it.s || it.u,
              meta: [it.d, isBlip ? "" : (it.s || "").slice(0, 72)].filter(Boolean).join(" · "),
              run: () => {
                closeCmdk();
                const targetUrl = this.safeNavUrl(it.u);
                if (!targetUrl) return;
                if (typeof this.pjaxNavigate === "function" && targetUrl.startsWith("/")) {
                  this.pjaxNavigate(new URL(targetUrl, window.location.origin).href, true);
                } else {
                  window.location.href = targetUrl;
                }
              }
            });
          }
          if (postMatches.length) groups.push({ label: "ESSAYS & BLIPS", items: postMatches });

          // 2a. Things from /iwantusethis/ (k: "thing"): open the card on that page, never Amazon
          if (tokens.length) {
            const thingMatches = [];
            for (let i = 0; i < indexArr.length && thingMatches.length < 8; i++) {
              const it = indexArr[i];
              if (!it || it.k !== "thing" || !it.u) continue;
              const cats = Array.isArray(it.c) ? it.c.join(" ") : (it.c || "");
              if (!matchesTokens(`${it.t || ""} ${it.s || ""} ${cats}`, tokens)) continue;
              thingMatches.push({
                group: "THINGS",
                badge: "THING",
                title: it.t || it.u,
                meta: [cats, (it.s || "").slice(0, 72)].filter(Boolean).join(" · "),
                run: () => {
                  closeCmdk();
                  const targetUrl = this.safeNavUrl(it.u);
                  if (!targetUrl.startsWith("/")) return;
                  const parsed = new URL(targetUrl, window.location.origin);
                  if (parsed.pathname === window.location.pathname) {
                    history.pushState(null, "", parsed.pathname + parsed.hash);
                    window.dispatchEvent(new HashChangeEvent("hashchange"));
                  } else if (typeof this.pjaxNavigate === "function") {
                    this.pjaxNavigate(parsed.href, true);
                  } else {
                    window.location.href = targetUrl;
                  }
                }
              });
            }
            if (thingMatches.length) groups.push({ label: "I WANT / USE THIS", items: thingMatches });
          }

          // 2b. Section Headings from /search-index.json (h: [{ id, t }])
          if (tokens.length) {
            const sectionMatches = [];
            const maxSections = 8;
            for (let i = 0; i < indexArr.length && sectionMatches.length < maxSections; i++) {
              const it = indexArr[i];
              if (!it || !it.u || !Array.isArray(it.h) || !it.h.length) continue;
              for (let j = 0; j < it.h.length && sectionMatches.length < maxSections; j++) {
                const hd = it.h[j];
                if (!hd || !hd.id || !hd.t) continue;
                const headingText = String(hd.t).trim();
                const headingLower = headingText.toLowerCase();
                if (!headingText) continue;
                if (!tokens.some((tok) => headingLower.includes(tok))) continue;
                if (!matchesTokens(`${it.t || ""} ${headingText}`, tokens)) continue;
                const rawId = String(hd.id).replace(/^#/, "").trim();
                if (!rawId) continue;
                sectionMatches.push({
                  group: "SECTIONS",
                  badge: "SECTION",
                  badgeClass: "cmdk-badge-section",
                  itemClass: "is-section",
                  title: it.t || it.u,
                  sectionHeading: headingText,
                  meta: [it.d, `#${rawId}`].filter(Boolean).join(" · "),
                  run: () => {
                    closeCmdk();
                    const targetUrl = this.safeNavUrl(it.u);
                    if (!targetUrl) return;
                    const baseUrl = targetUrl.split("#")[0];
                    const deepUrl = `${baseUrl}#${encodeURIComponent(rawId)}`;
                    try {
                      const parsed = new URL(deepUrl, window.location.origin);
                      if (parsed.origin === window.location.origin && parsed.pathname === window.location.pathname) {
                        const anchor = document.getElementById(rawId);
                        if (anchor) {
                          anchor.scrollIntoView({ behavior: "smooth", block: "start" });
                          if (window.history && window.history.replaceState) {
                            window.history.replaceState(null, "", parsed.pathname + parsed.search + parsed.hash);
                          }
                          return;
                        }
                      }
                    } catch (_) {}
                    window.location.href = deepUrl;
                  }
                });
              }
            }
            if (sectionMatches.length) groups.push({ label: "SECTIONS", items: sectionMatches });
          }

          // 3. All 365 Pixel-Art Scenes (app.scenes)
          const scenes = Array.isArray(this.scenes) ? this.scenes : SCENES;
          const sceneMatches = [];
          const maxScenes = q ? 12 : 6;
          for (let i = 0; i < scenes.length && sceneMatches.length < maxScenes; i++) {
            const sc = scenes[i];
            if (!sc) continue;
            const hay = `${sc.id || ""} ${sc.name || ""} ${sc.slug || ""} ${sc.footerTag || ""}`;
            if (!matchesTokens(hay, tokens)) continue;
            const targetIdx = i;
            sceneMatches.push({
              group: "SCENES",
              badge: `#${sc.id || String(i + 1).padStart(2, "0")}`,
              title: sc.name || sc.slug,
              meta: sc.footerTag || sc.slug,
              run: () => {
                this.goToScene(targetIdx, false);
                closeCmdk();
                tactileAudio.tick(580, 0.022, 0.03);
              }
            });
          }
          if (sceneMatches.length) {
            groups.push({ label: `PIXEL-ART SCENES (${scenes.length})`, items: sceneMatches });
          }

          flatItems = [];
          resultsEl.textContent = "";

          if (!groups.length) {
            const empty = document.createElement("div");
            empty.className = "cmdk-empty micro";
            empty.textContent = this._cmdkLoading ? "LOADING SEARCH INDEX..." : "NO MATCHES FOUND";
            resultsEl.appendChild(empty);
            activeIdx = 0;
            updateCountStatus();
            return;
          }

          groups.forEach((grp) => {
            const head = document.createElement("div");
            head.className = "cmdk-group-label micro";
            head.textContent = grp.label;
            resultsEl.appendChild(head);

            grp.items.forEach((item) => {
              const itemIdx = flatItems.length;
              flatItems.push(item);

              const btn = document.createElement("button");
              btn.type = "button";
              btn.className = item.itemClass ? `cmdk-item ${item.itemClass}` : "cmdk-item";
              btn.setAttribute("role", "option");
              btn.setAttribute("aria-selected", "false");
              btn.dataset.cmdkIdx = String(itemIdx);

              const badge = document.createElement("span");
              badge.className = item.badgeClass ? `cmdk-badge micro ${item.badgeClass}` : "cmdk-badge micro";
              badge.textContent = item.badge;

              const textWrap = document.createElement("span");
              textWrap.className = "cmdk-item-text";

              const titleEl = document.createElement("span");
              titleEl.className = "cmdk-item-title";
              titleEl.textContent = item.title;
              if (item.sectionHeading) {
                const arrow = document.createElement("span");
                arrow.className = "cmdk-section-arrow";
                arrow.textContent = " → ";
                const headingEl = document.createElement("span");
                headingEl.className = "cmdk-section-heading";
                headingEl.textContent = `#${item.sectionHeading}`;
                titleEl.appendChild(arrow);
                titleEl.appendChild(headingEl);
              }
              textWrap.appendChild(titleEl);

              if (item.meta) {
                const metaEl = document.createElement("span");
                metaEl.className = "cmdk-item-meta";
                metaEl.textContent = item.meta;
                textWrap.appendChild(metaEl);
              }

              btn.appendChild(badge);
              btn.appendChild(textWrap);

              btn.addEventListener("mouseenter", () => {
                activeIdx = itemIdx;
                syncActive();
              });
              btn.addEventListener("click", () => executeItem(itemIdx));
              resultsEl.appendChild(btn);
            });
          });

          activeIdx = 0;
          syncActive();
          updateCountStatus();
        };

        const ensureIndexLoaded = () => {
          if (this._cmdkIndex !== null || this._cmdkLoading) return;
          this._cmdkLoading = true;
          updateCountStatus();
          fetch("/search-index.json", { credentials: "same-origin" })
            .then((res) => (res.ok ? res.json() : []))
            .then((data) => {
              this._cmdkIndex = Array.isArray(data) ? data : [];
            })
            .catch(() => {
              this._cmdkIndex = [];
            })
            .then(() => {
              this._cmdkLoading = false;
              if (this.cmdkOpen) renderResults(input.value);
            });
        };

        const openCmdk = () => {
          if (this.cmdkOpen) return;
          lastFocused = document.activeElement;
          this.cmdkOpen = true;
          modal.hidden = false;
          modal.inert = false;
          modal.classList.add("is-open");
          modal.setAttribute("aria-hidden", "false");
          if (trigger) trigger.setAttribute("aria-expanded", "true");
          renderResults(input.value);
          ensureIndexLoaded();
          setTimeout(() => {
            input.focus();
            input.select();
          }, 0);
          tactileAudio.tick(620, 0.022, 0.03);
        };

        const closeCmdk = () => {
          if (!this.cmdkOpen) return;
          this.cmdkOpen = false;
          modal.classList.remove("is-open");
          modal.setAttribute("aria-hidden", "true");
          modal.inert = true;
          modal.hidden = true;
          if (trigger) trigger.setAttribute("aria-expanded", "false");
          if (lastFocused && typeof lastFocused.focus === "function" && document.contains(lastFocused)) {
            try { lastFocused.focus(); } catch (_) {}
          }
          tactileAudio.tick(420, 0.018, 0.025);
        };

        this.openCommandPalette = openCmdk;
        this.closeCommandPalette = closeCmdk;

        if (trigger) {
          trigger.setAttribute("aria-haspopup", "dialog");
          trigger.setAttribute("aria-expanded", "false");
          trigger.addEventListener("click", (e) => {
            e.preventDefault();
            if (this.cmdkOpen) closeCmdk();
            else openCmdk();
          });
        }

        if (closeBtn) closeBtn.addEventListener("click", () => closeCmdk());
        if (backdrop) backdrop.addEventListener("click", () => closeCmdk());
        modal.addEventListener("click", (e) => {
          if (e.target === modal || e.target.closest("[data-cmdk-close]")) closeCmdk();
        });

        input.addEventListener("input", () => renderResults(input.value));
        input.addEventListener("keydown", (e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (flatItems.length) {
              activeIdx = (activeIdx + 1) % flatItems.length;
              syncActive();
            }
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            if (flatItems.length) {
              activeIdx = (activeIdx - 1 + flatItems.length) % flatItems.length;
              syncActive();
            }
          } else if (e.key === "Enter") {
            e.preventDefault();
            executeItem(activeIdx);
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            closeCmdk();
          }
        });

        document.addEventListener("keydown", (e) => {
          if ((e.metaKey || e.ctrlKey) && !e.altKey && String(e.key || "").toLowerCase() === "k") {
            const ae = document.activeElement;
            const isTypingElsewhere = ae && ae !== input && (
              ae.isContentEditable ||
              ae.tagName === "TEXTAREA" ||
              (ae.tagName === "INPUT" && !["range", "button", "checkbox", "radio", "submit"].includes((ae.type || "text").toLowerCase()))
            );
            if (isTypingElsewhere) return;
            e.preventDefault();
            if (this.cmdkOpen) closeCmdk();
            else openCmdk();
            return;
          }
          if (e.key === "Escape" && this.cmdkOpen) {
            e.preventDefault();
            e.stopPropagation();
            closeCmdk();
          }
        });
      },

      renderVisuals() {
        const grid = document.getElementById("visuals-grid");
        if (!grid) return;
        const blips = ((window.SETTEE_DATA && window.SETTEE_DATA.blips) || []).filter(b => b.image);
        grid.innerHTML = blips.map(b => {
          const href = this.safeNavUrl(b.url) || "#";
          const imgSrc = this.proxyBlipThumb(b.image);
          if (!imgSrc) return "";
          return `
          <a class="visual-tile" href="${this.escAttr(href)}" target="_blank" rel="noopener">
            <img src="${this.escAttr(imgSrc)}" alt="" loading="lazy" />
            <span class="micro">${this.escAttr(b.date)}</span>
          </a>
        `;
        }).join("");
      },

      startLivePulses() {
        const lines = [
          "WHOOP // RECOVERY SYNC",
          "YT POLL // CHANNEL IDLE",
          "IN-CAR // TELEMETRY ARMED",
          "FEED // 25 POSTS SYNCED"
        ];
        let tick = 0;
        const render = () => {
          const hhmm = new Date().toTimeString().slice(0, 5);
          const pClock = document.getElementById("pulse-clock");
          const dClock = document.getElementById("drawer-clock");
          if (pClock) pClock.textContent = hhmm;
          if (dClock) dClock.textContent = hhmm;
          const html = [0, 1, 2].map(o => `<div class="pulse-line"><span class="ts">${hhmm}</span><span>${lines[(tick + o) % lines.length]}</span></div>`).join("");
          const hLog = document.getElementById("home-ai-log");
          const dLog = document.getElementById("drawer-ai-log");
          const lLog = document.getElementById("live-ai-log");
          const tSpd = document.getElementById("tel-speed");
          if (hLog) hLog.innerHTML = html;
          if (dLog) dLog.innerHTML = html;
          if (lLog) lLog.innerHTML = html;
          if (tSpd) tSpd.textContent = `${38 + Math.floor(Math.sin(tick * 0.7) * 9)} MPH`;
          tick++;
        };
        render();
        setInterval(render, 3200);
      },

      bindEvents() {
        (document.getElementById("prev-scene-btn") || {}).onclick = () => this.goToScene(this.nextKeptIndex(this.sceneIdx - 1, -1));
        (document.getElementById("next-scene-btn") || {}).onclick = () => this.goToScene(this.nextKeptIndex(this.sceneIdx + 1, 1));
        (document.getElementById("jump-live-btn") || {}).onclick = () => this.goToScene(1);

        // [X] Cut / reject current scene from rotation (if present)
        const cutBtn = document.getElementById("cut-scene-btn");
        if (cutBtn) {
          cutBtn.onclick = () => {
            const cur = SCENES[this.sceneIdx];
            if (this.cutScenes.size < SCENES.length - 1) {
              this.cutScenes.add(cur.id);
              localStorage.setItem("settee_cut_scenes", JSON.stringify([...this.cutScenes]));
              this.updateReviewCount();
              this.goToScene(this.nextKeptIndex(this.sceneIdx + 1, 1));
            }
          };
        }

        // Copy kept/cut scene list (or Alt-click to restore all cuts)
        const copyReviewBtn = document.getElementById("copy-review-btn");
        if (copyReviewBtn) {
          copyReviewBtn.onclick = (e) => {
            if (e.altKey) {
              this.cutScenes.clear();
              localStorage.removeItem("settee_cut_scenes");
              this.updateReviewCount();
              this.goToScene(this.sceneIdx, true);
              return;
            }
            const kept = SCENES.filter(s => !this.cutScenes.has(s.id)).map(s => `#${s.id} ${s.name}`);
            const cut = SCENES.filter(s => this.cutScenes.has(s.id)).map(s => `#${s.id} ${s.name}`);
            const summary = `KEPT:\n${kept.join("\n")}\n\nCUT:\n${cut.join("\n") || "(none)"}`;
            navigator.clipboard?.writeText(summary).catch(() => {});
            copyReviewBtn.textContent = "COPIED!";
            setTimeout(() => this.updateReviewCount(), 1400);
          };
        }

        // Phone Recent Blips bar: toggle + live height offset (zero forced reflow on boot)
        const hbRoot = document.getElementById("mobile-hellobar");
        if (hbRoot) {
          let lastHbH = -1;
          const applyHbH = (h) => {
            const rounded = Math.round(h || 0);
            if (rounded !== lastHbH) {
              lastHbH = rounded;
              document.documentElement.style.setProperty("--mobile-hb-h", `${rounded}px`);
            }
          };
          if (window.ResizeObserver) {
            new ResizeObserver((entries) => {
              const box = entries[0]?.borderBoxSize?.[0];
              applyHbH(box ? box.blockSize : hbRoot.getBoundingClientRect().height);
            }).observe(hbRoot);
          } else {
            requestAnimationFrame(() => applyHbH(hbRoot.getBoundingClientRect().height));
          }
        }
        const hbToggle = document.getElementById("mobile-hellobar-toggle");
        const toggleHb = () => this.setBlipPanel(!this.blipPanelOpen);
        hbToggle.onclick = toggleHb;
        hbToggle.onkeydown = (e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleHb(); }
        };

        // 5 Minimal Static-Blog Title Font Switcher (inside top-middle settings drawer)
        document.querySelectorAll("[data-font-btn]").forEach((btn) => {
          btn.onclick = () => {
            this.titleFont = btn.dataset.fontBtn;
            this.saveSettings();
            this.applySettingsUI();
            const gp = document.getElementById("glide-pill");
            if (gp) gp.classList.remove("visible");
            tactileAudio.tick(640, 0.024, 0.03);
          };
        });

        // Pause/resume scene rotation button (left of burger menu)
        const pauseBtn = document.getElementById("scene-pause-btn");
        if (pauseBtn) {
          pauseBtn.onclick = () => {
            try { pauseBtn.blur(); } catch (_) {}
            if (this.cycleSeconds <= 0) {
              this.cycleSeconds = 60;
              this.scenePaused = false;
            } else {
              this.scenePaused = !this.scenePaused;
            }
            this.saveSettings();
            this.applySettingsUI();
            this.scheduleAutoCycle();
            pauseBtn.blur();
            tactileAudio.tick(this.scenePaused ? 420 : 620, 0.024, 0.03);
          };
        }

        // Body font & color tone testers (inside top-middle settings drawer)
        document.querySelectorAll("[data-body-font]").forEach((btn) => {
          btn.onclick = () => {
            this.bodyFont = btn.dataset.bodyFont;
            this.saveSettings();
            this.applySettingsUI();
            tactileAudio.tick(620, 0.022, 0.028);
          };
        });
        document.querySelectorAll("[data-body-tone]").forEach((btn) => {
          btn.onclick = () => {
            this.bodyTone = btn.dataset.bodyTone;
            this.saveSettings();
            this.applySettingsUI();
            tactileAudio.tick(580, 0.022, 0.028);
          };
        });

        // Wireframe logo style switcher (inside top-middle settings drawer)
        document.querySelectorAll("[data-logo-btn]").forEach((btn) => {
          btn.onclick = () => {
            this.logoStyle = btn.dataset.logoBtn;
            this.saveSettings();
            this.applySettingsUI();
            tactileAudio.tick(640, 0.024, 0.03);
          };
        });

        // Auto-cycle pace selector (inside top-middle settings drawer)
        document.querySelectorAll("[data-cycle-btn]").forEach((btn) => {
          btn.onclick = () => {
            this.cycleSeconds = Number(btn.dataset.cycleBtn);
            this.scenePaused = this.cycleSeconds <= 0;
            this.saveSettings();
            this.applySettingsUI();
            this.scheduleAutoCycle();
            tactileAudio.tick(580, 0.024, 0.03);
          };
        });

        // Transition style selector (inside top-middle settings drawer)
        document.querySelectorAll("[data-tr-btn]").forEach((btn) => {
          btn.onclick = () => {
            this.transitionStyle = btn.dataset.trBtn;
            this.saveSettings();
            this.applySettingsUI();
            tactileAudio.tick(610, 0.024, 0.03);
          };
        });

        // Preview transition immediately
        const testTrBtn = document.getElementById("test-transition-btn");
        if (testTrBtn) {
          testTrBtn.onclick = () => {
            this.goToScene(this.nextKeptIndex(this.sceneIdx + 1, 1), false);
          };
        }

        // Ambient FX toggle (rail + drawer synced + persisted)
        const fxBtn = document.getElementById("fx-toggle-btn");
        const dFxBtn = document.getElementById("drawer-fx-btn");
        const toggleFx = () => {
          this.fxOn = !this.fxOn;
          if (!this.fxOn && this._endBlipJolt) this._endBlipJolt();
          this.saveSettings();
          this.applySettingsUI();
          this.fxEngine.setEnabled(this.fxOn);
          tactileAudio.tick(540, 0.022, 0.03);
        };
        this.toggleFx = toggleFx;
        if (fxBtn) fxBtn.onclick = toggleFx;
        if (dFxBtn) dFxBtn.onclick = toggleFx;

        // Soft Tactile SFX toggle (rail + drawer synced + persisted)
        const sfxBtn = document.getElementById("sfx-toggle-btn");
        const dSfxBtn = document.getElementById("drawer-sfx-btn");
        tactileAudio.onStateChange = () => this.applySfxUI();
        tactileAudio.armListeners();
        const toggleSfx = () => {
          // While LOCKED a click only arms sound (the capture pointerdown already called resume); SFX stays on.
          if (tactileAudio.enabled && tactileAudio.lockedForToggle()) {
            tactileAudio.unlock();
            this.applySfxUI();
            return;
          }
          tactileAudio.enabled = !tactileAudio.enabled;
          this.saveSettings();
          this.applySettingsUI();
          if (tactileAudio.enabled) tactileAudio.tick(680, 0.03, 0.04);
        };
        this.toggleSfx = toggleSfx;
        if (sfxBtn) sfxBtn.onclick = toggleSfx;
        if (dSfxBtn) dSfxBtn.onclick = toggleSfx;

        // Expandable quiet drawer (Looks 01 & 02) + <main> home controls (re-bindable after PJAX)
        this.bindMainEvents();

        // Tone toggle (persisted; guarded if button absent)
        const toneBtn = document.getElementById("tone-toggle-btn");
        const dToneBtn = document.getElementById("drawer-tone-btn");
        const toggleTone = () => {
          this.tone = this.tone === "dark" ? "paper" : "dark";
          this.saveSettings();
          this.applySettingsUI();
          tactileAudio.tick(480, 0.025, 0.03);
        };
        if (toneBtn) toneBtn.onclick = toggleTone;
        if (dToneBtn) dToneBtn.onclick = toggleTone;

        // Restore all cut scenes button (inside top-middle settings drawer)
        const restoreBtn = document.getElementById("drawer-restore-btn");
        if (restoreBtn) {
          restoreBtn.onclick = () => {
            this.cutScenes.clear();
            localStorage.removeItem("settee_cut_scenes");
            this.updateReviewCount();
            this.goToScene(this.sceneIdx, true);
            tactileAudio.tick(660, 0.028, 0.035);
          };
        }

        const modeBtn = document.getElementById("mode-toggle-btn");
        if (modeBtn) {
          modeBtn.onclick = () => {
            this.mode = this.mode === "channels" ? "all" : "channels";
            modeBtn.textContent = this.mode === "channels" ? "CHANNELS" : "ALL-IN-ONE";
            this.updateChannelVisibility();
          };
        }

        const stepBlip = (d) => { this.blipIdx += d; try { this.renderBlip(); } catch (_) {} tactileAudio.tick(500, 0.018, 0.025); };
        this.initPanelSwipe();
        const mPrev = document.getElementById("mobile-blip-prev");
        const mNext = document.getElementById("mobile-blip-next");
        if (mPrev) mPrev.onclick = () => this.stepPanelBlip(-1);
        if (mNext) mNext.onclick = () => this.stepPanelBlip(1);
        this.bindBlipHomeLabel(document.getElementById("mobile-blip-label"));
        this.bindBlipHomeLabel(document.getElementById("mobile-blip-first"));

        // Keep Blipbox relative time fresh every 60s
        setInterval(() => this.renderBlip(), 60000);

        window.addEventListener("keydown", (e) => {
          if (this.cmdkOpen) return;
          const ae = document.activeElement;
          const isTyping = ae && (
            ae.isContentEditable ||
            ae.tagName === "TEXTAREA" ||
            (ae.tagName === "INPUT" && !["range", "button", "checkbox", "radio", "submit"].includes((ae.type || "text").toLowerCase()))
          );
          if (isTyping) return;
          if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && !e.altKey && !e.metaKey && !e.ctrlKey) {
            // Never let focused SomaFM <select> or volume slider hijack scene arrow keys
            if (ae && (ae.id === "soma-channel-select" || ae.id === "soma-vol" || ae.closest?.("#soma-card, #soma-hellobar, #mobile-soma-strip"))) {
              e.preventDefault();
              ae.blur();
            } else if (ae && ae.tagName === "SELECT") {
              return;
            }
            const dir = e.key === "ArrowRight" ? 1 : -1;
            if (this.modalOpen) {
              e.preventDefault();
              this.stepModalBlip(dir);
              return;
            }
            if (this.blipHovered) {
              e.preventDefault();
              stepBlip(dir);
            } else {
              e.preventDefault();
              if (e.repeat) return; // a held key must not fire a scene change on every repeat
              this._sceneHistory = this._sceneHistory || [];
              if (dir === -1 && this._sceneHistory.length > 0) {
                this.goToScene(this._sceneHistory.pop());
              } else {
                this._sceneHistory.push(this.sceneIdx);
                if (this._sceneHistory.length > 40) this._sceneHistory.shift();
                let rand = Math.floor(Math.random() * SCENES.length);
                if (rand === this.sceneIdx && SCENES.length > 1) rand = (rand + 1) % SCENES.length;
                this.goToScene(this.nextKeptIndex(rand, 1));
              }
            }
          }
        });
      },

      bindMainEvents() {
        const stepBlip = (d) => { this.blipIdx += d; try { this.renderBlip(); } catch (_) {} tactileAudio.tick(500, 0.018, 0.025); };
        const drawerBtn = document.getElementById("drawer-toggle-btn");
        const drawer = document.getElementById("chill-drawer");
        if (drawerBtn && drawer) {
          if (drawerBtn && drawer) drawerBtn.onclick = () => {
            const open = drawer.classList.toggle("hidden");
            drawerBtn.textContent = open ? "+ EXPAND" : "− HIDE";
            tactileAudio.tick(open ? 420 : 580, 0.022, 0.03);
          };
        }
        const sPrev = document.getElementById("scene-blip-prev");
        const sNext = document.getElementById("scene-blip-next");
        const sPopout = document.getElementById("scene-blip-popout");
        if (sPrev) sPrev.onclick = () => stepBlip(-1);
        if (sNext) sNext.onclick = () => stepBlip(1);
        if (sPopout) {
          sPopout.onclick = () => {
            const blips = (window.SETTEE_DATA && window.SETTEE_DATA.blips) || [];
            const cur = blips[this.blipIdx] || blips[0];
            if (cur) this.openMediaModal(cur);
          };
        }
        this.bindBlipHomeLabel(document.getElementById("scene-blip-label"));
        this.bindBlipHomeLabel(document.getElementById("scene-blip-first"));

        const dp = document.getElementById("drawer-blip-prev");
        const dn = document.getElementById("drawer-blip-next");
        if (dp) dp.onclick = () => stepBlip(-1);
        if (dn) dn.onclick = () => stepBlip(1);

        const rPrev = document.getElementById("rant-prev");
        const rNext = document.getElementById("rant-next");
        if (rPrev) rPrev.onclick = () => { if (this.rantPage > 0) { this.rantPage--; try { this.renderRantings(); } catch (_) {} } };
        if (rNext) rNext.onclick = () => { this.rantPage++; try { this.renderRantings(); } catch (_) {} };

        document.querySelectorAll("#rant-filters .text-btn").forEach(btn => {
          btn.onclick = () => {
            document.querySelectorAll("#rant-filters .text-btn").forEach(b => b.classList.remove("accent-active"));
            btn.classList.add("accent-active");
            this.rantFilter = btn.dataset.filter;
            this.rantPage = 0;
            try { this.renderRantings(); } catch (_) {}
            tactileAudio.tick(580, 0.02, 0.025);
          };
        });

        const blipCard = document.getElementById("scene-blip-sign");
        this.blipHovered = false;
        if (blipCard) {
          blipCard.onmouseenter = () => { this.blipHovered = true; };
          blipCard.onmouseleave = () => { this.blipHovered = false; };
        }
      }
    };

    app.sfx = tactileAudio; // for small inline page scripts (wish-page.html)
    window.app = app;
    if (document.readyState === "loading") { window.addEventListener("DOMContentLoaded", () => app.init()); } else { app.init(); }
