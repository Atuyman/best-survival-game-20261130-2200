// World generation: resource nodes, a pond, flowers and ground patches.
// All placement is seeded, so the same seed always builds the same vale.
import { CONFIG } from './config.js';
import { range, pick } from './random.js';

const FLOWER_COLORS = ['#e8e6f0', '#f2c94c', '#e87ea1', '#ffffff', '#c9a7eb'];

export function generateWorld(rng) {
  const nodes = [];
  const pond = { x: 1850, y: 420, rx: 230, ry: 150 };
  const spawn = { x: CONFIG.worldWidth / 2, y: CONFIG.worldHeight / 2 };

  function clearOfPondAndSpawn(x, y, spawnGap) {
    const inPond =
      ((x - pond.x) / (pond.rx + 40)) ** 2 + ((y - pond.y) / (pond.ry + 40)) ** 2 < 1;
    const nearSpawn = Math.hypot(x - spawn.x, y - spawn.y) < spawnGap;
    return !inPond && !nearSpawn;
  }

  function scatter(type, count, minGap) {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < count * 60) {
      tries += 1;
      const x = 80 + rng() * (CONFIG.worldWidth - 160);
      const y = 80 + rng() * (CONFIG.worldHeight - 160);
      if (!clearOfPondAndSpawn(x, y, 150)) continue;
      let ok = true;
      for (const n of nodes) {
        if (Math.hypot(n.x - x, n.y - y) < minGap) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      nodes.push({
        type,
        x,
        y,
        hp: CONFIG.nodes[type].hp,
        maxHp: CONFIG.nodes[type].hp,
        respawnT: 0,
        sway: rng() * Math.PI * 2,
        size: 0.85 + rng() * 0.3,
      });
      placed += 1;
    }
  }

  scatter('pine', 70, 62);
  scatter('rock', 34, 62);
  scatter('bush', 30, 58);
  scatter('grass', 60, 42);

  const flowers = [];
  for (let i = 0; i < 90; i += 1) {
    const x = 60 + rng() * (CONFIG.worldWidth - 120);
    const y = 60 + rng() * (CONFIG.worldHeight - 120);
    if (!clearOfPondAndSpawn(x, y, 0)) continue;
    flowers.push({ x, y, color: pick(rng, FLOWER_COLORS), r: 2.5 + rng() * 1.5 });
  }

  const patches = [];
  for (let i = 0; i < 70; i += 1) {
    patches.push({
      x: rng() * CONFIG.worldWidth,
      y: rng() * CONFIG.worldHeight,
      rx: 40 + rng() * 110,
      ry: 26 + rng() * 70,
      rot: rng() * Math.PI,
      shade: rng() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)',
    });
  }

  return { nodes, pond, flowers, patches, spawn };
}

// Depleted nodes grow back after CONFIG.nodeRespawn seconds.
export function updateNodes(nodes, dt) {
  for (const n of nodes) {
    if (n.hp <= 0) {
      n.respawnT -= dt;
      if (n.respawnT <= 0) {
        n.hp = n.maxHp;
        n.respawnT = 0;
      }
    }
  }
}
