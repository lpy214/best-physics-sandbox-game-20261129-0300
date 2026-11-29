// Crashyard sound: tiny synthesized effects through WebAudio, no audio files.
// Everything is guarded so the game still runs where audio is unavailable.

export class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }
  ensure() {
    if (this.ctx) return this.ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    } catch {
      return null;
    }
    return this.ctx;
  }
  unlock() { // call from the first user gesture so later sounds may play
    const ctx = this.ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }
  tone(freq, dur, type = 'sine', vol = 0.15, slideTo = null) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch { /* audio is best-effort */ }
  }
  noise(dur, vol = 0.2, low = 400) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    try {
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = low;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start();
    } catch { /* audio is best-effort */ }
  }
  thud(strength) { // strength 0..1, from an impact speed
    this.noise(0.09, 0.05 + strength * 0.2, 300);
    this.tone(90, 0.1, 'sine', 0.05 + strength * 0.12, 50);
  }
  crack() { this.noise(0.12, 0.22, 1800); }
  boom() {
    this.noise(0.5, 0.5, 500);
    this.tone(70, 0.45, 'sine', 0.35, 30);
  }
  ding() {
    this.tone(880, 0.18, 'sine', 0.18);
    setTimeout(() => this.tone(1318, 0.25, 'sine', 0.15), 90);
  }
  pop() { this.tone(420, 0.08, 'triangle', 0.12, 700); }
}
