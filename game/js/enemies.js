// enemies.js — enemy definitions, intent choice, and the boss phase.
// All names, stats and behaviours are original to Rootbound.

export const ENEMIES = {
  mite: {
    name: 'Bramble Mite', hp: 12, color: '#8a6d3b', shape: 'mite',
    text: 'A skittering thorn-bug. Weak, but it bites.',
    intents(rng) {
      return { kind: 'attack', value: 4 + Math.floor(rng() * 3) };
    },
  },
  hare: {
    name: 'Hollow Hare', hp: 16, color: '#b8a88a', shape: 'hare',
    text: 'Fast ears, hollow eyes. It strikes twice, lightly.',
    intents(rng) {
      const roll = rng();
      if (roll < 0.6) return { kind: 'attack', value: 3, hits: 2 };
      return { kind: 'attack', value: 7 };
    },
  },
  toad: {
    name: 'Mossback Toad', hp: 28, color: '#5d7a4a', shape: 'toad',
    text: 'A patient, mossy wall that croaks and hardens.',
    intents(rng) {
      const roll = rng();
      if (roll < 0.45) return { kind: 'block', value: 8 };
      if (roll < 0.8) return { kind: 'attack', value: 6 };
      return { kind: 'debuff', value: 1, status: 'weak' };
    },
  },
  wisp: {
    name: 'Thorn Wisp', hp: 20, color: '#7fae8e', shape: 'wisp',
    text: 'A drifting ember of blight. It sows sickness.',
    intents(rng) {
      const roll = rng();
      if (roll < 0.5) return { kind: 'debuff', value: 2, status: 'blight' };
      return { kind: 'attack', value: 5 };
    },
  },
  hound: {
    name: 'Gnarl Hound', hp: 30, color: '#6e4a3a', shape: 'hound',
    text: 'A heavy hitter of twisted root and fang.',
    intents(rng) {
      const roll = rng();
      if (roll < 0.65) return { kind: 'attack', value: 10 };
      if (roll < 0.85) return { kind: 'attack', value: 6, hits: 2 };
      return { kind: 'buff', value: 2, status: 'strength' };
    },
  },
  stag: {
    name: 'The Hollow Stag', hp: 48, color: '#c9b458', shape: 'stag', elite: true,
    text: 'Elite. Crowned in dead branches, it charges and empowers itself.',
    intents(rng) {
      const roll = rng();
      if (roll < 0.45) return { kind: 'attack', value: 12 };
      if (roll < 0.7) return { kind: 'buff', value: 3, status: 'strength' };
      return { kind: 'attack', value: 7, hits: 2 };
    },
  },
  rootking: {
    name: 'The Root King', hp: 90, color: '#4a6b3a', shape: 'king', boss: true,
    text: 'Boss. The sleeping heart of the spire. At half health it enroots, grows strong, and calls a mite.',
    intents(rng, enemy) {
      const roll = rng();
      if (enemy.phase === 2) {
        if (roll < 0.5) return { kind: 'attack', value: 14 };
        if (roll < 0.75) return { kind: 'attack', value: 6, hits: 3 };
        return { kind: 'buff', value: 3, status: 'strength' };
      }
      if (roll < 0.5) return { kind: 'attack', value: 11 };
      if (roll < 0.75) return { kind: 'debuff', value: 2, status: 'blight' };
      return { kind: 'block', value: 12 };
    },
  },
};

// Build a live enemy instance from a key.
export function makeEnemy(key, rng) {
  const def = ENEMIES[key];
  return {
    key,
    name: def.name,
    maxHp: def.hp,
    hp: def.hp,
    block: 0,
    status: { briar: 0, blight: 0, weak: 0, frail: 0, strength: 0 },
    intent: null,
    phase: 1,
    color: def.color,
    shape: def.shape,
    elite: !!def.elite,
    boss: !!def.boss,
    x: 0, y: 0, // set by combat layout
    flash: 0,
    rng,
  };
}

export function chooseIntent(enemy) {
  const def = ENEMIES[enemy.key];
  enemy.intent = def.intents(enemy.rng, enemy);
}

// Encounter tables. Floor scales the mix a little: later floors add hounds
// and wisps to the pool.
export function normalEncounter(rng, floor) {
  const pool = ['mite', 'hare', 'toad'];
  if (floor >= 2) pool.push('wisp');
  if (floor >= 3) pool.push('hound');
  const count = rng() < 0.35 ? 2 : 1;
  const keys = [];
  for (let i = 0; i < count; i++) keys.push(pool[Math.floor(rng() * pool.length)]);
  if (count === 2 && floor >= 2 && rng() < 0.4) keys[1] = 'wisp';
  return keys;
}

export function eliteEncounter() {
  return ['stag'];
}

export function bossEncounter() {
  return ['rootking'];
}
