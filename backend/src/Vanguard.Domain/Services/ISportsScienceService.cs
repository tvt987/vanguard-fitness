using Vanguard.Domain.Models;

namespace Vanguard.Domain.Services;

public interface ISportsScienceService
{
    double ComputeKarvonenTargetHr(double restingHr, double maxHr, double intensityFraction);
    LactateThresholdSummaryDto EvaluateLactateProfile(string athleteTier);
    EwmaAcwrSummaryDto ComputeEwmaAcwr(IReadOnlyList<double> dailyLoadsAu);
    double ComputeAcsmRunningVo2(double speedKmh, double gradeFraction = 0.0);
    double ComputePeakGrfBw(double speedKmh, double powerW, double acwr = 1.0, string modality = "sprint");
    (BiomechanicsEvaluateResponse? Result, string? ValidationError) Evaluate(BiomechanicsEvaluateRequest request);
}
