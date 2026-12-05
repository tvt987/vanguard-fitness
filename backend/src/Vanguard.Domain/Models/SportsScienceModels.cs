namespace Vanguard.Domain.Models;

public sealed record BiomechanicsEvaluateRequest(
    double RestingHr = 52,
    double MaxHr = 188,
    double IntensityFraction = 0.65,
    double SpeedKmh = 12.0,
    double GradeFraction = 0.0,
    double PowerW = 240,
    IReadOnlyList<double>? DailyLoadsAu = null,
    string Modality = "sprint",
    string AthleteTier = "hybrid_competitor");

public sealed record EwmaAcwrSummaryDto(
    double AcuteEwma7d,
    double ChronicEwma28d,
    double Acwr,
    string Status,
    bool OvertrainingAlert);

public sealed record LactateThresholdSummaryDto(
    string Tier,
    int Lt1PctHrr,
    int Lt2PctHrr,
    double Lt1LactateMmol,
    double Lt2LactateMmol,
    double SamplePct50Mmol,
    double SamplePct95Mmol,
    bool StrictlyMonotonic);

public sealed record BiomechanicsEvaluateResponse(
    double KarvonenTargetHr,
    double AcsmVo2MlKgMin,
    double PeakGrfBw,
    EwmaAcwrSummaryDto EwmaAcwr,
    LactateThresholdSummaryDto LactateProfile,
    string Modality);
