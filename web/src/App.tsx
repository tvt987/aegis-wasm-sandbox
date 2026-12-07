import {
  Suspense,
  lazy,
  startTransition,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_TENANTS,
  buildDefaultFleetState,
  computeCapabilityBitmap,
  evaluateCapabilities,
  executeSandbox,
  runColdStartBenchmark,
} from './engine/sandboxEngine';
import {
  HYPERVISOR_ACTIVITY_PHASES,
  createInitialDirectorState,
  getNextActivityPhase,
  selectActivityPhase,
  toggleAutoCycle,
  type HypervisorActivityPhaseId,
} from './engine/hypervisorActivityDirector';
import { WasmAudioFoleyEngine } from './engines/wasmAudioFoley';
import { WASM_GUIDED_TOUR_STOPS } from './engines/wasmGuidedTour';
import { resolveStudioShortcut } from './engine/wave9Runtime';
import type {
  FleetVaultRuntimeState,
  LightingAtmosphere,
  Locale,
} from './engine/types';
import { TRANSLATIONS, type PrimaryCameraPreset } from './i18n/translations';
import type { WorkbenchPanelId } from './components/WorkbenchDeep';

const HypervisorStage = lazy(() => import('./components/HypervisorStage'));
const WorkbenchDeep = lazy(() => import('./components/WorkbenchDeep'));
const ProjectDocsDrawer = lazy(() => import('./components/ProjectDocsDrawer'));

const PANEL_ORDER: readonly WorkbenchPanelId[] = ['fuel', 'wit', 'coldstart', 'export'];

export default function App() {
  const [locale, setLocale] = useState<Locale>('en');
  const [scenario, setScenario] = useState<'normal' | 'rogue-loop' | 'oob-escape'>('normal');
  const [selectedTenantId, setSelectedTenantId] = useState<string>('tenant-01-auth-jwt');
  const [directorState, setDirectorState] = useState(() =>
    createInitialDirectorState('cold-start', true),
  );

  const [cameraPreset, setCameraPreset] = useState<PrimaryCameraPreset>('corridor');
  const [atmosphere, setAtmosphere] = useState<LightingAtmosphere>('obsidian');
  const [cutawayEnabled, setCutawayEnabled] = useState<boolean>(false);
  const [orbitPaused, setOrbitPaused] = useState<boolean>(false);
  const [cameraResetToken, setCameraResetToken] = useState<number>(0);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [docsOpen, setDocsOpen] = useState<boolean>(false);
  const [tourActive, setTourActive] = useState<boolean>(false);
  const [tourStopIndex, setTourStopIndex] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const audioFoleyRef = useRef<WasmAudioFoleyEngine | null>(null);

  const [activePanel, setActivePanel] = useState<WorkbenchPanelId>('fuel');
  // Rule 5: Defer workbench-deep chunk strictly until after initial hero paint (T=0 <= 3 chunks!)
  const [workbenchReady, setWorkbenchReady] = useState<boolean>(false);

  // Selected chamber mutable parameters (synchronized live between 3D Corridor, Inspector, and Deep Workbench)
  const [workloadProfile, setWorkloadProfile] = useState<string>('jwt-edge-verify');
  const [fuelLimit, setFuelLimit] = useState<number>(DEFAULT_TENANTS[0].fuelLimit);
  const [epochQuantumUs, setEpochQuantumUs] = useState<number>(250);
  const [initialPages, setInitialPages] = useState<number>(DEFAULT_TENANTS[0].initialPages);
  const [maxPages, setMaxPages] = useState<number>(DEFAULT_TENANTS[0].maxPages);
  const [growDelta, setGrowDelta] = useState<number>(0);
  const [probeOffsetBytes, setProbeOffsetBytes] = useState<number | null>(null);
  const [requestedCapabilities, setRequestedCapabilities] = useState<string[]>([
    ...DEFAULT_TENANTS[0].defaultCapabilities,
  ]);

  const t = TRANSLATIONS[locale];

  // Opt-in procedural Web Audio hypervisor foley (creates ZERO AudioContext until Sound ON click!)
  useEffect(() => {
    const foley = new WasmAudioFoleyEngine();
    audioFoleyRef.current = foley;
    return () => {
      foley.dispose();
      audioFoleyRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioFoleyRef.current?.setExternalPause(docsOpen);
  }, [docsOpen]);

  useEffect(() => {
    let timerId = 0;
    const rafId = requestAnimationFrame(() => {
      timerId = window.setTimeout(() => {
        startTransition(() => {
          setWorkbenchReady(true);
        });
      }, 160);
    });
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (docsOpen) {
        if (e.key === 'Escape') {
          setDocsOpen(false);
        }
        return;
      }
      const action = resolveStudioShortcut(e);
      if (!action) return;
      if (action.type === 'tab') {
        startTransition(() => setActivePanel(PANEL_ORDER[action.index]));
      } else if (action.type === 'togglePause') {
        e.preventDefault();
        setOrbitPaused((prev) => !prev);
      } else if (action.type === 'resetCamera') {
        setCameraPreset('corridor');
        setCutawayEnabled(false);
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
  }, [docsOpen]);

  // Wave 19G: Defer non-urgent Wasm simulation/fleet recomputations so slider & button INP stays <16ms
  const deferredScenario = useDeferredValue(scenario);
  const deferredTenantId = useDeferredValue(selectedTenantId);
  const deferredWorkloadProfile = useDeferredValue(workloadProfile);
  const deferredFuelLimit = useDeferredValue(fuelLimit);
  const deferredEpochQuantumUs = useDeferredValue(epochQuantumUs);
  const deferredInitialPages = useDeferredValue(initialPages);
  const deferredMaxPages = useDeferredValue(maxPages);
  const deferredGrowDelta = useDeferredValue(growDelta);
  const deferredProbeOffsetBytes = useDeferredValue(probeOffsetBytes);
  const deferredRequestedCapabilities = useDeferredValue(requestedCapabilities);

  const baseFleet = useMemo(() => buildDefaultFleetState(deferredScenario), [deferredScenario]);

  const handleSelectTenant = (nextTenantId: string) => {
    audioFoleyRef.current?.playCapabilityPing();
    startTransition(() => {
      setSelectedTenantId(nextTenantId);
      const preset = DEFAULT_TENANTS.find((item) => item.tenantId === nextTenantId);
      if (preset) {
        let profile = preset.workloadProfile;
        if (scenario === 'normal' && (preset.tenantId === 'tenant-07-rogue-cpu' || preset.tenantId === 'tenant-08-oob-probe')) {
          profile = preset.tenantId === 'tenant-07-rogue-cpu' ? 'jwt-edge-verify' : 'ab-feature-router';
        } else if (scenario === 'rogue-loop' && preset.tenantId === 'tenant-08-oob-probe') {
          profile = 'ab-feature-router';
        } else if (scenario === 'oob-escape' && preset.tenantId === 'tenant-07-rogue-cpu') {
          profile = 'jwt-edge-verify';
        }
        setWorkloadProfile(profile);
        setFuelLimit(preset.fuelLimit);
        setInitialPages(preset.initialPages);
        setMaxPages(preset.maxPages);
        setGrowDelta(0);
        setProbeOffsetBytes(null);
        setRequestedCapabilities([...preset.defaultCapabilities]);
      }
    });
  };

  const handleSelectScenario = (nextScenario: 'normal' | 'rogue-loop' | 'oob-escape') => {
    startTransition(() => {
      setScenario(nextScenario);
      const nextTenantId =
        nextScenario === 'rogue-loop'
          ? 'tenant-07-rogue-cpu'
          : nextScenario === 'oob-escape'
            ? 'tenant-08-oob-probe'
            : 'tenant-01-auth-jwt';
      setSelectedTenantId(nextTenantId);
      const preset = DEFAULT_TENANTS.find((item) => item.tenantId === nextTenantId);
      if (preset) {
        const profile =
          nextScenario === 'rogue-loop'
            ? 'rogue-infinite-loop'
            : nextScenario === 'oob-escape'
              ? 'oob-buffer-escape'
              : 'jwt-edge-verify';
        setWorkloadProfile(profile);
        setFuelLimit(nextScenario === 'rogue-loop' ? 42_000 : preset.fuelLimit);
        setInitialPages(preset.initialPages);
        setMaxPages(preset.maxPages);
        setGrowDelta(0);
        setProbeOffsetBytes(null);
        setRequestedCapabilities([...preset.defaultCapabilities]);
      }
    });
  };

  const handleSelectLivingPhase = (nextPhase: HypervisorActivityPhaseId) => {
    audioFoleyRef.current?.triggerPhaseCue(nextPhase);
    startTransition(() => {
      setDirectorState((prev) => selectActivityPhase(prev, nextPhase));
      const phaseSpec = HYPERVISOR_ACTIVITY_PHASES[nextPhase];
      handleSelectScenario(phaseSpec.linkedScenario);
    });
  };

  const handleToggleLivingAutoCycle = () => {
    setDirectorState((prev) => toggleAutoCycle(prev));
  };

  const handleTourStateChange = (active: boolean, stopIndex: number) => {
    setTourActive(active);
    setTourStopIndex(stopIndex);
    if (active) {
      const stop = WASM_GUIDED_TOUR_STOPS[stopIndex] ?? WASM_GUIDED_TOUR_STOPS[0];
      audioFoleyRef.current?.triggerPhaseCue(stop.linkedPhase);
      startTransition(() => {
        setDirectorState((prev) => selectActivityPhase(prev, stop.linkedPhase));
        handleSelectScenario(HYPERVISOR_ACTIVITY_PHASES[stop.linkedPhase].linkedScenario);
      });
    }
  };

  const handleToggleSound = () => {
    const foley = audioFoleyRef.current;
    if (!foley) return;
    const nextEnabled = foley.toggle();
    setSoundEnabled(nextEnabled);
  };

  // Auto-cycle Living World phases on a lightweight interval (zero rAF setState!)
  useEffect(() => {
    if (!directorState.autoCycle || orbitPaused || tourActive) return;
    const durationMs = Math.round(
      HYPERVISOR_ACTIVITY_PHASES[directorState.activePhase].durationSec * 1000,
    );
    const timerId = window.setTimeout(() => {
      const nextPhase = getNextActivityPhase(directorState.activePhase);
      audioFoleyRef.current?.triggerPhaseCue(nextPhase);
      startTransition(() => {
        setDirectorState((prev) => ({
          ...prev,
          activePhase: nextPhase,
          phaseElapsedSec: 0,
          transitionCount: prev.transitionCount + 1,
        }));
        handleSelectScenario(HYPERVISOR_ACTIVITY_PHASES[nextPhase].linkedScenario);
      });
    }, durationMs);
    return () => window.clearTimeout(timerId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [directorState.autoCycle, directorState.activePhase, orbitPaused, tourActive]);

  const handleToggleCutaway = () => {
    setCutawayEnabled((prev) => {
      const next = !prev;
      setCameraPreset(next ? 'macro' : 'corridor');
      return next;
    });
  };

  const execution = useMemo(
    () =>
      executeSandbox({
        tenantId: deferredTenantId,
        workloadProfile: deferredWorkloadProfile,
        fuelLimit: deferredFuelLimit,
        epochQuantumUs: deferredEpochQuantumUs,
        initialPages: deferredInitialPages,
        maxPages: deferredMaxPages,
        requestedGrowPages: deferredGrowDelta,
        probeOffsetBytes: deferredProbeOffsetBytes,
        grantedCapabilities: deferredRequestedCapabilities,
      }),
    [
      deferredTenantId,
      deferredWorkloadProfile,
      deferredFuelLimit,
      deferredEpochQuantumUs,
      deferredInitialPages,
      deferredMaxPages,
      deferredGrowDelta,
      deferredProbeOffsetBytes,
      deferredRequestedCapabilities,
    ],
  );

  const policy = useMemo(
    () => evaluateCapabilities(deferredTenantId, deferredRequestedCapabilities),
    [deferredTenantId, deferredRequestedCapabilities],
  );

  const bitmap = useMemo(
    () => computeCapabilityBitmap(deferredRequestedCapabilities),
    [deferredRequestedCapabilities],
  );

  // Merge live user mutations of selected chamber right into the 3D fleet!
  const liveFleet: FleetVaultRuntimeState[] = useMemo(
    () =>
      baseFleet.map((item) =>
        item.descriptor.tenantId === deferredTenantId
          ? { descriptor: item.descriptor, execution, policy }
          : item,
      ),
    [baseFleet, deferredTenantId, execution, policy],
  );

  const baselineBench = useMemo(() => runColdStartBenchmark(64, 256, true), []);
  const wasiP50 = baselineBench.runtimes[0]?.coldStartP50Ms ?? 0.199;

  const selectedDescriptor =
    DEFAULT_TENANTS.find((d) => d.tenantId === selectedTenantId) ?? DEFAULT_TENANTS[0];
  const selectedIndex = Math.max(
    0,
    DEFAULT_TENANTS.findIndex((d) => d.tenantId === selectedTenantId),
  );

  const leftBank = liveFleet.slice(0, 4);
  const rightBank = liveFleet.slice(4, 8);

  const handleQuickGrow = () => {
    audioFoleyRef.current?.playColdStartSpawnBurst();
    startTransition(() => {
      setGrowDelta((prev) => {
        const next = prev + 2;
        return initialPages + next <= maxPages ? next : prev;
      });
    });
  };

  const handleQuickRogue = () => {
    audioFoleyRef.current?.playFuelExhaustionHaltChime();
    startTransition(() => {
      setWorkloadProfile('rogue-infinite-loop');
      setFuelLimit(38_000);
      setProbeOffsetBytes(null);
    });
  };

  const handleQuickOob = () => {
    audioFoleyRef.current?.playGuardTrapChime();
    startTransition(() => {
      setWorkloadProfile('oob-buffer-escape');
      setProbeOffsetBytes(execution.memoryReport.allocatedBytes + 4_096);
    });
  };

  const handleQuickReset = () => {
    audioFoleyRef.current?.playColdStartSpawnBurst();
    const preset = selectedDescriptor;
    startTransition(() => {
      setWorkloadProfile('jwt-edge-verify');
      setFuelLimit(preset.fuelLimit);
      setInitialPages(preset.initialPages);
      setMaxPages(preset.maxPages);
      setGrowDelta(0);
      setProbeOffsetBytes(null);
      setRequestedCapabilities([
        'wasi:clocks/monotonic-clock@0.2.0',
        'wasi:clocks/wall-clock@0.2.0',
        'wasi:logging/logging@0.2.0',
      ]);
    });
  };

  const handleJumpWorkbench = (panel: WorkbenchPanelId) => {
    setActivePanel(panel);
    setWorkbenchReady(true);
    window.setTimeout(() => {
      document
        .getElementById('workbench-deep')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 30);
  };

  return (
    <div className="app-shell">
      {/* Compact 52px Architectural Masthead */}
      <header className="studio-masthead">
        <div className="masthead-inner">
          <div className="brand-cluster">
            <div className="brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <polygon
                  points="12,2 21,7 21,17 12,22 3,17 3,7"
                  stroke="#38bdf8"
                  strokeWidth="1.8"
                  fill="rgba(37, 99, 235, 0.2)"
                />
                <polygon
                  points="12,6.5 16.8,9.2 16.8,14.8 12,17.5 7.2,14.8 7.2,9.2"
                  stroke="#fbbf24"
                  strokeWidth="1.5"
                  fill="none"
                />
                <circle cx="12" cy="12" r="2.1" fill="#38bdf8" />
              </svg>
            </div>
            <div className="brand-meta">
              <h1 className="brand-title">{t.brandTitle}</h1>
              <span className="tele-chip cobalt">{t.wasiBadge}</span>
              <p className="brand-subtitle">{t.brandSubtitle}</p>
            </div>
          </div>

          <div className="masthead-telemetry" aria-label="Live runtime summary">
            <span className="tele-chip">{t.masthead.isolates}</span>
            <span className="tele-chip emerald">{t.masthead.zeroLeak}</span>
            <span className="tele-chip amber">
              {wasiP50.toFixed(3)} ms {t.masthead.coldStart}
            </span>
            <span className="tele-chip">{t.runtimeModeBadge}</span>
          </div>

          <div className="masthead-actions">
            <button
              type="button"
              data-testid="project-docs-launcher"
              className={`docs-launcher-btn ${docsOpen ? 'active' : ''}`}
              onClick={() => {
                setShortcutsOpen(false);
                setDocsOpen((prev) => !prev);
              }}
              aria-expanded={docsOpen}
              aria-label={locale === 'vi' ? 'Mở Tài Liệu Dự Án' : 'Open Project Docs & Tech'}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5v-13Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M8 7.5h8M8 12h8M8 16.5h5"
                  stroke="#34d399"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
              <span>{locale === 'vi' ? 'Tài Liệu' : 'Docs & Tech'}</span>
            </button>
            <button
              type="button"
              className={`btn ${shortcutsOpen ? 'active' : ''}`}
              onClick={() => setShortcutsOpen((prev) => !prev)}
              aria-expanded={shortcutsOpen}
              aria-label={t.shortcuts.title}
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
      </header>

      <main>
        {/* Above-the-Fold Archetype A4 Split Hero: Persistent 3D Corridor + Compact 340px Inspector */}
        <div className="hero-workspace">
          <Suspense
            fallback={
              <div className="stage-shell" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span className="tele-chip cobalt">INITIALIZING 3D HYPERVISOR CORRIDOR...</span>
              </div>
            }
          >
            <HypervisorStage
              fleet={liveFleet}
              selectedTenantId={selectedTenantId}
              scenario={scenario}
              locale={locale}
              livingPhase={directorState.activePhase}
              livingAutoCycle={directorState.autoCycle}
              tourActive={tourActive}
              tourStopIndex={tourStopIndex}
              soundEnabled={soundEnabled}
              cameraPreset={cameraPreset}
              atmosphere={atmosphere}
              cutawayEnabled={cutawayEnabled}
              orbitPaused={orbitPaused}
              cameraResetToken={cameraResetToken}
              onSelectTenant={handleSelectTenant}
              onSelectScenario={handleSelectScenario}
              onSelectLivingPhase={handleSelectLivingPhase}
              onToggleLivingAutoCycle={handleToggleLivingAutoCycle}
              onTourStateChange={handleTourStateChange}
              onToggleSound={handleToggleSound}
              onCameraPresetChange={setCameraPreset}
              onAtmosphereChange={setAtmosphere}
              onToggleCutaway={handleToggleCutaway}
              onToggleOrbitPaused={() => setOrbitPaused((prev) => !prev)}
              t={t}
            />
          </Suspense>

          {/* Compact 340px Chamber Telemetry & 2x4 Rack Inspector */}
          <aside className="inspector-rail" aria-label={t.inspector.title}>
            <div className="inspector-head">
              <div>
                <div className="inspector-eyebrow">
                  {t.inspector.title} · T0{selectedIndex + 1}
                </div>
                <h2 className="inspector-tenant-name">{selectedDescriptor.label}</h2>
              </div>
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

            {/* Direct 1-Click Chamber Mutators */}
            <div className="inspector-actions-grid">
              <button type="button" className="action-btn cobalt" onClick={handleQuickGrow}>
                {t.inspector.btnGrow}
              </button>
              <button type="button" className="action-btn amber" onClick={handleQuickRogue}>
                {t.inspector.btnRogue}
              </button>
              <button type="button" className="action-btn crimson" onClick={handleQuickOob}>
                {t.inspector.btnOob}
              </button>
              <button type="button" className="action-btn" onClick={handleQuickReset}>
                {t.inspector.btnReset}
              </button>
            </div>

            {/* 4-Cell Live Telemetry Readout */}
            <div className="tele-grid-2">
              <div className="tele-card">
                <div className="tele-card-label">{t.inspector.linearMem}</div>
                <div className="tele-card-val cobalt">
                  {execution.memoryReport.currentPages}/{execution.memoryReport.maxPages}p ·{' '}
                  {Math.round(execution.memoryReport.allocatedBytes / 1024)} KiB
                </div>
              </div>
              <div className="tele-card">
                <div className="tele-card-label">{t.inspector.fuelBudget}</div>
                <div
                  className={`tele-card-val ${
                    execution.preempted ? 'amber' : 'emerald'
                  }`}
                >
                  {execution.fuelRemaining.toLocaleString('en-US')} /{' '}
                  {execution.fuelLimit.toLocaleString('en-US')}
                </div>
              </div>
              <div className="tele-card">
                <div className="tele-card-label">{t.inspector.guardFence}</div>
                <div
                  className={`tele-card-val ${
                    execution.memoryReport.guardBarrierFlared ? 'crimson' : 'emerald'
                  }`}
                >
                  {execution.memoryReport.guardBarrierFlared
                    ? t.inspector.guardTrapped
                    : t.inspector.guardArmed}
                </div>
              </div>
              <div className="tele-card">
                <div className="tele-card-label">{t.inspector.witBitmap}</div>
                <div className="tele-card-val cobalt">
                  {bitmap.grantedMaskHex} · {policy.attackSurfaceGrade}
                </div>
              </div>
            </div>

            {/* 2x4 Corridor Chamber Bank Selector */}
            <div className="bank-section">
              <div className="bank-title">{t.inspector.bankTitle}</div>
              <div className="bank-columns">
                <div className="bank-col">
                  <div className="bank-col-label">{t.inspector.leftBank}</div>
                  {leftBank.map((item, idx) => {
                    const isTrapped = item.execution.memoryReport.guardBarrierFlared;
                    const isPreempt = item.execution.preempted;
                    const dotClass = isTrapped ? 'trapped' : isPreempt ? 'preempted' : '';
                    return (
                      <button
                        key={item.descriptor.tenantId}
                        type="button"
                        className={`chamber-tile ${
                          selectedTenantId === item.descriptor.tenantId ? 'selected' : ''
                        }`}
                        onClick={() => handleSelectTenant(item.descriptor.tenantId)}
                      >
                        <div className="chamber-tile-top">
                          <span className="chamber-code">T0{idx + 1}</span>
                          <span className={`chamber-dot ${dotClass}`} />
                        </div>
                        <div className="chamber-name">{item.descriptor.label}</div>
                        <div className="chamber-pages">
                          {item.execution.memoryReport.currentPages}p ·{' '}
                          {Math.round(100 - item.execution.fuelUtilizationPercent)}% gas
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="bank-col">
                  <div className="bank-col-label">{t.inspector.rightBank}</div>
                  {rightBank.map((item, idx) => {
                    const isTrapped = item.execution.memoryReport.guardBarrierFlared;
                    const isPreempt = item.execution.preempted;
                    const dotClass = isTrapped ? 'trapped' : isPreempt ? 'preempted' : '';
                    return (
                      <button
                        key={item.descriptor.tenantId}
                        type="button"
                        className={`chamber-tile ${
                          selectedTenantId === item.descriptor.tenantId ? 'selected' : ''
                        }`}
                        onClick={() => handleSelectTenant(item.descriptor.tenantId)}
                      >
                        <div className="chamber-tile-top">
                          <span className="chamber-code">T0{idx + 5}</span>
                          <span className={`chamber-dot ${dotClass}`} />
                        </div>
                        <div className="chamber-name">{item.descriptor.label}</div>
                        <div className="chamber-pages">
                          {item.execution.memoryReport.currentPages}p ·{' '}
                          {Math.round(100 - item.execution.fuelUtilizationPercent)}% gas
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="jump-workbench-btn"
              onClick={() => handleJumpWorkbench('wit')}
            >
              {t.inspector.jumpWorkbench} -&gt; {t.workbench.panelWit}
            </button>
          </aside>
        </div>

        {/* Below-the-Fold Consolidated Deep Engineering Workbench (ONE lazy chunk deferred post-hero) */}
        {workbenchReady ? (
          <Suspense fallback={<div className="workbench-loader">{t.workbench.loading}</div>}>
            <WorkbenchDeep
              activePanel={activePanel}
              onPanelChange={setActivePanel}
              tenantId={selectedTenantId}
              workloadProfile={workloadProfile}
              fuelLimit={fuelLimit}
              epochQuantumUs={epochQuantumUs}
              initialPages={initialPages}
              maxPages={maxPages}
              growDelta={growDelta}
              probeOffsetBytes={probeOffsetBytes}
              requestedCapabilities={requestedCapabilities}
              execution={execution}
              policy={policy}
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
              onCapabilitiesChange={setRequestedCapabilities}
              t={t}
            />
          </Suspense>
        ) : (
          <div className="workbench-section">
            <div className="workbench-loader">{t.workbench.loading}</div>
          </div>
        )}
      </main>

      <footer className="app-footer">{t.footerNote}</footer>

      {shortcutsOpen && (
        <aside className="shortcut-popover" role="dialog" aria-label={t.shortcuts.title}>
          <div className="shortcut-popover-head">
            <span className="shortcut-popover-title">{t.shortcuts.title}</span>
            <button
              type="button"
              className="btn"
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
      {(workbenchReady || docsOpen) && (
        <Suspense fallback={null}>
          <ProjectDocsDrawer
            open={docsOpen}
            onClose={() => setDocsOpen(false)}
            locale={locale}
          />
        </Suspense>
      )}
    </div>
  );
}
