import { classifyActor } from "../core/actor.js";
import { createCanvasBuffer, fillRect, fillCircle, hexToRgb, encodePng } from "../core/png.js";
import { APP_META, PRESETS, STYLES, composePrimitives, proofreadPlate, decodeSharePayload, validateRecipe, createPairingCode, isPairingActive } from "../core/quarto.js";
import { buildTools, handleMcpRpc } from "../mcp/server.js";
import { verifyGoogleIdToken, recordUsage } from "./auth.js";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, accept, x-atelier-actor, x-agent-client, authorization",
};
const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

export class PairingRoom {
  constructor(state) { this.state = state; }
  async fetch(request) {
    const url = new URL(request.url);
    if (request.headers.get("upgrade")?.toLowerCase() === "websocket") {
      const meta = (await this.state.storage.get("session")) || createPairingCode();
      if (!isPairingActive(meta)) return new Response("Pairing expired", { status: 410 });
      await this.state.storage.put("session", meta);
      const [client, server] = Object.values(new WebSocketPair());
      this.state.acceptWebSocket(server);
      return new Response(null, { status: 101, webSocket: client });
    }
    if (url.pathname.endsWith("/end") && request.method === "POST") {
      const meta = (await this.state.storage.get("session")) || {};
      meta.ended = true;
      await this.state.storage.put("session", meta);
      for (const ws of this.state.getWebSockets()) { try { ws.close(1000, "ended"); } catch {} }
      return new Response(JSON.stringify({ ok: true, ended: true }), { headers: { "content-type": "application/json" } });
    }
    return new Response(JSON.stringify({ active: isPairingActive(await this.state.storage.get("session")) }), { headers: { "content-type": "application/json" } });
  }
  async webSocketMessage(ws, message) {
    for (const peer of this.state.getWebSockets()) { if (peer !== ws) { try { peer.send(message); } catch {} } }
  }
  async webSocketClose() {}
}

export async function renderQuartoOgPng(plate) {
  const style = STYLES.find((s) => s.id === plate.styleId) || STYLES[0];
  const paper = hexToRgb(style.paper);
  const ink = hexToRgb(style.ink);
  const accent = hexToRgb(style.accent);
  const secondary = hexToRgb(style.secondary);
  const buf = createCanvasBuffer(1200, 630, [22, 24, 30]);
  // Left 62% renders real 2x2 Quarto Sheet miniature of user's motif!
  const qw = 330;
  const qh = 250;
  STYLES.forEach((st, idx) => {
    const ox = 48 + (idx % 2) * (qw + 20);
    const oy = 52 + Math.floor(idx / 2) * (qh + 20);
    const pRgb = hexToRgb(st.paper);
    const iRgb = hexToRgb(st.ink);
    const aRgb = hexToRgb(st.accent);
    const sRgb = hexToRgb(st.secondary);
    fillRect(buf, ox, oy, qw, qh, pRgb, 1);
    const prims = composePrimitives(plate, qw, qh);
    for (const p of prims) {
      const col = p.role === "accent" ? aRgb : p.role === "secondary" ? sRgb : iRgb;
      if (p.kind === "rect") fillRect(buf, ox + p.x, oy + p.y, p.w, p.h, col, 0.78);
      else if (p.kind === "circle") fillCircle(buf, ox + p.x, oy + p.y, Math.max(3, p.r * 0.7), col, 0.88);
    }
  });
  // Right 38% registration card
  fillRect(buf, 770, 52, 382, 520, paper, 1);
  fillRect(buf, 804, 110, 290, 24, ink, 0.92);
  fillRect(buf, 804, 152, 200, 14, ink, 0.55);
  fillRect(buf, 804, 210, 110, 32, accent, 0.92);
  // 4-swatch bar
  [paper, ink, accent, secondary].forEach((c, idx) => fillRect(buf, 804 + idx * 72, 460, 56, 48, c, 1));
  fillCircle(buf, 1102, 520, 10, accent, 1);
  return encodePng(buf);
}

function llmsTxt(baseUrl, env) {
  return [
    "# Quarto",
    "",
    `4-up generative print-plate studio built from https://github.com/maximusmaximus/atelier (${APP_META.brief}).`,
    "",
    `- **Live App:** ${baseUrl}`,
    `- **GitHub Pages Demo:** ${env.PAGES_URL || "https://maximusmaximus.github.io/quarto/"}`,
    `- **MCP Endpoint:** ${baseUrl}/mcp (Streamable HTTP, JSON-RPC 2.0)`,
    `- **Discovery:** ${baseUrl}/.well-known/mcp.json`,
    `- **OG Image:** ${baseUrl}/og/<id>.png (1200x630 PNG 2x2 sheet)`,
    "",
    "## MCP Tools",
    "",
    ...buildTools().map((t) => `- \`${t.name}\`: ${t.description}`),
    "",
  ].join("\n");
}

function legalHtml(kind) {
  const isPrivacy = kind === "privacy";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${isPrivacy ? "Privacy" : "Terms"} — Quarto</title><style>body{font:16px/1.6 system-ui,sans-serif;max-width:72ch;margin:2rem auto;padding:0 1rem;background:#12151e;color:#f4f2ec}a{color:#ff7b6b}</style></head><body><main><h1>${isPrivacy ? "Privacy & Cookies" : "Terms of Use"} — Quarto</h1>${isPrivacy ? `<p>Drafts stay strictly in your browser until you choose Google Sign-In cloud sync or share a link.</p><p>Essential session cookies only after sign-in; zero ad or cross-site tracking cookies.</p><p>Optional motion/voice inputs are opt-in and processed locally. Explicit agent signals (<code>/mcp</code>, <code>X-Atelier-Actor: agent</code>, <code>Accept: text/markdown</code>) increment aggregate <code>actor_kind</code> counters only; human browsers are never fingerprinted.</p><p>Anonymous Web Vitals respect Do Not Track and Global Privacy Control.</p>` : `<p>You retain rights to all compositions you create and export in Quarto. Shared links are public and remixable. MIT license.</p>`}<p><a href="/">Back to Quarto</a></p></main></body></html>`;
}

export async function handleRequest(request, env = {}) {
  const url = new URL(request.url);
  const baseUrl = `${url.protocol}//${url.host}`;
  const actor = classifyActor(request, url);
  const headers = { ...CORS, "x-atelier-detected-actor": actor };

  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (url.pathname === "/healthz") return new Response(JSON.stringify({ ok: true, app: "quarto", actor, bindings: { db: Boolean(env.DB), r2: Boolean(env.MEDIA), kv: Boolean(env.KV), do: Boolean(env.PAIRING_ROOM) } }), { status: 200, headers: { ...headers, "content-type": "application/json" } });
  if (url.pathname === "/api/v1/auth/verify" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const out = await verifyGoogleIdToken(body.idToken, env.GOOGLE_CLIENT_ID);
    return new Response(JSON.stringify(out), { status: out.ok ? 200 : (out.configured ? 401 : 501), headers: { ...headers, "content-type": "application/json" } });
  }
  if (url.pathname === "/api/v1/stats") {
    let rows = [];
    if (env.DB) {
      try { const res = await env.DB.prepare("SELECT day, actor_kind, event, count FROM usage_counters ORDER BY day DESC LIMIT 50").all(); rows = res.results || []; } catch {}
    }
    return new Response(JSON.stringify({ app: "quarto", dbConfigured: Boolean(env.DB), rows }), { status: 200, headers: { ...headers, "content-type": "application/json" } });
  }
  if (url.pathname === "/privacy") return new Response(legalHtml("privacy"), { status: 200, headers: { ...headers, "content-type": "text/html; charset=utf-8" } });
  if (url.pathname === "/terms") return new Response(legalHtml("terms"), { status: 200, headers: { ...headers, "content-type": "text/html; charset=utf-8" } });
  if (url.pathname === "/llms.txt") return new Response(llmsTxt(baseUrl, env), { status: 200, headers: { ...headers, "content-type": "text/markdown; charset=utf-8" } });
  if (url.pathname === "/.well-known/mcp.json") {
    return new Response(JSON.stringify({ name: "quarto", version: APP_META.schemaVersion, transport: "streamable-http", endpoint: `${baseUrl}/mcp`, tools: buildTools().map((t) => ({ name: t.name, description: t.description })) }, null, 2), { status: 200, headers: { ...headers, "content-type": "application/json" } });
  }
  if (url.pathname === "/mcp") {
    if (request.method === "GET") return new Response(JSON.stringify({ endpoint: `${baseUrl}/mcp`, tools: buildTools().map((t) => t.name) }), { status: 200, headers: { ...headers, "content-type": "application/json" } });
    if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers });
    await recordUsage(env, actor, "mcp_call");
    try {
      const result = await handleMcpRpc(await request.json(), { baseUrl });
      return new Response(JSON.stringify(result), { status: 200, headers: { ...headers, "content-type": "application/json" } });
    } catch (e) {
      return new Response(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: String(e.message || e) } }), { status: 400, headers: { ...headers, "content-type": "application/json" } });
    }
  }
  if (url.pathname === "/api/v1/pairing" && request.method === "POST") {
    const s = createPairingCode();
    return new Response(JSON.stringify({ ...s, wsPath: `/ws/pair/${s.code}` }), { status: 200, headers: { ...headers, "content-type": "application/json" } });
  }
  if (url.pathname.startsWith("/ws/pair/") && env.PAIRING_ROOM) {
    const code = url.pathname.slice("/ws/pair/".length).toUpperCase();
    return env.PAIRING_ROOM.get(env.PAIRING_ROOM.idFromName(code)).fetch(request);
  }
  let plate = PRESETS[0];
  const encoded = url.searchParams.get("d");
  if (encoded) {
    try {
      const parsed = decodeSharePayload(encoded);
      if (validateRecipe(parsed).valid) plate = parsed;
    } catch {}
  }
  if (url.pathname.startsWith("/og/") && url.pathname.endsWith(".png")) {
    const png = await renderQuartoOgPng(plate);
    return new Response(png, { status: 200, headers: { ...headers, "content-type": "image/png", "cache-control": "public, max-age=300" } });
  }
  if (url.pathname.startsWith("/s/")) {
    const id = url.pathname.slice(3).replace(/\/$/, "") || "starter";
    const proof = proofreadPlate(plate);
    const accept = (request.headers.get("accept") || "").toLowerCase();
    if (accept.includes("application/json") && !accept.includes("text/html")) {
      return new Response(JSON.stringify({ id, actor, plate, proof, ogImage: `${baseUrl}/og/${id}.png` }), { status: 200, headers: { ...headers, "content-type": "application/json" } });
    }
    if (accept.includes("text/markdown")) {
      return new Response(`# ${plate.title}\n\n- Motif: \`${plate.motif}\`\n- Proofread contrast: ${proof.contrastRatio}:1\n- OG: ${baseUrl}/og/${id}.png\n- MCP: ${baseUrl}/mcp\n`, { status: 200, headers: { ...headers, "content-type": "text/markdown; charset=utf-8" } });
    }
    const qs = encoded ? `?d=${encodeURIComponent(encoded)}` : "";
    return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${esc(plate.title)} — Quarto</title><meta property="og:title" content="${esc(plate.title)} — Quarto"/><meta property="og:description" content="4-up generative print plate (${esc(plate.motif)})"/><meta property="og:image" content="${esc(`${baseUrl}/og/${id}.png${qs}`)}"/><meta property="og:url" content="${esc(`${baseUrl}/s/${id}${qs}`)}"/><meta name="twitter:card" content="summary_large_image"/><link rel="mcp" href="/mcp"/><link rel="alternate" type="text/markdown" href="/llms.txt"/><style>body{font:16px/1.6 system-ui,sans-serif;max-width:860px;margin:2rem auto;padding:0 1rem;background:#14171f;color:#f5f2eb}img{width:100%;height:auto;border-radius:12px}a.btn{display:inline-block;padding:.75rem 1.2rem;background:#d93b2b;color:#fff;font-weight:700;text-decoration:none;border-radius:8px;min-height:44px;box-sizing:border-box}</style></head><body><main><h1>${esc(plate.title)}</h1><img src="${esc(`${baseUrl}/og/${id}.png${qs}`)}" width="1200" height="630" alt="${esc(plate.title)}"/><p>Motif: <code>${esc(plate.motif)}</code> · Contrast: ${proof.contrastRatio}:1</p><p><a class="btn" href="/${qs}">Remix in Quarto</a></p><p><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/llms.txt">llms.txt</a></p></main></body></html>`, { status: 200, headers: { ...headers, "content-type": "text/html; charset=utf-8" } });
  }
  if (url.pathname === "/") {
    const accept = (request.headers.get("accept") || "").toLowerCase();
    if (accept.includes("text/markdown")) return new Response(llmsTxt(baseUrl, env), { status: 200, headers: { ...headers, "content-type": "text/markdown; charset=utf-8" } });
    if (accept.includes("application/json") && !accept.includes("text/html")) return new Response(JSON.stringify({ ...APP_META, actor, mcpUrl: `${baseUrl}/mcp`, presets: PRESETS }), { status: 200, headers: { ...headers, "content-type": "application/json" } });
  }
  if (env.ASSETS) return env.ASSETS.fetch(request);
  return new Response("Not Found", { status: 404, headers });
}

export default { fetch(request, env) { return handleRequest(request, env); } };
