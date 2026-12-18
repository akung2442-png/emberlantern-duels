// Emberlantern Duels — rendering: card faces, hand-drawn SVG creature art,
// hero portraits, and the table. Everything visual is generated here or in
// style.css; the game ships no image files.

import { CLANS, ABILITY_LABEL, LANES } from './cards.js';
import { effectiveAtk, hasAffinity } from './engine.js';

export function clanIcon(clan, size = 18) {
  const paths = {
    flame: 'M12 2c1 4-3 5-3 8a3.5 3.5 0 0 0 7 0c0-1-.5-2-1-3 2 1 3.5 3.2 3.5 5.5A6.5 6.5 0 0 1 12 19a6.5 6.5 0 0 1-6.5-6.5C5.5 7 11 6 12 2z',
    wave: 'M2 9c3-3 6-3 9 0s6 3 9 0v3c-3 3-6 3-9 0S5 9 2 12zM2 15c3-3 6-3 9 0s6 3 9 0v3c-3 3-6 3-9 0S5 15 2 18z',
    leaf: 'M20 4C11 4 5 9 4 18l-1 2 2-1C14 18 20 12 20 4zM6 16c2-5 6-8 10-9-3 3-6 6-8 9z',
    bolt: 'M13 2L4 14h6l-1 8 9-12h-6z',
  };
  return `<svg class="clan-icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[CLANS[clan].icon]}" fill="currentColor"/></svg>`;
}

// One original silhouette per card, drawn as a single bold path so it stays
// readable at thumbnail size against its clan's painted sky.
const ART_PATHS = {
  imp: 'M50 18l6 12 14-4-8 10c6 3 9 9 8 16l14 8-16 3c-1 8-8 13-18 13S33 81 32 73L16 70l14-8c-1-7 2-13 8-16l-8-10 14 4z M42 52a4 4 0 1 0 .1 0zM58 52a4 4 0 1 0 .1 0z',
  fox: 'M22 30l14 10c5-4 12-6 18-4l16-8-4 16c6 6 8 14 5 22l9 14-16-3c-6 6-15 8-24 5L24 88l4-16c-6-5-9-13-7-21l-9-9 12 2z M44 54a4 4 0 1 0 .1 0zM62 52a4 4 0 1 0 .1 0z',
  golem: 'M34 22h32l8 16v34l-12 14H38L26 72V38z M42 44a5 5 0 1 0 .1 0zM60 44a5 5 0 1 0 .1 0zM40 64h22l-4 8H44z',
  roc: 'M50 30c4 0 8 3 9 7l26-12-10 20c8 2 13 8 15 16l-18-6c-2 10-11 17-22 17S30 65 28 55l-18 6c2-8 7-14 15-16L15 25l26 12c1-4 5-7 9-7z M46 44a4 4 0 1 0 .1 0zM56 44a4 4 0 1 0 .1 0z',
  oil: 'M50 12c8 14 20 26 20 42a20 20 0 1 1-40 0c0-16 12-28 20-42z M42 58a8 10 0 0 0 8 12 8 10 0 0 0-8-12z',
  eel: 'M14 66c14-4 16-18 30-20 12-2 14-14 26-16l16-10-4 16c6 4 7 12 2 18-12 14-30 4-42 12-10 7-8 16-20 18l-14 4 6-12c-4-2-5-6 0-10z M74 38a4 4 0 1 0 .1 0z',
  knight: 'M50 10l26 10v26c0 20-12 32-26 40C36 78 24 66 24 46V20z M50 22l14 6v18c0 13-7 21-14 27-7-6-14-14-14-27V28z',
  oracle: 'M50 16c20 0 36 14 40 34-4 20-20 34-40 34S14 70 10 50c4-20 20-34 40-34z M50 32a18 18 0 1 0 .1 0zM50 42a8 8 0 1 0 .1 0z',
  leviathan: 'M8 62c10-16 26-24 44-22l8-18 6 14c10 2 18 8 22 18l-14 2c2 10-4 20-14 24l4 10-14-6c-14 4-30-2-38-14L4 76z M66 52a4 4 0 1 0 .1 0z',
  riptide: 'M50 14a36 36 0 1 1-25 61l8-8a25 25 0 1 0 17-42l-6 12 20-4-6 19-8-11z',
  sprite: 'M50 24l7 14 16-6-8 14c8 4 12 12 11 21l13 9-16 3c-2 9-11 15-23 15S29 88 27 79L11 76l13-9c-1-9 3-17 11-21l-8-14 16 6z M43 56a4 4 0 1 0 .1 0zM58 56a4 4 0 1 0 .1 0z',
  wolf: 'M24 22l16 12c6-3 13-3 19 1l17-9-5 17c7 7 9 17 5 26l8 13-17-4c-7 7-18 9-27 5l-15 6 5-16c-7-6-10-15-8-24L12 38l14 3z M45 54a4 4 0 1 0 .1 0zM63 52a4 4 0 1 0 .1 0z',
  stag: 'M30 14l6 16M70 14l-6 16M24 28l14 6M76 28l-14 6M50 34c10 0 18 8 18 19 0 14-8 25-18 33-10-8-18-19-18-33 0-11 8-19 18-19z M42 56a4 4 0 1 0 .1 0zM58 56a4 4 0 1 0 .1 0z',
  treant: 'M50 8l8 18 18-8-8 18c10 6 14 18 10 30l12 12-18 2c-2 10-11 16-22 16S30 90 28 80L10 78l12-12c-4-12 0-24 10-30l-8-18 18 8z M42 52a4 4 0 1 0 .1 0zM59 52a4 4 0 1 0 .1 0zM42 68c5 4 11 4 16 0l-3 7H45z',
  dawn: 'M50 26a24 24 0 0 1 24 24H26a24 24 0 0 1 24-24zM14 62h72l-6 10H20zM50 8v10M22 18l7 8M78 18l-7 8',
  falcon: 'M50 28c3 0 6 2 8 5l30-16-12 24c7 3 11 9 12 17l-18-7c-3 10-11 16-20 16S33 61 30 51l-18 7c1-8 5-14 12-17L12 17l30 16c2-3 5-5 8-5z M46 42a4 4 0 1 0 .1 0zM55 42a4 4 0 1 0 .1 0z',
  serpent: 'M20 78c16 2 20-12 34-14 12-2 14-12 24-16l14-12-2 16c6 5 6 14 0 20-12 12-28 4-40 10-9 5-9 12-20 13l-14 1 8-10c-5-1-7-5-4-8z M76 44a4 4 0 1 0 .1 0z',
  warden: 'M50 8l24 14v30L50 92 26 52V22z M50 24l12 8v18L50 72 38 50V32zM50 38l6 12-6 12-6-12z',
  djinn: 'M34 84h32l6 8H28zM50 18c12 0 20 9 20 20 0 8-4 13-9 17l4 17H35l4-17c-5-4-9-9-9-17 0-11 8-20 20-20z M43 42a4 4 0 1 0 .1 0zM58 42a4 4 0 1 0 .1 0z',
  starfall: 'M50 8l7 22 23-6-16 17 16 17-23-6-7 22-7-22-23 6 16-17-16-17 23 6zM22 84l4 8 4-8M70 84l4 8 4-8',
};

const SKY = {
  ember: ['#3a1408', '#93320f', '#ff9a4d'],
  tide: ['#06283d', '#0d5a7a', '#4fd8e8'],
  grove: ['#0d2b12', '#2c6e2a', '#a5e86b'],
  storm: ['#1d0f3d', '#4b2683', '#c39bff'],
};

export function cardArt(card) {
  const [dark, mid, light] = SKY[card.clan];
  const id = `sky-${card.uid || card.id}`;
  return `<svg class="card-art" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${dark}"/><stop offset=".62" stop-color="${mid}"/><stop offset="1" stop-color="${light}"/>
    </linearGradient></defs>
    <rect width="100" height="100" fill="url(#${id})"/>
    <circle cx="78" cy="20" r="11" fill="#fff7dd" opacity=".92"/>
    <circle cx="18" cy="16" r="1.8" fill="#fff" opacity=".8"/><circle cx="34" cy="10" r="1.3" fill="#fff" opacity=".7"/>
    <circle cx="60" cy="12" r="1.5" fill="#fff" opacity=".75"/><circle cx="90" cy="42" r="1.4" fill="#fff" opacity=".6"/>
    <path d="M0 82 L26 62 L48 78 L72 58 L100 80 L100 100 L0 100Z" fill="#000" opacity=".28"/>
    <path d="${ART_PATHS[card.art] || ART_PATHS.sprite}" fill="#141021" opacity=".94"/>
    <path d="${ART_PATHS[card.art] || ART_PATHS.sprite}" fill="none" stroke="${light}" stroke-width="1.6" opacity=".85"/>
  </svg>`;
}

function abilityChips(card) {
  const labels = (card.abilities || []).map(a => ABILITY_LABEL[a]).filter(Boolean);
  if (card.kind === 'spell') labels.push('SPELL');
  return labels.map(l => `<span class="chip">${l}</span>`).join('');
}

// A full card face, as it sits in the player's hand.
export function handCardHTML(card, { playable = false, selected = false, index = 0 } = {}) {
  const clan = CLANS[card.clan];
  const stats = card.kind === 'creature'
    ? `<span class="stat atk" title="Attack">⚔ ${card.atk}</span><span class="stat hp" title="Health">♥ ${card.hp}</span>`
    : `<span class="stat spell-stat">${clanIcon(card.clan, 16)} spell</span>`;
  return `<button type="button" class="card hand-card clan-${card.clan}${playable ? ' playable' : ''}${selected ? ' selected' : ''}"
      data-hand-index="${index}" style="--clan:${clan.color};--clan-deep:${clan.deep};--clan-glow:${clan.glow}"
      aria-label="${card.name}, cost ${card.cost}${card.kind === 'creature' ? `, attack ${card.atk}, health ${card.hp}` : ''}. ${card.text}">
    <span class="card-cost" title="Lantern cost">${card.cost}</span>
    <span class="card-name">${card.name}</span>
    <span class="card-clan">${clanIcon(card.clan, 15)} ${clan.name}</span>
    ${cardArt(card)}
    <span class="card-chips">${abilityChips(card)}</span>
    <span class="card-text">${card.text}</span>
    <span class="card-stats">${stats}</span>
    <span class="card-key">${index + 1}</span>
  </button>`;
}

// A creature standing on the table: bigger numbers, damage state, readiness.
export function boardCardHTML(card, side, lane, { targetable = false, canAttack = false, chosen = false } = {}) {
  if (!card) {
    return `<div class="lane-slot empty lane-${LANES[lane].clan}" data-side="${side}" data-lane="${lane}">
      <span class="lane-ghost">${clanIcon(LANES[lane].clan, 30)}</span>
      <span class="lane-name">${LANES[lane].name}</span>
      <span class="lane-hint">${CLANS[LANES[lane].clan].name} &amp; Storm +1 ⚔</span>
    </div>`;
  }
  const clan = CLANS[card.clan];
  const power = effectiveAtk(card, lane);
  const hurt = card.curHp < card.hp;
  const affinity = hasAffinity(card, lane);
  const classes = ['card', 'board-card', `clan-${card.clan}`];
  if (targetable) classes.push('targetable');
  if (canAttack) classes.push('can-attack');
  if (chosen) classes.push('chosen');
  if (!card.ready || card.attacked) classes.push('spent');
  if (card.wardUp) classes.push('warded');
  return `<button type="button" class="${classes.join(' ')}" data-side="${side}" data-lane="${lane}"
      style="--clan:${clan.color};--clan-deep:${clan.deep};--clan-glow:${clan.glow}"
      aria-label="${card.name}, attack ${power}, health ${card.curHp} of ${card.hp}${card.wardUp ? ', ward up' : ''}">
    <span class="card-cost small">${card.cost}</span>
    <span class="card-name">${card.name}</span>
    <span class="card-clan">${clanIcon(card.clan, 14)} ${clan.name}${affinity ? ' · +1 ⚔' : ''}</span>
    ${cardArt(card)}
    <span class="card-chips">${abilityChips(card)}${card.wardUp ? '<span class="chip ward-chip">WARD UP</span>' : ''}${card.frozen ? '<span class="chip">FROZEN</span>' : ''}</span>
    <span class="card-stats big">
      <span class="stat atk${power > card.atk ? ' boosted' : ''}">⚔ ${power}</span>
      <span class="stat hp${hurt ? ' hurt' : ''}">♥ ${card.curHp}</span>
    </span>
    ${canAttack ? '<span class="ready-flag">READY</span>' : ''}
    ${!card.ready && !card.attacked ? '<span class="sleep-flag">just arrived</span>' : ''}
  </button>`;
}

// The Keeper's hand: ornate card backs, count visible, faces hidden.
export function cardBackHTML(count) {
  let backs = '';
  for (let i = 0; i < count; i++) {
    backs += `<span class="card-back" style="--i:${i}"><span class="back-flame">${clanIcon('ember', 26)}</span></span>`;
  }
  return `<div class="keeper-hand" aria-label="The Keeper holds ${count} cards">${backs}</div>`;
}

export function heroHTML(who, side, { targetable = false } = {}) {
  const pct = Math.max(0, Math.min(100, (who.hp / who.maxHp) * 100));
  const lanterns = side === 'player'
    ? `<span class="lanterns" title="Lanterns (energy)">${Array.from({ length: who.maxEnergy }, (_, i) =>
        `<span class="lantern${i < who.energy ? ' lit' : ''}"></span>`).join('')}</span>
       <span class="energy-num">${who.energy}/${who.maxEnergy}</span>`
    : `<span class="deck-count">deck ${who.deck.length}</span>`;
  const portrait = side === 'keeper'
    ? `<svg viewBox="0 0 100 100" class="portrait-svg" aria-hidden="true">
         <circle cx="50" cy="50" r="48" fill="#1d1430"/>
         <path d="M50 8c16 8 24 22 24 40 0 24-10 38-24 44C36 86 26 72 26 48c0-18 8-32 24-40z" fill="#3a2a5e"/>
         <path d="M50 22c9 6 14 15 14 27 0 15-6 25-14 30-8-5-14-15-14-30 0-12 5-21 14-27z" fill="#f4e3c2"/>
         <circle cx="42" cy="50" r="4" fill="#241536"/><circle cx="58" cy="50" r="4" fill="#241536"/>
         <path d="M42 66c5 4 11 4 16 0" stroke="#8a5a2b" stroke-width="3" fill="none" stroke-linecap="round"/>
         <path d="M50 4l5 12-5-3-5 3z" fill="#ffb84d"/>
       </svg>`
    : `<svg viewBox="0 0 100 100" class="portrait-svg" aria-hidden="true">
         <circle cx="50" cy="50" r="48" fill="#2b1608"/>
         <path d="M50 10c15 4 24 17 24 34 0 22-10 38-24 46C36 82 26 66 26 44c0-17 9-30 24-34z" fill="#7a3b16"/>
         <path d="M50 24c9 3 15 12 15 24 0 14-6 25-15 31-9-6-15-17-15-31 0-12 6-21 15-24z" fill="#ffd9a8"/>
         <circle cx="43" cy="50" r="4" fill="#2b1608"/><circle cx="57" cy="50" r="4" fill="#2b1608"/>
         <path d="M42 65c5 5 11 5 16 0" stroke="#9c4a1a" stroke-width="3" fill="none" stroke-linecap="round"/>
         <path d="M28 30c8-12 36-12 44 0l-6 8c-10-7-22-7-32 0z" fill="#ffb84d"/>
       </svg>`;
  return `<button type="button" class="hero hero-${side}${targetable ? ' targetable' : ''}" data-hero="${side}"
      aria-label="${who.name}, ${who.hp} of ${who.maxHp} life">
    <span class="portrait">${portrait}</span>
    <span class="hero-meta">
      <span class="hero-name">${who.name}</span>
      <span class="hp-bar"><span class="hp-fill${pct <= 30 ? ' low' : ''}" style="width:${pct}%"></span></span>
      <span class="hero-row"><span class="hero-hp">♥ ${who.hp}<small>/${who.maxHp}</small></span>${lanterns}</span>
    </span>
  </button>`;
}
