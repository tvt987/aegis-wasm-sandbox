using System.Text.Json;
using AegisWasm.Api.Engine;
using AegisWasm.Api.Models;
using Xunit;

namespace AegisWasm.Tests;

public sealed class GoldenVectorsParityTests
{
    private static JsonDocument LoadGoldenVectors()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            var candidate = Path.Combine(dir.FullName, "tests", "golden_vectors.json");
            if (File.Exists(candidate))
            {
                return JsonDocument.Parse(File.ReadAllText(candidate));
            }
            dir = dir.Parent;
        }

        throw new FileNotFoundException("Could not locate shared tests/golden_vectors.json from test base directory.");
    }

    [Fact]
    public void SharedGoldenVectors_ConstantsMatchDotNetEngineExactly()
    {
        using var doc = LoadGoldenVectors();
        var c = doc.RootElement.GetProperty("constants");

        Assert.Equal(WasmSandboxConstants.PageSizeBytes, c.GetProperty("pageSizeBytes").GetInt32());
        Assert.Equal(WasmSandboxConstants.GuardPageBytes, c.GetProperty("guardPageBytes").GetInt32());
        Assert.Equal(WasmSandboxConstants.MinPagesPerTenant, c.GetProperty("minPagesPerTenant").GetInt32());
        Assert.Equal(WasmSandboxConstants.MaxPagesPerTenant, c.GetProperty("maxPagesPerTenant").GetInt32());
        Assert.Equal(WasmSandboxConstants.StaticReservationBytes, c.GetProperty("staticReservationBytes").GetInt64());
        Assert.Equal(WasmSandboxConstants.StaticGuardSizeBytes, c.GetProperty("staticGuardSizeBytes").GetInt64());
        Assert.Equal(FuelMeteringEngine.FuelWeightArithmetic, c.GetProperty("fuelWeightArithmetic").GetInt32());
        Assert.Equal(FuelMeteringEngine.FuelWeightControlFlow, c.GetProperty("fuelWeightControlFlow").GetInt32());
        Assert.Equal(FuelMeteringEngine.FuelWeightMemoryOp, c.GetProperty("fuelWeightMemoryOp").GetInt32());
        Assert.Equal(FuelMeteringEngine.FuelWeightSimd128, c.GetProperty("fuelWeightSimd128").GetInt32());
        Assert.Equal(FuelMeteringEngine.FuelWeightHostWitCall, c.GetProperty("fuelWeightHostWitCall").GetInt32());
        Assert.Equal(WitCapabilityPolicy.AllowedSafeMask, c.GetProperty("allowedSafeBitmask").GetInt32());
        Assert.Equal(WitCapabilityPolicy.HardBlockedMask, c.GetProperty("hardBlockedBitmask").GetInt32());
    }

    [Theory]
    [InlineData(0)]
    [InlineData(1)]
    [InlineData(2)]
    [InlineData(3)]
    public void SharedGoldenVectors_MemoryGrowParity(int index)
    {
        using var doc = LoadGoldenVectors();
        var vec = doc.RootElement.GetProperty("memoryGrowVectors")[index];
        var expected = vec.GetProperty("expected");

        var actual = LinearMemoryAllocator.GrowMemory(
            vec.GetProperty("currentPages").GetInt32(),
            vec.GetProperty("deltaPages").GetInt32(),
            vec.GetProperty("maxPages").GetInt32());

        Assert.Equal(expected.GetProperty("succeeded").GetBoolean(), actual.Succeeded);
        Assert.Equal(expected.GetProperty("returnSentinel").GetInt32(), actual.ReturnSentinel);
        Assert.Equal(expected.GetProperty("previousPages").GetInt32(), actual.PreviousPages);
        Assert.Equal(expected.GetProperty("currentPages").GetInt32(), actual.CurrentPages);
        Assert.Equal(expected.GetProperty("allocatedBytes").GetInt64(), actual.AllocatedBytes);
        Assert.Equal(expected.GetProperty("guardStartOffsetBytes").GetInt64(), actual.GuardStartOffsetBytes);
        Assert.Equal(expected.GetProperty("guardEndOffsetBytes").GetInt64(), actual.GuardEndOffsetBytes);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(1)]
    [InlineData(2)]
    [InlineData(3)]
    [InlineData(4)]
    [InlineData(5)]
    public void SharedGoldenVectors_MemoryGuardPageProbeParity(int index)
    {
        using var doc = LoadGoldenVectors();
        var vec = doc.RootElement.GetProperty("memoryProbeVectors")[index];
        var expected = vec.GetProperty("expected");

        var actual = LinearMemoryAllocator.ProbeAccess(
            vec.GetProperty("offsetBytes").GetInt64(),
            vec.GetProperty("accessWidthBytes").GetInt32(),
            vec.GetProperty("currentPages").GetInt32());

        Assert.Equal(expected.GetProperty("verdict").GetString(), actual.Verdict);
        Assert.Equal(expected.GetProperty("isTrapped").GetBoolean(), actual.IsTrapped);
        Assert.Equal(expected.GetProperty("guardBarrierFlared").GetBoolean(), actual.GuardBarrierFlared);
        Assert.Equal(expected.GetProperty("trapCode").GetString(), actual.TrapCode);
        Assert.Equal(expected.GetProperty("pageIndex").GetInt32(), actual.PageIndex);
        Assert.Equal(expected.GetProperty("pageOffsetBytes").GetInt32(), actual.PageOffsetBytes);
        Assert.Equal(expected.GetProperty("allocatedBytes").GetInt64(), actual.AllocatedBytes);
        Assert.Equal(expected.GetProperty("headroomBytes").GetInt64(), actual.HeadroomBytes);
        Assert.Equal(0, expected.GetProperty("leakedBytes").GetInt32());
    }

    [Theory]
    [InlineData(0)]
    [InlineData(1)]
    [InlineData(2)]
    [InlineData(3)]
    [InlineData(4)]
    public void SharedGoldenVectors_FuelExecutionAndTrapParity(int index)
    {
        using var doc = LoadGoldenVectors();
        var vec = doc.RootElement.GetProperty("fuelExecutionVectors")[index];
        var reqEl = vec.GetProperty("request");
        var expected = vec.GetProperty("expected");

        List<string>? grantedCaps = null;
        if (reqEl.TryGetProperty("grantedCapabilities", out var capsEl) && capsEl.ValueKind == JsonValueKind.Array)
        {
            grantedCaps = capsEl.EnumerateArray().Select(e => e.GetString()!).ToList();
        }

        var actual = WasmSandboxRuntime.Execute(new ExecuteSandboxRequest(
            TenantId: reqEl.GetProperty("tenantId").GetString(),
            WorkloadProfile: reqEl.GetProperty("workloadProfile").GetString(),
            FuelLimit: reqEl.GetProperty("fuelLimit").GetInt64(),
            EpochQuantumUs: reqEl.GetProperty("epochQuantumUs").GetInt32(),
            InitialPages: reqEl.GetProperty("initialPages").GetInt32(),
            MaxPages: reqEl.GetProperty("maxPages").GetInt32(),
            GrantedCapabilities: grantedCaps));

        Assert.Equal(expected.GetProperty("status").GetString(), actual.Status);
        Assert.Equal(expected.GetProperty("trapCode").GetString(), actual.TrapCode);
        Assert.Equal(expected.GetProperty("fuelConsumed").GetInt64(), actual.FuelConsumed);
        Assert.Equal(expected.GetProperty("fuelRemaining").GetInt64(), actual.FuelRemaining);
        Assert.Equal(expected.GetProperty("fuelUtilizationPercent").GetDouble(), actual.FuelUtilizationPercent, precision: 2);
        Assert.Equal(expected.GetProperty("instructionsExecuted").GetInt64(), actual.InstructionsExecuted);
        Assert.Equal(expected.GetProperty("preempted").GetBoolean(), actual.Preempted);
        if (expected.GetProperty("preemptionStep").ValueKind == JsonValueKind.Null)
        {
            Assert.Null(actual.PreemptionStep);
        }
        else
        {
            Assert.Equal(expected.GetProperty("preemptionStep").GetInt32(), actual.PreemptionStep);
        }
        Assert.Equal(expected.GetProperty("executionTimeUs").GetDouble(), actual.ExecutionTimeUs, precision: 2);
        Assert.Equal(expected.GetProperty("traceCount").GetInt32(), actual.FuelTrace.Count);
        Assert.Equal(expected.GetProperty("lastEvent").GetString(), actual.FuelTrace[^1].Event);
        Assert.Equal(expected.GetProperty("guardBarrierFlared").GetBoolean(), actual.MemoryReport.GuardBarrierFlared);
        Assert.Equal(expected.GetProperty("accessVerdict").GetString(), actual.MemoryReport.AccessVerdict);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(1)]
    [InlineData(2)]
    [InlineData(3)]
    public void SharedGoldenVectors_WasiCapabilityBitmapLeastPrivilegeParity(int index)
    {
        using var doc = LoadGoldenVectors();
        var vec = doc.RootElement.GetProperty("capabilityPolicyVectors")[index];
        var expected = vec.GetProperty("expected");

        IReadOnlyList<string>? reqCaps = null;
        if (vec.GetProperty("requestedCapabilities").ValueKind == JsonValueKind.Array)
        {
            reqCaps = vec.GetProperty("requestedCapabilities").EnumerateArray().Select(e => e.GetString()!).ToList();
        }

        var eval = WitCapabilityPolicy.Evaluate(vec.GetProperty("tenantId").GetString(), reqCaps, null);
        var bitmap = WitCapabilityPolicy.ComputeBitmap(reqCaps);

        Assert.Equal(expected.GetProperty("isolationScore").GetInt32(), eval.IsolationScore);
        Assert.Equal(expected.GetProperty("attackSurfaceGrade").GetString(), eval.AttackSurfaceGrade);
        Assert.Equal(expected.GetProperty("grantedCount").GetInt32(), eval.GrantedCount);
        Assert.Equal(expected.GetProperty("deniedCount").GetInt32(), eval.DeniedCount);
        Assert.Equal(expected.GetProperty("hardBlockedCount").GetInt32(), eval.HardBlockedCount);

        Assert.Equal(expected.GetProperty("requestedBitmask").GetInt32(), bitmap.RequestedBitmask);
        Assert.Equal(expected.GetProperty("grantedBitmask").GetInt32(), bitmap.GrantedBitmask);
        Assert.Equal(expected.GetProperty("blockedViolationBitmask").GetInt32(), bitmap.BlockedViolationBitmask);
        Assert.Equal(expected.GetProperty("grantedMaskHex").GetString(), bitmap.GrantedMaskHex);
        Assert.Equal(expected.GetProperty("leastPrivilegeInvariantHolds").GetBoolean(), bitmap.LeastPrivilegeInvariantHolds);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(1)]
    [InlineData(2)]
    public void SharedGoldenVectors_ColdStartAndMultiTenantPackingParity(int index)
    {
        using var doc = LoadGoldenVectors();
        var vec = doc.RootElement.GetProperty("coldStartVectors")[index];
        var expected = vec.GetProperty("expected");

        var actual = ColdStartBenchmarker.Run(
            vec.GetProperty("tenantCount").GetInt32(),
            vec.GetProperty("moduleSizeKiB").GetInt32(),
            vec.GetProperty("snapshotEnabled").GetBoolean());

        var wasi = actual.Runtimes.First(r => r.RuntimeId == "wasi-0.2-component");
        var fc = actual.Runtimes.First(r => r.RuntimeId == "firecracker-microvm");
        var oci = actual.Runtimes.First(r => r.RuntimeId == "oci-container");

        Assert.Equal(expected.GetProperty("wasiSpeedupVsFirecracker").GetDouble(), actual.WasiSpeedupVsFirecracker, precision: 2);
        Assert.Equal(expected.GetProperty("wasiSpeedupVsContainer").GetDouble(), actual.WasiSpeedupVsContainer, precision: 2);
        Assert.Equal(expected.GetProperty("memorySavedVsContainerMiB").GetDouble(), actual.MemorySavedVsContainerMiB, precision: 2);
        Assert.Equal(expected.GetProperty("wasiSub450UsTargetMet").GetBoolean(), actual.WasiSub450UsTargetMet);
        Assert.Equal(expected.GetProperty("wasiP50Ms").GetDouble(), wasi.ColdStartP50Ms, precision: 3);
        Assert.Equal(expected.GetProperty("wasiP99Ms").GetDouble(), wasi.ColdStartP99Ms, precision: 3);
        Assert.Equal(expected.GetProperty("wasiMemMiB").GetDouble(), wasi.MemoryOverheadMiB, precision: 2);
        Assert.Equal(expected.GetProperty("wasiMaxTenants16GiB").GetInt32(), wasi.MaxTenantsPer16GiBNode);
        Assert.Equal(expected.GetProperty("firecrackerP50Ms").GetDouble(), fc.ColdStartP50Ms, precision: 3);
        Assert.Equal(expected.GetProperty("firecrackerMaxTenants16GiB").GetInt32(), fc.MaxTenantsPer16GiBNode);
        Assert.Equal(expected.GetProperty("ociP50Ms").GetDouble(), oci.ColdStartP50Ms, precision: 3);
        Assert.Equal(expected.GetProperty("ociMaxTenants16GiB").GetInt32(), oci.MaxTenantsPer16GiBNode);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(1)]
    public void SharedGoldenVectors_WitConfigSha256Parity(int index)
    {
        using var doc = LoadGoldenVectors();
        var vec = doc.RootElement.GetProperty("witExportVectors")[index];
        var reqEl = vec.GetProperty("request");
        var expected = vec.GetProperty("expected");

        var reqCaps = reqEl.GetProperty("requestedCapabilities")
            .EnumerateArray()
            .Select(e => e.GetString()!)
            .ToList();

        var actual = WitConfigExporter.Generate(new ExportWitRequest(
            TenantId: reqEl.GetProperty("tenantId").GetString(),
            PackageNamespace: reqEl.GetProperty("packageNamespace").GetString(),
            FuelLimit: reqEl.GetProperty("fuelLimit").GetInt64(),
            EpochQuantumUs: reqEl.GetProperty("epochQuantumUs").GetInt32(),
            InitialPages: reqEl.GetProperty("initialPages").GetInt32(),
            MaxPages: reqEl.GetProperty("maxPages").GetInt32(),
            RequestedCapabilities: reqCaps));

        Assert.Equal(expected.GetProperty("packageId").GetString(), actual.PackageId);
        Assert.Equal(expected.GetProperty("configSha256").GetString(), actual.ConfigSha256);
        Assert.Equal(expected.GetProperty("activeImportCount").GetInt32(), actual.ActiveImports.Count);
        Assert.Equal(expected.GetProperty("blockedCount").GetInt32(), actual.BlockedSurfaces.Count);
    }
}
