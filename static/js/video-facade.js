// Video facade: don't ship hls.js up front. Load it on the first interaction
// with an HLS (.m3u8) <video>, then attach and play. Safari uses native HLS.
(function () {
  "use strict";

  var hlsPromise = null;
  function loadHls() {
    if (window.Hls) return Promise.resolve(window.Hls);
    if (hlsPromise) return hlsPromise;
    hlsPromise = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/hls.js@1";
      s.onload = function () { resolve(window.Hls); };
      s.onerror = reject;
      document.head.appendChild(s);
    });
    return hlsPromise;
  }

  function hlsSrc(video) {
    var src = video.getAttribute("src");
    if (!src) {
      var source = video.querySelector(
        "source[type='application/x-mpegURL'], source[type='application/vnd.apple.mpegURL'], source[src$='.m3u8']"
      );
      if (source) src = source.getAttribute("src");
    }
    return (src && src.indexOf(".m3u8") !== -1) ? src : null;
  }

  function initVideo(video, autoplay) {
    if (!video || video.dataset.hlsInit === "1") return;
    var src = hlsSrc(video);
    if (!src) return;

    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.dataset.hlsInit = "1";
      if (!video.getAttribute("src")) video.src = src;
      if (autoplay) { var p = video.play(); if (p) p.catch(function () {}); }
      return;
    }

    loadHls().then(function (Hls) {
      if (Hls && Hls.isSupported()) {
        video.removeAttribute("src");
        var hls = new Hls();
        hls.loadSource(src);
        hls.attachMedia(video);
        video.dataset.hlsInit = "1";
        if (autoplay) {
          hls.on(Hls.Events.MANIFEST_PARSED, function () {
            var p = video.play(); if (p) p.catch(function () {});
          });
        }
      } else {
        video.src = src;
        video.dataset.hlsInit = "1";
        if (autoplay) { var p2 = video.play(); if (p2) p2.catch(function () {}); }
      }
    }).catch(function () {});
  }

  document.addEventListener("click", function (e) {
    var v = e.target.closest ? e.target.closest("video") : null;
    if (v) initVideo(v, true);
  }, true);

  document.addEventListener("play", function (e) {
    if (e.target && e.target.tagName === "VIDEO") initVideo(e.target, false);
  }, true);

  window.__initVideoFacade = initVideo;
})();