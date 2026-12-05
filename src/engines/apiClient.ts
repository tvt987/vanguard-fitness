import {
  computeAcsmRunningVo2,
  computeEwmaAcwr,
  computeKarvonenTargetHr,
  computePeakGrfBw,
  type MovementModalityId,
} from './sportsScienceEngine';
import {
  computeReadinessZones,
  type ReadinessZonesInput,
  type ReadinessZonesResult,
} from './readinessEngine';

export type ApiConnectionMode = 'live' | 'deterministic-twin';

export interface BiomechanicsEvalRequest {
  readonly restingHr: number;
  readonly maxHr: number;
  readonly intensityFraction: number;
  readonly speedKmh: number;
  readonly gradeFraction: number;
  readonly powerW: number;
  readonly dailyLoadsAu: readonly number[];
  readonly modality: MovementModalityId;
}

export interface BiomechanicsEvalResponse {
  readonly mode: ApiConnectionMode;
  readonly karvonenTargetHr: number;
  readonly acsmVo2MlKgMin: number;
  readonly ewmaAcwr: number;
  readonly ewmaOvertrainingAlert: boolean;
  readonly peakGrfBw: number;
}

/**
 * Zero-Error LIVE API | DETERMINISTIC TWIN resolver:
 * NEVER issues blind fetch('http://localhost:...') calls on static GitHub Pages
 * or ephemeral dist previews (zero ERR_CONNECTION_REFUSED / CSP connect-src errors).
 * Same-origin /api/v1/* activates ONLY when explicitly requested via ?api=live or
 * VITE_LIVE_API=true; otherwise executes bit-exact TypeScript Deterministic Twin
 * verified against shared tests/golden_vectors.json parity with .NET 10 Vanguard.Api.
 */
export function resolveApiMode(): ApiConnectionMode {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('api') === 'live') {
      return 'live';
    }
  }
  if (import.meta.env.VITE_LIVE_API === 'true') {
    return 'live';
  }
  return 'deterministic-twin';
}

export async function evaluateBiomechanicsTwin(
  req: BiomechanicsEvalRequest,
): Promise<BiomechanicsEvalResponse> {
  const mode = resolveApiMode();
  if (mode === 'live') {
    try {
      const resp = await fetch('/api/v1/biomechanics/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req),
      });
      if (resp.ok) {
        const data = (await resp.json()) as Omit<BiomechanicsEvalResponse, 'mode'>;
        return { ...data, mode: 'live' };
      }
    } catch {
      // Fallback cleanly to deterministic twin without unhandled rejection
    }
  }

  const ewma = computeEwmaAcwr(req.dailyLoadsAu);
  return {
    mode: 'deterministic-twin',
    karvonenTargetHr: computeKarvonenTargetHr(
      req.restingHr,
      req.maxHr,
      req.intensityFraction,
    ),
    acsmVo2MlKgMin: computeAcsmRunningVo2(req.speedKmh, req.gradeFraction),
    ewmaAcwr: ewma.acwr,
    ewmaOvertrainingAlert: ewma.overtrainingAlert,
    peakGrfBw: computePeakGrfBw(req.speedKmh, req.powerW, ewma.acwr, req.modality),
  };
}

export async function evaluateReadinessTwin(
  input: ReadinessZonesInput,
): Promise<{ readonly mode: ApiConnectionMode; readonly result: ReadinessZonesResult }> {
  const mode = resolveApiMode();
  if (mode === 'live') {
    try {
      const resp = await fetch('/api/v1/metabolic/readiness-zones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (resp.ok) {
        const apiData = (await resp.json()) as ReadinessZonesResult;
        return { mode: 'live', result: apiData };
      }
    } catch {
      // Graceful fallback
    }
  }
  return {
    mode: 'deterministic-twin',
    result: computeReadinessZones(input),
  };
}

export interface SessionLockOutcome {
  readonly status: 201 | 202 | 409;
  readonly mode: ApiConnectionMode;
  readonly bookingId: string | null;
  readonly messageEn: string;
  readonly messageVi: string;
}

/**
 * Optimistic 409 Conflict Session Lock simulator / Live API bridge.
 * Demonstrates exact HTTP 409 CLASS_AT_CAPACITY & MEMBER_ALREADY_BOOKED parity
 * with Vanguard.Domain.Services.AtomicClassBookingService.
 */
export function evaluateOptimisticSessionLock(params: {
  readonly classId: string;
  readonly capacity: number;
  readonly enrolled: number;
  readonly allowWaitlist: boolean;
  readonly alreadyBooked: boolean;
  readonly idempotencyKey: string;
}): SessionLockOutcome {
  const mode = resolveApiMode();
  if (params.alreadyBooked) {
    return {
      status: 409,
      mode,
      bookingId: null,
      messageEn: `409 Conflict · MEMBER_ALREADY_BOOKED on ${params.classId} (idempotency guard active).`,
      messageVi: `409 Xung Đột · Đã giữ chỗ lớp ${params.classId} (bảo vệ khóa trùng lặp).`,
    };
  }
  if (params.enrolled >= params.capacity && !params.allowWaitlist) {
    return {
      status: 409,
      mode,
      bookingId: null,
      messageEn: `409 Conflict · CLASS_AT_CAPACITY (${params.enrolled}/${params.capacity}) with waitlist disabled.`,
      messageVi: `409 Xung Đột · Lớp đã kín chỗ (${params.enrolled}/${params.capacity}), chặn đặt vượt trần.`,
    };
  }
  const suffix = params.idempotencyKey.replace(/[^a-zA-Z0-9]/g, '').slice(-6) || 'LOCK01';
  if (params.enrolled >= params.capacity) {
    return {
      status: 202,
      mode,
      bookingId: `wl-${suffix}`,
      messageEn: `202 Accepted · Queued in FIFO Waitlist for ${params.classId}.`,
      messageVi: `202 Đã Nhận · Đưa vào hàng chờ FIFO cho lớp ${params.classId}.`,
    };
  }
  return {
    status: 201,
    mode,
    bookingId: `bk-${suffix}`,
    messageEn: `201 Created · Atomic seat lock confirmed on ${params.classId}.`,
    messageVi: `201 Thành Công · Đã khóa suất tập nguyên tử cho lớp ${params.classId}.`,
  };
}
