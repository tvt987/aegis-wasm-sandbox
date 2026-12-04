using AegisWasm.Api.Models;

namespace AegisWasm.Api.Engine;

public sealed record WorkloadSpec(
    string ProfileId,
    string DisplayName,
    int TotalSteps,
    int BaseInstructionsPerStep,
    int FuelPerInstructionWeight,
    int HostWitCalls,
    int DefaultInitialPages,
    int DefaultMaxPages,
    int PeakHeapRatioPercent,
    bool IsInfiniteLoop,
    bool AttemptsOobEscape,
    int OobTriggerStep,
    int OobOverflowDeltaBytes,
    IReadOnlyList<string> RequiredCapabilities);

public sealed record FuelExecutionResult(
    string Status,
    string TrapCode,
    long FuelLimit,
    long FuelConsumed,
    long FuelRemaining,
    double FuelUtilizationPercent,
    long InstructionsExecuted,
    bool Preempted,
    int? PreemptionStep,
    double ExecutionTimeUs,
    long EffectiveProbeOffsetBytes,
    IReadOnlyList<FuelTracePoint> Trace);

public static class FuelMeteringEngine
{
    public const int FuelWeightArithmetic = 1;
    public const int FuelWeightControlFlow = 2;
    public const int FuelWeightMemoryOp = 3;
    public const int FuelWeightSimd128 = 4;
    public const int FuelWeightHostWitCall = 25;

    private static readonly IReadOnlyDictionary<string, WorkloadSpec> Workloads =
        new Dictionary<string, WorkloadSpec>(StringComparer.OrdinalIgnoreCase)
        {
            ["jwt-edge-verify"] = new(
                ProfileId: "jwt-edge-verify",
                DisplayName: "JWT Edge Auth Verifier",
                TotalSteps: 20,
                BaseInstructionsPerStep: 420,
                FuelPerInstructionWeight: 2,
                HostWitCalls: 3,
                DefaultInitialPages: 4,
                DefaultMaxPages: 16,
                PeakHeapRatioPercent: 42,
                IsInfiniteLoop: false,
                AttemptsOobEscape: false,
                OobTriggerStep: -1,
                OobOverflowDeltaBytes: 0,
                RequiredCapabilities: ["wasi:clocks/wall-clock@0.2.0", "wasi:logging/logging@0.2.0"]),

            ["image-webp-resize"] = new(
                ProfileId: "image-webp-resize",
                DisplayName: "WebP Edge Thumbnail Transform",
                TotalSteps: 28,
                BaseInstructionsPerStep: 780,
                FuelPerInstructionWeight: 3,
                HostWitCalls: 4,
                DefaultInitialPages: 24,
                DefaultMaxPages: 96,
                PeakHeapRatioPercent: 74,
                IsInfiniteLoop: false,
                AttemptsOobEscape: false,
                OobTriggerStep: -1,
                OobOverflowDeltaBytes: 0,
                RequiredCapabilities: ["wasi:clocks/monotonic-clock@0.2.0", "wasi:keyvalue/store@0.2.0"]),

            ["graphql-query-filter"] = new(
                ProfileId: "graphql-query-filter",
                DisplayName: "GraphQL AST Policy Sanitizer",
                TotalSteps: 24,
                BaseInstructionsPerStep: 540,
                FuelPerInstructionWeight: 2,
                HostWitCalls: 6,
                DefaultInitialPages: 8,
                DefaultMaxPages: 32,
                PeakHeapRatioPercent: 56,
                IsInfiniteLoop: false,
                AttemptsOobEscape: false,
                OobTriggerStep: -1,
                OobOverflowDeltaBytes: 0,
                RequiredCapabilities: ["wasi:http/outgoing-handler@0.2.0", "wasi:keyvalue/store@0.2.0"]),

            ["ab-feature-router"] = new(
                ProfileId: "ab-feature-router",
                DisplayName: "Geo A/B Feature Edge Router",
                TotalSteps: 16,
                BaseInstructionsPerStep: 280,
                FuelPerInstructionWeight: 2,
                HostWitCalls: 2,
                DefaultInitialPages: 2,
                DefaultMaxPages: 16,
                PeakHeapRatioPercent: 31,
                IsInfiniteLoop: false,
                AttemptsOobEscape: false,
                OobTriggerStep: -1,
                OobOverflowDeltaBytes: 0,
                RequiredCapabilities: ["wasi:clocks/monotonic-clock@0.2.0", "wasi:random/random@0.2.0"]),

            ["rogue-infinite-loop"] = new(
                ProfileId: "rogue-infinite-loop",
                DisplayName: "Rogue Infinite-Loop Tenant",
                TotalSteps: 32,
                BaseInstructionsPerStep: 1_900,
                FuelPerInstructionWeight: 3,
                HostWitCalls: 1,
                DefaultInitialPages: 6,
                DefaultMaxPages: 32,
                PeakHeapRatioPercent: 64,
                IsInfiniteLoop: true,
                AttemptsOobEscape: false,
                OobTriggerStep: -1,
                OobOverflowDeltaBytes: 0,
                RequiredCapabilities: ["wasi:clocks/monotonic-clock@0.2.0"]),

            ["oob-buffer-escape"] = new(
                ProfileId: "oob-buffer-escape",
                DisplayName: "OOB Guard-Page Escape Exploit",
                TotalSteps: 20,
                BaseInstructionsPerStep: 520,
                FuelPerInstructionWeight: 3,
                HostWitCalls: 2,
                DefaultInitialPages: 4,
                DefaultMaxPages: 16,
                PeakHeapRatioPercent: 95,
                IsInfiniteLoop: false,
                AttemptsOobEscape: true,
                OobTriggerStep: 11,
                OobOverflowDeltaBytes: 4_096,
                RequiredCapabilities: ["wasi:logging/logging@0.2.0"])
        };

    public static WorkloadSpec ResolveWorkload(string? profileId)
    {
        if (!string.IsNullOrWhiteSpace(profileId) && Workloads.TryGetValue(profileId.Trim(), out var spec))
        {
            return spec;
        }
        return Workloads["jwt-edge-verify"];
    }

    public static IReadOnlyList<WorkloadSpec> GetAllWorkloads() => Workloads.Values.ToList();

    public static FuelExecutionResult RunDeterministicTrace(
        WorkloadSpec workload,
        long fuelLimit,
        int epochQuantumUs,
        int currentPages,
        long? explicitProbeOffsetBytes,
        bool capabilityDenied)
    {
        var clampedFuelLimit = Math.Clamp(fuelLimit, WasmSandboxConstants.MinFuelLimit, WasmSandboxConstants.MaxFuelLimit);
        var clampedEpoch = Math.Clamp(epochQuantumUs, WasmSandboxConstants.MinEpochQuantumUs, WasmSandboxConstants.MaxEpochQuantumUs);
        var allocatedBytes = LinearMemoryAllocator.PagesToBytes(currentPages);

        var trace = new List<FuelTracePoint>(workload.TotalSteps + 1);
        long instructionsCumulative = 0;
        long fuelConsumed = 0;
        var preempted = false;
        int? preemptionStep = null;
        var oobTrapped = false;
        var status = "Completed";
        var trapCode = "NONE";

        long effectiveProbeOffset = explicitProbeOffsetBytes ?? (workload.AttemptsOobEscape
            ? allocatedBytes + workload.OobOverflowDeltaBytes
            : Math.Max(0L, (long)(allocatedBytes * (workload.PeakHeapRatioPercent / 100.0)) - 64));

        var explicitOobInjected = explicitProbeOffsetBytes.HasValue &&
            (explicitProbeOffsetBytes.Value < 0 || explicitProbeOffsetBytes.Value >= allocatedBytes);

        var oobStep = workload.AttemptsOobEscape
            ? workload.OobTriggerStep
            : (explicitOobInjected ? Math.Max(3, workload.TotalSteps / 2) : -1);

        if (capabilityDenied)
        {
            // Fails immediately on canonical WIT ABI boundary before burning full workload fuel
            const long bootInstructions = 180;
            var bootFuel = Math.Min(clampedFuelLimit, bootInstructions * FuelWeightControlFlow + FuelWeightHostWitCall);
            trace.Add(new FuelTracePoint(
                Step: 1,
                InstructionsCumulative: bootInstructions,
                FuelConsumed: bootFuel,
                FuelRemaining: clampedFuelLimit - bootFuel,
                BurnRatePerStep: bootFuel,
                Event: "WIT_CAPABILITY_DENIED"));

            var deniedTimeUs = Math.Round(185.0 + bootInstructions * 0.012, 2, MidpointRounding.AwayFromZero);
            var deniedUtil = Math.Round(bootFuel * 100.0 / clampedFuelLimit, 2, MidpointRounding.AwayFromZero);

            return new FuelExecutionResult(
                Status: "TrappedCapabilityDenied",
                TrapCode: "WASI_CAPABILITY_DENIED",
                FuelLimit: clampedFuelLimit,
                FuelConsumed: bootFuel,
                FuelRemaining: clampedFuelLimit - bootFuel,
                FuelUtilizationPercent: deniedUtil,
                InstructionsExecuted: bootInstructions,
                Preempted: false,
                PreemptionStep: null,
                ExecutionTimeUs: deniedTimeUs,
                EffectiveProbeOffsetBytes: Math.Min(effectiveProbeOffset, Math.Max(0, allocatedBytes - 64)),
                Trace: trace);
        }

        var stepLimit = workload.IsInfiniteLoop ? Math.Max(workload.TotalSteps, 64) : workload.TotalSteps;
        for (var step = 1; step <= stepLimit; step++)
        {
            // Deterministic harmonic variation across loop iterations (no RNG!)
            var waveFactor = 1.0 + 0.14 * Math.Sin(step * 0.65);
            var spinAcceleration = workload.IsInfiniteLoop ? 1.0 + step * 0.22 : 1.0;
            var stepInstructions = (long)Math.Round(
                workload.BaseInstructionsPerStep * waveFactor * spinAcceleration,
                MidpointRounding.AwayFromZero);

            var witHostFuel = (step % 4 == 0 && workload.HostWitCalls > 0) ? FuelWeightHostWitCall : 0;
            var stepFuel = stepInstructions * workload.FuelPerInstructionWeight + witHostFuel;

            if (oobStep == step)
            {
                // Execute partial step until OOB instruction traps on hardware PROT_NONE guard page
                var partialInstructions = Math.Max(64L, stepInstructions / 2);
                var partialFuel = Math.Min(clampedFuelLimit - fuelConsumed, partialInstructions * FuelWeightMemoryOp);
                instructionsCumulative += partialInstructions;
                fuelConsumed += partialFuel;
                oobTrapped = true;
                status = "TrappedGuardPageOob";
                trapCode = effectiveProbeOffset < 0
                    ? "WASM_TRAP_MEMORY_UNDERFLOW_GUARD"
                    : effectiveProbeOffset < allocatedBytes + WasmSandboxConstants.GuardPageBytes
                        ? "WASM_TRAP_MEMORY_OOB_GUARD"
                        : "WASM_TRAP_VIRTUAL_BOUNDARY_OOB";

                trace.Add(new FuelTracePoint(
                    Step: step,
                    InstructionsCumulative: instructionsCumulative,
                    FuelConsumed: fuelConsumed,
                    FuelRemaining: Math.Max(0L, clampedFuelLimit - fuelConsumed),
                    BurnRatePerStep: partialFuel,
                    Event: "OOB_GUARD_TRAP"));
                break;
            }

            if (fuelConsumed + stepFuel >= clampedFuelLimit)
            {
                var remainingFuel = Math.Max(0L, clampedFuelLimit - fuelConsumed);
                var executedFraction = stepFuel > 0 ? (double)remainingFuel / stepFuel : 0.0;
                var partialInstructions = (long)Math.Round(stepInstructions * executedFraction, MidpointRounding.AwayFromZero);
                instructionsCumulative += partialInstructions;
                fuelConsumed = clampedFuelLimit;
                preempted = true;
                preemptionStep = step;
                status = "PreemptedOutOfFuel";
                trapCode = "WASM_TRAP_OUT_OF_FUEL";

                trace.Add(new FuelTracePoint(
                    Step: step,
                    InstructionsCumulative: instructionsCumulative,
                    FuelConsumed: fuelConsumed,
                    FuelRemaining: 0L,
                    BurnRatePerStep: remainingFuel,
                    Event: "FUEL_PREEMPT_TRAP"));
                break;
            }

            instructionsCumulative += stepInstructions;
            fuelConsumed += stepFuel;

            var eventLabel = step == 1
                ? "INSTANTIATE_COW"
                : (step == workload.TotalSteps && !workload.IsInfiniteLoop)
                    ? "RETURN_OK"
                    : witHostFuel > 0
                        ? "WIT_HOST_CALL"
                        : "EXEC_BLOCK";

            trace.Add(new FuelTracePoint(
                Step: step,
                InstructionsCumulative: instructionsCumulative,
                FuelConsumed: fuelConsumed,
                FuelRemaining: clampedFuelLimit - fuelConsumed,
                BurnRatePerStep: stepFuel,
                Event: eventLabel));
        }

        // If infinite loop somehow didn't exhaust (e.g. huge fuel limit), force deterministic preemption on final epoch
        if (workload.IsInfiniteLoop && !preempted && !oobTrapped)
        {
            var finalStep = trace.Count + 1;
            var remainingFuel = Math.Max(0L, clampedFuelLimit - fuelConsumed);
            var extraInstructions = Math.Max(1_000L, remainingFuel / FuelWeightMemoryOp);
            instructionsCumulative += extraInstructions;
            fuelConsumed = clampedFuelLimit;
            preempted = true;
            preemptionStep = finalStep;
            status = "PreemptedOutOfFuel";
            trapCode = "WASM_TRAP_OUT_OF_FUEL";
            trace.Add(new FuelTracePoint(
                Step: finalStep,
                InstructionsCumulative: instructionsCumulative,
                FuelConsumed: fuelConsumed,
                FuelRemaining: 0L,
                BurnRatePerStep: remainingFuel,
                Event: "FUEL_PREEMPT_TRAP"));
        }

        var fuelRemaining = Math.Max(0L, clampedFuelLimit - fuelConsumed);
        var utilPct = Math.Round(fuelConsumed * 100.0 / clampedFuelLimit, 2, MidpointRounding.AwayFromZero);
        // Base CoW instantiate (~180us) + Cranelift JIT native instruction cadence + WIT lift/lower overhead + epoch check jitter
        var execTimeUs = Math.Round(
            182.0 + instructionsCumulative * 0.0115 + workload.HostWitCalls * 4.2 + (clampedEpoch * 0.008),
            2,
            MidpointRounding.AwayFromZero);

        return new FuelExecutionResult(
            Status: status,
            TrapCode: trapCode,
            FuelLimit: clampedFuelLimit,
            FuelConsumed: fuelConsumed,
            FuelRemaining: fuelRemaining,
            FuelUtilizationPercent: utilPct,
            InstructionsExecuted: instructionsCumulative,
            Preempted: preempted,
            PreemptionStep: preemptionStep,
            ExecutionTimeUs: execTimeUs,
            EffectiveProbeOffsetBytes: effectiveProbeOffset,
            Trace: trace);
    }
}
