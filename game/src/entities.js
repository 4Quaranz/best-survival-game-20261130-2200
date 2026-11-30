// Emberwild — creature AI: grey wolves (the night threat) and shy rabbits.
// Wolves spawn at dusk/night from the map edge, stalk the player, and break off
// when a campfire's light is close. Rabbits flee, and drop raw meat when caught.
import { mulberry32, range, clamp, dist, angleTo } from './random.js';
import { WORLD_W, WORLD_H, WOLF_SPEED, WOLF_DAMAGE, WOLF_MAX_HP, RABBIT_SPEED, FIRE_SCARE_RADIUS } from './config.js';

export function makeWolf(x, y) {
  return {
    kind: 'wolf', x, y, hp: WOLF_MAX_HP, maxHp: WOLF_MAX_HP,
    speed: WOLF_SPEED, radius: 15, attackCd: 0, hitFlash: 0,
    state: 'stalk', wanderA: 0, wanderT: 0, howled: false,
  };
}

export function makeRabbit(x, y) {
  return {
    kind: 'rabbit', x, y, hp: 1, maxHp: 1,
    speed: RABBIT_SPEED, radius: 9, fleeA: 0, fleeT: 0, hop: 0,
  };
}

export function spawnWolves(state, count, rng) {
  for (let i = 0; i < count; i++) {
    const edge = Math.floor(rng() * 4);
    let x, y;
    if (edge === 0) { x = range(rng, 100, WORLD_W - 100); y = 70; }
    else if (edge === 1) { x = range(rng, 100, WORLD_W - 100); y = WORLD_H - 70; }
    else if (edge === 2) { x = 70; y = range(rng, 100, WORLD_H - 100); }
    else { x = WORLD_W - 70; y = range(rng, 100, WORLD_H - 100); }
    state.wolves.push(makeWolf(x, y));
  }
}

function nearestFire(state, x, y) {
  let best = Infinity;
  for (const s of state.structures) {
    if (s.kind !== 'campfire' && s.kind !== 'torch') continue;
    const d = dist(x, y, s.x, s.y);
    if (d < best) best = d;
  }
  return best;
}

export function updateWolves(state, dt, rng) {
  const p = state.player;
  for (const w of state.wolves) {
    w.attackCd = Math.max(0, w.attackCd - dt);
    w.hitFlash = Math.max(0, w.hitFlash - dt);
    const dPlayer = dist(w.x, w.y, p.x, p.y);
    const dFire = nearestFire(state, w.x, w.y);
    const scared = dFire < FIRE_SCARE_RADIUS && dPlayer > 130;

    if (scared) {
      // Circle the firelight at a wary distance, never closing in.
      w.state = 'wary';
      const a = angleTo(p.x, p.y, w.x, w.y);
      const tx = p.x + Math.cos(a) * (FIRE_SCARE_RADIUS + 30);
      const ty = p.y + Math.sin(a) * (FIRE_SCARE_RADIUS + 30);
      const m = angleTo(w.x, w.y, tx, ty);
      w.x += Math.cos(m) * w.speed * 0.55 * dt;
      w.y += Math.sin(m) * w.speed * 0.55 * dt;
      continue;
    }

    if (dPlayer > 420) {
      w.state = 'stalk';
      w.wanderT -= dt;
      if (w.wanderT <= 0) { w.wanderA = angleTo(w.x, w.y, p.x, p.y) + range(rng, -0.5, 0.5); w.wanderT = range(rng, 0.8, 1.6); }
      w.x += Math.cos(w.wanderA) * w.speed * 0.7 * dt;
      w.y += Math.sin(w.wanderA) * w.speed * 0.7 * dt;
    } else {
      w.state = 'chase';
      const a = angleTo(w.x, w.y, p.x, p.y);
      w.x += Math.cos(a) * w.speed * dt;
      w.y += Math.sin(a) * w.speed * dt;
      if (dPlayer < w.radius + 18 && w.attackCd <= 0) {
        w.attackCd = 1.1;
        state.damagePlayer(WOLF_DAMAGE, 'wolf');
      }
    }
    w.x = clamp(w.x, 30, WORLD_W - 30);
    w.y = clamp(w.y, 30, WORLD_H - 30);
  }
}

export function updateRabbits(state, dt, rng) {
  const p = state.player;
  for (const r of state.rabbits) {
    r.hop += dt;
    const d = dist(r.x, r.y, p.x, p.y);
    if (d < 150) {
      r.fleeT = 0.7;
      r.fleeA = angleTo(p.x, p.y, r.x, r.y) + range(rng, -0.4, 0.4);
    }
    if (r.fleeT > 0) {
      r.fleeT -= dt;
      const hop = 0.6 + 0.4 * Math.sin(r.hop * 14);
      r.x += Math.cos(r.fleeA) * r.speed * hop * dt;
      r.y += Math.sin(r.fleeA) * r.speed * hop * dt;
    } else {
      r.wanderT = (r.wanderT ?? 0) - dt;
      if (r.wanderT <= 0) { r.wanderA = rng() * Math.PI * 2; r.wanderT = range(rng, 1.5, 4); }
      r.x += Math.cos(r.wanderA) * r.speed * 0.25 * dt;
      r.y += Math.sin(r.wanderA) * r.speed * 0.25 * dt;
    }
    r.x = clamp(r.x, 30, WORLD_W - 30);
    r.y = clamp(r.y, 30, WORLD_H - 30);
  }
}

// Deterministic spawn helper for staged screenshots and tests.
export function spawnRabbitsNear(state, cx, cy, count, seed) {
  const rng = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    state.rabbits.push(makeRabbit(
      clamp(cx + range(rng, -220, 220), 60, WORLD_W - 60),
      clamp(cy + range(rng, -160, 160), 60, WORLD_H - 60),
    ));
  }
}
