// Emberlantern Duels — the card pool: four lantern clans, their creatures,
// their spells, and the curated 24-card decks both duelists draw from.
// Every name, creature and spell here is original to this game.

export const CLANS = {
  ember: { name: 'Ember', icon: 'flame', color: '#ff7a3c', deep: '#8a2b12', glow: 'rgba(255,122,60,.55)',
           resonance: 'Ember Resonance: deal 2 to the enemy hero.' },
  tide:  { name: 'Tide', icon: 'wave', color: '#39c2d7', deep: '#0d4a63', glow: 'rgba(57,194,215,.5)',
           resonance: 'Tide Resonance: draw a card.' },
  grove: { name: 'Grove', icon: 'leaf', color: '#7ed957', deep: '#245c1e', glow: 'rgba(126,217,87,.45)',
           resonance: 'Grove Resonance: restore 3 life.' },
  storm: { name: 'Storm', icon: 'bolt', color: '#b388ff', deep: '#3d1e73', glow: 'rgba(179,136,255,.5)',
           resonance: 'Storm Resonance: your creatures gain +1 attack.' },
};

// The three lanes of the table. A creature standing in its own clan's lane
// fights with +1 attack; Storm creatures are wild and gain it in any lane.
export const LANES = [
  { clan: 'ember', name: 'Ember Lane' },
  { clan: 'tide', name: 'Tide Lane' },
  { clan: 'grove', name: 'Grove Lane' },
];

// kind: 'creature' | 'spell'. Abilities: rush (attacks the turn it arrives),
// guard (enemies must attack it first), venom (destroys any creature it
// damages), pierce (excess damage spills to the hero), ward (ignores the
// first damage it would take), mend N (restore N life when played),
// draw N (draw N when played), surge N (deal N to the enemy hero when played).
export const CARDS = {
  // ---- Ember: fast, hot, fragile ----
  sparkImp:    { name: 'Spark Imp', clan: 'ember', kind: 'creature', cost: 1, atk: 2, hp: 1, art: 'imp',
                 text: 'A grin made of cinders.' },
  cinderFox:   { name: 'Cinder Fox', clan: 'ember', kind: 'creature', cost: 2, atk: 3, hp: 2, art: 'fox',
                 abilities: ['rush'], text: 'Rush. It was already behind you.' },
  coalGolem:   { name: 'Coal Golem', clan: 'ember', kind: 'creature', cost: 4, atk: 4, hp: 6, art: 'golem',
                 abilities: ['guard'], text: 'Guard. Warm to the touch, briefly.' },
  ashwingRoc:  { name: 'Ashwing Roc', clan: 'ember', kind: 'creature', cost: 5, atk: 6, hp: 4, art: 'roc',
                 abilities: ['surge2'], text: 'When played, deal 2 to the enemy hero.' },
  lanternOil:  { name: 'Lantern Oil', clan: 'ember', kind: 'spell', cost: 2, art: 'oil', spell: 'damage3',
                 text: 'Deal 3 damage to any creature or hero.' },
  // ---- Tide: patient, slippery, card-hungry ----
  mistEel:     { name: 'Mist Eel', clan: 'tide', kind: 'creature', cost: 2, atk: 2, hp: 3, art: 'eel',
                 abilities: ['venom'], text: 'Venom. One touch is enough.' },
  coralKnight: { name: 'Coral Knight', clan: 'tide', kind: 'creature', cost: 3, atk: 3, hp: 4, art: 'knight',
                 abilities: ['guard'], text: 'Guard. The reef remembers its oaths.' },
  pearlOracle: { name: 'Pearl Oracle', clan: 'tide', kind: 'creature', cost: 3, atk: 2, hp: 3, art: 'oracle',
                 abilities: ['draw1'], text: 'When played, draw a card.' },
  leviathanPup:{ name: 'Leviathan Pup', clan: 'tide', kind: 'creature', cost: 5, atk: 5, hp: 7, art: 'leviathan',
                 text: 'It will grow. That is the threat.' },
  riptide:     { name: 'Riptide', clan: 'tide', kind: 'spell', cost: 3, art: 'riptide', spell: 'bounce',
                 text: 'Return an enemy creature to its hand.' },
  // ---- Grove: sturdy, healing, slow to anger ----
  thornSprite: { name: 'Thorn Sprite', clan: 'grove', kind: 'creature', cost: 1, atk: 1, hp: 2, art: 'sprite',
                 abilities: ['pierce'], text: 'Pierce. Small hole, long leak.' },
  briarWolf:   { name: 'Briar Wolf', clan: 'grove', kind: 'creature', cost: 2, atk: 3, hp: 2, art: 'wolf',
                 text: 'It hunts by the smell of rain.' },
  mossStag:    { name: 'Moss Stag', clan: 'grove', kind: 'creature', cost: 3, atk: 3, hp: 5, art: 'stag',
                 abilities: ['mend3'], text: 'When played, restore 3 life.' },
  elderTreant: { name: 'Elder Treant', clan: 'grove', kind: 'creature', cost: 5, atk: 4, hp: 8, art: 'treant',
                 abilities: ['guard', 'mend2'], text: 'Guard. When played, restore 2 life.' },
  secondDawn:  { name: 'Second Dawn', clan: 'grove', kind: 'spell', cost: 2, art: 'dawn', spell: 'healDraw',
                 text: 'Restore 4 life and draw a card.' },
  // ---- Storm: wild, sudden, everywhere at once ----
  galeFalcon:  { name: 'Gale Falcon', clan: 'storm', kind: 'creature', cost: 2, atk: 3, hp: 2, art: 'falcon',
                 abilities: ['rush'], text: 'Rush. The wind files no flight plan.' },
  voltSerpent: { name: 'Volt Serpent', clan: 'storm', kind: 'creature', cost: 3, atk: 4, hp: 3, art: 'serpent',
                 abilities: ['venom'], text: 'Venom. It hums before it strikes.' },
  runeWarden:  { name: 'Rune Warden', clan: 'storm', kind: 'creature', cost: 4, atk: 3, hp: 5, art: 'warden',
                 abilities: ['ward', 'guard'], text: 'Ward, Guard. The first blow finds only light.' },
  tempestDjinn:{ name: 'Tempest Djinn', clan: 'storm', kind: 'creature', cost: 5, atk: 6, hp: 5, art: 'djinn',
                 abilities: ['pierce'], text: 'Pierce. It negotiates in thunder.' },
  starfall:    { name: 'Starfall', clan: 'storm', kind: 'spell', cost: 4, art: 'starfall', spell: 'damageAll2',
                 text: 'Deal 2 damage to every enemy creature.' },
};

export const ABILITY_LABEL = {
  rush: 'RUSH', guard: 'GUARD', venom: 'VENOM', pierce: 'PIERCE', ward: 'WARD',
  mend3: 'MEND 3', mend2: 'MEND 2', draw1: 'DRAW', surge2: 'SURGE 2',
};

// 24 cards each: two copies of the ten workhorses, one each of the four
// finishers. The Keeper's deck leans heavier; the player's leans faster.
export const PLAYER_DECK = [
  'sparkImp', 'sparkImp', 'cinderFox', 'cinderFox', 'coalGolem', 'lanternOil', 'lanternOil',
  'mistEel', 'mistEel', 'coralKnight', 'pearlOracle', 'pearlOracle', 'riptide',
  'thornSprite', 'thornSprite', 'briarWolf', 'briarWolf', 'mossStag', 'secondDawn',
  'galeFalcon', 'galeFalcon', 'voltSerpent', 'runeWarden', 'starfall',
];
export const KEEPER_DECK = [
  'sparkImp', 'cinderFox', 'cinderFox', 'coalGolem', 'coalGolem', 'ashwingRoc', 'lanternOil',
  'mistEel', 'coralKnight', 'coralKnight', 'pearlOracle', 'leviathanPup', 'riptide',
  'thornSprite', 'briarWolf', 'mossStag', 'mossStag', 'elderTreant', 'secondDawn',
  'galeFalcon', 'voltSerpent', 'voltSerpent', 'runeWarden', 'tempestDjinn',
];

export const DIFFICULTIES = [
  { id: 'apprentice', name: 'Apprentice', keeperHp: 26, keeperDraw: 4,
    blurb: 'The Keeper is still learning your name. 26 life.' },
  { id: 'keeper', name: 'Lantern Keeper', keeperHp: 30, keeperDraw: 5,
    blurb: 'A fair duel under nine flames. 30 life.' },
  { id: 'stormlord', name: 'Stormlord', keeperHp: 34, keeperDraw: 6,
    blurb: 'The Keeper plays angry and draws deep. 34 life.' },
];
