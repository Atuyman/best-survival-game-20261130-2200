// All drawing: terrain, entities, day/night lighting, weather, HUD and
// the title / pause / game-over screens. Canvas primitives only.
import { CONFIG, ITEM_LABELS, ITEM_COLORS, BUILD_NAMES } from './config.js';
import { costText } from './crafting.js';

const W = CONFIG.canvasWidth;
const H = CONFIG.canvasHeight;

const lightCanvas = document.createElement('canvas');
lightCanvas.width = W;
lightCanvas.height = H;
const lctx = lightCanvas.getContext('2d');

export function dayFrac(state) {
  return (state.elapsed % CONFIG.dayLength) / CONFIG.dayLength;
}

export function isNight(frac) {
  return frac >= 0.6 && frac < 0.95;
}

export function phaseName(frac) {
  if (frac < 0.05) return 'Dawn';
  if (frac < 0.5) return 'Day';
  if (frac < 0.6) return 'Dusk';
  if (frac < 0.95) return 'Night';
  return 'Dawn';
}

// 0 in full daylight, 0.8 at the darkest point of the night.
export function darknessAt(frac) {
  if (frac < 0.05) return 0.8 * (1 - frac / 0.05);
  if (frac < 0.5) return 0;
  if (frac < 0.6) return 0.8 * ((frac - 0.5) / 0.1);
  if (frac < 0.95) return 0.8;
  return 0.8 * ((1 - frac) / 0.05);
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function tri(ctx, cx, topY, halfW, baseY) {
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx - halfW, baseY);
  ctx.lineTo(cx + halfW, baseY);
  ctx.closePath();
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function onScreen(x, y, camX, camY, margin) {
  return x > camX - margin && x < camX + W + margin && y > camY - margin && y < camY + H + margin;
}

export function draw(ctx, state) {
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  const camX = state.camera.x + shakeX;
  const camY = state.camera.y + shakeY;

  ctx.fillStyle = '#3d5a33';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(-camX, -camY);
  drawTerrain(ctx, state);
  drawNodes(ctx, state, camX, camY);
  drawStructures(ctx, state, camX, camY);
  drawWolves(ctx, state, camX, camY);
  drawPlayer(ctx, state);
  drawFloats(ctx, state);
  // World border.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, CONFIG.worldWidth - 6, CONFIG.worldHeight - 6);
  ctx.restore();

  drawLighting(ctx, state, camX, camY);
  drawFireflies(ctx, state, camX, camY);
  drawRain(ctx, state);
  drawHUD(ctx, state);

  if (state.mode === 'title') drawTitle(ctx, state);
  else if (state.mode === 'paused') drawPaused(ctx);
  else if (state.mode === 'over') drawGameOver(ctx, state);
}

function drawTerrain(ctx, state) {
  ctx.fillStyle = '#5f8148';
  ctx.fillRect(0, 0, CONFIG.worldWidth, CONFIG.worldHeight);
  for (const pt of state.patches) {
    ctx.fillStyle = pt.shade;
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, pt.rx, pt.ry, pt.rot, 0, Math.PI * 2);
    ctx.fill();
  }
  const pond = state.pond;
  ctx.fillStyle = '#c9b078';
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx + 14, pond.ry + 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a7fa5';
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d93b8';
  ctx.beginPath();
  ctx.ellipse(pond.x - 30, pond.y - 18, pond.rx * 0.62, pond.ry * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const f of state.flowers) {
    ctx.fillStyle = '#3f6b2f';
    ctx.fillRect(f.x - 1, f.y + 2, 2, 5);
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNodes(ctx, state, camX, camY) {
  const t = state.visualTime;
  for (const n of state.nodes) {
    if (!onScreen(n.x, n.y, camX, camY, 90)) continue;
    ctx.save();
    ctx.translate(n.x, n.y);
    ctx.scale(n.size, n.size);
    if (n.type === 'pine') {
      const sway = Math.sin(t * 0.9 + n.sway) * 0.02;
      ctx.rotate(sway);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ellipse(ctx, 0, 8, 20, 7);
      if (n.hp <= 0) {
        ctx.fillStyle = '#8a6a44';
        ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c9a06a';
        ctx.beginPath(); ctx.arc(0, -1, 6, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#6e4a2a';
        ctx.fillRect(-4, -6, 8, 14);
        ctx.fillStyle = '#2f6b34';
        tri(ctx, 0, -58, 24, -16);
        ctx.fillStyle = '#357a3a';
        tri(ctx, 0, -44, 30, -2);
        ctx.fillStyle = '#2f6b34';
        tri(ctx, 0, -28, 36, 12);
      }
    } else if (n.type === 'rock') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ellipse(ctx, 0, 8, 20, 7);
      if (n.hp <= 0) {
        ctx.fillStyle = '#8d9299';
        ellipse(ctx, -6, 2, 8, 5);
        ellipse(ctx, 7, 3, 6, 4);
      } else {
        ctx.fillStyle = '#7d838c';
        ctx.beginPath(); ctx.arc(0, -2, 17, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9aa0a8';
        ctx.beginPath(); ctx.arc(-5, -7, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#6a6f76';
        ctx.beginPath(); ctx.arc(7, 2, 7, 0, Math.PI * 2); ctx.fill();
      }
    } else if (n.type === 'bush') {
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ellipse(ctx, 0, 8, 20, 6);
      if (n.hp <= 0) {
        ctx.strokeStyle = '#6e4a2a';
        ctx.lineWidth = 2;
        for (let i = -2; i <= 2; i += 1) {
          ctx.beginPath();
          ctx.moveTo(i * 5, 4);
          ctx.lineTo(i * 7, -10 - Math.abs(i) * 2);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = '#3d7a37';
        ctx.beginPath(); ctx.arc(-10, 0, 11, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(10, 0, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4a8c42';
        ctx.beginPath(); ctx.arc(0, -6, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d84a6b';
        ctx.beginPath(); ctx.arc(-8, -8, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(6, -12, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(11, -2, 3, 0, Math.PI * 2); ctx.fill();
      }
    } else if (n.type === 'grass') {
      ctx.strokeStyle = n.hp <= 0 ? '#8a8a4a' : '#c9b458';
      ctx.lineWidth = 2;
      const h = n.hp <= 0 ? 6 : 14;
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 4, 4);
        ctx.lineTo(i * 6, 4 - h - Math.abs(i));
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function drawStructures(ctx, state, camX, camY) {
  const t = state.visualTime;
  for (const s of state.structures) {
    if (!onScreen(s.x, s.y, camX, camY, 140)) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ellipse(ctx, 0, 10, 26, 8);
    if (s.type === 'campfire') {
      // Stone ring.
      ctx.fillStyle = '#8d9299';
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 18, Math.sin(a) * 12, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Logs.
      ctx.strokeStyle = '#6e4a2a';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-10, 4); ctx.lineTo(10, -4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(10, 4); ctx.stroke();
      // Flame, flickering.
      const flick = 1 + Math.sin(t * 9 + s.phase) * 0.15 + Math.sin(t * 23 + s.phase * 2) * 0.08;
      ctx.fillStyle = '#e8641f';
      tri(ctx, 0, -34 * flick, 11 * flick, 2);
      ctx.fillStyle = '#f2a541';
      tri(ctx, 0, -26 * flick, 8 * flick, 2);
      ctx.fillStyle = '#ffe9a8';
      tri(ctx, 0, -16 * flick, 4.5 * flick, 2);
    } else if (s.type === 'shelter') {
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(-22, -18, 5, 30);
      ctx.fillRect(17, -18, 5, 30);
      // Slanted plank roof.
      ctx.fillStyle = '#8a6a44';
      ctx.beginPath();
      ctx.moveTo(-28, -16);
      ctx.lineTo(28, -30);
      ctx.lineTo(28, -18);
      ctx.lineTo(-28, -4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#6e4a2a';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-14, -19); ctx.lineTo(-14, -9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2, -23); ctx.lineTo(2, -13); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(16, -27); ctx.lineTo(16, -17); ctx.stroke();
      // Bedroll.
      ctx.fillStyle = '#4a6b8a';
      rr(ctx, -14, 2, 26, 8, 4);
      ctx.fill();
    } else if (s.type === 'spike') {
      ctx.fillStyle = '#8a6a44';
      ctx.fillRect(-26, 6, 52, 5);
      ctx.fillStyle = '#a87c4e';
      for (let i = -2; i <= 2; i += 1) {
        tri(ctx, i * 11, -26, 5, 8);
      }
    }
    ctx.restore();
  }
}

function drawWolves(ctx, state, camX, camY) {
  const night = isNight(dayFrac(state));
  for (const w of state.wolves) {
    if (!onScreen(w.x, w.y, camX, camY, 80)) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ellipse(ctx, w.x, w.y + 10, 20, 7);
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(w.angle || 0);
    ctx.fillStyle = '#5b5f64';
    ctx.beginPath();
    ctx.moveTo(-22, -2);
    ctx.lineTo(-37, -9);
    ctx.lineTo(-35, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6f7378';
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7d8186';
    ctx.beginPath();
    ctx.arc(20, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5b5f64';
    tri(ctx, 15, -14, 4, -6);
    tri(ctx, 24, -14, 4, -6);
    ctx.fillStyle = '#8a8e93';
    ctx.beginPath();
    ctx.ellipse(29, 1, 6, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Eyes (glow at night).
    const ex = w.x + Math.cos(w.angle || 0) * 24;
    const ey = w.y + Math.sin(w.angle || 0) * 24;
    const perp = (w.angle || 0) + Math.PI / 2;
    for (const s of [-1, 1]) {
      ctx.fillStyle = night ? '#ffd94a' : '#232323';
      ctx.beginPath();
      ctx.arc(ex + Math.cos(perp) * s * 4, ey + Math.sin(perp) * s * 4 - 2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Health bar when wounded.
    if (w.hp < CONFIG.wolf.hp) {
      const frac = clamp(w.hp / CONFIG.wolf.hp, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(w.x - 18, w.y - 28, 36, 5);
      ctx.fillStyle = '#e05252';
      ctx.fillRect(w.x - 17, w.y - 27, 34 * frac, 3);
    }
  }
}

function drawPlayer(ctx, state) {
  const p = state.player;
  const t = state.visualTime;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, p.x, p.y + 14, 16, 6);
  const bob = p.moving ? Math.sin(t * 10) * 2 : 0;
  // Cloak body.
  ctx.fillStyle = '#c96a2e';
  ctx.beginPath();
  ctx.arc(p.x, p.y + 4 + bob, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a85424';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 10 + bob, 12, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Hood and shadowed face, turned toward facing.
  ctx.fillStyle = '#e8a34c';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 14 + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1d12';
  ctx.beginPath();
  ctx.arc(
    p.x + Math.cos(p.facing) * 3,
    p.y - 14 + bob + Math.sin(p.facing) * 3,
    6.5,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  // Axe while swinging.
  if (p.swingT > 0) {
    const prog = 1 - p.swingT / CONFIG.swingTime;
    const ang = p.facing - 1.1 + prog * 2.2;
    const ax = p.x + Math.cos(ang) * 28;
    const ay = p.y + Math.sin(ang) * 28;
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.fillStyle = '#b9c0c8';
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillRect(-2, -8, 12, 7);
    ctx.restore();
  }
  if (p.hurtT > 0) {
    ctx.fillStyle = `rgba(255,40,40,${(p.hurtT * 0.35).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 4, 24, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFloats(ctx, state) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  for (const f of state.floats) {
    const alpha = clamp(1 - f.t / f.ttl, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#000000';
    ctx.fillText(f.text, f.x + 1, f.y + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function cutLight(x, y, r) {
  const g = lctx.createRadialGradient(x, y, r * 0.12, x, y, r);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  lctx.fillStyle = g;
  lctx.beginPath();
  lctx.arc(x, y, r, 0, Math.PI * 2);
  lctx.fill();
}

function drawLighting(ctx, state, camX, camY) {
  const frac = dayFrac(state);
  const dark = darknessAt(frac);
  if (dark <= 0.01) return;
  lctx.clearRect(0, 0, W, H);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(6, 8, 30, ${dark.toFixed(3)})`;
  lctx.fillRect(0, 0, W, H);
  lctx.globalCompositeOperation = 'destination-out';
  const p = state.player;
  cutLight(p.x - camX, p.y - camY, 230);
  for (const s of state.structures) {
    if (s.type !== 'campfire') continue;
    const flick = 1 + Math.sin(state.visualTime * 9 + s.phase) * 0.06;
    cutLight(s.x - camX, s.y - camY, CONFIG.campfireLight * flick);
  }
  ctx.drawImage(lightCanvas, 0, 0);
  // Warm glow around campfires after dark.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of state.structures) {
    if (s.type !== 'campfire') continue;
    const g = ctx.createRadialGradient(s.x - camX, s.y - camY, 4, s.x - camX, s.y - camY, 130);
    g.addColorStop(0, 'rgba(255,160,60,0.14)');
    g.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s.x - camX, s.y - camY, 130, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFireflies(ctx, state, camX, camY) {
  const frac = dayFrac(state);
  if (!isNight(frac)) return;
  for (const f of state.fireflies) {
    if (!onScreen(f.x, f.y, camX, camY, 20)) continue;
    const a = 0.25 + 0.65 * Math.abs(Math.sin(state.visualTime * 2 + f.phase));
    ctx.fillStyle = `rgba(190,255,120,${(a * 0.25).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(f.x - camX, f.y - camY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(220,255,140,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(f.x - camX, f.y - camY, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRain(ctx, state) {
  if (!state.rain.active) return;
  ctx.fillStyle = 'rgba(120,140,180,0.06)';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(180,200,230,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const d of state.rain.drops) {
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - 6, d.y + d.len);
  }
  ctx.stroke();
}

function drawBar(ctx, x, y, w, h, frac, color, label, valueText) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = color;
  rr(ctx, x + 2, y + 2, Math.max(0, (w - 4) * clamp(frac, 0, 1)), h - 4, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + h / 2 + 4);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w - 8, y + h / 2 + 4);
}

function drawItemIcon(ctx, kind, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'wood') {
    ctx.fillStyle = '#8a5a2e';
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a5a2e';
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.stroke();
  } else if (kind === 'stone') {
    ctx.fillStyle = '#7d838c';
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath(); ctx.arc(-3, -3, 5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'berries') {
    ctx.fillStyle = '#d84a6b';
    ctx.beginPath(); ctx.arc(-4, 2, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4, 2, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -5, 4.5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'fiber') {
    ctx.strokeStyle = '#c9b458';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 5, 7);
      ctx.lineTo(i * 7, -7);
      ctx.stroke();
    }
  } else if (kind === 'meat') {
    ctx.fillStyle = '#c96a5e';
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 6, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8b0a6';
    ctx.beginPath(); ctx.ellipse(2, -1, 5, 3, -0.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawHUD(ctx, state) {
  const p = state.player;
  const frac = dayFrac(state);

  // Health + hunger, top-left.
  drawBar(ctx, 16, 16, 250, 20, p.hp / CONFIG.maxHealth, '#c94a4a', 'HEALTH', `${Math.ceil(p.hp)}`);
  drawBar(ctx, 16, 42, 250, 20, p.hunger / CONFIG.maxHunger, '#d8a03c', 'HUNGER', `${Math.ceil(p.hunger)}`);

  // Day dial, top-center.
  const cx = W / 2;
  const cy = 34;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.arc(cx, cy, 27, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 27, 0, Math.PI * 2); ctx.stroke();
  const ang = frac * Math.PI * 2 - Math.PI / 2;
  const night = isNight(frac);
  const orbX = cx + Math.cos(ang) * 18;
  const orbY = cy + Math.sin(ang) * 18;
  ctx.fillStyle = night ? '#e8e6f0' : '#ffd94a';
  ctx.beginPath(); ctx.arc(orbX, orbY, 7, 0, Math.PI * 2); ctx.fill();
  if (night) {
    ctx.fillStyle = 'rgba(6,8,30,0.55)';
    ctx.beginPath(); ctx.arc(orbX + 3, orbY - 2, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${state.day} — ${phaseName(frac)}`, cx, 76);

  // Score, top-right.
  ctx.textAlign = 'right';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, W - 216, 14, 200, 48, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`Wolves driven off: ${state.score.wolves}`, W - 28, 34);
  ctx.fillText(`Days survived: ${state.day}`, W - 28, 54);

  // Message line above the inventory.
  const msg = state.messages[state.messages.length - 1];
  if (msg) {
    ctx.font = '15px system-ui, sans-serif';
    const tw = ctx.measureText(msg.text).width;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, W / 2 - tw / 2 - 12, H - 128, tw + 24, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(msg.text, W / 2, H - 110);
  }

  // Build hints.
  const hints = [
    { key: '[1]', kind: 'campfire' },
    { key: '[2]', kind: 'shelter' },
    { key: '[3]', kind: 'spike' },
  ];
  ctx.font = '13px system-ui, sans-serif';
  let hintX = W / 2;
  let totalHintW = 0;
  const hintParts = hints.map((h) => {
    const text = `${h.key} ${BUILD_NAMES[h.kind]} ${costText(h.kind)}`;
    const w = ctx.measureText(text).width;
    totalHintW += w;
    return { ...h, text, w };
  });
  totalHintW += (hints.length - 1) * 28;
  hintX -= totalHintW / 2;
  ctx.textAlign = 'left';
  for (const part of hintParts) {
    const affordable = Object.entries(CONFIG.costs[part.kind]).every(
      ([item, n]) => state.inventory[item] >= n,
    );
    ctx.fillStyle = affordable ? '#9fe08a' : '#ffb0a0';
    ctx.fillText(part.text, hintX, H - 76);
    hintX += part.w + 28;
  }

  // Inventory bar, bottom-center.
  const kinds = ['wood', 'stone', 'berries', 'fiber', 'meat'];
  const slotW = 96;
  const slotH = 52;
  const barW = kinds.length * slotW + (kinds.length - 1) * 6;
  const barX = W / 2 - barW / 2;
  const barY = H - 64;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, barX - 8, barY - 6, barW + 16, slotH + 12, 10);
  ctx.fill();
  kinds.forEach((kind, i) => {
    const sx = barX + i * (slotW + 6);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    rr(ctx, sx, barY, slotW, slotH, 8);
    ctx.fill();
    ctx.fillStyle = ITEM_COLORS[kind];
    rr(ctx, sx, barY, slotW, 4, 2);
    ctx.fill();
    drawItemIcon(ctx, kind, sx + 16, barY + 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${state.inventory[kind]}`, sx + 30, barY + 27);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#d8d8d8';
    ctx.fillText(ITEM_LABELS[kind], sx + 8, barY + 44);
  });

  // Controls hint, bottom-right (kept clear of the centered inventory bar).
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · E gather / attack · Q eat · 1/2/3 build · P pause · M sound', W - 16, H - 14);
}

function overlay(ctx, alpha) {
  ctx.fillStyle = `rgba(8, 12, 28, ${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

function drawTitle(ctx, state) {
  overlay(ctx, 0.82);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('EMBERVALE', W / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText('Survive the Long Night', W / 2, 232);
  ctx.fillStyle = '#d8d8d8';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Wren, keeper of Embervale, must gather, build and endure until dawn —', W / 2, 300);
  ctx.fillText('for the wolves hunt after dark, and hunger never sleeps.', W / 2, 326);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('WASD / arrows — move      E or click — chop, mine, pick, fight', W / 2, 400);
  ctx.fillText('Q — eat      1 Campfire · 2 Lean-to · 3 Spike fence      P — pause      M — sound', W / 2, 428);
  ctx.fillText('Gather wood, stone, berries and fiber by day. Build before dark.', W / 2, 456);
  const blink = 0.55 + 0.45 * Math.sin(state.visualTime * 3);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER to begin', W / 2, 540);
  ctx.globalAlpha = 1;
}

function drawPaused(ctx) {
  overlay(ctx, 0.6);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('Paused', W / 2, 360);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#d8d8d8';
  ctx.fillText('Press P to resume', W / 2, 404);
}

function drawGameOver(ctx, state) {
  overlay(ctx, 0.8);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6b6b';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('The Long Night Claims You', W / 2, 320);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`You survived ${state.day} day${state.day === 1 ? '' : 's'} in Embervale.`, W / 2, 380);
  ctx.fillText(`Wolves driven off: ${state.score.wolves}`, W / 2, 412);
  const blink = 0.55 + 0.45 * Math.sin(state.visualTime * 3);
  ctx.globalAlpha = blink;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press R to try again', W / 2, 480);
  ctx.globalAlpha = 1;
}
