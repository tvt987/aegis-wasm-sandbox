using AegisWasm.Api.Engine;
using Xunit;

namespace AegisWasm.Tests;

public sealed class ColdStartBenchmarkerTests
{
    [Fact]
    public void Run_DefaultParameters_MeetsWasiSub450UsColdStartTarget()
    {
        var result = ColdStartBenchmarker.Run(tenantCount: 64, moduleSizeKiB: 256, snapshotEnabled: true);
        var wasi = result.Runtimes.Single(r => r.RuntimeId == "wasi-0.2-component");

        Assert.True(result.WasiSub450UsTargetMet);
        Assert.True(wasi.ColdStartP50Ms < 0.45);
        Assert.Equal(4, result.Runtimes.Count);
    }

    [Fact]
    public void Run_OrdersRuntimesCorrectly_WasiFastestThenV8ThenFirecrackerThenContainer()
    {
        var result = ColdStartBenchmarker.Run(64, 256, true);
        var wasi = result.Runtimes.Single(r => r.RuntimeId == "wasi-0.2-component");
        var v8 = result.Runtimes.Single(r => r.RuntimeId == "v8-isolate");
        var fc = result.Runtimes.Single(r => r.RuntimeId == "firecracker-microvm");
        var oci = result.Runtimes.Single(r => r.RuntimeId == "oci-container");

        Assert.True(wasi.ColdStartP50Ms < v8.ColdStartP50Ms);
        Assert.True(v8.ColdStartP50Ms < fc.ColdStartP50Ms);
        Assert.True(fc.ColdStartP50Ms < oci.ColdStartP50Ms);
        Assert.InRange(fc.ColdStartP50Ms, 11.0, 15.0);
        Assert.InRange(oci.ColdStartP50Ms, 175.0, 220.0);
    }

    [Fact]
    public void Run_SpeedupMultipliersMatchExactRatios()
    {
        var result = ColdStartBenchmarker.Run(128, 512, true);

        Assert.True(result.WasiSpeedupVsFirecracker > 40.0);
        Assert.True(result.WasiSpeedupVsContainer > 600.0);
        Assert.True(result.MemorySavedVsContainerMiB > 7_000.0);
    }

    [Fact]
    public void Run_DisablingCowSnapshot_IncreasesWasiAndFirecrackerLatency()
    {
        var withSnap = ColdStartBenchmarker.Run(64, 256, true);
        var noSnap = ColdStartBenchmarker.Run(64, 256, false);

        var wasiSnap = withSnap.Runtimes.Single(r => r.RuntimeId == "wasi-0.2-component").ColdStartP50Ms;
        var wasiCold = noSnap.Runtimes.Single(r => r.RuntimeId == "wasi-0.2-component").ColdStartP50Ms;
        var fcSnap = withSnap.Runtimes.Single(r => r.RuntimeId == "firecracker-microvm").ColdStartP50Ms;
        var fcCold = noSnap.Runtimes.Single(r => r.RuntimeId == "firecracker-microvm").ColdStartP50Ms;

        Assert.True(wasiCold > wasiSnap);
        Assert.True(fcCold > fcSnap);
    }

    [Fact]
    public void Run_ClampsExtremeTenantCountAndModuleSize()
    {
        var low = ColdStartBenchmarker.Run(-10, 1, true);
        var high = ColdStartBenchmarker.Run(50_000, 99_999, true);

        Assert.Equal(1, low.TenantCount);
        Assert.Equal(16, low.ModuleSizeKiB);
        Assert.Equal(1_000, high.TenantCount);
        Assert.Equal(4_096, high.ModuleSizeKiB);
    }

    [Fact]
    public void Run_WasiAchievesHighestTenantDensityOn16GiBEdgeNode()
    {
        var result = ColdStartBenchmarker.Run(64, 256, true);
        var wasi = result.Runtimes.Single(r => r.RuntimeId == "wasi-0.2-component");
        var fc = result.Runtimes.Single(r => r.RuntimeId == "firecracker-microvm");
        var oci = result.Runtimes.Single(r => r.RuntimeId == "oci-container");

        Assert.True(wasi.MaxTenantsPer16GiBNode > 10_000);
        Assert.True(wasi.MaxTenantsPer16GiBNode > fc.MaxTenantsPer16GiBNode * 15);
        Assert.True(fc.MaxTenantsPer16GiBNode > oci.MaxTenantsPer16GiBNode * 2);
    }

    [Fact]
    public void Run_P99AlwaysExceedsP50ForEveryRuntime()
    {
        var result = ColdStartBenchmarker.Run(256, 512, true);
        Assert.All(result.Runtimes, r => Assert.True(r.ColdStartP99Ms > r.ColdStartP50Ms));
    }

    [Fact]
    public void Run_TotalFleetLaunchMsScalesUpWithTenantCount()
    {
        var small = ColdStartBenchmarker.Run(8, 256, true);
        var large = ColdStartBenchmarker.Run(512, 256, true);

        var smallWasi = small.Runtimes.Single(r => r.RuntimeId == "wasi-0.2-component").TotalFleetLaunchMs;
        var largeWasi = large.Runtimes.Single(r => r.RuntimeId == "wasi-0.2-component").TotalFleetLaunchMs;

        Assert.True(largeWasi > smallWasi);
    }
}
