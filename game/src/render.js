// Crashyard renderer: draws the whole scene on one canvas — sky, hills, ground,
// the golden star target, every part with a material look, and the particle effects.
// Nothing here touches physics; it only reads positions.

function woodFill(ctx, x, y, w, h) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#d9a05b'); g.addColorStop(0.5, '#c08a45'); g.addColorStop(1, '#a87434');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

function steelFill(ctx, x, y, w, h) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#9fb2c3'); g.addColorStop(0.5, '#7d94a8'); g.addColorStop(1, '#5d7488');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

function drawStar(ctx, cx, cy, r, color) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#a86f00'; ctx.stroke();
}

function drawBlock(ctx, part) {
  const [tl, tr, br, bl] = part.particles;
  ctx.beginPath();
  ctx.moveTo(tl.x, tl.y); ctx.lineTo(tr.x, tr.y);
  ctx.lineTo(br.x, br.y); ctx.lineTo(bl.x, bl.y);
  ctx.closePath();
  ctx.save();
  ctx.clip();
  const minX = Math.min(tl.x, tr.x, br.x, bl.x) - 4;
  const minY = Math.min(tl.y, tr.y, br.y, bl.y) - 4;
  const maxX = Math.max(tl.x, tr.x, br.x, bl.x) + 4;
  const maxY = Math.max(tl.y, tr.y, br.y, bl.y) + 4;
  if (part.material === 'steel') steelFill(ctx, minX, minY, maxX - minX, maxY - minY);
  else woodFill(ctx, minX, minY, maxX - minX, maxY - minY);
  // Plank grain lines across the block.
  ctx.strokeStyle = 'rgba(90,55,15,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tl.x, tl.y + (br.y - tl.y) * 0.33); ctx.lineTo(tr.x, tr.y + (br.y - tr.y) * 0.33);
  ctx.moveTo(tl.x, tl.y + (br.y - tl.y) * 0.66); ctx.lineTo(tr.x, tr.y + (br.y - tr.y) * 0.66);
  ctx.stroke();
  ctx.restore();
  ctx.lineWidth = 2.5; ctx.strokeStyle = part.material === 'steel' ? '#42586c' : '#7a5220';
  ctx.stroke();
  // Corner bolts.
  ctx.fillStyle = '#5d3c14';
  for (const p of part.particles) {
    ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBeam(ctx, part) {
  const [a, b] = part.particles;
  ctx.lineCap = 'round';
  ctx.lineWidth = part.material === 'steel' ? 7 : 10;
  ctx.strokeStyle = part.material === 'steel' ? '#7d94a8' : '#b98344';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = part.material === 'steel' ? '#42586c' : '#7a5220';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
}

function drawRope(ctx, part) {
  ctx.lineCap = 'round';
  ctx.lineWidth = 4; ctx.strokeStyle = '#8a6b3a';
  ctx.beginPath();
  part.particles.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
  ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = '#5d4620';
  ctx.beginPath();
  part.particles.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
  ctx.stroke();
}

function drawBall(ctx, part) {
  const p = part.particles[0];
  const g = ctx.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, part.r);
  g.addColorStop(0, '#ff8a7a'); g.addColorStop(0.6, '#e8442e'); g.addColorStop(1, '#a02318');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, part.r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#7c1a10'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.arc(p.x - 5, p.y - 6, 4, 0, Math.PI * 2); ctx.fill();
}

function drawWheel(ctx, part) {
  const hub = part.particles[0];
  const rim = part.particles.slice(1);
  ctx.fillStyle = '#2b2f36';
  ctx.beginPath(); ctx.arc(hub.x, hub.y, part.r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#101216'; ctx.stroke();
  ctx.strokeStyle = '#c8ccd4'; ctx.lineWidth = 4;
  for (const rp of rim) {
    ctx.beginPath(); ctx.moveTo(hub.x, hub.y); ctx.lineTo(rp.x, rp.y); ctx.stroke();
  }
  ctx.fillStyle = '#e8b23a';
  ctx.beginPath(); ctx.arc(hub.x, hub.y, 7, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#7a5a00'; ctx.stroke();
}

function drawBomb(ctx, part, time) {
  const p = part.particles[0];
  const blink = Math.sin(time / 90) > 0;
  ctx.fillStyle = '#22252b';
  ctx.beginPath(); ctx.arc(p.x, p.y, part.r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.stroke();
  ctx.fillStyle = blink ? '#ffdf3d' : '#ff5a3d';
  ctx.beginPath(); ctx.arc(p.x, p.y - part.r - 3, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6b3a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(p.x, p.y - part.r); ctx.quadraticCurveTo(p.x + 6, p.y - part.r - 10, p.x, p.y - part.r - 3); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('💣', p.x, p.y + 5);
}

function drawEffects(ctx, effects) {
  for (const e of effects) {
    if (e.kind === 'spark') {
      ctx.strokeStyle = e.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x - e.vx * 0.6, e.y - e.vy * 0.6); ctx.stroke();
    } else if (e.kind === 'dust') {
      ctx.fillStyle = `rgba(210,200,180,${e.life})`;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'confetti') {
      ctx.save();
      ctx.translate(e.x, e.y); ctx.rotate(e.rot);
      ctx.fillStyle = e.color;
      ctx.fillRect(-4, -2, 8, 4);
      ctx.restore();
    } else if (e.kind === 'ring') {
      ctx.strokeStyle = `rgba(255,190,60,${e.life})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2); ctx.stroke();
    }
  }
}

export function drawScene(ctx, W, H, groundY, world, parts, effects, star, preview, time) {
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#6fb1e8'); sky.addColorStop(0.6, '#a8d0f0'); sky.addColorStop(1, '#d8ecf7');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Sun and clouds (fixed positions, deterministic).
  ctx.fillStyle = '#ffdf5e';
  ctx.beginPath(); ctx.arc(1120, 90, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const [cx, cy, s] of [[220, 90, 1], [520, 140, 0.7], [860, 70, 0.85]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 26 * s, 0, Math.PI * 2);
    ctx.arc(cx + 26 * s, cy + 4, 20 * s, 0, Math.PI * 2);
    ctx.arc(cx - 26 * s, cy + 6, 18 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#7fae72';
  ctx.beginPath(); ctx.moveTo(0, groundY);
  ctx.quadraticCurveTo(320, groundY - 130, 640, groundY);
  ctx.quadraticCurveTo(960, groundY - 110, 1280, groundY);
  ctx.lineTo(1280, groundY); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6a9a5e';
  ctx.beginPath(); ctx.moveTo(0, groundY);
  ctx.quadraticCurveTo(420, groundY - 70, 900, groundY);
  ctx.quadraticCurveTo(1120, groundY - 60, 1280, groundY);
  ctx.lineTo(1280, groundY); ctx.closePath(); ctx.fill();
  // Ground.
  ctx.fillStyle = '#8a6b42';
  ctx.fillRect(0, groundY, W, H - groundY);
  ctx.fillStyle = '#5da244';
  ctx.fillRect(0, groundY, W, 12);
  ctx.fillStyle = '#4c8a38';
  for (let x = 12; x < W; x += 46) {
    ctx.fillRect(x, groundY + 2, 4, 8);
  }

  // The star target on its little pedestal.
  if (star) {
    const pulse = 1 + Math.sin(time / 300) * 0.08;
    ctx.fillStyle = '#b98344';
    ctx.fillRect(star.x - 26, star.y + 14, 52, groundY - star.y - 14);
    ctx.fillStyle = '#8a6b3a';
    ctx.fillRect(star.x - 32, star.y + 8, 64, 8);
    drawStar(ctx, star.x, star.y, 26 * pulse, '#ffd34d');
    ctx.fillStyle = '#7a4d00'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('HIT ME!', star.x, star.y + 44);
  }

  // Parts, ropes under blocks so they read as tied on.
  for (const part of parts) {
    if (part.dead) continue;
    if (part.type === 'rope') drawRope(ctx, part);
  }
  for (const part of parts) {
    if (part.dead) continue;
    if (part.type === 'block') drawBlock(ctx, part);
    else if (part.type === 'beam') drawBeam(ctx, part);
    else if (part.type === 'ball') drawBall(ctx, part);
    else if (part.type === 'wheel') drawWheel(ctx, part);
    else if (part.type === 'bomb') drawBomb(ctx, part, time);
  }

  drawEffects(ctx, effects);

  // Drag preview: dashed outline of the block/beam/rope being drawn.
  if (preview) {
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 3; ctx.strokeStyle = '#fff';
    if (preview.kind === 'block') {
      ctx.strokeRect(preview.x, preview.y, preview.w, preview.h);
    } else {
      ctx.beginPath(); ctx.moveTo(preview.x1, preview.y1); ctx.lineTo(preview.x2, preview.y2); ctx.stroke();
    }
    ctx.restore();
  }
}
