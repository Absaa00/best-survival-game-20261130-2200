// Emberfall — shared tuning numbers for the whole game.
// One place holds every balance value so a later pass can retune the
// day length, hunger drain or wolf strength without hunting through files.

export const CONFIG = {
  // World: a square island of tiles, each tile TILE pixels on screen.
  TILE: 48,
  WORLD_TILES: 46,
  // A full day (dawn -> day -> dusk -> night) in seconds of real time.
  DAY_SECONDS: 150,
  // Fractions of the day cycle: [dawn start, day start, dusk start, night start].
  PHASES: { dawn: 0.0, day: 0.12, dusk: 0.55, night: 0.68 },
  // Player.
  PLAYER_SPEED: 175, // pixels per second
  PLAYER_RADIUS: 15,
  PLAYER_MAX_HEALTH: 100,
  PLAYER_MAX_HUNGER: 100,
  HUNGER_DRAIN_PER_SECOND: 0.55, // hunger lost while walking around
  STARVE_DAMAGE_PER_SECOND: 2.2, // health lost while hunger sits at 0
  FED_REGEN_PER_SECOND: 1.1, // health regained while hunger is above 60
  AXE_RANGE: 78, // pixels: how far a swing, chop or pickup reaches
  AXE_DAMAGE: 34,
  AXE_SWING_SECONDS: 0.38,
  // Gathering yields.
  TREE_WOOD: 3,
  ROCK_STONE: 3,
  BUSH_BERRIES: 2,
  BERRY_FOOD: 26, // hunger restored by eating one berry
  // Building costs. A campfire is the heart of the night: light, cooking,
  // and the one place wolves will not step into.
  COST_CAMPFIRE: { wood: 5, stone: 3 },
  COST_WALL: { wood: 3 },
  COST_TORCH: { wood: 2, fiber: 1 },
  CAMPFIRE_LIGHT_RADIUS: 210,
  TORCH_LIGHT_RADIUS: 120,
  WALL_MAX_HEALTH: 60,
  // Wolves: they only hunt after dark, in packs that grow with the day.
  WOLF_SPEED: 118,
  WOLF_HEALTH: 50,
  WOLF_DAMAGE: 9,
  WOLF_ATTACK_SECONDS: 1.1,
  WOLF_FEAR_OF_FIRE: 150, // wolves keep this far from a lit campfire
  WOLF_MEAT_DROP: 1, // cooked at a campfire, restores 40 hunger
  MEAT_FOOD: 40,
  // Rendering.
  VIEW_W: 1280,
  VIEW_H: 720,
};

export const ITEM_DEFS = {
  wood: { name: 'Wood', color: '#b07a3e', key: '1' },
  stone: { name: 'Stone', color: '#9aa3ad', key: '2' },
  berry: { name: 'Berry', color: '#e5486f', key: '3' },
  fiber: { name: 'Fiber', color: '#c9b458', key: '4' },
  meat: { name: 'Raw Meat', color: '#d96a5f', key: '5' },
  cooked: { name: 'Cooked Meat', color: '#e8a04c', key: '6' },
};

export const BUILD_DEFS = {
  campfire: { name: 'Campfire', cost: CONFIG.COST_CAMPFIRE, key: 'C', blurb: 'Light + cook meat' },
  wall: { name: 'Wood Wall', cost: CONFIG.COST_WALL, key: 'V', blurb: 'Blocks wolves · 60 HP' },
  torch: { name: 'Torch', cost: CONFIG.COST_TORCH, key: 'T', blurb: 'Pushes the dark back' },
};
