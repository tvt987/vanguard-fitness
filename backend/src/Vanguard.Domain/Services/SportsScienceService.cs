using Vanguard.Domain.Models;

namespace Vanguard.Domain.Services;

/// <summary>
/// Closed-form Olympic sports-science &amp; biomechanics parity engine matching
/// <c>src/engines/sportsScienceEngine.ts</c> against shared <c>tests/golden_vectors.json</c>:
/// - Karvonen Heart Rate Reserve target formula
/// - Monotonic exponential blood lactate curve crossing LT1 (2.0) and LT2 (4.0 mmol/L)
/// - Williams et al. (2017) EWMA ACWR (7d lambda=2/8 vs 28d lambda=2/29, alert &gt; 1.50)
/// - ACSM running metabolic VO2 = 3.5 + 0.2*v + 0.9*v*G (v in m/min)
/// - Vertical peak Ground-Reaction Force (GRF in BW) coupled to 3D stride vectors.
/// </summary>
public sealed class SportsScienceService : ISportsScienceService
{
    private const double EwmaLambdaAcute = 2.0 / (7.0 + 1.0); // 0.25 exact
    private const double EwmaLambdaChronic = 2.0 / (28.0 + 1.0); // 2/29

    private sealed record LactateTierSpec(string Key, int Lt1Pct, int Lt2Pct, double Baseline);

    private static readonly Dictionary<string, LactateTierSpec> LactateTiers = new(StringComparer.OrdinalIgnoreCase)
    {
        ["executive_wellness"] = new("executive_wellness", 66, 81, 0.90),
        ["hybrid_competitor"] = new("hybrid_competitor", 70, 85, 0.85),
        ["marathon_elite"] = new("marathon_elite", 74, 89, 0.80),
    };

    private static readonly Dictionary<string, double> ModalityGrfMultipliers = new(StringComparer.OrdinalIgnoreCase)
    {
        ["sprint"] = 1.0,
        ["barbell_squat"] = 0.94,
        ["kettlebell_hinge"] = 0.88,
        ["cmj_jump"] = 1.24,
    };

    public double ComputeKarvonenTargetHr(double restingHr, double maxHr, double intensityFraction)
    {
        var safeRest = Math.Clamp(restingHr, 35.0, 100.0);
        var safeMax = Math.Max(safeRest + 30.0, Math.Clamp(maxHr, 120.0, 230.0));
        var safeInt = Math.Clamp(intensityFraction, 0.0, 1.0);
        return RoundTo(safeRest + safeInt * (safeMax - safeRest), 2);
    }

    public LactateThresholdSummaryDto EvaluateLactateProfile(string athleteTier)
    {
        var key = (athleteTier ?? "hybrid_competitor").Trim();
        if (!LactateTiers.TryGetValue(key, out var cfg))
        {
            cfg = LactateTiers["hybrid_competitor"];
        }

        var prev = -1.0;
        var strictlyMonotonic = true;
        for (var pct = 45; pct <= 100; pct += 5)
        {
            var lac = ComputeLactateAtPctHrr(pct, cfg);
            if (prev >= 0 && lac <= prev)
            {
                strictlyMonotonic = false;
            }
            prev = lac;
        }

        return new LactateThresholdSummaryDto(
            Tier: cfg.Key,
            Lt1PctHrr: cfg.Lt1Pct,
            Lt2PctHrr: cfg.Lt2Pct,
            Lt1LactateMmol: ComputeLactateAtPctHrr(cfg.Lt1Pct, cfg),
            Lt2LactateMmol: ComputeLactateAtPctHrr(cfg.Lt2Pct, cfg),
            SamplePct50Mmol: ComputeLactateAtPctHrr(50, cfg),
            SamplePct95Mmol: ComputeLactateAtPctHrr(95, cfg),
            StrictlyMonotonic: strictlyMonotonic);
    }

    public EwmaAcwrSummaryDto ComputeEwmaAcwr(IReadOnlyList<double> dailyLoadsAu)
    {
        if (dailyLoadsAu.Count == 0)
        {
            return new EwmaAcwrSummaryDto(0.0, 0.0, 1.0, "OPTIMAL", false);
        }

        var acute = Math.Max(0.0, dailyLoadsAu[0]);
        var chronic = Math.Max(1.0, dailyLoadsAu[0]);

        for (var i = 1; i < dailyLoadsAu.Count; i++)
        {
            var load = double.IsFinite(dailyLoadsAu[i]) ? Math.Max(0.0, dailyLoadsAu[i]) : 0.0;
            acute = load * EwmaLambdaAcute + (1.0 - EwmaLambdaAcute) * acute;
            chronic = load * EwmaLambdaChronic + (1.0 - EwmaLambdaChronic) * chronic;
        }

        var ratio = RoundTo(acute / Math.Max(chronic, 1e-6), 4);
        var overtrainingAlert = ratio > 1.50;
        var status = overtrainingAlert
            ? "OVERTRAINING"
            : ratio > 1.30
                ? "CAUTION"
                : ratio < 0.80
                    ? "UNDERTRAINED"
                    : "OPTIMAL";

        return new EwmaAcwrSummaryDto(
            AcuteEwma7d: RoundTo(acute, 2),
            ChronicEwma28d: RoundTo(chronic, 2),
            Acwr: ratio,
            Status: status,
            OvertrainingAlert: overtrainingAlert);
    }

    public double ComputeAcsmRunningVo2(double speedKmh, double gradeFraction = 0.0)
    {
        var safeSpeed = Math.Clamp(speedKmh, 4.0, 28.0);
        var safeGrade = Math.Clamp(gradeFraction, -0.05, 0.20);
        var vMetersPerMin = (safeSpeed * 1000.0) / 60.0;
        return RoundTo(3.5 + 0.2 * vMetersPerMin + 0.9 * vMetersPerMin * safeGrade, 2);
    }

    public double ComputePeakGrfBw(double speedKmh, double powerW, double acwr = 1.0, string modality = "sprint")
    {
        var safeSpeed = Math.Clamp(speedKmh, 4.0, 28.0);
        var safePower = Math.Clamp(powerW, 100.0, 420.0);
        var safeAcwr = Math.Clamp(acwr, 0.6, 2.0);
        var fatigueMult = safeAcwr > 1.50 ? 1.0 + (safeAcwr - 1.50) * 0.38 : 1.0;

        var baseGrf = 1.42 + 0.064 * safeSpeed + 0.0011 * safePower;
        var modMult = ModalityGrfMultipliers.TryGetValue((modality ?? "sprint").Trim(), out var mult) ? mult : 1.0;

        return RoundTo(baseGrf * modMult * fatigueMult, 3);
    }

    public (BiomechanicsEvaluateResponse? Result, string? ValidationError) Evaluate(BiomechanicsEvaluateRequest request)
    {
        if (request.RestingHr is < 35 or > 100)
        {
            return (null, "restingHr must be between 35 and 100 bpm.");
        }

        if (request.MaxHr is < 120 or > 230 || request.MaxHr < request.RestingHr + 30)
        {
            return (null, "maxHr must be between 120 and 230 bpm and exceed restingHr by at least 30 bpm.");
        }

        if (request.IntensityFraction is < 0 or > 1)
        {
            return (null, "intensityFraction must be within [0, 1].");
        }

        if (request.SpeedKmh is < 4.0 or > 28.0)
        {
            return (null, "speedKmh must be between 4.0 and 28.0 km/h.");
        }

        if (request.PowerW is < 100 or > 420)
        {
            return (null, "powerW must be between 100 and 420 W.");
        }

        var loads = request.DailyLoadsAu is { Count: > 0 }
            ? request.DailyLoadsAu
            : Enumerable.Repeat(400.0, 28).ToArray();

        var ewma = ComputeEwmaAcwr(loads);
        var lactate = EvaluateLactateProfile(request.AthleteTier);
        var karvonen = ComputeKarvonenTargetHr(request.RestingHr, request.MaxHr, request.IntensityFraction);
        var vo2 = ComputeAcsmRunningVo2(request.SpeedKmh, request.GradeFraction);
        var grf = ComputePeakGrfBw(request.SpeedKmh, request.PowerW, ewma.Acwr, request.Modality);

        return (
            new BiomechanicsEvaluateResponse(
                KarvonenTargetHr: karvonen,
                AcsmVo2MlKgMin: vo2,
                PeakGrfBw: grf,
                EwmaAcwr: ewma,
                LactateProfile: lactate,
                Modality: request.Modality),
            null);
    }

    private static double ComputeLactateAtPctHrr(int pctHrr, LactateTierSpec cfg)
    {
        var a = 2.0 - cfg.Baseline;
        var k = Math.Log((4.0 - cfg.Baseline) / a) / (cfg.Lt2Pct - cfg.Lt1Pct);
        var raw = cfg.Baseline + a * Math.Exp(k * (pctHrr - cfg.Lt1Pct));
        return RoundTo(Math.Clamp(raw, 0.7, 13.5), 2);
    }

    private static double RoundTo(double v, int decimals)
    {
        var res = Math.Round(v, decimals, MidpointRounding.AwayFromZero);
        return res == 0.0 ? 0.0 : res;
    }
}
