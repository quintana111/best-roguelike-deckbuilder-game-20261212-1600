// main.js — Rootbound game loop and screen routing.
// Boots the canvas, owns the run object, ticks particles / floats / shake,
// and builds deterministic ?shot= scenes for screenshots.

import { createRun, clamp } from './state.js';
import { draw, W, H } from './render.js';
import { attachInput } from './input.js';
import { generateMap } from './map.js';
import { startCombat, layoutEnemies } from './combat.js';
import { makeEnemy, chooseIntent } from './enemies.js';
import { drawCards, rewardChoices } from './cards.js';
import { setMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

let run = createRun((Date.now() % 100000) | 0);
let last = performance.now();

const input = attachInput(canvas, run, {
  onNewRun() {
    newRun();
  },
});

function newRun() {
  run = createRun((Date.now() % 100000) | 0);
  input.setRun(run);
  setMuted(run.muted);
}

// --- Deterministic screenshot scenes (?shot=combat|map|reward|boss) ---

function setupShot(scene) {
  // Fixed seed so every screenshot run looks the same.
  run = createRun(20261212);
  input.setRun(run);
  run.map = generateMap(run);
  run.nodeId = run.map.nodes[0].id;
  run.floor = 2;
  run.gold = 87;
  run.relics = ['acorn', 'circlet'];
  run.hp = 47;
  if (scene === 'map') {
    run.screen = 'map';
    // Mark the first row as visited so the path ahead reads clearly.
    run.map.nodes.filter((n) => n.row === 1).forEach((n) => { n.visited = n.id === run.map.nodes[1].id; });
    run.nodeId = run.map.nodes[1].id;
    run.map.nodes[1].visited = true;
    return;
  }
  if (scene === 'reward') {
    run.reward = { cards: rewardChoices(run), gold: 34, relic: 'flute', kind: 'battle' };
    run.relics.push('flute');
    run.gold += 34;
    run.screen = 'reward';
    return;
  }
  if (scene === 'boss') {
    run.floor = 6;
    run.hp = 52;
    run.deck.push({ key: 'thornnova', up: false });
    run.deck.push({ key: 'briarburst', up: false });
    startCombat(run, 'boss');
    return;
  }
  // Default: combat — two enemies, a full hand, energy 3/3.
  run.hp = 47;
  run.deck.push({ key: 'briarburst', up: false });
  run.deck.push({ key: 'seedling', up: false });
  startCombat(run, 'battle');
  // Force a two-enemy fight (hound + wisp) so the frame reads clearly.
  const c = run.combat;
  c.enemies = [makeEnemy('hound', run.rng), makeEnemy('wisp', run.rng)];
  layoutEnemies(c);
  c.enemies.forEach((e) => chooseIntent(e));
  // Re-deal a clean 5-card opening hand.
  c.hand = [];
  c.discardPile = [];
  c.drawPile = run.deck.slice();
  for (let i = c.drawPile.length - 1; i > 0; i--) {
    const j = Math.floor(run.rng() * (i + 1));
    const tmp = c.drawPile[i];
    c.drawPile[i] = c.drawPile[j];
    c.drawPile[j] = tmp;
  }
  drawCards(c, 5);
  c.energy = 3;
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  // Particles.
  for (let i = run.particles.length - 1; i >= 0; i--) {
    const p = run.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 220 * dt;
    if (p.life <= 0) run.particles.splice(i, 1);
  }
  // Floating numbers.
  for (let i = run.floats.length - 1; i >= 0; i--) {
    const f = run.floats[i];
    f.life -= dt * 0.9;
    f.y -= 34 * dt;
    if (f.life <= 0) run.floats.splice(i, 1);
  }
  if (run.shake > 0) run.shake = Math.max(0, run.shake - dt * 26);
  if (run.messageT > 0) run.messageT -= dt;
  if (run.combat) {
    for (const e of run.combat.enemies) {
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt);
    }
  }
  ctx.clearRect(0, 0, W, H);
  draw(ctx, run, t, dt);
  requestAnimationFrame(frame);
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  setupShot(shot);
  document.title = 'Rootbound — shot: ' + shot;
} else {
  run.screen = 'title';
}

requestAnimationFrame(frame);
