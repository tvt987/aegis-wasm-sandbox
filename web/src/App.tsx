import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_TENANTS,
  buildDefaultFleetState,
  evaluateCapabilities,
  executeSandbox,
  runColdStartBenchmark,
} from './engine/sandboxEngine';
import { resolveStudioShortcut } from './engine/wave9Runtime';
import type { CameraPreset, Locale, TabId } from './engine/types';
import { TRANSLATIONS } from './i18n/translations';

const TabVaultOverview = lazy(() => import('./components/TabVaultOverview'));
const TabFuelMemory = lazy(() => import('./components/TabFuelMemory'));
const TabWitCapabilities = lazy(() => import('./components/TabWitCapabilities'));
const TabColdStartExport = lazy(() => import('./components/TabColdStartExport'));

const TAB_ORDER: TabId[] = ['vault', 'fuel', 'wit', 'coldstart'];

export default function App() {
  const [locale, setLocale] = useState<Locale>('en');
  const [activeTab, setActiveTab] = useState<TabId>('vault');
  const [scenario, setScenario] = useState<'normal' | 'rogue-loop' | 'oob-escape'>('oob-escape');
  const [selectedTenantId, setSelectedTenantId] = useState<string>(DEFAULT_TENANTS[0].tenantId);

  // Interactive sandbox execution state (synchronized across Tabs 02, 03, 04)
  const [workloadProfile, setWorkloadProfile] = useState<string>('jwt-edge-verify');
  const [fuelLimit, setFuelLimit] = useState<number>(40_000);
  const [epochQuantumUs, setEpochQuantumUs] = useState<number>(250);
  const [initialPages, setInitialPages] = useState<number>(4);
  const [maxPages, setMaxPages] = useState<number>(16);
  const [growDelta, setGrowDelta] = useState<number>(2);
  const [probeOffsetBytes, setProbeOffsetBytes] = useState<number | null>(null);
  const [requestedCapabilities, setRequestedCapabilities] = useState<string[]>([
    ...DEFAULT_TENANTS[0].defaultCapabilities,
  ]);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('vault');
  const [orbitPaused, setOrbitPaused] = useState<boolean>(false);
  const [cameraResetToken, setCameraResetToken] = useState<number>(0);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);

  const t = TRANSLATIONS[locale];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const action = resolveStudioShortcut(e);
      if (!action) return;
      if (action.type === 'tab') {
        setActiveTab(TAB_ORDER[action.index]);
      } else if (action.type === 'togglePause') {
        e.preventDefault();
        setOrbitPaused((prev) => !prev);
      } else if (action.type === 'resetCamera') {
        setCameraPreset('vault');
        setCameraResetToken((prev) => prev + 1);
      } else if (action.type === 'toggleLang') {
        setLocale((prev) => (prev === 'en' ? 'vi' : 'en'));
      } else if (action.type === 'toggleHelp') {
        setShortcutsOpen((prev) => !prev);
      } else if (action.type === 'closeHelp') {
        setShortcutsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const fleet = useMemo(() => buildDefaultFleetState(scenario), [scenario]);

  const handleSelectTenant = (nextTenantId: string) => {
    setSelectedTenantId(nextTenantId);
    const preset = DEFAULT_TENANTS.find((item) => item.tenantId === nextTenantId);
    if (preset) {
      setWorkloadProfile(preset.workloadProfile);
      setFuelLimit(preset.fuelLimit);
      setInitialPages(preset.initialPages);
      setMaxPages(preset.maxPages);
      setGrowDelta(0);
      setProbeOffsetBytes(null);
      setRequestedCapabilities([...preset.defaultCapabilities]);
    }
  };

  const handleSelectScenario = (nextScenario: 'normal' | 'rogue-loop' | 'oob-escape') => {
    setScenario(nextScenario);
    if (nextScenario === 'rogue-loop') {
      setSelectedTenantId('tenant-07-rogue-cpu');
    } else if (nextScenario === 'oob-escape') {
      setSelectedTenantId('tenant-08-oob-probe');
    } else {
      setSelectedTenantId('tenant-01-auth-jwt');
    }
  };

  const execution = useMemo(
    () =>
      executeSandbox({
        tenantId: selectedTenantId,
        workloadProfile,
        fuelLimit,
        epochQuantumUs,
        initialPages,
        maxPages,
        requestedGrowPages: growDelta,
        probeOffsetBytes,
        grantedCapabilities: requestedCapabilities,
      }),
    [
      selectedTenantId,
      workloadProfile,
      fuelLimit,
      epochQuantumUs,
      initialPages,
      maxPages,
      growDelta,
      probeOffsetBytes,
      requestedCapabilities,
    ]
  );

  const policy = useMemo(
    () => evaluateCapabilities(selectedTenantId, requestedCapabilities),
    [selectedTenantId, requestedCapabilities]
  );

  const baselineBench = useMemo(() => runColdStartBenchmark(64, 256, true), []);
  const wasiP50 = baselineBench.runtimes[0]?.coldStartP50Ms ?? 0.2;

  const flaredCount = fleet.filter((f) => f.execution.memoryReport.guardBarrierFlared).length;
  const preemptedCount = fleet.filter((f) => f.execution.preempted).length;

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="header-inner">
          <div className="brand-cluster">
            <div className="brand-mark" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <polygon
                  points="12,2 21,7 21,17 12,22 3,17 3,7"
                  stroke="#1d4ed8"
                  strokeWidth="1.8"
                  fill="#ffffff"
                />
                <polygon
                  points="12,6 17,9 17,15 12,18 7,15 7,9"
                  stroke="#059669"
                  strokeWidth="1.5"
                  fill="#eff6ff"
                />
                <circle cx="12" cy="12" r="2.2" fill="#1d4ed8" />
              </svg>
            </div>
            <div className="brand-text">
              <div className="brand-title-row">
                <h1 className="brand-title">{t.brandTitle}</h1>
                <span className="brand-version">v3.0</span>
              </div>
              <p className="brand-subtitle">{t.brandSubtitle}</p>
            </div>
          </div>

          <div className="header-controls">
            <span className="spec-pill">{t.wasiBadge}</span>
            <span className="policy-pill">{t.porcelainTag}</span>
            <button
              type="button"
              className={`shortcut-trigger ${shortcutsOpen ? 'active' : ''}`}
              onClick={() => setShortcutsOpen((prev) => !prev)}
              aria-expanded={shortcutsOpen}
              aria-label={t.shortcuts.title}
              title="?"
            >
              {t.shortcuts.triggerLabel}
            </button>
            <div className="locale-toggle" role="group" aria-label="Language switch">
              <button
                type="button"
                className={`locale-btn ${locale === 'en' ? 'active' : ''}`}
                onClick={() => setLocale('en')}
              >
                EN
              </button>
              <button
                type="button"
                className={`locale-btn ${locale === 'vi' ? 'active' : ''}`}
                onClick={() => setLocale('vi')}
              >
                VI
              </button>
            </div>
          </div>
        </div>

        <nav className="nav-rail" aria-label="Sandbox modules">
          <div className="nav-rail-inner">
            {TAB_ORDER.map((tabId) => (
              <button
                key={tabId}
                type="button"
                className={`tab-btn ${activeTab === tabId ? 'active' : ''}`}
                onClick={() => setActiveTab(tabId)}
              >
                <span className="tab-num">{t.tabs[tabId].num}</span>
                <span>{t.tabs[tabId].label}</span>
              </button>
            ))}
          </div>
        </nav>
      </header>

      <main className="main-container">
        <section className="kpi-strip" aria-label="Key telemetry indicators">
          <div className="kpi-tile">
            <div className="kpi-label">{t.kpi.activeVaults}</div>
            <div className="kpi-value cobalt">{fleet.length} / 8</div>
            <div className="kpi-sub">
              {preemptedCount} preempt · {flaredCount} OOB trap
            </div>
          </div>
          <div className="kpi-tile emerald">
            <div className="kpi-label">{t.kpi.pageUnit}</div>
            <div className="kpi-value">64 KiB / PROT_NONE</div>
            <div className="kpi-sub">Wasm Linear Page + Hardware Trap</div>
          </div>
          <div className="kpi-tile emerald">
            <div className="kpi-label">{t.kpi.coldStartTarget}</div>
            <div className="kpi-value emerald">{wasiP50.toFixed(3)} ms</div>
            <div className="kpi-sub">
              {baselineBench.wasiSpeedupVsContainer.toFixed(0)}x vs OCI Container
            </div>
          </div>
          <div className="kpi-tile amber">
            <div className="kpi-label">{t.kpi.guardBoundary}</div>
            <div className="kpi-value">4 GiB Static</div>
            <div className="kpi-sub">2 GiB Cranelift Guard Region</div>
          </div>
          <div className="kpi-tile crimson">
            <div className="kpi-label">{t.kpi.zeroLeak}</div>
            <div className="kpi-value emerald">0 BYTES</div>
            <div className="kpi-sub">Shared-Nothing WIT ABI</div>
          </div>
        </section>

        <Suspense fallback={<div className="porcelain-loader">LOADING MODULE...</div>}>
          {activeTab === 'vault' && (
            <TabVaultOverview
              fleet={fleet}
              selectedTenantId={selectedTenantId}
              scenario={scenario}
              cameraPreset={cameraPreset}
              orbitPaused={orbitPaused}
              cameraResetToken={cameraResetToken}
              onCameraPresetChange={setCameraPreset}
              onToggleOrbitPaused={() => setOrbitPaused((prev) => !prev)}
              onSelectTenant={handleSelectTenant}
              onSelectScenario={handleSelectScenario}
              t={t}
            />
          )}
          {activeTab === 'fuel' && (
            <TabFuelMemory
              tenantId={selectedTenantId}
              workloadProfile={workloadProfile}
              fuelLimit={fuelLimit}
              epochQuantumUs={epochQuantumUs}
              initialPages={initialPages}
              maxPages={maxPages}
              growDelta={growDelta}
              probeOffsetBytes={probeOffsetBytes}
              execution={execution}
              onTenantChange={handleSelectTenant}
              onWorkloadChange={setWorkloadProfile}
              onFuelLimitChange={setFuelLimit}
              onEpochChange={setEpochQuantumUs}
              onInitialPagesChange={(val) => {
                setInitialPages(val);
                if (maxPages < val) setMaxPages(val);
              }}
              onMaxPagesChange={setMaxPages}
              onGrowDeltaChange={setGrowDelta}
              onProbeOffsetChange={setProbeOffsetBytes}
              t={t}
            />
          )}
          {activeTab === 'wit' && (
            <TabWitCapabilities
              tenantId={selectedTenantId}
              requestedCapabilities={requestedCapabilities}
              policy={policy}
              auditCalls={execution.capabilityAudit}
              onTenantChange={handleSelectTenant}
              onCapabilitiesChange={setRequestedCapabilities}
              t={t}
            />
          )}
          {activeTab === 'coldstart' && (
            <TabColdStartExport
              tenantId={selectedTenantId}
              fuelLimit={fuelLimit}
              epochQuantumUs={epochQuantumUs}
              initialPages={initialPages}
              maxPages={maxPages}
              requestedCapabilities={requestedCapabilities}
              t={t}
            />
          )}
        </Suspense>
      </main>

      <footer className="app-footer">{t.footerNote}</footer>

      {shortcutsOpen && (
        <aside className="shortcut-popover" role="dialog" aria-label={t.shortcuts.title}>
          <div className="shortcut-popover-head">
            <span className="shortcut-popover-title">{t.shortcuts.title}</span>
            <button
              type="button"
              className="shortcut-close-btn"
              onClick={() => setShortcutsOpen(false)}
            >
              {t.shortcuts.closeLabel}
            </button>
          </div>
          <div className="shortcut-list">
            <div className="shortcut-row">
              <span>{t.shortcuts.tabsDesc}</span>
              <kbd className="kbd-chip">1-4</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcuts.spaceDesc}</span>
              <kbd className="kbd-chip">Space</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcuts.resetDesc}</span>
              <kbd className="kbd-chip">R</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcuts.langDesc}</span>
              <kbd className="kbd-chip">L</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcuts.helpDesc}</span>
              <kbd className="kbd-chip">?</kbd>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
