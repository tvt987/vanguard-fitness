import React, { startTransition, useDeferredValue, useMemo, useState } from 'react';
import type {
  BioTelemetrySnapshot,
  BodySystemId,
} from '../engines/bioAthlete3dEngine';
import {
  evaluateOptimisticSessionLock,
  type ApiConnectionMode,
  type SessionLockOutcome,
} from '../engines/apiClient';
import {
  compareLoadScenarios,
  computeEwmaAcwr,
  computeKarvonenTargetHr,
  computeMetabolicCrossover,
  evaluateLactateThresholdProfile,
  powerWattsToSpeedKmh,
  type MovementModalityId,
  type MovementPose3D,
} from '../engines/sportsScienceEngine';
import {
  generatePeriodizationPlan,
  type PeriodizationInput,
} from '../engines/periodizationEngine';
import type { ReadinessZonesResult } from '../engines/readinessEngine';
import type { Lang } from '../i18n/translations';
import {
  DownloadIcon,
  FileTextIcon,
  PrinterIcon,
  ShieldIcon,
  ZapIcon,
} from './Icons';

export type DrawerTabId = 'anatomy' | 'lactate' | 'acsm' | 'ops';

export interface PhysiologyDrawerProps {
  readonly lang: Lang;
  readonly activeTab: DrawerTabId;
  readonly onChangeTab: (tab: DrawerTabId) => void;
  readonly selectedSystem: BodySystemId;
  readonly powerW: number;
  readonly acwr: number;
  readonly gradePct: number;
  readonly onChangeGradePct: (pct: number) => void;
  readonly massKg: number;
  readonly modality: MovementModalityId;
  readonly compareFatigue: boolean;
  readonly onToggleCompareFatigue: () => void;
  readonly telemetry: BioTelemetrySnapshot;
  readonly latestPose: MovementPose3D | null;
  readonly readinessResult: ReadinessZonesResult;
  readonly periodizationInput: PeriodizationInput;
  readonly apiMode: ApiConnectionMode;
  readonly onInjectOvertraining: () => void;
  readonly onPrescribeDeload: () => void;
  readonly onPrintBlueprint: () => void;
}

export const PhysiologyDrawer: React.FC<PhysiologyDrawerProps> = ({
  lang,
  activeTab,
  onChangeTab,
  selectedSystem,
  powerW,
  acwr,
  gradePct,
  onChangeGradePct,
  massKg,
  modality,
  compareFatigue,
  onToggleCompareFatigue,
  telemetry,
  latestPose,
  readinessResult,
  periodizationInput,
  apiMode,
  onInjectOvertraining,
  onPrescribeDeload,
  onPrintBlueprint,
}) => {
  const [lockOutcome, setLockOutcome] = useState<SessionLockOutcome | null>(null);
  const [simulateFull409, setSimulateFull409] = useState(false);

  const deferredPowerW = useDeferredValue(powerW);
  const deferredAcwr = useDeferredValue(acwr);
  const deferredGradePct = useDeferredValue(gradePct);
  const deferredPeriodization = useDeferredValue(periodizationInput);

  const activeSys = telemetry.bodySystems[selectedSystem];
  const speedKmh = powerWattsToSpeedKmh(deferredPowerW);
  const gradeFraction = deferredGradePct / 100;

  const crossover = useMemo(
    () =>
      computeMetabolicCrossover(
        speedKmh,
        gradeFraction,
        massKg,
        Math.max(48, readinessResult.vo2MaxMlKgMin),
      ),
    [speedKmh, gradeFraction, massKg, readinessResult.vo2MaxMlKgMin],
  );

  const lactateProfile = useMemo(
    () => evaluateLactateThresholdProfile(readinessResult.athleteTier),
    [readinessResult.athleteTier],
  );

  const ewmaLoads = useMemo(() => {
    const base = 360;
    const recent = Math.round(base * deferredAcwr * 1.15);
    return [...Array(21).fill(base), ...Array(7).fill(recent)] as number[];
  }, [deferredAcwr]);

  const ewmaResult = useMemo(() => computeEwmaAcwr(ewmaLoads), [ewmaLoads]);

  const comparison = useMemo(
    () =>
      compareLoadScenarios(
        220,
        1.02,
        Math.max(deferredPowerW, 340),
        Math.max(deferredAcwr, 1.65),
        gradeFraction,
        modality,
      ),
    [deferredPowerW, deferredAcwr, gradeFraction, modality],
  );

  const threeBlockPlans = useMemo(() => {
    return (['hypertrophy_volume', 'hyrox_hybrid', 'powerlifting_peaking'] as const).map(
      (goal) => generatePeriodizationPlan({ ...deferredPeriodization, goal }, 10),
    );
  }, [deferredPeriodization]);

  const handleExportJson = () => {
    const payload = {
      system: 'vanguard-fitness-v6.0',
      exportedAt: new Date().toISOString(),
      apiMode,
      modality,
      powerW,
      speedKmh,
      gradePct,
      acwr,
      karvonenTargetHr: computeKarvonenTargetHr(
        readinessResult.restingHr,
        readinessResult.maxHr,
        telemetry.pctHrr / 100,
      ),
      telemetry,
      acsmCrossover: crossover,
      ewmaAcwr: {
        acute7d: ewmaResult.acuteEwma7d,
        chronic28d: ewmaResult.chronicEwma28d,
        acwr: ewmaResult.acwr,
        status: ewmaResult.status,
      },
      lactateThresholds: {
        lt1PctHrr: lactateProfile.lt1PctHrr,
        lt2PctHrr: lactateProfile.lt2PctHrr,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vanguard-athlete-dossier-${modality}-${powerW}w.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSessionLock = (forceConflict: boolean) => {
    setSimulateFull409(forceConflict);
    const outcome = evaluateOptimisticSessionLock({
      classId: 'mon-0630-hiit',
      capacity: 14,
      enrolled: forceConflict ? 14 : 12,
      allowWaitlist: false,
      alreadyBooked: false,
      idempotencyKey: `vg-${powerW}-${Date.now().toString(36)}`,
    });
    setLockOutcome(outcome);
  };

  const tabs: ReadonlyArray<{ readonly id: DrawerTabId; readonly en: string; readonly vi: string }> =
    [
      { id: 'anatomy', en: 'Anatomy', vi: 'Cơ Thể' },
      { id: 'lactate', en: 'Lactate', vi: 'Lactate' },
      { id: 'acsm', en: 'ACSM', vi: 'ACSM' },
      { id: 'ops', en: 'Lab Ops', vi: 'Đặt Lịch' },
    ];

  return (
    <div className="flex h-full flex-col bg-[var(--vg-surface)] text-[var(--vg-ink)]">
      {/* Compact 4-Tab Bar (Zero VI/EN truncation!) */}
      <div
        className="grid grid-cols-4 border-b border-[var(--vg-border)] bg-[var(--vg-surface-alt)] p-1 gap-1"
        role="tablist"
        aria-label="Physiology Inspector Tabs"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`drawer-tab-${tab.id}`}
              onClick={() => startTransition(() => onChangeTab(tab.id))}
              className={`truncate rounded px-1.5 py-1.5 font-mono-num text-[10px] font-bold tracking-wide transition-colors cursor-pointer ${
                active
                  ? 'bg-[#a3e635] text-[#08090c]'
                  : 'text-[var(--vg-muted)] hover:bg-[var(--vg-surface)] hover:text-[var(--vg-ink)]'
              }`}
            >
              {lang === 'en' ? tab.en : tab.vi}
            </button>
          );
        })}
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {activeTab === 'anatomy' && (
          <>
            {/* Selected 3D Muscle/Organ Live Readout */}
            <div className="rounded-xl border border-[var(--vg-border)] bg-[var(--vg-bg)] p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: activeSys.hexColor }}
                  />
                  <span className="truncate font-display text-xs font-bold uppercase tracking-wide">
                    {lang === 'en' ? activeSys.shortLabelEn : activeSys.shortLabelVi}
                  </span>
                </div>
                <span className="shrink-0 rounded bg-[var(--vg-surface-alt)] px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[var(--vg-accent)]">
                  EMG {Math.round(activeSys.activation * 100)}%
                </span>
              </div>

              <div className="mt-2.5 grid grid-cols-3 gap-1.5 font-mono-num">
                <div className="rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface)] p-2">
                  <div className="text-[9px] text-[var(--vg-muted)]">SmO2</div>
                  <div className="text-sm font-bold text-sky-400">{activeSys.smo2Pct}%</div>
                </div>
                <div className="rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface)] p-2">
                  <div className="text-[9px] text-[var(--vg-muted)]">
                    {lang === 'en' ? 'LAC CLR' : 'THẢI LAC'}
                  </div>
                  <div
                    className={`text-sm font-bold ${
                      activeSys.lactateClearanceMmolMin >= 0
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {activeSys.lactateClearanceMmolMin >= 0 ? '+' : ''}
                    {activeSys.lactateClearanceMmolMin.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface)] p-2">
                  <div className="text-[9px] text-[var(--vg-muted)]">GRF</div>
                  <div className="text-sm font-bold text-amber-400">
                    {(latestPose?.jointTorques.peakGrfBw ?? 2.61).toFixed(2)} BW
                  </div>
                </div>
              </div>

              <p className="mt-2 text-[11px] leading-relaxed text-[var(--vg-muted)]">
                {lang === 'en' ? activeSys.clinicalNoteEn : activeSys.clinicalNoteVi}
              </p>
            </div>

            {/* Live Inverse Dynamics Joint Torque Matrix */}
            <div className="rounded-xl border border-[var(--vg-border)] bg-[var(--vg-bg)] p-3">
              <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[var(--vg-muted)]">
                {lang === 'en'
                  ? '3D JOINT TORQUE & FORCE-PLATE'
                  : 'MÔ-MEN KHỚP & BÀN ĐO LỰC 3D'}
              </div>
              <div className="mt-2 space-y-2 font-mono-num text-[11px]">
                {[
                  {
                    label: lang === 'en' ? 'Hip Torque' : 'Mô-men Hông',
                    val: latestPose?.jointTorques.hipTorqueNm ?? 298,
                    max: 450,
                  },
                  {
                    label: lang === 'en' ? 'Knee Torque' : 'Mô-men Gối',
                    val: latestPose?.jointTorques.kneeTorqueNm ?? 268,
                    max: 420,
                  },
                  {
                    label: lang === 'en' ? 'Ankle Torque' : 'Cổ Chân',
                    val: latestPose?.jointTorques.ankleTorqueNm ?? 230,
                    max: 340,
                  },
                ].map((row) => (
                  <div key={row.label}>
                    <div className="flex justify-between text-[10px]">
                      <span className="text-[var(--vg-muted)]">{row.label}</span>
                      <span className="font-bold">{row.val.toFixed(0)} Nm</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--vg-surface-alt)]">
                      <div
                        className="h-full rounded-full transition-all duration-150"
                        style={{
                          width: `${Math.min(100, (row.val / row.max) * 100)}%`,
                          backgroundColor: telemetry.zoneColorHex,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* A/B Fatigue vs Baseline Load Comparator */}
            <div className="rounded-xl border border-[var(--vg-border)] bg-[var(--vg-bg)] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[var(--vg-muted)]">
                  {lang === 'en' ? 'A/B FATIGUE COMPARATOR' : 'SO SÁNH A/B QUÁ TẢI'}
                </span>
                <button
                  type="button"
                  data-testid="toggle-ab-fatigue"
                  onClick={onToggleCompareFatigue}
                  className={`rounded px-2 py-0.5 font-mono-num text-[10px] font-bold cursor-pointer ${
                    compareFatigue
                      ? 'bg-rose-500 text-white'
                      : 'border border-[var(--vg-border)] bg-[var(--vg-surface)] text-[var(--vg-ink)]'
                  }`}
                >
                  {compareFatigue
                    ? lang === 'en'
                      ? 'ACTIVE'
                      : 'BẬT'
                    : lang === 'en'
                      ? 'COMPARE'
                      : 'SO SÁNH'}
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5 font-mono-num text-[10px]">
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-2">
                  <div className="text-[9px] text-emerald-400">A · BASE (1.02)</div>
                  <div className="mt-0.5 font-bold">
                    {comparison.baseline.telemetry.heartRateBpm} bpm
                  </div>
                  <div className="text-[var(--vg-muted)]">
                    Lac {comparison.baseline.telemetry.bloodLactateMmol.toFixed(2)} mM
                  </div>
                  <div className="text-[var(--vg-muted)]">
                    GRF {comparison.baseline.peakGrfBw.toFixed(2)} BW
                  </div>
                </div>
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2">
                  <div className="text-[9px] text-rose-400">B · FATIGUE (1.65)</div>
                  <div className="mt-0.5 font-bold">
                    {comparison.comparison.telemetry.heartRateBpm} bpm (
                    {comparison.deltas.hrDeltaBpm >= 0 ? '+' : ''}
                    {comparison.deltas.hrDeltaBpm})
                  </div>
                  <div className="text-rose-300">
                    Lac {comparison.comparison.telemetry.bloodLactateMmol.toFixed(2)} mM
                  </div>
                  <div className="text-amber-300">
                    GRF +{comparison.deltas.grfDeltaBw.toFixed(2)} BW
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {activeTab === 'lactate' && (
          <>
            {/* Karvonen + LT1/LT2 Exponential Lactate Curve */}
            <div className="rounded-xl border border-[var(--vg-border)] bg-[var(--vg-bg)] p-3">
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[var(--vg-muted)]">
                  {lang === 'en' ? 'BLOOD LACTATE LT1 / LT2' : 'ĐƯỜNG CONG LACTATE LT1/LT2'}
                </span>
                <span className="font-mono-num text-[10px] font-bold text-lime-400">
                  {telemetry.bloodLactateMmol.toFixed(2)} mmol/L
                </span>
              </div>

              <svg
                viewBox="0 0 260 118"
                className="mt-2 h-[118px] w-full"
                role="img"
                aria-label="Blood lactate exponential curve"
              >
                <line x1="26" y1="94" x2="250" y2="94" stroke="#334155" strokeWidth="1" />
                <line x1="26" y1="14" x2="26" y2="94" stroke="#334155" strokeWidth="1" />
                {/* LT1 2.0 mmol/L line */}
                <line
                  x1="26"
                  y1={94 - (2 / 10) * 76}
                  x2="250"
                  y2={94 - (2 / 10) * 76}
                  stroke="#06b6d4"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                {/* LT2 4.0 mmol/L line */}
                <line
                  x1="26"
                  y1={94 - (4 / 10) * 76}
                  x2="250"
                  y2={94 - (4 / 10) * 76}
                  stroke="#f59e0b"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <polyline
                  fill="none"
                  stroke="#a3e635"
                  strokeWidth="2.2"
                  points={lactateProfile.curve
                    .map((pt) => {
                      const x = 26 + ((pt.pctHrr - 45) / 55) * 220;
                      const y = 94 - (Math.min(10, pt.lactateMmol) / 10) * 76;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
                {/* Current athlete operating point */}
                <circle
                  cx={26 + ((telemetry.pctHrr - 45) / 55) * 220}
                  cy={94 - (Math.min(10, telemetry.bloodLactateMmol) / 10) * 76}
                  r="4.5"
                  fill={telemetry.zoneColorHex}
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
                <text x="30" y={91 - (2 / 10) * 76} fill="#38bdf8" fontSize="8">
                  LT1 2.0
                </text>
                <text x="30" y={91 - (4 / 10) * 76} fill="#fbbf24" fontSize="8">
                  LT2 4.0
                </text>
                <text x="26" y="108" fill="#94a3b8" fontSize="8">
                  45% HRR
                </text>
                <text x="208" y="108" fill="#94a3b8" fontSize="8">
                  100% HRR
                </text>
              </svg>

              <div className="mt-1 grid grid-cols-2 gap-1.5 font-mono-num text-[10px]">
                <div className="rounded border border-[var(--vg-border)] bg-[var(--vg-surface)] px-2 py-1.5">
                  <div className="text-[9px] text-sky-400">LT1 (2.0 mM)</div>
                  <div className="font-bold">
                    {readinessResult.lt1.bpm} bpm · {lactateProfile.lt1PctHrr}%
                  </div>
                </div>
                <div className="rounded border border-[var(--vg-border)] bg-[var(--vg-surface)] px-2 py-1.5">
                  <div className="text-[9px] text-amber-400">LT2 (4.0 mM)</div>
                  <div className="font-bold">
                    {readinessResult.lt2.bpm} bpm · {lactateProfile.lt2PctHrr}%
                  </div>
                </div>
              </div>
            </div>

            {/* EWMA ACWR 7d/28d Overtraining Guard */}
            <div className="rounded-xl border border-[var(--vg-border)] bg-[var(--vg-bg)] p-3">
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[var(--vg-muted)]">
                  EWMA ACWR (7d / 28d)
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono-num text-[9px] font-bold ${
                    ewmaResult.overtrainingAlert
                      ? 'bg-rose-500/20 text-rose-400'
                      : 'bg-emerald-500/20 text-emerald-400'
                  }`}
                >
                  {ewmaResult.status}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5 font-mono-num text-[10px]">
                <div className="rounded border border-[var(--vg-border)] bg-[var(--vg-surface)] p-1.5">
                  <div className="text-[9px] text-[var(--vg-muted)]">ACUTE 7D</div>
                  <div className="font-bold">{ewmaResult.acuteEwma7d.toFixed(0)}</div>
                </div>
                <div className="rounded border border-[var(--vg-border)] bg-[var(--vg-surface)] p-1.5">
                  <div className="text-[9px] text-[var(--vg-muted)]">CHRONIC 28D</div>
                  <div className="font-bold">{ewmaResult.chronicEwma28d.toFixed(0)}</div>
                </div>
                <div className="rounded border border-[var(--vg-border)] bg-[var(--vg-surface)] p-1.5">
                  <div className="text-[9px] text-[var(--vg-muted)]">RATIO</div>
                  <div className="font-bold text-lime-400">{ewmaResult.acwr.toFixed(2)}</div>
                </div>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="drawer-inject-overtraining"
                  onClick={onInjectOvertraining}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-500/50 bg-rose-500/15 px-2 py-1.5 font-mono-num text-[10px] font-bold text-rose-300 hover:bg-rose-500/25 cursor-pointer"
                >
                  <ZapIcon className="h-3 w-3" />
                  <span>{lang === 'en' ? 'Spike 1.65' : 'Quá Tải 1.65'}</span>
                </button>
                <button
                  type="button"
                  data-testid="drawer-prescribe-deload"
                  onClick={onPrescribeDeload}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-2 py-1.5 font-mono-num text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                >
                  <ShieldIcon className="h-3 w-3" />
                  <span>{lang === 'en' ? 'Z2 Deload' : 'Xả Tải Z2'}</span>
                </button>
              </div>
            </div>
          </>
        )}

        {activeTab === 'acsm' && (
          <>
            {/* ACSM Running Calorimetry & Fat/CHO Crossover */}
            <div className="rounded-xl border border-[var(--vg-border)] bg-[var(--vg-bg)] p-3">
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[var(--vg-muted)]">
                  ACSM VO2 &amp; FAT/CHO CROSSOVER
                </span>
                <span className="font-mono-num text-[10px] font-bold text-sky-400">
                  RER {crossover.rer.toFixed(2)}
                </span>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-1.5 font-mono-num text-[10px]">
                <div className="rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface)] p-2">
                  <div className="text-[9px] text-[var(--vg-muted)]">ACSM VO2</div>
                  <div className="text-sm font-bold text-sky-400">
                    {crossover.acsmVo2MlKgMin.toFixed(1)}{' '}
                    <span className="text-[9px] font-normal">mL/kg</span>
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface)] p-2">
                  <div className="text-[9px] text-[var(--vg-muted)]">BURN RATE</div>
                  <div className="text-sm font-bold text-lime-400">
                    {crossover.kcalPerMin.toFixed(1)}{' '}
                    <span className="text-[9px] font-normal">kcal/m</span>
                  </div>
                </div>
              </div>

              {/* Treadmill Incline Grade Control */}
              <div className="mt-3">
                <div className="flex items-center justify-between font-mono-num text-[10px]">
                  <span className="text-[var(--vg-muted)]">
                    {lang === 'en' ? 'Treadmill Incline (G)' : 'Độ Dốc Băng Chạy (G)'}
                  </span>
                  <span className="font-bold text-lime-400">
                    {gradePct.toFixed(1)}% · {speedKmh.toFixed(1)} km/h
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={8}
                  step={0.5}
                  value={gradePct}
                  data-testid="acsm-grade-slider"
                  onChange={(e) => onChangeGradePct(Number(e.target.value))}
                  className="vg-slider mt-1.5"
                  aria-label="Treadmill incline grade percent"
                />
              </div>

              {/* Live Fat vs CHO Crossover Split Bar */}
              <div className="mt-3 space-y-1.5 font-mono-num text-[10px]">
                <div className="flex justify-between">
                  <span className="text-cyan-400">
                    FAT {crossover.fatSharePct.toFixed(0)}% ({crossover.fatGramsPerMin.toFixed(2)} g/m)
                  </span>
                  <span className="text-amber-400">
                    CHO {crossover.choSharePct.toFixed(0)}% ({crossover.choGramsPerMin.toFixed(2)} g/m)
                  </span>
                </div>
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--vg-surface-alt)]">
                  <div
                    className="h-full bg-cyan-400 transition-all duration-200"
                    style={{ width: `${crossover.fatSharePct}%` }}
                  />
                  <div
                    className="h-full bg-amber-400 transition-all duration-200"
                    style={{ width: `${crossover.choSharePct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[9px] text-[var(--vg-muted)]">
                  <span>VE Rate: {crossover.respiratoryRateBpm} br/m</span>
                  <span>{crossover.pctVo2Max.toFixed(0)}% VO2max</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--vg-border)] bg-[var(--vg-bg)] p-2.5 font-mono-num text-[10px] text-[var(--vg-muted)]">
              <div className="font-bold text-[var(--vg-ink)]">ACSM Closed-Form Equation</div>
              <div className="mt-1">VO2 = 3.5 + 0.2v + 0.9vG (mL/kg/min)</div>
              <div className="mt-0.5 text-lime-400">
                v = {((speedKmh * 1000) / 60).toFixed(1)} m/min · G = {gradeFraction.toFixed(3)}
              </div>
            </div>
          </>
        )}

        {activeTab === 'ops' && (
          <>
            {/* 3-Block 80/20 Periodization Quick Comparator */}
            <div className="rounded-xl border border-[var(--vg-border)] bg-[var(--vg-bg)] p-3">
              <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[var(--vg-muted)]">
                {lang === 'en' ? '12W 3-BLOCK COMPARATOR' : 'SO SÁNH 3 CHU KỲ 12 TUẦN'}
              </div>
              <div className="mt-2 space-y-1.5 font-mono-num text-[10px]">
                {threeBlockPlans.map((plan) => (
                  <div
                    key={plan.input.goal}
                    className="flex items-center justify-between rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface)] px-2 py-1.5"
                  >
                    <span className="truncate font-semibold capitalize">
                      {plan.input.goal.replace('_', ' ')}
                    </span>
                    <span className="shrink-0 text-lime-400">
                      {plan.peakWeeklySets}s · {plan.peakIntensityPct}% · ACWR {plan.peakAcwr}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Optimistic 409 Conflict Session Lock */}
            <div className="rounded-xl border border-[var(--vg-border)] bg-[var(--vg-bg)] p-3">
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[var(--vg-muted)]">
                  {lang === 'en' ? 'SESSION LOCK (409 GUARD)' : 'KHÓA LỚP (CHỐNG TRÙNG 409)'}
                </span>
                <span className="font-mono-num text-[9px] text-sky-400">
                  {apiMode === 'live' ? 'LIVE API' : 'TWIN'}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="lock-session-ok"
                  onClick={() => handleSessionLock(false)}
                  className="rounded-lg bg-[#a3e635] px-2 py-1.5 font-mono-num text-[10px] font-bold text-[#08090c] cursor-pointer"
                >
                  {lang === 'en' ? 'Lock Slot (201)' : 'Khóa Chỗ (201)'}
                </button>
                <button
                  type="button"
                  data-testid="lock-session-409"
                  onClick={() => handleSessionLock(true)}
                  className={`rounded-lg border px-2 py-1.5 font-mono-num text-[10px] font-bold cursor-pointer ${
                    simulateFull409
                      ? 'border-rose-500 bg-rose-500/20 text-rose-300'
                      : 'border-[var(--vg-border)] bg-[var(--vg-surface)] text-[var(--vg-ink)]'
                  }`}
                >
                  {lang === 'en' ? 'Test 409 Lock' : 'Thử Lỗi 409'}
                </button>
              </div>
              {lockOutcome && (
                <div
                  className={`mt-2 rounded-lg border px-2 py-1.5 font-mono-num text-[10px] ${
                    lockOutcome.status === 409
                      ? 'border-rose-500/50 bg-rose-500/10 text-rose-300'
                      : 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
                  }`}
                >
                  {lang === 'en' ? lockOutcome.messageEn : lockOutcome.messageVi}
                </div>
              )}
            </div>

            {/* Branded A4 Dossier PDF + Structured JSON Export */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="export-dossier-pdf"
                onClick={onPrintBlueprint}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-bg)] px-2.5 py-2 font-mono-num text-[10px] font-bold text-[var(--vg-ink)] hover:border-[var(--vg-accent)] cursor-pointer"
              >
                <PrinterIcon className="h-3.5 w-3.5" />
                <span>{lang === 'en' ? 'A4 PDF' : 'In A4 PDF'}</span>
              </button>
              <button
                type="button"
                data-testid="export-dossier-json"
                onClick={handleExportJson}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-bg)] px-2.5 py-2 font-mono-num text-[10px] font-bold text-[var(--vg-ink)] hover:border-[var(--vg-accent)] cursor-pointer"
              >
                <DownloadIcon className="h-3.5 w-3.5" />
                <span>{lang === 'en' ? 'Export JSON' : 'Xuất JSON'}</span>
              </button>
            </div>
            <a
              href="#readiness-lab"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface-alt)] px-2.5 py-1.5 font-mono-num text-[10px] font-semibold text-[var(--vg-muted)] hover:text-[var(--vg-ink)]"
            >
              <FileTextIcon className="h-3.5 w-3.5" />
              <span>
                {lang === 'en'
                  ? 'Full Below-Fold Labs & Membership'
                  : 'Mở Phòng Lab Chuyên Sâu Bên Dưới'}
              </span>
            </a>
          </>
        )}
      </div>
    </div>
  );
};

export default PhysiologyDrawer;
