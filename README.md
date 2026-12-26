# Tinoc Website

Static website for the [Tinoc](https://github.com/tinoc-lang/tinoc) programming language (`beta-v1.0-p1`).

## Pages

- `index.html` — Homepage with intro snippet, 4-tab code switcher (`structs & procs`, `explicit memory`, `c interop`, `libtcc jit`), C11 output example, toolchain CLI example, and compiler error example.
- `install.html` — Quick install scripts for Linux, macOS, Termux, and Windows, plus build-from-source and editor setup instructions.
- `docs.html` — Portal to [The Tinoc Book](https://tinoc-book.vercel.app), compiler CLI reference, `std` library overview, and editor/C backend tooling.
- `changelog.html` — Current `beta-v1.0-p1` release summary and vertical timeline for `p2` and `p3`.
- `community.html` — Links to Discord, GitHub, The Tinoc Book, and Tinocord.
- `404.html` — Clean fallback page.

## Stack

- Pure static HTML, CSS, and minimal vanilla JS (zero build step).
- Self-hosted open-source fonts in `assets/fonts/` (`Lexend`, `Outfit`, `Cascadia Mono`).
- `assets/css/style.css` — Single stylesheet using Tinoc's Obsidian (`#0B0E0D`), Pine Jade (`#0D6E4D`), and Signal Emerald (`#10D48B`) palette.
- `assets/js/site.js` — Tabbed code switcher, sticky section jump bar, and copy-to-clipboard buttons.

## Local Preview

```sh
python3 -m http.server 8080
```

Then open `http://localhost:8080`.
