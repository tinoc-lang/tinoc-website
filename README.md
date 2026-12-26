# Tinoc Website

Static website for the [Tinoc](https://github.com/tinoc-lang/tinoc) programming language (`beta-v1.0-p1`).

## Local Preview

Run the included local server with Node.js, Bun, or Deno 2. It needs no packages, turns off browser caching, and serves `404.html` for missing routes:

```sh
node server.js
# or
bun server.js
# or
deno run --allow-net --allow-read server.js
```

Then open `http://127.0.0.1:8080` in your browser. Set `PORT=3000` or `HOST=0.0.0.0` if you want to preview on your phone over Wi-Fi.

## What Is Inside

- Plain HTML, CSS, SVG, and vanilla JavaScript (`assets/js/site.js`), with no frameworks or build step.
- Self-hosted fonts (`Lexend`, `IBM Plex Sans`, and `Cascadia Mono`) in `assets/fonts/`.
- Six static pages: `index.html`, `install.html`, `docs.html`, `changelog.html`, `community.html`, and `404.html`.
- Code tabs with a `point.tnc` / `emit C11` / `tinoc run` viewer, compiler pipeline SVG, sticky section jump bars, and copy buttons.
- Full `prefers-reduced-motion` support and keyboard navigation.

## License

Dual-licensed under MIT and Apache-2.0.
