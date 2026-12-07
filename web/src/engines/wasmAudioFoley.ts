import type { HypervisorActivityPhaseId } from '../engine/hypervisorActivityDirector';

interface AudioContextLike {
  readonly state: AudioContextState;
  readonly currentTime: number;
  readonly sampleRate: number;
  readonly destination: AudioNode;
  createGain(): GainNode;
  createOscillator(): OscillatorNode;
  createBiquadFilter(): BiquadFilterNode;
  createBuffer(numberOfChannels: number, length: number, sampleRate: number): AudioBuffer;
  createBufferSource(): AudioBufferSourceNode;
  resume(): Promise<void>;
  suspend(): Promise<void>;
  close(): Promise<void>;
}

export type AudioContextFactory = () => AudioContextLike | null;

export interface WasmAudioFoleyOptions {
  readonly audioContextFactory?: AudioContextFactory;
  readonly attachLifecycleListeners?: boolean;
}

export interface WasmAudioFoleyStatus {
  readonly enabled: boolean;
  readonly contextCreated: boolean;
  readonly externallyPaused: boolean;
  readonly modalPaused: boolean;
  readonly documentHidden: boolean;
  readonly isAudible: boolean;
  readonly disposed: boolean;
}

function defaultAudioContextFactory(): AudioContextLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: new () => AudioContextLike;
    webkitAudioContext?: new () => AudioContextLike;
  };
  const Ctor = win.AudioContext ?? win.webkitAudioContext;
  if (typeof Ctor !== 'function') return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

/**
 * Wave 19G Opt-In Procedural Web Audio Hypervisor Corridor Foley Engine.
 * - Muted by default: creates ZERO AudioContext until user explicitly enables sound.
 * - Zero external audio assets or CDN URLs (100% CSP-safe procedural synthesis).
 * - Auto-silences on tvt:pause-bg-webgl, document.hidden, Docs drawer open, or dispose().
 * - Safe no-op fallback if Web Audio API is unavailable.
 */
export class WasmAudioFoleyEngine {
  private readonly factory: AudioContextFactory;
  private readonly attachListeners: boolean;

  private ctx: AudioContextLike | null = null;
  private masterGain: GainNode | null = null;
  private airflowGain: GainNode | null = null;
  private airflowSource: AudioBufferSourceNode | null = null;
  private humOscA: OscillatorNode | null = null;
  private humOscB: OscillatorNode | null = null;

  private enabled = false;
  private modalPaused = false;
  private externalPaused = false;
  private docHidden = false;
  private disposed = false;
  private listenersAttached = false;

  public constructor(options: WasmAudioFoleyOptions = {}) {
    this.factory = options.audioContextFactory ?? defaultAudioContextFactory;
    this.attachListeners = options.attachLifecycleListeners ?? true;
    if (typeof document !== 'undefined') {
      this.docHidden = document.hidden;
    }
    if (this.attachListeners) {
      this.attachLifecycleEvents();
    }
  }

  public get isEnabled(): boolean {
    return this.enabled;
  }

  public get isAudible(): boolean {
    return (
      !this.disposed &&
      this.enabled &&
      !this.modalPaused &&
      !this.externalPaused &&
      !this.docHidden &&
      this.ctx !== null
    );
  }

  public getStatus(): WasmAudioFoleyStatus {
    return {
      enabled: this.enabled,
      contextCreated: this.ctx !== null,
      externallyPaused: this.externalPaused,
      modalPaused: this.modalPaused,
      documentHidden: this.docHidden,
      isAudible: this.isAudible,
      disposed: this.disposed,
    };
  }

  /**
   * Opt-in toggle. AudioContext is created strictly on first setEnabled(true) call.
   * Returns true if audio is now enabled and available.
   */
  public setEnabled(nextEnabled: boolean): boolean {
    if (this.disposed) return false;
    if (!nextEnabled) {
      this.enabled = false;
      this.syncAudioOutputState();
      return false;
    }

    if (!this.ctx) {
      const created = this.initializeProceduralGraph();
      if (!created) {
        this.enabled = false;
        return false;
      }
    }

    this.enabled = true;
    this.syncAudioOutputState();
    if (this.isAudible) {
      this.playCapabilityPing();
    }
    return true;
  }

  public toggle(): boolean {
    return this.setEnabled(!this.enabled);
  }

  public setExternalPause(paused: boolean): void {
    if (this.disposed) return;
    if (this.externalPaused === paused) return;
    this.externalPaused = paused;
    this.syncAudioOutputState();
  }

  /**
   * Synthesizes domain-authentic Wasm hypervisor cues for each Choreography phase transition.
   */
  public triggerPhaseCue(phase: HypervisorActivityPhaseId): void {
    if (!this.isAudible) return;
    if (phase === 'cold-start') {
      this.playColdStartSpawnBurst();
    } else if (phase === 'rogue-intercept') {
      this.playGuardTrapChime();
    } else if (phase === 'fuel-throttle') {
      this.playFuelExhaustionHaltChime();
    } else {
      this.playZeroEscapeVerifiedChord();
    }
  }

  /**
   * Crisp sub-millisecond cold-start isolate spawn clicks (3 staggered CoW ticks).
   */
  public playColdStartSpawnBurst(): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!this.isAudible || !ctx || !master) return;

    const now = ctx.currentTime;
    const freqs = [1480, 2120, 2960];
    for (let i = 0; i < freqs.length; i++) {
      this.scheduleTone(ctx, master, {
        type: i === 2 ? 'sine' : 'triangle',
        startTime: now + i * 0.036,
        duration: 0.028,
        freqStart: freqs[i],
        freqEnd: freqs[i] * 1.12,
        peakGain: 0.075,
      });
    }
  }

  /**
   * Clean WASI capability-gate verification ping (used on chamber/tour selection).
   */
  public playCapabilityPing(): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!this.isAudible || !ctx || !master) return;

    const now = ctx.currentTime;
    this.scheduleTone(ctx, master, {
      type: 'sine',
      startTime: now,
      duration: 0.065,
      freqStart: 1318.5,
      freqEnd: 1318.5,
      peakGain: 0.06,
    });
    this.scheduleTone(ctx, master, {
      type: 'sine',
      startTime: now + 0.048,
      duration: 0.095,
      freqStart: 1760.0,
      freqEnd: 1760.0,
      peakGain: 0.055,
    });
  }

  /**
   * Sharp PROT_NONE memory-guard trap pulse + emerald containment lock chime.
   */
  public playGuardTrapChime(): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!this.isAudible || !ctx || !master) return;

    const now = ctx.currentTime;
    // Urgent filtered guard-trap sweep
    this.scheduleTone(ctx, master, {
      type: 'sawtooth',
      startTime: now,
      duration: 0.11,
      freqStart: 920,
      freqEnd: 410,
      peakGain: 0.065,
      filterFreq: 1350,
    });
    // Crisp emerald containment lock confirmation
    this.scheduleTone(ctx, master, {
      type: 'sine',
      startTime: now + 0.105,
      duration: 0.17,
      freqStart: 1046.5,
      freqEnd: 1046.5,
      peakGain: 0.06,
    });
    this.scheduleTone(ctx, master, {
      type: 'sine',
      startTime: now + 0.125,
      duration: 0.19,
      freqStart: 1568.0,
      freqEnd: 1568.0,
      peakGain: 0.045,
    });
  }

  /**
   * Stepped descending instruction-fuel exhaustion halt & epoch clamp thud.
   */
  public playFuelExhaustionHaltChime(): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!this.isAudible || !ctx || !master) return;

    const now = ctx.currentTime;
    const steps = [740, 554.4, 370];
    for (let i = 0; i < steps.length; i++) {
      this.scheduleTone(ctx, master, {
        type: 'triangle',
        startTime: now + i * 0.058,
        duration: 0.072,
        freqStart: steps[i],
        freqEnd: steps[i] * 0.94,
        peakGain: 0.07,
        filterFreq: 1600,
      });
    }
    this.scheduleTone(ctx, master, {
      type: 'sine',
      startTime: now + 0.18,
      duration: 0.12,
      freqStart: 220,
      freqEnd: 130,
      peakGain: 0.08,
    });
  }

  /**
   * Clean harmonic audit-verified confirmation triad for Zero-Escape state.
   */
  public playZeroEscapeVerifiedChord(): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!this.isAudible || !ctx || !master) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      this.scheduleTone(ctx, master, {
        type: 'sine',
        startTime: now + i * 0.042,
        duration: 0.22,
        freqStart: notes[i],
        freqEnd: notes[i],
        peakGain: 0.042,
      });
    }
  }

  private initializeProceduralGraph(): boolean {
    const ctx = this.factory();
    if (!ctx) return false;
    try {
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.connect(ctx.destination);

      // 1. Clean high-density edge PoP airflow hum (filtered procedural noise buffer)
      const noiseLen = Math.max(1024, Math.floor(ctx.sampleRate * 2.0));
      const noiseBuffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const channel = noiseBuffer.getChannelData(0);
      let seed = 0x51a7c3d9;
      let pink = 0;
      for (let i = 0; i < noiseLen; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const white = (seed / 0xffffffff) * 2 - 1;
        pink = pink * 0.96 + white * 0.04;
        channel[i] = pink * 2.4;
      }

      const airflowSrc = ctx.createBufferSource();
      airflowSrc.buffer = noiseBuffer;
      airflowSrc.loop = true;

      const airflowBand = ctx.createBiquadFilter();
      airflowBand.type = 'bandpass';
      airflowBand.frequency.setValueAtTime(340, ctx.currentTime);
      airflowBand.Q.setValueAtTime(1.15, ctx.currentTime);

      const airflowGain = ctx.createGain();
      airflowGain.gain.setValueAtTime(0.026, ctx.currentTime);

      airflowSrc.connect(airflowBand);
      airflowBand.connect(airflowGain);
      airflowGain.connect(master);
      airflowSrc.start();

      // 2. Subtle sub-harmonic edge chassis turbine hum (55 Hz + 110.4 Hz)
      const humFilter = ctx.createBiquadFilter();
      humFilter.type = 'lowpass';
      humFilter.frequency.setValueAtTime(175, ctx.currentTime);

      const humGain = ctx.createGain();
      humGain.gain.setValueAtTime(0.022, ctx.currentTime);

      const oscA = ctx.createOscillator();
      oscA.type = 'sine';
      oscA.frequency.setValueAtTime(55.0, ctx.currentTime);

      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.setValueAtTime(110.4, ctx.currentTime);

      oscA.connect(humFilter);
      oscB.connect(humFilter);
      humFilter.connect(humGain);
      humGain.connect(master);

      oscA.start();
      oscB.start();

      this.ctx = ctx;
      this.masterGain = master;
      this.airflowGain = airflowGain;
      this.airflowSource = airflowSrc;
      this.humOscA = oscA;
      this.humOscB = oscB;
      return true;
    } catch {
      try {
        void ctx.close();
      } catch {
        // Ignore close error on failed init
      }
      return false;
    }
  }

  private scheduleTone(
    ctx: AudioContextLike,
    destination: AudioNode,
    spec: {
      readonly type: OscillatorType;
      readonly startTime: number;
      readonly duration: number;
      readonly freqStart: number;
      readonly freqEnd: number;
      readonly peakGain: number;
      readonly filterFreq?: number;
    },
  ): void {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = spec.type;
      osc.frequency.setValueAtTime(spec.freqStart, spec.startTime);
      if (spec.freqEnd !== spec.freqStart) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, spec.freqEnd),
          spec.startTime + spec.duration,
        );
      }

      const attack = Math.min(0.006, spec.duration * 0.25);
      gain.gain.setValueAtTime(0.0001, spec.startTime);
      gain.gain.linearRampToValueAtTime(spec.peakGain, spec.startTime + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, spec.startTime + spec.duration);

      if (spec.filterFreq) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(spec.filterFreq, spec.startTime);
        osc.connect(filter);
        filter.connect(gain);
      } else {
        osc.connect(gain);
      }
      gain.connect(destination);

      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // Ignore disconnect errors after context close
        }
      };
      osc.start(spec.startTime);
      osc.stop(spec.startTime + spec.duration + 0.015);
    } catch {
      // Safe no-op on transient audio scheduling failure
    }
  }

  private syncAudioOutputState(): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;

    const shouldPlay = this.isAudible;
    const now = ctx.currentTime;
    try {
      if (shouldPlay) {
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => undefined);
        }
        master.gain.cancelScheduledValues(now);
        master.gain.setTargetAtTime(0.68, now, 0.045);
      } else {
        master.gain.cancelScheduledValues(now);
        master.gain.setTargetAtTime(0.0001, now, 0.02);
        if (ctx.state === 'running') {
          void ctx.suspend().catch(() => undefined);
        }
      }
    } catch {
      // Safe no-op if context already closed
    }
  }

  private readonly handleModalPause = (ev: Event): void => {
    const paused = Boolean((ev as CustomEvent<{ paused?: boolean }>).detail?.paused);
    if (paused === this.modalPaused) return;
    this.modalPaused = paused;
    this.syncAudioOutputState();
  };

  private readonly handleVisibilityChange = (): void => {
    if (typeof document === 'undefined') return;
    this.docHidden = document.hidden;
    this.syncAudioOutputState();
  };

  private attachLifecycleEvents(): void {
    if (this.listenersAttached) return;
    if (typeof window !== 'undefined') {
      window.addEventListener('tvt:pause-bg-webgl', this.handleModalPause);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
    this.listenersAttached = true;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.enabled = false;

    if (this.listenersAttached) {
      if (typeof window !== 'undefined') {
        window.removeEventListener('tvt:pause-bg-webgl', this.handleModalPause);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      }
      this.listenersAttached = false;
    }

    try {
      this.airflowSource?.stop();
      this.airflowSource?.disconnect();
    } catch {
      // Ignore already stopped
    }
    try {
      this.humOscA?.stop();
      this.humOscA?.disconnect();
      this.humOscB?.stop();
      this.humOscB?.disconnect();
    } catch {
      // Ignore already stopped
    }
    try {
      this.airflowGain?.disconnect();
      this.masterGain?.disconnect();
    } catch {
      // Ignore disconnect errors
    }

    const ctx = this.ctx;
    this.ctx = null;
    this.masterGain = null;
    this.airflowGain = null;
    this.airflowSource = null;
    this.humOscA = null;
    this.humOscB = null;

    if (ctx) {
      void ctx.close().catch(() => undefined);
    }
  }
}
