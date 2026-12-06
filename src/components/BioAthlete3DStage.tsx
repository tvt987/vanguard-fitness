import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ClinicalDaylightPMREM,
  ObsidianLabPMREM,
  StudioStageRuntime,
  dampValue,
  type RenderTier,
} from '../graphics';
import {
  buildObsidianBioLabScene,
  type BioLabSceneHandles,
} from '../graphics/bioLabSceneBuilder';
import type {
  BioTelemetrySnapshot,
  BodySystemId,
} from '../engines/bioAthlete3dEngine';
import {
  MOVEMENT_MODALITIES,
  computeMovementPose,
  type ExtendedCameraMode,
  type MovementModalityId,
  type MovementPose3D,
} from '../engines/sportsScienceEngine';
import {
  STUDIO_EVENTS,
  createFpsTelemetryTracker,
  resolveMotionScale,
} from '../engines/studioRuntime';
import {
  COACH_PHASE_ORDER,
  COACH_PHASE_SPECS,
  evaluateCoachChoreography,
  getCoachPhaseSpec,
  type CoachDirectorState,
  type CoachPhaseId,
} from '../engines/coachActivityDirector';
import {
  TOUR_STOP_ORDER,
  TOUR_STOP_SPECS,
  createCameraTourState,
  evaluateCameraTourPose,
  getTourStopSpecByIndex,
  stepCameraTour,
  type BioLabCameraTourState,
  type MutableCameraTourPose,
} from '../engines/bioLabCameraTour';
import {
  createBioLabAudioFoley,
  type BioLabAudioFoley,
  type BioLabAudioSample,
} from '../engines/bioLabAudioFoley';
import type { Lang } from '../i18n/translations';

export interface BioAthlete3DStageProps {
  readonly lang: Lang;
  readonly dark: boolean;
  readonly powerW: number;
  readonly acwr: number;
  readonly modality: MovementModalityId;
  readonly selectedSystem: BodySystemId;
  readonly cameraMode: ExtendedCameraMode;
  readonly phaseOverride: number | null; // null = live playing, 0..1 = scrubbed phase
  readonly simPaused: boolean;
  readonly telemetry: BioTelemetrySnapshot;
  readonly acsmVo2MlKgMin: number;
  readonly directorState: CoachDirectorState;
  readonly tourState?: BioLabCameraTourState;
  readonly onToggleTour?: () => void;
  readonly onJumpTourStop?: (stopIndex: number) => void;
  readonly onStopTour?: () => void;
  readonly onSyncTourStop?: (stopIndex: number) => void;
  readonly onSelectPhase: (phaseId: CoachPhaseId) => void;
  readonly onToggleAutoCycle: () => void;
  readonly onSelectSystem: (id: BodySystemId) => void;
  readonly onPoseSample?: (pose: MovementPose3D) => void;
}

interface CameraPreset {
  readonly yaw: number;
  readonly pitch: number;
  readonly dist: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly targetZ: number;
}

const CAMERA_PRESETS: Readonly<Record<ExtendedCameraMode, CameraPreset>> = {
  studio_orbit: {
    yaw: -0.24,
    pitch: 0.16,
    dist: 5.18,
    targetX: 0.16,
    targetY: 1.18,
    targetZ: -0.14,
  },
  bio_xray: {
    yaw: 0.24,
    pitch: 0.12,
    dist: 2.55,
    targetX: 0.0,
    targetY: 1.15,
    targetZ: 0.02,
  },
  side_gait: {
    yaw: -0.96,
    pitch: 0.15,
    dist: 3.15,
    targetX: 0.0,
    targetY: 0.92,
    targetZ: 0.0,
  },
  cold_plunge: {
    yaw: -0.22,
    pitch: 0.44,
    dist: 3.75,
    targetX: 2.24,
    targetY: 0.45,
    targetZ: -0.62,
  },
};

const DEFAULT_TOUR_STATE = createCameraTourState(false);

const BioAthlete3DStage: React.FC<BioAthlete3DStageProps> = ({
  lang,
  dark,
  powerW,
  acwr,
  modality,
  selectedSystem,
  cameraMode,
  phaseOverride,
  simPaused,
  telemetry,
  acsmVo2MlKgMin,
  directorState,
  tourState = DEFAULT_TOUR_STATE,
  onToggleTour,
  onJumpTourStop,
  onStopTour,
  onSyncTourStop,
  onSelectPhase,
  onToggleAutoCycle,
  onSelectSystem,
  onPoseSample,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [renderTier, setRenderTier] = useState<RenderTier>('high-gpu');
  const [hoveredSystem, setHoveredSystem] = useState<BodySystemId | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);

  const fpsBadgeRef = useRef<HTMLSpanElement | null>(null);
  const grfBadgeRef = useRef<HTMLSpanElement | null>(null);
  const foleyRef = useRef<BioLabAudioFoley | null>(null);
  const tourRef = useRef<BioLabCameraTourState>(tourState);
  const prevDirectorPhaseRef = useRef<CoachPhaseId>(directorState.phaseId);

  // Latest reactive props synced cleanly into refs so rAF runs with zero React re-renders
  const propsRef = useRef({
    lang,
    dark,
    powerW,
    acwr,
    modality,
    selectedSystem,
    cameraMode,
    phaseOverride,
    simPaused,
    telemetry,
    directorState,
    onStopTour,
    onSyncTourStop,
    onSelectSystem,
    onPoseSample,
  });
  propsRef.current = {
    lang,
    dark,
    powerW,
    acwr,
    modality,
    selectedSystem,
    cameraMode,
    phaseOverride,
    simPaused,
    telemetry,
    directorState,
    onStopTour,
    onSyncTourStop,
    onSelectSystem,
    onPoseSample,
  };

  const orbitRef = useRef({
    dragging: false,
    lastX: 0,
    lastY: 0,
    dragDist: 0,
    userYawOffset: 0,
    userPitchOffset: 0,
    userZoomOffset: 0,
    yaw: CAMERA_PRESETS.studio_orbit.yaw,
    pitch: CAMERA_PRESETS.studio_orbit.pitch,
    dist: CAMERA_PRESETS.studio_orbit.dist,
    tx: CAMERA_PRESETS.studio_orbit.targetX,
    ty: CAMERA_PRESETS.studio_orbit.targetY,
    tz: CAMERA_PRESETS.studio_orbit.targetZ,
  });

  const handlesRef = useRef<BioLabSceneHandles | null>(null);
  const runtimeRef = useRef<StudioStageRuntime | null>(null);
  const pmremDarkRef = useRef<ObsidianLabPMREM | null>(null);
  const pmremLightRef = useRef<ClinicalDaylightPMREM | null>(null);

  // Sync external Tour toggle / manual stop jumps without disturbing live rAF glide
  useEffect(() => {
    const prev = tourRef.current;
    if (prev.active !== tourState.active || prev.stopIndex !== tourState.stopIndex) {
      tourRef.current = tourState;
      if (tourState.active) {
        orbitRef.current.userYawOffset = 0;
        orbitRef.current.userPitchOffset = 0;
        orbitRef.current.userZoomOffset = 0;
        foleyRef.current?.triggerCueChime('tour_stop');
      }
    }
  }, [tourState]);

  // Subtle audio cue when Living World phase shifts while Sound is ON
  useEffect(() => {
    if (prevDirectorPhaseRef.current !== directorState.phaseId) {
      prevDirectorPhaseRef.current = directorState.phaseId;
      foleyRef.current?.triggerCueChime('phase_shift');
    }
  }, [directorState.phaseId]);

  // Keep foley pause state synchronized with simulation pause
  useEffect(() => {
    foleyRef.current?.setSimPaused(simPaused);
  }, [simPaused]);

  // Reset user orbit offset on preset change
  useEffect(() => {
    orbitRef.current.userYawOffset = 0;
    orbitRef.current.userPitchOffset = 0;
    orbitRef.current.userZoomOffset = 0;
  }, [cameraMode]);

  // Apply theme & cached PMREM cubemap with 0ms rebuild cost
  useEffect(() => {
    const handles = handlesRef.current;
    const runtime = runtimeRef.current;
    if (!handles || !runtime) return;
    handles.updateTheme(dark);
    if (dark) {
      pmremDarkRef.current?.applyToScene(handles.scene, 1.05);
    } else {
      pmremLightRef.current?.applyToScene(handles.scene, 0.96);
    }
    runtime.invalidateShadows();
  }, [dark]);

  // Listen to global reset-camera hotkey
  useEffect(() => {
    const onReset = () => {
      propsRef.current.onStopTour?.();
      orbitRef.current.userYawOffset = 0;
      orbitRef.current.userPitchOffset = 0;
      orbitRef.current.userZoomOffset = 0;
    };
    window.addEventListener(STUDIO_EVENTS.resetCamera, onReset);
    return () => window.removeEventListener(STUDIO_EVENTS.resetCamera, onReset);
  }, []);

  const handleToggleSound = () => {
    const foley = foleyRef.current;
    if (!foley) return;
    const nextEnabled = foley.toggle();
    setSoundEnabled(nextEnabled);
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const camera = new THREE.PerspectiveCamera(40, 16 / 10, 0.1, 45);
    const dummyScene = new THREE.Scene();

    const runtime = new StudioStageRuntime({
      container,
      scene: dummyScene,
      camera,
      renderer,
      hasRaycast: true,
      enablePostBloomOnHighGpu: false, // Single-pass HDR GLSL optical glow for GPU/SW parity
      swiftshaderMinFrameIntervalMs: 145,
      swiftshaderMaxDpr: 1.0,
    });
    runtimeRef.current = runtime;
    setRenderTier(runtime.renderTier);

    const handles = buildObsidianBioLabScene(
      runtime.registry,
      runtime.tierProfile.shadowMapSize,
      propsRef.current.dark,
    );
    handlesRef.current = handles;

    // Replace runtime scene reference cleanly by copying built children/bg/fog onto runtime.scene
    // Wait: StudioStageRuntime holds readonly scene, so attach handles.scene contents cleanly:
    while (handles.scene.children.length > 0) {
      runtime.scene.add(handles.scene.children[0]);
    }
    runtime.scene.background = handles.scene.background;
    runtime.scene.fog = handles.scene.fog;
    // Keep handles.updateTheme mutating runtime.scene background/fog directly
    const origUpdateTheme = handles.updateTheme;
    const syncedHandles: BioLabSceneHandles = {
      ...handles,
      scene: runtime.scene,
      updateTheme: (isDark: boolean) => {
        origUpdateTheme(isDark);
        runtime.scene.background = handles.scene.background;
        runtime.scene.fog = handles.scene.fog;
      },
    };
    handlesRef.current = syncedHandles;

    // Pre-bake cached ObsidianLabPMREM & ClinicalDaylightPMREM once at init
    const pmremDark = new ObsidianLabPMREM(runtime.renderer);
    const pmremLight = new ClinicalDaylightPMREM(runtime.renderer);
    pmremDarkRef.current = pmremDark;
    pmremLightRef.current = pmremLight;
    if (propsRef.current.dark) {
      pmremDark.applyToScene(runtime.scene, 1.05);
    } else {
      pmremLight.applyToScene(runtime.scene, 0.96);
    }
    runtime.invalidateShadows();

    // Pointer Orbit / Zoom / Direct 3D Muscle-Group Raycast Picking
    const canvas = runtime.renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'pan-y';
    canvas.style.cursor = 'grab';

    const raycastBodySystem = (clientX: number, clientY: number): BodySystemId | null => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      runtime.scratch.vec2A.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      runtime.scratch.raycaster.setFromCamera(runtime.scratch.vec2A, camera);
      const hits = runtime.scratch.raycaster.intersectObjects(syncedHandles.pickables, false);
      for (const hit of hits) {
        const sys = hit.object.userData?.bodySystem as BodySystemId | undefined;
        if (sys) return sys;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      orbitRef.current.dragging = true;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      orbitRef.current.dragDist = 0;
      canvas.style.cursor = 'grabbing';
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic Playwright pointer capture exceptions
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (orbitRef.current.dragging) {
        const dx = e.clientX - orbitRef.current.lastX;
        const dy = e.clientY - orbitRef.current.lastY;
        orbitRef.current.lastX = e.clientX;
        orbitRef.current.lastY = e.clientY;
        orbitRef.current.dragDist += Math.hypot(dx, dy);
        if (orbitRef.current.dragDist > 8 && tourRef.current.active) {
          tourRef.current = { ...tourRef.current, active: false };
          propsRef.current.onStopTour?.();
        }
        orbitRef.current.userYawOffset -= dx * 0.0075;
        orbitRef.current.userPitchOffset = Math.max(
          -0.25,
          Math.min(0.62, orbitRef.current.userPitchOffset + dy * 0.0055),
        );
      } else {
        const hitSys = raycastBodySystem(e.clientX, e.clientY);
        canvas.style.cursor = hitSys ? 'pointer' : 'grab';
        setHoveredSystem((prev) => (prev === hitSys ? prev : hitSys));
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!orbitRef.current.dragging) return;
      orbitRef.current.dragging = false;
      canvas.style.cursor = 'grab';
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      if (orbitRef.current.dragDist < 7) {
        const picked = raycastBodySystem(e.clientX, e.clientY);
        if (picked) {
          propsRef.current.onSelectSystem(picked);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey || e.altKey)) return;
      e.preventDefault();
      orbitRef.current.userZoomOffset = Math.max(
        -1.35,
        Math.min(2.2, orbitRef.current.userZoomOffset + e.deltaY * 0.0022),
      );
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    const foley = createBioLabAudioFoley();
    const detachFoleyLifecycle = foley.attachLifecycleListeners();
    foleyRef.current = foley;

    const tourPoseScratch: MutableCameraTourPose = {
      yaw: CAMERA_PRESETS.studio_orbit.yaw,
      pitch: CAMERA_PRESETS.studio_orbit.pitch,
      dist: CAMERA_PRESETS.studio_orbit.dist,
      targetX: CAMERA_PRESETS.studio_orbit.targetX,
      targetY: CAMERA_PRESETS.studio_orbit.targetY,
      targetZ: CAMERA_PRESETS.studio_orbit.targetZ,
    };
    const audioSampleScratch: {
      cadenceSpm: number;
      powerW: number;
      karvonenZone: BioLabAudioSample['karvonenZone'];
      peakGrfBw: number;
      modality: MovementModalityId;
      simPaused: boolean;
    } = {
      cadenceSpm: 168,
      powerW: 240,
      karvonenZone: 'Z3',
      peakGrfBw: 2.6,
      modality: 'sprint',
      simPaused: false,
    };

    let phaseRad = 0.48; // Start at dynamic stance foot-strike for vibrant Hero GRF + plantar heatmap!
    let hudTick = 0;
    let lastWallMs = performance.now();
    const fpsTracker = createFpsTelemetryTracker(500);
    const reducedMotionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let reducedMotion = reducedMotionQuery?.matches ?? false;
    const onMotionPrefChange = (ev: MediaQueryListEvent) => {
      reducedMotion = ev.matches;
    };
    reducedMotionQuery?.addEventListener?.('change', onMotionPrefChange);

    runtime.start((dt, elapsedSec, scratch) => {
      const frameWorkStart = performance.now();
      const wallDtSec = Math.min(0.2, Math.max(dt, (frameWorkStart - lastWallMs) * 0.001));
      lastWallMs = frameWorkStart;

      const p = propsRef.current;
      const modSpec =
        MOVEMENT_MODALITIES.find((m) => m.id === p.modality) ?? MOVEMENT_MODALITIES[0];
      const motionScale = resolveMotionScale(reducedMotion, p.simPaused);

      if (p.phaseOverride !== null) {
        phaseRad = p.phaseOverride * Math.PI * 2;
      } else if (motionScale > 0) {
        const cycleHz = (p.telemetry.cadenceSpm / 120) * modSpec.cycleRateScale;
        phaseRad = (phaseRad + dt * motionScale * Math.PI * 2 * cycleHz) % (Math.PI * 2);
      }

      const pose = computeMovementPose(phaseRad, p.powerW, p.acwr, p.modality);

      // Exponential camera damping (zero allocations) — Guided Tour or Manual Preset
      const o = orbitRef.current;
      let targetYaw: number;
      let targetPitch: number;
      let targetDist: number;
      let targetX: number;
      let targetY: number;
      let targetZ: number;
      let camDt = dt;

      if (tourRef.current.active) {
        const tourStep = stepCameraTour(tourRef.current, wallDtSec);
        tourRef.current = tourStep.nextState;
        if (tourStep.stopChanged) {
          foley.triggerCueChime('tour_stop');
          p.onSyncTourStop?.(tourStep.nextState.stopIndex);
        }
        evaluateCameraTourPose(tourRef.current, tourPoseScratch);
        targetYaw = tourPoseScratch.yaw;
        targetPitch = Math.max(0.05, Math.min(0.85, tourPoseScratch.pitch));
        targetDist = Math.max(1.7, Math.min(7.5, tourPoseScratch.dist));
        targetX = tourPoseScratch.targetX;
        targetY = tourPoseScratch.targetY;
        targetZ = tourPoseScratch.targetZ;
        camDt = wallDtSec;
      } else {
        const preset = CAMERA_PRESETS[p.cameraMode];
        targetYaw = preset.yaw + o.userYawOffset;
        targetPitch = Math.max(0.05, Math.min(0.85, preset.pitch + o.userPitchOffset));
        targetDist = Math.max(1.7, Math.min(7.5, preset.dist + o.userZoomOffset));
        targetX = preset.targetX;
        targetY = preset.targetY;
        targetZ = preset.targetZ;
      }

      const dampK = 7.5;
      o.yaw = dampValue(o.yaw, targetYaw, dampK, camDt);
      o.pitch = dampValue(o.pitch, targetPitch, dampK, camDt);
      o.dist = dampValue(o.dist, targetDist, dampK, camDt);
      o.tx = dampValue(o.tx, targetX, dampK, camDt);
      o.ty = dampValue(o.ty, targetY, dampK, camDt);
      o.tz = dampValue(o.tz, targetZ, dampK, camDt);

      const cosP = Math.cos(o.pitch);
      camera.position.set(
        o.tx + Math.sin(o.yaw) * cosP * o.dist,
        o.ty + Math.sin(o.pitch) * o.dist,
        o.tz + Math.cos(o.yaw) * cosP * o.dist,
      );
      camera.lookAt(o.tx, o.ty, o.tz);

      const choreography = evaluateCoachChoreography(
        p.directorState,
        elapsedSec,
        p.telemetry.intensityNorm,
      );

      syncedHandles.updateFrame({
        dt,
        elapsedSec,
        pose,
        telemetry: p.telemetry,
        selectedSystem: p.selectedSystem,
        cameraMode: p.cameraMode,
        modality: p.modality,
        dark: p.dark,
        scratch,
        choreography,
      });

      audioSampleScratch.cadenceSpm = p.telemetry.cadenceSpm;
      audioSampleScratch.powerW = p.powerW;
      audioSampleScratch.karvonenZone = p.telemetry.karvonenZone;
      audioSampleScratch.peakGrfBw = pose.jointTorques.peakGrfBw;
      audioSampleScratch.modality = p.modality;
      audioSampleScratch.simPaused = p.simPaused;
      foley.stepTelemetry(dt, audioSampleScratch, frameWorkStart);

      const frameWorkMs = Math.max(0.8, performance.now() - frameWorkStart);
      const effectiveFrameMs =
        runtime.tierProfile.minFrameIntervalMs > 0 ? frameWorkMs : dt * 1000;
      const fpsSnap = fpsTracker.recordFrame(effectiveFrameMs, performance.now());
      if (fpsSnap && fpsBadgeRef.current) {
        const clampedFps = Math.min(60, Math.max(1, Math.round(fpsSnap.fps)));
        fpsBadgeRef.current.textContent = p.simPaused
          ? p.lang === 'en'
            ? 'PAUSED'
            : 'TẠM DỪNG'
          : `${clampedFps} FPS · ${frameWorkMs.toFixed(1)}ms`;
      }

      hudTick += 1;
      if (hudTick % 6 === 0 && grfBadgeRef.current) {
        grfBadgeRef.current.textContent = `${pose.jointTorques.peakGrfBw.toFixed(2)} BW`;
      }
    });

    // Render immediate first frame so Hero shot & __TVT_STAGE_METRICS__ are warm on mount
    runtime.renderSingleFrame(0.016);

    return () => {
      detachFoleyLifecycle();
      foley.dispose();
      foleyRef.current = null;
      reducedMotionQuery?.removeEventListener?.('change', onMotionPrefChange);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      pmremDark.dispose();
      pmremLight.dispose();
      pmremDarkRef.current = null;
      pmremLightRef.current = null;
      handlesRef.current = null;
      runtimeRef.current = null;
      runtime.dispose();
    };
  }, []);

  const activeSys = telemetry.bodySystems[hoveredSystem ?? selectedSystem];
  const activePhaseSpec = getCoachPhaseSpec(directorState.phaseId);
  const activeTourSpec = getTourStopSpecByIndex(tourState.stopIndex);
  const verdictStyle =
    telemetry.acwrVerdict === 'INJURY DANGER'
      ? 'border-rose-500/60 bg-rose-950/85 text-rose-200'
      : telemetry.acwrVerdict === 'OVERREACH'
        ? 'border-amber-500/60 bg-amber-950/85 text-amber-200'
        : 'border-emerald-500/50 bg-slate-950/85 text-emerald-300';

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#070b12]"
      data-testid="vanguard-3d-stage"
    >
      {webglUnavailable ? (
        <div className="flex h-full w-full items-center justify-center p-6 text-center font-mono-num text-xs text-slate-300">
          {lang === 'en'
            ? 'WebGL2 context unavailable — deterministic physiology labs remain active.'
            : 'WebGL2 không khả dụng — các phòng thí nghiệm sinh học vẫn hoạt động đầy đủ.'}
        </div>
      ) : (
        <div ref={mountRef} className="h-full w-full" />
      )}

      {/* Top-Left Telemetry Strip (Contrast >= 7:1, zero WebGL stall!) */}
      <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-wrap items-center gap-1.5">
        <div className="flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#0b1628]/92 px-2.5 py-1.5">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: telemetry.zoneColorHex }}
          />
          <span className="font-mono-num text-[11px] font-bold text-slate-100">
            {telemetry.karvonenZone}
          </span>
          <span className="font-mono-num text-[11px] text-slate-300">
            {telemetry.heartRateBpm} bpm
          </span>
          <span className="text-slate-600">|</span>
          <span className="font-mono-num text-[11px] font-semibold text-lime-300">
            {telemetry.bloodLactateMmol.toFixed(2)} mM
          </span>
          <span className="hidden sm:inline text-slate-600">|</span>
          <span className="hidden sm:inline font-mono-num text-[11px] text-sky-300">
            VO2 {acsmVo2MlKgMin.toFixed(1)}
          </span>
          <span className="hidden md:inline text-slate-600">|</span>
          <span
            ref={grfBadgeRef}
            className="hidden md:inline font-mono-num text-[11px] font-semibold text-amber-300"
          >
            2.61 BW
          </span>
        </div>
      </div>

      {/* Top-Right ACWR & Runtime Tier Badge */}
      <div className="pointer-events-none absolute right-3 top-3 z-10 flex items-center gap-1.5">
        <div
          className={`rounded-lg border px-2.5 py-1.5 font-mono-num text-[10px] font-bold tracking-wider ${verdictStyle}`}
        >
          ACWR {telemetry.acwr.toFixed(2)} · {telemetry.acwrVerdict}
        </div>
        <div
          data-testid="stage-fps-pill"
          className="hidden sm:flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0b1628]/92 px-2 py-1.5 font-mono-num text-[10px] font-semibold text-slate-200"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-lime-400" />
          <span ref={fpsBadgeRef}>60 FPS · 1.6ms</span>
          <span className="text-slate-500">
            | {renderTier === 'high-gpu' ? 'GPU' : 'SW'}
          </span>
        </div>
      </div>

      {/* Wave 19 Compact Stage Toolbar: Procedural Foley Audio (Opt-In) + 4-Stop Guided Tour */}
      <div
        data-testid="stage-media-toolbar"
        className="absolute right-3 top-12 z-20 flex flex-col items-end gap-1.5"
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="stage-audio-toggle"
            aria-pressed={soundEnabled}
            onClick={handleToggleSound}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono-num text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
              soundEnabled
                ? 'border-lime-400/90 bg-[#0b1628]/95 text-lime-300'
                : 'border-slate-700/85 bg-[#0b1628]/92 text-slate-300 hover:border-slate-500 hover:text-slate-100'
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-3 w-3 shrink-0"
              aria-hidden="true"
            >
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              {soundEnabled ? (
                <>
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </>
              ) : (
                <>
                  <line x1="22" y1="9" x2="16" y2="15" />
                  <line x1="16" y1="9" x2="22" y2="15" />
                </>
              )}
            </svg>
            <span>
              {lang === 'en'
                ? soundEnabled
                  ? 'Sound: ON'
                  : 'Sound: OFF'
                : soundEnabled
                  ? 'Âm Thanh: BẬT'
                  : 'Âm Thanh: TẮT'}
            </span>
          </button>

          <button
            type="button"
            data-testid="stage-tour-toggle"
            aria-pressed={tourState.active}
            onClick={() => onToggleTour?.()}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono-num text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
              tourState.active
                ? 'border-cyan-400/90 bg-cyan-500/20 text-cyan-200'
                : 'border-slate-700/85 bg-[#0b1628]/92 text-slate-200 hover:border-cyan-400/70 hover:text-cyan-200'
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-3 w-3 shrink-0"
              aria-hidden="true"
            >
              <path d="M23 7l-7 5 7 5V7z" />
              <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
            </svg>
            <span>
              {tourState.active
                ? `Tour ${tourState.stopIndex + 1}/${TOUR_STOP_ORDER.length}`
                : lang === 'en'
                  ? 'Tour'
                  : 'Tour 3D'}
            </span>
          </button>
        </div>

        {tourState.active && (
          <div
            data-testid="stage-tour-banner"
            className="flex max-w-[290px] sm:max-w-[360px] items-center gap-2 rounded-lg border border-cyan-500/55 bg-[#0b1628]/95 px-2.5 py-1 font-mono-num text-[10px] text-slate-100"
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: activeTourSpec.accentHex }}
            />
            <span className="truncate font-semibold text-cyan-200">
              <span className="hidden sm:inline">
                {lang === 'en' ? activeTourSpec.labelEn : activeTourSpec.labelVi}
              </span>
              <span className="sm:hidden">
                {lang === 'en' ? activeTourSpec.shortEn : activeTourSpec.shortVi}
              </span>
            </span>
            <div className="ml-auto flex shrink-0 items-center gap-1">
              {TOUR_STOP_ORDER.map((stopId, idx) => {
                const stopSpec = TOUR_STOP_SPECS[stopId];
                const isCurrent = tourState.stopIndex === idx;
                return (
                  <button
                    key={stopId}
                    type="button"
                    data-testid={`stage-tour-stop-${idx}`}
                    aria-label={lang === 'en' ? stopSpec.labelEn : stopSpec.labelVi}
                    aria-pressed={isCurrent}
                    onClick={() => onJumpTourStop?.(idx)}
                    className={`h-4 w-4 rounded border text-[9px] font-bold leading-none transition-colors cursor-pointer ${
                      isCurrent
                        ? 'border-cyan-300 bg-cyan-400 text-[#08090c]'
                        : 'border-slate-700 bg-slate-900/90 text-slate-400 hover:border-slate-500 hover:text-slate-100'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom-Left Compact Picked/Hovered Muscle Callout (Zero Label Soup) */}
      <div className="pointer-events-none absolute bottom-[58px] left-3 z-10 hidden sm:block max-w-[270px] rounded-lg border border-slate-700/80 bg-[#0b1628]/92 px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: activeSys.hexColor }}
            />
            <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-slate-100">
              {lang === 'en' ? activeSys.shortLabelEn : activeSys.shortLabelVi}
            </span>
          </div>
          <span className="font-mono-num text-[10px] font-bold text-lime-300">
            EMG {Math.round(activeSys.activation * 100)}%
          </span>
        </div>
        <div className="mt-1 flex items-center gap-3 font-mono-num text-[10px] text-slate-300">
          <span>SmO2 {activeSys.smo2Pct}%</span>
          <span>
            Lac {activeSys.lactateClearanceMmolMin >= 0 ? '+' : ''}
            {activeSys.lactateClearanceMmolMin.toFixed(2)}
          </span>
          <span>{activeSys.jointImpactG.toFixed(1)}G</span>
        </div>
      </div>

      {/* Bottom-Right Spatial Hint */}
      <div className="pointer-events-none absolute bottom-[58px] right-3 z-10 hidden xl:block rounded-md border border-slate-700/70 bg-[#0b1628]/88 px-2.5 py-1 font-mono-num text-[10px] text-slate-300">
        {lang === 'en'
          ? 'Orbit · Zoom · Click 3D muscle · 4.8°C Cryo Basin'
          : 'Xoay · Phóng · Chạm cơ 3D · Bể Lạnh 4.8°C'}
      </div>

      {/* Wave 18 Performance Lab Living Session Bar (4 Choreography Phases + Auto-Cycle) */}
      <div
        data-testid="living-session-bar"
        className="absolute bottom-2.5 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-slate-700/85 bg-[#0b1628]/94 px-2 py-1.5"
      >
        <div className="hidden lg:flex items-center gap-2 min-w-0 pl-1">
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: activePhaseSpec.accentHex }}
          />
          <span className="shrink-0 font-mono-num text-[10px] font-bold uppercase tracking-wider text-slate-100">
            {lang === 'en' ? 'COACH LAB' : 'HLV 3D'}
          </span>
          <span className="truncate max-w-[148px] font-mono-num text-[10px] text-slate-300">
            {lang === 'en' ? activePhaseSpec.cueEn : activePhaseSpec.cueVi}
          </span>
        </div>

        <div
          className="grid flex-1 grid-cols-2 gap-1 sm:flex sm:flex-none sm:items-center"
          role="group"
          aria-label={
            lang === 'en'
              ? 'Performance Lab Living Session Phases'
              : 'Chu trình Huấn Luyện Sinh Cơ Học 3D'
          }
        >
          {COACH_PHASE_ORDER.map((phaseId) => {
            const spec = COACH_PHASE_SPECS[phaseId];
            const active = directorState.phaseId === phaseId;
            return (
              <button
                key={phaseId}
                type="button"
                data-testid={`living-phase-${phaseId}`}
                aria-pressed={active}
                onClick={() => onSelectPhase(phaseId)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1 font-mono-num text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'border-lime-400/90 bg-slate-800/95 text-slate-50 shadow-[0_0_0_1px_rgba(163,230,53,0.35)]'
                    : 'border-slate-700/70 bg-slate-900/75 text-slate-300 hover:border-slate-500 hover:text-slate-100'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: spec.accentHex }}
                />
                <span className="truncate">
                  {lang === 'en' ? spec.labelEn : spec.labelVi}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          data-testid="living-autocycle-toggle"
          aria-pressed={directorState.autoCycle}
          onClick={onToggleAutoCycle}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 font-mono-num text-[10px] font-bold transition-colors cursor-pointer ${
            directorState.autoCycle
              ? 'border-emerald-400/80 bg-emerald-500/20 text-emerald-200'
              : 'border-slate-700/80 bg-slate-900/75 text-slate-400 hover:border-slate-500 hover:text-slate-200'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-3 w-3 shrink-0"
            aria-hidden="true"
          >
            <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
            <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
            <path d="M16 16h5v5" />
          </svg>
          <span>{lang === 'en' ? 'Auto' : 'Tự Động'}</span>
        </button>
      </div>
    </div>
  );
};

export default BioAthlete3DStage;
