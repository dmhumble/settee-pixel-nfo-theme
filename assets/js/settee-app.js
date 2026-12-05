/* Soft, warm, damped Web Audio tactile micro-clicks (on by default, toggle via SFX) */
    const tactileAudio = {
      enabled: true,
      ctx: null,
      tick(freq = 520, dur = 0.022, gainVal = 0.032) {
        if (!this.enabled) return;
        this._tone(freq, freq * 0.55, dur, gainVal, "triangle", 0);
      },
      /* Warm, chill two-note chime when a live Blip arrives */
      chime() {
        this._tone(587.33, 587.33, 0.16, 0.045, "sine", 0);      // D5
        this._tone(880.00, 872.00, 0.28, 0.040, "triangle", 0.11); // A5
      },
      _tone(f1, f2, dur, gainVal, type, delay) {
        try {
          if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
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
      }
    ];

    const app = {
      sceneIdx: 0,
      mode: "channels",
      tone: "dark",
      fxOn: true,
      blipIdx: 0,
      rantPage: 0,
      rantPerPage: 12,
      rantFilter: "all",
      fxEngine: null,
      cutScenes: new Set(JSON.parse(localStorage.getItem("settee_cut_scenes") || "[]")),
      blipPinned: false,
      titleFont: "plex",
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
        this.buildDots();
        try { this.initBlipDragAndPin(); } catch (_) {}
        this.initTopDrawer();
        this.initMediaModal();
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
        const _prevIdx = Number(sessionStorage.getItem("settee_last_idx") ?? -1);
        let _randIdx = Math.floor(Math.random() * SCENES.length);
        if (_randIdx === _prevIdx) _randIdx = (_randIdx + 1) % SCENES.length;
        const _startIdx = this.nextKeptIndex(_randIdx, 1);
        sessionStorage.setItem("settee_last_idx", String(_startIdx));
        this.goToScene(_startIdx, true);
        const _stageEl = document.getElementById("scene-stage");
        if (_stageEl && window.location.pathname !== "/" && window.location.pathname !== "/index.html") {
          _stageEl.classList.add("is-home-link");
          _stageEl.title = "Back to sett.ee home";
          _stageEl.addEventListener("click", (ev) => { if (!ev.target.closest("button, a")) window.location.href = "/"; });
        }
        this.scheduleAutoCycle();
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
          if (saved.transitionStyle && saved.transitionStyle !== "blinds") {
            this.transitionStyle = saved.transitionStyle;
          }
        } catch (_) {}
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches && !localStorage.getItem("settee_settings")) {
          this.cycleSeconds = 0;
        }
        document.documentElement.setAttribute("data-title-font", this.titleFont);
        document.documentElement.setAttribute("data-body-font", this.bodyFont);
        document.documentElement.setAttribute("data-body-tone", this.bodyTone);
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
            transitionStyle: this.transitionStyle
          }));
        } catch (_) {}
      },

      applySettingsUI() {
        const fontLabels = { plex: "PLEX", dmsans: "DM SANS", geist: "GEIST", newsreader: "NEWSREADER", instrument: "INSTRUMENT" };
        document.documentElement.setAttribute("data-title-font", this.titleFont);
        document.documentElement.setAttribute("data-body-font", this.bodyFont);
        document.documentElement.setAttribute("data-body-tone", this.bodyTone);
        const fLabel = document.getElementById("settings-font-current");
        if (fLabel) fLabel.textContent = fontLabels[this.titleFont] || this.titleFont.toUpperCase();
        document.querySelectorAll("[data-font-btn]").forEach(b => b.classList.toggle("active", b.dataset.fontBtn === this.titleFont));
        document.querySelectorAll("[data-body-font]").forEach(b => b.classList.toggle("active", b.dataset.bodyFont === this.bodyFont));
        document.querySelectorAll("[data-body-tone]").forEach(b => b.classList.toggle("active", b.dataset.bodyTone === this.bodyTone));
        const bStat = document.getElementById("settings-body-status");
        if (bStat) bStat.textContent = `${this.bodyFont.toUpperCase()} / ${this.bodyTone.toUpperCase()}`;
        document.querySelectorAll("[data-logo-btn]").forEach(b => b.classList.toggle("active", b.dataset.logoBtn === String(this.logoStyle)));
        const lStat = document.getElementById("settings-logo-status");
        if (lStat) lStat.textContent = this.logoStyle === "auto" ? "AUTO" : `0${Number(this.logoStyle) + 1}`;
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
      },

      initTopDrawer() {
        const root = document.getElementById("top-drawer-root");
        const handle = document.getElementById("top-drawer-handle");
        const backdrop = document.getElementById("top-drawer-backdrop");
        const closeBtn = document.getElementById("top-drawer-close");
        const setOpen = (open) => {
          this.drawerOpen = open;
          root.classList.toggle("is-open", open);
          root.setAttribute("aria-hidden", open ? "false" : "true");
          handle.setAttribute("aria-expanded", open ? "true" : "false");
          tactileAudio.tick(open ? 560 : 420, 0.024, 0.03);
        };
        handle.onclick = () => setOpen(!this.drawerOpen);
        backdrop.onclick = () => setOpen(false);
        closeBtn.onclick = () => setOpen(false);
        window.addEventListener("keydown", (e) => {
          if (e.key === "Escape" && this.drawerOpen) setOpen(false);
        });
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
          if (document.hidden || this.modalOpen || document.querySelector(".scene-blip-sign.is-dragging")) {
            this.scheduleAutoCycle();
            return;
          }
          const next = this.nextKeptIndex(this.sceneIdx + 1, 1);
          if (next !== this.sceneIdx) {
            this.goToScene(next, false, true);
          } else {
            this.scheduleAutoCycle();
          }
        }, this.cycleSeconds * 1000);
      },

      runCanvasTransition(style) {
        const canvas = document.getElementById("transition-canvas");
        if (!canvas) return;
        cancelAnimationFrame(this.transitionRaf);
        const rect = canvas.parentElement.getBoundingClientRect();
        const w = Math.max(240, Math.round(rect.width / 3));
        const h = Math.max(100, Math.round(rect.height / 3));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent-2").trim() || "#5ce1e6";
        const accentMain = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#ff4fa3";

        if (style === "doom") {
          // Authentic DOOM random-walk vertical column melt (ported from bladecollectivedemoscene pool.js)
          const cols = Math.min(72, Math.max(32, Math.round(w / 8)));
          const colW = w / cols;
          const delays = [Math.random() * 0.22];
          for (let c = 1; c < cols; c++) {
            delays.push(Math.min(0.28, Math.max(0, delays[c - 1] + 0.035 * (Math.floor(Math.random() * 3) - 1))));
          }
          const hPrev = document.getElementById("header-backdrop-prev");
          const start = performance.now();
          const dur = 1150;
          const step = (now) => {
            const p = Math.min(1, (now - start) / dur);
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
        const start = performance.now();
        const dur = 1750;
        const baseStep = 14;
        const cols = Math.ceil(w / baseStep);
        const rows = Math.ceil(h / baseStep);
        const jitter = Array.from({ length: cols * rows }, () => (Math.random() - 0.5) * 0.14);

        const step = (now) => {
          const rawP = Math.min(1, (now - start) / dur);
          // Smooth sine ease-in-out
          const p = 0.5 - 0.5 * Math.cos(rawP * Math.PI);
          ctx.clearRect(0, 0, w, h);

          // Wave front travels gently across X from -0.25 to 1.25
          const waveCenter = -0.22 + p * 1.44;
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
              ctx.fillRect(cx, cy, pxSize, pxSize);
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

      /* Draggable + Pinnable Blipbox (no-op when docked in Transmedia column) */
      initBlipDragAndPin() {
        if (!document.getElementById("scene-blip-sign") || !document.getElementById("blip-drag-handle")) return;
        const stage = document.getElementById("scene-stage");
        const box = document.getElementById("scene-blip-sign");
        const handle = document.getElementById("blip-drag-handle");
        const pinBtn = document.getElementById("blip-pin-btn");
        const coordsEl = document.getElementById("blip-coords");
        if (!stage || !box || !handle || !pinBtn) return;

        const saved = JSON.parse(localStorage.getItem("settee_blip_pin") || "null");
        if (saved && typeof saved.xPct === "number" && typeof saved.yPct === "number") {
          box.style.left = `${saved.xPct}%`;
          box.style.top = `${saved.yPct}%`;
          this.blipPinned = true;
          pinBtn.textContent = "[PINNED]";
          pinBtn.style.color = "var(--accent-2)";
        }

        let dragging = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;

        handle.addEventListener("pointerdown", (e) => {
          if (e.target.closest("button")) return;
          dragging = true;
          box.classList.add("is-dragging");
          handle.setPointerCapture(e.pointerId);
          const sRect = stage.getBoundingClientRect();
          const bRect = box.getBoundingClientRect();
          origLeft = bRect.left - sRect.left;
          origTop = bRect.top - sRect.top;
          startX = e.clientX;
          startY = e.clientY;
          coordsEl.style.display = "inline";
        });

        handle.addEventListener("pointermove", (e) => {
          if (!dragging) return;
          const sRect = stage.getBoundingClientRect();
          const bRect = box.getBoundingClientRect();
          const nx = Math.max(12, Math.min(sRect.width - bRect.width - 12, origLeft + (e.clientX - startX)));
          const ny = Math.max(12, Math.min(sRect.height - bRect.height - 12, origTop + (e.clientY - startY)));
          const xPct = Math.round((nx / sRect.width) * 100);
          const yPct = Math.round((ny / sRect.height) * 100);
          box.style.left = `${xPct}%`;
          box.style.top = `${yPct}%`;
          coordsEl.textContent = `${xPct}%/${yPct}%`;
        });

        const endDrag = () => {
          if (!dragging) return;
          dragging = false;
          box.classList.remove("is-dragging");
          setTimeout(() => { coordsEl.style.display = "none"; }, 1200);
          if (this.blipPinned) savePin();
        };
        handle.addEventListener("pointerup", endDrag);
        handle.addEventListener("pointercancel", endDrag);

        const savePin = () => {
          const sRect = stage.getBoundingClientRect();
          const bRect = box.getBoundingClientRect();
          const xPct = Math.round(((bRect.left - sRect.left) / sRect.width) * 100);
          const yPct = Math.round(((bRect.top - sRect.top) / sRect.height) * 100);
          localStorage.setItem("settee_blip_pin", JSON.stringify({ xPct, yPct }));
        };

        pinBtn.onclick = () => {
          this.blipPinned = !this.blipPinned;
          if (this.blipPinned) {
            savePin();
            pinBtn.textContent = "[PINNED]";
            pinBtn.style.color = "var(--accent-2)";
          } else {
            localStorage.removeItem("settee_blip_pin");
            box.style.left = "";
            box.style.top = "";
            pinBtn.textContent = "[PIN]";
            pinBtn.style.color = "#b8c2d6";
          }
          tactileAudio.tick(620, 0.025, 0.03);
        };
      },

      buildDots() {
        const wrap = document.getElementById("scene-dots");
        wrap.innerHTML = "";
        SCENES.forEach((s, i) => {
          const btn = document.createElement("button");
          btn.className = "scene-dot";
          btn.title = `${s.id} // ${s.name}`;
          btn.onclick = () => this.goToScene(i);
          wrap.appendChild(btn);
        });
      },

      goToScene(idx, instant = false, fromAuto = false) {
        const prevScene = SCENES[this.sceneIdx] || SCENES[0];
        this.sceneIdx = (idx + SCENES.length) % SCENES.length;
        const s = SCENES[this.sceneIdx];
        if (!instant && !fromAuto) tactileAudio.tick(340, 0.035, 0.04);

        const root = document.documentElement.style;
        root.setProperty("--tr-from", prevScene.accent);
        root.setProperty("--tr-to", s.accent);
        root.setProperty("--accent", s.accent);
        root.setProperty("--accent-2", s.accent2);
        document.documentElement.setAttribute("data-scene", s.id);
        (document.getElementById("scene-blip-label") || {}).textContent = s.blipLabel || ":: RECENT BLIPS";

        // Dual-layer high-detail pixel-art header + complementary footer transitions
        const stage = document.getElementById("scene-stage");
        const hPrev = document.getElementById("header-backdrop-prev");
        const hBg = document.getElementById("header-backdrop");
        const fBg = document.getElementById("footer-backdrop");
        const hFx = document.getElementById("header-fx");
        const base = s.slug;
        const srcset = [
          `${window.SETTEE_SCENE_CDN}/${base}-1440w.webp 1440w`,
          `${window.SETTEE_SCENE_CDN}/${base}-2880w.webp 2880w`,
          `${window.SETTEE_SCENE_CDN}/${base}-3840w.webp 3840w`
        ].join(", ");
        const fallback = `${window.SETTEE_SCENE_CDN}/${base}-2880w.webp`;

        const trClasses = ["is-transitioning", "tr-doom", "tr-crossfade", "tr-scanline", "tr-vhs", "tr-pixel"];
        stage.classList.remove(...trClasses);
        clearTimeout(this.transitionTimer);

        if (!instant && hBg.src) {
          const styles = ["doom", "pixel", "crossfade", "scanline", "vhs"];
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
            }, 480);

            if (["pixel", "doom"].includes(chosen)) {
              this.runCanvasTransition(chosen);
            }

            fBg.classList.add("fade-out");
            setTimeout(() => {
              if (this._trReqId !== reqId) return;
              fBg.srcset = srcset;
              fBg.src = fallback;
              fBg.classList.remove("fade-out");
            }, 340);

            this.transitionTimer = setTimeout(() => {
              stage.classList.remove(...trClasses);
            }, 1900);
          };

          if (pre.decode) {
            pre.decode().then(runTransition, runTransition);
          } else {
            pre.onload = runTransition;
            pre.onerror = runTransition;
          }
        } else {
          hBg.srcset = srcset; hBg.src = fallback;
          fBg.srcset = srcset; fBg.src = fallback;
          this.fxEngine.setScene(s);
        }

        document.getElementById("scene-num").textContent = `#${s.id}/${String(SCENES.length).padStart(2, "0")}`;
        document.getElementById("scene-name").textContent = s.name;
        const cornerBadge = document.getElementById("scene-corner-badge");
        if (cornerBadge) cornerBadge.innerHTML = `<strong style="color:var(--accent);">#${s.id}</strong> <span>${s.name}</span>`;
        document.getElementById("footer-scene-tag").textContent = s.footerTag;

        document.querySelectorAll(".scene-dot").forEach((d, i) => {
          d.classList.toggle("active", i === this.sceneIdx);
          d.style.opacity = this.cutScenes.has(SCENES[i].id) ? "0.22" : "1";
        });
        this.updateChannelVisibility();
        if (!instant) this.scheduleAutoCycle();
      },

      applyLogoStyle() {
        const el = document.getElementById("site-wire-logo");
        if (!el) return;
        const idx = this.logoStyle === "auto" ? (this.sceneIdx % 6) : Number(this.logoStyle || 0);
        el.setAttribute("data-logo-style", String(idx));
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

      renderRantings() {
        const all = (window.SETTEE_DATA && window.SETTEE_DATA.rantings) || [];
        const filtered = this.rantFilter === "all"
          ? all
          : all.filter(r => (r.media || []).includes(this.rantFilter));

        const totalPages = Math.max(1, Math.ceil(filtered.length / this.rantPerPage));
        this.rantPage = Math.min(this.rantPage, totalPages - 1);

        const slice = filtered.slice(this.rantPage * this.rantPerPage, (this.rantPage + 1) * this.rantPerPage);
        const container = document.getElementById("rant-list");
        if (!container) return;

        if (!slice.length) {
          container.innerHTML = `<div class="micro" style="color:var(--muted);">NO MATCHING POSTS</div>`;
          document.getElementById("rant-page-info").textContent = `1 / 1`;
          return;
        }

        const groups = [];
        const byMonth = new Map();
        slice.forEach((r, idx) => {
          const raw = (r.date || "2026").split("//")[0].trim();
          const m = raw.match(/([A-Za-z]{3,})\s+(\d{4})/);
          const monthKey = m ? `${m[1].toUpperCase()} ${m[2]}` : raw.toUpperCase();
          if (!byMonth.has(monthKey)) {
            const g = { month: monthKey, posts: [] };
            byMonth.set(monthKey, g);
            groups.push(g);
          }
          byMonth.get(monthKey).posts.push({ ...r, _fxType: idx % 3, _num: String(this.rantPage * this.rantPerPage + idx + 1).padStart(2, "0") });
        });

        container.innerHTML = groups.map(g => `
          <div class="month-group">
            <div class="month-heading micro">${g.month}</div>
            <ul class="post-list">
              ${g.posts.map(r => {
                const lowerTitle = r.title.toLowerCase();
                const safeTitle = lowerTitle.replace(/"/g, "&quot;");
                return `
                  <li class="post-row">
                    <a class="post-title-link" href="${r.url}" title="${safeTitle}" data-original="${safeTitle}" data-fx="${r._fxType}">
                      <span class="post-title-text">${lowerTitle}</span>
                    </a>
                  </li>
                `;
              }).join("")}
            </ul>
          </div>
        `).join("");

        this.attachTitleInteractions(container);
        document.getElementById("rant-page-info").textContent = `${this.rantPage + 1} / ${totalPages}`;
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
          const orig = (el.dataset.original || textEl.textContent).toLowerCase();
          const fxType = Number(el.dataset.fx || 0);
          let rafId = null;

          el.addEventListener("mouseenter", () => {
            // 1. Glide the magnetic pill smoothly behind this row
            const stageRect = stage.getBoundingClientRect();
            const rowRect = el.getBoundingClientRect();
            pill.style.transform = `translateY(${rowRect.top - stageRect.top}px)`;
            pill.style.height = `${rowRect.height}px`;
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

      renderBlip() {
        const blips = (window.SETTEE_DATA && window.SETTEE_DATA.blips) || [];
        if (!blips.length) return;
        this.blipIdx = (this.blipIdx + blips.length) % blips.length;
        const b = blips[this.blipIdx];

        const text = (b.text || "(visual blip)").slice(0, 300).toLowerCase();
        const counterText = `${this.blipIdx + 1}/${blips.length}`;
        const cleanDate = (b.date || "2026").split("//")[0].trim().toUpperCase();
        const ago = this.formatTimeAgo(b.timestamp || b.date);
        const dateLine = ago && ago !== cleanDate ? `${cleanDate} · ${ago}` : cleanDate;

        // Full-width media ABOVE text (supports image, video, youtube, spotify -> opens slick lightbox modal!)
        const m = b.media || (b.image ? { type: "IMG", thumb: b.image, src: b.image, url: b.url } : null);
        let mediaHtml = "";
        if (m && (m.thumb || m.src)) {
          const kind = (m.type || "IMG").toUpperCase();
          const isPlayable = ["YT", "YOUTUBE", "VID", "VIDEO", "SPOTIFY"].includes(kind);
          const expandText = isPlayable ? "▶ PLAY" : "⤢ VIEW";
          mediaHtml = `
            <button type="button" class="blip-media-slot" data-open-blip-modal="true" title="Open ${kind} preview">
              <img src="${m.thumb || m.src}" alt="" loading="lazy" />
              <span class="blip-media-badge micro">${kind}</span>
              <span class="blip-media-expand micro">${expandText}</span>
            </button>
          `;
        }

        // Desktop Recent Blips (left column top)
        if (!document.getElementById("scene-blip-counter")) return;
        document.getElementById("scene-blip-counter").textContent = counterText;
        document.getElementById("scene-blip-text").textContent = text;
        document.getElementById("scene-blip-date").textContent = dateLine;
        const desktopMediaEl = document.getElementById("scene-blip-media");
        desktopMediaEl.innerHTML = mediaHtml;

        // Mobile / Tablet HelloBar Push-Down Recent Blips
        document.getElementById("mobile-hb-ago").textContent = ago || "BLIP";
        document.getElementById("mobile-hb-preview").textContent = text;
        document.getElementById("mobile-blip-counter").textContent = counterText;
        document.getElementById("mobile-blip-text").textContent = text;
        document.getElementById("mobile-blip-date").textContent = dateLine;
        const mobileMediaEl = document.getElementById("mobile-blip-media");
        mobileMediaEl.innerHTML = mediaHtml;

        // Bind modal click on rendered media slots
        [desktopMediaEl, mobileMediaEl].forEach((wrap) => {
          const btn = wrap.querySelector("[data-open-blip-modal]");
          if (btn) btn.onclick = () => this.openMediaModal(b);
        });

        // Exact per-post crosspost URLs
        const cp = b.crossposts || {};
        const links = [];
        if (cp.x)    links.push(`<a href="${cp.x}" target="_blank" rel="noopener" title="View exact post on X">X</a>`);
        if (cp.bsky) links.push(`<a href="${cp.bsky}" target="_blank" rel="noopener" title="View exact post on Bluesky">BSKY</a>`);
        if (cp.hive) links.push(`<a href="${cp.hive}" target="_blank" rel="noopener" title="View exact post on Hive">HIVE</a>`);
        if (b.url)   links.push(`<a href="${b.url}" target="_blank" rel="noopener" title="Permalink on sett.ee">SETT.EE</a>`);
        const linksHtml = links.join("");

        document.getElementById("scene-blip-crossposts").innerHTML = linksHtml;
        document.getElementById("mobile-blip-crossposts").innerHTML = linksHtml;

        const preview = document.getElementById("chill-blip-preview");
        if (preview) preview.textContent = text;
      },

      initMediaModal() {
        const modal = document.getElementById("media-modal");
        const backdrop = document.getElementById("media-modal-backdrop");
        const closeBtn = document.getElementById("media-modal-close");
        if (!modal) return;
        backdrop.onclick = () => this.closeMediaModal();
        closeBtn.onclick = () => this.closeMediaModal();
        window.addEventListener("keydown", (e) => {
          if (e.key === "Escape" && this.modalOpen) this.closeMediaModal();
        });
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

      openMediaModal(b) {
        const modal = document.getElementById("media-modal");
        const stage = document.getElementById("media-modal-stage");
        if (!modal || !stage) return;

        const m = b.media || (b.image ? { type: "IMG", thumb: b.image, src: b.image, url: b.url } : null);
        if (!m) return;

        const url = m.src || m.url || b.url || "";
        const rawType = (m.type || "").toUpperCase();
        const ytId = this.parseYouTubeId(url);
        const spotifyEmbed = this.parseSpotifyEmbed(url);
        const isVideoFile = /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url) || rawType === "VID" || rawType === "VIDEO";

        const dialog = modal.querySelector(".media-modal-dialog");
        if (dialog) dialog.classList.remove("is-wide", "is-spotify");

        let kindLabel = rawType || "IMAGE";
        stage.innerHTML = "";

        if (ytId) {
          kindLabel = "YOUTUBE";
          if (dialog) dialog.classList.add("is-wide");
          stage.innerHTML = `<iframe class="media-modal-embed" src="https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen title="YouTube video"></iframe>`;
        } else if (spotifyEmbed) {
          kindLabel = "SPOTIFY";
          if (dialog) dialog.classList.add("is-spotify");
          stage.innerHTML = `<iframe class="media-modal-embed is-spotify" src="${spotifyEmbed}" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" title="Spotify player"></iframe>`;
        } else if (isVideoFile && /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url)) {
          kindLabel = "VIDEO";
          if (dialog) dialog.classList.add("is-wide");
          stage.innerHTML = `<video src="${url}" poster="${m.thumb || ""}" controls autoplay playsinline></video>`;
        } else {
          kindLabel = rawType === "YT" ? "YOUTUBE" : (rawType || "IMAGE");
          stage.innerHTML = `<img src="${m.src || m.thumb}" alt="" />`;
        }

        document.getElementById("media-modal-type").textContent = kindLabel;
        document.getElementById("media-modal-date").textContent = (b.date || "").split("//")[0].trim().toUpperCase();
        document.getElementById("media-modal-caption").textContent = (b.text || "").toLowerCase();

        const srcLink = document.getElementById("media-modal-source");
        const targetHref = m.url || b.url || m.src || m.thumb || "#";
        srcLink.href = targetHref;
        srcLink.textContent = ytId || rawType === "YT" ? "WATCH ON YOUTUBE ↗"
          : spotifyEmbed ? "OPEN IN SPOTIFY ↗"
          : "OPEN SOURCE ↗";

        const cp = b.crossposts || {};
        const links = [];
        if (cp.x)    links.push(`<a href="${cp.x}" target="_blank" rel="noopener">X</a>`);
        if (cp.bsky) links.push(`<a href="${cp.bsky}" target="_blank" rel="noopener">BSKY</a>`);
        if (cp.hive) links.push(`<a href="${cp.hive}" target="_blank" rel="noopener">HIVE</a>`);
        if (b.url)   links.push(`<a href="${b.url}" target="_blank" rel="noopener">SETT.EE</a>`);
        document.getElementById("media-modal-crossposts").innerHTML = links.join("");

        this.modalOpen = true;
        modal.classList.add("is-open");
        modal.setAttribute("aria-hidden", "false");
        tactileAudio.tick(620, 0.025, 0.032);
      },

      closeMediaModal() {
        const modal = document.getElementById("media-modal");
        const stage = document.getElementById("media-modal-stage");
        if (!modal) return;
        this.modalOpen = false;
        modal.classList.remove("is-open");
        modal.setAttribute("aria-hidden", "true");
        setTimeout(() => {
          if (!this.modalOpen && stage) stage.innerHTML = "";
        }, 260);
        tactileAudio.tick(420, 0.02, 0.028);
      },

      pushLiveBlip(newBlip) {
        if (!window.SETTEE_DATA) window.SETTEE_DATA = { blips: [], rantings: [] };
        const key = newBlip.id || newBlip.url;
        if (key && window.SETTEE_DATA.blips.some((b) => (b.id && b.id === key) || (b.url && b.url === key))) return;
        window.SETTEE_DATA.blips.unshift(newBlip);
        window.SETTEE_DATA.blips = window.SETTEE_DATA.blips.slice(0, 25);
        this.blipIdx = 0;
        try { this.renderBlip(); } catch (_) {}
        try { this.renderVisuals(); } catch (_) {}
        const sign = document.getElementById("scene-blip-sign");
        if (sign) {
          sign.classList.add("blip-flash");
          setTimeout(() => sign.classList.remove("blip-flash"), 950);
        }
        tactileAudio.chime();
      },

      async hydrateLiveBlips(workerEndpoint) {
        try {
          const res = await fetch(`${workerEndpoint}/api/blips`, { cache: "no-store" });
          if (!res.ok) return;
          const live = await res.json();
          if (!Array.isArray(live) || !live.length) return;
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
          this.blipIdx = 0;
          try { this.renderBlip(); } catch (_) {}
          try { this.renderVisuals(); } catch (_) {}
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
                if (msg && msg.type === "blip" && msg.blip) onBlip(msg.blip);
              } catch (_) {}
            });
            ws.addEventListener("close", () => {
              clearInterval(pingTimer);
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

      renderVisuals() {
        const blips = ((window.SETTEE_DATA && window.SETTEE_DATA.blips) || []).filter(b => b.image);
        const vg = document.getElementById("visuals-grid"); if (!vg) return;
        vg.innerHTML = blips.map(b => `
          <a class="visual-tile" href="${b.url}" target="_blank" rel="noopener">
            <img src="${b.image}" alt="" loading="lazy" />
            <span class="micro">${b.date}</span>
          </a>
        `).join("");
      },

      startLivePulses() {
        const lines = [
          "WHOOP 89% // BRIEFING OK",
          "YT POLL // CHANNEL IDLE",
          "IN-CAR // TELEMETRY ARMED",
          "FEED // 25 POSTS SYNCED"
        ];
        let tick = 0;
        const render = () => {
          const hhmm = new Date().toTimeString().slice(0, 5);
          const pc = document.getElementById("pulse-clock"); if (!pc) return;
          pc.textContent = hhmm;
          document.getElementById("drawer-clock").textContent = hhmm;
          const html = [0, 1, 2].map(o => `<div class="pulse-line"><span class="ts">${hhmm}</span><span>${lines[(tick + o) % lines.length]}</span></div>`).join("");
          document.getElementById("home-ai-log").innerHTML = html;
          document.getElementById("drawer-ai-log").innerHTML = html;
          document.getElementById("live-ai-log").innerHTML = html;
          document.getElementById("tel-speed").textContent = `${38 + Math.floor(Math.sin(tick * 0.7) * 9)} MPH`;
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
        (document.getElementById("copy-review-btn") || {}).onclick = (e) => {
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
          const btn = document.getElementById("copy-review-btn");
          btn.textContent = "COPIED!";
          setTimeout(() => this.updateReviewCount(), 1400);
        };

        // Mobile HelloBar push-down toggle
        const hbToggle = document.getElementById("mobile-hellobar-toggle");
        const hbPanel = document.getElementById("mobile-hellobar-panel");
        const hbCaret = document.getElementById("mobile-hb-caret");
        hbToggle.onclick = () => {
          const hidden = hbPanel.classList.toggle("hidden");
          hbCaret.textContent = hidden ? "OPEN v" : "CLOSE ^";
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
            if (this.cycleSeconds <= 0) {
              this.cycleSeconds = 14;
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

        // Ambient FX toggle (rail + drawer synced)
        const fxBtn = document.getElementById("fx-toggle-btn");
        const dFxBtn = document.getElementById("drawer-fx-btn");
        const toggleFx = () => {
          this.fxOn = !this.fxOn;
          const label = this.fxOn ? "FX:ON" : "FX:OFF";
          fxBtn.textContent = label;
          fxBtn.classList.toggle("accent-active", this.fxOn);
          if (dFxBtn) dFxBtn.textContent = label;
          document.getElementById("scene-stage").classList.toggle("fx-off", !this.fxOn);
          this.fxEngine.setEnabled(this.fxOn);
          tactileAudio.tick(540, 0.022, 0.03);
        };
        fxBtn.onclick = toggleFx;
        if (dFxBtn) dFxBtn.onclick = toggleFx;

        // Soft Tactile SFX toggle (rail + drawer synced)
        const sfxBtn = document.getElementById("sfx-toggle-btn");
        const dSfxBtn = document.getElementById("drawer-sfx-btn");
        const toggleSfx = () => {
          tactileAudio.enabled = !tactileAudio.enabled;
          const label = tactileAudio.enabled ? "SFX:ON" : "SFX:OFF";
          sfxBtn.textContent = label;
          sfxBtn.classList.toggle("accent-active", tactileAudio.enabled);
          if (dSfxBtn) dSfxBtn.textContent = label;
          if (tactileAudio.enabled) tactileAudio.tick(680, 0.03, 0.04);
        };
        sfxBtn.onclick = toggleSfx;
        if (dSfxBtn) dSfxBtn.onclick = toggleSfx;

        // Expandable quiet drawer (Looks 01 & 02)
        const drawerBtn = document.getElementById("drawer-toggle-btn");
        const drawer = document.getElementById("chill-drawer");
        if (drawerBtn && drawer) drawerBtn.onclick = () => {
          const open = drawer.classList.toggle("hidden");
          drawerBtn.textContent = open ? "+ EXPAND" : "− HIDE";
          tactileAudio.tick(open ? 420 : 580, 0.022, 0.03);
        };

        // Tone toggle (always dark mode; guarded if removed)
        const toneBtn = document.getElementById("tone-toggle-btn");
        const dToneBtn = document.getElementById("drawer-tone-btn");
        const toggleTone = () => {
          this.tone = this.tone === "dark" ? "paper" : "dark";
          document.documentElement.setAttribute("data-tone", this.tone);
          const label = this.tone === "dark" ? "DARK" : "PAPER";
          if (toneBtn) toneBtn.textContent = label;
          if (dToneBtn) dToneBtn.textContent = label;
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
        (document.getElementById("scene-blip-prev") || {}).onclick = () => stepBlip(-1);
        (document.getElementById("scene-blip-next") || {}).onclick = () => stepBlip(1);
        (document.getElementById("mobile-blip-prev") || {}).onclick = () => stepBlip(-1);
        (document.getElementById("mobile-blip-next") || {}).onclick = () => stepBlip(1);
        (document.getElementById("simulate-blip-btn") || {}).onclick = () => {
          const now = new Date();
          this.pushLiveBlip({
            date: now.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase(),
            timestamp: now,
            media: { type: "YT", thumb: `${window.SETTEE_SCENE_CDN}/02-overpass-1440w.webp`, url: "https://youtube.com/@r3wind" },
            text: "just went live from the car — midnight rain on the overpass. pushed live via cloudflare worker sse with warm chime + exact crosspost links.",
            url: "https://sett.ee/",
            crossposts: {
              x: "https://x.com/philcampbell/status/example",
              bsky: "https://bsky.app/profile/sett.ee/post/example",
              hive: "https://hive.blog/@teamhumble/example-blip"
            }
          });
        };

        // Keep Blipbox relative time fresh every 60s
        setInterval(() => this.renderBlip(), 60000);
        const dp = document.getElementById("drawer-blip-prev");
        const dn = document.getElementById("drawer-blip-next");
        if (dp) dp.onclick = () => stepBlip(-1);
        if (dn) dn.onclick = () => stepBlip(1);

        (document.getElementById("rant-prev") || {}).onclick = () => { if (this.rantPage > 0) { this.rantPage--; try { this.renderRantings(); } catch (_) {} } };
        (document.getElementById("rant-next") || {}).onclick = () => { this.rantPage++; try { this.renderRantings(); } catch (_) {} };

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
          blipCard.addEventListener("mouseenter", () => { this.blipHovered = true; });
          blipCard.addEventListener("mouseleave", () => { this.blipHovered = false; });
        }

        window.addEventListener("keydown", (e) => {
          if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            const dir = e.key === "ArrowRight" ? 1 : -1;
            if (this.modalOpen) {
              const blips = (window.SETTEE_DATA && window.SETTEE_DATA.blips) || [];
              if (!blips.length) return;
              this.blipIdx = (this.blipIdx + dir + blips.length) % blips.length;
              try { try { this.renderBlip(); } catch (_) {} } catch (_) {}
              const nextB = blips[this.blipIdx];
              if (nextB && (nextB.media || nextB.image)) {
                this.openMediaModal(nextB);
              } else if (nextB) {
                // Show text-only blip inside modal cleanly
                const stage = document.getElementById("media-modal-stage");
                if (stage) stage.innerHTML = `<div style="padding:36px 28px;max-width:520px;font-size:17px;line-height:1.65;color:var(--text);">${(nextB.text || "").toLowerCase()}</div>`;
                const mt = document.getElementById("media-modal-type");
                if (mt) mt.textContent = "BLIP";
                const md = document.getElementById("media-modal-date");
                if (md) md.textContent = (nextB.date || "").split("//")[0].trim().toUpperCase();
                const mc = document.getElementById("media-modal-caption");
                if (mc) mc.textContent = "";
              }
              return;
            }
            if (this.blipHovered) {
              stepBlip(dir);
            } else {
              this.goToScene(this.nextKeptIndex(this.sceneIdx + dir, dir));
            }
          }
        });
      }
    };

    window.app = app;
    if (document.readyState === "loading") { window.addEventListener("DOMContentLoaded", () => app.init()); } else { app.init(); }
