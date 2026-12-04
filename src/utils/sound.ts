class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private alarmEnabled = true;

  public isMuted() {
    return this.muted;
  }

  public setMuted(m: boolean) {
    this.muted = m;
  }

  public isAlarmEnabled() {
    return this.alarmEnabled;
  }

  public setAlarmEnabled(enabled: boolean) {
    this.alarmEnabled = enabled;
  }

  private getCtx(ignoreMute = false): AudioContext | null {
    if ((!ignoreMute && this.muted) || typeof window === 'undefined') return null;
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

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.08,
    delay = 0,
    ignoreMute = false
  ) {
    const ctx = this.getCtx(ignoreMute);
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  public playEarn(isCombo = false) {
    this.tone(523.25, 0.14, 'triangle', 0.09, 0);
    this.tone(659.25, 0.16, 'triangle', 0.09, 0.06);
    this.tone(783.99, 0.24, 'sine', 0.1, 0.12);
    if (isCombo) {
      this.tone(1046.5, 0.35, 'sine', 0.11, 0.18);
    }
  }

  public playRevoke() {
    this.tone(329.63, 0.14, 'sine', 0.07, 0);
    this.tone(246.94, 0.22, 'sine', 0.07, 0.08);
  }

  public playFlip() {
    this.tone(440, 0.07, 'sine', 0.05, 0);
  }

  public playSpend() {
    this.tone(587.33, 0.12, 'triangle', 0.08, 0);
    this.tone(493.88, 0.14, 'triangle', 0.08, 0.08);
    this.tone(783.99, 0.28, 'sine', 0.09, 0.16);
  }

  public playLocked() {
    this.tone(190, 0.12, 'sawtooth', 0.04, 0);
    this.tone(160, 0.16, 'sawtooth', 0.04, 0.08);
  }

  public playTimerComplete() {
    this.tone(523.25, 0.3, 'sine', 0.1, 0);
    this.tone(659.25, 0.3, 'sine', 0.1, 0.18);
    this.tone(783.99, 0.4, 'sine', 0.1, 0.36);
    this.tone(1046.5, 0.6, 'sine', 0.11, 0.56);
  }

  /**
   * Offline Web Audio API single chime cadence played once when Focus Timer or
   * Active Leisure Pass hits 00:00 and Alarm Sound is ON.
   */
  public playAlarmChime() {
    if (!this.alarmEnabled) return;
    // Warm crystalline bell arpeggio + gentle harmonic shimmer (~1.9s single cadence)
    const notes: Array<{ freq: number; dur: number; gain: number; delay: number; type: OscillatorType }> = [
      { freq: 587.33, dur: 0.42, gain: 0.12, delay: 0, type: 'sine' },       // D5
      { freq: 1174.66, dur: 0.26, gain: 0.045, delay: 0, type: 'triangle' }, // D6 overtone
      { freq: 739.99, dur: 0.42, gain: 0.12, delay: 0.18, type: 'sine' },    // F#5
      { freq: 880.0, dur: 0.48, gain: 0.13, delay: 0.36, type: 'sine' },     // A5
      { freq: 1174.66, dur: 0.72, gain: 0.14, delay: 0.54, type: 'sine' },   // D6
      { freq: 880.0, dur: 0.38, gain: 0.1, delay: 0.96, type: 'sine' },      // Echo A5
      { freq: 1174.66, dur: 0.85, gain: 0.13, delay: 1.14, type: 'sine' },   // Echo D6
    ];
    for (const n of notes) {
      this.tone(n.freq, n.dur, n.type, n.gain, n.delay, true);
    }
  }
}

export const soundFx = new SoundEngine();
