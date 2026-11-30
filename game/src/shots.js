// Emberwild — staged screenshot scenes. Each shot builds a real game state
// (same world gen, same rules) and poses it: camp, creatures, light and HUD
// all come from the game's own code, frozen by the ?freeze= tick count.
import { makeWolf, spawnRabbitsNear } from './entities.js';

export const SHOTS = ['cover', 'day', 'night', 'build'];

function stockCamp(state) {
  const p = state.player;
  const cx = p.x, cy = p.y;
  state.structures.push(
    { kind: 'campfire', x: cx + 90, y: cy + 40 },
    { kind: 'tent', x: cx - 120, y: cy - 60 },
    { kind: 'torch', x: cx + 150, y: cy - 70 },
    { kind: 'torch', x: cx - 40, y: cy + 120 },
    { kind: 'wall', x: cx + 190, y: cy + 110 },
    { kind: 'wall', x: cx + 190, y: cy + 40 },
    { kind: 'wall', x: cx - 190, y: cy + 90 },
  );
}

function stockInventory(state, wood, stone, fiber, berry, meat, roast) {
  state.player.inv = { wood, stone, fiber, berry, meat, roast };
}

export function buildShot(state, name, seed) {
  const p = state.player;
  const c = state.world.clearing;
  // All shots stage around the spawn clearing so the camera framing is stable.
  p.x = c.x; p.y = c.y;
  state.wolves = [];
  state.rabbits = [];
  state.structures = [];
  state.messages = [];
  state.buildMode = false;
  state.buildSel = 'campfire';

  if (name === 'cover') {
    // Dusk: fire lit, tent and walls up, wolves closing in from the treeline.
    state.day = 2;
    state.timeOfDay = 0.60;
    p.hp = 82; p.hunger = 64; p.stamina = 88;
    stockCamp(state);
    stockInventory(state, 14, 9, 6, 5, 2, 1);
    state.wolves.push(makeWolf(c.x + 320, c.y - 180), makeWolf(c.x - 300, c.y + 210));
    spawnRabbitsNear(state, c.x - 60, c.y + 180, 1, seed + 7);
    state.message('Dusk falls — the wolves are coming. Keep the fire lit.', 'warn');
  } else if (name === 'day') {
    // Bright morning: the player mid-chop at a tree, rabbits grazing.
    state.day = 1;
    state.timeOfDay = 0.24;
    p.hp = 100; p.hunger = 88; p.stamina = 100;
    p.x = c.x + 40; p.y = c.y + 30;
    stockInventory(state, 6, 2, 3, 4, 0, 0);
    const tree = state.world.nodes.find((n) => n.kind === 'tree' && !n.gone);
    if (tree) {
      p.x = tree.x - 62; p.y = tree.y + 20;
      p.faceX = 1;
      state.gather = { node: tree, progress: 0.55 };
      tree.hp = 2;
      tree.shake = 0.7;
    }
    spawnRabbitsNear(state, c.x + 140, c.y - 120, 2, seed + 11);
    state.message('Gather wood, stone and berries before nightfall.', 'info');
  } else if (name === 'night') {
    // Deep night: firelight pools, wolves inside the camp's edge, torches lit.
    state.day = 3;
    state.timeOfDay = 0.76;
    p.hp = 61; p.hunger = 45; p.stamina = 52;
    stockCamp(state);
    stockInventory(state, 9, 5, 2, 2, 1, 2);
    state.wolves.push(
      makeWolf(c.x + 190, c.y - 90),
      makeWolf(c.x - 160, c.y + 150),
      makeWolf(c.x + 260, c.y + 190),
    );
    state.wolves[0].state = 'chase';
    state.message('Night of day 3 — hold the fire line!', 'warn');
  } else if (name === 'build') {
    // Build mode: ghost wall preview at the cursor, campfire already placed.
    state.day = 1;
    state.timeOfDay = 0.35;
    p.hp = 94; p.hunger = 76; p.stamina = 90;
    stockInventory(state, 12, 7, 5, 3, 0, 1);
    state.structures.push(
      { kind: 'campfire', x: c.x + 90, y: c.y + 40 },
      { kind: 'wall', x: c.x + 190, y: c.y + 110 },
      { kind: 'wall', x: c.x + 190, y: c.y + 40 },
      { kind: 'tent', x: c.x - 120, y: c.y - 60 },
    );
    state.buildMode = true;
    state.buildSel = 'wall';
    state.ghost = { kind: 'wall', x: c.x + 190, y: c.y - 30, valid: true, affordable: true };
    spawnRabbitsNear(state, c.x - 180, c.y + 140, 1, seed + 3);
    state.message('Build mode — place walls to wall off the camp.', 'info');
  } else {
    state.day = 1;
    state.timeOfDay = 0.3;
    stockInventory(state, 0, 0, 0, 0, 0, 0);
  }
  state.elapsed = 0;
  state.spawnedTonight = true; // staged wolves only; no extra pack during freeze ticks
  state.nightWolvesLeft = 0;
}
