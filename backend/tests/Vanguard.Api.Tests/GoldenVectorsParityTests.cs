using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Vanguard.Domain.Models;
using Vanguard.Domain.Services;
using Xunit;

namespace Vanguard.Api.Tests;

public sealed class GoldenVectorsParityTests
{
    private readonly SportsScienceService _service = new();
    private static readonly JsonElement GoldenRoot = LoadGoldenVectors();

    private static JsonElement LoadGoldenVectors()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            var candidate = Path.Combine(dir.FullName, "tests", "golden_vectors.json");
            if (File.Exists(candidate))
            {
                var json = File.ReadAllText(candidate);
                return JsonDocument.Parse(json).RootElement.Clone();
            }
            dir = dir.Parent;
        }
        throw new FileNotFoundException("Could not locate shared tests/golden_vectors.json from test output directory.");
    }

    [Fact]
    public void GoldenVectors_SchemaLoadsForVanguardFitness()
    {
        Assert.Equal("vanguard-fitness", GoldenRoot.GetProperty("system").GetString());
        Assert.True(GoldenRoot.GetProperty("karvonenHrr").GetArrayLength() >= 4);
        Assert.Equal(3, GoldenRoot.GetProperty("lactateThresholds").GetArrayLength());
        Assert.True(GoldenRoot.GetProperty("ewmaAcwr").GetArrayLength() >= 5);
        Assert.True(GoldenRoot.GetProperty("acsmVo2AndGrf").GetArrayLength() >= 5);
    }

    [Fact]
    public void GoldenVectors_KarvonenHrrExactParity()
    {
        var tol = GoldenRoot.GetProperty("tolerance").GetDouble();
        foreach (var item in GoldenRoot.GetProperty("karvonenHrr").EnumerateArray())
        {
            var resting = item.GetProperty("restingHr").GetDouble();
            var max = item.GetProperty("maxHr").GetDouble();
            var intensity = item.GetProperty("intensity").GetDouble();
            var expected = item.GetProperty("expectedTargetHr").GetDouble();

            var actual = _service.ComputeKarvonenTargetHr(resting, max, intensity);
            Assert.True(
                Math.Abs(actual - expected) <= tol,
                $"Karvonen mismatch for {item.GetProperty("id").GetString()}: expected {expected}, got {actual}");
        }
    }

    [Fact]
    public void GoldenVectors_MonotonicLactateLt1StrictlyBelowLt2()
    {
        foreach (var item in GoldenRoot.GetProperty("lactateThresholds").EnumerateArray())
        {
            var tier = item.GetProperty("tier").GetString()!;
            var profile = _service.EvaluateLactateProfile(tier);

            Assert.True(profile.StrictlyMonotonic);
            Assert.Equal(item.GetProperty("expectedLt1PctHrr").GetInt32(), profile.Lt1PctHrr);
            Assert.Equal(item.GetProperty("expectedLt2PctHrr").GetInt32(), profile.Lt2PctHrr);
            Assert.True(profile.Lt1PctHrr < profile.Lt2PctHrr);
            Assert.Equal(item.GetProperty("expectedLt1Mmol").GetDouble(), profile.Lt1LactateMmol, 2);
            Assert.Equal(item.GetProperty("expectedLt2Mmol").GetDouble(), profile.Lt2LactateMmol, 2);
            Assert.Equal(item.GetProperty("samplePct50").GetDouble(), profile.SamplePct50Mmol, 2);
            Assert.Equal(item.GetProperty("samplePct95").GetDouble(), profile.SamplePct95Mmol, 2);
        }
    }

    [Fact]
    public void GoldenVectors_EwmaAcwrOvertrainingThresholdParity()
    {
        var tol = GoldenRoot.GetProperty("tolerance").GetDouble();
        foreach (var item in GoldenRoot.GetProperty("ewmaAcwr").EnumerateArray())
        {
            var loads = item.GetProperty("dailyLoadsAu").EnumerateArray().Select(e => e.GetDouble()).ToArray();
            var res = _service.ComputeEwmaAcwr(loads);

            Assert.True(Math.Abs(res.AcuteEwma7d - item.GetProperty("expectedAcute7d").GetDouble()) <= 0.02);
            Assert.True(Math.Abs(res.ChronicEwma28d - item.GetProperty("expectedChronic28d").GetDouble()) <= 0.02);
            Assert.True(Math.Abs(res.Acwr - item.GetProperty("expectedAcwr").GetDouble()) <= tol);
            Assert.Equal(item.GetProperty("expectedStatus").GetString(), res.Status);
            Assert.Equal(item.GetProperty("expectedOvertrainingAlert").GetBoolean(), res.OvertrainingAlert);
            Assert.Equal(res.Acwr > 1.50, res.OvertrainingAlert);
        }
    }

    [Fact]
    public void GoldenVectors_AcsmRunningVo2AndVerticalGrfParity()
    {
        foreach (var item in GoldenRoot.GetProperty("acsmVo2AndGrf").EnumerateArray())
        {
            var speed = item.GetProperty("speedKmh").GetDouble();
            var grade = item.GetProperty("gradeFraction").GetDouble();
            var power = item.GetProperty("powerW").GetDouble();
            var acwr = item.GetProperty("acwr").GetDouble();
            var modality = item.GetProperty("modality").GetString()!;

            var vo2 = _service.ComputeAcsmRunningVo2(speed, grade);
            var grf = _service.ComputePeakGrfBw(speed, power, acwr, modality);

            Assert.True(Math.Abs(vo2 - item.GetProperty("expectedVo2MlKgMin").GetDouble()) <= 0.02);
            Assert.True(Math.Abs(grf - item.GetProperty("expectedPeakGrfBw").GetDouble()) <= 0.002);
        }
    }

    [Fact]
    public async Task Endpoint_BiomechanicsEvaluate_Returns200WithExactParity()
    {
        using var factory = new VanguardWebApplicationFactory();
        using var client = factory.CreateClient();

        var spikeLoads = Enumerable.Repeat(300.0, 21).Concat(Enumerable.Repeat(950.0, 7)).ToArray();
        var resp = await client.PostAsJsonAsync(
            "/api/v1/biomechanics/evaluate",
            new BiomechanicsEvaluateRequest(
                RestingHr: 52,
                MaxHr: 188,
                IntensityFraction: 0.65,
                SpeedKmh: 12.0,
                GradeFraction: 0.02,
                PowerW: 240,
                DailyLoadsAu: spikeLoads,
                Modality: "sprint",
                AthleteTier: "hybrid_competitor"));

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var body = (await resp.Content.ReadFromJsonAsync<BiomechanicsEvaluateResponse>(VanguardWebApplicationFactory.JsonOptions))!;

        Assert.Equal(140.4, body.KarvonenTargetHr, 2);
        Assert.Equal(47.1, body.AcsmVo2MlKgMin, 2);
        Assert.True(body.EwmaAcwr.OvertrainingAlert);
        Assert.Equal("OVERTRAINING", body.EwmaAcwr.Status);
        Assert.True(body.EwmaAcwr.Acwr > 1.50);
        Assert.True(body.LactateProfile.StrictlyMonotonic);
        Assert.Equal(2.0, body.LactateProfile.Lt1LactateMmol, 2);
        Assert.Equal(4.0, body.LactateProfile.Lt2LactateMmol, 2);
    }

    [Fact]
    public async Task Endpoint_BiomechanicsEvaluate_RejectsInvalidPowerWith400()
    {
        using var factory = new VanguardWebApplicationFactory();
        using var client = factory.CreateClient();

        var resp = await client.PostAsJsonAsync(
            "/api/v1/biomechanics/evaluate",
            new BiomechanicsEvaluateRequest(PowerW: 999));

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }
}
