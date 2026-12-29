// Synthesised rink sound with WebAudio — no audio files, nothing to load.
// A low granite rumble tracks the sliding stone, sweepers swish, stones clack
// with a pitch set by the hit, and a soft chime marks the score.

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumbleGain = null;
    this.sweepGain = null;
  }

  ensureStarted() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    const noise = this.makeNoiseBuffer();
    this.rumbleGain = this.loopNoise(noise, 110, 0.7);
    this.sweepGain = this.loopNoise(noise, 2400, 2.2);
  }

  makeNoiseBuffer() {
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      // Brown-ish noise: the deep purr of granite on pebbled ice.
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.2;
    }
    return buffer;
  }

  loopNoise(buffer, frequency, q) {
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
    return gain;
  }

  // Called every frame with the fastest stone's speed and the sweep state.
  updateSlide(speed, sweeping) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rumble = this.muted ? 0 : Math.min(0.5, speed * 0.075);
    this.rumbleGain.gain.setTargetAtTime(rumble, t, 0.08);
    const swish = this.muted || !sweeping ? 0 : 0.16;
    this.sweepGain.gain.setTargetAtTime(swish, t, 0.05);
  }

  clack(strength) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 620 + Math.min(900, strength * 260);
    gain.gain.setValueAtTime(Math.min(0.5, 0.12 + strength * 0.16), ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  }

  release() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  }

  chime(points) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i <= Math.min(points, 3); i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = ctx.currentTime + i * 0.13;
      osc.type = 'sine';
      osc.frequency.value = notes[i];
      gain.gain.setValueAtTime(0.14, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.7);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.75);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.updateSlide(0, false);
    return this.muted;
  }
}
