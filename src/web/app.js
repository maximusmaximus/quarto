import {
  GRAMMARS,
  STYLES,
  PRESETS,
  parseMotif,
  composePrimitives,
  createPlotter,
  stepPlotter,
  holdPlotter,
  redirectPlotter,
  proofreadPlate,
  renderPlateSvg,
  encodeSharePayload,
  decodeSharePayload,
  validateRecipe,
} from "../core/quarto.js";

const loader = document.getElementById("boot-loader");
const motifInput = document.getElementById("motif-input");
const densityInput = document.getElementById("density-input");
const densityVal = document.getElementById("density-val");
const pillsEl = document.getElementById("prefix-pills");
const sheetGrid = document.getElementById("sheet-grid");
const studioCanvas = document.getElementById("studio-canvas");
const studioCtx = studioCanvas.getContext("2d");
const plotStatus = document.getElementById("plot-status");
const proofSummary = document.getElementById("proof-summary");
const statusEl = document.getElementById("status");
const pagesBanner = document.getElementById("pages-banner");

if (location.hostname.endsWith(".github.io")) pagesBanner.hidden = false;

let plate = { ...PRESETS[0] };
const qs = new URLSearchParams(location.search);
if (qs.get("d")) {
  try {
    const parsed = decodeSharePayload(qs.get("d"));
    if (validateRecipe(parsed).valid) plate = parsed;
  } catch {}
} else {
  try {
    const saved = JSON.parse(localStorage.getItem("quarto_draft") || "null");
    if (saved && validateRecipe(saved).valid) plate = saved;
  } catch {}
}

let plotter = createPlotter(composePrimitives(plate, studioCanvas.width, studioCanvas.height));
let timer = null;

function saveLocal() {
  try { localStorage.setItem("quarto_draft", JSON.stringify(plate)); } catch {}
}

function drawPrimitives(ctx, w, h, style, prims, limit = prims.length) {
  ctx.fillStyle = style.paper;
  ctx.fillRect(0, 0, w, h);
  const colFor = (role) => role === "accent" ? style.accent : role === "secondary" ? style.secondary : style.ink;
  const max = Math.min(prims.length, limit);
  for (let i = 0; i < max; i++) {
    const p = prims[i];
    ctx.fillStyle = colFor(p.role);
    ctx.strokeStyle = colFor(p.role);
    if (p.kind === "rect") {
      ctx.globalAlpha = 0.72;
      ctx.fillRect(p.x, p.y, p.w, p.h);
    } else if (p.kind === "circle") {
      ctx.globalAlpha = 0.88;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(p.x1, p.y1); ctx.lineTo(p.x2, p.y2); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function renderPills() {
  const { prefix } = parseMotif(plate.motif);
  pillsEl.innerHTML = Object.values(GRAMMARS)
    .map((g) => `<button type="button" data-prefix="${g.id}" class="${g.id === prefix ? "active" : ""}">${g.id} · ${g.name}</button>`)
    .join("");
  pillsEl.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const { seed } = parseMotif(plate.motif);
      plate.motif = `${btn.dataset.prefix}:${seed}`;
      motifInput.value = plate.motif;
      saveLocal(); refreshAll();
    });
  });
}

function renderSheet() {
  sheetGrid.innerHTML = "";
  for (const style of STYLES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `plate-card${plate.styleId === style.id ? " selected" : ""}`;
    const c = document.createElement("canvas");
    c.width = 320; c.height = 210;
    drawPrimitives(c.getContext("2d"), c.width, c.height, style, composePrimitives(plate, c.width, c.height));
    const cap = document.createElement("div");
    cap.className = "plate-cap";
    cap.innerHTML = `<strong>${style.name}</strong><span>${plate.styleId === style.id ? "Active" : "Promote"}</span>`;
    btn.append(c, cap);
    btn.addEventListener("click", () => {
      plate.styleId = style.id;
      saveLocal();
      refreshAll();
    });
    sheetGrid.append(btn);
  }
}

function renderStudio(limit = plotter.total) {
  const style = STYLES.find((s) => s.id === plate.styleId) || STYLES[0];
  drawPrimitives(studioCtx, studioCanvas.width, studioCanvas.height, style, plotter.primitives, limit);
  plotStatus.textContent = plotter.paused
    ? `Held at stroke ${plotter.cursor}/${plotter.total} — ${plotter.critique || "ready to redirect"}`
    : `Stroke ${plotter.cursor}/${plotter.total} (${style.name})`;
}

function refreshAll() {
  renderPills();
  renderSheet();
  const nextPrims = composePrimitives(plate, studioCanvas.width, studioCanvas.height);
  plotter = createPlotter(nextPrims);
  plotter.cursor = nextPrims.length;
  renderStudio();
  const proof = proofreadPlate(plate);
  proofSummary.textContent = `Contrast: ${proof.contrastRatio}:1 · Density ${proof.densityOk ? "OK" : "High"} · ${proof.passed ? "Proofread passed" : "Check recommended"}`;
}

motifInput.value = plate.motif;
densityInput.value = String(plate.density ?? 0.72);
densityVal.textContent = Number(plate.density ?? 0.72).toFixed(2);

motifInput.addEventListener("input", () => { plate.motif = motifInput.value; saveLocal(); refreshAll(); });
densityInput.addEventListener("input", () => {
  plate.density = Number(densityInput.value);
  densityVal.textContent = plate.density.toFixed(2);
  saveLocal(); refreshAll();
});
document.getElementById("shuffle-btn").addEventListener("click", () => {
  const { prefix } = parseMotif(plate.motif);
  plate.motif = `${prefix}:study-${Math.floor(Math.random() * 900 + 100)}`;
  motifInput.value = plate.motif;
  saveLocal(); refreshAll();
});

document.getElementById("plot-btn").addEventListener("click", () => {
  if (timer) clearInterval(timer);
  if (plotter.cursor >= plotter.total) plotter.cursor = 0;
  plotter.paused = false;
  timer = setInterval(() => {
    plotter = stepPlotter(plotter, 1);
    renderStudio(plotter.cursor);
    if (plotter.cursor >= plotter.total || plotter.paused) {
      clearInterval(timer); timer = null;
    }
  }, 60);
});
document.getElementById("hold-btn").addEventListener("click", () => {
  if (timer) { clearInterval(timer); timer = null; }
  plotter = holdPlotter(plotter, "Critique pause — cursor preserved");
  renderStudio(plotter.cursor);
});
document.getElementById("redirect-btn").addEventListener("click", () => {
  const ids = Object.keys(GRAMMARS);
  const { prefix, seed } = parseMotif(plate.motif);
  const nextPrefix = ids[(ids.indexOf(prefix) + 1) % ids.length];
  plate.motif = `${nextPrefix}:${seed}`;
  motifInput.value = plate.motif;
  plotter = redirectPlotter(plotter, composePrimitives(plate, studioCanvas.width, studioCanvas.height));
  renderPills(); renderSheet(); renderStudio(plotter.cursor); saveLocal();
});

document.getElementById("svg-btn").addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([renderPlateSvg(plate)], { type: "image/svg+xml" }));
  a.download = "quarto-plate.svg"; a.click();
});
document.getElementById("png-btn").addEventListener("click", () => {
  studioCanvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "quarto-plate.png"; a.click();
  }, "image/png");
});
document.getElementById("json-btn").addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(plate, null, 2)], { type: "application/json" }));
  a.download = "plate.quarto.json"; a.click();
});
document.getElementById("share-btn").addEventListener("click", async () => {
  const origin = location.hostname.endsWith(".github.io") ? "https://quarto.maxinfeld-artshow.workers.dev" : location.origin;
  const shareUrl = `${origin}/s/starter?d=${encodeSharePayload(plate)}`;
  try { await navigator.clipboard.writeText(shareUrl); } catch {}
  statusEl.textContent = `Share link ready: ${shareUrl}`;
});
document.getElementById("pair-btn").addEventListener("click", async () => {
  if (location.hostname.endsWith(".github.io")) {
    statusEl.textContent = "Phone pairing requires the full Cloudflare deployment.";
    return;
  }
  const res = await fetch("/api/v1/pairing", { method: "POST" });
  const data = await res.json();
  statusEl.textContent = `Pairing code: ${data.code} (expires in 15m)`;
});

document.querySelectorAll(".info-btn").forEach((btn) => {
  const panel = document.getElementById(btn.getAttribute("aria-controls"));
  btn.addEventListener("click", () => {
    const open = btn.getAttribute("aria-expanded") === "true";
    btn.setAttribute("aria-expanded", String(!open));
    panel.hidden = open;
  });
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    document.querySelectorAll(".info-btn").forEach((b) => {
      b.setAttribute("aria-expanded", "false");
      document.getElementById(b.getAttribute("aria-controls")).hidden = true;
    });
  }
});

refreshAll();
setTimeout(() => loader.classList.add("hidden"), 250);
