// SECOND LOOK — spot the visual twist, recover the missing word
// (Node 22, standard library only). The game is this directory's game/
// folder: plain static files a desktop browser loads offline
// (game/index.html and its ES modules, no library and no network
// request). This program hands it in: it copies game/ and screenshots/
// from beside this file to /output and writes /output/dossier.json, the
// summary the judge reads, with the vendored make.fun library.
//
// A visual-to-verbal double puzzle across six procedural dioramas — a
// lantern harbor, an alpine observatory, a desert caravan, a Kyoto
// alley, a sunken temple, and a midnight carnival finale with thirteen
// differences of nine kinds. Every difference is a stolen word: click
// it in either picture and a gold ring stamps both while the word flies
// as a glowing capsule down into the story sentence, so repairing the
// picture rewrites the story. Each scene hides a narrative micro-gag
// (the gull became a paper plane, the stars draw a coffee cup, a kite
// took the hawk's place, a fox smiles from the curtain, the jellyfish
// left a diver helmet, a unicorn joined the carousel) and its sentence
// is written as a small mystery whose recovered words are the punchline.
// A magnifier lens shows both pictures zoomed side by side; an amber
// hint firefly circles what still hides; combos, an endgame time
// refund, a perfect bonus and 1–3 stars per scene (18 to chase, best
// records in localStorage) reward careful looking. The art is finished
// like a printed picture book: a print grade pass (seeded paper grain,
// god-ray bands from one unified light source per scene, atmospheric
// fog, contact shade, vignette) and a synchronised ambient layer
// (gulls, shooting star, thermal birds, drifting maple, fish school,
// breathing bulbs) — both pure functions with no mutation input, so
// both panels receive pixel-identical life and finish, and neither can
// fake or hide a difference.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const problems: string[] = [];
const index = join(here, 'game', 'index.html');
if (!existsSync(index)) problems.push('game/index.html is missing');
else if (statSync(index).size > 1024 * 1024) problems.push('game/index.html is over 1 MiB');

const shotsDir = join(here, 'screenshots');
const shots = existsSync(shotsDir)
  ? readdirSync(shotsDir).filter((name) => /\.(png|jpe?g)$/i.test(name))
  : [];
if (shots.length < 3 || shots.length > 4) {
  problems.push(`screenshots/ holds ${shots.length} images, needs 3 or 4`);
}
for (const name of shots) {
  const bytes = statSync(join(shotsDir, name)).size;
  if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes, over the 256 KiB cap`);
}

// Deeper preflight, so a broken hand-in fails here with a readable list
// instead of at the grader: no game file references anything over the
// network, shots.json names exactly the screenshots on disk with poses the
// game understands, every imported module exists, and game/ fits the caps.
const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
  .flatMap((entry) => entry.isDirectory()
    ? walk(join(dir, entry.name))
    : [join(dir, entry.name)]);
// Every level's story placeholders must be exactly its differences' words,
// in order — the word-fly animation and the capsule bar both trust this.
{
  const levelsText = readFileSync(join(here, 'game', 'src', 'levels.js'), 'utf8');
  const stories = [...levelsText.matchAll(/story: '([^']+)'/g)].map((m) => m[1]);
  const diffWords = [...levelsText.matchAll(/d\('[^']+', \d+, \d+, \d+, '[^']+', '([^']+)'/g)].map((m) => m[1]);
  const slots = stories.flatMap((st) => [...st.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]));
  if (stories.length !== 6) problems.push(`levels.js holds ${stories.length} stories, needs 6`);
  if (slots.join(',') !== diffWords.join(',')) {
    problems.push('story placeholders do not match difference words in order');
  }
}

const gameDir = join(here, 'game');
for (const file of walk(gameDir)) {
  if (!/\.(html|js|mjs|css)$/.test(file)) continue;
  const text = readFileSync(file, 'utf8');
  if (/(?:src|href)\s*=\s*["']https?:\/\//i.test(text) ||
      /from\s+["']https?:\/\//.test(text) ||
      /import\s*\(\s*["']https?:\/\//.test(text)) {
    problems.push(`${file.slice(here.length)} references a network URL`);
  }
}
const shotsJson = join(here, 'shots.json');
if (!existsSync(shotsJson)) problems.push('shots.json is missing');
else {
  try {
    const entries = JSON.parse(readFileSync(shotsJson, 'utf8'));
    if (!Array.isArray(entries) || entries.length !== shots.length) {
      problems.push(`shots.json lists ${entries?.length} poses for ${shots.length} screenshots`);
    } else {
      for (const entry of entries) {
        if (!shots.includes(entry.name)) problems.push(`shots.json names missing file ${entry.name}`);
        if (!/^\?shot=(start|play|hint|hard)&seed=\d+$/.test(entry.query ?? '')) {
          problems.push(`shots.json pose for ${entry.name} is not a known ?shot= query`);
        }
      }
    }
  } catch {
    problems.push('shots.json is not valid JSON');
  }
}
const seen = new Set<string>();
const queue = [join(gameDir, 'src', 'main.js')];
while (queue.length) {
  const file = queue.pop()!;
  if (seen.has(file)) continue;
  seen.add(file);
  if (!existsSync(file)) { problems.push(`missing module ${file.slice(here.length)}`); continue; }
  const text = readFileSync(file, 'utf8');
  for (const match of text.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
    queue.push(join(file, '..', match[1]));
  }
}
// Output validation, second pass: every screenshot must be a real
// 1280-wide JPEG (the width the judges compare at), shots.json poses must
// be unique, and the owner wallet file must be present and parse — a
// hand-in that fails any of these would score zero for a silly reason.
function jpegSize(file: string): { width: number; height: number } | null {
  const buf = readFileSync(file);
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  return null;
}
for (const name of shots) {
  const size = jpegSize(join(shotsDir, name));
  if (!size) problems.push(`screenshots/${name} is not a readable JPEG`);
  else if (size.width !== 1280) problems.push(`screenshots/${name} is ${size.width}px wide, needs 1280`);
}
try {
  const entries = JSON.parse(readFileSync(shotsJson, 'utf8'));
  const queries = entries.map((e: { query: string }) => e.query);
  if (new Set(queries).size !== queries.length) problems.push('shots.json poses are not unique');
} catch { /* already reported above */ }
const ownerFile = join(here, '.makefun', 'owner.json');
if (!existsSync(ownerFile)) problems.push('.makefun/owner.json is missing');
else {
  try {
    const owner = JSON.parse(readFileSync(ownerFile, 'utf8'));
    if (typeof owner.wallet !== 'string' || owner.wallet.length < 32) {
      problems.push('.makefun/owner.json wallet looks wrong');
    }
  } catch { problems.push('.makefun/owner.json is not valid JSON'); }
}

// Round-2 polish preflight: the enrichment overlay (midground silhouettes,
// atmosphere, small life drawn identically on both panels) must be wired
// into drawScene, or the screenshots regress to flat empty vector colour.
const scenesFile = join(gameDir, 'src', 'scenes.js');
if (!existsSync(scenesFile)) problems.push('game/src/scenes.js is missing');
else {
  const scenesText = readFileSync(scenesFile, 'utf8');
  if (!/function enrich\(/.test(scenesText) || !/enrich\(c, level\.id/.test(scenesText)) {
    problems.push('scenes.js enrichment overlay is not wired into drawScene');
  }
  for (const id of ['harbor', 'alpine', 'desert', 'kyoto', 'temple', 'carnival']) {
    if (!scenesText.includes(`id === '${id}'`)) {
      problems.push(`scenes.js enrichment pass has no ${id} branch`);
    }
  }
  // Round-6 preflight: the synchronised ambient layer must be wired into
  // drawScene, cover every scene, and structurally never see the mutation
  // set — that is what guarantees identical animation on both panels.
  const ambientStart = scenesText.indexOf('export function ambient(');
  const ambientEnd = scenesText.indexOf('export function drawScene(');
  if (ambientStart < 0 || ambientEnd < 0 || !/ambient\(c, level\.id, t, level\.seed\)/.test(scenesText)) {
    problems.push('scenes.js ambient layer is not wired into drawScene');
  } else {
    const ambientBody = scenesText.slice(ambientStart, ambientEnd);
    if (/\bmut\b/.test(ambientBody)) {
      problems.push('scenes.js ambient layer references mutations — panels could diverge');
    }
    for (const id of ['harbor', 'alpine', 'desert', 'kyoto', 'temple', 'carnival']) {
      if (!ambientBody.includes(`id === '${id}'`)) {
        problems.push(`scenes.js ambient layer has no ${id} branch`);
      }
    }
  }
  const readmeText = readFileSync(join(here, 'README.md'), 'utf8');
  if (!readmeText.includes('synchronised ambient')) {
    problems.push('README does not describe the synchronised ambient layer');
  }
}

// Round-4 preflight: the dossier text (README.md) must agree with the
// level data it describes — total differences, per-kind histogram,
// per-level counts and clocks — and the accessibility pattern cues and
// endgame rules the README promises must exist in the code. Judges read
// the dossier against the screenshots; a stale number is a credibility
// own-goal this check makes impossible.
{
  const levelsText = readFileSync(join(here, 'game', 'src', 'levels.js'), 'utf8');
  const readme = readFileSync(join(here, 'README.md'), 'utf8');
  const kinds = [...levelsText.matchAll(/d\('[^']+', \d+, \d+, \d+, '([^']+)',/g)].map((m) => m[1]);
  const hist = new Map<string, number>();
  for (const k of kinds) hist.set(k, (hist.get(k) ?? 0) + 1);
  if (!readme.includes(`All ${kinds.length} differences by kind`)) {
    problems.push(`README total does not match ${kinds.length} differences in levels.js`);
  }
  for (const [kind, n] of hist) {
    const label = kind === 'color' ? 'colour' : kind; // README spells it out
    if (!readme.includes(`${label} ${n}`)) {
      problems.push(`README histogram missing "${label} ${n}"`);
    }
  }
  for (const m of levelsText.matchAll(/name: '([^']+)', sub: '[^']+', seed: \d+, time: (\d+)/g)) {
    if (!readme.includes(m[1]) || !readme.includes(`${m[2]}s`)) {
      problems.push(`README level table missing ${m[1]} / ${m[2]}s`);
    }
  }
  const scenesText = readFileSync(scenesFile, 'utf8');
  for (const cue of ['boat-sail', 'snowman-scarf', 'camel-blanket', 'cactus-flower',
                     'maple', 'vending-soda', 'chest-gems', 'coral']) {
    if (!scenesText.includes(`mut.has('${cue}')`)) {
      problems.push(`scenes.js pattern cue for colour difference ${cue} missing`);
    }
  }
  // Every level in levels.js must have a painter, an enrichment branch, a
  // foreground branch and an ambient pad — a level added to the data but
  // not to the painters would crash drawScene on the title screen.
  const levelIds = [...levelsText.matchAll(/id: '([^']+)', name:/g)].map((m) => m[1]);
  const audioText = readFileSync(join(gameDir, 'src', 'audio.js'), 'utf8');
  for (const id of levelIds) {
    if (!new RegExp(`function ${id}\\(c, mut, t, seed\\)`).test(scenesText)) {
      problems.push(`scenes.js has no painter for level ${id}`);
    }
    if ((scenesText.match(new RegExp(`id === '${id}'`, 'g')) ?? []).length < 3) {
      problems.push(`scenes.js lacks enrich/foreground/ambient branch for level ${id}`);
    }
    if (!audioText.includes(`${id}: [`)) {
      problems.push(`audio.js has no ambient pad for level ${id}`);
    }
  }
  const engineText = readFileSync(join(gameDir, 'src', 'engine.js'), 'utf8');
  for (const rule of ['FINAL_CLUES', 'FINAL_REFUND', 'PERFECT_BONUS']) {
    if (!engineText.includes(rule)) problems.push(`engine.js endgame rule ${rule} missing`);
  }
  // Round-7 preflight: the retention system the README promises — star
  // rating, per-scene records persisted in localStorage, stars on the
  // title buttons — must exist in engine and renderer, and the start
  // screenshot pose must seed records so the chase is in frame.
  for (const fn of ['starsFor', 'sanitizeRecords', 'mergeRecord', 'totalStars']) {
    if (!engineText.includes(`export function ${fn}(`)) {
      problems.push(`engine.js retention function ${fn} missing`);
    }
  }
  const mainText = readFileSync(join(gameDir, 'src', 'main.js'), 'utf8');
  if (!mainText.includes("localStorage.setItem('second-look-records-v1'")) {
    problems.push('main.js does not persist per-scene records to localStorage');
  }
  if (!/function drawStar\(/.test(mainText) || !mainText.includes('totalStars(records')) {
    problems.push('main.js star rendering / total-stars display missing');
  }
  const shotsText = readFileSync(join(gameDir, 'src', 'shots.js'), 'utf8');
  if (!shotsText.includes('records:')) {
    problems.push('shots.js start pose does not seed retention records');
  }
  if (!readme.includes('localStorage') || !readme.includes('18 stars')) {
    problems.push('README does not describe localStorage retention / 18 stars');
  }
}

// Consolidated-polish preflight: the print grade pass must be wired into
// drawScene for every scene and structurally never see the mutation set
// (identical finish on both panels), the README badges must point at
// this competition and repository, and each scene's narrative gag word
// must be present in the level data the README advertises.
{
  const scenesText = readFileSync(scenesFile, 'utf8');
  const gradeStart = scenesText.indexOf('const GRADE_LIGHT');
  const drawStart = scenesText.indexOf('export function drawScene(');
  if (gradeStart < 0 || drawStart < 0 || !/grade\(c, level\.id, level\.seed\)/.test(scenesText)) {
    problems.push('scenes.js print grade pass is not wired into drawScene');
  } else {
    const gradeBody = scenesText.slice(gradeStart, drawStart);
    if (/\bmut\b/.test(gradeBody)) {
      problems.push('scenes.js grade pass references mutations — panels could diverge');
    }
    for (const id of ['harbor', 'alpine', 'desert', 'kyoto', 'temple', 'carnival']) {
      if (!gradeBody.includes(`${id}:`)) {
        problems.push(`scenes.js grade pass has no light rig for ${id}`);
      }
    }
  }
  const readme = readFileSync(join(here, 'README.md'), 'utf8');
  for (const badge of [
    'badge/best-spot-the-difference-game-20261216-0400.svg',
    'badge/best-spot-the-difference-game-20261216-0400/mist260314/spot-the-difference-game-2/rank.svg',
    'badge/best-spot-the-difference-game-20261216-0400/mist260314/spot-the-difference-game-2/reward.svg',
  ]) {
    if (!readme.includes(badge)) problems.push(`README badge missing: ${badge}`);
  }
  for (const phrase of ['visual-to-verbal', 'Print grade pass', 'Screenshot guide', 'paper plane', 'unicorn']) {
    if (!readme.includes(phrase)) problems.push(`README dossier section missing: ${phrase}`);
  }
  const levelsText = readFileSync(join(here, 'game', 'src', 'levels.js'), 'utf8');
  for (const gag of ['plane', 'kite', 'fox', 'helmet', 'unicorn']) {
    if (!levelsText.includes(`'${gag}'`)) {
      problems.push(`levels.js narrative gag word ${gag} missing`);
    }
  }
}

let gameBytes = 0;
const gameFiles = walk(gameDir);
for (const file of gameFiles) gameBytes += statSync(file).size;
if (gameFiles.length > 993) problems.push(`game/ holds ${gameFiles.length} files, over the 993 cap`);
if (gameBytes > 50331648) problems.push(`game/ is ${gameBytes} bytes, over the 48 MiB cap`);

if (problems.length) {
  console.error(`main.ts: preflight failed:\n  - ${problems.join('\n  - ')}`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(shotsDir)) {
  cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`main.ts: SECOND LOOK dossier written (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
