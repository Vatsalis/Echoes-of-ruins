import type { Timeline } from './types';

/**
 * Zero-dependency Web Audio API synthesizer for Echoes of the Ruins.
 * Unlocks safely on first user gesture and gracefully degrades if audio is blocked.
 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientOscA: OscillatorNode | null = null;
  private ambientOscB: OscillatorNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private muted = false;
  private startedAmbient = false;
  private currentTimeline: Timeline = 'present';
  private musicTimer: number | null = null;
  private musicStep = 0;

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.42;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.startedAmbient && this.ctx && this.masterGain) {
        this.startAmbientBed();
      }
    } catch {
      // Ignore audio errors on locked devices
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private startAmbientBed(): void {
    if (!this.ctx || !this.masterGain) return;
    this.startedAmbient = true;
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.09;

    this.ambientFilter = this.ctx.createBiquadFilter();
    this.ambientFilter.type = 'lowpass';
    this.ambientFilter.frequency.value = 220;
    this.ambientFilter.Q.value = 1.2;

    this.ambientOscA = this.ctx.createOscillator();
    this.ambientOscA.type = 'triangle';
    this.ambientOscA.frequency.value = 55; // Deep A1 stone resonance

    this.ambientOscB = this.ctx.createOscillator();
    this.ambientOscB.type = 'sine';
    this.ambientOscB.frequency.value = 82.41; // E2 fifth

    this.ambientOscA.connect(this.ambientFilter);
    this.ambientOscB.connect(this.ambientFilter);
    this.ambientFilter.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);

    this.ambientOscA.start();
    this.ambientOscB.start();

    this.startMusicSequencer();
  }

  /**
   * Gentle procedural harp/chime music loop that shifts scale & mood with the timeline:
   * - Collapsed Present: haunted A minor / Dorian arpeggio
   * - Golden Past: warm sunlit C major / F Lydian arpeggio
   */
  private startMusicSequencer(): void {
    if (this.musicTimer !== null) return;
    const playStep = () => {
      if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') {
        return;
      }
      const now = this.ctx.currentTime;
      const step = this.musicStep++;
      const isPast = this.currentTimeline === 'past';

      // Sparse atmospheric bass pad note every 8 steps
      if (step % 8 === 0) {
        const bassProg = isPast
          ? [130.81, 174.61, 196.0, 164.81] // C3, F3, G3, E3
          : [110.0, 146.83, 130.81, 98.0];  // A2, D3, C3, G2
        const bf = bassProg[Math.floor(step / 8) % bassProg.length];
        const pad = this.ctx.createOscillator();
        const padFilter = this.ctx.createBiquadFilter();
        const padGain = this.ctx.createGain();
        pad.type = 'triangle';
        pad.frequency.setValueAtTime(bf, now);
        padFilter.type = 'lowpass';
        padFilter.frequency.setValueAtTime(isPast ? 480 : 320, now);
        padGain.gain.setValueAtTime(0.0001, now);
        padGain.gain.linearRampToValueAtTime(0.055, now + 0.9);
        padGain.gain.exponentialRampToValueAtTime(0.0001, now + 4.8);
        pad.connect(padFilter);
        padFilter.connect(padGain);
        padGain.connect(this.masterGain);
        pad.start(now);
        pad.stop(now + 5.0);
      }

      // Delicate temple chime melody pattern (with intentional breathing rests)
      const pastNotes = [
        523.25, 0, 659.25, 783.99, 659.25, 0, 987.77, 783.99,
        698.46, 0, 523.25, 659.25, 587.33, 0, 783.99, 0,
      ];
      const presentNotes = [
        440.0, 0, 523.25, 659.25, 587.33, 0, 493.88, 0,
        392.0, 0, 440.0, 523.25, 493.88, 0, 329.63, 0,
      ];
      const freq = (isPast ? pastNotes : presentNotes)[step % 16];
      if (freq > 0) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.value = isPast ? 2400 : 1650;

        // Soft harp-like pluck envelope
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(isPast ? 0.05 : 0.042, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 1.95);

        // Subtle shimmering octave overtone on strong beats
        if (step % 4 === 0) {
          const harm = this.ctx.createOscillator();
          const hGain = this.ctx.createGain();
          harm.type = 'triangle';
          harm.frequency.setValueAtTime(freq * 0.5, now);
          hGain.gain.setValueAtTime(0.0001, now);
          hGain.gain.linearRampToValueAtTime(0.028, now + 0.06);
          hGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);
          harm.connect(hGain);
          hGain.connect(this.masterGain);
          harm.start(now);
          harm.stop(now + 2.2);
        }
      }
    };

    playStep();
    this.musicTimer = window.setInterval(playStep, 620);
  }

  public setTimelineAmbient(timeline: Timeline): void {
    this.currentTimeline = timeline;
    if (!this.ctx || !this.ambientFilter || !this.ambientOscA || !this.ambientOscB) return;
    const now = this.ctx.currentTime;
    if (timeline === 'past') {
      // Warm major-ish golden resonance
      this.ambientOscA.frequency.setTargetAtTime(65.41, now, 0.25); // C2
      this.ambientOscB.frequency.setTargetAtTime(98.0, now, 0.25);  // G2
      this.ambientFilter.frequency.setTargetAtTime(360, now, 0.25);
    } else {
      // Cool cavernous slate resonance
      this.ambientOscA.frequency.setTargetAtTime(55.0, now, 0.25);  // A1
      this.ambientOscB.frequency.setTargetAtTime(82.41, now, 0.25); // E2
      this.ambientFilter.frequency.setTargetAtTime(200, now, 0.25);
    }
  }

  public playShift(target: Timeline): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.setTimelineAmbient(target);

    // Harmonic chime chord
    const freqs =
      target === 'past'
        ? [392.0, 523.25, 659.25, 1046.5] // Warm C-major lift
        : [329.63, 440.0, 587.33, 880.0]; // Cool slate suspension

    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * (target === 'past' ? 0.96 : 1.04), now);
      osc.frequency.exponentialRampToValueAtTime(f, now + 0.14);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.16 / (idx + 1), now + 0.025 + idx * 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55 + idx * 0.08);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.72 + idx * 0.1);
    });
  }

  public playBlocked(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc2.type = 'square';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.linearRampToValueAtTime(102, now + 0.18);
    osc2.frequency.setValueAtTime(147, now);
    osc2.frequency.linearRampToValueAtTime(98, now + 0.18);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 460;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.24);
    osc2.stop(now + 0.24);
  }

  public playFootstep(timeline: Timeline): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const pitchVar = 0.92 + Math.random() * 0.16;
    const base = timeline === 'past' ? 128 : 108;

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(base * pitchVar, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.075);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playJump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.12);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playLand(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.17, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playEchoReveal(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.0001, now + i * 0.07);
      gain.gain.linearRampToValueAtTime(0.08, now + i * 0.07 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.9);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 1.0);
    });
  }

  public playPortal(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [261.63, 392.0, 523.25, 783.99, 1046.5].forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * 0.92, now + i * 0.05);
      osc.frequency.exponentialRampToValueAtTime(f * 1.05, now + i * 0.05 + 0.6);
      gain.gain.setValueAtTime(0.0001, now + i * 0.05);
      gain.gain.linearRampToValueAtTime(0.11, now + i * 0.05 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.05 + 0.85);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.9);
    });
  }

  public playRespawn(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.35);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(750, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.35);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  public playEnding(ending: 'shatter' | 'stabilize'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes =
      ending === 'shatter'
        ? [110, 146.83, 220, 329.63, 196]
        : [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = ending === 'shatter' ? 'sawtooth' : 'triangle';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = ending === 'shatter' ? 900 : 1800;

      const t0 = now + idx * 0.09;
      osc.frequency.setValueAtTime(f, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.12, t0 + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.8);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 1.9);
    });
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    try {
      this.ambientOscA?.stop();
      this.ambientOscB?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup issues
    }
    this.ctx = null;
  }
}
