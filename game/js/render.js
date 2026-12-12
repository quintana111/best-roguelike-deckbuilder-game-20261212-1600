// render.js — all canvas drawing: title, map, combat, rewards, overlays,
// particles, damage numbers and screen shake. Also exports layout(), the
// hit-test rectangles input.js uses, so clicks match what is drawn.

import { CARDS, cardName, cardCost, cardText } from './cards.js';
import { RELICS } from './relics.js';
import { NODE_TYPES, availableNodes } from './map.js';

export const W = 1280;
export const H = 800;

const BG = '#0d1f14';
const PANEL = '#16281c';
const PANEL2 = '#1d3324';
const INK = '#f2ead8';
const MUTED = '#a8b89a';
const GOLD = '#e8b64c';
const GREEN = '#7dd87d';
const RED = '#e0655a';
const BLUE = '#9fd8ff';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align, weight) {
  ctx.fillStyle = color || INK;
  ctx.font = (weight || '600') + ' ' + size + 'px Georgia, serif';
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function bar(ctx, x, y, w, h, frac, fill, bg) {
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = bg || '#00000088';
  ctx.fill();
  if (frac > 0) {
    rr(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = '#ffffff33';
  ctx.lineWidth = 1;
  ctx.stroke();
}

// --- Shared layout: the rectangles input.js hit-tests ---

export function layout(run) {
  const L = {
    hand: [], enemies: [], mapNodes: [], rewardCards: [],
    restChoices: [], eventChoices: [], buttons: {},
  };
  const c = run.combat;
  if (run.screen === 'combat' && c) {
    const n = c.hand.length;
    const cw = 126, ch = 180, gap = 8;
    const total = n * cw + (n - 1) * gap;
    const x0 = (W - total) / 2;
    c.hand.forEach((card, i) => {
      const lift = c.selected === i ? -26 : 0;
      L.hand.push({ x: x0 + i * (cw + gap), y: 800 - ch - 16 + lift, w: cw, h: ch, index: i, card });
    });
    c.enemies.forEach((e) => {
      L.enemies.push({ x: e.x - 90, y: e.y - 90, w: 180, h: 190, enemy: e });
    });
    L.buttons.endTurn = { x: 1080, y: 630, w: 160, h: 56 };
    L.buttons.drawPile = { x: 24, y: 700, w: 90, h: 80 };
    L.buttons.discardPile = { x: 1166, y: 700, w: 90, h: 80 };
    L.buttons.mapBtn = { x: 24, y: 16, w: 110, h: 36 };
  }
  if (run.screen === 'map' && run.map) {
    run.map.nodes.forEach((node) => {
      const pos = nodePos(run, node);
      L.mapNodes.push({ x: pos.x - 26, y: pos.y - 26, w: 52, h: 52, node });
    });
  }
  if (run.screen === 'reward' && run.reward) {
    run.reward.cards.forEach((key, i) => {
      const x = 380 + i * 190;
      L.rewardCards.push({ x, y: 300, w: 170, h: 230, key });
    });
    L.buttons.skip = { x: 560, y: 580, w: 160, h: 48 };
  }
  if (run.screen === 'rest') {
    L.restChoices = [
      { x: 340, y: 300, w: 280, h: 120, kind: 'heal' },
      { x: 660, y: 300, w: 280, h: 120, kind: 'upgrade' },
    ];
    L.buttons.leave = { x: 560, y: 470, w: 160, h: 48 };
  }
  if (run.screen === 'event' && run.event) {
    run.event.choices.forEach((ch, i) => {
      L.eventChoices.push({ x: 390, y: 360 + i * 84, w: 500, h: 68, choice: ch });
    });
  }
  if (run.screen === 'treasure') {
    L.buttons.continue = { x: 560, y: 520, w: 160, h: 48 };
  }
  if (run.screen === 'title') {
    L.buttons.start = { x: 490, y: 560, w: 300, h: 64 };
  }
  if (run.screen === 'victory' || run.screen === 'gameover') {
    L.buttons.restart = { x: 490, y: 560, w: 300, h: 64 };
  }
  return L;
}

export function nodePos(run, node) {
  const cols = 3;
  const x = 300 + (node.col / Math.max(1, cols - 1)) * 680;
  const y = 700 - node.row * 92;
  return { x, y };
}

// --- Background ---

function drawBackground(ctx, run, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a1a10');
  g.addColorStop(0.6, BG);
  g.addColorStop(1, '#07130c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Faint drifting spores.
  ctx.fillStyle = '#ffffff10';
  for (let i = 0; i < 24; i++) {
    const x = ((i * 173 + t * 12) % (W + 40)) - 20;
    const y = (i * 97) % H;
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Root silhouettes along the edges.
  ctx.strokeStyle = '#00000055';
  ctx.lineWidth = 5;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 300 + 40, 0);
    ctx.bezierCurveTo(i * 300 + 90, 200, i * 300 - 30, 420, i * 300 + 60, H);
    ctx.stroke();
  }
}

// --- Card drawing ---

function drawIcon(ctx, icon, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color || GOLD;
  ctx.fillStyle = color || GOLD;
  ctx.lineWidth = Math.max(2, size / 10);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const s = size;
  switch (icon) {
    case 'sword':
      ctx.beginPath(); ctx.moveTo(-s * 0.3, s * 0.35); ctx.lineTo(s * 0.3, -s * 0.35); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s * 0.45, s * 0.15); ctx.lineTo(s * 0.15, -s * 0.45); ctx.stroke();
      break;
    case 'shield':
      ctx.beginPath(); ctx.moveTo(0, -s * 0.4); ctx.lineTo(s * 0.35, -s * 0.2); ctx.lineTo(s * 0.3, s * 0.2); ctx.lineTo(0, s * 0.45); ctx.lineTo(-s * 0.3, s * 0.2); ctx.lineTo(-s * 0.35, -s * 0.2); ctx.closePath(); ctx.stroke();
      break;
    case 'lash':
      ctx.beginPath(); ctx.moveTo(-s * 0.4, s * 0.3); ctx.quadraticCurveTo(0, -s * 0.5, s * 0.4, s * 0.3); ctx.stroke();
      break;
    case 'burst':
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * s * 0.15, Math.sin(a) * s * 0.15); ctx.lineTo(Math.cos(a) * s * 0.45, Math.sin(a) * s * 0.45); ctx.stroke();
      }
      break;
    case 'leaf':
      ctx.beginPath(); ctx.moveTo(0, -s * 0.4); ctx.quadraticCurveTo(s * 0.4, 0, 0, s * 0.4); ctx.quadraticCurveTo(-s * 0.4, 0, 0, -s * 0.4); ctx.stroke();
      break;
    case 'roots':
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(i * s * 0.2, -s * 0.3); ctx.quadraticCurveTo(i * s * 0.3, s * 0.1, i * s * 0.15, s * 0.4); ctx.stroke();
      }
      break;
    case 'vine':
      ctx.beginPath(); ctx.moveTo(-s * 0.3, s * 0.4); ctx.quadraticCurveTo(s * 0.4, 0, -s * 0.2, -s * 0.4); ctx.stroke();
      break;
    case 'spore':
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc((i - 2) * s * 0.14, (i % 2 ? -1 : 1) * s * 0.12, s * 0.09, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'pollen':
      ctx.beginPath(); ctx.arc(0, 0, s * 0.12, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ctx.beginPath(); ctx.arc(Math.cos(a) * s * 0.3, Math.sin(a) * s * 0.3, s * 0.07, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'sap':
      ctx.beginPath(); ctx.moveTo(0, -s * 0.4); ctx.quadraticCurveTo(s * 0.35, s * 0.1, 0, s * 0.4); ctx.quadraticCurveTo(-s * 0.35, s * 0.1, 0, -s * 0.4); ctx.fill();
      break;
    case 'bramble':
      ctx.beginPath(); ctx.arc(0, 0, s * 0.35, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * s * 0.35, Math.sin(a) * s * 0.35); ctx.lineTo(Math.cos(a) * s * 0.5, Math.sin(a) * s * 0.5); ctx.stroke(); }
      break;
    case 'sun':
      ctx.beginPath(); ctx.arc(0, 0, s * 0.2, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * s * 0.28, Math.sin(a) * s * 0.28); ctx.lineTo(Math.cos(a) * s * 0.45, Math.sin(a) * s * 0.45); ctx.stroke(); }
      break;
    case 'growth':
      ctx.beginPath(); ctx.moveTo(0, s * 0.4); ctx.lineTo(0, -s * 0.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -s * 0.1); ctx.quadraticCurveTo(s * 0.3, -s * 0.3, s * 0.35, -s * 0.45); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-s * 0.3, -s * 0.2, -s * 0.35, -s * 0.4); ctx.stroke();
      break;
    case 'grasp':
      ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.35); ctx.quadraticCurveTo(0, s * 0.1, -s * 0.1, s * 0.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * 0.3, -s * 0.35); ctx.quadraticCurveTo(0, s * 0.1, s * 0.15, s * 0.4); ctx.stroke();
      break;
    case 'volley':
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.3 + i * s * 0.12, s * 0.35); ctx.lineTo(-s * 0.15 + i * s * 0.12, -s * 0.35); ctx.stroke(); }
      break;
    case 'bark':
      ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.35); ctx.lineTo(s * 0.3, -s * 0.35); ctx.lineTo(s * 0.25, s * 0.35); ctx.lineTo(-s * 0.25, s * 0.35); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -s * 0.2); ctx.lineTo(0, s * 0.2); ctx.stroke();
      break;
    case 'whet':
      ctx.beginPath(); ctx.moveTo(-s * 0.35, s * 0.3); ctx.lineTo(s * 0.35, -s * 0.3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s * 0.2, s * 0.35); ctx.lineTo(s * 0.2, -s * 0.35); ctx.stroke();
      break;
    case 'nova':
      ctx.beginPath(); ctx.arc(0, 0, s * 0.28, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, s * 0.1, 0, Math.PI * 2); ctx.fill();
      break;
    case 'wind':
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.4, -s * 0.2 + i * s * 0.2); ctx.quadraticCurveTo(0, -s * 0.3 + i * s * 0.2, s * 0.4, -s * 0.15 + i * s * 0.2); ctx.stroke(); }
      break;
    case 'heart':
      ctx.beginPath(); ctx.moveTo(0, s * 0.35); ctx.quadraticCurveTo(-s * 0.45, -s * 0.05, -s * 0.2, -s * 0.3); ctx.quadraticCurveTo(0, -s * 0.15, 0, 0); ctx.quadraticCurveTo(0, -s * 0.15, s * 0.2, -s * 0.3); ctx.quadraticCurveTo(s * 0.45, -s * 0.05, 0, s * 0.35); ctx.fill();
      break;
    default:
      ctx.beginPath(); ctx.arc(0, 0, s * 0.25, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function wrapText(ctx, str, x, y, maxW, lineH, size, color) {
  const words = str.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; }
    else cur = test;
  }
  if (cur) lines.push(cur);
  ctx.fillStyle = color || INK;
  ctx.font = '500 ' + size + 'px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((ln, i) => ctx.fillText(ln, x, y + i * lineH));
  return lines.length;
}

function drawCard(ctx, card, x, y, w, h, opts) {
  const def = CARDS[card.key];
  const sel = opts && opts.selected;
  const dim = opts && opts.dim;
  ctx.save();
  if (dim) ctx.globalAlpha = 0.45;
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = sel ? '#2c4a2e' : PANEL2;
  ctx.fill();
  ctx.strokeStyle = card.up ? GOLD : (sel ? GREEN : '#3d5a40');
  ctx.lineWidth = card.up ? 3 : 2;
  ctx.stroke();
  // Cost orb.
  ctx.beginPath();
  ctx.arc(x + 24, y + 24, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#1b4d6b';
  ctx.fill();
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, String(cardCost(card)), x + 24, y + 25, 20, '#eaf6ff', 'center', '700');
  // Name (narrow hand cards: left-aligned after the cost orb).
  if (w < 140) {
    ctx.fillStyle = INK;
    ctx.font = '700 12px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(cardName(card), x + 44, y + 26);
  } else {
    text(ctx, cardName(card), x + w / 2, y + 26, 15, INK, 'center', '700');
  }
  if (card.up) text(ctx, '+', x + w - 18, y + 24, 18, GOLD, 'center', '700');
  // Icon panel.
  rr(ctx, x + 14, y + 48, w - 28, 74, 8);
  ctx.fillStyle = '#0d1f14';
  ctx.fill();
  drawIcon(ctx, def.icon, x + w / 2, y + 85, 46, GOLD);
  // Text.
  ctx.font = '500 13px Georgia, serif';
  wrapText(ctx, cardText(card), x + w / 2, y + 148, w - 24, 17, 13, MUTED);
  if (def.exhaust) text(ctx, 'Exhaust', x + w / 2, y + h - 16, 11, '#c9a0d8', 'center', '600');
  ctx.restore();
}

// --- Enemies ---

function drawEnemyBody(ctx, e, t) {
  const c = e.color;
  const bob = Math.sin(t * 2 + e.x) * 4;
  ctx.save();
  ctx.translate(e.x, e.y + bob);
  if (e.flash > 0) {
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 24;
  } else {
    ctx.shadowColor = c;
    ctx.shadowBlur = e.boss ? 30 : 12;
  }
  ctx.fillStyle = c;
  ctx.strokeStyle = '#00000066';
  ctx.lineWidth = 2;
  const big = e.boss ? 1.7 : e.elite ? 1.3 : 1;
  switch (e.shape) {
    case 'mite':
      ctx.beginPath(); ctx.ellipse(0, 0, 34 * big, 26 * big, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 26 * big, Math.sin(a) * 18 * big);
        ctx.lineTo(Math.cos(a) * 42 * big, Math.sin(a) * 30 * big); ctx.stroke();
      }
      ctx.fillStyle = '#1a1a1a';
      ctx.beginPath(); ctx.arc(12 * big, -8 * big, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(24 * big, -4 * big, 5, 0, Math.PI * 2); ctx.fill();
      break;
    case 'hare':
      ctx.beginPath(); ctx.ellipse(-14 * big, -34 * big, 7 * big, 24 * big, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(8 * big, -34 * big, 7 * big, 24 * big, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0, 36 * big, 28 * big, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1a1a1a';
      ctx.beginPath(); ctx.arc(18 * big, -8 * big, 5, 0, Math.PI * 2); ctx.fill();
      break;
    case 'toad':
      ctx.beginPath(); ctx.ellipse(0, 6, 46 * big, 30 * big, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(-16 * big, -22 * big, 10 * big, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(16 * big, -22 * big, 10 * big, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1a1a1a';
      ctx.beginPath(); ctx.arc(-16 * big, -22 * big, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(16 * big, -22 * big, 4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'wisp':
      ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(0, -6, 30 * big, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-18 * big, 10); ctx.quadraticCurveTo(-8 * big, 40 * big, 0, 34 * big); ctx.quadraticCurveTo(8 * big, 40 * big, 18 * big, 10); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(-8 * big, -10, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(8 * big, -10, 4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'hound':
      ctx.beginPath(); ctx.ellipse(0, 0, 48 * big, 26 * big, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(42 * big, -14 * big, 18 * big, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(52 * big, -28 * big); ctx.lineTo(56 * big, -42 * big); ctx.lineTo(62 * big, -28 * big); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-46 * big, -4); ctx.quadraticCurveTo(-62 * big, -20, -58 * big, -34 * big); ctx.stroke();
      ctx.fillStyle = '#ff5a4a';
      ctx.beginPath(); ctx.arc(48 * big, -18 * big, 4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'stag':
      ctx.beginPath(); ctx.ellipse(0, 0, 44 * big, 28 * big, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(38 * big, -20 * big, 15 * big, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3a2a1a';
      ctx.lineWidth = 4;
      for (const sgn of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(38 * big + sgn * 6, -32 * big);
        ctx.quadraticCurveTo(38 * big + sgn * 22, -58 * big, 38 * big + sgn * 30, -66 * big); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(38 * big + sgn * 20, -52 * big); ctx.lineTo(38 * big + sgn * 34, -58 * big); ctx.stroke();
      }
      ctx.fillStyle = '#1a1a1a';
      ctx.beginPath(); ctx.arc(44 * big, -22 * big, 4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'king': {
      // A great tree-crowned figure: trunk body, branch arms, glowing crown.
      ctx.beginPath(); ctx.moveTo(-34 * big, 44 * big); ctx.quadraticCurveTo(-40 * big, -10, -18 * big, -34 * big); ctx.lineTo(18 * big, -34 * big); ctx.quadraticCurveTo(40 * big, -10, 34 * big, 44 * big); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = c; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(-30 * big, 0); ctx.quadraticCurveTo(-62 * big, -20, -58 * big, -44 * big); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(30 * big, 0); ctx.quadraticCurveTo(62 * big, -20, 58 * big, -44 * big); ctx.stroke();
      ctx.fillStyle = '#e8d8a0';
      ctx.beginPath(); ctx.arc(0, -44 * big, 16 * big, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.moveTo(-18 * big, -56 * big); ctx.lineTo(-12 * big, -74 * big); ctx.lineTo(-4 * big, -58 * big); ctx.lineTo(4 * big, -76 * big); ctx.lineTo(12 * big, -58 * big); ctx.lineTo(18 * big, -56 * big); ctx.lineTo(14 * big, -46 * big); ctx.lineTo(-14 * big, -46 * big); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7dd87d';
      ctx.beginPath(); ctx.arc(-10 * big, -38 * big, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(10 * big, -38 * big, 4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    default:
      ctx.beginPath(); ctx.arc(0, 0, 30 * big, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (e.phase === 2 && e.boss) {
    ctx.strokeStyle = '#7dd87d';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(e.x, e.y, 78, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawIntent(ctx, e) {
  if (!e.intent || e.hp <= 0) return;
  const x = e.x;
  const y = e.y - (e.boss ? 150 : 108);
  const it = e.intent;
  ctx.save();
  rr(ctx, x - 34, y - 20, 68, 40, 10);
  ctx.fillStyle = '#101c12ee';
  ctx.fill();
  ctx.strokeStyle = it.kind === 'attack' ? RED : it.kind === 'block' ? BLUE : it.kind === 'debuff' ? '#b06fd6' : GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  let glyph = '?';
  if (it.kind === 'attack') glyph = '⚔';
  else if (it.kind === 'block') glyph = '🛡';
  else if (it.kind === 'debuff') glyph = '✦';
  else glyph = '★';
  text(ctx, glyph, x - 14, y + 1, 20, '#fff', 'center', '700');
  text(ctx, String(it.value) + (it.hits ? '×' + it.hits : ''), x + 16, y + 1, 17, '#fff', 'center', '700');
  ctx.restore();
}

const STATUS_META = {
  briar: { label: 'Briar', color: '#7dd87d' },
  blight: { label: 'Blight', color: '#b06fd6' },
  weak: { label: 'Weak', color: '#d8a0ff' },
  frail: { label: 'Frail', color: '#ff9d6b' },
  strength: { label: 'Str', color: '#ffd24d' },
};

function drawStatuses(ctx, e) {
  const list = Object.keys(STATUS_META).filter((k) => (e.status[k] || 0) > 0);
  if (!list.length) return;
  const y = e.y + 62;
  const total = list.length * 34;
  list.forEach((k, i) => {
    const x = e.x - total / 2 + i * 34 + 17;
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, Math.PI * 2);
    ctx.fillStyle = STATUS_META[k].color;
    ctx.fill();
    ctx.strokeStyle = '#00000088';
    ctx.stroke();
    text(ctx, String(e.status[k]), x, y + 1, 13, '#101c12', 'center', '800');
  });
}

function drawEnemy(ctx, e, t, selectedTarget) {
  if (e.hp <= 0) return;
  if (selectedTarget === e) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(e.x, e.y, 84, 0, Math.PI * 2); ctx.stroke();
  }
  drawEnemyBody(ctx, e, t);
  drawIntent(ctx, e);
  // Name + HP bar.
  const bw = e.boss ? 200 : 130;
  text(ctx, e.name + (e.elite ? ' ★' : ''), e.x, e.y - (e.boss ? 178 : 136), e.boss ? 20 : 16, INK, 'center', '700');
  bar(ctx, e.x - bw / 2, e.y + 48, bw, 14, e.hp / e.maxHp, e.hp / e.maxHp < 0.3 ? RED : '#c0392b');
  text(ctx, `${e.hp}/${e.maxHp}`, e.x, e.y + 55, 11, '#fff', 'center', '700');
  if (e.block > 0) {
    ctx.beginPath(); ctx.arc(e.x + bw / 2 + 16, e.y + 55, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#1b4d6b'; ctx.fill();
    ctx.strokeStyle = BLUE; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, String(e.block), e.x + bw / 2 + 16, e.y + 56, 12, '#eaf6ff', 'center', '700');
  }
  drawStatuses(ctx, e);
}

// --- HUD ---

function drawHud(ctx, run, L) {
  const c = run.combat;
  // Gold + relics, top-right.
  text(ctx, '◈ ' + run.gold + ' gold', 1240, 30, 18, GOLD, 'right', '700');
  run.relics.forEach((key, i) => {
    const x = 1240 - i * 34;
    ctx.beginPath(); ctx.arc(x - 14, 58, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#2c4a2e'; ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, RELICS[key].name[0], x - 14, 59, 13, GOLD, 'center', '700');
  });
  // Deck button, top-left.
  rr(ctx, 24, 16, 110, 36, 8);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = '#3d5a40'; ctx.stroke();
  text(ctx, '▤ Deck (D)', 79, 35, 14, INK, 'center', '600');
  text(ctx, 'Floor ' + run.floor, 150, 34, 15, MUTED, 'left', '600');
  if (run.muted) text(ctx, '🔇 muted', 240, 34, 14, MUTED, 'left', '600');

  if (!c) return;
  // Player HP bar, bottom-left.
  rr(ctx, 24, 640, 260, 46, 10);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = '#3d5a40'; ctx.stroke();
  text(ctx, 'Wren', 40, 656, 14, INK, 'left', '700');
  bar(ctx, 40, 666, 200, 12, run.hp / run.maxHp, '#5da85d');
  text(ctx, `${run.hp}/${run.maxHp}`, 140, 672, 12, '#fff', 'center', '700');
  if (c.block > 0) {
    ctx.beginPath(); ctx.arc(256, 672, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#1b4d6b'; ctx.fill(); ctx.strokeStyle = BLUE; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, String(c.block), 256, 673, 12, '#eaf6ff', 'center', '700');
  }
  if (c.thorns > 0) text(ctx, 'Thorns ' + c.thorns, 130, 700, 13, GREEN, 'left', '600');
  if (c.strength > 0) text(ctx, 'Strength +' + c.strength, 230, 700, 13, GOLD, 'left', '600');

  // Energy, bottom-center above the hand.
  const ex = W / 2;
  for (let i = 0; i < c.maxEnergy; i++) {
    ctx.beginPath(); ctx.arc(ex - (c.maxEnergy - 1) * 16 + i * 32, 556, 13, 0, Math.PI * 2);
    ctx.fillStyle = i < c.energy ? '#2e86c1' : '#1a2a33'; ctx.fill();
    ctx.strokeStyle = i < c.energy ? '#9fd8ff' : '#33505e'; ctx.lineWidth = 2; ctx.stroke();
  }
  text(ctx, `${c.energy}/${c.maxEnergy}`, ex, 556, 14, '#eaf6ff', 'center', '800');
  text(ctx, 'ENERGY', ex, 534, 11, MUTED, 'center', '700');

  // End Turn button.
  const b = L.buttons.endTurn;
  rr(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fillStyle = c.phase === 'player' ? '#7a2e2e' : '#333';
  ctx.fill();
  ctx.strokeStyle = c.phase === 'player' ? '#e0655a' : '#555'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, c.phase === 'player' ? 'End Turn (E)' : 'Enemy…', b.x + b.w / 2, b.y + b.h / 2 + 1, 17, INK, 'center', '700');

  // Piles.
  const dp = L.buttons.drawPile;
  rr(ctx, dp.x, dp.y, dp.w, dp.h, 8);
  ctx.fillStyle = PANEL2; ctx.fill(); ctx.strokeStyle = '#3d5a40'; ctx.stroke();
  text(ctx, 'Draw', dp.x + dp.w / 2, dp.y + 22, 13, MUTED, 'center', '700');
  text(ctx, String(c.drawPile.length), dp.x + dp.w / 2, dp.y + 52, 22, INK, 'center', '800');
  const dc = L.buttons.discardPile;
  rr(ctx, dc.x, dc.y, dc.w, dc.h, 8);
  ctx.fillStyle = PANEL2; ctx.fill(); ctx.strokeStyle = '#3d5a40'; ctx.stroke();
  text(ctx, 'Discard', dc.x + dc.w / 2, dc.y + 22, 13, MUTED, 'center', '700');
  text(ctx, String(c.discardPile.length), dc.x + dc.w / 2, dc.y + 52, 22, INK, 'center', '800');
  text(ctx, 'Exhaust: ' + c.exhaustPile.length, 1211, 696, 12, MUTED, 'center', '600');
}

// --- Screens ---

function drawTitle(ctx, run, t) {
  text(ctx, 'ROOTBOUND', 640, 190, 84, GOLD, 'center', '800');
  text(ctx, 'Climb of the Thorn Spire', 640, 252, 30, INK, 'center', '600');
  // A little spire illustration.
  ctx.save();
  ctx.translate(640, 380);
  ctx.strokeStyle = '#4a6b3a';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(0, 110); ctx.quadraticCurveTo(-30, 30, 0, -70); ctx.stroke();
  ctx.strokeStyle = '#7dd87d';
  ctx.lineWidth = 5;
  for (let i = 0; i < 5; i++) {
    const y = 80 - i * 32;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.quadraticCurveTo((i % 2 ? -1 : 1) * 60, y - 10, (i % 2 ? -1 : 1) * 80, y - 34); ctx.stroke();
  }
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(0, -78, 10 + Math.sin(t * 3) * 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  text(ctx, 'You are Wren, warden of the thornwood. Climb the living spire,', 640, 520, 18, MUTED, 'center', '500');
  text(ctx, 'wake the Root King — and survive the climb.', 640, 544, 18, MUTED, 'center', '500');
  rr(ctx, 490, 560, 300, 64, 12);
  ctx.fillStyle = '#7a2e2e'; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'Press Enter to climb', 640, 593, 22, INK, 'center', '700');
  text(ctx, 'Click cards to play • 1–5 hand • E end turn • D deck • P pause • M mute', 640, 668, 14, MUTED, 'center', '500');
  text(ctx, 'A roguelike deckbuilder: build your deck, climb the map, beat the boss.', 640, 694, 14, MUTED, 'center', '500');
}

function drawMap(ctx, run, L) {
  text(ctx, 'The Thorn Spire', 640, 46, 34, GOLD, 'center', '800');
  text(ctx, 'Choose your next room — the run ends at the boss.', 640, 78, 16, MUTED, 'center', '500');
  const avail = availableNodes(run);
  const availIds = new Set(avail.map((n) => n.id));
  // Edges.
  for (const n of run.map.nodes) {
    const a = nodePos(run, n);
    for (const cid of n.children) {
      const m = run.map.nodes.find((x) => x.id === cid);
      const b = nodePos(run, m);
      ctx.strokeStyle = n.visited ? '#7dd87d' : '#3d5a40';
      ctx.lineWidth = n.visited ? 3 : 2;
      ctx.beginPath(); ctx.moveTo(a.x, a.y - 20); ctx.lineTo(b.x, b.y + 20); ctx.stroke();
    }
  }
  // Nodes.
  for (const n of run.map.nodes) {
    const p = nodePos(run, n);
    const meta = NODE_TYPES[n.type];
    const isCur = n.id === run.nodeId;
    const isAvail = availIds.has(n.id);
    ctx.beginPath(); ctx.arc(p.x, p.y, isCur ? 30 : 24, 0, Math.PI * 2);
    ctx.fillStyle = n.visited ? '#2c4a2e' : PANEL2; ctx.fill();
    ctx.strokeStyle = isCur ? GOLD : isAvail ? GREEN : meta.color;
    ctx.lineWidth = isCur ? 4 : isAvail ? 3 : 2;
    ctx.stroke();
    const glyph = { sword: '⚔', skull: '☠', camp: '▲', chest: '◆', question: '?', crown: '♛', root: '✦' }[meta.icon] || '?';
    text(ctx, glyph, p.x, p.y + 1, 22, isAvail ? GREEN : INK, 'center', '700');
    if (n.type === 'boss') text(ctx, 'BOSS', p.x, p.y - 40, 14, RED, 'center', '800');
    if (isCur) text(ctx, 'YOU', p.x, p.y + 42, 12, GOLD, 'center', '800');
  }
  // Legend.
  rr(ctx, 1040, 120, 210, 260, 10);
  ctx.fillStyle = PANEL; ctx.fill(); ctx.strokeStyle = '#3d5a40'; ctx.stroke();
  text(ctx, 'Legend', 1145, 146, 17, INK, 'center', '700');
  const legend = [['⚔', 'Battle'], ['☠', 'Elite'], ['▲', 'Rest Site'], ['◆', 'Treasure'], ['?', 'Event'], ['♛', 'Boss']];
  legend.forEach(([g, label], i) => {
    text(ctx, g, 1075, 180 + i * 32, 16, GOLD, 'center', '700');
    text(ctx, label, 1095, 180 + i * 32, 14, MUTED, 'left', '600');
  });
  // Run status, left side.
  rr(ctx, 30, 120, 210, 210, 10);
  ctx.fillStyle = PANEL; ctx.fill(); ctx.strokeStyle = '#3d5a40'; ctx.stroke();
  text(ctx, 'Wren', 135, 146, 17, INK, 'center', '700');
  bar(ctx, 50, 162, 170, 12, run.hp / run.maxHp, '#5da85d');
  text(ctx, `${run.hp}/${run.maxHp} HP`, 135, 168, 11, '#fff', 'center', '700');
  text(ctx, 'Gold: ' + run.gold, 50, 200, 15, GOLD, 'left', '600');
  text(ctx, 'Deck: ' + run.deck.length + ' cards', 50, 226, 15, INK, 'left', '600');
  text(ctx, 'Relics: ' + run.relics.length, 50, 252, 13, MUTED, 'left', '500');
  run.relics.forEach((k, i) => {
    text(ctx, '• ' + RELICS[k].name, 50, 272 + i * 17, 12, MUTED, 'left', '500');
  });
  text(ctx, 'Press D to view your deck.', 50, 312, 13, MUTED, 'left', '500');
}

function drawCombat(ctx, run, L, t) {
  const c = run.combat;
  if (c.kind === 'boss') {
    // The boss's own name is the header; the turn sits above it.
    text(ctx, 'Turn ' + c.turn, 640, 46, 15, MUTED, 'center', '600');
  } else {
    text(ctx, c.kind === 'elite' ? 'Elite Battle' : 'Battle — Floor ' + run.floor, 640, 46, 24, INK, 'center', '700');
    text(ctx, 'Turn ' + c.turn, 640, 74, 15, MUTED, 'center', '600');
  }
  const selectedEnemy = c.selected !== null && c.selected !== undefined
    ? null : null;
  c.enemies.forEach((e) => drawEnemy(ctx, e, t, run.hoverEnemy || null));
  drawHud(ctx, run, L);
  // Hand.
  L.hand.forEach((rect) => {
    const card = rect.card;
    const affordable = c.energy >= cardCost(card);
    drawCard(ctx, card, rect.x, rect.y, rect.w, rect.h, {
      selected: c.selected === rect.index,
      dim: !affordable,
    });
  });
  if (c.selected !== null && c.selected !== undefined) {
    text(ctx, 'Choose a target enemy…', 640, 520, 17, GOLD, 'center', '700');
  }
  // Combat log.
  ctx.textAlign = 'left';
  ctx.font = '500 13px Georgia, serif';
  const lines = run.log.slice(-4);
  lines.forEach((ln, i) => {
    ctx.fillStyle = '#a8b89a';
    ctx.fillText(ln, 24, 120 + i * 20);
  });
}

function drawReward(ctx, run, L) {
  text(ctx, 'Victory!', 640, 90, 40, GOLD, 'center', '800');
  text(ctx, `You gained ${run.reward.gold} gold. Choose 1 card for your deck — or skip.`, 640, 140, 18, INK, 'center', '600');
  if (run.reward.relic) {
    text(ctx, 'Relic gained: ' + RELICS[run.reward.relic].name + ' — ' + RELICS[run.reward.relic].text, 640, 172, 15, GOLD, 'center', '600');
  }
  L.rewardCards.forEach((rect) => {
    drawCard(ctx, { key: rect.key, up: false }, rect.x, rect.y, rect.w, rect.h, {});
  });
  rr(ctx, 560, 580, 160, 48, 10);
  ctx.fillStyle = PANEL2; ctx.fill(); ctx.strokeStyle = '#3d5a40'; ctx.stroke();
  text(ctx, 'Skip', 640, 605, 17, INK, 'center', '700');
  text(ctx, 'Gold: ' + run.gold + '   •   Deck: ' + run.deck.length + ' cards', 640, 660, 15, MUTED, 'center', '600');
}

function drawRest(ctx, run, L) {
  text(ctx, 'Rest Site', 640, 90, 40, GOLD, 'center', '800');
  text(ctx, 'A mossy hollow, safe for a breath. Choose one.', 640, 140, 18, MUTED, 'center', '500');
  const choices = [
    { rect: L.restChoices[0], title: 'Rest', sub: 'Heal 30% of max HP (' + Math.floor(run.maxHp * 0.3) + ' HP)' },
    { rect: L.restChoices[1], title: 'Upgrade', sub: 'Upgrade a random card in your deck' },
  ];
  choices.forEach(({ rect, title, sub }) => {
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 12);
    ctx.fillStyle = PANEL2; ctx.fill(); ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, title, rect.x + rect.w / 2, rect.y + 40, 24, INK, 'center', '700');
    text(ctx, sub, rect.x + rect.w / 2, rect.y + 78, 14, MUTED, 'center', '600');
  });
  rr(ctx, 560, 470, 160, 48, 10);
  ctx.fillStyle = PANEL2; ctx.fill(); ctx.strokeStyle = '#3d5a40'; ctx.stroke();
  text(ctx, 'Leave', 640, 495, 17, INK, 'center', '700');
  if (run.rest && run.rest.picked) text(ctx, run.rest.picked, 640, 560, 17, GREEN, 'center', '700');
}

function drawEvent(ctx, run, L) {
  const ev = run.event;
  text(ctx, ev.title, 640, 120, 36, GOLD, 'center', '800');
  wrapText(ctx, ev.text, 640, 200, 700, 26, 18, INK);
  L.eventChoices.forEach((rect) => {
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fillStyle = PANEL2; ctx.fill(); ctx.strokeStyle = '#3d5a40'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, rect.choice.label, rect.x + rect.w / 2, rect.y + 22, 18, INK, 'center', '700');
    text(ctx, rect.choice.sub, rect.x + rect.w / 2, rect.y + 48, 13, MUTED, 'center', '600');
  });
}

function drawTreasure(ctx, run, L) {
  text(ctx, 'Treasure', 640, 120, 40, GOLD, 'center', '800');
  if (run.treasure && run.treasure.relic) {
    const r = RELICS[run.treasure.relic];
    text(ctx, 'You found: ' + r.name, 640, 220, 26, INK, 'center', '700');
    wrapText(ctx, r.text, 640, 270, 600, 26, 17, MUTED);
  } else {
    text(ctx, 'The chest is empty — you already own every relic.', 640, 220, 20, MUTED, 'center', '600');
  }
  rr(ctx, 560, 520, 160, 48, 10);
  ctx.fillStyle = PANEL2; ctx.fill(); ctx.strokeStyle = GOLD; ctx.stroke();
  text(ctx, 'Continue', 640, 545, 17, INK, 'center', '700');
}

function drawEnd(ctx, run, victory) {
  text(ctx, victory ? 'The Spire Wakes' : 'The Thorns Claim You', 640, 200, 44, victory ? GOLD : RED, 'center', '800');
  text(ctx, victory
    ? 'The Root King bows. Spring returns to the thornwood.'
    : 'Wren falls among the roots. The spire keeps its secret — for now.', 640, 260, 19, INK, 'center', '600');
  const s = run.stats;
  const lines = [
    `Floors climbed: ${s.floors}`,
    `Enemies defeated: ${s.kills}`,
    `Cards played: ${s.cardsPlayed}`,
    `Damage dealt: ${s.damageDealt}`,
    `Gold: ${run.gold}   •   Deck: ${run.deck.length} cards`,
  ];
  lines.forEach((ln, i) => text(ctx, ln, 640, 330 + i * 32, 17, MUTED, 'center', '600'));
  rr(ctx, 490, 560, 300, 64, 12);
  ctx.fillStyle = '#7a2e2e'; ctx.fill(); ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'Press R to climb again', 640, 593, 22, INK, 'center', '700');
}

function drawDeckOverlay(ctx, run) {
  ctx.fillStyle = '#000000cc';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'Your Deck — ' + run.deck.length + ' cards (Esc / D to close)', 640, 60, 26, INK, 'center', '700');
  const perRow = 6;
  const cw = 150, ch = 200, gap = 16;
  run.deck.forEach((card, i) => {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    const total = Math.min(perRow, run.deck.length - row * perRow);
    const x0 = (W - (total * cw + (total - 1) * gap)) / 2;
    drawCard(ctx, card, x0 + col * (cw + gap), 100 + row * (ch + 16), cw, ch, {});
  });
}

function drawPause(ctx) {
  ctx.fillStyle = '#000000bb';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'Paused', 640, 360, 48, INK, 'center', '800');
  text(ctx, 'P to resume • M mute • Esc close', 640, 420, 18, MUTED, 'center', '600');
}

// --- Particles / floats / toast ---

function drawFx(ctx, run, dt) {
  for (const p of run.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = '800 20px Georgia, serif';
  ctx.textAlign = 'center';
  for (const f of run.floats) {
    ctx.globalAlpha = Math.max(0, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  if (run.messageT > 0) {
    text(ctx, run.message, 640, 100, 17, GOLD, 'center', '700');
  }
}

// --- Main entry ---

export function draw(ctx, run, t, dt) {
  ctx.save();
  if (run.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * run.shake, (Math.random() - 0.5) * run.shake);
  }
  drawBackground(ctx, run, t);
  const L = layout(run);
  switch (run.screen) {
    case 'title': drawTitle(ctx, run, t); break;
    case 'map': drawMap(ctx, run, L); break;
    case 'combat': drawCombat(ctx, run, L, t); break;
    case 'reward': drawReward(ctx, run, L); break;
    case 'rest': drawRest(ctx, run, L); break;
    case 'event': drawEvent(ctx, run, L); break;
    case 'treasure': drawTreasure(ctx, run, L); break;
    case 'victory': drawEnd(ctx, run, true); break;
    case 'gameover': drawEnd(ctx, run, false); break;
    default: drawTitle(ctx, run, t);
  }
  drawFx(ctx, run, dt);
  if (run.overlay === 'deck') drawDeckOverlay(ctx, run);
  if (run.overlay === 'pause') drawPause(ctx);
  ctx.restore();
  return L;
}

export { drawCard, drawIcon };
