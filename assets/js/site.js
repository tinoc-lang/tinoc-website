/* Tinoc Website (v9) - minimal vanilla JS
 * 1. Double-rAF eager reveals + IntersectionObserver scroll reveals (with ready flag)
 * 2. Scroll-edge fade cue updater + vertical wheel passthrough for overflowing horizontal bars
 * 3. Tabbed code showcase (explicit pixel width + translate3d indicator, ResizeObserver, scroll sync)
 * 4. Tinoc <-> C11 <-> libtcc JIT inspector (resize + fonts.ready re-centering)
 * 5. Sticky section jump bar (scrollend click-lock resync, scrollY > 0 near-bottom guard)
 * 6. Universal click-to-copy (aria-live status, prompt stripping)
 */
(function () {
  "use strict";

  window.__tinocReady = true;

  var motionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;
  var prefersReducedMotion = motionQuery ? motionQuery.matches : false;
  if (motionQuery) {
    var onMotionChange = function (e) {
      prefersReducedMotion = e.matches;
    };
    if (motionQuery.addEventListener) {
      motionQuery.addEventListener("change", onMotionChange);
    } else if (motionQuery.addListener) {
      motionQuery.addListener(onMotionChange);
    }
  }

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

  // 2. Horizontal scroll-edge fade cues + vertical wheel passthrough
  function updateFadeCues(el) {
    if (!el) return;
    var maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 1) {
      el.classList.remove("is-overflow-start", "is-overflow-end");
      return;
    }
    el.classList.toggle("is-overflow-start", el.scrollLeft > 2);
    el.classList.toggle("is-overflow-end", el.scrollLeft < maxScroll - 2);
  }

  function observeScroller(el) {
    if (!el) return;
    var raf = null;
    var schedule = function () {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = null;
        updateFadeCues(el);
      });
    };
    el.addEventListener("scroll", schedule, { passive: true });
    el.addEventListener(
      "wheel",
      function (e) {
        if (el.scrollWidth <= el.clientWidth + 1) return;
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && Math.abs(e.deltaY) > 0.5) {
          e.preventDefault();
          window.scrollBy({ top: e.deltaY, left: 0, behavior: "auto" });
        }
      },
      { passive: false }
    );
    window.addEventListener("resize", schedule);
    if ("ResizeObserver" in window) {
      new ResizeObserver(schedule).observe(el);
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(schedule);
    }
    updateFadeCues(el);
  }

  document.querySelectorAll(".pipeline-scroll").forEach(observeScroller);

  // Helper: subpixel-accurate indicator using explicit pixel width + translate3d
  // Avoids width: 1px + scaleX(width) DPR snapping overhang on fractional-DPI screens
  function placeIndicator(indicator, target, scrollContainer, instant) {
    if (!indicator || !target) return;
    var parent = indicator.offsetParent;
    if (!parent) return;

    var pRect = parent.getBoundingClientRect();
    var tRect = target.getBoundingClientRect();
    var cs = window.getComputedStyle(target);
    var borderLeft = parseFloat(cs.borderLeftWidth) || 0;
    var borderRight = parseFloat(cs.borderRightWidth) || 0;
    var scrollOffset = parent === scrollContainer ? parent.scrollLeft : 0;
    var left = tRect.left - pRect.left + scrollOffset + borderLeft;
    var width = Math.max(0, tRect.width - borderLeft - borderRight);

    if (instant) {
      indicator.classList.add("is-instant");
    }
    indicator.style.transform = "translate3d(" + left.toFixed(2) + "px, 0, 0)";
    indicator.style.width = width.toFixed(2) + "px";
    indicator.classList.add("is-ready");
    if (instant) {
      void indicator.offsetWidth;
      indicator.classList.remove("is-instant");
    }
  }

  // Helper: smooth horizontal auto-centering on overflowing bars (ignores < 4px jitter)
  function centerInScroll(container, target, instant) {
    if (!container || !target) return;
    if (container.scrollWidth <= container.clientWidth + 1) return;

    var cRect = container.getBoundingClientRect();
    var tRect = target.getBoundingClientRect();
    var targetCenter = tRect.left - cRect.left + tRect.width / 2;
    var delta = targetCenter - container.clientWidth / 2;
    if (Math.abs(delta) < 4) return;

    var maxScroll = container.scrollWidth - container.clientWidth;
    var nextLeft = Math.max(0, Math.min(container.scrollLeft + delta, maxScroll));
    container.scrollTo({
      left: nextLeft,
      behavior: instant || prefersReducedMotion ? "auto" : "smooth"
    });
  }

  // 3. Tabbed code showcase
  document.querySelectorAll("[data-tabs]").forEach(function (root) {
    var tabScroll = root.querySelector(".tab-bar-scroll") || root.querySelector(".tab-bar");
    var buttons = Array.prototype.slice.call(
      root.querySelectorAll('.tab-bar [role="tab"]')
    );
    var panels = Array.prototype.slice.call(
      root.querySelectorAll(':scope > [role="tabpanel"]')
    );
    var underline = root.querySelector(".tab-bar__underline");
    var activeIdx = 0;

    function selectTab(index, opts) {
      var instant = Boolean(opts && opts.instant);
      activeIdx = index;
      buttons.forEach(function (btn, i) {
        var active = i === index;
        btn.setAttribute("aria-selected", active ? "true" : "false");
        btn.tabIndex = active ? 0 : -1;
        if (panels[i]) {
          panels[i].hidden = !active;
        }
        if (active) {
          placeIndicator(underline, btn, tabScroll, instant);
          centerInScroll(tabScroll, btn, instant);
        }
      });
      updateFadeCues(tabScroll);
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

    function syncActiveInstant() {
      var current = buttons[activeIdx] || buttons[0];
      if (!current) return;
      placeIndicator(underline, current, tabScroll, true);
      centerInScroll(tabScroll, current, true);
      updateFadeCues(tabScroll);
    }

    if (tabScroll) {
      observeScroller(tabScroll);
      if ("ResizeObserver" in window) {
        var tabRO = new ResizeObserver(function () {
          syncActiveInstant();
        });
        tabRO.observe(tabScroll);
        buttons.forEach(function (b) {
          tabRO.observe(b);
        });
      }
    }

    var initial = buttons.findIndex(function (b) {
      return b.getAttribute("aria-selected") === "true";
    });
    selectTab(initial >= 0 ? initial : 0, { instant: true });

    var resizeRaf = null;
    window.addEventListener("resize", function () {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(function () {
        resizeRaf = null;
        syncActiveInstant();
      });
    });

    window.addEventListener("load", syncActiveInstant);
    if (document.fonts) {
      if (document.fonts.ready) {
        document.fonts.ready.then(syncActiveInstant);
      }
      if (document.fonts.addEventListener) {
        document.fonts.addEventListener("loadingdone", syncActiveInstant);
      }
    }
  });

  // 4. Tinoc <-> C11 <-> JIT inspector
  document.querySelectorAll("[data-inspector]").forEach(function (box) {
    var modesWrap = box.querySelector(".inspector__modes");
    var modeBtns = Array.prototype.slice.call(box.querySelectorAll("[data-mode]"));
    var panes = Array.prototype.slice.call(box.querySelectorAll("[data-pane]"));
    var runTimer = null;

    observeScroller(modesWrap);

    function getActiveModeBtn() {
      return (
        modeBtns.find(function (b) {
          return b.getAttribute("aria-selected") === "true";
        }) || modeBtns[0]
      );
    }

    function setMode(mode) {
      clearTimeout(runTimer);
      box.classList.remove("is-running");

      var activeBtn = null;
      modeBtns.forEach(function (btn) {
        var active = btn.getAttribute("data-mode") === mode;
        btn.setAttribute("aria-selected", active ? "true" : "false");
        btn.tabIndex = active ? 0 : -1;
        if (active) activeBtn = btn;
      });
      if (activeBtn) {
        centerInScroll(modesWrap, activeBtn, false);
      }
      updateFadeCues(modesWrap);

      panes.forEach(function (pane) {
        var active = pane.getAttribute("data-pane") === mode;
        pane.hidden = !active;
        pane.classList.remove("is-fresh");
        if (active && mode === "jit" && !prefersReducedMotion) {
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

    var syncModes = function () {
      var cur = getActiveModeBtn();
      if (cur) centerInScroll(modesWrap, cur, true);
      updateFadeCues(modesWrap);
    };
    window.addEventListener("resize", syncModes);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncModes);
    }
  });

  // 5. Sticky section jump bar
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

    var activeLink = null;
    var clickLockTimer = null;
    var clickLocked = false;

    observeScroller(jumpBar);

    function setActiveLink(link, instant) {
      if (!link) return;
      var changed = link !== activeLink;
      activeLink = link;
      links.forEach(function (a) {
        var active = a === link;
        a.classList.toggle("is-active", active);
        if (active) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
      });
      placeIndicator(jumpLine, link, jumpBar, instant);
      if (changed || instant) {
        centerInScroll(jumpBar, link, instant);
      }
      updateFadeCues(jumpBar);
    }

    function releaseLock() {
      if (!clickLocked) return;
      clickLocked = false;
      clearTimeout(clickLockTimer);
      updateOnScroll();
    }

    links.forEach(function (a) {
      a.addEventListener("click", function () {
        clickLocked = true;
        clearTimeout(clickLockTimer);
        setActiveLink(a, false);
        clickLockTimer = setTimeout(releaseLock, 900);
      });
    });

    if ("onscrollend" in window) {
      window.addEventListener("scrollend", releaseLock, { passive: true });
    }

    function findActiveSection() {
      var threshold = 140;
      var active = sections[0];
      for (var i = 0; i < sections.length; i++) {
        if (sections[i].el.getBoundingClientRect().top <= threshold) {
          active = sections[i];
        }
      }
      var nearBottom =
        window.scrollY > 0 &&
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
      if (nearBottom && sections.length > 0) {
        active = sections[sections.length - 1];
      }
      return active;
    }

    var scrollRaf = false;
    function updateOnScroll() {
      if (clickLocked || scrollRaf) return;
      scrollRaf = true;
      requestAnimationFrame(function () {
        scrollRaf = false;
        if (clickLocked) return;
        var active = findActiveSection();
        if (active) setActiveLink(active.link, false);
      });
    }

    var jumpResizeRaf = null;
    function syncJumpInstant() {
      var active = findActiveSection();
      if (active) setActiveLink(active.link, true);
    }

    if (sections.length > 0) {
      setActiveLink(sections[0].link, true);
      window.addEventListener("scroll", updateOnScroll, { passive: true });
      window.addEventListener("resize", function () {
        if (jumpResizeRaf) return;
        jumpResizeRaf = requestAnimationFrame(function () {
          jumpResizeRaf = null;
          syncJumpInstant();
        });
      });
      if ("ResizeObserver" in window) {
        var jumpRO = new ResizeObserver(syncJumpInstant);
        jumpRO.observe(jumpBar);
        links.forEach(function (a) {
          jumpRO.observe(a);
        });
      }
      window.addEventListener("load", syncJumpInstant);
      if (document.fonts) {
        if (document.fonts.ready) {
          document.fonts.ready.then(syncJumpInstant);
        }
        if (document.fonts.addEventListener) {
          document.fonts.addEventListener("loadingdone", syncJumpInstant);
        }
      }
    }
  }

  // 6. Universal click-to-copy
  var copyButtons = document.querySelectorAll("[data-copy], [data-copy-code]");
  if (copyButtons.length > 0) {
    var liveRegion = document.createElement("div");
    liveRegion.className = "sr-only";
    liveRegion.setAttribute("role", "status");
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

    var liveTimer = null;

    copyButtons.forEach(function (btn) {
      var originalLabel = btn.textContent;
      var timer = null;

      function showStatus(msg, announce) {
        clearTimeout(timer);
        clearTimeout(liveTimer);
        btn.textContent = msg;
        liveRegion.textContent = "";
        liveTimer = setTimeout(function () {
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
            function () {
              showStatus("Copied", "Copied to clipboard.");
            },
            function () {
              fallbackCopy(text);
            }
          );
        } else {
          fallbackCopy(text);
        }
      });
    });
  }
})();
