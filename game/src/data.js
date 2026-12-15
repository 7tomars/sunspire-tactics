// Sunspire Tactics — static data: board geometry, terrain, unit classes and the two battle maps.
export const COLS = 10;
export const ROWS = 7;
export const TILE = 82;
export const OX = 28;            // board origin x
export const OY = 104;           // board origin y
export const W = 1280;
export const H = 720;
export const PANEL_X = 872;      // right-hand command panel

// Terrain: move cost (Infinity = impassable), defence bonus, dodge bonus, display name.
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, dodge: 0 },
  'F': { name: 'Forest', cost: 2, def: 2, dodge: 15 },
  'H': { name: 'Hill', cost: 2, def: 1, dodge: 5 },
  '~': { name: 'River', cost: Infinity, def: 0, dodge: 0 },
  '=': { name: 'Bridge', cost: 1, def: 0, dodge: 0 },
  '^': { name: 'Peak', cost: Infinity, def: 0, dodge: 0 },
  '+': { name: 'Fort', cost: 1, def: 3, dodge: 10 },
};

// Unit classes. range is [min, max] in Manhattan tiles. role text shows in the unit card.
export const CLASSES = {
  knight:  { label: 'Knight',  hp: 27, move: 3, range: [1, 1], atk: 9,  def: 3, hit: 92, color: '#2563eb', role: 'Armoured front line. Holds the bridge.' },
  lancer:  { label: 'Lancer',  hp: 22, move: 5, range: [1, 1], atk: 8,  def: 2, hit: 90, color: '#0891b2', role: 'Charge: +3 damage after moving 3+ tiles.' },
  archer:  { label: 'Archer',  hp: 18, move: 3, range: [2, 3], atk: 8,  def: 1, hit: 88, color: '#16a34a', role: 'Shoots 2–3 tiles. Hills add range and power.' },
  mage:    { label: 'Mage',    hp: 17, move: 3, range: [2, 2], atk: 10, def: 0, hit: 84, color: '#9333ea', role: 'Fireburst splashes 3 damage to neighbours.' },
  cleric:  { label: 'Cleric',  hp: 19, move: 3, range: [1, 1], atk: 5,  def: 1, hit: 90, color: '#f59e0b', role: 'Heal an ally within 2 tiles for 9 HP.' },
  brute:   { label: 'Brute',   hp: 26, move: 3, range: [1, 1], atk: 9,  def: 2, hit: 88, color: '#dc2626', role: 'Ember Warband muscle.' },
  raider:  { label: 'Raider',  hp: 20, move: 5, range: [1, 1], atk: 8,  def: 1, hit: 90, color: '#ea580c', role: 'Fast flanker. Charge hurts.' },
  bowman:  { label: 'Bowman',  hp: 17, move: 3, range: [2, 3], atk: 8,  def: 0, hit: 86, color: '#b91c1c', role: 'Warband archer.' },
  hexer:   { label: 'Hexer',   hp: 16, move: 3, range: [2, 2], atk: 9,  def: 0, hit: 82, color: '#be123c', role: 'Splashing hex-fire.' },
  warlord: { label: 'Warlord', hp: 34, move: 3, range: [1, 1], atk: 10, def: 4, hit: 92, color: '#7f1d1d', role: 'Boss of the Ember Warband.' },
};

export const HERO_NAMES = { knight: 'Bram', lancer: 'Sella', archer: 'Wren', mage: 'Odile', cleric: 'Pax' };

// Two battles. `party` is reused (healed and levelled) for map 2; `foes` differ per map.
export const MAPS = [
  {
    name: 'Battle 1 · Sunspire Ford',
    objective: 'Defeat the whole Ember Warband',
    rows: [
      '.F..H~.F..',
      '...F.~..H.',
      'H....~F...',
      '..F..=..F.',
      '....F~.H..',
      '.H...~...F',
      '..F.+~.F..',
    ],
    party: [['knight', 1, 3], ['lancer', 1, 1], ['archer', 0, 2], ['mage', 0, 5], ['cleric', 1, 5]],
    foes: [['brute', 8, 3], ['raider', 7, 2], ['raider', 7, 4], ['bowman', 9, 1], ['hexer', 9, 5], ['warlord', 9, 3]],
  },
  {
    name: 'Battle 2 · Ember Keep',
    objective: 'Break the Keep guard — Warlord included',
    rows: [
      '.^..F..F^.',
      '..F...+...',
      '.H..^^..H.',
      '....++....',
      '.F..^^..F.',
      '...H..H...',
      '.^..F..F^.',
    ],
    party: [['knight', 1, 3], ['lancer', 0, 1], ['archer', 0, 3], ['mage', 0, 5], ['cleric', 1, 5]],
    foes: [['brute', 7, 3], ['brute', 8, 5], ['raider', 6, 1], ['raider', 6, 5], ['bowman', 9, 2], ['hexer', 9, 4], ['warlord', 8, 3]],
  },
];
