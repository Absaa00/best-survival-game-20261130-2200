// Emberfall — tiny synthesized sounds.
// No audio files: every effect is a short oscillator blip through WebAudio,
// created on first user input (browsers block audio before a gesture).
// M toggles mute. The night howl is two detuned sines sliding down.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.howlAt = 0;
  }

  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  blip(freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  chop() { this.blip(180, 0.09, 'square', 0.08, 90); }
  pickup() { this.blip(620, 0.1, 'sine', 0.1, 940); }
  craft() { this.blip(300, 0.16, 'triangle', 0.12, 520); }
  eat() { this.blip(420, 0.12, 'sine', 0.1, 300); }
  hurt() { this.blip(140, 0.22, 'sawtooth', 0.12, 70); }
  wolfBite() { this.blip(220, 0.14, 'sawtooth', 0.14, 110); }
  wolfDie() { this.blip(320, 0.3, 'sawtooth', 0.1, 60); }
  fire() { this.blip(90, 0.4, 'sine', 0.06, 60); }
  dawn() { this.blip(392, 0.5, 'sine', 0.08, 587); }

  // A long, low howl when night falls. Called once per night.
  howl() {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime;
    for (const detune of [0, 6]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620 + detune, t0);
      osc.frequency.exponentialRampToValueAtTime(380, t0 + 1.1);
      osc.frequency.exponentialRampToValueAtTime(520, t0 + 1.6);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.07, t0 + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 1.8);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 1.9);
    }
  }
}
