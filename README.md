# Rootbound: Climb of the Thorn Spire

[![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/competitions/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/quintana111/best-roguelike-deckbuilder-game-20261212-1600/rank.svg)](https://make.fun/competitions/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/quintana111/best-roguelike-deckbuilder-game-20261212-1600/reward.svg)](https://make.fun/competitions/best-roguelike-deckbuilder-game-20261212-1600)

An original 2D canvas roguelike deckbuilder. You are Wren, warden of the thornwood, climbing a living spire of roots and briars to wake the Root King.

## How to play

- **Climb the map**: pick the next connected room — battles, elites, rest sites, treasure, and events — until you reach the boss at the top.
- **Combat is turn-based**: each turn you draw 5 cards and get 3 energy. Click a card (or press 1–5), then click an enemy to target it. End your turn with the End Turn button or **E** / **Space**.
- **Enemies telegraph their intents**: a sword means an attack is coming, a shield means block, a swirl a debuff, a star a buff. Plan your blocks and kills around them.
- **Briar is the deck's signature synergy**: enemies with Briar take damage whenever they attack. Stack it, then detonate it with Briar Burst.
- **After each battle**: pick 1 of 3 cards to add to your deck (or skip), gain gold, and sometimes a relic. Rest sites heal or upgrade a card. Events force a real tradeoff.
- **Lose a fight and the run ends** — press **R** to climb again.

## Controls

- Mouse: click cards, enemies, map nodes, reward cards, buttons.
- Keyboard: **1–5** play hand cards · **E** / **Space** end turn · **D** deck view · **P** pause · **R** restart on game-over / victory · **M** mute · **Esc** close overlays / deselect.

## Run it locally

```sh
node serve.ts
# open http://localhost:8080
```

Static files only — no network, no external assets. All art is drawn in code and all sound is synthesized with WebAudio.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
