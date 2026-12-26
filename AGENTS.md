# AGENTS.md — Quarto

4-up generative print-plate studio built from [`maximusmaximus/atelier`](https://github.com/maximusmaximus/atelier).

## Commands
- `npm run check` — hygiene, unit tests, Vite build, 200 KB gzip bundle budget.
- `npm run mcp:stdio` — zero-dep offline stdio MCP server.
- `npm run smoke -- <worker-url> <pages-url>` — live smoke checks.

## Guardrails
- Keep `src/core/quarto.js` deterministic for identical seed strings.
- Never skip, weaken, or delete tests (`TEST-2`).
