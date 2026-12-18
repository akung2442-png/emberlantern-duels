# Emberlantern Duels

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/akung2442-png/emberlantern-duels/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/akung2442-png/emberlantern-duels/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Nine lanterns. Three lanes. One very smug Keeper.** 🏮

**Emberlantern Duels** is a complete, original card game for the browser: duel
**The Lantern Keeper** across three lanes with a 24-card deck of Ember, Tide,
Grove and Storm creatures and spells — every card drawn as inline SVG, every
sound synthesized live, zero network requests, fully offline.

## How a duel works

- **Three lanes** (Ember / Tide / Grove): a creature standing in its own
  clan's lane — and every wild Storm creature, anywhere — fights with
  **+1 attack**, so *where* you play a card matters as much as *when*.
- **Clan Resonance**: play two cards of one clan in a single turn and its bell
  rings — Ember burns the enemy hero for 2, Tide draws a card, Grove restores
  3 life, Storm gives your whole board +1 attack. Holding a cheap second card
  back for the combo is often better than slamming your biggest creature.
- **Readable opponent**: the banner above the table announces the Keeper's
  intent every turn — incoming damage, a Guard in its way, a hand saved up
  for something large — so its choices can be read and countered.
- **20 original cards**: Rush, Guard, Venom, Pierce and Ward creatures
  (Cinder Fox, Coral Knight, Moss Stag, Tempest Djinn…), targeted spells
  (Lantern Oil, Riptide), a board wipe (Starfall), healing and card draw.
- **Three difficulties** (Apprentice / Lantern Keeper / Stormlord), fatigue
  when a deck runs dry, a running battle log, end-of-duel stats, a persistent
  win/loss record, pause and help overlays, and victory **and** defeat screens.
- **Mouse and keyboard**: click to play and attack, or `1`–`7` to pick a
  card, `←`/`→` + `Enter` to confirm, `E` end turn, `H` help, `M` mute,
  `Esc` cancel/pause.

## Run it

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Or just open `game/index.html` in a desktop browser — it plays from static
files with zero network requests.

## Layout

- `game/index.html` — title screen, duel table, overlays
- `game/src/cards.js` — the four clans, 20-card pool, curated decks, difficulties
- `game/src/engine.js` — rules: turns, combat, Resonance, the Keeper's AI + intent
- `game/src/render.js` — card faces, SVG creature art, heroes, card backs
- `game/src/audio.js` — WebAudio-synthesized sound effects (no audio files)
- `game/src/main.js` — game flow, mouse/keyboard input, animation, staging
- `game/src/style.css` — the night-harbour table
- `screenshots/` — real renders: mid-duel table, title, victory, defeat
- `main.ts` — hands the entry in: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `vendor/makefun-game.ts` — make.fun kit library, unchanged

MIT licensed. Original art, names and sounds, drawn and generated in code.
