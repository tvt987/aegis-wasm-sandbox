using AegisWasm.Api.Models;

namespace AegisWasm.Api.Engine;

public static class WasmSandboxRuntime
{
    public static readonly IReadOnlyList<TenantVaultDescriptor> DefaultTenants =
    [
        new("tenant-01-auth-jwt", "Auth JWT Edge", "jwt-edge-verify", 4, 16, 40_000, "Isolated",
            ["wasi:clocks/monotonic-clock@0.2.0", "wasi:clocks/wall-clock@0.2.0", "wasi:logging/logging@0.2.0"]),
        new("tenant-02-webp-img", "WebP Media CDN", "image-webp-resize", 24, 96, 95_000, "Isolated",
            ["wasi:clocks/monotonic-clock@0.2.0", "wasi:keyvalue/store@0.2.0", "wasi:logging/logging@0.2.0"]),
        new("tenant-03-gql-waf", "GraphQL Policy WAF", "graphql-query-filter", 8, 32, 60_000, "Isolated",
            ["wasi:http/outgoing-handler@0.2.0", "wasi:keyvalue/store@0.2.0", "wasi:logging/logging@0.2.0"]),
        new("tenant-04-geo-ab", "Geo A/B Router", "ab-feature-router", 2, 16, 30_000, "Isolated",
            ["wasi:clocks/monotonic-clock@0.2.0", "wasi:random/random@0.2.0"]),
        new("tenant-05-rate-lim", "Token-Bucket Limiter", "jwt-edge-verify", 4, 16, 45_000, "Isolated",
            ["wasi:clocks/monotonic-clock@0.2.0", "wasi:clocks/wall-clock@0.2.0", "wasi:keyvalue/store@0.2.0", "wasi:logging/logging@0.2.0"]),
        new("tenant-06-pay-hook", "Webhook Signer", "graphql-query-filter", 8, 32, 65_000, "Isolated",
            ["wasi:http/outgoing-handler@0.2.0", "wasi:keyvalue/store@0.2.0", "wasi:random/random@0.2.0"]),
        new("tenant-07-rogue-cpu", "Rogue Spin-Loop", "rogue-infinite-loop", 6, 32, 50_000, "Preempted",
            ["wasi:clocks/monotonic-clock@0.2.0"]),
        new("tenant-08-oob-probe", "OOB Escape Probe", "oob-buffer-escape", 4, 16, 40_000, "GuardTrapped",
            ["wasi:logging/logging@0.2.0"])
    ];

    public static HealthResponse GetHealth() => new(
        Service: "aegis-wasm-sandbox",
        Version: WasmSandboxConstants.RuntimeVersion,
        WasiSpec: WasmSandboxConstants.WasiSpecVersion,
        RuntimeFramework: ".NET 10 Minimal API",
        Status: "Healthy",
        PageSizeBytes: WasmSandboxConstants.PageSizeBytes,
        GuardPageBytes: WasmSandboxConstants.GuardPageBytes,
        TenantVaultCount: DefaultTenants.Count,
        Tenants: DefaultTenants);

    public static ExecuteSandboxResponse Execute(ExecuteSandboxRequest request)
    {
        var tenantId = string.IsNullOrWhiteSpace(request.TenantId)
            ? DefaultTenants[0].TenantId
            : request.TenantId.Trim();

        var tenantPreset = DefaultTenants.FirstOrDefault(
            t => string.Equals(t.TenantId, tenantId, StringComparison.OrdinalIgnoreCase));

        var workload = FuelMeteringEngine.ResolveWorkload(
            request.WorkloadProfile ?? tenantPreset?.WorkloadProfile ?? "jwt-edge-verify");

        var initialPages = LinearMemoryAllocator.ClampInitialPages(
            request.InitialPages ?? tenantPreset?.InitialPages ?? workload.DefaultInitialPages);
        var maxPages = LinearMemoryAllocator.ClampMaxPages(
            request.MaxPages ?? tenantPreset?.MaxPages ?? workload.DefaultMaxPages,
            initialPages);

        var currentPages = initialPages;
        if (request.RequestedGrowPages is int delta && delta != 0)
        {
            var growResult = LinearMemoryAllocator.GrowMemory(currentPages, delta, maxPages);
            if (growResult.Succeeded)
            {
                currentPages = growResult.CurrentPages;
            }
        }

        var fuelLimit = request.FuelLimit ?? tenantPreset?.FuelLimit ?? 50_000L;
        var epochUs = request.EpochQuantumUs ?? 250;

        var requestedCaps = request.GrantedCapabilities
            ?? tenantPreset?.DefaultCapabilities
            ?? WitCapabilityPolicy.DefaultSafeCapabilities;

        var policyEval = WitCapabilityPolicy.Evaluate(tenantId, requestedCaps, null);
        var audits = WitCapabilityPolicy.AuditWorkloadCalls(workload, policyEval);
        var hasRequiredCapDenial = audits.Any(a =>
            string.Equals(a.Verdict, "Denied", StringComparison.Ordinal) &&
            workload.RequiredCapabilities.Contains(a.InterfaceId, StringComparer.OrdinalIgnoreCase));

        var fuelResult = FuelMeteringEngine.RunDeterministicTrace(
            workload: workload,
            fuelLimit: fuelLimit,
            epochQuantumUs: epochUs,
            currentPages: currentPages,
            explicitProbeOffsetBytes: request.ProbeOffsetBytes,
            capabilityDenied: hasRequiredCapDenial);

        var probeWidth = Math.Clamp(request.ProbeWidthBytes ?? 8, 1, 64);
        var memProbe = LinearMemoryAllocator.ProbeAccess(
            fuelResult.EffectiveProbeOffsetBytes,
            probeWidth,
            currentPages);

        var allocatedBytes = LinearMemoryAllocator.PagesToBytes(currentPages);
        var peakHeapBytes = (long)Math.Round(allocatedBytes * (workload.PeakHeapRatioPercent / 100.0), MidpointRounding.AwayFromZero);

        var memoryReport = LinearMemoryAllocator.BuildReport(
            initialPages: initialPages,
            currentPages: currentPages,
            maxPages: maxPages,
            peakHeapBytes: peakHeapBytes,
            lastProbe: memProbe);

        var summary = fuelResult.Status switch
        {
            "Completed" => $"Tenant {tenantId} completed {workload.ProfileId} cleanly ({fuelResult.FuelConsumed:N0}/{fuelResult.FuelLimit:N0} fuel, {currentPages} pages = {allocatedBytes / 1024} KiB).",
            "PreemptedOutOfFuel" => $"Deterministic fuel preemption halted {tenantId} at step #{fuelResult.PreemptionStep} ({fuelResult.FuelLimit:N0} fuel budget exhausted). Host CPU unaffected.",
            "TrappedGuardPageOob" => $"Hardware PROT_NONE guard page trapped {tenantId} at offset 0x{memProbe.OffsetBytes:X} ({memProbe.TrapCode}). Zero bytes leaked across vaults.",
            _ => $"WIT deny-by-default linker blocked {tenantId} before execution ({fuelResult.TrapCode})."
        };

        return new ExecuteSandboxResponse(
            TenantId: tenantId,
            WorkloadProfile: workload.ProfileId,
            Status: fuelResult.Status,
            TrapCode: fuelResult.TrapCode,
            FuelLimit: fuelResult.FuelLimit,
            FuelConsumed: fuelResult.FuelConsumed,
            FuelRemaining: fuelResult.FuelRemaining,
            FuelUtilizationPercent: fuelResult.FuelUtilizationPercent,
            InstructionsExecuted: fuelResult.InstructionsExecuted,
            Preempted: fuelResult.Preempted,
            PreemptionStep: fuelResult.PreemptionStep,
            EpochQuantumUs: Math.Clamp(epochUs, WasmSandboxConstants.MinEpochQuantumUs, WasmSandboxConstants.MaxEpochQuantumUs),
            ExecutionTimeUs: fuelResult.ExecutionTimeUs,
            MemoryReport: memoryReport,
            FuelTrace: fuelResult.Trace,
            CapabilityAudit: audits,
            Summary: summary);
    }
}
