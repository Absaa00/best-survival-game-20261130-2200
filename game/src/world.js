// Emberfall — the island.
// One seeded pass grows terrain (grass, forest floor, sand shore, water),
// scatters trees, rocks, berry bushes and tall grass, and remembers every
// structure the player builds. Nothing here touches the network or the DOM.

import { CONFIG } from './config.js';
import { mulberry32, makeNoise } from './random.js';

export const TERRAIN = {
  GRASS: 0,
  FOREST: 1,
  SAND: 2,
  WATER: 3,
  ROCKFLOOR: 4,
};

export class World {
  constructor(seed) {
    this.seed = seed;
    this.size = CONFIG.WORLD_TILES;
    this.tile = CONFIG.TILE;
    this.px = this.size * this.tile;
    const rand = mulberry32(seed);
    const noise = makeNoise(seed ^ 0x9e3779b9);
    const moist = makeNoise(seed ^ 0x51ab3f17);
    this.terrain = [];
    this.trees = [];
    this.rocks = [];
    this.bushes = [];
    this.grassTufts = [];
    this.structures = []; // { kind: 'campfire'|'wall'|'torch', tx, ty, hp, lit }
    const cx = this.size / 2;
    const cy = this.size / 2;
    for (let y = 0; y < this.size; y++) {
      const row = [];
      for (let x = 0; x < this.size; x++) {
        const dx = (x - cx) / cx;
        const dy = (y - cy) / cy;
        const dist = Math.sqrt(dx * dx + dy * dy); // 0 centre, ~1 edge
        const n = noise(x, y);
        const m = moist(x, y);
        let t;
        if (dist > 0.96) t = TERRAIN.WATER; // the sea around the island
        else if (dist > 0.88) t = TERRAIN.SAND; // the beach ring
        else if (n > 0.62 && m > 0.45) t = TERRAIN.FOREST; // deep woods
        else if (n < 0.34) t = TERRAIN.ROCKFLOOR; // stony high ground
        else t = TERRAIN.GRASS;
        row.push(t);
        // Scatter: trees thick in forest, sparse elsewhere; rocks on stone;
        // berry bushes on grass; tall grass tufts everywhere walkable.
        if (t === TERRAIN.FOREST && rand() < 0.55) this.trees.push({ tx: x, ty: y, hp: 3, sway: rand() * 6.28 });
        else if (t === TERRAIN.GRASS && rand() < 0.05) this.trees.push({ tx: x, ty: y, hp: 3, sway: rand() * 6.28 });
        else if (t === TERRAIN.ROCKFLOOR && rand() < 0.3) this.rocks.push({ tx: x, ty: y, hp: 3 });
        else if (t === TERRAIN.GRASS && rand() < 0.07) this.bushes.push({ tx: x, ty: y, hp: 2, berries: 3 });
        if ((t === TERRAIN.GRASS || t === TERRAIN.FOREST) && rand() < 0.4) {
          this.grassTufts.push({ tx: x, ty: y, ox: rand() * 36 + 6, oy: rand() * 36 + 6, h: 6 + rand() * 8 });
        }
        if (t === TERRAIN.GRASS && rand() < 0.02) this.grassTufts.push({ tx: x, ty: y, ox: 10 + rand() * 28, oy: 10 + rand() * 28, h: 10, fiber: true });
      }
      this.terrain.push(row);
    }
    // Keep the spawn clearing walkable: no tree on the centre 3x3.
    const drop = (list) => {
      for (let i = list.length - 1; i >= 0; i--) {
        const o = list[i];
        if (Math.abs(o.tx - cx) < 2 && Math.abs(o.ty - cy) < 2) list.splice(i, 1);
      }
    };
    drop(this.trees);
    drop(this.rocks);
    drop(this.bushes);
  }

  tileAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.size || ty >= this.size) return TERRAIN.WATER;
    return this.terrain[ty][tx];
  }

  walkable(tx, ty) {
    const t = this.tileAt(tx, ty);
    return t !== TERRAIN.WATER;
  }

  // Pixel position of a tile centre.
  center(tx, ty) {
    return { x: tx * this.tile + this.tile / 2, y: ty * this.tile + this.tile / 2 };
  }

  tileOf(px, py) {
    return { tx: Math.floor(px / this.tile), ty: Math.floor(py / this.tile) };
  }

  // The nearest resource node of any kind within `range` pixels of (x, y),
  // or null. Trees, rocks and bushes are all gathered the same way.
  nearestNode(x, y, range) {
    let best = null;
    let bestD = range;
    const consider = (list, kind) => {
      for (const o of list) {
        const c = this.center(o.tx, o.ty);
        const d = Math.hypot(c.x - x, c.y - y);
        if (d < bestD) {
          bestD = d;
          best = { kind, node: o, x: c.x, y: c.y, dist: d };
        }
      }
    };
    consider(this.trees, 'tree');
    consider(this.rocks, 'rock');
    consider(this.bushes, 'bush');
    return best;
  }

  // True when a solid obstacle (tree, rock, wall) sits on tile (tx, ty).
  solidAt(tx, ty) {
    for (const t of this.trees) if (t.tx === tx && t.ty === ty) return true;
    for (const r of this.rocks) if (r.tx === tx && r.ty === ty) return true;
    for (const s of this.structures) if (s.kind === 'wall' && s.tx === tx && s.ty === ty) return true;
    return false;
  }

  structureAt(tx, ty) {
    return this.structures.find((s) => s.tx === tx && s.ty === ty) ?? null;
  }

  campfires() {
    return this.structures.filter((s) => s.kind === 'campfire');
  }

  addStructure(kind, tx, ty) {
    const hp = kind === 'wall' ? CONFIG.WALL_MAX_HEALTH : 1;
    const s = { kind, tx, ty, hp, lit: true };
    this.structures.push(s);
    return s;
  }

  removeStructure(s) {
    const i = this.structures.indexOf(s);
    if (i >= 0) this.structures.splice(i, 1);
  }

  // A tile is buildable when it is walkable ground, empty of nodes and
  // structures, and not under the player's feet.
  buildable(tx, ty, px, py) {
    if (!this.walkable(tx, ty)) return false;
    if (this.solidAt(tx, ty)) return false;
    if (this.structureAt(tx, ty)) return false;
    const c = this.center(tx, ty);
    return Math.hypot(c.x - px, c.y - py) > CONFIG.TILE * 0.9;
  }
}
