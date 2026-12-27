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

  // 7. Hero Terminal / AI Agent install switcher
  document.querySelectorAll("[data-install-switch]").forEach(function (box) {
    var modes = {
      terminal: "curl -fsSL https://raw.githubusercontent.com/tinoc-lang/tinoc/main/install.sh | sh",
      agent: "Set up Tinoc from https://github.com/tinoc-lang/tinoc and read https://tinoc-book.vercel.app"
    };
    var tabs = box.querySelectorAll("[data-install-mode]");
    var codeEl = box.querySelector("[data-install-text]");
    var copyBtn = box.querySelector("[data-install-copy]");
    if (!codeEl || !copyBtn) return;

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        var mode = tab.getAttribute("data-install-mode");
        var text = modes[mode] || modes.terminal;
        tabs.forEach(function (t) {
          t.setAttribute("aria-selected", t === tab ? "true" : "false");
        });
        codeEl.textContent = text;
        copyBtn.setAttribute("data-copy", text);
        copyBtn.textContent = "Copy";
      });
    });
  });

  // 8. Live synchronized Tinoc <-> C11 explorer
  document.querySelectorAll("[data-c11-explorer]").forEach(function (root) {
    var presets = {
      point: {
        srcName: "point.tnc",
        outName: "tinoc emit point.tnc (C11)",
        copyText: "struct Point {\n    x: i32;\n    y: i32;\n}\n\nproc add(a: Point, b: Point): Point {\n    return Point{ .x = a.x + b.x, .y = a.y + b.y };\n}\n\nproc main(): i32 {\n    let p = add(Point{ .x = 3, .y = 4 }, Point{ .x = 1, .y = 2 });\n    return p.x + p.y;\n}",
        defaultCaption: "Hover or tap any Tinoc block to highlight the C11 lines it emits.",
        blocks: [
          {
            id: "1",
            caption: "struct Point compiles to a plain C11 struct with fixed-width int32_t fields.",
            src: '<span class="code-keyword">struct</span> <span class="code-type">Point</span> {\n    x: <span class="code-type">i32</span>;\n    y: <span class="code-type">i32</span>;\n}',
            out: '<span class="code-keyword">typedef struct</span> <span class="code-type">tnc_m1__Point</span> <span class="code-type">tnc_m1__Point</span>;\n<span class="code-keyword">struct</span> <span class="code-type">tnc_m1__Point</span> {\n    <span class="code-type">int32_t</span> x;\n    <span class="code-type">int32_t</span> y;\n};'
          },
          {
            id: "2",
            caption: "proc add becomes a static C11 function with checked integer addition helpers.",
            src: '<span class="code-keyword">proc</span> <span class="code-fn">add</span>(a: <span class="code-type">Point</span>, b: <span class="code-type">Point</span>): <span class="code-type">Point</span> {\n    <span class="code-keyword">return</span> <span class="code-type">Point</span>{ .x = a.x + b.x, .y = a.y + b.y };\n}',
            out: '<span class="code-keyword">static</span> <span class="code-type">tnc_m1__Point</span> <span class="code-fn">tnc_m1__add</span>(<span class="code-type">tnc_m1__Point</span> a, <span class="code-type">tnc_m1__Point</span> b) {\n    <span class="code-keyword">return</span> (<span class="code-type">tnc_m1__Point</span>){\n        .x = <span class="code-fn">tinoc_add_i32</span>(a.x, b.x),\n        .y = <span class="code-fn">tinoc_add_i32</span>(a.y, b.y)\n    };\n}'
          },
          {
            id: "3",
            caption: "Named struct literals map directly to C11 compound literals.",
            src: '<span class="code-keyword">proc</span> <span class="code-fn">main</span>(): <span class="code-type">i32</span> {\n    <span class="code-keyword">let</span> p = <span class="code-fn">add</span>(<span class="code-type">Point</span>{ .x = <span class="code-number">3</span>, .y = <span class="code-number">4</span> }, <span class="code-type">Point</span>{ .x = <span class="code-number">1</span>, .y = <span class="code-number">2</span> });\n    <span class="code-keyword">return</span> p.x + p.y;\n}',
            out: '<span class="code-type">int32_t</span> <span class="code-fn">tnc_main</span>(<span class="code-keyword">void</span>) {\n    <span class="code-type">tnc_m1__Point</span> p = <span class="code-fn">tnc_m1__add</span>((<span class="code-type">tnc_m1__Point</span>){.x=3,.y=4}, (<span class="code-type">tnc_m1__Point</span>){.x=1,.y=2});\n    <span class="code-keyword">return</span> <span class="code-fn">tinoc_add_i32</span>(p.x, p.y);\n}'
          }
        ]
      },
      arena: {
        srcName: "arena.tnc",
        outName: "tinoc emit arena.tnc (C11)",
        copyText: "mut arena = Arena.create(kb(16));\ndefer arena.destroy();\n\nmut nums = Vec(i32).init_in(arena.allocator());\nnums.push(42);\nreturn nums.at(0);",
        defaultCaption: "Hover or tap any Tinoc block to see how defer lowers to C11 cleanup before return.",
        blocks: [
          {
            id: "1",
            caption: "Arena.create allocates one contiguous slab upfront with no hidden heap calls.",
            src: '<span class="code-keyword">mut</span> arena = <span class="code-type">Arena</span>.<span class="code-fn">create</span>(<span class="code-fn">kb</span>(<span class="code-number">16</span>));',
            out: '<span class="code-type">tnc_Arena</span> arena = <span class="code-fn">tnc_Arena__create</span>(<span class="code-fn">tnc_kb</span>(<span class="code-number">16</span>));'
          },
          {
            id: "2",
            caption: "defer is recorded by the compiler and inserted automatically on every exit path.",
            src: '<span class="code-keyword">defer</span> arena.<span class="code-fn">destroy</span>();',
            out: '<span class="code-comment">/* deferred: emitted right before return below */</span>'
          },
          {
            id: "3",
            caption: "Before returning, Tinoc captures the return value and runs arena.destroy().",
            src: '<span class="code-keyword">mut</span> nums = <span class="code-type">Vec</span>(<span class="code-type">i32</span>).<span class="code-fn">init_in</span>(arena.<span class="code-fn">allocator</span>());\nnums.<span class="code-fn">push</span>(<span class="code-number">42</span>);\n<span class="code-keyword">return</span> nums.<span class="code-fn">at</span>(<span class="code-number">0</span>);',
            out: '<span class="code-type">tnc_Vec_i32</span> nums = <span class="code-fn">tnc_Vec_i32__init_in</span>(<span class="code-fn">tnc_Arena__allocator</span>(&amp;arena));\n<span class="code-fn">tnc_Vec_i32__push</span>(&amp;nums, <span class="code-number">42</span>);\n<span class="code-type">int32_t</span> _ret = <span class="code-fn">tnc_Vec_i32__at</span>(&amp;nums, <span class="code-number">0</span>);\n<span class="code-fn">tnc_Arena__destroy</span>(&amp;arena);\n<span class="code-keyword">return</span> _ret;'
          }
        ]
      }
    };

    var srcEl = root.querySelector("[data-c11-src]");
    var outEl = root.querySelector("[data-c11-out]");
    var srcNameEl = root.querySelector("[data-c11-src-name]");
    var outNameEl = root.querySelector("[data-c11-out-name]");
    var capEl = root.querySelector("[data-c11-caption]");
    var splitView = root.querySelector('[data-c11-view="split"]');
    var jitView = root.querySelector('[data-c11-view="jit"]');
    var copyBtn = root.querySelector("[data-c11-copy]");
    var btns = root.querySelectorAll("[data-c11-preset]");
    var activePreset = "point";

    function highlightSync(syncId, caption) {
      root.querySelectorAll(".c11-block").forEach(function (el) {
        el.classList.toggle("is-sync", el.getAttribute("data-sync") === syncId);
      });
      if (capEl && caption) capEl.textContent = caption;
    }

    function renderPreset(name) {
      activePreset = name;
      btns.forEach(function (b) {
        var on = b.getAttribute("data-c11-preset") === name;
        b.setAttribute("aria-selected", on ? "true" : "false");
        b.setAttribute("tabindex", on ? "0" : "-1");
      });

      if (name === "jit") {
        if (splitView) splitView.hidden = true;
        if (jitView) jitView.hidden = false;
        if (copyBtn) copyBtn.setAttribute("data-copy", "tinoc run point.tnc");
        if (capEl) capEl.textContent = "libtcc compiles and runs point.tnc in memory with no linker step.";
        return;
      }

      var data = presets[name] || presets.point;
      if (splitView) splitView.hidden = false;
      if (jitView) jitView.hidden = true;
      if (srcNameEl) srcNameEl.textContent = data.srcName;
      if (outNameEl) outNameEl.textContent = data.outName;
      if (copyBtn) copyBtn.setAttribute("data-copy", data.copyText);
      if (capEl) capEl.textContent = data.defaultCaption;

      srcEl.innerHTML = data.blocks
        .map(function (b) {
          return '<span class="c11-block" data-sync="' + b.id + '" tabindex="0">' + b.src + "</span>";
        })
        .join("\n");
      outEl.innerHTML = data.blocks
        .map(function (b) {
          return '<span class="c11-block" data-sync="' + b.id + '" tabindex="0">' + b.out + "</span>";
        })
        .join("\n");

      root.querySelectorAll(".c11-block").forEach(function (el) {
        var sid = el.getAttribute("data-sync");
        var match = data.blocks.filter(function (b) { return b.id === sid; })[0];
        var cap = match ? match.caption : data.defaultCaption;
        el.addEventListener("mouseenter", function () { highlightSync(sid, cap); });
        el.addEventListener("focus", function () { highlightSync(sid, cap); });
        el.addEventListener("click", function () { highlightSync(sid, cap); });
      });

      highlightSync("1", data.blocks[0].caption);
    }

    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        renderPreset(b.getAttribute("data-c11-preset"));
      });
    });

    renderPreset("point");
  });

  // 9. Interactive compiler pipeline stage inspector
  document.querySelectorAll("[data-pipeline]").forEach(function (frame) {
    var stages = {
      source: {
        title: "source.tnc",
        cmd: "structs + procs",
        desc: "Plain Tinoc source files with no header files or preprocessor macros. Imports resolve modules directly."
      },
      frontend: {
        title: "tinoc front end",
        cmd: "tinoc check point.tnc",
        desc: "Single C23 unity binary runs lexer, parser, and semantic type checker with exact file:line:col errors."
      },
      jit: {
        title: "libtcc JIT",
        cmd: "tinoc run point.tnc",
        desc: "Compiles emitted C directly in memory with no linker step for fast edit-and-run loops."
      },
      c11: {
        title: "C11 / C23 emit",
        cmd: "tinoc build --release",
        desc: "Emits readable C11 (or C23 with --c23) and hands it to clang or gcc at -O2 (or -O3 with --fast)."
      }
    };
    var nodes = frame.querySelectorAll("[data-pipe-stage]");
    var titleEl = frame.querySelector("[data-pipe-title]");
    var cmdEl = frame.querySelector("[data-pipe-cmd]");
    var descEl = frame.querySelector("[data-pipe-desc]");

    function selectStage(key) {
      var info = stages[key];
      if (!info) return;
      nodes.forEach(function (n) {
        var on = n.getAttribute("data-pipe-stage") === key;
        n.classList.toggle("is-active", on);
        n.setAttribute("aria-pressed", on ? "true" : "false");
      });
      if (titleEl) titleEl.textContent = info.title;
      if (cmdEl) cmdEl.textContent = info.cmd;
      if (descEl) descEl.textContent = info.desc;
    }

    nodes.forEach(function (n) {
      var key = n.getAttribute("data-pipe-stage");
      n.addEventListener("click", function () { selectStage(key); });
      n.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectStage(key);
        }
      });
    });
  });

  // 10. Interactive std.mem allocator visualizer
  document.querySelectorAll("[data-mem-lab]").forEach(function (lab) {
    var capacity = 4096;
    var kind = "arena";
    var blocks = [{ type: "vec", size: 512, label: "512B" }];
    var leaked = false;

    var tabs = lab.querySelectorAll("[data-alloc-kind]");
    var titleEl = lab.querySelector("[data-mem-title]");
    var usageEl = lab.querySelector("[data-mem-usage]");
    var barEl = lab.querySelector("[data-mem-bar]");
    var statusEl = lab.querySelector("[data-mem-status]");
    var codeEl = lab.querySelector("[data-mem-code]");
    var freeBtn = lab.querySelector("[data-mem-free-btn]");

    var configs = {
      arena: {
        title: "Arena (4096 B slab)",
        freeLabel: "defer arena.destroy()",
        code: '<span class="code-keyword">mut</span> arena = <span class="code-type">Arena</span>.<span class="code-fn">create</span>(<span class="code-fn">kb</span>(<span class="code-number">4</span>));\n<span class="code-keyword">defer</span> arena.<span class="code-fn">destroy</span>();\n<span class="code-keyword">mut</span> nums = <span class="code-type">Vec</span>(<span class="code-type">i32</span>).<span class="code-fn">init_in</span>(arena.<span class="code-fn">allocator</span>());',
        note: "Arena bumps a pointer on each allocation and frees all blocks at once on defer."
      },
      fixed: {
        title: "FixedBufferAllocator (4096 B stack)",
        freeLabel: "fba.reset()",
        code: '<span class="code-keyword">mut</span> buf: [<span class="code-number">4096</span>]<span class="code-type">u8</span> = <span class="code-number">0</span>;\n<span class="code-keyword">mut</span> fba = <span class="code-type">FixedBufferAllocator</span>.<span class="code-fn">init</span>(buf[..]);\n<span class="code-keyword">mut</span> nums = <span class="code-type">Vec</span>(<span class="code-type">i32</span>).<span class="code-fn">init_in</span>(fba.<span class="code-fn">allocator</span>());',
        note: "FixedBufferAllocator uses a fixed byte array with zero heap calls and rejects allocations past 4096 B."
      },
      tracking: {
        title: "TrackingAllocator (leak detector)",
        freeLabel: "Check leaks (end of test)",
        code: '<span class="code-keyword">mut</span> tracker = <span class="code-type">TrackingAllocator</span>.<span class="code-fn">init</span>(<span class="code-fn">heap_allocator</span>());\n<span class="code-keyword">let</span> alloc = tracker.<span class="code-fn">allocator</span>();\n<span class="code-comment">// reports any unfreed bytes when tests finish</span>',
        note: "TrackingAllocator wraps another allocator and reports any unfreed blocks when a test exits."
      }
    };

    function usedBytes() {
      return blocks.reduce(function (sum, b) { return sum + b.size; }, 0);
    }

    function render(msg, stateClass) {
      var cfg = configs[kind];
      var used = usedBytes();
      if (titleEl) titleEl.textContent = cfg.title;
      if (usageEl) usageEl.textContent = used + " B / " + capacity + " B used";
      if (freeBtn) freeBtn.textContent = cfg.freeLabel;
      if (codeEl) codeEl.innerHTML = cfg.code;

      if (barEl) {
        if (blocks.length === 0) {
          barEl.innerHTML = '<span class="mem-bar__empty">0 B allocated (slab empty)</span>';
        } else {
          barEl.innerHTML = blocks
            .map(function (b) {
              var pct = (b.size / capacity) * 100;
              var cls = leaked ? "mem-seg mem-seg--leak" : "mem-seg mem-seg--" + b.type;
              return '<span class="' + cls + '" style="width:' + pct + '%">' + b.label + "</span>";
            })
            .join("");
        }
      }

      if (statusEl) {
        statusEl.className = "mem-lab__status" + (stateClass ? " " + stateClass : "");
        statusEl.textContent = msg || cfg.note;
      }
    }

    tabs.forEach(function (t) {
      t.addEventListener("click", function () {
        kind = t.getAttribute("data-alloc-kind");
        leaked = false;
        blocks = [{ type: "vec", size: 512, label: "512B" }];
        tabs.forEach(function (x) {
          x.setAttribute("aria-selected", x === t ? "true" : "false");
        });
        render();
      });
    });

    lab.querySelectorAll("[data-mem-action]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var act = btn.getAttribute("data-mem-action");
        if (act === "vec" || act === "buf") {
          leaked = false;
          var size = act === "vec" ? 512 : 1024;
          var label = act === "vec" ? "512B" : "1KB";
          if (usedBytes() + size > capacity) {
            render("Out of memory: " + size + " B request exceeds the 4096 B limit. Free or reset first.", "is-error");
            return;
          }
          blocks.push({ type: act, size: size, label: label });
          render("Allocated " + size + " B (" + blocks.length + " live block" + (blocks.length === 1 ? "" : "s") + ").", "");
        } else if (act === "free") {
          if (kind === "tracking") {
            var u = usedBytes();
            if (u > 0 && !leaked) {
              leaked = true;
              render("Leak detected: " + u + " B across " + blocks.length + " unfreed block(s). Click again to free all.", "is-error");
            } else {
              leaked = false;
              blocks = [];
              render("All blocks freed: 0 leaks detected.", "is-ok");
            }
          } else {
            leaked = false;
            blocks = [];
            render("Freed all blocks in one step (0 B used).", "is-ok");
          }
        }
      });
    });

    render();
  });

  // 11. 1-click compiler error fixer demo
  document.querySelectorAll("[data-error-demo]").forEach(function (card) {
    var btn = card.querySelector("[data-error-toggle]");
    var broken = card.querySelector("[data-error-broken]");
    var fixed = card.querySelector("[data-error-fixed]");
    if (!btn || !broken || !fixed) return;

    btn.addEventListener("click", function () {
      var isFixed = btn.getAttribute("aria-pressed") === "true";
      var next = !isFixed;
      btn.setAttribute("aria-pressed", next ? "true" : "false");
      btn.textContent = next ? "Break again" : "Fix bug";
      broken.hidden = next;
      fixed.hidden = !next;
    });
  });


  // 12. Arrow-key keyboard navigation for interactive tablists
  document.querySelectorAll('[data-install-switch] [role="tablist"], [data-c11-explorer] [role="tablist"], [data-mem-lab] [role="tablist"]').forEach(function (list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
    if (tabs.length < 2) return;
    tabs.forEach(function (tab, idx) {
      tab.addEventListener("keydown", function (e) {
        var next = null;
        if (e.key === "ArrowRight") next = (idx + 1) % tabs.length;
        else if (e.key === "ArrowLeft") next = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = tabs.length - 1;
        if (next !== null) {
          e.preventDefault();
          tabs[next].focus();
          tabs[next].click();
        }
      });
    });
  });

})();
