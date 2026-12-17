// Replies under a post, drawn by us from Micro.blog's public JSON feed
// (conversation.js?url=...&format=jsonfeed, no login, CORS *). Replaces the old
// <script src="https://micro.blog/conversation.js"> so no outside code runs on the page.
// Reply text is written by strangers: it is parsed with DOMParser (inert, nothing runs
// or loads) and rebuilt from a short list of allowed tags; it never touches innerHTML.
(function () {
  var MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  // Tags we keep. Anything else is dropped but its text stays.
  var KEEP = { P: 1, BR: 1, A: 1, EM: 1, STRONG: 1, CODE: 1, BLOCKQUOTE: 1 };
  // Tags whose content is code or media, not reply text: dropped with everything inside.
  var DROP = { SCRIPT: 1, STYLE: 1, TEMPLATE: 1, NOSCRIPT: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, SVG: 1, MATH: 1, HEAD: 1, TITLE: 1, IMG: 1, VIDEO: 1, AUDIO: 1, PICTURE: 1, CANVAS: 1, FORM: 1, SELECT: 1, TEXTAREA: 1 };
  var MAX_DEPTH = 24;
  var MAX_REPLIES = 100;

  // Only http(s) addresses; returns the normalised address or "".
  function safeHttpUrl(value) {
    if (typeof value !== "string" || !value) return "";
    try {
      var u = new URL(value);
      return (u.protocol === "http:" || u.protocol === "https:") ? u.href : "";
    } catch (_) {
      return "";
    }
  }

  // Avatars load straight from the page, so https only.
  function safeAvatarUrl(value) {
    var u = safeHttpUrl(value);
    return u.indexOf("https:") === 0 ? u : "";
  }

  function feedUrl(permalink) {
    return "https://micro.blog/conversation.js?url=" + encodeURIComponent(permalink) + "&format=jsonfeed";
  }

  // Same look as the rest of the site: "13 DEC 2026".
  function formatDate(iso) {
    var d = new Date(iso);
    if (typeof iso !== "string" || isNaN(d.getTime())) return "";
    var day = d.getDate();
    return (day < 10 ? "0" : "") + day + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
  }

  // The usable replies in a feed (oldest first, as Micro.blog sends them). [] for anything odd.
  function replyItems(feed) {
    if (!feed || typeof feed !== "object" || !Array.isArray(feed.items)) return [];
    return feed.items.filter(function (it) {
      return it && typeof it === "object" && typeof it.content_html === "string" && it.content_html.trim() !== "";
    }).slice(0, MAX_REPLIES);
  }

  function authorName(author) {
    if (!author || typeof author !== "object") return "someone";
    if (typeof author.name === "string" && author.name.trim()) return author.name.trim();
    var mb = author._microblog;
    if (mb && typeof mb.username === "string" && mb.username.trim()) return "@" + mb.username.trim();
    return "someone";
  }

  // Copy the allowed parts of `src`'s children into `out` (a node of the page's document).
  function copyClean(src, out, doc, depth) {
    var kids = src.childNodes;
    for (var i = 0; i < kids.length; i++) {
      var n = kids[i];
      if (n.nodeType === 3) {
        out.appendChild(doc.createTextNode(n.nodeValue));
        continue;
      }
      if (n.nodeType !== 1) continue;
      var tag = String(n.nodeName).toUpperCase();
      if (DROP[tag]) continue;
      if (depth >= MAX_DEPTH) {
        out.appendChild(doc.createTextNode(n.textContent || ""));
        continue;
      }
      if (!KEEP[tag]) {
        copyClean(n, out, doc, depth + 1);
        continue;
      }
      if (tag === "A") {
        var href = safeHttpUrl(n.getAttribute("href"));
        if (!href) {
          copyClean(n, out, doc, depth + 1);
          continue;
        }
        var a = doc.createElement("a");
        a.href = href;
        a.target = "_blank";
        a.rel = "noopener nofollow ugc";
        copyClean(n, a, doc, depth + 1);
        out.appendChild(a);
        continue;
      }
      var el = doc.createElement(tag.toLowerCase());
      if (tag !== "BR") copyClean(n, el, doc, depth + 1);
      out.appendChild(el);
    }
  }

  // Stranger-written HTML -> a safe DocumentFragment for `doc`.
  function cleanHtml(html, doc) {
    var frag = doc.createDocumentFragment();
    var parsed = new DOMParser().parseFromString(String(html || ""), "text/html");
    if (parsed && parsed.body) copyClean(parsed.body, frag, doc, 0);
    return frag;
  }

  function outLink(doc, href, className) {
    var a = doc.createElement("a");
    a.className = className;
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener nofollow ugc";
    return a;
  }

  // Build the replies block for a feed. Returns null when there is nothing to show.
  function renderReplies(feed, doc) {
    var items = replyItems(feed);
    if (!items.length) return null;
    var wrap = doc.createDocumentFragment();
    var list = doc.createElement("ol");
    list.className = "post-replies-list";
    items.forEach(function (it) {
      var li = doc.createElement("li");
      li.className = "post-reply";
      var head = doc.createElement("div");
      head.className = "post-reply-head";

      var author = it.author || {};
      var avatar = safeAvatarUrl(author.avatar);
      if (avatar) {
        var img = doc.createElement("img");
        img.className = "post-reply-avatar";
        img.src = avatar;
        img.alt = "";
        img.width = 28;
        img.height = 28;
        img.loading = "lazy";
        img.decoding = "async";
        img.referrerPolicy = "no-referrer";
        head.appendChild(img);
      }

      var name = authorName(author);
      var authorUrl = safeHttpUrl(author.url);
      var nameEl = authorUrl ? outLink(doc, authorUrl, "post-reply-name") : doc.createElement("span");
      if (!authorUrl) nameEl.className = "post-reply-name";
      nameEl.textContent = name;
      head.appendChild(nameEl);

      var when = formatDate(it.date_published);
      if (when) {
        var replyUrl = safeHttpUrl(it.url);
        var dateEl = replyUrl ? outLink(doc, replyUrl, "post-reply-date micro") : doc.createElement("span");
        if (!replyUrl) dateEl.className = "post-reply-date micro";
        var t = doc.createElement("time");
        t.dateTime = it.date_published;
        t.textContent = when;
        dateEl.appendChild(t);
        head.appendChild(dateEl);
      }

      var text = doc.createElement("div");
      text.className = "post-reply-text";
      text.appendChild(cleanHtml(it.content_html, doc));

      li.appendChild(head);
      li.appendChild(text);
      list.appendChild(li);
    });
    wrap.appendChild(list);

    var home = safeHttpUrl(feed.home_page_url);
    if (home) {
      var more = outLink(doc, home, "post-replies-more micro");
      more.textContent = "REPLY ON MICRO.BLOG ↗";
      wrap.appendChild(more);
    }
    return wrap;
  }

  var api = {
    safeHttpUrl: safeHttpUrl,
    safeAvatarUrl: safeAvatarUrl,
    feedUrl: feedUrl,
    formatDate: formatDate,
    replyItems: replyItems,
    authorName: authorName,
    cleanHtml: cleanHtml,
    renderReplies: renderReplies
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.SetteeReplies = api;
})();
