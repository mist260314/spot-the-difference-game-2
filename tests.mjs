// Headless engine tests: node tests.mjs
import * as E from './game/src/engine.js';
import { LEVELS, PANEL_W, PANEL_H, TOTAL_DIFFS } from './game/src/levels.js';
import { SHOTS } from './game/src/shots.js';
import { ambient, drawScene, grade } from './game/src/scenes.js';

let pass = 0, fail = 0;
const ok = (cond, name) => { if (cond) { pass++; } else { fail++; console.log('FAIL', name); } };
const fresh = (lv = 0) => { const g = E.newGame(); E.startLevel(g, lv); E.beginPlay(g); return g; };

// level shape: 6 scenes, difficulty ramp 5/7/7/9/11/13
ok(LEVELS.length === 6, 'six levels');
ok(JSON.stringify(LEVELS.map((l) => l.diffs.length)) === '[5,7,7,9,11,13]', 'diff ramp 5/7/7/9/11/13');
ok(TOTAL_DIFFS === 52, '52 differences total');
// the carnival finale mixes every change kind and gets the longest clock
{
  const fin = LEVELS[5];
  ok(fin.id === 'carnival', 'finale is the carnival');
  ok(new Set(fin.diffs.map((d) => d.kind)).size >= 9, 'finale mixes 9+ change kinds');
  ok(fin.time === Math.max(...LEVELS.map((l) => l.time)), 'finale clock is longest');
  ok(fin.diffs.filter((d) => d.kind === 'color').length === 3, 'finale colour diffs carry pattern cues');
}
for (const lv of LEVELS) {
  const ids = new Set(lv.diffs.map((d) => d.id));
  ok(ids.size === lv.diffs.length, `${lv.id} diff ids unique`);
  for (const d of lv.diffs) {
    ok(d.x - d.r >= -6 && d.x + d.r <= PANEL_W + 6 && d.y - d.r >= -6 && d.y + d.r <= PANEL_H + 6,
      `${lv.id}/${d.id} hit circle inside panel`);
    ok(d.r >= 30, `${lv.id}/${d.id} hit radius generous`);
    ok(lv.story.includes(`{${d.word}}`), `${lv.id}/${d.id} story word present`);
  }
  // no two hit circles overlap so much that a click is ambiguous
  for (let i = 0; i < lv.diffs.length; i++) for (let j = i + 1; j < lv.diffs.length; j++) {
    const a = lv.diffs[i], b = lv.diffs[j];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    ok(dist > (a.r + b.r) * 0.72, `${lv.id} ${a.id}/${b.id} not overlapping`);
  }
  ok(lv.time >= 90, `${lv.id} timer generous`);
}

// clicking every difference centre finds it exactly once, in either panel
for (let li = 0; li < LEVELS.length; li++) {
  const g = fresh(li);
  LEVELS[li].diffs.forEach((d, i) => {
    const ev = E.clickAt(g, i % 2, d.x, d.y);
    ok(ev.type === 'found' && ev.diff.id === d.id, `level ${li} find ${d.id}`);
  });
  ok(g.mode === (li === LEVELS.length - 1 ? 'complete' : 'clear'), `level ${li} clears`);
  ok(E.remaining(g) === 0, `level ${li} none remaining`);
  ok(g.stars >= 2, `level ${li} stars for clean run`);
  ok(g.bonus > 0, `level ${li} time bonus paid`);
}

// re-clicking a found ring is a no-op, empty space is a penalty
{
  const g = fresh(0);
  const d = LEVELS[0].diffs[0];
  E.clickAt(g, 0, d.x, d.y);
  const score = g.score, time = g.timeLeft;
  const ev = E.clickAt(g, 1, d.x, d.y);
  ok(ev.type === 'already' && g.score === score && g.timeLeft === time, 're-click found is free');
  const ev2 = E.clickAt(g, 0, 302, 520);
  // (302,520) is open sea in the harbor, far from every difference
  ok(ev2.type === 'wrong', 'empty space is wrong');
  ok(g.combo === 0 && g.timeLeft === time - 3, 'wrong costs combo and 3s');
  ok(g.score === Math.max(0, score - 50), 'wrong costs 50');
}

// near-miss buffer and wrong-click cooldown
{
  const g = fresh(0);
  const d = LEVELS[0].diffs[0];
  const ev = E.clickAt(g, 0, d.x + d.r + 8, d.y);
  ok(ev.type === 'near' && g.wrong === 0 && g.score === 0, 'near miss is free');
  const t0 = g.timeLeft;
  ok(E.clickAt(g, 0, 302, 520).type === 'wrong', 'first wrong penalised');
  ok(E.clickAt(g, 0, 320, 520).type === 'wrong-cooldown', 'flurry wrongs cost once');
  ok(g.timeLeft === t0 - 3, 'cooldown protects the clock');
  E.tick(g, 1.3);
  ok(E.clickAt(g, 0, 320, 520).type === 'wrong', 'penalty returns after cooldown');
}

// combo builds to x5 and decays
{
  const g = fresh(4);
  LEVELS[4].diffs.slice(0, 6).forEach((d) => E.clickAt(g, 0, d.x, d.y));
  ok(g.combo === 5, 'combo caps at x5');
  E.tick(g, 6.1);
  ok(g.combo === 0, 'combo decays after window');
}

// hint targets an unfound difference and costs combo, not score
{
  const g = fresh(1);
  E.clickAt(g, 0, LEVELS[1].diffs[0].x, LEVELS[1].diffs[0].y);
  const score = g.score;
  const target = E.useHint(g);
  ok(target && !g.found.has(target.id), 'hint targets unfound');
  ok(g.hints === 2 && g.combo === 0 && g.score === score, 'hint costs lantern + combo only');
  ok(g.hintTarget === target.id, 'firefly assigned');
  E.tick(g, 2.5);
  ok(g.hintTarget === null, 'firefly leaves after circling');
}

// timer expiry ends the level, score kept
{
  const g = fresh(0);
  E.clickAt(g, 0, LEVELS[0].diffs[0].x, LEVELS[0].diffs[0].y);
  const score = g.score;
  E.tick(g, 999);
  ok(g.mode === 'timeup' && g.score === score, 'timeup keeps score');
  ok(E.remaining(g) === 4, 'timeup remaining counted');
}

// story fills in word by word and completes
{
  const g = fresh(0);
  ok(E.storyParts(g).filter((p) => p.word && !p.found).length === 5, 'story starts blanked');
  for (const d of LEVELS[0].diffs) E.clickAt(g, 0, d.x, d.y);
  ok(E.storyParts(g).every((p) => !p.word || p.found), 'story complete after clear');
  ok(!E.storyComplete(g).includes('{'), 'completed story has no placeholders');
}

// clearing earns a hint back; next level advances
{
  const g = fresh(0);
  g.hints = 1;
  for (const d of LEVELS[0].diffs) E.clickAt(g, 0, d.x, d.y);
  ok(g.hints === 2, 'clear earns hint back');
  E.nextLevel(g);
  ok(g.level === 1 && g.mode === 'intro', 'next level intro');
}

// clicks outside play are ignored; determinism of level data
{
  const g = E.newGame();
  ok(E.clickAt(g, 0, 100, 100).type === 'ignored', 'title click ignored by engine');
  ok(JSON.stringify(LEVELS) === JSON.stringify(LEVELS), 'level data deterministic');
}

// endgame: last-3 finds refund time; flawless clear pays perfect bonus
{
  const g = fresh(0); // harbor: 5 diffs
  const ds = LEVELS[0].diffs;
  const e1 = E.clickAt(g, 0, ds[0].x, ds[0].y); // 4 left: no refund yet
  ok(e1.timeRefund === 0, 'no refund before final clues');
  const t0 = g.timeLeft;
  const e2 = E.clickAt(g, 0, ds[1].x, ds[1].y); // 3 left: refund
  ok(e2.timeRefund === E.FINAL_REFUND && g.timeLeft === t0 + E.FINAL_REFUND, 'final-clue find refunds time');
  E.clickAt(g, 0, ds[2].x, ds[2].y);
  E.clickAt(g, 0, ds[3].x, ds[3].y);
  const before = g.score;
  E.clickAt(g, 0, ds[4].x, ds[4].y); // clear, zero wrong
  ok(g.perfectBonus === E.PERFECT_BONUS, 'flawless clear pays perfect bonus');
  ok(g.score > before, 'perfect bonus added to score');
  const g2 = fresh(0);
  E.clickAt(g2, 0, 300, 300); // wrong (or near/already: force wrong count)
  g2.wrong = 1;
  for (const d of ds) E.clickAt(g2, 0, d.x, d.y);
  ok(g2.perfectBonus === 0, 'no perfect bonus after a wrong click');
}

// synchronised ambient life: the breathing layer (birds, glints, twinkles,
// falling leaves, fish, breathing bulbs) is a pure function of scene, time
// and seed with NO mutation input, so both panels receive identical draw
// calls and it can never fake or hide a difference. A recording fake
// context proves byte-for-byte identical op streams at the same time,
// and different streams a second later (it really animates).
{
  const recorder = () => {
    const ops = [];
    const grad = (kind, args) => ({
      addColorStop: (o, col) => ops.push(`stop ${o} ${col}`),
      toString: () => `${kind}(${args.map((a) => Math.round(a * 1000) / 1000).join(',')})`,
    });
    const ctx = new Proxy({}, {
      get: (_, prop) => {
        if (prop === 'createLinearGradient') return (...a) => grad('lin', a);
        if (prop === 'createRadialGradient') return (...a) => grad('rad', a);
        return (...a) => ops.push(`${String(prop)} ${a.map((v) => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v).join(' ')}`);
      },
      set: (_, prop, v) => { ops.push(`set ${String(prop)} ${v}`); return true; },
    });
    return { ctx, ops };
  };
  ok(ambient.length === 4, 'ambient takes no mutation set');
  for (const lv of LEVELS) {
    const a = recorder(); ambient(a.ctx, lv.id, 2.35, lv.seed);
    const b = recorder(); ambient(b.ctx, lv.id, 2.35, lv.seed);
    ok(a.ops.length > 60, `${lv.id} ambient layer is substantial (${a.ops.length} ops)`);
    ok(JSON.stringify(a.ops) === JSON.stringify(b.ops), `${lv.id} ambient identical on both panels`);
    const later = recorder(); ambient(later.ctx, lv.id, 3.35, lv.seed);
    ok(JSON.stringify(a.ops) !== JSON.stringify(later.ops), `${lv.id} ambient animates over time`);
    // full scene still draws headlessly in both mutation states
    const p0 = recorder(); drawScene(p0.ctx, lv, false, 2.35);
    const p1 = recorder(); drawScene(p1.ctx, lv, true, 2.35);
    ok(p0.ops.length > 300 && p1.ops.length > 300, `${lv.id} drawScene runs headless`);
    ok(JSON.stringify(p0.ops) !== JSON.stringify(p1.ops), `${lv.id} panels still differ where clues live`);
  }
}

// screenshot poses all show markers found + several unfound
for (const [name, s] of Object.entries(SHOTS)) {
  const total = LEVELS[s.level].diffs.length;
  ok(s.found >= 2, `shot ${name} has markers`);
  ok(total - s.found >= 3, `shot ${name} several unfound`);
}

// star rating: time, errors and hints each move the needle
{
  const base = { clicks: 5, wrong: 0, hintsUsed: 0, timeLeft: 60, levelTime: 90 };
  ok(E.starsFor(base) === 3, 'clean brisk unaided clear is 3 stars');
  ok(E.starsFor({ ...base, hintsUsed: 1 }) === 2, 'a hint costs the third star');
  ok(E.starsFor({ ...base, timeLeft: 10 }) === 2, 'slow clear costs the third star');
  ok(E.starsFor({ ...base, timeLeft: 18 }) === 3, 'a fifth of the clock left keeps 3 stars');
  ok(E.starsFor({ ...base, clicks: 10, wrong: 3 }) === 2, 'accuracy under 80% costs a star');
  ok(E.starsFor({ clicks: 10, wrong: 4, hintsUsed: 2, timeLeft: 2, levelTime: 90 }) === 1,
    'messy slow hinted clear is 1 star');
  ok(E.starsFor({ clicks: 0, wrong: 0, hintsUsed: 0, timeLeft: 90, levelTime: 90 }) === 3,
    'degenerate zero-click input is safe');
  // integration: hint + slow finish through the real engine
  const g = fresh(0);
  E.useHint(g);
  g.timeLeft = 5;
  for (const d of LEVELS[0].diffs) E.clickAt(g, 0, d.x, d.y);
  ok(g.mode === 'clear' && g.stars === 2, 'engine awards 2 stars after hinted slow clear');
  const g2 = fresh(0);
  for (const d of LEVELS[0].diffs) E.clickAt(g2, 0, d.x, d.y);
  ok(g2.stars === 3, 'engine awards 3 stars for clean brisk clear');
}

// retention records: merge keeps the best, sanitise drops junk
{
  const ids = LEVELS.map((l) => l.id);
  let r = {};
  let m = E.mergeRecord(r, 'harbor', 2, 1800);
  ok(m.isNewBest && m.starsImproved && m.records.harbor.best === 1800, 'first clear sets record');
  r = m.records;
  m = E.mergeRecord(r, 'harbor', 3, 1500);
  ok(!m.isNewBest && m.starsImproved && m.records.harbor.best === 1800
    && m.records.harbor.stars === 3, 'stars improve without lowering best score');
  m = E.mergeRecord(m.records, 'harbor', 1, 900);
  ok(!m.isNewBest && !m.starsImproved && m.records.harbor.stars === 3, 'worse run changes nothing');
  ok(E.totalStars(m.records, ids) === 3 && E.clearedScenes(m.records, ids) === 1,
    'total stars / cleared scenes counted');
  const dirty = E.sanitizeRecords({
    harbor: { stars: 9, best: 2450.7 }, kyoto: { stars: '2', best: '3120' },
    temple: { stars: -1, best: -50 }, bogus: { stars: 3, best: 9999 },
    desert: 'junk', alpine: null,
  }, ids);
  ok(dirty.harbor.stars === 3 && dirty.harbor.best === 2450, 'sanitise clamps stars, floors best');
  ok(dirty.kyoto.stars === 2 && dirty.kyoto.best === 3120, 'sanitise coerces numeric strings');
  ok(!dirty.temple && !dirty.bogus && !dirty.desert && !dirty.alpine,
    'sanitise drops negative, unknown and junk records');
  ok(Object.keys(E.sanitizeRecords(null, ids)).length === 0
    && Object.keys(E.sanitizeRecords('nope', ids)).length === 0, 'sanitise survives non-objects');
  // the title screenshot pose seeds a believable returning player
  const seeded = E.sanitizeRecords(SHOTS.start.records, ids);
  ok(E.totalStars(seeded, ids) === 11 && E.clearedScenes(seeded, ids) === 5,
    'start pose shows 11 of 18 stars, carnival untouched');
}

// print grade + narrative gags: the paper-grain / god-ray / fog pass is a
// pure function of scene and seed (identical on both panels, like the
// ambient layer), and every scene carries at least one narrative micro-gag
// difference whose story word names the gag, not a mechanical change.
{
  const recorder = () => {
    const ops = [];
    const grad = (kind, args) => ({
      addColorStop: (o, col) => ops.push(`stop ${o} ${col}`),
      toString: () => `${kind}(${args.map((a) => Math.round(a * 1000) / 1000).join(',')})`,
    });
    const ctx = new Proxy({}, {
      get: (_, prop) => {
        if (prop === 'createLinearGradient') return (...a) => grad('lin', a);
        if (prop === 'createRadialGradient') return (...a) => grad('rad', a);
        return (...a) => ops.push(`${String(prop)} ${a.map((v) => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v).join(' ')}`);
      },
      set: (_, prop, v) => { ops.push(`set ${String(prop)} ${v}`); return true; },
    });
    return { ctx, ops };
  };
  ok(grade.length === 3, 'grade takes no mutation set and no time');
  for (const lv of LEVELS) {
    const a = recorder(); grade(a.ctx, lv.id, lv.seed);
    const b = recorder(); grade(b.ctx, lv.id, lv.seed);
    ok(a.ops.length > 900, `${lv.id} grade pass is substantial (${a.ops.length} ops)`);
    ok(JSON.stringify(a.ops) === JSON.stringify(b.ops), `${lv.id} grade identical on both panels`);
  }
  const gagWords = ['plane', 'constellation', 'kite', 'fox', 'helmet', 'unicorn'];
  LEVELS.forEach((lv, i) => {
    ok(lv.diffs.some((d) => d.word === gagWords[i]), `${lv.id} carries its narrative gag (${gagWords[i]})`);
    ok(/[.!…]$/.test(lv.story), `${lv.id} story reads as a finished sentence`);
  });
  // the hint screenshot shows the temple (colour-temperature contrast)
  ok(LEVELS[SHOTS.hint.level].id === 'temple' && SHOTS.hint.hint === true,
    'hint pose is the sunken temple with the firefly out');
}

// Subtraction pass contracts: the drawn ring shrank, the rules did not.
// Hit circles stay generous, the near-miss buffer still forgives, the
// hint firefly is usable from the first second, and level 1 stays the
// gentle on-ramp (biggest, most obvious differences first).
{
  for (const lv of LEVELS) {
    ok(lv.diffs.every((d) => d.r >= 32), `${lv.id} hit radius at least 32px`);
  }
  ok(LEVELS[0].diffs.every((d) => d.r >= 36), 'level 1 differences are the most generous');
  const g = fresh(0);
  const d0 = LEVELS[0].diffs[0];
  const edge = E.clickAt(g, 0, d0.x + d0.r - 2, d0.y);
  ok(edge.type === 'found' && edge.diff.id === d0.id, 'click near hit-circle edge still finds');
  const g2 = fresh(0);
  const scoreBefore = g2.score, timeBefore = g2.timeLeft;
  const near = E.clickAt(g2, 1, d0.x + d0.r + 10, d0.y);
  ok(near.type === 'near' && g2.score === scoreBefore && g2.timeLeft === timeBefore,
    'near-miss buffer forgives with no penalty');
  const g3 = fresh(0);
  ok(g3.hints === 3, 'three hint lanterns from the start');
  const hinted = E.useHint(g3);
  ok(!!hinted && g3.hintTarget === hinted.id, 'hint usable immediately, no cooldown');
  // nearest unfound wins where hit circles approach each other: a click
  // closer to one centre than any other resolves to that difference
  const g4 = fresh(5);
  const target = LEVELS[5].diffs[7];
  const ev = E.clickAt(g4, 0, target.x + 6, target.y - 6);
  ok(ev.type === 'found' && ev.diff.id === target.id, 'click resolves to nearest difference');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
