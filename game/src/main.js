// Crashyard main: the game loop, mouse input, the star goal, bombs and effects.
// It wires the Verlet world, the part factories, the presets, the renderer,
// the sound effects and the toolbar together. Shot mode (?shot=tower|bridge|car|
// collapse) builds a fixed scene on load so screenshots show the game mid-play.

import { World } from './physics.js';
import { makeBlock, makeBeam, makeBall, makeWheel, makeRope, makeBomb, disposePart } from './parts.js';
import { buildPreset } from './presets.js';
import { drawScene } from './render.js';
import { SoundFX } from './audio.js';
import { wireUI } from './ui.js';

const W = 1280, H = 720, GROUND_Y = 680;
const STAR_SPOTS = [
  { x: 1050, y: 560 }, { x: 230, y: 560 }, { x: 640, y: 480 }, { x: 980, y: 600 },
];

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const world = new World(W, H, GROUND_Y);
const sfx = new SoundFX();
const parts = [];
const effects = [];

const state = {
  tool: 'block',
  score: 0,
  breaks: 0,
  paused: false,
  starIndex: 0,
  star: { ...STAR_SPOTS[0] },
  starCooldown: 0,
  mouse: { x: 0, y: 0 },
  drag: null,      // {x1,y1,x2,y2,shift} while drawing block/beam/rope
  grabbed: null,   // particle held by the grab tool
  lastGrab: { x: 0, y: 0 },
  lastCrack: 0,
  lastThud: 0,
  fps: 60,
};

function burstSparks(x, y, n, color = '#ffb13d') {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 2 + Math.random() * 6;
    effects.push({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, life: 1, color });
  }
}
function dustPuff(x, y, n = 6) {
  for (let i = 0; i < n; i++) {
    effects.push({
      kind: 'dust', x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 1.5, vy: -Math.random() * 0.8, life: 0.9, size: 4 + Math.random() * 7,
    });
  }
}
function confettiBurst(x, y) {
  const colors = ['#ffd34d', '#e8442e', '#3fa7ff', '#5da244', '#c86bff'];
  for (let i = 0; i < 60; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const s = 3 + Math.random() * 6;
    effects.push({
      kind: 'confetti', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
      life: 1, color: colors[i % colors.length],
    });
  }
}

world.onBreak = (stick, x, y) => {
  state.breaks++;
  burstSparks(x, y, 8, stick.material === 'steel' ? '#c8d4e0' : '#ffb13d');
  dustPuff(x, y, 3);
  const now = performance.now();
  if (now - state.lastCrack > 90) { state.lastCrack = now; sfx.crack(); }
};
world.onImpact = (p, speed) => {
  const now = performance.now();
  if (speed > 9 && now - state.lastThud > 120) {
    state.lastThud = now;
    sfx.thud(Math.min(1, speed / 18));
    if (speed > 12) dustPuff(p.x, GROUND_Y - 4, 4);
  }
};

function addPart(part) { parts.push(part); return part; }

function clearAll() {
  for (const part of [...parts]) disposePart(world, part);
  parts.length = 0;
  effects.length = 0;
  state.breaks = 0;
  state.starIndex = 0;
  state.star = { ...STAR_SPOTS[0] };
}

function loadPreset(name) {
  clearAll();
  buildPreset(world, parts, name);
}

function detonateBomb(part) {
  const p = part.particles[0];
  world.explode(p.x, p.y, 190, 15);
  effects.push({ kind: 'ring', x: p.x, y: p.y, size: 10, life: 1 });
  burstSparks(p.x, p.y, 26, '#ff7a3d');
  burstSparks(p.x, p.y, 14, '#ffd34d');
  dustPuff(p.x, p.y, 10);
  sfx.boom();
  disposePart(world, part);
  const i = parts.indexOf(part);
  if (i !== -1) parts.splice(i, 1);
}

function checkStar() {
  if (state.starCooldown > 0) { state.starCooldown--; return; }
  for (const p of world.particles) {
    if (p.pinned) continue;
    const d = Math.hypot(p.x - state.star.x, p.y - state.star.y);
    if (d < 50) {
      state.score += 100;
      confettiBurst(state.star.x, state.star.y);
      sfx.ding();
      ui.toast('⭐ STAR SMASHED! +100 — it popped up somewhere new!');
      state.starIndex = (state.starIndex + 1) % STAR_SPOTS.length;
      state.star = { ...STAR_SPOTS[state.starIndex] };
      state.starCooldown = 90;
      break;
    }
  }
}

function tickBombs() {
  for (const part of [...parts]) {
    if (part.type !== 'bomb') continue;
    part.fuse--;
    if (part.fuse <= 0) detonateBomb(part);
  }
}

function updateEffects() {
  for (const e of effects) {
    e.x += e.vx ?? 0;
    e.y += e.vy ?? 0;
    if (e.kind === 'spark') { e.vy += 0.25; e.life -= 0.06; }
    else if (e.kind === 'dust') { e.vy -= 0.02; e.life -= 0.03; e.size += 0.4; }
    else if (e.kind === 'confetti') { e.vy += 0.18; e.vx *= 0.99; e.rot += e.vr; e.life -= 0.012; }
    else if (e.kind === 'ring') { e.size += 9; e.life -= 0.07; }
  }
  for (let i = effects.length - 1; i >= 0; i--) {
    if (effects[i].life <= 0) effects.splice(i, 1);
  }
}

// ---- mouse input ----
function toWorld(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * W,
    y: ((e.clientY - rect.top) / rect.height) * H,
  };
}
function nearestParticle(x, y, maxD) {
  let best = null, bestD = maxD;
  for (const p of world.particles) {
    if (p.pinned) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
function eraseAt(x, y) {
  let removed = false;
  for (const part of [...parts]) {
    const hit = part.particles.some((p) => Math.hypot(p.x - x, p.y - y) < 30);
    if (hit) {
      disposePart(world, part);
      parts.splice(parts.indexOf(part), 1);
      removed = true;
    }
  }
  if (removed) { dustPuff(x, y, 5); sfx.pop(); }
}

canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  canvas.setPointerCapture(e.pointerId);
  const { x, y } = toWorld(e);
  state.mouse = { x, y };
  if (state.tool === 'grab') {
    const p = nearestParticle(x, y, 46);
    if (p) { state.grabbed = p; p.pinned = true; state.lastGrab = { x, y }; }
  } else if (state.tool === 'eraser') {
    eraseAt(x, y);
    state.drag = { erase: true };
  } else if (state.tool === 'ball') {
    addPart(makeBall(world, x, y, e.shiftKey ? 24 : 16));
    sfx.pop();
  } else if (state.tool === 'wheel') {
    addPart(makeWheel(world, x, y, e.shiftKey ? 36 : 26));
    sfx.pop();
  } else if (state.tool === 'bomb') {
    addPart(makeBomb(world, x, y));
    sfx.pop();
  } else {
    state.drag = { x1: x, y1: y, x2: x, y2: y, shift: e.shiftKey };
  }
});

canvas.addEventListener('pointermove', (e) => {
  const { x, y } = toWorld(e);
  const dx = x - state.lastGrab.x, dy = y - state.lastGrab.y;
  state.lastGrab = { x, y };
  state.mouse = { x, y };
  if (state.grabbed) {
    state.grabbed.x = x; state.grabbed.y = y;
    state.grabbed.px = x - dx; state.grabbed.py = y - dy;
  } else if (state.drag) {
    if (state.drag.erase) eraseAt(x, y);
    else { state.drag.x2 = x; state.drag.y2 = y; }
  }
});

function endDrag() {
  if (state.grabbed) {
    state.grabbed.pinned = false;
    state.grabbed = null;
    return;
  }
  const d = state.drag;
  state.drag = null;
  if (!d || d.erase) return;
  const dx = d.x2 - d.x1, dy = d.y2 - d.y1;
  const len = Math.hypot(dx, dy);
  if (state.tool === 'block') {
    const w = Math.abs(dx), h = Math.abs(dy);
    if (w < 24 || h < 18) return;
    addPart(makeBlock(world, d.x1 + dx / 2, d.y1 + dy / 2, w, h, d.shift ? 'steel' : 'wood'));
    sfx.pop();
  } else if (state.tool === 'beam') {
    if (len < 30) return;
    addPart(makeBeam(world, d.x1, d.y1, d.x2, d.y2, d.shift ? 'steel' : 'wood'));
    sfx.pop();
  } else if (state.tool === 'rope') {
    if (len < 40) return;
    addPart(makeRope(world, d.x1, d.y1, d.x2, d.y2));
    sfx.pop();
  }
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

// ---- public game handle for the toolbar ----
const game = {
  setTool(tool) { state.tool = tool; },
  loadPreset,
  clearAll,
  togglePause() { state.paused = !state.paused; return state.paused; },
  toggleSound() { sfx.enabled = !sfx.enabled; return sfx.enabled; },
  setGravity(mult) { world.gravity = 0.35 * mult; },
  bombAtCursor() {
    addPart(makeBomb(world, state.mouse.x || 640, state.mouse.y || 300));
    sfx.pop();
  },
};
const ui = wireUI(game);

// Probe handle: lets automated playtests read the live state without touching the DOM.
window.__crashyard = {
  get score() { return state.score; },
  get parts() { return parts.filter((p) => !p.dead).length; },
  get breaks() { return state.breaks; },
  get particles() { return world.particles.length; },
  get paused() { return state.paused; },
  // Debug/verification handle: rounded particle positions, grouped by part.
  positions: () => parts.filter((p) => !p.dead).map((part) => ({
    type: part.type,
    pts: part.particles.map((p) => [Math.round(p.x), Math.round(p.y)]),
  })),
  star: () => ({ ...state.star }),
};

// ---- shot mode: fixed scenes for screenshots ----
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot === 'tower') {
  loadPreset('tower');
} else if (shot === 'bridge') {
  loadPreset('bridge');
  const car = addPart(makeWheel(world, 150, 520, 26));
  car.particles[0].kick(4, -1);
} else if (shot === 'car') {
  loadPreset('car');
  // Shove the whole car, wheels and chassis together, so it rolls down the
  // road instead of the hubs dragging a dead weight behind them.
  for (const part of parts) {
    if (part.type === 'wheel' || (part.type === 'block' && part.material === 'steel' && part.w === 150)) {
      for (const p of part.particles) p.kick(4, -0.5);
    }
  }
} else if (shot === 'collapse') {
  loadPreset('tower');
  // Parked beside the tower base, not inside a crate: a bomb dropped inside a
  // block is shoved out by collision before its fuse runs out.
  const bomb = addPart(makeBomb(world, 470, 660));
  bomb.fuse = 30; // blows ~0.5s after load, mid-collapse when the shot lands
  for (const part of parts) {
    if (part.type === 'ball') part.particles[0].kick(2, -2);
  }
} else {
  loadPreset('tower');
}

// ---- main loop ----
let last = performance.now();
let hudTimer = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(100, now - last);
  last = now;
  state.fps = Math.round(1000 / Math.max(1, dt) * 0.9 + state.fps * 0.1);
  if (!state.paused) {
    world.step();
    tickBombs();
    checkStar();
    updateEffects();
  }
  let preview = null;
  if (state.drag && !state.drag.erase) {
    const d = state.drag;
    if (state.tool === 'block') {
      preview = {
        kind: 'block',
        x: Math.min(d.x1, d.x2), y: Math.min(d.y1, d.y2),
        w: Math.abs(d.x2 - d.x1), h: Math.abs(d.y2 - d.y1),
      };
    } else {
      preview = { kind: 'line', x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2 };
    }
  }
  drawScene(ctx, W, H, GROUND_Y, world, parts, effects, state.star, preview, now);
  hudTimer += dt;
  if (hudTimer > 250) {
    hudTimer = 0;
    ui.updateHUD(state.score, parts.filter((p) => !p.dead).length, state.breaks, state.fps);
  }
}
requestAnimationFrame(frame);
