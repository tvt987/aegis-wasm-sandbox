import { Suspense, lazy, useRef } from 'react';
import type { CameraPreset, FleetVaultRuntimeState } from '../engine/types';
import type { Translations } from '../i18n/translations';

const VaultScene3D = lazy(() => import('./VaultScene3D'));

interface TabVaultOverviewProps {
  fleet: FleetVaultRuntimeState[];
  selectedTenantId: string;
  scenario: 'normal' | 'rogue-loop' | 'oob-escape';
  cameraPreset: CameraPreset;
  orbitPaused: boolean;
  cameraResetToken: number;
  onCameraPresetChange: (preset: CameraPreset) => void;
  onToggleOrbitPaused: () => void;
  onSelectTenant: (tenantId: string) => void;
  onSelectScenario: (scenario: 'normal' | 'rogue-loop' | 'oob-escape') => void;
  t: Translations;
}

export default function TabVaultOverview({
  fleet,
  selectedTenantId,
  scenario,
  cameraPreset,
  orbitPaused,
  cameraResetToken,
  onCameraPresetChange,
  onToggleOrbitPaused,
  onSelectTenant,
  onSelectScenario,
  t,
}: TabVaultOverviewProps) {
  const fpsPillRef = useRef<HTMLSpanElement | null>(null);

  const selected =
    fleet.find((f) => f.descriptor.tenantId === selectedTenantId) ?? fleet[0];

  const statusBadgeClass = (status: string) => {
    if (status === 'Completed') return 'completed';
    if (status === 'PreemptedOutOfFuel') return 'preempted';
    return 'trapped';
  };

  return (
    <div className="vault-grid">
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">{t.vault.viewportTitle}</h2>
            <p className="card-subtitle">{t.vault.viewportCaption}</p>
          </div>
          <div className="btn-group">
            <button
              type="button"
              className={`btn btn-mono ${cameraPreset === 'vault' ? 'active' : ''}`}
              onClick={() => onCameraPresetChange('vault')}
            >
              {t.vault.cameraVault}
            </button>
            <button
              type="button"
              className={`btn btn-mono ${cameraPreset === 'tenant' ? 'active' : ''}`}
              onClick={() => onCameraPresetChange('tenant')}
            >
              {t.vault.cameraTenant}
            </button>
            <button
              type="button"
              className={`btn btn-mono ${cameraPreset === 'topdown' ? 'active' : ''}`}
              onClick={() => onCameraPresetChange('topdown')}
            >
              {t.vault.cameraTopDown}
            </button>
            <button
              type="button"
              className="btn btn-mono"
              onClick={onToggleOrbitPaused}
              title="Space"
            >
              {orbitPaused ? t.vault.orbitResume : t.vault.orbitPause}
            </button>
            <span ref={fpsPillRef} className="status-badge cobalt fps-telemetry-pill" aria-label="Live Frame Rate">
              60 FPS | 16.7ms
            </span>
          </div>
        </div>

        <div className="viewport-frame">
          <Suspense
            fallback={
              <div className="porcelain-loader">
                INITIALIZING 3D ISOLATION VAULT...
              </div>
            }
          >
            <VaultScene3D
              fleet={fleet}
              selectedTenantId={selectedTenantId}
              cameraPreset={cameraPreset}
              orbitPaused={orbitPaused}
              cameraResetToken={cameraResetToken}
              fpsPillRef={fpsPillRef}
              onSelectTenant={onSelectTenant}
              t={t.vault}
            />
          </Suspense>
        </div>

        <div className="viewport-hud-bottom">
          <div className="legend-row">
            <span className="legend-item">
              <span className="legend-dot cobalt" />
              {t.vault.legendIsolated}
            </span>
            <span className="legend-item">
              <span className="legend-dot amber" />
              {t.vault.legendPreempted}
            </span>
            <span className="legend-item">
              <span className="legend-dot crimson" />
              {t.vault.legendOobFlared}
            </span>
          </div>

          <div className="btn-group">
            <button
              type="button"
              className={`btn btn-emerald ${scenario === 'normal' ? 'active' : ''}`}
              onClick={() => onSelectScenario('normal')}
            >
              {t.vault.scenarioNormal}
            </button>
            <button
              type="button"
              className={`btn btn-amber ${scenario === 'rogue-loop' ? 'active' : ''}`}
              onClick={() => onSelectScenario('rogue-loop')}
            >
              {t.vault.scenarioRogue}
            </button>
            <button
              type="button"
              className={`btn btn-crimson ${scenario === 'oob-escape' ? 'active' : ''}`}
              onClick={() => onSelectScenario('oob-escape')}
            >
              {t.vault.scenarioOob}
            </button>
          </div>
        </div>
      </div>

      <div className="stack-col">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">{t.vault.rosterTitle}</h2>
              <p className="card-subtitle">{t.vault.rosterHint}</p>
            </div>
          </div>
          <div className="card-body">
            <div className="roster-list">
              {fleet.map((item) => {
                const { descriptor, execution } = item;
                const isSelected = descriptor.tenantId === selectedTenantId;
                const flared = execution.memoryReport.guardBarrierFlared;
                const preempted = execution.preempted;
                const remainPct = Math.max(
                  0,
                  Math.min(100, (execution.fuelRemaining * 100) / execution.fuelLimit)
                );

                return (
                  <button
                    key={descriptor.tenantId}
                    type="button"
                    className={`roster-item ${isSelected ? 'selected' : ''} ${
                      flared ? 'flared' : preempted ? 'preempted' : ''
                    }`}
                    onClick={() => onSelectTenant(descriptor.tenantId)}
                  >
                    <div className="roster-top">
                      <span className="roster-name">{descriptor.label}</span>
                      <span className={`status-badge ${statusBadgeClass(execution.status)}`}>
                        {t.statusLabels[execution.status] ?? execution.status}
                      </span>
                    </div>
                    <div className="roster-id">
                      {descriptor.tenantId} · {execution.memoryReport.currentPages}p (
                      {execution.memoryReport.allocatedBytes / 1024} KiB)
                    </div>
                    <div className="mini-fuel-bar">
                      <div
                        className={`mini-fuel-fill ${
                          flared ? 'crimson' : preempted ? 'amber' : ''
                        }`}
                        style={{ width: `${Math.max(4, remainPct)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">{t.vault.inspectorTitle}</h2>
              <p className="card-subtitle">
                {selected.descriptor.label} ({selected.descriptor.tenantId})
              </p>
            </div>
            <span className={`status-badge ${statusBadgeClass(selected.execution.status)}`}>
              {selected.execution.trapCode}
            </span>
          </div>
          <div className="card-body">
            <div className="inspector-grid">
              <div className="metric-box">
                <div className="metric-box-label">{t.vault.fuelRemaining}</div>
                <div className="metric-box-val">
                  {selected.execution.fuelRemaining.toLocaleString('en-US')} /{' '}
                  {selected.execution.fuelLimit.toLocaleString('en-US')}
                </div>
              </div>
              <div className="metric-box">
                <div className="metric-box-label">{t.vault.linearMemory}</div>
                <div className="metric-box-val">
                  {selected.execution.memoryReport.currentPages}p ·{' '}
                  {selected.execution.memoryReport.allocatedBytes / 1024} KiB
                </div>
              </div>
              <div className="metric-box">
                <div className="metric-box-label">{t.vault.guardStatus}</div>
                <div
                  className="metric-box-val"
                  style={{
                    color: selected.execution.memoryReport.guardBarrierFlared
                      ? 'var(--crimson)'
                      : 'var(--emerald)',
                  }}
                >
                  {selected.execution.memoryReport.guardBarrierFlared
                    ? t.vault.guardFlared
                    : t.vault.guardArmed}
                </div>
              </div>
              <div className="metric-box">
                <div className="metric-box-label">{t.vault.execLatency}</div>
                <div className="metric-box-val">
                  {selected.execution.executionTimeUs.toFixed(2)} us ·{' '}
                  {selected.policy.grantedCount} {t.vault.witImports}
                </div>
              </div>
            </div>

            <div
              className={`summary-banner ${
                selected.execution.memoryReport.guardBarrierFlared
                  ? 'crimson'
                  : selected.execution.preempted
                    ? 'amber'
                    : 'emerald'
              }`}
              style={{ marginTop: 12 }}
            >
              {selected.execution.summary}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
