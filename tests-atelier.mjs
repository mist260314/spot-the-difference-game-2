// SECOND LOOK — tests for the atelier / props / storybook /
// soundscapes layer. Run: node tests-atelier.mjs
//
// These pin the contracts the rescue upgrade depends on:
//   * every palette entry is a real colour with sane alphas,
//   * every prop anchor sits in a safe zone (sky / edges / fg corners)
//     so set dressing can never mask or fake a difference,
//   * drawing is deterministic: the same (level, t) produces the same
//     sequence of canvas calls on both panels (symmetry),
//   * story copy is complete for all six scenes,
//   * grade tiers and word-flight geometry behave at the edges,
//   * soundscapes degrade to silence without an AudioContext.
import {
  GRADES, GRADE_IDS, gradeFor, validateGrades, clamp01, lerp,
  smoothstep, easeOutCubic, hash01, hexToRgb, rgbToHex, mixColor,
  rgba, luminance, isValidHex, moteField, drawDustMotes,
  drawGradeWash, drawHaze, drawVolumetric, drawVignette,
  drawDecoFrame, drawGutterSpine, applyAtelierFinish, makePaperTile,
} from './game/src/atelier.js';
import {
  PROPS, PROP_NAMES, PROP_LAYOUT, layoutFor, drawProps,
  isSafeAnchor, validateLayouts,
} from './game/src/props.js';
import {
  MICRO_STORIES, STORY_IDS, storyFor, whisperFor, validateStories,
  GRADE_TIERS, gradeForRun, PATTERN_MARKS, patternMark,
  drawPatternBadge, drawWordCapsule, drawBlankSlot, wordFlyPoint,
  drawFlyTrail, drawStoryFlourish, drawGradeStamp, stampScale,
  stampAlpha, wrapText, drawEpilogue, drawHookLine,
} from './game/src/storybook.js';
import {
  SOUNDSCAPES, SOUNDSCAPE_IDS, soundscapeFor, validateSoundscapes,
  makeScheduler, nextInterval, pickNote, createSoundscapeEngine,
} from './game/src/soundscapes.js';

let passed = 0;
let failed = 0;
const failures = [];

function check(name, cond) {
  if (cond) {
    passed++;
  } else {
    failed++;
    failures.push(name);
    console.error(`FAIL: ${name}`);
  }
}

function approx(a, b, eps = 1e-6) {
  return Math.abs(a - b) <= eps;
}

// A recording mock 2d context: every method logs its name + args so
// two draw passes can be diffed for exact symmetry. Gradients return
// objects with addColorStop; measureText approximates Georgia widths.
function mockCtx() {
  const calls = [];
  const gradient = () => ({
    addColorStop: (...a) => calls.push(['addColorStop', ...a]),
  });
  const ctx = { calls };
  const methods = [
    'save', 'restore', 'beginPath', 'closePath', 'moveTo', 'lineTo',
    'quadraticCurveTo', 'bezierCurveTo', 'arc', 'ellipse', 'rect',
    'clip', 'fill', 'stroke', 'fillRect', 'strokeRect', 'fillText',
    'translate', 'rotate', 'scale', 'setLineDash', 'drawImage',
  ];
  for (const m of methods) {
    ctx[m] = (...a) => calls.push([m, ...a.map((v) => (
      typeof v === 'number' ? Math.round(v * 1000) / 1000 : v))]);
  }
  ctx.createLinearGradient = (...a) => { calls.push(['linGrad', ...a]); return gradient(); };
  ctx.createRadialGradient = (...a) => { calls.push(['radGrad', ...a]); return gradient(); };
  ctx.createPattern = () => ({});
  ctx.measureText = (s) => ({ width: String(s).length * 7.5 });
  return ctx;
}

const LEVEL_IDS = ['harbor', 'alpine', 'desert', 'kyoto', 'temple', 'carnival'];

// --- atelier: pure helpers -------------------------------------------
check('clamp01 floors', clamp01(-2) === 0);
check('clamp01 caps', clamp01(5) === 1);
check('clamp01 NaN safe', clamp01(NaN) === 0);
check('lerp midpoint', lerp(10, 20, 0.5) === 15);
check('lerp clamps u', lerp(10, 20, 9) === 20);
check('smoothstep ends', smoothstep(0, 1, 0) === 0 && smoothstep(0, 1, 1) === 1);
check('smoothstep midpoint', approx(smoothstep(0, 1, 0.5), 0.5));
check('easeOutCubic ends', easeOutCubic(0) === 0 && easeOutCubic(1) === 1);
check('easeOutCubic fast start', easeOutCubic(0.5) > 0.8);
check('hash01 deterministic', hash01(42) === hash01(42));
check('hash01 in range', [1, 7, 99, 12345].every((n) => hash01(n) >= 0 && hash01(n) < 1));
check('hash01 varies', hash01(1) !== hash01(2));
check('hexToRgb parses', (() => {
  const c = hexToRgb('#ffd166');
  return c.r === 255 && c.g === 209 && c.b === 102;
})());
check('hexToRgb rejects junk to black', hexToRgb('nope').r === 0);
check('rgbToHex roundtrip', rgbToHex(255, 209, 102) === '#ffd166');
check('mixColor midpoint is grey', mixColor('#000000', '#ffffff', 0.5) === '#808080');
check('rgba formats', rgba('#ffd166', 0.5) === 'rgba(255,209,102,0.500)');
check('luminance white > black', luminance('#ffffff') > luminance('#000000'));
check('isValidHex', isValidHex('#a1b2c3') && !isValidHex('red') && !isValidHex('#12345'));

// --- atelier: grade table ---------------------------------------------
check('six grades', GRADE_IDS.length === 6);
check('grades cover all levels', LEVEL_IDS.every((id) => GRADES[id]));
check('grade table valid', validateGrades().length === 0);
check('gradeFor fallback', gradeFor('nowhere') === GRADES.harbor);
check('each beam treatment distinct-ish',
  new Set(Object.values(GRADES).map((g) => g.beam)).size === 6);
check('moteField deterministic',
  JSON.stringify(moteField(10, 5)) === JSON.stringify(moteField(10, 5)));
check('makePaperTile null in node', makePaperTile() === null);

// --- atelier: drawing never throws + symmetric ------------------------
for (const id of LEVEL_IDS) {
  const a = mockCtx();
  const b = mockCtx();
  let threw = false;
  try {
    applyAtelierFinish(a, 24, 78, 604, 540, id, 2.35);
    applyAtelierFinish(b, 652, 78, 604, 540, id, 2.35);
  } catch (err) {
    threw = true;
    console.error(err);
  }
  check(`atelier finish ${id} draws`, !threw && a.calls.length > 40);
  // Symmetry: identical call sequence once the x offset is removed.
  const norm = (calls, dx) => JSON.stringify(calls.map(([m, ...args]) => [
    m, ...args.map((v) => (typeof v === 'number' ? Math.round((v - dx) * 1000) / 1000 : v)),
  ]));
  // x-offsets appear in many arg positions, so compare shape instead:
  // same methods in same order, same string args (colours/alphas).
  const shape = (calls) => JSON.stringify(calls.map(([m, ...args]) => [
    m, ...args.filter((v) => typeof v === 'string'),
  ]));
  check(`atelier finish ${id} symmetric shape`, shape(a.calls) === shape(b.calls));
  check(`atelier finish ${id} same call count`, a.calls.length === b.calls.length);
  void norm;
}
{
  const ctx = mockCtx();
  drawDecoFrame(ctx, 7, 7, 1266, 786, gradeFor('carnival'), 0.8);
  drawGutterSpine(ctx, 640, 78, 540, gradeFor('kyoto'));
  drawVignette(ctx, 0, 0, 604, 540, 0.3);
  drawGradeWash(ctx, 0, 0, 604, 540, gradeFor('desert'));
  drawHaze(ctx, 0, 0, 604, 540, gradeFor('temple'), 1.2);
  drawVolumetric(ctx, 0, 0, 604, 540, gradeFor('alpine'), 1.2);
  drawDustMotes(ctx, 0, 0, 604, 540, gradeFor('harbor'), 1.2);
  check('atelier ornaments draw', ctx.calls.length > 60);
}

// --- props: registry, safe zones, symmetry ----------------------------
check('at least 18 props', PROP_NAMES.length >= 18);
check('layouts valid (safe zones etc)', validateLayouts().length === 0);
check('every level has dressing',
  LEVEL_IDS.every((id) => layoutFor(id).length >= 6));
check('safe anchor: sky', isSafeAnchor(0.5, 0.1));
check('safe anchor: left edge', isSafeAnchor(0.05, 0.5));
check('safe anchor: right edge', isSafeAnchor(0.95, 0.5));
check('safe anchor: fg corner', isSafeAnchor(0.1, 0.95));
check('unsafe anchor: centre', !isSafeAnchor(0.5, 0.5));
check('unsafe anchor: lower centre', !isSafeAnchor(0.5, 0.85));
for (const name of PROP_NAMES) {
  const ctx = mockCtx();
  let threw = false;
  try {
    PROPS[name](ctx, 300, 200, 90, '#e8b45a', 2.35, 1);
    PROPS[name](ctx, 300, 200, 60, '#7ef0c9', 5.1, 2);
  } catch (err) {
    threw = true;
    console.error(name, err);
  }
  check(`prop ${name} draws at two scales`, !threw && ctx.calls.length > 5);
}
for (const id of LEVEL_IDS) {
  const a = mockCtx();
  const b = mockCtx();
  const n1 = drawProps(a, 24, 78, 604, 540, id, 2.35);
  const n2 = drawProps(b, 652, 78, 604, 540, id, 2.35);
  check(`props ${id} count stable`, n1 === n2 && n1 === PROP_LAYOUT[id].length);
  const shape = (calls) => JSON.stringify(calls.map(([m, ...args]) => [
    m, ...args.filter((v) => typeof v === 'string'),
  ]));
  check(`props ${id} symmetric`, shape(a.calls) === shape(b.calls)
    && a.calls.length === b.calls.length);
}
{
  // Determinism across time calls with same t (screenshot freeze).
  const a = mockCtx();
  const b = mockCtx();
  drawProps(a, 0, 0, 604, 540, 'carnival', 2.35);
  drawProps(b, 0, 0, 604, 540, 'carnival', 2.35);
  check('props deterministic at fixed t',
    JSON.stringify(a.calls) === JSON.stringify(b.calls));
}

// --- storybook: copy ---------------------------------------------------
check('six micro-stories', STORY_IDS.length === 6);
check('stories complete', validateStories().length === 0);
check('storyFor fallback', storyFor('nowhere') === MICRO_STORIES.harbor);
check('whisper rotates', whisperFor('harbor', 0) !== whisperFor('harbor', 1));
check('whisper wraps', whisperFor('harbor', 3) === whisperFor('harbor', 0));
check('hooks withhold (no spoiler words)',
  LEVEL_IDS.every((id) => !/click|difference is|answer/i.test(storyFor(id).hook)));

// --- storybook: grades --------------------------------------------------
check('five grade tiers', GRADE_TIERS.length === 5);
check('perfect run is S', gradeForRun({
  accuracy: 100, timeLeftFrac: 0.6, hintsUsed: 0, wrong: 0,
}).grade === 'S');
check('rough run is low', ['C', 'D'].includes(gradeForRun({
  accuracy: 40, timeLeftFrac: 0.02, hintsUsed: 3, wrong: 6,
}).grade));
check('grade score in range', (() => {
  const g = gradeForRun({ accuracy: 75, timeLeftFrac: 0.3, hintsUsed: 1, wrong: 2 });
  return g.score >= 0 && g.score <= 1;
})());
check('hints cost grade', gradeForRun({ accuracy: 90, timeLeftFrac: 0.4, hintsUsed: 0, wrong: 0 }).score
  > gradeForRun({ accuracy: 90, timeLeftFrac: 0.4, hintsUsed: 3, wrong: 0 }).score);
check('gradeForRun empty input safe', Boolean(gradeForRun().grade));

// --- storybook: pattern marks (colour-blind double encoding) -----------
check('five pattern marks', Object.keys(PATTERN_MARKS).length === 5);
check('marks have distinct shapes',
  new Set(Object.values(PATTERN_MARKS).map((m) => m.shape)).size === 5);
check('marks have distinct patterns',
  new Set(Object.values(PATTERN_MARKS).map((m) => m.pattern)).size === 5);
check('patternMark fallback', patternMark('bogus') === PATTERN_MARKS.found);
for (const kind of Object.keys(PATTERN_MARKS)) {
  const ctx = mockCtx();
  drawPatternBadge(ctx, 50, 50, 16, kind);
  check(`badge ${kind} draws`, ctx.calls.length > 8);
}

// --- storybook: capsules, flight, stamp, epilogue ----------------------
{
  const ctx = mockCtx();
  drawWordCapsule(ctx, 10, 10, 120, 30, 'lantern');
  drawBlankSlot(ctx, 10, 50, 120, 30, { pulse: 0.8 });
  drawStoryFlourish(ctx, 24, 632, 1232, 86, 'kyoto', 2.35);
  drawHookLine(ctx, 640, 172, 'temple', 0.9);
  check('capsule/blank/flourish/hook draw', ctx.calls.length > 20);
}
{
  const from = { x: 200, y: 300 };
  const to = { x: 700, y: 660 };
  const start = wordFlyPoint(from, to, 0);
  const mid = wordFlyPoint(from, to, 0.5);
  const end = wordFlyPoint(from, to, 1);
  check('fly starts at source', approx(start.x, 200, 0.01) && approx(start.y, 300, 0.01));
  check('fly ends at slot', approx(end.x, 700, 0.01) && approx(end.y, 660, 0.01));
  check('fly arcs above the straight line',
    wordFlyPoint(from, to, 0.2).y < from.y + (to.y - from.y) * 0.488);
  check('fly scale swells mid-flight', mid.scale > 1.1);
  check('fly alpha fades at ends', start.alpha === 0 && end.alpha === 0 && mid.alpha === 1);
  const ctx = mockCtx();
  drawFlyTrail(ctx, from, to, 0.7);
  check('fly trail draws', ctx.calls.length > 10);
}
check('stamp scale overshoots then rests',
  stampScale(0) > 1 && stampScale(0.5) === 1 && stampScale(2) === 1);
check('stamp alpha ramps', stampAlpha(0) === 0 && stampAlpha(1) === 1);
{
  const ctx = mockCtx();
  drawGradeStamp(ctx, 868, 262, 46, GRADE_TIERS[0], 1.2);
  check('grade stamp draws', ctx.calls.length > 30);
  const early = mockCtx();
  drawGradeStamp(early, 868, 262, 46, GRADE_TIERS[0], 0);
  check('grade stamp hidden before landing', early.calls.length === 0);
}
{
  const ctx = mockCtx();
  ctx.font = '14px Georgia';
  const lines = wrapText(ctx, 'one two three four five six seven eight', 90);
  check('wrapText wraps', lines.length >= 2);
  check('wrapText keeps words', lines.join(' ') === 'one two three four five six seven eight');
  const used = drawEpilogue(ctx, 640, 420, 540, 'carnival');
  check('epilogue draws with height', used > 30 && ctx.calls.length > 5);
}

// --- soundscapes ---------------------------------------------------------
check('six soundscapes', SOUNDSCAPE_IDS.length === 6);
check('soundscapes valid', validateSoundscapes().length === 0);
check('soundscapeFor fallback', soundscapeFor('nowhere') === SOUNDSCAPES.harbor);
check('each scene sounds different',
  new Set(Object.values(SOUNDSCAPES).map((s) => s.name)).size === 6);
{
  const randA = makeScheduler(99);
  const randB = makeScheduler(99);
  check('scheduler deterministic', randA() === randB() && randA() === randB());
  const rand = makeScheduler(7);
  const vals = Array.from({ length: 50 }, () => nextInterval([2, 5], rand));
  check('intervals in range', vals.every((v) => v >= 2 && v <= 5));
  const notes = Array.from({ length: 50 }, () => pickNote([440, 550], rand));
  check('picked notes from scale', notes.every((n) => n === 440 || n === 550));
}
{
  // No AudioContext in Node: every entry point must stay silent-safe.
  const engine = createSoundscapeEngine();
  let threw = false;
  let started = true;
  try {
    started = engine.start('harbor');
    engine.setMuted(true);
    engine.setMuted(false);
    engine.stop();
  } catch {
    threw = true;
  }
  check('soundscape engine safe without AudioContext', !threw && started === false);
  check('engine muted flag', engine.isMuted() === false);
}

// --- subtraction pass: ornament stays quiet ----------------------------
// The finish layer must never shout over the clues: dust motes, deco
// gilt and story flourishes all cap their alpha well below the gold
// markers, and the grade table's grain/vignette stay gentle.
{
  const alphasOf = (ctx) => {
    const out = [];
    for (const [m, ...args] of ctx.calls) {
      for (const v of args) {
        if (typeof v === 'string') {
          const mm = v.match(/rgba\(\d+,\d+,\d+,([0-9.]+)\)/);
          if (mm) out.push(Number(mm[1]));
        }
      }
      void m;
    }
    return out;
  };
  // property sets (fillStyle/strokeStyle) are plain fields on the mock,
  // so wrap it in a proxy that records style assignments too
  const styleRecorder = () => {
    const inner = mockCtx();
    const styles = [];
    const ctx = new Proxy(inner, {
      set: (obj, prop, v) => {
        if ((prop === 'fillStyle' || prop === 'strokeStyle') && typeof v === 'string') styles.push(v);
        obj[prop] = v;
        return true;
      },
      get: (obj, prop) => obj[prop],
    });
    return { ctx, styles };
  };
  const styleAlphas = (styles) => styles
    .map((v) => v.match(/rgba\(\d+,\d+,\d+,([0-9.]+)\)/))
    .filter(Boolean).map((mm) => Number(mm[1]));
  {
    const { ctx, styles } = styleRecorder();
    drawDustMotes(ctx, 0, 0, 604, 540, gradeFor('carnival'), 2.35);
    const a = styleAlphas(styles);
    check('dust motes stay faint (alpha <= 0.22)', a.length > 0 && Math.max(...a) <= 0.22);
    check('dust mote count is sparse', ctx.calls.filter(([m]) => m === 'arc').length <= 30);
  }
  {
    const { ctx, styles } = styleRecorder();
    drawDecoFrame(ctx, 7, 7, 1266, 786, gradeFor('carnival'), 0.5);
    drawGutterSpine(ctx, 640, 78, 540, gradeFor('kyoto'));
    const a = styleAlphas(styles);
    check('deco gilt stays quiet (alpha <= 0.72)', a.length > 0 && Math.max(...a) <= 0.72);
  }
  {
    const { ctx, styles } = styleRecorder();
    drawStoryFlourish(ctx, 24, 626, 1232, 98, 'kyoto', 2.35);
    const a = styleAlphas(styles);
    check('story flourish whispers (alpha <= 0.46)', a.length > 0 && Math.max(...a) <= 0.46);
  }
  check('grade grain stays gentle', GRADE_IDS.every((id) => GRADES[id].grain <= 0.04));
  check('grade vignette stays gentle', GRADE_IDS.every((id) => GRADES[id].vignette <= 0.32));
  check('grade haze stays gentle', GRADE_IDS.every((id) => GRADES[id].hazeAlpha <= 0.16));
  void alphasOf;
}

console.log(`tests-atelier: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  console.error(`failures: ${failures.join('; ')}`);
  process.exit(1);
}
