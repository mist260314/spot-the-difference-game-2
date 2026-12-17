// SECOND LOOK — screenshot poses (?shot=...&seed=1). Every pose is a real
// game state reached through the engine: two near-identical pictures side
// by side, gold markers on the differences found, several still unfound,
// and the counter of how many remain — exactly what the competition asks
// the screenshots to show.
export const SHOTS = {
  // Title over Lantern Harbor; the attract demo has found two, three
  // remain, and the scene buttons carry saved stars + best scores — a
  // returning player's chase (11 of 18 stars, carnival still untouched).
  start: {
    level: 0, mode: 'title', found: 2, score: 300, combo: 0, time: 90, hints: 3,
    records: {
      harbor: { stars: 3, best: 2450 }, alpine: { stars: 2, best: 1980 },
      desert: { stars: 3, best: 2210 }, kyoto: { stars: 2, best: 3120 },
      temple: { stars: 1, best: 2680 },
    },
  },
  // Mid-level Kyoto: four slim rings stamped, magnifier lens open on
  // the fox curtain, combo x4, the word *maple* just above the story
  // strip on its short flight home.
  play: { level: 3, mode: 'play', found: 4, score: 3100, combo: 4, time: 96, hints: 2, lens: true, freshLabel: true, flyAt: 2.18 },
  // Sunken Temple: the amber hint firefly circles a hiding difference —
  // deep-sea teal against Kyoto's warm red and the carnival's violet.
  hint: { level: 4, mode: 'play', found: 5, score: 2650, combo: 2, time: 96, hints: 2, hint: true },
  // Midnight Carnival finale endgame: ten found, three hiding, 22 seconds,
  // x5 combo, *unicorn* mid-flight from the carousel toward the story.
  hard: { level: 5, mode: 'play', found: 10, score: 9200, combo: 5, time: 22, hints: 1, freshLabel: true, flyAt: 2.24 },
};
export function shotFromQuery(search) {
  const q = new URLSearchParams(search);
  const name = q.get('shot');
  return name && SHOTS[name] ? { name, ...SHOTS[name] } : null;
}
