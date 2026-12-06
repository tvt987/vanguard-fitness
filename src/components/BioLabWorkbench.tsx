import React, {
  lazy,
  startTransition,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  BODY_SYSTEM_ORDER,
  computeBioTelemetry,
  type BodySystemId,
} from '../engines/bioAthlete3dEngine';
import {
  createCoachDirectorState,
  getCoachPhaseSpec,
  selectCoachPhase,
  stepCoachDirector,
  toggleCoachAutoCycle,
  type CoachDirectorState,
  type CoachPhaseId,
} from '../engines/coachActivityDirector';
import {
  createCameraTourState,
  jumpCameraTourStop,
  stopCameraTour,
  toggleCameraTour,
  type BioLabCameraTourState,
} from '../engines/bioLabCameraTour';
import {
  LAB_MAX_POWER_W,
  LAB_MIN_POWER_W,
  MOVEMENT_MODALITIES,
  computeAcsmRunningVo2,
  computeMovementPose,
  powerWattsToSpeedKmh,
  type ExtendedCameraMode,
  type MovementModalityId,
} from '../engines/sportsScienceEngine';
import type { ApiConnectionMode } from '../engines/apiClient';
import type { PeriodizationInput } from '../engines/periodizationEngine';
import type { ReadinessZonesResult } from '../engines/readinessEngine';
import { STUDIO_EVENTS } from '../engines/studioRuntime';
import type { Lang } from '../i18n/translations';
import type { DrawerTabId } from './PhysiologyDrawer';
import {
  AlertTriangleIcon,
  CameraSideIcon,
  OrbitIcon,
  PulseIcon,
  ScanXRayIcon,
  ShieldIcon,
  SnowflakeIcon,
} from './Icons';

const BioAthlete3DStage = lazy(() => import('./BioAthlete3DStage'));
const PhysiologyDrawer = lazy(() => import('./PhysiologyDrawer'));

export interface BioLabWorkbenchProps {
  readonly lang: Lang;
  readonly dark: boolean;
  readonly massKg: number;
  readonly readinessResult: ReadinessZonesResult;
  readonly periodizationInput: PeriodizationInput;
  readonly apiMode: ApiConnectionMode;
  readonly onPrintBlueprint: () => void;
}

export const BioLabWorkbench: React.FC<BioLabWorkbenchProps> = ({
  lang,
  dark,
  massKg,
  readinessResult,
  periodizationInput,
  apiMode,
  onPrintBlueprint,
}) => {
  const [powerW, setPowerW] = useState<number>(240);
  const [acwr, setAcwr] = useState<number>(1.04);
  const [gradePct, setGradePct] = useState<number>(1.0);
  const [modality, setModality] = useState<MovementModalityId>('sprint');
  const [selectedSystem, setSelectedSystem] = useState<BodySystemId>('cardiopulmonary');
  const [cameraMode, setCameraMode] = useState<ExtendedCameraMode>('studio_orbit');
  const [drawerTab, setDrawerTab] = useState<DrawerTabId>('anatomy');
  const [compareFatigue, setCompareFatigue] = useState<boolean>(false);
  const [simPaused, setSimPaused] = useState<boolean>(false);
  const [phaseOverride, setPhaseOverride] = useState<number | null>(null);
  const [leftOpen, setLeftOpen] = useState<boolean>(true);
  const [rightOpen, setRightOpen] = useState<boolean>(true);
  const [directorState, setDirectorState] = useState<CoachDirectorState>(() =>
    createCoachDirectorState('warmup_scan', true),
  );
  const [tourState, setTourState] = useState<BioLabCameraTourState>(() =>
    createCameraTourState(false),
  );
  const prevPhaseRef = useRef<CoachPhaseId>(directorState.phaseId);

  useEffect(() => {
    const onToggleSim = () => {
      setSimPaused((p) => !p);
      setPhaseOverride(null);
    };
    window.addEventListener(STUDIO_EVENTS.toggleSim, onToggleSim);
    return () => window.removeEventListener(STUDIO_EVENTS.toggleSim, onToggleSim);
  }, []);

  // Low-frequency (4Hz) choreography timer driving auto-cycle with zero 60Hz React renders
  useEffect(() => {
    if (!directorState.autoCycle || simPaused) return;
    const id = window.setInterval(() => {
      startTransition(() => {
        setDirectorState((prev) => stepCoachDirector(prev, 0.25));
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [directorState.autoCycle, simPaused]);

  // Harmonize athlete intensity & modality whenever the active Living World phase transitions
  useEffect(() => {
    if (prevPhaseRef.current === directorState.phaseId) return;
    prevPhaseRef.current = directorState.phaseId;
    const spec = getCoachPhaseSpec(directorState.phaseId);
    startTransition(() => {
      setCompareFatigue(false);
      setPowerW(spec.recommendedPowerW);
      setAcwr(spec.recommendedAcwr);
      setModality(spec.recommendedModality);
      setSelectedSystem(spec.recommendedSystem);
    });
  }, [directorState.phaseId]);

  const handleSelectCoachPhase = (phaseId: CoachPhaseId) => {
    setSimPaused(false);
    setPhaseOverride(null);
    const spec = getCoachPhaseSpec(phaseId);
    startTransition(() => {
      setDirectorState((prev) => selectCoachPhase(prev, phaseId, false));
      setCompareFatigue(false);
      setPowerW(spec.recommendedPowerW);
      setAcwr(spec.recommendedAcwr);
      setModality(spec.recommendedModality);
      setSelectedSystem(spec.recommendedSystem);
    });
  };

  const handleToggleAutoCycle = () => {
    startTransition(() => {
      setDirectorState((prev) => toggleCoachAutoCycle(prev));
    });
  };

  const handleToggleTour = useCallback(() => {
    setTourState((prev) => toggleCameraTour(prev));
  }, []);

  const handleJumpTourStop = useCallback((stopIndex: number) => {
    setTourState((prev) => jumpCameraTourStop(prev, stopIndex));
  }, []);

  const handleStopTour = useCallback(() => {
    setTourState((prev) => stopCameraTour(prev));
  }, []);

  const handleSyncTourStop = useCallback((stopIndex: number) => {
    startTransition(() => {
      setTourState((prev) =>
        prev.active && prev.stopIndex !== stopIndex
          ? {
              ...prev,
              prevStopIndex: prev.stopIndex,
              stopIndex,
              stopElapsedSec: 0,
            }
          : prev,
      );
    });
  }, []);

  const effectiveAcwr = compareFatigue ? 1.65 : acwr;
  const effectivePower = compareFatigue ? Math.max(powerW, 360) : powerW;

  const deferredPower = useDeferredValue(effectivePower);
  const deferredAcwr = useDeferredValue(effectiveAcwr);
  const deferredGradePct = useDeferredValue(gradePct);
  const deferredPhaseOverride = useDeferredValue(phaseOverride);

  const telemetry = useMemo(
    () => computeBioTelemetry(Math.min(effectivePower, 380), effectiveAcwr),
    [effectivePower, effectiveAcwr],
  );

  const deferredTelemetry = useMemo(
    () => computeBioTelemetry(Math.min(deferredPower, 380), deferredAcwr),
    [deferredPower, deferredAcwr],
  );

  const latestPose = useMemo(
    () =>
      computeMovementPose(
        (deferredPhaseOverride ?? 0.24) * Math.PI * 2,
        deferredPower,
        deferredAcwr,
        modality,
      ),
    [deferredPhaseOverride, deferredPower, deferredAcwr, modality],
  );

  const acsmVo2 = useMemo(
    () => computeAcsmRunningVo2(powerWattsToSpeedKmh(deferredPower), deferredGradePct / 100),
    [deferredPower, deferredGradePct],
  );

  const handleInjectOvertraining = () => {
    startTransition(() => {
      setCompareFatigue(false);
      setPowerW(380);
      setAcwr(1.65);
      setSelectedSystem('calves_achilles');
    });
  };

  const handlePrescribeDeload = () => {
    startTransition(() => {
      setCompareFatigue(false);
      setPowerW(165);
      setAcwr(0.98);
      setSelectedSystem('cardiopulmonary');
    });
  };

  const cameras: ReadonlyArray<{
    readonly id: ExtendedCameraMode;
    readonly en: string;
    readonly vi: string;
    readonly icon: React.ReactNode;
  }> = [
    {
      id: 'studio_orbit',
      en: 'Lab Orbit',
      vi: 'Lab 3D',
      icon: <OrbitIcon className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: 'bio_xray',
      en: 'Bio-XRay',
      vi: 'X-Quang',
      icon: <ScanXRayIcon className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: 'side_gait',
      en: 'Side GRF',
      vi: 'Lực GRF',
      icon: <CameraSideIcon className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: 'cold_plunge',
      en: '4.8°C Cryo',
      vi: 'Lạnh 4.8°C',
      icon: <SnowflakeIcon className="h-3.5 w-3.5 shrink-0" />,
    },
  ];

  return (
    <section
      id="top"
      className="no-print flex flex-col border-b border-[var(--vg-border)] bg-[var(--vg-bg)] lg:h-[calc(100vh-52px)] lg:min-h-[680px] lg:max-h-[848px]"
      aria-label="Obsidian Olympic Biomechanics Lab"
    >
      {/* Main 3-Pane Persistent A2 CAD/CAE Bio-Lab Stage */}
      <div className="flex flex-1 flex-col lg:flex-row lg:min-h-0 overflow-hidden">
        {/* Left Rail (220px desktop, collapsible -> expands canvas!) */}
        <aside
          className={`order-2 lg:order-1 shrink-0 border-t lg:border-t-0 lg:border-r border-[var(--vg-border)] bg-[var(--vg-surface)] transition-all duration-200 ${
            leftOpen ? 'w-full lg:w-[220px]' : 'hidden lg:hidden'
          } overflow-y-auto`}
        >
          <div className="p-2.5 space-y-3">
            {/* Anatomical System Tree */}
            <div>
              <div className="flex items-center justify-between px-1">
                <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[var(--vg-muted)]">
                  {lang === 'en' ? 'ANATOMY TREE' : 'HỆ CƠ GIẢI PHẪU'}
                </span>
                <span className="font-mono-num text-[9px] text-[var(--vg-accent)]">
                  3D PICK
                </span>
              </div>
              <div className="mt-1.5 space-y-1">
                {BODY_SYSTEM_ORDER.map((id) => {
                  const sys = telemetry.bodySystems[id];
                  const active = selectedSystem === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      data-testid={`anatomy-node-${id}`}
                      onClick={() => {
                        setSelectedSystem(id);
                        setDrawerTab('anatomy');
                      }}
                      className={`flex w-full items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--vg-accent)] bg-[var(--vg-surface-alt)] text-[var(--vg-ink)]'
                          : 'border-transparent hover:border-[var(--vg-border)] hover:bg-[var(--vg-bg)] text-[var(--vg-muted)]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: sys.hexColor }}
                        />
                        <span className="truncate font-mono-num text-[10px] font-semibold">
                          {lang === 'en' ? sys.shortLabelEn : sys.shortLabelVi}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono-num text-[10px] font-bold text-sky-400">
                        {sys.smo2Pct}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4 Interactive Movement Modalities */}
            <div className="border-t border-[var(--vg-border)] pt-2.5">
              <div className="px-1 font-mono-num text-[10px] font-bold uppercase tracking-wider text-[var(--vg-muted)]">
                {lang === 'en' ? 'MOVEMENT MODE' : 'CHẾ ĐỘ VẬN ĐỘNG'}
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-1">
                {MOVEMENT_MODALITIES.map((mod) => {
                  const active = modality === mod.id;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      data-testid={`modality-${mod.id}`}
                      onClick={() => {
                        setModality(mod.id);
                        setSelectedSystem(mod.primarySystem);
                      }}
                      className={`truncate rounded-md border px-1.5 py-1.5 font-mono-num text-[10px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'border-[#a3e635] bg-[#a3e635] text-[#08090c]'
                          : 'border-[var(--vg-border)] bg-[var(--vg-bg)] text-[var(--vg-muted)] hover:text-[var(--vg-ink)]'
                      }`}
                    >
                      {lang === 'en' ? mod.shortEn : mod.shortVi}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scenario Injectors (ACWR Overload / Deload) */}
            <div className="border-t border-[var(--vg-border)] pt-2.5 space-y-1.5">
              <div className="px-1 font-mono-num text-[10px] font-bold uppercase tracking-wider text-[var(--vg-muted)]">
                {lang === 'en' ? 'LOAD INJECTOR' : 'MÔ PHỎNG TẢI'}
              </div>
              <button
                type="button"
                data-testid="inject-overtraining-btn"
                onClick={handleInjectOvertraining}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-500/15 px-2 py-1.5 font-mono-num text-[10px] font-bold text-rose-400 transition-colors hover:bg-rose-500/25 cursor-pointer"
              >
                <AlertTriangleIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {lang === 'en' ? 'ACWR 1.65 Spike' : 'Quá Tải ACWR 1.65'}
                </span>
              </button>
              <button
                type="button"
                data-testid="prescribe-deload-btn"
                onClick={handlePrescribeDeload}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-2 py-1.5 font-mono-num text-[10px] font-bold text-emerald-400 transition-colors hover:bg-emerald-500/25 cursor-pointer"
              >
                <ShieldIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {lang === 'en' ? 'Autonomic Deload' : 'Xả Tải Phục Hồi'}
                </span>
              </button>
            </div>
          </div>
        </aside>

        {/* Center Persistent 3D Biomechanics Lab Stage (>= 64% width x >= 780px height on 1440x900!) */}
        <div className="relative order-1 lg:order-2 h-[390px] sm:h-[460px] lg:h-full lg:flex-1 lg:min-w-0">
          <Suspense
            fallback={
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#070b12] font-mono-num text-xs text-slate-300">
                <PulseIcon className="h-6 w-6 animate-pulse text-lime-400" />
                <span>
                  {lang === 'en'
                    ? 'Initializing Obsidian Olympic Biomechanics Lab...'
                    : 'Đang nạp Phòng Lab Sinh Cơ Học Obsidian...'}
                </span>
              </div>
            }
          >
            <BioAthlete3DStage
              lang={lang}
              dark={dark}
              powerW={effectivePower}
              acwr={effectiveAcwr}
              modality={modality}
              selectedSystem={selectedSystem}
              cameraMode={cameraMode}
              phaseOverride={phaseOverride}
              simPaused={simPaused}
              telemetry={telemetry}
              acsmVo2MlKgMin={acsmVo2}
              directorState={directorState}
              tourState={tourState}
              onToggleTour={handleToggleTour}
              onJumpTourStop={handleJumpTourStop}
              onStopTour={handleStopTour}
              onSyncTourStop={handleSyncTourStop}
              onSelectPhase={handleSelectCoachPhase}
              onToggleAutoCycle={handleToggleAutoCycle}
              onSelectSystem={(id) => {
                startTransition(() => {
                  setSelectedSystem(id);
                  setDrawerTab('anatomy');
                });
              }}
            />
          </Suspense>

          {/* Subtle Rail Collapse Toggles (Desktop only, zero obstruction) */}
          <button
            type="button"
            data-testid="toggle-left-rail"
            onClick={() => setLeftOpen((o) => !o)}
            aria-label="Toggle anatomy rail"
            className="hidden lg:flex absolute left-2 top-1/2 -translate-y-1/2 z-20 h-9 w-4 items-center justify-center rounded border border-slate-700/80 bg-[#0b1628]/85 font-mono-num text-[10px] text-slate-300 hover:border-lime-400 hover:text-lime-300 cursor-pointer"
          >
            {leftOpen ? '<' : '>'}
          </button>
          <button
            type="button"
            data-testid="toggle-right-rail"
            onClick={() => setRightOpen((o) => !o)}
            aria-label="Toggle physiology drawer"
            className="hidden lg:flex absolute right-2 top-1/2 -translate-y-1/2 z-20 h-9 w-4 items-center justify-center rounded border border-slate-700/80 bg-[#0b1628]/85 font-mono-num text-[10px] text-slate-300 hover:border-lime-400 hover:text-lime-300 cursor-pointer"
          >
            {rightOpen ? '>' : '<'}
          </button>
        </div>

        {/* Right Collapsible Physiology Inspector Drawer (296px desktop) */}
        <aside
          className={`order-3 shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--vg-border)] bg-[var(--vg-surface)] ${
            rightOpen ? 'w-full lg:w-[296px]' : 'hidden lg:hidden'
          } lg:h-full overflow-hidden`}
        >
          <Suspense
            fallback={
              <div className="p-4 font-mono-num text-xs text-[var(--vg-muted)]">
                Loading inspector...
              </div>
            }
          >
            <PhysiologyDrawer
              lang={lang}
              activeTab={drawerTab}
              onChangeTab={setDrawerTab}
              selectedSystem={selectedSystem}
              powerW={deferredPower}
              acwr={deferredAcwr}
              gradePct={deferredGradePct}
              onChangeGradePct={(pct) => startTransition(() => setGradePct(pct))}
              massKg={massKg}
              modality={modality}
              compareFatigue={compareFatigue}
              onToggleCompareFatigue={() =>
                startTransition(() => setCompareFatigue((v) => !v))
              }
              telemetry={deferredTelemetry}
              latestPose={latestPose}
              readinessResult={readinessResult}
              periodizationInput={periodizationInput}
              apiMode={apiMode}
              onInjectOvertraining={handleInjectOvertraining}
              onPrescribeDeload={handlePrescribeDeload}
              onPrintBlueprint={onPrintBlueprint}
            />
          </Suspense>
        </aside>
      </div>

      {/* Persistent 56px Bottom Power (100-420W), Gait-Phase Scrubber & 4-Camera Dock */}
      <div className="shrink-0 border-t border-[var(--vg-border)] bg-[var(--vg-surface)] px-3 py-2 lg:h-[56px] lg:py-0">
        <div className="flex h-full flex-col gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
          {/* Power Output 100W..420W Scrubber */}
          <div className="flex items-center gap-2.5 lg:w-[290px] shrink-0">
            <span className="shrink-0 font-mono-num text-[10px] font-bold uppercase tracking-wider text-[var(--vg-muted)]">
              {lang === 'en' ? 'POWER' : 'CÔNG SUẤT'}
            </span>
            <input
              type="range"
              min={LAB_MIN_POWER_W}
              max={LAB_MAX_POWER_W}
              step={5}
              value={powerW}
              data-testid="power-output-slider"
              onChange={(e) => {
                setCompareFatigue(false);
                setPowerW(Number(e.target.value));
              }}
              className="vg-slider flex-1"
              aria-label="Output Power Watts"
            />
            <span className="w-[54px] shrink-0 text-right font-mono-num text-xs font-bold text-[var(--vg-accent)]">
              {effectivePower}W
            </span>
          </div>

          {/* Movement-Phase Playback Scrubber */}
          <div className="flex items-center gap-2 lg:w-[270px] shrink-0">
            <button
              type="button"
              data-testid="phase-play-toggle"
              onClick={() => {
                setSimPaused((p) => !p);
                setPhaseOverride(null);
              }}
              className="shrink-0 rounded border border-[var(--vg-border)] bg-[var(--vg-bg)] px-2 py-1 font-mono-num text-[10px] font-bold text-[var(--vg-ink)] hover:border-[var(--vg-accent)] cursor-pointer"
            >
              {simPaused || phaseOverride !== null
                ? lang === 'en'
                  ? 'PLAY'
                  : 'CHẠY'
                : lang === 'en'
                  ? 'PAUSE'
                  : 'DỪNG'}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round((phaseOverride ?? latestPose?.phaseNorm ?? 0.25) * 100)}
              data-testid="movement-phase-scrubber"
              onChange={(e) => setPhaseOverride(Number(e.target.value) / 100)}
              className="vg-slider flex-1"
              aria-label="Movement phase cycle percent"
            />
            <span className="w-[40px] shrink-0 text-right font-mono-num text-[10px] text-[var(--vg-muted)]">
              {Math.round((phaseOverride ?? latestPose?.phaseNorm ?? 0.25) * 100)}%
            </span>
          </div>

          {/* 4 Camera Presets */}
          <div
            className="grid grid-cols-4 gap-1 lg:flex lg:items-center lg:gap-1.5"
            role="group"
            aria-label="3D Lab Camera Presets"
          >
            {cameras.map((cam) => {
              const active = cameraMode === cam.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  data-testid={`cam-preset-${cam.id}`}
                  onClick={() => {
                    handleStopTour();
                    setCameraMode(cam.id);
                  }}
                  className={`inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-md border px-2 py-1.5 font-mono-num text-[10px] font-bold cursor-pointer ${
                    active
                      ? 'border-[#a3e635] bg-[#a3e635] text-[#08090c]'
                      : 'border-[var(--vg-border)] bg-[var(--vg-bg)] text-[var(--vg-muted)] hover:border-[var(--vg-accent)] hover:text-[var(--vg-ink)]'
                  }`}
                >
                  {cam.icon}
                  <span className="truncate">{lang === 'en' ? cam.en : cam.vi}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export default BioLabWorkbench;
