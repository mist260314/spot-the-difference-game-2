// SECOND LOOK — procedural scene painters. Every picture is drawn twice
// from the same code; the right panel receives the level's mutation set and
// the painters branch on those ids exactly where levels.js says the
// difference lives. Layered gradients, silhouettes, glow and particles give
// the dioramas depth; nothing is loaded from the network.
import { makeRng, hashSeed } from './rng.js';
import { PANEL_W as W, PANEL_H as H } from './levels.js';

const TAU = Math.PI * 2;
function grad(c, x0, y0, x1, y1, stops) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}
function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function circle(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); }
function glow(c, x, y, r, color, alpha = 0.55) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.save(); c.globalAlpha = alpha; c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore();
}
function poly(c, pts, fill) {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath(); c.fillStyle = fill; c.fill();
}
function stars(c, seed, n, ymax, alpha = 0.8) {
  const rng = makeRng(seed);
  for (let i = 0; i < n; i++) {
    const x = rng() * W, y = rng() * ymax, r = 0.6 + rng() * 1.5;
    c.globalAlpha = alpha * (0.35 + rng() * 0.65);
    circle(c, x, y, r, '#ffffff');
  }
  c.globalAlpha = 1;
}
function lantern(c, x, y, s, lit, hue = '#ffb84d') {
  if (lit) glow(c, x, y, 34 * s, hue, 0.5);
  c.fillStyle = '#3a2a1c'; c.fillRect(x - 1.5 * s, y - 16 * s, 3 * s, 7 * s);
  const body = lit ? hue : '#6b5a49';
  c.beginPath(); c.ellipse(x, y, 9 * s, 12 * s, 0, 0, TAU); c.fillStyle = body; c.fill();
  c.strokeStyle = 'rgba(90,50,20,0.55)'; c.lineWidth = 1;
  for (const k of [-0.55, 0, 0.55]) {
    c.beginPath(); c.ellipse(x, y, Math.max(1.5, 9 * s * Math.abs(Math.cos(k * 1.4))), 12 * s, 0, 0, TAU); c.stroke();
  }
  c.fillStyle = '#3a2a1c'; c.fillRect(x - 4 * s, y + 11 * s, 8 * s, 3 * s);
  c.strokeStyle = '#c94f4f'; c.lineWidth = 1.6 * s;
  c.beginPath(); c.moveTo(x, y + 14 * s); c.lineTo(x, y + 22 * s); c.stroke();
}
function stringLights(c, x0, y0, x1, y1, sag, n, t, seed) {
  const rng = makeRng(seed);
  c.strokeStyle = 'rgba(20,16,30,0.7)'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(x0, y0);
  c.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + sag, x1, y1); c.stroke();
  const cols = ['#ffd166', '#ff8fa3', '#8be0d4', '#ffb84d'];
  for (let i = 1; i < n; i++) {
    const u = i / n;
    const x = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * (x0 + x1) / 2 + u * u * x1;
    const y = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * (Math.max(y0, y1) + sag) + u * u * y1;
    const tw = 0.75 + 0.25 * Math.sin(t * 2 + rng() * 9);
    glow(c, x, y + 5, 13, cols[i % 4], 0.45 * tw);
    circle(c, x, y + 5, 3.4, cols[i % 4]);
  }
}
function pine(c, x, y, s, col = '#173d33', snow = false) {
  c.fillStyle = '#4a3220'; c.fillRect(x - 3 * s, y - 14 * s, 6 * s, 14 * s);
  for (let i = 0; i < 4; i++) {
    const wdt = (34 - i * 6.5) * s, top = y - (18 + i * 20) * s;
    poly(c, [[x - wdt / 2, top + 24 * s], [x + wdt / 2, top + 24 * s], [x, top]], col);
    if (snow) poly(c, [[x - wdt / 4, top + 13 * s], [x + wdt / 4, top + 13 * s], [x, top]], 'rgba(240,248,255,0.85)');
  }
}
function vignette(c) {
  const g = c.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(8,6,20,0.34)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
}
function gull(c, x, y, s, flap) {
  c.strokeStyle = '#fdf6ec'; c.lineWidth = 2.4 * s; c.lineCap = 'round';
  const lift = Math.sin(flap) * 5 * s;
  c.beginPath();
  c.moveTo(x - 15 * s, y - lift); c.quadraticCurveTo(x - 5 * s, y + 3 * s, x, y);
  c.quadraticCurveTo(x + 5 * s, y + 3 * s, x + 15 * s, y - lift);
  c.stroke();
}

/* ---------------- 1 · Lantern Harbor ---------------- */
function harbor(c, mut, t, seed) {
  c.fillStyle = grad(c, 0, 0, 0, H, [[0, '#2b2a5e'], [0.42, '#8a4a7d'], [0.66, '#e8765a'], [0.72, '#f7a65c']]);
  c.fillRect(0, 0, W, 392);
  stars(c, seed, 46, 190, 0.65);
  glow(c, 196, 356, 150, '#ffb84d', 0.75);
  circle(c, 196, 356, 44, '#ffd98a');
  circle(c, 196, 356, 38, '#ffe9b0');
  // far headland + town silhouette
  poly(c, [[0, 392], [0, 318], [90, 300], [190, 330], [300, 356], [420, 372], [604, 384], [604, 392]], '#4a3566');
  const rng = makeRng(seed + 7);
  for (let i = 0; i < 26; i++) {
    const x = 8 + rng() * 330, y = 318 + rng() * 48;
    c.fillStyle = '#3c2b57'; c.fillRect(x, y, 16 + rng() * 14, 26);
    if (rng() > 0.4) { c.fillStyle = '#ffd166'; c.fillRect(x + 3 + rng() * 8, y + 6 + rng() * 10, 3.4, 4.4); }
  }
  // sea
  c.fillStyle = grad(c, 0, 392, 0, H, [[0, '#e8845c'], [0.25, '#7a4a7d'], [1, '#232a5e']]);
  c.fillRect(0, 392, W, H - 392);
  for (let i = 0; i < 70; i++) {
    const r2 = makeRng(seed + 100 + i);
    const y = 398 + r2() * 132, wdt = 8 + r2() * 42;
    const x = 196 + (r2() - 0.5) * (60 + (y - 392) * 2.4) + Math.sin(t * 1.4 + i) * 4;
    c.globalAlpha = 0.16 + r2() * 0.4;
    c.fillStyle = i % 3 ? '#ffd98a' : '#8be0d4';
    rr(c, x - wdt / 2, y, wdt, 2.6, 1.3); c.fill();
  }
  c.globalAlpha = 1;
  // gulls (one is a difference)
  gull(c, 120, 92, 0.9, t * 3); gull(c, 418, 74, 0.75, t * 3 + 2); gull(c, 508, 150, 0.65, t * 3 + 4);
  if (!mut.has('gull')) gull(c, 298, 104, 1.15, t * 3 + 1);
  else { // narrative gag: the gull is a paper plane now, dotted flight path and all
    c.save(); c.translate(298, 104); c.rotate(-0.18 + Math.sin(t * 2) * 0.06);
    c.setLineDash([3, 6]); c.strokeStyle = 'rgba(255,243,217,0.65)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-64, 26); c.quadraticCurveTo(-34, 34, -16, 8); c.stroke(); c.setLineDash([]);
    poly(c, [[22, 0], [-18, -13], [-8, 0], [-18, 13]], '#fdf6ec');
    poly(c, [[22, 0], [-8, 0], [-14, 9]], '#e8dcc4');
    c.strokeStyle = 'rgba(120,90,50,0.6)'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(22, 0); c.lineTo(-8, 0); c.stroke();
    c.restore();
  }
  // shore houses left, one flying the flag (difference: direction)
  for (const [x, y, wdt, hgt, col] of [[26, 300, 74, 92, '#5b3a63'], [108, 322, 62, 70, '#6e4368']]) {
    c.fillStyle = col; c.fillRect(x, y, wdt, hgt);
    poly(c, [[x - 6, y], [x + wdt + 6, y], [x + wdt / 2, y - 30]], '#37234a');
    c.fillStyle = '#ffd166';
    c.fillRect(x + 12, y + 18, 11, 14); c.fillRect(x + wdt - 24, y + 18, 11, 14); c.fillRect(x + wdt / 2 - 6, y + 46, 12, 20);
  }
  const flip = mut.has('house-flag') ? -1 : 1;
  c.strokeStyle = '#2c1e3e'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(92, 272); c.lineTo(92, 196); c.stroke();
  const wave = Math.sin(t * 4) * 3;
  poly(c, [[92, 196], [92 + flip * 38, 204 + wave], [92, 216]], '#e8506b');
  circle(c, 92, 194, 4, '#ffd166');
  stringLights(c, 100, 292, 300, 330, 34, 9, t, seed + 3);
  stringLights(c, 300, 330, 452, 300, 30, 8, t, seed + 4);
  // pier + lanterns (one lantern is added in panel B)
  c.fillStyle = '#3a2748'; c.fillRect(300, 392, 190, 12);
  for (let x = 312; x < 490; x += 30) c.fillRect(x, 404, 7, 44);
  lantern(c, 322, 362, 1, true);
  lantern(c, 452, 362, 1, true);
  if (mut.has('pier-lantern')) lantern(c, 382, 356, 1.25, true, '#8be0d4');
  else { c.strokeStyle = '#2c1e3e'; c.lineWidth = 3; c.beginPath(); c.moveTo(382, 392); c.lineTo(382, 340); c.stroke(); }
  // hero boat (sail colour is a difference)
  const bob = Math.sin(t * 1.3) * 3;
  c.save(); c.translate(150, 452 + bob);
  c.strokeStyle = '#2c1e3e'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(0, 6); c.lineTo(0, -96); c.stroke();
  const sail = mut.has('boat-sail') ? '#1fa8a0' : '#e8506b';
  poly(c, [[4, -94], [4, -8], [56, -8]], sail);
  if (mut.has('boat-sail')) { // stripes too: readable without colour vision
    c.save(); c.beginPath(); c.moveTo(4, -94); c.lineTo(4, -8); c.lineTo(56, -8); c.closePath(); c.clip();
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (let y = -78; y < -8; y += 18) c.fillRect(0, y, 60, 7);
    c.restore();
  }
  poly(c, [[-4, -84], [-4, -8], [-42, -8]], '#fdf3e3');
  c.fillStyle = 'rgba(255,255,255,0.28)';
  poly(c, [[4, -94], [4, -8], [24, -8]], 'rgba(255,255,255,0.25)');
  poly(c, [[-58, 8], [62, 8], [44, 34], [-40, 34]], '#4a2c50');
  c.fillStyle = '#ffd166'; c.fillRect(-58, 8, 120, 5);
  lantern(c, 52, -16, 0.8, true);
  c.restore();
  // small boat right
  c.save(); c.translate(520, 486 + Math.sin(t * 1.1 + 2) * 2.5); c.scale(0.62, 0.62);
  c.strokeStyle = '#2c1e3e'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(0, 6); c.lineTo(0, -80); c.stroke();
  poly(c, [[4, -78], [4, -8], [44, -8]], '#f2b04e');
  poly(c, [[-48, 8], [52, 8], [36, 30], [-34, 30]], '#37234a');
  c.restore();
  // lighthouse (lamp on/off is a difference)
  c.save(); c.translate(488, 392);
  poly(c, [[-58, 0], [58, 0], [34, -34], [-34, -34]], '#33234a');
  for (let i = 0; i < 5; i++) {
    const y0 = -34 - i * 42, w0 = 30 - i * 2.4, w1 = 30 - (i + 1) * 2.4;
    poly(c, [[-w0, y0], [w0, y0], [w1, y0 - 42], [-w1, y0 - 42]], i % 2 ? '#f4ead8' : '#d94f5c');
  }
  c.fillStyle = '#2c1e3e'; c.fillRect(-22, -262, 44, 10);
  const lit = !mut.has('lighthouse-lamp');
  if (lit) {
    const beam = 0.16 + 0.05 * Math.sin(t * 0.9);
    c.save(); c.globalAlpha = beam;
    poly(c, [[0, -274], [-290, -300 + Math.sin(t * 0.9) * 22], [-290, -252 + Math.sin(t * 0.9) * 22]], '#ffe9a8');
    c.restore();
    glow(c, 0, -274, 62, '#ffd166', 0.85);
  }
  rr(c, -14, -290, 28, 30, 4); c.fillStyle = lit ? '#ffe9a8' : '#4c4358'; c.fill();
  c.strokeStyle = '#2c1e3e'; c.lineWidth = 3; c.stroke();
  poly(c, [[-18, -290], [18, -290], [0, -314]], '#2c1e3e');
  c.restore();
  vignette(c);
}

/* ---------------- 2 · Alpine Observatory ---------------- */
function alpine(c, mut, t, seed) {
  c.fillStyle = grad(c, 0, 0, 0, H, [[0, '#0a1230'], [0.5, '#16305e'], [0.78, '#2a5a7d'], [1, '#dceef5']]);
  c.fillRect(0, 0, W, H);
  stars(c, seed, 130, 330, 0.95);
  // aurora ribbons (second band is a difference)
  const band = (yBase, col, phase, amp) => {
    c.save(); c.globalAlpha = 0.5;
    c.beginPath(); c.moveTo(-20, yBase);
    for (let x = -20; x <= W + 20; x += 24) c.lineTo(x, yBase + Math.sin(x / 90 + phase + t * 0.35) * amp);
    for (let x = W + 20; x >= -20; x -= 24) c.lineTo(x, yBase + 54 + Math.sin(x / 90 + phase + t * 0.35) * amp);
    c.closePath(); c.fillStyle = grad(c, 0, yBase - 10, 0, yBase + 70, [[0, col], [1, 'rgba(0,0,0,0)']]); c.fill();
    c.restore();
  };
  band(96, 'rgba(84,255,190,0.75)', 0, 16);
  if (mut.has('aurora-band')) band(40, 'rgba(150,120,255,0.8)', 2.4, 12);
  band(150, 'rgba(84,220,255,0.4)', 4, 12);
  // moon (crescent -> full is a difference)
  glow(c, 92, 88, 66, '#cfe6ff', 0.55);
  circle(c, 92, 88, 30, '#f4f8ff');
  if (!mut.has('moon')) circle(c, 108, 78, 26, '#101c42');
  else { circle(c, 82, 80, 6, '#d7e4f2'); circle(c, 102, 98, 4.5, '#d7e4f2'); circle(c, 96, 74, 3.4, '#d7e4f2'); }
  // constellation (extra stars are a difference)
  const cons = [[486, 70], [508, 96], [528, 78], [548, 108], [566, 88]];
  c.strokeStyle = 'rgba(190,225,255,0.65)'; c.lineWidth = 1.4;
  c.beginPath(); cons.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
  for (const [x, y] of cons) { glow(c, x, y, 12, '#bfe1ff', 0.7); circle(c, x, y, 2.8, '#ffffff'); }
  if (mut.has('constellation')) {
    const extra = [[498, 128], [536, 128], [522, 92]];
    c.beginPath(); c.moveTo(508, 96); c.lineTo(498, 128); c.lineTo(536, 128); c.lineTo(548, 108); c.stroke();
    for (const [x, y] of extra) { glow(c, x, y, 13, '#ffd166', 0.8); circle(c, x, y, 3.2, '#ffe9a8'); }
    // narrative gag: the new stars finish a coffee cup, steam curls included
    c.strokeStyle = 'rgba(255,233,168,0.85)'; c.lineWidth = 1.8;
    c.beginPath(); c.arc(544, 114, 9, -1.2, 1.2); c.stroke();           // cup handle
    c.beginPath(); c.moveTo(494, 140); c.lineTo(540, 140); c.stroke(); // saucer
    for (const sx of [508, 524]) {                                       // steam
      c.beginPath(); c.moveTo(sx, 84);
      c.quadraticCurveTo(sx - 5, 74, sx, 64); c.quadraticCurveTo(sx + 5, 56, sx, 48); c.stroke();
    }
  }
  // mountain layers
  poly(c, [[0, 400], [110, 250], [210, 340], [320, 220], [440, 340], [530, 262], [604, 330], [604, 540], [0, 540]], '#274a73');
  poly(c, [[86, 282], [110, 250], [136, 284], [118, 276], [104, 290]], '#eaf4fb');
  poly(c, [[292, 254], [320, 220], [350, 256], [330, 246], [312, 262]], '#eaf4fb');
  poly(c, [[506, 290], [530, 262], [554, 292], [536, 282], [522, 296]], '#eaf4fb');
  // snow field
  c.fillStyle = grad(c, 0, 400, 0, H, [[0, '#e8f2f9'], [1, '#b9d4e8']]);
  c.beginPath(); c.moveTo(0, 428);
  c.quadraticCurveTo(180, 396, 340, 424); c.quadraticCurveTo(500, 450, 604, 428);
  c.lineTo(604, 540); c.lineTo(0, 540); c.closePath(); c.fill();
  // observatory dome + telescope (angle is a difference)
  c.save(); c.translate(332, 424);
  c.fillStyle = '#8fa8bf'; c.fillRect(-86, -96, 172, 96);
  c.fillStyle = '#748ca6'; c.fillRect(-86, -96, 172, 12);
  c.fillStyle = '#ffd166'; c.fillRect(-58, -62, 20, 26); c.fillRect(38, -62, 20, 26);
  c.fillStyle = '#5a4632'; c.fillRect(-14, -52, 28, 52);
  c.beginPath(); c.arc(0, -96, 88, Math.PI, 0); c.fillStyle = '#c9d9e8'; c.fill();
  c.beginPath(); c.arc(0, -96, 88, Math.PI, 0); c.strokeStyle = '#8fa8bf'; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#a9bfd4'; c.fillRect(-88, -100, 176, 8);
  // slit + telescope
  const ang = mut.has('telescope') ? -0.42 : -1.02;
  c.save(); c.translate(0, -150); c.rotate(ang);
  rr(c, -8, -14, 118, 28, 12); c.fillStyle = '#e8b34b'; c.fill();
  rr(c, 96, -17, 20, 34, 6); c.fillStyle = '#2c3e57'; c.fill();
  circle(c, 112, 0, 10, '#9fd8ff');
  rr(c, -26, -9, 20, 18, 5); c.fillStyle = '#2c3e57'; c.fill();
  c.restore();
  poly(c, [[-16, -96], [30, -96], [8, -196], [-8, -196]], 'rgba(30,48,76,0.85)');
  c.restore();
  // pines (one added pine is a difference)
  pine(c, 52, 470, 1.25, '#123a30', true); pine(c, 560, 462, 1.15, '#123a30', true);
  pine(c, 160, 500, 0.9, '#17453a', true); pine(c, 448, 506, 0.85, '#17453a', true);
  if (mut.has('pine')) pine(c, 118, 442, 1.35, '#0f352b', true);
  // cabin (window light is a difference)
  c.save(); c.translate(474, 452);
  c.fillStyle = '#6b4a30'; c.fillRect(-52, -58, 104, 58);
  c.strokeStyle = 'rgba(40,24,12,0.5)'; c.lineWidth = 2;
  for (let y = -46; y < 0; y += 12) { c.beginPath(); c.moveTo(-52, y); c.lineTo(52, y); c.stroke(); }
  poly(c, [[-62, -58], [62, -58], [0, -102]], '#4a3220');
  poly(c, [[-62, -58], [62, -58], [0, -102]], 'rgba(240,248,255,0)');
  c.strokeStyle = '#eef6fc'; c.lineWidth = 7; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-58, -60); c.lineTo(0, -100); c.lineTo(58, -60); c.stroke();
  const litWin = !mut.has('cabin-window');
  if (litWin) glow(c, 0, -54, 40, '#ffd166', 0.65);
  rr(c, -16, -76, 32, 40, 3); c.fillStyle = litWin ? '#ffd98a' : '#22344d'; c.fill();
  c.strokeStyle = '#3a2817'; c.lineWidth = 3; c.stroke();
  c.beginPath(); c.moveTo(0, -76); c.lineTo(0, -36); c.moveTo(-16, -56); c.lineTo(16, -56); c.stroke();
  c.fillStyle = '#54402c'; c.fillRect(30, -96, 14, 30);
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.24 + i / 4) % 1;
    c.globalAlpha = 0.5 * (1 - u);
    circle(c, 37 + Math.sin(u * 7 + i) * 7 + u * 16, -100 - u * 46, 5 + u * 9, '#e8f2f9');
  }
  c.globalAlpha = 1;
  c.restore();
  // snowman (scarf colour is a difference)
  c.save(); c.translate(216, 500);
  circle(c, 0, -18, 26, '#f6fbff'); circle(c, 0, -58, 18, '#f6fbff');
  circle(c, -6, -62, 2.4, '#22344d'); circle(c, 6, -62, 2.4, '#22344d');
  poly(c, [[0, -56], [17, -52], [0, -49]], '#f08a3c');
  const scarf = mut.has('snowman-scarf') ? '#7a4fd0' : '#d94f5c';
  rr(c, -17, -46, 34, 10, 5); c.fillStyle = scarf; c.fill();
  rr(c, 8, -38, 10, 26, 4); c.fillStyle = scarf; c.fill();
  if (mut.has('snowman-scarf')) { // striped scarf: pattern cue, not colour alone
    c.fillStyle = 'rgba(255,255,255,0.9)';
    for (let x = -14; x < 16; x += 9) c.fillRect(x, -46, 4, 10);
    for (let y = -34; y < -14; y += 9) c.fillRect(8, y, 10, 4);
  }
  c.strokeStyle = '#5a4632'; c.lineWidth = 3.4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-22, -26); c.lineTo(-44, -44); c.moveTo(22, -26); c.lineTo(42, -18); c.stroke();
  circle(c, 0, -24, 3, '#22344d'); circle(c, 0, -12, 3, '#22344d');
  c.restore();
  // falling snow
  const rng = makeRng(seed + 55);
  for (let i = 0; i < 70; i++) {
    const x = (rng() * W + t * (8 + rng() * 14)) % W;
    const y = (rng() * H + t * (22 + rng() * 30)) % H;
    c.globalAlpha = 0.35 + rng() * 0.5;
    circle(c, x, y, 1.2 + rng() * 2.1, '#ffffff');
  }
  c.globalAlpha = 1;
  vignette(c);
}

/* ---------------- 3 · Desert Caravan ---------------- */
function desert(c, mut, t, seed) {
  c.fillStyle = grad(c, 0, 0, 0, H, [[0, '#7ec8e8'], [0.45, '#cfe8dd'], [0.68, '#f7d9a0'], [1, '#f2b96e']]);
  c.fillRect(0, 0, W, H);
  // sun (size is a difference)
  const sunR = mut.has('sun') ? 58 : 38;
  glow(c, 502, 96, sunR * 2.6, '#ffd166', 0.8);
  circle(c, 502, 96, sunR, '#ffe9a8');
  circle(c, 502, 96, sunR * 0.82, '#fff3c4');
  // hawk (becoming a kite is a difference — a narrative gag)
  if (mut.has('hawk')) {
    c.save(); c.translate(224, 118); c.rotate(Math.sin(t * 1.6) * 0.14);
    poly(c, [[0, -30], [24, 0], [0, 38], [-24, 0]], '#e8506b');
    poly(c, [[0, -30], [24, 0], [0, 0]], '#ffd166');
    poly(c, [[0, 38], [-24, 0], [0, 0]], '#1fa8a0');
    c.strokeStyle = 'rgba(90,50,20,0.55)'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(0, -30); c.lineTo(0, 38); c.moveTo(-24, 0); c.lineTo(24, 0); c.stroke();
    c.strokeStyle = 'rgba(255,252,244,0.85)'; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(0, 38); c.quadraticCurveTo(14, 74, -6, 108); c.quadraticCurveTo(-22, 134, -34, 168); c.stroke();
    for (const [bx, by] of [[8, 62], [-4, 92], [-16, 122]]) {
      poly(c, [[bx - 8, by - 5], [bx + 8, by - 5], [bx, by + 4]], '#f2b04e');
    }
    c.restore();
  } else {
    c.save(); c.translate(224, 118); c.rotate(Math.sin(t * 0.8) * 0.12);
    c.fillStyle = '#5a4030';
    c.beginPath(); c.moveTo(-38, -4); c.quadraticCurveTo(-18, -13, 0, -3);
    c.quadraticCurveTo(18, -13, 38, -4); c.quadraticCurveTo(18, 3, 0, 5);
    c.quadraticCurveTo(-18, 3, -38, -4); c.closePath(); c.fill();
    c.beginPath(); c.ellipse(0, 2, 13, 5.5, 0, 0, TAU); c.fill();
    poly(c, [[-12, 3], [-24, 9], [-10, 8]], '#7a5638');
    c.restore();
  }
  gull(c, 120, 70, 0.6, t * 2.4); gull(c, 356, 60, 0.55, t * 2.4 + 3);
  // drifting clouds + far mesas
  for (const [cx, cy, s] of [[150, 150, 1], [380, 96, 0.75], [70, 226, 0.6]]) {
    const x = ((cx + t * 5) % (W + 180)) - 90;
    c.fillStyle = 'rgba(255,252,244,0.92)';
    c.beginPath(); c.ellipse(x, cy, 44 * s, 15 * s, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(x - 26 * s, cy + 5 * s, 30 * s, 12 * s, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(x + 28 * s, cy + 5 * s, 32 * s, 12 * s, 0, 0, TAU); c.fill();
  }
  poly(c, [[-10, 330], [60, 268], [150, 268], [205, 330]], '#d99a68');
  poly(c, [[420, 336], [486, 282], [560, 282], [614, 336]], '#d99a68');
  c.fillStyle = 'rgba(255,240,214,0.5)'; c.fillRect(60, 268, 90, 7); c.fillRect(486, 282, 74, 7);
  // dunes
  const dune = (y, col, amp, ph) => {
    c.beginPath(); c.moveTo(0, H); c.lineTo(0, y);
    for (let x = 0; x <= W; x += 20) c.lineTo(x, y + Math.sin(x / 130 + ph) * amp);
    c.lineTo(W, H); c.closePath(); c.fillStyle = col; c.fill();
  };
  dune(300, '#eec27f', 20, 0.5);
  dune(372, '#e8ac5e', 24, 2.6);
  dune(452, '#dd9448', 18, 4.4);
  c.strokeStyle = 'rgba(255,240,210,0.55)'; c.lineWidth = 2.4;
  c.beginPath();
  for (let x = 0; x <= W; x += 20) { const y = 372 + Math.sin(x / 130 + 2.6) * 24; x ? c.lineTo(x, y) : c.moveTo(x, y); }
  c.stroke();
  for (const [x, y, wdt] of [[112, 470, 150], [302, 460, 150], [452, 450, 170], [542, 514, 84], [182, 514, 60]]) {
    c.beginPath(); c.ellipse(x, y, wdt / 2, 10, 0, 0, TAU);
    c.fillStyle = 'rgba(146,90,40,0.35)'; c.fill();
  }
  // footprints trailing the caravan
  c.fillStyle = 'rgba(146,90,40,0.5)';
  for (let i = 0; i < 9; i++) {
    c.beginPath(); c.ellipse(196 + i * 17, 478 + (i % 2) * 9, 6, 3.4, 0.3, 0, TAU); c.fill();
  }
  // oasis + palm (dates count is a difference)
  c.beginPath(); c.ellipse(112, 452, 92, 26, 0, 0, TAU); c.fillStyle = '#3fa8b8'; c.fill();
  c.beginPath(); c.ellipse(112, 447, 78, 19, 0, 0, TAU); c.fillStyle = '#6fd3dd'; c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    c.beginPath(); c.ellipse(80 + i * 24, 448 + (i % 2) * 7, 12 + Math.sin(t * 2 + i) * 3, 3.4, 0, 0, TAU); c.stroke();
  }
  c.save(); c.translate(112, 446);
  c.strokeStyle = '#8a6238'; c.lineWidth = 11; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(6, -74, 2, -138); c.stroke();
  c.strokeStyle = '#a87944'; c.lineWidth = 3;
  for (let y = -16; y > -132; y -= 15) { c.beginPath(); c.moveTo(-5, y); c.lineTo(8, y - 4); c.stroke(); }
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI * 0.92 + i * 0.27 + Math.sin(t * 1.2 + i) * 0.03;
    c.strokeStyle = i % 2 ? '#2e8a5a' : '#3aa86b'; c.lineWidth = 6;
    c.beginPath(); c.moveTo(2, -140);
    c.quadraticCurveTo(2 + Math.cos(a) * 52, -140 + Math.sin(a) * 40 - 12, 2 + Math.cos(a) * 88, -140 + Math.sin(a) * 52 + 26);
    c.stroke();
  }
  if (!mut.has('palm-dates')) {
    for (const [dx, dy] of [[-14, -128], [-4, -120], [10, -126], [2, -112], [-18, -114]]) circle(c, dx, dy, 6.5, '#e8763a');
  } else circle(c, -8, -124, 6, '#e8763a');
  c.restore();
  pine(c, 36, 446, 0.55, '#2e7a52'); // oasis shrub
  // tent (stripes are a difference)
  c.save(); c.translate(452, 442);
  poly(c, [[-92, 0], [92, 0], [0, -118]], '#c95f43');
  if (mut.has('tent-stripes')) {
    c.save();
    c.beginPath(); c.moveTo(-92, 0); c.lineTo(92, 0); c.lineTo(0, -118); c.closePath(); c.clip();
    c.fillStyle = '#f4ead8';
    for (const x of [-58, -20, 18, 56]) c.fillRect(x, -120, 15, 122);
    c.restore();
  }
  poly(c, [[-92, 0], [0, -118], [0, 0]], 'rgba(255,255,255,0.14)');
  poly(c, [[-26, 0], [26, 0], [0, -66]], '#5a2e22');
  poly(c, [[-26, 0], [0, -66], [0, 0]], '#7a4030');
  c.strokeStyle = '#8a6238'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(0, -118); c.lineTo(0, -142); c.stroke();
  poly(c, [[0, -142], [30, -134 + Math.sin(t * 4) * 2], [0, -126]], '#1fa8a0');
  c.strokeStyle = 'rgba(90,60,35,0.8)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(-70, -30); c.lineTo(-112, 6); c.moveTo(70, -30); c.lineTo(112, 6); c.stroke();
  c.restore();
  // camel (blanket colour is a difference)
  c.save(); c.translate(302, 452);
  c.fillStyle = '#c98d54';
  for (const [x, ph] of [[-46, 0], [-30, 2], [38, 1], [54, 3]]) {
    const lift = Math.max(0, Math.sin(t * 2.2 + ph)) * 5;
    rr(c, x - 6, -64, 12, 62 - lift, 6); c.fill();
    c.fillStyle = '#a8703c'; rr(c, x - 7, -8 - lift, 15, 8, 4); c.fill(); c.fillStyle = '#c98d54';
  }
  c.beginPath(); c.ellipse(2, -84, 66, 30, 0, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(-16, -112, 24, 19, 0, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(26, -110, 21, 17, 0, 0, TAU); c.fill();
  c.strokeStyle = '#c98d54'; c.lineWidth = 17; c.lineCap = 'round';
  c.beginPath(); c.moveTo(56, -96); c.quadraticCurveTo(84, -128, 88, -158); c.stroke();
  c.beginPath(); c.ellipse(96, -162, 19, 11, -0.25, 0, TAU); c.fillStyle = '#c98d54'; c.fill();
  circle(c, 92, -166, 2.8, '#33241a');
  poly(c, [[82, -172], [88, -184], [94, -170]], '#a8703c');
  c.strokeStyle = '#a8703c'; c.lineWidth = 5;
  c.beginPath(); c.moveTo(-66, -92); c.quadraticCurveTo(-80, -58, -74, -34); c.stroke();
  circle(c, -74, -30, 6, '#7a4f28');
  const blanket = mut.has('camel-blanket') ? '#7a4fd0' : '#1fa8a0';
  rr(c, -34, -128, 72, 44, 8); c.fillStyle = blanket; c.fill();
  c.fillStyle = '#ffd166';
  for (let x = -26; x < 34; x += 15) {
    if (mut.has('camel-blanket')) poly(c, [[x, -113], [x + 6, -106], [x, -99], [x - 6, -106]], '#ffd166');
    else { c.beginPath(); c.arc(x, -106, 4.6, 0, TAU); c.fill(); }
  }
  c.strokeStyle = '#ffd166'; c.lineWidth = 3; rr(c, -34, -128, 72, 44, 8); c.stroke();
  // rider silhouette with turban
  circle(c, 4, -158, 12, '#8a5a34');
  c.beginPath(); c.arc(4, -164, 13, Math.PI, 0); c.fillStyle = '#f4ead8'; c.fill();
  rr(c, -10, -166, 28, 7, 3.5); c.fillStyle = '#f4ead8'; c.fill();
  poly(c, [[-8, -146], [16, -146], [22, -112], [-14, -112]], '#37506e');
  c.strokeStyle = '#37506e'; c.lineWidth = 8; c.lineCap = 'round';
  c.beginPath(); c.moveTo(12, -140); c.quadraticCurveTo(30, -128, 44, -132); c.stroke();
  c.strokeStyle = '#8a5a34'; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(44, -132); c.quadraticCurveTo(66, -140, 84, -152); c.stroke();
  c.restore();
  // clay pot (added is a difference) + fixed pots
  const pot = (x, y, s, col) => {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.beginPath(); c.moveTo(-9, -26); c.quadraticCurveTo(-20, -8, -14, 8);
    c.quadraticCurveTo(-8, 20, 0, 20); c.quadraticCurveTo(8, 20, 14, 8);
    c.quadraticCurveTo(20, -8, 9, -26); c.closePath(); c.fillStyle = col; c.fill();
    c.fillStyle = '#5a3423'; c.fillRect(-10, -31, 20, 6);
    c.strokeStyle = '#ffd166'; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(-15, -4); c.quadraticCurveTo(0, 4, 15, -4); c.stroke();
    c.restore();
  };
  pot(128, 506, 0.9, '#b85c38'); pot(238, 512, 0.75, '#9c4a2e');
  if (mut.has('clay-pot')) pot(182, 488, 1.15, '#d97a3a');
  // cactus (flower colour is a difference)
  c.save(); c.translate(542, 508);
  c.fillStyle = '#2e8a5a';
  rr(c, -13, -96, 26, 96, 13); c.fill();
  rr(c, -42, -72, 15, 42, 7.5); c.fill(); rr(c, -42, -38, 30, 14, 7); c.fill();
  rr(c, 27, -84, 15, 48, 7.5); c.fill(); rr(c, 12, -48, 30, 14, 7); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2;
  for (const x of [-6, 0, 6]) { c.beginPath(); c.moveTo(x, -90); c.lineTo(x, -8); c.stroke(); }
  const flower = mut.has('cactus-flower') ? '#ffb84d' : '#ff6b9d';
  const petals = mut.has('cactus-flower') ? 8 : 6; // petal count cue, not colour alone
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * TAU;
    c.beginPath(); c.ellipse(Math.cos(a) * 9, -102 + Math.sin(a) * 7, 8, 5, a, 0, TAU);
    c.fillStyle = flower; c.fill();
  }
  circle(c, 0, -102, 5.5, '#fff3c4');
  c.restore();
  // dune shadow face + pebbles + dust
  c.beginPath(); c.moveTo(0, 470);
  for (let x = 0; x <= W; x += 20) c.lineTo(x, 452 + Math.sin(x / 130 + 4.4) * 18 + 26);
  c.lineTo(W, 540); c.lineTo(0, 540); c.closePath();
  c.fillStyle = 'rgba(180,110,52,0.28)'; c.fill();
  const prng = makeRng(seed + 33);
  for (let i = 0; i < 60; i++) {
    const x = prng() * W, y = 430 + prng() * 104;
    c.globalAlpha = 0.25 + prng() * 0.4;
    c.beginPath(); c.ellipse(x, y, 2 + prng() * 4.4, 1.4 + prng() * 2.2, prng(), 0, TAU);
    c.fillStyle = i % 2 ? '#a8703c' : '#f7d9a0'; c.fill();
  }
  c.globalAlpha = 1;
  // heat shimmer particles
  const rng = makeRng(seed + 9);
  for (let i = 0; i < 26; i++) {
    const x = (rng() * W + t * 26) % W, y = 380 + rng() * 140;
    c.globalAlpha = 0.14; c.fillStyle = '#fff3d9';
    rr(c, x, y, 22 + rng() * 30, 2.4, 1.2); c.fill();
  }
  c.globalAlpha = 1;
  vignette(c);
}

/* ---------------- 4 · Kyoto Alley ---------------- */
function kyoto(c, mut, t, seed) {
  c.fillStyle = grad(c, 0, 0, 0, H, [[0, '#f7d9b8'], [0.45, '#f2b98a'], [0.75, '#d98a6b'], [1, '#8a5a52']]);
  c.fillRect(0, 0, W, H);
  glow(c, 120, 84, 110, '#ffe0b0', 0.8);
  circle(c, 120, 84, 34, '#fff0d0');
  // distant pagoda + hills
  poly(c, [[0, 300], [140, 210], [300, 272], [460, 205], [604, 280], [604, 540], [0, 540]], '#b87a68');
  c.save(); c.translate(430, 262); c.fillStyle = '#6e4350';
  for (let i = 0; i < 4; i++) {
    const wdt = 74 - i * 13, y = -i * 34;
    poly(c, [[-wdt / 2 - 10, y], [wdt / 2 + 10, y], [wdt / 2 - 4, y - 13], [-wdt / 2 + 4, y - 13]], '#54303e');
    c.fillRect(-wdt / 2 + 8, y - 30, wdt - 16, 18);
  }
  c.fillRect(-2, -162, 4, 30); circle(c, 0, -166, 5, '#ffd166');
  c.restore();
  // alley buildings
  const house = (x, y, wdt, hgt, wall, roof) => {
    c.fillStyle = wall; c.fillRect(x, y, wdt, hgt);
    poly(c, [[x - 12, y], [x + wdt + 12, y], [x + wdt - 14, y - 38], [x + 14, y - 38]], roof);
    c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 2;
    for (let i = 1; i < 6; i++) {
      const u = i / 6;
      c.beginPath(); c.moveTo(x - 12 + u * (wdt + 24), y); c.lineTo(x + 14 + u * (wdt - 28), y - 38); c.stroke();
    }
  };
  house(18, 300, 190, 240, '#e8d5b8', '#4a4a63');
  house(392, 286, 194, 254, '#dfc4a4', '#54455e');
  house(208, 336, 188, 204, '#efe0c4', '#3e3e57');
  // slipped roof tile (missing is a difference)
  if (!mut.has('roof-tile')) {
    c.save(); c.translate(262, 312); c.rotate(-0.16);
    rr(c, -21, -13, 42, 26, 5); c.fillStyle = '#6a6a8a'; c.fill();
    c.strokeStyle = '#33334d'; c.lineWidth = 2.4; c.stroke();
    c.beginPath(); c.moveTo(-7, -13); c.lineTo(-7, 13); c.moveTo(7, -13); c.lineTo(7, 13); c.stroke();
    c.restore();
  } else {
    c.save(); c.translate(262, 312);
    rr(c, -21, -13, 42, 26, 5); c.fillStyle = '#8a6a52'; c.fill();
    c.strokeStyle = '#5a4030'; c.lineWidth = 2.4; c.stroke();
    c.restore();
  }
  // maple tree (leaf colour is a difference)
  c.save(); c.translate(92, 330);
  c.strokeStyle = '#4a3226'; c.lineWidth = 13; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-6, -90, 4, -168); c.stroke();
  c.lineWidth = 7;
  c.beginPath(); c.moveTo(0, -104); c.quadraticCurveTo(-44, -140, -64, -176); c.stroke();
  c.beginPath(); c.moveTo(2, -128); c.quadraticCurveTo(42, -152, 62, -188); c.stroke();
  const leafCols = mut.has('maple') ? ['#f2b04e', '#e8a33a', '#ffd166'] : ['#d94f3a', '#c23a2e', '#e8763a'];
  const rng = makeRng(seed + 21);
  for (let i = 0; i < 46; i++) {
    const a = rng() * TAU, rad = Math.sqrt(rng()) * 78;
    const x = Math.cos(a) * rad, y = -192 + Math.sin(a) * rad * 0.72 + Math.sin(t * 1.4 + i) * 1.6;
    circle(c, x, y, 13 + rng() * 15, leafCols[i % 3]);
  }
  if (mut.has('maple')) { // pale speckles: texture cue, not colour alone
    const srng = makeRng(seed + 23);
    for (let i = 0; i < 26; i++) {
      const a = srng() * TAU, rad = Math.sqrt(srng()) * 72;
      circle(c, Math.cos(a) * rad, -192 + Math.sin(a) * rad * 0.72, 2.6, 'rgba(255,246,220,0.9)');
    }
  }
  // falling leaves
  for (let i = 0; i < 12; i++) {
    const u = (t * 0.09 + i / 12) % 1;
    const x = -60 + ((i * 47) % 150) + Math.sin(u * 9 + i) * 14;
    const y = -170 + u * 300;
    c.save(); c.translate(x, y); c.rotate(u * 7 + i);
    poly(c, [[0, -6], [5, 0], [0, 7], [-5, 0]], leafCols[i % 3]);
    c.restore();
  }
  c.restore();
  // shop sign (number is a difference)
  c.save(); c.translate(502, 176);
  rr(c, -34, -46, 68, 92, 8); c.fillStyle = '#8a2f35'; c.fill();
  c.strokeStyle = '#ffd166'; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#fff3d9'; c.textAlign = 'center';
  c.font = '700 34px Georgia, serif';
  c.fillText(mut.has('shop-number') ? '9' : '7', 0, -4);
  c.font = '700 15px Georgia, serif';
  c.fillText('TEA', 0, 24);
  c.restore();
  // lanterns (one dark is a difference)
  stringLights(c, 60, 318, 300, 352, 26, 7, t, seed + 31);
  lantern(c, 250, 196, 1.05, true);
  lantern(c, 332, 146, 1.3, !mut.has('alley-lantern'));
  lantern(c, 420, 206, 1.0, true, '#ff8fa3');
  c.strokeStyle = 'rgba(60,40,30,0.75)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(208, 168); c.quadraticCurveTo(332, 104, 462, 176); c.stroke();
  // wall + cat (tail direction is a difference)
  c.fillStyle = '#c9b096'; c.fillRect(40, 352, 224, 16);
  c.fillStyle = '#b39a7d'; c.fillRect(40, 368, 224, 60);
  c.strokeStyle = 'rgba(110,84,58,0.6)'; c.lineWidth = 2;
  for (let x = 72; x < 264; x += 36) { c.beginPath(); c.moveTo(x, 368); c.lineTo(x, 428); c.stroke(); }
  c.save(); c.translate(152, 352);
  const tailDir = mut.has('cat-tail') ? 1 : -1;
  c.strokeStyle = '#33303e'; c.lineWidth = 8; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-20, -10);
  c.quadraticCurveTo(-20 + tailDir * 30, -16, -14 + tailDir * 38, -46 + Math.sin(t * 2.4) * 3);
  c.stroke();
  c.fillStyle = '#33303e';
  c.beginPath(); c.ellipse(-4, -20, 24, 21, 0, 0, TAU); c.fill();       // haunch
  c.beginPath(); c.ellipse(13, -30, 15, 24, -0.12, 0, TAU); c.fill();   // chest
  circle(c, 20, -58, 15, '#33303e');                                    // head
  poly(c, [[9, -68], [12, -84], [21, -71]], '#33303e');
  poly(c, [[24, -71], [33, -84], [34, -67]], '#33303e');
  poly(c, [[12, -70], [14, -79], [19, -71]], '#e8a8b8');
  poly(c, [[26, -71], [31, -79], [32, -69]], '#e8a8b8');
  circle(c, 25, -59, 2.6, '#ffd166'); circle(c, 15, -59, 2.6, '#ffd166');
  c.fillStyle = '#f4ead8';
  c.beginPath(); c.ellipse(16, -34, 8, 15, -0.1, 0, TAU); c.fill();     // bib
  rr(c, 6, -8, 9, 9, 4); c.fill(); rr(c, 19, -8, 9, 9, 4); c.fill();    // paws
  c.restore();
  // curtained window (pattern is a difference)
  c.save(); c.translate(182, 432);
  rr(c, -38, -34, 76, 68, 5); c.fillStyle = '#5a4030'; c.fill();
  rr(c, -31, -27, 62, 54, 4); c.fillStyle = '#ffe0ae'; c.fill();
  c.save(); rr(c, -31, -27, 62, 54, 4); c.clip();
  if (mut.has('curtain')) {
    c.fillStyle = '#3a7ca8';
    for (let y = -24; y < 28; y += 13) for (let x = -26; x < 30; x += 13) circle(c, x + ((y / 13) % 2) * 6, y, 3.6, '#3a7ca8');
    // narrative gag: a fox mask smiles out of the curtain pattern
    poly(c, [[-17, -16], [-13, -27], [-4, -18]], '#fdf6ec');
    poly(c, [[17, -16], [13, -27], [4, -18]], '#fdf6ec');
    c.beginPath(); c.ellipse(0, -2, 17, 20, 0, 0, TAU); c.fillStyle = '#fdf6ec'; c.fill();
    poly(c, [[-17, -8], [0, 18], [17, -8], [8, -16], [-8, -16]], '#f2e3c8');
    c.strokeStyle = '#c94f3a'; c.lineWidth = 2.6; c.lineCap = 'round';
    c.beginPath(); c.arc(-7, -6, 4.4, 0.25, Math.PI - 0.25); c.stroke();  // closed smiling eyes
    c.beginPath(); c.arc(7, -6, 4.4, 0.25, Math.PI - 0.25); c.stroke();
    circle(c, 0, 7, 2.6, '#c94f3a');                                       // nose
    c.beginPath(); c.arc(0, 9, 6, 0.35, Math.PI - 0.35); c.stroke();     // grin
    circle(c, -13, 3, 3, 'rgba(232,118,90,0.75)'); circle(c, 13, 3, 3, 'rgba(232,118,90,0.75)');
  } else {
    c.fillStyle = '#c94f6b';
    for (let x = -31; x < 31; x += 13) c.fillRect(x, -27, 6.5, 54);
  }
  c.restore();
  c.strokeStyle = '#5a4030'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(0, -27); c.lineTo(0, 27); c.stroke();
  c.restore();
  // vending machine (can colour is a difference)
  c.save(); c.translate(542, 452);
  glow(c, 0, -40, 74, '#9fd8ff', 0.4);
  rr(c, -36, -96, 72, 148, 8); c.fillStyle = '#c23a44'; c.fill();
  rr(c, -28, -88, 42, 96, 5); c.fillStyle = '#d9f2fb'; c.fill();
  const canCols = mut.has('vending-soda') ? ['#7a4fd0', '#7a4fd0', '#3aa86b', '#7a4fd0'] : ['#e8506b', '#e8506b', '#f2b04e', '#e8506b'];
  for (let row = 0; row < 3; row++) for (let colI = 0; colI < 3; colI++) {
    rr(c, -24 + colI * 14, -80 + row * 30, 10, 20, 3);
    c.fillStyle = canCols[(row * 3 + colI) % 4]; c.fill();
    c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillRect(-24 + colI * 14, -80 + row * 30, 10, 4);
    if (mut.has('vending-soda')) { // diagonal stripe: pattern cue, not colour alone
      c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(-24 + colI * 14, -64 + row * 30); c.lineTo(-14 + colI * 14, -76 + row * 30); c.stroke();
    }
  }
  c.fillStyle = '#33303e'; c.fillRect(20, -80, 10, 26);
  circle(c, 25, -44, 4.4, '#ffd166');
  rr(c, -26, 22, 52, 20, 4); c.fillStyle = '#33303e'; c.fill();
  c.restore();
  // power lines + poles silhouetted against the dusk
  c.strokeStyle = 'rgba(70,44,52,0.8)'; c.lineWidth = 2.2;
  for (const [x0, y0, x1, y1, sag] of [[-10, 120, 250, 84, 36], [250, 84, 614, 130, 44], [-10, 152, 250, 112, 30]]) {
    c.beginPath(); c.moveTo(x0, y0);
    c.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + sag, x1, y1); c.stroke();
  }
  c.fillStyle = '#5a3c42'; c.fillRect(246, 78, 7, 190);
  c.fillRect(222, 96, 55, 6); c.fillRect(228, 118, 43, 5);
  // shopfront detail: glowing windows, awnings, noren curtains, bushes
  for (const [x, y] of [[246, 392], [330, 392], [430, 380], [246, 448]]) {
    rr(c, x, y, 44, 40, 4); c.fillStyle = '#5a4030'; c.fill();
    rr(c, x + 4, y + 4, 36, 32, 3); c.fillStyle = '#ffe0ae'; c.fill();
    c.strokeStyle = '#5a4030'; c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(x + 22, y + 4); c.lineTo(x + 22, y + 36);
    c.moveTo(x + 4, y + 20); c.lineTo(x + 40, y + 20); c.stroke();
  }
  for (const [x, col] of [[228, '#3a7ca8'], [412, '#c94f6b']]) {
    poly(c, [[x, 360], [x + 140, 360], [x + 128, 384], [x + 12, 384]], col);
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 5; i++) c.fillRect(x + 14 + i * 26, 362, 12, 20);
  }
  for (const x of [70, 300, 486]) {
    for (let i = 0; i < 5; i++) {
      circle(c, x + (i % 3) * 20 - 18, 462 - Math.floor(i / 3) * 14, 17, i % 2 ? '#4a7a52' : '#3a6b45');
    }
  }
  // stone lantern
  c.save(); c.translate(398, 486);
  c.fillStyle = '#8a8a94';
  c.fillRect(-5, -34, 10, 34); c.fillRect(-15, -6, 30, 7);
  rr(c, -13, -56, 26, 22, 4); c.fill();
  glow(c, 0, -45, 26, '#ffd166', 0.55);
  rr(c, -7, -51, 14, 12, 3); c.fillStyle = '#ffd98a'; c.fill();
  poly(c, [[-19, -56], [19, -56], [0, -74]], '#74747f');
  circle(c, 0, -77, 4.4, '#8a8a94');
  c.restore();
  // street
  c.fillStyle = grad(c, 0, 470, 0, H, [[0, '#9c7a63'], [1, '#6e5245']]);
  c.fillRect(0, 470, W, H - 470);
  c.strokeStyle = 'rgba(70,48,36,0.55)'; c.lineWidth = 2;
  for (let x = -40; x < W + 40; x += 62) { c.beginPath(); c.moveTo(x, 470); c.lineTo(x - 26, 540); c.stroke(); }
  c.beginPath(); c.moveTo(0, 504); c.lineTo(W, 504); c.stroke();
  // bicycle (wheel size is a difference)
  c.save(); c.translate(322, 500);
  const wr = mut.has('bike-wheel') ? 27 : 17;
  c.strokeStyle = '#2c2c3a'; c.lineWidth = 3.4;
  c.beginPath(); c.arc(-38, 14, 17, 0, TAU); c.stroke();
  c.beginPath(); c.arc(40, 14 - (wr - 17), wr, 0, TAU); c.stroke();
  c.strokeStyle = '#c94f6b'; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-38, 14); c.lineTo(-8, -16); c.lineTo(26, -14); c.lineTo(40, 14 - (wr - 17));
  c.moveTo(-8, -16); c.lineTo(2, 14); c.lineTo(-38, 14);
  c.moveTo(26, -14); c.lineTo(2, 14);
  c.stroke();
  c.strokeStyle = '#2c2c3a'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(-16, -20); c.lineTo(-2, -20); c.stroke();
  c.beginPath(); c.moveTo(26, -14); c.lineTo(30, -28); c.moveTo(22, -28); c.lineTo(38, -28); c.stroke();
  circle(c, 2, 14, 5, '#2c2c3a');
  c.restore();
  // umbrella (added is a difference)
  if (mut.has('umbrella')) {
    c.save(); c.translate(466, 512);
    for (let i = 0; i < 6; i++) {
      const a0 = Math.PI + (i / 6) * Math.PI, a1 = Math.PI + ((i + 1) / 6) * Math.PI;
      c.beginPath(); c.moveTo(0, -8); c.arc(0, -8, 46, a0, a1); c.closePath();
      c.fillStyle = i % 2 ? '#f4ead8' : '#3a7ca8'; c.fill();
    }
    c.strokeStyle = '#2c4a63'; c.lineWidth = 2.4;
    c.beginPath(); c.arc(0, -8, 46, Math.PI, 0); c.stroke();
    c.strokeStyle = '#4a3226'; c.lineWidth = 3.6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, -58); c.lineTo(0, 24); c.stroke();
    c.beginPath(); c.arc(7, 24, 7, Math.PI, 0, true); c.stroke();
    c.restore();
  }
  vignette(c);
}

/* ---------------- 5 · Sunken Temple ---------------- */
function temple(c, mut, t, seed) {
  c.fillStyle = grad(c, 0, 0, 0, H, [[0, '#2a7a9e'], [0.4, '#175a80'], [0.75, '#0d3a5e'], [1, '#082a47']]);
  c.fillRect(0, 0, W, H);
  // god rays
  c.save(); c.globalAlpha = 0.16;
  for (let i = 0; i < 6; i++) {
    const x = 40 + i * 104 + Math.sin(t * 0.4 + i) * 12;
    poly(c, [[x, -10], [x + 34, -10], [x + 110, H], [x + 30, H]], '#cfeeff');
  }
  c.restore();
  glow(c, 302, 40, 240, '#9fd8ff', 0.35);
  // far ruins silhouette
  c.fillStyle = 'rgba(10,52,80,0.75)';
  for (const [x, hgt] of [[30, 210], [120, 150], [470, 180], [545, 240]]) c.fillRect(x, 470 - hgt, 34, hgt);
  c.fillRect(0, 452, W, 20);
  // sandy floor
  c.fillStyle = grad(c, 0, 470, 0, H, [[0, '#c9b183'], [1, '#8a744e']]);
  c.beginPath(); c.moveTo(0, 492);
  c.quadraticCurveTo(200, 468, 380, 488); c.quadraticCurveTo(510, 502, 604, 488);
  c.lineTo(604, 540); c.lineTo(0, 540); c.closePath(); c.fill();
  // temple platform + columns (crack is a difference)
  c.fillStyle = '#7d8a8f'; c.fillRect(120, 452, 364, 22);
  c.fillStyle = '#93a3a8'; c.fillRect(140, 432, 324, 20);
  const column = (x, broken) => {
    const top = broken ? 300 : 196;
    c.fillStyle = '#a8b8bc'; c.fillRect(x - 17, top, 34, 432 - top);
    c.strokeStyle = 'rgba(60,80,88,0.55)'; c.lineWidth = 2;
    for (const dx of [-9, 0, 9]) { c.beginPath(); c.moveTo(x + dx, top + 8); c.lineTo(x + dx, 428); c.stroke(); }
    c.fillStyle = '#8fa3a8'; c.fillRect(x - 22, 420, 44, 13);
    if (!broken) c.fillRect(x - 22, top - 4, 44, 15);
    else poly(c, [[x - 17, top], [x + 17, top], [x + 8, top - 16], [x - 6, top - 8]], '#a8b8bc');
    // algae
    c.fillStyle = 'rgba(46,138,90,0.5)';
    c.beginPath(); c.ellipse(x - 8, 400, 13, 26, 0.2, 0, TAU); c.fill();
  };
  column(172, false); column(432, true);
  if (mut.has('column-crack')) {
    c.strokeStyle = '#2c3e44'; c.lineWidth = 3.4; c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(178, 292); c.lineTo(164, 322); c.lineTo(180, 348); c.lineTo(166, 378); c.lineTo(176, 404);
    c.stroke();
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(172, 336); c.lineTo(154, 352); c.moveTo(173, 364); c.lineTo(190, 380); c.stroke();
  }
  c.fillStyle = '#93a3a8'; c.fillRect(140, 176, 324, 22);
  poly(c, [[128, 176], [476, 176], [302, 116]], '#7d8a8f');
  poly(c, [[150, 176], [454, 176], [302, 128]], '#8fa3a8');
  circle(c, 302, 156, 13, '#c9b183');
  // statue (eye glow is a difference)
  c.save(); c.translate(302, 432);
  c.fillStyle = '#6e7f85'; c.fillRect(-40, -26, 80, 26);
  poly(c, [[-20, -168], [20, -168], [38, -26], [-38, -26]], '#84969c');
  c.strokeStyle = 'rgba(70,92,100,0.7)'; c.lineWidth = 3;
  for (const dx of [-18, 0, 18]) { c.beginPath(); c.moveTo(dx * 0.5, -160); c.lineTo(dx, -34); c.stroke(); }
  c.fillStyle = '#c9b183'; c.fillRect(-24, -150, 48, 9);
  c.strokeStyle = '#84969c'; c.lineWidth = 17; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-28, -140); c.quadraticCurveTo(-58, -96, -44, -52); c.stroke();
  c.beginPath(); c.moveTo(28, -140); c.quadraticCurveTo(58, -96, 44, -52); c.stroke();
  circle(c, 0, -196, 27, '#93a3a8');
  poly(c, [[-27, -206], [27, -206], [14, -244], [-14, -244]], '#6e7f85');
  circle(c, 0, -250, 8, '#c9b183');
  const eyeLit = mut.has('statue-eye');
  if (eyeLit) glow(c, 0, -198, 34, '#ffd166', 0.9);
  circle(c, -10, -198, 4.6, eyeLit ? '#ffd166' : '#3d4c52');
  circle(c, 10, -198, 4.6, eyeLit ? '#ffd166' : '#3d4c52');
  c.strokeStyle = '#5d6e74'; c.lineWidth = 3;
  c.beginPath(); c.arc(0, -182, 10, 0.25, Math.PI - 0.25); c.stroke();
  c.fillStyle = 'rgba(46,138,90,0.55)';
  c.beginPath(); c.ellipse(-22, -120, 12, 30, 0.3, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(18, -70, 14, 24, -0.2, 0, TAU); c.fill();
  // trident
  c.strokeStyle = '#c9a84c'; c.lineWidth = 5;
  c.beginPath(); c.moveTo(52, -30); c.lineTo(52, -196); c.stroke();
  c.lineWidth = 4;
  for (const dx of [-13, 0, 13]) {
    c.beginPath(); c.moveTo(52 + dx, -196); c.lineTo(52 + dx, -228); c.stroke();
  }
  c.beginPath(); c.moveTo(39, -196); c.quadraticCurveTo(52, -182, 65, -196); c.stroke();
  c.restore();
  // manta (missing is a difference)
  if (!mut.has('manta')) {
    c.save(); c.translate(382 + Math.sin(t * 0.5) * 10, 88);
    const flap = Math.sin(t * 2.2) * 10;
    c.fillStyle = '#2c4a63';
    c.beginPath();
    c.moveTo(-68, flap); c.quadraticCurveTo(-34, -16, 0, -13);
    c.quadraticCurveTo(34, -16, 68, flap); c.quadraticCurveTo(36, 10, 0, 13);
    c.quadraticCurveTo(-36, 10, -68, flap); c.closePath(); c.fill();
    c.strokeStyle = '#2c4a63'; c.lineWidth = 3.4;
    c.beginPath(); c.moveTo(0, 12); c.quadraticCurveTo(-8, 38, -20, 54); c.stroke();
    circle(c, -16, -2, 3, '#cfeeff'); circle(c, 16, -2, 3, '#cfeeff');
    c.restore();
  }
  // fish school (count is a difference)
  const fishN = mut.has('fish-school') ? 5 : 11;
  const frng = makeRng(seed + 41);
  for (let i = 0; i < fishN; i++) {
    const fx = 78 + frng() * 150 + Math.sin(t * 1.6 + i * 1.7) * 7;
    const fy = 112 + frng() * 76 + Math.cos(t * 1.3 + i) * 4;
    const col = ['#ffb84d', '#ff8fa3', '#ffd166'][i % 3];
    c.save(); c.translate(fx, fy);
    c.beginPath(); c.ellipse(0, 0, 13, 6.4, 0, 0, TAU); c.fillStyle = col; c.fill();
    poly(c, [[-12, 0], [-21, -7], [-21, 7]], col);
    circle(c, 7, -1.6, 2, '#12303e');
    c.restore();
  }
  // turtle (direction is a difference)
  c.save();
  c.translate(472 + Math.sin(t * 0.6) * 8, 178 + Math.cos(t * 0.8) * 5);
  if (mut.has('turtle')) c.scale(-1, 1);
  c.fillStyle = '#3a8a6b';
  c.beginPath(); c.ellipse(-24, 14, 15, 7, 0.7, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(22, 15, 15, 7, -0.6, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(0, 0, 36, 23, 0, 0, TAU); c.fillStyle = '#2e7a5a'; c.fill();
  c.beginPath(); c.ellipse(0, -3, 28, 17, 0, 0, TAU); c.fillStyle = '#48a87d'; c.fill();
  c.strokeStyle = '#2e6b4f'; c.lineWidth = 2.4;
  c.beginPath(); c.ellipse(0, -3, 15, 10, 0, 0, TAU); c.stroke();
  for (const a of [0.5, 1.4, 2.4, 3.6, 4.6, 5.5]) {
    c.beginPath(); c.moveTo(Math.cos(a) * 15, -3 + Math.sin(a) * 10);
    c.lineTo(Math.cos(a) * 28, -3 + Math.sin(a) * 17); c.stroke();
  }
  circle(c, 42, -6, 10, '#3a8a6b');
  circle(c, 46, -9, 2.4, '#0d2a20');
  c.restore();
  // jellyfish (missing is a difference) + a fixed one
  const jelly = (x, y, s, col, ph) => {
    const yy = y + Math.sin(t * 1.1 + ph) * 7;
    glow(c, x, yy, 40 * s, col, 0.4);
    c.beginPath(); c.arc(x, yy, 19 * s, Math.PI, 0); c.closePath();
    c.fillStyle = col; c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1;
    c.strokeStyle = col; c.lineWidth = 2.6 * s; c.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      c.beginPath(); c.moveTo(x + i * 7 * s, yy);
      c.quadraticCurveTo(x + i * 7 * s + Math.sin(t * 2 + i + ph) * 6, yy + 22 * s, x + i * 8 * s, yy + 42 * s);
      c.stroke();
    }
    circle(c, x - 6 * s, yy - 8 * s, 2.4 * s, 'rgba(255,255,255,0.9)');
  };
  jelly(76, 262, 0.85, '#8be0d4', 2);
  if (!mut.has('jellyfish')) jelly(532, 322, 1.1, '#ff8fc7', 0);
  else { // narrative gag: the jellyfish left a brass diver helmet behind
    c.save(); c.translate(532, 322 + Math.sin(t * 1.3) * 4);
    glow(c, 0, 0, 52, '#ffd98a', 0.4);
    c.beginPath(); c.arc(0, 2, 27, Math.PI, 0); c.lineTo(27, 20); c.lineTo(-27, 20); c.closePath();
    c.fillStyle = '#c9973f'; c.fill();
    c.beginPath(); c.arc(0, 2, 27, Math.PI, 0); c.strokeStyle = '#8a5f10'; c.lineWidth = 3; c.stroke();
    circle(c, 0, 0, 15, '#274a5e');                                        // porthole glass
    c.beginPath(); c.arc(0, 0, 15, 0, TAU); c.strokeStyle = '#8a5f10'; c.lineWidth = 4; c.stroke();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; circle(c, Math.cos(a) * 15, Math.sin(a) * 15, 2.2, '#ffe9a8'); }
    c.strokeStyle = 'rgba(190,235,255,0.8)'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-8, -8); c.lineTo(3, 3); c.stroke();          // glass glint
    rr(c, -30, 18, 60, 9, 4); c.fillStyle = '#a87c2e'; c.fill();           // collar
    c.strokeStyle = '#8a5f10'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(18, -20); c.quadraticCurveTo(38, -44, 30, -72); c.stroke(); // air hose
    c.restore();
  }
  // treasure chest (gem colour is a difference)
  c.save(); c.translate(302, 512);
  glow(c, 0, -34, 70, '#ffd166', 0.45);
  rr(c, -52, -30, 104, 42, 6); c.fillStyle = '#6e4a2c'; c.fill();
  c.beginPath(); c.arc(0, -30, 52, Math.PI, 0); c.closePath(); c.fillStyle = '#7d5636'; c.fill();
  c.strokeStyle = '#4a3220'; c.lineWidth = 3;
  c.beginPath(); c.arc(0, -30, 52, Math.PI, 0); c.stroke();
  const gemCols = mut.has('chest-gems') ? ['#7a4fd0', '#3aa8e8', '#7a4fd0', '#ff8fc7'] : ['#ffd166', '#e8506b', '#3ad68a', '#ffd166'];
  const grng = makeRng(seed + 61);
  for (let i = 0; i < 16; i++) {
    const gx = -42 + grng() * 84, gy = -44 - grng() * 20 + Math.abs(gx) * 0.24;
    circle(c, gx, gy, 5.5 + grng() * 4, gemCols[i % 4]);
    if (mut.has('chest-gems')) { // sparkle cross: shape cue, not colour alone
      c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 1.8;
      c.beginPath(); c.moveTo(gx - 4, gy); c.lineTo(gx + 4, gy); c.moveTo(gx, gy - 4); c.lineTo(gx, gy + 4); c.stroke();
    }
  }
  c.fillStyle = '#c9a84c';
  c.fillRect(-52, -34, 104, 7); c.fillRect(-6, -78, 12, 90);
  rr(c, -11, -40, 22, 26, 5); c.fillStyle = '#e8b34b'; c.fill();
  circle(c, 0, -30, 5, '#4a3220');
  c.restore();
  // coral (colour is a difference)
  const coralCol = mut.has('coral') ? '#3aa8e8' : '#ff7a6b';
  c.save(); c.translate(92, 512);
  c.strokeStyle = coralCol; c.lineCap = 'round';
  const branch = (x, y, ang, len, wdt, depth) => {
    if (!depth) {
      circle(c, x, y, wdt * 0.75, coralCol);
      if (mut.has('coral')) circle(c, x, y, wdt * 0.34, '#ffffff'); // pale tips: not colour alone
      return;
    }
    const nx = x + Math.cos(ang) * len, ny = y + Math.sin(ang) * len;
    c.lineWidth = wdt; c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke();
    branch(nx, ny, ang - 0.42, len * 0.74, wdt * 0.72, depth - 1);
    branch(nx, ny, ang + 0.38, len * 0.74, wdt * 0.72, depth - 1);
  };
  branch(0, 0, -Math.PI / 2, 34, 11, 4);
  branch(-26, 4, -Math.PI / 2 - 0.3, 24, 8, 3);
  branch(28, 4, -Math.PI / 2 + 0.3, 26, 8, 3);
  c.restore();
  // seaweed + starfish
  for (const x of [36, 566, 596]) {
    c.strokeStyle = '#2e8a5a'; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, 530);
    c.quadraticCurveTo(x + Math.sin(t * 1.4 + x) * 12, 478, x + Math.sin(t * 1.4 + x + 1) * 16, 432);
    c.stroke();
  }
  c.save(); c.translate(140, 522); c.rotate(0.4);
  c.fillStyle = '#f29a4e';
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU - Math.PI / 2, rad = i % 2 ? 7 : 16;
    const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
    i ? c.lineTo(x, y) : c.moveTo(x, y);
  }
  c.closePath(); c.fill();
  c.restore();
  // pearl in shell (added is a difference)
  c.save(); c.translate(212, 520);
  c.beginPath(); c.arc(0, 6, 26, Math.PI * 1.05, Math.PI * 1.95); c.closePath();
  c.fillStyle = '#d9a8c9'; c.fill();
  c.beginPath(); c.ellipse(0, 8, 28, 12, 0, 0, TAU); c.fillStyle = '#e8c4dd'; c.fill();
  if (mut.has('pearl')) {
    glow(c, 0, -2, 30, '#ffffff', 0.8);
    circle(c, 0, -2, 11, '#fdfaff');
    circle(c, -4, -6, 3.6, '#ffffff');
  }
  c.restore();
  // patterned shell (pattern is a difference)
  c.save(); c.translate(542, 500);
  c.beginPath(); c.arc(0, 0, 27, Math.PI * 0.95, Math.PI * 2.05); c.closePath();
  c.fillStyle = '#f2d5a8'; c.fill();
  c.save(); c.clip();
  if (mut.has('shell')) {
    c.fillStyle = '#c95f8a';
    for (let y = -26; y < 6; y += 11) for (let x = -24; x < 28; x += 11) circle(c, x + ((y / 11) % 2) * 5, y, 3.4, '#c95f8a');
  } else {
    c.strokeStyle = '#c95f8a'; c.lineWidth = 5;
    for (let x = -22; x <= 22; x += 11) { c.beginPath(); c.moveTo(x, -28); c.lineTo(x * 0.4, 2); c.stroke(); }
  }
  c.restore();
  c.strokeStyle = '#b8895a'; c.lineWidth = 2.6;
  c.beginPath(); c.arc(0, 0, 27, Math.PI * 0.95, Math.PI * 2.05); c.stroke();
  c.restore();
  // bubbles (count is a difference)
  const bubN = mut.has('bubbles') ? 15 : 6;
  const brng = makeRng(seed + 71);
  for (let i = 0; i < bubN; i++) {
    const bx = 424 + (brng() - 0.5) * 66 + Math.sin(t * 2 + i * 2) * 4;
    const by = 452 - ((brng() * 180 + t * (16 + brng() * 18)) % 190);
    c.strokeStyle = 'rgba(210,240,255,0.85)'; c.lineWidth = 1.8;
    c.beginPath(); c.arc(bx, by, 3.4 + brng() * 5.4, 0, TAU); c.stroke();
    circle(c, bx - 2, by - 2, 1.4, 'rgba(255,255,255,0.9)');
  }
  // plankton motes
  const mrng = makeRng(seed + 81);
  for (let i = 0; i < 46; i++) {
    const x = (mrng() * W + t * 6) % W, y = mrng() * H;
    c.globalAlpha = 0.25 + mrng() * 0.4;
    circle(c, x, y, 1.3, '#cfeeff');
  }
  c.globalAlpha = 1;
  vignette(c);
}

/* ---------------- 6 · Midnight Carnival ----------------
   The finale: every kind of change at once, smallest clues, longest
   clock. The wheel barely sways so the top gondola stays where its hit
   circle says it is; everything animated is identical on both panels. */
function carnival(c, mut, t, seed) {
  c.fillStyle = grad(c, 0, 0, 0, H, [[0, '#120e33'], [0.45, '#33195c'], [0.72, '#6e2a63'], [0.8, '#a03a5e']]);
  c.fillRect(0, 0, W, 432);
  stars(c, seed, 90, 300, 0.85);
  // moon (crescent fills in — shape difference)
  glow(c, 56, 64, 52, '#ffe9b0', 0.5);
  circle(c, 56, 64, 25, '#fdf3d0');
  if (!mut.has('moon')) circle(c, 69, 56, 21, '#1a1440');
  else { c.fillStyle = 'rgba(214,192,150,0.7)'; circle(c, 47, 58, 5, 'rgba(214,192,150,0.7)'); circle(c, 62, 74, 4, 'rgba(214,192,150,0.7)'); circle(c, 58, 50, 3, 'rgba(214,192,150,0.7)'); }
  // fireworks (missing in panel B)
  if (!mut.has('fireworks')) {
    for (const [fx, fy, fr, col, ph] of [[540, 82, 46, '#ffd166', 0], [478, 128, 26, '#ff8fa3', 2.1]]) {
      const tw = 0.75 + 0.25 * Math.sin(t * 2.4 + ph);
      glow(c, fx, fy, fr * 1.15, col, 0.4 * tw);
      c.strokeStyle = col; c.lineWidth = 2.4; c.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + ph, r0 = fr * 0.34, r1 = fr * (0.82 + 0.18 * Math.sin(t * 3 + i));
        c.globalAlpha = tw;
        c.beginPath();
        c.moveTo(fx + Math.cos(a) * r0, fy + Math.sin(a) * r0);
        c.lineTo(fx + Math.cos(a) * r1, fy + Math.sin(a) * r1);
        c.stroke();
        circle(c, fx + Math.cos(a) * r1, fy + Math.sin(a) * r1, 2.6, '#ffffff');
      }
      c.globalAlpha = 1;
      circle(c, fx, fy, 4, '#ffffff');
    }
  }
  // balloon bunch (missing in panel B)
  if (!mut.has('balloon')) {
    const sway = Math.sin(t * 1.5) * 4;
    c.strokeStyle = 'rgba(240,230,255,0.75)'; c.lineWidth = 1.4;
    for (const [bx, by] of [[122, 96], [146, 84], [158, 110]]) {
      c.beginPath(); c.moveTo(140, 168);
      c.quadraticCurveTo((140 + bx + sway) / 2, 140, bx + sway, by + 24); c.stroke();
    }
    for (const [bx, by, col] of [[122, 96, '#e8506b'], [146, 84, '#ffd166'], [158, 110, '#3ad6d0']]) {
      glow(c, bx + sway, by, 30, col, 0.35);
      c.beginPath(); c.ellipse(bx + sway, by, 17, 21, 0, 0, TAU); c.fillStyle = col; c.fill();
      c.beginPath(); c.ellipse(bx + sway - 6, by - 8, 5.5, 8, -0.5, 0, TAU);
      c.fillStyle = 'rgba(255,255,255,0.55)'; c.fill();
      poly(c, [[bx + sway - 3.4, by + 21], [bx + sway + 3.4, by + 21], [bx + sway, by + 27]], col);
    }
  }
  // distant fairground silhouettes
  poly(c, [[0, 432], [0, 398], [70, 384], [150, 404], [260, 392], [380, 408], [500, 396], [604, 410], [604, 432]], '#2a1850');
  const srng = makeRng(seed + 5);
  for (let i = 0; i < 34; i++) {
    const x = srng() * W, y = 396 + srng() * 30;
    c.globalAlpha = 0.5 + srng() * 0.5;
    circle(c, x, y, 1.9, ['#ffd166', '#ff8fa3', '#8be0d4'][i % 3]);
  }
  c.globalAlpha = 1;
  // ground: plum midway with a pale path and confetti
  c.fillStyle = grad(c, 0, 432, 0, H, [[0, '#4a2358'], [1, '#241238']]);
  c.fillRect(0, 432, W, H - 432);
  poly(c, [[210, 432], [400, 432], [470, 540], [140, 540]], 'rgba(244,222,190,0.16)');
  const crng = makeRng(seed + 9);
  for (let i = 0; i < 60; i++) {
    c.globalAlpha = 0.35 + crng() * 0.5;
    c.fillStyle = ['#ffd166', '#ff8fa3', '#8be0d4', '#f4ead8'][i % 4];
    c.fillRect(crng() * W, 440 + crng() * 94, 4.6, 2.2);
  }
  c.globalAlpha = 1;
  // ferris wheel (top gondola colour + hub star light are differences)
  const wx = 430, wy = 192, wr = 128, swayA = Math.sin(t * 0.35) * 0.022;
  c.strokeStyle = '#1d1238'; c.lineWidth = 9; c.lineCap = 'round';
  c.beginPath(); c.moveTo(wx - 66, 448); c.lineTo(wx, wy); c.lineTo(wx + 66, 448); c.stroke();
  c.strokeStyle = '#3a2566'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(wx - 44, 382); c.lineTo(wx + 44, 382); c.stroke();
  c.save(); c.translate(wx, wy); c.rotate(swayA);
  for (const rr2 of [wr, wr - 15]) {
    c.beginPath(); c.arc(0, 0, rr2, 0, TAU);
    c.strokeStyle = '#8a6fd6'; c.lineWidth = 3.4; c.stroke();
  }
  const gondCols = ['#e8506b', '#ffd166', '#3ad6d0', '#ff8fa3', '#8be0d4', '#f2b04e', '#b18cff', '#7ee08a'];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU - Math.PI / 2;
    const gx = Math.cos(a) * wr, gy = Math.sin(a) * wr;
    c.strokeStyle = 'rgba(180,160,240,0.8)'; c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(gx, gy); c.stroke();
    // rim bulbs between gondolas
    const ba = a + TAU / 16;
    glow(c, Math.cos(ba) * wr, Math.sin(ba) * wr, 11, '#ffd166', 0.5);
    circle(c, Math.cos(ba) * wr, Math.sin(ba) * wr, 3.2, '#ffe9a8');
    const top = i === 0;
    const col = top && mut.has('gondola') ? '#1fa8a0' : gondCols[i];
    c.strokeStyle = '#1d1238'; c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx, gy + 9); c.stroke();
    if (top) glow(c, gx, gy + 22, 34, col, 0.45);
    rr(c, gx - 17, gy + 9, 34, 25, 7); c.fillStyle = col; c.fill();
    c.strokeStyle = 'rgba(20,12,40,0.65)'; c.lineWidth = 2; c.stroke();
    if (top && mut.has('gondola')) { // stripes too: readable without colour vision
      c.save(); rr(c, gx - 17, gy + 9, 34, 25, 7); c.clip();
      c.fillStyle = 'rgba(255,255,255,0.88)';
      for (let sx = gx - 14; sx < gx + 17; sx += 11) c.fillRect(sx, gy + 9, 5.4, 25);
      c.restore();
    }
    rr(c, gx - 11, gy + 14, 22, 10, 3); c.fillStyle = 'rgba(255,244,214,0.92)'; c.fill();
    poly(c, [[gx - 19, gy + 10], [gx + 19, gy + 10], [gx, gy - 2]], '#2c1c52');
  }
  // hub star (light difference)
  const starLit = !mut.has('wheel-star');
  if (starLit) glow(c, 0, 0, 58, '#ffd166', 0.8);
  c.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU - Math.PI / 2, rad = k % 2 ? 11 : 25;
    k ? c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  c.closePath();
  c.fillStyle = starLit ? '#ffd166' : '#4c4358'; c.fill();
  c.strokeStyle = '#2c1c52'; c.lineWidth = 2.4; c.stroke();
  circle(c, 0, 0, 6, starLit ? '#fff3d0' : '#332a44');
  c.restore();
  // big-top tent (roof stripes + flag direction are differences)
  const tx = 150;
  c.fillStyle = '#5e2a4e'; c.fillRect(tx - 108, 338, 216, 104);
  for (let i = 0; i < 9; i++) {
    c.fillStyle = i % 2 ? '#f4ead8' : '#c94f6b';
    c.fillRect(tx - 108 + i * 24, 338, 24, 104);
  }
  c.fillStyle = 'rgba(30,16,50,0.35)'; c.fillRect(tx - 108, 414, 216, 28);
  // entrance arch with warm light
  glow(c, tx, 404, 56, '#ffb84d', 0.55);
  c.beginPath(); c.moveTo(tx - 34, 442); c.lineTo(tx - 34, 386);
  c.quadraticCurveTo(tx, 352, tx + 34, 386); c.lineTo(tx + 34, 442); c.closePath();
  c.fillStyle = '#2a1430'; c.fill();
  c.beginPath(); c.moveTo(tx - 24, 442); c.lineTo(tx - 24, 392);
  c.quadraticCurveTo(tx, 364, tx + 24, 392); c.lineTo(tx + 24, 442); c.closePath();
  c.fillStyle = '#ffcf8a'; c.fill();
  // roof: striped cone (pattern difference swaps palette + adds dots)
  const roofAlt = mut.has('tent-stripes');
  c.save();
  c.beginPath(); c.moveTo(tx - 126, 342); c.lineTo(tx + 126, 342); c.lineTo(tx, 232); c.closePath(); c.clip();
  for (let i = 0; i < 10; i++) {
    c.fillStyle = i % 2 ? '#f4ead8' : (roofAlt ? '#1fa8a0' : '#d94f5c');
    poly(c, [[tx - 126 + i * 25.2, 342], [tx - 126 + (i + 1) * 25.2, 342], [tx, 232]], c.fillStyle);
  }
  if (roofAlt) {
    c.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 16; i++) circle(c, tx - 96 + (i % 8) * 27, 300 + Math.floor(i / 8) * 26, 4.6, 'rgba(255,255,255,0.9)');
  }
  c.restore();
  c.strokeStyle = 'rgba(24,12,44,0.6)'; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(tx - 126, 342); c.lineTo(tx, 232); c.lineTo(tx + 126, 342); c.stroke();
  // scalloped eave + eave bulbs
  for (let i = 0; i < 9; i++) {
    const ex = tx - 112 + i * 28;
    c.beginPath(); c.arc(ex + 14, 342, 14, 0, Math.PI); c.fillStyle = i % 2 ? '#f4ead8' : '#d94f5c'; c.fill();
    glow(c, ex + 14, 352, 10, '#ffd166', 0.5);
    circle(c, ex + 14, 352, 3, '#ffe9a8');
  }
  // flag (direction difference)
  c.strokeStyle = '#1d1238'; c.lineWidth = 3.4;
  c.beginPath(); c.moveTo(tx, 234); c.lineTo(tx, 178); c.stroke();
  const flip = mut.has('tent-flag') ? -1 : 1;
  const wave = Math.sin(t * 4.4) * 3.4;
  poly(c, [[tx, 180], [tx + flip * 42, 189 + wave], [tx, 202]], '#ffd166');
  circle(c, tx, 176, 4.4, '#ff8fa3');
  // string lights tent -> wheel support (bulb count is a difference)
  {
    const x0 = 252, y0 = 300, x1 = 352, y1 = 252, sag = 42;
    c.strokeStyle = 'rgba(16,10,34,0.85)'; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(x0, y0);
    c.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + sag, x1, y1); c.stroke();
    const n = mut.has('string-bulbs') ? 5 : 9;
    const cols = ['#ffd166', '#ff8fa3', '#8be0d4', '#ffb84d'];
    for (let i = 1; i < n; i++) {
      const u = i / n;
      const x = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * (x0 + x1) / 2 + u * u * x1;
      const y = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * (Math.max(y0, y1) + sag) + u * u * y1;
      glow(c, x, y + 6, 14, cols[i % 4], 0.55);
      circle(c, x, y + 6, 4.2, cols[i % 4]);
    }
    c.strokeStyle = '#1d1238'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0, 448); c.stroke();
  }
  // ticket booth (sign lettering is a difference)
  {
    const bx = 522;
    c.fillStyle = '#6e2a4e'; c.fillRect(bx - 52, 356, 104, 92);
    c.fillStyle = '#8a3a5e'; c.fillRect(bx - 52, 356, 104, 14);
    poly(c, [[bx - 62, 358], [bx + 62, 358], [bx + 40, 322], [bx - 40, 322]], '#3a2566');
    for (let i = 0; i < 5; i++) circle(c, bx - 44 + i * 22, 352, 3.4, '#ffe9a8');
    glow(c, bx, 332, 44, '#ffb84d', 0.5);
    rr(c, bx - 46, 318, 92, 30, 6); c.fillStyle = '#fdf3d0'; c.fill();
    c.strokeStyle = '#a03a5e'; c.lineWidth = 2.4; c.stroke();
    c.fillStyle = '#a03a5e'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 17px Georgia, serif';
    c.fillText(mut.has('ticket-sign') ? 'TICKETZ' : 'TICKETS', bx, 334);
    rr(c, bx - 34, 380, 68, 42, 5); c.fillStyle = '#ffcf8a'; c.fill();
    c.strokeStyle = '#4a1e3a'; c.lineWidth = 3; c.stroke();
    c.beginPath(); c.moveTo(bx, 380); c.lineTo(bx, 422); c.stroke();
    c.fillStyle = '#4a1e3a'; c.fillRect(bx - 44, 428, 88, 9);
  }
  // carousel (hero horse colour is a difference)
  {
    const cx = 308;
    c.fillStyle = '#3a2566';
    c.beginPath(); c.ellipse(cx, 492, 104, 17, 0, 0, TAU); c.fill();
    c.fillStyle = '#54347e';
    c.beginPath(); c.ellipse(cx, 486, 104, 16, 0, 0, TAU); c.fill();
    for (let i = 0; i < 10; i++) circle(c, cx - 92 + i * 20.4, 492, 3, '#ffd166');
    // roof cone
    c.save();
    c.beginPath(); c.moveTo(cx - 112, 398); c.lineTo(cx + 112, 398); c.lineTo(cx, 336); c.closePath(); c.clip();
    for (let i = 0; i < 10; i++) {
      c.fillStyle = i % 2 ? '#f4ead8' : '#7a4a9e';
      poly(c, [[cx - 112 + i * 22.4, 398], [cx - 112 + (i + 1) * 22.4, 398], [cx, 336]], c.fillStyle);
    }
    c.restore();
    for (let i = 0; i < 8; i++) {
      const ex = cx - 98 + i * 28;
      c.beginPath(); c.arc(ex + 14, 398, 14, 0, Math.PI);
      c.fillStyle = i % 2 ? '#f4ead8' : '#7a4a9e'; c.fill();
      glow(c, ex + 14, 408, 10, '#ff8fa3', 0.5);
      circle(c, ex + 14, 408, 3, '#ffd6e0');
    }
    c.strokeStyle = '#1d1238'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(cx, 338); c.lineTo(cx, 314); c.stroke();
    poly(c, [[cx, 314], [cx + 30, 320 + Math.sin(t * 4) * 2.4], [cx, 328]], '#3ad6d0');
    // centre column with mirrors
    c.fillStyle = '#54347e'; c.fillRect(cx - 17, 398, 34, 88);
    for (let i = 0; i < 3; i++) {
      rr(c, cx - 11, 406 + i * 27, 22, 20, 4);
      c.fillStyle = i % 2 ? '#bfe6ff' : '#ffd6e0'; c.fill();
    }
    const horse = (hx, hy, s, col, dots) => {
      c.save(); c.translate(hx, hy + Math.sin(t * 2.2 + hx) * 3); c.scale(s, s);
      c.strokeStyle = '#c9a84c'; c.lineWidth = 3.4;
      c.beginPath(); c.moveTo(0, -52); c.lineTo(0, 34); c.stroke();
      c.fillStyle = col;
      c.beginPath(); c.ellipse(0, 0, 30, 14, 0, 0, TAU); c.fill();           // body
      poly(c, [[20, -8], [38, -30], [46, -22], [30, 2]], col);               // neck+head
      poly(c, [[36, -31], [40, -40], [44, -30]], col);                        // ear
      c.strokeStyle = col; c.lineWidth = 6.4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(18, 10); c.lineTo(30, 26); c.stroke();          // front leg fwd
      c.beginPath(); c.moveTo(12, 12); c.lineTo(6, 30); c.stroke();
      c.beginPath(); c.moveTo(-20, 10); c.lineTo(-34, 24); c.stroke();        // back leg back
      c.beginPath(); c.moveTo(-14, 12); c.lineTo(-8, 30); c.stroke();
      c.strokeStyle = '#a03a5e'; c.lineWidth = 5;
      c.beginPath(); c.moveTo(-29, -6); c.quadraticCurveTo(-42, 4, -38, 20); c.stroke(); // tail
      c.beginPath(); c.moveTo(24, -24); c.quadraticCurveTo(14, -16, 16, -4); c.stroke(); // mane
      rr(c, -13, -17, 26, 15, 4); c.fillStyle = '#a03a5e'; c.fill();          // saddle
      c.fillStyle = '#ffd166'; c.fillRect(-13, -5, 26, 4);
      circle(c, 41, -25, 2.6, '#241238');                                     // eye
      if (dots) { // narrative gag: spots, a gold horn and a rainbow mane — a unicorn
        for (const [dx, dy] of [[-18, -4], [-6, 6], [14, 4], [22, -2]]) circle(c, dx, dy, 4.4, '#ffffff');
        poly(c, [[37, -34], [52, -52], [44, -28]], '#ffd166');
        c.strokeStyle = '#b97e14'; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(41, -38); c.lineTo(47, -34); c.moveTo(45, -44); c.lineTo(50, -40); c.stroke();
        const maneCols = ['#e8506b', '#f2b04e', '#3ad68a', '#3aa8e8'];
        maneCols.forEach((mc, i) => {
          c.strokeStyle = mc; c.lineWidth = 3.6;
          c.beginPath(); c.moveTo(26 - i * 2.4, -26 + i * 2); c.quadraticCurveTo(15 - i * 2.4, -17 + i * 2, 17 - i * 2.4, -4 + i * 2); c.stroke();
        });
      }
      c.restore();
    };
    horse(cx - 76, 452, 0.78, '#b18cff', false);
    horse(cx + 78, 452, 0.78, '#8be0d4', false);
    horse(cx, 440, 1, mut.has('carousel-horse') ? '#ff8fa3' : '#fdf6ec', mut.has('carousel-horse'));
  }
  // cotton-candy stall (candy colour + swirl is a difference)
  {
    const sx = 84;
    c.fillStyle = '#54347e'; c.fillRect(sx - 46, 486, 92, 44);
    c.fillStyle = '#ffd166'; c.fillRect(sx - 46, 486, 92, 7);
    c.strokeStyle = '#1d1238'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(sx - 40, 486); c.lineTo(sx - 40, 442); c.moveTo(sx + 40, 486); c.lineTo(sx + 40, 442); c.stroke();
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i % 2 ? '#f4ead8' : '#ff8fa3';
      poly(c, [[sx - 52 + i * 17.4, 446], [sx - 52 + (i + 1) * 17.4, 446], [sx, 420]], c.fillStyle);
    }
    const swirl = mut.has('cotton-candy');
    const candyCol = swirl ? '#3ad6d0' : '#ff9ec4';
    for (const [ox, oy, r] of [[-24, 466, 17], [2, 458, 20], [26, 468, 15]]) {
      c.strokeStyle = '#f4ead8'; c.lineWidth = 2.6;
      c.beginPath(); c.moveTo(sx + ox, 490); c.lineTo(sx + ox, oy + r - 2); c.stroke();
      glow(c, sx + ox, oy, r + 12, candyCol, 0.4);
      circle(c, sx + ox, oy, r, candyCol);
      circle(c, sx + ox - r * 0.4, oy - r * 0.4, r * 0.55, swirl ? '#8be0d4' : '#ffc4dc');
      if (swirl) {
        c.strokeStyle = 'rgba(255,255,255,0.92)'; c.lineWidth = 3;
        c.beginPath(); c.arc(sx + ox, oy, r * 0.58, 0.4, 4.4); c.stroke();
        c.beginPath(); c.arc(sx + ox, oy, r * 0.3, 2.2, 6.4); c.stroke();
      }
    }
  }
  // clown greeter (nose size is a difference)
  {
    const px = 190, bob = Math.sin(t * 2.6) * 2.4;
    c.save(); c.translate(px, 500 + bob);
    c.fillStyle = '#3ad6d0'; c.fillRect(-15, -6, 12, 34);           // legs
    c.fillStyle = '#ffd166'; c.fillRect(4, -6, 12, 34);
    c.fillStyle = '#a03a5e';
    c.beginPath(); c.ellipse(-12, 30, 13, 6, 0, 0, TAU); c.fill();  // shoes
    c.beginPath(); c.ellipse(14, 30, 13, 6, 0, 0, TAU); c.fill();
    rr(c, -19, -44, 38, 42, 12); c.fillStyle = '#e8506b'; c.fill(); // torso
    circle(c, 0, -32, 4.4, '#ffd166'); circle(c, 0, -19, 4.4, '#ffd166');
    c.strokeStyle = '#e8506b'; c.lineWidth = 9; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-17, -38); c.quadraticCurveTo(-34, -26, -30, -8); c.stroke();
    c.beginPath(); c.moveTo(17, -38); c.quadraticCurveTo(36, -44, 34, -62 + Math.sin(t * 3.4) * 4); c.stroke(); // waving
    circle(c, -30, -7, 6, '#fdf6ec');
    circle(c, 34, -64 + Math.sin(t * 3.4) * 4, 6, '#fdf6ec');
    // ruff collar + head
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      circle(c, Math.cos(a) * 15, -50 + Math.sin(a) * 7, 7.4, i % 2 ? '#ffd166' : '#8be0d4');
    }
    circle(c, 0, -68, 19, '#fdf6ec');
    circle(c, -17, -76, 8.4, '#e8506b'); circle(c, 17, -76, 8.4, '#e8506b'); // hair puffs
    poly(c, [[-11, -82], [11, -82], [0, -106]], '#3a2566');                    // party hat
    circle(c, 0, -107, 5, '#ffd166');
    circle(c, -7, -72, 2.8, '#241238'); circle(c, 7, -72, 2.8, '#241238');
    c.strokeStyle = '#a03a5e'; c.lineWidth = 2.6;
    c.beginPath(); c.arc(0, -62, 9, 0.25, Math.PI - 0.25); c.stroke();         // grin
    const noseR = mut.has('clown-nose') ? 10.5 : 5.4;
    glow(c, 0, -66, noseR + 12, '#e8506b', 0.55);
    circle(c, 0, -66, noseR, '#e8506b');
    circle(c, -noseR * 0.34, -66 - noseR * 0.34, noseR * 0.3, 'rgba(255,255,255,0.75)');
    c.restore();
  }
  // popcorn cart (added in panel B; bare pitch otherwise)
  if (mut.has('popcorn-cart')) {
    const px = 522;
    glow(c, px, 462, 62, '#ffb84d', 0.5);
    c.fillStyle = '#8a3a5e'; c.fillRect(px - 44, 478, 88, 40);
    c.fillStyle = '#ffd166'; c.fillRect(px - 44, 478, 88, 7);
    rr(c, px - 38, 428, 76, 52, 6); c.fillStyle = 'rgba(255,240,200,0.92)'; c.fill();
    c.strokeStyle = '#a03a5e'; c.lineWidth = 3.4; c.stroke();
    const prng = makeRng(seed + 21);
    for (let i = 0; i < 26; i++) {
      circle(c, px - 32 + prng() * 64, 436 + prng() * 40, 5.4 + prng() * 3.4, i % 3 ? '#fff3d0' : '#ffd98a');
    }
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i % 2 ? '#f4ead8' : '#d94f5c';
      poly(c, [[px - 52 + i * 17.4, 430], [px - 52 + (i + 1) * 17.4, 430], [px, 402]], c.fillStyle);
    }
    circle(c, px - 30, 526, 11, '#2c1c52'); circle(c, px + 30, 526, 11, '#2c1c52');
    circle(c, px - 30, 526, 4.4, '#ffd166'); circle(c, px + 30, 526, 4.4, '#ffd166');
    c.fillStyle = '#a03a5e'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 13px Georgia, serif';
    c.fillText('POPCORN', px, 500);
  } else {
    // empty pitch: chalk outline + a lone crate, so panel A reads intentional
    c.strokeStyle = 'rgba(244,234,216,0.4)'; c.lineWidth = 2.4; c.setLineDash([8, 7]);
    c.strokeRect(478, 452, 88, 72); c.setLineDash([]);
    c.fillStyle = '#4a3226'; c.fillRect(500, 492, 30, 30);
    c.strokeStyle = 'rgba(20,12,8,0.6)'; c.strokeRect(500, 492, 30, 30);
  }
  vignette(c);
}

const PAINTERS = { harbor, alpine, desert, kyoto, temple, carnival };

// Foreground framing silhouettes: a dark near layer at the corners gives
// each diorama a third depth plane. Kept to the edges so no difference
// (all at least 60px from a corner) is ever covered.
function foreground(c, id, t) {
  c.save();
  if (id === 'harbor') {
    c.fillStyle = 'rgba(24,16,44,0.9)';
    c.fillRect(-6, 452, 20, 96); c.fillRect(W - 14, 466, 20, 82);
    c.strokeStyle = 'rgba(24,16,44,0.9)'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(4, 470); c.quadraticCurveTo(90, 512, 180, 540); c.stroke();
    c.beginPath(); c.moveTo(W - 4, 482); c.quadraticCurveTo(W - 90, 518, W - 170, 540); c.stroke();
  } else if (id === 'alpine') {
    pine(c, -8, 556, 1.7, 'rgba(8,30,34,0.92)', true);
    pine(c, W + 10, 560, 1.55, 'rgba(8,30,34,0.92)', true);
  } else if (id === 'desert') {
    c.strokeStyle = 'rgba(122,84,40,0.85)'; c.lineWidth = 3.4; c.lineCap = 'round';
    for (const bx of [18, 44, W - 30, W - 58]) {
      for (let i = -2; i <= 2; i++) {
        c.beginPath(); c.moveTo(bx, 542);
        c.quadraticCurveTo(bx + i * 7, 516, bx + i * 12 + Math.sin(t * 1.6 + bx) * 3, 496 - Math.abs(i) * 5);
        c.stroke();
      }
    }
  } else if (id === 'kyoto') {
    const rng = makeRng(777);
    for (let i = 0; i < 16; i++) {
      const x = W - rng() * 150, y = rng() * 74;
      circle(c, x, y, 15 + rng() * 17, i % 2 ? 'rgba(150,44,36,0.92)' : 'rgba(120,34,30,0.92)');
    }
    c.strokeStyle = 'rgba(60,36,28,0.95)'; c.lineWidth = 8; c.lineCap = 'round';
    c.beginPath(); c.moveTo(W + 6, -4); c.quadraticCurveTo(W - 90, 34, W - 168, 22); c.stroke();
  } else if (id === 'temple') {
    c.fillStyle = 'rgba(6,34,54,0.92)';
    poly(c, [[-8, 540], [-8, 508], [36, 492], [78, 518], [96, 540]], 'rgba(6,34,54,0.92)');
    poly(c, [[W + 8, 540], [W + 8, 504], [W - 42, 490], [W - 84, 518], [W - 100, 540]], 'rgba(6,34,54,0.92)');
    c.strokeStyle = 'rgba(10,64,54,0.9)'; c.lineWidth = 7;
    for (const bx of [26, W - 24]) {
      c.beginPath(); c.moveTo(bx, 540);
      c.quadraticCurveTo(bx + Math.sin(t * 1.3 + bx) * 14, 470, bx + Math.sin(t * 1.3 + bx + 1) * 18, 408);
      c.stroke();
    }
  } else if (id === 'carnival') {
    // bunting swags in the top corners + crowd silhouettes along the bottom
    for (const [x0, dir] of [[-6, 1], [W + 6, -1]]) {
      c.strokeStyle = 'rgba(16,10,34,0.9)'; c.lineWidth = 2.6;
      c.beginPath(); c.moveTo(x0, 6);
      c.quadraticCurveTo(x0 + dir * 92, 44, x0 + dir * 178, 10); c.stroke();
      const cols = ['#e8506b', '#ffd166', '#3ad6d0', '#ff8fa3'];
      for (let i = 0; i < 7; i++) {
        const u = (i + 0.5) / 7;
        const x = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * (x0 + dir * 92) + u * u * (x0 + dir * 178);
        const y = (1 - u) * (1 - u) * 6 + 2 * (1 - u) * u * 44 + u * u * 10;
        poly(c, [[x - 9, y], [x + 9, y], [x, y + 17]], cols[i % 4]);
      }
    }
    c.fillStyle = 'rgba(14,8,32,0.92)';
    const hrng = makeRng(4242);
    for (let x = -14; x < W + 20; x += 34) {
      const r = 13 + hrng() * 7, y = 546 - hrng() * 8 + Math.sin(t * 2 + x) * 1.6;
      circle(c, x, y, r, 'rgba(14,8,32,0.92)');
      c.fillRect(x - r, y, r * 2, 30);
    }
  }
  c.restore();
}

/* ---------------- enrichment overlay ----------------
   Deterministic detail pass drawn identically on both panels (never a
   difference): midground silhouettes, atmosphere and small life that
   keep flat areas from reading as empty vector colour. */
function enrich(c, id, t, seed) {
  const rng = makeRng(seed + 900);
  c.save();
  if (id === 'harbor') {
    // dusk cloud wisps
    for (const [x, y, wdt, col] of [[150, 70, 300, 'rgba(255,170,150,0.20)'], [430, 118, 260, 'rgba(255,150,160,0.16)'], [240, 168, 340, 'rgba(255,190,140,0.14)']]) {
      c.fillStyle = col;
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.ellipse(x + (i - 2) * wdt / 5 + Math.sin(t * 0.2 + i) * 4, y + (i % 2) * 7, wdt / 4.4, 13 - Math.abs(i - 2) * 2.4, 0, 0, TAU);
        c.fill();
      }
    }
    // distant sails on the horizon
    for (const [x, s] of [[262, 0.5], [356, 0.38], [70, 0.42]]) {
      c.save(); c.translate(x, 390); c.scale(s, s);
      poly(c, [[0, 0], [0, -52], [30, 0]], 'rgba(52,34,74,0.85)');
      poly(c, [[-4, 0], [-4, -40], [-26, 0]], 'rgba(52,34,74,0.7)');
      c.restore();
    }
    // chimney smoke over the shore houses
    for (const bx of [52, 132]) {
      for (let i = 0; i < 4; i++) {
        const u = (t * 0.18 + i / 4 + bx / 200) % 1;
        c.globalAlpha = 0.32 * (1 - u);
        circle(c, bx + u * 26, 268 - u * 44, 4 + u * 8, '#e8d8e8');
      }
    }
    c.globalAlpha = 1;
    // pier crates, barrel and a harbour cat watching the boats
    c.fillStyle = '#4a3226'; c.fillRect(318, 368, 24, 24); c.fillRect(330, 350, 20, 20);
    c.strokeStyle = 'rgba(20,12,8,0.6)'; c.lineWidth = 2;
    c.strokeRect(318, 368, 24, 24); c.strokeRect(330, 350, 20, 20);
    c.fillStyle = '#5a4030';
    c.beginPath(); c.ellipse(462, 378, 11, 14, 0, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(20,12,8,0.55)';
    c.beginPath(); c.moveTo(451, 372); c.lineTo(473, 372); c.moveTo(451, 384); c.lineTo(473, 384); c.stroke();
    c.fillStyle = '#241a38';
    c.beginPath(); c.ellipse(430, 384, 10, 8, 0, 0, TAU); c.fill();
    circle(c, 438, 374, 6.4, '#241a38');
    poly(c, [[433, 370], [434, 362], [438, 368]], '#241a38');
    poly(c, [[440, 368], [444, 361], [445, 369]], '#241a38');
    c.strokeStyle = '#241a38'; c.lineWidth = 3.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(421, 386); c.quadraticCurveTo(410, 380, 412, 368 + Math.sin(t * 2.2) * 2.4); c.stroke();
    // lighthouse reflection streak on the water
    for (let i = 0; i < 16; i++) {
      const y = 404 + i * 8, wdt = 10 + i * 2.6;
      c.globalAlpha = 0.34 - i * 0.017;
      c.fillStyle = i % 2 ? '#f4ead8' : '#e8765a';
      rr(c, 488 - wdt / 2 + Math.sin(t * 1.6 + i * 1.7) * 5, y, wdt, 3, 1.5); c.fill();
    }
    c.globalAlpha = 1;
  } else if (id === 'alpine') {
    // milky way diagonal
    c.save(); c.translate(300, 120); c.rotate(0.5);
    for (let i = 0; i < 130; i++) {
      const x = (rng() - 0.5) * 640, y = (rng() - 0.5) * 74 * (1 - Math.abs(x) / 380);
      c.globalAlpha = 0.14 + rng() * 0.5;
      circle(c, x, y, 0.8 + rng() * 1.7, rng() > 0.8 ? '#ffe9c8' : '#d8ecff');
    }
    c.restore(); c.globalAlpha = 1;
    // pine forest rows on the midground slopes
    for (let i = 0; i < 15; i++) {
      const x = 14 + i * 41 + (rng() - 0.5) * 14;
      if (x > 220 && x < 440) continue; // keep the observatory clear
      pine(c, x, 414 + rng() * 16, 0.52 + rng() * 0.2, 'rgba(16,52,60,0.9)', true);
    }
    for (let i = 0; i < 9; i++) {
      const x = 30 + i * 68 + (rng() - 0.5) * 18;
      if (x > 200 && x < 470) continue;
      pine(c, x, 458 + rng() * 14, 0.72 + rng() * 0.22, 'rgba(13,44,48,0.95)', true);
    }
    // frozen pond sheen, bottom-left
    c.save();
    c.beginPath(); c.ellipse(96, 512, 86, 17, 0, 0, TAU);
    c.fillStyle = grad(c, 10, 496, 182, 528, [[0, 'rgba(190,225,245,0.85)'], [1, 'rgba(140,190,225,0.55)']]);
    c.fill(); c.clip();
    for (let i = 0; i < 9; i++) {
      c.globalAlpha = 0.35 + rng() * 0.3; c.fillStyle = '#ffffff';
      rr(c, 24 + rng() * 130, 502 + rng() * 18, 12 + rng() * 30, 2.2, 1.1); c.fill();
    }
    c.restore(); c.globalAlpha = 1;
    // footprints from the cabin toward the snowman
    c.fillStyle = 'rgba(120,155,190,0.55)';
    for (let i = 0; i < 11; i++) {
      const x = 428 - i * 17, y = 478 + Math.sin(i * 0.9) * 9 + i * 1.6;
      c.beginPath(); c.ellipse(x, y + (i % 2) * 6, 5.4, 3.2, -0.5, 0, TAU); c.fill();
    }
    // lantern posts along the path
    for (const x of [372, 292]) {
      c.strokeStyle = '#2c3e57'; c.lineWidth = 3.4;
      c.beginPath(); c.moveTo(x, 486); c.lineTo(x, 446); c.stroke();
      glow(c, x, 440, 30, '#ffd166', 0.6);
      rr(c, x - 6, 432, 12, 15, 3); c.fillStyle = '#ffd98a'; c.fill();
      poly(c, [[x - 9, 432], [x + 9, 432], [x, 423]], '#2c3e57');
    }
  } else if (id === 'desert') {
    // distant bird flock
    for (let i = 0; i < 7; i++) {
      const x = 90 + i * 34 + Math.sin(t * 0.7 + i) * 5, y = 66 + (i % 3) * 17 + Math.cos(t + i) * 3;
      c.strokeStyle = 'rgba(90,58,40,0.75)'; c.lineWidth = 2.2; c.lineCap = 'round';
      const f = Math.sin(t * 5 + i * 1.6) * 3.4;
      c.beginPath();
      c.moveTo(x - 9, y - f); c.quadraticCurveTo(x - 3, y + 2, x, y);
      c.quadraticCurveTo(x + 3, y + 2, x + 9, y - f);
      c.stroke();
    }
    // scattered rocks and dry tufts in the foreground sand
    for (let i = 0; i < 16; i++) {
      const x = rng() * W, y = 470 + rng() * 62, s = 4 + rng() * 11;
      poly(c, [[x - s, y], [x - s * 0.3, y - s * 0.72], [x + s * 0.6, y - s * 0.5], [x + s, y]], i % 2 ? 'rgba(146,102,62,0.9)' : 'rgba(122,84,50,0.9)');
    }
    c.strokeStyle = 'rgba(150,116,58,0.85)'; c.lineWidth = 2.4; c.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const x = 16 + rng() * (W - 32), y = 492 + rng() * 42;
      for (let k = -2; k <= 2; k++) {
        c.beginPath(); c.moveTo(x, y);
        c.quadraticCurveTo(x + k * 4, y - 12, x + k * 7 + Math.sin(t * 1.8 + x) * 2.4, y - 19 + Math.abs(k) * 3);
        c.stroke();
      }
    }
    // heat sparkle on the dune crests
    for (let i = 0; i < 26; i++) {
      c.globalAlpha = 0.16 + rng() * 0.3; c.fillStyle = '#fff3d0';
      rr(c, rng() * W, 400 + rng() * 110, 7 + rng() * 20, 2, 1); c.fill();
    }
    c.globalAlpha = 1;
  } else if (id === 'kyoto') {
    // soft evening clouds
    for (const [x, y, wdt] of [[330, 56, 280], [520, 104, 200], [90, 150, 190]]) {
      c.fillStyle = 'rgba(255,226,200,0.34)';
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.ellipse(x + (i - 1.5) * wdt / 4, y + (i % 2) * 6, wdt / 4.6, 11 - Math.abs(i - 1.5) * 2, 0, 0, TAU);
        c.fill();
      }
    }
    // wooden plank lines + warm window halos on the house walls
    c.strokeStyle = 'rgba(122,90,64,0.34)'; c.lineWidth = 2;
    for (const [x, y, wdt, hgt] of [[18, 300, 190, 240], [392, 286, 194, 254], [208, 336, 188, 204]]) {
      for (let px = x + 24; px < x + wdt - 8; px += 24) {
        c.beginPath(); c.moveTo(px, y + 8); c.lineTo(px, y + hgt - 6); c.stroke();
      }
    }
    glow(c, 268, 412, 52, '#ffcf8a', 0.34); glow(c, 452, 400, 52, '#ffcf8a', 0.34);
    // noren curtains with shop glyphs over two doorways
    for (const [x, col, glyph] of [[96, '#3a5a7c', '茶'], [452, '#7c3a4a', '酒']]) {
      c.fillStyle = col;
      for (let i = 0; i < 3; i++) c.fillRect(x + i * 21, 404, 19, 44);
      c.fillStyle = '#f4ead8'; c.textAlign = 'center';
      c.font = '700 17px Georgia, serif';
      c.fillText(glyph, x + 31, 430);
      c.fillStyle = '#4a3226'; c.fillRect(x - 4, 400, 71, 6);
    }
    // fallen maple leaves scattered on the street
    const leafCols = ['#c23a2e', '#e8763a', '#d94f3a', '#f2b04e'];
    for (let i = 0; i < 34; i++) {
      const x = rng() * W, y = 478 + rng() * 56;
      c.save(); c.translate(x, y); c.rotate(rng() * TAU);
      c.globalAlpha = 0.36 + rng() * 0.26;
      poly(c, [[0, -5], [4.4, 0], [0, 6], [-4.4, 0]], leafCols[i % 4]);
      c.restore();
    }
    c.globalAlpha = 1;
  } else if (id === 'temple') {
    // drifting plankton motes
    for (let i = 0; i < 90; i++) {
      const x = (rng() * W + Math.sin(t * 0.6 + i) * 9 + W) % W;
      const y = (rng() * H + t * (4 + rng() * 7)) % H;
      c.globalAlpha = 0.14 + rng() * 0.42;
      circle(c, x, y, 0.9 + rng() * 1.9, rng() > 0.75 ? '#c8ffe8' : '#bfe6ff');
    }
    c.globalAlpha = 1;
    // background fish silhouettes cruising the blue
    for (const [bx, by, s, dir] of [[120, 238, 0.8, 1], [470, 268, 0.65, -1], [300, 150, 0.55, 1], [540, 120, 0.5, -1]]) {
      const x = bx + Math.sin(t * 0.5 + bx) * 16;
      c.save(); c.translate(x, by + Math.sin(t * 1.4 + bx) * 4); c.scale(dir * s, s);
      c.fillStyle = 'rgba(10,52,84,0.72)';
      c.beginPath(); c.ellipse(0, 0, 26, 10, 0, 0, TAU); c.fill();
      poly(c, [[-24, 0], [-40, -11], [-40, 11]], 'rgba(10,52,84,0.72)');
      poly(c, [[-2, -9], [8, -19], [14, -8]], 'rgba(10,52,84,0.72)');
      c.restore();
    }
    // sand ripples and extra shells
    c.strokeStyle = 'rgba(120,96,64,0.4)'; c.lineWidth = 2.2;
    for (let i = 0; i < 7; i++) {
      const y = 496 + i * 7;
      c.beginPath();
      for (let x = 0; x <= W; x += 28) c.lineTo(x, y + Math.sin(x / 34 + i * 1.8) * 2.6);
      c.stroke();
    }
    for (const [x, y, col] of [[140, 516, '#e8a8b8'], [392, 524, '#f2c8a8'], [512, 512, '#d8b8e8']]) {
      c.save(); c.translate(x, y);
      c.beginPath(); c.arc(0, 0, 13, Math.PI, 0); c.closePath();
      c.fillStyle = col; c.fill();
      c.strokeStyle = 'rgba(110,70,80,0.6)'; c.lineWidth = 1.8;
      for (let k = -2; k <= 2; k++) {
        c.beginPath(); c.moveTo(0, 0); c.lineTo(k * 6, -12 + Math.abs(k) * 2.4); c.stroke();
      }
      c.restore();
    }
  } else if (id === 'carnival') {
    // falling confetti, identical on both panels
    const cols = ['#ffd166', '#ff8fa3', '#8be0d4', '#f4ead8', '#b18cff'];
    for (let i = 0; i < 54; i++) {
      const x = (rng() * W + Math.sin(t * 1.3 + i * 2.2) * 12 + W) % W;
      const y = (rng() * H + t * (13 + rng() * 17)) % H;
      c.save(); c.translate(x, y); c.rotate(t * (1 + rng() * 2) + i);
      c.globalAlpha = 0.4 + rng() * 0.55;
      c.fillStyle = cols[i % 5];
      c.fillRect(-3.4, -1.7, 6.8, 3.4);
      c.restore();
    }
    c.globalAlpha = 1;
    // puddle reflections of the midway lights
    for (let i = 0; i < 18; i++) {
      const x = 30 + rng() * (W - 60), y = 452 + rng() * 76;
      c.globalAlpha = 0.16 + rng() * 0.3;
      c.fillStyle = cols[i % 5];
      rr(c, x, y, 12 + rng() * 34, 2.6, 1.3); c.fill();
    }
    c.globalAlpha = 1;
  }
  c.restore();
}

/* ---------------- synchronised ambient life ----------------
   Round-6 polish: every scene breathes. This pass is a pure function of
   (scene id, time, seed) — it takes NO mutation set, so it is drawn
   pixel-identically on both panels by construction and can never fake
   or hide a difference. Screenshot poses freeze time, so the hand-in
   shots stay perfectly reproducible. */
function bird(c, x, y, s, flap, col) {
  c.strokeStyle = col; c.lineWidth = 2.2 * s; c.lineCap = 'round';
  const lift = Math.sin(flap) * 4.4 * s;
  c.beginPath();
  c.moveTo(x - 11 * s, y - lift); c.quadraticCurveTo(x - 4 * s, y + 2.4 * s, x, y);
  c.quadraticCurveTo(x + 4 * s, y + 2.4 * s, x + 11 * s, y - lift);
  c.stroke();
}
function sparkle(c, x, y, r, alpha, col) {
  c.save(); c.globalAlpha = alpha * 0.62; c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y);
  c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y);
  c.quadraticCurveTo(x, y, x, y - r); c.fill();
  c.restore();
}
export function ambient(c, id, t, seed) {
  const rng = makeRng(seed + 4242);
  c.save();
  if (id === 'harbor') {
    // a distant gull flock crossing the dusk, wings beating
    for (let i = 0; i < 6; i++) {
      const speed = 17 + (i % 3) * 5;
      const x = ((rng() * (W + 160) + t * speed) % (W + 160)) - 80;
      const y = 34 + rng() * 44 + Math.sin(t * 1.7 + i * 2.1) * 4;
      bird(c, x, y, 0.55 + rng() * 0.4, t * 6 + i * 1.9, 'rgba(253,246,236,0.85)');
    }
    // water glints drifting and twinkling across the whole harbour
    for (let i = 0; i < 30; i++) {
      const y = 402 + rng() * 128;
      const x = ((rng() * W + t * (5 + rng() * 9)) % W);
      const tw = 0.5 + 0.5 * Math.sin(t * 2.6 + i * 2.7);
      c.globalAlpha = 0.07 + tw * 0.20;
      c.fillStyle = i % 4 ? '#ffd98a' : '#a8ecdf';
      rr(c, x, y, 7 + rng() * 20, 2.2, 1.1); c.fill();
    }
    c.globalAlpha = 1;
    // lantern halos breathing on the pier
    for (const [x, y] of [[322, 362], [452, 362]]) {
      glow(c, x, y, 40 + Math.sin(t * 2.3 + x) * 6, '#ffb84d', 0.30);
    }
  } else if (id === 'alpine') {
    // bright stars twinkling with cross sparkles
    for (let i = 0; i < 26; i++) {
      const x = rng() * W, y = rng() * 300;
      const tw = 0.5 + 0.5 * Math.sin(t * (1.6 + rng() * 2.2) + i * 2.4);
      sparkle(c, x, y, 3 + tw * 5.5, 0.16 + tw * 0.62, i % 5 ? '#eaf6ff' : '#ffe9c8');
    }
    // a shooting star every ~7 seconds, same arc on both panels
    const u = (t % 7) / 7;
    if (u < 0.16) {
      const p = u / 0.16, x = 120 + p * 300, y = 46 + p * 92;
      const tail = c.createLinearGradient(x, y, x - 74, y - 23);
      tail.addColorStop(0, 'rgba(255,255,255,0.95)');
      tail.addColorStop(1, 'rgba(255,255,255,0)');
      c.strokeStyle = tail; c.lineWidth = 2.8; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - 74, y - 23); c.stroke();
      sparkle(c, x, y, 7, 0.95, '#ffffff');
    }
    // snowfield glitter
    for (let i = 0; i < 30; i++) {
      const x = rng() * W, y = 442 + rng() * 88;
      const tw = 0.5 + 0.5 * Math.sin(t * 3.1 + i * 3.3);
      sparkle(c, x, y, 2.4 + tw * 3.2, 0.10 + tw * 0.4, '#ffffff');
    }
  } else if (id === 'desert') {
    // birds circling a thermal high over the dunes
    for (let i = 0; i < 5; i++) {
      const a = t * 0.42 + i * 1.26, rad = 52 + (i % 3) * 26;
      const x = 318 + Math.cos(a) * rad, y = 96 + Math.sin(a) * rad * 0.34;
      bird(c, x, y, 0.62, t * 5.2 + i * 2.2, 'rgba(90,58,40,0.8)');
    }
    // wind-blown sand streaks skimming the dune crests
    for (let i = 0; i < 22; i++) {
      const y = 356 + rng() * 150;
      const x = ((rng() * (W + 120) + t * (34 + rng() * 30)) % (W + 120)) - 60;
      c.globalAlpha = 0.10 + rng() * 0.16;
      c.strokeStyle = '#fff3d0'; c.lineWidth = 2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, y);
      c.quadraticCurveTo(x + 22, y - 3, x + 46 + rng() * 26, y);
      c.stroke();
    }
    c.globalAlpha = 1;
    // oasis surface sparkles
    for (let i = 0; i < 12; i++) {
      const x = 44 + rng() * 136, y = 438 + rng() * 20;
      const tw = 0.5 + 0.5 * Math.sin(t * 3.4 + i * 2.9);
      sparkle(c, x, y, 2.6 + tw * 3.4, 0.18 + tw * 0.5, '#eafffb');
    }
  } else if (id === 'kyoto') {
    // maple leaves drifting the whole length of the alley
    const cols = ['#d94f3a', '#e8763a', '#f2b04e', '#c23a2e'];
    for (let i = 0; i < 15; i++) {
      const fall = 15 + rng() * 13;
      const x = ((rng() * W + Math.sin(t * 1.1 + i * 2.6) * 17) % W + W) % W;
      const y = (rng() * (H + 40) + t * fall) % (H + 40) - 20;
      c.save(); c.translate(x, y); c.rotate(t * (0.9 + rng()) + i * 1.7);
      c.globalAlpha = 0.36 + rng() * 0.26;
      poly(c, [[0, -6], [4.6, 0], [0, 7.4], [-4.6, 0]], cols[i % 4]);
      c.restore();
    }
    c.globalAlpha = 1;
    // paper-lantern halos flickering softly
    for (const [x, y, col] of [[250, 196, '#ffb84d'], [420, 206, '#ff8fa3']]) {
      glow(c, x, y, 44 + Math.sin(t * 3.1 + x) * 5, col, 0.30);
    }
    // dusk swallows darting over the rooftops
    for (let i = 0; i < 4; i++) {
      const x = ((rng() * (W + 140) + t * (44 + i * 9)) % (W + 140)) - 70;
      const y = 52 + rng() * 58 + Math.sin(t * 3.2 + i * 2.8) * 7;
      bird(c, x, y, 0.5, t * 9 + i * 2.4, 'rgba(58,38,48,0.85)');
    }
  } else if (id === 'temple') {
    // a fish school cruising the blue in a loose ribbon
    for (let i = 0; i < 9; i++) {
      const lane = i % 3;
      const x = (((i * 67 + t * (21 + lane * 6)) % (W + 90)) - 45);
      const y = 196 + lane * 30 + Math.sin(t * 1.9 + i * 1.8) * 6;
      c.save(); c.translate(x, y);
      c.fillStyle = 'rgba(16,74,110,0.52)';
      c.beginPath(); c.ellipse(0, 0, 15, 6.4, 0, 0, TAU); c.fill();
      const wag = Math.sin(t * 7 + i * 2.1) * 4;
      poly(c, [[-14, 0], [-25, -7 + wag], [-25, 7 + wag]], 'rgba(16,74,110,0.52)');
      c.restore();
    }
    // stray bubbles rising away from the counted column
    for (let i = 0; i < 14; i++) {
      const x = 30 + rng() * 300 + Math.sin(t * 1.8 + i * 2.3) * 4;
      const y = H - ((rng() * H + t * (13 + rng() * 15)) % H);
      c.strokeStyle = 'rgba(210,240,255,0.36)'; c.lineWidth = 1.4;
      c.beginPath(); c.arc(x, y, 2.4 + rng() * 4, 0, TAU); c.stroke();
      circle(c, x - 1.6, y - 1.6, 1.1, 'rgba(255,255,255,0.55)');
    }
    // caustic light dapples wandering the sand
    for (let i = 0; i < 16; i++) {
      const x = ((rng() * W + t * 8) % W), y = 486 + rng() * 46;
      c.globalAlpha = 0.08 + 0.10 * (0.5 + 0.5 * Math.sin(t * 2.2 + i * 2.5));
      c.fillStyle = '#dff6ff';
      c.beginPath(); c.ellipse(x, y, 17 + rng() * 22, 3.6, 0, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
  } else if (id === 'carnival') {
    // string-light halos breathing along tent and carousel eaves
    const cols = ['#ffd166', '#ff8fa3', '#8be0d4', '#ffb84d'];
    for (let i = 0; i < 9; i++) {
      const x = 52 + i * 28, pulse = 0.5 + 0.5 * Math.sin(t * 2.6 + i * 0.9);
      glow(c, x, 352, 13 + pulse * 9, cols[i % 4], 0.20 + pulse * 0.18);
    }
    for (let i = 0; i < 8; i++) {
      const x = 224 + i * 28, pulse = 0.5 + 0.5 * Math.sin(t * 2.6 + i * 0.9 + 2.2);
      glow(c, x, 408, 13 + pulse * 9, cols[(i + 1) % 4], 0.20 + pulse * 0.18);
    }
    // bunting flags fluttering in the top corners
    for (const [x0, dir] of [[-6, 1], [W + 6, -1]]) {
      for (let i = 0; i < 7; i++) {
        const u = (i + 0.5) / 7;
        const x = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * (x0 + dir * 92) + u * u * (x0 + dir * 178);
        const y = (1 - u) * (1 - u) * 6 + 2 * (1 - u) * u * 44 + u * u * 10;
        const sway = Math.sin(t * 3.4 + i * 1.3 + dir) * 2.6;
        poly(c, [[x - 9, y], [x + 9, y], [x + sway, y + 17]], cols[i % 4]);
      }
    }
    // midway sparkles rising from the crowd line
    for (let i = 0; i < 12; i++) {
      const x = rng() * W;
      const y = 532 - ((rng() * 130 + t * (9 + rng() * 11)) % 130);
      const tw = 0.5 + 0.5 * Math.sin(t * 3.8 + i * 2.7);
      sparkle(c, x, y, 2.4 + tw * 3.6, 0.14 + tw * 0.5, cols[i % 4]);
    }
  }
  c.restore();
}

/* Print grade: the pass that stops flat vector colour reading as a
   prototype. Paper grain, one unified light source per scene (diagonal
   god-ray bands + atmospheric fog + ground shade) and a soft vignette,
   drawn identically on both panels — a pure function of scene and seed,
   never of the mutation set, so it can neither fake nor hide a clue. */
const GRADE_LIGHT = {
  harbor:   { ray: '255,190,110', fog: '255,170,120', from: 0.82 },
  alpine:   { ray: '170,220,255', fog: '150,190,240', from: 0.18 },
  desert:   { ray: '255,240,200', fog: '255,225,170', from: 0.86 },
  kyoto:    { ray: '255,205,150', fog: '240,190,150', from: 0.78 },
  temple:   { ray: '140,240,225', fog: '90,200,210',  from: 0.5 },
  carnival: { ray: '255,170,220', fog: '200,150,255', from: 0.22 },
};
export function grade(c, id, seed) {
  const L = GRADE_LIGHT[id] ?? GRADE_LIGHT.harbor;
  c.save();
  // god-ray bands falling from the scene's one light source
  c.globalCompositeOperation = 'screen';
  for (let i = 0; i < 3; i++) {
    const x0 = W * L.from + (i - 1) * 190;
    const g = c.createLinearGradient(x0, 0, x0 - 150, H);
    g.addColorStop(0, `rgba(${L.ray},${0.09 - i * 0.02})`);
    g.addColorStop(1, `rgba(${L.ray},0)`);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x0 - 46, -10); c.lineTo(x0 + 46, -10);
    c.lineTo(x0 - 104, H + 10); c.lineTo(x0 - 196, H + 10);
    c.closePath(); c.fill();
  }
  c.globalCompositeOperation = 'source-over';
  // atmospheric fog: distance melts into the scene's own colour
  const fog = c.createLinearGradient(0, 0, 0, H * 0.62);
  fog.addColorStop(0, `rgba(${L.fog},0.10)`); fog.addColorStop(1, `rgba(${L.fog},0)`);
  c.fillStyle = fog; c.fillRect(0, 0, W, H * 0.62);
  // contact shade along the ground line
  const shade = c.createLinearGradient(0, H * 0.78, 0, H);
  shade.addColorStop(0, 'rgba(10,6,26,0)'); shade.addColorStop(1, 'rgba(10,6,26,0.20)');
  c.fillStyle = shade; c.fillRect(0, H * 0.78, W, H * 0.22);
  // paper grain: seeded flecks, identical on both panels
  const rng = makeRng(seed + 777);
  for (let i = 0; i < 550; i++) {
    const x = rng() * W, y = rng() * H;
    c.globalAlpha = 0.02 + rng() * 0.035;
    c.fillStyle = rng() < 0.5 ? '#fff6e0' : '#140e2e';
    c.fillRect(x, y, 1.6, 1.6);
  }
  c.globalAlpha = 1;
  vignette(c);
  c.restore();
}

export function drawScene(c, level, mutated, t) {
  c.save();
  c.beginPath(); c.rect(0, 0, W, H); c.clip();
  PAINTERS[level.id](c, mutated ? new Set(level.diffs.map((diff) => diff.id)) : EMPTY, t, level.seed);
  enrich(c, level.id, t, level.seed);
  ambient(c, level.id, t, level.seed);
  foreground(c, level.id, t);
  grade(c, level.id, level.seed);
  c.restore();
}
const EMPTY = new Set();
export { hashSeed };
