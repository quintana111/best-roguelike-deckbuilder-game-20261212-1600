// input.js — mouse + keyboard handling: card selection and targeting,
// map nodes, reward/rest/event choices, and the global hotkeys.

import { CARDS } from './cards.js';
import { playCard, endTurn } from './combat.js';
import { layout } from './render.js';
import { enterTreasure, enterEvent, enterRest, nodeById, availableNodes } from './map.js';
import { startCombat } from './combat.js';
import { generateMap } from './map.js';
import { createRun } from './state.js';
import { sfx, setMuted, ensureAudio } from './audio.js';

function inside(r, x, y) {
  return r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function attachInput(canvas, run, hooks) {
  // hooks: { onNewRun(run), onScreenChange() } — supplied by main.js.
  let state = run;

  function setRun(r) {
    state = r;
  }

  function canvasPos(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (canvas.width / rect.width),
      y: (ev.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('mousemove', (ev) => {
    const p = canvasPos(ev);
    const L = layout(state);
    state.hoverEnemy = null;
    if (state.screen === 'combat' && state.combat) {
      for (const r of L.enemies) {
        if (inside(r, p.x, p.y) && r.enemy.hp > 0) state.hoverEnemy = r.enemy;
      }
      state.hoverCard = null;
      for (const r of L.hand) {
        if (inside(r, p.x, p.y)) state.hoverCard = r.index;
      }
    }
  });

  canvas.addEventListener('click', (ev) => {
    ensureAudio();
    const p = canvasPos(ev);
    clickAt(state, p.x, p.y, hooks, setRun);
  });

  window.addEventListener('keydown', (ev) => {
    const r = state;
    if (ev.repeat) return;
    const k = ev.key.toLowerCase();
    if (k === 'm' && !ev.metaKey && !ev.ctrlKey) {
      r.muted = !r.muted;
      setMuted(r.muted);
      return;
    }
    if (k === 'p') {
      if (r.overlay === 'pause') r.overlay = null;
      else if (r.screen !== 'title') r.overlay = 'pause';
      return;
    }
    if (k === 'escape') {
      if (r.overlay) { r.overlay = null; return; }
      if (r.combat) r.combat.selected = null;
      return;
    }
    if (k === 'd') {
      if (r.screen !== 'title') r.overlay = r.overlay === 'deck' ? null : 'deck';
      return;
    }
    if (r.overlay) return;
    if (r.screen === 'title' && (k === 'enter' || k === ' ')) {
      startRun(r, hooks);
      return;
    }
    if ((r.screen === 'victory' || r.screen === 'gameover') && k === 'r') {
      hooks.onNewRun();
      return;
    }
    if (r.screen === 'map' && k === 'm') return;
    if (r.screen === 'combat' && r.combat) {
      const c = r.combat;
      if (k >= '1' && k <= '5') {
        const idx = Number(k) - 1;
        if (idx < c.hand.length) tryPlay(r, idx, hooks);
        return;
      }
      if (k === 'e' || k === ' ') {
        ev.preventDefault();
        endTurn(r);
        return;
      }
    }
    if (r.screen === 'map' && k === 'm') return;
  });

  return { setRun };
}

function startRun(r, hooks) {
  r.map = generateMap(r);
  r.nodeId = r.map.nodes[0].id;
  r.floor = 0;
  r.screen = 'map';
  sfx('click');
}

function tryPlay(r, idx, hooks) {
  const c = r.combat;
  if (!c || c.phase !== 'player') return;
  const card = c.hand[idx];
  if (!card) return;
  const def = CARDS[card.key];
  if (def.target === 'enemy') {
    if (c.selected === idx) {
      c.selected = null;
      return;
    }
    // One living enemy: play straight onto it.
    const alive = c.enemies.filter((e) => e.hp > 0);
    if (alive.length === 1) {
      playCard(r, idx, alive[0]);
      return;
    }
    c.selected = idx;
    return;
  }
  playCard(r, idx, null);
}

function clickAt(r, x, y, hooks, setRun) {
  const L = layout(r);
  switch (r.screen) {
    case 'title': {
      if (inside(L.buttons.start, x, y)) startRun(r, hooks);
      break;
    }
    case 'map': {
      for (const nodeRect of L.mapNodes) {
        if (!inside(nodeRect, x, y)) continue;
        const avail = availableNodes(r);
        if (!avail.some((n) => n.id === nodeRect.node.id)) return;
        enterNode(r, nodeRect.node, hooks);
        return;
      }
      break;
    }
    case 'combat': {
      const c = r.combat;
      if (!c) break;
      if (inside(L.buttons.endTurn, x, y)) { endTurn(r); return; }
      if (inside(L.buttons.mapBtn, x, y)) { r.overlay = 'deck'; return; }
      if (inside(L.buttons.drawPile, x, y) || inside(L.buttons.discardPile, x, y)) {
        r.overlay = 'deck';
        return;
      }
      // Click an enemy: if a card is selected, play it on that enemy.
      for (const er of L.enemies) {
        if (inside(er, x, y) && er.enemy.hp > 0) {
          if (c.selected !== null && c.selected !== undefined) {
            playCard(r, c.selected, er.enemy);
          }
          return;
        }
      }
      // Click a card: select it (targeted) or play it (self / all).
      for (const hr of L.hand) {
        if (inside(hr, x, y)) {
          tryPlay(r, hr.index, hooks);
          return;
        }
      }
      // Click elsewhere deselects.
      c.selected = null;
      break;
    }
    case 'reward': {
      for (const rc of L.rewardCards) {
        if (inside(rc, x, y)) {
          r.deck.push({ key: rc.key, up: false });
          sfx('reward');
          r.reward = null;
          r.screen = 'map';
          return;
        }
      }
      if (inside(L.buttons.skip, x, y)) {
        r.reward = null;
        r.screen = 'map';
      }
      break;
    }
    case 'rest': {
      for (const rc of L.restChoices) {
        if (!inside(rc, x, y)) continue;
        if (rc.kind === 'heal') {
          const heal = Math.floor(r.maxHp * 0.3);
          r.hp = Math.min(r.maxHp, r.hp + heal);
          r.rest.picked = `Rested. +${heal} HP.`;
          sfx('heal');
        } else {
          const idx = Math.floor(r.rng() * r.deck.length);
          r.deck[idx].up = true;
          r.rest.picked = 'Upgraded a card in your deck.';
          sfx('reward');
        }
        setTimeout(() => { r.screen = 'map'; }, 700);
        return;
      }
      if (inside(L.buttons.leave, x, y)) r.screen = 'map';
      break;
    }
    case 'event': {
      for (const ec of L.eventChoices) {
        if (inside(ec, x, y)) {
          ec.choice.apply(r);
          sfx('click');
          r.event = null;
          r.screen = 'map';
          return;
        }
      }
      break;
    }
    case 'treasure': {
      if (inside(L.buttons.continue, x, y)) {
        r.treasure = null;
        r.screen = 'map';
      }
      break;
    }
    case 'victory':
    case 'gameover': {
      if (inside(L.buttons.restart, x, y)) hooks.onNewRun();
      break;
    }
    default:
      break;
  }
}

function enterNode(r, node, hooks) {
  node.visited = true;
  r.nodeId = node.id;
  r.floor = node.row;
  sfx('click');
  if (node.type === 'battle') startCombat(r, 'battle');
  else if (node.type === 'elite') startCombat(r, 'elite');
  else if (node.type === 'boss') startCombat(r, 'boss');
  else if (node.type === 'rest') enterRest(r);
  else if (node.type === 'treasure') enterTreasure(r);
  else if (node.type === 'event') enterEvent(r);
  else r.screen = 'map';
}

export { createRun };
