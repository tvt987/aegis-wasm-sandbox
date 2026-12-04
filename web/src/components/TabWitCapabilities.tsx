import {
  DEFAULT_SAFE_CAPABILITIES,
  DEFAULT_TENANTS,
  WIT_CAPABILITY_CATALOG,
} from '../engine/sandboxEngine';
import type {
  CapabilityCallAudit,
  CapabilityEvaluationResponse,
} from '../engine/types';
import type { Translations } from '../i18n/translations';

interface TabWitCapabilitiesProps {
  tenantId: string;
  requestedCapabilities: string[];
  policy: CapabilityEvaluationResponse;
  auditCalls: CapabilityCallAudit[];
  onTenantChange: (tenantId: string) => void;
  onCapabilitiesChange: (caps: string[]) => void;
  t: Translations;
}

export default function TabWitCapabilities({
  tenantId,
  requestedCapabilities,
  policy,
  auditCalls,
  onTenantChange,
  onCapabilitiesChange,
  t,
}: TabWitCapabilitiesProps) {
  const requestedSet = new Set(requestedCapabilities.map((c) => c.toLowerCase()));

  const toggleInterface = (interfaceId: string) => {
    const key = interfaceId.toLowerCase();
    if (requestedSet.has(key)) {
      onCapabilitiesChange(
        requestedCapabilities.filter((c) => c.toLowerCase() !== key)
      );
    } else {
      onCapabilitiesChange([...requestedCapabilities, interfaceId]);
    }
  };

  const applyPresetMinimal = () => {
    onCapabilitiesChange([]);
  };

  const applyPresetStandard = () => {
    onCapabilitiesChange([...DEFAULT_SAFE_CAPABILITIES]);
  };

  const applyPresetHostile = () => {
    onCapabilitiesChange([
      'wasi:http/outgoing-handler@0.2.0',
      'wasi:filesystem/preopens@0.2.0',
      'wasi:sockets/tcp@0.2.0',
      'host:proc/exec-syscall@0.0.0',
      'host:mem/cross-tenant-ipc@0.0.0',
    ]);
  };

  const gradeBadgeClass =
    policy.attackSurfaceGrade === 'A+' || policy.attackSurfaceGrade === 'A'
      ? 'emerald'
      : policy.attackSurfaceGrade === 'B'
        ? 'amber'
        : 'crimson';

  return (
    <div className="stack-col">
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">{t.wit.policyTitle}</h2>
            <p className="card-subtitle">{t.wit.policySub}</p>
          </div>
          <div className="btn-group">
            <button
              type="button"
              className="btn btn-emerald btn-mono"
              onClick={applyPresetMinimal}
            >
              {t.wit.presetMinimal}
            </button>
            <button
              type="button"
              className="btn btn-mono"
              onClick={applyPresetStandard}
            >
              {t.wit.presetStandard}
            </button>
            <button
              type="button"
              className="btn btn-crimson btn-mono"
              onClick={applyPresetHostile}
            >
              {t.wit.presetHostileProbe}
            </button>
          </div>
        </div>

        <div className="card-body">
          <div className="two-col-grid" style={{ marginBottom: 16 }}>
            <div className="field-group">
              <label className="field-label" htmlFor="wit-tenant-select">
                {t.wit.tenantSelect}
              </label>
              <select
                id="wit-tenant-select"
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

            <div className="inspector-grid">
              <div className="metric-box">
                <div className="metric-box-label">{t.wit.scoreLabel}</div>
                <div className="metric-box-val" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span>{policy.isolationScore} / 100</span>
                  <span className={`status-badge ${gradeBadgeClass}`}>
                    {t.wit.gradeLabel}: {policy.attackSurfaceGrade}
                  </span>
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
                    (c) => c.interfaceId.toLowerCase() === item.interfaceId.toLowerCase()
                  );
                  const isHardBlocked = spec?.hardBlockedInMultiTenant ?? item.hardBlocked;
                  const verdictBadge = item.granted
                    ? 'emerald'
                    : item.verdict === 'HardBlockedViolation' || item.verdict === 'DeniedUnknownInterface'
                      ? 'crimson'
                      : isHardBlocked
                        ? 'crimson'
                        : 'neutral';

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
                            className={`btn btn-mono ${item.requested ? 'btn-crimson active' : 'btn-crimson'}`}
                            onClick={() => toggleInterface(item.interfaceId)}
                          >
                            {item.requested ? t.wit.btnClearProbe : t.wit.btnProbeBlocked}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={`btn btn-mono ${item.granted ? 'btn-primary' : ''}`}
                            onClick={() => toggleInterface(item.interfaceId)}
                          >
                            {item.granted ? t.wit.btnRevoke : t.wit.btnGrant}
                          </button>
                        )}
                      </td>
                      <td>
                        <span className={`status-badge ${verdictBadge}`}>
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

      <div className="two-col-grid">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">{t.wit.egressTitle}</h3>
            <span className="status-badge cobalt">TLS 1.3 ONLY</span>
          </div>
          <div className="card-body">
            <div className="control-stack">
              {policy.egressAllowlist.map((origin) => (
                <div key={origin} className="metric-box">
                  <div className="metric-box-label">PINNED ALLOWLIST ORIGIN</div>
                  <div className="metric-box-val" style={{ color: 'var(--emerald)' }}>
                    {origin}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">{t.wit.auditTitle}</h3>
            <span className="status-badge neutral">{auditCalls.length} entries</span>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t.wit.colInterface}</th>
                  <th>ABI Op</th>
                  <th>{t.wit.colVerdict}</th>
                </tr>
              </thead>
              <tbody>
                {auditCalls.length === 0 ? (
                  <tr>
                    <td colSpan={3} style={{ color: 'var(--ink-muted)' }}>
                      {t.wit.auditEmpty}
                    </td>
                  </tr>
                ) : (
                  auditCalls.map((a, idx) => (
                    <tr key={`${a.interfaceId}-${idx}`}>
                      <td className="mono-cell">{a.interfaceId}</td>
                      <td className="mono-cell">{a.operation}</td>
                      <td>
                        <span
                          className={`status-badge ${
                            a.verdict === 'Allowed' ? 'emerald' : 'crimson'
                          }`}
                        >
                          {a.verdict.toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
