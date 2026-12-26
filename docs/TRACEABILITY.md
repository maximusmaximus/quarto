# Quarto Traceability Matrix

| Family | Implementation | Test / Gate |
| --- | --- | --- |
| `NAME` | `README.md`, `.atelier.json` (Inspired by + Apache-2.0 licenses) | `scripts/check-hygiene.mjs` |
| `UI` | `src/web/index.html`, `src/web/styles.css` (responsive 2x2 sheet, 44px targets, light/dark) | Build + manual check |
| `INFO` | Top-right `.info-btn` on every module + Escape close | `src/web/app.js` |
| `DATA` | `localStorage` draft auto-save, SVG/PNG/JSON export, Remix `?d=` | `tests/unit/quarto.test.mjs` |
| `SHARE` | `src/worker/index.js` (`/s/<id>`, `/og/<id>.png` real 1200×630 2x2 miniature PNG) | `tests/unit/quarto.test.mjs`, `scripts/smoke.mjs` |
| `PAGES` | `.github/workflows/pages.yml` + GH Pages banner | Live HTTP 200 check |
| `SENS` | `PairingRoom` DO + `/api/v1/pairing` (15m TTL) | Worker route + DO binding |
| `LOGO` | Quarto Fold Mark SVG with `prefers-reduced-motion: reduce` | `src/web/styles.css` |
| `PERF` | Vite build + 200 KB gz budget gate | `npm run check:budget` |
| `CF` | `wrangler.jsonc` (staging/production + DO migration) + `scripts/provision-cf.mjs` | Live deploy + `scripts/smoke.mjs` |
| `PRIV` | `/privacy` & `/terms` routes (discloses cookies, sensors, `actor_kind`) | Worker routes |
| `TEST` | `tests/unit/quarto.test.mjs`, `scripts/smoke.mjs`, `.github/workflows/ci.yml` | `npm run check` |
| `HYG` | `scripts/check-hygiene.mjs` + `secret-shield` | Pre-commit + CI |
| `MCP` | `src/mcp/server.js` (8 tools), `scripts/mcp-stdio.mjs`, `server.json`, `glama.json`, `gemini-extension.json`, `llms.txt` | `tests/unit/quarto.test.mjs`, `scripts/smoke.mjs` |
| `AGENT` | `src/core/actor.js`, `<link rel="mcp">`, `Accept: text/markdown` / `application/json` negotiation | `tests/unit/quarto.test.mjs`, `scripts/smoke.mjs` |
