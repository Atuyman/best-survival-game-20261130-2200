// Tiny WebAudio sound effects, synthesized with oscillators only.
// No audio files, no network. Every call is guarded so the game keeps
// working if AudioContext is unavailable.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      try {
        if (this.ctx.state === 'suspended') void this.ctx.resume();
      } catch (err) {
        // Audio stays off; the game must not break.
      }
      return this.ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch (err) {
      this.ctx = null;
    }
    return this.ctx;
  }

  blip(freq, dur, type, vol, slideTo) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol || 0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur + 0.02);
    } catch (err) {
      // Ignore audio failures.
    }
  }

  swing() { this.blip(300, 0.07, 'sine', 0.05, 180); }
  chop() {
    this.blip(180, 0.08, 'square', 0.06);
    this.blip(95, 0.1, 'triangle', 0.09);
  }
  pickup() { this.blip(660, 0.09, 'sine', 0.09, 880); }
  eat() { this.blip(420, 0.12, 'sine', 0.09, 300); }
  build() {
    this.blip(240, 0.12, 'triangle', 0.11);
    this.blip(360, 0.14, 'triangle', 0.08);
  }
  growl() { this.blip(70, 0.5, 'sawtooth', 0.1, 45); }
  hurt() { this.blip(160, 0.18, 'sawtooth', 0.12, 90); }
  wolfDie() { this.blip(300, 0.25, 'sawtooth', 0.09, 60); }
  click() { this.blip(520, 0.05, 'sine', 0.06); }
}
