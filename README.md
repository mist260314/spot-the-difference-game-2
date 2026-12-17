[![make.fun · best-spot-the-difference-game-20261216-0400](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/mist260314/spot-the-difference-game-2/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/mist260314/spot-the-difference-game-2/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)

# SECOND LOOK

**Spot the visual twist. Recover the missing word.**

In an ordinary spot-the-difference game, a difference is just noise to
click. In SECOND LOOK every visual anomaly is a stolen word: each scene
hides a sentence with its key words blanked into dashed slots, and every
difference you find stamps a slim gold ring on both pictures and sends
its word flying — a glowing gold capsule on a short, snappy arc — down
into the story bar, where the sentence sits in large centred type. Repair the picture and you rewrite the story; clear the scene
and the sentence finally reads true, twist and all. It is a
visual-to-verbal double puzzle: your eyes solve the image, the image
hands you the language.

![SECOND LOOK](screenshots/2-play.jpg)

## How to play

- The right picture has quietly changed. **Click each difference in
  either picture** — a slim gold ring with a check stamps both (then
  settles faint, so found clues stop competing with hiding ones), a
  small shockwave and star sparks burst, and the counter counts down.
- Wrong click: −50 points, −3 seconds, combo lost. Re-clicking a found
  ring is free; clicking *just* outside a difference is an "ALMOST!"
  near-miss with no penalty.
- Quick successive finds build a **combo up to x5** (decays after 6
  seconds); each find pays 100 × combo and a banner cheers streaks.
- **Endgame escalation** — with only the last 3 differences left the
  counter turns mint (`LAST 3 — FINDS REFUND +5s`) and every find claws
  **+5 seconds** back: the smallest clues pay for their own hunt.
- **Perfect bonus +250** for a zero-error clear, on top of the time
  bonus (10/second left). **Stars** rate every clear 1–3 — finish /
  ≥80% accuracy / no hint with a fifth of the clock in hand — and best
  stars + best score per scene persist in `localStorage`, riding on the
  title buttons: **18 stars** to chase across six scenes, stamped in one
  by one on the clear card with a NEW BEST badge.
- **Magnifier lens** (`Z`, hold right mouse, or tap LENS): the same spot
  in *both* pictures, zoomed 1.6x side by side in one frame, so a change
  flickers out as your eye crosses the gold divider. You can click a
  difference right inside the lens.
- **Hint firefly** (`H`): a warm amber firefly with a trailing halo
  circles one difference still hiding. Costs a lantern and your combo,
  never score; clearing a scene earns a lantern back.
- Keyboard: arrows move the reticle, `Enter` clicks, `Tab` switches
  picture, `M` mutes, `?` shows help.

## Six scenes, 52 differences — every one a micro-story

| Scene | Differences | Clock | The twist hiding in it |
|---|---|---|---|
| Lantern Harbor at dusk | 5 | 90s | the gull is a paper plane now |
| Alpine Observatory | 7 | 105s | the new stars draw a coffee cup |
| Desert Caravan | 7 | 110s | a kite has taken the hawk's place |
| Kyoto Alley in autumn | 9 | 130s | a fox smiles from the curtain |
| Sunken Temple | 11 | 150s | the jellyfish left a diver helmet |
| Midnight Carnival | 13 | 170s | a unicorn joined the carousel |

All 52 differences by kind: colour 11 · missing 4 · added 6 · pattern 6 ·
count 5 · light 5 · flipped 4 · resized 3 · letter 2 · shape 5 ·
moved 1. The carnival finale mixes nine kinds in one scene — the moon
fills in after closing, balloons and fireworks vanish, the ticket booth
respells itself TICKETZ, a popcorn cart materialises on a chalked
pitch. Early scenes change big things, late scenes change small ones,
and each scene's sentence is written as a small mystery: the words you
recover are the punchline, so an unfinished story begs to be finished
("…and popcorn appeared — as if someone were still watching").

**Colour-blind friendly by construction.** No difference is colour
alone: every colour swap also changes pattern or shape on the changed
side — the sail and scarf gain stripes, blanket dots become diamonds,
the cactus flower grows two extra petals, the maple gains pale
speckles, soda cans gain a diagonal stripe, gems sparkle, coral tips
turn pale, the gondola gains stripes, the unicorn gains spots and a
horn, the cotton candy gains a white swirl. Found is ring + check,
wrong is an X, the hint is a circling amber firefly (motion, not hue).
Hit circles stay generous (≥32px plus a 16px near-miss buffer — the
slim drawn ring is only ~62% of the hit circle), so the
game tests looking, not pixel-hunting.

## Procedural art craft

Everything is drawn in code — no images, no fonts, no network — and
finished like a printed picture book rather than a vector prototype:

- **Print grade pass**: seeded paper grain flecks over every scene,
  diagonal god-ray bands falling from each scene's one unified light
  source, atmospheric fog in the scene's own colour, contact shade
  along the ground, and a soft vignette.
- **Editorial framing**: the two pictures sit in a bound-storybook
  spread — deep indigo backdrop, faint gold hairline frames, quiet
  art-deco corner ornaments. Ornament is deliberately half-strength:
  the pictures and the story sentence are the loudest things on screen.
- **Every scene breathes, identically.** A synchronised ambient layer
  animates all six dioramas — a gull flock over twinkling water, alpine
  stars and a shooting star, desert birds circling a thermal, maple
  leaves drifting the Kyoto alley, a fish school ribbons through the
  temple blue, carnival string-light halos breathe. It is a pure
  function of scene, time and seed with no access to the mutation set,
  so both panels animate pixel-identically: the life can never fake or
  hide a difference. The grade pass obeys the same rule, and recording-
  context tests prove identical draw calls on both panels.
- Sound is WebAudio-synthesised: a soft ambient pad per scene, a chime
  rising with your combo, a pentatonic sparkle as each word flies home.
- **Atelier finish layer** (`game/src/atelier.js`): after each diorama,
  a print-shop pass — split-tone colour grade per scene, paper-fibre
  grain tile, atmospheric haze, volumetric light (lighthouse beam,
  aurora curtains, desert sun-shafts, lantern glow, underwater
  caustics, carnival searchlights), drifting dust motes, vignette, an
  art-deco gilt frame and a book-gutter spine between the pictures.
- **Set dressing** (`game/src/props.js`): 21 parametric prop painters —
  paper lanterns, sailboats, a torii, stone lanterns, a telescope,
  constellations, a camel train, temple columns, a ferris wheel, a
  carousel horse, balloons, bunting, maple and pine boughs, gulls,
  jellyfish, bubbles, dune grass, cacti, rope coils, snowdrifts —
  placed only in safe zones (sky band, side edges, foreground corners)
  from a fixed per-scene table, identical on both panels, so dressing
  can never mask or fake a difference. Tests enforce the safe zones.
- **Storybook layer** (`game/src/storybook.js`): every scene opens
  with a micro-suspense hook that accuses the picture, hints whisper
  narration, clearing a scene earns an editor's grade stamp (S–D)
  thumped onto the end card beside the scene's moral, and markers use
  colour-blind-safe double encoding — shape plus pattern, never hue
  alone.
- **Soundscapes** (`game/src/soundscapes.js`): each scene has its own
  synthesised room tone — harbour water, alpine wind chimes, desert
  wind, Kyoto rain with a far temple bell, muffled underwater
  pressure, a distant calliope — filtered-noise beds with slow swells
  and sparse notes, degrading to silence without a user gesture.

## Screenshot guide

- **1-start** — the title over Lantern Harbor: the attract demo has
  stamped the striped sail and the pier lantern, and a dashed gold
  thread runs from the lantern's ring down to its glowing story capsule
  — picture difference → recovered word in one frame. Scene buttons
  carry a returning player's stars and best scores (★ 11 / 18,
  carnival untouched).
- **2-play** — Kyoto Alley mid-hunt, combo x4: four slim rings stamped,
  the word *maple* descending into the story strip, and the 1.6x dual
  magnifier lens open on the curtain — plain stripes on the left, the
  fox mask smiling out of the pattern on the right.
- **3-hint** — the Sunken Temple in deep-sea teal: the amber hint
  firefly circles a difference still hiding among the god rays and the
  fish school, five words of the sentence already recovered.
- **4-hard** — Midnight Carnival endgame: 10 of 13 found, `LAST 3 —
  FINDS REFUND +5s` lit mint, combo x5, 22 seconds on the clock,
  *unicorn* mid-flight from the carousel, the story three words from
  its twist.

## How it's built

Each scene is drawn twice from the same code (`game/src/scenes.js`); the
right panel applies the level's mutation set, and mutations are data
(`game/src/levels.js`) — position, hit radius, kind, story word — so
what you see, what you can click, and what the tests enumerate cannot
drift apart. The rules live in a pure engine (`game/src/engine.js`)
with no DOM, which lets `tests.mjs` play whole levels headlessly
(596 checks: engine rules, star rating, retention records, ambient and
grade layers byte-identical on both panels, one narrative gag per
scene), and `tests-atelier.mjs` adds 139 checks over the finish,
props, storybook and soundscape layers — palette validity, prop
safe zones, panel symmetry of every new draw pass, story-copy
completeness, grade tiers and silent-safe audio. `main.ts` preflight cross-checks this README's numbers against
the level data before writing the dossier, so the text can never go
stale against the game.

## Run it

```sh
node serve.ts          # then open http://localhost:8080
node tests.mjs         # headless engine tests
node tests-atelier.mjs # finish/props/storybook/soundscape tests
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the dossier
```

Screenshot poses for the hand-in: `?shot=start|play|hint|hard&seed=1` —
each is a real game state with markers on found differences, several
still unfound, and the remaining counter in frame.
