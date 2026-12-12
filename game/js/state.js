// state.js — run state, seeded RNG, and small shared helpers for Rootbound.
// Pure state: no DOM, no canvas here. Everything the screens need lives on
// the run object the game loop owns.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

export function shuffle(rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = out[i];
    out[i] = out[j];
    out[j] = t;
  }
  return out;
}

// A card instance in a deck / pile: { key, up } where key is a CARDS key and
// up marks an upgraded copy.
export function makeCard(key, up) {
  return { key, up: !!up };
}

export function startingDeck() {
  const deck = [];
  for (let i = 0; i < 5; i++) deck.push(makeCard('strike'));
  for (let i = 0; i < 4; i++) deck.push(makeCard('guard'));
  deck.push(makeCard('thornlash'));
  return deck;
}

export function createRun(seed) {
  const rng = mulberry32(seed);
  return {
    seed,
    rng,
    screen: 'title', // title | map | combat | reward | rest | event | treasure | victory | gameover
    hp: 60,
    maxHp: 60,
    gold: 30,
    deck: startingDeck(),
    relics: [],
    floor: 0,
    map: null, // built by map.js
    nodeId: null, // current map node id
    combat: null,
    reward: null, // { cards: [keys], gold: n, relic: key|null }
    rest: null,
    event: null, // { id, title, text, choices: [{label, sub, apply}] }
    treasure: null,
    overlay: null, // 'deck' | 'pause' | null
    muted: false,
    shake: 0,
    particles: [],
    floats: [], // floating damage numbers {x,y,text,color,life}
    stats: { kills: 0, cardsPlayed: 0, damageDealt: 0, floors: 0 },
    log: [], // short combat log lines, newest last
    message: '', // transient toast line
    messageT: 0,
    bossSummoned: false,
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function addFloat(run, x, y, text, color) {
  run.floats.push({ x, y, text, color: color || '#fff', life: 1 });
}

export function burst(run, x, y, color, n) {
  for (let i = 0; i < (n || 12); i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 40 + Math.random() * 160;
    run.particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 40,
      life: 0.5 + Math.random() * 0.5,
      max: 1,
      size: 2 + Math.random() * 4,
      color: color || '#e8b64c',
    });
  }
}

export function toast(run, msg) {
  run.message = msg;
  run.messageT = 2.4;
}
