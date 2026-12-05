namespace AegisWasm.Api.Models;

public static class WasmSandboxConstants
{
    public const string RuntimeVersion = "3.0.0";
    public const string WasiSpecVersion = "0.2.0";
    public const int PageSizeBytes = 65_536; // 64 KiB WebAssembly standard linear memory page
    public const int GuardPageBytes = 65_536; // 64 KiB hardware PROT_NONE guard zone
    public const long StaticReservationBytes = 4_294_967_296L; // 4 GiB Cranelift virtual reservation
    public const long StaticGuardSizeBytes = 2_147_483_648L; // 2 GiB Cranelift static guard region
    public const int MinPagesPerTenant = 1;
    public const int MaxPagesPerTenant = 256; // 16 MiB tenant hard ceiling
    public const long MinFuelLimit = 1_000L;
    public const long MaxFuelLimit = 500_000L;
    public const int MinEpochQuantumUs = 50;
    public const int MaxEpochQuantumUs = 5_000;
    public const int DefaultTenantVaultCount = 8;
}

public sealed record TenantVaultDescriptor(
    string TenantId,
    string Label,
    string WorkloadProfile,
    int InitialPages,
    int MaxPages,
    long FuelLimit,
    string DefaultStatus,
    IReadOnlyList<string> DefaultCapabilities);

public sealed record MemoryGrowResult(
    bool Succeeded,
    int ReturnSentinel,
    int PreviousPages,
    int CurrentPages,
    long AllocatedBytes,
    long GuardStartOffsetBytes,
    long GuardEndOffsetBytes,
    string Reason);

public sealed record MemoryAccessProbeResult(
    string Verdict,
    bool IsTrapped,
    bool GuardBarrierFlared,
    string TrapCode,
    long OffsetBytes,
    int AccessWidthBytes,
    int PageIndex,
    int PageOffsetBytes,
    long AllocatedBytes,
    long GuardStartOffsetBytes,
    long GuardEndOffsetBytes,
    long HeadroomBytes,
    string Diagnostic);

public sealed record LinearMemorySegment(
    string Name,
    int StartPage,
    int PageCount,
    long SizeBytes,
    string Protection);

public sealed record LinearMemoryReport(
    int InitialPages,
    int CurrentPages,
    int MaxPages,
    long PageSizeBytes,
    long AllocatedBytes,
    long GuardPageBytes,
    long PeakHeapBytes,
    double UtilizationPercent,
    long LastAccessOffsetBytes,
    string AccessVerdict,
    bool GuardBarrierFlared,
    IReadOnlyList<LinearMemorySegment> Segments);

public sealed record FuelTracePoint(
    int Step,
    long InstructionsCumulative,
    long FuelConsumed,
    long FuelRemaining,
    long BurnRatePerStep,
    string Event);

public sealed record CapabilityCallAudit(
    string InterfaceId,
    string Operation,
    string Verdict,
    string Reason);

public sealed record ExecuteSandboxRequest(
    string? TenantId = null,
    string? WorkloadProfile = null,
    long? FuelLimit = null,
    int? EpochQuantumUs = null,
    int? InitialPages = null,
    int? MaxPages = null,
    int? RequestedGrowPages = null,
    long? ProbeOffsetBytes = null,
    int? ProbeWidthBytes = null,
    IReadOnlyList<string>? GrantedCapabilities = null);

public sealed record ExecuteSandboxResponse(
    string TenantId,
    string WorkloadProfile,
    string Status,
    string TrapCode,
    long FuelLimit,
    long FuelConsumed,
    long FuelRemaining,
    double FuelUtilizationPercent,
    long InstructionsExecuted,
    bool Preempted,
    int? PreemptionStep,
    int EpochQuantumUs,
    double ExecutionTimeUs,
    LinearMemoryReport MemoryReport,
    IReadOnlyList<FuelTracePoint> FuelTrace,
    IReadOnlyList<CapabilityCallAudit> CapabilityAudit,
    string Summary);

public sealed record WitCapabilitySpec(
    string InterfaceId,
    string Category,
    string RiskLevel,
    string DefaultPolicy,
    bool HardBlockedInMultiTenant,
    string ScopeConstraint,
    string Description);

public sealed record CapabilityEvaluationItem(
    string InterfaceId,
    string Category,
    string RiskLevel,
    bool Requested,
    bool Granted,
    bool HardBlocked,
    string Verdict,
    string ScopeConstraint);

public sealed record CapabilityEvaluationRequest(
    string? TenantId = null,
    IReadOnlyList<string>? RequestedCapabilities = null,
    IReadOnlyList<string>? EgressAllowlist = null);

public sealed record CapabilityEvaluationResponse(
    string TenantId,
    string PolicyMode,
    int IsolationScore,
    string AttackSurfaceGrade,
    int GrantedCount,
    int DeniedCount,
    int HardBlockedCount,
    IReadOnlyList<string> EgressAllowlist,
    IReadOnlyList<CapabilityEvaluationItem> Capabilities);

public sealed record CapabilityBitmapReport(
    int AllowedSafeMask,
    int HardBlockedMask,
    int RequestedBitmask,
    int GrantedBitmask,
    int BlockedViolationBitmask,
    string GrantedMaskHex,
    bool LeastPrivilegeInvariantHolds);

public sealed record ColdStartBenchmarkRequest(
    int? TenantCount = null,
    int? ModuleSizeKiB = null,
    bool? SnapshotEnabled = null);

public sealed record RuntimeBenchmarkEntry(
    string RuntimeId,
    string DisplayName,
    string IsolationBoundary,
    double ColdStartP50Ms,
    double ColdStartP99Ms,
    double MemoryOverheadMiB,
    int MaxTenantsPer16GiBNode,
    double TotalFleetLaunchMs);

public sealed record ColdStartBenchmarkResponse(
    int TenantCount,
    int ModuleSizeKiB,
    bool SnapshotEnabled,
    double WasiSpeedupVsFirecracker,
    double WasiSpeedupVsContainer,
    double MemorySavedVsContainerMiB,
    bool WasiSub450UsTargetMet,
    IReadOnlyList<RuntimeBenchmarkEntry> Runtimes);

public sealed record ExportWitRequest(
    string? TenantId = null,
    string? PackageNamespace = null,
    long? FuelLimit = null,
    int? EpochQuantumUs = null,
    int? InitialPages = null,
    int? MaxPages = null,
    IReadOnlyList<string>? RequestedCapabilities = null,
    IReadOnlyList<string>? EgressAllowlist = null);

public sealed record ExportWitResponse(
    string TenantId,
    string PackageId,
    string WasiVersion,
    string ConfigSha256,
    string WitInterfaceSource,
    string WasmtimeTomlConfig,
    IReadOnlyList<string> ActiveImports,
    IReadOnlyList<string> BlockedSurfaces);

public sealed record HealthResponse(
    string Service,
    string Version,
    string WasiSpec,
    string RuntimeFramework,
    string Status,
    int PageSizeBytes,
    int GuardPageBytes,
    int TenantVaultCount,
    IReadOnlyList<TenantVaultDescriptor> Tenants);
