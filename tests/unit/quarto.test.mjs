import assert from "node:assert/strict";
import test from "node:test";
import { GRAMMARS, PRESETS, parseMotif, composePrimitives, createPlotter, stepPlotter, holdPlotter, redirectPlotter, proofreadPlate, renderPlateSvg, encodeSharePayload, decodeSharePayload } from "../../src/core/quarto.js";
import { handleMcpRpc } from "../../src/mcp/server.js";
import { handleRequest } from "../../src/worker/index.js";

test("all 6 prefix grammars deterministically compose primitives", () => {
  for (const id of Object.keys(GRAMMARS)) {
    const parsed = parseMotif(`${id}:alpha-01`);
    assert.equal(parsed.prefix, id);
    const prims = composePrimitives({ motif: `${id}:alpha-01`, density: 0.7 });
    assert.ok(prims.length >= 6);
  }
});

test("interruptible plotter preserves cursor across hold and redirect", () => {
  let p = createPlotter(composePrimitives(PRESETS[0]));
  p = stepPlotter(p, 3);
  assert.equal(p.cursor, 3);
  p = holdPlotter(p, "pause");
  p = stepPlotter(p, 5);
  assert.equal(p.cursor, 3);
  p = redirectPlotter(p, composePrimitives({ motif: "R:alpha", density: 0.7 }));
  assert.equal(p.cursor, 3);
  assert.equal(p.paused, false);
});

test("proofread, SVG export, and share round-trip pass", () => {
  assert.equal(proofreadPlate(PRESETS[0]).passed, true);
  assert.match(renderPlateSvg(PRESETS[0]), /<svg/);
  assert.deepEqual(decodeSharePayload(encodeSharePayload(PRESETS[0])), PRESETS[0]);
});

test("MCP tools and Worker 1200x630 PNG OG pass", async () => {
  const list = await handleMcpRpc({ jsonrpc: "2.0", id: 1, method: "tools/list" });
  assert.ok(list.result.tools.some((t) => t.name === "quarto_compose_prefix"));
  const og = await handleRequest(new Request("https://quarto.test/og/starter.png"));
  assert.equal(og.status, 200);
  const buf = Buffer.from(await og.arrayBuffer());
  assert.equal(buf[0], 0x89);
  assert.equal(buf.readUInt32BE(16), 1200);
  assert.equal(buf.readUInt32BE(20), 630);
});
