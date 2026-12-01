// Emberfall — the game loop and the wiring between every module.
// Owns the clock (day fraction, day counter, night flag), the camera, the
// click-to-gather/fight/build flow, the feed of event lines, and the title
// and game-over states. Everything else lives in its own file.

import { CONFIG } from './config.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Wolves } from './enemies.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { drawWorld, drawNight, drawFireTops, drawHUD, skyState } from './render.js';
import { applyShot } from './shots.js';
import { hashSeed } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

class Game {
  constructor(seedText) {
    this.view = { w: window.innerWidth, h: window.innerHeight };
    this.world = new World(hashSeed(seedText));
    this.player = new Player(this.world);
    this.wolves = new Wolves(this.world);
    this.input = new Input(canvas);
    this.sounds = new SoundBank();
    this.time = 0; // seconds since the run began
    this.day = 1;
    this.dayT = 0.1; // fraction of the current day: 0 dawn, 1 next dawn
    this.isNight = false;
    this.state = 'title';
    this.shotMode = false;
    this.kills = 0;
    this.killsSeen = 0;
    this.messages = []; // floating world-space popups
    this.feed = ['Welcome to Emberfall — gather wood and stone before dark.'];
    this.cam = { x: 0, y: 0, w: this.view.w, h: this.view.h };
    this.hadNight = false;
    this.announced = '';
  }

  reset(seedText) {
    const fresh = new Game(seedText);
    Object.assign(this, fresh);
    this.input = fresh.input;
  }

  log(line) {
    this.feed.push(line);
    if (this.feed.length > 6) this.feed.shift();
    statusEl.textContent = line;
  }

  // One frame: advance the clock, move, fight, build, then draw.
  frame(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    const p = this.player;
    if (this.state === 'title') {
      if (this.input.clicked || this.input.wasPressed('enter') || this.input.wasPressed(' ')) {
        this.state = 'playing';
        this.sounds.ensure();
        this.sounds.dawn();
      }
      this.draw();
      this.input.endFrame();
      return;
    }
    if (this.state === 'over') {
      if (this.input.wasPressed('r')) this.reset(`emberfall-${Date.now()}`);
      this.draw();
      this.input.endFrame();
      return;
    }
    if (this.shotMode) {
      // A staged shot never advances: the frame is frozen for the camera.
      this.draw();
      this.input.endFrame();
      return;
    }
    // The day turns over: a new dawn, a howl if night just fell.
    const prevT = this.dayT;
    this.dayT += dt / CONFIG.DAY_SECONDS;
    if (this.dayT >= 1) {
      this.dayT -= 1;
      this.day += 1;
      this.log(`Day ${this.day} dawns — the island is yours again.`);
      this.sounds.dawn();
    }
    const wasNight = this.isNight;
    this.isNight = this.dayT >= CONFIG.PHASES.night || this.dayT < CONFIG.PHASES.dawn;
    if (this.isNight && !wasNight) {
      this.log('Night falls — the wolves are coming. Stay near the fire.');
      this.sounds.howl();
    }
    // Keys.
    if (this.input.wasPressed('m')) {
      const muted = this.sounds.toggleMute();
      this.log(muted ? 'Sound muted (M to unmute)' : 'Sound on');
    }
    if (this.input.wasPressed('e')) p.eat('berry', this.messages, this.sounds) || p.eat('cooked', this.messages, this.sounds);
    if (this.input.wasPressed('f')) {
      if (!p.cook(this.world, this.messages, this.sounds)) this.log('No raw meat, or no campfire near enough to cook at.');
    }
    for (const [key, kind] of [['c', 'campfire'], ['v', 'wall'], ['t', 'torch']]) {
      if (this.input.wasPressed(key)) {
        p.buildMode = p.buildMode === kind ? null : kind;
        this.log(p.buildMode ? `Placing ${kind} — click a tile (right-click cancels)` : 'Build cancelled');
      }
    }
    for (const [key, item] of [['1', 'wood'], ['2', 'stone'], ['3', 'berry'], ['4', 'fiber'], ['5', 'meat'], ['6', 'cooked']]) {
      if (this.input.wasPressed(key)) p.selected = item;
    }
    if (this.input.wasPressed('r') && !p.alive) this.reset(`emberfall-${Date.now()}`);
    // Mouse: a click either places a building or swings the axe.
    const click = this.input.clicked;
    if (click) {
      this.sounds.ensure();
      const wx = click.x + this.cam.x;
      const wy = click.y + this.cam.y;
      if (p.buildMode) {
        const { tx, ty } = this.world.tileOf(wx, wy);
        if (this.world.buildable(tx, ty, p.x, p.y)) {
          const ok = p.tryBuild(this.world, this.messages, this.sounds);
          if (typeof ok === 'string') this.log(ok);
          else {
            p.placeBuild(p.buildMode, tx, ty, this.world, this.messages, this.sounds);
            this.log(`${ok.name} built.`);
            p.buildMode = null;
          }
        } else {
          this.log('Cannot build there — pick open ground.');
        }
      } else if (p.startSwing(wx, wy)) {
        // The swing's target is chosen at swing start: nearest wolf first,
        // else the nearest resource node, within axe range.
        const wolf = this.wolves.nearest(wx, wy, CONFIG.AXE_RANGE + 26);
        const node = this.world.nearestNode(p.x, p.y, CONFIG.AXE_RANGE);
        if (wolf && (!node || wolf.dist <= node.dist + 20)) p.swingTarget = wolf;
        else if (node) p.swingTarget = node;
        else p.swingTarget = null;
      }
    }
    // Movement and needs.
    const mv = this.input.moveVector();
    p.move(mv.x, mv.y, dt, this.world);
    p.tickNeeds(dt);
    // The axe hit lands mid-swing.
    const hit = p.updateSwing(dt);
    if (hit) {
      const line = p.resolveHit(hit, this.world, this.wolves, this.messages, this.sounds);
      if (line) this.log(line);
    }
    this.wolves.update(dt, this.day, this.isNight, p, this.messages, this.sounds);
    this.kills = this.wolves.deaths;
    if (!p.alive && this.state !== 'over') {
      this.state = 'over';
      this.log(`You fell on day ${this.day}. Press R to try again.`);
    }
    // Floating messages age out.
    for (let i = this.messages.length - 1; i >= 0; i--) {
      const m = this.messages[i];
      m.ttl -= dt;
      m.y -= 22 * dt;
      if (m.ttl <= 0) this.messages.splice(i, 1);
    }
    // Camera follows the player, clamped to the island.
    const tx = p.x - this.view.w / 2;
    const ty = p.y - this.view.h / 2;
    this.cam.x = Math.max(0, Math.min(this.world.px - this.view.w, tx));
    this.cam.y = Math.max(0, Math.min(this.world.px - this.view.h, ty));
    this.draw();
    this.input.endFrame();
  }

  draw() {
    const W = this.view.w;
    const H = this.view.h;
    ctx.clearRect(0, 0, W, H);
    const sky = skyState(this.dayT);
    ctx.fillStyle = '#1a2b1a';
    ctx.fillRect(0, 0, W, H);
    drawWorld(ctx, this, this.cam);
    drawNight(ctx, this, this.cam);
    drawFireTops(ctx, this, this.cam);
    // A soft sky tint over everything: warm at dusk, cold at night.
    if (this.state !== 'title') {
      ctx.fillStyle = sky.tint;
      ctx.fillRect(0, 0, W, H);
    }
    drawHUD(ctx, this);
  }
}

// ---- boot ---------------------------------------------------------------

fitCanvas();
window.addEventListener('resize', () => {
  fitCanvas();
  game.view.w = window.innerWidth;
  game.view.h = window.innerHeight;
  game.cam.w = game.view.w;
  game.cam.h = game.view.h;
});

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedText = params.get('seed') ?? `emberfall-${Date.now() % 100000}`;
const game = new Game(seedText);
if (shot) applyShot(game, shot);

let last = performance.now();
function loop(now) {
  const dt = (now - last) / 1000;
  last = now;
  game.frame(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
