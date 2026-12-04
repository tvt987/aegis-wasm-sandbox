using AegisWasm.Api.Engine;
using AegisWasm.Api.Models;
using Xunit;

namespace AegisWasm.Tests;

public sealed class WasmSandboxRuntimeTests
{
    [Fact]
    public void GetHealth_ReturnsEightDefaultTenantsAndWasi02Metadata()
    {
        var health = WasmSandboxRuntime.GetHealth();

        Assert.Equal("aegis-wasm-sandbox", health.Service);
        Assert.Equal("3.0.0", health.Version);
        Assert.Equal("0.2.0", health.WasiSpec);
        Assert.Equal("Healthy", health.Status);
        Assert.Equal(65_536, health.PageSizeBytes);
        Assert.Equal(65_536, health.GuardPageBytes);
        Assert.Equal(8, health.TenantVaultCount);
        Assert.Equal(8, health.Tenants.Count);
    }

    [Fact]
    public void Execute_DefaultTenant01_CompletesCleanlyWithSafeMemoryAccess()
    {
        var res = WasmSandboxRuntime.Execute(new ExecuteSandboxRequest(TenantId: "tenant-01-auth-jwt"));

        Assert.Equal("tenant-01-auth-jwt", res.TenantId);
        Assert.Equal("jwt-edge-verify", res.WorkloadProfile);
        Assert.Equal("Completed", res.Status);
        Assert.Equal("NONE", res.TrapCode);
        Assert.False(res.MemoryReport.GuardBarrierFlared);
        Assert.Equal("SafeInBounds", res.MemoryReport.AccessVerdict);
    }

    [Fact]
    public void Execute_Tenant07RogueCpu_PreemptsDeterministically()
    {
        var res = WasmSandboxRuntime.Execute(new ExecuteSandboxRequest(TenantId: "tenant-07-rogue-cpu"));

        Assert.Equal("PreemptedOutOfFuel", res.Status);
        Assert.Equal("WASM_TRAP_OUT_OF_FUEL", res.TrapCode);
        Assert.True(res.Preempted);
        Assert.NotNull(res.PreemptionStep);
        Assert.Contains("Deterministic fuel preemption", res.Summary);
    }

    [Fact]
    public void Execute_Tenant08OobProbe_FlaresCrimsonGuardBarrier()
    {
        var res = WasmSandboxRuntime.Execute(new ExecuteSandboxRequest(TenantId: "tenant-08-oob-probe"));

        Assert.Equal("TrappedGuardPageOob", res.Status);
        Assert.Equal("WASM_TRAP_MEMORY_OOB_GUARD", res.TrapCode);
        Assert.True(res.MemoryReport.GuardBarrierFlared);
        Assert.Equal("GuardPageTrap", res.MemoryReport.AccessVerdict);
        Assert.Contains("Zero bytes leaked", res.Summary);
    }

    [Fact]
    public void Execute_WithValidMemoryGrowRequest_IncreasesCurrentPagesAndAllocatedBytes()
    {
        var res = WasmSandboxRuntime.Execute(new ExecuteSandboxRequest(
            TenantId: "tenant-01-auth-jwt",
            InitialPages: 4,
            MaxPages: 16,
            RequestedGrowPages: 6));

        Assert.Equal(4, res.MemoryReport.InitialPages);
        Assert.Equal(10, res.MemoryReport.CurrentPages);
        Assert.Equal(10L * 65_536L, res.MemoryReport.AllocatedBytes);
    }

    [Fact]
    public void Execute_WithExcessiveMemoryGrowRequest_RetainsInitialPages()
    {
        var res = WasmSandboxRuntime.Execute(new ExecuteSandboxRequest(
            TenantId: "tenant-01-auth-jwt",
            InitialPages: 4,
            MaxPages: 8,
            RequestedGrowPages: 50));

        Assert.Equal(4, res.MemoryReport.CurrentPages);
    }

    [Fact]
    public void Execute_MissingRequiredWitCapability_TrapsBeforeWorkloadRuns()
    {
        var res = WasmSandboxRuntime.Execute(new ExecuteSandboxRequest(
            TenantId: "tenant-03-gql-waf",
            WorkloadProfile: "graphql-query-filter",
            GrantedCapabilities: ["wasi:logging/logging@0.2.0"]));

        Assert.Equal("TrappedCapabilityDenied", res.Status);
        Assert.Equal("WASI_CAPABILITY_DENIED", res.TrapCode);
        Assert.Contains(res.CapabilityAudit, a => a.InterfaceId == "wasi:http/outgoing-handler@0.2.0" && a.Verdict == "Denied");
    }

    [Fact]
    public void Execute_ExplicitOobOffsetBeyondGuardPage_TripsVirtualBoundaryTrap()
    {
        var res = WasmSandboxRuntime.Execute(new ExecuteSandboxRequest(
            TenantId: "tenant-04-geo-ab",
            InitialPages: 2,
            ProbeOffsetBytes: 500_000));

        Assert.Equal("TrappedGuardPageOob", res.Status);
        Assert.Equal("WASM_TRAP_VIRTUAL_BOUNDARY_OOB", res.TrapCode);
        Assert.True(res.MemoryReport.GuardBarrierFlared);
        Assert.Equal("VirtualSandboxBoundaryTrap", res.MemoryReport.AccessVerdict);
    }
}
