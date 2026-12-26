/* Tinoc Website — minimal vanilla JS
 * 1. Elixir/Oxc tabbed code switcher (with Home/End keys & font-ready re-measure)
 * 2. Oxc sticky section jump bar (with aria-current, mobile scroll & bottom fallback)
 * 3. Quiet click-to-copy with fallback & aria-live announcement
 */
(function () {
  "use strict";

  // 1. Tabbed code showcase
  document.querySelectorAll("[data-tabs]").forEach(function (root) {
    var buttons = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
    var panels = Array.prototype.slice.call(root.querySelectorAll('[role="tabpanel"]'));
    var underline = root.querySelector(".tab-bar__underline");

    function moveUnderline(btn) {
      if (!underline || !btn) return;
      underline.style.left = btn.offsetLeft + "px";
      underline.style.width = btn.offsetWidth + "px";
    }

    function selectTab(index) {
      buttons.forEach(function (btn, i) {
        var active = i === index;
        btn.setAttribute("aria-selected", active ? "true" : "false");
        btn.tabIndex = active ? 0 : -1;
        if (panels[i]) panels[i].hidden = !active;
        if (active) moveUnderline(btn);
      });
    }

    buttons.forEach(function (btn, idx) {
      btn.addEventListener("click", function () {
        selectTab(idx);
      });
      btn.addEventListener("keydown", function (e) {
        var target = null;
        if (e.key === "ArrowRight") {
          target = (idx + 1) % buttons.length;
        } else if (e.key === "ArrowLeft") {
          target = (idx - 1 + buttons.length) % buttons.length;
        } else if (e.key === "Home") {
          target = 0;
        } else if (e.key === "End") {
          target = buttons.length - 1;
        }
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
    selectTab(initial >= 0 ? initial : 0);

    function syncActive() {
      var current = root.querySelector('[role="tab"][aria-selected="true"]');
      moveUnderline(current);
    }

    window.addEventListener("resize", syncActive);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncActive);
    }
  });

  // 2. Oxc-style sticky section jump bar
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

    function setActiveLink(link) {
      links.forEach(function (a) {
        var active = a === link;
        a.classList.toggle("is-active", active);
        if (active) {
          a.setAttribute("aria-current", "location");
        } else {
          a.removeAttribute("aria-current");
        }
      });
      if (jumpLine && link) {
        jumpLine.style.left = link.offsetLeft + "px";
        jumpLine.style.width = link.offsetWidth + "px";
      }
      if (link && jumpBar.scrollWidth > jumpBar.clientWidth) {
        var targetScroll = link.offsetLeft - jumpBar.clientWidth / 2 + link.offsetWidth / 2;
        jumpBar.scrollTo({ left: targetScroll, behavior: "smooth" });
      }
    }

    function updateOnScroll() {
      var threshold = 140;
      var active = sections[0];
      for (var i = 0; i < sections.length; i++) {
        var rect = sections[i].el.getBoundingClientRect();
        if (rect.top <= threshold) {
          active = sections[i];
        }
      }
      var nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
      if (nearBottom && sections.length > 0) {
        active = sections[sections.length - 1];
      }
      if (active) setActiveLink(active.link);
    }

    if (sections.length > 0) {
      setActiveLink(sections[0].link);
      window.addEventListener("scroll", updateOnScroll, { passive: true });
      window.addEventListener("resize", updateOnScroll);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(updateOnScroll);
      }
    }
  }

  // 3. Quiet copy buttons with fallback and screen-reader status
  var copyButtons = document.querySelectorAll("[data-copy]");
  if (copyButtons.length > 0) {
    var liveRegion = document.createElement("div");
    liveRegion.className = "sr-only";
    liveRegion.setAttribute("aria-live", "polite");
    document.body.appendChild(liveRegion);

    copyButtons.forEach(function (btn) {
      var originalLabel = btn.textContent;
      var timer = null;

      function showStatus(msg, announce) {
        clearTimeout(timer);
        btn.textContent = msg;
        liveRegion.textContent = announce;
        timer = setTimeout(function () {
          btn.textContent = originalLabel;
        }, 1600);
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
          showStatus(ok ? "Copied" : "Failed", ok ? "Command copied to clipboard." : "Copy failed.");
        } catch (_) {
          showStatus("Failed", "Copy failed.");
        }
        document.body.removeChild(ta);
      }

      btn.addEventListener("click", function () {
        var text = btn.getAttribute("data-copy");
        if (!text) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(
            function () { showStatus("Copied", "Command copied to clipboard."); },
            function () { fallbackCopy(text); }
          );
        } else {
          fallbackCopy(text);
        }
      });
    });
  }
})();
