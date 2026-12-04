using AegisWasm.Api.Engine;
using AegisWasm.Api.Models;
using Xunit;

namespace AegisWasm.Tests;

public sealed class LinearMemoryAllocatorTests
{
    [Fact]
    public void PagesToBytes_UsesExact64KiBWasmPageSize()
    {
        Assert.Equal(65_536L, LinearMemoryAllocator.PagesToBytes(1));
        Assert.Equal(262_144L, LinearMemoryAllocator.PagesToBytes(4));
        Assert.Equal(16_777_216L, LinearMemoryAllocator.PagesToBytes(256));
    }

    [Theory]
    [InlineData(-5, 1)]
    [InlineData(0, 1)]
    [InlineData(16, 16)]
    [InlineData(999, 256)]
    public void ClampInitialPages_EnforcesTenantPageBounds(int input, int expected)
    {
        Assert.Equal(expected, LinearMemoryAllocator.ClampInitialPages(input));
    }

    [Fact]
    public void ClampMaxPages_NeverDropsBelowInitialPages()
    {
        Assert.Equal(24, LinearMemoryAllocator.ClampMaxPages(8, 24));
        Assert.Equal(256, LinearMemoryAllocator.ClampMaxPages(512, 8));
    }

    [Fact]
    public void GrowMemory_ValidDelta_ReturnsPreviousPageCountAndUpdatesBounds()
    {
        var result = LinearMemoryAllocator.GrowMemory(currentPages: 4, deltaPages: 4, maxPages: 16);

        Assert.True(result.Succeeded);
        Assert.Equal(4, result.ReturnSentinel);
        Assert.Equal(4, result.PreviousPages);
        Assert.Equal(8, result.CurrentPages);
        Assert.Equal(8L * 65_536L, result.AllocatedBytes);
        Assert.Equal(8L * 65_536L, result.GuardStartOffsetBytes);
        Assert.Equal(9L * 65_536L - 1, result.GuardEndOffsetBytes);
    }

    [Fact]
    public void GrowMemory_ZeroDelta_SucceedsWithoutChangingSize()
    {
        var result = LinearMemoryAllocator.GrowMemory(currentPages: 6, deltaPages: 0, maxPages: 32);

        Assert.True(result.Succeeded);
        Assert.Equal(6, result.ReturnSentinel);
        Assert.Equal(6, result.CurrentPages);
    }

    [Fact]
    public void GrowMemory_NegativeDelta_ReturnsNegativeOneSentinel()
    {
        var result = LinearMemoryAllocator.GrowMemory(currentPages: 8, deltaPages: -2, maxPages: 32);

        Assert.False(result.Succeeded);
        Assert.Equal(-1, result.ReturnSentinel);
        Assert.Equal(8, result.CurrentPages);
    }

    [Fact]
    public void GrowMemory_ExceedingMaxPages_ReturnsNegativeOneSentinelWithoutMutation()
    {
        var result = LinearMemoryAllocator.GrowMemory(currentPages: 12, deltaPages: 8, maxPages: 16);

        Assert.False(result.Succeeded);
        Assert.Equal(-1, result.ReturnSentinel);
        Assert.Equal(12, result.CurrentPages);
        Assert.Equal(12L * 65_536L, result.AllocatedBytes);
    }

    [Fact]
    public void ProbeAccess_InBoundsAddress_SucceedsWithCorrectPageIndexAndHeadroom()
    {
        var probe = LinearMemoryAllocator.ProbeAccess(offsetBytes: 70_000, accessWidthBytes: 8, currentPages: 4);

        Assert.Equal("SafeInBounds", probe.Verdict);
        Assert.False(probe.IsTrapped);
        Assert.False(probe.GuardBarrierFlared);
        Assert.Equal("NONE", probe.TrapCode);
        Assert.Equal(1, probe.PageIndex);
        Assert.Equal(70_000 - 65_536, probe.PageOffsetBytes);
        Assert.Equal(4L * 65_536L - 70_008, probe.HeadroomBytes);
    }

    [Fact]
    public void ProbeAccess_ExactLastValidByte_SucceedsWithZeroHeadroom()
    {
        var allocated = 4L * 65_536L;
        var probe = LinearMemoryAllocator.ProbeAccess(offsetBytes: allocated - 8, accessWidthBytes: 8, currentPages: 4);

        Assert.Equal("SafeInBounds", probe.Verdict);
        Assert.False(probe.IsTrapped);
        Assert.Equal(0L, probe.HeadroomBytes);
    }

    [Fact]
    public void ProbeAccess_StraddlingEndIntoGuardPage_TripsGuardPageTrap()
    {
        var allocated = 4L * 65_536L;
        var probe = LinearMemoryAllocator.ProbeAccess(offsetBytes: allocated - 4, accessWidthBytes: 8, currentPages: 4);

        Assert.Equal("GuardPageTrap", probe.Verdict);
        Assert.True(probe.IsTrapped);
        Assert.True(probe.GuardBarrierFlared);
        Assert.Equal("WASM_TRAP_MEMORY_OOB_GUARD", probe.TrapCode);
    }

    [Fact]
    public void ProbeAccess_InsideGuardPage_TripsHardwareGuardTrap()
    {
        var allocated = 4L * 65_536L;
        var probe = LinearMemoryAllocator.ProbeAccess(offsetBytes: allocated + 4_096, accessWidthBytes: 8, currentPages: 4);

        Assert.Equal("GuardPageTrap", probe.Verdict);
        Assert.True(probe.IsTrapped);
        Assert.True(probe.GuardBarrierFlared);
        Assert.Equal("WASM_TRAP_MEMORY_OOB_GUARD", probe.TrapCode);
    }

    [Fact]
    public void ProbeAccess_NegativeOffset_TripsUnderflowGuardTrap()
    {
        var probe = LinearMemoryAllocator.ProbeAccess(offsetBytes: -16, accessWidthBytes: 8, currentPages: 4);

        Assert.Equal("UnderflowGuardTrap", probe.Verdict);
        Assert.True(probe.IsTrapped);
        Assert.True(probe.GuardBarrierFlared);
        Assert.Equal("WASM_TRAP_MEMORY_UNDERFLOW_GUARD", probe.TrapCode);
        Assert.Equal(-1, probe.PageIndex);
    }

    [Fact]
    public void ProbeAccess_BeyondGuardPage_TripsVirtualBoundaryTrap()
    {
        var allocated = 4L * 65_536L;
        var probe = LinearMemoryAllocator.ProbeAccess(
            offsetBytes: allocated + WasmSandboxConstants.GuardPageBytes + 128,
            accessWidthBytes: 8,
            currentPages: 4);

        Assert.Equal("VirtualSandboxBoundaryTrap", probe.Verdict);
        Assert.True(probe.IsTrapped);
        Assert.True(probe.GuardBarrierFlared);
        Assert.Equal("WASM_TRAP_VIRTUAL_BOUNDARY_OOB", probe.TrapCode);
    }

    [Fact]
    public void BuildReport_IncludesProtNoneGuardSegmentAndAccurateUtilization()
    {
        var probe = LinearMemoryAllocator.ProbeAccess(12_000, 8, 4);
        var report = LinearMemoryAllocator.BuildReport(4, 4, 16, 131_072, probe);

        Assert.Equal(50.0, report.UtilizationPercent);
        Assert.Contains(report.Segments, s => s.Protection == "PROT_NONE" && s.SizeBytes == 65_536);
        Assert.Equal(4, report.Segments.Count);
    }
}
