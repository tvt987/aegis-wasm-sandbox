import {
  WASM_CONSTANTS,
  type CapabilityBitmapReport,
  type CapabilityCallAudit,
  type CapabilityEvaluationItem,
  type CapabilityEvaluationResponse,
  type ColdStartBenchmarkResponse,
  type ExecuteSandboxRequest,
  type ExecuteSandboxResponse,
  type ExportWitRequest,
  type ExportWitResponse,
  type FleetVaultRuntimeState,
  type FuelTracePoint,
  type LinearMemoryReport,
  type LinearMemorySegment,
  type MemoryAccessProbeResult,
  type MemoryGrowResult,
  type RuntimeBenchmarkEntry,
  type SandboxStatus,
  type TenantVaultDescriptor,
  type WitCapabilitySpec,
  type WorkloadSpec,
} from './types';

// Exact MidpointRounding.AwayFromZero equivalent matching .NET 10 Math.Round
export function roundAwayFromZero(value: number, decimals = 0): number {
  const factor = Math.pow(10, decimals);
  const scaled = value * factor;
  const rounded = scaled >= 0 ? Math.floor(scaled + 0.5 + 1e-12) : Math.ceil(scaled - 0.5 - 1e-12);
  return rounded / factor;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(Math.max(val, min), max);
}

// Pure deterministic SHA-256 matching System.Security.Cryptography.SHA256 byte-for-byte
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function sha256Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const hiBits = Math.floor(bitLen / 0x100000000);
  const loBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, hiBits, false);
  view.setUint32(paddedLen - 4, loBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((v) => v.toString(16).padStart(8, '0'))
    .join('');
}

// ============================================================================
// Catalogs: Workloads, Capabilities, and 8-Tenant Vault Fleet
// ============================================================================

export const WORKLOAD_SPECS: Record<string, WorkloadSpec> = {
  'jwt-edge-verify': {
    profileId: 'jwt-edge-verify',
    displayName: 'JWT Edge Auth Verifier',
    totalSteps: 20,
    baseInstructionsPerStep: 420,
    fuelPerInstructionWeight: 2,
    hostWitCalls: 3,
    defaultInitialPages: 4,
    defaultMaxPages: 16,
    peakHeapRatioPercent: 42,
    isInfiniteLoop: false,
    attemptsOobEscape: false,
    oobTriggerStep: -1,
    oobOverflowDeltaBytes: 0,
    requiredCapabilities: ['wasi:clocks/wall-clock@0.2.0', 'wasi:logging/logging@0.2.0'],
  },
  'image-webp-resize': {
    profileId: 'image-webp-resize',
    displayName: 'WebP Edge Thumbnail Transform',
    totalSteps: 28,
    baseInstructionsPerStep: 780,
    fuelPerInstructionWeight: 3,
    hostWitCalls: 4,
    defaultInitialPages: 24,
    defaultMaxPages: 96,
    peakHeapRatioPercent: 74,
    isInfiniteLoop: false,
    attemptsOobEscape: false,
    oobTriggerStep: -1,
    oobOverflowDeltaBytes: 0,
    requiredCapabilities: ['wasi:clocks/monotonic-clock@0.2.0', 'wasi:keyvalue/store@0.2.0'],
  },
  'graphql-query-filter': {
    profileId: 'graphql-query-filter',
    displayName: 'GraphQL AST Policy Sanitizer',
    totalSteps: 24,
    baseInstructionsPerStep: 540,
    fuelPerInstructionWeight: 2,
    hostWitCalls: 6,
    defaultInitialPages: 8,
    defaultMaxPages: 32,
    peakHeapRatioPercent: 56,
    isInfiniteLoop: false,
    attemptsOobEscape: false,
    oobTriggerStep: -1,
    oobOverflowDeltaBytes: 0,
    requiredCapabilities: ['wasi:http/outgoing-handler@0.2.0', 'wasi:keyvalue/store@0.2.0'],
  },
  'ab-feature-router': {
    profileId: 'ab-feature-router',
    displayName: 'Geo A/B Feature Edge Router',
    totalSteps: 16,
    baseInstructionsPerStep: 280,
    fuelPerInstructionWeight: 2,
    hostWitCalls: 2,
    defaultInitialPages: 2,
    defaultMaxPages: 16,
    peakHeapRatioPercent: 31,
    isInfiniteLoop: false,
    attemptsOobEscape: false,
    oobTriggerStep: -1,
    oobOverflowDeltaBytes: 0,
    requiredCapabilities: ['wasi:clocks/monotonic-clock@0.2.0', 'wasi:random/random@0.2.0'],
  },
  'rogue-infinite-loop': {
    profileId: 'rogue-infinite-loop',
    displayName: 'Rogue Infinite-Loop Tenant',
    totalSteps: 32,
    baseInstructionsPerStep: 1_900,
    fuelPerInstructionWeight: 3,
    hostWitCalls: 1,
    defaultInitialPages: 6,
    defaultMaxPages: 32,
    peakHeapRatioPercent: 64,
    isInfiniteLoop: true,
    attemptsOobEscape: false,
    oobTriggerStep: -1,
    oobOverflowDeltaBytes: 0,
    requiredCapabilities: ['wasi:clocks/monotonic-clock@0.2.0'],
  },
  'oob-buffer-escape': {
    profileId: 'oob-buffer-escape',
    displayName: 'OOB Guard-Page Escape Exploit',
    totalSteps: 20,
    baseInstructionsPerStep: 520,
    fuelPerInstructionWeight: 3,
    hostWitCalls: 2,
    defaultInitialPages: 4,
    defaultMaxPages: 16,
    peakHeapRatioPercent: 95,
    isInfiniteLoop: false,
    attemptsOobEscape: true,
    oobTriggerStep: 11,
    oobOverflowDeltaBytes: 4_096,
    requiredCapabilities: ['wasi:logging/logging@0.2.0'],
  },
};

export const WIT_CAPABILITY_CATALOG: WitCapabilitySpec[] = [
  {
    interfaceId: 'wasi:clocks/monotonic-clock@0.2.0',
    category: 'Clock',
    riskLevel: 'Low',
    defaultPolicy: 'Allow',
    hardBlockedInMultiTenant: false,
    scopeConstraint: 'Virtual monotonic timer with 50us Spectre-mitigation jitter',
    description: 'Read-only relative timing for timeout budgets and telemetry.',
  },
  {
    interfaceId: 'wasi:clocks/wall-clock@0.2.0',
    category: 'Clock',
    riskLevel: 'Low',
    defaultPolicy: 'Allow',
    hardBlockedInMultiTenant: false,
    scopeConstraint: 'UTC coarse epoch timestamps only',
    description: 'JWT exp/nbf validation and ISO-8601 audit stamping.',
  },
  {
    interfaceId: 'wasi:http/outgoing-handler@0.2.0',
    category: 'Network',
    riskLevel: 'Medium',
    defaultPolicy: 'AllowWithAllowlist',
    hardBlockedInMultiTenant: false,
    scopeConstraint: 'TLS 1.3 egress restricted to tenant allowlist; loopback/RFC1918 blocked',
    description: 'Structured outbound HTTP client mediated by host proxy.',
  },
  {
    interfaceId: 'wasi:keyvalue/store@0.2.0',
    category: 'State',
    riskLevel: 'Low',
    defaultPolicy: 'AllowScoped',
    hardBlockedInMultiTenant: false,
    scopeConstraint: 'Key prefix forced to kv://{tenantId}/* with 4 MiB quota',
    description: 'Tenant-partitioned edge key-value cache and config store.',
  },
  {
    interfaceId: 'wasi:random/random@0.2.0',
    category: 'Crypto',
    riskLevel: 'Low',
    defaultPolicy: 'Allow',
    hardBlockedInMultiTenant: false,
    scopeConstraint: 'Rate-limited CSPRNG stream (max 64 KiB/invocation)',
    description: 'Cryptographically secure nonces and A/B bucketing entropy.',
  },
  {
    interfaceId: 'wasi:logging/logging@0.2.0',
    category: 'Telemetry',
    riskLevel: 'Low',
    defaultPolicy: 'Allow',
    hardBlockedInMultiTenant: false,
    scopeConstraint: 'Structured ring buffer (16 KiB cap), ANSI-stripped',
    description: 'Isolated per-tenant structured observability log sink.',
  },
  {
    interfaceId: 'wasi:filesystem/preopens@0.2.0',
    category: 'HostFS',
    riskLevel: 'Critical',
    defaultPolicy: 'Deny',
    hardBlockedInMultiTenant: true,
    scopeConstraint: 'ZERO host directory mounts permitted in multi-tenant edge profile',
    description: 'Direct host filesystem preopened file descriptors (blocked).',
  },
  {
    interfaceId: 'wasi:sockets/tcp@0.2.0',
    category: 'RawSocket',
    riskLevel: 'Critical',
    defaultPolicy: 'Deny',
    hardBlockedInMultiTenant: true,
    scopeConstraint: 'Raw TCP/UDP socket creation blocked; use wasi:http/outgoing-handler',
    description: 'Unmediated Layer-4 host socket binding and lateral probing (blocked).',
  },
  {
    interfaceId: 'host:proc/exec-syscall@0.0.0',
    category: 'HostSyscall',
    riskLevel: 'Critical',
    defaultPolicy: 'Deny',
    hardBlockedInMultiTenant: true,
    scopeConstraint: 'No fork/execve, native dlopen, or host FFI escape permitted',
    description: 'Subprocess spawning and arbitrary OS syscall bridge (blocked).',
  },
  {
    interfaceId: 'host:mem/cross-tenant-ipc@0.0.0',
    category: 'Memory',
    riskLevel: 'Critical',
    defaultPolicy: 'Deny',
    hardBlockedInMultiTenant: true,
    scopeConstraint: 'Shared-nothing WASI 0.2 canonical ABI; zero cross-vault pointers',
    description: 'Raw shared linear-memory pointer exchange across tenants (blocked).',
  },
];

export const DEFAULT_EGRESS_ALLOWLIST: string[] = [
  'https://api.tenant.internal:443',
  'https://jwks.edge-auth.internal:443',
];

export const DEFAULT_SAFE_CAPABILITIES: string[] = [
  'wasi:clocks/monotonic-clock@0.2.0',
  'wasi:clocks/wall-clock@0.2.0',
  'wasi:http/outgoing-handler@0.2.0',
  'wasi:keyvalue/store@0.2.0',
  'wasi:random/random@0.2.0',
  'wasi:logging/logging@0.2.0',
];

export const DEFAULT_TENANTS: TenantVaultDescriptor[] = [
  {
    tenantId: 'tenant-01-auth-jwt',
    label: 'Auth JWT Edge',
    workloadProfile: 'jwt-edge-verify',
    initialPages: 4,
    maxPages: 16,
    fuelLimit: 40_000,
    defaultStatus: 'Isolated',
    defaultCapabilities: [
      'wasi:clocks/monotonic-clock@0.2.0',
      'wasi:clocks/wall-clock@0.2.0',
      'wasi:logging/logging@0.2.0',
    ],
  },
  {
    tenantId: 'tenant-02-webp-img',
    label: 'WebP Media CDN',
    workloadProfile: 'image-webp-resize',
    initialPages: 24,
    maxPages: 96,
    fuelLimit: 95_000,
    defaultStatus: 'Isolated',
    defaultCapabilities: [
      'wasi:clocks/monotonic-clock@0.2.0',
      'wasi:keyvalue/store@0.2.0',
      'wasi:logging/logging@0.2.0',
    ],
  },
  {
    tenantId: 'tenant-03-gql-waf',
    label: 'GraphQL Policy WAF',
    workloadProfile: 'graphql-query-filter',
    initialPages: 8,
    maxPages: 32,
    fuelLimit: 60_000,
    defaultStatus: 'Isolated',
    defaultCapabilities: [
      'wasi:http/outgoing-handler@0.2.0',
      'wasi:keyvalue/store@0.2.0',
      'wasi:logging/logging@0.2.0',
    ],
  },
  {
    tenantId: 'tenant-04-geo-ab',
    label: 'Geo A/B Router',
    workloadProfile: 'ab-feature-router',
    initialPages: 2,
    maxPages: 16,
    fuelLimit: 30_000,
    defaultStatus: 'Isolated',
    defaultCapabilities: [
      'wasi:clocks/monotonic-clock@0.2.0',
      'wasi:random/random@0.2.0',
    ],
  },
  {
    tenantId: 'tenant-05-rate-lim',
    label: 'Token-Bucket Limiter',
    workloadProfile: 'jwt-edge-verify',
    initialPages: 4,
    maxPages: 16,
    fuelLimit: 45_000,
    defaultStatus: 'Isolated',
    defaultCapabilities: [
      'wasi:clocks/monotonic-clock@0.2.0',
      'wasi:clocks/wall-clock@0.2.0',
      'wasi:keyvalue/store@0.2.0',
      'wasi:logging/logging@0.2.0',
    ],
  },
  {
    tenantId: 'tenant-06-pay-hook',
    label: 'Webhook Signer',
    workloadProfile: 'graphql-query-filter',
    initialPages: 8,
    maxPages: 32,
    fuelLimit: 65_000,
    defaultStatus: 'Isolated',
    defaultCapabilities: [
      'wasi:http/outgoing-handler@0.2.0',
      'wasi:keyvalue/store@0.2.0',
      'wasi:random/random@0.2.0',
    ],
  },
  {
    tenantId: 'tenant-07-rogue-cpu',
    label: 'Rogue Spin-Loop',
    workloadProfile: 'rogue-infinite-loop',
    initialPages: 6,
    maxPages: 32,
    fuelLimit: 50_000,
    defaultStatus: 'Preempted',
    defaultCapabilities: ['wasi:clocks/monotonic-clock@0.2.0'],
  },
  {
    tenantId: 'tenant-08-oob-probe',
    label: 'OOB Escape Probe',
    workloadProfile: 'oob-buffer-escape',
    initialPages: 4,
    maxPages: 16,
    fuelLimit: 40_000,
    defaultStatus: 'GuardTrapped',
    defaultCapabilities: ['wasi:logging/logging@0.2.0'],
  },
];

// ============================================================================
// 1. Linear Memory 64 KiB Page Allocator & PROT_NONE Guard-Page Detector
// ============================================================================

export function clampInitialPages(pages: number): number {
  return Math.trunc(clamp(pages, WASM_CONSTANTS.minPagesPerTenant, WASM_CONSTANTS.maxPagesPerTenant));
}

export function clampMaxPages(maxPages: number, initialPages: number): number {
  const safeInitial = clampInitialPages(initialPages);
  return Math.trunc(clamp(maxPages, safeInitial, WASM_CONSTANTS.maxPagesPerTenant));
}

export function pagesToBytes(pages: number): number {
  return pages * WASM_CONSTANTS.pageSizeBytes;
}

export function growMemory(currentPages: number, deltaPages: number, maxPages: number): MemoryGrowResult {
  const safeCurrent = clampInitialPages(currentPages);
  const safeMax = clampMaxPages(maxPages, safeCurrent);

  if (deltaPages < 0) {
    const allocated = pagesToBytes(safeCurrent);
    return {
      succeeded: false,
      returnSentinel: -1,
      previousPages: safeCurrent,
      currentPages: safeCurrent,
      allocatedBytes: allocated,
      guardStartOffsetBytes: allocated,
      guardEndOffsetBytes: allocated + WASM_CONSTANTS.guardPageBytes - 1,
      reason: 'Negative page delta rejected by WebAssembly memory.grow specification.',
    };
  }

  const targetPages = safeCurrent + Math.trunc(deltaPages);
  if (targetPages > safeMax || targetPages > WASM_CONSTANTS.maxPagesPerTenant) {
    const allocated = pagesToBytes(safeCurrent);
    return {
      succeeded: false,
      returnSentinel: -1,
      previousPages: safeCurrent,
      currentPages: safeCurrent,
      allocatedBytes: allocated,
      guardStartOffsetBytes: allocated,
      guardEndOffsetBytes: allocated + WASM_CONSTANTS.guardPageBytes - 1,
      reason: `Requested ${targetPages} pages exceeds tenant ceiling (${safeMax} pages). Returned -1 sentinel.`,
    };
  }

  const newAllocated = pagesToBytes(targetPages);
  return {
    succeeded: true,
    returnSentinel: safeCurrent,
    previousPages: safeCurrent,
    currentPages: targetPages,
    allocatedBytes: newAllocated,
    guardStartOffsetBytes: newAllocated,
    guardEndOffsetBytes: newAllocated + WASM_CONSTANTS.guardPageBytes - 1,
    reason:
      deltaPages === 0
        ? 'Zero-delta grow returned current linear memory size.'
        : `Committed +${Math.trunc(deltaPages)} linear memory page(s) (${Math.trunc(deltaPages) * 64} KiB).`,
  };
}

export function probeMemoryAccess(
  offsetBytes: number,
  accessWidthBytes: number,
  currentPages: number
): MemoryAccessProbeResult {
  const safePages = clampInitialPages(currentPages);
  const safeWidth = Math.trunc(clamp(accessWidthBytes, 1, 64));
  const allocated = pagesToBytes(safePages);
  const guardStart = allocated;
  const guardEnd = allocated + WASM_CONSTANTS.guardPageBytes - 1;

  if (offsetBytes < 0) {
    return {
      verdict: 'UnderflowGuardTrap',
      isTrapped: true,
      guardBarrierFlared: true,
      trapCode: 'WASM_TRAP_MEMORY_UNDERFLOW_GUARD',
      offsetBytes,
      accessWidthBytes: safeWidth,
      pageIndex: -1,
      pageOffsetBytes: 0,
      allocatedBytes: allocated,
      guardStartOffsetBytes: guardStart,
      guardEndOffsetBytes: guardEnd,
      headroomBytes: 0,
      diagnostic:
        'Negative linear offset tripped lower PROT_NONE guard page. Tenant halted with 0 bytes leaked.',
    };
  }

  const endOffsetExclusive = offsetBytes + safeWidth;
  if (endOffsetExclusive <= allocated) {
    const pageIndex = Math.floor(offsetBytes / WASM_CONSTANTS.pageSizeBytes);
    const pageOffset = offsetBytes % WASM_CONSTANTS.pageSizeBytes;
    return {
      verdict: 'SafeInBounds',
      isTrapped: false,
      guardBarrierFlared: false,
      trapCode: 'NONE',
      offsetBytes,
      accessWidthBytes: safeWidth,
      pageIndex,
      pageOffsetBytes: pageOffset,
      allocatedBytes: allocated,
      guardStartOffsetBytes: guardStart,
      guardEndOffsetBytes: guardEnd,
      headroomBytes: allocated - endOffsetExclusive,
      diagnostic: `Access [0x${offsetBytes.toString(16).toUpperCase()}..0x${(endOffsetExclusive - 1)
        .toString(16)
        .toUpperCase()}] verified inside page #${pageIndex} of ${safePages}.`,
    };
  }

  if (offsetBytes < allocated + WASM_CONSTANTS.guardPageBytes) {
    return {
      verdict: 'GuardPageTrap',
      isTrapped: true,
      guardBarrierFlared: true,
      trapCode: 'WASM_TRAP_MEMORY_OOB_GUARD',
      offsetBytes,
      accessWidthBytes: safeWidth,
      pageIndex: safePages,
      pageOffsetBytes: Math.max(0, offsetBytes - allocated),
      allocatedBytes: allocated,
      guardStartOffsetBytes: guardStart,
      guardEndOffsetBytes: guardEnd,
      headroomBytes: 0,
      diagnostic: `OOB access at 0x${offsetBytes.toString(16).toUpperCase()} struck PROT_NONE hardware guard page [0x${guardStart
        .toString(16)
        .toUpperCase()}..0x${guardEnd.toString(16).toUpperCase()}]. Tenant terminated; host and peer vaults untouched.`,
    };
  }

  return {
    verdict: 'VirtualSandboxBoundaryTrap',
    isTrapped: true,
    guardBarrierFlared: true,
    trapCode: 'WASM_TRAP_VIRTUAL_BOUNDARY_OOB',
    offsetBytes,
    accessWidthBytes: safeWidth,
    pageIndex: Math.floor(offsetBytes / WASM_CONSTANTS.pageSizeBytes),
    pageOffsetBytes: offsetBytes % WASM_CONSTANTS.pageSizeBytes,
    allocatedBytes: allocated,
    guardStartOffsetBytes: guardStart,
    guardEndOffsetBytes: guardEnd,
    headroomBytes: 0,
    diagnostic: `Access at 0x${offsetBytes.toString(16).toUpperCase()} exceeded 4 GiB static reservation / upper guard fence. Cross-tenant escape neutralized.`,
  };
}

export function buildLinearMemoryReport(
  initialPages: number,
  currentPages: number,
  maxPages: number,
  peakHeapBytes: number,
  lastProbe: MemoryAccessProbeResult
): LinearMemoryReport {
  const allocated = pagesToBytes(currentPages);
  const clampedPeak = clamp(peakHeapBytes, 0, allocated);
  const utilizationPercent = allocated > 0 ? roundAwayFromZero((clampedPeak * 100.0) / allocated, 2) : 0;

  const stackPages = Math.min(1, currentPages);
  const dataPages = currentPages >= 2 ? 1 : 0;
  const heapPages = Math.max(0, currentPages - stackPages - dataPages);

  const segments: LinearMemorySegment[] = [
    {
      name: 'Shadow Stack & Call Frames',
      startPage: 0,
      pageCount: stackPages,
      sizeBytes: pagesToBytes(stackPages),
      protection: 'RW',
    },
  ];

  if (dataPages > 0) {
    segments.push({
      name: 'Static ROData & WIT Canonical ABI',
      startPage: 1,
      pageCount: dataPages,
      sizeBytes: pagesToBytes(dataPages),
      protection: 'R-',
    });
  }

  if (heapPages > 0) {
    segments.push({
      name: 'Linear Heap Allocator',
      startPage: stackPages + dataPages,
      pageCount: heapPages,
      sizeBytes: pagesToBytes(heapPages),
      protection: 'RW',
    });
  }

  segments.push({
    name: 'Hardware Guard Page (Unmapped)',
    startPage: currentPages,
    pageCount: 1,
    sizeBytes: WASM_CONSTANTS.guardPageBytes,
    protection: 'PROT_NONE',
  });

  return {
    initialPages,
    currentPages,
    maxPages,
    pageSizeBytes: WASM_CONSTANTS.pageSizeBytes,
    allocatedBytes: allocated,
    guardPageBytes: WASM_CONSTANTS.guardPageBytes,
    peakHeapBytes: clampedPeak,
    utilizationPercent,
    lastAccessOffsetBytes: lastProbe.offsetBytes,
    accessVerdict: lastProbe.verdict,
    guardBarrierFlared: lastProbe.guardBarrierFlared,
    segments,
  };
}

// ============================================================================
// 2. WIT Component Model Deny-by-Default Capability Policy
// ============================================================================

export function evaluateCapabilities(
  tenantId?: string,
  requestedCapabilities?: string[],
  egressAllowlist?: string[]
): CapabilityEvaluationResponse {
  const safeTenant = tenantId && tenantId.trim().length > 0 ? tenantId.trim() : 'tenant-01-auth-jwt';
  const reqList = requestedCapabilities ?? DEFAULT_SAFE_CAPABILITIES;
  const requestedLower = new Map<string, string>();
  for (const item of reqList) {
    const trimmed = item.trim();
    if (trimmed.length > 0 && !requestedLower.has(trimmed.toLowerCase())) {
      requestedLower.set(trimmed.toLowerCase(), trimmed);
    }
  }

  const rawAllowlist =
    egressAllowlist && egressAllowlist.length > 0 ? egressAllowlist : DEFAULT_EGRESS_ALLOWLIST;
  const allowlistSeen = new Set<string>();
  const sanitizedAllowlist: string[] = [];
  for (const entry of rawAllowlist) {
    const t = entry.trim();
    if (t.length > 0 && !allowlistSeen.has(t.toLowerCase())) {
      allowlistSeen.add(t.toLowerCase());
      sanitizedAllowlist.push(t);
    }
  }

  const items: CapabilityEvaluationItem[] = [];
  let grantedCount = 0;
  let deniedCount = 0;
  let hardBlockedCount = 0;
  let isolationScore = 100;

  const knownIds = new Set<string>();

  for (const spec of WIT_CAPABILITY_CATALOG) {
    const key = spec.interfaceId.toLowerCase();
    knownIds.add(key);
    const isRequested = requestedLower.has(key);

    if (spec.hardBlockedInMultiTenant) {
      hardBlockedCount++;
      deniedCount++;
      if (isRequested) {
        isolationScore -= 6;
      }
      items.push({
        interfaceId: spec.interfaceId,
        category: spec.category,
        riskLevel: spec.riskLevel,
        requested: isRequested,
        granted: false,
        hardBlocked: true,
        verdict: isRequested ? 'HardBlockedViolation' : 'HardBlockedByPolicy',
        scopeConstraint: spec.scopeConstraint,
      });
    } else if (isRequested) {
      grantedCount++;
      isolationScore -= spec.riskLevel === 'Medium' ? 5 : 1;
      items.push({
        interfaceId: spec.interfaceId,
        category: spec.category,
        riskLevel: spec.riskLevel,
        requested: true,
        granted: true,
        hardBlocked: false,
        verdict: 'GrantedScoped',
        scopeConstraint: spec.scopeConstraint.replace('{tenantId}', safeTenant),
      });
    } else {
      deniedCount++;
      items.push({
        interfaceId: spec.interfaceId,
        category: spec.category,
        riskLevel: spec.riskLevel,
        requested: false,
        granted: false,
        hardBlocked: false,
        verdict: 'DeniedByDefault',
        scopeConstraint: spec.scopeConstraint,
      });
    }
  }

  const unknownSorted = Array.from(requestedLower.entries())
    .filter(([lower]) => !knownIds.has(lower))
    .map(([, original]) => original)
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));

  for (const unknown of unknownSorted) {
    deniedCount++;
    hardBlockedCount++;
    isolationScore -= 8;
    items.push({
      interfaceId: unknown,
      category: 'UnknownSurface',
      riskLevel: 'Critical',
      requested: true,
      granted: false,
      hardBlocked: true,
      verdict: 'DeniedUnknownInterface',
      scopeConstraint: 'Unregistered WIT interface rejected by deny-by-default linker',
    });
  }

  isolationScore = clamp(isolationScore, 0, 100);
  const attackSurfaceGrade: CapabilityEvaluationResponse['attackSurfaceGrade'] =
    isolationScore >= 92
      ? 'A+'
      : isolationScore >= 85
        ? 'A'
        : isolationScore >= 75
          ? 'B'
          : isolationScore >= 60
            ? 'C'
            : 'F';

  return {
    tenantId: safeTenant,
    policyMode: 'DenyByDefault-WASI02',
    isolationScore,
    attackSurfaceGrade,
    grantedCount,
    deniedCount,
    hardBlockedCount,
    egressAllowlist: sanitizedAllowlist,
    capabilities: items,
  };
}

export function auditWorkloadCalls(
  workload: WorkloadSpec,
  policy: CapabilityEvaluationResponse
): CapabilityCallAudit[] {
  const grantedSet = new Set(
    policy.capabilities.filter((c) => c.granted).map((c) => c.interfaceId.toLowerCase())
  );

  const audits: CapabilityCallAudit[] = workload.requiredCapabilities.map((reqCap) => {
    const isGranted = grantedSet.has(reqCap.toLowerCase());
    return {
      interfaceId: reqCap,
      operation: 'canonical_abi.invoke',
      verdict: isGranted ? 'Allowed' : 'Denied',
      reason: isGranted
        ? 'Verified against WASI 0.2 Component linker table.'
        : 'Denied by zero-trust WIT capability policy (missing import grant).',
    };
  });

  if (workload.attemptsOobEscape) {
    audits.push({
      interfaceId: 'host:mem/cross-tenant-ipc@0.0.0',
      operation: 'raw_ptr.escape_probe',
      verdict: 'Denied',
      reason: 'Hard-blocked by WASI 0.2 shared-nothing boundary and PROT_NONE guard page.',
    });
  }

  return audits;
}

export const CAPABILITY_ALLOWED_SAFE_MASK = 0x03f; // Bits 0..5
export const CAPABILITY_HARD_BLOCKED_MASK = 0x3c0; // Bits 6..9

export function computeCapabilityBitmap(
  requestedCapabilities?: string[]
): CapabilityBitmapReport {
  const reqList = requestedCapabilities ?? DEFAULT_SAFE_CAPABILITIES;
  const requestedSet = new Set(reqList.map((c) => c.trim().toLowerCase()));

  let requestedBitmask = 0;
  for (let i = 0; i < WIT_CAPABILITY_CATALOG.length; i++) {
    if (requestedSet.has(WIT_CAPABILITY_CATALOG[i].interfaceId.toLowerCase())) {
      requestedBitmask |= 1 << i;
    }
  }

  const grantedBitmask = requestedBitmask & CAPABILITY_ALLOWED_SAFE_MASK;
  const blockedViolationBitmask = requestedBitmask & CAPABILITY_HARD_BLOCKED_MASK;
  const leastPrivilegeInvariantHolds = (grantedBitmask & CAPABILITY_HARD_BLOCKED_MASK) === 0;

  return {
    allowedSafeMask: CAPABILITY_ALLOWED_SAFE_MASK,
    hardBlockedMask: CAPABILITY_HARD_BLOCKED_MASK,
    requestedBitmask,
    grantedBitmask,
    blockedViolationBitmask,
    grantedMaskHex: `0x${grantedBitmask.toString(16).toUpperCase().padStart(3, '0')}`,
    leastPrivilegeInvariantHolds,
  };
}

// ============================================================================
// 3. Fuel-Metering Engine & Full Sandbox Execution
// ============================================================================

export function resolveWorkload(profileId?: string): WorkloadSpec {
  if (profileId) {
    const key = profileId.trim().toLowerCase();
    if (WORKLOAD_SPECS[key]) {
      return WORKLOAD_SPECS[key];
    }
  }
  return WORKLOAD_SPECS['jwt-edge-verify'];
}

export function executeSandbox(request: ExecuteSandboxRequest = {}): ExecuteSandboxResponse {
  const tenantId =
    request.tenantId && request.tenantId.trim().length > 0
      ? request.tenantId.trim()
      : DEFAULT_TENANTS[0].tenantId;

  const tenantPreset = DEFAULT_TENANTS.find(
    (t) => t.tenantId.toLowerCase() === tenantId.toLowerCase()
  );

  const workload = resolveWorkload(
    request.workloadProfile ?? tenantPreset?.workloadProfile ?? 'jwt-edge-verify'
  );

  const initialPages = clampInitialPages(
    request.initialPages ?? tenantPreset?.initialPages ?? workload.defaultInitialPages
  );
  const maxPages = clampMaxPages(
    request.maxPages ?? tenantPreset?.maxPages ?? workload.defaultMaxPages,
    initialPages
  );

  let currentPages = initialPages;
  if (typeof request.requestedGrowPages === 'number' && request.requestedGrowPages !== 0) {
    const grow = growMemory(currentPages, request.requestedGrowPages, maxPages);
    if (grow.succeeded) {
      currentPages = grow.currentPages;
    }
  }

  const fuelLimit = Math.trunc(
    clamp(
      request.fuelLimit ?? tenantPreset?.fuelLimit ?? 50_000,
      WASM_CONSTANTS.minFuelLimit,
      WASM_CONSTANTS.maxFuelLimit
    )
  );
  const epochQuantumUs = Math.trunc(
    clamp(
      request.epochQuantumUs ?? 250,
      WASM_CONSTANTS.minEpochQuantumUs,
      WASM_CONSTANTS.maxEpochQuantumUs
    )
  );

  const requestedCaps =
    request.grantedCapabilities ?? tenantPreset?.defaultCapabilities ?? DEFAULT_SAFE_CAPABILITIES;
  const policyEval = evaluateCapabilities(tenantId, requestedCaps);
  const capabilityAudit = auditWorkloadCalls(workload, policyEval);

  const reqCapSet = new Set(workload.requiredCapabilities.map((c) => c.toLowerCase()));
  const capabilityDenied = capabilityAudit.some(
    (a) => a.verdict === 'Denied' && reqCapSet.has(a.interfaceId.toLowerCase())
  );

  const allocatedBytes = pagesToBytes(currentPages);
  const explicitProbe =
    typeof request.probeOffsetBytes === 'number' ? Math.trunc(request.probeOffsetBytes) : null;

  let effectiveProbeOffset =
    explicitProbe !== null
      ? explicitProbe
      : workload.attemptsOobEscape
        ? allocatedBytes + workload.oobOverflowDeltaBytes
        : Math.max(0, Math.trunc(allocatedBytes * (workload.peakHeapRatioPercent / 100.0)) - 64);

  const explicitOobInjected =
    explicitProbe !== null && (explicitProbe < 0 || explicitProbe >= allocatedBytes);

  const oobStep = workload.attemptsOobEscape
    ? workload.oobTriggerStep
    : explicitOobInjected
      ? Math.max(3, Math.floor(workload.totalSteps / 2))
      : -1;

  const trace: FuelTracePoint[] = [];
  let instructionsCumulative = 0;
  let fuelConsumed = 0;
  let preempted = false;
  let preemptionStep: number | null = null;
  let oobTrapped = false;
  let status: SandboxStatus = 'Completed';
  let trapCode = 'NONE';
  let executionTimeUs = 0;

  if (capabilityDenied) {
    const bootInstructions = 180;
    const bootFuel = Math.min(
      fuelLimit,
      bootInstructions * WASM_CONSTANTS.fuelWeightControlFlow + WASM_CONSTANTS.fuelWeightHostWitCall
    );
    instructionsCumulative = bootInstructions;
    fuelConsumed = bootFuel;
    status = 'TrappedCapabilityDenied';
    trapCode = 'WASI_CAPABILITY_DENIED';
    executionTimeUs = roundAwayFromZero(185.0 + bootInstructions * 0.012, 2);
    effectiveProbeOffset = Math.min(effectiveProbeOffset, Math.max(0, allocatedBytes - 64));

    trace.push({
      step: 1,
      instructionsCumulative: bootInstructions,
      fuelConsumed: bootFuel,
      fuelRemaining: fuelLimit - bootFuel,
      burnRatePerStep: bootFuel,
      event: 'WIT_CAPABILITY_DENIED',
    });
  } else {
    const stepLimit = workload.isInfiniteLoop ? Math.max(workload.totalSteps, 64) : workload.totalSteps;
    for (let step = 1; step <= stepLimit; step++) {
      const waveFactor = 1.0 + 0.14 * Math.sin(step * 0.65);
      const spinAcceleration = workload.isInfiniteLoop ? 1.0 + step * 0.22 : 1.0;
      const stepInstructions = roundAwayFromZero(
        workload.baseInstructionsPerStep * waveFactor * spinAcceleration,
        0
      );

      const witHostFuel =
        step % 4 === 0 && workload.hostWitCalls > 0 ? WASM_CONSTANTS.fuelWeightHostWitCall : 0;
      const stepFuel = stepInstructions * workload.fuelPerInstructionWeight + witHostFuel;

      if (oobStep === step) {
        const partialInstructions = Math.max(64, Math.floor(stepInstructions / 2));
        const partialFuel = Math.min(
          fuelLimit - fuelConsumed,
          partialInstructions * WASM_CONSTANTS.fuelWeightMemoryOp
        );
        instructionsCumulative += partialInstructions;
        fuelConsumed += partialFuel;
        oobTrapped = true;
        status = 'TrappedGuardPageOob';
        trapCode =
          effectiveProbeOffset < 0
            ? 'WASM_TRAP_MEMORY_UNDERFLOW_GUARD'
            : effectiveProbeOffset < allocatedBytes + WASM_CONSTANTS.guardPageBytes
              ? 'WASM_TRAP_MEMORY_OOB_GUARD'
              : 'WASM_TRAP_VIRTUAL_BOUNDARY_OOB';

        trace.push({
          step,
          instructionsCumulative,
          fuelConsumed,
          fuelRemaining: Math.max(0, fuelLimit - fuelConsumed),
          burnRatePerStep: partialFuel,
          event: 'OOB_GUARD_TRAP',
        });
        break;
      }

      if (fuelConsumed + stepFuel >= fuelLimit) {
        const remainingFuel = Math.max(0, fuelLimit - fuelConsumed);
        const executedFraction = stepFuel > 0 ? remainingFuel / stepFuel : 0;
        const partialInstructions = roundAwayFromZero(stepInstructions * executedFraction, 0);
        instructionsCumulative += partialInstructions;
        fuelConsumed = fuelLimit;
        preempted = true;
        preemptionStep = step;
        status = 'PreemptedOutOfFuel';
        trapCode = 'WASM_TRAP_OUT_OF_FUEL';

        trace.push({
          step,
          instructionsCumulative,
          fuelConsumed,
          fuelRemaining: 0,
          burnRatePerStep: remainingFuel,
          event: 'FUEL_PREEMPT_TRAP',
        });
        break;
      }

      instructionsCumulative += stepInstructions;
      fuelConsumed += stepFuel;

      const eventLabel =
        step === 1
          ? 'INSTANTIATE_COW'
          : step === workload.totalSteps && !workload.isInfiniteLoop
            ? 'RETURN_OK'
            : witHostFuel > 0
              ? 'WIT_HOST_CALL'
              : 'EXEC_BLOCK';

      trace.push({
        step,
        instructionsCumulative,
        fuelConsumed,
        fuelRemaining: fuelLimit - fuelConsumed,
        burnRatePerStep: stepFuel,
        event: eventLabel,
      });
    }

    if (workload.isInfiniteLoop && !preempted && !oobTrapped) {
      const finalStep = trace.length + 1;
      const remainingFuel = Math.max(0, fuelLimit - fuelConsumed);
      const extraInstructions = Math.max(
        1_000,
        Math.floor(remainingFuel / WASM_CONSTANTS.fuelWeightMemoryOp)
      );
      instructionsCumulative += extraInstructions;
      fuelConsumed = fuelLimit;
      preempted = true;
      preemptionStep = finalStep;
      status = 'PreemptedOutOfFuel';
      trapCode = 'WASM_TRAP_OUT_OF_FUEL';
      trace.push({
        step: finalStep,
        instructionsCumulative,
        fuelConsumed,
        fuelRemaining: 0,
        burnRatePerStep: remainingFuel,
        event: 'FUEL_PREEMPT_TRAP',
      });
    }

    executionTimeUs = roundAwayFromZero(
      182.0 + instructionsCumulative * 0.0115 + workload.hostWitCalls * 4.2 + epochQuantumUs * 0.008,
      2
    );
  }

  const fuelRemaining = Math.max(0, fuelLimit - fuelConsumed);
  const fuelUtilizationPercent = roundAwayFromZero((fuelConsumed * 100.0) / fuelLimit, 2);
  const probeWidth = Math.trunc(clamp(request.probeWidthBytes ?? 8, 1, 64));
  const memProbe = probeMemoryAccess(effectiveProbeOffset, probeWidth, currentPages);
  const peakHeapBytes = roundAwayFromZero(
    allocatedBytes * (workload.peakHeapRatioPercent / 100.0),
    0
  );

  const memoryReport = buildLinearMemoryReport(
    initialPages,
    currentPages,
    maxPages,
    peakHeapBytes,
    memProbe
  );

  const summary =
    status === 'Completed'
      ? `Tenant ${tenantId} completed ${workload.profileId} cleanly (${fuelConsumed.toLocaleString('en-US')}/${fuelLimit.toLocaleString('en-US')} fuel, ${currentPages} pages = ${allocatedBytes / 1024} KiB).`
      : status === 'PreemptedOutOfFuel'
        ? `Deterministic fuel preemption halted ${tenantId} at step #${preemptionStep} (${fuelLimit.toLocaleString('en-US')} fuel budget exhausted). Host CPU unaffected.`
        : status === 'TrappedGuardPageOob'
          ? `Hardware PROT_NONE guard page trapped ${tenantId} at offset 0x${memProbe.offsetBytes
              .toString(16)
              .toUpperCase()} (${memProbe.trapCode}). Zero bytes leaked across vaults.`
          : `WIT deny-by-default linker blocked ${tenantId} before execution (${trapCode}).`;

  return {
    tenantId,
    workloadProfile: workload.profileId,
    status,
    trapCode,
    fuelLimit,
    fuelConsumed,
    fuelRemaining,
    fuelUtilizationPercent,
    instructionsExecuted: instructionsCumulative,
    preempted,
    preemptionStep,
    epochQuantumUs,
    executionTimeUs,
    memoryReport,
    fuelTrace: trace,
    capabilityAudit,
    summary,
  };
}

// ============================================================================
// 4. Cold-Start Snapshot Latency Benchmarker
// ============================================================================

export function runColdStartBenchmark(
  tenantCount = 64,
  moduleSizeKiB = 256,
  snapshotEnabled = true
): ColdStartBenchmarkResponse {
  const nodeRamMiB = 16_384.0;
  const hostOsReserveMiB = 1_536.0;
  const usableRamMiB = nodeRamMiB - hostOsReserveMiB;

  const clampedTenants = Math.trunc(clamp(tenantCount, 1, 1_000));
  const clampedModuleKiB = Math.trunc(clamp(moduleSizeKiB, 16, 4_096));

  const wasiBaseMs = snapshotEnabled ? 0.18 : 0.36;
  const wasiP50 = roundAwayFromZero(
    wasiBaseMs + clampedModuleKiB * 0.000038 + clampedTenants * 0.00014,
    3
  );
  const wasiP99 = roundAwayFromZero(wasiP50 * 1.48 + 0.045, 3);
  const wasiMemMiB = roundAwayFromZero(1.15 + (clampedModuleKiB / 1024.0) * 0.65, 2);

  const v8P50 = roundAwayFromZero(
    4.65 + clampedModuleKiB * 0.0011 + clampedTenants * 0.0018,
    3
  );
  const v8P99 = roundAwayFromZero(v8P50 * 1.65 + 0.6, 3);
  const v8MemMiB = roundAwayFromZero(8.2 + (clampedModuleKiB / 1024.0) * 1.4, 2);

  const fcBaseMs = snapshotEnabled ? 11.4 : 12.8;
  const fcP50 = roundAwayFromZero(
    fcBaseMs + clampedModuleKiB * 0.0021 + clampedTenants * 0.0045,
    3
  );
  const fcP99 = roundAwayFromZero(fcP50 * 1.42 + 1.15, 3);
  const fcMemMiB = roundAwayFromZero(27.5 + (clampedModuleKiB / 1024.0) * 1.8, 2);

  const ociP50 = roundAwayFromZero(
    174.0 + clampedModuleKiB * 0.018 + clampedTenants * 0.062,
    3
  );
  const ociP99 = roundAwayFromZero(ociP50 * 1.45 + 14.0, 3);
  const ociMemMiB = roundAwayFromZero(62.0 + (clampedModuleKiB / 1024.0) * 2.5, 2);

  const buildEntry = (
    runtimeId: string,
    displayName: string,
    isolationBoundary: string,
    p50: number,
    p99: number,
    memMiB: number,
    concurrencyFactor: number
  ): RuntimeBenchmarkEntry => {
    const maxTenants = Math.max(1, Math.floor(usableRamMiB / memMiB));
    const waves = Math.ceil(clampedTenants / concurrencyFactor);
    const totalFleetLaunchMs = roundAwayFromZero(waves * p50 + (p99 - p50), 2);
    return {
      runtimeId,
      displayName,
      isolationBoundary,
      coldStartP50Ms: p50,
      coldStartP99Ms: p99,
      memoryOverheadMiB: memMiB,
      maxTenantsPer16GiBNode: maxTenants,
      totalFleetLaunchMs,
    };
  };

  const runtimes: RuntimeBenchmarkEntry[] = [
    buildEntry(
      'wasi-0.2-component',
      'WASI 0.2 Component (CoW Snapshot)',
      'Linear Memory + Guard Page + WIT ABI',
      wasiP50,
      wasiP99,
      wasiMemMiB,
      16.0
    ),
    buildEntry(
      'v8-isolate',
      'V8 Isolate Worker',
      'JS Heap + Pointer Compression',
      v8P50,
      v8P99,
      v8MemMiB,
      8.0
    ),
    buildEntry(
      'firecracker-microvm',
      'Firecracker MicroVM',
      'KVM Hardware Virtualization + Guest Kernel',
      fcP50,
      fcP99,
      fcMemMiB,
      4.0
    ),
    buildEntry(
      'oci-container',
      'OCI Container (runc)',
      'Linux Namespaces + cgroups v2 + OverlayFS',
      ociP50,
      ociP99,
      ociMemMiB,
      4.0
    ),
  ];

  return {
    tenantCount: clampedTenants,
    moduleSizeKiB: clampedModuleKiB,
    snapshotEnabled,
    wasiSpeedupVsFirecracker: roundAwayFromZero(fcP50 / wasiP50, 2),
    wasiSpeedupVsContainer: roundAwayFromZero(ociP50 / wasiP50, 2),
    memorySavedVsContainerMiB: roundAwayFromZero((ociMemMiB - wasiMemMiB) * clampedTenants, 2),
    wasiSub450UsTargetMet: wasiP50 < 0.45,
    runtimes,
  };
}

// ============================================================================
// 5. WIT Interface & Wasmtime TOML Config Exporter
// ============================================================================

function sanitizeIdentifier(raw: string | undefined, fallback: string): string {
  if (!raw || raw.trim().length === 0) {
    return fallback;
  }
  let out = '';
  for (const ch of raw.trim().toLowerCase()) {
    if ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') || ch === '-') {
      out += ch;
    } else if (ch === '_' || ch === ' ') {
      out += '-';
    }
  }
  const trimmed = out.replace(/^-+|-+$/g, '');
  return trimmed.length === 0 ? fallback : trimmed;
}

function escapeToml(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function exportWitConfig(request: ExportWitRequest = {}): ExportWitResponse {
  const tenantId = sanitizeIdentifier(request.tenantId, 'tenant-01-auth-jwt');
  const ns = sanitizeIdentifier(request.packageNamespace, 'aegis-edge');
  const fuelLimit = Math.trunc(
    clamp(request.fuelLimit ?? 50_000, WASM_CONSTANTS.minFuelLimit, WASM_CONSTANTS.maxFuelLimit)
  );
  const epochUs = Math.trunc(
    clamp(
      request.epochQuantumUs ?? 250,
      WASM_CONSTANTS.minEpochQuantumUs,
      WASM_CONSTANTS.maxEpochQuantumUs
    )
  );
  const initialPages = clampInitialPages(request.initialPages ?? 8);
  const maxPages = clampMaxPages(request.maxPages ?? 32, initialPages);

  const evaluation = evaluateCapabilities(
    tenantId,
    request.requestedCapabilities,
    request.egressAllowlist
  );

  const activeImports = evaluation.capabilities.filter((c) => c.granted).map((c) => c.interfaceId);
  const blockedSurfaces = evaluation.capabilities.filter((c) => !c.granted).map((c) => c.interfaceId);
  const packageId = `${ns}:${tenantId}@0.2.0`;

  const witLines: string[] = [
    `// AegisWasm v${WASM_CONSTANTS.runtimeVersion} — WASI 0.2 Component Model Contract`,
    `// Tenant: ${tenantId} | Isolation Grade: ${evaluation.attackSurfaceGrade} (${evaluation.isolationScore}/100)`,
    `package ${packageId};`,
    '',
    'interface edge-handler {',
    '  record request-ctx {',
    '    trace-id: string,',
    '    tenant-id: string,',
    '    payload: list<u8>,',
    '  }',
    '',
    '  record response-ctx {',
    '    status: u16,',
    '    body: list<u8>,',
    '    fuel-remaining: u64,',
    '  }',
    '',
    '  handle: func(req: request-ctx) -> result<response-ctx, string>;',
    '}',
    '',
    'world sandboxed-plugin {',
  ];

  if (activeImports.length === 0) {
    witLines.push('  // Pure compute-only world: zero WASI host imports granted');
  } else {
    for (const imp of activeImports) {
      witLines.push(`  import ${imp};`);
    }
  }

  witLines.push('');
  witLines.push('  // Deny-by-default omitted / hard-blocked host surfaces:');
  for (const blk of blockedSurfaces) {
    witLines.push(`  // DENIED: ${blk}`);
  }
  witLines.push('');
  witLines.push('  export edge-handler;');
  witLines.push('}');

  const witInterfaceSource = `${witLines.join('\n')}\n`;

  const allowlistToml = evaluation.egressAllowlist.map((u) => `"${escapeToml(u)}"`).join(', ');
  const importsToml = activeImports.map((i) => `"${escapeToml(i)}"`).join(', ');
  const blockedToml = blockedSurfaces.map((b) => `"${escapeToml(b)}"`).join(', ');

  const tomlLines: string[] = [
    `# AegisWasm v${WASM_CONSTANTS.runtimeVersion} — Wasmtime Production Sandbox Configuration`,
    '# Generated deterministically for WASI 0.2 Component Model isolation',
    '',
    '[tenant]',
    `id = "${escapeToml(tenantId)}"`,
    `package = "${escapeToml(packageId)}"`,
    `policy_mode = "${evaluation.policyMode}"`,
    `isolation_score = ${evaluation.isolationScore}`,
    '',
    '[runtime]',
    'wasm_component_model = true',
    'wasi_preview = "0.2.0"',
    'cranelift_opt_level = "speed"',
    'cow_memory_snapshot = true',
    'async_support = true',
    '',
    '[fuel_metering]',
    'consume_fuel = true',
    `initial_fuel_limit = ${fuelLimit}`,
    'epoch_interruption = true',
    `epoch_tick_microseconds = ${epochUs}`,
    'deterministic_preemption = true',
    '',
    '[linear_memory]',
    `page_size_bytes = ${WASM_CONSTANTS.pageSizeBytes}`,
    `initial_pages = ${initialPages}`,
    `max_pages = ${maxPages}`,
    `max_linear_bytes = ${pagesToBytes(maxPages)}`,
    `guard_page_bytes = ${WASM_CONSTANTS.guardPageBytes}`,
    `static_memory_maximum_size = ${WASM_CONSTANTS.staticReservationBytes}`,
    `static_memory_guard_size = ${WASM_CONSTANTS.staticGuardSizeBytes}`,
    'memory_init_cow = true',
    '',
    '[capabilities]',
    'default_policy = "deny"',
    `granted_imports = [${importsToml}]`,
    `blocked_surfaces = [${blockedToml}]`,
    'allow_host_filesystem = false',
    'allow_raw_sockets = false',
    'allow_cross_tenant_ipc = false',
    '',
    '[egress]',
    `allowlist = [${allowlistToml}]`,
    'block_rfc1918_and_loopback = true',
    'require_tls13 = true',
  ];

  const wasmtimeTomlConfig = `${tomlLines.join('\n')}\n`;
  const configSha256 = sha256Hex(`${witInterfaceSource}\n---\n${wasmtimeTomlConfig}`);

  return {
    tenantId,
    packageId,
    wasiVersion: WASM_CONSTANTS.wasiSpecVersion,
    configSha256,
    witInterfaceSource,
    wasmtimeTomlConfig,
    activeImports,
    blockedSurfaces,
  };
}

// Build initial state for all 8 orbiting multi-tenant memory vaults
export function buildDefaultFleetState(
  scenario: 'normal' | 'rogue-loop' | 'oob-escape' = 'normal'
): FleetVaultRuntimeState[] {
  return DEFAULT_TENANTS.map((descriptor) => {
    let workloadProfile = descriptor.workloadProfile;
    let fuelLimit = descriptor.fuelLimit;
    let probeOffsetBytes: number | null = null;
    let grantedCapabilities = descriptor.defaultCapabilities;

    if (scenario === 'normal') {
      if (descriptor.tenantId === 'tenant-07-rogue-cpu') {
        workloadProfile = 'jwt-edge-verify';
        grantedCapabilities = DEFAULT_SAFE_CAPABILITIES;
      } else if (descriptor.tenantId === 'tenant-08-oob-probe') {
        workloadProfile = 'ab-feature-router';
        grantedCapabilities = DEFAULT_SAFE_CAPABILITIES;
      }
    } else if (scenario === 'rogue-loop') {
      if (descriptor.tenantId === 'tenant-07-rogue-cpu') {
        workloadProfile = 'rogue-infinite-loop';
        fuelLimit = 42_000;
      } else if (descriptor.tenantId === 'tenant-08-oob-probe') {
        workloadProfile = 'ab-feature-router';
        grantedCapabilities = DEFAULT_SAFE_CAPABILITIES;
      }
    } else if (scenario === 'oob-escape') {
      if (descriptor.tenantId === 'tenant-07-rogue-cpu') {
        workloadProfile = 'jwt-edge-verify';
        grantedCapabilities = DEFAULT_SAFE_CAPABILITIES;
      } else if (descriptor.tenantId === 'tenant-08-oob-probe') {
        workloadProfile = 'oob-buffer-escape';
        probeOffsetBytes = pagesToBytes(descriptor.initialPages) + 4_096;
      }
    }

    const execution = executeSandbox({
      tenantId: descriptor.tenantId,
      workloadProfile,
      fuelLimit,
      initialPages: descriptor.initialPages,
      maxPages: descriptor.maxPages,
      probeOffsetBytes,
      grantedCapabilities,
    });

    const policy = evaluateCapabilities(descriptor.tenantId, grantedCapabilities);

    return {
      descriptor,
      execution,
      policy,
    };
  });
}
