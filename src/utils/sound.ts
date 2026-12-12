class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx?.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.08, delay = 0): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  roll(): void {
    this.tone(240, 0.06, 'triangle', 0.07, 0);
    this.tone(320, 0.06, 'triangle', 0.07, 0.06);
    this.tone(420, 0.08, 'triangle', 0.08, 0.12);
  }

  step(): void {
    this.tone(540, 0.045, 'sine', 0.04);
  }

  buy(): void {
    this.tone(523.25, 0.08, 'triangle', 0.09, 0);
    this.tone(659.25, 0.08, 'triangle', 0.09, 0.07);
    this.tone(783.99, 0.16, 'triangle', 0.1, 0.14);
  }

  cash(): void {
    this.tone(880, 0.07, 'sine', 0.06, 0);
    this.tone(1174.66, 0.12, 'sine', 0.07, 0.06);
  }

  prison(): void {
    this.tone(220, 0.15, 'sawtooth', 0.06, 0);
    this.tone(165, 0.25, 'sawtooth', 0.06, 0.14);
  }

  card(): void {
    this.tone(440, 0.06, 'sine', 0.06, 0);
    this.tone(587.33, 0.1, 'sine', 0.06, 0.05);
  }

  win(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.tone(f, 0.22, 'triangle', 0.1, idx * 0.1);
    });
  }
}

export const sfx = new SoundEngine();
