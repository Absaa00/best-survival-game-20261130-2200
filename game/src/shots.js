// Emberfall — staged screenshot states.
// ?shot=start|gather|night|build&seed=N freezes the game in a composed
// moment so the screenshots are real renders of the game's own code, with
// the same world every time. A normal visit without ?shot= plays live.

import { CONFIG } from './config.js';

// Where each shot puts the camera: centred on the player, like live play.
function centreOn(game, x, y) {
  game.cam.x = Math.max(0, Math.min(game.world.px - game.view.w, x - game.view.w / 2));
  game.cam.y = Math.max(0, Math.min(game.world.px - game.view.h, y - game.view.h / 2));
}

// A ready-made little camp: one campfire, a wall arc, a torch or two.
function buildCamp(game, cx, cy) {
  const w = game.world;
  w.addStructure('campfire', cx, cy);
  w.addStructure('wall', cx - 1, cy - 1);
  w.addStructure('wall', cx, cy - 1);
  w.addStructure('wall', cx + 1, cy - 1);
  w.addStructure('torch', cx - 2, cy);
  w.addStructure('torch', cx + 2, cy);
}

export function applyShot(game, name) {
  const w = game.world;
  const p = game.player;
  const cx = Math.floor(w.size / 2);
  const cy = Math.floor(w.size / 2);
  const centre = w.center(cx, cy);
  game.shotMode = true;
  game.state = 'playing';
  if (name === 'start') {
    // Morning of day 1, title banner over a bright island, axe in hand.
    game.day = 1;
    game.dayT = 0.16;
    game.time = 0;
    p.x = centre.x;
    p.y = centre.y;
    p.health = 100;
    p.hunger = 92;
    p.inv = { wood: 2, stone: 1, berry: 3, fiber: 1, meat: 0, cooked: 0 };
    game.state = 'title';
    game.feed = ['Welcome to Emberfall — gather wood and stone before dark.'];
    centreOn(game, p.x, p.y);
  } else if (name === 'gather') {
    // Midday: the player mid-swing at a tall tree, pack already filling.
    game.day = 1;
    game.dayT = 0.3;
    game.time = 40;
    p.x = centre.x;
    p.y = centre.y;
    p.health = 96;
    p.hunger = 78;
    p.inv = { wood: 8, stone: 5, berry: 6, fiber: 3, meat: 0, cooked: 0 };
    const tree = w.trees.find((t) => Math.abs(t.tx - cx) <= 4 && Math.abs(t.ty - cy) <= 4);
    if (tree) {
      const c = w.center(tree.tx, tree.ty);
      p.x = c.x - 52;
      p.y = c.y + 10;
      p.dirX = 1;
      p.dirY = 0;
      p.swing = CONFIG.AXE_SWING_SECONDS * 0.55;
      p.swingAngle = 0;
      p.swingTarget = { kind: 'tree', node: tree, x: c.x, y: c.y };
    }
    game.feed = ['Chopped a pine +3 wood', 'Picked berries +2', 'Found fiber grass +1'];
    centreOn(game, p.x, p.y);
  } else if (name === 'night') {
    // Night 2: the campfire burns, three wolves close in at the light's edge.
    game.day = 2;
    game.dayT = 0.82;
    game.time = 200;
    buildCamp(game, cx, cy);
    p.x = centre.x + 30;
    p.y = centre.y + 46;
    p.health = 71;
    p.hunger = 54;
    p.inv = { wood: 4, stone: 2, berry: 2, fiber: 1, meat: 2, cooked: 1 };
    const fire = w.center(cx, cy);
    game.wolves.list = [
      { x: fire.x - 190, y: fire.y - 60, hp: 50, maxHp: 50, face: 0.3, walkPhase: 1, attackCd: 0, flash: 0, kx: 0, ky: 0, shade: 0.9 },
      { x: fire.x + 170, y: fire.y - 110, hp: 50, maxHp: 50, face: 2.6, walkPhase: 3, attackCd: 0, flash: 0, kx: 0, ky: 0, shade: 0.8 },
      { x: fire.x + 120, y: fire.y + 170, hp: 34, maxHp: 50, face: -2.2, walkPhase: 5, attackCd: 0, flash: 0.12, kx: 0, ky: 0, shade: 1 },
    ];
    game.kills = 1;
    game.feed = ['Night falls — the wolves are coming', 'Wolf down! +1 raw meat', 'Stay inside the firelight'];
    centreOn(game, fire.x, fire.y);
  } else if (name === 'build') {
    // Dusk: a finished camp — fire, walls, torches — as the light goes red.
    game.day = 1;
    game.dayT = 0.6;
    game.time = 120;
    buildCamp(game, cx, cy);
    w.addStructure('wall', cx - 1, cy + 1);
    w.addStructure('wall', cx + 1, cy + 1);
    p.x = centre.x - 60;
    p.y = centre.y + 60;
    p.health = 100;
    p.hunger = 66;
    p.inv = { wood: 6, stone: 4, berry: 4, fiber: 2, meat: 1, cooked: 2 };
    p.buildMode = 'wall';
    game.kills = 0;
    game.feed = ['Campfire built!', 'Wall built!', 'Torch built!', 'Dusk — finish the walls before night'];
    centreOn(game, centre.x, centre.y);
  }
  game.isNight = game.dayT >= CONFIG.PHASES.night || game.dayT < CONFIG.PHASES.dawn;
}
