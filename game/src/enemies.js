// Emberfall — the night threat.
// Wolves spawn at the island's edge after dark, in packs that grow with
// each day survived. They chase the player, shy away from campfire light,
// chew through wooden walls, and drop raw meat when killed. By day they
// slink off into the trees.

import { CONFIG } from './config.js';

export class Wolves {
  constructor(world) {
    this.world = world;
    this.list = [];
    this.deaths = 0;
    this.spawnedTonight = 0;
    this.lastDay = 1;
  }

  count() {
    return this.list.length;
  }

  // Called once per frame with the current day number and night flag.
  update(dt, day, isNight, player, messages, sounds) {
    if (day !== this.lastDay) {
      this.lastDay = day;
      this.spawnedTonight = 0;
    }
    if (isNight && player.alive) {
      const want = Math.min(2 + day, 6); // pack size grows with the days
      if (this.spawnedTonight < want && this.list.length < want && Math.random() < dt * 0.55) {
        this.spawnOne(day);
        this.spawnedTonight++;
      }
    }
    const fires = this.world.campfires();
    for (let i = this.list.length - 1; i >= 0; i--) {
      const w = this.list[i];
      w.flash = Math.max(0, w.flash - dt);
      w.attackCd = Math.max(0, w.attackCd - dt);
      w.x += (w.kx ?? 0) * dt;
      w.y += (w.ky ?? 0) * dt;
      w.kx = (w.kx ?? 0) * 0.86;
      w.ky = (w.ky ?? 0) * 0.86;
      const dx = player.x - w.x;
      const dy = player.y - w.y;
      const dist = Math.hypot(dx, dy) || 1;
      // Fire fear: a lit campfire pushes wolves back out of its glow.
      let fx = 0;
      let fy = 0;
      for (const f of fires) {
        const c = this.world.center(f.tx, f.ty);
        const fd = Math.hypot(c.x - w.x, c.y - w.y);
        if (fd < CONFIG.WOLF_FEAR_OF_FIRE) {
          const push = (CONFIG.WOLF_FEAR_OF_FIRE - fd) / CONFIG.WOLF_FEAR_OF_FIRE;
          fx += ((w.x - c.x) / (fd || 1)) * push;
          fy += ((w.y - c.y) / (fd || 1)) * push;
        }
      }
      const fear = Math.hypot(fx, fy);
      if (!isNight) {
        // Dawn: the pack melts back into the forest and is gone.
        w.x += (w.x - player.x) / dist * CONFIG.WOLF_SPEED * 0.7 * dt;
        w.y += (w.y - player.y) / dist * CONFIG.WOLF_SPEED * 0.7 * dt;
        if (dist > 900) this.list.splice(i, 1);
        continue;
      }
      if (fear > 0.6) {
        w.x += (fx / fear) * CONFIG.WOLF_SPEED * 0.8 * dt;
        w.y += (fy / fear) * CONFIG.WOLF_SPEED * 0.8 * dt;
      } else if (player.alive) {
        w.x += (dx / dist) * CONFIG.WOLF_SPEED * dt;
        w.y += (dy / dist) * CONFIG.WOLF_SPEED * dt;
      }
      w.face = Math.atan2(dy, dx);
      w.walkPhase += dt * 10;
      // Bite when close; chew a wall instead when one blocks the way.
      if (player.alive && dist < 34 && w.attackCd <= 0) {
        w.attackCd = CONFIG.WOLF_ATTACK_SECONDS;
        player.hurt(CONFIG.WOLF_DAMAGE);
        sounds.wolfBite();
        messages.push({ text: `-${CONFIG.WOLF_DAMAGE} HP`, x: player.x, y: player.y - 26, ttl: 1, color: '#ff6b6b' });
      }
      const { tx, ty } = this.world.tileOf(w.x, w.y);
      const wall = this.world.structureAt(tx, ty);
      if (wall && wall.kind === 'wall' && w.attackCd <= 0) {
        w.attackCd = CONFIG.WOLF_ATTACK_SECONDS;
        wall.hp -= 12;
        sounds.chop();
        if (wall.hp <= 0) this.world.removeStructure(wall);
      }
      if (w.hp <= 0) {
        this.list.splice(i, 1);
        this.deaths++;
      }
    }
  }

  spawnOne(day) {
    const edge = Math.floor(Math.random() * 4);
    const m = 2;
    let tx;
    let ty;
    if (edge === 0) { tx = m; ty = 2 + Math.floor(Math.random() * (this.world.size - 4)); }
    else if (edge === 1) { tx = this.world.size - 1 - m; ty = 2 + Math.floor(Math.random() * (this.world.size - 4)); }
    else if (edge === 2) { ty = m; tx = 2 + Math.floor(Math.random() * (this.world.size - 4)); }
    else { ty = this.world.size - 1 - m; tx = 2 + Math.floor(Math.random() * (this.world.size - 4)); }
    const c = this.world.center(tx, ty);
    this.list.push({
      x: c.x, y: c.y,
      hp: CONFIG.WOLF_HEALTH + (day - 1) * 8,
      maxHp: CONFIG.WOLF_HEALTH + (day - 1) * 8,
      face: 0, walkPhase: Math.random() * 6,
      attackCd: 0, flash: 0, kx: 0, ky: 0,
      shade: 0.75 + Math.random() * 0.25,
    });
  }

  // The nearest wolf within `range` of a point, for the axe to hit.
  nearest(x, y, range) {
    let best = null;
    let bestD = range;
    for (const w of this.list) {
      const d = Math.hypot(w.x - x, w.y - y);
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    return best ? { kind: 'wolf', wolf: best, x: best.x, y: best.y, dist: bestD } : null;
  }
}
