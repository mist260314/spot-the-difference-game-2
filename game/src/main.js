// SECOND LOOK — a spot-the-difference game where every difference is a
// word reality rewrote. Two procedural dioramas side by side; click what
// changed in either picture, stamp gold rings on both, and watch the story
// sentence at the bottom fill itself in. Six scenes, a magnifier lens
// that shows both pictures' same spot at once, a hint firefly, combos,
// timers, stars — and an attract mode that plays itself until you click.
import { LEVELS, PANEL_W, PANEL_H } from './levels.js';
import {
  newGame, startLevel, beginPlay, clickAt, useHint, tick,
  levelOf, remaining, storyParts, storyComplete, accuracy, nextLevel,
  sanitizeRecords, mergeRecord, totalStars, clearedScenes,
} from './engine.js';
import { drawScene } from './scenes.js';
import { shotFromQuery } from './shots.js';
import * as audio from './audio.js';
import {
  applyAtelierFinish, applyStageFinish, drawDecoFrame, drawGutterSpine, gradeFor,
} from './atelier.js';
import { drawProps } from './props.js';
import {
  drawStoryFlourish, drawGradeStamp, drawEpilogue, drawHookLine,
  gradeForRun, storyFor, whisperFor,
} from './storybook.js';
import { soundscape } from './soundscapes.js';

const W = 1280, H = 800;
const PANEL_Y = 78;
const PANEL_X = [24, 652];
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = W; canvas.height = H;

const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const shot = shotFromQuery(location.search);
const g = newGame();
let buttons = [];
let effects = [];        // {kind:'ring'|'x'|'sparks', x,y,panel,at,diff}
let mouse = { x: 640, y: 400, down: false, right: false };
let lensHeld = false, lensToggle = false;
let lensGeom = null;  // last drawn lens, for clicking inside it
let reticle = null;      // {panel,x,y} keyboard cursor
let introAt = -99, attractAt = 0, demoOrder = [], demoIdx = 0;
let showHelp = false;
let bestScore = 0;
try { bestScore = Number(localStorage.getItem('second-look-best')) || 0; } catch { /* private mode */ }
function saveBest() {
  if (g.score > bestScore) {
    bestScore = g.score;
    try { localStorage.setItem('second-look-best', String(bestScore)); } catch { /* ignore */ }
  }
}
// Retention: per-scene stars + best level score survive between visits,
// so the title screen always shows a star left to chase (18 in all).
const LEVEL_IDS = LEVELS.map((lv) => lv.id);
let records = {};
try {
  records = sanitizeRecords(JSON.parse(localStorage.getItem('second-look-records-v1') || '{}'), LEVEL_IDS);
} catch { records = {}; }
let lastRecord = null;   // merge result for the scene just cleared
let endCardAt = -99;     // when the end card appeared, for the star pop
function recordClear() {
  const merged = mergeRecord(records, levelOf(g).id, g.stars, g.levelScore);
  records = merged.records;
  lastRecord = merged;
  endCardAt = now();
  try { localStorage.setItem('second-look-records-v1', JSON.stringify(records)); } catch { /* ignore */ }
}
let shake = 0;
const startedAt = performance.now();

// Paper-grain noise tile: kills the flat-vector plastic feel.
const noiseCanvas = document.createElement('canvas');
noiseCanvas.width = noiseCanvas.height = 256;
{
  const nc = noiseCanvas.getContext('2d');
  const img = nc.createImageData(256, 256);
  let seed = 1234567;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const v = 118 + (seed % 120);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  nc.putImageData(img, 0, 0);
}
let noisePattern = null;
const panelCanvas = [document.createElement('canvas'), document.createElement('canvas')];
for (const pc of panelCanvas) { pc.width = PANEL_W; pc.height = PANEL_H; }

function now() { return shot ? 2.35 : (performance.now() - startedAt) / 1000; }

function announce(msg) { if (statusEl) statusEl.textContent = msg; }

function resetAttract() {
  startLevel(g, 0);
  g.mode = 'title';
  g.score = 0; g.hints = 3; g.totalFound = 0;
  demoOrder = [...levelOf(g).diffs];
  demoIdx = 0;
  attractAt = now();
}
function startRun(level = 0) {
  audio.ensureAudio();
  g.score = 0; g.hints = 3; g.totalFound = 0;
  startLevel(g, level);
  beginPlay(g);
  introAt = now();
  effects = [];
  audio.sfxWhoosh();
  audio.startPad(levelOf(g).id);
  soundscape.setMuted(g.muted);
  soundscape.start(levelOf(g).id);
  announce(`${levelOf(g).name}. Find ${levelOf(g).diffs.length} differences. ${storyFor(levelOf(g).id).hook}`);
}
function applyShot(s) {
  if (s.records) records = sanitizeRecords(s.records, LEVEL_IDS);
  startLevel(g, s.level);
  g.mode = s.mode;
  g.score = s.score; g.combo = s.combo; g.comboTimer = s.combo ? 4 : 0;
  g.timeLeft = s.time; g.hints = s.hints;
  const picks = s.name === 'start'
    ? ['boat-sail', 'pier-lantern']
    : levelOf(g).diffs.slice(0, s.found).map((diff) => diff.id);
  for (const id of picks) g.found.add(id);
  g.totalFound = g.found.size;
  if (s.hint) { const d = useHint(g); g.hints = s.hints; g.hintTimer = 2; if (d) g.hintTarget = d.id; }
  if (s.lens) { lensToggle = true; mouse = { x: 834, y: 510, down: false, right: false }; } // lens centred on the Kyoto curtain: stripes vs the fox
  if (s.freshLabel) {
    const last = levelOf(g).diffs[s.found - 1];
    effects.push(
      { kind: 'ring', diff: last, at: 2.1 },
      { kind: 'sparks', diff: last, at: 2.1 },
      { kind: 'label', diff: last, gained: 500, panel: 1, at: 2.1 },
      { kind: 'wordfly', diff: last, panel: 1, at: s.flyAt ?? 2.18 },
    );
  }
}
if (shot) applyShot(shot);
else {
  const lvParam = Number(new URLSearchParams(location.search).get('level'));
  if (lvParam >= 1 && lvParam <= LEVELS.length) { startLevel(g, lvParam - 1); beginPlay(g); }
  else resetAttract();
}

/* ---------------- drawing helpers ---------------- */
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(str, x, y, size, color, align = 'left', weight = 700, font = 'system-ui, sans-serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function pill(x, y, w, h, fill, stroke) {
  rr(x, y, w, h, h / 2); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.6; ctx.stroke(); }
}
function button(id, x, y, w, h, label, opts = {}) {
  const hover = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  rr(x, y, w, h, 12);
  ctx.fillStyle = opts.primary ? (hover ? '#ffc94d' : '#f5b93f') : (hover ? 'rgba(70,62,110,0.95)' : 'rgba(42,38,72,0.92)');
  ctx.fill();
  ctx.strokeStyle = opts.primary ? '#ffe1a0' : 'rgba(180,170,230,0.55)';
  ctx.lineWidth = 1.6; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 17, opts.primary ? '#3a2a08' : '#efeaff', 'center', 800);
  buttons.push({ id, x, y, w, h });
}
function fmtTime(s) {
  s = Math.max(0, Math.ceil(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
// One rating star; filled gold with a glow, empty a dim outline ghost.
function drawStar(cx, cy, r, filled, scale = 1, alpha = 1) {
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(-Math.PI / 2); ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2, rad = k % 2 ? r * 0.45 : r;
    k ? ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  if (filled) {
    ctx.shadowColor = 'rgba(255,209,102,0.9)'; ctx.shadowBlur = r * 0.7;
    ctx.fillStyle = '#ffd166'; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#b97e14'; ctx.lineWidth = 1.4; ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(160,148,220,0.22)'; ctx.fill();
    ctx.strokeStyle = 'rgba(180,168,240,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  ctx.restore();
}

/* ---------------- frame ---------------- */
function frame() {
  const t = now();
  const dt = shot ? 0 : Math.min(0.05, frame.last ? t - frame.last : 0.016);
  frame.last = t;
  buttons = [];

  if (!shot) {
    if (g.mode === 'title' && t - attractAt > 2.3) {
      attractAt = t;
      if (demoIdx < demoOrder.length) {
        const diff = demoOrder[demoIdx++];
        g.found.add(diff.id);
        effects.push({ kind: 'ring', diff, at: t });
      } else { g.found.clear(); demoIdx = 0; effects = []; }
    }
    
    const before = g.mode;
    tick(g, dt);
    if (before === 'play' && g.mode === 'timeup') { audio.sfxWrong(); saveBest(); announce('Time up.'); }
  }
  shake = Math.max(0, shake - dt * 3);

  // backdrop: deep indigo with drifting bokeh dust and a gold hairline frame
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1b1640'); bg.addColorStop(0.55, '#251d52'); bg.addColorStop(1, '#130f2e');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 34; i++) {
    const bx = (i * 173.3) % W, by = (i * 97.7 + Math.sin(t * 0.4 + i) * 6 + H) % H;
    ctx.globalAlpha = 0.03 + (i % 5) * 0.012;
    ctx.beginPath(); ctx.arc(bx, by, 1.2 + (i % 4) * 1.2, 0, Math.PI * 2);
    ctx.fillStyle = i % 3 ? '#cfc6ff' : '#ffd166'; ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,209,102,0.18)'; ctx.lineWidth = 1.4;
  rr(7, 7, W - 14, H - 14, 18); ctx.stroke();
  ctx.strokeStyle = 'rgba(160,148,230,0.10)';
  rr(12, 12, W - 24, H - 24, 14); ctx.stroke();
  applyStageFinish(ctx, 0, 0, W, H, levelOf(g).id);
  ctx.save();
  if (shake > 0 && !reducedMotion) ctx.translate((Math.random() - 0.5) * shake * 7, (Math.random() - 0.5) * shake * 5);

  drawHud(t);
  drawPanels(t);
  // Book gutter between the pictures + gilt deco frame around the
  // stage, in the current scene's frame colour.
  drawGutterSpine(ctx, W / 2, PANEL_Y, PANEL_H, gradeFor(levelOf(g).id));
  drawDecoFrame(ctx, 7, 7, W - 14, H - 14, gradeFor(levelOf(g).id), 0.5);
  drawStory(t);
  drawFooter(t);
  drawWordFlies(t);
  drawComboBanner(t);
  if (g.mode === 'title') drawTitle(t);
  if (g.mode === 'play' && t - introAt < 1.9) drawIntro(t);
  if (g.mode === 'clear' || g.mode === 'timeup' || g.mode === 'complete') drawEndCard(t);
  if (showHelp) drawHelp();
  ctx.restore();

  requestAnimationFrame(frame);
}

function drawHud(t) {
  const lv = levelOf(g);
  text('SECOND LOOK', 26, 30, 27, '#ffe9a8', 'left', 900, 'Georgia, serif');
  text(`${lv.name} ${lv.sub}  ·  Level ${g.level + 1} of ${LEVELS.length}`, 27, 56, 14.5, '#b8aee0', 'left', 600);
  // the counter the competition asks for, big and centre-frame
  const total = lv.diffs.length, left = remaining(g);
  pill(452, 10, 376, 54, 'rgba(20,16,48,0.88)', 'rgba(255,209,102,0.42)');
  for (let i = 0; i < total; i++) {
    const cx = 640 + (i - (total - 1) / 2) * 27;
    ctx.beginPath(); ctx.arc(cx, 27, 8, 0, Math.PI * 2);
    if (i < g.found.size) { ctx.fillStyle = '#ffd166'; ctx.fill(); }
    else { ctx.strokeStyle = 'rgba(220,210,255,0.62)'; ctx.lineWidth = 1.9; ctx.stroke(); }
  }
  const endgame = g.mode === 'play' && left > 0 && left <= 3;
  text(left === 0 ? 'ALL FOUND!' : endgame ? `LAST ${left} — FINDS REFUND +5s` : `${left} LEFT TO FIND`,
    640, 52, endgame ? 15 : 16.5, endgame ? '#7ef0c9' : '#ffd166', 'center', 900);
  // score / combo / timer
  text(`SCORE ${g.score.toLocaleString()}`, 1254, 26, 21, '#ffffff', 'right', 900);
  if (g.combo > 1) {
    const pulse = 1 + Math.sin(t * 7) * 0.06;
    ctx.save(); ctx.translate(1254, 52); ctx.scale(pulse, pulse);
    text(`COMBO x${g.combo}`, 0, 0, 17, '#ff9d5c', 'right', 900);
    ctx.restore();
    const cf = Math.max(0, Math.min(1, g.comboTimer / 6));
    rr(1254 - 110, 62, 110, 4, 2); ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
    rr(1254 - 110, 62, 110 * cf, 4, 2); ctx.fillStyle = '#ff9d5c'; ctx.fill();
  } else {
    text(`found ${g.found.size} of ${total}`, 1254, 52, 14.5, '#b8aee0', 'right', 600);
  }
  // timer bar under the HUD
  const frac = Math.max(0, Math.min(1, g.timeLeft / lv.time));
  rr(24, 69, W - 48, 4, 2); ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fill();
  if (frac > 0) {
    rr(24, 69, (W - 48) * frac, 4, 2);
    ctx.fillStyle = g.timeLeft < 15 && g.mode === 'play' ? '#ff6b6b' : '#3ad6b0'; ctx.fill();
  }
  text(fmtTime(g.timeLeft), 852, 37, 20, g.timeLeft < 15 && g.mode === 'play' ? '#ff8a8a' : '#cfe8ff', 'left', 900);
  text('time', 852, 56, 12, '#8f86c0', 'left', 600);
}

function drawPanels(t) {
  const lv = levelOf(g);
  for (let p = 0; p < 2; p++) {
    const pc = panelCanvas[p].getContext('2d');
    drawScene(pc, lv, p === 1, reducedMotion ? 2.35 : t);
    const x = PANEL_X[p];
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8;
    rr(x - 3, PANEL_Y - 3, PANEL_W + 6, PANEL_H + 6, 16);
    ctx.fillStyle = '#0d0a24'; ctx.fill();
    ctx.restore();
    ctx.save();
    rr(x, PANEL_Y, PANEL_W, PANEL_H, 13); ctx.clip();
    ctx.drawImage(panelCanvas[p], x, PANEL_Y);
    if (!noisePattern) noisePattern = ctx.createPattern(noiseCanvas, 'repeat');
    ctx.save();
    ctx.globalAlpha = 0.032;
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = noisePattern;
    ctx.fillRect(x, PANEL_Y, PANEL_W, PANEL_H);
    ctx.restore();
    // Atelier finish + set dressing, identical on both panels: print
    // grade, haze, volumetric light, dust, paper grain, vignette, then
    // edge/sky props. All of it sits under the gold found-rings.
    const finishT = reducedMotion ? 2.35 : t;
    applyAtelierFinish(ctx, x, PANEL_Y, PANEL_W, PANEL_H, lv.id, finishT);
    drawProps(ctx, x, PANEL_Y, PANEL_W, PANEL_H, lv.id, finishT);
    // panel label (hidden on the title screen, where the title band sits)
    if (g.mode !== 'title') pill(x + 12, PANEL_Y + 12, 92, 28, 'rgba(13,10,36,0.72)');
    if (g.mode !== 'title') text(p === 0 ? 'ORIGINAL' : 'CHANGED', x + 58, PANEL_Y + 27, 13, p === 0 ? '#cfe8ff' : '#ffd166', 'center', 900);
    // Found markers: a slim gold ring + check badge on BOTH panels.
    // The ring is drawn ~38% smaller than the (unchanged, generous)
    // hit circle and settles to 45% opacity, so ten stamped rings in
    // the finale read as quiet bookkeeping, not a second picture
    // competing with the differences still hiding.
    for (const diff of lv.diffs) {
      if (!g.found.has(diff.id)) continue;
      const cx = x + diff.x, cy = PANEL_Y + diff.y;
      const pop = effects.find((e) => e.kind === 'ring' && e.diff.id === diff.id);
      const age = pop ? Math.min(1, (t - pop.at) / 0.4) : 1;
      const rad = diff.r * 0.62 * (0.55 + 0.45 * (1 - Math.pow(1 - age, 3)));
      const fresh = pop && (t - pop.at) < 1.4;
      if (fresh) {
        ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,209,102,0.18)';
        ctx.lineWidth = 7; ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.strokeStyle = fresh ? '#ffd166' : 'rgba(255,209,102,0.45)';
      ctx.lineWidth = fresh ? 3.2 : 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.strokeStyle = fresh ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.32)';
      ctx.lineWidth = 1.1; ctx.stroke();
      const bx = cx + rad * 0.72, by = cy - rad * 0.72;
      const br = fresh ? 11 : 9.5;
      ctx.save();
      ctx.globalAlpha = fresh ? 1 : 0.82;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd166'; ctx.fill();
      ctx.strokeStyle = '#8a5f10'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = '#3a2a08'; ctx.lineWidth = 2.8; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(bx - 5, by); ctx.lineTo(bx - 1.2, by + 4.2); ctx.lineTo(bx + 5.8, by - 4.6); ctx.stroke();
      ctx.restore();
    }
    // hint firefly circling its target
    if (g.hintTarget && (g.mode === 'play' || shot)) {
      const diff = lv.diffs.find((d2) => d2.id === g.hintTarget);
      if (diff) {
        const cx = x + diff.x, cy = PANEL_Y + diff.y;
        const hintR = Math.max(27, diff.r * 0.78);
        ctx.save();
        ctx.setLineDash([7, 7]); ctx.lineDashOffset = -t * 26;
        ctx.beginPath(); ctx.arc(cx, cy, hintR, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,205,110,0.95)'; ctx.lineWidth = 2.8; ctx.stroke();
        ctx.restore();
        const a = t * 3.4 + p * 1.7;
        const fx = cx + Math.cos(a) * hintR, fy = cy + Math.sin(a) * hintR;
        const glowG = ctx.createRadialGradient(fx, fy, 0, fx, fy, 26);
        glowG.addColorStop(0, 'rgba(255,214,130,0.95)'); glowG.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glowG; ctx.beginPath(); ctx.arc(fx, fy, 26, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(fx, fy, 5.5, 0, Math.PI * 2); ctx.fillStyle = '#fff3d9'; ctx.fill();
        for (let k = 1; k <= 3; k++) { // amber trail motes orbiting with it
          const ta = a - k * 0.55;
          ctx.globalAlpha = 0.55 - k * 0.14;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(ta) * hintR, cy + Math.sin(ta) * hintR, 3.4 - k * 0.7, 0, Math.PI * 2);
          ctx.fillStyle = '#ffd166'; ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }
    // wrong-click X ripples + found sparks
    for (const e of effects) {
      const age = t - e.at;
      if (e.kind === 'x' && e.panel === p && age < 0.7) {
        const cx = x + e.x, cy = PANEL_Y + e.y, s = 13 + age * 10;
        ctx.globalAlpha = 1 - age / 0.7;
        ctx.strokeStyle = '#ff5c5c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - s, cy - s); ctx.lineTo(cx + s, cy + s);
        ctx.moveTo(cx + s, cy - s); ctx.lineTo(cx - s, cy + s);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (e.kind === 'sparks' && age < 0.95) {
        const cx = x + e.diff.x, cy = PANEL_Y + e.diff.y;
        // twin shockwaves rolling out from the stamp — kept tight and
        // faint so the burst celebrates without washing the picture
        for (const [delay, col] of [[0, '255,209,102'], [0.14, '255,243,217']]) {
          const sa = age - delay;
          if (sa < 0 || sa > 0.55) continue;
          ctx.globalAlpha = (1 - sa / 0.55) * 0.55;
          ctx.beginPath(); ctx.arc(cx, cy, e.diff.r * 0.4 + sa * 135, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${col},1)`; ctx.lineWidth = 3.4 - sa * 4; ctx.stroke();
        }
        // star burst with gravity
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2 + e.diff.x * 0.7;
          const speed = 46 + (i % 5) * 20;
          const px = cx + Math.cos(a) * speed * age;
          const py = cy + Math.sin(a) * speed * age + age * age * 130;
          const sz = (i % 3 === 0 ? 6.5 : 4) * (1 - age / 0.95);
          if (sz <= 0.4) continue;
          ctx.globalAlpha = 1 - age / 0.95;
          ctx.save(); ctx.translate(px, py); ctx.rotate(a + age * 6);
          ctx.fillStyle = i % 3 === 0 ? '#fff3d9' : '#ffd166';
          ctx.beginPath();
          ctx.moveTo(0, -sz); ctx.lineTo(sz * 0.32, -sz * 0.32); ctx.lineTo(sz, 0);
          ctx.lineTo(sz * 0.32, sz * 0.32); ctx.lineTo(0, sz); ctx.lineTo(-sz * 0.32, sz * 0.32);
          ctx.lineTo(-sz, 0); ctx.lineTo(-sz * 0.32, -sz * 0.32); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
    }
    for (const e of effects) {
      if (e.kind !== 'near' || e.panel !== p) continue;
      const age = t - e.at;
      if (age > 0.9) continue;
      ctx.globalAlpha = 1 - age / 0.9;
      ctx.beginPath(); ctx.arc(x + e.x, PANEL_Y + e.y, 12 + age * 30, 0, Math.PI * 2);
      ctx.strokeStyle = '#8be0d4'; ctx.lineWidth = 3; ctx.stroke();
      text('ALMOST!', x + e.x, PANEL_Y + e.y - 30 - age * 14, 15, '#8be0d4', 'center', 900);
      ctx.globalAlpha = 1;
    }
    for (const e of effects) {
      if (e.kind !== 'label' || e.panel !== p) continue;
      const age = t - e.at;
      if (age > 1.7) continue;
      const msg = `${e.diff.label}  +${e.gained}`;
      ctx.font = '800 16px system-ui, sans-serif';
      const wdt = ctx.measureText(msg).width + 30;
      const cx = Math.max(x + wdt / 2 + 6, Math.min(x + PANEL_W - wdt / 2 - 6, x + e.diff.x));
      const cy = Math.max(PANEL_Y + 52, PANEL_Y + e.diff.y - e.diff.r - 30 - age * 22);
      ctx.globalAlpha = age < 0.15 ? age / 0.15 : Math.max(0, 1 - (age - 1.15) / 0.55);
      pill(cx - wdt / 2, cy - 17, wdt, 34, 'rgba(16,12,42,0.92)', 'rgba(255,209,102,0.9)');
      text(msg, cx, cy + 1, 16, '#ffe9a8', 'center', 800);
      ctx.globalAlpha = 1;
    }
    // keyboard reticle
    if (reticle && reticle.panel === p) {
      const cx = x + reticle.x, cy = PANEL_Y + reticle.y;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(cx, cy, 19, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 27, cy); ctx.lineTo(cx - 10, cy); ctx.moveTo(cx + 10, cy); ctx.lineTo(cx + 27, cy);
      ctx.moveTo(cx, cy - 27); ctx.lineTo(cx, cy - 10); ctx.moveTo(cx, cy + 10); ctx.lineTo(cx, cy + 27);
      ctx.stroke();
    }
    ctx.restore();
    rr(x - 5.5, PANEL_Y - 5.5, PANEL_W + 11, PANEL_H + 11, 17);
    ctx.strokeStyle = 'rgba(255,209,102,0.20)'; ctx.lineWidth = 1.4; ctx.stroke();
    rr(x, PANEL_Y, PANEL_W, PANEL_H, 13);
    ctx.strokeStyle = 'rgba(220,210,255,0.32)'; ctx.lineWidth = 1.6; ctx.stroke();
    // editorial framing: inset shadow + art-deco gold corner ornaments,
    // so the pair reads as a bound storybook spread, not two raw canvases
    ctx.save();
    rr(x, PANEL_Y, PANEL_W, PANEL_H, 13); ctx.clip();
    const inset = ctx.createLinearGradient(0, PANEL_Y, 0, PANEL_Y + 46);
    inset.addColorStop(0, 'rgba(8,5,24,0.20)'); inset.addColorStop(1, 'rgba(8,5,24,0)');
    ctx.fillStyle = inset; ctx.fillRect(x, PANEL_Y, PANEL_W, 46);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,209,102,0.42)'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    for (const [cx2, cy2, sx2, sy2] of [
      [x - 5.5, PANEL_Y - 5.5, 1, 1], [x + PANEL_W + 5.5, PANEL_Y - 5.5, -1, 1],
      [x - 5.5, PANEL_Y + PANEL_H + 5.5, 1, -1], [x + PANEL_W + 5.5, PANEL_Y + PANEL_H + 5.5, -1, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx2 + sx2 * 24, cy2); ctx.lineTo(cx2, cy2); ctx.lineTo(cx2, cy2 + sy2 * 24);
      ctx.stroke();
      ctx.save(); ctx.translate(cx2 + sx2 * 11, cy2 + sy2 * 11); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = 'rgba(255,209,102,0.55)'; ctx.fillRect(-2.8, -2.8, 5.6, 5.6); ctx.restore();
    }
  }
  effects = effects.filter((e) => t - e.at < 2.2 || e.kind === 'ring' && t - e.at < 2.4);
  if (lensHeld || lensToggle) drawLens(t); else lensGeom = null;
}

// The signature magnifier: both pictures' same spot, zoomed, side by side
// inside one lens, so a change flickers out at you as your eye crosses.
function drawLens(t) {
  const lv = levelOf(g);
  // panel-local point under the cursor (either panel maps to the same spot)
  let lx = mouse.x - PANEL_X[0], ly = mouse.y - PANEL_Y;
  if (mouse.x > PANEL_X[1]) lx = mouse.x - PANEL_X[1];
  lx = Math.max(0, Math.min(PANEL_W, lx)); ly = Math.max(0, Math.min(PANEL_H, ly));
  const zoom = 1.6, lensW = 404, lensH = 242, half = lensW / 2;
  const cx = Math.max(lensW / 2 + 10, Math.min(W - lensW / 2 - 10, mouse.x));
  const cy = Math.max(PANEL_Y + lensH / 2 + 6, Math.min(PANEL_Y + PANEL_H - lensH / 2 - 6, mouse.y - 130));
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 10;
  rr(cx - lensW / 2, cy - lensH / 2, lensW, lensH, 26);
  ctx.fillStyle = '#0d0a24'; ctx.fill();
  ctx.restore();
  ctx.save();
  rr(cx - lensW / 2, cy - lensH / 2, lensW, lensH, 26); ctx.clip();
  for (let p = 0; p < 2; p++) {
    const srcW = half / zoom, srcH = lensH / zoom;
    const sx = Math.max(0, Math.min(PANEL_W - srcW, lx - srcW / 2));
    const sy = Math.max(0, Math.min(PANEL_H - srcH, ly - srcH / 2));
    ctx.drawImage(panelCanvas[p], sx, sy, srcW, srcH, cx - lensW / 2 + p * half, cy - lensH / 2, half, lensH);
    // markers inside the lens too, same slim settled ring as the panels
    for (const diff of lv.diffs) {
      if (!g.found.has(diff.id)) continue;
      const mx = cx - lensW / 2 + p * half + (diff.x - sx) * zoom;
      const my = cy - lensH / 2 + (diff.y - sy) * zoom;
      ctx.beginPath(); ctx.arc(mx, my, diff.r * 0.62 * zoom, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,209,102,0.75)'; ctx.lineWidth = 2.6; ctx.stroke();
    }
    pill(cx - lensW / 2 + p * half + 10, cy - lensH / 2 + 10, 86, 26, 'rgba(13,10,36,0.75)');
    text(p === 0 ? 'ORIGINAL' : 'CHANGED', cx - lensW / 2 + p * half + 53, cy - lensH / 2 + 24, 12.5,
      p === 0 ? '#cfe8ff' : '#ffd166', 'center', 900);
  }
  ctx.fillStyle = 'rgba(255,209,102,0.9)'; ctx.fillRect(cx - 1.5, cy - lensH / 2, 3, lensH);
  ctx.restore();
  lensGeom = { cx, cy, lensW, lensH, half, zoom, lx, ly };
  rr(cx - lensW / 2, cy - lensH / 2, lensW, lensH, 26);
  ctx.strokeStyle = 'rgba(255,209,102,0.92)'; ctx.lineWidth = 3; ctx.stroke();
  // handle
  ctx.strokeStyle = '#8a5f10'; ctx.lineWidth = 12; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx + lensW / 2 - 26, cy + lensH / 2 - 16);
  ctx.lineTo(cx + lensW / 2 + 34, cy + lensH / 2 + 44); ctx.stroke();
  ctx.strokeStyle = '#c98d2e'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(cx + lensW / 2 - 26, cy + lensH / 2 - 16);
  ctx.lineTo(cx + lensW / 2 + 34, cy + lensH / 2 + 44); ctx.stroke();
  pill(cx - 104, cy - lensH / 2 - 34, 208, 27, 'rgba(16,12,42,0.94)', 'rgba(255,209,102,0.9)');
  text('1.6x COMPARE LENS', cx, cy - lensH / 2 - 20, 14.5, '#ffe9a8', 'center', 900);
}


// The revealed story word flies from the stamped difference down into the
// story bar — the game's thesis, animated: a difference IS a word.
function drawWordFlies(t) {
  for (const e of effects) {
    if (e.kind !== 'wordfly') continue;
    const age = t - e.at;
    // A short, snappy flight: 0.05s to leave the ring, 0.4s in the air
    // with an easeOutBack settle — the word lands like a stamp, it does
    // not drift across the picture asking to be watched.
    if (age < 0.05 || age > 0.62) continue;
    const u = Math.min(1, (age - 0.05) / 0.4);
    const c1 = 1.70158, c3 = c1 + 1;
    const ease = 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
    const sx = PANEL_X[e.panel] + e.diff.x, sy = PANEL_Y + e.diff.y;
    const tx = 640, ty = 687;   // centre of the story strip's text block
    const mx = (sx + tx) / 2, my = Math.min(sy, ty) - 110;
    const px = (1 - ease) * (1 - ease) * sx + 2 * (1 - ease) * ease * mx + ease * ease * tx;
    const py = (1 - ease) * (1 - ease) * sy + 2 * (1 - ease) * ease * my + ease * ease * ty;
    // fading trail
    for (let i = 1; i <= 5; i++) {
      const v = Math.max(0, ease - i * 0.05);
      const qx = (1 - v) * (1 - v) * sx + 2 * (1 - v) * v * mx + v * v * tx;
      const qy = (1 - v) * (1 - v) * sy + 2 * (1 - v) * v * my + v * v * ty;
      ctx.globalAlpha = 0.3 * (1 - i / 6);
      ctx.beginPath(); ctx.arc(qx, qy, 6 - i * 0.7, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd166'; ctx.fill();
    }
    ctx.globalAlpha = u > 0.9 ? 1 - (u - 0.9) / 0.1 : 1;
    ctx.font = '700 18px Georgia, serif';
    const wdt = ctx.measureText(e.diff.word).width + 28;
    ctx.save();
    ctx.shadowColor = 'rgba(255,209,102,0.85)'; ctx.shadowBlur = 13;
    pill(px - wdt / 2, py - 16, wdt, 32, '#ffd166', '#fff3d9');
    ctx.restore();
    text(e.diff.word, px, py + 1, 18, '#3a2a08', 'center', 700, 'Georgia, serif');
    ctx.globalAlpha = 1;
  }
}
let comboBanner = null;   // {combo, at}
function drawComboBanner(t) {
  if (!comboBanner) return;
  const age = t - comboBanner.at;
  if (age > 1.5) { comboBanner = null; return; }
  const pop = age < 0.22 ? 0.6 + 0.4 * (age / 0.22) : 1;
  const alpha = age > 1.1 ? 1 - (age - 1.1) / 0.4 : 1;
  const msg = comboBanner.combo >= 5 ? `COMBO x${comboBanner.combo} — UNSTOPPABLE`
    : comboBanner.combo >= 4 ? `COMBO x${comboBanner.combo} — ON FIRE`
    : `COMBO x${comboBanner.combo} — SHARP EYES`;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(640, 118); ctx.scale(pop, pop);
  ctx.font = '900 27px system-ui, sans-serif';
  const wdt = ctx.measureText(msg).width + 56;
  pill(-wdt / 2, -25, wdt, 50, 'rgba(58,32,8,0.92)', '#ffb84d');
  text(msg, 0, 1, 27, '#ffd9a0', 'center', 900);
  ctx.restore();
}

function drawStory(t) {
  // The story strip is the game's signature, so it gets the room:
  // a taller pill, larger type, lines centred as one quiet block,
  // and blank slots that read as slots at a glance. Decoration is
  // kept to a whisper (see drawStoryFlourish) — words first.
  const y = 626, pillH = 98;
  pill(24, y, W - 48, pillH, 'rgba(20,16,48,0.88)', 'rgba(160,148,230,0.30)');
  drawStoryFlourish(ctx, 24, y, W - 48, pillH, levelOf(g).id, reducedMotion ? 2.35 : t);
  text('THE STORY SO FAR — every difference is a word', 48, y + 15, 11.5, 'rgba(168,154,216,0.85)', 'left', 900);
  const lvTotal = levelOf(g).diffs.length;
  text(`${g.found.size} / ${lvTotal} WORDS REVEALED`, W - 48, y + 15, 11.5, 'rgba(255,209,102,0.9)', 'right', 900);
  const parts = storyParts(g);
  // tokenise into words; story words become capsule slots
  const tokens = [];
  for (const part of parts) {
    if (part.word) tokens.push({ slot: true, word: part.word, found: part.found });
    else for (const w of part.text.split(' ')) if (w) tokens.push({ slot: false, text: w });
  }
  // punctuation hugs the word before it — no floating commas after capsules
  for (let i = tokens.length - 1; i > 0; i--) {
    if (!tokens[i].slot && /^[,.…—]+$/.test(tokens[i].text)) {
      tokens[i - 1].suffix = (tokens[i - 1].suffix ?? '') + tokens[i].text;
      tokens.splice(i, 1);
    }
  }
  // Type size by story length, one step larger than before at every
  // tier; the longest sentences still fit three lines in the pill.
  const storyLen = levelOf(g).story.length;
  const fs = storyLen <= 150 ? 18 : storyLen <= 205 ? 17.5 : 16.5;
  const slotFs = fs - 1;
  const lineStep = fs + 6.5;
  const capH = fs + 9.5;
  const spaceW = 7;
  const maxW = W - 104;
  // First pass: measure and wrap, so the block can be centred.
  for (const tok of tokens) {
    if (tok.slot) {
      ctx.font = `700 ${slotFs}px Georgia, serif`;
      tok.capW = ctx.measureText(tok.found ? tok.word : '······').width + 20;
      tok.suffixW = tok.suffix ? ctx.measureText(tok.suffix).width + 3 : 0;
      tok.wdt = tok.capW + tok.suffixW;
    } else {
      ctx.font = `600 ${fs}px Georgia, serif`;
      tok.wdt = ctx.measureText(tok.text + (tok.suffix ?? '')).width;
    }
  }
  const lines = [[]];
  let lineW = 0;
  for (const tok of tokens) {
    const add = (lines[lines.length - 1].length ? spaceW : 0) + tok.wdt;
    if (lineW + add > maxW && lines[lines.length - 1].length) {
      lines.push([tok]); lineW = tok.wdt;
    } else {
      lines[lines.length - 1].push(tok); lineW += add;
    }
  }
  const blockH = (lines.length - 1) * lineStep;
  let lineY = y + 61 - blockH / 2;   // text block centred under the header
  let firstUnfound = true;
  for (const line of lines) {
    const width = line.reduce((sum, tok) => sum + tok.wdt, 0) + spaceW * (line.length - 1);
    let x = (W - width) / 2;
    for (const tok of line) {
      if (tok.slot) {
        if (tok.found) {
          ctx.save();
          ctx.shadowColor = 'rgba(255,209,102,0.55)'; ctx.shadowBlur = 7;
          pill(x, lineY - capH / 2, tok.capW, capH, '#ffd166');
          ctx.restore();
          text(tok.word, x + tok.capW / 2, lineY + 1, slotFs, '#3a2a08', 'center', 700, 'Georgia, serif');
          if (tok.suffix) text(tok.suffix, x + tok.capW + 2, lineY + 1, fs, '#efeaff', 'left', 600, 'Georgia, serif');
        } else {
          const pulse = firstUnfound && g.found.size === 0 && g.mode === 'play'
            ? 0.55 + 0.45 * Math.sin(t * 3.4) : 0;
          ctx.save();
          ctx.setLineDash([5, 4]);
          rr(x, lineY - capH / 2, tok.capW, capH, capH / 2);
          ctx.fillStyle = 'rgba(40,32,84,0.95)'; ctx.fill();
          ctx.strokeStyle = pulse ? `rgba(255,209,102,${0.45 + pulse * 0.55})` : 'rgba(196,184,250,0.95)';
          ctx.lineWidth = pulse ? 2.6 : 2; ctx.stroke();
          ctx.restore();
          text('······', x + tok.capW / 2, lineY + 1, slotFs, 'rgba(205,194,255,0.95)', 'center', 700, 'Georgia, serif');
          if (tok.suffix) text(tok.suffix, x + tok.capW + 2, lineY + 1, fs, '#efeaff', 'left', 600, 'Georgia, serif');
          firstUnfound = false;
        }
      } else {
        text(tok.text + (tok.suffix ?? ''), x, lineY + 1, fs, '#efeaff', 'left', 600, 'Georgia, serif');
      }
      x += tok.wdt + spaceW;
    }
    lineY += lineStep;
  }
}

function drawFooter(t) {
  const y = 730;
  text('Click a difference in either picture', 26, y + 12, 15, '#cfc6f5', 'left', 700);
  text('Z: magnifier lens (click inside it too) · Arrows + Enter: keyboard', 26, y + 35, 13.5, '#8f86c0', 'left', 600);
  const lanterns = '●'.repeat(Math.max(0, g.hints)) + '○'.repeat(Math.max(0, 3 - g.hints));
  button('hint', 838, y, 196, 44, `HINT  ${lanterns}  (H)`, { size: 16 });
  button('lens', 1046, y, 104, 44, lensToggle ? 'LENS ON' : 'LENS', { size: 15 });
  button('mute', 1160, y, 94, 44, g.muted ? 'SOUND OFF' : 'SOUND', { size: 14 });
}

function drawTitle(t) {
  // A soft dark band across the sky so the title reads crisply while the
  // live attract demo — boat, pier lantern, lighthouse — stays visible.
  const band = ctx.createLinearGradient(0, 78, 0, 232);
  band.addColorStop(0, 'rgba(13,10,36,0)');
  band.addColorStop(0.24, 'rgba(13,10,36,0.42)');
  band.addColorStop(0.78, 'rgba(13,10,36,0.42)');
  band.addColorStop(1, 'rgba(13,10,36,0)');
  ctx.fillStyle = band; ctx.fillRect(24, 78, W - 48, 154);
  // title fireflies: gold motes drifting up through the band, same
  // deterministic paths every frame (frozen in screenshot poses)
  for (let i = 0; i < 12; i++) {
    const fx = 120 + ((i * 173.3 + Math.sin(t * 0.7 + i * 2.2) * 26) % 1040);
    const fy = 246 - ((i * 61.7 + t * (7 + (i % 4) * 3)) % 168);
    const tw = 0.5 + 0.5 * Math.sin(t * 2.8 + i * 2.6);
    ctx.save();
    ctx.globalAlpha = 0.08 + tw * 0.3;
    const fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, 9 + tw * 7);
    fg.addColorStop(0, 'rgba(255,224,150,0.95)'); fg.addColorStop(1, 'rgba(255,224,150,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(fx, fy, 9 + tw * 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.shadowColor = 'rgba(10,6,30,0.9)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 3;
  const tg = ctx.createLinearGradient(0, 92, 0, 148);
  tg.addColorStop(0, '#fff6d8'); tg.addColorStop(0.55, '#ffe9a8'); tg.addColorStop(1, '#f2b04e');
  ctx.font = '900 56px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = tg; ctx.fillText('SECOND LOOK', 640, 122);
  text('Two pictures. One of them is lying.', 640, 174, 21, '#ffffff', 'center', 700, 'Georgia, serif');
  text('Spot the visual twist. Recover the missing word.', 640, 202, 17, '#efeaff', 'center', 700, 'Georgia, serif');
  ctx.restore();
  // gold rule with a centre diamond under the subtitle
  ctx.strokeStyle = 'rgba(255,209,102,0.6)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(470, 150); ctx.lineTo(618, 150);
  ctx.moveTo(662, 150); ctx.lineTo(810, 150); ctx.stroke();
  ctx.save(); ctx.translate(640, 150); ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ffd166'; ctx.fillRect(-5.5, -5.5, 11, 11); ctx.restore();
  // causal demo arc: once the attract demo stamps the pier lantern, a
  // dashed gold thread runs from the ring down to its story capsule —
  // picture difference -> recovered word, readable in one frozen frame
  if (g.found.has('pier-lantern')) {
    const ax = PANEL_X[1] + 382, ay = PANEL_Y + 356;
    const bx = 822, by = 634;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,209,102,0.9)'; ctx.lineWidth = 2.6;
    ctx.setLineDash([7, 7]); ctx.lineDashOffset = -t * 30;
    ctx.shadowColor = 'rgba(255,190,80,0.8)'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(ax, ay + 26);
    ctx.quadraticCurveTo(ax + 130, 556, bx, by); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.moveTo(bx, by + 12); ctx.lineTo(bx - 8, by - 4); ctx.lineTo(bx + 8, by - 4);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.shadowColor = 'rgba(255,180,60,0.5)'; ctx.shadowBlur = 18 + Math.sin(t * 3) * 6;
  button('start', 510, 446, 260, 56, '▶  START LOOKING', { primary: true, size: 20 });
  ctx.restore();
  const starsTotal = totalStars(records, LEVEL_IDS);
  const subLine = '6 scenes · magnifier lens · hint firefly · combos & stars'
    + (starsTotal > 0 ? ` · ★ ${starsTotal} / ${LEVELS.length * 3}` : '')
    + (bestScore > 0 ? ` · best ${bestScore.toLocaleString()}` : '');
  ctx.font = '700 15px system-ui, sans-serif';
  const subW = ctx.measureText(subLine).width + 36;
  pill(640 - subW / 2, 512, subW, 28, 'rgba(16,12,42,0.72)');
  text(subLine, 640, 527, 15, '#cfc6f5', 'center', 700);
  const dots = ['#e8765a', '#84ffbe', '#f2b04e', '#d94f3a', '#3ad6d0', '#ff8fa3'];
  LEVELS.forEach((lv, i) => {
    const cx = 640 + (i - 2.5) * 112;
    const rec = records[lv.id];
    button(`level-${i}`, cx - 50, 548, 100, 52, '', { size: 14 });
    ctx.beginPath(); ctx.arc(cx - 38, 562, 4.6, 0, Math.PI * 2);
    ctx.fillStyle = dots[i]; ctx.fill();
    text(`${i + 1}. ${lv.name.split(' ')[0]}`, cx + 4, 563, 14, '#efeaff', 'center', 800);
    // earned stars + best score ride on the button: the chase, in frame
    for (let s = 0; s < 3; s++) {
      drawStar(cx - 30 + s * 17, 584, 7.5, !!rec && s < rec.stars);
    }
    text(rec ? rec.best.toLocaleString() : '—', cx + 33, 585, 11.5,
      rec ? '#ffd166' : 'rgba(180,168,240,0.6)', 'center', 800);
  });
}

function drawIntro(t) {
  // Seamless ribbon: names the scene while the player is already looking.
  const lv = levelOf(g);
  const age = t - introAt;
  const a = Math.min(1, age / 0.25, Math.max(0, (1.9 - age) / 0.45));
  ctx.globalAlpha = a;
  pill(340, 92, 600, 58, 'rgba(16,12,42,0.92)', 'rgba(255,209,102,0.85)');
  text(`LEVEL ${g.level + 1} · ${lv.name.toUpperCase()} ${lv.sub.toUpperCase()}`, 640, 112, 19, '#ffe9a8', 'center', 900);
  text(`${lv.seedLine}  Find ${lv.diffs.length} differences.`, 640, 136, 15.5, '#efeaff', 'center', 600, 'Georgia, serif');
  ctx.globalAlpha = 1;
  drawHookLine(ctx, 640, 172, lv.id, a * 0.95);
}

function drawEndCard(t) {
  const lv = levelOf(g);
  ctx.fillStyle = 'rgba(10,8,30,0.45)'; ctx.fillRect(0, PANEL_Y, W, PANEL_H);
  rr(330, 190, 620, 404, 24); ctx.fillStyle = 'rgba(16,12,42,0.96)'; ctx.fill();
  rr(330, 190, 620, 404, 24); ctx.strokeStyle = 'rgba(255,209,102,0.9)'; ctx.lineWidth = 2.6; ctx.stroke();
  if (g.mode === 'complete') {
    text('EVERY STORY TOLD', 640, 244, 40, '#ffe9a8', 'center', 900, 'Georgia, serif');
    text(`You found all ${g.totalFound} differences across six scenes.`, 640, 282, 18, '#efeaff', 'center', 600);
  } else if (g.mode === 'clear') {
    text('SCENE COMPLETE', 640, 244, 40, '#ffe9a8', 'center', 900, 'Georgia, serif');
  } else {
    text('TIME UP', 640, 248, 40, '#ff9d8a', 'center', 900, 'Georgia, serif');
    text(`${remaining(g)} difference${remaining(g) === 1 ? '' : 's'} still hiding in ${lv.name}.`, 640, 292, 18, '#efeaff', 'center', 600);
  }
  if (g.mode === 'clear' || g.mode === 'complete') {
    // stars stamp in one by one, each with an overshoot pop
    const age = Math.max(0, t - endCardAt);
    for (let i = 0; i < 3; i++) {
      const local = age - 0.25 - i * 0.32;
      const u = reducedMotion ? 1 : Math.max(0, Math.min(1, local / 0.34));
      const pop = u <= 0 ? 0.2 : 1 + Math.sin(u * Math.PI) * 0.55 * (1 - u * 0.4);
      drawStar(640 + (i - 1) * 62, g.mode === 'complete' ? 322 : 302, 25,
        i < g.stars, pop, u <= 0 ? 0.25 : 1);
    }
    if (lastRecord?.isNewBest && age > 1.15) {
      const pulse = 1 + Math.sin(t * 6) * 0.05;
      ctx.save(); ctx.translate(640, g.mode === 'complete' ? 356 : 336); ctx.scale(pulse, pulse);
      pill(-86, -15, 172, 30, '#ffd166', '#fff3d9');
      text('★ NEW BEST ★', 0, 1, 15, '#3a2a08', 'center', 900);
      ctx.restore();
    }
  }
  // completed / partial story, wrapped
  ctx.font = 'italic 600 18px Georgia, serif';
  const story = g.mode === 'timeup' ? null : storyComplete(g);
  if (story) {
    const words = story.split(' ');
    let line = '', ly = g.mode === 'complete' ? 392 : 368;
    for (const w of words) {
      if (ctx.measureText(`${line} ${w}`).width > 540) {
        text(line, 640, ly, 18, '#cfc6f5', 'center', 600, 'Georgia, serif'); ly += 25; line = w;
      } else line = line ? `${line} ${w}` : w;
    }
    text(line, 640, ly, 18, '#cfc6f5', 'center', 600, 'Georgia, serif');
  }
  if (g.mode === 'clear' || g.mode === 'complete') {
    // Editor's verdict stamp + the scene's moral, storybook layer.
    const tier = gradeForRun({
      accuracy: accuracy(g), timeLeftFrac: g.timeLeft / lv.time,
      hintsUsed: g.hintsUsedLevel, wrong: g.wrong,
    });
    drawGradeStamp(ctx, 868, 262, 46, tier, Math.max(0, t - endCardAt - 0.55));
    text(`— ${storyFor(lv.id).moral} —`, 640, 440, 13, '#a89ad8', 'center', 700, 'Georgia, serif');
  }
  text(`Score ${g.score.toLocaleString()}   ·   Accuracy ${accuracy(g)}%${g.bonus ? `   ·   Time bonus +${g.bonus}` : ''}${g.perfectBonus ? `   ·   PERFECT +${g.perfectBonus}` : ''}`,
    640, 462, 17, '#ffd166', 'center', 800);
  if (g.mode === 'clear' || g.mode === 'complete') {
    const rec = records[lv.id];
    const total = totalStars(records, LEVEL_IDS);
    text(g.mode === 'complete'
      ? `★ ${total} / ${LEVELS.length * 3} stars · ${clearedScenes(records, LEVEL_IDS)} of ${LEVELS.length} scenes cleared · scene best ${rec ? rec.best.toLocaleString() : g.levelScore.toLocaleString()}`
      : `Scene best ${rec ? rec.best.toLocaleString() : g.levelScore.toLocaleString()}   ·   ★ ${total} / ${LEVELS.length * 3} stars in all`,
      640, 488, 15, '#b8aee0', 'center', 700);
  }
  if (g.mode === 'clear') button('next', 500, 510, 280, 54, `NEXT: ${LEVELS[g.level + 1].name.toUpperCase()} ▶`, { primary: true, size: 17 });
  else if (g.mode === 'timeup') button('retry', 500, 510, 280, 54, '↻  TRY AGAIN', { primary: true, size: 19 });
  else button('again', 500, 510, 280, 54, '↻  PLAY AGAIN', { primary: true, size: 19 });
  button('menu', 806, 510, 110, 54, 'MENU', { size: 15 });
}

function drawHelp() {
  rr(290, 112, 700, 520, 24); ctx.fillStyle = 'rgba(16,12,42,0.97)'; ctx.fill();
  rr(290, 112, 700, 520, 24); ctx.strokeStyle = 'rgba(255,209,102,0.85)'; ctx.lineWidth = 2.4; ctx.stroke();
  text('HOW TO PLAY', 640, 156, 34, '#ffe9a8', 'center', 900, 'Georgia, serif');
  const lines = [
    'The right picture has quietly changed. Click each difference',
    'in EITHER picture — a gold ring stamps both, and a word of',
    'the story below is revealed.',
    '',
    'Wrong click: −50 points, −3 seconds, combo lost.',
    'Find differences quickly to build a combo up to x5.',
    'Last 3 differences: each find refunds +5 seconds.',
    'Clear a scene with no wrong clicks for a +250 perfect bonus.',
    'Stars: finish / ≥80% accuracy / no hint + a fifth of the clock left.',
    'Best stars and score per scene are saved — chase all 18 stars.',
    'Press Z (or hold the right mouse button) for the magnifier lens:',
    'it shows the same spot in both pictures, zoomed, side by side —',
    'and you can click a difference right inside the lens.',
    'H (or the HINT button) sends a firefly to circle one hiding',
    'difference. Clearing a scene earns a hint back.',
    'Keyboard: arrow keys move the reticle, Enter clicks,',
    'Tab switches picture, M mutes.',
  ];
  lines.forEach((line, i) => text(line, 640, 196 + i * 23, 17, '#efeaff', 'center', 600));
  button('close-help', 540, 578, 200, 44, 'GOT IT', { primary: true, size: 18 });
}

/* ---------------- input ---------------- */
function toGame(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) / rect.width * W,
    y: (ev.clientY - rect.top) / rect.height * H,
  };
}
function panelAt(x, y) {
  if (y < PANEL_Y || y > PANEL_Y + PANEL_H) return null;
  for (let p = 0; p < 2; p++) {
    if (x >= PANEL_X[p] && x <= PANEL_X[p] + PANEL_W) {
      return { panel: p, x: x - PANEL_X[p], y: y - PANEL_Y };
    }
  }
  return null;
}
function doClick(x, y) {
  const hit = panelAt(x, y);
  if (!hit) return;
  const ev = clickAt(g, hit.panel, hit.x, hit.y);
  const t = now();
  if (ev.type === 'found') {
    effects.push({ kind: 'ring', diff: ev.diff, at: t }, { kind: 'sparks', diff: ev.diff, at: t }, { kind: 'label', diff: ev.diff, gained: ev.gained, panel: hit.panel, at: t }, { kind: 'wordfly', diff: ev.diff, panel: hit.panel, at: t });
    if (ev.combo >= 3) comboBanner = { combo: ev.combo, at: t };
    audio.sfxFound(ev.combo);
    announce(`Found: ${ev.diff.label}. ${remaining(g)} left.`);
    if (g.mode === 'clear' || g.mode === 'complete') {
      audio.sfxClear(); saveBest(); recordClear();
      announce(`Scene complete. ${g.stars} of 3 stars.${lastRecord?.isNewBest ? ' New best score.' : ''}`);
    }
  } else if (ev.type === 'wrong') {
    effects.push({ kind: 'x', panel: hit.panel, x: hit.x, y: hit.y, at: t });
    shake = 1;
    audio.sfxWrong();
    announce(`Not a difference. ${remaining(g)} left.`);
  } else if (ev.type === 'already') {
    audio.sfxClick();
  } else if (ev.type === 'near') {
    effects.push({ kind: 'near', panel: hit.panel, x: hit.x, y: hit.y, at: t });
    audio.sfxClick();
    announce('Almost! A difference is right there.');
  } else if (ev.type === 'wrong-cooldown') {
    effects.push({ kind: 'x', panel: hit.panel, x: hit.x, y: hit.y, at: t });
  }
}
function pressButton(id) {
  audio.ensureAudio(); audio.sfxClick();
  if (id === 'start') startRun(0);
  else if (id.startsWith('level-')) startRun(Number(id.slice(6)));
  else if (id === 'next') { nextLevel(g); beginPlay(g); introAt = now(); effects = []; audio.sfxWhoosh(); audio.startPad(levelOf(g).id); soundscape.start(levelOf(g).id); }
  else if (id === 'retry') { const lv = g.level; startLevel(g, lv); beginPlay(g); introAt = now(); effects = []; audio.startPad(levelOf(g).id); soundscape.start(levelOf(g).id); }
  else if (id === 'again') startRun(0);
  else if (id === 'menu') { audio.stopPad(); soundscape.stop(); resetAttract(); }
  else if (id === 'hint') doHint();
  else if (id === 'lens') lensToggle = !lensToggle;
  else if (id === 'mute') { g.muted = !g.muted; audio.setMuted(g.muted); soundscape.setMuted(g.muted); }
  else if (id === 'close-help') showHelp = false;
}
function doHint() {
  const diff = useHint(g);
  if (diff) { audio.sfxHint(); announce(`The firefly is circling a difference. ${whisperFor(levelOf(g).id, g.hintsUsedLevel)}`); }
}
canvas.addEventListener('pointermove', (ev) => { const p = toGame(ev); mouse.x = p.x; mouse.y = p.y; });
canvas.addEventListener('pointerdown', (ev) => {
  const p = toGame(ev); mouse.x = p.x; mouse.y = p.y;
  audio.ensureAudio();
  if (ev.button === 2) { lensHeld = true; return; }
  if (ev.button !== 0) return;
  const btn = [...buttons].reverse().find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (btn) { pressButton(btn.id); return; }
  if (g.mode === 'title') {
    const hit = panelAt(p.x, p.y);
    startRun(0);
    if (hit) doClick(p.x, p.y);
    return;
  }
  if (g.mode === 'play') {
    if (lensGeom && Math.abs(p.x - lensGeom.cx) <= lensGeom.lensW / 2
        && Math.abs(p.y - lensGeom.cy) <= lensGeom.lensH / 2) {
      const side = p.x < lensGeom.cx ? 0 : 1;
      const srcW = lensGeom.half / lensGeom.zoom, srcH = lensGeom.lensH / lensGeom.zoom;
      const sx = Math.max(0, Math.min(PANEL_W - srcW, lensGeom.lx - srcW / 2));
      const sy = Math.max(0, Math.min(PANEL_H - srcH, lensGeom.ly - srcH / 2));
      const localX = sx + (p.x - (lensGeom.cx - lensGeom.lensW / 2 + side * lensGeom.half)) / lensGeom.zoom;
      const localY = sy + (p.y - (lensGeom.cy - lensGeom.lensH / 2)) / lensGeom.zoom;
      doClick(PANEL_X[side] + localX, PANEL_Y + localY);
      return;
    }
    doClick(p.x, p.y);
  }
});
window.addEventListener('pointerup', () => { lensHeld = false; });
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'z' && !ev.repeat) lensToggle = !lensToggle;
  else if (k === 'h') { audio.ensureAudio(); doHint(); }
  else if (k === 'm') { g.muted = !g.muted; audio.setMuted(g.muted); soundscape.setMuted(g.muted); }
  else if (k === '?') showHelp = !showHelp;
  else if (k === ' ' || k === 'enter') {
    ev.preventDefault(); audio.ensureAudio();
    if (g.mode === 'title') startRun(0);
    else if (g.mode === 'play' && reticle) doClick(PANEL_X[reticle.panel] + reticle.x, PANEL_Y + reticle.y);
    else if (g.mode === 'clear') pressButton('next');
    else if (g.mode === 'timeup') pressButton('retry');
    else if (g.mode === 'complete') pressButton('again');
  } else if (k === 'tab') {
    ev.preventDefault();
    reticle = reticle || { panel: 0, x: PANEL_W / 2, y: PANEL_H / 2 };
    reticle.panel = 1 - reticle.panel;
  } else if (k.startsWith('arrow')) {
    ev.preventDefault();
    reticle = reticle || { panel: 0, x: PANEL_W / 2, y: PANEL_H / 2 };
    const step = ev.shiftKey ? 42 : 16;
    if (k === 'arrowleft') reticle.x -= step;
    if (k === 'arrowright') reticle.x += step;
    if (k === 'arrowup') reticle.y -= step;
    if (k === 'arrowdown') reticle.y += step;
    reticle.x = Math.max(8, Math.min(PANEL_W - 8, reticle.x));
    reticle.y = Math.max(8, Math.min(PANEL_H - 8, reticle.y));
    mouse.x = PANEL_X[reticle.panel] + reticle.x;
    mouse.y = PANEL_Y + reticle.y;
  }
});


function fit() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fit);
fit();
requestAnimationFrame(frame);
