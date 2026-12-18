'use strict';
/*
 * Efeitos sonoros sintetizados com WebAudio (o pacote não contém áudio).
 * Nada é tocado antes da primeira interação do usuário (política dos navegadores).
 */
DG.Sfx = {
  ctx: null,
  master: null,
  noiseBuf: null,
  enabled: true,
  volume: 0.35,
  last: Object.create(null),

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 0.5;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  },

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  },

  tone(type, f0, f1, dur, vol, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  },

  noise(dur, vol, freq = 1200, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf;
    f.type = 'bandpass';
    f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
    s.stop(t + dur + 0.02);
  },

  play(name) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (this.last[name] && now - this.last[name] < 0.045) return; // evita empilhar o mesmo som
    this.last[name] = now;
    switch (name) {
      case 'swing': this.noise(0.12, 0.25, 2500); break;
      case 'shoot': this.tone('triangle', 900, 300, 0.12, 0.18); break;
      case 'fire': this.noise(0.25, 0.25, 600); this.tone('sawtooth', 220, 80, 0.2, 0.06); break;
      case 'hit': this.noise(0.08, 0.4, 900); this.tone('square', 180, 90, 0.08, 0.1); break;
      case 'crit': this.noise(0.1, 0.45, 1400); this.tone('square', 520, 160, 0.12, 0.12); break;
      case 'hurt': this.tone('sawtooth', 300, 90, 0.2, 0.18); break;
      case 'death': this.tone('sawtooth', 260, 40, 0.5, 0.2); break;
      case 'enemyDeath': this.tone('square', 220, 50, 0.25, 0.1); this.noise(0.2, 0.2, 500); break;
      case 'coin': this.tone('square', 990, 990, 0.06, 0.1); this.tone('square', 1320, 1320, 0.1, 0.1, 0.06); break;
      case 'pickup': this.tone('triangle', 520, 880, 0.12, 0.18); break;
      case 'potion': this.tone('sine', 400, 900, 0.25, 0.2); break;
      case 'chest': this.noise(0.15, 0.3, 400); this.tone('triangle', 330, 660, 0.25, 0.15, 0.1); break;
      case 'door': this.noise(0.35, 0.3, 250); break;
      case 'unlock': this.tone('square', 600, 1200, 0.1, 0.12); this.noise(0.2, 0.25, 300, 0.08); break;
      case 'locked': this.tone('square', 160, 120, 0.15, 0.12); break;
      case 'break': this.noise(0.25, 0.45, 350); break;
      case 'spike': this.noise(0.1, 0.25, 3000); break;
      case 'levelup': [523, 659, 784, 1046].forEach((f, i) => this.tone('square', f, f, 0.12, 0.1, i * 0.09)); break;
      case 'stairs': this.tone('triangle', 500, 120, 0.6, 0.2); break;
      case 'boss': this.tone('sawtooth', 110, 55, 1.0, 0.2); this.tone('sawtooth', 165, 82, 1.0, 0.12); break;
      case 'skill': this.tone('sine', 300, 1200, 0.25, 0.15); break;
      case 'dash': this.noise(0.15, 0.2, 1800); break;
      case 'click': this.tone('square', 700, 700, 0.04, 0.08); break;
      case 'error': this.tone('square', 200, 150, 0.12, 0.1); break;
      case 'secret': [392, 523, 659, 784].forEach((f, i) => this.tone('triangle', f, f, 0.18, 0.12, i * 0.12)); break;
      case 'victory': [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone('square', f, f, 0.2, 0.1, i * 0.15)); break;
    }
  },
};
