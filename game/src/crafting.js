// Inventory, gathering, eating and building.
import { CONFIG, ITEM_LABELS, BUILD_NAMES } from './config.js';
import { damageWolf } from './entities.js';

export function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, color: color || '#ffffff', t: 0, ttl: 1.2 });
}

export function pushMessage(state, text) {
  state.messages.push({ text, t: 0, ttl: 4.5 });
  if (state.messages.length > 3) state.messages.shift();
}

export function nearestNode(state, x, y, maxRange) {
  let best = null;
  let bd = maxRange;
  for (const n of state.nodes) {
    if (n.hp <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bd) {
      bd = d;
      best = n;
    }
  }
  return best;
}

function gatherNode(state, node) {
  const def = CONFIG.nodes[node.type];
  node.hp -= 1;
  state.inventory[def.item] += def.per;
  addFloat(state, node.x, node.y - 24, `+${def.per} ${ITEM_LABELS[def.item]}`, '#ffe9a8');
  state.sound.chop();
  if (node.hp <= 0) {
    node.respawnT = CONFIG.nodeRespawn;
    if (node.type === 'pine') pushMessage(state, 'The pine is felled. It will regrow in time.');
    if (node.type === 'bush') pushMessage(state, 'Berries picked clean — the bush will fruit again.');
  }
}

// One axe swing: hurts nearby wolves and gathers the nearest resource.
export function swingAction(state) {
  const p = state.player;
  if (p.swingT > 0) return;
  p.swingT = CONFIG.swingTime;
  state.sound.swing();

  let target = null;
  let targetD = 1e9;
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < CONFIG.attackRange && d < targetD) {
      target = w;
      targetD = d;
    }
  }
  const node = nearestNode(state, p.x, p.y, CONFIG.gatherRange);
  if (node && Math.hypot(node.x - p.x, node.y - p.y) < targetD) {
    target = node;
    targetD = Math.hypot(node.x - p.x, node.y - p.y);
  }
  if (target) p.facing = Math.atan2(target.y - p.y, target.x - p.x);

  for (const w of [...state.wolves]) {
    if (Math.hypot(w.x - p.x, w.y - p.y) < CONFIG.attackRange) {
      damageWolf(state, w, CONFIG.axeDamage, w.x - p.x, w.y - p.y);
    }
  }
  if (node) gatherNode(state, node);
}

export function eatFood(state) {
  const p = state.player;
  const inv = state.inventory;
  if (inv.berries > 0) {
    inv.berries -= 1;
    p.hunger = Math.min(CONFIG.maxHunger, p.hunger + CONFIG.berryFood);
    p.hp = Math.min(CONFIG.maxHealth, p.hp + CONFIG.berryHeal);
    addFloat(state, p.x, p.y - 36, `+${CONFIG.berryFood} Hunger  +${CONFIG.berryHeal} Health`, '#9fe08a');
    state.sound.eat();
  } else if (inv.meat > 0) {
    inv.meat -= 1;
    p.hunger = Math.min(CONFIG.maxHunger, p.hunger + CONFIG.meatFood);
    p.hp = Math.max(1, p.hp - CONFIG.meatHurt);
    addFloat(state, p.x, p.y - 36, `+${CONFIG.meatFood} Hunger  -${CONFIG.meatHurt} Health`, '#ffb3a0');
    pushMessage(state, 'Raw meat fills the belly but unsettles it. Cook would be better — there is no cook here.');
    state.sound.eat();
  } else {
    pushMessage(state, 'Nothing to eat — gather berries or hunt wolves.');
  }
}

function canAfford(state, kind) {
  const cost = CONFIG.costs[kind];
  for (const item of Object.keys(cost)) {
    if (state.inventory[item] < cost[item]) return false;
  }
  return true;
}

export function costText(kind) {
  return Object.entries(CONFIG.costs[kind])
    .map(([item, n]) => `${n} ${ITEM_LABELS[item]}`)
    .join('  ');
}

export function tryBuild(state, kind) {
  const p = state.player;
  if (!canAfford(state, kind)) {
    pushMessage(state, `Not enough for a ${BUILD_NAMES[kind]} — need ${costText(kind)}.`);
    return false;
  }
  const bx = p.x + Math.cos(p.facing) * 48;
  const by = p.y + Math.sin(p.facing) * 48;
  if (bx < 60 || bx > CONFIG.worldWidth - 60 || by < 60 || by > CONFIG.worldHeight - 60) {
    pushMessage(state, 'Too close to the edge of the vale to build.');
    return false;
  }
  const pond = state.pond;
  if (((bx - pond.x) / pond.rx) ** 2 + ((by - pond.y) / pond.ry) ** 2 < 1.1) {
    pushMessage(state, 'Too wet to build here — the pond swallows foundations.');
    return false;
  }
  for (const s of state.structures) {
    if (Math.hypot(s.x - bx, s.y - by) < 70) {
      pushMessage(state, 'Too close to another structure.');
      return false;
    }
  }
  const cost = CONFIG.costs[kind];
  for (const item of Object.keys(cost)) state.inventory[item] -= cost[item];
  state.structures.push({ type: kind, x: bx, y: by, phase: state.rng() * 6 });
  state.sound.build();
  addFloat(state, bx, by - 30, `${BUILD_NAMES[kind]} built!`, '#a8e6ff');
  if (kind === 'campfire') pushMessage(state, 'The campfire burns — wolves keep their distance, and its warmth mends you.');
  if (kind === 'shelter') pushMessage(state, 'A lean-to against the wind. Rest near it at night to recover.');
  if (kind === 'spike') pushMessage(state, 'Spike fence raised. Wolves that touch it will bleed.');
  return true;
}

// Standing near a campfire or lean-to slowly restores health.
export function structureEffects(state, dt, night) {
  const p = state.player;
  let heal = 0;
  for (const s of state.structures) {
    const d = Math.hypot(p.x - s.x, p.y - s.y);
    if (s.type === 'campfire' && d < CONFIG.campfireHealRange) heal += CONFIG.campfireHeal;
    if (s.type === 'shelter' && d < CONFIG.shelterHealRange) {
      heal += night ? CONFIG.shelterHealNight : CONFIG.shelterHealDay;
    }
  }
  if (heal > 0) p.hp = Math.min(CONFIG.maxHealth, p.hp + heal * dt);
}

export function updateFloats(state, dt) {
  for (const f of state.floats) {
    f.t += dt;
    f.y -= 22 * dt;
  }
  state.floats = state.floats.filter((f) => f.t < f.ttl);
}

export function updateMessages(state, dt) {
  for (const m of state.messages) m.t += dt;
  state.messages = state.messages.filter((m) => m.t < m.ttl);
}
