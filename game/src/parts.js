// Crashyard parts: factories that turn mouse drags and preset calls into particles
// and sticks in the world. Every part keeps its own particle/stick lists so the
// eraser and Clear can remove it cleanly.

import { Particle, Stick } from './physics.js';

let nextId = 1;

function track(world, part, particles, sticks) {
  part.id = nextId++;
  part.particles = particles;
  part.sticks = sticks;
  for (const p of particles) { p.part = part; world.addParticle(p); }
  for (const s of sticks) { s.part = part; world.addStick(s); }
  return part;
}

export function disposePart(world, part) {
  if (part.box) world.removeBox(part.box);
  for (const p of [...part.particles]) world.removeParticle(p);
  for (const s of [...part.sticks]) world.removeStick(s);
  part.dead = true;
}

// A rigid-ish wooden crate: 4 corners, edge sticks and both diagonals.
export function makeBlock(world, x, y, w, h, material = 'wood') {
  const hw = w / 2, hh = h / 2;
  const tl = new Particle(x - hw, y - hh);
  const tr = new Particle(x + hw, y - hh);
  const br = new Particle(x + hw, y + hh);
  const bl = new Particle(x - hw, y + hh);
  const sticks = [
    new Stick(tl, tr, { material }), new Stick(tr, br, { material }),
    new Stick(br, bl, { material }), new Stick(bl, tl, { material }),
    new Stick(tl, br, { material }), new Stick(tr, bl, { material }),
  ];
  const part = track(world, { type: 'block', x, y, w, h, material }, [tl, tr, br, bl], sticks);
  part.box = world.addBox([tl, tr, br, bl]);
  return part;
}

// A single span between two points; steel if the player holds Shift while drawing.
export function makeBeam(world, x1, y1, x2, y2, material = 'wood') {
  const a = new Particle(x1, y1);
  const b = new Particle(x2, y2);
  const stick = new Stick(a, b, { material, rest: Math.hypot(x2 - x1, y2 - y1) });
  return track(world, { type: 'beam', material }, [a, b], [stick]);
}

// A bouncy rubber ball.
export function makeBall(world, x, y, r = 16) {
  const p = new Particle(x, y, { circle: true, radius: r, restitution: 0.55, friction: 0.96 });
  return track(world, { type: 'ball', r }, [p], []);
}

// A wheel: hub plus a rim of 8 particles, spokes and rim sticks, so it truly rolls.
export function makeWheel(world, x, y, r = 26) {
  const hub = new Particle(x, y, { circle: true, radius: 6, restitution: 0.3 });
  const rim = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    rim.push(new Particle(x + Math.cos(a) * r, y + Math.sin(a) * r, { circle: true, radius: 5 }));
  }
  const sticks = [];
  for (let i = 0; i < 8; i++) {
    sticks.push(new Stick(hub, rim[i], { material: 'steel', breakStrain: 0.6 }));
    sticks.push(new Stick(rim[i], rim[(i + 1) % 8], { material: 'steel', breakStrain: 0.6 }));
  }
  return track(world, { type: 'wheel', r }, [hub, ...rim], sticks);
}

// A rope chain, pinned at its start point so it hangs from where the drag began.
export function makeRope(world, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.max(3, Math.min(16, Math.round(len / 16)));
  const particles = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    particles.push(new Particle(
      x1 + (x2 - x1) * t, y1 + (y2 - y1) * t,
      { pinned: i === 0, radius: 3 },
    ));
  }
  const sticks = [];
  for (let i = 0; i < n; i++) {
    sticks.push(new Stick(particles[i], particles[i + 1], { material: 'rope' }));
  }
  return track(world, { type: 'rope' }, particles, sticks);
}

// A bomb: a heavy iron ball with a fuse. main.js detonates it on a timer.
export function makeBomb(world, x, y) {
  const p = new Particle(x, y, { circle: true, radius: 15, restitution: 0.2, friction: 0.9 });
  const part = track(world, { type: 'bomb', fuse: 72, r: 15 }, [p], []);
  return part;
}
