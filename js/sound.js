// Every sound is made in code (no audio files): room tone, soft ticks, whooshes, a sub thump, a chime.
export class Sound {
  constructor() { this.on = false; this.ctx = null; }

  enable(on) {
    this.on = on;
    if (on && !this.ctx) this.init();
    if (this.ctx) {
      if (on) this.ctx.resume();
      this.master.gain.linearRampToValueAtTime(on ? .55 : 0, this.ctx.currentTime + .4);
    }
  }

  init() {
    const C = window.AudioContext || window.webkitAudioContext;
    const ctx = this.ctx = new C();
    this.master = ctx.createGain(); this.master.gain.value = 0;
    this.master.connect(ctx.destination);
    // one second of white noise, reused everywhere
    const buf = this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // room tone: low filtered noise that breathes slowly
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
    const g = this.room = ctx.createGain(); g.gain.value = .06;
    const lfo = ctx.createOscillator(); lfo.frequency.value = .07;
    const lg = ctx.createGain(); lg.gain.value = .02;
    lfo.connect(lg).connect(g.gain); lfo.start();
    src.connect(lp).connect(g).connect(this.master); src.start();
  }

  env(node, peak, attack, decay, t = this.ctx.currentTime) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    node.connect(g).connect(this.master);
    return g;
  }
  burst(freq, q, peak, decay, type = 'bandpass') {
    const ctx = this.ctx, s = ctx.createBufferSource(); s.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    s.connect(f); this.env(f, peak, .004, decay);
    s.start(ctx.currentTime, Math.random()); s.stop(ctx.currentTime + decay + .05);
    return f;
  }
  tone(f0, f1, peak, decay, type = 'sine', delay = 0) {
    const ctx = this.ctx, t = ctx.currentTime + delay, o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + decay);
    this.env(o, peak, .006, decay, t); o.start(t); o.stop(t + decay + .05);
  }

  play(name) {
    if (!this.on || !this.ctx) return;
    const ctx = this.ctx;
    switch (name) {
      case 'tick': this.burst(3200, 2, .05, .035); break;
      case 'key': this.burst(2400, 1.2, .1, .03, 'highpass'); this.tone(190, 120, .05, .04); break;
      case 'click': this.tone(520, 300, .12, .09); this.burst(4000, 1, .04, .02); break;
      case 'pop': this.tone(320, 760, .12, .11); break;
      case 'thump': this.tone(92, 44, .5, .22); break;
      case 'slide': this.burst(700, .8, .09, .22); this.tone(140, 90, .1, .18); break;
      case 'chime': this.tone(880, 880, .12, .7); this.tone(1320, 1320, .08, .9, 'sine', .08); this.tone(1760, 1760, .05, 1.1, 'sine', .16); break;
      case 'whoosh': {
        const s = ctx.createBufferSource(); s.buffer = this.noise;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1;
        const t = ctx.currentTime;
        f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(2100, t + .32); f.frequency.exponentialRampToValueAtTime(380, t + .8);
        const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.13, t + .3); g.gain.exponentialRampToValueAtTime(.0001, t + .85);
        s.connect(f).connect(g).connect(this.master); s.start(t, Math.random()); s.stop(t + .9);
        break;
      }
    }
  }
  setNight(n) { if (this.room) this.room.gain.setTargetAtTime(n ? .04 : .06, this.ctx.currentTime, .5); }
}
