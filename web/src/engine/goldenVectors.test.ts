import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CAPABILITY_ALLOWED_SAFE_MASK,
  CAPABILITY_HARD_BLOCKED_MASK,
  WIT_CAPABILITY_CATALOG,
  computeCapabilityBitmap,
  evaluateCapabilities,
  executeSandbox,
  exportWitConfig,
  growMemory,
  pagesToBytes,
  probeMemoryAccess,
  runColdStartBenchmark,
} from './sandboxEngine';
import { WASM_CONSTANTS } from './types';

interface GoldenVectorsSchema {
  schemaVersion: string;
  project: string;
  wasiSpecVersion: string;
  constants: {
    pageSizeBytes: number;
    guardPageBytes: number;
    minPagesPerTenant: number;
    maxPagesPerTenant: number;
    staticReservationBytes: number;
    staticGuardSizeBytes: number;
    fuelWeightArithmetic: number;
    fuelWeightControlFlow: number;
    fuelWeightMemoryOp: number;
    fuelWeightSimd128: number;
    fuelWeightHostWitCall: number;
    allowedSafeBitmask: number;
    hardBlockedBitmask: number;
  };
  memoryGrowVectors: Array<{
    id: string;
    currentPages: number;
    deltaPages: number;
    maxPages: number;
    expected: {
      succeeded: boolean;
      returnSentinel: number;
      previousPages: number;
      currentPages: number;
      allocatedBytes: number;
      guardStartOffsetBytes: number;
      guardEndOffsetBytes: number;
    };
  }>;
  memoryProbeVectors: Array<{
    id: string;
    offsetBytes: number;
    accessWidthBytes: number;
    currentPages: number;
    expected: {
      verdict: string;
      isTrapped: boolean;
      guardBarrierFlared: boolean;
      trapCode: string;
      pageIndex: number;
      pageOffsetBytes: number;
      allocatedBytes: number;
      headroomBytes: number;
      leakedBytes: number;
    };
  }>;
  fuelExecutionVectors: Array<{
    id: string;
    request: {
      tenantId: string;
      workloadProfile: string;
      fuelLimit: number;
      epochQuantumUs: number;
      initialPages: number;
      maxPages: number;
      grantedCapabilities?: string[];
    };
    expected: {
      status: string;
      trapCode: string;
      fuelConsumed: number;
      fuelRemaining: number;
      fuelUtilizationPercent: number;
      instructionsExecuted: number;
      preempted: boolean;
      preemptionStep: number | null;
      executionTimeUs: number;
      traceCount: number;
      lastEvent: string;
      guardBarrierFlared: boolean;
      accessVerdict: string;
    };
  }>;
  capabilityPolicyVectors: Array<{
    id: string;
    tenantId: string;
    requestedCapabilities: string[] | null;
    expected: {
      isolationScore: number;
      attackSurfaceGrade: string;
      grantedCount: number;
      deniedCount: number;
      hardBlockedCount: number;
      requestedBitmask: number;
      grantedBitmask: number;
      blockedViolationBitmask: number;
      grantedMaskHex: string;
      leastPrivilegeInvariantHolds: boolean;
    };
  }>;
  coldStartVectors: Array<{
    id: string;
    tenantCount: number;
    moduleSizeKiB: number;
    snapshotEnabled: boolean;
    expected: {
      wasiSpeedupVsFirecracker: number;
      wasiSpeedupVsContainer: number;
      memorySavedVsContainerMiB: number;
      wasiSub450UsTargetMet: boolean;
      wasiP50Ms: number;
      wasiP99Ms: number;
      wasiMemMiB: number;
      wasiMaxTenants16GiB: number;
      firecrackerP50Ms: number;
      firecrackerMaxTenants16GiB: number;
      ociP50Ms: number;
      ociMaxTenants16GiB: number;
    };
  }>;
  witExportVectors: Array<{
    id: string;
    request: {
      tenantId: string;
      packageNamespace: string;
      fuelLimit: number;
      epochQuantumUs: number;
      initialPages: number;
      maxPages: number;
      requestedCapabilities: string[];
    };
    expected: {
      packageId: string;
      configSha256: string;
      activeImportCount: number;
      blockedCount: number;
    };
  }>;
}

const GOLDEN_PATH = path.resolve(__dirname, '../../../tests/golden_vectors.json');
const GOLDEN: GoldenVectorsSchema = JSON.parse(fs.readFileSync(GOLDEN_PATH, 'utf-8'));

describe('Shared tests/golden_vectors.json Cross-Language Parity (FE Vitest <-> .NET 10 xUnit)', () => {
  it('matches all WASI 0.2 runtime, page, fuel weight, and capability bitmask constants', () => {
    const c = GOLDEN.constants;
    expect(WASM_CONSTANTS.pageSizeBytes).toBe(c.pageSizeBytes);
    expect(WASM_CONSTANTS.guardPageBytes).toBe(c.guardPageBytes);
    expect(WASM_CONSTANTS.minPagesPerTenant).toBe(c.minPagesPerTenant);
    expect(WASM_CONSTANTS.maxPagesPerTenant).toBe(c.maxPagesPerTenant);
    expect(WASM_CONSTANTS.staticReservationBytes).toBe(c.staticReservationBytes);
    expect(WASM_CONSTANTS.staticGuardSizeBytes).toBe(c.staticGuardSizeBytes);
    expect(WASM_CONSTANTS.fuelWeightArithmetic).toBe(c.fuelWeightArithmetic);
    expect(WASM_CONSTANTS.fuelWeightControlFlow).toBe(c.fuelWeightControlFlow);
    expect(WASM_CONSTANTS.fuelWeightMemoryOp).toBe(c.fuelWeightMemoryOp);
    expect(WASM_CONSTANTS.fuelWeightSimd128).toBe(c.fuelWeightSimd128);
    expect(WASM_CONSTANTS.fuelWeightHostWitCall).toBe(c.fuelWeightHostWitCall);
    expect(CAPABILITY_ALLOWED_SAFE_MASK).toBe(c.allowedSafeBitmask);
    expect(CAPABILITY_HARD_BLOCKED_MASK).toBe(c.hardBlockedBitmask);
    expect(CAPABILITY_ALLOWED_SAFE_MASK & CAPABILITY_HARD_BLOCKED_MASK).toBe(0);
  });

  for (const vec of GOLDEN.memoryGrowVectors) {
    it(`memory.grow golden vector [${vec.id}]`, () => {
      const actual = growMemory(vec.currentPages, vec.deltaPages, vec.maxPages);
      expect(actual.succeeded).toBe(vec.expected.succeeded);
      expect(actual.returnSentinel).toBe(vec.expected.returnSentinel);
      expect(actual.previousPages).toBe(vec.expected.previousPages);
      expect(actual.currentPages).toBe(vec.expected.currentPages);
      expect(actual.allocatedBytes).toBe(vec.expected.allocatedBytes);
      expect(actual.guardStartOffsetBytes).toBe(vec.expected.guardStartOffsetBytes);
      expect(actual.guardEndOffsetBytes).toBe(vec.expected.guardEndOffsetBytes);
    });
  }

  for (const vec of GOLDEN.memoryProbeVectors) {
    it(`guard-page memory probe golden vector [${vec.id}]`, () => {
      const actual = probeMemoryAccess(vec.offsetBytes, vec.accessWidthBytes, vec.currentPages);
      expect(actual.verdict).toBe(vec.expected.verdict);
      expect(actual.isTrapped).toBe(vec.expected.isTrapped);
      expect(actual.guardBarrierFlared).toBe(vec.expected.guardBarrierFlared);
      expect(actual.trapCode).toBe(vec.expected.trapCode);
      expect(actual.pageIndex).toBe(vec.expected.pageIndex);
      expect(actual.pageOffsetBytes).toBe(vec.expected.pageOffsetBytes);
      expect(actual.allocatedBytes).toBe(vec.expected.allocatedBytes);
      expect(actual.headroomBytes).toBe(vec.expected.headroomBytes);
      expect(vec.expected.leakedBytes).toBe(0);
    });
  }

  for (const vec of GOLDEN.fuelExecutionVectors) {
    it(`fuel metering & deterministic trap golden vector [${vec.id}]`, () => {
      const actual = executeSandbox(vec.request);
      expect(actual.status).toBe(vec.expected.status);
      expect(actual.trapCode).toBe(vec.expected.trapCode);
      expect(actual.fuelConsumed).toBe(vec.expected.fuelConsumed);
      expect(actual.fuelRemaining).toBe(vec.expected.fuelRemaining);
      expect(actual.fuelUtilizationPercent).toBeCloseTo(vec.expected.fuelUtilizationPercent, 2);
      expect(actual.instructionsExecuted).toBe(vec.expected.instructionsExecuted);
      expect(actual.preempted).toBe(vec.expected.preempted);
      expect(actual.preemptionStep).toBe(vec.expected.preemptionStep);
      expect(actual.executionTimeUs).toBeCloseTo(vec.expected.executionTimeUs, 2);
      expect(actual.fuelTrace.length).toBe(vec.expected.traceCount);
      expect(actual.fuelTrace[actual.fuelTrace.length - 1].event).toBe(vec.expected.lastEvent);
      expect(actual.memoryReport.guardBarrierFlared).toBe(vec.expected.guardBarrierFlared);
      expect(actual.memoryReport.accessVerdict).toBe(vec.expected.accessVerdict);
    });
  }

  for (const vec of GOLDEN.capabilityPolicyVectors) {
    it(`WASI capability bitmap least-privilege golden vector [${vec.id}]`, () => {
      const capsArg = vec.requestedCapabilities === null ? undefined : vec.requestedCapabilities;
      const evalRes = evaluateCapabilities(vec.tenantId, capsArg);
      const bitmap = computeCapabilityBitmap(capsArg);

      expect(evalRes.isolationScore).toBe(vec.expected.isolationScore);
      expect(evalRes.attackSurfaceGrade).toBe(vec.expected.attackSurfaceGrade);
      expect(evalRes.grantedCount).toBe(vec.expected.grantedCount);
      expect(evalRes.deniedCount).toBe(vec.expected.deniedCount);
      expect(evalRes.hardBlockedCount).toBe(vec.expected.hardBlockedCount);

      expect(bitmap.requestedBitmask).toBe(vec.expected.requestedBitmask);
      expect(bitmap.grantedBitmask).toBe(vec.expected.grantedBitmask);
      expect(bitmap.blockedViolationBitmask).toBe(vec.expected.blockedViolationBitmask);
      expect(bitmap.grantedMaskHex).toBe(vec.expected.grantedMaskHex);
      expect(bitmap.leastPrivilegeInvariantHolds).toBe(vec.expected.leastPrivilegeInvariantHolds);
    });
  }

  for (const vec of GOLDEN.coldStartVectors) {
    it(`cold-start latency & multi-tenant packing golden vector [${vec.id}]`, () => {
      const actual = runColdStartBenchmark(vec.tenantCount, vec.moduleSizeKiB, vec.snapshotEnabled);
      const wasi = actual.runtimes.find((r) => r.runtimeId === 'wasi-0.2-component')!;
      const fc = actual.runtimes.find((r) => r.runtimeId === 'firecracker-microvm')!;
      const oci = actual.runtimes.find((r) => r.runtimeId === 'oci-container')!;

      expect(actual.wasiSpeedupVsFirecracker).toBeCloseTo(vec.expected.wasiSpeedupVsFirecracker, 2);
      expect(actual.wasiSpeedupVsContainer).toBeCloseTo(vec.expected.wasiSpeedupVsContainer, 2);
      expect(actual.memorySavedVsContainerMiB).toBeCloseTo(vec.expected.memorySavedVsContainerMiB, 2);
      expect(actual.wasiSub450UsTargetMet).toBe(vec.expected.wasiSub450UsTargetMet);
      expect(wasi.coldStartP50Ms).toBeCloseTo(vec.expected.wasiP50Ms, 3);
      expect(wasi.coldStartP99Ms).toBeCloseTo(vec.expected.wasiP99Ms, 3);
      expect(wasi.memoryOverheadMiB).toBeCloseTo(vec.expected.wasiMemMiB, 2);
      expect(wasi.maxTenantsPer16GiBNode).toBe(vec.expected.wasiMaxTenants16GiB);
      expect(fc.coldStartP50Ms).toBeCloseTo(vec.expected.firecrackerP50Ms, 3);
      expect(fc.maxTenantsPer16GiBNode).toBe(vec.expected.firecrackerMaxTenants16GiB);
      expect(oci.coldStartP50Ms).toBeCloseTo(vec.expected.ociP50Ms, 3);
      expect(oci.maxTenantsPer16GiBNode).toBe(vec.expected.ociMaxTenants16GiB);
    });
  }

  for (const vec of GOLDEN.witExportVectors) {
    it(`WIT & Wasmtime TOML SHA-256 export golden vector [${vec.id}]`, () => {
      const actual = exportWitConfig(vec.request);
      expect(actual.packageId).toBe(vec.expected.packageId);
      expect(actual.configSha256).toBe(vec.expected.configSha256);
      expect(actual.activeImports.length).toBe(vec.expected.activeImportCount);
      expect(actual.blockedSurfaces.length).toBe(vec.expected.blockedCount);
    });
  }
});

describe('WASI Capability Bitmap Exhaustive & Boundary Invariants', () => {
  for (let i = 0; i < WIT_CAPABILITY_CATALOG.length; i++) {
    const spec = WIT_CAPABILITY_CATALOG[i];
    it(`enforces bit ${i} (${spec.interfaceId}) least-privilege mask policy`, () => {
      const bitmap = computeCapabilityBitmap([spec.interfaceId]);
      expect(bitmap.requestedBitmask).toBe(1 << i);
      if (spec.hardBlockedInMultiTenant) {
        expect(bitmap.grantedBitmask).toBe(0);
        expect(bitmap.blockedViolationBitmask).toBe(1 << i);
      } else {
        expect(bitmap.grantedBitmask).toBe(1 << i);
        expect(bitmap.blockedViolationBitmask).toBe(0);
      }
      expect(bitmap.leastPrivilegeInvariantHolds).toBe(true);
    });
  }

  it('never leaks any hard-blocked bit even when every catalog interface is requested simultaneously', () => {
    const allIds = WIT_CAPABILITY_CATALOG.map((c) => c.interfaceId);
    const bitmap = computeCapabilityBitmap(allIds);
    expect(bitmap.requestedBitmask).toBe(0x3ff);
    expect(bitmap.grantedBitmask).toBe(0x03f);
    expect(bitmap.blockedViolationBitmask).toBe(0x3c0);
    expect(bitmap.grantedMaskHex).toBe('0x03F');
    expect(bitmap.leastPrivilegeInvariantHolds).toBe(true);
  });

  it('validates 64 KiB page boundary math across powers of 2 from 1 to 256 pages', () => {
    for (const pages of [1, 2, 4, 8, 16, 32, 64, 128, 256]) {
      const alloc = pagesToBytes(pages);
      const lastSafe = probeMemoryAccess(alloc - 1, 1, pages);
      const firstGuard = probeMemoryAccess(alloc, 1, pages);
      expect(lastSafe.verdict).toBe('SafeInBounds');
      expect(lastSafe.headroomBytes).toBe(0);
      expect(firstGuard.verdict).toBe('GuardPageTrap');
      expect(firstGuard.trapCode).toBe('WASM_TRAP_MEMORY_OOB_GUARD');
      expect(firstGuard.guardBarrierFlared).toBe(true);
    }
  });

  it('verifies monotonic page packing density drops smoothly as module size grows', () => {
    const small = runColdStartBenchmark(64, 64, true);
    const med = runColdStartBenchmark(64, 512, true);
    const large = runColdStartBenchmark(64, 2048, true);
    expect(small.runtimes[0].maxTenantsPer16GiBNode).toBeGreaterThan(
      med.runtimes[0].maxTenantsPer16GiBNode
    );
    expect(med.runtimes[0].maxTenantsPer16GiBNode).toBeGreaterThan(
      large.runtimes[0].maxTenantsPer16GiBNode
    );
  });

  it('verifies Spectre/OOB timing mitigation jitter constraint in monotonic clock policy', () => {
    const evalRes = evaluateCapabilities('tenant-spectre', [
      'wasi:clocks/monotonic-clock@0.2.0',
    ]);
    const clk = evalRes.capabilities.find(
      (c) => c.interfaceId === 'wasi:clocks/monotonic-clock@0.2.0'
    );
    expect(clk?.granted).toBe(true);
    expect(clk?.scopeConstraint).toContain('Spectre-mitigation');
  });
});
