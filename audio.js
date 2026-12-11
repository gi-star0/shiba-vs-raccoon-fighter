// 16-bit Retro Arcade Web Audio Synthesizer (Zero external audio files)
class ArcadeAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmPlaying = false;
  }

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.stopBGM();
    } else {
      this.init();
      this.startBGM();
    }
    return this.enabled;
  }

  _noiseBuffer(duration) {
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  playWhoosh(pitch = 380) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.09);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(pitch * 1.8, now);
    filter.frequency.exponentialRampToValueAtTime(pitch * 0.5, now + 0.085);
    filter.Q.value = 1.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(now);
  }

  playHit(heavy = false) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = heavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(heavy ? 175 : 220, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + (heavy ? 0.17 : 0.1));
    const g1 = this.ctx.createGain();
    g1.gain.setValueAtTime(heavy ? 0.36 : 0.24, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.18 : 0.11));
    osc.connect(g1).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + (heavy ? 0.19 : 0.12));

    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(heavy ? 0.13 : 0.075);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(heavy ? 2400 : 1900, now);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(heavy ? 0.3 : 0.18, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.13 : 0.075));
    src.connect(filter).connect(g2).connect(this.ctx.destination);
    src.start(now);
  }

  playBlock() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.07);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  // Shiba spinning bone toss sound (playful snappy bark-twang + spin whoosh)
  playBoneToss() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [340, 510, 680].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + 0.055);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.065);
    });
  }

  // Raccoon trash-can lid toss sound (metallic clang + spinning zing)
  playLidToss() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [760, 1140, 1520].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.85, now + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.09 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    });
    this.playWhoosh(620);
  }

  // Shiba Zoomies Dash Rush sound
  playZoomiesDash() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      const t = now + i * 0.06;
      osc.frequency.setValueAtTime(280 + i * 95, t);
      osc.frequency.exponentialRampToValueAtTime(520 + i * 110, t + 0.055);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.07);
    }
  }

  // Raccoon Bandit Tail Tornado sound
  playTailSpin() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.linearRampToValueAtTime(640, now + 0.14);
    osc.frequency.linearRampToValueAtTime(260, now + 0.28);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.31);
    this.playWhoosh(520);
  }

  // Super Combo activation chime
  playSuperUnleash(isShiba = true) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const freqs = isShiba ? [392, 523.25, 659.25, 783.99, 1046.5] : [311.13, 415.3, 523.25, 622.25, 830.6];
    freqs.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(f, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playJump() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playClash() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [520, 780, 1040].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + i * 0.02);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.22);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, now + i * 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now + i * 0.02);
      osc.stop(now + 0.25);
    });
  }

  playRoundChime(isFight = false) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = isFight ? [392, 523.25, 659.25, 783.99] : [330, 440, 523.25];
    notes.forEach((n, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      const t = now + idx * 0.075;
      osc.frequency.setValueAtTime(n, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.13, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  playKO() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.45);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + 0.45);
    const gNoise = this.ctx.createGain();
    gNoise.gain.setValueAtTime(0.35, now);
    gNoise.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    src.connect(filter).connect(gNoise).connect(this.ctx.destination);
    src.start(now);

    [440, 349.23, 293.66, 220].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      const t = now + idx * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playVictory() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const melody = [
      [523.25, 0, 0.12],
      [659.25, 0.12, 0.12],
      [783.99, 0.24, 0.12],
      [1046.5, 0.36, 0.35],
    ];
    melody.forEach(([freq, offset, dur]) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + offset);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.13, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
    });
  }

  startBGM() {
    if (!this.enabled || this.bgmPlaying) return;
    this.init();
    if (!this.ctx) return;
    this.bgmPlaying = true;
    const lead = [
      330, 0, 392, 440, 494, 0, 440, 392,
      330, 0, 294, 330, 392, 0, 330, 0,
      440, 0, 494, 523, 587, 0, 523, 494,
      440, 392, 330, 392, 440, 0, 0, 0,
    ];
    const bass = [
      110, 110, 165, 110, 110, 110, 147, 165,
      131, 131, 196, 131, 98, 98, 147, 196,
      147, 147, 220, 147, 131, 131, 196, 131,
      110, 110, 165, 110, 147, 165, 196, 165,
    ];
    this.bgmTimer = setInterval(() => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const step = this.bgmStep % lead.length;
      const lFreq = lead[step];
      const bFreq = bass[step];

      if (lFreq > 0) {
        const osc = this.ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(lFreq, now);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.036, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.14);
      }

      if (bFreq > 0) {
        const oscB = this.ctx.createOscillator();
        oscB.type = 'triangle';
        oscB.frequency.setValueAtTime(bFreq, now);
        const gB = this.ctx.createGain();
        gB.gain.setValueAtTime(0.055, now);
        gB.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        oscB.connect(gB).connect(this.ctx.destination);
        oscB.start(now);
        oscB.stop(now + 0.15);
      }

      this.bgmStep++;
    }, 155);
  }

  stopBGM() {
    this.bgmPlaying = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

window.arcadeAudio = new ArcadeAudio();
