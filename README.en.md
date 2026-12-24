# LotteryLab Workbench

> An Electron desktop app for **local study of publicly published lottery draw records** — local knowledge base, post-hoc statistics, visualization, and offline simulation. It is a technical portfolio project, **not** a betting, ticket-selling, or prediction product.

[![CI](https://github.com/li2992193832-creator/lotterylab-workbench/actions/workflows/ci.yml/badge.svg)](https://github.com/li2992193832-creator/lotterylab-workbench/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D22-brightgreen)](https://nodejs.org)
[![Platform](https://img.shields.io/badge/platform-Windows%2064--bit-blue)](#)

<p align="center">
  <img src="design-shots/social-preview.png" alt="LotteryLab Workbench — Electron 45 + Vue 3.5 desktop client with a local knowledge base, ECharts visualization and streaming LLM summaries" width="880">
</p>

---

## What this is

LotteryLab does exactly four things:

1. Browse publicly published draw announcements, stored locally in SQLite;
2. Run **post-hoc** statistics over that local history (frequency, gaps, odd/even, range, tails);
3. Render that history as interactive charts and heatmaps;
4. Package all of the above into an installable Windows desktop client with auto-update.

Every draw is independent. Historical frequency never implies future probability. The app contains **no** prediction, number recommendation, purchase, payment, or payout features.

## Screenshots

<p align="center">
  <img src="design-shots/showcase-9pages.png" alt="Nine screens: Dashboard, Records, Trends, Heatmap, Simulation, Data, Settings, Terms, Privacy" width="880">
</p>

All nine screens are captured from a real local run and laid out into a single board by `tools/make-showcase.py` (Pillow: rounded corners, drop shadows, typography). Individual 1440×1024 PNGs live in [`design-shots/screenshots/`](design-shots/screenshots/).

```bash
pip install pillow
python tools/make-showcase.py
```

## Tech stack

| Layer | Stack |
|---|---|
| Frontend | Vue 3.5 · Vite 5.4 · Pinia · Vue Router · Naive UI · ECharts 5 · Less |
| Local backend | Node.js with built-in `node:sqlite` (zero native build deps), SSE streaming proxy |
| Desktop shell | Electron 45 · electron-builder · electron-updater |
| Tests | Node built-in test runner — 386 cases across core / analyzer / llm / pick / remote |

## Architecture

```
┌──────────────────────────────────────────────────────┐
│  Renderer (Vue 3 + Vite)                              │
│  Views ─ Stores (Pinia) ─ API client ─ ECharts        │
└───────────────────────────┬──────────────────────────┘
                            │  HTTP / SSE  (127.0.0.1:3001)
┌───────────────────────────┴──────────────────────────┐
│  Local backend (Node ESM)                             │
│  api.mjs → sync.mjs → sources/* ─→ db.mjs (node:sqlite)│
│  analyzer.mjs (pure stats)   llm/ (provider fallback) │
└───────────────────────────┬──────────────────────────┘
                            │
┌───────────────────────────┴──────────────────────────┐
│  Electron main ─── window / updater / IPC             │
│  electron-builder → NSIS installer → GitHub Release   │
└──────────────────────────────────────────────────────┘
```

## Quick start

Requires **Node.js ≥ 22** (verified on v22.23.2).

```bash
npm install

# Browser form
npm run server   # terminal 1 — local backend on 127.0.0.1:3001
npm run dev      # terminal 2 — frontend on http://localhost:3000

# Desktop form
npm run electron:dev

# Tests (386 cases)
npm test

# Build
npm run build           # web assets → dist/
npm run electron:build  # Windows NSIS installer → release/
```

Full walkthrough: [`docs/DEPLOY-GUIDE.md`](docs/DEPLOY-GUIDE.md).

## LLM panel

Pluggable providers with priority-based fallback — local Ollama by default, plus 10 built-in templates (Ollama, MiniMax, DeepSeek, Zhipu GLM, OpenAI, Qwen/DashScope, Kimi, SiliconFlow, Gemini, gateway) and any OpenAI-compatible endpoint (custom `baseURL` + key + model). Picking a platform in "Quick add" pre-fills the endpoint and model name; cloud templates without a key never enter the fallback chain. Keys stay on your machine and are never uploaded. The system prompt is fixed to objective description of historical statistics only.

## Data & privacy

- Draw records, preferences and simulation results stay **local** (SQLite + JSON / localStorage).
- In desktop form, data lives under `%APPDATA%\LotteryLab 彩研工作台\`, not in the install directory.
- No telemetry, no account system, no server-side storage.
- **Voice** (v1.1.0): speech input and optional read-aloud use the built-in Windows Chinese engine only — offline, no audio uploaded.
- **Remote access** (v1.1.0): the backend listens on the LAN; a phone on the same Wi-Fi can open a token-protected read-only page. Feishu bot runs over a long connection in direct chat only (read-only, no system commands). Push channels: WeCom robot, ServerChan, generic webhook.

## Code signing

The installer is currently **unsigned**, so Windows SmartScreen may show an "Unknown publisher" prompt on first run. This is normal for unsigned builds. See README §7 for signing options.

## Compliance

This project provides **no** betting, ticket sales, proxy purchasing, fund handling, paid prediction, or number recommendation services. Lottery is a game of independent random draws; historical frequency, gaps and hot/cold patterns do not represent future probability. Not for users under 18.

## License

MIT © 弈博云天 — see [LICENSE](LICENSE). The license does not waive the compliance disclaimer above.

---

Also available in [简体中文](README.md).
