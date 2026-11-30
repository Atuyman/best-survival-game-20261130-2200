// Embervale — Survive the Long Night.
// All gameplay tuning lives here. Nothing in this file is copied from
// any other game; every number was chosen for this game alone.
export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 800,
  worldWidth: 2400,
  worldHeight: 1800,
  dayLength: 120, // seconds per full day/night cycle

  playerSpeed: 215,
  playerRadius: 18,
  maxHealth: 100,
  maxHunger: 100,
  hungerDrainDay: 0.45, // hunger per second while the sun is up
  hungerDrainNight: 0.7, // hunger per second after dark
  starveDrain: 2.0, // health lost per second at 0 hunger

  gatherRange: 85,
  attackRange: 95,
  axeDamage: 12,
  swingTime: 0.38,

  wolf: {
    hp: 30,
    speed: 152,
    damage: 10,
    biteCooldown: 1.2,
    biteRange: 44,
    aggroRange: 540,
    knockback: 260,
    spawnInterval: 6,
    maxAlive: 6,
  },

  // Building recipes: key -> { resource: amount }
  costs: {
    campfire: { wood: 5, stone: 3 },
    shelter: { wood: 8, fiber: 4 },
    spike: { wood: 4, stone: 2 },
  },

  campfireLight: 210,
  campfireRepel: 150, // wolves will not come closer than this to a campfire
  campfireHeal: 1.5, // health per second while standing near a campfire
  campfireHealRange: 115,
  shelterHealNight: 3.0,
  shelterHealDay: 1.5,
  shelterHealRange: 135,
  spikeDamage: 10,
  spikeRange: 48,

  nodeRespawn: 45, // seconds before a depleted resource node grows back

  berryFood: 25,
  berryHeal: 5,
  meatFood: 20,
  meatHurt: 5,

  // Resource nodes: chops needed, item granted, amount per hit.
  nodes: {
    pine: { hp: 3, item: 'wood', per: 1 },
    rock: { hp: 3, item: 'stone', per: 1 },
    bush: { hp: 2, item: 'berries', per: 2 },
    grass: { hp: 1, item: 'fiber', per: 2 },
  },
};

export const ITEM_LABELS = {
  wood: 'Wood',
  stone: 'Stone',
  berries: 'Berries',
  fiber: 'Fiber',
  meat: 'Raw Meat',
};

export const ITEM_COLORS = {
  wood: '#b07a3e',
  stone: '#9aa0a8',
  berries: '#d84a6b',
  fiber: '#c9b458',
  meat: '#c96a5e',
};

export const BUILD_NAMES = {
  campfire: 'Campfire',
  shelter: 'Lean-to',
  spike: 'Spike Fence',
};
