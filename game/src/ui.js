// Crashyard UI: wires the toolbar in index.html to the game and keeps the HUD fresh.
// The game owns all state; this file only translates clicks and keys into calls.

export function wireUI(game) {
  const toolButtons = [...document.querySelectorAll('#tools button')];
  const presetButtons = [...document.querySelectorAll('#presets button')];
  const pauseBtn = document.getElementById('pauseBtn');
  const clearBtn = document.getElementById('clearBtn');
  const soundBtn = document.getElementById('soundBtn');
  const gravityInput = document.getElementById('gravity');
  const gravVal = document.getElementById('gravVal');
  const toastEl = document.getElementById('toast');

  let toastTimer = 0;
  const toast = (msg) => {
    toastEl.textContent = msg;
    toastEl.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.display = 'none'; }, 2200);
  };

  const setTool = (tool) => {
    game.setTool(tool);
    for (const b of toolButtons) b.classList.toggle('active', b.dataset.tool === tool);
  };

  for (const b of toolButtons) {
    b.addEventListener('click', () => setTool(b.dataset.tool));
  }
  for (const b of presetButtons) {
    b.addEventListener('click', () => {
      game.loadPreset(b.dataset.preset);
      toast(`Built a ${b.dataset.preset}! Now knock it down.`);
    });
  }
  pauseBtn.addEventListener('click', () => {
    const paused = game.togglePause();
    pauseBtn.textContent = paused ? '▶ Resume' : '⏸ Pause';
  });
  clearBtn.addEventListener('click', () => { game.clearAll(); toast('Yard cleared — build something new!'); });
  soundBtn.addEventListener('click', () => {
    const on = game.toggleSound();
    soundBtn.textContent = on ? '🔊 Sound' : '🔇 Muted';
  });
  gravityInput.addEventListener('input', () => {
    const v = Number(gravityInput.value) / 50;
    game.setGravity(v);
    gravVal.textContent = `${v.toFixed(1)}×`;
  });

  const toolKeys = { 1: 'block', 2: 'beam', 3: 'ball', 4: 'wheel', 5: 'rope', 6: 'bomb', 7: 'grab', 8: 'eraser' };
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const tool = toolKeys[e.key];
    if (tool) setTool(tool);
    else if (e.key === ' ') { e.preventDefault(); pauseBtn.click(); }
    else if (e.key === 'c' || e.key === 'C') clearBtn.click();
    else if (e.key === 'b' || e.key === 'B') game.bombAtCursor();
  });

  const scoreEl = document.getElementById('score');
  const partsEl = document.getElementById('parts');
  const breaksEl = document.getElementById('breaks');
  const fpsEl = document.getElementById('fps');

  return {
    toast,
    setTool,
    updateHUD(score, partCount, breakCount, fps) {
      scoreEl.textContent = String(score);
      partsEl.textContent = String(partCount);
      breaksEl.textContent = String(breakCount);
      fpsEl.textContent = String(fps);
    },
  };
}
