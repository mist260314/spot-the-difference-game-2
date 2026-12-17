// SECOND LOOK — atelier finish layer.
//
// The scenes themselves are flat-shaded procedural dioramas. This module
// is the print shop that runs after them: paper grain, a single shared
// light rig per scene, atmospheric haze, volumetric beams, drifting
// dust, an art-deco gilt frame and a soft vignette. It is the difference
// between "two canvases with shapes on them" and "a bound storybook
// spread you could hang on a wall".
//
// Symmetry contract (the whole game depends on it): every function here
// is a pure function of (levelId, t, geometry). Nothing reads the
// mutation list, nothing uses Math.random at draw time, and the caller
// applies the exact same pass to both panels. A finish layer must never
// invent a difference, so all overlays are either global (grain, grade,
// vignette) or confined to the frame edges and the sky band, at low
// alpha, underneath the gold found-rings that main.js stamps afterwards.

const TAU = Math.PI * 2;

// ---------------------------------------------------------------------
// Small pure helpers (unit-tested in tests-atelier.mjs)
// ---------------------------------------------------------------------

export function clamp01(v) {
  if (!Number.isFinite(v)) return 0;
  if (v < 0) return 0;
  if (v > 1) return 1;
  return v;
}

export function lerp(a, b, u) {
  return a + (b - a) * clamp01(u);
}

export function smoothstep(edge0, edge1, v) {
  if (edge1 === edge0) return v < edge0 ? 0 : 1;
  const u = clamp01((v - edge0) / (edge1 - edge0));
  return u * u * (3 - 2 * u);
}

export function easeOutCubic(u) {
  const c = clamp01(u);
  return 1 - Math.pow(1 - c, 3);
}

export function easeInOutSine(u) {
  return 0.5 - 0.5 * Math.cos(clamp01(u) * Math.PI);
}

// Deterministic hash -> [0,1). Same inputs, same value, every frame,
// every panel, every machine. This is what keeps the dust motes and the
// paper fibres identical on the left and right pictures.
export function hash01(n) {
  let h = Math.floor(Math.abs(n) * 2654435761) % 4294967296;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489917);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) return { r: 0, g: 0, b: 0 };
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex(r, g, b) {
  const part = (v) => Math.max(0, Math.min(255, Math.round(v)))
    .toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}

export function mixColor(hexA, hexB, u) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return rgbToHex(lerp(a.r, b.r, u), lerp(a.g, b.g, u), lerp(a.b, b.b, u));
}

export function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${clamp01(alpha).toFixed(3)})`;
}

// Relative luminance, used to pick readable ink over a grade wash.
export function luminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const lin = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function isValidHex(hex) {
  return /^#[0-9a-f]{6}$/i.test(String(hex));
}

// ---------------------------------------------------------------------
// Per-scene colour grade + light rig table.
//
// warm/cool are the split-tone washes (shadows lean one way, highlights
// the other, like a two-ink risograph). keyX/keyY is where the scene's
// single light source lives, in panel fractions, so the volumetric
// beam, the rim glow and the haze all agree about where light comes
// from. beam names the volumetric treatment; dust is the mote colour.
// ---------------------------------------------------------------------

export const GRADES = {
  harbor: {
    name: 'Lantern Harbor',
    shadow: '#1d2a5e', highlight: '#ffb35c',
    washAlpha: 0.10, keyX: 0.82, keyY: 0.16, keyColor: '#ffd9a0',
    beam: 'lighthouse', haze: '#7d8fd0', hazeAlpha: 0.12,
    dust: '#ffe3b3', vignette: 0.24, grain: 0.032,
    frame: '#e8b45a', frameDark: '#7a5410',
  },
  alpine: {
    name: 'Alpine Observatory',
    shadow: '#14264d', highlight: '#8ef0d2',
    washAlpha: 0.09, keyX: 0.50, keyY: 0.05, keyColor: '#c8ffe9',
    beam: 'aurora', haze: '#5f7fc9', hazeAlpha: 0.11,
    dust: '#d8f6ff', vignette: 0.28, grain: 0.030,
    frame: '#b9d9e8', frameDark: '#33566b',
  },
  desert: {
    name: 'Desert Caravan',
    shadow: '#5e3418', highlight: '#ffe3a3',
    washAlpha: 0.11, keyX: 0.50, keyY: 0.02, keyColor: '#fff3cf',
    beam: 'sunshaft', haze: '#e8c48a', hazeAlpha: 0.14,
    dust: '#ffedbe', vignette: 0.21, grain: 0.038,
    frame: '#e0a458', frameDark: '#7c4a14',
  },
  kyoto: {
    name: 'Kyoto Alley',
    shadow: '#3a1d3e', highlight: '#ff9d6b',
    washAlpha: 0.10, keyX: 0.18, keyY: 0.22, keyColor: '#ffc49a',
    beam: 'lantern', haze: '#9a6a8e', hazeAlpha: 0.10,
    dust: '#ffd9c2', vignette: 0.26, grain: 0.032,
    frame: '#e88a5a', frameDark: '#6e3418',
  },
  temple: {
    name: 'Sunken Temple',
    shadow: '#06283d', highlight: '#5fe8d8',
    washAlpha: 0.12, keyX: 0.50, keyY: 0.0, keyColor: '#b8fff2',
    beam: 'caustic', haze: '#2e7d96', hazeAlpha: 0.15,
    dust: '#c2f5ec', vignette: 0.31, grain: 0.027,
    frame: '#5fc9b8', frameDark: '#14524a',
  },
  carnival: {
    name: 'Midnight Carnival',
    shadow: '#2a144d', highlight: '#ff8fd0',
    washAlpha: 0.10, keyX: 0.50, keyY: 0.12, keyColor: '#ffd2ec',
    beam: 'starlight', haze: '#7a5fc9', hazeAlpha: 0.11,
    dust: '#ffe0f2', vignette: 0.29, grain: 0.032,
    frame: '#e8a4d8', frameDark: '#5e2a52',
  },
};

export const GRADE_IDS = Object.keys(GRADES);

export function gradeFor(levelId) {
  return GRADES[levelId] ?? GRADES.harbor;
}

// Every colour in the table must be a real hex colour and every alpha
// a sane fraction; the test suite walks this so a typo'd palette entry
// can never silently turn a panel black.
export function validateGrades() {
  const problems = [];
  for (const [id, g] of Object.entries(GRADES)) {
    for (const key of ['shadow', 'highlight', 'keyColor', 'haze', 'dust', 'frame', 'frameDark']) {
      if (!isValidHex(g[key])) problems.push(`${id}.${key} is not a hex colour`);
    }
    for (const key of ['washAlpha', 'hazeAlpha', 'vignette', 'grain']) {
      if (!(g[key] >= 0 && g[key] <= 0.6)) problems.push(`${id}.${key} out of range`);
    }
    if (!(g.keyX >= 0 && g.keyX <= 1)) problems.push(`${id}.keyX out of range`);
    if (!(g.keyY >= 0 && g.keyY <= 1)) problems.push(`${id}.keyY out of range`);
    if (!['lighthouse', 'aurora', 'sunshaft', 'lantern', 'caustic', 'starlight'].includes(g.beam)) {
      problems.push(`${id}.beam unknown: ${g.beam}`);
    }
  }
  return problems;
}

// ---------------------------------------------------------------------
// Paper grain: one offscreen tile of fibres + speckle, generated once
// from a fixed seed and tiled over both panels with 'overlay'. In Node
// (tests) there is no document, so makePaperTile returns null and the
// draw call becomes a no-op instead of a crash.
// ---------------------------------------------------------------------

let paperTile = null;
let paperPattern = null;
let paperPatternFor = null;

export function makePaperTile(size = 192, seed = 7) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, size, size);
  // Short fibres, mostly horizontal, like laid paper.
  for (let i = 0; i < 900; i++) {
    const fx = hash01(seed * 1000 + i * 3 + 1) * size;
    const fy = hash01(seed * 1000 + i * 3 + 2) * size;
    const len = 3 + hash01(seed * 1000 + i * 3 + 3) * 9;
    const tilt = (hash01(seed * 77 + i) - 0.5) * 0.5;
    const light = hash01(seed * 31 + i) > 0.5;
    g.strokeStyle = light ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.16)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(fx, fy);
    g.lineTo(fx + Math.cos(tilt) * len, fy + Math.sin(tilt) * len);
    g.stroke();
  }
  // Speckle: the tooth of the sheet.
  for (let i = 0; i < 2600; i++) {
    const sx = hash01(seed * 5000 + i * 2 + 1) * size;
    const sy = hash01(seed * 5000 + i * 2 + 2) * size;
    const v = 96 + Math.floor(hash01(seed * 900 + i) * 64);
    g.fillStyle = `rgba(${v},${v},${v},0.5)`;
    g.fillRect(sx, sy, 1.3, 1.3);
  }
  // A few darker flecks, the recycled-paper giveaway.
  for (let i = 0; i < 60; i++) {
    const sx = hash01(seed * 300 + i * 2 + 1) * size;
    const sy = hash01(seed * 300 + i * 2 + 2) * size;
    g.fillStyle = 'rgba(70,58,44,0.35)';
    g.beginPath();
    g.arc(sx, sy, 0.8 + hash01(i + seed) * 1.1, 0, TAU);
    g.fill();
  }
  return c;
}

export function drawPaperGrain(ctx, x, y, w, h, alpha) {
  if (!ctx || typeof document === 'undefined') return false;
  if (!paperTile) paperTile = makePaperTile();
  if (!paperTile) return false;
  if (paperPatternFor !== ctx) {
    paperPattern = ctx.createPattern(paperTile, 'repeat');
    paperPatternFor = ctx;
  }
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = paperPattern;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  return true;
}

// ---------------------------------------------------------------------
// Split-tone wash: shadows pulled toward the shadow ink from below,
// highlights warmed from the key light. Two soft gradients at low
// alpha — enough to unify flat shapes into one printed plate without
// moving any edge a player is comparing.
// ---------------------------------------------------------------------

export function drawGradeWash(ctx, x, y, w, h, grade) {
  ctx.save();
  const shadowGrad = ctx.createLinearGradient(x, y + h * 0.35, x, y + h);
  shadowGrad.addColorStop(0, rgba(grade.shadow, 0));
  shadowGrad.addColorStop(1, rgba(grade.shadow, grade.washAlpha));
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(x, y, w, h);
  const kx = x + grade.keyX * w;
  const ky = y + grade.keyY * h;
  const keyGrad = ctx.createRadialGradient(kx, ky, 0, kx, ky, w * 0.85);
  keyGrad.addColorStop(0, rgba(grade.highlight, grade.washAlpha * 0.9));
  keyGrad.addColorStop(0.55, rgba(grade.highlight, grade.washAlpha * 0.32));
  keyGrad.addColorStop(1, rgba(grade.highlight, 0));
  ctx.fillStyle = keyGrad;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

// Atmospheric haze: distance fog that thickens toward the top of the
// panel (the far plane in every one of these dioramas) plus a ground
// mist band along the bottom edge. Both hug the edges; the middle of
// the picture, where most differences hide, stays crisp.
export function drawHaze(ctx, x, y, w, h, grade, t) {
  ctx.save();
  const drift = Math.sin(t * 0.11) * 8;
  const top = ctx.createLinearGradient(x, y, x, y + h * 0.34);
  top.addColorStop(0, rgba(grade.haze, grade.hazeAlpha));
  top.addColorStop(1, rgba(grade.haze, 0));
  ctx.fillStyle = top;
  ctx.fillRect(x, y, w, h * 0.34);
  for (let i = 0; i < 4; i++) {
    const bandY = y + h * (0.86 + i * 0.035);
    const bandH = h * 0.05;
    const grad = ctx.createLinearGradient(x, bandY, x, bandY + bandH);
    grad.addColorStop(0, rgba(grade.haze, 0));
    grad.addColorStop(0.5, rgba(grade.haze, grade.hazeAlpha * (0.55 - i * 0.1)));
    grad.addColorStop(1, rgba(grade.haze, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(x + drift * (i % 2 ? 1 : -1), bandY, w, bandH);
  }
  ctx.restore();
}

// Soft contact shadow: an elliptical pool of shade under a prop or a
// foreground silhouette, so edge ornaments sit IN the picture instead
// of floating on it. Exported for props.js.
export function drawContactShadow(ctx, cx, cy, rx, ry, alpha = 0.28) {
  ctx.save();
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
  grad.addColorStop(0, `rgba(8,6,24,${clamp01(alpha).toFixed(3)})`);
  grad.addColorStop(0.7, `rgba(8,6,24,${(clamp01(alpha) * 0.45).toFixed(3)})`);
  grad.addColorStop(1, 'rgba(8,6,24,0)');
  ctx.translate(cx, cy);
  ctx.scale(1, ry / Math.max(1, rx));
  ctx.translate(-cx, -cy);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, rx, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// Rim-light helper: a bright arc on the side of a circle that faces
// the scene's key light. Props use it so their silhouettes catch the
// same light the grade wash pretends exists.
export function drawRimArc(ctx, cx, cy, r, grade, width = 2.4, alpha = 0.8) {
  const toward = Math.atan2(grade.keyY - 0.5, grade.keyX - 0.5);
  ctx.save();
  ctx.strokeStyle = rgba(grade.keyColor, alpha);
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r, toward - 0.85, toward + 0.85);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------
// Volumetric light, one treatment per scene. All beams live in the sky
// band or sweep the frame edges; none of them parks a bright blob in
// the middle of the panel where it could mask a difference.
// ---------------------------------------------------------------------

function beamWedge(ctx, x0, y0, x1, y1, spread, color, alpha) {
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const len = Math.hypot(x1 - x0, y1 - y0);
  const grad = ctx.createLinearGradient(x0, y0, x1, y1);
  grad.addColorStop(0, rgba(color, alpha));
  grad.addColorStop(1, rgba(color, 0));
  ctx.save();
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0 + Math.cos(ang - spread) * len, y0 + Math.sin(ang - spread) * len);
  ctx.lineTo(x0 + Math.cos(ang + spread) * len, y0 + Math.sin(ang + spread) * len);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawLighthouseBeam(ctx, x, y, w, h, grade, t) {
  // The lamp sits high at the right edge; its beam rakes slowly across
  // the sky and dies before it reaches the rooftops.
  const lx = x + grade.keyX * w;
  const ly = y + grade.keyY * h;
  const sweep = Math.sin(t * 0.16) * 0.30;
  const targetX = x + w * (0.08 + 0.1 * (0.5 + 0.5 * Math.sin(t * 0.16)));
  const targetY = y + h * (0.30 + sweep * 0.22);
  beamWedge(ctx, lx, ly, targetX, targetY, 0.085, grade.keyColor, 0.20);
  beamWedge(ctx, lx, ly, targetX, targetY, 0.038, '#fff6e0', 0.22);
  const halo = ctx.createRadialGradient(lx, ly, 0, lx, ly, 90);
  halo.addColorStop(0, rgba(grade.keyColor, 0.5));
  halo.addColorStop(0.35, rgba(grade.keyColor, 0.16));
  halo.addColorStop(1, rgba(grade.keyColor, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(lx, ly, 90, 0, TAU);
  ctx.fill();
}

function drawAuroraCurtains(ctx, x, y, w, h, grade, t) {
  // Three translucent ribbons undulating across the top fifth, each
  // with vertical ray striations. Pure sky theatre.
  const bands = [
    { base: 0.055, amp: 16, color: '#5fe8b8', alpha: 0.16, speed: 0.21, phase: 0 },
    { base: 0.105, amp: 22, color: '#7db8ff', alpha: 0.12, speed: 0.16, phase: 2.1 },
    { base: 0.155, amp: 13, color: '#c89aff', alpha: 0.09, speed: 0.26, phase: 4.4 },
  ];
  ctx.save();
  for (const band of bands) {
    ctx.beginPath();
    const steps = 36;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const px = x + u * w;
      const py = y + band.base * h
        + Math.sin(u * 5.2 + t * band.speed + band.phase) * band.amp
        + Math.sin(u * 11.7 - t * band.speed * 1.7) * band.amp * 0.35;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    for (let i = steps; i >= 0; i--) {
      const u = i / steps;
      const px = x + u * w;
      const py = y + band.base * h + h * 0.13
        + Math.sin(u * 5.2 + t * band.speed + band.phase) * band.amp * 1.25;
      ctx.lineTo(px, py);
    }
    ctx.closePath();
    const grad = ctx.createLinearGradient(x, y, x, y + h * 0.32);
    grad.addColorStop(0, rgba(band.color, band.alpha));
    grad.addColorStop(1, rgba(band.color, 0));
    ctx.fillStyle = grad;
    ctx.fill();
    // Ray striations hanging from the ribbon's lower edge.
    ctx.strokeStyle = rgba(band.color, band.alpha * 0.8);
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 22; i++) {
      const u = (i + 0.5) / 22;
      const px = x + u * w + Math.sin(t * 0.4 + i * 1.7) * 3;
      const topY = y + band.base * h
        + Math.sin(u * 5.2 + t * band.speed + band.phase) * band.amp;
      const len = h * (0.05 + 0.05 * hash01(i * 13 + band.phase * 10));
      ctx.beginPath();
      ctx.moveTo(px, topY + 6);
      ctx.lineTo(px + 4, topY + 6 + len);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSunShafts(ctx, x, y, w, h, grade, t) {
  // Noon desert: near-vertical shafts through dust, strongest at the
  // frame edges so the caravan in the middle stays readable.
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const edgeBias = i < 3 ? i * 0.07 : 0.79 + (i - 3) * 0.07;
    const sx = x + edgeBias * w + Math.sin(t * 0.13 + i * 2.4) * 6;
    const grad = ctx.createLinearGradient(sx, y, sx + 34, y + h * 0.62);
    grad.addColorStop(0, rgba(grade.keyColor, 0.13));
    grad.addColorStop(1, rgba(grade.keyColor, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx + 26, y);
    ctx.lineTo(sx + 62, y + h * 0.62);
    ctx.lineTo(sx + 20, y + h * 0.62);
    ctx.closePath();
    ctx.fill();
  }
  // Heat shimmer hint: two wavy bright threads low over the sand.
  ctx.strokeStyle = rgba('#fff6da', 0.16);
  ctx.lineWidth = 1.6;
  for (let row = 0; row < 2; row++) {
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const u = i / 40;
      const px = x + u * w;
      const py = y + h * (0.80 + row * 0.07)
        + Math.sin(u * 26 + t * 2.2 + row * 3) * 2.2;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawLanternGlow(ctx, x, y, w, h, grade, t) {
  // Kyoto dusk: warm pools of light at the two upper corners, as if
  // paper lanterns hang just out of frame, breathing very slightly.
  const spots = [
    { fx: 0.07, fy: 0.10, r: 150, phase: 0 },
    { fx: 0.93, fy: 0.14, r: 130, phase: 2.6 },
    { fx: 0.5, fy: 0.03, r: 110, phase: 5.1 },
  ];
  ctx.save();
  for (const s of spots) {
    const breathe = 1 + Math.sin(t * 0.9 + s.phase) * 0.05;
    const cx = x + s.fx * w;
    const cy = y + s.fy * h;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, s.r * breathe);
    grad.addColorStop(0, rgba('#ffb35c', 0.26));
    grad.addColorStop(0.45, rgba('#ff9d5c', 0.10));
    grad.addColorStop(1, rgba('#ff9d5c', 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, s.r * breathe, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawCaustics(ctx, x, y, w, h, grade, t) {
  // Sunken temple: god-rays slanting down from the surface plus a
  // caustic web shimmering along the top and bottom edges.
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const sx = x + (0.06 + i * 0.17) * w + Math.sin(t * 0.18 + i * 1.9) * 10;
    const grad = ctx.createLinearGradient(sx, y, sx + 90, y + h * 0.8);
    grad.addColorStop(0, rgba(grade.keyColor, 0.12));
    grad.addColorStop(1, rgba(grade.keyColor, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx + 38, y);
    ctx.lineTo(sx + 150, y + h * 0.8);
    ctx.lineTo(sx + 84, y + h * 0.8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = rgba('#9ff5e4', 0.20);
  ctx.lineWidth = 1.5;
  for (let row = 0; row < 3; row++) {
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const u = i / 48;
      const px = x + u * w;
      const py = y + h * (0.045 + row * 0.035)
        + Math.sin(u * 34 + t * 1.4 + row * 2.2) * 3.4
        + Math.sin(u * 13 - t * 0.8) * 2.2;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawStarlight(ctx, x, y, w, h, grade, t) {
  // Midnight carnival: a slow rotating searchlight fan from the top
  // centre plus twinkling four-point stars pinned to the sky band.
  const cx = x + w / 2;
  const cy = y - h * 0.06;
  for (let i = 0; i < 3; i++) {
    const ang = Math.PI / 2 + Math.sin(t * 0.22 + i * 2.09) * 0.55;
    const tx = cx + Math.cos(ang) * w * 0.72;
    const ty = cy + Math.sin(ang) * h * 0.62;
    beamWedge(ctx, cx, cy, tx, ty, 0.045, grade.keyColor, 0.10);
  }
  ctx.save();
  for (let i = 0; i < 34; i++) {
    const sx = x + hash01(i * 7 + 1) * w;
    const sy = y + hash01(i * 7 + 2) * h * 0.26;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + i * 1.71));
    const r = (2.2 + hash01(i * 7 + 3) * 3.4) * tw;
    ctx.fillStyle = rgba(i % 4 === 0 ? '#ffd9f0' : '#e8e4ff', 0.75 * tw);
    ctx.beginPath();
    ctx.moveTo(sx, sy - r);
    ctx.quadraticCurveTo(sx, sy, sx + r, sy);
    ctx.quadraticCurveTo(sx, sy, sx, sy + r);
    ctx.quadraticCurveTo(sx, sy, sx - r, sy);
    ctx.quadraticCurveTo(sx, sy, sx, sy - r);
    ctx.fill();
  }
  ctx.restore();
}

const BEAM_DRAWERS = {
  lighthouse: drawLighthouseBeam,
  aurora: drawAuroraCurtains,
  sunshaft: drawSunShafts,
  lantern: drawLanternGlow,
  caustic: drawCaustics,
  starlight: drawStarlight,
};

export function drawVolumetric(ctx, x, y, w, h, grade, t) {
  const drawer = BEAM_DRAWERS[grade.beam];
  if (drawer) drawer(ctx, x, y, w, h, grade, t);
}

// ---------------------------------------------------------------------
// Drifting dust motes. Positions come from hash01, drift from t, so
// both panels show the identical constellation of motes at every
// instant. Motes are dimmer in the centre of the panel (alpha scaled
// by distance from the middle) to keep the comparison field clean.
// ---------------------------------------------------------------------

export function moteField(count, seed) {
  const motes = [];
  for (let i = 0; i < count; i++) {
    motes.push({
      u: hash01(seed + i * 5 + 1),
      v: hash01(seed + i * 5 + 2),
      r: 0.8 + hash01(seed + i * 5 + 3) * 1.6,
      speed: 0.008 + hash01(seed + i * 5 + 4) * 0.02,
      sway: hash01(seed + i * 5 + 5) * TAU,
    });
  }
  return motes;
}

export function drawDustMotes(ctx, x, y, w, h, grade, t, count = 26) {
  const motes = moteField(count, 4242);
  ctx.save();
  for (const m of motes) {
    const rise = (m.v - t * m.speed) % 1;
    const v = rise < 0 ? rise + 1 : rise;
    const px = x + m.u * w + Math.sin(t * 0.5 + m.sway) * 7;
    const py = y + v * h;
    const centreDist = Math.hypot(m.u - 0.5, v - 0.5) * 2;
    const alpha = 0.05 + 0.16 * smoothstep(0.25, 0.95, centreDist);
    ctx.fillStyle = rgba(grade.dust, alpha);
    ctx.beginPath();
    ctx.arc(px, py, m.r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// Vignette: corners fall into shadow like a photograph printed with a
// heavy hand. Radial, centred, identical on both panels.
export function drawVignette(ctx, x, y, w, h, strength) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const inner = Math.min(w, h) * 0.42;
  const outer = Math.hypot(w, h) * 0.62;
  const grad = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
  grad.addColorStop(0, 'rgba(6,4,20,0)');
  grad.addColorStop(0.72, `rgba(6,4,20,${(strength * 0.45).toFixed(3)})`);
  grad.addColorStop(1, `rgba(6,4,20,${strength.toFixed(3)})`);
  ctx.save();
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

// ---------------------------------------------------------------------
// Art-deco gilt frame: stepped corner fans, a double rule, and small
// diamond studs marching along the edges. Drawn around a panel (or the
// whole stage) in the scene's frame colour. Pure ornament at the very
// edge of the picture — it can never be mistaken for a difference
// because it sits outside the scene clip the caller uses for art.
// ---------------------------------------------------------------------

function decoCorner(ctx, cx, cy, sx, sy, grade, scale) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sx * scale, sy * scale);
  ctx.strokeStyle = rgba(grade.frame, 0.48);
  ctx.lineWidth = 1.9 / scale;
  ctx.lineCap = 'round';
  // Stepped L brackets, shrinking toward the corner.
  const steps = [
    { inset: 0, arm: 44 },
    { inset: 7, arm: 34 },
    { inset: 14, arm: 24 },
  ];
  for (const s of steps) {
    ctx.beginPath();
    ctx.moveTo(s.inset + s.arm, s.inset);
    ctx.lineTo(s.inset, s.inset);
    ctx.lineTo(s.inset, s.inset + s.arm);
    ctx.stroke();
  }
  // Sunburst fan in the corner pocket.
  ctx.strokeStyle = rgba(grade.frame, 0.36);
  ctx.lineWidth = 1.4 / scale;
  for (let i = 0; i <= 4; i++) {
    const ang = (i / 4) * (Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(20, 20);
    ctx.lineTo(20 + Math.cos(ang) * 17, 20 + Math.sin(ang) * 17);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(20, 20, 17, 0, Math.PI / 2);
  ctx.stroke();
  // Diamond stud at the elbow.
  ctx.save();
  ctx.translate(20, 20);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = rgba(grade.frame, 0.65);
  ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
  ctx.fillStyle = grade.frameDark;
  ctx.fillRect(-1.8, -1.8, 3.6, 3.6);
  ctx.restore();
  ctx.restore();
}

export function drawDecoFrame(ctx, x, y, w, h, grade, scale = 1) {
  ctx.save();
  // Double gilt rule.
  ctx.strokeStyle = rgba(grade.frame, 0.28);
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = rgba(grade.frame, 0.15);
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
  // Diamond studs along the long edges, skipping the corners.
  ctx.fillStyle = rgba(grade.frame, 0.38);
  const stud = (sx, sy) => {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-2.5, -2.5, 5, 5);
    ctx.restore();
  };
  const nx = Math.max(2, Math.floor(w / 118));
  for (let i = 1; i < nx; i++) {
    const sx = x + (i / nx) * w;
    stud(sx, y);
    stud(sx, y + h);
  }
  const ny = Math.max(2, Math.floor(h / 118));
  for (let i = 1; i < ny; i++) {
    const sy = y + (i / ny) * h;
    stud(x, sy);
    stud(x + w, sy);
  }
  ctx.restore();
  decoCorner(ctx, x, y, 1, 1, grade, scale);
  decoCorner(ctx, x + w, y, -1, 1, grade, scale);
  decoCorner(ctx, x, y + h, 1, -1, grade, scale);
  decoCorner(ctx, x + w, y + h, -1, -1, grade, scale);
}

// Centre divider ornament: the book's gutter between the two pictures,
// a slim gilt spine with a diamond at its heart. Caller draws it once
// between the panels, not per panel.
export function drawGutterSpine(ctx, cx, y, h, grade) {
  ctx.save();
  const grad = ctx.createLinearGradient(cx - 9, y, cx + 9, y);
  grad.addColorStop(0, 'rgba(6,4,20,0)');
  grad.addColorStop(0.5, rgba(grade.frameDark, 0.38));
  grad.addColorStop(1, 'rgba(6,4,20,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(cx - 9, y, 18, h);
  ctx.strokeStyle = rgba(grade.frame, 0.38);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx, y + 14);
  ctx.lineTo(cx, y + h - 14);
  ctx.stroke();
  for (const fy of [0.5]) {
    ctx.save();
    ctx.translate(cx, y + h * fy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = rgba(grade.frame, 0.7);
    ctx.fillRect(-5, -5, 10, 10);
    ctx.fillStyle = grade.frameDark;
    ctx.fillRect(-2.6, -2.6, 5.2, 5.2);
    ctx.restore();
  }
  for (const fy of [0.16, 0.84]) {
    ctx.save();
    ctx.translate(cx, y + h * fy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = rgba(grade.frame, 0.45);
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------
// The full finish pass, in print order: grade wash, haze, volumetric
// light, dust, paper grain, vignette. Called once per panel with the
// same arguments (except x), inside the panel clip, before markers.
// ---------------------------------------------------------------------

export function applyAtelierFinish(ctx, x, y, w, h, levelId, t) {
  const grade = gradeFor(levelId);
  drawGradeWash(ctx, x, y, w, h, grade);
  drawHaze(ctx, x, y, w, h, grade, t);
  drawVolumetric(ctx, x, y, w, h, grade, t);
  drawDustMotes(ctx, x, y, w, h, grade, t);
  drawPaperGrain(ctx, x, y, w, h, grade.grain);
  drawVignette(ctx, x, y, w, h, grade.vignette);
  return grade;
}

// A lighter finish for full-stage backdrops (title screen): grain and
// vignette only, so the stage feels printed without fighting the HUD.
export function applyStageFinish(ctx, x, y, w, h, levelId) {
  const grade = gradeFor(levelId);
  drawPaperGrain(ctx, x, y, w, h, grade.grain * 0.8);
  drawVignette(ctx, x, y, w, h, grade.vignette * 0.55);
  return grade;
}
