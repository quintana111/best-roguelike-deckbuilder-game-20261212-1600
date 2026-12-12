// relics.js — relic definitions and their passive hooks.
// Relics are small permanent bonuses, shown in a row on the map and combat
// screens. Hooks are plain checks the combat/map code runs by relic id.

export const RELICS = {
  acorn: {
    name: 'Amber Acorn', icon: 'acorn',
    text: 'At the start of each combat, gain 4 Block.',
  },
  stone: {
    name: 'Mossy Stone', icon: 'stone',
    text: 'Heal 4 HP after each combat.',
  },
  charm: {
    name: 'Gnarled Charm', icon: 'charm',
    text: 'Draw 1 extra card on the first turn of combat.',
  },
  circlet: {
    name: 'Thorned Circlet', icon: 'circlet',
    text: 'Start each combat with 2 Thorns.',
  },
  flute: {
    name: 'Hollow Flute', icon: 'flute',
    text: 'Gain 8 extra gold after each combat.',
  },
  whetstone: {
    name: 'Whetstone', icon: 'whet',
    text: 'Your first attack each turn deals +2 damage.',
  },
};

export const RELIC_KEYS = Object.keys(RELICS);

export function hasRelic(run, key) {
  return run.relics.includes(key);
}

// Pick a relic the run does not already own (treasure rooms / rare rewards).
export function randomNewRelic(run) {
  const missing = RELIC_KEYS.filter((k) => !run.relics.includes(k));
  if (!missing.length) return null;
  return missing[Math.floor(run.rng() * missing.length)];
}
