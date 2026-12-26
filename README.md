# Quarto

> 4-up generative print-plate and editorial diagram studio with prefix-switched grammars (`G`, `R`, `W`, `T`, `M`, `C`), an interruptible stroke plotter, and a WCAG proofread lens.

Built from [`maximusmaximus/atelier`](https://github.com/maximusmaximus/atelier) brief [`research/2026-12-19-quarto.md`](https://github.com/maximusmaximus/atelier/blob/main/research/2026-12-19-quarto.md).

- **Live App (Cloudflare):** https://quarto.maxinfeld-artshow.workers.dev
- **GitHub Pages Demo:** https://maximusmaximus.github.io/quarto/
- **MCP Endpoint:** https://quarto.maxinfeld-artshow.workers.dev/mcp
- **Agent Handbook:** https://quarto.maxinfeld-artshow.workers.dev/llms.txt

## Inspired by

Ideas only. No code is copied from these repositories.

| Repository | License | Idea taken |
| --- | --- | --- |
| [xzx34/PaperDraw](https://github.com/xzx34/PaperDraw) | Apache-2.0 | 4-up parallel aesthetic comparison workflow with human selection and proofreading pass. |
| [kaicianflone/LoomNano](https://github.com/kaicianflone/LoomNano) | Apache-2.0 | Offline prefix-switched generative grammar (`G`, `R`, `W`, `T`, `M`, `C`) with inspectable token weights. |
| [jd-opensource/AnyDive](https://github.com/jd-opensource/AnyDive) | Apache-2.0 | Real-time interruptible steering mid-stroke without losing cursor position. |

## For Humans

Open the [Live App](https://quarto.maxinfeld-artshow.workers.dev) or [GitHub Pages Demo](https://maximusmaximus.github.io/quarto/):
- Edit the motif (`G:harmonic-flora-04`) or click any prefix pill (`G/R/W/T/M/C`) to regenerate all four plates in parallel.
- Click any plate to promote it into the **Interruptible Plotter**; click **Hold / Interrupt** mid-stroke, **Redirect Grammar**, and **Plot / Resume**.
- Export vector SVG, PNG, `.quarto.json`, or copy a remixable share URL.

### Local development & verification

```sh
npm install
npm run check
npm run dev
```

## For AI Agents (MCP & CLI)

### Antigravity / Gemini CLI / Cursor / Claude Desktop

```json
{
  "mcpServers": {
    "quarto": { "httpUrl": "https://quarto.maxinfeld-artshow.workers.dev/mcp" }
  }
}
```

### Offline stdio MCP & smoke check

```sh
node scripts/mcp-stdio.mjs
node scripts/smoke.mjs https://quarto.maxinfeld-artshow.workers.dev https://maximusmaximus.github.io/quarto/
```

### Tailored MCP Tools

- `quarto_list_grammars` — all 6 prefix grammars (`G/R/W/T/M/C`).
- `quarto_compose_prefix` — parse motif & emit deterministic primitives.
- `quarto_proofread_plate` — check WCAG ink-on-paper contrast and density.
- Plus `quarto_info`, `quarto_list_presets`, `quarto_validate_recipe`, `quarto_create_draft`, `quarto_export_spec`.

## License

MIT — see [LICENSE](LICENSE).
