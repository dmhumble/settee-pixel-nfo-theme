/* AI Usage & Cost Sidebar Card (live.sett.ee/api/ai-usage: the sum of both Macs, refreshed four times a day)
 * Lazy-loads on first expand so collapsed default adds zero network overhead.
 * No data (Worker unreachable or nothing synced yet): the card says so and shows no numbers.
 */
(function () {
  "use strict";

  let cachedData = null;
  let fetchPromise = null;

  function fmtInt(n) {
    const v = Number(n || 0);
    if (!Number.isFinite(v)) return "0";
    if (v >= 1_000_000) return (v / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
    if (v >= 10_000) return (v / 1_000).toFixed(1).replace(/\.0$/, "") + "K";
    return v.toLocaleString("en-US");
  }

  function fmtTokens(n) {
    const v = Number(n || 0);
    if (!Number.isFinite(v) || v <= 0) return "0";
    if (v >= 1_000_000_000) return (v / 1_000_000_000).toFixed(2) + "B";
    if (v >= 1_000_000) return (v / 1_000_000).toFixed(1) + "M";
    if (v >= 1_000) return (v / 1_000).toFixed(1) + "K";
    return String(Math.round(v));
  }

  function fmtUsd(n) {
    const v = Number(n || 0);
    if (!Number.isFinite(v)) return "$0";
    if (v >= 1000) return "$" + Math.round(v).toLocaleString("en-US");
    if (v >= 100) return "$" + Math.round(v);
    if (v >= 10) return "$" + v.toFixed(1);
    return "$" + v.toFixed(2);
  }

  async function loadUsageData() {
    if (cachedData) return cachedData;
    if (!fetchPromise) {
      fetchPromise = fetch((window.SETTEE_LIVE_WORKER || "https://live.sett.ee").replace(/\/+$/, "") + "/api/ai-usage", { credentials: "omit" })
        .then((res) => {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.json();
        })
        .then((data) => {
          if (!data || !data.windows || typeof data.date !== "string") throw new Error("NO DATA");
          cachedData = data;
          return data;
        })
        .catch((err) => {
          fetchPromise = null;
          throw err;
        });
    }
    return fetchPromise;
  }

  function renderWindow(card, data, winKey) {
    const win = data?.windows?.[winKey];
    if (!win) return;

    const convosEl = card.querySelector("#ai-stat-convos");
    const promptsEl = card.querySelector("#ai-stat-prompts");
    const tokensEl = card.querySelector("#ai-stat-tokens");
    const costEl = card.querySelector("#ai-stat-cost");
    const splitEl = card.querySelector("#ai-stat-tok-split");
    const proratedEl = card.querySelector("#ai-usage-sub-prorated");

    if (convosEl) convosEl.textContent = fmtInt(win.conversations);
    if (promptsEl) promptsEl.textContent = fmtInt(win.prompts);
    if (tokensEl) tokensEl.textContent = fmtTokens(win.tokens?.total);
    if (costEl) costEl.textContent = fmtUsd(win.apiEquivUsd);

    if (splitEl) {
      const t = win.tokens || {};
      const cacheTotal = Number(t.cacheRead || 0) + Number(t.cacheWrite || 0);
      splitEl.textContent =
        "IN " + fmtTokens(t.input) +
        " · OUT " + fmtTokens(t.output) +
        " · CACHE " + fmtTokens(cacheTotal);
    }

    if (proratedEl) {
      proratedEl.textContent = "SUB " + fmtUsd(win.subProratedUsd);
    }

    // "Today" is the newest synced day. If that is not the visitor's today, say which day it is.
    const updatedEl = card.querySelector("#ai-usage-updated");
    if (updatedEl && data.date) {
      updatedEl.textContent = winKey === "today" && data.date !== localToday() ? "DAY OF " + data.date : "SYNCED " + data.date;
    }

    card.querySelectorAll("[data-ai-window]").forEach((btn) => {
      const active = btn.getAttribute("data-ai-window") === winKey;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
  }

  function localToday() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function renderOffline(card, noData) {
    card.classList.add("is-offline");
    const splitEl = card.querySelector("#ai-stat-tok-split");
    const updatedEl = card.querySelector("#ai-usage-updated");
    const apiCountEl = card.querySelector("#ai-api-count");
    if (splitEl) splitEl.textContent = noData ? "NO USAGE SYNCED YET" : "LIVE USAGE OFFLINE // TRY AGAIN LATER";
    if (updatedEl) updatedEl.textContent = noData ? "NOT SYNCED" : "OFFLINE";
    if (apiCountEl) apiCountEl.textContent = "";
  }

  function renderStaticSections(card, data) {
    card.classList.remove("is-offline");
    const pillEl = card.querySelector("#ai-usage-pill");
    const subTotalEl = card.querySelector("#ai-sub-total");
    const subListEl = card.querySelector("#ai-usage-sub-list");
    const apiCountEl = card.querySelector("#ai-api-count");
    const apiPillsEl = card.querySelector("#ai-usage-api-pills");

    const monthly = Number(data?.monthlySubTotalUsd || 0);
    if (pillEl && monthly > 0) pillEl.textContent = "$" + Math.round(monthly) + "/MO";
    if (subTotalEl) subTotalEl.textContent = "$" + Math.round(monthly) + "/MO";

    if (subListEl && Array.isArray(data?.subscriptions)) {
      subListEl.textContent = "";
      data.subscriptions.forEach((sub) => {
        const li = document.createElement("li");
        li.className = "ai-usage-sub-row";

        const left = document.createElement("span");
        left.className = "ai-usage-sub-name";
        left.textContent = sub.name || "";

        const price = document.createElement("span");
        price.className = "ai-usage-sub-price micro";
        price.textContent = "$" + Math.round(Number(sub.monthlyUsd || 0)) + "/MO";

        li.appendChild(left);
        li.appendChild(price);
        subListEl.appendChild(li);
      });
    }

    if (apiPillsEl && Array.isArray(data?.apis)) {
      apiPillsEl.textContent = "";
      if (apiCountEl) apiCountEl.textContent = String(data.apis.length) + " ACTIVE";
      data.apis.forEach((api) => {
        const span = document.createElement("span");
        span.className = "ai-usage-api-pill";
        span.textContent = api.name || "";
        if (api.role) span.title = api.role;
        apiPillsEl.appendChild(span);
      });
    }
  }

  function initAiUsageCard() {
    const card = document.getElementById("ai-usage-card");
    if (!card || card.dataset.aiUsageBound === "1") return;
    card.dataset.aiUsageBound = "1";

    let activeWindow = "month";
    let rendered = false;

    const toggleBtn = card.querySelector("#ai-usage-toggle");

    const syncExpandedState = () => {
      const collapsed = card.classList.contains("is-collapsed");
      if (toggleBtn) toggleBtn.setAttribute("aria-expanded", collapsed ? "false" : "true");
      if (!collapsed && !rendered) {
        rendered = true;
        loadUsageData()
          .then((data) => {
            renderStaticSections(card, data);
            renderWindow(card, data, activeWindow);
          })
          .catch((err) => {
            rendered = false;
            renderOffline(card, err && err.message === "NO DATA");
          });
      }
    };

    if (toggleBtn) {
      toggleBtn.addEventListener("click", (ev) => {
        ev.preventDefault();
        const sidebarBtn = card.querySelector(".sidebar-collapse-btn");
        if (sidebarBtn) {
          sidebarBtn.click();
        } else {
          card.classList.toggle("is-collapsed");
          syncExpandedState();
        }
      });
    }

    card.querySelectorAll("[data-ai-window]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextWin = btn.getAttribute("data-ai-window");
        if (!nextWin) return;
        activeWindow = nextWin;
        if (cachedData) {
          renderWindow(card, cachedData, activeWindow);
        } else {
          syncExpandedState();
        }
      });
    });

    // React when settee-app.js toggles .is-collapsed via its injected +/- button
    // Only opening or closing counts: renderOffline changes the class too, and reacting to that refetched without end
    let wasCollapsed = card.classList.contains("is-collapsed");
    const observer = new MutationObserver(() => {
      const collapsed = card.classList.contains("is-collapsed");
      if (collapsed === wasCollapsed) return;
      wasCollapsed = collapsed;
      syncExpandedState();
    });
    observer.observe(card, { attributes: true, attributeFilter: ["class"] });

    // If user previously uncollapsed the card via persisted sidebar state, hydrate it
    syncExpandedState();
  }

  window.initAiUsageCard = initAiUsageCard;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAiUsageCard, { once: true });
  } else {
    initAiUsageCard();
  }
})();
