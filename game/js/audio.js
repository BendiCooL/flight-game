// audio.js — sound made from nothing: a WebAudio engine hum whose pitch follows
// the throttle, and short chimes for rings, landings and warnings. No audio
// files, no network, nothing to ship.

/** A tiny synthesiser; silent until the player first interacts (browser rule). */
export function createAudio() {
  const audio = {
    ctx: null, engine: null, engineGain: null, muted: false,
    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.engine = this.ctx.createOscillator();
      this.engine.type = 'sawtooth';
      this.engine.frequency.value = 55;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engine.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engine.start();
    },
    /** Engine hum follows throttle (0..1) and speed; quiet on the ground. */
    setEngine(throttle, speed, airborne) {
      if (!this.ctx || this.muted) return;
      const target = airborne ? 0.045 + throttle * 0.05 : throttle * 0.03;
      this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.1);
      this.engine.frequency.setTargetAtTime(
        52 + throttle * 68 + speed * 0.12, this.ctx.currentTime, 0.15,
      );
    },
    /** A short two-note chime. */
    chime(freq = 880, dur = 0.18) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      for (const [f, at] of [[freq, 0], [freq * 1.5, 0.09]]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        gain.gain.setValueAtTime(0.0001, t + at);
        gain.gain.exponentialRampToValueAtTime(0.16, t + at + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t + at);
        osc.stop(t + at + dur + 0.05);
      }
    },
    /** A low warning buzz. */
    warn() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = 196;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.07, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    },
    toggleMute() {
      this.muted = !this.muted;
      if (this.engineGain) {
        this.engineGain.gain.setTargetAtTime(
          this.muted ? 0 : 0.05, this.ctx.currentTime, 0.05,
        );
      }
      return this.muted;
    },
  };
  return audio;
}
