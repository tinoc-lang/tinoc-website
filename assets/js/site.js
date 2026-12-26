/* Tinoc Website (v4) — minimal vanilla JS
 * 1. Elixir-style double-rAF eager reveals + IntersectionObserver scroll reveals
 * 2. Oxc-style tabbed code showcase with GPU transform indicator & mobile auto-centering
 * 3. Signature Tinoc <-> C11 <-> libtcc JIT inspector (with busy rail + result flash)
 * 4. Oxc-style sticky section jump bar with GPU transform indicator
 * 5. Universal click-to-copy (auto-strips shell prompts & respects pane overrides)
 */
(function () {
  "use strict";

  var prefersReducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 1. Eager hero reveals (double-rAF) + below-the-fold IntersectionObserver
  var eagerEls = document.querySelectorAll("[data-reveal-eager]");
  if (eagerEls.length > 0) {
    if (prefersReducedMotion) {
      eagerEls.forEach(function (el) {
        el.setAttribute("data-reveal-eager", "true");
      });
    } else {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          eagerEls.forEach(function (el) {
            el.setAttribute("data-reveal-eager", "true");
          });
        });
      });
    }
  }

  var scrollEls = document.querySelectorAll("[data-reveal]");
  if (scrollEls.length > 0) {
    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      scrollEls.forEach(function (el) {
        el.setAttribute("data-reveal", "true");
        el.setAttribute("data-revealed", "true");
      });
    } else {
      var io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.setAttribute("data-reveal", "true");
              entry.target.setAttribute("data-revealed", "true");
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.01, rootMargin: "0px" }
      );
      scrollEls.forEach(function (el) {
        io.observe(el);
      });
    }
  }

  // Helper: position a 1px-wide underline using compositor-only transform
  function placeIndicator(indicator, target) {
    if (!indicator || !target) return;
    indicator.style.transform =
      "translateX(" + target.offsetLeft + "px) scaleX(" + target.offsetWidth + ")";
  }

  // Helper: Oxc-style smooth horizontal auto-centering on mobile tab bars
  function centerInScroll(container, target, instant) {
    if (!container || !target) return;
    if (container.scrollWidth <= container.clientWidth) return;
    var raw = target.offsetLeft - container.clientWidth / 2 + target.offsetWidth / 2;
    var maxScroll = container.scrollWidth - container.clientWidth;
    var left = Math.max(0, Math.min(raw, maxScroll));
    container.scrollTo({
      left: left,
      behavior: instant || prefersReducedMotion ? "auto" : "smooth"
    });
  }

  // 2. Tabbed code showcase (with mobile auto-centering)
  document.querySelectorAll("[data-tabs]").forEach(function (root) {
    var tabBar = root.querySelector(".tab-bar");
    var buttons = Array.prototype.slice.call(
      root.querySelectorAll('.tab-bar [role="tab"]')
    );
    var panels = Array.prototype.slice.call(
      root.querySelectorAll(':scope > [role="tabpanel"]')
    );
    var underline = root.querySelector(".tab-bar__underline");

    function selectTab(index, opts) {
      buttons.forEach(function (btn, i) {
        var active = i === index;
        btn.setAttribute("aria-selected", active ? "true" : "false");
        btn.tabIndex = active ? 0 : -1;
        if (panels[i]) {
          panels[i].hidden = !active;
        }
        if (active) {
          placeIndicator(underline, btn);
          centerInScroll(tabBar, btn, opts && opts.instant);
        }
      });
    }

    buttons.forEach(function (btn, idx) {
      btn.addEventListener("click", function () {
        selectTab(idx);
      });
      btn.addEventListener("keydown", function (e) {
        var target = null;
        if (e.key === "ArrowRight") target = (idx + 1) % buttons.length;
        else if (e.key === "ArrowLeft") target = (idx - 1 + buttons.length) % buttons.length;
        else if (e.key === "Home") target = 0;
        else if (e.key === "End") target = buttons.length - 1;
        if (target !== null) {
          e.preventDefault();
          selectTab(target);
          buttons[target].focus();
        }
      });
    });

    var initial = buttons.findIndex(function (b) {
      return b.getAttribute("aria-selected") === "true";
    });
    selectTab(initial >= 0 ? initial : 0, { instant: true });

    function syncActive() {
      var current = root.querySelector('.tab-bar [role="tab"][aria-selected="true"]');
      placeIndicator(underline, current);
      centerInScroll(tabBar, current, true);
    }

    window.addEventListener("resize", syncActive);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncActive);
    }
  });

  // 3. Signature Tinoc <-> C11 <-> JIT inspector
  document.querySelectorAll("[data-inspector]").forEach(function (box) {
    var modeBtns = Array.prototype.slice.call(box.querySelectorAll("[data-mode]"));
    var panes = Array.prototype.slice.call(box.querySelectorAll("[data-pane]"));
    var runTimer = null;

    function setMode(mode) {
      clearTimeout(runTimer);
      box.classList.remove("is-running");

      modeBtns.forEach(function (btn) {
        var active = btn.getAttribute("data-mode") === mode;
        btn.setAttribute("aria-selected", active ? "true" : "false");
        btn.tabIndex = active ? 0 : -1;
      });

      panes.forEach(function (pane) {
        var active = pane.getAttribute("data-pane") === mode;
        pane.hidden = !active;
        pane.classList.remove("is-fresh");
        if (active && mode === "jit") {
          void box.offsetWidth;
          box.classList.add("is-running");
          pane.classList.add("is-fresh");
          runTimer = setTimeout(function () {
            box.classList.remove("is-running");
          }, 560);
        }
      });
    }

    modeBtns.forEach(function (btn, idx) {
      btn.addEventListener("click", function () {
        setMode(btn.getAttribute("data-mode"));
      });
      btn.addEventListener("keydown", function (e) {
        var next = null;
        if (e.key === "ArrowRight") next = (idx + 1) % modeBtns.length;
        else if (e.key === "ArrowLeft") next = (idx - 1 + modeBtns.length) % modeBtns.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = modeBtns.length - 1;
        if (next !== null) {
          e.preventDefault();
          e.stopPropagation();
          setMode(modeBtns[next].getAttribute("data-mode"));
          modeBtns[next].focus();
        }
      });
    });
  });

  // 4. Oxc-style sticky section jump bar
  var jumpBar = document.querySelector("[data-jump-bar]");
  if (jumpBar) {
    var links = Array.prototype.slice.call(jumpBar.querySelectorAll("a[href^='#']"));
    var jumpLine = jumpBar.querySelector(".jump-bar__underline");
    var sections = links
      .map(function (a) {
        var id = a.getAttribute("href").slice(1);
        var el = document.getElementById(id);
        return el ? { link: a, el: el } : null;
      })
      .filter(Boolean);

    function setActiveLink(link, instant) {
      links.forEach(function (a) {
        var active = a === link;
        a.classList.toggle("is-active", active);
        if (active) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
      });
      placeIndicator(jumpLine, link);
      centerInScroll(jumpBar, link, instant);
    }

    var rafScheduled = false;
    function updateOnScroll() {
      if (rafScheduled) return;
      rafScheduled = true;
      requestAnimationFrame(function () {
        rafScheduled = false;
        var threshold = 140;
        var active = sections[0];
        for (var i = 0; i < sections.length; i++) {
          if (sections[i].el.getBoundingClientRect().top <= threshold) {
            active = sections[i];
          }
        }
        var nearBottom =
          window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
        if (nearBottom && sections.length > 0) {
          active = sections[sections.length - 1];
        }
        if (active) setActiveLink(active.link, false);
      });
    }

    if (sections.length > 0) {
      setActiveLink(sections[0].link, true);
      window.addEventListener("scroll", updateOnScroll, { passive: true });
      window.addEventListener("resize", updateOnScroll);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(updateOnScroll);
      }
    }
  }

  // 5. Universal click-to-copy (explicit data-copy, pane override, or nearest visible <pre><code>)
  var copyButtons = document.querySelectorAll("[data-copy], [data-copy-code]");
  if (copyButtons.length > 0) {
    var liveRegion = document.createElement("div");
    liveRegion.className = "sr-only";
    liveRegion.setAttribute("aria-live", "polite");
    document.body.appendChild(liveRegion);

    function cleanShellPrompts(raw) {
      return raw
        .split("\n")
        .map(function (line) {
          return line.replace(/^\s*(?:\$|PS>)\s+/, "");
        })
        .join("\n")
        .trim();
    }

    copyButtons.forEach(function (btn) {
      var originalLabel = btn.textContent;
      var timer = null;

      function showStatus(msg, announce) {
        clearTimeout(timer);
        btn.textContent = msg;
        liveRegion.textContent = "";
        setTimeout(function () {
          liveRegion.textContent = announce;
        }, 20);
        timer = setTimeout(function () {
          btn.textContent = originalLabel;
        }, 1600);
      }

      function getCopyText() {
        var explicit = btn.getAttribute("data-copy");
        if (explicit) return explicit;
        var host = btn.closest(".inspector, .code-card");
        if (!host) return "";
        var activePane = host.querySelector("[data-pane]:not([hidden])");
        if (activePane && activePane.getAttribute("data-copy-pane")) {
          return activePane.getAttribute("data-copy-pane");
        }
        var visibleCode =
          (activePane && activePane.querySelector("pre code")) ||
          host.querySelector("pre code");
        return visibleCode ? cleanShellPrompts(visibleCode.textContent || "") : "";
      }

      function fallbackCopy(text) {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try {
          var ok = document.execCommand("copy");
          showStatus(ok ? "Copied" : "Failed", ok ? "Copied to clipboard." : "Copy failed.");
        } catch (_) {
          showStatus("Failed", "Copy failed.");
        }
        document.body.removeChild(ta);
      }

      btn.addEventListener("click", function () {
        var text = getCopyText();
        if (!text) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(
            function () { showStatus("Copied", "Copied to clipboard."); },
            function () { fallbackCopy(text); }
          );
        } else {
          fallbackCopy(text);
        }
      });
    });
  }
})();
