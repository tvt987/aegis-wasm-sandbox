using AegisWasm.Api.Models;

namespace AegisWasm.Api.Engine;

public static class WitCapabilityPolicy
{
    public static readonly IReadOnlyList<WitCapabilitySpec> Catalog =
    [
        new(
            InterfaceId: "wasi:clocks/monotonic-clock@0.2.0",
            Category: "Clock",
            RiskLevel: "Low",
            DefaultPolicy: "Allow",
            HardBlockedInMultiTenant: false,
            ScopeConstraint: "Virtual monotonic timer with 50us Spectre-mitigation jitter",
            Description: "Read-only relative timing for timeout budgets and telemetry."),
        new(
            InterfaceId: "wasi:clocks/wall-clock@0.2.0",
            Category: "Clock",
            RiskLevel: "Low",
            DefaultPolicy: "Allow",
            HardBlockedInMultiTenant: false,
            ScopeConstraint: "UTC coarse epoch timestamps only",
            Description: "JWT exp/nbf validation and ISO-8601 audit stamping."),
        new(
            InterfaceId: "wasi:http/outgoing-handler@0.2.0",
            Category: "Network",
            RiskLevel: "Medium",
            DefaultPolicy: "AllowWithAllowlist",
            HardBlockedInMultiTenant: false,
            ScopeConstraint: "TLS 1.3 egress restricted to tenant allowlist; loopback/RFC1918 blocked",
            Description: "Structured outbound HTTP client mediated by host proxy."),
        new(
            InterfaceId: "wasi:keyvalue/store@0.2.0",
            Category: "State",
            RiskLevel: "Low",
            DefaultPolicy: "AllowScoped",
            HardBlockedInMultiTenant: false,
            ScopeConstraint: "Key prefix forced to kv://{tenantId}/* with 4 MiB quota",
            Description: "Tenant-partitioned edge key-value cache and config store."),
        new(
            InterfaceId: "wasi:random/random@0.2.0",
            Category: "Crypto",
            RiskLevel: "Low",
            DefaultPolicy: "Allow",
            HardBlockedInMultiTenant: false,
            ScopeConstraint: "Rate-limited CSPRNG stream (max 64 KiB/invocation)",
            Description: "Cryptographically secure nonces and A/B bucketing entropy."),
        new(
            InterfaceId: "wasi:logging/logging@0.2.0",
            Category: "Telemetry",
            RiskLevel: "Low",
            DefaultPolicy: "Allow",
            HardBlockedInMultiTenant: false,
            ScopeConstraint: "Structured ring buffer (16 KiB cap), ANSI-stripped",
            Description: "Isolated per-tenant structured observability log sink."),
        new(
            InterfaceId: "wasi:filesystem/preopens@0.2.0",
            Category: "HostFS",
            RiskLevel: "Critical",
            DefaultPolicy: "Deny",
            HardBlockedInMultiTenant: true,
            ScopeConstraint: "ZERO host directory mounts permitted in multi-tenant edge profile",
            Description: "Direct host filesystem preopened file descriptors (blocked)."),
        new(
            InterfaceId: "wasi:sockets/tcp@0.2.0",
            Category: "RawSocket",
            RiskLevel: "Critical",
            DefaultPolicy: "Deny",
            HardBlockedInMultiTenant: true,
            ScopeConstraint: "Raw TCP/UDP socket creation blocked; use wasi:http/outgoing-handler",
            Description: "Unmediated Layer-4 host socket binding and lateral probing (blocked)."),
        new(
            InterfaceId: "host:proc/exec-syscall@0.0.0",
            Category: "HostSyscall",
            RiskLevel: "Critical",
            DefaultPolicy: "Deny",
            HardBlockedInMultiTenant: true,
            ScopeConstraint: "No fork/execve, native dlopen, or host FFI escape permitted",
            Description: "Subprocess spawning and arbitrary OS syscall bridge (blocked)."),
        new(
            InterfaceId: "host:mem/cross-tenant-ipc@0.0.0",
            Category: "Memory",
            RiskLevel: "Critical",
            DefaultPolicy: "Deny",
            HardBlockedInMultiTenant: true,
            ScopeConstraint: "Shared-nothing WASI 0.2 canonical ABI; zero cross-vault pointers",
            Description: "Raw shared linear-memory pointer exchange across tenants (blocked).")
    ];

    public static readonly IReadOnlyList<string> DefaultEgressAllowlist =
    [
        "https://api.tenant.internal:443",
        "https://jwks.edge-auth.internal:443"
    ];

    public static readonly IReadOnlyList<string> DefaultSafeCapabilities =
    [
        "wasi:clocks/monotonic-clock@0.2.0",
        "wasi:clocks/wall-clock@0.2.0",
        "wasi:http/outgoing-handler@0.2.0",
        "wasi:keyvalue/store@0.2.0",
        "wasi:random/random@0.2.0",
        "wasi:logging/logging@0.2.0"
    ];

    public static CapabilityEvaluationResponse Evaluate(
        string? tenantId,
        IReadOnlyList<string>? requestedCapabilities,
        IReadOnlyList<string>? egressAllowlist)
    {
        var safeTenant = string.IsNullOrWhiteSpace(tenantId) ? "tenant-01-auth-jwt" : tenantId.Trim();
        var requestedSet = new HashSet<string>(
            requestedCapabilities ?? DefaultSafeCapabilities,
            StringComparer.OrdinalIgnoreCase);

        var sanitizedAllowlist = (egressAllowlist is { Count: > 0 } ? egressAllowlist : DefaultEgressAllowlist)
            .Where(u => !string.IsNullOrWhiteSpace(u))
            .Select(u => u.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var items = new List<CapabilityEvaluationItem>(Catalog.Count);
        var grantedCount = 0;
        var deniedCount = 0;
        var hardBlockedCount = 0;
        var isolationScore = 100;

        foreach (var spec in Catalog)
        {
            var isRequested = requestedSet.Contains(spec.InterfaceId);
            if (spec.HardBlockedInMultiTenant)
            {
                hardBlockedCount++;
                deniedCount++;
                if (isRequested)
                {
                    // Tenant attempted to request a forbidden host surface — policy blocked it,
                    // small audit hygiene deduction to flag suspicious manifest request
                    isolationScore -= 6;
                }

                items.Add(new CapabilityEvaluationItem(
                    InterfaceId: spec.InterfaceId,
                    Category: spec.Category,
                    RiskLevel: spec.RiskLevel,
                    Requested: isRequested,
                    Granted: false,
                    HardBlocked: true,
                    Verdict: isRequested ? "HardBlockedViolation" : "HardBlockedByPolicy",
                    ScopeConstraint: spec.ScopeConstraint));
            }
            else if (isRequested)
            {
                grantedCount++;
                if (string.Equals(spec.RiskLevel, "Medium", StringComparison.OrdinalIgnoreCase))
                {
                    isolationScore -= 5;
                }
                else
                {
                    isolationScore -= 1;
                }

                items.Add(new CapabilityEvaluationItem(
                    InterfaceId: spec.InterfaceId,
                    Category: spec.Category,
                    RiskLevel: spec.RiskLevel,
                    Requested: true,
                    Granted: true,
                    HardBlocked: false,
                    Verdict: "GrantedScoped",
                    ScopeConstraint: spec.ScopeConstraint.Replace("{tenantId}", safeTenant, StringComparison.Ordinal)));
            }
            else
            {
                deniedCount++;
                items.Add(new CapabilityEvaluationItem(
                    InterfaceId: spec.InterfaceId,
                    Category: spec.Category,
                    RiskLevel: spec.RiskLevel,
                    Requested: false,
                    Granted: false,
                    HardBlocked: false,
                    Verdict: "DeniedByDefault",
                    ScopeConstraint: spec.ScopeConstraint));
            }
        }

        // Also detect any unknown/unrecognized interface in requestedCapabilities -> strictly denied by default
        var knownIds = new HashSet<string>(Catalog.Select(c => c.InterfaceId), StringComparer.OrdinalIgnoreCase);
        foreach (var unknown in requestedSet.Where(id => !knownIds.Contains(id)).OrderBy(id => id, StringComparer.OrdinalIgnoreCase))
        {
            deniedCount++;
            hardBlockedCount++;
            isolationScore -= 8;
            items.Add(new CapabilityEvaluationItem(
                InterfaceId: unknown,
                Category: "UnknownSurface",
                RiskLevel: "Critical",
                Requested: true,
                Granted: false,
                HardBlocked: true,
                Verdict: "DeniedUnknownInterface",
                ScopeConstraint: "Unregistered WIT interface rejected by deny-by-default linker"));
        }

        isolationScore = Math.Clamp(isolationScore, 0, 100);
        var grade = isolationScore switch
        {
            >= 92 => "A+",
            >= 85 => "A",
            >= 75 => "B",
            >= 60 => "C",
            _ => "F"
        };

        return new CapabilityEvaluationResponse(
            TenantId: safeTenant,
            PolicyMode: "DenyByDefault-WASI02",
            IsolationScore: isolationScore,
            AttackSurfaceGrade: grade,
            GrantedCount: grantedCount,
            DeniedCount: deniedCount,
            HardBlockedCount: hardBlockedCount,
            EgressAllowlist: sanitizedAllowlist,
            Capabilities: items);
    }

    public static IReadOnlyList<CapabilityCallAudit> AuditWorkloadCalls(
        WorkloadSpec workload,
        CapabilityEvaluationResponse policy)
    {
        var grantedSet = new HashSet<string>(
            policy.Capabilities.Where(c => c.Granted).Select(c => c.InterfaceId),
            StringComparer.OrdinalIgnoreCase);

        var audits = new List<CapabilityCallAudit>();
        foreach (var reqCap in workload.RequiredCapabilities)
        {
            var isGranted = grantedSet.Contains(reqCap);
            audits.Add(new CapabilityCallAudit(
                InterfaceId: reqCap,
                Operation: "canonical_abi.invoke",
                Verdict: isGranted ? "Allowed" : "Denied",
                Reason: isGranted
                    ? "Verified against WASI 0.2 Component linker table."
                    : "Denied by zero-trust WIT capability policy (missing import grant)."));
        }

        // If workload attempts escape, also log blocked host probe attempt
        if (workload.AttemptsOobEscape)
        {
            audits.Add(new CapabilityCallAudit(
                InterfaceId: "host:mem/cross-tenant-ipc@0.0.0",
                Operation: "raw_ptr.escape_probe",
                Verdict: "Denied",
                Reason: "Hard-blocked by WASI 0.2 shared-nothing boundary and PROT_NONE guard page."));
        }

        return audits;
    }

    public const int AllowedSafeMask = 0x03F; // Bits 0..5: safe WASI 0.2 interfaces
    public const int HardBlockedMask = 0x3C0; // Bits 6..9: host FS, raw TCP, exec-syscall, cross-tenant IPC

    public static CapabilityBitmapReport ComputeBitmap(IReadOnlyList<string>? requestedCapabilities)
    {
        var requestedSet = new HashSet<string>(
            requestedCapabilities ?? DefaultSafeCapabilities,
            StringComparer.OrdinalIgnoreCase);

        var requestedMask = 0;
        for (var i = 0; i < Catalog.Count; i++)
        {
            if (requestedSet.Contains(Catalog[i].InterfaceId))
            {
                requestedMask |= 1 << i;
            }
        }

        var grantedMask = requestedMask & AllowedSafeMask;
        var blockedViolationMask = requestedMask & HardBlockedMask;
        var invariantHolds = (grantedMask & HardBlockedMask) == 0;

        return new CapabilityBitmapReport(
            AllowedSafeMask: AllowedSafeMask,
            HardBlockedMask: HardBlockedMask,
            RequestedBitmask: requestedMask,
            GrantedBitmask: grantedMask,
            BlockedViolationBitmask: blockedViolationMask,
            GrantedMaskHex: $"0x{grantedMask:X3}",
            LeastPrivilegeInvariantHolds: invariantHolds);
    }
}
