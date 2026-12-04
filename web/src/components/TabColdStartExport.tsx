import { useMemo, useState } from 'react';
import {
  exportWitConfig,
  runColdStartBenchmark,
} from '../engine/sandboxEngine';
import type { Translations } from '../i18n/translations';

interface TabColdStartExportProps {
  tenantId: string;
  fuelLimit: number;
  epochQuantumUs: number;
  initialPages: number;
  maxPages: number;
  requestedCapabilities: string[];
  t: Translations;
}

export default function TabColdStartExport({
  tenantId,
  fuelLimit,
  epochQuantumUs,
  initialPages,
  maxPages,
  requestedCapabilities,
  t,
}: TabColdStartExportProps) {
  const [tenantCount, setTenantCount] = useState(64);
  const [moduleSizeKiB, setModuleSizeKiB] = useState(256);
  const [snapshotEnabled, setSnapshotEnabled] = useState(true);
  const [namespace, setNamespace] = useState('aegis-edge');
  const [exportTab, setExportTab] = useState<'wit' | 'toml'>('wit');
  const [copied, setCopied] = useState(false);

  const benchmark = useMemo(
    () => runColdStartBenchmark(tenantCount, moduleSizeKiB, snapshotEnabled),
    [tenantCount, moduleSizeKiB, snapshotEnabled]
  );

  const exported = useMemo(
    () =>
      exportWitConfig({
        tenantId,
        packageNamespace: namespace,
        fuelLimit,
        epochQuantumUs,
        initialPages,
        maxPages,
        requestedCapabilities,
      }),
    [tenantId, namespace, fuelLimit, epochQuantumUs, initialPages, maxPages, requestedCapabilities]
  );

  const activeSource =
    exportTab === 'wit' ? exported.witInterfaceSource : exported.wasmtimeTomlConfig;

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
      exportTab === 'wit' ? `${exported.tenantId}.wit` : `wasmtime-${exported.tenantId}.toml`;
    const blob = new Blob([activeSource], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 500);
  };

  // Analytical SVG Chart 2: Cold-Start Latency Comparison (Log10 Horizontal Bar Chart)
  const chartW = 680;
  const chartH = 250;
  const padL = 196;
  const padR = 68;
  const padT = 28;
  const padB = 36;
  const plotW = chartW - padL - padR;

  // Log10 domain: 0.1 ms to 400 ms
  const minLog = Math.log10(0.1);
  const maxLog = Math.log10(400);
  const xForMs = (ms: number) => {
    const clamped = Math.max(0.1, Math.min(400, ms));
    const frac = (Math.log10(clamped) - minLog) / (maxLog - minLog);
    return padL + frac * plotW;
  };

  const tickValues = [0.1, 0.45, 1, 10, 100, 300];
  const barColors: Record<string, string> = {
    'wasi-0.2-component': '#059669',
    'v8-isolate': '#1d4ed8',
    'firecracker-microvm': '#d97706',
    'oci-container': '#dc2626',
  };

  return (
    <div className="stack-col">
      {/* Cold-Start Latency Benchmark Section */}
      <div className="two-col-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">{t.coldstart.benchTitle}</h2>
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
                  <label className="field-label" htmlFor="bench-tenants">
                    {t.coldstart.tenantsSlider}
                  </label>
                  <span className="field-val">{tenantCount}</span>
                </div>
                <input
                  id="bench-tenants"
                  type="range"
                  className="range-input"
                  min={8}
                  max={512}
                  step={8}
                  value={tenantCount}
                  onChange={(e) => setTenantCount(Number(e.target.value))}
                />
              </div>

              <div className="field-group">
                <div className="field-label-row">
                  <label className="field-label" htmlFor="bench-module-size">
                    {t.coldstart.moduleSizeSlider}
                  </label>
                  <span className="field-val">{moduleSizeKiB} KiB</span>
                </div>
                <input
                  id="bench-module-size"
                  type="range"
                  className="range-input"
                  min={32}
                  max={2048}
                  step={32}
                  value={moduleSizeKiB}
                  onChange={(e) => setModuleSizeKiB(Number(e.target.value))}
                />
              </div>

              <div className="field-group">
                <div className="field-label-row">
                  <span className="field-label">{t.coldstart.snapshotToggle}</span>
                  <button
                    type="button"
                    className={`btn btn-mono ${snapshotEnabled ? 'btn-emerald active' : ''}`}
                    onClick={() => setSnapshotEnabled((v) => !v)}
                  >
                    {snapshotEnabled ? t.coldstart.snapshotOn : t.coldstart.snapshotOff}
                  </button>
                </div>
              </div>

              <div className="inspector-grid" style={{ marginTop: 4 }}>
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
                    {benchmark.memorySavedVsContainerMiB.toLocaleString('en-US')} MiB ({tenantCount}{' '}
                    tenants)
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Analytical SVG Chart 2: Cold-Start Latency Comparison */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">{t.coldstart.chartTitle}</h2>
              <p className="card-subtitle">{t.coldstart.chartSub}</p>
            </div>
          </div>
          <div className="card-body">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="chart-svg"
              role="img"
              aria-label={t.coldstart.chartTitle}
            >
              <rect x="0" y="0" width={chartW} height={chartH} fill="#ffffff" />

              {/* Vertical Log Grid Lines */}
              {tickValues.map((tv) => {
                const x = xForMs(tv);
                const isTarget = tv === 0.45;
                return (
                  <g key={tv}>
                    <line
                      x1={x}
                      y1={padT}
                      x2={x}
                      y2={chartH - padB}
                      stroke={isTarget ? '#059669' : '#e2e8f0'}
                      strokeWidth={isTarget ? 1.5 : 1}
                      strokeDasharray={isTarget ? '4 3' : undefined}
                    />
                    <text
                      x={x}
                      y={chartH - 14}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight={isTarget ? '700' : '400'}
                      fontFamily="monospace"
                      fill={isTarget ? '#059669' : '#64748b'}
                    >
                      {tv}ms
                    </text>
                  </g>
                );
              })}

              {/* 0.45ms SLA label */}
              <text
                x={xForMs(0.45) + 4}
                y={padT - 8}
                fontSize="9.5"
                fontWeight="700"
                fontFamily="monospace"
                fill="#059669"
              >
                SLA 0.45ms
              </text>

              {/* Runtime Horizontal Bars (P50 solid + P99 whisker) */}
              {benchmark.runtimes.map((rt, idx) => {
                const rowY = padT + 14 + idx * 44;
                const barW = Math.max(8, xForMs(rt.coldStartP50Ms) - padL);
                const p99X = xForMs(rt.coldStartP99Ms);
                const color = barColors[rt.runtimeId] ?? '#1d4ed8';

                return (
                  <g key={rt.runtimeId}>
                    <text
                      x={padL - 10}
                      y={rowY + 15}
                      textAnchor="end"
                      fontSize="11"
                      fontWeight="700"
                      fill="#0f172a"
                    >
                      {rt.displayName.split(' (')[0]}
                    </text>
                    <rect
                      x={padL}
                      y={rowY}
                      width={barW}
                      height={22}
                      rx="3"
                      fill={color}
                      fillOpacity="0.88"
                    />
                    {/* P99 whisker */}
                    <line
                      x1={padL + barW}
                      y1={rowY + 11}
                      x2={p99X}
                      y2={rowY + 11}
                      stroke={color}
                      strokeWidth="2"
                    />
                    <line
                      x1={p99X}
                      y1={rowY + 5}
                      x2={p99X}
                      y2={rowY + 17}
                      stroke={color}
                      strokeWidth="2"
                    />
                    <text
                      x={p99X + 6}
                      y={rowY + 15}
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="monospace"
                      fill="#0f172a"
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

      {/* Benchmark Comparison Table */}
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
                  <td style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                    {rt.isolationBoundary}
                  </td>
                  <td className="mono-cell" style={{ fontWeight: 700 }}>
                    {rt.coldStartP50Ms.toFixed(3)}
                  </td>
                  <td className="mono-cell">{rt.coldStartP99Ms.toFixed(3)}</td>
                  <td className="mono-cell">{rt.memoryOverheadMiB.toFixed(2)} MiB</td>
                  <td className="mono-cell">
                    {rt.maxTenantsPer16GiBNode.toLocaleString('en-US')}
                  </td>
                  <td className="mono-cell">{rt.totalFleetLaunchMs.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* WIT Interface & Wasmtime TOML Exporter */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">{t.coldstart.exportTitle}</h2>
            <p className="card-subtitle">{t.coldstart.exportSub}</p>
          </div>
          <div className="btn-group">
            <button
              type="button"
              className={`btn btn-mono ${exportTab === 'wit' ? 'active' : ''}`}
              onClick={() => setExportTab('wit')}
            >
              {t.coldstart.tabWit}
            </button>
            <button
              type="button"
              className={`btn btn-mono ${exportTab === 'toml' ? 'active' : ''}`}
              onClick={() => setExportTab('toml')}
            >
              {t.coldstart.tabToml}
            </button>
            <button type="button" className="btn btn-mono" onClick={handleCopy}>
              {copied ? t.coldstart.copiedBtn : t.coldstart.copyBtn}
            </button>
            <button type="button" className="btn btn-primary btn-mono" onClick={handleDownload}>
              {t.coldstart.downloadBtn}
            </button>
          </div>
        </div>
        <div className="card-body">
          <div className="two-col-grid" style={{ marginBottom: 14 }}>
            <div className="field-group">
              <label className="field-label" htmlFor="wit-namespace-input">
                {t.coldstart.namespaceLabel}
              </label>
              <input
                id="wit-namespace-input"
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
    </div>
  );
}
