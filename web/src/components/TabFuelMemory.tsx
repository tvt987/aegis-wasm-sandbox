import { useMemo } from 'react';
import {
  DEFAULT_TENANTS,
  WORKLOAD_SPECS,
  growMemory,
  pagesToBytes,
} from '../engine/sandboxEngine';
import { WASM_CONSTANTS, type ExecuteSandboxResponse } from '../engine/types';
import type { Translations } from '../i18n/translations';

interface TabFuelMemoryProps {
  tenantId: string;
  workloadProfile: string;
  fuelLimit: number;
  epochQuantumUs: number;
  initialPages: number;
  maxPages: number;
  growDelta: number;
  probeOffsetBytes: number | null;
  execution: ExecuteSandboxResponse;
  onTenantChange: (tenantId: string) => void;
  onWorkloadChange: (profile: string) => void;
  onFuelLimitChange: (val: number) => void;
  onEpochChange: (val: number) => void;
  onInitialPagesChange: (val: number) => void;
  onMaxPagesChange: (val: number) => void;
  onGrowDeltaChange: (val: number) => void;
  onProbeOffsetChange: (val: number | null) => void;
  t: Translations;
}

export default function TabFuelMemory({
  tenantId,
  workloadProfile,
  fuelLimit,
  epochQuantumUs,
  initialPages,
  maxPages,
  growDelta,
  probeOffsetBytes,
  execution,
  onTenantChange,
  onWorkloadChange,
  onFuelLimitChange,
  onEpochChange,
  onInitialPagesChange,
  onMaxPagesChange,
  onGrowDeltaChange,
  onProbeOffsetChange,
  t,
}: TabFuelMemoryProps) {
  const growCheck = useMemo(
    () => growMemory(initialPages, growDelta, maxPages),
    [initialPages, growDelta, maxPages]
  );

  const allocatedBytes = execution.memoryReport.allocatedBytes;
  const maxProbeSlider = allocatedBytes + WASM_CONSTANTS.guardPageBytes + 65_536;
  const displayProbeVal = probeOffsetBytes ?? execution.memoryReport.lastAccessOffsetBytes;

  // Analytical SVG Curve dimensions
  const chartW = 640;
  const chartH = 260;
  const padL = 62;
  const padR = 24;
  const padT = 26;
  const padB = 42;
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
          trace[trace.length - 1].step
        ).toFixed(1)},${(padT + plotH).toFixed(1)}`
      : '';

  const ceilingY = yForFuel(execution.fuelLimit);
  const lastPt = trace[trace.length - 1];

  // Visual 64 KiB page blocks (capped at 32 cells for compact rendering + summary indicator)
  const visiblePageCount = Math.min(execution.memoryReport.currentPages, 32);

  return (
    <div className="two-col-grid">
      <div className="stack-col">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">{t.fuel.controlsTitle}</h2>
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
                <label className="field-label" htmlFor="fuel-tenant-select">
                  {t.fuel.tenantLabel}
                </label>
                <select
                  id="fuel-tenant-select"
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
                <label className="field-label" htmlFor="fuel-workload-select">
                  {t.fuel.workloadLabel}
                </label>
                <select
                  id="fuel-workload-select"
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
                  <label className="field-label" htmlFor="fuel-limit-range">
                    {t.fuel.fuelLimitLabel}
                  </label>
                  <span className="field-val">{fuelLimit.toLocaleString('en-US')}</span>
                </div>
                <input
                  id="fuel-limit-range"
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
                  <label className="field-label" htmlFor="epoch-range">
                    {t.fuel.epochQuantumLabel}
                  </label>
                  <span className="field-val">{epochQuantumUs} us</span>
                </div>
                <input
                  id="epoch-range"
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
                  <label className="field-label" htmlFor="init-pages-range">
                    {t.fuel.initialPagesLabel}
                  </label>
                  <span className="field-val">
                    {initialPages}p ({(pagesToBytes(initialPages) / 1024).toLocaleString('en-US')} KiB)
                  </span>
                </div>
                <input
                  id="init-pages-range"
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
                  <label className="field-label" htmlFor="max-pages-range">
                    {t.fuel.maxPagesLabel}
                  </label>
                  <span className="field-val">
                    {maxPages}p ({(pagesToBytes(maxPages) / 1024).toLocaleString('en-US')} KiB)
                  </span>
                </div>
                <input
                  id="max-pages-range"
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
                  <label className="field-label" htmlFor="grow-delta-range">
                    {t.fuel.growDeltaLabel}
                  </label>
                  <span className="field-val">
                    {growDelta >= 0 ? `+${growDelta}` : growDelta}p
                  </span>
                </div>
                <input
                  id="grow-delta-range"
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
                  <label className="field-label" htmlFor="probe-offset-range">
                    {t.fuel.probeOffsetLabel}
                  </label>
                  <span className="field-val">
                    0x{Math.max(0, displayProbeVal).toString(16).toUpperCase()} ({displayProbeVal.toLocaleString('en-US')} B)
                  </span>
                </div>
                <input
                  id="probe-offset-range"
                  type="range"
                  className="range-input"
                  min={0}
                  max={maxProbeSlider}
                  step={512}
                  value={Math.min(maxProbeSlider, Math.max(0, displayProbeVal))}
                  onChange={(e) => onProbeOffsetChange(Number(e.target.value))}
                />
                <div className="btn-group" style={{ marginTop: 4 }}>
                  <button
                    type="button"
                    className="btn btn-emerald btn-mono"
                    onClick={() => onProbeOffsetChange(Math.max(1024, Math.floor(allocatedBytes * 0.4)))}
                  >
                    {t.fuel.probeSafeBtn}
                  </button>
                  <button
                    type="button"
                    className="btn btn-crimson btn-mono"
                    onClick={() => onProbeOffsetChange(allocatedBytes + 4096)}
                  >
                    {t.fuel.probeGuardBtn}
                  </button>
                  <button
                    type="button"
                    className="btn btn-amber btn-mono"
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
              RETURN: {growCheck.returnSentinel}
            </span>
          </div>
          <div className="card-body">
            <div className={`summary-banner ${growCheck.succeeded ? 'emerald' : 'crimson'}`}>
              {growCheck.reason}
            </div>
            <div className="inspector-grid" style={{ marginTop: 12 }}>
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
                <div className="metric-box-label">{t.vault.guardStatus}</div>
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
        {/* Analytical SVG Chart: Fuel Burn vs Instruction Steps Curve */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">{t.fuel.chartTitle}</h2>
              <p className="card-subtitle">{t.fuel.chartSub}</p>
            </div>
            <span className="status-badge cobalt">
              {execution.executionTimeUs.toFixed(2)} us
            </span>
          </div>
          <div className="card-body">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="chart-svg"
              role="img"
              aria-label={t.fuel.chartTitle}
            >
              <rect x="0" y="0" width={chartW} height={chartH} fill="#ffffff" />

              {/* Horizontal Grid Lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const y = padT + plotH * (1 - frac);
                const val = Math.round(maxFuelY * frac);
                return (
                  <g key={frac}>
                    <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="#e2e8f0" strokeWidth="1" />
                    <text
                      x={padL - 8}
                      y={y + 3}
                      textAnchor="end"
                      fontSize="10"
                      fontFamily="monospace"
                      fill="#64748b"
                    >
                      {val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}
                    </text>
                  </g>
                );
              })}

              {/* Axes */}
              <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#94a3b8" strokeWidth="1.2" />
              <line
                x1={padL}
                y1={padT + plotH}
                x2={chartW - padR}
                y2={padT + plotH}
                stroke="#94a3b8"
                strokeWidth="1.2"
              />

              {/* Fuel Ceiling Line */}
              <line
                x1={padL}
                y1={ceilingY}
                x2={chartW - padR}
                y2={ceilingY}
                stroke="#d97706"
                strokeWidth="1.6"
                strokeDasharray="6 4"
              />
              <text
                x={chartW - padR - 4}
                y={ceilingY - 5}
                textAnchor="end"
                fontSize="10"
                fontWeight="700"
                fontFamily="monospace"
                fill="#d97706"
              >
                {t.fuel.chartFuelCeiling}: {execution.fuelLimit.toLocaleString('en-US')}
              </text>

              {/* Shaded Area under Fuel Curve */}
              {areaPoints && (
                <polygon
                  points={areaPoints}
                  fill={
                    execution.memoryReport.guardBarrierFlared
                      ? 'rgba(220, 38, 38, 0.12)'
                      : execution.preempted
                        ? 'rgba(217, 119, 6, 0.14)'
                        : 'rgba(29, 78, 216, 0.12)'
                  }
                />
              )}

              {/* Fuel Burn Polyline */}
              {linePoints && (
                <polyline
                  fill="none"
                  stroke={
                    execution.memoryReport.guardBarrierFlared
                      ? '#dc2626'
                      : execution.preempted
                        ? '#d97706'
                        : '#1d4ed8'
                  }
                  strokeWidth="2.5"
                  points={linePoints}
                />
              )}

              {/* Data Checkpoint Nodes */}
              {trace.map((pt) => (
                <circle
                  key={pt.step}
                  cx={xForStep(pt.step)}
                  cy={yForFuel(pt.fuelConsumed)}
                  r={
                    pt.event === 'FUEL_PREEMPT_TRAP' || pt.event === 'OOB_GUARD_TRAP' ? 5.2 : 2.6
                  }
                  fill={
                    pt.event === 'OOB_GUARD_TRAP'
                      ? '#dc2626'
                      : pt.event === 'FUEL_PREEMPT_TRAP'
                        ? '#d97706'
                        : '#1d4ed8'
                  }
                  stroke="#ffffff"
                  strokeWidth="1.2"
                />
              ))}

              {/* Terminal Event Callout */}
              {lastPt && (execution.preempted || execution.memoryReport.guardBarrierFlared) && (
                <g>
                  <text
                    x={Math.min(chartW - padR - 10, Math.max(padL + 80, xForStep(lastPt.step) - 10))}
                    y={Math.max(padT + 14, yForFuel(lastPt.fuelConsumed) - 10)}
                    textAnchor="end"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="monospace"
                    fill={execution.memoryReport.guardBarrierFlared ? '#dc2626' : '#d97706'}
                  >
                    {execution.memoryReport.guardBarrierFlared
                      ? t.fuel.chartOobMarker
                      : t.fuel.chartPreemptMarker}{' '}
                    (#{lastPt.step})
                  </text>
                </g>
              )}

              {/* Axis Labels */}
              <text
                x={padL + plotW / 2}
                y={chartH - 10}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="#475569"
              >
                {t.fuel.chartXAxis}
              </text>
              <text
                x={16}
                y={padT + plotH / 2}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="#475569"
                transform={`rotate(-90 16 ${padT + plotH / 2})`}
              >
                {t.fuel.chartYAxis}
              </text>
            </svg>
          </div>
        </div>

        {/* 64 KiB Linear Memory Page Map */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">{t.fuel.memoryMapTitle}</h2>
              <p className="card-subtitle">{t.fuel.memoryMapSub}</p>
            </div>
            <span className="status-badge neutral">
              {execution.memoryReport.currentPages} / {execution.memoryReport.maxPages} PAGES (
              {execution.memoryReport.utilizationPercent}%)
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

        {/* Execution Trace Table */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">{t.fuel.traceTableTitle}</h3>
            <span className="status-badge neutral">{trace.length} checkpoints</span>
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
                {trace.slice(-8).map((pt) => (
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
  );
}
