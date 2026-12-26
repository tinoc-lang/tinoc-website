/* Tinoc Website — Shared Core Behavior (site.js)
   Theme toggle, accessible mobile drawer, copy-to-clipboard, active nav, cached GitHub stats */
(() => {
  "use strict";

  // 1. Theme toggle (dark-first default + persistent localStorage)
  const root = document.documentElement;
  const themeBtns = document.querySelectorAll("[data-theme-toggle]");

  function applyTheme(theme, persist) {
    root.dataset.theme = theme;
    if (persist) {
      try { localStorage.setItem("tinoc-theme", theme); } catch {}
    }
    themeBtns.forEach((btn) => {
      const isLight = theme === "light";
      btn.setAttribute("aria-pressed", String(isLight));
      btn.setAttribute("aria-label", isLight ? "Switch to dark theme" : "Switch to light theme");
      btn.innerHTML = isLight
        ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'
        : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
    });
  }

  applyTheme(root.dataset.theme === "light" ? "light" : "dark", false);

  themeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = root.dataset.theme === "light" ? "dark" : "light";
      applyTheme(next, true);
    });
  });

  // 2. Accessible Mobile Nav Drawer
  const toggleBtn = document.querySelector("[data-nav-toggle]");
  const drawer = document.getElementById("mobile-drawer");

  if (toggleBtn && drawer) {
    function setDrawer(open) {
      drawer.classList.toggle("is-open", open);
      drawer.setAttribute("aria-hidden", String(!open));
      toggleBtn.setAttribute("aria-expanded", String(open));
      document.body.style.overflow = open ? "hidden" : "";
    }

    toggleBtn.addEventListener("click", () => {
      setDrawer(!drawer.classList.contains("is-open"));
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && drawer.classList.contains("is-open")) {
        setDrawer(false);
        toggleBtn.focus();
      }
    });

    drawer.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => setDrawer(false));
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 820 && drawer.classList.contains("is-open")) {
        setDrawer(false);
      }
    });
  }

  // 3. Shared Copy-to-Clipboard Helper (exposed for showcases.js too)
  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {}
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch {}
    document.body.removeChild(ta);
    return ok;
  }

  window.tinocCopy = copyText;

  // Bind static [data-copy-text] buttons across install/docs/community pages
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-copy-text]");
    if (!btn) return;
    const text = btn.getAttribute("data-copy-text");
    if (!text) return;
    const ok = await copyText(text);
    if (!ok) return;
    const orig = btn.dataset.origLabel || btn.textContent;
    btn.dataset.origLabel = orig;
    btn.textContent = "copied";
    btn.setAttribute("data-copied", "true");
    clearTimeout(btn._copyTimer);
    btn._copyTimer = setTimeout(() => {
      btn.textContent = orig;
      btn.removeAttribute("data-copied");
    }, 1800);
  });

  // 4. Cached GitHub repo stats (1h sessionStorage cache, silent fallback)
  const starEls = document.querySelectorAll("[data-gh-stars]");
  if (starEls.length) {
    const CACHE_KEY = "tinoc-gh-stats-v1";
    const renderStars = (n) => {
      starEls.forEach((el) => { el.textContent = typeof n === "number" ? n.toLocaleString() : "—"; });
    };
    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
      if (cached && Date.now() - cached.ts < 3600000) {
        renderStars(cached.stars);
      } else {
        fetch("https://api.github.com/repos/tinoc-lang/tinoc")
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d && typeof d.stargazers_count === "number") {
              renderStars(d.stargazers_count);
              try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ stars: d.stargazers_count, ts: Date.now() })); } catch {}
            }
          })
          .catch(() => {});
      }
    } catch {}
  }
})();
