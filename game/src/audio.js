// Sound without assets: short WebAudio syntheses — whistle, kick thump, crowd cheer
// (filtered noise), UI blips and a little goal jingle. M toggles mute.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    return true;
  }

  tone(freq, dur, { type = 'sine', gain = 0.12, slide = 0, delay = 0 } = {}) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, { gain = 0.16, freq = 900, delay = 0 } = {}) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t0);
  }

  kick() { this.tone(120, 0.12, { type: 'sine', gain: 0.2, slide: -70 }); this.noise(0.05, { gain: 0.06, freq: 500 }); }
  whistle(times = 1) {
    for (let i = 0; i < times; i += 1) this.tone(2200, 0.16, { type: 'square', gain: 0.05, delay: i * 0.22 });
  }
  cheer() {
    this.noise(1.4, { gain: 0.2, freq: 1000 });
    this.noise(1.1, { gain: 0.12, freq: 1600, delay: 0.08 });
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, { type: 'triangle', gain: 0.1, delay: i * 0.09 }));
  }
  groan() { this.noise(0.7, { gain: 0.12, freq: 420 }); this.tone(196, 0.4, { type: 'sawtooth', gain: 0.05, slide: -40 }); }
  save() { this.noise(0.25, { gain: 0.14, freq: 700 }); this.tone(330, 0.18, { type: 'triangle', gain: 0.1, slide: 120 }); }
  blip() { this.tone(660, 0.07, { type: 'triangle', gain: 0.07 }); }
  select() { this.tone(880, 0.09, { type: 'triangle', gain: 0.08 }); this.tone(1175, 0.12, { type: 'triangle', gain: 0.06, delay: 0.06 }); }
  trophy() {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', gain: 0.11, delay: i * 0.13 }));
    this.cheer();
  }
}
