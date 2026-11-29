# Crashyard — 2D Physics Sandbox

Build it, break it, and try to smash the star. **Crashyard** is a complete,
original 2D physics sandbox that runs offline in a desktop browser from its
own static files — no network, no build step, no libraries.

## How to play

Open `game/index.html` through any static server (`node serve.ts`, then
http://localhost:8080) and play with mouse and keyboard.

- **Build** — drag with the Block, Beam or Rope tools. Hold **Shift** while
  drawing for steel instead of wood: steel holds, wood snaps.
- **Spawn** — click to drop bouncy balls, rolling wheels and fused bombs.
  Bombs blow after ~1.2 seconds and snap every weak joint nearby.
- **Grab** — drag parts around mid-flight. **Eraser** deletes what you click.
- **Presets** — one click builds a wobbly Tower, a plank Bridge, a Car with
  real rolling wheels, a rope Swing, a row of Dominoes or a Pyramid.
- **Goal** — smash the ⭐ star with a ball, a wheel or flying debris for
  +100 points. The star pops up somewhere new each time. There is also a
  gravity slider, pause, sound toggle and a parts / breaks counter.

Keys: **1–8** tools · **Space** pause · **C** clear · **B** bomb at cursor.

## How it works

The engine is a hand-written Verlet point-and-constraint simulation in
`game/src/physics.js`: particles carry position and previous position,
sticks hold pairs at a rest length and snap past a per-material strain
(wood is brittle, steel holds, rope stretches). Circles collide with the
floor, walls and each other, so balls bounce and wheels genuinely roll.
`game/src/parts.js` builds blocks, beams, balls, wheels, ropes and bombs
from those primitives; `game/src/presets.js` links real particles together
for the bridge deck, the car axles and the swing seat; `game/src/render.js`
draws the yard with wood grain, steel, rubber and particle effects;
`game/src/audio.js` synthesizes thuds, cracks, booms and dings with
WebAudio (no audio files); `game/src/ui.js` wires the toolbar and HUD;
`game/src/main.js` runs the loop, the mouse, the star goal and the bombs.

## Shots

`shots.json` lists the four screenshots in `screenshots/`, each taken of
this game running in a headless browser: the tower standing, the bridge
with a wheel rolling on, the tower mid-collapse after a bomb, and the car
rolling down its road.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json`:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. Built for the make.fun best physics sandbox game bounty.
