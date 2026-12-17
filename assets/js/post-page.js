(function () {
  // Clean up previous post-page listeners on PJAX navigation
  if (typeof window.__setteePostCleanup === "function") {
    try { window.__setteePostCleanup(); } catch (_) {}
    window.__setteePostCleanup = null;
  }

  var cleanups = [];
  window.__setteePostCleanup = function () {
    cleanups.forEach(function (fn) {
      try { fn(); } catch (_) {}
    });
    cleanups = [];
  };

  var prose = document.getElementById("post-prose-body");
  var toc = document.getElementById("post-toc-nav");
  var article = document.getElementById("post-article-root");
  var progressFill = document.getElementById("post-read-progress-fill");

  // 1. Hydrate SSR Reading TOC (from Hugo .Fragments.Headings) or build fallback chapter rail
  if (prose && toc) {
    var conv = document.getElementById("post-conversation");
    var convHeading = document.getElementById("post-conversation-heading") || conv;

    var bindTocScrollSpy = function (links, targets) {
      if (!links.length) return;
      if (!links.some(function (l) { return l.classList.contains("active"); })) {
        links[0].classList.add("active");
      }
      if ("IntersectionObserver" in window && targets.length) {
        var obs = new IntersectionObserver(function (entries) {
          entries.forEach(function (e) {
            if (e.isIntersecting) {
              var id = e.target.id === "post-conversation-heading" ? "post-conversation" : e.target.id;
              links.forEach(function (l) {
                l.classList.toggle("active", l.getAttribute("href") === "#" + id);
              });
            }
          });
        }, { rootMargin: "-14% 0px -70% 0px" });
        targets.forEach(function (t) { obs.observe(t); });
        cleanups.push(function () { obs.disconnect(); });
      }
    };

    if (toc.getAttribute("data-ssr-toc") === "1") {
      var ssrLinks = Array.prototype.slice.call(toc.querySelectorAll("a.post-toc-link"));
      var ssrTargets = [];
      ssrLinks.forEach(function (a) {
        var href = a.getAttribute("href") || "";
        var id = href.charAt(0) === "#" ? href.slice(1) : "";
        var target = (id === "post-conversation" && convHeading) ? convHeading : (id ? document.getElementById(id) : null);
        if (target) {
          ssrTargets.push(target);
          var onTocClick = function (ev) {
            ev.preventDefault();
            target.scrollIntoView({ behavior: "smooth", block: "start" });
            history.replaceState(null, "", "#" + id);
          };
          a.addEventListener("click", onTocClick);
          cleanups.push(function () { a.removeEventListener("click", onTocClick); });
        }
      });
      bindTocScrollSpy(ssrLinks, ssrTargets);
    } else {
      toc.textContent = "";
      var targets = Array.prototype.slice.call(prose.querySelectorAll("h2, h3"));

      if (!targets.length) {
        // Fallback: detect standalone <p><strong>Section</strong></p> pseudo-headings
        var paras = Array.prototype.slice.call(prose.querySelectorAll(":scope > p"));
        paras.forEach(function (p) {
          if (p.children.length === 1 && p.children[0].tagName === "STRONG") {
            var txt = (p.textContent || "").trim();
            if (txt.length >= 3 && txt.length <= 80 && !p.querySelector("a")) {
              targets.push(p);
            }
          }
        });
      }

      if (targets.length) {
        var label = document.createElement("div");
        label.className = "post-toc-label micro";
        label.textContent = "CHAPTERS";
        toc.appendChild(label);

        targets.forEach(function (el, i) {
          if (!el.id) el.id = "sec-" + i;
          var a = document.createElement("a");
          a.href = "#" + el.id;
          a.textContent = (el.textContent || "").trim().toLowerCase();
          a.className = "post-toc-link" + (el.tagName === "H3" ? " is-sub" : "");
          a.addEventListener("click", function (ev) {
            ev.preventDefault();
            el.scrollIntoView({ behavior: "smooth", block: "start" });
            history.replaceState(null, "", "#" + el.id);
          });
          toc.appendChild(a);
        });

        if (conv && convHeading) {
          var convTocLink = document.createElement("a");
          convTocLink.href = "#post-conversation";
          convTocLink.textContent = "conversation";
          convTocLink.className = "post-toc-link";
          convTocLink.setAttribute("data-toc-conv", "1");
          convTocLink.hidden = conv.hidden;
          convTocLink.addEventListener("click", function (ev) {
            ev.preventDefault();
            convHeading.scrollIntoView({ behavior: "smooth", block: "start" });
            history.replaceState(null, "", "#post-conversation");
          });
          toc.appendChild(convTocLink);
          targets.push(convHeading);
        }

        var links = Array.prototype.slice.call(toc.querySelectorAll("a.post-toc-link"));
        bindTocScrollSpy(links, targets);
      } else {
        // Graceful fallback when post has no sections/headings
        var topLink = document.createElement("a");
        topLink.href = "#post-article-root";
        topLink.textContent = "dispatch";
        topLink.className = "post-toc-link active";
        topLink.addEventListener("click", function (ev) {
          ev.preventDefault();
          window.scrollTo({ top: 0, behavior: "smooth" });
          history.replaceState(null, "", "#post-article-root");
        });
        toc.appendChild(topLink);

        if (conv && convHeading) {
          var convLink = document.createElement("a");
          convLink.href = "#post-conversation";
          convLink.textContent = "conversation";
          convLink.className = "post-toc-link";
          convLink.setAttribute("data-toc-conv", "1");
          convLink.hidden = conv.hidden;
          convLink.addEventListener("click", function (ev) {
            ev.preventDefault();
            convHeading.scrollIntoView({ behavior: "smooth", block: "start" });
            history.replaceState(null, "", "#post-conversation");
          });
          toc.appendChild(convLink);
        } else {
          var note = document.createElement("div");
          note.className = "post-toc-empty micro";
          note.textContent = "SINGLE DISPATCH";
          toc.appendChild(note);
        }
      }
    }
  }

  // 2. Reading progress bar inside sticky rail
  if (article && progressFill) {
    var updateProgress = function () {
      var rect = article.getBoundingClientRect();
      var total = Math.max(1, article.offsetHeight - window.innerHeight * 0.65);
      var scrolled = Math.min(total, Math.max(0, -rect.top));
      progressFill.style.width = ((scrolled / total) * 100).toFixed(1) + "%";
    };
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress, { passive: true });
    cleanups.push(function () {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    });
    updateProgress();
  }

  // 3. Minimal hairline audio post player (hydrated from live worker /api/audio/map)
  var audioSlot = document.getElementById("post-audio-slot");
  var workerBase = (window.SETTEE_LIVE_WORKER || "").replace(/\/+$/, "");
  if (audioSlot && workerBase && typeof window.fetch === "function") {
    var normPath = function (p) {
      var s = String(p || "").trim();
      if (!s) return "";
      if (s.charAt(0) !== "/") s = "/" + s;
      s = s.replace(/\/+$/, "");
      return s || "/";
    };

    var fmtTime = function (sec) {
      if (!isFinite(sec) || sec < 0) sec = 0;
      var total = Math.floor(sec);
      var m = Math.floor(total / 60);
      var s = total % 60;
      return m + ":" + (s < 10 ? "0" : "") + s;
    };

    var lookupEntry = function (mapObj, raw) {
      if (!mapObj || typeof mapObj !== "object") return null;
      var norm = normPath(raw);
      var normLower = norm.toLowerCase();
      var candidates = [raw, norm, norm + "/", normLower, normLower + "/"];
      for (var i = 0; i < candidates.length; i++) {
        var c = candidates[i];
        if (c && Object.prototype.hasOwnProperty.call(mapObj, c) && mapObj[c] && mapObj[c].file) {
          return mapObj[c];
        }
      }
      var keys = Object.keys(mapObj);
      for (var k = 0; k < keys.length; k++) {
        if (normPath(keys[k]).toLowerCase() === normLower && mapObj[keys[k]] && mapObj[keys[k]].file) {
          return mapObj[keys[k]];
        }
      }
      return null;
    };

    var mountPlayer = function (entry) {
      var cleanFile = String(entry.file).replace(/^\/+/, "");
      var audioSrc = workerBase + "/audio/" + cleanFile + "?v=" + encodeURIComponent(String(entry.bytes || 1));
      var knownDuration = Number(entry.seconds) || 0;
      var isSeeking = false;
      var pendingSeekPct = null;

      var bar = document.createElement("div");
      bar.className = "post-audio-bar";
      bar.setAttribute("role", "region");
      bar.setAttribute("aria-label", "Audio version of this post");

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "post-audio-btn";
      btn.setAttribute("aria-label", "Play audio");
      btn.setAttribute("aria-pressed", "false");
      btn.innerHTML =
        '<svg class="post-audio-icon post-audio-icon-play" viewBox="0 0 10 10" width="10" height="10" aria-hidden="true" shape-rendering="crispEdges"><polygon points="2,1 9,5 2,9" fill="currentColor"/></svg>' +
        '<svg class="post-audio-icon post-audio-icon-pause" viewBox="0 0 10 10" width="10" height="10" aria-hidden="true" shape-rendering="crispEdges"><rect x="2" y="1" width="2" height="8" fill="currentColor"/><rect x="6" y="1" width="2" height="8" fill="currentColor"/></svg>';

      var trackWrap = document.createElement("div");
      trackWrap.className = "post-audio-track-wrap";

      var seek = document.createElement("input");
      seek.type = "range";
      seek.className = "post-audio-seek";
      seek.min = "0";
      seek.max = "1000";
      seek.step = "1";
      seek.value = "0";
      seek.setAttribute("aria-label", "Seek audio");
      seek.style.setProperty("--seek-pct", "0%");
      trackWrap.appendChild(seek);

      var timeEl = document.createElement("span");
      timeEl.className = "post-audio-time";
      timeEl.textContent = "0:00 / " + fmtTime(knownDuration);

      var labelEl = document.createElement("span");
      labelEl.className = "post-audio-label micro";
      labelEl.title = "Listen \u00b7 AI clone of Phil's voice";
      var labelFull = document.createElement("span");
      labelFull.className = "post-audio-label-full";
      labelFull.textContent = "LISTEN \u00b7 AI CLONE OF PHIL'S VOICE";
      var labelShort = document.createElement("span");
      labelShort.className = "post-audio-label-short";
      labelShort.textContent = "PHIL AI";
      labelEl.appendChild(labelFull);
      labelEl.appendChild(labelShort);

      var audio = document.createElement("audio");
      audio.preload = "none";
      audio.src = audioSrc;

      var syncUI = function (cur, dur) {
        var d = dur > 0 ? dur : knownDuration;
        var pct = d > 0 ? Math.min(100, Math.max(0, (cur / d) * 100)) : 0;
        seek.value = String(Math.round(pct * 10));
        seek.style.setProperty("--seek-pct", pct.toFixed(2) + "%");
        timeEl.textContent = fmtTime(cur) + " / " + fmtTime(d);
      };

      btn.addEventListener("click", function () {
        if (audio.paused) {
          var p = audio.play();
          if (p && typeof p.catch === "function") p.catch(function () {});
        } else {
          audio.pause();
        }
      });

      audio.addEventListener("play", function () {
        bar.classList.add("is-playing");
        btn.setAttribute("aria-label", "Pause audio");
        btn.setAttribute("aria-pressed", "true");
      });

      audio.addEventListener("pause", function () {
        bar.classList.remove("is-playing");
        btn.setAttribute("aria-label", "Play audio");
        btn.setAttribute("aria-pressed", "false");
      });

      audio.addEventListener("ended", function () {
        bar.classList.remove("is-playing");
        btn.setAttribute("aria-label", "Play audio");
        btn.setAttribute("aria-pressed", "false");
        syncUI(knownDuration, knownDuration);
      });

      var onMeta = function () {
        if (isFinite(audio.duration) && audio.duration > 0) {
          knownDuration = audio.duration;
          if (pendingSeekPct !== null) {
            audio.currentTime = pendingSeekPct * knownDuration;
            pendingSeekPct = null;
          }
          if (!isSeeking) syncUI(audio.currentTime || 0, knownDuration);
        }
      };
      audio.addEventListener("loadedmetadata", onMeta);
      audio.addEventListener("durationchange", onMeta);

      audio.addEventListener("timeupdate", function () {
        if (!isSeeking) {
          syncUI(audio.currentTime || 0, isFinite(audio.duration) ? audio.duration : knownDuration);
        }
      });

      seek.addEventListener("pointerdown", function () { isSeeking = true; });
      seek.addEventListener("pointerup", function () { isSeeking = false; });
      seek.addEventListener("blur", function () { isSeeking = false; });

      seek.addEventListener("input", function () {
        isSeeking = true;
        var pct = Number(seek.value) / 1000;
        seek.style.setProperty("--seek-pct", (pct * 100).toFixed(2) + "%");
        timeEl.textContent = fmtTime(pct * knownDuration) + " / " + fmtTime(knownDuration);
      });

      seek.addEventListener("change", function () {
        var pct = Number(seek.value) / 1000;
        isSeeking = false;
        if (isFinite(audio.duration) && audio.duration > 0) {
          audio.currentTime = pct * audio.duration;
        } else {
          pendingSeekPct = pct;
          audio.load();
        }
      });

      bar.appendChild(btn);
      bar.appendChild(trackWrap);
      bar.appendChild(timeEl);
      bar.appendChild(labelEl);
      bar.appendChild(audio);

      audioSlot.textContent = "";
      audioSlot.appendChild(bar);
      audioSlot.hidden = false;
    };

    var rawPath = audioSlot.getAttribute("data-post-path") || window.location.pathname || "";
    window.fetch(workerBase + "/api/audio/map", { credentials: "omit" })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        if (!data || typeof data !== "object") return;
        var sourceMap = (data.map && typeof data.map === "object")
          ? data.map
          : ((data.posts && typeof data.posts === "object") ? data.posts : data);
        var entry = lookupEntry(sourceMap, rawPath);
        if (entry && entry.file) mountPlayer(entry);
      })
      .catch(function () {});
  }

  // 4. Related / More Signals deck switcher (RELATED | SAME MONTH | SAME MEDIA | RANDOM | LATEST)
  var relWrap = document.getElementById("post-related-signals");
  var relGrid = document.getElementById("related-card-grid");
  var relSw = document.getElementById("related-switcher");

  var initRelated = function (relData) {
    var hasPool = relData && Array.isArray(relData.items) && relData.items.length > 0;
    var hasSeed = relData && Array.isArray(relData.relatedItems) && relData.relatedItems.length > 0;
    if (!relGrid || !relSw || (!hasPool && !hasSeed)) return;
    window.SETTEE_RELATED = relData;

    var esc = function (s) {
      return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    };
    var pickList = function (mode) {
      var all = Array.isArray(relData.items) ? relData.items : [];
      var list = [];
      if (mode === "related") {
        list = Array.isArray(relData.relatedItems) ? relData.relatedItems.slice() : [];
      } else if (mode === "month") {
        list = all.filter(function (x) { return x.month === relData.curMonth; });
      } else if (mode === "media") {
        list = all.filter(function (x) { return x.mType === relData.curMedia; });
      } else if (mode === "random") {
        list = all.slice();
        for (var i = list.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var tmp = list[i]; list[i] = list[j]; list[j] = tmp;
        }
      } else {
        list = all.slice();
      }
      return list.slice(0, 9);
    };
    var renderRel = function (mode) {
      var tabs = relSw.querySelectorAll("[data-rel-mode]");
      tabs.forEach(function (t) {
        var on = t.getAttribute("data-rel-mode") === mode;
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-selected", on ? "true" : "false");
      });
      var items = pickList(mode);
      if (!items.length) {
        relGrid.innerHTML = '<div class="micro" style="color:var(--muted);padding:14px 0;">no matching dispatches in this filter — try random or latest.</div>';
        return;
      }
      var safeUrl = function (u) {
        var s = String(u || "").trim();
        return /^(\/(?!\/)|https?:\/\/)/i.test(s) ? s : "";
      };
      var conciseSummary = function (rawText, rawTitle, max) {
        var s = String(rawText || "").replace(/https?:\/\/\S+/gi, "").replace(/\s+/g, " ").trim();
        var t = String(rawTitle || "").replace(/\s+/g, " ").trim();
        if (t && s.toLowerCase().indexOf(t.toLowerCase()) === 0) {
          s = s.slice(t.length).replace(/^[\s:\-\u2013\u2014.,!?;]+/, "").trim();
        }
        if (s.length > max) {
          var cut = s.slice(0, max);
          var sp = cut.lastIndexOf(" ");
          s = (sp > 48 ? cut.slice(0, sp) : cut).replace(/[\s,.;:\-]+$/, "") + "\u2026";
        }
        return s;
      };
      relGrid.innerHTML = items.map(function (it) {
        var itemUrl = safeUrl(it.url) || "#";
        var safeThumb = safeUrl(it.mThumb);
        var safeSrc = safeUrl(it.mSrc);
        var hasMedia = it.mType && it.mType !== "TEXT" && (safeSrc || safeThumb);
        var isPlayable = ["VIDEO", "YOUTUBE", "SPOTIFY", "AUDIO"].indexOf(it.mType) !== -1;
        var cap = it.title || it.text || "";
        var mediaHtml = "";
        if (hasMedia) {
          var inner = safeThumb
            ? '<img src="' + esc(safeThumb) + '" alt="" loading="lazy" decoding="async" />'
            : '<div class="blip-media-placeholder micro" style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;min-height:90px;background:linear-gradient(135deg,rgba(20,28,42,0.95),rgba(11,14,20,0.98));color:var(--accent-2);letter-spacing:0.14em;">▶ ' + esc(it.mType) + '</div>';
          mediaHtml = '<button type="button" class="blip-media-slot archive-media-slot" data-open-archive-modal="true"'
            + ' data-media-type="' + esc(it.mType) + '"'
            + ' data-media-src="' + esc(safeSrc) + '"'
            + ' data-media-thumb="' + esc(safeThumb) + '"'
            + ' data-media-url="' + esc(itemUrl) + '"'
            + ' data-media-date="' + esc(it.date) + '"'
            + ' data-media-caption="' + esc(cap) + '"'
            + ' title="Open ' + esc(it.mType) + ' in modal">'
            + inner
            + '<span class="blip-media-badge micro">' + esc(it.mType) + '</span>'
            + '<span class="blip-media-expand micro">' + (isPlayable ? '▶ PLAY' : '⤢ VIEW') + '</span>'
            + '</button>';
        }
        var summary = conciseSummary(it.text, it.title, hasMedia ? 92 : 430);
        var titleHtml = it.title ? '<h3 class="archive-card-title"><a href="' + esc(itemUrl) + '">' + esc(it.title.toLowerCase()) + '</a></h3>' : '';
        var bodyHtml = summary ? '<p class="archive-card-body">' + esc(summary.toLowerCase()) + '</p>' : '';
        return '<article class="archive-card related-card' + (hasMedia ? '' : ' is-text') + '"><div class="related-card-top">'
          + '<div class="related-card-meta"><time class="micro archive-card-date">' + esc(it.date) + '</time>'
          + '<a href="' + esc(itemUrl) + '" class="related-card-open micro">OPEN <svg viewBox="0 0 10 10" width="14" height="14" aria-hidden="true" focusable="false"><path d="M2 8 8 2M3.5 2H8v4.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></a></div>'
          + mediaHtml + titleHtml + bodyHtml
          + '</div></article>';
      }).join("");
      if (window.app && typeof window.app.initDitherThumbFallbacks === "function") {
        window.app.initDitherThumbFallbacks();
      }
    };
    relSw.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-rel-mode]");
      if (!btn) return;
      renderRel(btn.getAttribute("data-rel-mode"));
    });
    // Smart default: RELATED if >= 2 semantic matches, else SAME MEDIA if >= 2 on media posts, else SAME MONTH, else LATEST
    var defaultMode = (pickList("related").length >= 2) ? "related"
      : ((relData.curMedia !== "TEXT" && pickList("media").length >= 2) ? "media"
        : (pickList("month").length >= 2 ? "month" : "latest"));
    renderRel(defaultMode);
  };

  if (relWrap && relGrid && relSw) {
    var relUrl = relWrap.getAttribute("data-related-url") || "";
    var curUrl = relWrap.getAttribute("data-cur-url") || "";
    var curMonth = relWrap.getAttribute("data-cur-month") || "";
    var curMedia = relWrap.getAttribute("data-cur-media") || "TEXT";
    var relatedSeed = [];
    var seedEl = document.getElementById("post-related-seed");
    if (seedEl) {
      try {
        var parsedSeed = JSON.parse(seedEl.textContent || "[]");
        if (Array.isArray(parsedSeed)) {
          relatedSeed = parsedSeed.filter(function (it) { return it && it.url !== curUrl; }).slice(0, 9);
        }
      } catch (_) {}
    }

    if (relUrl && typeof window.fetch === "function") {
      var cache = window.__setteeRelatedPoolCache || (window.__setteeRelatedPoolCache = {});
      var loadPool = cache[relUrl]
        ? Promise.resolve(cache[relUrl])
        : window.fetch(relUrl, { credentials: "same-origin" })
            .then(function (r) { return r.ok ? r.json() : []; })
            .then(function (arr) {
              var safe = Array.isArray(arr) ? arr : [];
              cache[relUrl] = safe;
              return safe;
            })
            .catch(function () { return []; });

      loadPool.then(function (pool) {
        var filtered = pool.filter(function (it) { return it && it.url !== curUrl; }).slice(0, 80);
        initRelated({ curMonth: curMonth, curMedia: curMedia, items: filtered, relatedItems: relatedSeed });
      });
    } else if (window.SETTEE_RELATED && Array.isArray(window.SETTEE_RELATED.items)) {
      initRelated({
        curMonth: curMonth,
        curMedia: curMedia,
        items: window.SETTEE_RELATED.items,
        relatedItems: relatedSeed
      });
    } else if (relatedSeed.length) {
      initRelated({ curMonth: curMonth, curMedia: curMedia, items: relatedSeed, relatedItems: relatedSeed });
    }
  }

  // 5. Post AI bar: [data-copy-md] fetches index.md twin and copies Markdown to clipboard
  var copyTextToClipboard = function (text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(text).catch(function () {
        return fallbackCopy(text);
      });
    }
    return fallbackCopy(text);
  };

  var fallbackCopy = function (text) {
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.top = "-9999px";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, ta.value.length);
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        if (ok) resolve();
        else reject(new Error("execCommand copy failed"));
      } catch (err) {
        reject(err);
      }
    });
  };

  var aiMenus = Array.prototype.slice.call(document.querySelectorAll(".post-ai-menu"));
  if (aiMenus.length) {
    var onDocClick = function (e) {
      aiMenus.forEach(function (m) {
        if (m.open && !m.contains(e.target)) m.open = false;
      });
    };
    var onDocKey = function (e) {
      if (e.key !== "Escape") return;
      aiMenus.forEach(function (m) {
        if (m.open) m.open = false;
      });
    };
    document.addEventListener("click", onDocClick);
    document.addEventListener("keydown", onDocKey);
    cleanups.push(function () {
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("keydown", onDocKey);
    });
  }

  var copyMdBtns = Array.prototype.slice.call(document.querySelectorAll("[data-copy-md]"));
  copyMdBtns.forEach(function (btn) {
    var defaultLabel = (btn.getAttribute("data-default-label") || btn.textContent || "COPY MD").trim();
    btn.setAttribute("data-default-label", defaultLabel);
    var resetTimer = null;
    var busy = false;

    var onClick = function () {
      if (busy) return;
      var mdUrl = btn.getAttribute("data-copy-md") || "";
      if (!mdUrl || typeof window.fetch !== "function") return;
      busy = true;
      btn.setAttribute("aria-busy", "true");
      btn.textContent = "COPYING...";
      if (resetTimer) {
        clearTimeout(resetTimer);
        resetTimer = null;
      }

      window.fetch(mdUrl, { credentials: "same-origin" })
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.text();
        })
        .then(function (mdText) {
          return copyTextToClipboard(mdText);
        })
        .then(function () {
          btn.classList.add("is-copied");
          btn.textContent = "COPIED \u2713";
        })
        .catch(function () {
          btn.classList.remove("is-copied");
          btn.textContent = "COPY FAILED";
        })
        .then(function () {
          busy = false;
          btn.removeAttribute("aria-busy");
          resetTimer = setTimeout(function () {
            btn.classList.remove("is-copied");
            btn.textContent = defaultLabel;
            resetTimer = null;
          }, 1800);
        });
    };

    btn.addEventListener("click", onClick);
    cleanups.push(function () {
      btn.removeEventListener("click", onClick);
      if (resetTimer) {
        clearTimeout(resetTimer);
        resetTimer = null;
      }
    });
  });

  // 6. Live new-blip toast when Recent Blips card is scrolled out of view
  var blipToast = document.getElementById("post-blip-toast");
  var blipToastJump = document.getElementById("post-blip-toast-jump");
  var blipToastClose = document.getElementById("post-blip-toast-close");
  if (blipToast && blipToastJump) {
    var isBlipCardOutOfView = function () {
      var card = document.querySelector(".post-rail-left .blip-column-card, .post-rail-left #scene-blip-sign");
      if (card && card.offsetParent !== null) {
        return card.getBoundingClientRect().bottom < 32;
      }
      return window.scrollY > 240;
    };

    var hideBlipToast = function () {
      blipToast.classList.remove("is-visible");
      blipToast.hidden = true;
    };

    var showBlipToast = function (detail) {
      var preview = detail && typeof detail.text === "string"
        ? detail.text.replace(/\s+/g, " ").trim().slice(0, 80)
        : "";
      blipToastJump.title = preview ? "New blip: " + preview : "Jump to Recent Blips at top";
      blipToast.hidden = false;
      window.requestAnimationFrame(function () {
        if (!blipToast.hidden) blipToast.classList.add("is-visible");
      });
    };

    var onNewBlip = function (ev) {
      if (!isBlipCardOutOfView()) return;
      showBlipToast(ev && ev.detail ? ev.detail : null);
    };

    var onToastScroll = function () {
      if (!blipToast.hidden && !isBlipCardOutOfView()) {
        hideBlipToast();
      }
    };

    var onJumpClick = function () {
      hideBlipToast();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };

    var onCloseClick = function (ev) {
      ev.stopPropagation();
      hideBlipToast();
    };

    window.addEventListener("settee:new-blip", onNewBlip);
    window.addEventListener("scroll", onToastScroll, { passive: true });
    blipToastJump.addEventListener("click", onJumpClick);
    if (blipToastClose) blipToastClose.addEventListener("click", onCloseClick);

    cleanups.push(function () {
      window.removeEventListener("settee:new-blip", onNewBlip);
      window.removeEventListener("scroll", onToastScroll);
      blipToastJump.removeEventListener("click", onJumpClick);
      if (blipToastClose) blipToastClose.removeEventListener("click", onCloseClick);
      hideBlipToast();
    });
  }

  // 7. Hydrate AI Usage & WHOOP cards after PJAX navigation into a post page
  if (typeof window.initAiUsageCard === "function") {
    try { window.initAiUsageCard(); } catch (_) {}
  }
  if (typeof window.initWhoopCard === "function") {
    try { window.initWhoopCard(); } catch (_) {}
  }

  // 8. Replies from Micro.blog, drawn by us (post-replies.js). The section stays hidden
  // until at least one reply arrives; a 404, a network error, bad JSON or zero replies
  // leave it hidden and quiet. Fetched only when the section comes near the screen.
  var repliesSection = document.getElementById("post-conversation");
  var repliesSlot = repliesSection && repliesSection.querySelector(".post-replies-slot");
  var repliesPermalink = repliesSection && repliesSection.getAttribute("data-permalink");
  if (repliesSlot && repliesPermalink && typeof fetch === "function") {
    var Replies = require("./post-replies.js");
    var repliesCtl = typeof AbortController === "function" ? new AbortController() : null;
    var repliesTimer = 0;
    var repliesStarted = false;
    var loadReplies = function () {
      if (repliesStarted) return;
      repliesStarted = true;
      if (repliesCtl) repliesTimer = setTimeout(function () { repliesCtl.abort(); }, 8000);
      fetch(Replies.feedUrl(repliesPermalink), { credentials: "omit", signal: repliesCtl ? repliesCtl.signal : undefined })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (feed) {
          if (!repliesSection.isConnected) return;
          var block = Replies.renderReplies(feed, document);
          if (!block) return;
          repliesSlot.textContent = "";
          repliesSlot.appendChild(block);
          repliesSection.hidden = false;
          document.querySelectorAll("[data-toc-conv]").forEach(function (l) { l.hidden = false; });
        })
        .catch(function () {})
        .then(function () { clearTimeout(repliesTimer); });
    };
    if ("IntersectionObserver" in window) {
      // The hidden section has no box, so watch a 1px marker placed just before it.
      var repliesMark = document.createElement("div");
      repliesMark.setAttribute("aria-hidden", "true");
      repliesMark.style.height = "1px"; // a box with no height is never reported as on screen
      repliesSection.parentNode.insertBefore(repliesMark, repliesSection);
      var repliesObs = new IntersectionObserver(function (entries) {
        if (entries.some(function (e) { return e.isIntersecting; })) {
          repliesObs.disconnect();
          repliesMark.remove();
          loadReplies();
        }
        // Huge top margin: a jump past the marker (End key, a link) counts too, not only scrolling onto it.
      }, { rootMargin: "100000px 0px 800px 0px" });
      repliesObs.observe(repliesMark);
      cleanups.push(function () { repliesObs.disconnect(); repliesMark.remove(); });
    } else {
      loadReplies();
    }
    cleanups.push(function () {
      clearTimeout(repliesTimer);
      if (repliesCtl) repliesCtl.abort();
    });
  }
})();
