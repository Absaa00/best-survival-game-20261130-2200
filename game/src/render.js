// Emberfall — everything the eye sees.
// Canvas 2D, drawn in layers: terrain, resource nodes, structures, wolves,
// the player, floating messages, then the night-darkness overlay with
// campfire and torch light cut out of it, then the HUD. All art is drawn
// shapes — no image files, no network.

import { CONFIG, ITEM_DEFS, BUILD_DEFS } from './config.js';
import { TERRAIN } from './world.js';

const TERRAIN_COLORS = {
  [TERRAIN.GRASS]: ['#5d8a43', '#547e3c', '#67994d'],
  [TERRAIN.FOREST]: ['#3f6b2f', '#385f2a', '#477636'],
  [TERRAIN.SAND]: ['#d9c27a', '#d2ba6e', '#e0cb85'],
  [TERRAIN.WATER]: ['#2f6f8f', '#2a6583', '#357a9c'],
  [TERRAIN.ROCKFLOOR]: ['#8a8d84', '#82857c', '#93968c'],
};

// Sky tint by time of day: 0.0 dawn, 0.12..0.55 day, 0.55..0.68 dusk, else night.
export function skyState(t) {
  if (t < 0.12) return { name: 'Dawn', dark: 0.25, tint: 'rgba(255,170,90,0.10)' };
  if (t < 0.55) return { name: 'Day', dark: 0.0, tint: 'rgba(255,240,180,0.05)' };
  if (t < 0.68) return { name: 'Dusk', dark: 0.3, tint: 'rgba(255,110,60,0.16)' };
  return { name: 'Night', dark: 0.62, tint: 'rgba(20,30,90,0.20)' };
}

export function drawWorld(ctx, game, cam) {
  const { world, player, wolves, time } = game;
  const T = CONFIG.TILE;
  const x0 = Math.max(0, Math.floor(cam.x / T));
  const y0 = Math.max(0, Math.floor(cam.y / T));
  const x1 = Math.min(world.size - 1, Math.ceil((cam.x + cam.w) / T));
  const y1 = Math.min(world.size - 1, Math.ceil((cam.y + cam.h) / T));
  // Terrain tiles with a little per-tile shade so the ground reads by hand.
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const colors = TERRAIN_COLORS[world.terrain[ty][tx]];
      const shade = colors[(tx * 7 + ty * 13) % 3];
      ctx.fillStyle = shade;
      ctx.fillRect(tx * T - cam.x, ty * T - cam.y, T + 1, T + 1);
      if (world.terrain[ty][tx] === TERRAIN.WATER) {
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1.5;
        const wob = Math.sin(time * 1.4 + tx * 1.7 + ty * 2.3) * 3;
        ctx.beginPath();
        ctx.moveTo(tx * T + 8 - cam.x, ty * T + 16 + wob - cam.y);
        ctx.lineTo(tx * T + 34 - cam.x, ty * T + 16 + wob - cam.y);
        ctx.moveTo(tx * T + 14 - cam.x, ty * T + 34 - wob - cam.y);
        ctx.lineTo(tx * T + 40 - cam.x, ty * T + 34 - wob - cam.y);
        ctx.stroke();
      }
    }
  }
  // Tall grass tufts, some of them fiber grass (pale gold).
  for (const g of world.grassTufts) {
    const gx = g.tx * T + g.ox - cam.x;
    const gy = g.ty * T + g.oy - cam.y;
    if (gx < -20 || gy < -20 || gx > cam.w + 20 || gy > cam.h + 20) continue;
    ctx.strokeStyle = g.fiber ? '#d8c25e' : 'rgba(40,90,30,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) {
      ctx.moveTo(gx + i * 4, gy);
      ctx.lineTo(gx + i * 5, gy - g.h);
    }
    ctx.stroke();
  }
  // Berry bushes: round green shrub, red dots while berries remain.
  for (const b of world.bushes) {
    const c = world.center(b.tx, b.ty);
    const x = c.x - cam.x;
    const y = c.y - cam.y;
    ctx.fillStyle = '#2f5d23';
    ctx.beginPath(); ctx.arc(x, y, 20, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#3f7a2e';
    ctx.beginPath(); ctx.arc(x - 6, y - 6, 12, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#e5486f';
    for (let i = 0; i < b.berries; i++) {
      const a = i * 2.1 + 0.5;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * 11, y + Math.sin(a) * 9 - 2, 3.4, 0, 6.29); ctx.fill();
    }
  }
  // Rocks: grey polygons with a bright edge.
  for (const r of world.rocks) {
    const c = world.center(r.tx, r.ty);
    const x = c.x - cam.x;
    const y = c.y - cam.y;
    ctx.fillStyle = '#7e8288';
    ctx.beginPath();
    ctx.moveTo(x - 18, y + 10); ctx.lineTo(x - 10, y - 14); ctx.lineTo(x + 12, y - 12);
    ctx.lineTo(x + 18, y + 8); ctx.lineTo(x, y + 15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a7adb4';
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 14); ctx.lineTo(x + 12, y - 12); ctx.lineTo(x + 4, y + 2); ctx.lineTo(x - 8, y + 2);
    ctx.closePath(); ctx.fill();
  }
  drawStructures(ctx, game, cam);
  drawWolves(ctx, game, cam);
  drawPlayer(ctx, game, cam);
  drawMessages(ctx, game, cam);
}

function drawStructures(ctx, game, cam) {
  const { world, time } = game;
  const T = CONFIG.TILE;
  for (const s of world.structures) {
    const c = world.center(s.tx, s.ty);
    const x = c.x - cam.x;
    const y = c.y - cam.y;
    if (s.kind === 'wall') {
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(x - 22, y - 14, 44, 28);
      ctx.fillStyle = '#a9743c';
      ctx.fillRect(x - 22, y - 14, 44, 7);
      ctx.strokeStyle = '#5f3d1c';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(x + i * 14, y - 14); ctx.lineTo(x + i * 14, y + 14); ctx.stroke();
      }
      // Damage shows as cracks: the bar above a hurt wall.
      if (s.hp < CONFIG.WALL_MAX_HEALTH) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(x - 20, y - 24, 40, 5);
        ctx.fillStyle = '#ffcf5e';
        ctx.fillRect(x - 20, y - 24, 40 * (s.hp / CONFIG.WALL_MAX_HEALTH), 5);
      }
    } else if (s.kind === 'campfire') {
      ctx.fillStyle = '#6b6f75';
      ctx.beginPath(); ctx.arc(x, y + 6, 17, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#4a4d52';
      ctx.beginPath(); ctx.arc(x, y + 6, 11, 0, 6.29); ctx.fill();
      const fl = 1 + Math.sin(time * 9 + s.tx) * 0.18;
      ctx.fillStyle = '#ff8c2f';
      ctx.beginPath();
      ctx.moveTo(x - 9, y + 6);
      ctx.quadraticCurveTo(x - 4, y - 22 * fl, x, y - 8);
      ctx.quadraticCurveTo(x + 5, y - 24 * fl, x + 9, y + 6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.moveTo(x - 5, y + 6);
      ctx.quadraticCurveTo(x - 2, y - 12 * fl, x, y - 4);
      ctx.quadraticCurveTo(x + 3, y - 13 * fl, x + 5, y + 6);
      ctx.closePath(); ctx.fill();
      // crossed logs
      ctx.strokeStyle = '#5a3a1c';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x - 12, y + 10); ctx.lineTo(x + 12, y + 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 12, y + 10); ctx.lineTo(x - 12, y + 2); ctx.stroke();
    } else if (s.kind === 'torch') {
      ctx.strokeStyle = '#5a3a1c';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.lineTo(x, y - 6); ctx.stroke();
      const fl = 1 + Math.sin(time * 11 + s.ty) * 0.2;
      ctx.fillStyle = '#ffb02e';
      ctx.beginPath(); ctx.ellipse(x, y - 10, 5, 8 * fl, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath(); ctx.ellipse(x, y - 8, 2.6, 4.5 * fl, 0, 0, 6.29); ctx.fill();
    }
  }
  // Trees after structures so canopies overlap walls naturally.
  for (const t of world.trees) {
    const c = world.center(t.tx, t.ty);
    const x = c.x - cam.x;
    const y = c.y - cam.y;
    const sway = Math.sin(time * 0.9 + t.sway) * 2;
    ctx.fillStyle = '#5a3a1c';
    ctx.fillRect(x - 3, y + 2, 6, 16);
    ctx.fillStyle = '#2c5c22';
    ctx.beginPath(); ctx.arc(x + sway, y - 8, 19, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#3a7a2c';
    ctx.beginPath(); ctx.arc(x - 7 + sway, y - 2, 12, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 8 + sway, y - 4, 11, 0, 6.29); ctx.fill();
  }
}

function drawWolves(ctx, game, cam) {
  for (const w of game.wolves.list) {
    const x = w.x - cam.x;
    const y = w.y - cam.y;
    const bob = Math.sin(w.walkPhase) * 2;
    ctx.save();
    ctx.translate(x, y + bob * 0.4);
    ctx.rotate(Math.sin(w.walkPhase) * 0.05);
    ctx.fillStyle = w.flash > 0 ? '#e8e8e8' : `rgb(${Math.floor(112 * w.shade)},${Math.floor(112 * w.shade)},${Math.floor(124 * w.shade)})`;
    // body, head, ears, tail
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 10, 0, 0, 6.29); ctx.fill();
    const hx = Math.cos(w.face) * 17;
    const hy = Math.sin(w.face) * 17;
    ctx.beginPath(); ctx.arc(hx, hy, 9, 0, 6.29); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - 4, hy - 7); ctx.lineTo(hx - 7, hy - 14); ctx.lineTo(hx, hy - 8);
    ctx.moveTo(hx + 4, hy - 7); ctx.lineTo(hx + 7, hy - 14); ctx.lineTo(hx, hy - 8);
    ctx.fill();
    ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-26, -6 + bob); ctx.lineTo(-24, 4); ctx.closePath(); ctx.fill();
    // legs
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 3;
    const lp = Math.sin(w.walkPhase) * 4;
    ctx.beginPath();
    ctx.moveTo(-9, 7); ctx.lineTo(-9 + lp, 14);
    ctx.moveTo(9, 7); ctx.lineTo(9 - lp, 14);
    ctx.stroke();
    // eyes: red at night, amber by day
    ctx.fillStyle = game.isNight ? '#ff4040' : '#ffb020';
    ctx.beginPath(); ctx.arc(hx + Math.cos(w.face) * 4 - 2, hy - 3, 2.3, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(hx + Math.cos(w.face) * 4 + 3, hy - 3, 2.3, 0, 6.29); ctx.fill();
    ctx.restore();
    if (w.hp < w.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - 16, y - 26, 32, 4);
      ctx.fillStyle = '#ff5a5a';
      ctx.fillRect(x - 16, y - 26, 32 * (w.hp / w.maxHp), 4);
    }
  }
}

function drawPlayer(ctx, game, cam) {
  const p = game.player;
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  const bob = p.moving ? Math.sin(p.stepPhase) * 2 : 0;
  ctx.save();
  ctx.translate(x, y + bob * 0.3);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 13, 13, 5, 0, 0, 6.29); ctx.fill();
  // legs
  const lp = p.moving ? Math.sin(p.stepPhase) * 5 : 0;
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-4, 2); ctx.lineTo(-4 + lp, 12);
  ctx.moveTo(4, 2); ctx.lineTo(4 - lp, 12);
  ctx.stroke();
  // body: green tunic, head, hair
  ctx.fillStyle = '#3f7a44';
  ctx.beginPath(); ctx.ellipse(0, -2, 11, 12, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(0, -17, 8.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#5a3a1c';
  ctx.beginPath(); ctx.arc(0, -19, 8.5, Math.PI, 0); ctx.fill();
  // the axe, swinging on a click
  const swingT = p.swing > 0 ? 1 - p.swing / CONFIG.AXE_SWING_SECONDS : 0;
  const baseA = Math.atan2(p.dirY, p.dirX);
  const ang = p.swing > 0 ? baseA - 1.2 + swingT * 2.4 : baseA - 0.5;
  ctx.save();
  ctx.rotate(ang);
  ctx.strokeStyle = '#7a4a22';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(26, 0); ctx.stroke();
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath(); ctx.moveTo(24, -6); ctx.lineTo(32, 0); ctx.lineTo(24, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
  // facing eye
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(Math.cos(baseA) * 4, -17 + Math.sin(baseA) * 3, 1.6, 0, 6.29); ctx.fill();
  ctx.restore();
  // build ghost: where the chosen building would land
  if (p.buildMode && p.alive) {
    const gx = game.input.mouseX + cam.x;
    const gy = game.input.mouseY + cam.y;
    const { tx, ty } = game.world.tileOf(gx, gy);
    const ok = game.world.buildable(tx, ty, p.x, p.y);
    const c = game.world.center(tx, ty);
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = ok ? '#7dff8a' : '#ff6b6b';
    if (p.buildMode === 'wall') ctx.fillRect(c.x - 22 - cam.x, c.y - 14 - cam.y, 44, 28);
    else {
      ctx.beginPath(); ctx.arc(c.x - cam.x, c.y - cam.y, 16, 0, 6.29); ctx.fill();
    }
    ctx.restore();
  }
}

function drawMessages(ctx, game, cam) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  for (const m of game.messages) {
    ctx.globalAlpha = Math.min(1, m.ttl);
    ctx.fillStyle = m.color;
    ctx.fillText(m.text, m.x - cam.x, m.y - cam.y);
  }
  ctx.globalAlpha = 1;
}

// Night darkness with warm holes cut where the fires burn.
// The darkness lives on its own offscreen layer: the holes are punched
// out of that layer (destination-out) so the terrain beneath stays intact,
// and the layer is then drawn over the world. Punching holes straight
// into the main canvas would erase the terrain itself.
let darkLayer = null;
let darkLayerW = 0;
let darkLayerH = 0;

export function drawNight(ctx, game, cam) {
  const sky = skyState(game.dayT);
  if (sky.dark <= 0.01) return;
  if (!darkLayer || darkLayerW !== cam.w || darkLayerH !== cam.h) {
    darkLayer = document.createElement('canvas');
    darkLayer.width = cam.w;
    darkLayer.height = cam.h;
    darkLayerW = cam.w;
    darkLayerH = cam.h;
  }
  const d = darkLayer.getContext('2d');
  d.clearRect(0, 0, cam.w, cam.h);
  d.fillStyle = `rgba(8,12,34,${sky.dark})`;
  d.fillRect(0, 0, cam.w, cam.h);
  d.globalCompositeOperation = 'destination-out';
  const holes = [];
  for (const f of game.world.campfires()) {
    const c = game.world.center(f.tx, f.ty);
    holes.push({ x: c.x - cam.x, y: c.y - cam.y, r: CONFIG.CAMPFIRE_LIGHT_RADIUS });
  }
  for (const s of game.world.structures) {
    if (s.kind !== 'torch') continue;
    const c = game.world.center(s.tx, s.ty);
    holes.push({ x: c.x - cam.x, y: c.y - cam.y, r: CONFIG.TORCH_LIGHT_RADIUS });
  }
  // The player always carries a little light of their own.
  holes.push({ x: game.player.x - cam.x, y: game.player.y - cam.y, r: 90 });
  for (const h of holes) {
    const g = d.createRadialGradient(h.x, h.y, 8, h.x, h.y, h.r);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = g;
    d.beginPath(); d.arc(h.x, h.y, h.r, 0, 6.29); d.fill();
  }
  d.globalCompositeOperation = 'source-over';
  ctx.drawImage(darkLayer, 0, 0);
  // Warm tint around each fire, drawn additively over the dark.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of game.world.campfires()) {
    const c = game.world.center(f.tx, f.ty);
    const flick = 1 + Math.sin(game.time * 7 + f.tx * 3) * 0.08;
    const r = CONFIG.CAMPFIRE_LIGHT_RADIUS * 0.6 * flick;
    const g = ctx.createRadialGradient(c.x - cam.x, c.y - cam.y, 10, c.x - cam.x, c.y - cam.y, r);
    g.addColorStop(0, 'rgba(255,150,50,0.12)');
    g.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(c.x - cam.x, c.y - cam.y, r, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

// Flames burn above the night overlay: the fire itself must read bright
// even when the world around it is dark, so the campfire and torches are
// redrawn here after drawNight. Called from the main draw after drawNight.
export function drawFireTops(ctx, game, cam) {
  const { world, time } = game;
  for (const s of world.structures) {
    const c = world.center(s.tx, s.ty);
    const x = c.x - cam.x;
    const y = c.y - cam.y;
    if (x < -40 || y < -40 || x > cam.w + 40 || y > cam.h + 40) continue;
    if (s.kind === 'campfire') {
      const fl = 1 + Math.sin(time * 9 + s.tx) * 0.18;
      ctx.fillStyle = '#ff8c2f';
      ctx.beginPath();
      ctx.moveTo(x - 9, y + 6);
      ctx.quadraticCurveTo(x - 4, y - 22 * fl, x, y - 8);
      ctx.quadraticCurveTo(x + 5, y - 24 * fl, x + 9, y + 6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.moveTo(x - 5, y + 6);
      ctx.quadraticCurveTo(x - 2, y - 12 * fl, x, y - 4);
      ctx.quadraticCurveTo(x + 3, y - 13 * fl, x + 5, y + 6);
      ctx.closePath(); ctx.fill();
    } else if (s.kind === 'torch') {
      const fl = 1 + Math.sin(time * 11 + s.ty) * 0.2;
      ctx.fillStyle = '#ffb02e';
      ctx.beginPath(); ctx.ellipse(x, y - 10, 5, 8 * fl, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath(); ctx.ellipse(x, y - 8, 2.6, 4.5 * fl, 0, 0, 6.29); ctx.fill();
    }
  }
}

// ---- HUD -----------------------------------------------------------------

export function drawHUD(ctx, game) {
  const p = game.player;
  const W = game.view.w;
  const H = game.view.h;
  const sky = skyState(game.dayT);
  // Top bar: day + phase + wolves + score.
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.fillRect(0, 0, W, 46);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(`Day ${game.day} — ${sky.name}`, 16, 30);
  ctx.fillStyle = '#cfe3ff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`Wolves slain: ${game.kills}   Structures: ${game.world.structures.length}`, 220, 29);
  // Time dial: a small sun/moon arc showing where the day is, with a short
  // phase label that always fits inside the bar.
  const phaseLabel = { Dawn: 'Dawn — a new day', Day: 'Daylight — gather', Dusk: 'Dusk — build fast', Night: 'Night — stay near fire' }[sky.name];
  const dx = W - 268;
  const dy = 23;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(dx, dy, 15, Math.PI, 0); ctx.stroke();
  const a = Math.PI + game.dayT * Math.PI;
  ctx.fillStyle = game.isNight ? '#dfe6ff' : '#ffd23e';
  ctx.beginPath(); ctx.arc(dx + Math.cos(a) * 15, dy - Math.sin(game.dayT * Math.PI) * 15, 6, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#cfe3ff';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(phaseLabel, dx + 26, 28);
  // Health + hunger bars, bottom left.
  bar(ctx, 16, H - 64, 230, 18, p.health / CONFIG.PLAYER_MAX_HEALTH, '#e5484d', '#3a0d0d', `Health ${Math.ceil(p.health)}`);
  bar(ctx, 16, H - 38, 230, 18, p.hunger / CONFIG.PLAYER_MAX_HUNGER, '#ff9f2e', '#3a2405', `Hunger ${Math.ceil(p.hunger)}`);
  // Inventory hotbar, bottom centre: six slots with counts. Kept clear of
  // the build buttons on the right by starting at a fixed left edge.
  const items = ['wood', 'stone', 'berry', 'fiber', 'meat', 'cooked'];
  const slot = 48;
  const gap = 5;
  let ix = 280;
  const iy = H - 64;
  ctx.textAlign = 'center';
  items.forEach((key, i) => {
    const def = ITEM_DEFS[key];
    const selected = game.player.selected === key;
    ctx.fillStyle = selected ? 'rgba(255,210,122,0.9)' : 'rgba(10,14,20,0.72)';
    ctx.fillRect(ix, iy, slot, 54);
    ctx.strokeStyle = selected ? '#ffd27a' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.strokeRect(ix + 1, iy + 1, slot - 2, 52);
    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.arc(ix + slot / 2, iy + 20, 10, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(String(p.inv[key] ?? 0), ix + slot / 2, iy + 44);
    ctx.fillStyle = '#cfe3ff';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(def.key, ix + slot / 2, iy + 12);
    ix += slot + gap;
  });
  // Build buttons, bottom right: three fixed-width buttons that end at the
  // screen's right edge and never reach the hotbar.
  const builds = ['campfire', 'wall', 'torch'];
  let bx = W - 16;
  ctx.textAlign = 'right';
  builds.forEach((kind) => {
    const def = BUILD_DEFS[kind];
    const cost = Object.entries(def.cost).map(([i, n]) => `${n} ${i}`).join(' + ');
    const active = p.buildMode === kind;
    const afford = p.canAfford(def.cost);
    ctx.fillStyle = active ? 'rgba(255,210,122,0.92)' : 'rgba(10,14,20,0.72)';
    const bw = 210;
    ctx.fillRect(bx - bw, H - 64, bw, 54);
    ctx.strokeStyle = active ? '#ffd27a' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = active ? 2.5 : 1.5;
    ctx.strokeRect(bx - bw + 1, H - 63, bw - 2, 52);
    ctx.fillStyle = active ? '#201505' : (afford ? '#ffe9b0' : '#8a8f96');
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`${def.key} ${def.name} — ${cost}`, bx - 10, H - 44);
    ctx.fillStyle = active ? '#4a3410' : '#9fb2c8';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(def.blurb, bx - 10, H - 26);
    bx -= bw + 8;
  });
  // Hint line under the top bar, first minute only.
  if (game.time < 14 && !game.shotMode) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('WASD move · Click to chop / mine / pick / fight · E eat berry · F cook at fire · C campfire · V wall · T torch · M mute', W / 2, 68);
  }
  // Title + game-over overlays.
  if (game.state === 'over') {
    ctx.fillStyle = 'rgba(8,10,16,0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('The Long Night took you', W / 2, H / 2 - 60);
    ctx.fillStyle = '#fff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(`You survived ${game.day - 1} day${game.day - 1 === 1 ? '' : 's'} · ${game.kills} wolves slain · ${game.world.structures.length} structures built`, W / 2, H / 2 - 8);
    ctx.fillStyle = '#cfe3ff';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Press R to try again — a new island grows every run', W / 2, H / 2 + 34);
  }
  if (game.state === 'title') {
    ctx.fillStyle = 'rgba(8,10,16,0.45)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('EMBERFALL', W / 2, H / 2 - 90);
    ctx.fillStyle = '#fff';
    ctx.font = '21px system-ui, sans-serif';
    ctx.fillText('Survive the long night. Gather by day, build by dusk, hold the fire after dark.', W / 2, H / 2 - 48);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText('Click or press Enter to begin', W / 2, H / 2 + 6);
    ctx.fillStyle = '#cfe3ff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('WASD move · Click chop / mine / fight · E eat · F cook · C campfire · V wall · T torch', W / 2, H / 2 + 40);
  }
  // Feed: the last few event lines, top left under the bar.
  ctx.textAlign = 'left';
  ctx.font = '14px system-ui, sans-serif';
  game.feed.slice(-4).forEach((line, i) => {
    ctx.globalAlpha = 0.95 - i * 0.18;
    ctx.fillStyle = '#fff';
    ctx.fillText(line, 16, 72 + i * 20);
  });
  ctx.globalAlpha = 1;
}

function bar(ctx, x, y, w, h, frac, color, bg, label) {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + 13);
}
