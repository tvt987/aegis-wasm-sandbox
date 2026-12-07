import { startTransition, useDeferredValue, useMemo, useState } from 'react';
import {
  DEFAULT_SAFE_CAPABILITIES,
  DEFAULT_TENANTS,
  WIT_CAPABILITY_CATALOG,
  WORKLOAD_SPECS,
  computeCapabilityBitmap,
  exportWitConfig,
  growMemory,
  pagesToBytes,
  runColdStartBenchmark,
} from '../engine/sandboxEngine';
import {
  WASM_CONSTANTS,
  type CapabilityEvaluationResponse,
  type ExecuteSandboxResponse,
} from '../engine/types';
import type { Translations } from '../i18n/translations';

export type WorkbenchPanelId = 'fuel' | 'wit' | 'coldstart' | 'export';

export interface WorkbenchDeepProps {
  activePanel: WorkbenchPanelId;
  onPanelChange: (panel: WorkbenchPanelId) => void;
  tenantId: string;
  workloadProfile: string;
  fuelLimit: number;
  epochQuantumUs: number;
  initialPages: number;
  maxPages: number;
  growDelta: number;
  probeOffsetBytes: number | null;
  requestedCapabilities: string[];
  execution: ExecuteSandboxResponse;
  policy: CapabilityEvaluationResponse;
  onTenantChange: (tenantId: string) => void;
  onWorkloadChange: (profile: string) => void;
  onFuelLimitChange: (val: number) => void;
  onEpochChange: (val: number) => void;
  onInitialPagesChange: (val: number) => void;
  onMaxPagesChange: (val: number) => void;
  onGrowDeltaChange: (val: number) => void;
  onProbeOffsetChange: (val: number | null) => void;
  onCapabilitiesChange: (caps: string[]) => void;
  t: Translations;
}

const BIT_TAGS = [
  'MONO',
  'WALL',
  'HTTP',
  'KV',
  'RNG',
  'LOG',
  'FS!',
  'TCP!',
  'EXEC!',
  'IPC!',
] as const;

export default function WorkbenchDeep({
  activePanel,
  onPanelChange,
  tenantId,
  workloadProfile,
  fuelLimit,
  epochQuantumUs,
  initialPages,
  maxPages,
  growDelta,
  probeOffsetBytes,
  requestedCapabilities,
  execution,
  policy,
  onTenantChange,
  onWorkloadChange,
  onFuelLimitChange,
  onEpochChange,
  onInitialPagesChange,
  onMaxPagesChange,
  onGrowDeltaChange,
  onProbeOffsetChange,
  onCapabilitiesChange,
  t,
}: WorkbenchDeepProps) {
  const [benchTenants, setBenchTenants] = useState(64);
  const [benchModuleKiB, setBenchModuleKiB] = useState(256);
  const [snapshotEnabled, setSnapshotEnabled] = useState(true);
  const [namespace, setNamespace] = useState('aegis-edge');
  const [exportTab, setExportTab] = useState<'wit' | 'toml' | 'json'>('wit');
  const [copied, setCopied] = useState(false);

  const deferredInitialPages = useDeferredValue(initialPages);
  const deferredMaxPages = useDeferredValue(maxPages);
  const deferredGrowDelta = useDeferredValue(growDelta);
  const deferredFuelLimit = useDeferredValue(fuelLimit);
  const deferredEpochQuantumUs = useDeferredValue(epochQuantumUs);
  const deferredCapabilities = useDeferredValue(requestedCapabilities);
  const deferredBenchTenants = useDeferredValue(benchTenants);
  const deferredBenchModuleKiB = useDeferredValue(benchModuleKiB);
  const deferredSnapshotEnabled = useDeferredValue(snapshotEnabled);
  const deferredNamespace = useDeferredValue(namespace);

  const growCheck = useMemo(
    () => growMemory(deferredInitialPages, deferredGrowDelta, deferredMaxPages),
    [deferredInitialPages, deferredGrowDelta, deferredMaxPages],
  );

  const bitmap = useMemo(
    () => computeCapabilityBitmap(deferredCapabilities),
    [deferredCapabilities],
  );

  const benchmark = useMemo(
    () => runColdStartBenchmark(deferredBenchTenants, deferredBenchModuleKiB, deferredSnapshotEnabled),
    [deferredBenchTenants, deferredBenchModuleKiB, deferredSnapshotEnabled],
  );

  const exported = useMemo(
    () =>
      exportWitConfig({
        tenantId,
        packageNamespace: deferredNamespace,
        fuelLimit: deferredFuelLimit,
        epochQuantumUs: deferredEpochQuantumUs,
        initialPages: deferredInitialPages,
        maxPages: deferredMaxPages,
        requestedCapabilities: deferredCapabilities,
      }),
    [
      tenantId,
      deferredNamespace,
      deferredFuelLimit,
      deferredEpochQuantumUs,
      deferredInitialPages,
      deferredMaxPages,
      deferredCapabilities,
    ],
  );

  const jsonPolicySource = useMemo(
    () =>
      JSON.stringify(
        {
          schema: 'aegis-wasm.policy.v3',
          tenantId: exported.tenantId,
          packageId: exported.packageId,
          wasiSpec: exported.wasiVersion,
          configSha256: exported.configSha256,
          isolation: {
            score: policy.isolationScore,
            grade: policy.attackSurfaceGrade,
            capabilityBitmapHex: bitmap.grantedMaskHex,
            allowedSafeMaskHex: '0x03F',
            hardBlockedMaskHex: '0x3C0',
            leastPrivilegeInvariantHolds: bitmap.leastPrivilegeInvariantHolds,
          },
          memory: {
            pageSizeBytes: WASM_CONSTANTS.pageSizeBytes,
            initialPages: deferredInitialPages,
            maxPages: deferredMaxPages,
            guardPageProtection: 'PROT_NONE',
            crossTenantLeakedBytes: 0,
          },
          fuel: {
            fuelLimit: deferredFuelLimit,
            epochQuantumUs: deferredEpochQuantumUs,
            deterministicPreemption: true,
          },
          grantedImports: exported.activeImports,
          blockedSurfaces: exported.blockedSurfaces,
          egressAllowlist: policy.egressAllowlist,
        },
        null,
        2,
      ),
    [
      exported,
      policy,
      bitmap,
      deferredInitialPages,
      deferredMaxPages,
      deferredFuelLimit,
      deferredEpochQuantumUs,
    ],
  );

  const activeSource =
    exportTab === 'wit'
      ? exported.witInterfaceSource
      : exportTab === 'toml'
        ? exported.wasmtimeTomlConfig
        : jsonPolicySource;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeSource);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const filename =
      exportTab === 'wit'
        ? `${exported.tenantId}.wit`
        : exportTab === 'toml'
          ? `wasmtime-${exported.tenantId}.toml`
          : `aegis-policy-${exported.tenantId}.json`;
    const blob = new Blob([activeSource], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 500);
  };

  const requestedSet = new Set(requestedCapabilities.map((c) => c.toLowerCase()));
  const toggleInterface = (interfaceId: string) => {
    const key = interfaceId.toLowerCase();
    startTransition(() => {
      if (requestedSet.has(key)) {
        onCapabilitiesChange(requestedCapabilities.filter((c) => c.toLowerCase() !== key));
      } else {
        onCapabilitiesChange([...requestedCapabilities, interfaceId]);
      }
    });
  };

  // Fuel Chart SVG Geometry
  const chartW = 640;
  const chartH = 248;
  const padL = 58;
  const padR = 22;
  const padT = 24;
  const padB = 38;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const trace = execution.fuelTrace;
  const maxStep = Math.max(1, trace.length);
  const maxFuelY = Math.max(execution.fuelLimit * 1.1, execution.fuelConsumed * 1.1, 1_000);
  const xForStep = (step: number) =>
    padL + (maxStep <= 1 ? plotW / 2 : ((step - 1) / (maxStep - 1)) * plotW);
  const yForFuel = (fuel: number) => padT + plotH - (fuel / maxFuelY) * plotH;
  const linePoints = trace
    .map((pt) => `${xForStep(pt.step).toFixed(1)},${yForFuel(pt.fuelConsumed).toFixed(1)}`)
    .join(' ');
  const areaPoints =
    trace.length > 0
      ? `${xForStep(trace[0].step).toFixed(1)},${(padT + plotH).toFixed(1)} ${linePoints} ${xForStep(
          trace[trace.length - 1].step,
        ).toFixed(1)},${(padT + plotH).toFixed(1)}`
      : '';
  const ceilingY = yForFuel(execution.fuelLimit);
  const lastPt = trace[trace.length - 1];

  const allocatedBytes = execution.memoryReport.allocatedBytes;
  const maxProbeSlider = allocatedBytes + WASM_CONSTANTS.guardPageBytes + 65_536;
  const displayProbeVal = probeOffsetBytes ?? execution.memoryReport.lastAccessOffsetBytes;
  const visiblePageCount = Math.min(execution.memoryReport.currentPages, 32);

  // Cold-Start Log Chart Geometry
  const bChartW = 660;
  const bChartH = 240;
  const bPadL = 188;
  const bPadR = 68;
  const bPadT = 26;
  const bPadB = 34;
  const bPlotW = bChartW - bPadL - bPadR;
  const minLog = Math.log10(0.1);
  const maxLog = Math.log10(400);
  const xForMs = (ms: number) => {
    const clamped = Math.max(0.1, Math.min(400, ms));
    return bPadL + ((Math.log10(clamped) - minLog) / (maxLog - minLog)) * bPlotW;
  };
  const tickValues = [0.1, 0.45, 1, 10, 100, 300];
  const barColors: Record<string, string> = {
    'wasi-0.2-component': '#34d399',
    'v8-isolate': '#38bdf8',
    'firecracker-microvm': '#fbbf24',
    'oci-container': '#f87171',
  };

  return (
    <section id="workbench-deep" className="workbench-section" aria-label="Hypervisor Deep Workbench">
      <div className="workbench-header">
        <div>
          <div className="workbench-eyebrow">{t.workbench.eyebrow}</div>
          <h2 className="workbench-title">{t.workbench.title}</h2>
          <p className="workbench-sub">{t.workbench.sub}</p>
        </div>

        <div className="workbench-tabs" role="tablist" aria-label="Workbench diagnostics tabs">
          <button
            type="button"
            role="tab"
            aria-selected={activePanel === 'fuel'}
            className={`wb-tab-btn ${activePanel === 'fuel' ? 'active' : ''}`}
            onClick={() => startTransition(() => onPanelChange('fuel'))}
          >
            01 · {t.workbench.panelFuel}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activePanel === 'wit'}
            className={`wb-tab-btn ${activePanel === 'wit' ? 'active' : ''}`}
            onClick={() => startTransition(() => onPanelChange('wit'))}
          >
            02 · {t.workbench.panelWit}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activePanel === 'coldstart'}
            className={`wb-tab-btn ${activePanel === 'coldstart' ? 'active' : ''}`}
            onClick={() => startTransition(() => onPanelChange('coldstart'))}
          >
            03 · {t.workbench.panelColdStart}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activePanel === 'export'}
            className={`wb-tab-btn ${activePanel === 'export' ? 'active' : ''}`}
            onClick={() => startTransition(() => onPanelChange('export'))}
          >
            04 · {t.workbench.panelExport}
          </button>
        </div>
      </div>

      {/* PANEL 1: Fuel-Metering & 64 KiB Linear Memory Debugger */}
      {activePanel === 'fuel' && (
        <div className="two-col-grid">
          <div className="stack-col">
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">{t.fuel.controlsTitle}</h3>
                <span
                  className={`status-badge ${
                    execution.status === 'Completed'
                      ? 'completed'
                      : execution.preempted
                        ? 'preempted'
                        : 'trapped'
                  }`}
                >
                  {t.statusLabels[execution.status] ?? execution.status}
                </span>
              </div>
              <div className="card-body">
                <div className="control-stack">
                  <div className="field-group">
                    <label className="field-label" htmlFor="wb-tenant-select">
                      {t.fuel.tenantLabel}
                    </label>
                    <select
                      id="wb-tenant-select"
                      className="select-input"
                      value={tenantId}
                      onChange={(e) => onTenantChange(e.target.value)}
                    >
                      {DEFAULT_TENANTS.map((ten) => (
                        <option key={ten.tenantId} value={ten.tenantId}>
                          {ten.label} ({ten.tenantId})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field-group">
                    <label className="field-label" htmlFor="wb-workload-select">
                      {t.fuel.workloadLabel}
                    </label>
                    <select
                      id="wb-workload-select"
                      className="select-input"
                      value={workloadProfile}
                      onChange={(e) => onWorkloadChange(e.target.value)}
                    >
                      {Object.values(WORKLOAD_SPECS).map((w) => (
                        <option key={w.profileId} value={w.profileId}>
                          {w.displayName} ({w.profileId})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field-group">
                    <div className="field-label-row">
                      <label className="field-label" htmlFor="wb-fuel-range">
                        {t.fuel.fuelLimitLabel}
                      </label>
                      <span className="field-val">{fuelLimit.toLocaleString('en-US')}</span>
                    </div>
                    <input
                      id="wb-fuel-range"
                      type="range"
                      className="range-input"
                      min={5000}
                      max={160000}
                      step={1000}
                      value={fuelLimit}
                      onChange={(e) => onFuelLimitChange(Number(e.target.value))}
                    />
                  </div>

                  <div className="field-group">
                    <div className="field-label-row">
                      <label className="field-label" htmlFor="wb-epoch-range">
                        {t.fuel.epochQuantumLabel}
                      </label>
                      <span className="field-val">{epochQuantumUs} us</span>
                    </div>
                    <input
                      id="wb-epoch-range"
                      type="range"
                      className="range-input"
                      min={50}
                      max={2000}
                      step={50}
                      value={epochQuantumUs}
                      onChange={(e) => onEpochChange(Number(e.target.value))}
                    />
                  </div>

                  <div className="field-group">
                    <div className="field-label-row">
                      <label className="field-label" htmlFor="wb-init-pages">
                        {t.fuel.initialPagesLabel}
                      </label>
                      <span className="field-val">
                        {initialPages}p ({(pagesToBytes(initialPages) / 1024).toLocaleString('en-US')} KiB)
                      </span>
                    </div>
                    <input
                      id="wb-init-pages"
                      type="range"
                      className="range-input"
                      min={1}
                      max={48}
                      step={1}
                      value={initialPages}
                      onChange={(e) => onInitialPagesChange(Number(e.target.value))}
                    />
                  </div>

                  <div className="field-group">
                    <div className="field-label-row">
                      <label className="field-label" htmlFor="wb-max-pages">
                        {t.fuel.maxPagesLabel}
                      </label>
                      <span className="field-val">
                        {maxPages}p ({(pagesToBytes(maxPages) / 1024).toLocaleString('en-US')} KiB)
                      </span>
                    </div>
                    <input
                      id="wb-max-pages"
                      type="range"
                      className="range-input"
                      min={Math.max(4, initialPages)}
                      max={128}
                      step={4}
                      value={maxPages}
                      onChange={(e) => onMaxPagesChange(Number(e.target.value))}
                    />
                  </div>

                  <div className="field-group">
                    <div className="field-label-row">
                      <label className="field-label" htmlFor="wb-grow-delta">
                        {t.fuel.growDeltaLabel}
                      </label>
                      <span className="field-val">{growDelta >= 0 ? `+${growDelta}` : growDelta}p</span>
                    </div>
                    <input
                      id="wb-grow-delta"
                      type="range"
                      className="range-input"
                      min={-2}
                      max={32}
                      step={1}
                      value={growDelta}
                      onChange={(e) => onGrowDeltaChange(Number(e.target.value))}
                    />
                  </div>

                  <div className="field-group">
                    <div className="field-label-row">
                      <label className="field-label" htmlFor="wb-probe-offset">
                        {t.fuel.probeOffsetLabel}
                      </label>
                      <span className="field-val">
                        0x{Math.max(0, displayProbeVal).toString(16).toUpperCase()}
                      </span>
                    </div>
                    <input
                      id="wb-probe-offset"
                      type="range"
                      className="range-input"
                      min={0}
                      max={maxProbeSlider}
                      step={512}
                      value={Math.min(maxProbeSlider, Math.max(0, displayProbeVal))}
                      onChange={(e) => onProbeOffsetChange(Number(e.target.value))}
                    />
                    <div className="btn-group">
                      <button
                        type="button"
                        className="btn btn-emerald"
                        onClick={() =>
                          onProbeOffsetChange(Math.max(1024, Math.floor(allocatedBytes * 0.4)))
                        }
                      >
                        {t.fuel.probeSafeBtn}
                      </button>
                      <button
                        type="button"
                        className="btn btn-crimson"
                        onClick={() => onProbeOffsetChange(allocatedBytes + 4096)}
                      >
                        {t.fuel.probeGuardBtn}
                      </button>
                      <button
                        type="button"
                        className="btn btn-amber"
                        onClick={() =>
                          onProbeOffsetChange(allocatedBytes + WASM_CONSTANTS.guardPageBytes + 8192)
                        }
                      >
                        {t.fuel.probeVirtualBtn}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="card-title">{t.fuel.growResultTitle}</h3>
                <span className={`status-badge ${growCheck.succeeded ? 'emerald' : 'crimson'}`}>
                  SENTINEL: {growCheck.returnSentinel}
                </span>
              </div>
              <div className="card-body">
                <div className={`summary-banner ${growCheck.succeeded ? 'emerald' : 'crimson'}`}>
                  {growCheck.reason}
                </div>
                <div className="inspector-grid" style={{ marginTop: 10 }}>
                  <div className="metric-box">
                    <div className="metric-box-label">{t.fuel.trapCodeLabel}</div>
                    <div className="metric-box-val">{execution.trapCode}</div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-box-label">{t.fuel.instructionsLabel}</div>
                    <div className="metric-box-val">
                      {execution.instructionsExecuted.toLocaleString('en-US')}
                    </div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-box-label">{t.fuel.fuelUsedLabel}</div>
                    <div className="metric-box-val">
                      {execution.fuelConsumed.toLocaleString('en-US')} ({execution.fuelUtilizationPercent}%)
                    </div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-box-label">{t.fuel.guardStatus}</div>
                    <div
                      className="metric-box-val"
                      style={{
                        color: execution.memoryReport.guardBarrierFlared
                          ? 'var(--crimson)'
                          : 'var(--emerald)',
                      }}
                    >
                      {execution.memoryReport.accessVerdict}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="stack-col">
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">{t.fuel.chartTitle}</h3>
                  <p className="card-subtitle">{t.fuel.chartSub}</p>
                </div>
                <span className="status-badge cobalt">{execution.executionTimeUs.toFixed(2)} us</span>
              </div>
              <div className="card-body">
                <svg
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  className="chart-svg"
                  role="img"
                  aria-label={t.fuel.chartTitle}
                >
                  <rect x="0" y="0" width={chartW} height={chartH} fill="#09101d" />
                  {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                    const y = padT + plotH * (1 - frac);
                    const val = Math.round(maxFuelY * frac);
                    return (
                      <g key={frac}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={chartW - padR}
                          y2={y}
                          stroke="rgba(148,163,184,0.16)"
                          strokeWidth="1"
                        />
                        <text
                          x={padL - 8}
                          y={y + 3}
                          textAnchor="end"
                          fontSize="10"
                          fontFamily="monospace"
                          fill="#94a3b8"
                        >
                          {val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}
                        </text>
                      </g>
                    );
                  })}
                  <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#64748b" strokeWidth="1.2" />
                  <line
                    x1={padL}
                    y1={padT + plotH}
                    x2={chartW - padR}
                    y2={padT + plotH}
                    stroke="#64748b"
                    strokeWidth="1.2"
                  />
                  <line
                    x1={padL}
                    y1={ceilingY}
                    x2={chartW - padR}
                    y2={ceilingY}
                    stroke="#fbbf24"
                    strokeWidth="1.5"
                    strokeDasharray="6 4"
                  />
                  <text
                    x={chartW - padR - 4}
                    y={ceilingY - 5}
                    textAnchor="end"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="monospace"
                    fill="#fbbf24"
                  >
                    {t.fuel.chartFuelCeiling}: {execution.fuelLimit.toLocaleString('en-US')}
                  </text>
                  {areaPoints && (
                    <polygon
                      points={areaPoints}
                      fill={
                        execution.memoryReport.guardBarrierFlared
                          ? 'rgba(248, 113, 113, 0.16)'
                          : execution.preempted
                            ? 'rgba(251, 191, 36, 0.18)'
                            : 'rgba(56, 189, 248, 0.16)'
                      }
                    />
                  )}
                  {linePoints && (
                    <polyline
                      fill="none"
                      stroke={
                        execution.memoryReport.guardBarrierFlared
                          ? '#f87171'
                          : execution.preempted
                            ? '#fbbf24'
                            : '#38bdf8'
                      }
                      strokeWidth="2.4"
                      points={linePoints}
                    />
                  )}
                  {trace.map((pt) => (
                    <circle
                      key={pt.step}
                      cx={xForStep(pt.step)}
                      cy={yForFuel(pt.fuelConsumed)}
                      r={
                        pt.event === 'FUEL_PREEMPT_TRAP' || pt.event === 'OOB_GUARD_TRAP' ? 4.8 : 2.5
                      }
                      fill={
                        pt.event === 'OOB_GUARD_TRAP'
                          ? '#ef4444'
                          : pt.event === 'FUEL_PREEMPT_TRAP'
                            ? '#f59e0b'
                            : '#38bdf8'
                      }
                      stroke="#09101d"
                      strokeWidth="1"
                    />
                  ))}
                  {lastPt && (execution.preempted || execution.memoryReport.guardBarrierFlared) && (
                    <text
                      x={Math.min(chartW - padR - 8, Math.max(padL + 96, xForStep(lastPt.step) - 8))}
                      y={Math.max(padT + 14, yForFuel(lastPt.fuelConsumed) - 10)}
                      textAnchor="end"
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="monospace"
                      fill={execution.memoryReport.guardBarrierFlared ? '#f87171' : '#fbbf24'}
                    >
                      {execution.memoryReport.guardBarrierFlared
                        ? t.fuel.chartOobMarker
                        : t.fuel.chartPreemptMarker}{' '}
                      (#{lastPt.step})
                    </text>
                  )}
                  <text
                    x={padL + plotW / 2}
                    y={chartH - 10}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill="#cbd5e1"
                  >
                    {t.fuel.chartXAxis}
                  </text>
                  <text
                    x={16}
                    y={padT + plotH / 2}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill="#cbd5e1"
                    transform={`rotate(-90 16 ${padT + plotH / 2})`}
                  >
                    {t.fuel.chartYAxis}
                  </text>
                </svg>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">{t.fuel.memoryMapTitle}</h3>
                  <p className="card-subtitle">{t.fuel.memoryMapSub}</p>
                </div>
                <span className="status-badge neutral">
                  {execution.memoryReport.currentPages}/{execution.memoryReport.maxPages}p
                </span>
              </div>
              <div className="card-body">
                <div className="page-grid">
                  {Array.from({ length: visiblePageCount }, (_, idx) => {
                    const roleClass = idx === 0 ? 'stack' : idx === 1 ? 'rodata' : 'heap';
                    const tag = idx === 0 ? 'STK' : idx === 1 ? 'RO' : `P${idx}`;
                    return (
                      <div key={idx} className={`page-cell ${roleClass}`}>
                        {tag}
                      </div>
                    );
                  })}
                  <div
                    className={`page-cell guard ${
                      execution.memoryReport.guardBarrierFlared ? 'flared' : ''
                    }`}
                  >
                    {t.fuel.guardZoneTag}
                  </div>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="card-title">{t.fuel.traceTableTitle}</h3>
                <span className="status-badge neutral">{trace.length} steps</span>
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t.fuel.colStep}</th>
                      <th>{t.fuel.colInst}</th>
                      <th>{t.fuel.colFuel}</th>
                      <th>{t.fuel.colRemaining}</th>
                      <th>{t.fuel.colEvent}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trace.slice(-6).map((pt) => (
                      <tr key={pt.step}>
                        <td className="mono-cell">#{pt.step}</td>
                        <td className="mono-cell">{pt.instructionsCumulative.toLocaleString('en-US')}</td>
                        <td className="mono-cell">{pt.fuelConsumed.toLocaleString('en-US')}</td>
                        <td className="mono-cell">{pt.fuelRemaining.toLocaleString('en-US')}</td>
                        <td>
                          <span
                            className={`status-badge ${
                              pt.event === 'OOB_GUARD_TRAP' || pt.event === 'WIT_CAPABILITY_DENIED'
                                ? 'crimson'
                                : pt.event === 'FUEL_PREEMPT_TRAP'
                                  ? 'amber'
                                  : pt.event === 'RETURN_OK'
                                    ? 'emerald'
                                    : 'cobalt'
                            }`}
                          >
                            {pt.event}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PANEL 2: Deny-by-Default WIT Capability Matrix & 10-Bit Least-Privilege Bitmap */}
      {activePanel === 'wit' && (
        <div className="stack-col">
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">{t.wit.policyTitle}</h3>
                <p className="card-subtitle">{t.wit.policySub}</p>
              </div>
              <div className="btn-group">
                <button
                  type="button"
                  className="btn btn-emerald"
                  onClick={() => onCapabilitiesChange([])}
                >
                  {t.wit.presetMinimal}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => onCapabilitiesChange([...DEFAULT_SAFE_CAPABILITIES])}
                >
                  {t.wit.presetStandard}
                </button>
                <button
                  type="button"
                  className="btn btn-crimson"
                  onClick={() =>
                    onCapabilitiesChange([
                      'wasi:http/outgoing-handler@0.2.0',
                      'wasi:filesystem/preopens@0.2.0',
                      'wasi:sockets/tcp@0.2.0',
                      'host:proc/exec-syscall@0.0.0',
                      'host:mem/cross-tenant-ipc@0.0.0',
                    ])
                  }
                >
                  {t.wit.presetHostileProbe}
                </button>
              </div>
            </div>
            <div className="card-body">
              <div className="two-col-grid" style={{ marginBottom: 14 }}>
                <div className="metric-box">
                  <div className="field-label-row">
                    <span className="metric-box-label">{t.wit.bitmapTitle}</span>
                    <span className="status-badge emerald">{t.wit.bitmapInvariant}</span>
                  </div>
                  <div className="metric-box-val" style={{ marginTop: 6, color: 'var(--cobalt)' }}>
                    GRANTED: {bitmap.grantedMaskHex} · {t.wit.bitmapSafeMask} · {t.wit.bitmapBlockedMask}
                  </div>
                  <div className="bitmap-strip">
                    {WIT_CAPABILITY_CATALOG.map((spec, idx) => {
                      const bit = 1 << idx;
                      const isGranted = (bitmap.grantedBitmask & bit) !== 0;
                      const isBlockedViolation = (bitmap.blockedViolationBitmask & bit) !== 0;
                      return (
                        <div
                          key={spec.interfaceId}
                          className={`bitmap-bit ${
                            isGranted ? 'granted' : spec.hardBlockedInMultiTenant ? 'blocked' : ''
                          }`}
                        >
                          <div className="bitmap-bit-idx">b{idx}</div>
                          <div className="bitmap-bit-val">
                            {isGranted ? '1' : isBlockedViolation ? 'X' : '0'}
                          </div>
                          <div className="bitmap-bit-tag">{BIT_TAGS[idx]}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="inspector-grid">
                  <div className="metric-box">
                    <div className="metric-box-label">{t.wit.scoreLabel}</div>
                    <div className="metric-box-val">
                      {policy.isolationScore}/100 ({t.wit.gradeLabel} {policy.attackSurfaceGrade})
                    </div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-box-label">
                      {t.wit.grantedLabel} / {t.wit.hardBlockedLabel}
                    </div>
                    <div className="metric-box-val">
                      <span style={{ color: 'var(--cobalt)' }}>{policy.grantedCount}</span>
                      {' / '}
                      <span style={{ color: 'var(--crimson)' }}>{policy.hardBlockedCount}</span>
                    </div>
                  </div>
                  <div className="metric-box" style={{ gridColumn: 'span 2' }}>
                    <div className="metric-box-label">{t.wit.egressTitle}</div>
                    <div className="metric-box-val" style={{ fontSize: 11.5, color: 'var(--emerald)' }}>
                      {policy.egressAllowlist.join(' · ')}
                    </div>
                  </div>
                </div>
              </div>

              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t.wit.colInterface}</th>
                      <th>{t.wit.colCategory}</th>
                      <th>{t.wit.colRisk}</th>
                      <th>{t.wit.colAction}</th>
                      <th>{t.wit.colVerdict}</th>
                      <th>{t.wit.colConstraint}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {policy.capabilities.map((item) => {
                      const spec = WIT_CAPABILITY_CATALOG.find(
                        (c) => c.interfaceId.toLowerCase() === item.interfaceId.toLowerCase(),
                      );
                      const isHardBlocked = spec?.hardBlockedInMultiTenant ?? item.hardBlocked;
                      return (
                        <tr key={item.interfaceId}>
                          <td className="mono-cell" style={{ fontWeight: 700 }}>
                            {item.interfaceId}
                          </td>
                          <td className="mono-cell">{item.category}</td>
                          <td>
                            <span
                              className={`status-badge ${
                                item.riskLevel === 'Critical'
                                  ? 'crimson'
                                  : item.riskLevel === 'Medium'
                                    ? 'amber'
                                    : 'cobalt'
                              }`}
                            >
                              {item.riskLevel.toUpperCase()}
                            </span>
                          </td>
                          <td>
                            {isHardBlocked ? (
                              <button
                                type="button"
                                className="btn btn-crimson"
                                onClick={() => toggleInterface(item.interfaceId)}
                              >
                                {item.requested ? t.wit.btnClearProbe : t.wit.btnProbeBlocked}
                              </button>
                            ) : (
                              <button
                                type="button"
                                className={`btn ${item.granted ? 'btn-primary' : ''}`}
                                onClick={() => toggleInterface(item.interfaceId)}
                              >
                                {item.granted ? t.wit.btnRevoke : t.wit.btnGrant}
                              </button>
                            )}
                          </td>
                          <td>
                            <span
                              className={`status-badge ${
                                item.granted
                                  ? 'emerald'
                                  : isHardBlocked
                                    ? 'crimson'
                                    : 'neutral'
                              }`}
                            >
                              {t.verdictLabels[item.verdict] ?? item.verdict}
                            </span>
                          </td>
                          <td style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                            {item.scopeConstraint}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PANEL 3: CoW Cold-Start & Multi-Tenant Edge Packing Benchmark */}
      {activePanel === 'coldstart' && (
        <div className="stack-col">
          <div className="two-col-grid">
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">{t.coldstart.benchTitle}</h3>
                  <p className="card-subtitle">{t.coldstart.benchSub}</p>
                </div>
                <span
                  className={`status-badge ${
                    benchmark.wasiSub450UsTargetMet ? 'emerald' : 'amber'
                  }`}
                >
                  {benchmark.wasiSub450UsTargetMet
                    ? t.coldstart.sub450BadgePass
                    : t.coldstart.sub450BadgeWarn}
                </span>
              </div>
              <div className="card-body">
                <div className="control-stack">
                  <div className="field-group">
                    <div className="field-label-row">
                      <label className="field-label" htmlFor="wb-bench-tenants">
                        {t.coldstart.tenantsSlider}
                      </label>
                      <span className="field-val">{benchTenants}</span>
                    </div>
                    <input
                      id="wb-bench-tenants"
                      type="range"
                      className="range-input"
                      min={8}
                      max={512}
                      step={8}
                      value={benchTenants}
                      onChange={(e) => setBenchTenants(Number(e.target.value))}
                    />
                  </div>
                  <div className="field-group">
                    <div className="field-label-row">
                      <label className="field-label" htmlFor="wb-bench-size">
                        {t.coldstart.moduleSizeSlider}
                      </label>
                      <span className="field-val">{benchModuleKiB} KiB</span>
                    </div>
                    <input
                      id="wb-bench-size"
                      type="range"
                      className="range-input"
                      min={32}
                      max={2048}
                      step={32}
                      value={benchModuleKiB}
                      onChange={(e) => setBenchModuleKiB(Number(e.target.value))}
                    />
                  </div>
                  <div className="field-label-row">
                    <span className="field-label">{t.coldstart.snapshotToggle}</span>
                    <button
                      type="button"
                      className={`btn ${snapshotEnabled ? 'btn-emerald' : ''}`}
                      onClick={() => setSnapshotEnabled((v) => !v)}
                    >
                      {snapshotEnabled ? t.coldstart.snapshotOn : t.coldstart.snapshotOff}
                    </button>
                  </div>
                  <div className="inspector-grid">
                    <div className="metric-box">
                      <div className="metric-box-label">{t.coldstart.speedupFirecracker}</div>
                      <div className="metric-box-val" style={{ color: 'var(--cobalt)' }}>
                        {benchmark.wasiSpeedupVsFirecracker.toFixed(1)}x
                      </div>
                    </div>
                    <div className="metric-box">
                      <div className="metric-box-label">{t.coldstart.speedupContainer}</div>
                      <div className="metric-box-val" style={{ color: 'var(--emerald)' }}>
                        {benchmark.wasiSpeedupVsContainer.toFixed(0)}x
                      </div>
                    </div>
                    <div className="metric-box" style={{ gridColumn: 'span 2' }}>
                      <div className="metric-box-label">{t.coldstart.ramSaved}</div>
                      <div className="metric-box-val">
                        {benchmark.memorySavedVsContainerMiB.toLocaleString('en-US')} MiB
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">{t.coldstart.chartTitle}</h3>
                  <p className="card-subtitle">{t.coldstart.chartSub}</p>
                </div>
              </div>
              <div className="card-body">
                <svg
                  viewBox={`0 0 ${bChartW} ${bChartH}`}
                  className="chart-svg"
                  role="img"
                  aria-label={t.coldstart.chartTitle}
                >
                  <rect x="0" y="0" width={bChartW} height={bChartH} fill="#09101d" />
                  {tickValues.map((tv) => {
                    const x = xForMs(tv);
                    const isTarget = tv === 0.45;
                    return (
                      <g key={tv}>
                        <line
                          x1={x}
                          y1={bPadT}
                          x2={x}
                          y2={bChartH - bPadB}
                          stroke={isTarget ? '#34d399' : 'rgba(148,163,184,0.16)'}
                          strokeWidth={isTarget ? 1.5 : 1}
                          strokeDasharray={isTarget ? '4 3' : undefined}
                        />
                        <text
                          x={x}
                          y={bChartH - 12}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight={isTarget ? '700' : '400'}
                          fontFamily="monospace"
                          fill={isTarget ? '#34d399' : '#94a3b8'}
                        >
                          {tv}ms
                        </text>
                      </g>
                    );
                  })}
                  <text
                    x={xForMs(0.45) + 4}
                    y={bPadT - 8}
                    fontSize="9.5"
                    fontWeight="700"
                    fontFamily="monospace"
                    fill="#34d399"
                  >
                    SLA 0.45ms
                  </text>
                  {benchmark.runtimes.map((rt, idx) => {
                    const rowY = bPadT + 14 + idx * 42;
                    const barW = Math.max(8, xForMs(rt.coldStartP50Ms) - bPadL);
                    const p99X = xForMs(rt.coldStartP99Ms);
                    const color = barColors[rt.runtimeId] ?? '#38bdf8';
                    return (
                      <g key={rt.runtimeId}>
                        <text
                          x={bPadL - 10}
                          y={rowY + 15}
                          textAnchor="end"
                          fontSize="11"
                          fontWeight="700"
                          fill="#e2e8f0"
                        >
                          {rt.displayName.split(' (')[0]}
                        </text>
                        <rect x={bPadL} y={rowY} width={barW} height={22} rx="3" fill={color} fillOpacity="0.9" />
                        <line x1={bPadL + barW} y1={rowY + 11} x2={p99X} y2={rowY + 11} stroke={color} strokeWidth="2" />
                        <line x1={p99X} y1={rowY + 5} x2={p99X} y2={rowY + 17} stroke={color} strokeWidth="2" />
                        <text
                          x={p99X + 6}
                          y={rowY + 15}
                          fontSize="10"
                          fontWeight="700"
                          fontFamily="monospace"
                          fill="#f1f5f9"
                        >
                          {rt.coldStartP50Ms}ms
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t.coldstart.colRuntime}</th>
                    <th>{t.coldstart.colBoundary}</th>
                    <th>{t.coldstart.colP50}</th>
                    <th>{t.coldstart.colP99}</th>
                    <th>{t.coldstart.colMem}</th>
                    <th>{t.coldstart.colDensity}</th>
                    <th>{t.coldstart.colFleetMs}</th>
                  </tr>
                </thead>
                <tbody>
                  {benchmark.runtimes.map((rt) => (
                    <tr key={rt.runtimeId}>
                      <td style={{ fontWeight: 700 }}>{rt.displayName}</td>
                      <td style={{ color: 'var(--ink-secondary)' }}>{rt.isolationBoundary}</td>
                      <td className="mono-cell" style={{ fontWeight: 800, color: 'var(--cobalt)' }}>
                        {rt.coldStartP50Ms.toFixed(3)}
                      </td>
                      <td className="mono-cell">{rt.coldStartP99Ms.toFixed(3)}</td>
                      <td className="mono-cell">{rt.memoryOverheadMiB.toFixed(2)} MiB</td>
                      <td className="mono-cell">{rt.maxTenantsPer16GiBNode.toLocaleString('en-US')}</td>
                      <td className="mono-cell">{rt.totalFleetLaunchMs.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PANEL 4: WIT IDL, Wasmtime TOML, JSON Policy & Branded A4 Audit Report */}
      {activePanel === 'export' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">{t.coldstart.exportTitle}</h3>
              <p className="card-subtitle">{t.coldstart.exportSub}</p>
            </div>
            <div className="btn-group">
              <button
                type="button"
                className={`btn ${exportTab === 'wit' ? 'active' : ''}`}
                onClick={() => setExportTab('wit')}
              >
                {t.coldstart.tabWit}
              </button>
              <button
                type="button"
                className={`btn ${exportTab === 'toml' ? 'active' : ''}`}
                onClick={() => setExportTab('toml')}
              >
                {t.coldstart.tabToml}
              </button>
              <button
                type="button"
                className={`btn ${exportTab === 'json' ? 'active' : ''}`}
                onClick={() => setExportTab('json')}
              >
                {t.coldstart.tabJson}
              </button>
              <button type="button" className="btn" onClick={handleCopy}>
                {copied ? t.coldstart.copiedBtn : t.coldstart.copyBtn}
              </button>
              <button type="button" className="btn btn-primary" onClick={handleDownload}>
                {t.coldstart.downloadBtn}
              </button>
              <button
                type="button"
                className="btn btn-amber"
                onClick={() => window.print()}
              >
                {t.coldstart.printAuditBtn}
              </button>
            </div>
          </div>
          <div className="card-body">
            <div className="two-col-grid" style={{ marginBottom: 12 }}>
              <div className="field-group">
                <label className="field-label" htmlFor="wb-wit-namespace">
                  {t.coldstart.namespaceLabel}
                </label>
                <input
                  id="wb-wit-namespace"
                  type="text"
                  className="text-input"
                  value={namespace}
                  onChange={(e) => setNamespace(e.target.value)}
                />
              </div>
              <div className="metric-box">
                <div className="metric-box-label">{t.coldstart.shaLabel}</div>
                <div className="metric-box-val" style={{ fontSize: 11, color: 'var(--cobalt)' }}>
                  {exported.configSha256}
                </div>
              </div>
            </div>
            <pre className="code-panel">
              <code>{activeSource}</code>
            </pre>
          </div>
        </div>
      )}
    </section>
  );
}
