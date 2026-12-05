export const WASM_CONSTANTS = {
  runtimeVersion: '3.0.0',
  wasiSpecVersion: '0.2.0',
  pageSizeBytes: 65_536,
  guardPageBytes: 65_536,
  staticReservationBytes: 4_294_967_296,
  staticGuardSizeBytes: 2_147_483_648,
  minPagesPerTenant: 1,
  maxPagesPerTenant: 256,
  minFuelLimit: 1_000,
  maxFuelLimit: 500_000,
  minEpochQuantumUs: 50,
  maxEpochQuantumUs: 5_000,
  defaultTenantVaultCount: 8,
  fuelWeightArithmetic: 1,
  fuelWeightControlFlow: 2,
  fuelWeightMemoryOp: 3,
  fuelWeightSimd128: 4,
  fuelWeightHostWitCall: 25,
} as const;

export type Locale = 'en' | 'vi';

export type TabId = 'vault' | 'fuel' | 'wit' | 'coldstart';

export type CameraPreset = 'corridor' | 'macro' | 'bus' | 'topdown' | 'vault' | 'tenant';

export type LightingAtmosphere = 'obsidian' | 'cleanroom' | 'thermal';

export interface CapabilityBitmapReport {
  allowedSafeMask: number;
  hardBlockedMask: number;
  requestedBitmask: number;
  grantedBitmask: number;
  blockedViolationBitmask: number;
  grantedMaskHex: string;
  leastPrivilegeInvariantHolds: boolean;
}

export type SandboxStatus =
  | 'Completed'
  | 'PreemptedOutOfFuel'
  | 'TrappedGuardPageOob'
  | 'TrappedCapabilityDenied';

export interface TenantVaultDescriptor {
  tenantId: string;
  label: string;
  workloadProfile: string;
  initialPages: number;
  maxPages: number;
  fuelLimit: number;
  defaultStatus: 'Isolated' | 'Preempted' | 'GuardTrapped';
  defaultCapabilities: string[];
}

export interface WorkloadSpec {
  profileId: string;
  displayName: string;
  totalSteps: number;
  baseInstructionsPerStep: number;
  fuelPerInstructionWeight: number;
  hostWitCalls: number;
  defaultInitialPages: number;
  defaultMaxPages: number;
  peakHeapRatioPercent: number;
  isInfiniteLoop: boolean;
  attemptsOobEscape: boolean;
  oobTriggerStep: number;
  oobOverflowDeltaBytes: number;
  requiredCapabilities: string[];
}

export interface MemoryGrowResult {
  succeeded: boolean;
  returnSentinel: number;
  previousPages: number;
  currentPages: number;
  allocatedBytes: number;
  guardStartOffsetBytes: number;
  guardEndOffsetBytes: number;
  reason: string;
}

export interface MemoryAccessProbeResult {
  verdict: 'SafeInBounds' | 'GuardPageTrap' | 'UnderflowGuardTrap' | 'VirtualSandboxBoundaryTrap';
  isTrapped: boolean;
  guardBarrierFlared: boolean;
  trapCode: string;
  offsetBytes: number;
  accessWidthBytes: number;
  pageIndex: number;
  pageOffsetBytes: number;
  allocatedBytes: number;
  guardStartOffsetBytes: number;
  guardEndOffsetBytes: number;
  headroomBytes: number;
  diagnostic: string;
}

export interface LinearMemorySegment {
  name: string;
  startPage: number;
  pageCount: number;
  sizeBytes: number;
  protection: 'RW' | 'R-' | 'PROT_NONE';
}

export interface LinearMemoryReport {
  initialPages: number;
  currentPages: number;
  maxPages: number;
  pageSizeBytes: number;
  allocatedBytes: number;
  guardPageBytes: number;
  peakHeapBytes: number;
  utilizationPercent: number;
  lastAccessOffsetBytes: number;
  accessVerdict: MemoryAccessProbeResult['verdict'];
  guardBarrierFlared: boolean;
  segments: LinearMemorySegment[];
}

export interface FuelTracePoint {
  step: number;
  instructionsCumulative: number;
  fuelConsumed: number;
  fuelRemaining: number;
  burnRatePerStep: number;
  event: string;
}

export interface CapabilityCallAudit {
  interfaceId: string;
  operation: string;
  verdict: 'Allowed' | 'Denied';
  reason: string;
}

export interface ExecuteSandboxRequest {
  tenantId?: string;
  workloadProfile?: string;
  fuelLimit?: number;
  epochQuantumUs?: number;
  initialPages?: number;
  maxPages?: number;
  requestedGrowPages?: number;
  probeOffsetBytes?: number | null;
  probeWidthBytes?: number;
  grantedCapabilities?: string[];
}

export interface ExecuteSandboxResponse {
  tenantId: string;
  workloadProfile: string;
  status: SandboxStatus;
  trapCode: string;
  fuelLimit: number;
  fuelConsumed: number;
  fuelRemaining: number;
  fuelUtilizationPercent: number;
  instructionsExecuted: number;
  preempted: boolean;
  preemptionStep: number | null;
  epochQuantumUs: number;
  executionTimeUs: number;
  memoryReport: LinearMemoryReport;
  fuelTrace: FuelTracePoint[];
  capabilityAudit: CapabilityCallAudit[];
  summary: string;
}

export interface WitCapabilitySpec {
  interfaceId: string;
  category: string;
  riskLevel: 'Low' | 'Medium' | 'Critical';
  defaultPolicy: string;
  hardBlockedInMultiTenant: boolean;
  scopeConstraint: string;
  description: string;
}

export interface CapabilityEvaluationItem {
  interfaceId: string;
  category: string;
  riskLevel: 'Low' | 'Medium' | 'Critical';
  requested: boolean;
  granted: boolean;
  hardBlocked: boolean;
  verdict:
    | 'GrantedScoped'
    | 'DeniedByDefault'
    | 'HardBlockedByPolicy'
    | 'HardBlockedViolation'
    | 'DeniedUnknownInterface';
  scopeConstraint: string;
}

export interface CapabilityEvaluationResponse {
  tenantId: string;
  policyMode: string;
  isolationScore: number;
  attackSurfaceGrade: 'A+' | 'A' | 'B' | 'C' | 'F';
  grantedCount: number;
  deniedCount: number;
  hardBlockedCount: number;
  egressAllowlist: string[];
  capabilities: CapabilityEvaluationItem[];
}

export interface RuntimeBenchmarkEntry {
  runtimeId: string;
  displayName: string;
  isolationBoundary: string;
  coldStartP50Ms: number;
  coldStartP99Ms: number;
  memoryOverheadMiB: number;
  maxTenantsPer16GiBNode: number;
  totalFleetLaunchMs: number;
}

export interface ColdStartBenchmarkResponse {
  tenantCount: number;
  moduleSizeKiB: number;
  snapshotEnabled: boolean;
  wasiSpeedupVsFirecracker: number;
  wasiSpeedupVsContainer: number;
  memorySavedVsContainerMiB: number;
  wasiSub450UsTargetMet: boolean;
  runtimes: RuntimeBenchmarkEntry[];
}

export interface ExportWitRequest {
  tenantId?: string;
  packageNamespace?: string;
  fuelLimit?: number;
  epochQuantumUs?: number;
  initialPages?: number;
  maxPages?: number;
  requestedCapabilities?: string[];
  egressAllowlist?: string[];
}

export interface ExportWitResponse {
  tenantId: string;
  packageId: string;
  wasiVersion: string;
  configSha256: string;
  witInterfaceSource: string;
  wasmtimeTomlConfig: string;
  activeImports: string[];
  blockedSurfaces: string[];
}

export interface FleetVaultRuntimeState {
  descriptor: TenantVaultDescriptor;
  execution: ExecuteSandboxResponse;
  policy: CapabilityEvaluationResponse;
}
