// combat.js — combat turn logic: drawing, playing cards, enemy turns,
// intents, damage / block / status math, and combat end rewards.

import { CARDS, drawCards, rewardChoices } from './cards.js';
import { makeEnemy, chooseIntent, normalEncounter, eliteEncounter, bossEncounter } from './enemies.js';
import { hasRelic, randomNewRelic } from './relics.js';
import { addFloat, burst, clamp, toast } from './state.js';
import { sfx } from './audio.js';

export function startCombat(run, kind) {
  let keys;
  if (kind === 'elite') keys = eliteEncounter();
  else if (kind === 'boss') keys = bossEncounter();
  else keys = normalEncounter(run.rng, run.floor);
  const combat = {
    run,
    kind,
    enemies: keys.map((k) => makeEnemy(k, run.rng)),
    hand: [],
    drawPile: run.deck.slice(),
    discardPile: [],
    exhaustPile: [],
    turn: 0,
    energy: 3,
    maxEnergy: 3,
    block: 0,
    thorns: 0,
    strength: 0,
    selected: null, // index into hand, or null
    firstAttackDone: false,
    over: false,
    phase: 'player', // player | enemy | won | lost
  };
  // Shuffle the draw pile.
  for (let i = combat.drawPile.length - 1; i > 0; i--) {
    const j = Math.floor(run.rng() * (i + 1));
    const t = combat.drawPile[i];
    combat.drawPile[i] = combat.drawPile[j];
    combat.drawPile[j] = t;
  }
  // Enemy positions across the top-center of the playfield.
  layoutEnemies(combat);
  run.combat = combat;
  run.screen = 'combat';
  if (hasRelic(run, 'acorn')) combat.block += 4;
  if (hasRelic(run, 'circlet')) combat.thorns += 2;
  combat.enemies.forEach((e) => chooseIntent(e));
  startTurn(run);
}

export function layoutEnemies(combat) {
  const n = combat.enemies.length;
  combat.enemies.forEach((e, i) => {
    e.x = 640 + (i - (n - 1) / 2) * 240;
    e.y = e.boss ? 270 : 210;
  });
}

export function aliveEnemies(combat) {
  return combat.enemies.filter((e) => e.hp > 0);
}

export function startTurn(run) {
  const c = run.combat;
  c.turn++;
  c.phase = 'player';
  c.energy = c.maxEnergy;
  c.block = 0;
  c.firstAttackDone = false;
  c.selected = null;
  if (c.playerWeak > 0) c.playerWeak--;
  const drawN = 5 + (c.turn === 1 && hasRelic(run, 'charm') ? 1 : 0);
  drawCards(c, drawN);
  c.enemies.forEach((e) => {
    if (e.hp > 0) chooseIntent(e);
  });
  run.log.push(`Turn ${c.turn} — draw ${drawN} cards.`);
}

// --- Damage / block / status math ---

function dealDamageToEnemy(run, enemy, amount) {
  const c = run.combat;
  let dmg = Math.max(0, amount);
  // A weakened player deals 25% less damage.
  if (c.playerWeak > 0) dmg = Math.floor(dmg * 0.75);
  // Whetstone: first attack each turn deals +2.
  if (hasRelic(run, 'whetstone') && !c.firstAttackDone && dmg > 0) {
    dmg += 2;
    c.firstAttackDone = true;
  }
  // Strength adds to attack damage.
  dmg += c.strength;
  if (dmg <= 0) return 0;
  const absorbed = Math.min(enemy.block, dmg);
  enemy.block -= absorbed;
  const dealt = dmg - absorbed;
  enemy.hp = Math.max(0, enemy.hp - dealt);
  enemy.flash = 0.18;
  addFloat(run, enemy.x, enemy.y - 70, String(dealt), dealt >= 10 ? '#ffd24d' : '#ffffff');
  burst(run, enemy.x, enemy.y - 10, '#e8b64c', dealt >= 10 ? 18 : 8);
  if (dealt >= 10) run.shake = Math.max(run.shake, 6);
  run.stats.damageDealt += dealt;
  if (enemy.hp <= 0) {
    run.stats.kills++;
    burst(run, enemy.x, enemy.y, enemy.color, 26);
    run.log.push(`${enemy.name} falls.`);
  }
  return dealt;
}

function dealDamageToPlayer(run, amount) {
  const c = run.combat;
  let dmg = Math.max(0, amount);
  const absorbed = Math.min(c.block, dmg);
  c.block -= absorbed;
  const dealt = dmg - absorbed;
  run.hp = Math.max(0, run.hp - dealt);
  if (dealt > 0) {
    addFloat(run, 150, 620, `-${dealt}`, '#ff7a6b');
    run.shake = Math.max(run.shake, dealt >= 8 ? 7 : 3);
    sfx('hit');
  } else if (dmg > 0) {
    addFloat(run, 150, 620, 'Blocked', '#9fd8ff');
    sfx('block');
  }
}

function applyStatusToEnemy(enemy, status, n) {
  enemy.status[status] = (enemy.status[status] || 0) + n;
}

// Build the ctx object a card's apply() uses.
function cardCtx(run, card, target) {
  const c = run.combat;
  return {
    run,
    up: card.up,
    target,
    damage: (e, n) => dealDamageToEnemy(run, e, n),
    block: (n) => { c.block += n; sfx('block'); },
    status: (e, s, n) => applyStatusToEnemy(e, s, n),
    draw: (n) => drawCards(c, n),
    energy: (n) => { c.energy = Math.min(9, c.energy + n); },
    heal: (n) => { run.hp = Math.min(run.maxHp, run.hp + n); sfx('heal'); },
    thorns: (n) => { c.thorns += n; },
    strength: (n) => { c.strength += n; },
    allEnemies: () => aliveEnemies(c),
  };
}

export function canPlay(run, card) {
  const c = run.combat;
  if (!c || c.phase !== 'player' || c.over) return false;
  return c.energy >= CARDS[card.key].cost;
}

export function playCard(run, handIndex, targetEnemy) {
  const c = run.combat;
  if (!c || c.phase !== 'player' || c.over) return false;
  const card = c.hand[handIndex];
  if (!card) return false;
  const def = CARDS[card.key];
  if (c.energy < def.cost) {
    toast(run, 'Not enough energy.');
    sfx('deny');
    return false;
  }
  if ((def.target === 'enemy' || def.target === 'random') && !targetEnemy) {
    // Needs a target: select the card and wait for a click on an enemy.
    c.selected = handIndex;
    return 'selecting';
  }
  if (def.target === 'enemy' && (!targetEnemy || targetEnemy.hp <= 0)) {
    toast(run, 'Pick a living enemy.');
    return false;
  }
  c.energy -= def.cost;
  c.hand.splice(handIndex, 1);
  const ctx = cardCtx(run, card, targetEnemy);
  def.apply(ctx);
  run.stats.cardsPlayed++;
  sfx('play');
  burst(run, 640, 560, '#8fce6e', 6);
  if (def.exhaust) c.exhaustPile.push(card);
  else c.discardPile.push(card);
  c.selected = null;
  checkCombatEnd(run);
  return true;
}

export function endTurn(run) {
  const c = run.combat;
  if (!c || c.phase !== 'player' || c.over) return;
  c.phase = 'enemy';
  c.selected = null;
  // Unplayed cards go to discard.
  while (c.hand.length) c.discardPile.push(c.hand.pop());
  enemyTurn(run);
}

function enemyTurn(run) {
  const c = run.combat;
  // Enemies act one at a time, left to right.
  const queue = aliveEnemies(c).slice();
  let delay = 0;
  for (const e of queue) {
    setTimeout(() => enemyAct(run, e), delay);
    delay += 420;
  }
  setTimeout(() => {
    if (c.over) return;
    // Blight ticks at the start of the player's next turn are handled here:
    // each enemy takes its Blight damage when its own turn begins — applied
    // at the end of the enemy phase for clarity.
    for (const e of aliveEnemies(c)) {
      const bl = e.status.blight || 0;
      if (bl > 0) {
        e.hp = Math.max(0, e.hp - bl);
        addFloat(run, e.x, e.y - 90, `${bl} blight`, '#b06fd6');
        if (e.hp <= 0) run.stats.kills++;
      }
    }
    checkCombatEnd(run);
    if (!c.over) startTurn(run);
  }, delay + 250);
}

function enemyAct(run, e) {
  const c = run.combat;
  if (!c || c.over || e.hp <= 0) return;
  const intent = e.intent || { kind: 'attack', value: 4 };
  if (intent.kind === 'attack') {
    let dmg = intent.value + (e.status.strength || 0);
    if (e.status.weak > 0) dmg = Math.floor(dmg * 0.75);
    const hits = intent.hits || 1;
    for (let i = 0; i < hits; i++) {
      dealDamageToPlayer(run, dmg);
      // Briar: the attacker takes its Briar damage whenever it attacks.
      const br = e.status.briar || 0;
      if (br > 0 && e.hp > 0) {
        e.hp = Math.max(0, e.hp - br);
        addFloat(run, e.x, e.y - 90, `${br} briar`, '#7dd87d');
        burst(run, e.x, e.y - 20, '#7dd87d', 6);
        if (e.hp <= 0) run.stats.kills++;
      }
      // Thorns on the player hurt the attacker.
      if (c.thorns > 0 && e.hp > 0) {
        e.hp = Math.max(0, e.hp - c.thorns);
        addFloat(run, e.x, e.y - 110, `${c.thorns} thorns`, '#9fd8a0');
        if (e.hp <= 0) run.stats.kills++;
      }
    }
  } else if (intent.kind === 'block') {
    let b = intent.value;
    if (e.status.frail > 0) b = Math.floor(b * 0.75);
    e.block += b;
    addFloat(run, e.x, e.y - 70, `+${b} block`, '#9fd8ff');
    sfx('block');
  } else if (intent.kind === 'debuff') {
    if (intent.status === 'blight') {
      // Blight on the player: represented as a small HP drain each turn.
      run.hp = Math.max(0, run.hp - intent.value);
      addFloat(run, 150, 600, `-${intent.value} blight`, '#b06fd6');
    } else if (intent.status === 'weak') {
      c.playerWeak = (c.playerWeak || 0) + intent.value;
      addFloat(run, 150, 600, 'Weakened', '#d8a0ff');
    }
    sfx('debuff');
  } else if (intent.kind === 'buff') {
    e.status.strength = (e.status.strength || 0) + intent.value;
    addFloat(run, e.x, e.y - 70, `+${intent.value} strength`, '#ffd24d');
    sfx('buff');
  }
  // Boss phase: at 50% HP the Root King enroots, gains Strength and calls a mite.
  if (e.boss && e.phase === 1 && e.hp > 0 && e.hp <= e.maxHp / 2) {
    e.phase = 2;
    e.status.strength += 3;
    run.log.push('The Root King enroots! Strength +3, and a Bramble Mite crawls out.');
    addFloat(run, e.x, e.y - 120, 'ENROOTED!', '#ffd24d');
    const mite = makeEnemy('mite', run.rng);
    c.enemies.push(mite);
    layoutEnemies(c);
    chooseIntent(mite);
    burst(run, e.x, e.y, '#4a6b3a', 30);
    run.shake = 8;
    sfx('boss');
  }
  // Statuses decay by one each enemy turn.
  for (const k of ['weak', 'frail']) {
    if (e.status[k] > 0) e.status[k]--;
  }
  checkCombatEnd(run);
}

function checkCombatEnd(run) {
  const c = run.combat;
  if (!c || c.over) return;
  if (run.hp <= 0) {
    c.over = true;
    c.phase = 'lost';
    run.screen = 'gameover';
    sfx('gameover');
    return;
  }
  if (aliveEnemies(c).length === 0) {
    c.over = true;
    c.phase = 'won';
    sfx('win');
    if (hasRelic(run, 'stone')) run.hp = Math.min(run.maxHp, run.hp + 4);
    const gold = (c.kind === 'elite' ? 45 : c.kind === 'boss' ? 60 : 20)
      + Math.floor(run.rng() * 11)
      + (hasRelic(run, 'flute') ? 8 : 0);
    const relic = c.kind === 'elite' || c.kind === 'boss' ? randomNewRelic(run) : (run.rng() < 0.12 ? randomNewRelic(run) : null);
    if (relic) run.relics.push(relic);
    run.reward = { cards: rewardChoices(run), gold, relic, kind: c.kind };
    run.gold += gold;
    run.stats.floors++;
    if (c.kind === 'boss') {
      run.screen = 'victory';
    } else {
      run.screen = 'reward';
    }
  }
}

// Player Weak (from enemy debuffs) reduces outgoing damage: applied through
// the strength path — kept simple by folding into dealDamageToEnemy via
// combat.playerWeak, read here as a damage penalty.
export function playerDamagePenalty(run) {
  const c = run.combat;
  return c && c.playerWeak ? c.playerWeak : 0;
}

export { clamp };
