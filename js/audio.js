/*
  AUDIO – un mini sound system psytrance generato con la Web Audio API.
  Nessun file mp3: cassa, basso "rolling" e hi-hat sono sintetizzati.
  Più la festa cresce (`intensity` 0..1), più strati si aggiungono.
  Il browser permette l'audio solo dopo un gesto dell'utente: per questo
  si avvia dal pulsante "Fai partire la festa".
  Questo file è un "modulo ES": importa ciò che gli serve (CONFIG)
  ed esporta ciò che offre (Music). Niente variabili globali.
*/
import { CONFIG } from './config.js';

export const Music = {
  ctx: null,
  master: null,
  on: true,
  intensity: 0,
  nextStep: 0,
  step: 0,

  start() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
    this.nextStep = this.ctx.currentTime + 0.05;
    this.startTime = this.nextStep;
  },

  // 0..1: vale 1 sul colpo di cassa e scende fino al prossimo. Serve per far pulsare le luci a tempo.
  pulse() {
    if (!this.ctx) return 0;
    const beatLen = 60 / CONFIG.music.bpm;
    const phase = ((this.ctx.currentTime - this.startTime) % beatLen) / beatLen;
    return Math.max(0, 1 - phase * 2.5);
  },

  toggle() {
    this.on = !this.on;
    if (this.master) this.master.gain.value = this.on ? 0.35 : 0;
  },

  // Scheduler: prenota le note leggermente in anticipo (tecnica "lookahead")
  update() {
    if (!this.ctx) return;
    const sixteenth = 60 / CONFIG.music.bpm / 4;
    while (this.nextStep < this.ctx.currentTime + 0.1) {
      this.playStep(this.step, this.nextStep);
      this.nextStep += sixteenth;
      this.step = (this.step + 1) % 16;
    }
  },

  playStep(step, t) {
    const beat = step % 4 === 0;
    if (beat) this.kick(t);
    else if (this.intensity > 0.05) this.bass(t, step);      // basso tra le casse
    if (this.intensity > 0.35 && step % 4 === 2) this.hat(t);
    if (this.intensity > 0.7 && step % 8 === 6) this.zap(t);
  },

  kick(t) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + 0.26);
  },

  bass(t, step) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
    o.type = 'sawtooth';
    o.frequency.value = step % 8 === 7 ? 55 * 1.5 : 55;
    f.type = 'lowpass';
    f.frequency.value = 300 + this.intensity * 1200;
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    o.connect(f).connect(g).connect(this.master);
    o.start(t); o.stop(t + 0.11);
  },

  hat(t) {
    const len = 0.04, buf = this.ctx.createBuffer(1, this.ctx.sampleRate * len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = buf; f.type = 'highpass'; f.frequency.value = 7000; g.gain.value = 0.15;
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
  },

  zap(t) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(1800, t);
    o.frequency.exponentialRampToValueAtTime(200, t + 0.15);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + 0.16);
  },

  // Piccolo effetto "pling" quando una guardia si converte
  convert() {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime;
    [660, 880, 1320].forEach((freq, i) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'triangle'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.08, t + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.05 + 0.2);
      o.connect(g).connect(this.master);
      o.start(t + i * 0.05); o.stop(t + i * 0.05 + 0.21);
    });
  },
};
