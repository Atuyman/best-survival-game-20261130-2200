// Embervale — game loop, state machine and wiring.
// Title -> playing -> paused / game over. With ?shot=<name>&seed=<n>
// in the URL the game instead renders one frozen, staged scene.
import { CONFIG } from './config.js';
import { mulberry32, clamp } from './random.js';
import { Input } from './input.js';
import { generateWorld, updateNodes } from './world.js';
import { createPlayer, updatePlayer, updateWolves, spawnWolf } from './entities.js';
import {
  swingAction,
  eatFood,
  tryBuild,
  structureEffects,
  updateFloats,
  updateMessages,
  pushMessage,
} from './crafting.js';
import { Sound } from './audio.js';
import { draw, dayFrac, isNight } from './render.js';
import { buildShotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;

function makeFireflies(rng) {
  const list = [];
  for (let i = 0; i < 46; i += 1) {
    list.push({
      x: rng() * CONFIG.worldWidth,
      y: rng() * CONFIG.worldHeight,
      phase: rng() * Math.PI * 2,
      speed: 0.4 + rng() * 0.8,
    });
  }
  return list;
}

function createState(seedValue) {
  const rng = mulberry32(seedValue);
  const world = generateWorld(rng);
  const state = {
    seed: seedValue,
    rng,
    mode: 'title',
    shotMode: false,
    elapsed: 0,
    day: 1,
    player: createPlayer(world.spawn.x, world.spawn.y),
    inventory: { wood: 0, stone: 0, berries: 2, fiber: 0, meat: 0 },
    nodes: world.nodes,
    pond: world.pond,
    flowers: world.flowers,
    patches: world.patches,
    structures: [],
    wolves: [],
    floats: [],
    messages: [],
    score: { wolves: 0 },
    camera: { x: 0, y: 0 },
    rain: { active: false, t: 0, next: 25 + rng() * 25, drops: [] },
    fireflies: makeFireflies(rng),
    spawnTimer: 4,
    shake: 0,
    visualTime: 0,
    sound: new Sound(),
    input: null,
  };
  for (let i = 0; i < 90; i += 1) {
    state.rain.drops.push({
      x: rng() * CONFIG.canvasWidth,
      y: rng() * CONFIG.canvasHeight,
      len: 10 + rng() * 14,
      speed: 420 + rng() * 260,
    });
  }
  pushMessage(state, 'Gather wood and stone — night is coming.');
  updateCamera(state, true);
  return state;
}

function updateCamera(state, snap) {
  const p = state.player;
  const tx = clamp(p.x - CONFIG.canvasWidth / 2, 0, CONFIG.worldWidth - CONFIG.canvasWidth);
  const ty = clamp(p.y - CONFIG.canvasHeight / 2, 0, CONFIG.worldHeight - CONFIG.canvasHeight);
  if (snap) {
    state.camera.x = tx;
    state.camera.y = ty;
    return;
  }
  state.camera.x += (tx - state.camera.x) * 0.12;
  state.camera.y += (ty - state.camera.y) * 0.12;
}

function updateRain(state, dt, night) {
  const rain = state.rain;
  if (!rain.active && !night && state.elapsed > rain.next) {
    rain.active = true;
    rain.t = 8 + state.rng() * 8;
    rain.next = state.elapsed + 35 + state.rng() * 40;
  }
  if (rain.active) {
    rain.t -= dt;
    for (const d of rain.drops) {
      d.y += d.speed * dt;
      d.x += d.speed * 0.22 * dt;
      if (d.y > CONFIG.canvasHeight + 20) {
        d.y = -20;
        d.x = state.rng() * CONFIG.canvasWidth;
      }
      if (d.x > CONFIG.canvasWidth + 20) d.x = -20;
    }
    if (rain.t <= 0) rain.active = false;
  }
}

function updateFireflies(state, dt) {
  for (const f of state.fireflies) {
    f.x += Math.sin(state.visualTime * f.speed + f.phase) * 8 * dt;
    f.y += Math.cos(state.visualTime * f.speed * 0.8 + f.phase) * 8 * dt;
  }
}

function update(state, dt) {
  state.elapsed += dt;
  state.visualTime += dt;
  state.day = Math.floor(state.elapsed / CONFIG.dayLength) + 1;
  const frac = dayFrac(state);
  const night = isNight(frac);
  const p = state.player;
  const input = state.input;

  // Hunger drains constantly, faster at night; starvation drains health.
  const drain = night ? CONFIG.hungerDrainNight : CONFIG.hungerDrainDay;
  p.hunger = Math.max(0, p.hunger - drain * dt);
  if (p.hunger <= 0) p.hp -= CONFIG.starveDrain * dt;

  // First gesture unlocks audio.
  if (input.pressed.size > 0 || input.mouse.clicked) state.sound.ensure();

  updatePlayer(state, dt, input);
  if (input.wasPressed('KeyE') || input.mouse.clicked) swingAction(state);
  if (input.wasPressed('KeyQ')) eatFood(state);
  if (input.wasPressed('Digit1')) tryBuild(state, 'campfire');
  if (input.wasPressed('Digit2')) tryBuild(state, 'shelter');
  if (input.wasPressed('Digit3')) tryBuild(state, 'spike');
  if (input.wasPressed('KeyP')) state.mode = 'paused';
  if (input.wasPressed('KeyM')) {
    state.sound.muted = !state.sound.muted;
    pushMessage(state, state.sound.muted ? 'Sound off.' : 'Sound on.');
  }

  structureEffects(state, dt, night);
  updateWolves(state, dt);

  if (night) {
    state.spawnTimer -= dt;
    const cap = Math.min(1 + state.day, CONFIG.wolf.maxAlive);
    if (state.spawnTimer <= 0 && state.wolves.length < cap) {
      spawnWolf(state);
      state.spawnTimer = CONFIG.wolf.spawnInterval;
    }
  }

  updateNodes(state.nodes, dt);
  updateFloats(state, dt);
  updateMessages(state, dt);
  updateRain(state, dt, night);
  updateFireflies(state, dt);
  updateCamera(state);
  state.shake = Math.max(0, state.shake - dt * 26);

  if (p.hp <= 0) {
    p.hp = 0;
    state.mode = 'over';
    state.sound.growl();
  }
}

const input = new Input(canvas);
let state = createState(seed);
state.input = input;
if (shotName) {
  state = buildShotScene(shotName, seed, state);
  state.input = input;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;

  if (state.shotMode) {
    // Staged scene: only ambient motion (flame flicker, fireflies).
    state.visualTime += dt;
    updateFireflies(state, dt);
  } else if (state.mode === 'playing') {
    update(state, dt);
  } else if (state.mode === 'title') {
    state.visualTime += dt;
    if (input.wasPressed('Enter')) {
      state.mode = 'playing';
      state.sound.ensure();
      state.sound.click();
      pushMessage(state, 'Survive the night. Gather, build, endure.');
    }
  } else if (state.mode === 'paused') {
    if (input.wasPressed('KeyP') || input.wasPressed('Enter')) state.mode = 'playing';
  } else if (state.mode === 'over') {
    state.visualTime += dt;
    if (input.wasPressed('KeyR')) {
      const fresh = createState((Math.random() * 1e9) | 0);
      fresh.input = input;
      state = fresh;
    }
  }

  draw(ctx, state);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
