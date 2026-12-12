// map.js — branching map generation and room resolution.
// The map is 5 rows of playable nodes plus a boss node at the top. Row 0 is
// the trailhead (already visited); the player climbs row by row, picking a
// connected node each step. The run ends at the boss.

import { shuffle } from './state.js';
import { randomNewRelic } from './relics.js';

export const NODE_TYPES = {
  battle: { label: 'Battle', icon: 'sword', color: '#c65a4a' },
  elite: { label: 'Elite', icon: 'skull', color: '#b03a8c' },
  rest: { label: 'Rest Site', icon: 'camp', color: '#e8b64c' },
  treasure: { label: 'Treasure', icon: 'chest', color: '#d4a017' },
  event: { label: 'Event', icon: 'question', color: '#6fa8a0' },
  boss: { label: 'The Root King', icon: 'crown', color: '#7a2e2e' },
  start: { label: 'Trailhead', icon: 'root', color: '#5d7a4a' },
};

function pickType(rng, row) {
  const roll = rng();
  if (row === 5) return 'rest'; // a breather before the boss
  if (row === 4 && roll < 0.3) return 'elite';
  if (roll < 0.42) return 'battle';
  if (roll < 0.58) return 'event';
  if (roll < 0.72) return 'rest';
  if (roll < 0.84) return 'treasure';
  if (roll < 0.94) return 'elite';
  return 'battle';
}

export function generateMap(run) {
  const rng = run.rng;
  const nodes = [];
  let id = 0;
  // Row 0: trailhead.
  nodes.push({ id: id++, row: 0, col: 1, type: 'start', children: [], visited: true, x: 0, y: 0 });
  const rows = [[]];
  rows[0] = [nodes[0]];
  // Rows 1..5: 2-3 nodes each.
  for (let row = 1; row <= 5; row++) {
    const count = 2 + Math.floor(rng() * 2);
    const rowNodes = [];
    for (let c = 0; c < count; c++) {
      const node = {
        id: id++, row, col: c, type: pickType(rng, row),
        children: [], visited: false, x: 0, y: 0,
      };
      nodes.push(node);
      rowNodes.push(node);
    }
    rows.push(rowNodes);
  }
  // Boss row.
  const boss = { id: id++, row: 6, col: 1, type: 'boss', children: [], visited: false, x: 0, y: 0 };
  nodes.push(boss);
  rows.push([boss]);

  // Connect each node to 1-2 nodes in the next row, keeping the graph joined:
  // every node in a row must have at least one parent, every node (except the
  // boss) at least one child.
  for (let r = 0; r < rows.length - 1; r++) {
    const cur = rows[r];
    const next = rows[r + 1];
    for (const n of cur) {
      const shuffled = shuffle(rng, next);
      const nLinks = Math.min(next.length, 1 + (rng() < 0.4 ? 1 : 0));
      for (let i = 0; i < nLinks; i++) {
        if (!n.children.includes(shuffled[i].id)) n.children.push(shuffled[i].id);
      }
    }
    // Guarantee every next-row node is reachable.
    for (const m of next) {
      const hasParent = cur.some((n) => n.children.includes(m.id));
      if (!hasParent) {
        const parent = cur[Math.floor(rng() * cur.length)];
        parent.children.push(m.id);
      }
    }
  }
  return { nodes, rows };
}

export function nodeById(map, id) {
  return map.nodes.find((n) => n.id === id);
}

export function availableNodes(run) {
  if (!run.map) return [];
  const cur = nodeById(run.map, run.nodeId);
  if (!cur) return [];
  return cur.children.map((id) => nodeById(run.map, id));
}

// --- Room resolution (called by main.js when a node is entered) ---

export function enterTreasure(run) {
  const relic = randomNewRelic(run);
  run.treasure = { relic };
  if (relic) run.relics.push(relic);
  run.screen = 'treasure';
}

const EVENTS = [
  {
    id: 'sap', title: 'The Weeping Root', icon: 'sap',
    text: 'A root weeps golden sap. It smells of summer and old rain.',
    choices: [
      {
        label: 'Drink the sap', sub: 'Lose 6 HP, gain 40 gold',
        apply(run) { run.hp = Math.max(1, run.hp - 6); run.gold += 40; },
      },
      { label: 'Walk on', sub: 'Nothing happens', apply() {} },
    ],
  },
  {
    id: 'moth', title: 'The Lantern Moth', icon: 'moth',
    text: 'A moth with lantern wings offers you a scale in exchange for a memory.',
    choices: [
      {
        label: 'Trade a card', sub: 'Remove a random card, gain 25 gold',
        apply(run) {
          if (run.deck.length > 1) {
            run.deck.splice(Math.floor(run.rng() * run.deck.length), 1);
          }
          run.gold += 25;
        },
      },
      { label: 'Let it go', sub: 'Nothing happens', apply() {} },
    ],
  },
  {
    id: 'shrine', title: 'Shrine of Thorns', icon: 'shrine',
    text: 'A small shrine wound in brambles. Kneel, and the thorns prick you — kindly.',
    choices: [
      {
        label: 'Kneel and bleed', sub: 'Lose 5 HP, gain 2 Strength for this climb? No — gain a random relic',
        apply(run) {
          run.hp = Math.max(1, run.hp - 5);
          const relic = randomNewRelic(run);
          if (relic) run.relics.push(relic);
        },
      },
      { label: 'Leave an offering', sub: 'Lose 20 gold, heal 12 HP', apply(run) { run.gold = Math.max(0, run.gold - 20); run.hp = Math.min(run.maxHp, run.hp + 12); } },
      { label: 'Walk on', sub: 'Nothing happens', apply() {} },
    ],
  },
];

export function enterEvent(run) {
  const ev = EVENTS[Math.floor(run.rng() * EVENTS.length)];
  run.event = ev;
  run.screen = 'event';
}

export function enterRest(run) {
  run.rest = { picked: null };
  run.screen = 'rest';
}
