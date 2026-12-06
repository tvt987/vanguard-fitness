import type { KarvonenZoneCode } from './bioAthlete3dEngine';
import type { MovementModalityId } from './sportsScienceEngine';

export const CADENCE_MIN_SPM = 120;
export const CADENCE_MAX_SPM = 220;
export const PEAK_POWER_THRESHOLD_W = 340;
export const PEAK_POWER_CHIME_COOLDOWN_MS = 1200;

export interface BioLabAudioSample {
  readonly cadenceSpm: number;
  readonly powerW: number;
  readonly karvonenZone: KarvonenZoneCode;
  readonly peakGrfBw: number;
  readonly modality: MovementModalityId;
  readonly simPaused: boolean;
}

export interface BioLabAudioFoleyMetrics {
  readonly supported: boolean;
  readonly enabled: boolean;
  readonly audiblyActive: boolean;
  readonly documentHidden: boolean;
  readonly modalPaused: boolean;
  readonly simPaused: boolean;
  readonly cadencePulsesEmitted: number;
  readonly zoneChimesEmitted: number;
  readonly peakChimesEmitted: number;
  readonly cueChimesEmitted: number;
  readonly lastZone: KarvonenZoneCode | null;
}

export interface AudioParamLike {
  value: number;
  setValueAtTime: (value: number, startTime: number) => unknown;
  linearRampToValueAtTime: (value: number, endTime: number) => unknown;
  exponentialRampToValueAtTime: (value: number, endTime: number) => unknown;
  setTargetAtTime?: (target: number, startTime: number, timeConstant: number) => unknown;
  cancelScheduledValues?: (cancelTime: number) => unknown;
}

export interface GainNodeLike {
  gain: AudioParamLike;
  connect: (destination: unknown) => unknown;
  disconnect?: () => void;
}

export interface OscillatorNodeLike {
  type: OscillatorType;
  frequency: AudioParamLike;
  connect: (destination: unknown) => unknown;
  start: (when?: number) => void;
  stop: (when?: number) => void;
  disconnect?: () => void;
}

export interface BiquadFilterNodeLike {
  type: BiquadFilterType;
  frequency: AudioParamLike;
  Q: AudioParamLike;
  connect: (destination: unknown) => unknown;
  disconnect?: () => void;
}

export interface AudioContextLike {
  readonly state: AudioContextState | string;
  readonly currentTime: number;
  readonly destination: unknown;
  createGain: () => GainNodeLike;
  createOscillator: () => OscillatorNodeLike;
  createBiquadFilter?: () => BiquadFilterNodeLike;
  resume: () => Promise<void> | void;
  suspend?: () => Promise<void> | void;
  close?: () => Promise<void> | void;
}

export interface BioLabAudioFoleyOptions {
  readonly createContext?: () => AudioContextLike | null;
  readonly nowMs?: () => number;
  readonly masterVolume?: number;
}

export interface BioLabAudioFoley {
  readonly isSupported: () => boolean;
  readonly isEnabled: () => boolean;
  readonly isAudiblyActive: () => boolean;
  readonly setEnabled: (enabled: boolean) => boolean;
  readonly toggle: () => boolean;
  readonly setDocumentHidden: (hidden: boolean) => void;
  readonly setModalPaused: (paused: boolean) => void;
  readonly setSimPaused: (paused: boolean) => void;
  readonly attachLifecycleListeners: () => () => void;
  readonly stepTelemetry: (
    dtSec: number,
    sample: BioLabAudioSample,
    nowMs?: number,
  ) => void;
  readonly triggerZoneSwitchChime: (zone: KarvonenZoneCode) => boolean;
  readonly triggerPeakPowerChime: (powerW: number) => boolean;
  readonly triggerCueChime: (variant: 'tour_stop' | 'phase_shift') => boolean;
  readonly getMetrics: () => BioLabAudioFoleyMetrics;
  readonly dispose: () => void;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

/**
 * Computes aerobic footstrike / cadence pulse interval in seconds from SPM.
 */
export function computeCadenceIntervalSec(cadenceSpm: number): number {
  const safeSpm = clamp(cadenceSpm, CADENCE_MIN_SPM, CADENCE_MAX_SPM);
  return 60 / safeSpm;
}

/**
 * Pure musical fifth / fourth frequency pairs mapped cleanly per Karvonen HR zone.
 */
export function zoneChimeFrequencies(zone: KarvonenZoneCode): readonly [number, number] {
  switch (zone) {
    case 'Z1':
      return [392.0, 523.25];
    case 'Z2':
      return [440.0, 587.33];
    case 'Z3':
      return [523.25, 659.25];
    case 'Z4':
      return [587.33, 880.0];
    case 'Z5':
      return [659.25, 987.77];
  }
}

/**
 * Pure predicate gating peak-power telemetry chimes with cooldown debounce
 * so dragging sliders continuously never spams audio bursts.
 */
export function shouldEmitPeakPowerChime(
  prevPowerW: number | null,
  nextPowerW: number,
  lastChimeMs: number,
  nowMs: number,
  cooldownMs = PEAK_POWER_CHIME_COOLDOWN_MS,
): boolean {
  if (!Number.isFinite(nextPowerW) || nextPowerW < PEAK_POWER_THRESHOLD_W) {
    return false;
  }
  if (nowMs - lastChimeMs < cooldownMs) {
    return false;
  }
  if (prevPowerW === null) {
    return false;
  }
  const crossedThreshold =
    prevPowerW < PEAK_POWER_THRESHOLD_W && nextPowerW >= PEAK_POWER_THRESHOLD_W;
  const surgedHigh =
    nextPowerW >= PEAK_POWER_THRESHOLD_W && nextPowerW - prevPowerW >= 35;
  return crossedThreshold || surgedHigh;
}

type AudioContextCtor = new () => AudioContextLike;

export function resolveAudioContextCtor(globalObj?: unknown): AudioContextCtor | null {
  const scope = (globalObj ??
    (typeof window !== 'undefined' ? window : undefined)) as
    | { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor }
    | undefined;
  if (!scope) return null;
  if (typeof scope.AudioContext === 'function') {
    return scope.AudioContext;
  }
  if (typeof scope.webkitAudioContext === 'function') {
    return scope.webkitAudioContext;
  }
  return null;
}

function defaultCreateContext(): AudioContextLike | null {
  const Ctor = resolveAudioContextCtor();
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

/**
 * Opt-In Procedural Web Audio Biomechanics Lab Foley Synthesizer.
 * - Muted by default (zero AudioContext created until user clicks Sound: ON).
 * - Synthesizes clean rhythmic aerobic cadence pulse + crisp zone/peak telemetry chimes.
 * - Auto-silences on tvt:pause-bg-webgl, document.hidden, Docs modal open, or simPaused.
 * - Gracefully degrades to a zero-throw no-op when Web Audio API is unavailable.
 */
export function createBioLabAudioFoley(
  options: BioLabAudioFoleyOptions = {},
): BioLabAudioFoley {
  const createCtx = options.createContext ?? defaultCreateContext;
  const getNowMs =
    options.nowMs ??
    (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const targetVolume = clamp(options.masterVolume ?? 0.24, 0.02, 0.5);

  let ctx: AudioContextLike | null = null;
  let masterGain: GainNodeLike | null = null;
  let supported = options.createContext ? true : resolveAudioContextCtor() !== null;
  let enabled = false;
  let documentHidden = typeof document !== 'undefined' ? document.hidden : false;
  let modalPaused = false;
  let simPaused = false;
  let disposed = false;

  let cadenceAccumSec = 0;
  let stepToggle = 0;
  let lastZone: KarvonenZoneCode | null = null;
  let lastPowerW: number | null = null;
  let lastPeakChimeMs = -PEAK_POWER_CHIME_COOLDOWN_MS;

  let cadencePulsesEmitted = 0;
  let zoneChimesEmitted = 0;
  let peakChimesEmitted = 0;
  let cueChimesEmitted = 0;

  let detachListenersFn: (() => void) | null = null;

  const isAudiblyActive = (): boolean =>
    !disposed &&
    supported &&
    enabled &&
    !documentHidden &&
    !modalPaused &&
    !simPaused &&
    ctx !== null &&
    masterGain !== null;

  const syncGainAndPlaybackState = (): void => {
    if (!ctx || !masterGain || disposed) return;
    const now = ctx.currentTime;
    const shouldPlay = enabled && !documentHidden && !modalPaused && !simPaused;

    try {
      masterGain.gain.cancelScheduledValues?.(now);
      if (shouldPlay) {
        if (ctx.state === 'suspended') {
          void Promise.resolve(ctx.resume()).catch(() => {});
        }
        if (typeof masterGain.gain.setTargetAtTime === 'function') {
          masterGain.gain.setTargetAtTime(targetVolume, now, 0.025);
        } else {
          masterGain.gain.setValueAtTime(targetVolume, now);
        }
      } else {
        if (typeof masterGain.gain.setTargetAtTime === 'function') {
          masterGain.gain.setTargetAtTime(0.0001, now, 0.015);
        } else {
          masterGain.gain.setValueAtTime(0.0001, now);
        }
        if (ctx.state === 'running' && typeof ctx.suspend === 'function') {
          void Promise.resolve(ctx.suspend()).catch(() => {});
        }
      }
    } catch {
      // Never propagate Web Audio scheduling errors into the render loop
    }
  };

  const ensureContext = (): boolean => {
    if (disposed) return false;
    if (ctx && masterGain) return true;
    try {
      const nextCtx = createCtx();
      if (!nextCtx) {
        supported = false;
        return false;
      }
      const nextGain = nextCtx.createGain();
      nextGain.gain.setValueAtTime(0.0001, nextCtx.currentTime);
      nextGain.connect(nextCtx.destination);
      ctx = nextCtx;
      masterGain = nextGain;
      supported = true;
      return true;
    } catch {
      supported = false;
      ctx = null;
      masterGain = null;
      return false;
    }
  };

  const scheduleTone = (
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    delaySec: number,
    durationSec: number,
    peakGain: number,
    filterHz?: number,
  ): void => {
    if (!ctx || !masterGain || disposed) return;
    try {
      const t0 = ctx.currentTime + Math.max(0, delaySec);
      const t1 = t0 + Math.max(0.02, durationSec);
      const osc = ctx.createOscillator();
      const env = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, startFreq), t0);
      if (endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t1);
      }

      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(
        Math.max(0.0002, peakGain),
        t0 + Math.min(0.01, durationSec * 0.2),
      );
      env.gain.exponentialRampToValueAtTime(0.0001, t1);

      if (filterHz && typeof ctx.createBiquadFilter === 'function') {
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(filterHz, t0);
        filter.Q.setValueAtTime(2.4, t0);
        osc.connect(filter);
        filter.connect(env);
      } else {
        osc.connect(env);
      }

      env.connect(masterGain);
      osc.start(t0);
      osc.stop(t1 + 0.01);
    } catch {
      // Graceful safeguard
    }
  };

  const emitCadencePulse = (sample: BioLabAudioSample): void => {
    if (!isAudiblyActive()) return;
    const grfNorm = clamp((sample.peakGrfBw - 1.4) / 2.2, 0, 1);
    const isAccentFoot = stepToggle % 2 === 0;
    stepToggle += 1;

    const startHz =
      sample.modality === 'barbell_squat'
        ? 92
        : sample.modality === 'kettlebell_hinge'
          ? 104
          : isAccentFoot
            ? 122
            : 108;
    const endHz = Math.max(42, startHz * 0.44);
    const thumpGain = (0.14 + grfNorm * 0.14) * (isAccentFoot ? 1.0 : 0.84);
    scheduleTone('sine', startHz, endHz, 0, 0.068, thumpGain);

    const tickHz = isAccentFoot ? 1680 : 1380;
    scheduleTone('triangle', tickHz, tickHz * 0.85, 0.003, 0.022, 0.045, tickHz);

    cadencePulsesEmitted += 1;
  };

  const triggerZoneSwitchChime = (zone: KarvonenZoneCode): boolean => {
    if (!isAudiblyActive()) return false;
    const [f1, f2] = zoneChimeFrequencies(zone);
    scheduleTone('sine', f1, f1, 0, 0.15, 0.12);
    scheduleTone('triangle', f2, f2, 0.055, 0.19, 0.09);
    zoneChimesEmitted += 1;
    return true;
  };

  const triggerPeakPowerChime = (powerW: number): boolean => {
    if (!isAudiblyActive()) return false;
    const boost = clamp((powerW - PEAK_POWER_THRESHOLD_W) / 100, 0, 1);
    const base = 660 + boost * 80;
    scheduleTone('sine', base, base, 0, 0.12, 0.11);
    scheduleTone('sine', base * 1.25, base * 1.25, 0.055, 0.14, 0.11);
    scheduleTone('triangle', base * 1.5, base * 1.5, 0.11, 0.22, 0.1);
    peakChimesEmitted += 1;
    return true;
  };

  const triggerCueChime = (variant: 'tour_stop' | 'phase_shift'): boolean => {
    if (!isAudiblyActive()) return false;
    if (variant === 'tour_stop') {
      scheduleTone('sine', 523.25, 523.25, 0, 0.13, 0.08);
      scheduleTone('sine', 783.99, 783.99, 0.065, 0.18, 0.075);
    } else {
      scheduleTone('triangle', 493.88, 659.25, 0, 0.14, 0.08);
    }
    cueChimesEmitted += 1;
    return true;
  };

  const setEnabled = (nextEnabled: boolean): boolean => {
    if (disposed) return false;
    if (!nextEnabled) {
      enabled = false;
      cadenceAccumSec = 0;
      syncGainAndPlaybackState();
      return false;
    }

    if (!ensureContext()) {
      enabled = false;
      return false;
    }

    enabled = true;
    cadenceAccumSec = 0;
    syncGainAndPlaybackState();

    if (isAudiblyActive()) {
      triggerCueChime('phase_shift');
    }
    return true;
  };

  const toggle = (): boolean => setEnabled(!enabled);

  const setDocumentHidden = (hidden: boolean): void => {
    documentHidden = hidden;
    if (hidden) cadenceAccumSec = 0;
    syncGainAndPlaybackState();
  };

  const setModalPaused = (paused: boolean): void => {
    modalPaused = paused;
    if (paused) cadenceAccumSec = 0;
    syncGainAndPlaybackState();
  };

  const setSimPaused = (paused: boolean): void => {
    simPaused = paused;
    if (paused) cadenceAccumSec = 0;
    syncGainAndPlaybackState();
  };

  const attachLifecycleListeners = (): (() => void) => {
    detachListenersFn?.();
    if (typeof document === 'undefined' && typeof window === 'undefined') {
      return () => {};
    }

    const onVisibility = () => {
      if (typeof document !== 'undefined') {
        setDocumentHidden(document.hidden);
      }
    };
    const onModalPause = (ev: Event) => {
      const paused = Boolean((ev as CustomEvent<{ paused?: boolean }>).detail?.paused);
      setModalPaused(paused);
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('tvt:pause-bg-webgl', onModalPause);
    }

    const detach = () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('tvt:pause-bg-webgl', onModalPause);
      }
      if (detachListenersFn === detach) {
        detachListenersFn = null;
      }
    };
    detachListenersFn = detach;
    return detach;
  };

  const stepTelemetry = (
    dtSec: number,
    sample: BioLabAudioSample,
    nowMs = getNowMs(),
  ): void => {
    if (disposed) return;
    if (sample.simPaused !== simPaused) {
      setSimPaused(sample.simPaused);
    }

    const prevZone = lastZone;
    const prevPower = lastPowerW;
    lastZone = sample.karvonenZone;
    lastPowerW = sample.powerW;

    if (!isAudiblyActive()) {
      return;
    }

    if (prevZone !== null && prevZone !== sample.karvonenZone) {
      triggerZoneSwitchChime(sample.karvonenZone);
    }

    if (shouldEmitPeakPowerChime(prevPower, sample.powerW, lastPeakChimeMs, nowMs)) {
      lastPeakChimeMs = nowMs;
      triggerPeakPowerChime(sample.powerW);
    }

    const safeDt = clamp(dtSec, 0, 0.2);
    if (safeDt <= 0) return;

    const intervalSec = computeCadenceIntervalSec(sample.cadenceSpm);
    cadenceAccumSec += safeDt;
    if (cadenceAccumSec >= intervalSec) {
      cadenceAccumSec %= intervalSec;
      emitCadencePulse(sample);
    }
  };

  const getMetrics = (): BioLabAudioFoleyMetrics => ({
    supported,
    enabled,
    audiblyActive: isAudiblyActive(),
    documentHidden,
    modalPaused,
    simPaused,
    cadencePulsesEmitted,
    zoneChimesEmitted,
    peakChimesEmitted,
    cueChimesEmitted,
    lastZone,
  });

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    enabled = false;
    detachListenersFn?.();
    detachListenersFn = null;

    if (masterGain && ctx) {
      try {
        masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        masterGain.disconnect?.();
      } catch {
        // Ignore teardown issues
      }
    }
    if (ctx && typeof ctx.close === 'function') {
      try {
        void Promise.resolve(ctx.close()).catch(() => {});
      } catch {
        // Ignore teardown issues
      }
    }
    masterGain = null;
    ctx = null;
  };

  return {
    isSupported: () => supported,
    isEnabled: () => enabled,
    isAudiblyActive,
    setEnabled,
    toggle,
    setDocumentHidden,
    setModalPaused,
    setSimPaused,
    attachLifecycleListeners,
    stepTelemetry,
    triggerZoneSwitchChime,
    triggerPeakPowerChime,
    triggerCueChime,
    getMetrics,
    dispose,
  };
}
