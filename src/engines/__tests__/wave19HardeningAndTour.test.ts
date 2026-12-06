/// <reference types="vite/client" />
import { describe, expect, it, vi } from 'vitest';
import viteConfigRaw from '../../../vite.config.ts?raw';
import {
  PEAK_POWER_THRESHOLD_W,
  computeCadenceIntervalSec,
  createBioLabAudioFoley,
  resolveAudioContextCtor,
  shouldEmitPeakPowerChime,
  zoneChimeFrequencies,
  type AudioContextLike,
  type AudioParamLike,
  type BioLabAudioSample,
} from '../bioLabAudioFoley';
import {
  TOUR_STOP_ORDER,
  TOUR_STOP_SPECS,
  createCameraTourState,
  evaluateCameraTourPose,
  getTourStopSpecByIndex,
  jumpCameraTourStop,
  smootherstep01,
  startCameraTour,
  stepCameraTour,
  stopCameraTour,
  toggleCameraTour,
  type MutableCameraTourPose,
} from '../bioLabCameraTour';
import { detectRenderTier } from '../../graphics/studioStageRuntime';

const SOURCE_MODULES = import.meta.glob<string>(
  ['../../**/*.ts', '../../**/*.tsx', '../../**/*.css', '!../../**/*.test.ts'],
  { query: '?raw', eager: true, import: 'default' },
);

function createMockAudioParam(initial = 0): AudioParamLike {
  return {
    value: initial,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  };
}

function createMockAudioContext() {
  let state: AudioContextState = 'suspended';
  const oscStarts = vi.fn();
  const oscStops = vi.fn();
  const suspendFn = vi.fn(() => {
    state = 'suspended';
  });
  const resumeFn = vi.fn(() => {
    state = 'running';
  });
  const closeFn = vi.fn(() => {
    state = 'closed';
  });

  const ctx: AudioContextLike = {
    get state() {
      return state;
    },
    currentTime: 1.0,
    destination: { id: 'mock-destination' },
    createGain: vi.fn(() => ({
      gain: createMockAudioParam(1),
      connect: vi.fn(),
      disconnect: vi.fn(),
    })),
    createOscillator: vi.fn(() => ({
      type: 'sine' as OscillatorType,
      frequency: createMockAudioParam(440),
      connect: vi.fn(),
      start: oscStarts,
      stop: oscStops,
      disconnect: vi.fn(),
    })),
    createBiquadFilter: vi.fn(() => ({
      type: 'bandpass' as BiquadFilterType,
      frequency: createMockAudioParam(1200),
      Q: createMockAudioParam(2),
      connect: vi.fn(),
      disconnect: vi.fn(),
    })),
    resume: resumeFn,
    suspend: suspendFn,
    close: closeFn,
  };

  return { ctx, oscStarts, oscStops, suspendFn, resumeFn, closeFn };
}

describe('Wave 19A — Zero-Lag Bundle, Preload, Shadow & Concurrent Hardening', () => {
  it('excludes ProjectDocsDrawer, workbench-deep, and postprocessing from Vite modulePreload', () => {
    expect(viteConfigRaw).toContain('modulePreload');
    expect(viteConfigRaw).toContain('resolveDependencies');
    expect(viteConfigRaw).toContain('ProjectDocsDrawer');
    expect(viteConfigRaw).toContain('workbench-deep');
    expect(viteConfigRaw).toContain('postprocessing');
  });

  it('uses lazy dynamic import() for bloom postprocessing, BasicShadowMap on SwiftShader, and downscaled shadows', () => {
    const runtimeSrc =
      Object.entries(SOURCE_MODULES).find(([file]) =>
        file.endsWith('studioStageRuntime.ts'),
      )?.[1] ?? '';

    expect(runtimeSrc).not.toMatch(/^\s*import\s+.*EffectComposer/m);
    expect(runtimeSrc).not.toMatch(/^\s*import\s+.*UnrealBloomPass/m);
    expect(runtimeSrc).not.toMatch(/^\s*import\s+.*RenderPass/m);
    expect(runtimeSrc).not.toMatch(/^\s*import\s+.*OutputPass/m);
    expect(runtimeSrc).toContain("import('three/examples/jsm/postprocessing/EffectComposer.js')");
    expect(runtimeSrc).toContain("import('three/examples/jsm/postprocessing/UnrealBloomPass.js')");
    expect(runtimeSrc).toContain('THREE.BasicShadowMap');
    expect(runtimeSrc).not.toContain('shadowMapSize: 2048');

    const swProfile = detectRenderTier(null);
    expect(swProfile.tier).toBe('balanced-swiftshader');
    expect(swProfile.shadowMapSize).toBe(512);
    expect(swProfile.enableBloom).toBe(false);

    const mockHwGl = {
      getExtension: () => null,
      getParameter: () => 'ANGLE (NVIDIA RTX 4070)',
      RENDERER: 0x1f01,
      VENDOR: 0x1f00,
    } as unknown as WebGL2RenderingContext;
    const hwProfile = detectRenderTier(mockHwGl);
    expect(hwProfile.tier).toBe('high-gpu');
    expect(hwProfile.shadowMapSize).toBeLessThanOrEqual(1024);
  });

  it('enforces zero backdrop-filter / backdrop-blur and wires React 19 concurrent hooks on slider pipelines', () => {
    for (const [file, content] of Object.entries(SOURCE_MODULES)) {
      expect(content, `backdrop-blur found in ${file}`).not.toContain('backdrop-blur');
      expect(content, `backdrop-filter found in ${file}`).not.toContain('backdrop-filter');
    }

    const appSrc =
      Object.entries(SOURCE_MODULES).find(([f]) => f.endsWith('/App.tsx'))?.[1] ?? '';
    const workbenchSrc =
      Object.entries(SOURCE_MODULES).find(([f]) =>
        f.endsWith('/BioLabWorkbench.tsx'),
      )?.[1] ?? '';
    const drawerSrc =
      Object.entries(SOURCE_MODULES).find(([f]) =>
        f.endsWith('/PhysiologyDrawer.tsx'),
      )?.[1] ?? '';

    expect(appSrc).toContain('useDeferredValue');
    expect(appSrc).toContain('startTransition');
    expect(workbenchSrc).toContain('useDeferredValue');
    expect(workbenchSrc).toContain('startTransition');
    expect(drawerSrc).toContain('useDeferredValue');
    expect(drawerSrc).toContain('startTransition');
  });
});

describe('Wave 19D — 4-Stop Guided Cinematic Camera Tour Kinematics', () => {
  it('defines all 4 domain stops in exact sequence with EN/VI labels', () => {
    expect(TOUR_STOP_ORDER).toEqual([
      'athlete_force_plate',
      'coach_console',
      'mocap_halo_heat',
      'full_performance_lab',
    ]);
    for (const [idx, id] of TOUR_STOP_ORDER.entries()) {
      const spec = TOUR_STOP_SPECS[id];
      expect(spec.index).toBe(idx);
      expect(spec.labelEn.length).toBeGreaterThan(6);
      expect(spec.labelVi.length).toBeGreaterThan(6);
      expect(spec.durationSec).toBeGreaterThan(3);
      expect(spec.pose.dist).toBeGreaterThanOrEqual(2.2);
    }
  });

  it('evaluates C2 quintic smootherstep with exact boundary clamping and midpoint symmetry', () => {
    expect(smootherstep01(-1)).toBe(0);
    expect(smootherstep01(0)).toBe(0);
    expect(smootherstep01(0.5)).toBeCloseTo(0.5, 6);
    expect(smootherstep01(1)).toBe(1);
    expect(smootherstep01(2.5)).toBe(1);
    expect(smootherstep01(0.25)).toBeLessThan(0.25);
    expect(smootherstep01(0.75)).toBeGreaterThan(0.75);
  });

  it('glides smoothly across all 4 stops, wraps cleanly, and reuses pre-allocated pose buffer', () => {
    let state = createCameraTourState(false);
    expect(state.active).toBe(false);

    state = toggleCameraTour(state);
    expect(state.active).toBe(true);
    expect(state.stopIndex).toBe(0);

    const out: MutableCameraTourPose = {
      yaw: 0,
      pitch: 0,
      dist: 0,
      targetX: 0,
      targetY: 0,
      targetZ: 0,
    };

    const startPose = evaluateCameraTourPose(state, out);
    expect(startPose).toBe(out);
    const fullLabPose = TOUR_STOP_SPECS.full_performance_lab.pose;
    expect(startPose.dist).toBeCloseTo(fullLabPose.dist, 4);

    const midState = { ...state, stopElapsedSec: 0.725 };
    evaluateCameraTourPose(midState, out);
    expect(out.dist).toBeLessThan(fullLabPose.dist);
    expect(out.dist).toBeGreaterThan(TOUR_STOP_SPECS.athlete_force_plate.pose.dist);

    let transitions = 0;
    for (let i = 0; i < 200; i += 1) {
      const stepped = stepCameraTour(state, 0.15);
      state = stepped.nextState;
      if (stepped.stopChanged) transitions += 1;
    }
    expect(transitions).toBeGreaterThanOrEqual(4);
    expect(state.loopCount).toBeGreaterThanOrEqual(1);

    const jumped = jumpCameraTourStop(state, 2);
    expect(jumped.active).toBe(true);
    expect(jumped.stopIndex).toBe(2);
    expect(getTourStopSpecByIndex(jumped.stopIndex).id).toBe('mocap_halo_heat');

    const stopped = stopCameraTour(jumped);
    expect(stopped.active).toBe(false);
    expect(stepCameraTour(stopped, 0.2).nextState).toBe(stopped);
    expect(stepCameraTour(startCameraTour(stopped, 1), Number.NaN).stopChanged).toBe(false);
  });
});

describe('Wave 19D — Opt-In Procedural Web Audio Biomechanics Foley & Fallback', () => {
  const baseSample: BioLabAudioSample = {
    cadenceSpm: 180,
    powerW: 240,
    karvonenZone: 'Z3',
    peakGrfBw: 2.6,
    modality: 'sprint',
    simPaused: false,
  };

  it('starts muted by default and degrades cleanly when Web Audio API is unavailable', () => {
    expect(resolveAudioContextCtor({})).toBeNull();

    const unsupportedFoley = createBioLabAudioFoley({
      createContext: () => null,
    });
    expect(unsupportedFoley.isEnabled()).toBe(false);
    expect(unsupportedFoley.isAudiblyActive()).toBe(false);

    expect(unsupportedFoley.setEnabled(true)).toBe(false);
    expect(unsupportedFoley.isSupported()).toBe(false);
    expect(unsupportedFoley.isEnabled()).toBe(false);

    expect(() =>
      unsupportedFoley.stepTelemetry(0.4, baseSample, 1000),
    ).not.toThrow();
    expect(unsupportedFoley.triggerZoneSwitchChime('Z4')).toBe(false);
    expect(unsupportedFoley.triggerPeakPowerChime(380)).toBe(false);
    expect(() => unsupportedFoley.dispose()).not.toThrow();

    const throwingFoley = createBioLabAudioFoley({
      createContext: () => {
        throw new Error('AudioContext blocked');
      },
    });
    expect(throwingFoley.toggle()).toBe(false);
    expect(throwingFoley.isSupported()).toBe(false);
  });

  it('synthesizes cadence pulses, zone-switch chimes, peak-power chimes, and auto-silences on pause/hidden/Docs', () => {
    expect(computeCadenceIntervalSec(180)).toBeCloseTo(1 / 3, 4);
    expect(zoneChimeFrequencies('Z5')[1]).toBeGreaterThan(zoneChimeFrequencies('Z1')[1]);
    expect(shouldEmitPeakPowerChime(280, PEAK_POWER_THRESHOLD_W, -2000, 1000)).toBe(true);
    expect(shouldEmitPeakPowerChime(280, PEAK_POWER_THRESHOLD_W, 500, 1000)).toBe(false);

    const mock = createMockAudioContext();
    let createdCount = 0;
    const foley = createBioLabAudioFoley({
      createContext: () => {
        createdCount += 1;
        return mock.ctx;
      },
    });

    expect(foley.isEnabled()).toBe(false);
    expect(createdCount).toBe(0);
    foley.stepTelemetry(0.5, baseSample, 1000);
    expect(createdCount).toBe(0);

    expect(foley.toggle()).toBe(true);
    expect(createdCount).toBe(1);
    expect(mock.resumeFn).toHaveBeenCalled();
    expect(foley.isAudiblyActive()).toBe(true);

    foley.stepTelemetry(0.18, baseSample, 1200);
    foley.stepTelemetry(0.18, baseSample, 1400);
    foley.stepTelemetry(0.18, baseSample, 1600);
    foley.stepTelemetry(0.18, baseSample, 1800);
    expect(foley.getMetrics().cadencePulsesEmitted).toBeGreaterThanOrEqual(2);

    foley.stepTelemetry(
      0.05,
      { ...baseSample, karvonenZone: 'Z5', powerW: 365 },
      3500,
    );
    expect(foley.getMetrics().zoneChimesEmitted).toBe(1);
    expect(foley.getMetrics().peakChimesEmitted).toBe(1);
    expect(mock.oscStarts).toHaveBeenCalled();

    foley.setModalPaused(true);
    expect(foley.isAudiblyActive()).toBe(false);
    expect(mock.suspendFn).toHaveBeenCalled();
    const pulsesBeforePause = foley.getMetrics().cadencePulsesEmitted;
    foley.stepTelemetry(0.5, baseSample, 5000);
    expect(foley.getMetrics().cadencePulsesEmitted).toBe(pulsesBeforePause);

    foley.setModalPaused(false);
    expect(foley.isAudiblyActive()).toBe(true);
    foley.setDocumentHidden(true);
    expect(foley.isAudiblyActive()).toBe(false);

    foley.dispose();
    expect(mock.closeFn).toHaveBeenCalledTimes(1);
    expect(foley.isEnabled()).toBe(false);
  });
});
