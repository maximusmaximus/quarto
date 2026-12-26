import {
  APP_META,
  GRAMMARS,
  STYLES,
  PRESETS,
  parseMotif,
  composePrimitives,
  proofreadPlate,
  renderPlateSvg,
  validateRecipe,
  encodeSharePayload,
} from "../core/quarto.js";

export function buildTools() {
  return [
    { name: "quarto_info", description: "Return Quarto metadata, endpoints, and grammar modes.", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
    { name: "quarto_list_presets", description: "List starter Quarto plates and aesthetic engines.", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
    { name: "quarto_list_grammars", description: "List all six prefix-switched generative grammars (G/R/W/T/M/C).", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
    { name: "quarto_compose_prefix", description: "Parse a prefixed motif (e.g. R:orbit-09) and return deterministic primitives + token weights.", inputSchema: { type: "object", required: ["motif"], properties: { motif: { type: "string" }, density: { type: "number" } }, additionalProperties: false } },
    { name: "quarto_proofread_plate", description: "Run WCAG ink-on-paper contrast and density checks on a Quarto plate.", inputSchema: { type: "object", required: ["plate"], properties: { plate: { type: "object" } }, additionalProperties: false } },
    { name: "quarto_validate_recipe", description: "Validate a .quarto.json recipe.", inputSchema: { type: "object", required: ["recipe"], properties: { recipe: { type: "object" } }, additionalProperties: false } },
    { name: "quarto_create_draft", description: "Encode a validated plate into a remixable share URL + OG card (actor_kind=agent).", inputSchema: { type: "object", required: ["recipe"], properties: { recipe: { type: "object" } }, additionalProperties: false } },
    { name: "quarto_export_spec", description: "Export vector SVG + JSON for a Quarto plate without a browser.", inputSchema: { type: "object", properties: { presetId: { type: "string" }, styleId: { type: "string" } }, additionalProperties: false } },
  ];
}

export async function handleMcpRpc(body, { baseUrl = "https://quarto.maxinfeld-artshow.workers.dev" } = {}) {
  const id = body?.id ?? null;
  const method = body?.method;
  const params = body?.params || {};
  const ok = (result) => ({ jsonrpc: "2.0", id, result });
  const err = (code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });

  if (method === "initialize") return ok({ protocolVersion: "2025-11-25", capabilities: { tools: {} }, serverInfo: { name: "quarto", version: APP_META.schemaVersion } });
  if (method === "notifications/initialized") return ok({});
  if (method === "tools/list") return ok({ tools: buildTools() });
  if (method === "tools/call") {
    const args = params.arguments || {};
    const wrap = (payload) => ok({
      content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
      structuredContent: payload,
    });
    if (params.name === "quarto_info") return wrap({ ...APP_META, mcpUrl: `${baseUrl}/mcp`, llmsUrl: `${baseUrl}/llms.txt`, actorKind: "agent" });
    if (params.name === "quarto_list_presets") return wrap({ presets: PRESETS, styles: STYLES });
    if (params.name === "quarto_list_grammars") return wrap({ grammars: Object.values(GRAMMARS) });
    if (params.name === "quarto_compose_prefix") {
      const parsed = parseMotif(args.motif);
      const primitives = composePrimitives({ motif: args.motif, density: args.density ?? 0.7 });
      return wrap({ ...parsed, primitiveCount: primitives.length, primitives });
    }
    if (params.name === "quarto_proofread_plate") return wrap(proofreadPlate(args.plate));
    if (params.name === "quarto_validate_recipe") return wrap(validateRecipe(args.recipe));
    if (params.name === "quarto_create_draft") {
      const check = validateRecipe(args.recipe);
      if (!check.valid) return err(-32602, check.errors.join("; "));
      const token = encodeSharePayload(args.recipe);
      return wrap({ actorKind: "agent", draftToken: token, shareUrl: `${baseUrl}/s/starter?d=${token}`, ogUrl: `${baseUrl}/og/starter.png?d=${token}` });
    }
    if (params.name === "quarto_export_spec") {
      const preset = PRESETS.find((p) => p.id === args.presetId) || PRESETS[0];
      const svg = renderPlateSvg(preset, args.styleId || preset.styleId);
      return wrap({ schemaVersion: APP_META.schemaVersion, actorKind: "agent", plate: preset, svg });
    }
    return err(-32601, `Unknown tool: ${params.name}`);
  }
  return err(-32601, `Unsupported method: ${method}`);
}
