// Pure domain engine for Quarto: prefix-switched generative grammar (G/R/W/T/M/C),
// 4-up aesthetic engines, interruptible stroke plotter, proofread lens, and SVG/share export.

import { hexToRgb } from "./png.js";

export const APP_META = {
  project: "quarto",
  title: "Quarto",
  specRepo: "maximusmaximus/atelier",
  brief: "research/2026-12-19-quarto.md",
  schemaVersion: "1.0.0",
};

export const GRAMMARS = {
  G: { id: "G", name: "Grid", desc: "Structured modular Swiss subdivisions and anchor bars." },
  R: { id: "R", name: "Radial", desc: "Concentric polar ticks and orbital harmony rings." },
  W: { id: "W", name: "Wave", desc: "Phase-shifted harmonic sine ribbons across horizontal bands." },
  T: { id: "T", name: "Tree", desc: "Deterministic branching botanical/diagrammatic hierarchy." },
  M: { id: "M", name: "Matrix", desc: "Weighted dot-and-bar glyph grid derived from token bytes." },
  C: { id: "C", name: "Constellation", desc: "Connected node clusters with proximity hairlines." },
};

export const STYLES = [
  { id: "swiss", name: "Swiss Grid", paper: "#f6f3ec", ink: "#15181f", accent: "#d93b2b", secondary: "#2c3a52" },
  { id: "botanical", name: "Botanical Plate", paper: "#eef1e6", ink: "#1e3226", accent: "#8c5a32", secondary: "#4d7c5c" },
  { id: "risograph", name: "Risograph Zine", paper: "#f7f5f0", ink: "#124e5e", accent: "#ff5c5c", secondary: "#1a8a9e" },
  { id: "blueprint", name: "Blueprint", paper: "#10284c", ink: "#e8f3ff", accent: "#69d2ff", secondary: "#3b74b8" },
];

export const PRESETS = [
  { id: "starter", title: "Harmonic Flora", motif: "G:harmonic-flora-04", styleId: "swiss", density: 0.72, warmth: 0.4 },
  { id: "radial", title: "Orbit Index", motif: "R:orbit-index-09", styleId: "blueprint", density: 0.65, warmth: 0.2 },
  { id: "wave", title: "Tidal Fold", motif: "W:tidal-fold-12", styleId: "risograph", density: 0.8, warmth: 0.7 },
];

export function parseMotif(rawMotif = "G:harmonic-flora-04") {
  const s = String(rawMotif || "G:harmonic-flora-04").trim();
  const m = /^([GRWTMC]):(.*)$/i.exec(s);
  const prefix = m ? m[1].toUpperCase() : "G";
  const seed = (m ? m[2] : s).trim() || "untitled";
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const tokens = Array.from({ length: 12 }, (_, i) => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return ((h >>> 16) & 0xff) / 255;
  });
  return { prefix, grammar: GRAMMARS[prefix], seed, tokens };
}

export function composePrimitives(plate, width = 320, height = 240) {
  const { prefix, tokens } = parseMotif(plate.motif);
  const density = Math.min(1, Math.max(0.2, Number(plate.density ?? 0.7)));
  const count = Math.max(6, Math.round(tokens.length * (0.8 + density * 0.9)));
  const pad = 22;
  const uw = width - pad * 2;
  const uh = height - pad * 2;
  const primitives = [];

  if (prefix === "G" || prefix === "M") {
    const cols = prefix === "M" ? 4 : 3;
    const rows = Math.ceil(count / cols);
    for (let i = 0; i < count; i++) {
      const t = tokens[i % tokens.length];
      const c = i % cols;
      const r = Math.floor(i / cols);
      const cw = uw / cols;
      const ch = uh / rows;
      primitives.push({
        kind: i % 3 === 0 ? "circle" : "rect",
        x: pad + c * cw + 6,
        y: pad + r * ch + 6,
        w: Math.max(8, (cw - 12) * (0.35 + t * 0.65)),
        h: Math.max(8, (ch - 12) * (0.3 + ((t * 1.7) % 0.7))),
        r: Math.max(5, Math.min(cw, ch) * 0.16 + t * 12),
        role: i % 4 === 0 ? "accent" : i % 2 === 0 ? "secondary" : "ink",
      });
    }
  } else if (prefix === "R") {
    const cx = width / 2;
    const cy = height / 2;
    for (let i = 0; i < count; i++) {
      const t = tokens[i % tokens.length];
      const ang = (i / count) * Math.PI * 2;
      const rad = 20 + t * (Math.min(uw, uh) * 0.38);
      primitives.push({
        kind: "line",
        x1: cx, y1: cy,
        x2: cx + Math.cos(ang) * rad,
        y2: cy + Math.sin(ang) * rad,
        role: i % 3 === 0 ? "accent" : "secondary",
      });
      primitives.push({
        kind: "circle",
        x: cx + Math.cos(ang) * rad,
        y: cy + Math.sin(ang) * rad,
        r: 4 + t * 7,
        role: i % 2 === 0 ? "ink" : "accent",
      });
    }
  } else if (prefix === "W") {
    for (let row = 0; row < 5; row++) {
      const yBase = pad + ((row + 0.5) / 5) * uh;
      const amp = 10 + tokens[row] * 24;
      for (let s = 0; s < 10; s++) {
        const x1 = pad + (s / 10) * uw;
        const x2 = pad + ((s + 1) / 10) * uw;
        const y1 = yBase + Math.sin(s * 0.8 + row) * amp;
        const y2 = yBase + Math.sin((s + 1) * 0.8 + row) * amp;
        primitives.push({ kind: "line", x1, y1, x2, y2, role: row % 2 === 0 ? "ink" : "accent" });
      }
    }
  } else if (prefix === "T") {
    const rootX = width / 2;
    const rootY = height - pad;
    primitives.push({ kind: "line", x1: rootX, y1: rootY, x2: rootX, y2: rootY - uh * 0.42, role: "ink" });
    for (let i = 0; i < Math.min(8, count); i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const y0 = rootY - uh * (0.28 + (i / 10) * 0.58);
      const len = 28 + tokens[i % tokens.length] * 68;
      primitives.push({ kind: "line", x1: rootX, y1: y0, x2: rootX + side * len, y2: y0 - 24, role: i % 3 === 0 ? "accent" : "secondary" });
      primitives.push({ kind: "circle", x: rootX + side * len, y: y0 - 24, r: 6 + tokens[i % tokens.length] * 8, role: i % 2 === 0 ? "accent" : "ink" });
    }
  } else {
    // Constellation
    const pts = tokens.map((t, i) => ({
      x: pad + ((i * 37 + t * 80) % 100) / 100 * uw,
      y: pad + ((i * 53 + t * 70) % 100) / 100 * uh,
      r: 5 + t * 8,
    }));
    for (let i = 0; i < pts.length; i++) {
      const next = pts[(i + 1) % pts.length];
      primitives.push({ kind: "line", x1: pts[i].x, y1: pts[i].y, x2: next.x, y2: next.y, role: "secondary" });
      primitives.push({ kind: "circle", x: pts[i].x, y: pts[i].y, r: pts[i].r, role: i % 3 === 0 ? "accent" : "ink" });
    }
  }
  return primitives;
}

// Interruptible stroke plotter state machine
export function createPlotter(primitives) {
  return { cursor: 0, total: primitives.length, paused: false, critique: null, primitives };
}
export function stepPlotter(state, delta = 1) {
  if (state.paused) return state;
  return { ...state, cursor: Math.min(state.total, state.cursor + delta) };
}
export function holdPlotter(state, note = "Critique pause") {
  return { ...state, paused: true, critique: note };
}
export function redirectPlotter(state, nextPrimitives) {
  return { ...state, primitives: nextPrimitives, total: nextPrimitives.length, cursor: Math.min(state.cursor, nextPrimitives.length), paused: false, critique: null };
}

function relLuminance([r, g, b]) {
  const f = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

export function proofreadPlate(plate) {
  const style = STYLES.find((s) => s.id === plate.styleId) || STYLES[0];
  const lp = relLuminance(hexToRgb(style.paper));
  const li = relLuminance(hexToRgb(style.ink));
  const contrast = (Math.max(lp, li) + 0.05) / (Math.min(lp, li) + 0.05);
  const densityOk = Number(plate.density ?? 0.7) <= 0.9;
  const contrastOk = contrast >= 4.5;
  return {
    passed: contrastOk && densityOk,
    contrastRatio: Number(contrast.toFixed(2)),
    densityOk,
    styleId: style.id,
  };
}

export function renderPlateSvg(plate, styleId = plate.styleId, width = 640, height = 480) {
  const style = STYLES.find((s) => s.id === styleId) || STYLES[0];
  const prims = composePrimitives(plate, width, height);
  const colorFor = (role) => role === "accent" ? style.accent : role === "secondary" ? style.secondary : style.ink;
  const body = prims.map((p) => {
    const col = colorFor(p.role);
    if (p.kind === "rect") return `<rect x="${p.x.toFixed(1)}" y="${p.y.toFixed(1)}" width="${p.w.toFixed(1)}" height="${p.h.toFixed(1)}" fill="${col}" fill-opacity="0.72" />`;
    if (p.kind === "circle") return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.r.toFixed(1)}" fill="${col}" fill-opacity="0.88" />`;
    return `<line x1="${p.x1.toFixed(1)}" y1="${p.y1.toFixed(1)}" x2="${p.x2.toFixed(1)}" y2="${p.y2.toFixed(1)}" stroke="${col}" stroke-width="2" />`;
  }).join("\n  ");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">\n  <rect width="100%" height="100%" fill="${style.paper}" />\n  ${body}\n</svg>`;
}

export function validateRecipe(recipe) {
  const errors = [];
  if (!recipe || typeof recipe !== "object") return { valid: false, errors: ["Recipe must be an object"] };
  if (!recipe.title || typeof recipe.title !== "string" || recipe.title.length > 80) errors.push("title required (<=80 chars)");
  if (!recipe.motif || typeof recipe.motif !== "string") errors.push("motif required");
  return { valid: errors.length === 0, errors };
}

export function encodeSharePayload(recipe) {
  const bytes = new TextEncoder().encode(JSON.stringify(recipe));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function decodeSharePayload(token) {
  const b64 = String(token || "").replaceAll("-", "+").replaceAll("_", "/");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return JSON.parse(new TextDecoder().decode(bytes));
}

export function createPairingCode(nowMs = Date.now(), ttlMs = 15 * 60 * 1000) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const arr = new Uint8Array(6);
  crypto.getRandomValues(arr);
  return { code: Array.from(arr, (b) => alphabet[b % alphabet.length]).join(""), createdAt: nowMs, expiresAt: nowMs + ttlMs };
}

export function isPairingActive(session, nowMs = Date.now()) {
  return Boolean(session && !session.ended && typeof session.expiresAt === "number" && nowMs < session.expiresAt);
}
