// Major pentatonic frequencies spanning C5 to C7 for bright, pleasant merge chimes
const PENTATONIC_NOTES = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66,// D6
  1318.51,// E6
  1567.98,// G6
  1760.0, // A6
  2093.0  // C7
];

export class SoundEffects {
  private ctx: AudioContext | null = null;
  public enabled = true;
  private lastThudTime = 0;

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public playDrop(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(215, now + 0.065);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playThud(intensity: number): void {
    const ctx = this.ensureContext();
    if (!ctx || intensity < 0.1) return;

    const now = ctx.currentTime;
    if (now - this.lastThudTime < 0.065) return;
    this.lastThudTime = now;

    // Soft hollow wooden/rubber "tok" bounce sound
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const startFreq = 185 + intensity * 65;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(78, now + 0.055);

    const peak = Math.min(0.11, 0.03 + intensity * 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playMerge(level: number, comboCount = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const comboStep = Math.max(0, comboCount - 1);
    const noteIdx = Math.min(PENTATONIC_NOTES.length - 1, Math.max(0, level - 1 + comboStep));
    const chimeFreq = PENTATONIC_NOTES[noteIdx];

    // 1. Crisp, bouncy "啵" (bubble pop) transient
    const popOsc = ctx.createOscillator();
    const popGain = ctx.createGain();
    popOsc.type = 'sine';
    const popBase = 260 + Math.min(6, level + comboStep) * 32;
    popOsc.frequency.setValueAtTime(popBase, now);
    popOsc.frequency.exponentialRampToValueAtTime(popBase * 2.55, now + 0.038);
    popOsc.frequency.exponentialRampToValueAtTime(popBase * 1.45, now + 0.072);

    popGain.gain.setValueAtTime(0.001, now);
    popGain.gain.linearRampToValueAtTime(0.16, now + 0.008);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.078);

    popOsc.connect(popGain);
    popGain.connect(ctx.destination);
    popOsc.start(now);
    popOsc.stop(now + 0.082);

    // 2. Bright marimba-like melodic chime
    const chimeOsc = ctx.createOscillator();
    const chimeGain = ctx.createGain();
    chimeOsc.type = 'triangle';
    chimeOsc.frequency.setValueAtTime(chimeFreq, now + 0.012);

    chimeGain.gain.setValueAtTime(0.001, now + 0.012);
    chimeGain.gain.linearRampToValueAtTime(0.13, now + 0.022);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    chimeOsc.connect(chimeGain);
    chimeGain.connect(ctx.destination);
    chimeOsc.start(now + 0.012);
    chimeOsc.stop(now + 0.25);

    // 3. Harmonic chord shimmer on chain combos (2x, 3x, ...)
    if (comboCount >= 2) {
      const ratios = comboCount >= 3 ? [1.25, 1.5, 2.0] : [1.25, 1.5];
      ratios.forEach((ratio, idx) => {
        const start = now + 0.028 + idx * 0.022;
        const harmOsc = ctx.createOscillator();
        const harmGain = ctx.createGain();
        harmOsc.type = 'sine';
        harmOsc.frequency.setValueAtTime(chimeFreq * ratio, start);

        harmGain.gain.setValueAtTime(0.001, start);
        harmGain.gain.linearRampToValueAtTime(0.075 / (idx * 0.35 + 1), start + 0.012);
        harmGain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);

        harmOsc.connect(harmGain);
        harmGain.connect(ctx.destination);
        harmOsc.start(start);
        harmOsc.stop(start + 0.29);
      });
    }
  }

  public playGameOver(victory: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const seq = victory
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
      : [440, 392, 329.63, 261.63];

    seq.forEach((freq, i) => {
      const start = now + i * 0.095;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = victory ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }
}
