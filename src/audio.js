// A short, quiet pentatonic chime. The context is created only after an explicit click.
export class Chimes {
  enabled = false;

  async toggle() {
    if (this.enabled) {
      this.enabled = false;
      await this.ctx.suspend();
      return;
    }
    this.ctx ??= new AudioContext();
    await this.ctx.resume();
    this.enabled = true;
    this.play(0.45);
  }

  play(position, accent = false) {
    if (!this.enabled) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    if (now - this.last < 0.09) return;
    this.last = now;
    const scale = [0, 2, 4, 7, 9, 12, 14, 16];
    const index = Math.min(scale.length - 1, Math.floor(position * scale.length));
    const hz = 392 * 2 ** (scale[index] / 12);
    for (const harmonic of accent ? [1, 1.5, 2] : [1, 2]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = hz * harmonic;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.055 / harmonic, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.83);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.85);
    }
  }
}
