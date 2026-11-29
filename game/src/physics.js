// Crashyard physics: a small Verlet point-and-constraint engine, written for this game.
// Particles carry position and previous position (velocity is implicit); sticks hold
// pairs of particles at a rest length and snap when strained past their strength.

export class Particle {
  constructor(x, y, opts = {}) {
    this.x = x; this.y = y;
    this.px = x; this.py = y;
    this.pinned = !!opts.pinned;
    // Circles (balls, wheels, bombs) collide as discs; plain points are tiny.
    this.radius = opts.radius ?? 2;
    this.circle = !!opts.circle;
    this.invMass = this.pinned ? 0 : (opts.invMass ?? 1);
    this.friction = opts.friction ?? 0.98;
    this.restitution = opts.restitution ?? 0.25;
    this.part = opts.part ?? null; // back-link to the part that owns this particle
  }
  kick(vx, vy) { // add an instant velocity by moving the previous position
    this.px -= vx; this.py -= vy;
  }
  speed() {
    const dx = this.x - this.px, dy = this.y - this.py;
    return Math.hypot(dx, dy);
  }
}

export class Stick {
  constructor(a, b, opts = {}) {
    this.a = a; this.b = b;
    this.rest = opts.rest ?? Math.hypot(a.x - b.x, a.y - b.y);
    this.material = opts.material ?? 'wood'; // wood | steel | rope
    // Strain at which the stick snaps: wood is brittle, steel holds, rope stretches.
    this.breakStrain = opts.breakStrain ?? (this.material === 'steel' ? 0.45 : this.material === 'rope' ? 0.9 : 0.16);
    this.broken = false;
    this.part = opts.part ?? null;
  }
  strain() {
    const len = Math.hypot(this.a.x - this.b.x, this.a.y - this.b.y);
    return Math.abs(len - this.rest) / this.rest;
  }
}

export class World {
  constructor(width, height, groundY) {
    this.width = width; this.height = height; this.groundY = groundY;
    this.particles = [];
    this.sticks = [];
    this.boxes = []; // solid quads (block corners) for box-vs-box / circle-vs-box hits
    this.gravity = 0.35;
    this.damping = 0.995;
    this.iterations = 5;
    this.onBreak = null; // (stick, x, y) => void
    this.onImpact = null; // (particle, speed) => void
  }

  addParticle(p) { this.particles.push(p); return p; }
  addStick(s) { this.sticks.push(s); return s; }
  addBox(pts) { const box = { pts }; this.boxes.push(box); return box; }
  removeBox(box) {
    const i = this.boxes.indexOf(box);
    if (i !== -1) this.boxes.splice(i, 1);
  }
  removeParticle(p) {
    const i = this.particles.indexOf(p);
    if (i !== -1) this.particles.splice(i, 1);
    this.sticks = this.sticks.filter((s) => s.a !== p && s.b !== p);
  }
  removeStick(s) {
    const i = this.sticks.indexOf(s);
    if (i !== -1) this.sticks.splice(i, 1);
  }

  // Radial blast: shove everything nearby outward and strain their sticks.
  explode(x, y, radius, power) {
    for (const p of this.particles) {
      if (p.pinned) continue;
      const dx = p.x - x, dy = p.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > radius) continue;
      const fall = 1 - d / radius;
      const push = power * fall + 2;
      p.kick((dx / d) * push, (dy / d) * push - fall * 3);
    }
    for (const s of this.sticks) {
      if (s.broken) continue;
      const mx = (s.a.x + s.b.x) / 2, my = (s.a.y + s.b.y) / 2;
      if (Math.hypot(mx - x, my - y) < radius * 0.7 && s.material !== 'steel') {
        s.broken = true;
        if (this.onBreak) this.onBreak(s, mx, my);
      }
    }
  }

  step() {
    const g = this.gravity;
    for (const p of this.particles) {
      if (p.pinned || p.invMass === 0) continue;
      const vx = (p.x - p.px) * this.damping;
      const vy = (p.y - p.py) * this.damping;
      p.px = p.x; p.py = p.y;
      p.x += vx;
      p.y += vy + g;
    }
    for (let it = 0; it < this.iterations; it++) {
      for (const s of this.sticks) {
        if (s.broken) continue;
        const a = s.a, b = s.b;
        let dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (dist - s.rest) / dist;
        const wa = a.invMass, wb = b.invMass, wsum = wa + wb;
        if (wsum === 0) continue;
        const stiff = s.material === 'rope' ? 0.9 : 1;
        dx *= diff * stiff; dy *= diff * stiff;
        a.x += dx * (wa / wsum); a.y += dy * (wa / wsum);
        b.x -= dx * (wb / wsum); b.y -= dy * (wb / wsum);
      }
      this.collide();
    }
    // Snap over-strained sticks after the solver settles.
    for (const s of this.sticks) {
      if (s.broken) continue;
      if (s.strain() > s.breakStrain) {
        s.broken = true;
        if (this.onBreak) this.onBreak(s, (s.a.x + s.b.x) / 2, (s.a.y + s.b.y) / 2);
      }
    }
    this.sticks = this.sticks.filter((s) => !s.broken);
  }

  collide() {
    const { width, groundY } = this;
    for (const p of this.particles) {
      if (p.pinned) continue;
      const r = p.circle ? p.radius : 2;
      // Floor.
      if (p.y + r > groundY) {
        const impact = p.speed();
        p.y = groundY - r;
        const vy = (p.y - p.py) * -p.restitution;
        p.py = p.y - vy;
        p.px = p.x - (p.x - p.px) * p.friction;
        if (impact > 6 && this.onImpact) this.onImpact(p, impact);
      }
      // Walls.
      if (p.x - r < 0) { p.x = r; p.px = p.x + (p.x - p.px) * 0.4; }
      if (p.x + r > width) { p.x = width - r; p.px = p.x + (p.x - p.px) * 0.4; }
      // Ceiling.
      if (p.y - r < 0) { p.y = r; p.py = p.y + (p.y - p.py) * 0.4; }
    }
    // Circle-vs-circle pushes so balls and wheels roll off each other.
    const circles = this.particles.filter((p) => p.circle && !p.pinned);
    for (let i = 0; i < circles.length; i++) {
      for (let j = i + 1; j < circles.length; j++) {
        const a = circles[i], b = circles[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const min = a.radius + b.radius;
        if (dist > 0.01 && dist < min) {
          const push = (min - dist) / 2;
          const nx = dx / dist, ny = dy / dist;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }
    this.collideBoxes();
  }

  // Separating-axis tests between solid quads, plus circles and loose points
  // against those quads, so crates genuinely stack instead of falling through.
  collideBoxes() {
    const boxes = this.boxes;
    // Box-vs-box.
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const A = boxes[i].pts, B = boxes[j].pts;
        const hit = satOverlap(A, B);
        if (!hit) continue;
        const { nx, ny, depth } = hit;
        const wA = A.reduce((s, p) => s + p.invMass, 0);
        const wB = B.reduce((s, p) => s + p.invMass, 0);
        const wSum = wA + wB;
        if (wSum === 0) continue;
        const moveA = depth * (wA / wSum), moveB = depth * (wB / wSum);
        for (const p of A) {
          if (p.invMass === 0) continue;
          p.x -= nx * moveA; p.y -= ny * moveA;
        }
        for (const p of B) {
          if (p.invMass === 0) continue;
          p.x += nx * moveB; p.y += ny * moveB;
        }
      }
    }
    // Circles and loose points against boxes. A circle shoves the box a little
    // too (weighted by inverse mass), so a wheel is not crushed by the body
    // resting on it and a ball does not squash the plank it lands on.
    const inBox = new Set();
    for (const b of boxes) for (const p of b.pts) inBox.add(p);
    for (const p of this.particles) {
      if (p.pinned || inBox.has(p)) continue;
      for (const b of boxes) {
        const pts = b.pts;
        if (p.circle) {
          const push = circleBoxPush(p, pts);
          if (push) {
            const boxW = pts.reduce((s, q) => s + q.invMass, 0);
            const wSum = p.invMass + boxW;
            const circleMove = wSum === 0 ? 0 : push.depth * (boxW / wSum);
            const boxMove = wSum === 0 ? 0 : push.depth * (p.invMass / wSum);
            p.x += push.nx * circleMove; p.y += push.ny * circleMove;
            for (const q of pts) {
              if (q.invMass === 0) continue;
              q.x -= push.nx * boxMove; q.y -= push.ny * boxMove;
            }
          }
        } else {
          const push = pointBoxPush(p, pts);
          if (push) { p.x += push.nx * push.depth; p.y += push.ny * push.depth; }
        }
      }
    }
  }
}

// ---- separating-axis helpers for convex quads (ordered corners) ----

function project(pts, ax, ay) {
  let min = Infinity, max = -Infinity;
  for (const p of pts) {
    const v = p.x * ax + p.y * ay;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { min, max };
}

function quadCenter(pts) {
  let x = 0, y = 0;
  for (const p of pts) { x += p.x; y += p.y; }
  return { x: x / pts.length, y: y / pts.length };
}

// Minimum-translation overlap between two convex quads, or null when apart.
function satOverlap(A, B) {
  let bestDepth = Infinity, bestNx = 0, bestNy = 0;
  const cA = quadCenter(A), cB = quadCenter(B);
  for (const pts of [A, B]) {
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      let ax = -(q.y - p.y), ay = q.x - p.x;
      const len = Math.hypot(ax, ay) || 1;
      ax /= len; ay /= len;
      const pa = project(A, ax, ay), pb = project(B, ax, ay);
      const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
      if (overlap <= 0) return null;
      if (overlap < bestDepth) {
        bestDepth = overlap; bestNx = ax; bestNy = ay;
      }
    }
  }
  // Point the axis from A toward B so the push separates them.
  if ((cB.x - cA.x) * bestNx + (cB.y - cA.y) * bestNy < 0) {
    bestNx = -bestNx; bestNy = -bestNy;
  }
  return { nx: bestNx, ny: bestNy, depth: bestDepth };
}

function closestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: ax + dx * t, y: ay + dy * t };
}

function pointInQuad(px, py, pts) {
  let sign = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const cross = (b.x - a.x) * (py - a.y) - (b.y - a.y) * (px - a.x);
    if (cross !== 0) {
      if (sign === 0) sign = Math.sign(cross);
      else if (Math.sign(cross) !== sign) return false;
    }
  }
  return true;
}

// Push a circle out of a quad: the smallest shove that clears the edge,
// or out through the nearest edge when the centre is already inside.
function circleBoxPush(c, pts) {
  const r = c.radius;
  if (pointInQuad(c.x, c.y, pts)) {
    let best = null;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const ex = b.x - a.x, ey = b.y - a.y;
      const len = Math.hypot(ex, ey) || 1;
      // Outward normal of this edge (away from the quad centre).
      let nx = -ey / len, ny = ex / len;
      const cc = quadCenter(pts);
      if ((cc.x - a.x) * nx + (cc.y - a.y) * ny > 0) { nx = -nx; ny = -ny; }
      const dist = (c.x - a.x) * nx + (c.y - a.y) * ny;
      const depth = r + dist;
      if (!best || depth < best.depth) best = { nx, ny, depth };
    }
    return best;
  }
  let best = null;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const q = closestOnSegment(c.x, c.y, a.x, a.y, b.x, b.y);
    const dx = c.x - q.x, dy = c.y - q.y;
    const d = Math.hypot(dx, dy);
    if (d < r) {
      const depth = r - d;
      if (!best || depth < best.depth) {
        best = { nx: d > 0.01 ? dx / d : 0, ny: d > 0.01 ? dy / d : -1, depth };
      }
    }
  }
  return best;
}

// Push a loose point out of a quad it ended up inside, via the nearest edge.
function pointBoxPush(p, pts) {
  if (!pointInQuad(p.x, p.y, pts)) return null;
  let best = null;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const ex = b.x - a.x, ey = b.y - a.y;
    const len = Math.hypot(ex, ey) || 1;
    let nx = -ey / len, ny = ex / len;
    const cc = quadCenter(pts);
    if ((cc.x - a.x) * nx + (cc.y - a.y) * ny > 0) { nx = -nx; ny = -ny; }
    const dist = (p.x - a.x) * nx + (p.y - a.y) * ny;
    if (!best || dist < best.depth) best = { nx, ny, depth: dist + 1 };
  }
  return best;
}
