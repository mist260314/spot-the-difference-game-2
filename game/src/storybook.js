// SECOND LOOK — storybook presentation layer.
//
// The engine knows the sentence; this module knows how a sentence
// should FEEL. It owns the micro-suspense copy that frames each scene
// (an opening hook, whispered hint narration, an epilogue that twists
// the knife one last time), the grade stamp that thumps onto the end
// card, the capsule-and-blank vocabulary of the story bar, and the
// colour-blind-safe double encoding (shape + pattern) used on markers
// so no information is ever carried by hue alone.
//
// Copy rule: every line must withhold something. A hook that explains
// the scene is a caption; a hook that accuses the scene is a story.

import { clamp01, rgba, hash01, gradeFor } from './atelier.js';

const TAU = Math.PI * 2;

// ---------------------------------------------------------------------
// Micro-suspense copy, one entry per scene. `hook` shows under the
// scene title, `whispers` rotate as hint narration, `epilogue` lands
// on the end card, `omen` is the one-line dread that sits in the story
// bar while words are still missing.
// ---------------------------------------------------------------------

export const MICRO_STORIES = {
  harbor: {
    hook: 'The harbour kept its lanterns lit all night. One of them was lying.',
    omen: 'Somewhere between the two pictures, the tide is editing the truth…',
    whispers: [
      'The firefly remembers where the water changed its mind.',
      'Count the lights again. The harbour hopes you won\u2019t.',
      'A boat that moved without wind is a confession.',
    ],
    epilogue: 'The last lantern told the truth. The harbour has been quiet ever since — too quiet.',
    moral: 'What the tide takes, it itemises.',
  },
  alpine: {
    hook: 'The observatory logged a perfect night. The mountain disagrees.',
    omen: 'The stars are in their places. Something smaller is not…',
    whispers: [
      'The aurora saw it happen and said nothing. Typical.',
      'Snow keeps receipts. Look where the footprints argue.',
      'An instrument that points nowhere is pointing at the culprit.',
    ],
    epilogue: 'The logbook was corrected in a different hand. Nobody at the observatory will say whose.',
    moral: 'Altitude is just distance with better PR.',
  },
  desert: {
    hook: 'The caravan crossed at noon, when shadows are too short to hide in. Allegedly.',
    omen: 'The desert moved one thing while you were blinking at the sun…',
    whispers: [
      'Sand remembers every weight that ever trusted it.',
      'The camels noticed. Camels always notice. They simply decline to help.',
      'A shadow at noon is either a lie or a landmark.',
    ],
    epilogue: 'They reached the well by evening. The well, politely, pretended not to recognise them.',
    moral: 'In the desert, even the horizon is negotiable.',
  },
  kyoto: {
    hook: 'The alley is famous for its maples. It is infamous for everything else.',
    omen: 'Autumn rearranged the alley again — one object at a time…',
    whispers: [
      'A maple leaf fell upward. The alley would like you to ignore that.',
      'The stone lantern is warm. It has been warm for a hundred years. Ask why.',
      'Somewhere a shop sign is spelling a different word than yesterday.',
    ],
    epilogue: 'The alley kept its secret and gave back the sentence. That is the local exchange rate.',
    moral: 'Beauty is just suspicion with good lighting.',
  },
  temple: {
    hook: 'The temple sank a thousand years ago. Something down there is still redecorating.',
    omen: 'Below the light, the old stones are being quietly revised…',
    whispers: [
      'The jellyfish are witnesses. They have no mouths. Convenient.',
      'Bubbles rise from places that should not breathe.',
      'A column that moved underwater moved with help.',
    ],
    epilogue: 'The god of the temple accepted the corrected sentence and asked for no further revisions. For now.',
    moral: 'Drowned things are not finished things.',
  },
  carnival: {
    hook: 'The carnival closed at midnight. The rides, apparently, did not get the memo.',
    omen: 'After closing, the midway edits itself for an audience of none…',
    whispers: [
      'The ferris wheel turned once, slowly, like it was checking.',
      'A balloon that floats against the wind is carrying a message.',
      'The carousel horses all face the same way. One of them is lying about it.',
    ],
    epilogue: 'Dawn found the gates locked from the inside. The sentence, at least, was finally true.',
    moral: 'Every fairground is a theatre that forgot to stop.',
  },
};

export const STORY_IDS = Object.keys(MICRO_STORIES);

export function storyFor(levelId) {
  return MICRO_STORIES[levelId] ?? MICRO_STORIES.harbor;
}

export function whisperFor(levelId, hintIndex) {
  const { whispers } = storyFor(levelId);
  return whispers[Math.abs(hintIndex) % whispers.length];
}

export function validateStories() {
  const problems = [];
  for (const [id, s] of Object.entries(MICRO_STORIES)) {
    if (!s.hook || s.hook.length < 30) problems.push(`${id}: hook too thin`);
    if (!s.omen || !s.omen.endsWith('…')) problems.push(`${id}: omen must trail off`);
    if (!Array.isArray(s.whispers) || s.whispers.length < 3) {
      problems.push(`${id}: needs at least 3 whispers`);
    }
    if (!s.epilogue || s.epilogue.length < 40) problems.push(`${id}: epilogue too thin`);
    if (!s.moral) problems.push(`${id}: missing moral`);
  }
  return problems;
}

// ---------------------------------------------------------------------
// Grade tiers. The end card already shows stars; the stamp is the
// editor's verdict on HOW the sentence was recovered — flawless
// proofreading down to a salvage operation. Pure function of the run.
// ---------------------------------------------------------------------

export const GRADE_TIERS = [
  { grade: 'S', title: 'FLAWLESS PROOF', color: '#ffd166', minScore: 0.95 },
  { grade: 'A', title: 'SHARP EYES', color: '#7ef0c9', minScore: 0.82 },
  { grade: 'B', title: 'STEADY READER', color: '#8ec9ff', minScore: 0.66 },
  { grade: 'C', title: 'SENTENCE SAVED', color: '#c89aff', minScore: 0.48 },
  { grade: 'D', title: 'BARELY LEGIBLE', color: '#ff9d8a', minScore: 0 },
];

export function gradeForRun({ accuracy = 0, timeLeftFrac = 0, hintsUsed = 0, wrong = 0 } = {}) {
  const acc = clamp01(accuracy > 1 ? accuracy / 100 : accuracy);
  const time = clamp01(timeLeftFrac);
  const hintPenalty = Math.min(0.18, Math.max(0, hintsUsed) * 0.06);
  const wrongPenalty = Math.min(0.20, Math.max(0, wrong) * 0.04);
  const score = clamp01(acc * 0.72 + time * 0.28 - hintPenalty - wrongPenalty + 0.12);
  const tier = GRADE_TIERS.find((t) => score >= t.minScore) ?? GRADE_TIERS.at(-1);
  return { ...tier, score };
}

// ---------------------------------------------------------------------
// Colour-blind-safe double encoding. Every marker family gets a shape
// AND a pattern, so found / hint / wrong / near can be told apart in
// pure luminance. drawPatternBadge paints the badge; PATTERN_MARKS is
// the data table the tests pin down.
// ---------------------------------------------------------------------

export const PATTERN_MARKS = {
  found: { shape: 'check', pattern: 'solid', color: '#ffd166' },
  hint: { shape: 'diamond', pattern: 'dashed', color: '#ffcd6e' },
  wrong: { shape: 'cross', pattern: 'hatch', color: '#ff5c5c' },
  near: { shape: 'ring', pattern: 'dotted', color: '#8be0d4' },
  locked: { shape: 'square', pattern: 'crosshatch', color: '#a89ad8' },
};

export function patternMark(kind) {
  return PATTERN_MARKS[kind] ?? PATTERN_MARKS.found;
}

export function drawPatternBadge(ctx, cx, cy, r, kind) {
  const mark = patternMark(kind);
  ctx.save();
  ctx.translate(cx, cy);
  // Backing disc with the pattern clipped inside it.
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fillStyle = 'rgba(16,12,42,0.92)';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = rgba(mark.color, 0.55);
  ctx.lineWidth = 1.6;
  if (mark.pattern === 'hatch' || mark.pattern === 'crosshatch') {
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-r, i * r * 0.45);
      ctx.lineTo(r, i * r * 0.45 - r * 0.7);
      ctx.stroke();
      if (mark.pattern === 'crosshatch') {
        ctx.beginPath();
        ctx.moveTo(-r, i * r * 0.45 - r * 0.7);
        ctx.lineTo(r, i * r * 0.45);
        ctx.stroke();
      }
    }
  } else if (mark.pattern === 'dotted') {
    ctx.fillStyle = rgba(mark.color, 0.6);
    for (let gx = -2; gx <= 2; gx++) {
      for (let gy = -2; gy <= 2; gy++) {
        ctx.beginPath();
        ctx.arc(gx * r * 0.42, gy * r * 0.42, 1.7, 0, TAU);
        ctx.fill();
      }
    }
  }
  ctx.restore();
  // Rim: dashed for hint, solid otherwise — readable without colour.
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.strokeStyle = mark.color;
  ctx.lineWidth = 2.4;
  if (mark.pattern === 'dashed') ctx.setLineDash([5, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Glyph.
  ctx.strokeStyle = mark.color;
  ctx.fillStyle = mark.color;
  ctx.lineWidth = Math.max(2.2, r * 0.22);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const u = r * 0.52;
  if (mark.shape === 'check') {
    ctx.beginPath();
    ctx.moveTo(-u, 0);
    ctx.lineTo(-u * 0.3, u * 0.72);
    ctx.lineTo(u, -u * 0.72);
    ctx.stroke();
  } else if (mark.shape === 'cross') {
    ctx.beginPath();
    ctx.moveTo(-u * 0.8, -u * 0.8);
    ctx.lineTo(u * 0.8, u * 0.8);
    ctx.moveTo(u * 0.8, -u * 0.8);
    ctx.lineTo(-u * 0.8, u * 0.8);
    ctx.stroke();
  } else if (mark.shape === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(0, -u);
    ctx.lineTo(u * 0.72, 0);
    ctx.lineTo(0, u);
    ctx.lineTo(-u * 0.72, 0);
    ctx.closePath();
    ctx.fill();
  } else if (mark.shape === 'ring') {
    ctx.beginPath();
    ctx.arc(0, 0, u * 0.72, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, TAU);
    ctx.fill();
  } else {
    ctx.strokeRect(-u * 0.72, -u * 0.72, u * 1.44, u * 1.44);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------
// Capsule vocabulary of the story bar. A found word is a gilt capsule
// with a stitched edge; a missing word is a dashed blank that breathes
// when it is next in line. drawWordCapsule / drawBlankSlot are the
// reusable painters; main.js keeps its own inline versions for layout
// reasons and uses these for the title-screen demo strip.
// ---------------------------------------------------------------------

function capsulePath(ctx, x, y, w, h) {
  const r = h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(x + r, y + h);
  ctx.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5);
  ctx.closePath();
}

export function drawWordCapsule(ctx, x, y, w, h, word, opts = {}) {
  const { glow = 0.6, fontSize = 16 } = opts;
  ctx.save();
  ctx.shadowColor = `rgba(255,209,102,${(0.55 * glow).toFixed(3)})`;
  ctx.shadowBlur = 12 * glow;
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#ffe9a8');
  grad.addColorStop(0.55, '#ffd166');
  grad.addColorStop(1, '#e8a83a');
  capsulePath(ctx, x, y, w, h);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;
  // Stitched inner edge, like a label sewn into a coat.
  ctx.setLineDash([4, 3]);
  capsulePath(ctx, x + 3.5, y + 3.5, w - 7, h - 7);
  ctx.strokeStyle = 'rgba(122,84,16,0.65)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#3a2a08';
  ctx.font = `700 ${fontSize}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(word, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

export function drawBlankSlot(ctx, x, y, w, h, opts = {}) {
  const { pulse = 0, label = '······', fontSize = 16 } = opts;
  ctx.save();
  capsulePath(ctx, x, y, w, h);
  ctx.fillStyle = 'rgba(30,24,66,0.92)';
  ctx.fill();
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = pulse > 0
    ? `rgba(255,209,102,${(0.45 + pulse * 0.55).toFixed(3)})`
    : 'rgba(160,148,220,0.85)';
  ctx.lineWidth = pulse > 0 ? 2.6 : 1.8;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(180,168,240,0.92)';
  ctx.font = `700 ${fontSize}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

// Quadratic flight path for a word capsule travelling from a found
// difference down into its slot. Pure geometry, unit-tested: endpoints
// exact, apex above both, easing monotonic.
export function wordFlyPoint(from, to, u, lift = 130) {
  const c = clamp01(u);
  const ease = 1 - Math.pow(1 - c, 3);
  const mx = (from.x + to.x) / 2;
  const my = Math.min(from.y, to.y) - lift;
  const v = 1 - ease;
  return {
    x: v * v * from.x + 2 * v * ease * mx + ease * ease * to.x,
    y: v * v * from.y + 2 * v * ease * my + ease * ease * to.y,
    ease,
    scale: 1 + Math.sin(ease * Math.PI) * 0.35,
    alpha: ease < 0.08 ? ease / 0.08 : ease > 0.92 ? (1 - ease) / 0.08 : 1,
  };
}

export function drawFlyTrail(ctx, from, to, u, lift = 130) {
  ctx.save();
  ctx.setLineDash([3, 7]);
  ctx.strokeStyle = 'rgba(255,209,102,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const p = wordFlyPoint(from, to, (i / steps) * clamp01(u), lift);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// ---------------------------------------------------------------------
// Story-bar flourish: gilt corner curls and a hairline rule inside
// the bar, plus the scene's omen whispered at the bar's right end
// while words remain. Decorates the existing pill without moving any
// text main.js lays out.
// ---------------------------------------------------------------------

export function drawStoryFlourish(ctx, x, y, w, h, levelId, t) {
  const grade = gradeFor(levelId);
  ctx.save();
  ctx.strokeStyle = rgba(grade.frame, 0.20);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x + 18, y + h - 9);
  ctx.lineTo(x + w - 18, y + h - 9);
  ctx.stroke();
  for (const [cx, dir] of [[x + 9, 1], [x + w - 9, -1]]) {
    ctx.save();
    ctx.translate(cx, y + h / 2);
    ctx.scale(dir, 1);
    ctx.strokeStyle = rgba(grade.frame, 0.34);
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 9, Math.PI * 0.5, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, Math.PI * 1.9, Math.PI * 0.6, true);
    ctx.stroke();
    ctx.fillStyle = rgba(grade.frame, 0.45);
    ctx.beginPath();
    ctx.arc(13, 0, 2.2, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // A tiny quill-nib diamond drifting along the rule, marking reading
  // progress through the sentence like a bookmark ribbon.
  const drift = 0.5 + 0.5 * Math.sin(t * 0.35);
  const mx = x + 40 + drift * (w - 80);
  ctx.save();
  ctx.translate(mx, y + h - 9);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = rgba(grade.frame, 0.4);
  ctx.fillRect(-2.5, -2.5, 5, 5);
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------------
// Grade stamp: a rubber-stamp verdict that thumps in rotated, with a
// double ring, the letter, the title, and ink that is uneven on
// purpose (deterministic speckle clipped to the ring). `age` drives
// the overshoot scale; past ~0.5s it rests.
// ---------------------------------------------------------------------

export function stampScale(age) {
  if (age <= 0) return 2.4;
  if (age >= 0.5) return 1;
  const u = age / 0.5;
  return 1 + (1 - u) * (1 - u) * 1.4;
}

export function stampAlpha(age) {
  if (age <= 0) return 0;
  return clamp01(age / 0.12);
}

export function drawGradeStamp(ctx, cx, cy, r, tier, age) {
  const alpha = stampAlpha(age);
  if (alpha <= 0) return;
  const scale = stampScale(age);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.16);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha * 0.94;
  ctx.strokeStyle = tier.color;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, 0, TAU);
  ctx.stroke();
  // Ink speckle: the stamp never lands perfectly.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.clip();
  ctx.fillStyle = rgba('#100c2c', 0.35);
  for (let i = 0; i < 46; i++) {
    const a = hash01(i * 13 + 7) * TAU;
    const d = Math.sqrt(hash01(i * 13 + 8)) * r;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 1 + hash01(i * 13 + 9) * 2.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = tier.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(r * 0.92)}px Georgia, serif`;
  ctx.fillText(tier.grade, 0, -r * 0.14);
  ctx.font = `800 ${Math.max(9, Math.round(r * 0.21))}px system-ui, sans-serif`;
  ctx.fillText(tier.title, 0, r * 0.52);
  ctx.restore();
}

// ---------------------------------------------------------------------
// Epilogue plate: the closing line under the completed sentence,
// flanked by rules, with the moral in small caps beneath. Drawn by
// main.js on the end card; text is centred and width-clamped by the
// caller passing a max width.
// ---------------------------------------------------------------------

export function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function drawEpilogue(ctx, cx, y, maxWidth, levelId, opts = {}) {
  const story = storyFor(levelId);
  const { showMoral = true, alpha = 1 } = opts;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 600 14.5px Georgia, serif';
  const lines = wrapText(ctx, story.epilogue, maxWidth);
  ctx.fillStyle = '#d8d0f5';
  lines.forEach((line, i) => {
    ctx.fillText(line, cx, y + i * 20);
  });
  let used = lines.length * 20;
  if (showMoral) {
    const my = y + used + 6;
    ctx.strokeStyle = 'rgba(255,209,102,0.5)';
    ctx.lineWidth = 1.2;
    const label = `— ${story.moral} —`;
    ctx.font = '700 11.5px system-ui, sans-serif';
    const tw = ctx.measureText(label).width;
    ctx.beginPath();
    ctx.moveTo(cx - tw / 2 - 44, my);
    ctx.lineTo(cx - tw / 2 - 12, my);
    ctx.moveTo(cx + tw / 2 + 12, my);
    ctx.lineTo(cx + tw / 2 + 44, my);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.fillText(label, cx, my);
    used += 26;
  }
  ctx.restore();
  return used;
}

// Hook line for the title/intro: the scene's accusation, letter-spaced
// small caps above the story bar. Caller supplies position.
export function drawHookLine(ctx, cx, y, levelId, alpha = 1) {
  const story = storyFor(levelId);
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.font = 'italic 600 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#cfc6f5';
  ctx.fillText(story.hook, cx, y);
  ctx.restore();
  return story.hook;
}
