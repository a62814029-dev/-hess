// Quiet, wooden chess piece sound synthesizer (Web Audio API, zero external files)

class ChessSounds {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = true;

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const len = Math.floor(ctx.sampleRate * 0.08);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.015));
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  /**
   * Short wooden tap using filtered noise transient + muted hollow wood body tone.
   */
  private playWoodTap(opts: {
    delay?: number;
    bodyFreq: number;
    noiseFreq: number;
    gain: number;
    duration: number;
    q?: number;
  }) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + (opts.delay ?? 0);

    // Filtered noise transient (wood-on-wood click)
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(opts.noiseFreq, now);
    bp.Q.setValueAtTime(opts.q ?? 2.2, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(opts.gain * 0.9, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + opts.duration + 0.02);

    // Warm hollow body resonance
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(opts.bodyFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(70, opts.bodyFreq * 0.58), now + opts.duration);

    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.0001, now);
    oGain.gain.linearRampToValueAtTime(opts.gain * 0.65, now + 0.003);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + opts.duration + 0.02);
  }

  public move() {
    this.playWoodTap({ bodyFreq: 185, noiseFreq: 950, gain: 0.14, duration: 0.055, q: 2.0 });
  }

  public capture() {
    // Slightly sharper wooden piece impact + secondary knock
    this.playWoodTap({ delay: 0, bodyFreq: 155, noiseFreq: 1350, gain: 0.17, duration: 0.06, q: 2.6 });
    this.playWoodTap({ delay: 0.028, bodyFreq: 215, noiseFreq: 1850, gain: 0.11, duration: 0.04, q: 3.0 });
  }

  public castle() {
    this.playWoodTap({ delay: 0, bodyFreq: 175, noiseFreq: 900, gain: 0.13, duration: 0.05 });
    this.playWoodTap({ delay: 0.095, bodyFreq: 195, noiseFreq: 1050, gain: 0.13, duration: 0.055 });
  }

  public check() {
    // Crisp wooden knock + subtle higher wooden rim tick
    this.playWoodTap({ delay: 0, bodyFreq: 210, noiseFreq: 1400, gain: 0.15, duration: 0.055, q: 2.8 });
    this.playWoodTap({ delay: 0.07, bodyFreq: 310, noiseFreq: 2100, gain: 0.1, duration: 0.045, q: 3.5 });
  }

  public checkmate() {
    // Final heavy quiet wooden thud
    this.playWoodTap({ delay: 0, bodyFreq: 145, noiseFreq: 900, gain: 0.19, duration: 0.09, q: 1.8 });
    this.playWoodTap({ delay: 0.11, bodyFreq: 115, noiseFreq: 620, gain: 0.15, duration: 0.11, q: 1.6 });
  }

  public promote() {
    this.playWoodTap({ delay: 0, bodyFreq: 220, noiseFreq: 1150, gain: 0.14, duration: 0.05 });
    this.playWoodTap({ delay: 0.065, bodyFreq: 295, noiseFreq: 1550, gain: 0.13, duration: 0.06 });
  }

  public error() {
    this.playWoodTap({ delay: 0, bodyFreq: 135, noiseFreq: 480, gain: 0.11, duration: 0.06, q: 1.5 });
    this.playWoodTap({ delay: 0.075, bodyFreq: 115, noiseFreq: 400, gain: 0.1, duration: 0.065, q: 1.5 });
  }

  public success() {
    this.playWoodTap({ delay: 0, bodyFreq: 240, noiseFreq: 1200, gain: 0.11, duration: 0.05 });
    this.playWoodTap({ delay: 0.09, bodyFreq: 320, noiseFreq: 1650, gain: 0.11, duration: 0.06 });
  }

  public gameEnd() {
    this.playWoodTap({ delay: 0, bodyFreq: 160, noiseFreq: 850, gain: 0.14, duration: 0.08 });
    this.playWoodTap({ delay: 0.12, bodyFreq: 130, noiseFreq: 650, gain: 0.13, duration: 0.1 });
  }

  private playSoftTone(opts: {
    delay?: number;
    freq: number;
    endFreq?: number;
    gain: number;
    duration: number;
    type?: OscillatorType;
  }) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, now);
    if (opts.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(opts.endFreq, now + opts.duration);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(opts.gain, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + opts.duration + 0.02);
  }

  public uiClick() {
    this.playSoftTone({ freq: 520, endFreq: 400, gain: 0.032, duration: 0.045, type: 'triangle' });
  }

  public uiDing() {
    this.playSoftTone({ delay: 0, freq: 660, gain: 0.045, duration: 0.16, type: 'sine' });
    this.playSoftTone({ delay: 0.08, freq: 880, gain: 0.038, duration: 0.22, type: 'sine' });
  }

  public fanfare() {
    this.playSoftTone({ delay: 0, freq: 523.25, gain: 0.045, duration: 0.18, type: 'triangle' });
    this.playSoftTone({ delay: 0.11, freq: 659.25, gain: 0.045, duration: 0.18, type: 'triangle' });
    this.playSoftTone({ delay: 0.22, freq: 783.99, gain: 0.048, duration: 0.22, type: 'triangle' });
    this.playSoftTone({ delay: 0.34, freq: 1046.5, gain: 0.055, duration: 0.42, type: 'sine' });
  }
}

export const chessSounds = new ChessSounds();
