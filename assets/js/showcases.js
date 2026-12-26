/* Tinoc Website — Interactive Landing Showcases (showcases.js)
   1. Hero Agent | Linux/macOS/Termux | PowerShell Switcher
   2. Tinoc -> C11 Live Transpile Explorer (synchronized line highlight)
   3. Explicit Allocator & Memory Strategy Explorer
   4. One-Binary Toolchain Terminal
   Zero dependencies, keyboard-accessible, verified against tinoc beta-v1.0-p1 */
(() => {
  "use strict";

  function bindTablist(container, onChange) {
    const tabs = Array.from(container.querySelectorAll('[role="tab"]'));
    if (!tabs.length) return;
    const activate = (tab, focus) => {
      tabs.forEach((t) => {
        const sel = t === tab;
        t.setAttribute("aria-selected", String(sel));
        t.tabIndex = sel ? 0 : -1;
      });
      if (focus) tab.focus();
      onChange(tab);
    };
    tabs.forEach((tab, idx) => {
      tab.addEventListener("click", () => activate(tab, false));
      tab.addEventListener("keydown", (e) => {
        let next = null;
        if (e.key === "ArrowRight") next = tabs[(idx + 1) % tabs.length];
        else if (e.key === "ArrowLeft") next = tabs[(idx - 1 + tabs.length) % tabs.length];
        else if (e.key === "Home") next = tabs[0];
        else if (e.key === "End") next = tabs[tabs.length - 1];
        if (next) {
          e.preventDefault();
          activate(next, true);
        }
      });
    });
  }

  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  // Lightweight single-pass highlighter for Tinoc & C11
  const TNC_KW = new Set(["proc","return","true","false","and","or","nullptr","let","mut","const","if","else","while","loop","for","switch","break","continue","struct","enum","type","extern","defer","errdefer","try","catch","when","where","pub","pkg","union","error","import","as","raw","self"]);
  const C_KW = new Set(["typedef","struct","union","enum","static","const","void","int","return","if","else","double","char","bool","true","false","sizeof"]);
  const TYPES = new Set(["i8","i16","i32","i64","u8","u16","u32","u64","f32","f64","usize","isize","c_int","c_str","str","void","bool","Vec2","Arena","String","Vec","Option","MathErr","FixedBufferAllocator","PoolAllocator","TrackingAllocator","int32_t","int64_t","uint8_t","size_t","str_t"]);

  function hlLine(line, lang) {
    const kwSet = lang === "c" ? C_KW : TNC_KW;
    const re = /(\/\/.*$|\/\*.*?\*\/|"(?:\\.|[^"\\])*"|@[a-zA-Z_]\w*|#[a-zA-Z_]\w*|\$[a-zA-Z_]\w*|\b\d+(?:\.\d+)?(?:ULL|LL)?\b|\b[A-Za-z_]\w*\b)/g;
    let out = "";
    let last = 0;
    let m;
    while ((m = re.exec(line)) !== null) {
      out += esc(line.slice(last, m.index));
      const tok = m[0];
      if (tok.startsWith("//") || tok.startsWith("/*")) out += `<span class="tk-c">${esc(tok)}</span>`;
      else if (tok.startsWith('"')) out += `<span class="tk-s">${esc(tok)}</span>`;
      else if (tok.startsWith("@") || tok.startsWith("#") || tok.startsWith("$")) out += `<span class="tk-a">${esc(tok)}</span>`;
      else if (/^\d/.test(tok)) out += `<span class="tk-n">${esc(tok)}</span>`;
      else if (kwSet.has(tok)) out += `<span class="tk-k">${esc(tok)}</span>`;
      else if (TYPES.has(tok) || tok.startsWith("tnc_")) out += `<span class="tk-t">${esc(tok)}</span>`;
      else out += esc(tok);
      last = re.lastIndex;
    }
    out += esc(line.slice(last));
    return out;
  }

  /* ========================================================================
     1. Hero Agent | Terminal Install Switcher
     ======================================================================== */
  const instRoot = document.querySelector('[data-showcase="install"]');
  if (instRoot) {
    const payloads = {
      agent: "Install Tinoc from https://github.com/tinoc-lang/tinoc and read skills/tinoc/SKILL.md before writing any Tinoc code.",
      unix: "curl -fsSL https://raw.githubusercontent.com/tinoc-lang/tinoc/main/install.sh | sh",
      win: "irm https://raw.githubusercontent.com/tinoc-lang/tinoc/main/install.ps1 | iex",
    };
    const panels = instRoot.querySelectorAll('[role="tabpanel"]');
    const status = instRoot.querySelector("[data-install-status]");

    bindTablist(instRoot, (tab) => {
      const targetId = tab.getAttribute("aria-controls");
      panels.forEach((p) => {
        const show = p.id === targetId;
        p.hidden = !show;
        if (show) p.removeAttribute("inert");
        else p.setAttribute("inert", "");
      });
    });

    instRoot.querySelectorAll("[data-copy-target]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const key = btn.getAttribute("data-copy-target");
        const ok = await window.tinocCopy(payloads[key] || "");
        if (!ok) return;
        const lbl = btn.querySelector("[data-copy-label]");
        btn.setAttribute("data-copied", "true");
        if (lbl) lbl.textContent = "copied";
        if (status) status.textContent = "Copied command to clipboard.";
        clearTimeout(btn._t);
        btn._t = setTimeout(() => {
          btn.removeAttribute("data-copied");
          if (lbl) lbl.textContent = "copy";
        }, 1800);
      });
    });
  }

  /* ========================================================================
     2. Interactive Tinoc -> C11 Live Transpile Explorer
     ======================================================================== */
  const txRoot = document.querySelector('[data-showcase="transpile"]');
  if (txRoot) {
    const EXAMPLES = {
      borrows: {
        tncFile: "borrows.tnc",
        cFile: "borrows.c",
        tnc: [
          { p: "struct", t: "struct Vec2 { x: i32; y: i32; }" },
          { p: null, t: "" },
          { p: "sig", t: "proc vec2_scale(v: &mut Vec2, f: i32): void {" },
          { p: "deref", t: "    v.&.x *= f;" },
          { p: "deref", t: "    v.&.y *= f;" },
          { p: null, t: "}" },
          { p: null, t: "" },
          { p: "main", t: "proc main(): c_int {" },
          { p: "init", t: "    mut p: Vec2 = .{ .x = 3, .y = 4 };" },
          { p: "call", t: "    vec2_scale(&mut p, 2);" },
          { p: "ret", t: "    return p.x + p.y;" },
          { p: null, t: "}" },
        ],
        c: [
          { p: "struct", t: "struct tnc_m1__Vec2 { int32_t x; int32_t y; };" },
          { p: null, t: "" },
          { p: "sig", t: "static void tnc_m1__vec2_scale(tnc_m1__Vec2 * v, int32_t f) {" },
          { p: "deref", t: "    tinoc_mul_assign_i32(&((*v).x), f);" },
          { p: "deref", t: "    tinoc_mul_assign_i32(&((*v).y), f);" },
          { p: null, t: "}" },
          { p: null, t: "" },
          { p: "main", t: "TNC_EXPORT int main(void) {" },
          { p: "init", t: "    tnc_m1__Vec2 p = (tnc_m1__Vec2){ .x = 3, .y = 4 };" },
          { p: "call", t: "    tnc_m1__vec2_scale(&p, 2);" },
          { p: "ret", t: "    return tinoc_add_i32(p.x, p.y);" },
          { p: null, t: "}" },
        ],
        notes: {
          struct: "Plain data struct lowers 1-to-1 to a C11 struct with zero vtable or hidden header.",
          sig: "Non-null mutable reference (&mut Vec2) lowers directly to a typed C pointer.",
          deref: "Explicit .& dereference makes mutation visible at the call site; arithmetic uses checked/defined helpers.",
          main: "proc main(): c_int exports a standard C entry point.",
          init: "Type-inferred struct literal .{ ... } emits a standard C11 compound literal.",
          call: "Caller must write &mut p explicitly — no hidden mutation behind value syntax.",
          ret: "Defined integer addition helper avoids C signed-overflow UB.",
        },
      },
      interop: {
        tncFile: "interop.tnc",
        cFile: "interop.c",
        tnc: [
          { p: "inc", t: "extern <stdio.h> {" },
          { p: "inc", t: "    proc printf(fmt: c_str, ...): c_int;" },
          { p: "inc", t: "}" },
          { p: "link", t: '#link "m"' },
          { p: "link", t: "extern <math.h> { proc sqrt(x: f64): f64; }" },
          { p: null, t: "" },
          { p: "main", t: "proc main(): c_int {" },
          { p: "str", t: '    let greeting: str = "hello tinoc";' },
          { p: "slice", t: "    let word: str = greeting[0..5];" },
          { p: "sqrt", t: "    let root: f64 = sqrt(25.0);" },
          { p: "print", t: '    printf("%.*s %.1f\\n", @cast(c_int, word.len), @cast(c_str, word.ptr), root);' },
          { p: "ret", t: "    return 0;" },
          { p: null, t: "}" },
        ],
        c: [
          { p: "inc", t: "#include <stdio.h>" },
          { p: "link", t: "#include <math.h> /* linked via -lm */" },
          { p: null, t: "" },
          { p: "main", t: "TNC_EXPORT int main(void) {" },
          { p: "str", t: '    str_t const greeting = { .ptr = (const uint8_t *)"hello tinoc", .len = 11 };' },
          { p: "slice", t: "    str_t const word = tinoc_str_slice(greeting, 0, 5);" },
          { p: "sqrt", t: "    double const root = sqrt(25.0);" },
          { p: "print", t: '    printf("%.*s %.1f\\n", (int32_t)(word.len), (const char *)(word.ptr), root);' },
          { p: "ret", t: "    return 0;" },
          { p: null, t: "}" },
        ],
        notes: {
          inc: "extern <stdio.h> emits a native #include with zero FFI glue or wrapper shims.",
          link: '#link "m" attaches -lm automatically when compiling or JIT-running.',
          str: "str is a { ptr, len } fat slice — O(1) length without strlen.",
          slice: "Bounds-checked slicing creates a zero-copy view over greeting.",
          sqrt: "Direct C function call with identical ABI and zero overhead.",
          print: "Explicit @cast passes slice length + pointer cleanly to C printf.",
        },
      },
      arena: {
        tncFile: "arena.tnc",
        cFile: "arena.c",
        tnc: [
          { p: "imp", t: "import std.mem : Arena, kb;" },
          { p: null, t: "" },
          { p: "sig", t: "proc work(): usize {" },
          { p: "create", t: "    mut arena = Arena.create(kb(16));" },
          { p: "defer", t: "    defer arena.destroy();" },
          { p: null, t: "" },
          { p: "alloc", t: "    let slot: *mut i64 = arena.allocator().alloc_one(i64);" },
          { p: "write", t: "    slot.* = 64;" },
          { p: "ret", t: "    return arena.used();" },
          { p: null, t: "}" },
        ],
        c: [
          { p: "sig", t: "static size_t tnc_m1__work(void) {" },
          { p: "create", t: "    tnc_m2__Arena arena = tnc_a2__Arena__create(tnc_m2__kb(16ULL));" },
          { p: "alloc", t: "    int64_t * const slot = tnc_a2__Allocator__alloc_one__i64(tnc_a2__Arena__allocator(&arena));" },
          { p: "write", t: "    *slot = 64LL;" },
          { p: "ret", t: "    size_t _tnc_ret_1 = tnc_a2__Arena__used(&arena);" },
          { p: "defer", t: "    tnc_a2__Arena__destroy(&arena);" },
          { p: "ret", t: "    return _tnc_ret_1;" },
          { p: null, t: "}" },
        ],
        notes: {
          create: "Explicit 16 KB bump arena — no hidden global heap allocations.",
          defer: "Block-scoped LIFO defer runs right before return, after capturing the return value in _tnc_ret_1.",
          alloc: "Generic alloc_one(i64) monomorphizes with exact _Alignof(int64_t).",
          write: "Raw pointer dereference uses .* so nullable pointers are visually distinct from &mut references (.&).",
          ret: "Return expression is evaluated before deferred cleanup executes.",
        },
      },
      comptime: {
        tncFile: "comptime.tnc",
        cFile: "comptime.c",
        tnc: [
          { p: "gen", t: "proc clamp_val($T, x: $T, lo: $T, hi: $T): $T where @is_int($T) {" },
          { p: "body", t: "    if x < lo { return lo; }" },
          { p: "body", t: "    if x > hi { return hi; }" },
          { p: "body", t: "    return x;" },
          { p: null, t: "}" },
          { p: null, t: "" },
          { p: "main", t: "proc main(): c_int {" },
          { p: "call", t: "    let c: i32 = clamp_val(i32, 15, 0, 10);" },
          { p: "when", t: "    when @target_pointer_width() == 64 {" },
          { p: "when", t: "        @assert_eq(@size_of(usize), 8);" },
          { p: "dead", t: "    } else {" },
          { p: "dead", t: "        @assert_eq(@size_of(usize), 4);" },
          { p: "dead", t: "    }" },
          { p: null, t: "    return 0;" },
          { p: null, t: "}" },
        ],
        c: [
          { p: "gen", t: "static int32_t tnc_m1__clamp_val__i32(int32_t x, int32_t lo, int32_t hi) {" },
          { p: "body", t: "    if (x < lo) { return lo; }" },
          { p: "body", t: "    if (x > hi) { return hi; }" },
          { p: "body", t: "    return x;" },
          { p: null, t: "}" },
          { p: null, t: "" },
          { p: "main", t: "TNC_EXPORT int main(void) {" },
          { p: "call", t: "    int32_t const c = tnc_m1__clamp_val__i32(15, 0, 10);" },
          { p: "when", t: '    { tinoc_assert((sizeof(size_t) == 8ULL), "@assert_eq"); }' },
          { p: "dead", t: "    /* untaken `when` branch emits zero C code */" },
          { p: null, t: "    return 0;" },
          { p: null, t: "}" },
        ],
        notes: {
          gen: "$T generic parameter with compile-time `where @is_int($T)` constraint monomorphizes cleanly to i32.",
          call: "Concrete call clamp_val(i32, ...) invokes the specialized static C function with zero runtime dispatch.",
          when: "Compile-time `when` evaluates @target_pointer_width() == 64 during sema.",
          dead: "Untaken `when` branches are neither type-checked nor emitted to C11.",
        },
      },
      errors: {
        tncFile: "errors.tnc",
        cFile: "errors.c",
        tnc: [
          { p: "enum", t: "enum MathErr : error { DivByZero, }" },
          { p: null, t: "" },
          { p: "sig", t: "proc safe_div(a: i32, b: i32): MathErr!i32 {" },
          { p: "err", t: "    if b == 0 { return MathErr.DivByZero; }" },
          { p: "ok", t: "    return a / b;" },
          { p: null, t: "}" },
          { p: null, t: "" },
          { p: "try", t: "proc div_plus_one(a: i32, b: i32): MathErr!i32 {" },
          { p: "try", t: "    let q: i32 = try safe_div(a, b);" },
          { p: "ok", t: "    return q + 1;" },
          { p: null, t: "}" },
          { p: "catch", t: "let res: i32 = div_plus_one(20, 4) catch -1;" },
        ],
        c: [
          { p: "enum", t: "struct tnc_res_1 { bool is_err; union { int32_t ok; tnc_m1__MathErr err; }; };" },
          { p: null, t: "" },
          { p: "sig", t: "static tnc_res_1 tnc_m1__safe_div(int32_t a, int32_t b) {" },
          { p: "err", t: "    if (b == 0) return (tnc_res_1){ .is_err = true, .err = MathErr_DivByZero };" },
          { p: "ok", t: "    return (tnc_res_1){ .is_err = false, .ok = tinoc_div_i32(a, b) };" },
          { p: null, t: "}" },
          { p: null, t: "" },
          { p: "try", t: "tnc_res_1 _tnc_try_1 = tnc_m1__safe_div(a, b);" },
          { p: "try", t: "if (_tnc_try_1.is_err) return (tnc_res_1){ .is_err = true, .err = _tnc_try_1.err };" },
          { p: "ok", t: "int32_t const q = _tnc_try_1.ok;" },
          { p: "catch", t: "int32_t const res = _tnc_res_1.is_err ? -1 : _tnc_res_1.ok;" },
        ],
        notes: {
          enum: "Error unions (MathErr!i32) lower to a tagged C struct — zero exceptions, zero stack unwinding.",
          err: "Error variant values start at 1 (0 is reserved for ok).",
          try: "`try` propagates the exact error value with a plain C branch.",
          catch: "`catch` unwraps or supplies a fallback value inline.",
        },
      },
    };

    const tncFileEl = txRoot.querySelector("[data-tnc-file]");
    const cFileEl = txRoot.querySelector("[data-c-file]");
    const tncCodeEl = txRoot.querySelector("[data-tnc-code]");
    const cCodeEl = txRoot.querySelector("[data-c-code]");
    const noteEl = txRoot.querySelector("[data-pair-note]");
    const panesEl = txRoot.querySelector(".tc-split-panes");

    let currentKey = "borrows";
    let pinnedPair = null;
    let hoverPair = null;

    function updateHighlight() {
      const active = hoverPair || pinnedPair;
      const ex = EXAMPLES[currentKey];
      txRoot.querySelectorAll(".tc-ln").forEach((ln) => {
        const p = ln.getAttribute("data-pair");
        if (!active) {
          ln.classList.remove("is-active", "is-dim");
        } else if (p === active) {
          ln.classList.add("is-active");
          ln.classList.remove("is-dim");
        } else {
          ln.classList.remove("is-active");
          ln.classList.add("is-dim");
        }
      });
      if (noteEl) {
        noteEl.textContent = active && ex.notes[active]
          ? ex.notes[active]
          : "Hover or click any line to inspect how Tinoc lowers it to clean C11.";
      }
    }

    function renderEx(key) {
      currentKey = key;
      pinnedPair = null;
      hoverPair = null;
      const ex = EXAMPLES[key];
      if (tncFileEl) tncFileEl.textContent = ex.tncFile;
      if (cFileEl) cFileEl.textContent = ex.cFile;

      tncCodeEl.innerHTML = ex.tnc.map((row) =>
        `<span class="tc-ln"${row.p ? ` data-pair="${row.p}" tabindex="0"` : ""}>${hlLine(row.t, "tnc") || " "}</span>`
      ).join("");
      cCodeEl.innerHTML = ex.c.map((row) =>
        `<span class="tc-ln"${row.p ? ` data-pair="${row.p}"` : ""}>${hlLine(row.t, "c") || " "}</span>`
      ).join("");

      updateHighlight();
    }

    panesEl.addEventListener("pointerover", (e) => {
      const ln = e.target.closest(".tc-ln[data-pair]");
      if (!ln) return;
      hoverPair = ln.getAttribute("data-pair");
      updateHighlight();
    });
    panesEl.addEventListener("pointerleave", () => {
      hoverPair = null;
      updateHighlight();
    });
    panesEl.addEventListener("click", (e) => {
      const ln = e.target.closest(".tc-ln[data-pair]");
      if (!ln) return;
      const p = ln.getAttribute("data-pair");
      pinnedPair = pinnedPair === p ? null : p;
      updateHighlight();
    });
    panesEl.addEventListener("focusin", (e) => {
      const ln = e.target.closest(".tc-ln[data-pair]");
      if (!ln) return;
      hoverPair = ln.getAttribute("data-pair");
      updateHighlight();
    });

    bindTablist(txRoot, (tab) => renderEx(tab.getAttribute("data-ex")));
    renderEx("borrows");
  }

  /* ========================================================================
     3. Interactive Allocator & Memory Strategy Explorer
     ======================================================================== */
  const allocRoot = document.querySelector('[data-showcase="alloc"]');
  if (allocRoot) {
    const STRATEGIES = {
      arena: {
        desc: "O(1) bump-pointer arena for request/frame lifetimes. No per-object free — reclaim everything at once with arena.reset() or defer arena.destroy().",
        cap: "16 KB",
        unitBytes: 2048,
        slots: 8,
        canFree: false,
        initial: [1, 1, 0, 0, 0, 0, 0, 0],
        code: `mut arena = Arena.create(kb(16));\ndefer arena.destroy();\nmut nums = Vec(i32).init_in(arena.allocator());`,
      },
      fba: {
        desc: "Zero-syscall stack/static bump allocator over a caller-owned []mut u8 buffer. Deterministic capacity — ideal for embedded or hot loops.",
        cap: "256 B (stack)",
        unitBytes: 32,
        slots: 8,
        canFree: true,
        initial: [1, 1, 0, 0, 0, 0, 0, 0],
        code: `mut stack_buf: [256]u8 = [];\nmut fba = FixedBufferAllocator.init(stack_buf[0..256]);\nmut label = String.init_in(fba.allocator());`,
      },
      pool: {
        desc: "O(1) fixed-size block freelist over a caller buffer. Freed slots return immediately to the freelist with zero fragmentation.",
        cap: "8 × 32 B blocks",
        unitBytes: 32,
        slots: 8,
        canFree: true,
        initial: [1, 2, 1, 0, 0, 0, 0, 0], // 0=empty, 1=used, 2=freed/reusable
        code: `mut pool_buf: [256]u8 = [];\nmut pool = PoolAllocator.init(pool_buf[0..256], 32);\nlet slot: *mut i64 = pool.allocator().alloc_one(i64);`,
      },
      tracking: {
        desc: "Debug wrapper around heap_allocator() that records peak bytes and flags unfreed allocations in #test blocks via tracker.has_leaks().",
        cap: "heap (tracked)",
        unitBytes: 64,
        slots: 8,
        canFree: true,
        initial: [1, 1, 0, 0, 0, 0, 0, 0],
        code: `mut tracker = TrackingAllocator.init(heap_allocator());\nmut msg = String.from_str_in(tracker.allocator(), "explicit");\n@assert(!tracker.has_leaks());`,
      },
    };

    const strip = allocRoot.querySelector("[data-mem-strip]");
    const descEl = allocRoot.querySelector("[data-alloc-desc]");
    const codeEl = allocRoot.querySelector("[data-alloc-code]");
    const usedEl = allocRoot.querySelector('[data-stat="used"]');
    const capEl = allocRoot.querySelector('[data-stat="cap"]');
    const extraEl = allocRoot.querySelector("[data-stat-extra]");
    const freeBtn = allocRoot.querySelector("[data-free-btn]");

    let mode = "arena";
    let state = [];
    let peak = 0;

    function renderAlloc() {
      const cfg = STRATEGIES[mode];
      const usedCount = state.filter((v) => v === 1).length;
      const usedBytes = usedCount * cfg.unitBytes;
      peak = Math.max(peak, usedBytes);

      if (usedEl) usedEl.textContent = usedBytes >= 1024 ? `${(usedBytes / 1024).toFixed(0)} KB` : `${usedBytes} B`;
      if (capEl) capEl.textContent = cfg.cap;
      if (freeBtn) freeBtn.disabled = !cfg.canFree || usedCount === 0;
      if (extraEl) {
        if (mode === "tracking") {
          extraEl.innerHTML = `has_leaks: <strong style="color:${usedCount > 0 ? "var(--warn)" : "var(--accent)"}">${usedCount > 0 ? "true" : "false"}</strong> · peak: <strong>${peak} B</strong>`;
        } else if (mode === "arena") {
          extraEl.textContent = "per-object free: n/a (bulk reset)";
        } else if (mode === "pool") {
          const reusable = state.filter((v) => v === 2).length;
          extraEl.innerHTML = `freelist: <strong>${reusable} reusable</strong>`;
        } else {
          extraEl.textContent = "heap syscalls: 0";
        }
      }

      strip.innerHTML = state.map((v, i) => {
        let cls = "tc-blk";
        let lbl = "free";
        if (v === 1) {
          cls += mode === "tracking" ? " is-leak" : " is-used";
          lbl = `#${i + 1}`;
        } else if (v === 2) {
          cls += " is-freed";
          lbl = "reuse";
        }
        return `<div class="${cls}"><span>${lbl}</span></div>`;
      }).join("");
    }

    function selectMode(m) {
      mode = m;
      const cfg = STRATEGIES[mode];
      state = cfg.initial.slice();
      peak = state.filter((v) => v === 1).length * cfg.unitBytes;
      if (descEl) descEl.textContent = cfg.desc;
      if (codeEl) codeEl.innerHTML = cfg.code.split("\n").map((l) => hlLine(l, "tnc")).join("\n");
      renderAlloc();
    }

    allocRoot.addEventListener("click", (e) => {
      const act = e.target.closest("[data-act]")?.getAttribute("data-act");
      if (!act) return;
      if (act === "alloc") {
        // Pool prefers reusable slots first
        let idx = mode === "pool" ? state.indexOf(2) : -1;
        if (idx === -1) idx = state.indexOf(0);
        if (idx !== -1) state[idx] = 1;
      } else if (act === "free" && STRATEGIES[mode].canFree) {
        const idx = state.lastIndexOf(1);
        if (idx !== -1) state[idx] = mode === "pool" ? 2 : 0;
      } else if (act === "reset") {
        state = state.map(() => 0);
      }
      renderAlloc();
    });

    bindTablist(allocRoot, (tab) => selectMode(tab.getAttribute("data-alloc")));
    selectMode("arena");
  }

  /* ========================================================================
     4. Interactive One-Binary Toolchain Terminal
     ======================================================================== */
  const termRoot = document.querySelector('[data-showcase="term"]');
  if (termRoot) {
    const CMDS = {
      new: {
        cmd: "tinoc new demo_proj",
        out: `$ tinoc new demo_proj\ntinoc[BIN]: demo_proj (demo_proj)\n  ├─ tinoc.tncc\n  ├─ .gitignore\n  ╰─ src/main.tnc`,
        flags: ["--bin", "--lib", "--name <name>", "--force"],
      },
      run: {
        cmd: "tinoc run examples/std_allocators.tnc",
        out: `$ tinoc run examples/std_allocators.tnc\ntinoc[RUN]: examples/std_allocators.tnc\n  ╭─[ debug · builtin libtcc JIT ]\n  ├─ front    1.42 ms  lex · parse · sema · codegen\n  ├─ cc      14.80 ms  <jit>\n  ╰─ ok      16.22 ms\narena vec len=10, last=81, used=64 bytes\nstack string='tinoc beta-v1.0-p1', used=33/256 bytes\nleaks after deinit: false`,
        flags: ["--cc builtin|clang|gcc|tcc", "--timings", "-- args"],
      },
      build: {
        cmd: "tinoc build --release",
        out: `$ tinoc build --release\ntinoc[BUILD]: src/main.tnc\n  ╭─[ release · clang -O2 ]\n  ├─ front    0.31 ms  lex · parse · sema · codegen\n  ├─ cc     412.10 ms  tinoc-out/release/demo_proj\n  ╰─ ok     412.41 ms`,
        flags: ["--debug", "--release", "--fast", "--c11", "--c23", "--keep-c", "--target <triple>"],
      },
      test: {
        cmd: "tinoc test --all",
        out: `$ tinoc test --all\ntinoc[TEST]: src/main.tnc\n  ├─ ✓ vec2_scale explicit borrow         0.01 ms\n  ├─ ✓ arena temp checkpoint and defer    0.04 ms\n  ╰─ ok  2/2 passed (0.05 ms)`,
        flags: ["--filter <str>", "--all", "--include-std", "--only-fail"],
      },
      emit: {
        cmd: "tinoc emit src/main.tnc",
        out: `$ tinoc emit src/main.tnc\nstruct tnc_m1__Vec2 { int32_t x; int32_t y; };\nTNC_UNUSED static void tnc_m1__vec2_scale(tnc_m1__Vec2 * v, int32_t f) {\n    tinoc_mul_assign_i32(&((*v).x), f);\n    tinoc_mul_assign_i32(&((*v).y), f);\n}\nTNC_EXPORT int main(void) { ... }`,
        flags: ["-o out.c", "--c11", "--c23", '-e "<code>"'],
      },
      fmt: {
        cmd: "tinoc fmt --check",
        out: `$ tinoc fmt --check\ntinoc[FMT]: 4 file(s) · modern\n  ╰─ ok  0 unformatted · 0.29 ms`,
        flags: ["--check", "--stdin", "--style modern|classic"],
      },
      pkg: {
        cmd: "tinoc pkg list",
        out: `$ tinoc pkg list\ntinoc[PKG]: demo_proj (tinoc.lock pinned)\n  ├─ json   git  v0.1.0  (sha256 verified)\n  ╰─ math   path ../math_lib`,
        flags: ["add --path", "add --git --tag", "update", "sync", "tree", "vendor", "remove"],
      },
      lsp: {
        cmd: "tinoc lsp",
        out: `$ tinoc lsp\ntinoc-lsp ready (JSON-RPC 2.0 over stdio)\n  ├─ diagnostics   real-time lex · parse · sema\n  ├─ hover         types, proc signatures, doc comments\n  ├─ completion    symbols, fields, std modules (. @ # $)\n  ╰─ formatting    tinoc fmt (modern | classic)`,
        flags: ["--style modern|classic", "-std=<path>", "Helix · Neovim · Zed · VS Code"],
      },
    };

    const outEl = termRoot.querySelector("[data-term-out]");
    const flagsEl = termRoot.querySelector("[data-term-flags]");
    const copyBtn = termRoot.querySelector("[data-term-copy]");
    let activeCmd = "new";

    function renderCmd(key) {
      activeCmd = key;
      const item = CMDS[key];
      if (outEl) outEl.textContent = item.out;
      if (flagsEl) {
        flagsEl.innerHTML = item.flags.map((f) => `<span class="flag-chip">${esc(f)}</span>`).join("");
      }
      if (copyBtn) copyBtn.setAttribute("data-copy-text", item.cmd);
    }

    bindTablist(termRoot, (tab) => renderCmd(tab.getAttribute("data-cmd")));
    renderCmd("new");
  }
})();
