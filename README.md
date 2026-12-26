# tinoc-website

Official static website for [**Tinoc**](https://github.com/tinoc-lang/tinoc) (`beta-v1.0-p1`) — a procedural systems programming language with zero hidden costs, direct C11/C23 interop, explicit allocators, and a one-binary toolchain.

Live at **https://tinoc-lang.vercel.app/**

## Pages

| Page | Purpose |
| --- | --- |
| [`index.html`](index.html) | Landing page with Agent/Terminal install switcher, live Tinoc → C11 transpile explorer, allocator visualizer, toolchain terminal, stdlib overview, and `p1`/`p2`/`p3` roadmap |
| [`docs.html`](docs.html) | `beta-v1.0-p1` quick reference, `tinoc.tncc` manifest example, and portal to [The Tinoc Programming Book](https://tinoc-book.vercel.app) |
| [`install.html`](install.html) | Verified Linux/macOS/Termux (`install.sh`), Windows PowerShell (`install.ps1`), build-from-source, Helix/Neovim/Zed LSP, and AI Agent skill setup |
| [`changelog.html`](changelog.html) | `beta-v1.0-p1` highlights, rolling builds, and `p2`/`p3` roadmap milestones |
| [`community.html`](community.html) | Official `tinoc-lang` repositories, Discord, and contributor workflow |
| [`404.html`](404.html) | Branded error recovery page with root-relative assets |

## Stack

Zero-build static HTML + CSS + vanilla JS:
- `assets/css/style.css` — Industrial-editorial 2-column design system (Obsidian + Signal Emerald dark mode, Paper + Pine Jade light mode, WCAG AA/AAA).
- `assets/js/site.js` — Theme toggle, mobile nav drawer, copy-to-clipboard, cached GitHub stats.
- `assets/js/showcases.js` — Zero-dependency interactive landing-page demos.

## Local Preview

```sh
python3 -m http.server 8000
```
