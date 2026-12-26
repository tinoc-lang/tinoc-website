# Tinoc Website

Static website for the [Tinoc](https://github.com/tinoc-lang/tinoc) programming language (`beta-v1.0-p1`).

## Local Preview

Run the included zero-dependency local server with Node.js, Bun, or Deno (it disables browser caching and serves `404.html` automatically):

```sh
node server.js
# or
bun server.js
# or
deno run --allow-net --allow-read server.js
```

Then open `http://127.0.0.1:8080` in your browser. Set `PORT=3000` or `HOST=0.0.0.0` (to test on your phone over Wi-Fi) if needed.

## Design & Architecture

- **Zero frameworks, zero runtime dependencies:** Plain HTML, CSS, inline SVG, and minimal vanilla JavaScript (`assets/js/site.js`).
- **Self-hosted typography:** `Lexend` (headings), `Outfit` (body), and `Cascadia Mono` (code) served from `assets/fonts/`.
- **Visual language:** Pine-Slate dark canvas (`#141B19`), warm sage-paper light bands (`#F6F6F0` / `#E7F0E9`), Pine Jade (`#0D6E4D`), and Signal Emerald (`#10D48B`).
- **Interactive craft:**
  - Animated inline hero mark with double-rAF entrance and subtle hover tilt (desktop) plus a clean above-the-fold mobile hero.
  - Concentric double-bezel `Tinoc ↔ C11 ↔ libtcc JIT` inspector (`point.tnc`, `emit C11`, `tinoc run`) with sweeping busy rail and output arrival flash.
  - Inline SVG compiler pipeline diagram and Oxc-style horizontal build-mode timing bars.
  - Accessible keyboard tabs with mobile auto-centering, sticky section jump bars, and prompt-stripping copy buttons across pages.
  - Full `prefers-reduced-motion` support and WCAG AA/AAA text contrast.

## License

Dual-licensed under MIT and Apache-2.0.
