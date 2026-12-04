using AegisWasm.Api.Engine;
using Xunit;

namespace AegisWasm.Tests;

public sealed class FuelMeteringEngineTests
{
    [Fact]
    public void GetAllWorkloads_ContainsAllSixProductionProfiles()
    {
        var workloads = FuelMeteringEngine.GetAllWorkloads();
        Assert.Equal(6, workloads.Count);
        Assert.Contains(workloads, w => w.ProfileId == "rogue-infinite-loop");
        Assert.Contains(workloads, w => w.ProfileId == "oob-buffer-escape");
    }

    [Fact]
    public void ResolveWorkload_UnknownProfileFallsBackToJwtVerifier()
    {
        var resolved = FuelMeteringEngine.ResolveWorkload("non-existent-plugin");
        Assert.Equal("jwt-edge-verify", resolved.ProfileId);
    }

    [Fact]
    public void RunDeterministicTrace_NormalJwtWorkload_CompletesWithRemainingFuel()
    {
        var workload = FuelMeteringEngine.ResolveWorkload("jwt-edge-verify");
        var result = FuelMeteringEngine.RunDeterministicTrace(workload, 40_000, 250, 4, null, false);

        Assert.Equal("Completed", result.Status);
        Assert.Equal("NONE", result.TrapCode);
        Assert.False(result.Preempted);
        Assert.Null(result.PreemptionStep);
        Assert.True(result.FuelConsumed > 0 && result.FuelConsumed < 40_000);
        Assert.Equal(40_000 - result.FuelConsumed, result.FuelRemaining);
        Assert.Equal(20, result.Trace.Count);
        Assert.Equal("RETURN_OK", result.Trace[^1].Event);
    }

    [Fact]
    public void RunDeterministicTrace_IsStrictlyDeterministicAcrossRepeatedCalls()
    {
        var workload = FuelMeteringEngine.ResolveWorkload("graphql-query-filter");
        var first = FuelMeteringEngine.RunDeterministicTrace(workload, 60_000, 250, 8, null, false);
        var second = FuelMeteringEngine.RunDeterministicTrace(workload, 60_000, 250, 8, null, false);

        Assert.Equal(first.FuelConsumed, second.FuelConsumed);
        Assert.Equal(first.InstructionsExecuted, second.InstructionsExecuted);
        Assert.Equal(first.ExecutionTimeUs, second.ExecutionTimeUs);
        Assert.Equal(first.Trace.Count, second.Trace.Count);
    }

    [Fact]
    public void RunDeterministicTrace_RogueInfiniteLoop_DeterministicallyPreemptsOnFuelExhaustion()
    {
        var workload = FuelMeteringEngine.ResolveWorkload("rogue-infinite-loop");
        var result = FuelMeteringEngine.RunDeterministicTrace(workload, 50_000, 250, 6, null, false);

        Assert.Equal("PreemptedOutOfFuel", result.Status);
        Assert.Equal("WASM_TRAP_OUT_OF_FUEL", result.TrapCode);
        Assert.True(result.Preempted);
        Assert.NotNull(result.PreemptionStep);
        Assert.Equal(50_000L, result.FuelConsumed);
        Assert.Equal(0L, result.FuelRemaining);
        Assert.Equal(100.0, result.FuelUtilizationPercent);
        Assert.Equal("FUEL_PREEMPT_TRAP", result.Trace[^1].Event);
    }

    [Fact]
    public void RunDeterministicTrace_RogueInfiniteLoopWithMaxFuel_StillForcesPreemption()
    {
        var workload = FuelMeteringEngine.ResolveWorkload("rogue-infinite-loop");
        var result = FuelMeteringEngine.RunDeterministicTrace(workload, 500_000, 250, 6, null, false);

        Assert.Equal("PreemptedOutOfFuel", result.Status);
        Assert.True(result.Preempted);
        Assert.Equal(0L, result.FuelRemaining);
    }

    [Fact]
    public void RunDeterministicTrace_NormalWorkloadWithTightFuelLimit_PreemptsCleanly()
    {
        var workload = FuelMeteringEngine.ResolveWorkload("image-webp-resize");
        var result = FuelMeteringEngine.RunDeterministicTrace(workload, 8_000, 250, 24, null, false);

        Assert.Equal("PreemptedOutOfFuel", result.Status);
        Assert.True(result.Preempted);
        Assert.Equal(8_000L, result.FuelConsumed);
        Assert.True(result.PreemptionStep < workload.TotalSteps);
    }

    [Fact]
    public void RunDeterministicTrace_OobEscapeWorkload_TrapsAtExactOobTriggerStep()
    {
        var workload = FuelMeteringEngine.ResolveWorkload("oob-buffer-escape");
        var result = FuelMeteringEngine.RunDeterministicTrace(workload, 50_000, 250, 4, null, false);

        Assert.Equal("TrappedGuardPageOob", result.Status);
        Assert.Equal("WASM_TRAP_MEMORY_OOB_GUARD", result.TrapCode);
        Assert.False(result.Preempted);
        Assert.Equal(workload.OobTriggerStep, result.Trace.Count);
        Assert.Equal("OOB_GUARD_TRAP", result.Trace[^1].Event);
        Assert.Equal(4L * 65_536L + 4_096L, result.EffectiveProbeOffsetBytes);
    }

    [Fact]
    public void RunDeterministicTrace_ExplicitInjectedOobOffsetOnSafeWorkload_TrapsGuardPage()
    {
        var workload = FuelMeteringEngine.ResolveWorkload("ab-feature-router");
        var oobOffset = 2L * 65_536L + 128L;
        var result = FuelMeteringEngine.RunDeterministicTrace(workload, 40_000, 250, 2, oobOffset, false);

        Assert.Equal("TrappedGuardPageOob", result.Status);
        Assert.Equal("WASM_TRAP_MEMORY_OOB_GUARD", result.TrapCode);
        Assert.Equal(oobOffset, result.EffectiveProbeOffsetBytes);
    }

    [Fact]
    public void RunDeterministicTrace_CapabilityDenied_FailsImmediatelyAtStepOne()
    {
        var workload = FuelMeteringEngine.ResolveWorkload("graphql-query-filter");
        var result = FuelMeteringEngine.RunDeterministicTrace(workload, 50_000, 250, 8, null, capabilityDenied: true);

        Assert.Equal("TrappedCapabilityDenied", result.Status);
        Assert.Equal("WASI_CAPABILITY_DENIED", result.TrapCode);
        Assert.Single(result.Trace);
        Assert.Equal("WIT_CAPABILITY_DENIED", result.Trace[0].Event);
    }

    [Fact]
    public void RunDeterministicTrace_FuelConsumedIsMonotonicallyNonDecreasing()
    {
        var workload = FuelMeteringEngine.ResolveWorkload("image-webp-resize");
        var result = FuelMeteringEngine.RunDeterministicTrace(workload, 120_000, 250, 24, null, false);

        long prevFuel = 0;
        long prevInst = 0;
        foreach (var pt in result.Trace)
        {
            Assert.True(pt.FuelConsumed >= prevFuel);
            Assert.True(pt.InstructionsCumulative >= prevInst);
            Assert.Equal(result.FuelLimit - pt.FuelConsumed, pt.FuelRemaining);
            prevFuel = pt.FuelConsumed;
            prevInst = pt.InstructionsCumulative;
        }
    }

    [Fact]
    public void RunDeterministicTrace_ClampsOutOfRangeFuelLimits()
    {
        var workload = FuelMeteringEngine.ResolveWorkload("ab-feature-router");
        var low = FuelMeteringEngine.RunDeterministicTrace(workload, 50, 10, 2, null, false);
        var high = FuelMeteringEngine.RunDeterministicTrace(workload, 9_999_999, 99_999, 2, null, false);

        Assert.Equal(1_000L, low.FuelLimit);
        Assert.Equal(500_000L, high.FuelLimit);
    }
}
