// Emberlantern Duels — game flow and input: title screen, the duel table,
// mouse and keyboard play, event animation (floaters, shakes, lunges),
// help / pause / victory / defeat overlays, and screenshot staging.

import { CARDS, CLANS, DIFFICULTIES } from './cards.js';
import {
  newGame, playCard, attack, keeperTurn, legalAttackTargets, makeCard, updateIntent,
} from './engine.js';
import { handCardHTML, boardCardHTML, cardBackHTML, heroHTML, clanIcon } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

let state = null;
let difficulty = 'keeper';
let selectedHand = null;      // index into player.hand
let selectedAttacker = null;  // lane index
let busy = false;             // keeper animating / overlay up
let cursor = 0;               // keyboard cursor over actionable elements
let keyboardUsed = false;     // only paint the cursor once arrows are used
let overlayKind = null;       // 'help' | 'pause' | 'over'

/* ---------------- sky backdrop ---------------- */
function paintSky() {
  const canvas = $('sky');
  const ctx = canvas.getContext('2d');
  const stars = Array.from({ length: 150 }, () => ({
    x: Math.random(), y: Math.random() * 0.75, r: Math.random() * 1.5 + 0.4, tw: Math.random() * 6.28,
  }));
  const motes = Array.from({ length: 26 }, () => ({
    x: Math.random(), y: Math.random(), r: Math.random() * 3 + 1.4, v: Math.random() * 0.00016 + 0.00005, sway: Math.random() * 6.28,
  }));
  function frame(t) {
    canvas.width = innerWidth; canvas.height = innerHeight;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of stars) {
      ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t / 1400 + s.tw));
      ctx.fillStyle = '#fff7dd';
      ctx.beginPath(); ctx.arc(s.x * canvas.width, s.y * canvas.height, s.r, 0, 6.29); ctx.fill();
    }
    for (const m of motes) {
      m.y -= m.v; if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
      const x = (m.x + Math.sin(t / 2200 + m.sway) * 0.008) * canvas.width;
      const grad = ctx.createRadialGradient(x, m.y * canvas.height, 0, x, m.y * canvas.height, m.r * 5);
      grad.addColorStop(0, 'rgba(255,200,110,.85)');
      grad.addColorStop(1, 'rgba(255,170,70,0)');
      ctx.globalAlpha = 0.8; ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(x, m.y * canvas.height, m.r * 5, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/* ---------------- record ---------------- */
function loadRecord() {
  try { return JSON.parse(localStorage.getItem('emberlantern-record') || '{"wins":0,"losses":0}'); }
  catch { return { wins: 0, losses: 0 }; }
}
function saveRecord(rec) {
  try { localStorage.setItem('emberlantern-record', JSON.stringify(rec)); } catch { /* private mode */ }
}
function showRecord() {
  const rec = loadRecord();
  $('titleRecord').textContent = rec.wins + rec.losses > 0
    ? `Your record against the Keeper: ${rec.wins} win${rec.wins === 1 ? '' : 's'} · ${rec.losses} loss${rec.losses === 1 ? '' : 'es'}`
    : '';
}

/* ---------------- title ---------------- */
function buildTitle() {
  const samples = ['cinderFox', 'coralKnight', 'mossStag', 'tempestDjinn'];
  $('titleCards').innerHTML = samples.map((id, i) =>
    `<span style="--tilt:${(i - 1.5) * 4}deg; display:block">${handCardHTML(makeCard(id), { index: i })}</span>`).join('');
  $('difficultyRow').innerHTML = DIFFICULTIES.map(d =>
    `<button type="button" class="difficulty${d.id === difficulty ? ' chosen' : ''}" data-difficulty="${d.id}">
       <b>${d.name}</b><span>${d.blurb}</span></button>`).join('');
  document.querySelectorAll('[data-difficulty]').forEach(btn => {
    btn.addEventListener('click', () => { difficulty = btn.dataset.difficulty; sfx.select(); buildTitle(); });
  });
  showRecord();
}

function startGame(seed = Math.floor(Math.random() * 1e9)) {
  state = newGame({ seed, difficulty });
  selectedHand = null; selectedAttacker = null; busy = false; cursor = 0;
  $('titleScreen').classList.add('hidden');
  $('tableScreen').classList.remove('hidden');
  hideOverlay();
  render();
  sfx.turn();
}

/* ---------------- rendering ---------------- */
function spellNeedsTarget(card) {
  return card && card.kind === 'spell' && (card.spell === 'damage3' || card.spell === 'bounce');
}
function selectedCard() {
  return selectedHand === null ? null : state.player.hand[selectedHand];
}
function attackTargets() {
  return selectedAttacker === null ? [] : legalAttackTargets(state, 'player');
}
function isTargetable(side, lane) {
  const card = selectedCard();
  if (card && spellNeedsTarget(card)) {
    if (card.spell === 'bounce') return side === 'keeper' && lane >= 0 && !!state.keeper.board[lane];
    return lane === -1 || !!state[side].board[lane]; // damage3 hits anything
  }
  return attackTargets().some(t => t.side === side && t.lane === lane);
}

function promptText() {
  if (!state) return '';
  if (state.winner) return state.winner === 'player' ? 'Victory — the ninth flame is yours.' : 'Defeat — your lanterns are dark.';
  if (busy) return 'The Keeper is moving… watch its lanterns.';
  const card = selectedCard();
  if (card && card.kind === 'creature') return `Playing ${card.name} — click a glowing lane (its own clan lane grants +1 attack). Esc to cancel.`;
  if (card && spellNeedsTarget(card)) return `Casting ${card.name} — click a highlighted target. Esc to cancel.`;
  if (card) return `Casting ${card.name} — click it again or press Enter to cast. Esc to cancel.`;
  if (selectedAttacker !== null) {
    const c = state.player.board[selectedAttacker];
    return `${c.name} is ready to strike — click a highlighted enemy${legalAttackTargets(state, 'player').some(t => t.lane === -1) ? ' or the Keeper' : ' (a Guard blocks the Keeper)'}.`;
  }
  const ready = state.player.board.filter(c => c && c.ready && !c.attacked).length;
  const playable = state.player.hand.filter(c => c.cost <= state.player.energy).length;
  return `Your move — ${state.player.energy} lanterns, ${playable} playable card${playable === 1 ? '' : 's'}${ready ? `, ${ready} creature${ready === 1 ? '' : 's'} ready to attack` : ''}.`;
}

function render() {
  if (!state) return;
  const p = state.player;
  const k = state.keeper;
  $('keeperHero').innerHTML = heroHTML(k, 'keeper', { targetable: isTargetable('keeper', -1) });
  $('playerHero').innerHTML = heroHTML(p, 'player', { targetable: isTargetable('player', -1) });
  $('keeperHandWrap').innerHTML = cardBackHTML(k.hand.length);
  $('turnBadge').textContent = `Turn ${state.turn} · ${state.difficulty.name}`;
  $('intentBanner').textContent = state.intent;
  $('keeperBoard').innerHTML = k.board.map((c, lane) =>
    boardCardHTML(c, 'keeper', lane, { targetable: !!c && isTargetable('keeper', lane) })).join('');
  const card = selectedCard();
  $('playerBoard').innerHTML = p.board.map((c, lane) => {
    if (!c) {
      const html = boardCardHTML(null, 'player', lane);
      const playableLane = card && card.kind === 'creature' && !busy && !state.winner;
      return playableLane ? html.replace('lane-slot empty', 'lane-slot empty playable-lane') : html;
    }
    return boardCardHTML(c, 'player', lane, {
      targetable: isTargetable('player', lane),
      canAttack: !busy && !state.winner && c.ready && !c.attacked,
      chosen: selectedAttacker === lane,
    });
  }).join('');
  $('playerHand').innerHTML = p.hand.map((c, i) =>
    handCardHTML(c, { playable: !busy && !state.winner && c.cost <= p.energy, selected: selectedHand === i, index: i })).join('')
    || '<p class="deck-info">Your hand is empty — end the turn to draw.</p>';
  $('battleLog').innerHTML = state.log.map(entry =>
    `<li class="${entry.kind}">${entry.text}</li>`).join('');
  const log = $('battleLog');
  log.scrollTop = log.scrollHeight;
  $('resonanceList').innerHTML = Object.entries(CLANS).map(([id, clan]) =>
    `<li style="color:${clan.color}">${clanIcon(id, 15)}<span style="color:var(--ink-dim)"><b style="color:${clan.color}">${clan.name}</b> — ${clan.resonance.split(': ')[1]}</span></li>`).join('');
  $('promptLine').textContent = promptText();
  $('endTurnBtn').disabled = busy || !!state.winner;
  $('deckInfo').innerHTML = `your deck ${p.deck.length} · hand ${p.hand.length}/7<br>Keeper deck ${k.deck.length}`;
  bindTableClicks();
  paintCursor();
}

function bindTableClicks() {
  document.querySelectorAll('[data-hand-index]').forEach(el => {
    el.addEventListener('click', () => onHandClick(Number(el.dataset.handIndex)));
  });
  document.querySelectorAll('.board-card, .lane-slot').forEach(el => {
    el.addEventListener('click', () => onBoardClick(el.dataset.side, Number(el.dataset.lane)));
  });
  document.querySelectorAll('[data-hero]').forEach(el => {
    el.addEventListener('click', () => onHeroClick(el.dataset.hero));
  });
}

/* ---------------- actions ---------------- */
let toastTimer = null;
function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
  sfx.error();
}

function floaterAt(element, text, kind) {
  if (!element) return;
  const rect = element.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `floater ${kind}`;
  el.textContent = text;
  el.style.left = `${rect.left + rect.width / 2}px`;
  el.style.top = `${rect.top + rect.height / 2}px`;
  $('floaters').appendChild(el);
  setTimeout(() => el.remove(), 1100);
}
function boardEl(side, lane) {
  return document.querySelector(`#${side === 'player' ? 'playerBoard' : 'keeperBoard'} [data-lane="${lane}"]`);
}
function heroEl(side) {
  return document.querySelector(`[data-hero="${side}"]`);
}

// Animate the events an action produced: lunges, shakes, floating numbers.
function animateEvents(events) {
  events.forEach((event, i) => {
    setTimeout(() => {
      if (event.type === 'attack') {
        sfx.attack();
        const el = boardEl(event.side, event.lane);
        if (el) {
          el.style.setProperty('--lunge', event.side === 'player' ? '-30px' : '30px');
          el.classList.add('lunging');
          setTimeout(() => el.classList.remove('lunging'), 480);
        }
      }
      if (event.type === 'heroDamage') { sfx.hurt(); floaterAt(heroEl(event.side), `−${event.amount} ♥`, 'damage'); heroEl(event.side)?.classList.add('shaken'); }
      if (event.type === 'heroHeal') { sfx.heal(); floaterAt(heroEl(event.side), `+${event.amount} ♥`, 'heal'); }
      if (event.type === 'creatureDamage') { floaterAt(boardEl(event.side, event.lane), `−${event.amount}`, 'damage'); boardEl(event.side, event.lane)?.classList.add('shaken'); }
      if (event.type === 'creatureDeath') { sfx.death(); floaterAt(boardEl(event.side, event.lane), `${event.name} falls`, 'damage'); }
      if (event.type === 'wardPop') floaterAt(boardEl(event.side, event.lane), 'WARD!', 'resonance');
      if (event.type === 'bounce') floaterAt(boardEl(event.side, event.lane), 'swept away!', 'resonance');
      if (event.type === 'resonance') { sfx.resonance(); floaterAt(heroEl(event.side), `${CLANS[event.clan].name} RESONANCE!`, 'resonance'); }
      if (event.type === 'play') sfx.play();
    }, i * 260);
  });
  return events.length * 260;
}

function afterAction(events) {
  render();
  const wait = animateEvents(events);
  if (state.winner) {
    setTimeout(() => showGameOver(), Math.min(1400, Math.max(650, wait)));
  }
}

function onHandClick(index) {
  if (busy || state.winner) return;
  const card = state.player.hand[index];
  if (!card) return;
  if (card.cost > state.player.energy) {
    toast(`${card.name} needs ${card.cost} lanterns — you have ${state.player.energy}.`);
    return;
  }
  // Second click on a selected untargeted spell casts it.
  if (selectedHand === index && card.kind === 'spell' && !spellNeedsTarget(card)) {
    castSelected(null);
    return;
  }
  selectedHand = selectedHand === index ? null : index;
  selectedAttacker = null;
  sfx.select();
  render();
}

function castSelected(target) {
  const res = playCard(state, 'player', selectedHand, null, target);
  if (!res.ok) { toast(res.error); return; }
  selectedHand = null;
  sfx.spell();
  afterAction(res.events);
}

function onBoardClick(side, lane) {
  if (busy || state.winner) return;
  const card = selectedCard();
  if (card && card.kind === 'creature') {
    if (side !== 'player') { toast('Your creatures stand in your own lanes.'); return; }
    const res = playCard(state, 'player', selectedHand, lane);
    if (!res.ok) { toast(res.error); return; }
    selectedHand = null;
    afterAction(res.events);
    const el = boardEl('player', lane);
    if (el) el.classList.add('dealt');
    return;
  }
  if (card && spellNeedsTarget(card)) {
    if (!isTargetable(side, lane)) { toast(card.spell === 'bounce' ? 'Riptide needs an enemy creature.' : 'That is not a valid target.'); return; }
    castSelected({ side, lane });
    return;
  }
  if (side === 'player') {
    const creature = state.player.board[lane];
    if (!creature) return;
    if (!creature.ready || creature.attacked) {
      toast(creature.attacked ? `${creature.name} has already attacked.` : `${creature.name} just arrived — it attacks next turn (Rush creatures strike at once).`);
      return;
    }
    selectedAttacker = selectedAttacker === lane ? null : lane;
    selectedHand = null;
    sfx.select();
    render();
    return;
  }
  if (selectedAttacker !== null) {
    if (!isTargetable(side, lane)) { toast('A Guard creature blocks that attack — strike the Guard first.'); return; }
    doAttack({ side, lane });
  }
}

function onHeroClick(side) {
  if (busy || state.winner) return;
  const card = selectedCard();
  if (card && spellNeedsTarget(card)) {
    if (!isTargetable(side, -1)) { toast('That spell needs a creature.'); return; }
    castSelected({ side, lane: -1 });
    return;
  }
  if (selectedAttacker !== null) {
    if (!isTargetable(side, -1)) { toast('A Guard creature blocks the way to the hero.'); return; }
    doAttack({ side, lane: -1 });
  }
}

function doAttack(target) {
  const res = attack(state, 'player', selectedAttacker, target);
  if (!res.ok) { toast(res.error); return; }
  selectedAttacker = null;
  afterAction(res.events);
}

function endTurn() {
  if (busy || !state || state.winner) return;
  busy = true;
  selectedHand = null; selectedAttacker = null;
  render();
  sfx.turn();
  setTimeout(() => {
    const events = keeperTurn(state);
    busy = false;
    render();
    const wait = animateEvents(events);
    if (state.winner) setTimeout(() => showGameOver(), Math.min(1400, Math.max(700, wait)));
    else setTimeout(() => sfx.turn(), Math.max(300, wait));
  }, 650);
}

/* ---------------- overlays ---------------- */
function showOverlay(html, kind = 'help') {
  overlayKind = kind;
  $('overlayCard').innerHTML = html;
  $('overlay').classList.remove('hidden');
}
function hideOverlay() { overlayKind = null; $('overlay').classList.add('hidden'); }

function showHelp() {
  showOverlay(`
    <h2 style="font-size:34px">How to play</h2>
    <div class="help-body">
      <p>Bring <b>The Lantern Keeper</b> from its life total to zero before it does the same to you.
      You both draw from a 24-card deck; lanterns (energy) refill and grow each turn, up to 8.</p>
      <h3>The table</h3>
      <ul>
        <li>Three lanes — <b>Ember</b>, <b>Tide</b>, <b>Grove</b>. A creature in its own clan's lane
            (and every <b>Storm</b> creature, anywhere) fights with <b>+1 attack</b>.</li>
        <li>Click a card in hand, then a glowing lane. Creatures attack from the next turn,
            unless they have <b>Rush</b>. Click a READY creature, then its target.</li>
        <li><b>Guard</b> creatures must be attacked first. <b>Venom</b> destroys anything it damages.
            <b>Pierce</b> spills excess damage to the hero. <b>Ward</b> ignores the first damage taken.</li>
      </ul>
      <h3>Clan Resonance</h3>
      <p>Play <b>two cards of one clan</b> in a single turn to ring its Resonance — Ember burns the
      enemy hero, Tide draws, Grove heals, Storm strengthens your whole board. Saving a cheap
      second card of a clan is often worth more than playing your biggest creature.</p>
      <h3>Reading the Keeper</h3>
      <p>The banner above the table announces the Keeper's <b>intent</b>: how much damage is coming,
      whether a Guard blocks it, and when it is saving up for something large. Counter it —
      drop a Guard, heal, or race it.</p>
      <h3>Keys</h3>
      <p><kbd>1</kbd>–<kbd>7</kbd> pick a card · <kbd>←</kbd><kbd>→</kbd> move the cursor ·
      <kbd>Enter</kbd> confirm · <kbd>E</kbd> end turn · <kbd>H</kbd> help · <kbd>M</kbd> mute ·
      <kbd>Esc</kbd> cancel / pause</p>
    </div>
    <div class="overlay-actions"><button type="button" class="btn primary" id="overlayClose">Back to the duel</button></div>`);
  $('overlayClose').addEventListener('click', () => { hideOverlay(); sfx.select(); });
}

function showPause() {
  showOverlay(`
    <h2 style="font-size:36px">Paused</h2>
    <p>The lanterns hold their breath. Turn ${state.turn}, you at ${state.player.hp} life, the Keeper at ${state.keeper.hp}.</p>
    <div class="overlay-actions">
      <button type="button" class="btn primary" id="resumeBtn">Resume</button>
      <button type="button" class="btn" id="restartBtn">Restart duel</button>
      <button type="button" class="btn" id="quitBtn">Title screen</button>
    </div>`, 'pause');
  $('resumeBtn').addEventListener('click', hideOverlay);
  $('restartBtn').addEventListener('click', () => startGame());
  $('quitBtn').addEventListener('click', toTitle);
}

function showGameOver() {
  const won = state.winner === 'player';
  if (!shotMode) {
    const rec = loadRecord();
    if (won) rec.wins += 1; else rec.losses += 1;
    saveRecord(rec);
  }
  if (won) sfx.win(); else sfx.lose();
  const s = state.stats;
  showOverlay(`
    <p class="title-kicker">${won ? 'THE NINTH FLAME IS YOURS' : 'THE KEEPER TRIMS THE WICKS'}</p>
    <h2 class="${won ? 'win' : 'lose'}">${won ? 'Victory!' : 'Defeat'}</h2>
    <p>${won
      ? `The Lantern Keeper bows and hands you the ninth flame. Final life: you ${state.player.hp} ♥ · Keeper ${Math.max(0, state.keeper.hp)} ♥.`
      : `Your lanterns go dark one by one — but the Keeper remembers a challenger who made it work. Final life: you ${Math.max(0, state.player.hp)} ♥ · Keeper ${state.keeper.hp} ♥.`}</p>
    <div class="stats-grid">
      <div class="stat-box"><b>${s.turns}</b><span>turns</span></div>
      <div class="stat-box"><b>${s.damageDealt}</b><span>damage dealt</span></div>
      <div class="stat-box"><b>${s.biggestHit}</b><span>biggest hit</span></div>
      <div class="stat-box"><b>${s.cardsPlayed}</b><span>cards played</span></div>
      <div class="stat-box"><b>${s.resonances}</b><span>resonances</span></div>
      <div class="stat-box"><b>${state.difficulty.name}</b><span>difficulty</span></div>
    </div>
    <div class="overlay-actions">
      <button type="button" class="btn primary big-btn" id="rematchBtn">Rematch</button>
      <button type="button" class="btn" id="overTitleBtn">Title screen</button>
    </div>`, 'over');
  $('rematchBtn').addEventListener('click', () => startGame());
  $('overTitleBtn').addEventListener('click', toTitle);
}

function toTitle() {
  hideOverlay();
  $('tableScreen').classList.add('hidden');
  $('titleScreen').classList.remove('hidden');
  buildTitle();
}

/* ---------------- keyboard ---------------- */
function actionableElements() {
  if (!$('overlay').classList.contains('hidden')) {
    return [...document.querySelectorAll('#overlayCard button')];
  }
  if (!$('titleScreen').classList.contains('hidden')) {
    return [...document.querySelectorAll('#titleScreen button')];
  }
  const els = [];
  document.querySelectorAll('#playerHand .hand-card').forEach(el => els.push(el));
  document.querySelectorAll('#playerBoard .board-card.can-attack, #playerBoard .lane-slot.playable-lane').forEach(el => els.push(el));
  document.querySelectorAll('#keeperBoard .board-card.targetable, #playerBoard .board-card.targetable').forEach(el => els.push(el));
  document.querySelectorAll('.hero.targetable').forEach(el => els.push(el));
  els.push($('endTurnBtn'));
  return els.filter(Boolean);
}
function paintCursor() {
  if (!keyboardUsed) return;
  document.querySelectorAll('.keyboard-focus').forEach(el => el.classList.remove('keyboard-focus'));
  const els = actionableElements();
  if (!els.length) return;
  cursor = ((cursor % els.length) + els.length) % els.length;
  els[cursor].classList.add('keyboard-focus');
  els[cursor].style.outline = '3px solid #fff3c4';
  els[cursor].style.outlineOffset = '3px';
  els.forEach((el, i) => { if (i !== cursor) { el.style.outline = ''; el.style.outlineOffset = ''; } });
}

document.addEventListener('keydown', event => {
  const key = event.key;
  if (key === 'm' || key === 'M') { toggleMute(); return; }
  if (!$('overlay').classList.contains('hidden')) {
    if ((key === 'Escape' || key === 'h' || key === 'H') && overlayKind !== 'over') hideOverlay();
    if (key === 'ArrowRight' || key === 'ArrowLeft') {
      keyboardUsed = true; cursor += key === 'ArrowRight' ? 1 : -1; paintCursor(); event.preventDefault();
    }
    if (key === 'Enter') {
      const els = actionableElements();
      if (els.length) els[((cursor % els.length) + els.length) % els.length]?.click();
      event.preventDefault();
    }
    return;
  }
  if (!$('titleScreen').classList.contains('hidden')) {
    if (key === 'Enter') startGame();
    if (key === 'h' || key === 'H') showHelp();
    return;
  }
  if (!state || busy) return;
  if (key >= '1' && key <= '7') { onHandClick(Number(key) - 1); return; }
  if (key === 'e' || key === 'E') { endTurn(); return; }
  if (key === 'h' || key === 'H') { showHelp(); return; }
  if (key === 'Escape') {
    if (selectedHand !== null || selectedAttacker !== null) {
      selectedHand = null; selectedAttacker = null; render();
    } else if (!state.winner) showPause();
    return;
  }
  if (key === 'ArrowRight' || key === 'ArrowLeft' || key === 'Tab') {
    keyboardUsed = true;
    cursor += key === 'ArrowLeft' ? -1 : 1;
    paintCursor();
    event.preventDefault();
    return;
  }
  if (key === 'Enter' || key === ' ') {
    actionableElements()[cursor]?.click();
    event.preventDefault();
  }
});

function toggleMute() {
  setMuted(!isMuted());
  $('muteBtn').textContent = isMuted() ? '♪ Muted' : '♪ Sound';
}

/* ---------------- screenshot staging ---------------- */
// ?shot=table|title|victory|defeat stages a real mid-game state through the
// engine's own objects, so screenshots are honest renders of the game.
function stageShot(kind) {
  if (kind === 'title') { buildTitle(); return; }
  startGame(20261218);
  const p = state.player;
  const k = state.keeper;
  const put = (who, lane, id, { hp = null, ready = true, attacked = false } = {}) => {
    const card = makeCard(id);
    if (hp !== null) card.curHp = hp;
    card.ready = ready; card.attacked = attacked;
    who.board[lane] = card;
    return card;
  };
  state.turn = 6;
  state.stats = { damageDealt: 13, cardsPlayed: 9, biggestHit: 6, resonances: 2, turns: 6 };
  p.hp = 21; k.hp = 17;
  p.maxEnergy = 8; p.energy = 5;
  k.maxEnergy = 8; k.energy = 0;
  put(k, 0, 'coalGolem', { hp: 4 });
  put(k, 1, 'mistEel', { hp: 3 });
  put(k, 2, 'voltSerpent', { hp: 2 });
  put(p, 0, 'cinderFox', { hp: 2 });
  put(p, 1, 'coralKnight', { hp: 3 });
  p.hand = ['lanternOil', 'galeFalcon', 'secondDawn', 'tempestDjinn', 'mossStag'].map(makeCard);
  k.hand = ['sparkImp', 'riptide', 'elderTreant', 'briarWolf'].map(makeCard);
  p.deck = p.deck.slice(0, 11);
  k.deck = k.deck.slice(0, 12);
  state.log = [
    { text: '— Turn 6: your move (5 lanterns). —', kind: 'good' },
    { text: 'Cinder Fox strikes The Lantern Keeper for 4.', kind: 'good' },
    { text: 'Ember Resonance: deal 2 to the enemy hero.', kind: 'good' },
    { text: 'Volt Serpent (5) crashes into Coral Knight (4).', kind: '' },
    { text: 'The Lantern Keeper plays Coal Golem in the Ember Lane.', kind: '' },
    { text: 'Coral Knight holds the Tide Lane — Guard up.', kind: 'good' },
  ];
  updateIntent(state);
  if (kind === 'table') {
    selectedHand = 1; // Gale Falcon selected, lanes glowing
    render();
  } else if (kind === 'victory') {
    k.hp = 0; state.winner = 'player'; state.phase = 'over';
    p.hp = 14;
    state.stats = { damageDealt: 30, cardsPlayed: 14, biggestHit: 7, resonances: 3, turns: 9 };
    state.turn = 9;
    updateIntent(state);
    render();
    showGameOver();
  } else if (kind === 'defeat') {
    p.hp = 0; state.winner = 'keeper'; state.phase = 'over';
    k.hp = 9;
    state.stats = { damageDealt: 21, cardsPlayed: 12, biggestHit: 6, resonances: 1, turns: 10 };
    state.turn = 10;
    updateIntent(state);
    render();
    showGameOver();
  }
}

/* ---------------- boot ---------------- */
$('startBtn').addEventListener('click', () => startGame());
$('howBtn').addEventListener('click', showHelp);
$('helpBtn').addEventListener('click', showHelp);
$('muteBtn').addEventListener('click', toggleMute);
$('pauseBtn').addEventListener('click', () => { if (state && !state.winner) showPause(); });
$('endTurnBtn').addEventListener('click', endTurn);
paintSky();
buildTitle();
if (shotMode) stageShot(shotMode);

// Test hook: lets the headless verifier play a full duel through the UI layer.
window.__ember = {
  get state() { return state; },
  startGame, endTurn, onHandClick, onBoardClick, onHeroClick,
  get selectedHand() { return selectedHand; },
  get selectedAttacker() { return selectedAttacker; },
  get busy() { return busy; },
};
