// Player and wolf logic: movement, knockback, chasing, biting,
// campfire repulsion and spike damage.
import { CONFIG } from './config.js';
import { clamp } from './random.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    kx: 0, // knockback impulse
    ky: 0,
    hp: CONFIG.maxHealth,
    hunger: CONFIG.maxHunger,
    facing: -Math.PI / 2,
    swingT: 0,
    hurtT: 0,
    moving: false,
  };
}

export function updatePlayer(state, dt, input) {
  const p = state.player;
  const ax = input.axis();
  const moving = ax.x !== 0 || ax.y !== 0;
  p.moving = moving;
  if (moving) {
    const len = Math.hypot(ax.x, ax.y) || 1;
    p.facing = Math.atan2(ax.y, ax.x);
    p.x += (ax.x / len) * CONFIG.playerSpeed * dt;
    p.y += (ax.y / len) * CONFIG.playerSpeed * dt;
  }
  // Knockback impulse decays quickly.
  p.x += p.kx * dt;
  p.y += p.ky * dt;
  const decay = Math.max(0, 1 - dt * 6);
  p.kx *= decay;
  p.ky *= decay;
  p.x = clamp(p.x, 30, CONFIG.worldWidth - 30);
  p.y = clamp(p.y, 30, CONFIG.worldHeight - 30);
  p.swingT = Math.max(0, p.swingT - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);
}

export function createWolf(x, y, rng) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    hp: CONFIG.wolf.hp,
    angle: 0,
    biteCd: 0,
    spikeCd: 0,
    growled: false,
    phase: (rng ? rng() : 0) * Math.PI * 2,
  };
}

export function damagePlayer(state, amount, kx, ky) {
  const p = state.player;
  p.hp -= amount;
  p.hurtT = 0.5;
  const len = Math.hypot(kx, ky) || 1;
  p.kx = (kx / len) * 320;
  p.ky = (ky / len) * 320;
  state.shake = 10;
  state.sound.hurt();
  state.floats.push({ x: p.x, y: p.y - 34, text: `-${amount}`, color: '#ff6b6b', t: 0, ttl: 1.0 });
}

export function damageWolf(state, wolf, amount, kx, ky) {
  wolf.hp -= amount;
  const len = Math.hypot(kx, ky) || 1;
  wolf.vx += (kx / len) * CONFIG.wolf.knockback;
  wolf.vy += (ky / len) * CONFIG.wolf.knockback;
  state.floats.push({ x: wolf.x, y: wolf.y - 26, text: `-${amount}`, color: '#ffd94a', t: 0, ttl: 0.9 });
  if (wolf.hp <= 0) {
    state.score.wolves += 1;
    state.inventory.meat += 1;
    state.sound.wolfDie();
    state.floats.push({ x: wolf.x, y: wolf.y - 44, text: '+1 Raw Meat', color: '#ffb3a0', t: 0, ttl: 1.4 });
    const i = state.wolves.indexOf(wolf);
    if (i >= 0) state.wolves.splice(i, 1);
  }
}

// Spawn one wolf at a random world edge, at least 420px from the player.
export function spawnWolf(state) {
  const p = state.player;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const side = Math.floor(state.rng() * 4);
    let x;
    let y;
    if (side === 0) { x = 60 + state.rng() * (CONFIG.worldWidth - 120); y = 60; }
    else if (side === 1) { x = 60 + state.rng() * (CONFIG.worldWidth - 120); y = CONFIG.worldHeight - 60; }
    else if (side === 2) { x = 60; y = 60 + state.rng() * (CONFIG.worldHeight - 120); }
    else { x = CONFIG.worldWidth - 60; y = 60 + state.rng() * (CONFIG.worldHeight - 120); }
    if (Math.hypot(x - p.x, y - p.y) < 420) continue;
    state.wolves.push(createWolf(x, y, state.rng));
    state.sound.growl();
    return;
  }
}

export function updateWolves(state, dt) {
  const p = state.player;
  for (const w of [...state.wolves]) {
    w.biteCd -= dt;
    w.spikeCd -= dt;
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const d = Math.hypot(dx, dy) || 1;

    if (!w.growled && d < 320) {
      w.growled = true;
      state.sound.growl();
    }

    // Wolves keep their distance from campfires.
    let fx = 0;
    let fy = 0;
    for (const s of state.structures) {
      if (s.type !== 'campfire') continue;
      const sdx = w.x - s.x;
      const sdy = w.y - s.y;
      const sd = Math.hypot(sdx, sdy) || 1;
      if (sd < CONFIG.campfireRepel) {
        fx += sdx / sd;
        fy += sdy / sd;
      }
    }

    let mx = 0;
    let my = 0;
    if (fx !== 0 || fy !== 0) {
      const fl = Math.hypot(fx, fy) || 1;
      mx = fx / fl;
      my = fy / fl;
    } else if (d < CONFIG.wolf.aggroRange) {
      mx = dx / d;
      my = dy / d;
    } else {
      // Idle wandering when the player is far away.
      w.phase += dt * 0.5;
      mx = Math.cos(w.phase) * 0.3;
      my = Math.sin(w.phase) * 0.3;
    }

    const speed = CONFIG.wolf.speed * (d < 200 ? 1.08 : 1);
    w.x += (mx * speed + w.vx) * dt;
    w.y += (my * speed + w.vy) * dt;
    const decay = Math.max(0, 1 - dt * 6);
    w.vx *= decay;
    w.vy *= decay;
    w.x = clamp(w.x, 30, CONFIG.worldWidth - 30);
    w.y = clamp(w.y, 30, CONFIG.worldHeight - 30);
    if (mx !== 0 || my !== 0) w.angle = Math.atan2(my, mx);

    // Spike fences wound wolves that blunder into them.
    if (w.spikeCd <= 0) {
      for (const s of state.structures) {
        if (s.type !== 'spike') continue;
        const sd = Math.hypot(w.x - s.x, w.y - s.y);
        if (sd < CONFIG.spikeRange) {
          w.spikeCd = 1.0;
          damageWolf(state, w, CONFIG.spikeDamage, w.x - s.x, w.y - s.y);
          break;
        }
      }
    }

    // Bite when close enough.
    if (d < CONFIG.wolf.biteRange && w.biteCd <= 0) {
      w.biteCd = CONFIG.wolf.biteCooldown;
      damagePlayer(state, CONFIG.wolf.damage, dx, dy);
    }
  }
  // Separation so wolves do not stack on one point.
  for (let i = 0; i < state.wolves.length; i += 1) {
    for (let j = i + 1; j < state.wolves.length; j += 1) {
      const a = state.wolves[i];
      const b = state.wolves[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < 36) {
        const push = (36 - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
  state.wolves = state.wolves.filter((w) => w.hp > 0);
}
