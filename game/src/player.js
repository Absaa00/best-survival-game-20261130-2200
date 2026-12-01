// Emberfall — the survivor.
// Movement with tile collision, the axe swing (chop / mine / pick / fight),
// a five-slot inventory, eating, cooking at a campfire, and building.
// The player never knows about the DOM: it works in world coordinates and
// reports what happened as small floating messages for the renderer.

import { CONFIG, ITEM_DEFS } from './config.js';

export class Player {
  constructor(world) {
    const c = world.center(Math.floor(world.size / 2), Math.floor(world.size / 2));
    this.x = c.x;
    this.y = c.y;
    this.dirX = 0;
    this.dirY = 1; // faces down at spawn
    this.health = CONFIG.PLAYER_MAX_HEALTH;
    this.hunger = CONFIG.PLAYER_MAX_HUNGER;
    this.inv = { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0, cooked: 0 };
    this.swing = 0; // seconds left in the current axe swing
    this.swingAngle = 0;
    this.swingTarget = null; // { kind, node, x, y } the swing will hit
    this.buildMode = null; // 'campfire' | 'wall' | 'torch' | null
    this.selected = 'wood'; // hotbar slot shown first
    this.alive = true;
    this.moving = false;
    this.stepPhase = 0;
  }

  add(item, n) {
    this.inv[item] = (this.inv[item] ?? 0) + n;
  }

  canAfford(cost) {
    return Object.entries(cost).every(([item, n]) => (this.inv[item] ?? 0) >= n);
  }

  pay(cost) {
    for (const [item, n] of Object.entries(cost)) this.inv[item] -= n;
  }

  // Hunger ticks down; starving hurts; a full belly slowly heals.
  tickNeeds(dt) {
    if (!this.alive) return;
    this.hunger = Math.max(0, this.hunger - CONFIG.HUNGER_DRAIN_PER_SECOND * dt);
    if (this.hunger <= 0) this.health -= CONFIG.STARVE_DAMAGE_PER_SECOND * dt;
    else if (this.hunger > 60 && this.health < CONFIG.PLAYER_MAX_HEALTH) {
      this.health = Math.min(CONFIG.PLAYER_MAX_HEALTH, this.health + CONFIG.FED_REGEN_PER_SECOND * dt);
    }
    if (this.health <= 0) {
      this.health = 0;
      this.alive = false;
    }
  }

  hurt(n) {
    if (!this.alive) return;
    this.health = Math.max(0, this.health - n);
    if (this.health <= 0) this.alive = false;
  }

  eat(item, messages, sounds) {
    if (!this.alive) return false;
    if (item === 'berry' && this.inv.berry > 0) {
      this.inv.berry--;
      this.hunger = Math.min(CONFIG.PLAYER_MAX_HUNGER, this.hunger + CONFIG.BERRY_FOOD);
      messages.push({ text: `+${CONFIG.BERRY_FOOD} hunger`, x: this.x, y: this.y - 24, ttl: 1.2, color: '#ff8fb0' });
      sounds.eat();
      return true;
    }
    if (item === 'cooked' && this.inv.cooked > 0) {
      this.inv.cooked--;
      this.hunger = Math.min(CONFIG.PLAYER_MAX_HUNGER, this.hunger + CONFIG.MEAT_FOOD);
      messages.push({ text: `+${CONFIG.MEAT_FOOD} hunger`, x: this.x, y: this.y - 24, ttl: 1.2, color: '#ffb066' });
      sounds.eat();
      return true;
    }
    return false;
  }

  // Cook one raw meat at a nearby lit campfire.
  cook(world, messages, sounds) {
    if (this.inv.meat <= 0) return false;
    const near = world.campfires().some((f) => {
      const c = world.center(f.tx, f.ty);
      return Math.hypot(c.x - this.x, c.y - this.y) < CONFIG.CAMPFIRE_LIGHT_RADIUS * 0.8;
    });
    if (!near) return false;
    this.inv.meat--;
    this.inv.cooked++;
    messages.push({ text: 'Cooked meat +1', x: this.x, y: this.y - 24, ttl: 1.2, color: '#ffb066' });
    sounds.craft();
    return true;
  }

  move(dx, dy, dt, world) {
    if (!this.alive) return;
    this.moving = dx !== 0 || dy !== 0;
    if (this.moving) {
      this.dirX = dx;
      this.dirY = dy;
      this.stepPhase += dt * 9;
      const nx = this.x + dx * CONFIG.PLAYER_SPEED * dt;
      const ny = this.y + dy * CONFIG.PLAYER_SPEED * dt;
      if (!this.blocked(nx, this.y, world)) this.x = nx;
      if (!this.blocked(this.x, ny, world)) this.y = ny;
      const half = world.px - CONFIG.TILE;
      this.x = Math.max(CONFIG.TILE, Math.min(half, this.x));
      this.y = Math.max(CONFIG.TILE, Math.min(half, this.y));
    }
  }

  blocked(px, py, world) {
    const r = CONFIG.PLAYER_RADIUS - 2;
    const corners = [
      [px - r, py - r], [px + r, py - r],
      [px - r, py + r], [px + r, py + r],
    ];
    for (const [cx, cy] of corners) {
      const { tx, ty } = world.tileOf(cx, cy);
      if (!world.walkable(tx, ty)) return true;
      if (world.solidAt(tx, ty)) return true;
    }
    return false;
  }

  // Start an axe swing toward a world point (mouse click). The hit lands
  // when the swing timer crosses its middle; the caller resolves it.
  startSwing(wx, wy) {
    if (this.swing > 0 || !this.alive) return false;
    this.swing = CONFIG.AXE_SWING_SECONDS;
    this.swingAngle = Math.atan2(wy - this.y, wx - this.x);
    return true;
  }

  // Advance the swing; returns the target to resolve at the swing's middle,
  // or null. The target is picked when the swing starts.
  updateSwing(dt) {
    if (this.swing <= 0) return null;
    const before = this.swing;
    this.swing = Math.max(0, this.swing - dt);
    const mid = CONFIG.AXE_SWING_SECONDS / 2;
    if (before > mid && this.swing <= mid) return this.swingTarget;
    return null;
  }

  // Resolve one axe hit: chop a tree, mine a rock, pick a bush, or strike
  // the nearest wolf in range. Returns a short log line for the HUD feed.
  resolveHit(target, world, wolves, messages, sounds) {
    if (!target) return null;
    const { kind } = target;
    if (kind === 'wolf') {
      const wolf = target.wolf;
      wolf.hp -= CONFIG.AXE_DAMAGE;
      wolf.flash = 0.15;
      wolf.kx = Math.cos(this.swingAngle) * 190;
      wolf.ky = Math.sin(this.swingAngle) * 190;
      sounds.chop();
      if (wolf.hp <= 0) {
        this.add('meat', CONFIG.WOLF_MEAT_DROP);
        sounds.wolfDie();
        return `Wolf down! +${CONFIG.WOLF_MEAT_DROP} raw meat`;
      }
      return null;
    }
    const node = target.node;
    node.hp -= 1;
    sounds.chop();
    if (node.hp > 0) return null;
    if (kind === 'tree') {
      this.add('wood', CONFIG.TREE_WOOD);
      world.trees.splice(world.trees.indexOf(node), 1);
      messages.push({ text: `+${CONFIG.TREE_WOOD} wood`, x: target.x, y: target.y - 20, ttl: 1.2, color: '#e8c07a' });
      sounds.pickup();
      return null;
    }
    if (kind === 'rock') {
      this.add('stone', CONFIG.ROCK_STONE);
      world.rocks.splice(world.rocks.indexOf(node), 1);
      messages.push({ text: `+${CONFIG.ROCK_STONE} stone`, x: target.x, y: target.y - 20, ttl: 1.2, color: '#cfd6dd' });
      sounds.pickup();
      return null;
    }
    // bush
    this.add('berry', CONFIG.BUSH_BERRIES);
    if (Math.random() < 0.35) this.add('fiber', 1);
    world.bushes.splice(world.bushes.indexOf(node), 1);
    messages.push({ text: `+${CONFIG.BUSH_BERRIES} berries`, x: target.x, y: target.y - 20, ttl: 1.2, color: '#ff8fb0' });
    sounds.pickup();
    return null;
  }

  // Try to place the selected build on the tile under the mouse.
  tryBuild(world, messages, sounds) {
    if (!this.buildMode || !this.alive) return null;
    const def = { campfire: CONFIG.COST_CAMPFIRE, wall: CONFIG.COST_WALL, torch: CONFIG.COST_TORCH }[this.buildMode];
    const name = { campfire: 'Campfire', wall: 'Wood wall', torch: 'Torch' }[this.buildMode];
    if (!this.canAfford(def)) return `Need ${Object.entries(def).map(([i, n]) => `${n} ${ITEM_DEFS[i].name.toLowerCase()}`).join(' + ')} for ${name}`;
    return { kind: this.buildMode, cost: def, name, sounds, messages };
  }

  placeBuild(kind, tx, ty, world, messages, sounds) {
    const cost = { campfire: CONFIG.COST_CAMPFIRE, wall: CONFIG.COST_WALL, torch: CONFIG.COST_TORCH }[kind];
    this.pay(cost);
    world.addStructure(kind, tx, ty);
    const c = world.center(tx, ty);
    messages.push({ text: `${kind === 'campfire' ? 'Campfire' : kind === 'wall' ? 'Wall' : 'Torch'} built!`, x: c.x, y: c.y - 24, ttl: 1.4, color: '#ffd27a' });
    sounds.craft();
    if (kind === 'campfire') sounds.fire();
  }
}
