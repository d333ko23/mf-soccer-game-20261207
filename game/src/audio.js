// Synthesized sound effects with WebAudio — no audio files. The context is
// created lazily on the first user gesture, and everything honours mute.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      return true;
    } catch {
      return false;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, dur, type, gain, slideTo) {
    if (this.muted || !this.ensure()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(gain || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, gain, filterFreq) {
    if (this.muted || !this.ensure()) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq || 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain || 0.1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t);
  }

  click() {
    this.tone(660, 0.06, 'triangle', 0.08, 520);
  }

  kick(power) {
    const p = power || 0.5;
    this.tone(150 + p * 60, 0.12, 'sine', 0.16, 55);
    this.noise(0.05, 0.05, 900);
  }

  pass() {
    this.tone(210, 0.07, 'sine', 0.07, 120);
  }

  tackle() {
    this.noise(0.09, 0.09, 700);
    this.tone(110, 0.09, 'square', 0.05, 70);
  }

  save() {
    this.noise(0.14, 0.12, 1400);
    this.tone(320, 0.14, 'triangle', 0.1, 190);
  }

  post() {
    this.tone(880, 0.3, 'square', 0.06, 860);
    this.tone(1320, 0.22, 'sine', 0.05, 1290);
  }

  whistle(long) {
    if (this.muted || !this.ensure()) return;
    const blasts = long ? 3 : 1;
    for (let i = 0; i < blasts; i++) {
      const t = this.ctx.currentTime + i * 0.22;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, t);
      osc.frequency.linearRampToValueAtTime(2500, t + 0.05);
      g.gain.setValueAtTime(0.045, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (long ? 0.18 : 0.14));
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    }
  }

  goal() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.22, 'triangle', 0.13), i * 85);
    });
    this.noise(0.7, 0.05, 2400);
  }

  uiSelect() {
    this.tone(520, 0.08, 'triangle', 0.09, 780);
  }
}
