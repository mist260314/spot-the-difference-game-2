// SECOND LOOK — pure game logic. No DOM, no canvas: the renderer feeds it
// clicks and seconds, it answers with events. That split is what lets the
// headless tests play whole levels and prove the rules.
import { LEVELS, PANEL_W, PANEL_H } from './levels.js';

export const COMBO_WINDOW = 6;      // seconds to keep a combo alive
export const WRONG_TIME = 3;        // seconds a wrong click costs
export const WRONG_SCORE = 50;
export const BASE_SCORE = 100;
export const TIME_BONUS = 10;       // per second left on a clear
export const FINAL_CLUES = 3;       // endgame: this many left or fewer…
export const FINAL_REFUND = 5;      // …and each find refunds seconds
export const PERFECT_BONUS = 250;   // clear with zero wrong clicks

export function newGame() {
  return {
    mode: 'title',            // title | intro | play | clear | timeup | complete
    level: 0,
    score: 0,
    hints: 3,
    muted: false,
    shuffleSeed: 0,
    // per-level state, filled by startLevel
    found: new Set(),
    timeLeft: 0,
    combo: 0,
    comboTimer: 0,
    clicks: 0,
    wrong: 0,
    hintsUsedLevel: 0,
    hintTarget: null,         // diff id the firefly is circling
    hintTimer: 0,
    lastEvent: null,          // {type, diff?, x, y, panel, at}
    lastWrongAt: -99,
    stars: 0,
    levelScore: 0,
    totalFound: 0,
    elapsed: 0,
  };
}

export function levelOf(g) { return LEVELS[g.level]; }
export function remaining(g) { return levelOf(g).diffs.length - g.found.size; }

export function startLevel(g, index) {
  g.level = Math.max(0, Math.min(LEVELS.length - 1, index));
  const lv = levelOf(g);
  g.mode = 'intro';
  g.found = new Set();
  g.timeLeft = lv.time;
  g.combo = 0; g.comboTimer = 0;
  g.clicks = 0; g.wrong = 0; g.hintsUsedLevel = 0;
  g.hintTarget = null; g.hintTimer = 0;
  g.levelScore = 0; g.stars = 0; g.perfectBonus = 0;
  g.lastEvent = { type: 'intro', level: g.level };
  return g;
}

export function beginPlay(g) {
  if (g.mode === 'intro') { g.mode = 'play'; g.lastEvent = { type: 'begin' }; }
  return g;
}

// Click in panel-local coordinates. Either panel counts: the difference is
// the same place in both pictures, which is the whole point of the genre.
export function clickAt(g, panel, x, y) {
  if (g.mode !== 'play') return { type: 'ignored' };
  if (x < 0 || y < 0 || x > PANEL_W || y > PANEL_H) return { type: 'ignored' };
  g.clicks++;
  const lv = levelOf(g);
  // Nearest unfound difference whose generous hit circle contains the click.
  let best = null, bestDist = Infinity;
  for (const diff of lv.diffs) {
    if (g.found.has(diff.id)) continue;
    const dist = Math.hypot(x - diff.x, y - diff.y);
    if (dist <= diff.r && dist < bestDist) { best = diff; bestDist = dist; }
  }
  if (best) {
    g.found.add(best.id);
    g.totalFound++;
    g.combo = Math.min(5, g.combo + 1);
    g.comboTimer = COMBO_WINDOW;
    const gained = BASE_SCORE * g.combo;
    g.score += gained; g.levelScore += gained;
    // Endgame escalation: once only the final clues remain, every find
    // claws time back — the last differences are the smallest, so the
    // clock stops being the enemy and the hunt itself pays for time.
    const leftAfter = lv.diffs.length - g.found.size;
    const timeRefund = leftAfter > 0 && leftAfter <= FINAL_CLUES ? FINAL_REFUND : 0;
    if (timeRefund) g.timeLeft += timeRefund;
    if (g.hintTarget === best.id) { g.hintTarget = null; g.hintTimer = 0; }
    const ev = { type: 'found', diff: best, panel, x: best.x, y: best.y, gained, combo: g.combo, timeRefund };
    g.lastEvent = ev;
    if (g.found.size === lv.diffs.length) finishLevel(g, true);
    return ev;
  }
  // Clicking an already-found difference is a gentle no-op, not a penalty:
  // punishing a player for re-tapping a gold ring teaches nothing.
  for (const diff of lv.diffs) {
    if (g.found.has(diff.id) && Math.hypot(x - diff.x, y - diff.y) <= diff.r) {
      const ev = { type: 'already', diff, panel, x, y };
      g.lastEvent = ev;
      return ev;
    }
  }
  // Near-miss buffer: clicking just outside a difference's ring is
  // "almost!", never a penalty — thin objects (a cat's tail, a gull's
  // wing) should not punish a player who clearly saw the right place.
  for (const diff of lv.diffs) {
    if (!g.found.has(diff.id) && Math.hypot(x - diff.x, y - diff.y) <= diff.r + 16) {
      const ev = { type: 'near', diff, panel, x, y };
      g.lastEvent = ev;
      return ev;
    }
  }
  // Penalty cooldown: a flurry of mistaken clicks costs once, not per tap.
  if (g.elapsed - g.lastWrongAt < 1.2) {
    const ev = { type: 'wrong-cooldown', panel, x, y };
    g.lastEvent = ev;
    return ev;
  }
  g.lastWrongAt = g.elapsed;
  g.wrong++;
  g.combo = 0; g.comboTimer = 0;
  g.score = Math.max(0, g.score - WRONG_SCORE);
  g.levelScore = Math.max(0, g.levelScore - WRONG_SCORE);
  g.timeLeft = Math.max(0, g.timeLeft - WRONG_TIME);
  const ev = { type: 'wrong', panel, x, y };
  g.lastEvent = ev;
  if (g.timeLeft <= 0) finishLevel(g, false);
  return ev;
}

export function useHint(g) {
  if (g.mode !== 'play' || g.hints <= 0) return null;
  const unfound = levelOf(g).diffs.filter((diff) => !g.found.has(diff.id));
  if (!unfound.length) return null;
  // The firefly prefers the difference the player has had longest to miss:
  // the one farthest from every found ring, so it genuinely helps.
  let best = unfound[0], bestScore = -1;
  for (const diff of unfound) {
    let nearest = 999;
    for (const id of g.found) {
      const f = levelOf(g).diffs.find((o) => o.id === id);
      nearest = Math.min(nearest, Math.hypot(diff.x - f.x, diff.y - f.y));
    }
    if (nearest > bestScore) { bestScore = nearest; best = diff; }
  }
  g.hints--; g.hintsUsedLevel++;
  g.combo = 0; g.comboTimer = 0;   // a hint costs the combo, never the score
  g.hintTarget = best.id; g.hintTimer = 2.4;
  g.lastEvent = { type: 'hint', diff: best };
  return best;
}

export function tick(g, dt) {
  g.elapsed += dt;
  if (g.hintTimer > 0) {
    g.hintTimer -= dt;
    if (g.hintTimer <= 0) g.hintTarget = null;
  }
  if (g.mode !== 'play') return g;
  if (g.comboTimer > 0) {
    g.comboTimer -= dt;
    if (g.comboTimer <= 0) g.combo = 0;
  }
  g.timeLeft -= dt;
  if (g.timeLeft <= 0) { g.timeLeft = 0; finishLevel(g, false); }
  return g;
}

function finishLevel(g, cleared) {
  const lv = levelOf(g);
  if (cleared) {
    const bonus = Math.ceil(g.timeLeft) * TIME_BONUS;
    g.score += bonus; g.levelScore += bonus;
    g.bonus = bonus;
    // A flawless scene — not one wrong click — pays a perfect bonus on
    // top of the time bonus, so careful looking beats frantic clicking.
    g.perfectBonus = g.wrong === 0 ? PERFECT_BONUS : 0;
    g.score += g.perfectBonus; g.levelScore += g.perfectBonus;
    const accuracy = g.clicks ? (g.clicks - g.wrong) / g.clicks : 1;
    g.stars = starsFor({
      clicks: g.clicks, wrong: g.wrong, hintsUsed: g.hintsUsedLevel,
      timeLeft: g.timeLeft, levelTime: lv.time,
    });
    g.hints = Math.min(5, g.hints + 1);   // clearing earns a lantern back
    g.mode = g.level === LEVELS.length - 1 ? 'complete' : 'clear';
  } else {
    g.bonus = 0; g.stars = 0;
    g.mode = 'timeup';
  }
  g.lastEvent = { type: cleared ? 'clear' : 'timeup', level: g.level, stars: g.stars };
  return g;
}

export function nextLevel(g) {
  if (g.level < LEVELS.length - 1) return startLevel(g, g.level + 1);
  g.mode = 'complete';
  return g;
}

export function accuracy(g) {
  return g.clicks ? Math.round(((g.clicks - g.wrong) / g.clicks) * 100) : 100;
}

// Star rating for a cleared scene, 1–3: one for finishing, one for
// careful looking (≥80% of clicks were real differences), and one for
// doing it unaided and briskly (no hint spent, at least a fifth of the
// clock still in hand). Time, errors and hints each move the needle, so
// replaying a scene always has a concrete star left to chase.
export const STAR_ACCURACY = 0.8;
export const STAR_TIME_LEFT = 0.2;
export function starsFor({ clicks, wrong, hintsUsed, timeLeft, levelTime }) {
  const acc = clicks ? (clicks - wrong) / clicks : 1;
  return 1
    + (acc >= STAR_ACCURACY ? 1 : 0)
    + (hintsUsed === 0 && levelTime > 0 && timeLeft >= levelTime * STAR_TIME_LEFT ? 1 : 0);
}

// Retention records: per-scene best stars and best level score, kept by
// the renderer in localStorage. The merge/sanitise logic lives here, pure
// and tested, so a corrupt or hand-edited save can never break the title
// screen — unknown scenes, out-of-range stars and junk scores are dropped.
export function sanitizeRecords(raw, levelIds) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const id of levelIds) {
    const r = raw[id];
    if (!r || typeof r !== 'object') continue;
    const stars = Math.max(0, Math.min(3, Math.floor(Number(r.stars) || 0)));
    const best = Math.max(0, Math.floor(Number(r.best) || 0));
    if (stars > 0 || best > 0) out[id] = { stars, best };
  }
  return out;
}

export function mergeRecord(records, levelId, stars, levelScore) {
  const prev = records[levelId] ?? { stars: 0, best: 0 };
  const next = {
    stars: Math.max(prev.stars, Math.max(0, Math.min(3, stars))),
    best: Math.max(prev.best, Math.max(0, Math.floor(levelScore))),
  };
  return {
    records: { ...records, [levelId]: next },
    prev,
    isNewBest: next.best > prev.best,
    starsImproved: next.stars > prev.stars,
  };
}

export function totalStars(records, levelIds) {
  return levelIds.reduce((sum, id) => sum + (records[id]?.stars ?? 0), 0);
}

export function clearedScenes(records, levelIds) {
  return levelIds.filter((id) => (records[id]?.stars ?? 0) > 0).length;
}

// The story strip: found words in place, unfound words as blanks. This is
// the game's signature — every difference is a word reality rewrote.
export function storyParts(g) {
  const lv = levelOf(g);
  const byWord = new Map(lv.diffs.map((diff) => [diff.word, diff]));
  return lv.story.split(/(\{[a-z]+\})/).map((part) => {
    const m = part.match(/^\{([a-z]+)\}$/);
    if (!m) return { text: part, word: null, found: true };
    const diff = byWord.get(m[1]);
    const found = diff ? g.found.has(diff.id) : false;
    return { text: found ? m[1] : '·····', word: m[1], found };
  });
}

export function storyComplete(g) {
  return levelOf(g).story.replace(/\{([a-z]+)\}/g, '$1');
}
