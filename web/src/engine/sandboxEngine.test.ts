import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SAFE_CAPABILITIES,
  DEFAULT_TENANTS,
  WIT_CAPABILITY_CATALOG,
  WORKLOAD_SPECS,
  auditWorkloadCalls,
  buildDefaultFleetState,
  buildLinearMemoryReport,
  clampInitialPages,
  clampMaxPages,
  evaluateCapabilities,
  executeSandbox,
  exportWitConfig,
  growMemory,
  pagesToBytes,
  probeMemoryAccess,
  resolveWorkload,
  roundAwayFromZero,
  runColdStartBenchmark,
  sha256Hex,
} from './sandboxEngine';
import { WASM_CONSTANTS } from './types';
import { TRANSLATIONS } from '../i18n/translations';

describe('WASM Linear Memory 64 KiB Allocator & Guard-Page Detector', () => {
  it('1. converts WebAssembly pages using exact 65536 byte page size', () => {
    expect(pagesToBytes(1)).toBe(65_536);
    expect(pagesToBytes(4)).toBe(262_144);
    expect(pagesToBytes(256)).toBe(16_777_216);
  });

  it('2. clamps initial pages between 1 and 256', () => {
    expect(clampInitialPages(-4)).toBe(1);
    expect(clampInitialPages(0)).toBe(1);
    expect(clampInitialPages(16)).toBe(16);
    expect(clampInitialPages(1000)).toBe(256);
  });

  it('3. prevents maxPages from dropping below initialPages', () => {
    expect(clampMaxPages(4, 16)).toBe(16);
    expect(clampMaxPages(512, 8)).toBe(256);
  });

  it('4. grows memory cleanly and returns previous page count sentinel', () => {
    const res = growMemory(4, 4, 16);
    expect(res.succeeded).toBe(true);
    expect(res.returnSentinel).toBe(4);
    expect(res.currentPages).toBe(8);
    expect(res.allocatedBytes).toBe(8 * 65_536);
    expect(res.guardStartOffsetBytes).toBe(8 * 65_536);
    expect(res.guardEndOffsetBytes).toBe(9 * 65_536 - 1);
  });

  it('5. handles zero-delta memory.grow cleanly without mutating page count', () => {
    const res = growMemory(6, 0, 32);
    expect(res.succeeded).toBe(true);
    expect(res.returnSentinel).toBe(6);
    expect(res.currentPages).toBe(6);
  });

  it('6. rejects negative memory.grow delta with -1 sentinel', () => {
    const res = growMemory(8, -2, 32);
    expect(res.succeeded).toBe(false);
    expect(res.returnSentinel).toBe(-1);
    expect(res.currentPages).toBe(8);
  });

  it('7. rejects memory.grow exceeding maxPages with -1 sentinel', () => {
    const res = growMemory(12, 8, 16);
    expect(res.succeeded).toBe(false);
    expect(res.returnSentinel).toBe(-1);
    expect(res.currentPages).toBe(12);
  });

  it('8. verifies safe in-bounds memory access with accurate page index and headroom', () => {
    const probe = probeMemoryAccess(70_000, 8, 4);
    expect(probe.verdict).toBe('SafeInBounds');
    expect(probe.isTrapped).toBe(false);
    expect(probe.guardBarrierFlared).toBe(false);
    expect(probe.trapCode).toBe('NONE');
    expect(probe.pageIndex).toBe(1);
    expect(probe.pageOffsetBytes).toBe(70_000 - 65_536);
    expect(probe.headroomBytes).toBe(4 * 65_536 - 70_008);
  });

  it('9. allows exact last valid 8-byte read with zero headroom', () => {
    const alloc = 4 * 65_536;
    const probe = probeMemoryAccess(alloc - 8, 8, 4);
    expect(probe.verdict).toBe('SafeInBounds');
    expect(probe.headroomBytes).toBe(0);
  });

  it('10. traps access straddling upper linear memory into PROT_NONE guard page', () => {
    const alloc = 4 * 65_536;
    const probe = probeMemoryAccess(alloc - 4, 8, 4);
    expect(probe.verdict).toBe('GuardPageTrap');
    expect(probe.isTrapped).toBe(true);
    expect(probe.guardBarrierFlared).toBe(true);
    expect(probe.trapCode).toBe('WASM_TRAP_MEMORY_OOB_GUARD');
  });

  it('11. traps explicit offset inside PROT_NONE guard page', () => {
    const alloc = 4 * 65_536;
    const probe = probeMemoryAccess(alloc + 4_096, 8, 4);
    expect(probe.verdict).toBe('GuardPageTrap');
    expect(probe.guardBarrierFlared).toBe(true);
  });

  it('12. traps negative offset against lower underflow guard page', () => {
    const probe = probeMemoryAccess(-16, 8, 4);
    expect(probe.verdict).toBe('UnderflowGuardTrap');
    expect(probe.trapCode).toBe('WASM_TRAP_MEMORY_UNDERFLOW_GUARD');
    expect(probe.pageIndex).toBe(-1);
  });

  it('13. traps offset beyond upper guard fence against 4 GiB static reservation', () => {
    const alloc = 4 * 65_536;
    const probe = probeMemoryAccess(alloc + WASM_CONSTANTS.guardPageBytes + 128, 8, 4);
    expect(probe.verdict).toBe('VirtualSandboxBoundaryTrap');
    expect(probe.trapCode).toBe('WASM_TRAP_VIRTUAL_BOUNDARY_OOB');
  });

  it('14. constructs linear memory report with PROT_NONE segment and utilization', () => {
    const probe = probeMemoryAccess(12_000, 8, 4);
    const report = buildLinearMemoryReport(4, 4, 16, 131_072, probe);
    expect(report.utilizationPercent).toBe(50);
    expect(report.segments.some((s) => s.protection === 'PROT_NONE' && s.sizeBytes === 65_536)).toBe(true);
    expect(report.segments.length).toBe(4);
  });
});

describe('Deterministic Fuel-Metering Engine & Preemption', () => {
  it('15. exposes all 6 deterministic workload profiles', () => {
    expect(Object.keys(WORKLOAD_SPECS).length).toBe(6);
    expect(resolveWorkload('unknown-id').profileId).toBe('jwt-edge-verify');
  });

  it('16. completes jwt-edge-verify cleanly with remaining fuel and RETURN_OK event', () => {
    const res = executeSandbox({
      tenantId: 'tenant-01-auth-jwt',
      workloadProfile: 'jwt-edge-verify',
      fuelLimit: 40_000,
    });
    expect(res.status).toBe('Completed');
    expect(res.trapCode).toBe('NONE');
    expect(res.preempted).toBe(false);
    expect(res.fuelConsumed).toBeGreaterThan(0);
    expect(res.fuelConsumed).toBeLessThan(40_000);
    expect(res.fuelTrace[res.fuelTrace.length - 1].event).toBe('RETURN_OK');
  });

  it('17. reproduces exact fuel and instruction telemetry across runs', () => {
    const a = executeSandbox({ tenantId: 'tenant-03-gql-waf', fuelLimit: 60_000 });
    const b = executeSandbox({ tenantId: 'tenant-03-gql-waf', fuelLimit: 60_000 });
    expect(a.fuelConsumed).toBe(b.fuelConsumed);
    expect(a.instructionsExecuted).toBe(b.instructionsExecuted);
    expect(a.executionTimeUs).toBe(b.executionTimeUs);
  });

  it('18. preempts rogue-infinite-loop deterministically when fuel exhausts', () => {
    const res = executeSandbox({
      tenantId: 'tenant-07-rogue-cpu',
      workloadProfile: 'rogue-infinite-loop',
      fuelLimit: 50_000,
    });
    expect(res.status).toBe('PreemptedOutOfFuel');
    expect(res.trapCode).toBe('WASM_TRAP_OUT_OF_FUEL');
    expect(res.preempted).toBe(true);
    expect(res.preemptionStep).not.toBeNull();
    expect(res.fuelConsumed).toBe(50_000);
    expect(res.fuelRemaining).toBe(0);
    expect(res.fuelUtilizationPercent).toBe(100);
    expect(res.fuelTrace[res.fuelTrace.length - 1].event).toBe('FUEL_PREEMPT_TRAP');
  });

  it('19. still forces preemption on rogue-infinite-loop even at maximum fuel ceiling', () => {
    const res = executeSandbox({
      tenantId: 'tenant-07-rogue-cpu',
      workloadProfile: 'rogue-infinite-loop',
      fuelLimit: 500_000,
    });
    expect(res.status).toBe('PreemptedOutOfFuel');
    expect(res.preempted).toBe(true);
    expect(res.fuelRemaining).toBe(0);
  });

  it('20. preempts normal webp workload when fuel budget is tightened', () => {
    const res = executeSandbox({
      tenantId: 'tenant-02-webp-img',
      workloadProfile: 'image-webp-resize',
      fuelLimit: 8_000,
    });
    expect(res.status).toBe('PreemptedOutOfFuel');
    expect(res.preempted).toBe(true);
    expect(res.fuelConsumed).toBe(8_000);
  });

  it('21. traps oob-buffer-escape at exact step 11 and flares crimson guard barrier', () => {
    const res = executeSandbox({
      tenantId: 'tenant-08-oob-probe',
      workloadProfile: 'oob-buffer-escape',
      initialPages: 4,
    });
    expect(res.status).toBe('TrappedGuardPageOob');
    expect(res.trapCode).toBe('WASM_TRAP_MEMORY_OOB_GUARD');
    expect(res.memoryReport.guardBarrierFlared).toBe(true);
    expect(res.fuelTrace.length).toBe(11);
    expect(res.fuelTrace[10].event).toBe('OOB_GUARD_TRAP');
  });

  it('22. triggers guard-page trap when explicit OOB probe offset is injected on safe workload', () => {
    const oobOffset = 2 * 65_536 + 256;
    const res = executeSandbox({
      tenantId: 'tenant-04-geo-ab',
      workloadProfile: 'ab-feature-router',
      initialPages: 2,
      probeOffsetBytes: oobOffset,
    });
    expect(res.status).toBe('TrappedGuardPageOob');
    expect(res.memoryReport.guardBarrierFlared).toBe(true);
    expect(res.memoryReport.lastAccessOffsetBytes).toBe(oobOffset);
  });

  it('23. traps immediately when required WIT capability is revoked', () => {
    const res = executeSandbox({
      tenantId: 'tenant-03-gql-waf',
      workloadProfile: 'graphql-query-filter',
      grantedCapabilities: ['wasi:logging/logging@0.2.0'],
    });
    expect(res.status).toBe('TrappedCapabilityDenied');
    expect(res.trapCode).toBe('WASI_CAPABILITY_DENIED');
    expect(res.fuelTrace.length).toBe(1);
    expect(res.fuelTrace[0].event).toBe('WIT_CAPABILITY_DENIED');
  });

  it('24. preserves monotonic fuel consumption across every step in fuelTrace', () => {
    const res = executeSandbox({
      tenantId: 'tenant-02-webp-img',
      workloadProfile: 'image-webp-resize',
      fuelLimit: 120_000,
    });
    let prevFuel = 0;
    let prevInst = 0;
    for (const pt of res.fuelTrace) {
      expect(pt.fuelConsumed).toBeGreaterThanOrEqual(prevFuel);
      expect(pt.instructionsCumulative).toBeGreaterThanOrEqual(prevInst);
      expect(pt.fuelRemaining).toBe(res.fuelLimit - pt.fuelConsumed);
      prevFuel = pt.fuelConsumed;
      prevInst = pt.instructionsCumulative;
    }
  });

  it('25. applies valid requestedGrowPages during execution', () => {
    const res = executeSandbox({
      tenantId: 'tenant-01-auth-jwt',
      initialPages: 4,
      maxPages: 16,
      requestedGrowPages: 6,
    });
    expect(res.memoryReport.initialPages).toBe(4);
    expect(res.memoryReport.currentPages).toBe(10);
    expect(res.memoryReport.allocatedBytes).toBe(10 * 65_536);
  });

  it('26. keeps initialPages unchanged if requestedGrowPages exceeds maxPages', () => {
    const res = executeSandbox({
      tenantId: 'tenant-01-auth-jwt',
      initialPages: 4,
      maxPages: 8,
      requestedGrowPages: 32,
    });
    expect(res.memoryReport.currentPages).toBe(4);
  });

  it('27. clamps extreme fuel limits and epoch quanta safely', () => {
    const low = executeSandbox({ fuelLimit: 10, epochQuantumUs: 1 });
    const high = executeSandbox({ fuelLimit: 9_999_999, epochQuantumUs: 99_999 });
    expect(low.fuelLimit).toBe(1_000);
    expect(low.epochQuantumUs).toBe(50);
    expect(high.fuelLimit).toBe(500_000);
    expect(high.epochQuantumUs).toBe(5_000);
  });
});

describe('WIT Component Model Deny-by-Default Capability Policy', () => {
  it('28. scores 100 A+ when tenant requests zero capabilities', () => {
    const evalRes = evaluateCapabilities('tenant-zero', []);
    expect(evalRes.policyMode).toBe('DenyByDefault-WASI02');
    expect(evalRes.isolationScore).toBe(100);
    expect(evalRes.attackSurfaceGrade).toBe('A+');
    expect(evalRes.grantedCount).toBe(0);
    expect(evalRes.deniedCount).toBe(WIT_CAPABILITY_CATALOG.length);
    expect(evalRes.hardBlockedCount).toBe(4);
  });

  it('29. grants 6 safe interfaces and blocks 4 critical host surfaces by default', () => {
    const evalRes = evaluateCapabilities('tenant-01-auth-jwt');
    expect(evalRes.grantedCount).toBe(6);
    expect(evalRes.deniedCount).toBe(4);
    expect(evalRes.hardBlockedCount).toBe(4);
    expect(evalRes.isolationScore).toBe(90);
    expect(evalRes.attackSurfaceGrade).toBe('A');
  });

  it('30. interpolates tenantId into scoped KV namespace constraint', () => {
    const evalRes = evaluateCapabilities('tenant-kv-edge', ['wasi:keyvalue/store@0.2.0']);
    const kv = evalRes.capabilities.find((c) => c.interfaceId === 'wasi:keyvalue/store@0.2.0');
    expect(kv?.granted).toBe(true);
    expect(kv?.scopeConstraint).toContain('kv://tenant-kv-edge/*');
  });

  it('31. hard-blocks host filesystem preopens even when explicitly requested', () => {
    const evalRes = evaluateCapabilities('tenant-probe', ['wasi:filesystem/preopens@0.2.0']);
    const fs = evalRes.capabilities.find((c) => c.interfaceId === 'wasi:filesystem/preopens@0.2.0');
    expect(fs?.granted).toBe(false);
    expect(fs?.hardBlocked).toBe(true);
    expect(fs?.verdict).toBe('HardBlockedViolation');
  });

  it('32. hard-blocks raw TCP sockets even when explicitly requested', () => {
    const evalRes = evaluateCapabilities('tenant-probe', ['wasi:sockets/tcp@0.2.0']);
    const tcp = evalRes.capabilities.find((c) => c.interfaceId === 'wasi:sockets/tcp@0.2.0');
    expect(tcp?.granted).toBe(false);
    expect(tcp?.verdict).toBe('HardBlockedViolation');
  });

  it('33. hard-blocks host exec-syscall and cross-tenant-ipc probes', () => {
    const evalRes = evaluateCapabilities('tenant-probe', [
      'host:proc/exec-syscall@0.0.0',
      'host:mem/cross-tenant-ipc@0.0.0',
    ]);
    const exec = evalRes.capabilities.find((c) => c.interfaceId === 'host:proc/exec-syscall@0.0.0');
    const ipc = evalRes.capabilities.find((c) => c.interfaceId === 'host:mem/cross-tenant-ipc@0.0.0');
    expect(exec?.granted).toBe(false);
    expect(ipc?.granted).toBe(false);
    expect(evalRes.isolationScore).toBe(88);
  });

  it('34. rejects unknown WIT interfaces under deny-by-default policy', () => {
    const evalRes = evaluateCapabilities('tenant-x', ['evil:kernel/raw-dma@9.9.9']);
    const unk = evalRes.capabilities.find((c) => c.interfaceId === 'evil:kernel/raw-dma@9.9.9');
    expect(unk?.granted).toBe(false);
    expect(unk?.verdict).toBe('DeniedUnknownInterface');
    expect(evalRes.isolationScore).toBe(92);
  });

  it('35. penalizes hostile multi-surface escape manifests into lower surface grade', () => {
    const evalRes = evaluateCapabilities('tenant-hostile', [
      'wasi:http/outgoing-handler@0.2.0',
      'wasi:filesystem/preopens@0.2.0',
      'wasi:sockets/tcp@0.2.0',
      'host:proc/exec-syscall@0.0.0',
      'host:mem/cross-tenant-ipc@0.0.0',
      'unknown:backdoor/pwn@0.1.0',
    ]);
    expect(evalRes.grantedCount).toBe(1);
    expect(evalRes.isolationScore).toBeLessThan(70);
    expect(evalRes.attackSurfaceGrade).toBe('C');
  });

  it('36. deduplicates and sanitizes egress allowlist origins', () => {
    const evalRes = evaluateCapabilities(
      'tenant-egress',
      ['wasi:http/outgoing-handler@0.2.0'],
      [' https://a.example:443 ', '', 'https://a.example:443', 'https://b.example:443']
    );
    expect(evalRes.egressAllowlist).toEqual(['https://a.example:443', 'https://b.example:443']);
  });

  it('37. audits workload capability calls and flags OOB cross-tenant IPC attempts', () => {
    const policy = evaluateCapabilities('tenant-oob', ['wasi:logging/logging@0.2.0']);
    const audits = auditWorkloadCalls(WORKLOAD_SPECS['oob-buffer-escape'], policy);
    expect(audits.some((a) => a.interfaceId === 'wasi:logging/logging@0.2.0' && a.verdict === 'Allowed')).toBe(true);
    expect(audits.some((a) => a.interfaceId === 'host:mem/cross-tenant-ipc@0.0.0' && a.verdict === 'Denied')).toBe(true);
  });
});

describe('Cold-Start Snapshot Latency Benchmark', () => {
  it('38. meets WASI 0.2 sub-0.45ms cold-start SLA with CoW snapshot enabled', () => {
    const bench = runColdStartBenchmark(64, 256, true);
    const wasi = bench.runtimes.find((r) => r.runtimeId === 'wasi-0.2-component');
    expect(bench.wasiSub450UsTargetMet).toBe(true);
    expect(wasi?.coldStartP50Ms).toBeLessThan(0.45);
    expect(bench.runtimes.length).toBe(4);
  });

  it('39. orders latencies monotonically: WASI 0.2 < V8 < Firecracker (~12ms) < Container (~180ms)', () => {
    const bench = runColdStartBenchmark(64, 256, true);
    const [wasi, v8, fc, oci] = bench.runtimes;
    expect(wasi.coldStartP50Ms).toBeLessThan(v8.coldStartP50Ms);
    expect(v8.coldStartP50Ms).toBeLessThan(fc.coldStartP50Ms);
    expect(fc.coldStartP50Ms).toBeLessThan(oci.coldStartP50Ms);
    expect(fc.coldStartP50Ms).toBeGreaterThan(11);
    expect(fc.coldStartP50Ms).toBeLessThan(15);
    expect(oci.coldStartP50Ms).toBeGreaterThan(175);
    expect(oci.coldStartP50Ms).toBeLessThan(210);
  });

  it('40. achieves >40x speedup over Firecracker and >600x over Container', () => {
    const bench = runColdStartBenchmark(128, 512, true);
    expect(bench.wasiSpeedupVsFirecracker).toBeGreaterThan(40);
    expect(bench.wasiSpeedupVsContainer).toBeGreaterThan(600);
    expect(bench.memorySavedVsContainerMiB).toBeGreaterThan(7_000);
  });

  it('41. increases cold-start latency when CoW snapshot is disabled', () => {
    const withSnap = runColdStartBenchmark(64, 256, true);
    const noSnap = runColdStartBenchmark(64, 256, false);
    expect(noSnap.runtimes[0].coldStartP50Ms).toBeGreaterThan(withSnap.runtimes[0].coldStartP50Ms);
    expect(noSnap.runtimes[2].coldStartP50Ms).toBeGreaterThan(withSnap.runtimes[2].coldStartP50Ms);
  });

  it('42. achieves highest isolate density per 16 GiB edge POP node for WASI 0.2', () => {
    const bench = runColdStartBenchmark(64, 256, true);
    const [wasi, , fc, oci] = bench.runtimes;
    expect(wasi.maxTenantsPer16GiBNode).toBeGreaterThan(10_000);
    expect(wasi.maxTenantsPer16GiBNode).toBeGreaterThan(fc.maxTenantsPer16GiBNode * 15);
    expect(fc.maxTenantsPer16GiBNode).toBeGreaterThan(oci.maxTenantsPer16GiBNode * 2);
  });

  it('43. clamps extreme benchmark tenant counts and module sizes', () => {
    const low = runColdStartBenchmark(-5, 1, true);
    const high = runColdStartBenchmark(99_999, 99_999, true);
    expect(low.tenantCount).toBe(1);
    expect(low.moduleSizeKiB).toBe(16);
    expect(high.tenantCount).toBe(1_000);
    expect(high.moduleSizeKiB).toBe(4_096);
  });
});

describe('WIT Interface & Wasmtime TOML Exporter + Fleet + Bilingual Parity', () => {
  it('44. generates valid WIT 0.2.0 contract and Wasmtime TOML with 64-hex SHA-256', () => {
    const out = exportWitConfig();
    expect(out.wasiVersion).toBe('0.2.0');
    expect(out.packageId).toBe('aegis-edge:tenant-01-auth-jwt@0.2.0');
    expect(out.witInterfaceSource).toContain('world sandboxed-plugin {');
    expect(out.witInterfaceSource).toContain('export edge-handler;');
    expect(out.wasmtimeTomlConfig).toContain('wasm_component_model = true');
    expect(out.wasmtimeTomlConfig).toContain('default_policy = "deny"');
    expect(out.configSha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('45. generates pure compute-only world when zero capabilities are granted', () => {
    const out = exportWitConfig({ tenantId: 'tenant-pure', requestedCapabilities: [] });
    expect(out.activeImports.length).toBe(0);
    expect(out.witInterfaceSource).toContain('Pure compute-only world');
  });

  it('46. never emits hard-blocked host surfaces as active WIT imports', () => {
    const out = exportWitConfig({
      tenantId: 'tenant-untrusted',
      requestedCapabilities: [
        'wasi:clocks/monotonic-clock@0.2.0',
        'wasi:filesystem/preopens@0.2.0',
        'wasi:sockets/tcp@0.2.0',
      ],
    });
    expect(out.activeImports).toEqual(['wasi:clocks/monotonic-clock@0.2.0']);
    expect(out.witInterfaceSource).not.toContain('import wasi:filesystem/preopens@0.2.0;');
    expect(out.witInterfaceSource).toContain('// DENIED: wasi:filesystem/preopens@0.2.0');
  });

  it('47. computes NIST standard SHA-256 vector matching .NET SHA256.HashData', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });

  it('48. changes deterministic configSha256 when fuel limit changes', () => {
    const a = exportWitConfig({ tenantId: 'tenant-det', fuelLimit: 40_000 });
    const b = exportWitConfig({ tenantId: 'tenant-det', fuelLimit: 40_000 });
    const c = exportWitConfig({ tenantId: 'tenant-det', fuelLimit: 45_000 });
    expect(a.configSha256).toBe(b.configSha256);
    expect(a.configSha256).not.toBe(c.configSha256);
  });

  it('49. sanitizes unsafe tenant and namespace identifiers in WIT package', () => {
    const out = exportWitConfig({
      tenantId: ' Tenant_Alpha/../../ETC! ',
      packageNamespace: 'My Org::Edge',
    });
    expect(out.tenantId).toBe('tenant-alphaetc');
    expect(out.packageId.startsWith('my-orgedge:')).toBe(true);
  });

  it('50. builds all 8 multi-tenant orbital vaults across normal, rogue-loop, and oob-escape scenarios', () => {
    expect(DEFAULT_TENANTS.length).toBe(8);
    const normal = buildDefaultFleetState('normal');
    const rogue = buildDefaultFleetState('rogue-loop');
    const oob = buildDefaultFleetState('oob-escape');

    expect(normal.every((f) => f.execution.status === 'Completed')).toBe(true);
    expect(rogue.some((f) => f.execution.preempted)).toBe(true);
    expect(oob.some((f) => f.execution.memoryReport.guardBarrierFlared)).toBe(true);
  });

  it('51. matches MidpointRounding.AwayFromZero identically to C# Math.Round', () => {
    expect(roundAwayFromZero(2.5, 0)).toBe(3);
    expect(roundAwayFromZero(3.5, 0)).toBe(4);
    expect(roundAwayFromZero(1.005, 2)).toBe(1.01);
  });

  it('52. contains complete EN and VI translations with zero UI emojis', () => {
    const emojiPattern = /\p{Extended_Pictographic}/u;
    const serialized = JSON.stringify(TRANSLATIONS);
    expect(emojiPattern.test(serialized)).toBe(false);
    expect(Object.keys(TRANSLATIONS.en.tabs)).toEqual(['vault', 'fuel', 'wit', 'coldstart']);
    expect(Object.keys(TRANSLATIONS.vi.tabs)).toEqual(['vault', 'fuel', 'wit', 'coldstart']);
  });

  it('53. embeds exact 64 KiB page and guard constants in exported Wasmtime TOML', () => {
    const out = exportWitConfig({ initialPages: 10, maxPages: 40, epochQuantumUs: 500 });
    expect(out.wasmtimeTomlConfig).toContain('page_size_bytes = 65536');
    expect(out.wasmtimeTomlConfig).toContain('max_linear_bytes = 2621440');
    expect(out.wasmtimeTomlConfig).toContain('guard_page_bytes = 65536');
    expect(out.wasmtimeTomlConfig).toContain('epoch_tick_microseconds = 500');
  });

  it('54. validates default safe capability list contains exactly 6 non-critical WASI interfaces', () => {
    expect(DEFAULT_SAFE_CAPABILITIES.length).toBe(6);
    for (const cap of DEFAULT_SAFE_CAPABILITIES) {
      const spec = WIT_CAPABILITY_CATALOG.find((c) => c.interfaceId === cap);
      expect(spec?.hardBlockedInMultiTenant).toBe(false);
    }
  });

  it('55. confirms oob-escape scenario isolates fault exclusively to tenant-08 while peers remain healthy', () => {
    const fleet = buildDefaultFleetState('oob-escape');
    const trapped = fleet.filter((f) => f.execution.memoryReport.guardBarrierFlared);
    const healthy = fleet.filter((f) => f.execution.status === 'Completed');
    expect(trapped.length).toBe(1);
    expect(trapped[0].descriptor.tenantId).toBe('tenant-08-oob-probe');
    expect(healthy.length).toBe(7);
  });
});
