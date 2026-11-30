// Emberwild — game state, loop, and rules: gather, build, cook, fight, survive.
// Survive 5 nights in the Hollow Vale. Days are 240 s; nights bring wolves.
import {
  VIEW_W, VIEW_H, DAY_LENGTH, WIN_DAY, PLAYER_SPEED, PLAYER_SPRINT, PLAYER_RADIUS,
  GATHER_RANGE, ATTACK_RANGE, HUNGER_DRAIN_PER_S, STARVE_DPS, STAMINA_DRAIN_PER_S,
  STAMINA_REGEN_PER_S, BUILD_RECIPES, EAT_BERRY_HUNGER, EAT_ROAST_HUNGER,
  EAT_ROAST_HEALTH, FIRE_HEAL_PER_S, TENT_HEAL_PER_S, FIRE_SCARE_RADIUS,
  phaseOf, clockLabel,
} from './config.js';
import { mulberry32, clamp, dist, angleTo } from './random.js';
import { generateWorld, clampToWorld } from './world.js';
import { createInput } from './input.js';
import { sfx } from './audio.js';
import { updateWolves, updateRabbits, spawnWolves, makeWolf } from './entities.js';
import { drawWorld, clampCamera } from './render.js';
import { buildShot } from './shots.js';

const $ = (id) => document.getElementById(id);

export function createState(seed) {
  const world = generateWorld(seed);
  const state = {
    seed,
    rng: mulberry32(seed * 7919 + 13),
    world,
    player: {
      x: world.spawn.x, y: world.spawn.y, hp: 100, hunger: 100, stamina: 100,
      faceX: 1, moving: false, swingT: 0, swingCd: 0, invuln: 0,
      inv: { wood: 0, stone: 0, fiber: 0, berry: 0, meat: 0, roast: 0 },
    },
    structures: [],
    wolves: [],
    rabbits: [],
    day: 1,
    timeOfDay: 0.22, // morning
    elapsed: 0,
    camera: { x: 0, y: 0 },
    gather: null, // { node, progress }
    buildMode: false,
    buildSel: 'campfire',
    ghost: null,
    messages: [],
    started: false,
    over: false,
    won: false,
    spawnedTonight: false,
    nightWolvesLeft: 0,
    kills: 0,
    gathered: 0,
    built: 0,
    damagePlayer(amount, source) {
      const p = state.player;
      if (state.over || p.invuln > 0) return;
      p.hp = Math.max(0, p.hp - amount);
      p.invuln = 0.8;
      sfx.hurt();
      state.message(source === 'wolf' ? 'A wolf bit you! (-' + amount + ' HP)' : 'You are hurt! (-' + amount + ' HP)', 'bad');
      if (p.hp <= 0) state.endGame(false);
    },
    message(text, kind) {
      state.messages.push({ text, kind: kind || 'info', t: 0 });
      if (state.messages.length > 3) state.messages.shift();
      const toast = $('toast');
      if (toast) {
        toast.textContent = text;
        toast.className = 'toast show ' + (kind || 'info');
        clearTimeout(state._toastTimer);
        state._toastTimer = setTimeout(() => { toast.className = 'toast'; }, 3200);
      }
    },
    endGame(won) {
      if (state.over) return;
      state.over = true;
      state.won = won;
      const end = $('end-overlay');
      const title = $('end-title');
      const body = $('end-body');
      if (end && title && body) {
        title.textContent = won ? 'You survived the Hollow Vale!' : 'The Vale claims another…';
        body.textContent = won
          ? `Five nights behind the firelight — ${state.day - 1} days, ${state.kills} wolves driven off, ${state.gathered} resources gathered, ${state.built} things built.`
          : `You fell on day ${state.day}, ${phaseOf(state.timeOfDay)}. ${state.kills} wolves driven off, ${state.gathered} resources gathered. Press R to try again.`;
        end.classList.remove('hidden');
      }
      if (won) sfx.win(); else sfx.lose();
    },
  };
  // A few rabbits graze near the clearing from the start.
  for (let i = 0; i < 3; i++) {
    state.rabbits.push({
      kind: 'rabbit', x: world.spawn.x + (state.rng() - 0.5) * 500, y: world.spawn.y + (state.rng() - 0.5) * 360,
      hp: 1, maxHp: 1, speed: 95, radius: 9, fleeA: 0, fleeT: 0, hop: state.rng() * 6, wanderA: 0, wanderT: 0,
    });
  }
  return state;
}

function nearestNode(state, x, y, range) {
  let best = null, bd = range;
  for (const n of state.world.nodes) {
    if (n.gone) continue;
    const d = dist(x, y, n.x, n.y);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

function nearestStructure(state, kind, x, y, range) {
  let best = null, bd = range;
  for (const s of state.structures) {
    if (kind && s.kind !== kind) continue;
    const d = dist(x, y, s.x, s.y);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

function canAfford(inv, recipe) {
  // Only the numeric entries are costs (label/key are strings, not costs).
  return Object.entries(recipe).every(([k, v]) => typeof v !== 'number' || (inv[k] ?? 0) >= v);
}

function payFor(inv, recipe) {
  for (const [k, v] of Object.entries(recipe)) if (typeof v === 'number') inv[k] -= v;
}

function tryPlaceStructure(state, kind, x, y) {
  const recipe = BUILD_RECIPES[kind];
  const inv = state.player.inv;
  if (!recipe || !canAfford(inv, recipe)) { sfx.denied(); state.message('Not enough resources for ' + (recipe ? recipe.label : kind) + '.', 'bad'); return false; }
  for (const s of state.structures) {
    if (dist(x, y, s.x, s.y) < 52) { sfx.denied(); state.message('Too close to another structure.', 'bad'); return false; }
  }
  const pond = state.world.pond;
  if (((x - pond.x) / pond.rx) ** 2 + ((y - pond.y) / pond.ry) ** 2 < 1) {
    sfx.denied(); state.message('Cannot build in the pond.', 'bad'); return false;
  }
  const p = clampToWorld(x, y, 60);
  payFor(inv, recipe);
  state.structures.push({ kind, x: p.x, y: p.y });
  state.built++;
  sfx.build();
  state.message(recipe.label + ' built! (' + state.built + ' total)', 'good');
  return true;
}

function tryEat(state) {
  const p = state.player;
  if (p.inv.berry > 0 && p.hunger < 100) {
    p.inv.berry--;
    p.hunger = Math.min(100, p.hunger + EAT_BERRY_HUNGER);
    sfx.eat();
    state.message('Ate berries. Hunger +' + EAT_BERRY_HUNGER + '.', 'good');
    return true;
  }
  if (p.inv.roast > 0 && (p.hunger < 100 || p.hp < 100)) {
    p.inv.roast--;
    p.hunger = Math.min(100, p.hunger + EAT_ROAST_HUNGER);
    p.hp = Math.min(100, p.hp + EAT_ROAST_HEALTH);
    sfx.eat();
    state.message('Ate roast. Hunger +' + EAT_ROAST_HUNGER + ', HP +' + EAT_ROAST_HEALTH + '.', 'good');
    return true;
  }
  sfx.denied();
  state.message('Nothing to eat — gather berries or cook meat at a fire.', 'bad');
  return false;
}

function tryInteract(state) {
  const p = state.player;
  const fire = nearestStructure(state, 'campfire', p.x, p.y, 120);
  if (fire && p.inv.meat > 0) {
    p.inv.meat--;
    p.inv.roast++;
    sfx.cook();
    state.message('Cooked a roast on the campfire. (+' + EAT_ROAST_HUNGER + ' hunger when eaten)', 'good');
    return true;
  }
  const tent = nearestStructure(state, 'tent', p.x, p.y, 110);
  const phase = phaseOf(state.timeOfDay);
  if (tent && (phase === 'night' || phase === 'dusk')) {
    // Sleep through the night: dawn of the next day.
    state.timeOfDay = 0.0;
    state.day++;
    state.wolves = [];
    p.hp = Math.min(100, p.hp + 30);
    p.hunger = Math.max(0, p.hunger - 25);
    sfx.win();
    state.message('You slept in the tent until dawn. HP +30, hunger -25.', 'good');
    if (state.day >= WIN_DAY) state.endGame(true);
    return true;
  }
  if (fire) { state.message('The fire crackles. Bring raw meat (E) to cook it.', 'info'); return false; }
  if (tent) { state.message('The tent is for sleeping — come back at dusk.', 'info'); return false; }
  state.message('Nothing to use here. (E: cook at a fire, sleep in a tent at night)', 'info');
  return false;
}

function swing(state) {
  const p = state.player;
  if (p.swingCd > 0 || state.over) return;
  p.swingCd = 0.38;
  p.swingT = 0.35;
  const wx = p.x + p.faceX * 40, wy = p.y;
  let hit = false;
  for (const w of [...state.wolves]) {
    if (dist(wx, wy, w.x, w.y) < ATTACK_RANGE) {
      w.hp--;
      w.hitFlash = 0.25;
      const a = angleTo(p.x, p.y, w.x, w.y);
      w.x += Math.cos(a) * 46; w.y += Math.sin(a) * 46;
      hit = true;
      if (w.hp <= 0) {
        state.wolves.splice(state.wolves.indexOf(w), 1);
        state.kills++;
        sfx.wolfDie();
        state.message('Wolf driven off! (' + state.kills + ' total)', 'good');
      } else sfx.wolfHit();
    }
  }
  for (const r of [...state.rabbits]) {
    if (dist(wx, wy, r.x, r.y) < ATTACK_RANGE) {
      state.rabbits.splice(state.rabbits.indexOf(r), 1);
      p.inv.meat++;
      sfx.pickup();
      state.message('Caught a rabbit! +1 raw meat — cook it at a campfire.', 'good');
      hit = true;
    }
  }
  if (!hit) {
    // Whiff: a soft whoosh so the swing still reads.
    sfx.chop();
  }
}

function updateGather(state, dt, input) {
  const p = state.player;
  const m = input.mouse;
  const worldMouse = { x: m.x + state.camera.x, y: m.y + state.camera.y };
  if (!m.down) { state.gather = null; return; }
  const node = nearestNode(state, worldMouse.x, worldMouse.y, GATHER_RANGE + 30);
  if (!node || dist(p.x, p.y, node.x, node.y) > GATHER_RANGE + 46) { state.gather = null; return; }
  if (!state.gather || state.gather.node !== node) state.gather = { node, progress: 0 };
  state.gather.progress += dt / 0.9;
  node.shake = 0.8;
  if (state.gather.progress >= 1) {
    state.gather.progress = 0;
    node.hp--;
    node.shake = 1;
    sfx.chop();
    const yieldMap = { tree: 'wood', rock: 'stone', bush: 'berry', tuft: 'fiber' };
    const res = yieldMap[node.kind];
    p.inv[res]++;
    state.gathered++;
    if (node.kind === 'bush' && node.berries > 0) node.berries--;
    if (node.hp <= 0) {
      node.gone = true;
      state.gather = null;
      state.message(node.kind === 'tree' ? 'Tree felled! +1 wood (and a stump to remember it by).' : 'Gathered the last of it.', 'good');
    }
  }
}

function updateBuildGhost(state, input) {
  if (!state.buildMode) { state.ghost = null; return; }
  const m = input.mouse;
  let wx = m.x + state.camera.x;
  let wy = m.y + state.camera.y;
  if (state.buildSel === 'wall') { wx = Math.round(wx / 52) * 52; wy = Math.round(wy / 52) * 52; }
  const p = clampToWorld(wx, wy, 60);
  const recipe = BUILD_RECIPES[state.buildSel];
  const pond = state.world.pond;
  const inPond = ((p.x - pond.x) / pond.rx) ** 2 + ((p.y - pond.y) / pond.ry) ** 2 < 1;
  const blocked = state.structures.some((s) => dist(p.x, p.y, s.x, s.y) < 52);
  state.ghost = {
    kind: state.buildSel, x: p.x, y: p.y,
    valid: !inPond && !blocked,
    affordable: canAfford(state.player.inv, recipe),
  };
}

function update(state, dt, input) {
  if (state.over) return;
  const p = state.player;
  state.elapsed += dt;

  // --- clock ---
  const prevPhase = phaseOf(state.timeOfDay);
  state.timeOfDay += dt / DAY_LENGTH;
  if (state.timeOfDay >= 1) {
    state.timeOfDay -= 1;
    state.day++;
    state.spawnedTonight = false;
    if (state.day >= WIN_DAY) { state.endGame(true); return; }
    state.message('Dawn of day ' + state.day + '. ' + (WIN_DAY - state.day) + ' more night(s) to survive.', 'good');
  }
  const phase = phaseOf(state.timeOfDay);

  // --- night spawns ---
  if (phase === 'night' && !state.spawnedTonight) {
    state.spawnedTonight = true;
    const count = Math.min(2 + state.day - 1, 5);
    spawnWolves(state, count, state.rng);
    sfx.howl();
    state.message('Night falls — ' + count + ' wolves stalk the vale!', 'warn');
  }
  if (phase === 'day' && prevPhase !== 'day' && state.wolves.length) {
    // Dawn scatters the pack.
    state.wolves = state.wolves.filter((w) => dist(w.x, w.y, p.x, p.y) < 200);
    if (!state.wolves.length) state.message('Dawn breaks. The wolves melt back into the trees.', 'good');
  }

  // --- movement ---
  let mx = 0, my = 0;
  if (input.keys.has('up')) my -= 1;
  if (input.keys.has('down')) my += 1;
  if (input.keys.has('left')) mx -= 1;
  if (input.keys.has('right')) mx += 1;
  const sprinting = input.keys.has('sprint') && p.stamina > 1 && (mx || my);
  const speed = PLAYER_SPEED * (sprinting ? PLAYER_SPRINT : 1);
  if (mx || my) {
    const len = Math.hypot(mx, my);
    p.x += (mx / len) * speed * dt;
    p.y += (my / len) * speed * dt;
    p.moving = true;
    if (mx !== 0) p.faceX = mx > 0 ? 1 : -1;
    if (sprinting) p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN_PER_S * dt);
  } else {
    p.moving = false;
  }
  if (!sprinting) p.stamina = Math.min(100, p.stamina + STAMINA_REGEN_PER_S * dt);
  const clamped = clampToWorld(p.x, p.y, PLAYER_RADIUS + 8);
  p.x = clamped.x; p.y = clamped.y;
  p.swingCd = Math.max(0, p.swingCd - dt);
  p.swingT = Math.max(0, p.swingT - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  for (const n of state.world.nodes) n.shake = Math.max(0, n.shake - dt * 3);

  // --- needs ---
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN_PER_S * dt);
  if (p.hunger <= 0) {
    p.hp = Math.max(0, p.hp - STARVE_DPS * dt);
    if (p.hp <= 0) { state.endGame(false); return; }
  }
  const nearFire = nearestStructure(state, 'campfire', p.x, p.y, 150);
  if (nearFire && p.hunger > 20) p.hp = Math.min(100, p.hp + FIRE_HEAL_PER_S * dt);
  const nearTent = nearestStructure(state, 'tent', p.x, p.y, 120);
  if (nearTent && phase === 'night') p.hp = Math.min(100, p.hp + TENT_HEAL_PER_S * dt);

  // --- actions ---
  if (input.consumePressed('build')) {
    state.buildMode = !state.buildMode;
    state.message(state.buildMode ? 'Build mode — 1 campfire, 2 wall, 3 tent, 4 torch. Click to place.' : 'Build mode off.', 'info');
  }
  if (input.consumePressed('cancel')) state.buildMode = false;
  for (const [kind, recipe] of Object.entries(BUILD_RECIPES)) {
    if (input.consumePressed('slot' + recipe.key)) { state.buildSel = kind; state.buildMode = true; }
  }
  if (input.consumePressed('eat')) tryEat(state);
  if (input.consumePressed('interact')) tryInteract(state);
  if (input.consumePressed('action')) swing(state);

  updateBuildGhost(state, input);
  if (state.buildMode && input.mouse.clicked && state.ghost && state.ghost.valid) {
    tryPlaceStructure(state, state.buildSel, state.ghost.x, state.ghost.y);
  } else if (!state.buildMode && input.mouse.clicked) {
    swing(state);
  }
  updateGather(state, dt, input);

  updateWolves(state, dt, state.rng);
  updateRabbits(state, dt, state.rng);
  clampCamera(state);
}

// --- HUD ------------------------------------------------------------------
const INV_META = [
  ['wood', '🪵 Wood'], ['stone', '🪨 Stone'], ['fiber', '🌾 Fiber'],
  ['berry', '🫐 Berry'], ['meat', '🍖 Meat'], ['roast', '🍗 Roast'],
];

function updateHUD(state) {
  const p = state.player;
  const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
  const bar = (id, pct) => { const el = $(id); if (el) el.style.width = Math.max(0, Math.min(100, pct)) + '%'; };
  bar('hp-fill', p.hp); set('hp-text', Math.ceil(p.hp) + ' / 100');
  bar('hunger-fill', p.hunger); set('hunger-text', Math.ceil(p.hunger) + ' / 100');
  bar('stam-fill', p.stamina);
  set('day-label', 'Day ' + state.day + ' / 5');
  set('clock-label', clockLabel(state.timeOfDay));
  const phase = phaseOf(state.timeOfDay);
  set('phase-label', phase === 'day' ? '☀️ Day' : phase === 'dusk' ? '🌇 Dusk' : phase === 'night' ? '🌙 Night' : '🌅 Dawn');
  const phaseEl = $('phase-label');
  if (phaseEl) phaseEl.className = 'phase ' + phase;
  for (const [key] of INV_META) set('inv-' + key, String(p.inv[key]));
  const wolvesEl = $('wolves-label');
  if (wolvesEl) wolvesEl.textContent = state.wolves.length ? `🐺 ${state.wolves.length} wolf${state.wolves.length > 1 ? 'ves' : ''} near!` : '';
  const buildBar = $('build-bar');
  if (buildBar) {
    buildBar.classList.toggle('active', state.buildMode);
    for (const slot of buildBar.querySelectorAll('.build-slot')) {
      const kind = slot.dataset.kind;
      slot.classList.toggle('selected', state.buildMode && state.buildSel === kind);
      const recipe = BUILD_RECIPES[kind];
      const cost = Object.entries(recipe).filter(([k, v]) => typeof v === 'number').map(([k, v]) => v + ' ' + k).join(' + ');
      slot.querySelector('.cost').textContent = cost;
      slot.classList.toggle('cant', !canAfford(p.inv, recipe));
    }
  }
  const obj = $('objective');
  if (obj) {
    obj.textContent = state.over
      ? (state.won ? 'You survived!' : 'Game over — press R to try again.')
      : state.day >= WIN_DAY ? 'Survive!' : `Survive until dawn of day ${WIN_DAY} — gather by day, keep the fire lit by night.`;
  }
}

// --- boot -----------------------------------------------------------------
export function boot() {
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed') || '20261201');
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const state = createState(seed);
  const input = createInput(canvas);

  // Hotbar clicks: eat berries / roast straight from the inventory.
  for (const [key] of INV_META) {
    const slot = $('slot-' + key);
    if (slot) slot.addEventListener('click', () => {
      if (key === 'berry' || key === 'roast') tryEat(state);
    });
  }
  const muteBtn = $('mute-btn');
  if (muteBtn) muteBtn.addEventListener('click', () => { muteBtn.textContent = sfx.toggleMute() ? '🔇 Muted' : '🔊 Sound'; });

  const shot = params.get('shot');
  const selftest = params.get('selftest') === '1';
  if (shot) {
    buildShot(state, shot, seed);
    const overlay = $('start-overlay');
    if (overlay) overlay.classList.add('hidden');
    const freeze = Math.max(0, Number(params.get('freeze') || '0'));
    for (let i = 0; i < freeze; i++) update(state, 1 / 60, input);
    if (shot === 'day') {
      // Freeze ticks clear the held-gather state (no mouse held); re-stage it
      // so the cover-day frame shows the chop in progress.
      const tree = state.world.nodes.find((n) => n.kind === 'tree' && !n.gone);
      if (tree) { state.gather = { node: tree, progress: 0.55 }; tree.hp = 2; tree.shake = 0.7; }
    }
    if (shot === 'build') {
      // Freeze ticks move the ghost to the (0,0) mouse; re-stage it at the camp.
      state.ghost = { kind: 'wall', x: state.world.clearing.x + 190, y: state.world.clearing.y - 30, valid: true, affordable: true };
    }
    clampCamera(state);
    updateHUD(state);
    drawWorld(ctx, state, freeze / 60);
    document.title = 'Emberwild — shot ' + shot;
    return { state, input, shot: true };
  }

  const overlay = $('start-overlay');
  const startBtn = $('start-btn');
  function start() {
    state.started = true;
    if (overlay) overlay.classList.add('hidden');
    sfx.pickup();
  }
  if (startBtn) startBtn.addEventListener('click', start);
  window.addEventListener('keydown', (e) => {
    if (!state.started && (e.code === 'Enter' || e.code === 'Space')) start();
    if (state.over && e.code === 'KeyR') location.reload();
  });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state.started && !state.over) update(state, dt, input);
    else if (state.over) updateWolves(state, 0, state.rng); // freeze world on end screen
    updateHUD(state);
    drawWorld(ctx, state, now / 1000);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  updateHUD(state);
  drawWorld(ctx, state, 0);
  requestAnimationFrame(frame);

  if (selftest) runSelfTest(state, input, ctx);
  return { state, input, shot: false };
}

// --- self-test (?selftest=1): scripted checks, results into #selftest -------
function runSelfTest(state, input, ctx) {
  const lines = [];
  const errors = [];
  window.addEventListener('error', (e) => errors.push(String(e.message || e.error)));
  function check(name, ok, detail) {
    lines.push((ok ? 'PASS' : 'FAIL') + ' ' + name + (detail ? ' — ' + detail : ''));
    return ok;
  }
  try {
    const c = state.world.counts;
    check('world-gen', c.tree >= 50 && c.rock >= 15 && c.bush >= 10 && c.tuft >= 15,
      `trees=${c.tree} rocks=${c.rock} bushes=${c.bush} tufts=${c.tuft}`);
    // Gather: stand by a tree, hold-gather until wood arrives.
    const tree = state.world.nodes.find((n) => n.kind === 'tree' && !n.gone);
    state.player.x = tree.x - 60; state.player.y = tree.y + 10;
    input.mouse.down = true;
    input.mouse.x = tree.x - state.camera.x; input.mouse.y = tree.y - state.camera.y;
    const wood0 = state.player.inv.wood;
    for (let i = 0; i < 60 * 4 && state.player.inv.wood === wood0; i++) {
      // Keep the pointer on the tree while the camera settles on the player.
      input.mouse.x = tree.x - state.camera.x; input.mouse.y = tree.y - state.camera.y;
      update(state, 1 / 60, input);
    }
    input.mouse.down = false;
    check('gather-wood', state.player.inv.wood > wood0, `wood ${wood0} -> ${state.player.inv.wood}`);
    // Build: fund the player, place a campfire, check cost + structure.
    state.player.inv.wood = 10; state.player.inv.stone = 10;
    const before = state.structures.length;
    const placed = tryPlaceStructure(state, 'campfire', state.player.x + 90, state.player.y + 40);
    check('build-campfire', placed && state.structures.length === before + 1 && state.player.inv.wood === 5,
      `structures ${before} -> ${state.structures.length}, wood left ${state.player.inv.wood}`);
    // Eat: berry restores hunger.
    state.player.hunger = 50; state.player.inv.berry = 2;
    tryEat(state);
    check('eat-berry', state.player.hunger === 50 + EAT_BERRY_HUNGER && state.player.inv.berry === 1,
      `hunger=${state.player.hunger}, berries=${state.player.inv.berry}`);
    // Cook: meat -> roast at the fire.
    state.player.inv.meat = 1;
    state.player.x = state.structures[0].x - 40; state.player.y = state.structures[0].y;
    tryInteract(state);
    check('cook-roast', state.player.inv.roast === 1 && state.player.inv.meat === 0,
      `roast=${state.player.inv.roast}, meat=${state.player.inv.meat}`);
    // Wolf: spawns, closes distance, takes a swing.
    const wolf = makeWolf(state.player.x + 300, state.player.y);
    state.wolves.push(wolf);
    const d0 = dist(wolf.x, wolf.y, state.player.x, state.player.y);
    for (let i = 0; i < 60; i++) update(state, 1 / 60, input);
    const d1 = dist(wolf.x, wolf.y, state.player.x, state.player.y);
    check('wolf-chases', d1 < d0, `dist ${Math.round(d0)} -> ${Math.round(d1)}`);
    state.player.x = wolf.x - 40; state.player.y = wolf.y;
    state.player.faceX = 1;
    const hp0 = wolf.hp;
    swing(state);
    check('attack-wolf', wolf.hp === hp0 - 1, `wolf hp ${hp0} -> ${wolf.hp}`);
    // Clock: crossing midnight rolls the day over.
    const day0 = state.day;
    state.timeOfDay = 0.995;
    update(state, 2, input);
    check('day-rollover', state.day === day0 + 1, `day ${day0} -> ${state.day}`);
    // Render: one frame must paint a non-blank canvas.
    drawWorld(ctx, state, 1);
    const img = ctx.getImageData(0, 0, VIEW_W, VIEW_H).data;
    let varied = 0;
    for (let i = 0; i < img.length; i += 401 * 4) {
      if (img[i] > 40 || img[i + 1] > 40 || img[i + 2] > 40) varied++;
    }
    check('render-nonblank', varied > 50, `sampled lit pixels=${varied}`);
    check('no-window-errors', errors.length === 0, errors.join('; ') || 'none');
  } catch (err) {
    lines.push('FAIL exception — ' + (err && err.message));
  }
  const passed = lines.filter((l) => l.startsWith('PASS')).length;
  const el = $('selftest');
  if (el) el.textContent = lines.join('\n');
  document.title = `SELFTEST ${passed}/${lines.length}`;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
