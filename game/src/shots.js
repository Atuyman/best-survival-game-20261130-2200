// Staged screenshot scenes, driven by ?shot=<name>&seed=<n>.
// Each scene sets a fixed, deterministic game state so the screenshots
// are reproducible: fixed time of day, inventory, structures and wolves.
import { CONFIG } from './config.js';
import { mulberry32 } from './random.js';
import { createWolf } from './entities.js';

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function snapCamera(state) {
  const p = state.player;
  state.camera.x = clamp(p.x - CONFIG.canvasWidth / 2, 0, CONFIG.worldWidth - CONFIG.canvasWidth);
  state.camera.y = clamp(p.y - CONFIG.canvasHeight / 2, 0, CONFIG.worldHeight - CONFIG.canvasHeight);
}

function nearestNodeOf(state, type) {
  let best = null;
  let bd = 1e9;
  for (const n of state.nodes) {
    if (n.type !== type || n.hp <= 0) continue;
    const d = Math.hypot(n.x - state.player.x, n.y - state.player.y);
    if (d < bd) {
      bd = d;
      best = n;
    }
  }
  return best;
}

export function buildShotScene(name, seed, state) {
  state.shotMode = true;
  state.mode = 'playing';
  state.messages = [];
  state.floats = [];
  state.wolves = [];
  state.structures = [];
  const rng = mulberry32(seed * 7919 + name.length * 131);
  const p = state.player;

  // Fireflies clustered around the player for the night scenes.
  state.fireflies = [];
  for (let i = 0; i < 40; i += 1) {
    state.fireflies.push({
      x: p.x + (rng() - 0.5) * 900,
      y: p.y + (rng() - 0.5) * 700,
      phase: rng() * Math.PI * 2,
      speed: 0.4 + rng() * 0.8,
    });
  }

  if (name === 'day') {
    // Midday. Wren chops a pine, pack already partly filled.
    state.elapsed = CONFIG.dayLength * 0.25;
    const pine = nearestNodeOf(state, 'pine');
    if (pine) {
      p.x = pine.x + 64;
      p.y = pine.y + 14;
      p.facing = Math.atan2(pine.y - p.y, pine.x - p.x);
    }
    p.swingT = 0.19;
    state.inventory = { wood: 6, stone: 4, berries: 5, fiber: 3, meat: 0 };
    state.floats = [{ x: p.x - 30, y: p.y - 46, text: '+1 Wood', color: '#ffe9a8', t: 0.25, ttl: 1.2 }];
    state.messages = [{ text: 'Chop pines for wood before dark.', t: 0, ttl: 60 }];
  } else if (name === 'night') {
    // Night. A lit campfire beside Wren, two wolves at the edge of the firelight.
    state.elapsed = CONFIG.dayLength * 0.75;
    state.structures = [{ type: 'campfire', x: p.x + 95, y: p.y + 55, phase: rng() * 6 }];
    state.wolves = [
      createWolf(p.x + Math.cos(-0.5) * 215, p.y + Math.sin(-0.5) * 215, rng),
      createWolf(p.x + Math.cos(2.7) * 225, p.y + Math.sin(2.7) * 225, rng),
    ];
    state.wolves[0].angle = Math.atan2(p.y - state.wolves[0].y, p.x - state.wolves[0].x);
    state.wolves[1].angle = Math.atan2(p.y - state.wolves[1].y, p.x - state.wolves[1].x);
    state.inventory = { wood: 12, stone: 6, berries: 4, fiber: 5, meat: 1 };
    state.messages = [{ text: 'Night falls — stay near the fire.', t: 0, ttl: 60 }];
  } else if (name === 'build') {
    // Dusk. Campfire, lean-to and spike fence all raised beside Wren.
    state.elapsed = CONFIG.dayLength * 0.55;
    state.structures = [
      { type: 'campfire', x: p.x + 85, y: p.y + 55, phase: rng() * 6 },
      { type: 'shelter', x: p.x - 120, y: p.y + 45, phase: 0 },
      { type: 'spike', x: p.x + 30, y: p.y - 115, phase: 0 },
    ];
    state.inventory = { wood: 10, stone: 8, berries: 6, fiber: 6, meat: 2 };
    state.messages = [{ text: 'Shelter raised before dark.', t: 0, ttl: 60 }];
  } else if (name === 'threat') {
    // Night. Three wolves close in, Wren mid-swing, health and hunger low.
    state.elapsed = CONFIG.dayLength * 0.8;
    p.hp = 35;
    p.hunger = 25;
    p.swingT = 0.2;
    const angles = [-0.4, 0.9, 2.4];
    state.wolves = angles.map((a, i) =>
      createWolf(p.x + Math.cos(a) * (95 + i * 18), p.y + Math.sin(a) * (95 + i * 18), rng),
    );
    for (const w of state.wolves) {
      w.angle = Math.atan2(p.y - w.y, p.x - w.x);
    }
    p.facing = Math.atan2(state.wolves[0].y - p.y, state.wolves[0].x - p.x);
    state.inventory = { wood: 9, stone: 5, berries: 2, fiber: 4, meat: 1 };
    state.messages = [{ text: 'Wolves! Drive them off!', t: 0, ttl: 60 }];
  } else {
    // Unknown shot name: fall back to a plain midday scene.
    state.elapsed = CONFIG.dayLength * 0.25;
    state.messages = [{ text: 'Embervale — survive the long night.', t: 0, ttl: 60 }];
  }

  state.day = Math.floor(state.elapsed / CONFIG.dayLength) + 1;
  snapCamera(state);
  return state;
}
