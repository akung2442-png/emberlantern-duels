// Emberlantern Duels — the rules engine: game state, turn flow, combat,
// clan Resonance, and the Lantern Keeper's readable AI. Pure logic, no DOM:
// main.js renders what this returns and animates the events it emits.

import { CARDS, CLANS, LANES, PLAYER_DECK, KEEPER_DECK, DIFFICULTIES } from './cards.js';

// Small deterministic RNG so a seed always deals the same duel.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let uid = 1;
export function makeCard(id) {
  const base = CARDS[id];
  return {
    uid: uid++, id, ...base,
    abilities: [...(base.abilities || [])],
    curHp: base.hp || 0, bonusAtk: 0,
    ready: false, attacked: false, wardUp: (base.abilities || []).includes('ward'),
    frozen: false,
  };
}

function shuffled(ids, rng) {
  const deck = ids.map(makeCard);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function duelist(name, hp, deckIds, rng) {
  return {
    name, hp, maxHp: hp, deck: shuffled(deckIds, rng), hand: [],
    board: [null, null, null], energy: 0, maxEnergy: 0, fatigue: 0,
    playedThisTurn: [], resonanceDone: {},
  };
}

export function newGame({ seed = 1, difficulty = 'keeper' } = {}) {
  const rng = makeRng(seed);
  const diff = DIFFICULTIES.find(d => d.id === difficulty) || DIFFICULTIES[1];
  const state = {
    rng, difficulty: diff, turn: 1, phase: 'player', winner: null,
    player: duelist('You — the Challenger', 30, PLAYER_DECK, rng),
    keeper: duelist('The Lantern Keeper', diff.keeperHp, KEEPER_DECK, rng),
    log: [], stats: { damageDealt: 0, cardsPlayed: 0, biggestHit: 0, resonances: 0, turns: 1 },
    intent: 'The Keeper watches your lanterns.',
  };
  drawCards(state, state.player, 5);
  drawCards(state, state.keeper, diff.keeperDraw);
  startTurn(state, state.player, true);
  pushLog(state, 'Nine lanterns lit. The duel begins — your move.');
  return state;
}

export function pushLog(state, text, kind = '') {
  state.log.push({ text, kind });
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

export function drawCards(state, who, n, events = []) {
  for (let i = 0; i < n; i++) {
    if (who.deck.length === 0) {
      who.fatigue += 1;
      damageHero(state, who, who.fatigue, events, 'fatigue');
      pushLog(state, `${who.name} reaches into an empty deck — ${who.fatigue} fatigue damage.`, 'bad');
      continue;
    }
    const card = who.deck.pop();
    if (who.hand.length >= 7) {
      pushLog(state, `${who.name}'s hand is full — ${card.name} burns away.`, 'bad');
    } else {
      who.hand.push(card);
    }
  }
}

function startTurn(state, who, first = false) {
  who.maxEnergy = Math.min(8, 2 + state.turn);
  who.energy = who.maxEnergy;
  who.playedThisTurn = [];
  who.resonanceDone = {};
  for (const c of who.board) {
    if (!c) continue;
    c.ready = !c.frozen;
    c.attacked = false;
    c.frozen = false;
  }
  if (!first) drawCards(state, who, 1);
}

// Attack value including lane affinity and Resonance bonuses.
export function effectiveAtk(card, laneIndex) {
  const laneClan = LANES[laneIndex].clan;
  const affinity = card.clan === laneClan || card.clan === 'storm' ? 1 : 0;
  return card.atk + card.bonusAtk + affinity;
}

export function hasAffinity(card, laneIndex) {
  return card.clan === LANES[laneIndex].clan || card.clan === 'storm';
}

export function legalAttackTargets(state, attackerSide) {
  const defender = attackerSide === 'player' ? state.keeper : state.player;
  const guards = defender.board
    .map((c, lane) => (c && c.abilities.includes('guard') ? { side: other(attackerSide), lane } : null))
    .filter(Boolean);
  if (guards.length) return guards;
  const targets = defender.board
    .map((c, lane) => (c ? { side: other(attackerSide), lane } : null))
    .filter(Boolean);
  targets.push({ side: other(attackerSide), lane: -1 }); // the hero
  return targets;
}

export function other(side) { return side === 'player' ? 'keeper' : 'player'; }

function damageHero(state, who, amount, events, source = '') {
  if (amount <= 0 || state.winner) return;
  who.hp -= amount;
  events.push({ type: 'heroDamage', side: who === state.player ? 'player' : 'keeper', amount, source });
  if (who === state.keeper) {
    state.stats.damageDealt += amount;
    state.stats.biggestHit = Math.max(state.stats.biggestHit, amount);
  }
  checkWinner(state, events);
}

function healHero(state, who, amount, events) {
  const healed = Math.min(amount, who.maxHp - who.hp);
  if (healed <= 0) return;
  who.hp += healed;
  events.push({ type: 'heroHeal', side: who === state.player ? 'player' : 'keeper', amount: healed });
}

function damageCreature(state, owner, lane, amount, events, { venom = false } = {}) {
  const card = owner.board[lane];
  if (!card || amount <= 0) return 0;
  if (card.wardUp) {
    card.wardUp = false;
    events.push({ type: 'wardPop', side: owner === state.player ? 'player' : 'keeper', lane });
    pushLog(state, `${card.name}'s ward shatters — no damage.`);
    return 0;
  }
  card.curHp -= amount;
  events.push({ type: 'creatureDamage', side: owner === state.player ? 'player' : 'keeper', lane, amount });
  if (venom && card.curHp > 0) {
    card.curHp = 0;
    pushLog(state, `Venom takes ${card.name}.`, 'bad');
  }
  if (card.curHp <= 0) {
    owner.board[lane] = null;
    events.push({ type: 'creatureDeath', side: owner === state.player ? 'player' : 'keeper', lane, name: card.name });
    pushLog(state, `${card.name} falls.`);
  }
  return amount;
}

function checkWinner(state, events) {
  if (state.winner) return;
  if (state.keeper.hp <= 0) state.winner = 'player';
  else if (state.player.hp <= 0) state.winner = 'keeper';
  if (state.winner) {
    state.phase = 'over';
    events.push({ type: 'gameOver', winner: state.winner });
    pushLog(state, state.winner === 'player'
      ? 'The ninth lantern gutters out. You win the duel!'
      : 'Your lanterns go dark one by one. The Keeper wins.', state.winner === 'player' ? 'good' : 'bad');
  }
}

// Play a creature from hand into a lane, or cast a spell. For targeted
// spells, target is {side, lane} with lane -1 meaning that side's hero.
// Returns {ok, events, error}.
export function playCard(state, side, handIndex, lane = null, target = null) {
  const events = [];
  const me = state[side];
  const foe = state[other(side)];
  const card = me.hand[handIndex];
  if (!card || state.winner) return { ok: false, error: 'No card there.', events };
  if (card.cost > me.energy) return { ok: false, error: `Needs ${card.cost} lanterns — you have ${me.energy}.`, events };
  if (card.kind === 'creature') {
    if (lane === null || lane < 0 || lane > 2) return { ok: false, error: 'Choose a lane.', events };
    if (me.board[lane]) return { ok: false, error: 'That lane is occupied.', events };
  }
  if (card.kind === 'spell' && (card.spell === 'damage3' || card.spell === 'bounce') && !target) {
    return { ok: false, error: 'Choose a target.', events };
  }

  me.energy -= card.cost;
  me.hand.splice(handIndex, 1);
  if (side === 'player') state.stats.cardsPlayed += 1;
  events.push({ type: 'play', side, card: card.name, clan: card.clan });

  if (card.kind === 'creature') {
    card.ready = card.abilities.includes('rush');
    card.attacked = false;
    me.board[lane] = card;
    pushLog(state, `${me.name} plays ${card.name} in the ${LANES[lane].name}.`);
    for (const ab of card.abilities) {
      if (ab === 'mend3') healHero(state, me, 3, events);
      if (ab === 'mend2') healHero(state, me, 2, events);
      if (ab === 'draw1') drawCards(state, me, 1, events);
      if (ab === 'surge2') damageHero(state, foe, 2, events, 'surge');
    }
  } else {
    pushLog(state, `${me.name} casts ${card.name}.`);
    castSpell(state, side, card, target, events);
  }

  // Clan Resonance: the second card of a clan in one turn rings the bell.
  me.playedThisTurn.push(card.clan);
  const sameClan = me.playedThisTurn.filter(c => c === card.clan).length;
  if (sameClan === 2 && !me.resonanceDone[card.clan] && !state.winner) {
    me.resonanceDone[card.clan] = true;
    if (side === 'player') state.stats.resonances += 1;
    events.push({ type: 'resonance', side, clan: card.clan });
    pushLog(state, CLANS[card.clan].resonance, 'good');
    if (card.clan === 'ember') damageHero(state, foe, 2, events, 'resonance');
    if (card.clan === 'tide') drawCards(state, me, 1, events);
    if (card.clan === 'grove') healHero(state, me, 3, events);
    if (card.clan === 'storm') for (const c of me.board) if (c) c.bonusAtk += 1;
  }
  updateIntent(state);
  return { ok: true, events };
}

function castSpell(state, side, card, target, events) {
  const me = state[side];
  const foe = state[other(side)];
  if (card.spell === 'damage3' && target) {
    const owner = state[target.side];
    if (target.lane === -1) damageHero(state, owner, 3, events, 'spell');
    else damageCreature(state, owner, target.lane, 3, events);
  }
  if (card.spell === 'bounce' && target && target.lane >= 0) {
    const owner = state[target.side];
    const bounced = owner.board[target.lane];
    if (bounced) {
      owner.board[target.lane] = null;
      bounced.curHp = bounced.hp;
      bounced.bonusAtk = 0;
      bounced.wardUp = bounced.abilities.includes('ward');
      events.push({ type: 'bounce', side: target.side, lane: target.lane, name: bounced.name });
      if (owner.hand.length < 7) {
        owner.hand.push(bounced);
        pushLog(state, `${bounced.name} is swept back to hand.`);
      } else {
        pushLog(state, `${bounced.name} is swept away — no room in hand, it burns.`, 'bad');
      }
    }
  }
  if (card.spell === 'healDraw') {
    healHero(state, me, 4, events);
    drawCards(state, me, 1, events);
  }
  if (card.spell === 'damageAll2') {
    for (let lane = 0; lane < 3; lane++) damageCreature(state, foe, lane, 2, events);
  }
}

// Attack with the creature in `lane` at target {side, lane} (lane -1 = hero).
export function attack(state, side, lane, target) {
  const events = [];
  const me = state[side];
  const foe = state[other(side)];
  const attacker = me.board[lane];
  if (!attacker || state.winner) return { ok: false, error: 'No attacker there.', events };
  if (!attacker.ready || attacker.attacked) {
    return { ok: false, error: attacker.frozen ? 'It is still shaking off the cold.' : 'It cannot attack yet.', events };
  }
  const legal = legalAttackTargets(state, side);
  if (!legal.some(t => t.side === target.side && t.lane === target.lane)) {
    return { ok: false, error: 'A Guard creature blocks that attack.', events };
  }
  attacker.attacked = true;
  const power = effectiveAtk(attacker, lane);
  events.push({ type: 'attack', side, lane, target, power, name: attacker.name });

  if (target.lane === -1) {
    pushLog(state, `${attacker.name} strikes ${foe.name} for ${power}.`, side === 'player' ? 'good' : 'bad');
    damageHero(state, foe, power, events, 'attack');
  } else {
    const defender = foe.board[target.lane];
    const counter = effectiveAtk(defender, target.lane);
    pushLog(state, `${attacker.name} (${power}) crashes into ${defender.name} (${counter}).`);
    const hpBefore = defender.curHp;
    damageCreature(state, foe, target.lane, power, events, { venom: attacker.abilities.includes('venom') });
    if (attacker.abilities.includes('pierce') && power > hpBefore && !foe.board[target.lane]) {
      damageHero(state, foe, power - hpBefore, events, 'pierce');
      pushLog(state, `Pierce: ${power - hpBefore} spills through to ${foe.name}.`);
    }
    if (me.board[lane]) {
      damageCreature(state, me, lane, counter, events, { venom: defender.abilities.includes('venom') });
    }
  }
  updateIntent(state);
  return { ok: true, events };
}

// The Keeper's intent, in plain words, so its choices can be read and
// countered: it announces what it is about to care about.
export function updateIntent(state) {
  const k = state.keeper;
  const p = state.player;
  const ready = k.board.filter(c => c && c.ready && !c.attacked);
  const guards = p.board.filter(c => c && c.abilities.includes('guard'));
  const faceDamage = ready.reduce((sum, c) => sum + effectiveAtk(c, k.board.indexOf(c)), 0);
  if (state.winner) state.intent = state.winner === 'player' ? 'The Keeper bows to the ninth flame.' : 'The Keeper trims the wicks, satisfied.';
  else if (guards.length && ready.length) state.intent = `Intent: the Keeper must break your Guard (${guards.map(g => g.name).join(', ')}) before it can reach you.`;
  else if (faceDamage >= p.hp && ready.length) state.intent = `Intent: lethal on the table — ${faceDamage} damage is aimed at your hero. Guard up or heal!`;
  else if (ready.length) state.intent = `Intent: ${ready.length} creature${ready.length > 1 ? 's' : ''} ready — expect about ${faceDamage} damage, aimed at your hero unless you give it a better trade.`;
  else if (k.hand.length >= 5) state.intent = 'Intent: a full hand and a quiet board — the Keeper is saving lanterns for something large.';
  else if (k.hp <= 10) state.intent = 'Intent: wounded, the Keeper will trade creatures and look for healing.';
  else state.intent = 'Intent: the Keeper is building its board. Race it, or remove its biggest creature.';
  return state.intent;
}

// ---- The Keeper's turn: greedy, legible, and beatable ----
// Plays its most valuable affordable cards (preferring its affinity lane and
// completing a Resonance), casts spells at sensible targets, then attacks:
// favourable trades first, otherwise the hero. Returns the event list so the
// UI can animate each step in order.
export function keeperTurn(state) {
  const events = [];
  const k = state.keeper;
  const p = state.player;
  state.phase = 'keeper';
  startTurn(state, k);
  pushLog(state, `— Turn ${state.turn}: the Keeper moves. —`);

  // Cast / play loop: re-scan after each play since energy and hand change.
  let guard = 0;
  while (!state.winner && guard++ < 12) {
    const move = chooseKeeperPlay(state);
    if (!move) break;
    const res = playCard(state, 'keeper', move.handIndex, move.lane, move.target);
    if (!res.ok) break;
    events.push(...res.events);
  }

  // Attacks: best trade first, then face.
  for (let lane = 0; lane < 3 && !state.winner; lane++) {
    const c = k.board[lane];
    if (!c || !c.ready || c.attacked) continue;
    const target = chooseKeeperAttack(state, lane);
    if (!target) continue;
    const res = attack(state, 'keeper', lane, target);
    if (res.ok) events.push(...res.events);
  }

  if (!state.winner) {
    state.turn += 1;
    state.stats.turns = state.turn;
    state.phase = 'player';
    startTurn(state, p);
    pushLog(state, `— Turn ${state.turn}: your move (${p.energy} lanterns). —`, 'good');
  }
  updateIntent(state);
  return events;
}

function cardValue(card) {
  if (card.kind === 'spell') return card.cost * 2 + 1;
  let v = card.atk + card.hp + card.abilities.length * 1.5;
  if (card.abilities.includes('guard')) v += 1;
  if (card.abilities.includes('rush')) v += 1;
  return v;
}

function chooseKeeperPlay(state) {
  const k = state.keeper;
  const p = state.player;
  const emptyLanes = [0, 1, 2].filter(l => !k.board[l]);
  let best = null;
  k.hand.forEach((card, handIndex) => {
    if (card.cost > k.energy) return;
    let score = cardValue(card) - card.cost * 0.4;
    // Completing a Resonance is worth real points.
    if (k.playedThisTurn.includes(card.clan) && !k.resonanceDone[card.clan]) score += 3;
    if (card.kind === 'creature') {
      if (!emptyLanes.length) return;
      const lane = emptyLanes.find(l => hasAffinity(card, l)) ?? emptyLanes[0];
      if (hasAffinity(card, lane)) score += 1;
      if (card.abilities.includes('mend3') || card.abilities.includes('mend2')) {
        score += k.hp <= k.maxHp - 6 ? 2 : -2;
      }
      if (!best || score > best.score) best = { handIndex, lane, target: null, score };
    } else if (card.spell === 'damage3') {
      // Kill the biggest player creature it can, else burn the hero if low.
      let target = null;
      p.board.forEach((c, lane) => {
        if (c && c.curHp <= 3 && (!target || cardValue(c) > cardValue(p.board[target.lane]))) {
          target = { side: 'player', lane };
        }
      });
      if (!target && p.hp <= 9) target = { side: 'player', lane: -1 };
      if (!target) return;
      if (!best || score + 2 > best.score) best = { handIndex, lane: null, target, score: score + 2 };
    } else if (card.spell === 'bounce') {
      let target = null;
      p.board.forEach((c, lane) => {
        if (c && c.cost >= 4 && (!target || cardValue(c) > cardValue(p.board[target.lane]))) {
          target = { side: 'player', lane };
        }
      });
      if (!target) return;
      if (!best || score + 1 > best.score) best = { handIndex, lane: null, target, score: score + 1 };
    } else if (card.spell === 'healDraw') {
      if (k.hp > k.maxHp - 5 && k.hand.length > 3) return;
      if (!best || score > best.score) best = { handIndex, lane: null, target: null, score };
    } else if (card.spell === 'damageAll2') {
      const hits = p.board.filter(c => c && c.curHp <= 2).length;
      const total = p.board.filter(Boolean).length;
      if (total < 2 && hits < 1) return;
      if (!best || score + hits * 2 > best.score) best = { handIndex, lane: null, target: null, score: score + hits * 2 };
    }
  });
  return best;
}

function chooseKeeperAttack(state, lane) {
  const k = state.keeper;
  const p = state.player;
  const attacker = k.board[lane];
  const power = effectiveAtk(attacker, lane);
  const legal = legalAttackTargets(state, 'keeper');
  const creatureTargets = legal.filter(t => t.lane >= 0);
  // Lethal first.
  const face = legal.find(t => t.lane === -1);
  if (face && power >= p.hp) return face;
  // A trade where we kill and survive, biggest victim first.
  let bestTrade = null;
  for (const t of creatureTargets) {
    const defender = p.board[t.lane];
    const kills = power >= defender.curHp || attacker.abilities.includes('venom');
    const survives = effectiveAtk(defender, t.lane) < attacker.curHp && !defender.abilities.includes('venom');
    const forced = !face; // a Guard must be attacked
    if ((kills && survives) || forced) {
      const score = cardValue(defender) + (kills ? 3 : 0) + (survives ? 2 : 0);
      if (!bestTrade || score > bestTrade.score) bestTrade = { ...t, score };
    }
  }
  if (bestTrade && (bestTrade.score >= 7 || !face)) return { side: 'player', lane: bestTrade.lane };
  if (face) {
    // Race unless badly behind on board and a trade removes a threat.
    const myBoard = k.board.filter(Boolean).length;
    const theirBoard = p.board.filter(Boolean).length;
    if (bestTrade && theirBoard > myBoard + 1) return { side: 'player', lane: bestTrade.lane };
    return face;
  }
  return creatureTargets[0] || null;
}
