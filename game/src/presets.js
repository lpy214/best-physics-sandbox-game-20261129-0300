// Crashyard presets: one-click builds that show off the engine — a tower to topple,
// a bridge to drive over, a car that really rolls, a swing, dominoes and a pyramid.
// All coordinates are fixed, so every preset is identical on every load. Where parts
// must hold together (bridge deck, car axles, swing seat) the preset links the parts'
// own particles with sticks, so the joints are real physics, not decoration.

import { Stick } from './physics.js';
import { makeBlock, makeBeam, makeBall, makeWheel, makeRope, makeBomb } from './parts.js';

export const PRESET_NAMES = ['tower', 'bridge', 'car', 'swing', 'dominoes', 'pyramid'];

function link(world, a, b, material = 'steel') {
  return world.addStick(new Stick(a, b, { material }));
}

export function buildPreset(world, parts, name) {
  const add = (part) => { parts.push(part); return part; };
  switch (name) {
    case 'tower': {
      // A slightly leaning stack of crates, 5 high, with a ball balanced on top.
      for (let row = 0; row < 5; row++) {
        const y = 660 - row * 44;
        const lean = row * 3;
        add(makeBlock(world, 300 + lean, y, 76, 40));
        if (row % 2 === 0) add(makeBlock(world, 300 + lean + 78, y, 40, 40));
      }
      add(makeBall(world, 312, 448, 14));
      add(makeWheel(world, 520, 654, 26));
      add(makeBall(world, 180, 660, 16));
      break;
    }
    case 'bridge': {
      // Two steel platforms; a deck of planks chained together, pinned at both ends.
      add(makeBlock(world, 180, 620, 220, 110, 'steel'));
      add(makeBlock(world, 1100, 620, 220, 110, 'steel'));
      const planks = [];
      for (let i = 0; i < 9; i++) {
        planks.push(add(makeBlock(world, 330 + i * 68, 560, 64, 14)));
      }
      // Pin the outer corners of the end planks to the platforms.
      planks[0].particles[0].pinned = true;
      planks[0].particles[3].pinned = true;
      planks[8].particles[1].pinned = true;
      planks[8].particles[2].pinned = true;
      // Chain neighbouring planks top and bottom with rope links.
      for (let i = 0; i < 8; i++) {
        const a = planks[i], b = planks[i + 1];
        link(world, a.particles[1], b.particles[0], 'rope');
        link(world, a.particles[2], b.particles[3], 'rope');
      }
      add(makeBall(world, 180, 520, 16));
      add(makeBall(world, 230, 500, 16));
      add(makeBall(world, 1100, 520, 16));
      break;
    }
    case 'car': {
      // Chassis block on two real wheels, axles linked to the body, parked on a ramp.
      const wheelL = add(makeWheel(world, 420, 654, 26));
      const wheelR = add(makeWheel(world, 540, 654, 26));
      const body = add(makeBlock(world, 480, 604, 150, 34, 'steel'));
      // body particles: 0 top-left, 1 top-right, 2 bottom-right, 3 bottom-left.
      // Axles pin the chassis to the wheels; the body also rests on the wheels
      // through circle-vs-box collision, so no cross links are needed.
      link(world, wheelL.particles[0], body.particles[3]);
      link(world, wheelR.particles[0], body.particles[2]);
      link(world, wheelL.particles[0], wheelR.particles[0]);
      // A flat road rolling away to the right: blocks edge to edge, never
      // overlapping, or the collision solver shoves them apart and snaps them.
      add(makeBlock(world, 700, 667, 260, 26));
      add(makeBlock(world, 930, 667, 200, 26));
      add(makeBlock(world, 1130, 667, 200, 26));
      break;
    }
    case 'swing': {
      // A steel frame, a rope hanging from its top bar, and a seat tied to the rope.
      add(makeBeam(world, 300, 180, 300, 680, 'steel'));
      add(makeBeam(world, 300, 180, 520, 180, 'steel'));
      add(makeBeam(world, 520, 180, 520, 680, 'steel'));
      const rope = add(makeRope(world, 410, 180, 410, 330));
      const seat = add(makeBlock(world, 410, 348, 90, 16, 'steel'));
      const tail = rope.particles[rope.particles.length - 1];
      link(world, tail, seat.particles[0], 'rope');
      link(world, tail, seat.particles[1], 'rope');
      for (let row = 0; row < 4; row++) {
        add(makeBlock(world, 760 + (row % 2) * 4, 660 - row * 44, 70, 40));
      }
      break;
    }
    case 'dominoes': {
      // A row of thin dominoes, plus a ball to start the chain.
      for (let i = 0; i < 12; i++) {
        add(makeBlock(world, 240 + i * 62, 640, 16, 72));
      }
      add(makeBall(world, 150, 560, 18));
      add(makeBlock(world, 1060, 620, 80, 44));
      add(makeBlock(world, 1060, 576, 80, 44));
      break;
    }
    case 'pyramid': {
      // A pyramid of crates with a bomb tucked at its heart.
      for (let row = 0; row < 4; row++) {
        const count = 4 - row;
        for (let i = 0; i < count; i++) {
          const x = 640 + (i - (count - 1) / 2) * 78;
          add(makeBlock(world, x, 660 - row * 44, 72, 40));
        }
      }
      // A bomb parked beside the pyramid, clear of the crates, so it sits
      // still until its fuse runs out instead of being shoved out of a block.
      add(makeBomb(world, 830, 660));
      break;
    }
    default:
      break;
  }
}
