// cards.js — card definitions, deck building and pile handling.
// Each card definition carries its cost, text, targeting, an icon glyph drawn
// by the renderer, and an apply(ctx) effect. Effects only use the helpers the
// combat module passes in ctx, so this file stays pure data + deck ops.

export const CARDS = {
  strike: {
    name: 'Strike', cost: 1, target: 'enemy', icon: 'sword',
    text: 'Deal 6 damage.',
    upText: 'Deal 9 damage.',
    apply(ctx) { ctx.damage(ctx.target, ctx.up ? 9 : 6); },
  },
  guard: {
    name: 'Guard', cost: 1, target: 'self', icon: 'shield',
    text: 'Gain 5 Block.',
    upText: 'Gain 8 Block.',
    apply(ctx) { ctx.block(ctx.up ? 8 : 5); },
  },
  thornlash: {
    name: 'Thorn Lash', cost: 1, target: 'enemy', icon: 'lash',
    text: 'Deal 4 damage. Apply 3 Briar.',
    upText: 'Deal 6 damage. Apply 4 Briar.',
    apply(ctx) {
      ctx.damage(ctx.target, ctx.up ? 6 : 4);
      ctx.status(ctx.target, 'briar', ctx.up ? 4 : 3);
    },
  },
  briarburst: {
    name: 'Briar Burst', cost: 1, target: 'enemy', icon: 'burst',
    text: 'Deal 2 damage per Briar on the target.',
    upText: 'Deal 3 damage per Briar on the target.',
    apply(ctx) {
      const n = ctx.target.status.briar || 0;
      ctx.damage(ctx.target, n * (ctx.up ? 3 : 2));
    },
  },
  seedling: {
    name: 'Seedling', cost: 1, target: 'self', icon: 'leaf',
    text: 'Gain 3 Block. Draw 1 card.',
    upText: 'Gain 5 Block. Draw 1 card.',
    apply(ctx) { ctx.block(ctx.up ? 5 : 3); ctx.draw(1); },
  },
  deeproots: {
    name: 'Deep Roots', cost: 2, target: 'self', icon: 'roots',
    text: 'Gain 9 Block.',
    upText: 'Gain 13 Block.',
    apply(ctx) { ctx.block(ctx.up ? 13 : 9); },
  },
  vinesnare: {
    name: 'Vine Snare', cost: 1, target: 'enemy', icon: 'vine',
    text: 'Apply 2 Weak to an enemy.',
    upText: 'Apply 3 Weak to an enemy.',
    apply(ctx) { ctx.status(ctx.target, 'weak', ctx.up ? 3 : 2); },
  },
  sporecloud: {
    name: 'Spore Cloud', cost: 1, target: 'all', icon: 'spore',
    text: 'Apply 3 Blight to ALL enemies.',
    upText: 'Apply 5 Blight to ALL enemies.',
    apply(ctx) { ctx.allEnemies().forEach((e) => ctx.status(e, 'blight', ctx.up ? 5 : 3)); },
  },
  pollenburst: {
    name: 'Pollen Burst', cost: 1, target: 'all', icon: 'pollen',
    text: 'Deal 4 damage to ALL enemies.',
    upText: 'Deal 7 damage to ALL enemies.',
    apply(ctx) { ctx.allEnemies().forEach((e) => ctx.damage(e, ctx.up ? 7 : 4)); },
  },
  saptap: {
    name: 'Sap Tap', cost: 1, target: 'enemy', icon: 'sap',
    text: 'Deal 3 damage. Heal 3 HP.',
    upText: 'Deal 5 damage. Heal 5 HP.',
    apply(ctx) { ctx.damage(ctx.target, ctx.up ? 5 : 3); ctx.heal(ctx.up ? 5 : 3); },
  },
  brambleshield: {
    name: 'Bramble Shield', cost: 2, target: 'self', icon: 'bramble',
    text: 'Gain 7 Block. Gain 3 Thorns.',
    upText: 'Gain 10 Block. Gain 5 Thorns.',
    apply(ctx) { ctx.block(ctx.up ? 10 : 7); ctx.thorns(ctx.up ? 5 : 3); },
  },
  photosynthesis: {
    name: 'Photosynthesis', cost: 0, target: 'self', icon: 'sun',
    text: 'Gain 2 Energy. Exhaust.',
    upText: 'Gain 3 Energy. Exhaust.',
    exhaust: true,
    apply(ctx) { ctx.energy(ctx.up ? 3 : 2); },
  },
  overgrowth: {
    name: 'Overgrowth', cost: 1, target: 'self', icon: 'growth',
    text: 'Gain 1 Strength.',
    upText: 'Gain 2 Strength.',
    apply(ctx) { ctx.strength(ctx.up ? 2 : 1); },
  },
  rootgrasp: {
    name: 'Root Grasp', cost: 1, target: 'enemy', icon: 'grasp',
    text: 'Deal 5 damage. If the target has Briar, draw 1 card.',
    upText: 'Deal 8 damage. If the target has Briar, draw 1 card.',
    apply(ctx) {
      ctx.damage(ctx.target, ctx.up ? 8 : 5);
      if ((ctx.target.status.briar || 0) > 0) ctx.draw(1);
    },
  },
  nettlevolley: {
    name: 'Nettle Volley', cost: 2, target: 'random', icon: 'volley',
    text: 'Deal 3 damage 3 times to a random enemy.',
    upText: 'Deal 4 damage 3 times to a random enemy.',
    apply(ctx) {
      for (let i = 0; i < 3; i++) {
        const alive = ctx.allEnemies();
        if (!alive.length) break;
        ctx.damage(alive[Math.floor(Math.random() * alive.length)], ctx.up ? 4 : 3);
      }
    },
  },
  barkskin: {
    name: 'Barkskin', cost: 1, target: 'enemy', icon: 'bark',
    text: 'Gain 6 Block. Apply 1 Frail to an enemy.',
    upText: 'Gain 9 Block. Apply 2 Frail to an enemy.',
    apply(ctx) { ctx.block(ctx.up ? 9 : 6); ctx.status(ctx.target, 'frail', ctx.up ? 2 : 1); },
  },
  whetstonebriar: {
    name: 'Whetstone Briar', cost: 1, target: 'enemy', icon: 'whet',
    text: 'Apply 5 Briar. Gain 2 Block.',
    upText: 'Apply 8 Briar. Gain 4 Block.',
    apply(ctx) { ctx.status(ctx.target, 'briar', ctx.up ? 8 : 5); ctx.block(ctx.up ? 4 : 2); },
  },
  thornnova: {
    name: 'Thorn Nova', cost: 2, target: 'all', icon: 'nova',
    text: 'Deal 8 damage to ALL enemies. Exhaust.',
    upText: 'Deal 12 damage to ALL enemies. Exhaust.',
    exhaust: true,
    apply(ctx) { ctx.allEnemies().forEach((e) => ctx.damage(e, ctx.up ? 12 : 8)); },
  },
  secondwind: {
    name: 'Second Wind', cost: 0, target: 'self', icon: 'wind',
    text: 'Draw 2 cards. Exhaust.',
    upText: 'Draw 3 cards. Exhaust.',
    exhaust: true,
    apply(ctx) { ctx.draw(ctx.up ? 3 : 2); },
  },
  heartwood: {
    name: 'Heartwood', cost: 2, target: 'self', icon: 'heart',
    text: 'Heal 8 HP. Gain 4 Block.',
    upText: 'Heal 12 HP. Gain 7 Block.',
    apply(ctx) { ctx.heal(ctx.up ? 12 : 8); ctx.block(ctx.up ? 7 : 4); },
  },
};

export const CARD_KEYS = Object.keys(CARDS);

export function cardName(card) {
  const def = CARDS[card.key];
  return def.name + (card.up ? '+' : '');
}

export function cardCost(card) {
  const def = CARDS[card.key];
  if (card.up && (card.key === 'strike' || card.key === 'guard')) return def.cost;
  return def.cost;
}

export function cardText(card) {
  const def = CARDS[card.key];
  return card.up ? def.upText : def.text;
}

// Draw n cards from the draw pile into the hand, reshuffling the discard
// pile when the draw pile runs dry.
export function drawCards(combat, n) {
  for (let i = 0; i < n; i++) {
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) return;
      combat.drawPile = combat.discardPile.splice(0);
      // Fisher-Yates with the run RNG for a stable shuffle.
      for (let j = combat.drawPile.length - 1; j > 0; j--) {
        const k = Math.floor(combat.run.rng() * (j + 1));
        const t = combat.drawPile[j];
        combat.drawPile[j] = combat.drawPile[k];
        combat.drawPile[k] = t;
      }
    }
    combat.hand.push(combat.drawPile.pop());
  }
}

// A random reward pool: 3 distinct card keys the player may add to the deck.
export function rewardChoices(run) {
  const pool = CARD_KEYS.slice();
  const out = [];
  while (out.length < 3 && pool.length) {
    const i = Math.floor(run.rng() * pool.length);
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}
