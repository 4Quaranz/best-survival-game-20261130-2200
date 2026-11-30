// Emberwild — world generation: one island vale, seeded and deterministic.
// Nodes are gatherable: trees (wood), rocks (stone), berry bushes (berries),
// grass tufts (fiber). The pond is scenery and a landmark, not a node.
import { mulberry32, range, clamp } from './random.js';
import { WORLD_W, WORLD_H } from './config.js';

export function generateWorld(seed) {
  const rng = mulberry32(seed);
  const nodes = [];
  const pond = { x: WORLD_W * 0.78, y: WORLD_H * 0.72, rx: 220, ry: 150 };
  const clearing = { x: WORLD_W * 0.5, y: WORLD_H * 0.5, r: 190 }; // spawn clearing

  function farFromPondAndClearing(x, y, pad) {
    const inPond = ((x - pond.x) / (pond.rx + pad)) ** 2 + ((y - pond.y) / (pond.ry + pad)) ** 2 < 1;
    const dx = x - clearing.x, dy = y - clearing.y;
    const inClearing = dx * dx + dy * dy < (clearing.r + pad) * (clearing.r + pad);
    return !inPond && !inClearing;
  }

  function scatter(kind, count, minGap) {
    let placed = 0, tries = 0;
    while (placed < count && tries < count * 40) {
      tries++;
      const x = range(rng, 90, WORLD_W - 90);
      const y = range(rng, 90, WORLD_H - 90);
      if (!farFromPondAndClearing(x, y, 46)) continue;
      let ok = true;
      for (const n of nodes) {
        const dx = n.x - x, dy = n.y - y;
        if (dx * dx + dy * dy < minGap * minGap) { ok = false; break; }
      }
      if (!ok) continue;
      const base = { id: nodes.length, kind, x, y, hp: 3, maxHp: 3, shake: 0, gone: false };
      if (kind === 'tree') { base.hp = 4; base.maxHp = 4; base.size = range(rng, 26, 38); base.hue = Math.floor(range(rng, 0, 3)); }
      if (kind === 'rock') { base.hp = 4; base.maxHp = 4; base.size = range(rng, 20, 30); }
      if (kind === 'bush') { base.hp = 2; base.maxHp = 2; base.size = range(rng, 20, 26); base.berries = 3; }
      if (kind === 'tuft') { base.hp = 1; base.maxHp = 1; base.size = range(rng, 14, 20); }
      nodes.push(base);
      placed++;
    }
    return placed;
  }

  // Forest clusters read as woods on the map; loners fill the gaps.
  const counts = {
    tree: scatter('tree', 64, 78),
    rock: scatter('rock', 26, 90),
    bush: scatter('bush', 22, 110),
    tuft: scatter('tuft', 30, 70),
  };

  // A few stumps near the clearing: evidence of earlier gathering.
  const stumps = [];
  for (let i = 0; i < 4; i++) {
    const a = rng() * Math.PI * 2;
    stumps.push({
      x: clearing.x + Math.cos(a) * range(rng, 120, 210),
      y: clearing.y + Math.sin(a) * range(rng, 120, 190),
      r: range(rng, 10, 14),
    });
  }

  // Decorative flowers and pebbles (no gameplay, cheap to draw).
  const decor = [];
  for (let i = 0; i < 90; i++) {
    const x = range(rng, 40, WORLD_W - 40);
    const y = range(rng, 40, WORLD_H - 40);
    if (!farFromPondAndClearing(x, y, 20)) continue;
    decor.push({ x, y, kind: rng() < 0.5 ? 'flower' : 'pebble', c: rng() });
  }

  return {
    seed,
    nodes,
    counts,
    pond,
    clearing,
    stumps,
    decor,
    spawn: { x: clearing.x, y: clearing.y },
  };
}

// Nodes left standing, for HUD / win text.
export function nodesLeft(world) {
  let n = 0;
  for (const node of world.nodes) if (!node.gone) n++;
  return n;
}

export function clampToWorld(x, y, margin) {
  return {
    x: clamp(x, margin, WORLD_W - margin),
    y: clamp(y, margin, WORLD_H - margin),
  };
}
