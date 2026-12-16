// SECOND LOOK — level data. Each scene is drawn twice from the same code;
// the right panel applies the level's mutations. A mutation is data: where
// it is (panel-local coords, panel is 604x540), how generous its hit circle
// is, what kind of change it is, and the story word it reveals when found.
// The scene painters in scenes.js read these ids, so what you see, what you
// can click, and what the tests enumerate can never drift apart.

export const PANEL_W = 604;
export const PANEL_H = 540;

const d = (id, x, y, r, kind, word, label) => ({ id, x, y, r, kind, word, label });

export const LEVELS = [
  {
    id: 'harbor', name: 'Lantern Harbor', sub: 'at dusk', seed: 1101, time: 90,
    seedLine: 'The lighthouse keeper left at dawn…',
    story: 'The keeper hoisted the {sail}, doused the {lamp}, and followed a paper {plane} past a {lantern} burning for the ship that flew the {flag} flag.',
    diffs: [
      d('boat-sail', 150, 425, 46, 'color', 'sail', 'The sail changed colour'),
      d('lighthouse-lamp', 488, 118, 42, 'light', 'lamp', 'The lighthouse lamp went out'),
      d('gull', 298, 104, 36, 'shape', 'plane', 'The gull became a paper plane'),
      d('pier-lantern', 382, 356, 38, 'added', 'lantern', 'A lantern appeared on the pier'),
      d('house-flag', 92, 202, 36, 'flipped', 'flag', 'The house flag flipped'),
    ],
  },
  {
    id: 'alpine', name: 'Alpine Observatory', sub: 'under the aurora', seed: 2202, time: 105,
    seedLine: 'She charted one star too many…',
    story: 'Under a {moon} that filled itself in, she swung the {telescope} past a {pine} absent at supper, toward a {window} still lit, a {constellation} shaped like breakfast, a {scarf} nobody admitted leaving, and a second {aurora} keeping secrets.',
    diffs: [
      d('moon', 92, 88, 40, 'shape', 'moon', 'The moon filled in'),
      d('telescope', 332, 202, 44, 'moved', 'telescope', 'The telescope swung round'),
      d('pine', 118, 372, 40, 'added', 'pine', 'A pine grew overnight'),
      d('cabin-window', 474, 398, 38, 'light', 'window', 'The cabin window went dark'),
      d('constellation', 522, 92, 38, 'count', 'constellation', 'The stars drew a coffee cup'),
      d('snowman-scarf', 216, 452, 38, 'color', 'scarf', 'The snowman changed scarves'),
      d('aurora-band', 308, 62, 42, 'pattern', 'aurora', 'A second aurora band appeared'),
    ],
  },
  {
    id: 'desert', name: 'Desert Caravan', sub: 'at noon', seed: 3303, time: 110,
    seedLine: 'The caravan swore the oasis moved…',
    story: 'The {sun} swelled like a held breath, the camel traded its {blanket}, the palm surrendered its {dates}, the tent grew {stripes}, a {pot} appeared where no hand had been, a {kite} replaced the hawk, and the cactus bloomed a {flower} for nobody.',
    diffs: [
      d('sun', 502, 96, 46, 'resized', 'sun', 'The sun grew'),
      d('camel-blanket', 302, 388, 46, 'color', 'blanket', 'The camel blanket changed colour'),
      d('palm-dates', 112, 296, 40, 'count', 'dates', 'The palm lost its dates'),
      d('tent-stripes', 452, 356, 44, 'pattern', 'stripes', 'The tent gained stripes'),
      d('clay-pot', 182, 472, 36, 'added', 'pot', 'A clay pot appeared'),
      d('hawk', 224, 118, 36, 'shape', 'kite', 'The hawk became a kite'),
      d('cactus-flower', 542, 448, 36, 'color', 'flower', 'The cactus flower changed colour'),
    ],
  },
  {
    id: 'kyoto', name: 'Kyoto Alley', sub: 'in autumn', seed: 4404, time: 130,
    seedLine: 'The cat knew which shop had changed…',
    story: 'Shop {number} renumbered itself overnight, the cat flicked its {tail} at the moon, a {lantern} went dark on purpose, the maple turned {maple}, the machine stocked {soda} for ghosts, a {tile} slipped away, an {umbrella} waited for rain that never came, a {fox} smiled from the curtain, and the bicycle grew a {wheel} too big for its dreams.',
    diffs: [
      d('shop-number', 502, 176, 38, 'letter', 'number', 'The shop number changed'),
      d('cat-tail', 152, 326, 38, 'flipped', 'tail', 'The cat flicked its tail the other way'),
      d('alley-lantern', 332, 146, 38, 'light', 'lantern', 'An alley lantern went dark'),
      d('maple', 92, 138, 44, 'color', 'maple', 'The maple turned gold'),
      d('vending-soda', 542, 398, 38, 'color', 'soda', 'The vending machine restocked'),
      d('roof-tile', 262, 312, 38, 'missing', 'tile', 'A roof tile slipped away'),
      d('umbrella', 466, 472, 40, 'added', 'umbrella', 'An umbrella appeared'),
      d('curtain', 182, 432, 40, 'pattern', 'fox', 'A fox smiled from the curtain'),
      d('bike-wheel', 322, 484, 38, 'resized', 'wheel', 'The bicycle wheel grew'),
    ],
  },
  {
    id: 'temple', name: 'Sunken Temple', sub: 'below the light', seed: 5505, time: 150,
    seedLine: 'Something down here is still counting…',
    story: 'The chest held {gems} that hummed, the {fish} thinned to a rumour, the {turtle} turned toward home, the statue opened its {eye}, the {coral} blushed, a {helmet} waited for its diver, the column {crack}ed like ice, the {bubbles} doubled, a {pearl} kept its counsel, the {shell} changed its stripes, and the {manta} was gone before anyone could thank it.',
    diffs: [
      d('chest-gems', 302, 468, 44, 'color', 'gems', 'The treasure changed colour'),
      d('fish-school', 142, 148, 42, 'count', 'fish', 'The fish school thinned'),
      d('turtle', 472, 178, 44, 'flipped', 'turtle', 'The turtle turned around'),
      d('statue-eye', 302, 216, 40, 'light', 'eye', 'The statue opened its eye'),
      d('coral', 92, 458, 40, 'color', 'coral', 'The coral changed colour'),
      d('jellyfish', 532, 322, 38, 'shape', 'helmet', 'The jellyfish left a diver helmet'),
      d('column-crack', 172, 332, 38, 'pattern', 'crack', 'A crack spread down the column'),
      d('bubbles', 424, 382, 38, 'count', 'bubbles', 'More bubbles rose'),
      d('pearl', 212, 504, 32, 'added', 'pearl', 'A pearl appeared'),
      d('shell', 542, 482, 36, 'pattern', 'shell', 'The shell pattern changed'),
      d('manta', 382, 88, 42, 'missing', 'manta', 'The manta ray vanished'),
    ],
  },
  {
    id: 'carnival', name: 'Midnight Carnival', sub: 'after closing', seed: 6606, time: 170,
    seedLine: 'The carnival closed an hour ago. Nobody told the lights…',
    story: 'The {moon} filled in after closing, a {balloon} slipped its string, the {fireworks} never came, the {flag} turned home, one {gondola} changed coats, the great {star} died politely, {bulbs} vanished from the wire, the tent traded {stripes}, the booth sold {tickets} to nowhere, a {unicorn} joined the carousel, the {candy} swirled itself, the clown {nose} grew, and {popcorn} appeared — as if someone were still watching.',
    diffs: [
      d('moon', 56, 64, 34, 'shape', 'moon', 'The crescent moon filled in'),
      d('balloon', 140, 112, 36, 'missing', 'balloon', 'A bunch of balloons vanished'),
      d('fireworks', 540, 82, 40, 'missing', 'fireworks', 'The fireworks never came'),
      d('tent-flag', 152, 198, 34, 'flipped', 'flag', 'The tent flag flipped'),
      d('gondola', 430, 62, 36, 'color', 'gondola', 'The top gondola changed colour'),
      d('wheel-star', 430, 192, 38, 'light', 'star', 'The wheel star went dark'),
      d('string-bulbs', 282, 248, 38, 'count', 'bulbs', 'Bulbs went missing from the wire'),
      d('tent-stripes', 150, 322, 44, 'pattern', 'stripes', 'The tent traded its stripes'),
      d('ticket-sign', 522, 332, 40, 'letter', 'tickets', 'The ticket sign respelled itself'),
      d('carousel-horse', 308, 438, 40, 'color', 'unicorn', 'The carousel horse became a unicorn'),
      d('cotton-candy', 84, 468, 36, 'color', 'candy', 'The cotton candy swirled'),
      d('clown-nose', 190, 472, 32, 'resized', 'nose', 'The clown nose grew'),
      d('popcorn-cart', 522, 468, 38, 'added', 'popcorn', 'A popcorn cart appeared'),
    ],
  },
];

export const TOTAL_DIFFS = LEVELS.reduce((n, l) => n + l.diffs.length, 0);
