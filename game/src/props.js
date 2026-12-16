// SECOND LOOK — procedural prop library.
//
// The dioramas in scenes.js carry the gameplay: every difference lives
// there. This module is the set dressing around them — paper lanterns
// strung along the top edge, a torii silhouette in the corner, a camel
// train crossing the far dune line, a ferris wheel rim peeking into
// the sky. Rich enough that a screenshot reads as an illustration,
// disciplined enough that it can never cheat:
//
//   * Every prop is placed in a SAFE ZONE: the sky band (top 16%),
//     the outer 11% on either side, or the bottom foreground corners.
//     The central comparison field is never touched.
//   * Placement comes from a fixed per-level table plus hash01 jitter
//     from a fixed seed — identical on both panels, identical every
//     frame except for gentle sway/pulse driven by t.
//   * Nothing here reads the mutation list. Props cannot hide, fake,
//     or point at a difference; the gold rings main.js draws afterwards
//     always sit on top.
//
// Each prop is a small parametric painter: position, scale, palette
// tint and a variant number, so one function yields a family of
// related ornaments instead of one stamped clip-art shape.

import { hash01, rgba, drawContactShadow, gradeFor } from './atelier.js';

const TAU = Math.PI * 2;

// Safe-zone predicate, exported for tests: a prop anchor (panel
// fractions) is safe if it hugs the sky, a side edge, or a bottom
// corner. The layout table below must satisfy this for every entry.
export function isSafeAnchor(u, v) {
  if (v <= 0.16) return true;              // sky band
  if (u <= 0.11 || u >= 0.89) return true; // side edges
  if (v >= 0.90 && (u <= 0.20 || u >= 0.80)) return true; // fg corners
  return false;
}

function circle(ctx, cx, cy, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();
}

function glow(ctx, cx, cy, r, color, alpha) {
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  grad.addColorStop(0, rgba(color, alpha));
  grad.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();
}

// ---------------------------------------------------------------------
// Individual prop painters. Signature: (ctx, cx, cy, s, tint, t, v)
// where s is a scale in pixels (roughly the prop's height), tint a hex
// accent, v a variant integer. All draw centred on (cx, cy).
// ---------------------------------------------------------------------

export function drawPaperLantern(ctx, cx, cy, s, tint, t, v = 0) {
  const sway = Math.sin(t * 0.9 + v * 1.7) * s * 0.03;
  const w = s * 0.62;
  const h = s * 0.78;
  ctx.save();
  ctx.translate(cx + sway, cy);
  glow(ctx, 0, 0, s * 0.95, '#ffb35c', 0.30);
  // String up out of frame.
  ctx.strokeStyle = 'rgba(20,14,40,0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-sway, -s * 1.5);
  ctx.lineTo(0, -h / 2);
  ctx.stroke();
  // Ribbed paper body: ellipse with vertical ribs and a warm core.
  const body = ctx.createRadialGradient(0, 0, 2, 0, 0, w * 0.72);
  body.addColorStop(0, '#fff3d9');
  body.addColorStop(0.45, tint);
  body.addColorStop(1, 'rgba(120,40,20,0.92)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,30,16,0.45)';
  ctx.lineWidth = 1.2;
  for (let i = -3; i <= 3; i++) {
    const rx = (i / 3.4) * (w / 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(1.5, Math.abs(rx)), h / 2, 0, 0, TAU);
    ctx.stroke();
  }
  // Caps and tassel.
  ctx.fillStyle = '#3a2410';
  ctx.fillRect(-w * 0.16, -h / 2 - 4, w * 0.32, 6);
  ctx.fillRect(-w * 0.16, h / 2 - 2, w * 0.32, 6);
  ctx.strokeStyle = '#c9452c';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 3, h / 2 + 4);
    ctx.lineTo(i * 4 + Math.sin(t * 1.6 + i) * 2, h / 2 + s * 0.22);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSailboat(ctx, cx, cy, s, tint, t, v = 0) {
  const bob = Math.sin(t * 0.8 + v * 2.3) * s * 0.035;
  const rock = Math.sin(t * 0.6 + v) * 0.045;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.rotate(rock);
  drawContactShadow(ctx, 0, s * 0.30, s * 0.55, s * 0.10, 0.22);
  // Hull.
  ctx.fillStyle = '#4a2c18';
  ctx.beginPath();
  ctx.moveTo(-s * 0.52, s * 0.10);
  ctx.lineTo(s * 0.52, s * 0.10);
  ctx.lineTo(s * 0.34, s * 0.30);
  ctx.lineTo(-s * 0.30, s * 0.30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = tint;
  ctx.fillRect(-s * 0.52, s * 0.02, s * 1.04, s * 0.09);
  // Mast and two sails; the big sail carries a painted stripe.
  ctx.strokeStyle = '#2c1a0c';
  ctx.lineWidth = Math.max(2, s * 0.035);
  ctx.beginPath();
  ctx.moveTo(0, s * 0.06);
  ctx.lineTo(0, -s * 0.72);
  ctx.stroke();
  ctx.fillStyle = '#f7ecd4';
  ctx.beginPath();
  ctx.moveTo(s * 0.05, -s * 0.70);
  ctx.quadraticCurveTo(s * 0.52, -s * 0.34, s * 0.44, s * 0.02);
  ctx.lineTo(s * 0.05, s * 0.02);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba(tint, 0.85);
  ctx.beginPath();
  ctx.moveTo(s * 0.05, -s * 0.44);
  ctx.quadraticCurveTo(s * 0.38, -s * 0.26, s * 0.40, -s * 0.10);
  ctx.lineTo(s * 0.05, -s * 0.10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.moveTo(-s * 0.05, -s * 0.62);
  ctx.quadraticCurveTo(-s * 0.42, -s * 0.30, -s * 0.36, s * 0.02);
  ctx.lineTo(-s * 0.05, s * 0.02);
  ctx.closePath();
  ctx.fill();
  // Pennant.
  const flap = Math.sin(t * 5 + v * 3) * s * 0.05;
  ctx.fillStyle = '#c9452c';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.72);
  ctx.lineTo(s * 0.30, -s * 0.66 + flap);
  ctx.lineTo(0, -s * 0.58);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawTorii(ctx, cx, cy, s, tint, t, v = 0) {
  // Vermilion gate silhouette, kept small in a corner so it reads as
  // place-setting, not as a second subject.
  ctx.save();
  ctx.translate(cx, cy);
  drawContactShadow(ctx, 0, s * 0.52, s * 0.62, s * 0.09, 0.30);
  ctx.fillStyle = tint;
  const pillarW = s * 0.11;
  for (const px of [-s * 0.34, s * 0.34]) {
    ctx.beginPath();
    ctx.moveTo(px - pillarW / 2, -s * 0.30);
    ctx.lineTo(px + pillarW / 2, -s * 0.30);
    ctx.lineTo(px + pillarW * 0.62, s * 0.52);
    ctx.lineTo(px - pillarW * 0.62, s * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(px - pillarW * 0.85, s * 0.44, pillarW * 1.7, s * 0.07);
  }
  // Double lintel with the classic upward sweep.
  ctx.beginPath();
  ctx.moveTo(-s * 0.62, -s * 0.44);
  ctx.quadraticCurveTo(0, -s * 0.56, s * 0.62, -s * 0.44);
  ctx.lineTo(s * 0.58, -s * 0.30);
  ctx.quadraticCurveTo(0, -s * 0.40, -s * 0.58, -s * 0.30);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-s * 0.46, -s * 0.14, s * 0.92, s * 0.09);
  ctx.fillRect(-s * 0.045, -s * 0.40, s * 0.09, s * 0.26);
  // Hanging shide paper streamers, fluttering.
  ctx.fillStyle = '#f7f2e4';
  for (const px of [-s * 0.20, s * 0.20]) {
    const flutter = Math.sin(t * 2.4 + v + px) * s * 0.02;
    ctx.beginPath();
    ctx.moveTo(px, -s * 0.05);
    ctx.lineTo(px + s * 0.07 + flutter, s * 0.06);
    ctx.lineTo(px + flutter, s * 0.16);
    ctx.lineTo(px - s * 0.05, s * 0.05);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawStoneLantern(ctx, cx, cy, s, tint, t, v = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  drawContactShadow(ctx, 0, s * 0.52, s * 0.42, s * 0.08, 0.32);
  const stone = '#8d94a6';
  const stoneDark = '#5d6478';
  // Base, pillar, fire box, roof, jewel — the five elements.
  ctx.fillStyle = stoneDark;
  ctx.fillRect(-s * 0.30, s * 0.40, s * 0.60, s * 0.12);
  ctx.fillStyle = stone;
  ctx.fillRect(-s * 0.10, s * 0.02, s * 0.20, s * 0.40);
  ctx.fillRect(-s * 0.26, -s * 0.04, s * 0.52, s * 0.08);
  ctx.fillStyle = stoneDark;
  ctx.fillRect(-s * 0.24, -s * 0.34, s * 0.48, s * 0.30);
  // Lit window with a flicker that never quite repeats.
  const flicker = 0.82 + 0.18 * Math.sin(t * 7 + v * 5) * Math.sin(t * 3.1 + v);
  glow(ctx, 0, -s * 0.19, s * 0.55, '#ffb35c', 0.34 * flicker);
  ctx.fillStyle = rgba('#ffd9a0', flicker);
  ctx.fillRect(-s * 0.13, -s * 0.28, s * 0.26, s * 0.18);
  ctx.strokeStyle = stoneDark;
  ctx.lineWidth = 2;
  ctx.strokeRect(-s * 0.13, -s * 0.28, s * 0.26, s * 0.18);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.28);
  ctx.lineTo(0, -s * 0.10);
  ctx.stroke();
  // Roof with upturned eaves.
  ctx.fillStyle = stone;
  ctx.beginPath();
  ctx.moveTo(-s * 0.44, -s * 0.34);
  ctx.quadraticCurveTo(0, -s * 0.58, s * 0.44, -s * 0.34);
  ctx.quadraticCurveTo(s * 0.30, -s * 0.40, 0, -s * 0.44);
  ctx.quadraticCurveTo(-s * 0.30, -s * 0.40, -s * 0.44, -s * 0.34);
  ctx.closePath();
  ctx.fill();
  circle(ctx, 0, -s * 0.54, s * 0.075, tint);
  ctx.restore();
}

export function drawTelescope(ctx, cx, cy, s, tint, t, v = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  drawContactShadow(ctx, 0, s * 0.52, s * 0.45, s * 0.08, 0.30);
  // Tripod.
  ctx.strokeStyle = '#3a2c1c';
  ctx.lineWidth = Math.max(2.4, s * 0.05);
  ctx.lineCap = 'round';
  for (const dx of [-s * 0.34, 0, s * 0.34]) {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.02);
    ctx.lineTo(dx, s * 0.52);
    ctx.stroke();
  }
  // Brass tube aimed up-left at the aurora, slow tracking sway.
  ctx.save();
  ctx.translate(0, -s * 0.08);
  ctx.rotate(-0.62 + Math.sin(t * 0.14 + v) * 0.03);
  const tube = ctx.createLinearGradient(0, -s * 0.13, 0, s * 0.13);
  tube.addColorStop(0, '#f2d492');
  tube.addColorStop(0.5, '#c9973f');
  tube.addColorStop(1, '#7c5410');
  ctx.fillStyle = tube;
  ctx.beginPath();
  ctx.moveTo(-s * 0.52, -s * 0.085);
  ctx.lineTo(s * 0.30, -s * 0.135);
  ctx.lineTo(s * 0.30, s * 0.135);
  ctx.lineTo(-s * 0.52, s * 0.085);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = tint;
  ctx.fillRect(s * 0.24, -s * 0.155, s * 0.10, s * 0.31);
  ctx.fillRect(-s * 0.58, -s * 0.06, s * 0.08, s * 0.12);
  circle(ctx, s * 0.34, 0, s * 0.085, '#bfe8ff');
  circle(ctx, s * 0.36, -s * 0.03, s * 0.03, '#ffffff');
  ctx.restore();
  ctx.restore();
}

export function drawConstellation(ctx, cx, cy, s, tint, t, v = 0) {
  // A named-feeling star figure: points from a fixed table (variant
  // picks the figure), joined by hairlines, each star a four-point
  // sparkle that twinkles out of phase with its neighbours.
  const figures = [
    [[-0.5, 0.3], [-0.28, -0.05], [-0.05, 0.12], [0.16, -0.28], [0.34, -0.02], [0.52, -0.34]],
    [[-0.52, -0.3], [-0.3, 0.08], [-0.08, -0.12], [0.14, 0.22], [0.36, 0.02], [0.5, 0.34]],
    [[-0.45, 0.35], [-0.2, -0.3], [0.02, 0.05], [0.24, -0.34], [0.48, 0.18]],
  ];
  const pts = figures[Math.abs(v) % figures.length];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = rgba(tint, 0.4);
  ctx.lineWidth = 1.3;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  pts.forEach(([px, py], i) => {
    if (i === 0) ctx.moveTo(px * s, py * s);
    else ctx.lineTo(px * s, py * s);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  pts.forEach(([px, py], i) => {
    const tw = 0.55 + 0.45 * Math.sin(t * 1.8 + i * 1.93 + v);
    const r = s * 0.075 * tw + 2;
    glow(ctx, px * s, py * s, r * 3.2, tint, 0.35 * tw);
    ctx.fillStyle = rgba('#ffffff', 0.65 + 0.35 * tw);
    ctx.beginPath();
    ctx.moveTo(px * s, py * s - r);
    ctx.quadraticCurveTo(px * s, py * s, px * s + r, py * s);
    ctx.quadraticCurveTo(px * s, py * s, px * s, py * s + r);
    ctx.quadraticCurveTo(px * s, py * s, px * s - r, py * s);
    ctx.quadraticCurveTo(px * s, py * s, px * s, py * s - r);
    ctx.fill();
  });
  ctx.restore();
}

function drawCamel(ctx, cx, cy, s, tint, gait) {
  // One dromedary silhouette; gait phase swings the legs and bobs the
  // neck. Drawn in near-black plum so the train reads as a shadow
  // crossing the far dune.
  ctx.save();
  ctx.translate(cx, cy + Math.sin(gait * 2) * s * 0.012);
  ctx.fillStyle = tint;
  ctx.strokeStyle = tint;
  ctx.lineCap = 'round';
  // Legs: pacing gait, both legs on a side swing together.
  ctx.lineWidth = s * 0.075;
  const legPairs = [
    { hipX: -s * 0.30, phase: 0 },
    { hipX: s * 0.30, phase: Math.PI },
  ];
  for (const leg of legPairs) {
    for (const off of [-0.035, 0.035]) {
      const swing = Math.sin(gait + leg.phase) * s * 0.16;
      const lift = Math.max(0, Math.cos(gait + leg.phase)) * s * 0.07;
      ctx.beginPath();
      ctx.moveTo(leg.hipX + off * s, s * 0.05);
      ctx.lineTo(leg.hipX + off * s + swing * 0.5, s * 0.30 - lift);
      ctx.lineTo(leg.hipX + off * s + swing, s * 0.52 - lift * 0.4);
      ctx.stroke();
    }
  }
  // Body with a single hump and a loaded saddle blanket.
  ctx.beginPath();
  ctx.moveTo(-s * 0.46, -s * 0.02);
  ctx.quadraticCurveTo(-s * 0.44, -s * 0.22, -s * 0.18, -s * 0.24);
  ctx.quadraticCurveTo(-s * 0.05, -s * 0.46, s * 0.10, -s * 0.40);
  ctx.quadraticCurveTo(s * 0.24, -s * 0.34, s * 0.38, -s * 0.22);
  ctx.quadraticCurveTo(s * 0.50, -s * 0.10, s * 0.44, s * 0.06);
  ctx.quadraticCurveTo(0, s * 0.16, -s * 0.46, -s * 0.02);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a63d2c';
  ctx.fillRect(-s * 0.10, -s * 0.38, s * 0.24, s * 0.17);
  ctx.fillStyle = '#e8b45a';
  ctx.fillRect(-s * 0.10, -s * 0.26, s * 0.24, s * 0.045);
  // Neck and head, bobbing against the stride.
  ctx.strokeStyle = tint;
  ctx.lineWidth = s * 0.13;
  const headBob = Math.sin(gait * 2 + 1.2) * s * 0.02;
  ctx.beginPath();
  ctx.moveTo(s * 0.40, -s * 0.16);
  ctx.quadraticCurveTo(s * 0.58, -s * 0.34, s * 0.62, -s * 0.52 + headBob);
  ctx.stroke();
  ctx.fillStyle = tint;
  ctx.beginPath();
  ctx.ellipse(s * 0.70, -s * 0.54 + headBob, s * 0.13, s * 0.075, 0.25, 0, TAU);
  ctx.fill();
  // Tail.
  ctx.lineWidth = s * 0.045;
  ctx.beginPath();
  ctx.moveTo(-s * 0.46, -s * 0.08);
  ctx.quadraticCurveTo(-s * 0.56, s * 0.12, -s * 0.52, s * 0.30);
  ctx.stroke();
  ctx.restore();
}

export function drawCamelTrain(ctx, cx, cy, s, tint, t, v = 0) {
  // Three camels on a lead rope, shrinking with distance, crossing
  // the top edge of the panel like a frieze.
  const gait = t * 2.1 + v * 2;
  const members = [
    { dx: 0, scale: 1.0, phase: 0 },
    { dx: -1.45, scale: 0.84, phase: 1.1 },
    { dx: -2.7, scale: 0.68, phase: 2.2 },
  ];
  ctx.save();
  ctx.strokeStyle = rgba(tint, 0.65);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  members.forEach((m, i) => {
    const hx = cx + m.dx * s + s * 0.62 * m.scale;
    const hy = cy - s * 0.48 * m.scale;
    if (i === 0) ctx.moveTo(hx, hy);
    else ctx.quadraticCurveTo(hx + s * 0.5, hy + s * 0.16, hx, hy);
  });
  ctx.stroke();
  for (const m of members) {
    drawCamel(ctx, cx + m.dx * s, cy + (1 - m.scale) * s * 0.2,
      s * m.scale, tint, gait + m.phase);
  }
  ctx.restore();
}

export function drawTempleColumn(ctx, cx, cy, s, tint, t, v = 0) {
  // A fluted marble column, broken or whole by variant, with coral
  // and barnacles colonising the drowned stone.
  ctx.save();
  ctx.translate(cx, cy);
  drawContactShadow(ctx, 0, s * 0.54, s * 0.4, s * 0.08, 0.3);
  const marble = '#cfd8dc';
  const shade = '#7e97a3';
  const broken = v % 2 === 1;
  const topY = broken ? -s * 0.08 : -s * 0.48;
  ctx.fillStyle = shade;
  ctx.fillRect(-s * 0.30, s * 0.42, s * 0.60, s * 0.12);
  const shaft = ctx.createLinearGradient(-s * 0.2, 0, s * 0.2, 0);
  shaft.addColorStop(0, shade);
  shaft.addColorStop(0.35, marble);
  shaft.addColorStop(1, shade);
  ctx.fillStyle = shaft;
  ctx.beginPath();
  ctx.moveTo(-s * 0.19, s * 0.42);
  ctx.lineTo(-s * 0.16, topY);
  if (broken) {
    ctx.lineTo(-s * 0.05, topY - s * 0.07);
    ctx.lineTo(s * 0.04, topY + s * 0.02);
    ctx.lineTo(s * 0.13, topY - s * 0.05);
  }
  ctx.lineTo(s * 0.16, topY);
  ctx.lineTo(s * 0.19, s * 0.42);
  ctx.closePath();
  ctx.fill();
  // Fluting.
  ctx.strokeStyle = 'rgba(70,100,115,0.5)';
  ctx.lineWidth = 1.6;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * s * 0.07, s * 0.40);
    ctx.lineTo(i * s * 0.06, topY + s * 0.04);
    ctx.stroke();
  }
  if (!broken) {
    ctx.fillStyle = marble;
    ctx.fillRect(-s * 0.27, -s * 0.56, s * 0.54, s * 0.09);
    ctx.beginPath();
    ctx.arc(-s * 0.20, -s * 0.47, s * 0.07, 0, TAU);
    ctx.arc(s * 0.20, -s * 0.47, s * 0.07, 0, TAU);
    ctx.fill();
  }
  // Coral fans and barnacle clusters.
  ctx.strokeStyle = tint;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const bx = -s * 0.16 + i * s * 0.08;
    const sway = Math.sin(t * 0.7 + i * 1.4 + v) * 3;
    ctx.beginPath();
    ctx.moveTo(bx, s * 0.44);
    ctx.quadraticCurveTo(bx + sway, s * 0.30, bx + sway * 1.6, s * 0.20);
    ctx.stroke();
    circle(ctx, bx + sway * 1.6, s * 0.20, 3.2, tint);
  }
  for (let i = 0; i < 7; i++) {
    const bx = (hash01(v * 31 + i * 3) - 0.5) * s * 0.3;
    const by = topY + hash01(v * 31 + i * 3 + 1) * (s * 0.42 - topY);
    circle(ctx, bx, by, 2.6 + hash01(i + v) * 2.4, '#e8e2d2');
  }
  ctx.restore();
}

export function drawFerrisWheel(ctx, cx, cy, s, tint, t, v = 0) {
  // Only the rim and cabins enter the sky band; the hub stays near
  // the top edge so the wheel reads as backdrop, not subject.
  const angle = t * 0.05 + v;
  ctx.save();
  ctx.translate(cx, cy);
  glow(ctx, 0, 0, s * 1.05, tint, 0.16);
  ctx.strokeStyle = rgba('#e8e4ff', 0.85);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, s, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.78, 0, TAU);
  ctx.stroke();
  const cabins = 10;
  const bulbColors = ['#ffd166', '#ff8fd0', '#7ef0c9', '#8ec9ff'];
  for (let i = 0; i < cabins; i++) {
    const a = angle + (i / cabins) * TAU;
    const px = Math.cos(a) * s;
    const py = Math.sin(a) * s;
    ctx.strokeStyle = 'rgba(232,228,255,0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(px, py);
    ctx.stroke();
    // Cabin hangs upright whatever the wheel does.
    ctx.save();
    ctx.translate(px, py + s * 0.10);
    const lit = 0.6 + 0.4 * Math.sin(t * 2 + i * 2.4);
    glow(ctx, 0, 0, s * 0.20, bulbColors[i % 4], 0.35 * lit);
    ctx.fillStyle = bulbColors[i % 4];
    ctx.beginPath();
    ctx.moveTo(-s * 0.085, -s * 0.02);
    ctx.lineTo(s * 0.085, -s * 0.02);
    ctx.lineTo(s * 0.065, s * 0.11);
    ctx.lineTo(-s * 0.065, s * 0.11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(20,14,48,0.85)';
    ctx.fillRect(-s * 0.05, s * 0.005, s * 0.10, s * 0.055);
    ctx.restore();
  }
  // Bulbs chasing around the rim.
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU;
    const chase = 0.35 + 0.65 * Math.abs(Math.sin(t * 3 - i * 0.55));
    circle(ctx, Math.cos(a) * s, Math.sin(a) * s, 2.6,
      rgba(bulbColors[i % 4], chase));
  }
  circle(ctx, 0, 0, s * 0.07, '#ffd166');
  ctx.restore();
}

export function drawCarousel(ctx, cx, cy, s, tint, t, v = 0) {
  // A corner of the merry-go-round: striped canopy scallops, a brass
  // pole, one galloping horse. Foreground corner dressing.
  ctx.save();
  ctx.translate(cx, cy);
  drawContactShadow(ctx, 0, s * 0.54, s * 0.55, s * 0.08, 0.3);
  // Canopy wedge.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#f7ecd4' : tint;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.58);
    ctx.lineTo(-s * 0.62 + i * s * 0.207, -s * 0.26);
    ctx.lineTo(-s * 0.62 + (i + 1) * s * 0.207, -s * 0.26);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffd166';
  for (let i = 0; i <= 6; i++) {
    circle(ctx, -s * 0.62 + i * s * 0.207, -s * 0.26, 3.4, '#ffd166');
  }
  circle(ctx, 0, -s * 0.60, s * 0.05, '#ffd166');
  // Brass pole and the horse, rising and falling.
  const rise = Math.sin(t * 1.7 + v * 2) * s * 0.05;
  ctx.strokeStyle = '#c9973f';
  ctx.lineWidth = Math.max(3, s * 0.045);
  ctx.beginPath();
  ctx.moveTo(s * 0.05, -s * 0.30);
  ctx.lineTo(s * 0.05, s * 0.52);
  ctx.stroke();
  ctx.save();
  ctx.translate(0, rise);
  ctx.fillStyle = '#f2e8f5';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.08, s * 0.34, s * 0.16, -0.08, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(s * 0.36, -s * 0.10, s * 0.16, s * 0.09, 0.7, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#f2e8f5';
  ctx.lineWidth = s * 0.07;
  ctx.lineCap = 'round';
  const legs = [[-0.24, 0.30, -0.42], [-0.12, 0.34, -0.20], [0.22, 0.32, 0.44], [0.30, 0.26, 0.52]];
  for (const [hx, hy, fx] of legs) {
    ctx.beginPath();
    ctx.moveTo(hx * s, s * 0.16);
    ctx.lineTo(fx * s, hy * s + s * 0.10);
    ctx.stroke();
  }
  // Mane, tail, saddle.
  ctx.strokeStyle = tint;
  ctx.lineWidth = s * 0.09;
  ctx.beginPath();
  ctx.moveTo(s * 0.28, -s * 0.20);
  ctx.quadraticCurveTo(s * 0.14, -s * 0.02, s * 0.18, s * 0.10);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s * 0.32, s * 0.0);
  ctx.quadraticCurveTo(-s * 0.52, s * 0.14, -s * 0.46, s * 0.34);
  ctx.stroke();
  ctx.fillStyle = tint;
  ctx.fillRect(-s * 0.13, -s * 0.06, s * 0.26, s * 0.13);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-s * 0.13, s * 0.05, s * 0.26, s * 0.035);
  circle(ctx, s * 0.40, -s * 0.13, 2.6, '#241a3e');
  ctx.restore();
  ctx.restore();
}

export function drawBalloonBunch(ctx, cx, cy, s, tint, t, v = 0) {
  const colors = ['#ff8fd0', '#ffd166', '#7ef0c9', '#8ec9ff', '#c89aff'];
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 5; i++) {
    const ang = -Math.PI / 2 + (i - 2) * 0.42;
    const dist = s * (0.55 + (i % 2) * 0.16);
    const bx = Math.cos(ang) * dist + Math.sin(t * 0.8 + i * 1.6 + v) * 4;
    const by = Math.sin(ang) * dist + Math.cos(t * 0.7 + i) * 3;
    ctx.strokeStyle = 'rgba(240,236,255,0.6)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.55);
    ctx.quadraticCurveTo(bx * 0.5, by + s * 0.4, bx, by + s * 0.20);
    ctx.stroke();
    const grad = ctx.createRadialGradient(
      bx - s * 0.06, by - s * 0.08, 2, bx, by, s * 0.24);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, colors[(i + v) % colors.length]);
    grad.addColorStop(1, 'rgba(40,20,70,0.55)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(bx, by, s * 0.17, s * 0.21, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = colors[(i + v) % colors.length];
    ctx.beginPath();
    ctx.moveTo(bx - 4, by + s * 0.20);
    ctx.lineTo(bx + 4, by + s * 0.20);
    ctx.lineTo(bx, by + s * 0.26);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawBunting(ctx, cx, cy, s, tint, t, v = 0) {
  // A sagging string of pennant flags across the sky band.
  const colors = ['#ff8fd0', '#ffd166', '#7ef0c9', '#8ec9ff', tint];
  ctx.save();
  ctx.translate(cx, cy);
  const half = s * 1.6;
  const sag = s * 0.34;
  ctx.strokeStyle = 'rgba(240,236,255,0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-half, 0);
  ctx.quadraticCurveTo(0, sag * 2, half, 0);
  ctx.stroke();
  const flags = 9;
  for (let i = 0; i < flags; i++) {
    const u = (i + 0.5) / flags;
    const px = -half + u * half * 2;
    const py = 2 * sag * u * (1 - u) * 2 - sag * 0.0;
    const flutter = Math.sin(t * 2.6 + i * 1.3 + v) * s * 0.03;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(px - s * 0.13, py);
    ctx.lineTo(px + s * 0.13, py);
    ctx.lineTo(px + flutter, py + s * 0.30);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawMapleBranch(ctx, cx, cy, s, tint, t, v = 0) {
  // A maple bough reaching in from the top corner, leaves trembling,
  // two seeds helicoptering down. Kyoto foreground framing.
  ctx.save();
  ctx.translate(cx, cy);
  const dir = v % 2 ? -1 : 1;
  ctx.scale(dir, 1);
  ctx.strokeStyle = '#3a2418';
  ctx.lineCap = 'round';
  ctx.lineWidth = s * 0.07;
  ctx.beginPath();
  ctx.moveTo(-s * 0.7, -s * 0.4);
  ctx.quadraticCurveTo(-s * 0.1, -s * 0.22, s * 0.55, -s * 0.05);
  ctx.stroke();
  ctx.lineWidth = s * 0.04;
  const twigs = [[-0.3, -0.28, -0.05, -0.5], [0.05, -0.18, 0.3, -0.42], [0.35, -0.1, 0.62, -0.3]];
  for (const [x0, y0, x1, y1] of twigs) {
    ctx.beginPath();
    ctx.moveTo(x0 * s, y0 * s);
    ctx.lineTo(x1 * s, y1 * s);
    ctx.stroke();
  }
  const leafColors = ['#c9452c', '#e0662c', '#e8a13a', tint];
  for (let i = 0; i < 26; i++) {
    const u = hash01(v * 97 + i * 3 + 1);
    const lx = (-0.62 + u * 1.25) * s;
    const ly = (-0.42 + hash01(v * 97 + i * 3 + 2) * 0.42) * s
      + Math.sin(t * 1.4 + i * 1.8) * 2.4;
    const r = s * (0.07 + hash01(v * 97 + i * 3 + 3) * 0.06);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(hash01(i * 7 + v) * TAU + Math.sin(t + i) * 0.12);
    ctx.fillStyle = rgba(leafColors[i % leafColors.length], 0.92);
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU - Math.PI / 2;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - 0.24) * r * 0.55, Math.sin(a - 0.24) * r * 0.55);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(a + 0.24) * r * 0.55, Math.sin(a + 0.24) * r * 0.55);
    }
    ctx.fill();
    ctx.restore();
  }
  // Falling seeds.
  for (let i = 0; i < 2; i++) {
    const fall = (t * 0.07 + i * 0.47 + v * 0.13) % 1;
    const sx = s * (0.1 + i * 0.3) + Math.sin(t * 2 + i * 4) * 8;
    const sy = -s * 0.1 + fall * s * 0.9;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(t * 6 + i * 2);
    ctx.fillStyle = '#d8b878';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.09, s * 0.03, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function drawPineSprig(ctx, cx, cy, s, tint, t, v = 0) {
  // Snow-dusted pine branch for the alpine corners.
  ctx.save();
  ctx.translate(cx, cy);
  const dir = v % 2 ? -1 : 1;
  ctx.scale(dir, 1);
  ctx.strokeStyle = '#2c1f14';
  ctx.lineWidth = s * 0.06;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.65, -s * 0.3);
  ctx.quadraticCurveTo(0, -s * 0.12, s * 0.6, s * 0.05);
  ctx.stroke();
  for (let i = 0; i < 34; i++) {
    const u = i / 34;
    const bx = (-0.6 + u * 1.2) * s;
    const by = (-0.28 + u * 0.3) * s;
    const len = s * (0.30 - u * 0.13);
    const sway = Math.sin(t * 0.9 + i * 0.7) * 2;
    ctx.strokeStyle = i % 3 ? '#1f4d3a' : '#2c6b4e';
    ctx.lineWidth = 2.2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(
        bx + len * 0.4, by + side * len * 0.5 + sway,
        bx + len * 0.75, by + side * len * 0.85 + sway);
      ctx.stroke();
    }
    if (i % 4 === 0) {
      circle(ctx, bx + 4, by - 5, 3.6, 'rgba(240,248,255,0.9)');
    }
  }
  // One pine cone.
  ctx.fillStyle = '#5e3d1e';
  ctx.beginPath();
  ctx.ellipse(s * 0.18, s * 0.22, s * 0.07, s * 0.12, 0.2, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#3a2612';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(s * 0.18, s * (0.15 + i * 0.05), s * 0.055, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSeagullFlock(ctx, cx, cy, s, tint, t, v = 0) {
  // Distant gulls: two arcs and a body, flapping out of phase, the
  // oldest trick in the picture-book and still the fastest way to say
  // "harbour" in a sky band.
  ctx.save();
  ctx.translate(cx, cy);
  const birds = [
    { dx: 0, dy: 0, scale: 1 },
    { dx: -0.85, dy: 0.32, scale: 0.78 },
    { dx: 0.8, dy: 0.42, scale: 0.66 },
    { dx: -0.35, dy: 0.72, scale: 0.55 },
    { dx: 0.45, dy: -0.3, scale: 0.6 },
  ];
  birds.forEach((b, i) => {
    const flap = Math.sin(t * 3.2 + i * 1.7 + v) * 0.55;
    const bx = b.dx * s + Math.sin(t * 0.3 + i) * 5;
    const by = b.dy * s + Math.cos(t * 0.4 + i * 2) * 3;
    const w = s * 0.34 * b.scale;
    ctx.strokeStyle = rgba(tint, 0.85);
    ctx.lineWidth = Math.max(1.8, s * 0.035 * b.scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx - w, by - flap * w * 0.7);
    ctx.quadraticCurveTo(bx - w * 0.4, by + w * 0.22, bx, by);
    ctx.quadraticCurveTo(bx + w * 0.4, by + w * 0.22, bx + w, by - flap * w * 0.7);
    ctx.stroke();
    circle(ctx, bx, by + 1.5, Math.max(1.6, s * 0.03 * b.scale), rgba(tint, 0.9));
  });
  ctx.restore();
}

export function drawJellyfish(ctx, cx, cy, s, tint, t, v = 0) {
  // A drifting jelly at the panel edge, bell pulsing, tentacles
  // trailing in sine waves. Temple ambience that never crosses the
  // comparison field.
  const pulse = 1 + Math.sin(t * 1.5 + v * 2) * 0.09;
  const driftY = Math.sin(t * 0.35 + v * 3) * s * 0.10;
  ctx.save();
  ctx.translate(cx, cy + driftY);
  glow(ctx, 0, 0, s * 0.85, tint, 0.22);
  const bell = ctx.createRadialGradient(0, -s * 0.1, 2, 0, 0, s * 0.5);
  bell.addColorStop(0, 'rgba(255,255,255,0.85)');
  bell.addColorStop(0.5, rgba(tint, 0.55));
  bell.addColorStop(1, rgba(tint, 0.18));
  ctx.fillStyle = bell;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.42 * pulse, s * 0.34 / pulse, 0, Math.PI, 0);
  ctx.quadraticCurveTo(s * 0.30, s * 0.10, s * 0.18, s * 0.04);
  ctx.quadraticCurveTo(s * 0.08, s * 0.12, 0, s * 0.04);
  ctx.quadraticCurveTo(-s * 0.08, s * 0.12, -s * 0.18, s * 0.04);
  ctx.quadraticCurveTo(-s * 0.30, s * 0.10, -s * 0.42 * pulse, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(tint, 0.55);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const ox = (i - 2.5) * s * 0.13;
    ctx.beginPath();
    ctx.moveTo(ox, s * 0.05);
    for (let k = 1; k <= 4; k++) {
      const yy = s * 0.05 + k * s * 0.16;
      const xx = ox + Math.sin(t * 1.8 + i * 1.3 + k * 1.1) * s * 0.05;
      ctx.lineTo(xx, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function drawBubbleColumn(ctx, cx, cy, s, tint, t, v = 0) {
  // Rising bubbles along a side edge, wobbling as they climb, each
  // with a specular dot. Loop height is the prop scale.
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 14; i++) {
    const rise = (hash01(v * 53 + i * 3) + t * (0.05 + hash01(i * 7) * 0.05)) % 1;
    const by = s * 0.55 - rise * s * 1.15;
    const bx = Math.sin(t * 1.6 + i * 2.1) * s * 0.07
      + (hash01(v * 53 + i * 3 + 1) - 0.5) * s * 0.22;
    const r = s * (0.035 + hash01(v * 53 + i * 3 + 2) * 0.055) * (0.7 + rise * 0.5);
    const alpha = 0.25 + 0.45 * Math.sin(rise * Math.PI);
    ctx.strokeStyle = rgba(tint, alpha);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, TAU);
    ctx.stroke();
    circle(ctx, bx - r * 0.35, by - r * 0.35, Math.max(1.1, r * 0.24),
      rgba('#ffffff', alpha + 0.2));
  }
  ctx.restore();
}

export function drawDuneGrass(ctx, cx, cy, s, tint, t, v = 0) {
  // Dry grass tufts and a wind-blown seed head at the desert's
  // foreground corners, bending in a shared gust.
  ctx.save();
  ctx.translate(cx, cy);
  const gust = Math.sin(t * 0.8 + v) * 0.5 + Math.sin(t * 2.3 + v * 2) * 0.2;
  for (let i = 0; i < 22; i++) {
    const bx = (hash01(v * 71 + i * 3) - 0.5) * s * 1.15;
    const hgt = s * (0.34 + hash01(v * 71 + i * 3 + 1) * 0.4);
    const bend = gust * s * 0.16 + (hash01(i * 5) - 0.5) * s * 0.1;
    ctx.strokeStyle = i % 3 ? rgba(tint, 0.9) : '#a87c3a';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, s * 0.5);
    ctx.quadraticCurveTo(bx + bend * 0.4, s * 0.5 - hgt * 0.6,
      bx + bend, s * 0.5 - hgt);
    ctx.stroke();
    if (i % 5 === 0) {
      circle(ctx, bx + bend, s * 0.5 - hgt, 3.4, '#e8c48a');
    }
  }
  ctx.restore();
}

export function drawCactus(ctx, cx, cy, s, tint, t, v = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  drawContactShadow(ctx, 0, s * 0.52, s * 0.4, s * 0.08, 0.3);
  const green = tint;
  const dark = '#2c5e3a';
  ctx.fillStyle = green;
  const arm = (x0, y0, dir) => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + dir * s * 0.20, y0);
    ctx.lineTo(x0 + dir * s * 0.20, y0 - s * 0.26);
    ctx.lineWidth = s * 0.13;
    ctx.strokeStyle = green;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  };
  arm(-s * 0.08, -s * 0.02, -1);
  arm(s * 0.08, s * 0.12, 1);
  ctx.beginPath();
  ctx.moveTo(-s * 0.11, s * 0.52);
  ctx.lineTo(-s * 0.11, -s * 0.36);
  ctx.quadraticCurveTo(-s * 0.11, -s * 0.52, 0, -s * 0.52);
  ctx.quadraticCurveTo(s * 0.11, -s * 0.52, s * 0.11, -s * 0.36);
  ctx.lineTo(s * 0.11, s * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(dark, 0.65);
  ctx.lineWidth = 1.6;
  for (const fx of [-0.055, 0, 0.055]) {
    ctx.beginPath();
    ctx.moveTo(fx * s, s * 0.48);
    ctx.lineTo(fx * s, -s * 0.40);
    ctx.stroke();
  }
  // One brave flower on top.
  const bloom = 1 + Math.sin(t * 1.2 + v) * 0.06;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    circle(ctx, Math.cos(a) * s * 0.055 * bloom, -s * 0.54 + Math.sin(a) * s * 0.04,
      s * 0.045, '#ff8fa8');
  }
  circle(ctx, 0, -s * 0.54, s * 0.04, '#ffd166');
  ctx.restore();
}

export function drawRopeCoil(ctx, cx, cy, s, tint, t, v = 0) {
  // Harbour foreground: coiled rope, a cleat, and a gull feather.
  ctx.save();
  ctx.translate(cx, cy);
  drawContactShadow(ctx, 0, s * 0.30, s * 0.55, s * 0.12, 0.3);
  for (let ring = 3; ring >= 1; ring--) {
    ctx.strokeStyle = ring % 2 ? tint : '#a8845a';
    ctx.lineWidth = s * 0.085;
    ctx.beginPath();
    ctx.ellipse(0, s * 0.18 - ring * s * 0.045, s * 0.16 * ring, s * 0.075 * ring, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.strokeStyle = tint;
  ctx.lineWidth = s * 0.07;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(s * 0.42, s * 0.16);
  ctx.quadraticCurveTo(s * 0.72, s * 0.26, s * 0.88, s * 0.10);
  ctx.stroke();
  ctx.restore();
}

export function drawSnowDrift(ctx, cx, cy, s, tint, t, v = 0) {
  // Wind-carved drift with sparkle points, alpine foreground.
  ctx.save();
  ctx.translate(cx, cy);
  const grad = ctx.createLinearGradient(0, -s * 0.3, 0, s * 0.5);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, rgba(tint, 0.85));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-s * 0.85, s * 0.5);
  ctx.quadraticCurveTo(-s * 0.4, -s * 0.28, s * 0.05, -s * 0.18);
  ctx.quadraticCurveTo(s * 0.5, -s * 0.08, s * 0.85, s * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba('#bcd8f0', 0.8);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-s * 0.55, s * 0.22);
  ctx.quadraticCurveTo(0, -s * 0.02, s * 0.6, s * 0.26);
  ctx.stroke();
  for (let i = 0; i < 16; i++) {
    const sx = (hash01(v * 41 + i * 2) - 0.5) * s * 1.3;
    const sy = (hash01(v * 41 + i * 2 + 1) - 0.3) * s * 0.5;
    const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * 2.2 + i * 1.9));
    circle(ctx, sx, sy, 1.8, rgba('#ffffff', tw));
  }
  ctx.restore();
}

// ---------------------------------------------------------------------
// Registry + per-level layout. Layout entries: [prop, u, v, scale,
// tint, variant] with u/v in panel fractions and scale in panel-height
// fractions. Every anchor must pass isSafeAnchor — the tests enforce
// it, so a future layout tweak cannot creep into the play field.
// ---------------------------------------------------------------------

export const PROPS = {
  lantern: drawPaperLantern,
  sailboat: drawSailboat,
  torii: drawTorii,
  stoneLantern: drawStoneLantern,
  telescope: drawTelescope,
  constellation: drawConstellation,
  camelTrain: drawCamelTrain,
  column: drawTempleColumn,
  ferris: drawFerrisWheel,
  carousel: drawCarousel,
  balloons: drawBalloonBunch,
  bunting: drawBunting,
  maple: drawMapleBranch,
  pine: drawPineSprig,
  gulls: drawSeagullFlock,
  jellyfish: drawJellyfish,
  bubbles: drawBubbleColumn,
  duneGrass: drawDuneGrass,
  cactus: drawCactus,
  rope: drawRopeCoil,
  snowdrift: drawSnowDrift,
};

export const PROP_NAMES = Object.keys(PROPS);

export const PROP_LAYOUT = {
  harbor: [
    ['gulls', 0.20, 0.09, 0.13, '#e8f2ff', 1],
    ['gulls', 0.72, 0.06, 0.09, '#cfe2ff', 2],
    ['lantern', 0.055, 0.13, 0.13, '#ff9d5c', 1],
    ['lantern', 0.945, 0.30, 0.11, '#ff7d6b', 2],
    ['sailboat', 0.075, 0.62, 0.13, '#c9452c', 1],
    ['rope', 0.10, 0.94, 0.12, '#c9a86a', 1],
    ['rope', 0.92, 0.95, 0.10, '#b8935a', 2],
    ['bunting', 0.50, 0.035, 0.10, '#ffd166', 1],
  ],
  alpine: [
    ['constellation', 0.24, 0.10, 0.20, '#bfe8ff', 1],
    ['constellation', 0.76, 0.08, 0.16, '#8ef0d2', 2],
    ['pine', 0.10, 0.10, 0.20, '#2c6b4e', 1],
    ['pine', 0.92, 0.12, 0.17, '#2c6b4e', 2],
    ['telescope', 0.08, 0.88, 0.17, '#c9973f', 1],
    ['snowdrift', 0.90, 0.94, 0.16, '#bcd8f0', 1],
    ['snowdrift', 0.12, 0.96, 0.13, '#a8c8e8', 2],
    ['lantern', 0.945, 0.42, 0.10, '#ffb35c', 3],
  ],
  desert: [
    ['camelTrain', 0.78, 0.13, 0.11, '#4a2c3a', 1],
    ['gulls', 0.18, 0.07, 0.09, '#fff3da', 3],
    ['cactus', 0.07, 0.86, 0.18, '#3a7d4a', 1],
    ['cactus', 0.94, 0.90, 0.14, '#2f6b3e', 2],
    ['duneGrass', 0.14, 0.94, 0.15, '#d8a85a', 1],
    ['duneGrass', 0.88, 0.95, 0.13, '#c99848', 2],
    ['constellation', 0.50, 0.06, 0.13, '#ffe9b8', 3],
  ],
  kyoto: [
    ['maple', 0.12, 0.09, 0.24, '#e0662c', 1],
    ['maple', 0.90, 0.08, 0.20, '#c9452c', 2],
    ['lantern', 0.06, 0.34, 0.12, '#ff9d5c', 4],
    ['lantern', 0.945, 0.38, 0.11, '#ff7d6b', 5],
    ['torii', 0.085, 0.90, 0.16, '#c9452c', 1],
    ['stoneLantern', 0.93, 0.90, 0.16, '#e8b45a', 1],
    ['bunting', 0.50, 0.03, 0.09, '#ff9d6b', 2],
  ],
  temple: [
    ['jellyfish', 0.07, 0.30, 0.15, '#7ef0d8', 1],
    ['jellyfish', 0.94, 0.46, 0.12, '#8ec9ff', 2],
    ['bubbles', 0.045, 0.62, 0.30, '#bfefff', 1],
    ['bubbles', 0.96, 0.70, 0.26, '#9fe8ff', 2],
    ['column', 0.055, 0.92, 0.16, '#ff8fa8', 1],
    ['column', 0.955, 0.93, 0.14, '#ffb35c', 2],
    ['constellation', 0.50, 0.07, 0.14, '#9ff5e4', 1],
  ],
  carnival: [
    ['ferris', 0.50, 0.0, 0.23, '#ff8fd0', 1],
    ['bunting', 0.22, 0.05, 0.11, '#ffd166', 3],
    ['bunting', 0.78, 0.05, 0.11, '#7ef0c9', 4],
    ['balloons', 0.07, 0.30, 0.16, '#ff8fd0', 1],
    ['balloons', 0.94, 0.34, 0.14, '#8ec9ff', 2],
    ['carousel', 0.10, 0.92, 0.18, '#c9457c', 1],
    ['lantern', 0.93, 0.88, 0.12, '#ffb35c', 6],
    ['constellation', 0.50, 0.13, 0.12, '#ffd9f0', 2],
  ],
};

export function layoutFor(levelId) {
  return PROP_LAYOUT[levelId] ?? PROP_LAYOUT.harbor;
}

// Draw the whole dressing for one panel. Called identically for both
// panels; the only per-panel input is the panel's x offset.
export function drawProps(ctx, x, y, w, h, levelId, t) {
  const layout = layoutFor(levelId);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (const [name, u, v, scale, tint, variant] of layout) {
    const painter = PROPS[name];
    if (!painter) continue;
    painter(ctx, x + u * w, y + v * h, scale * h, tint, t, variant);
  }
  ctx.restore();
  return layout.length;
}

// Validation used by tests: every layout entry names a real prop,
// sits in a safe zone, and uses a sane scale.
export function validateLayouts() {
  const problems = [];
  for (const [levelId, layout] of Object.entries(PROP_LAYOUT)) {
    if (!gradeFor(levelId)) problems.push(`${levelId}: no grade`);
    layout.forEach((entry, i) => {
      const [name, u, v, scale] = entry;
      if (!PROPS[name]) problems.push(`${levelId}[${i}]: unknown prop ${name}`);
      if (!isSafeAnchor(u, v)) {
        problems.push(`${levelId}[${i}] ${name} anchor (${u},${v}) is not in a safe zone`);
      }
      if (!(scale > 0.03 && scale < 0.45)) {
        problems.push(`${levelId}[${i}] ${name} scale ${scale} out of range`);
      }
    });
  }
  return problems;
}
