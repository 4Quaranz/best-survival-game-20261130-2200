// Emberwild — shared tuning constants (original game, written for this entry).
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const WORLD_W = 2600;
export const WORLD_H = 1800;

// One full day lasts 240 seconds of play.
export const DAY_LENGTH = 240;
export const WIN_DAY = 6; // reach the dawn of day 6 to win (survive 5 full days)

export const PLAYER_SPEED = 175;
export const PLAYER_SPRINT = 1.5;
export const PLAYER_RADIUS = 16;
export const GATHER_RANGE = 96;
export const ATTACK_RANGE = 78;
export const WOLF_SPEED = 132;
export const WOLF_DAMAGE = 9;
export const RABBIT_SPEED = 95;

// Hunger drains 100 points over 300 s; starving drains health.
export const HUNGER_DRAIN_PER_S = 100 / 300;
export const STARVE_DPS = 2.2;
export const STAMINA_DRAIN_PER_S = 26;
export const STAMINA_REGEN_PER_S = 16;

export const BUILD_RECIPES = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: '1' },
  wall: { wood: 4, label: 'Wooden wall', key: '2' },
  tent: { wood: 8, fiber: 4, label: 'Tent', key: '3' },
  torch: { wood: 2, fiber: 1, label: 'Torch', key: '4' },
};

export const EAT_BERRY_HUNGER = 16;
export const EAT_ROAST_HUNGER = 42;
export const EAT_ROAST_HEALTH = 12;
export const FIRE_HEAL_PER_S = 1.6;
export const TENT_HEAL_PER_S = 2.5;
export const FIRE_SCARE_RADIUS = 210;
export const WOLF_MAX_HP = 3;
export const RABBIT_MEAT = 1;

// Day-cycle fractions: [day, dusk, night, dawn]
export function phaseOf(t) {
  if (t < 0.55) return 'day';
  if (t < 0.65) return 'dusk';
  if (t < 0.9) return 'night';
  return 'dawn';
}

// 0 = pitch black, 1 = full daylight. Used for the lighting overlay.
export function daylightOf(t) {
  if (t < 0.5) return 1;
  if (t < 0.65) return 1 - (t - 0.5) / 0.15 * 0.75; // dusk fades to 0.25
  if (t < 0.9) return 0.25;
  if (t < 1) return 0.25 + (t - 0.9) / 0.1 * 0.75; // dawn brightens
  return 1;
}

export function clockLabel(t) {
  const hours = Math.floor(t * 24);
  const mins = Math.floor((t * 24 - hours) * 60);
  const hh = String(hours).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  return `${hh}:${mm}`;
}
