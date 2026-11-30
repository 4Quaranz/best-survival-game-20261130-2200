// Emberwild — canvas rendering: the vale, its creatures, and day/night light.
// The HUD (bars, inventory, clock) lives in the DOM; this file draws the world.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, daylightOf, phaseOf, FIRE_SCARE_RADIUS } from './config.js';
import { clamp } from './random.js';

const TREE_GREENS = ['#2f6b33', '#357a38', '#2a5e2e'];
const TREE_TRUNK = '#6b4a2f';

export function drawWorld(ctx, state, now) {
  const cam = state.camera;
  const t = state.timeOfDay;
  const light = daylightOf(t);
  const phase = phaseOf(t);

  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));

  drawGround(ctx, state, now);
  drawPond(ctx, state);
  drawDecor(ctx, state);
  drawStumps(ctx, state);
  drawNodes(ctx, state, now);
  drawStructures(ctx, state, now);
  drawRabbits(ctx, state, now);
  drawWolves(ctx, state, now);
  drawPlayer(ctx, state, now);
  drawGatherRing(ctx, state);
  drawBuildGhost(ctx, state);

  ctx.restore();

  drawLighting(ctx, state, light, phase, now);
  drawVignette(ctx);
}

function drawGround(ctx, state, now) {
  // Meadow base with soft mottling; darker toward the map edge (wilds).
  const g = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  g.addColorStop(0, '#5d8a46');
  g.addColorStop(0.5, '#557f3f');
  g.addColorStop(1, '#4a7439');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Mottle patches (seeded positions, drawn from decor list's pebbles as well).
  ctx.save();
  ctx.globalAlpha = 0.10;
  for (let i = 0; i < state.world.decor.length; i++) {
    const d = state.world.decor[i];
    if (d.kind !== 'pebble') continue;
    ctx.fillStyle = i % 2 ? '#3f6b32' : '#6a9a4e';
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, 26 + (d.c * 30), 16 + (d.c * 18), d.c * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Map border: dark treeline ring so the edge reads as forest wall.
  ctx.strokeStyle = '#2c4a26';
  ctx.lineWidth = 46;
  ctx.strokeRect(0, 0, WORLD_W, WORLD_H);
  ctx.strokeStyle = '#243d1f';
  ctx.lineWidth = 10;
  ctx.strokeRect(23, 23, WORLD_W - 46, WORLD_H - 46);
}

function drawPond(ctx, state) {
  const p = state.world.pond;
  ctx.fillStyle = '#3f7d9e';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4d8fb0';
  ctx.beginPath(); ctx.ellipse(p.x - 14, p.y - 10, p.rx - 26, p.ry - 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c9b078';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx + 4, p.ry + 4, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(p.x - 30, p.y - 24, 70, 22, -0.3, 0, Math.PI * 2); ctx.stroke();
}

function drawDecor(ctx, state) {
  for (const d of state.world.decor) {
    if (d.kind === 'flower') {
      ctx.fillStyle = d.c < 0.33 ? '#e8e36a' : d.c < 0.66 ? '#e87a9a' : '#f2f2f2';
      ctx.beginPath(); ctx.arc(d.x, d.y, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2f6b33';
      ctx.fillRect(d.x - 1, d.y + 3, 2, 5);
    } else {
      ctx.fillStyle = '#7d8a7a';
      ctx.beginPath(); ctx.arc(d.x, d.y, 3 + d.c * 3, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawStumps(ctx, state) {
  for (const s of state.world.stumps) {
    ctx.fillStyle = '#8a6b45';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawNodes(ctx, state, now) {
  for (const n of state.world.nodes) {
    if (n.gone) continue;
    const sh = n.shake > 0 ? Math.sin(now * 40) * n.shake * 3 : 0;
    ctx.save();
    ctx.translate(n.x + sh, n.y);
    if (n.kind === 'tree') {
      ctx.fillStyle = TREE_TRUNK;
      ctx.fillRect(-5, -6, 10, 22);
      ctx.fillStyle = TREE_GREENS[n.hue];
      ctx.beginPath(); ctx.arc(0, -26, n.size, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = TREE_GREENS[(n.hue + 1) % 3];
      ctx.beginPath(); ctx.arc(-n.size * 0.45, -12, n.size * 0.62, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(n.size * 0.45, -12, n.size * 0.62, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.beginPath(); ctx.arc(-n.size * 0.3, -n.size * 0.9, n.size * 0.4, 0, Math.PI * 2); ctx.fill();
    } else if (n.kind === 'rock') {
      ctx.fillStyle = '#8d8d94';
      ctx.beginPath();
      ctx.moveTo(-n.size, 8); ctx.lineTo(-n.size * 0.6, -n.size * 0.7);
      ctx.lineTo(n.size * 0.4, -n.size); ctx.lineTo(n.size, -4); ctx.lineTo(n.size * 0.7, 10);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a9a9b0';
      ctx.beginPath();
      ctx.moveTo(-n.size * 0.6, -n.size * 0.7); ctx.lineTo(n.size * 0.4, -n.size); ctx.lineTo(0, -n.size * 0.2);
      ctx.closePath(); ctx.fill();
    } else if (n.kind === 'bush') {
      ctx.fillStyle = '#2f6b33';
      ctx.beginPath(); ctx.arc(0, -8, n.size, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#357a38';
      ctx.beginPath(); ctx.arc(-n.size * 0.4, -14, n.size * 0.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(n.size * 0.4, -14, n.size * 0.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d23c3c';
      for (let i = 0; i < n.berries; i++) {
        const a = -0.6 + i * 0.55;
        ctx.beginPath(); ctx.arc(Math.cos(a) * n.size * 0.55, -12 + Math.sin(a) * n.size * 0.4, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (n.kind === 'tuft') {
      ctx.strokeStyle = '#c9b458';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = -2; i <= 2; i++) {
        ctx.moveTo(i * 6, 6);
        ctx.quadraticCurveTo(i * 8, -8, i * 10, -16 - Math.abs(i) * -2);
      }
      ctx.stroke();
    }
    // Remaining-hp pips for the node being gathered.
    if (state.gather && state.gather.node === n && n.hp < n.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(-18, -n.size - 22, 36, 6);
      ctx.fillStyle = '#ffd34d';
      ctx.fillRect(-18, -n.size - 22, 36 * (n.hp / n.maxHp), 6);
    }
    ctx.restore();
  }
}

function drawStructures(ctx, state, now) {
  for (const s of state.structures) {
    ctx.save();
    ctx.translate(s.x, s.y);
    if (s.kind === 'campfire') {
      ctx.fillStyle = '#7d7d84';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(Math.cos(a) * 18, Math.sin(a) * 12, 6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#5b3a22';
      ctx.fillRect(-14, 2, 28, 5);
      ctx.fillRect(-12, -2, 24, 5);
      const fl = 1 + Math.sin(now * 9 + s.x) * 0.15;
      ctx.fillStyle = '#e8862e';
      ctx.beginPath(); ctx.moveTo(0, -30 * fl); ctx.quadraticCurveTo(12, -8, 0, 2); ctx.quadraticCurveTo(-12, -8, 0, -30 * fl); ctx.fill();
      ctx.fillStyle = '#f7c948';
      ctx.beginPath(); ctx.moveTo(0, -20 * fl); ctx.quadraticCurveTo(7, -4, 0, 2); ctx.quadraticCurveTo(-7, -4, 0, -20 * fl); ctx.fill();
    } else if (s.kind === 'wall') {
      ctx.fillStyle = '#8a6b45';
      ctx.fillRect(-26, -26, 52, 30);
      ctx.strokeStyle = '#6b4a2f';
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(-26, -26 + (i + 2) * 10); ctx.lineTo(26, -26 + (i + 2) * 10); ctx.stroke();
      }
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(-28, -28, 6, 34);
      ctx.fillRect(22, -28, 6, 34);
    } else if (s.kind === 'tent') {
      ctx.fillStyle = '#b08954';
      ctx.beginPath(); ctx.moveTo(-34, 8); ctx.lineTo(0, -30); ctx.lineTo(34, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8a6b45';
      ctx.beginPath(); ctx.moveTo(-12, 8); ctx.lineTo(0, -14); ctx.lineTo(12, 8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#6b4a2f';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-34, 8); ctx.lineTo(0, -30); ctx.lineTo(34, 8); ctx.stroke();
    } else if (s.kind === 'torch') {
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(-3, -18, 6, 26);
      const fl = 1 + Math.sin(now * 11 + s.y) * 0.2;
      ctx.fillStyle = '#e8862e';
      ctx.beginPath(); ctx.moveTo(0, -34 * fl); ctx.quadraticCurveTo(8, -20, 0, -14); ctx.quadraticCurveTo(-8, -20, 0, -34 * fl); ctx.fill();
      ctx.fillStyle = '#f7c948';
      ctx.beginPath(); ctx.arc(0, -20, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

function drawRabbits(ctx, state, now) {
  for (const r of state.rabbits) {
    const hop = Math.abs(Math.sin(r.hop * 10)) * 3;
    ctx.save();
    ctx.translate(r.x, r.y - hop);
    ctx.fillStyle = '#d8cfc0';
    ctx.beginPath(); ctx.ellipse(0, 0, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(9, -4, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9bba6';
    ctx.beginPath(); ctx.ellipse(6, -13, 2.5, 7, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(11, -13, 2.5, 7, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(11, -5, 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawWolves(ctx, state, now) {
  for (const w of state.wolves) {
    const run = Math.sin(now * 12 + w.x) * 2;
    ctx.save();
    ctx.translate(w.x, w.y);
    const facing = state.player.x >= w.x ? 1 : -1;
    ctx.scale(facing, 1);
    ctx.fillStyle = w.hitFlash > 0 ? '#c9c9c9' : '#6d6d78';
    ctx.beginPath(); ctx.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(15, -6, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(10, -13); ctx.lineTo(13, -21); ctx.lineTo(17, -13); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(17, -13); ctx.lineTo(21, -21); ctx.lineTo(23, -12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a5a64';
    ctx.beginPath(); ctx.moveTo(-16, -2); ctx.lineTo(-26, -8 + run); ctx.lineTo(-24, 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5a5a64';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-8, 8); ctx.lineTo(-8, 15 + run); ctx.moveTo(8, 8); ctx.lineTo(8, 15 - run); ctx.stroke();
    ctx.fillStyle = w.state === 'chase' ? '#ff4d4d' : '#ffd34d';
    ctx.beginPath(); ctx.arc(18, -8, 2, 0, Math.PI * 2); ctx.fill();
    if (w.state === 'chase') {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(23, -2); ctx.lineTo(27, 0); ctx.lineTo(23, 3); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    if (w.hp < w.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(w.x - 16, w.y - 32, 32, 5);
      ctx.fillStyle = '#ff5a5a';
      ctx.fillRect(w.x - 16, w.y - 32, 32 * (w.hp / w.maxHp), 5);
    }
  }
}

function drawPlayer(ctx, state, now) {
  const p = state.player;
  const bob = Math.abs(Math.sin(now * 8)) * (p.moving ? 2 : 0);
  ctx.save();
  ctx.translate(p.x, p.y - bob);
  if (p.invuln > 0 && Math.floor(now * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(0, 14, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak body
  ctx.fillStyle = '#3d6b8e';
  ctx.beginPath(); ctx.moveTo(-13, 12); ctx.quadraticCurveTo(-15, -8, 0, -12); ctx.quadraticCurveTo(15, -8, 13, 12); ctx.closePath(); ctx.fill();
  // Hood
  ctx.fillStyle = '#2f5672';
  ctx.beginPath(); ctx.arc(0, -14, 10, 0, Math.PI * 2); ctx.fill();
  // Face
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(p.faceX * 3, -13, 6.5, 0, Math.PI * 2); ctx.fill();
  // Eyes
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(p.faceX * 3 - 2.4, -14, 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(p.faceX * 3 + 2.4, -14, 1.2, 0, Math.PI * 2); ctx.fill();
  // Walking stick / hatchet in hand, raised while gathering or swinging.
  const swing = p.swingT > 0 ? Math.sin((1 - p.swingT / 0.35) * Math.PI) * -0.9 : 0;
  ctx.save();
  ctx.translate(12, 2);
  ctx.rotate(0.5 + swing);
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -24); ctx.stroke();
  ctx.fillStyle = '#9aa0a8';
  ctx.fillRect(-4, -30, 8, 7);
  ctx.restore();
  ctx.restore();
}

function drawGatherRing(ctx, state) {
  if (!state.gather) return;
  const n = state.gather.node;
  ctx.save();
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(n.x, n.y - 10, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.gather.progress);
  ctx.stroke();
  ctx.restore();
}

function drawBuildGhost(ctx, state) {
  if (!state.buildMode) return;
  const g = state.ghost;
  if (!g || !g.valid) return;
  ctx.save();
  ctx.globalAlpha = g.affordable ? 0.65 : 0.35;
  ctx.translate(g.x, g.y);
  if (g.kind === 'campfire') {
    ctx.fillStyle = '#7d7d84';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 18, Math.sin(a) * 12, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#e8862e';
    ctx.beginPath(); ctx.moveTo(0, -28); ctx.quadraticCurveTo(11, -8, 0, 2); ctx.quadraticCurveTo(-11, -8, 0, -28); ctx.fill();
  } else if (g.kind === 'wall') {
    ctx.fillStyle = '#8a6b45';
    ctx.fillRect(-26, -26, 52, 30);
  } else if (g.kind === 'tent') {
    ctx.fillStyle = '#b08954';
    ctx.beginPath(); ctx.moveTo(-34, 8); ctx.lineTo(0, -30); ctx.lineTo(34, 8); ctx.closePath(); ctx.fill();
  } else if (g.kind === 'torch') {
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(-3, -18, 6, 26);
    ctx.fillStyle = '#e8862e';
    ctx.beginPath(); ctx.arc(0, -22, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = g.affordable ? '#7CFC9A' : '#ff5a5a';
  ctx.lineWidth = 2;
  ctx.strokeRect(-30, -34, 60, 46);
  ctx.restore();
}

function drawLighting(ctx, state, light, phase, now) {
  // Warm dusk tint, then night darkness punched through by firelight.
  if (phase === 'dusk') {
    ctx.fillStyle = 'rgba(232, 120, 40, 0.10)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (light >= 0.99) return;
  const darkness = 1 - light;
  const overlay = document.createElement('canvas');
  overlay.width = VIEW_W; overlay.height = VIEW_H;
  const octx = overlay.getContext('2d');
  octx.fillStyle = `rgba(8, 10, 34, ${0.82 * darkness})`;
  octx.fillRect(0, 0, VIEW_W, VIEW_H);
  octx.globalCompositeOperation = 'destination-out';
  const cam = state.camera;
  function hole(wx, wy, r) {
    const sx = wx - cam.x, sy = wy - cam.y;
    const g = octx.createRadialGradient(sx, sy, 10, sx, sy, r);
    g.addColorStop(0, 'rgba(0,0,0,0.96)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.75)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = g;
    octx.beginPath(); octx.arc(sx, sy, r, 0, Math.PI * 2); octx.fill();
  }
  const flicker = 1 + Math.sin(now * 7) * 0.04;
  hole(state.player.x, state.player.y, 150 * flicker);
  for (const s of state.structures) {
    if (s.kind === 'campfire') hole(s.x, s.y, 250 * flicker);
    if (s.kind === 'torch') hole(s.x, s.y, 130 * flicker);
  }
  ctx.drawImage(overlay, 0, 0);
  // Moon glow at night.
  if (phase === 'night') {
    ctx.fillStyle = 'rgba(220, 228, 255, 0.06)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawVignette(ctx) {
  const g = ctx.createRadialGradient(
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.45,
    VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85,
  );
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function clampCamera(state) {
  const p = state.player;
  state.camera.x = clamp(p.x - VIEW_W / 2, 0, Math.max(0, WORLD_W - VIEW_W));
  state.camera.y = clamp(p.y - VIEW_H / 2, 0, Math.max(0, WORLD_H - VIEW_H));
}
