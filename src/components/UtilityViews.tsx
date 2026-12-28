import React, { useMemo, useRef, useState } from 'react';
import {
  PINNED_WS2_R8,
  PlaceId,
  ProfileRecord,
  WorkbenchStaticData,
  WorkbenchStore,
} from '../types/workbench';
import {
  downloadJsonFile,
  evaluateAdminRulesWithCore,
  getActiveUserDraft,
  getPlaceMeta,
  shortHash,
} from '../utils/workbenchLogic';
import {
  buildFrameworkColorMap,
  DEFAULT_FRAMEWORK_COLOR,
  resolveFrameworkName,
} from '../utils/catalogVisuals';
import { Icon, PageHeader } from './UiPrimitives';

interface UtilityViewsProps {
  utility: 'profiles' | 'diagnostics' | 'reports';
  store: WorkbenchStore;
  staticData: WorkbenchStaticData;
  returnPlace: PlaceId;
  onReturn: () => void;
  onApplyProfile: (profile: ProfileRecord) => void;
  onSaveCurrentAsProfile: (name: string, description: string) => void;
  onImportProfile: (file: File) => void;
  onNotify: (msg: string) => void;
}

export const UtilityViews: React.FC<UtilityViewsProps> = ({
  utility,
  store,
  staticData,
  returnPlace,
  onReturn,
  onApplyProfile,
  onSaveCurrentAsProfile,
  onImportProfile,
  onNotify,
}) => {
  const returnMeta = getPlaceMeta(store.role, returnPlace);
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileDesc, setNewProfileDesc] = useState('');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [diagLog, setDiagLog] = useState<string | null>(null);
  const [reportTab, setReportTab] = useState<
    'overview' | 'pinned' | 'admin' | 'enterprise' | 'individual' | 'evaluation'
  >('overview');
  const profileFileRef = useRef<HTMLInputElement>(null);

  const frameworkColors = useMemo(
    () => buildFrameworkColorMap(staticData.frameworks),
    [staticData.frameworks]
  );

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`Copied ${label} to clipboard.`);
    } catch {
      onNotify('Copy unavailable in this browser context.');
    }
  };

  const ReturnButton = (
    <button
      type="button"
      onClick={onReturn}
      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-light-primary cursor-pointer"
    >
      <Icon name="arrow_back" size="xs" />
      <span>Return to {returnMeta.label}</span>
    </button>
  );

  // =========================================================================
  // UTILITY 1: PROFILES
  // =========================================================================
  if (utility === 'profiles') {
    const activeUserDraft = getActiveUserDraft(store);

    return (
      <div className="flex flex-col gap-4 min-w-0">
        <input
          ref={profileFileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              onImportProfile(f);
              e.target.value = '';
            }
          }}
        />

        <PageHeader
          icon="wb:profiles"
          title="Profile library"
          hint="No external Profile source is connected in WS2 r8. Local examples reproduce recorded WS2 r8 selections using real Catalog hashes."
          status={
            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {store.profiles.length} local {store.profiles.length === 1 ? 'profile' : 'profiles'} · browser-only
            </span>
          }
          actions={
            <>
              {ReturnButton}
              <button
                type="button"
                onClick={() => profileFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-label text-label-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <Icon name="upload" size="xs" />
                <span>Import Profile JSON</span>
              </button>
            </>
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {store.profiles.map((prof) => {
            const readableClis = prof.clients
              .map((cid) => staticData.clients.find((c) => c.id === cid)?.name ?? cid)
              .join(', ');
            const baseEntries = Object.entries(prof.bases ?? {});
            return (
              <article
                key={prof.id}
                className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                      {prof.name}
                    </h2>
                    <span className="px-1.5 py-0.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                      {prof.builtIn ? 'Local example' : 'Custom'}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {prof.description}
                  </p>
                  <div className="pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant flex flex-col gap-1">
                    <span>
                      CLIs:{' '}
                      <strong className="font-medium text-light-on-surface dark:text-dark-on-surface">
                        {readableClis || 'None'}
                      </strong>
                    </span>
                    {baseEntries.length > 0 && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>Bases:</span>
                        {baseEntries.map(([cid, fwId]) => {
                          const fw = staticData.frameworks.find((f) => f.id === fwId);
                          const fwc = fw
                            ? frameworkColors.get(fw.id) ?? DEFAULT_FRAMEWORK_COLOR
                            : DEFAULT_FRAMEWORK_COLOR;
                          const cliShort =
                            staticData.clients.find((c) => c.id === cid)?.shortName ?? cid;
                          return (
                            <span
                              key={cid}
                              className={`inline-flex items-center gap-1 ${fwc.text}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${fwc.dot}`} />
                              <span>
                                {cliShort} → {resolveFrameworkName(fwId, staticData.frameworks)}
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    )}
                    <span>
                      Items: {prof.items.length} global
                      {prof.baseItems
                        ? ` · ${Object.values(prof.baseItems).reduce((s, arr) => s + arr.length, 0)} base`
                        : ''}
                      {' · '}Guides: {prof.guides}
                      {prof.scope ? ` · ${prof.scope} scope` : ''}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onApplyProfile(prof)}
                    className="px-3 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-sm font-medium hover:opacity-90 cursor-pointer"
                  >
                    Apply to setup
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadJsonFile(`profile-${prof.id}.json`, prof);
                      onNotify(`Exported Profile "${prof.name}".`);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                  >
                    <Icon name="download" size="xs" />
                    <span>Export JSON</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        <section className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Save current user setup as a Profile
            </h2>
            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {activeUserDraft.clients.length} CLI(s) · {Object.keys(activeUserDraft.bases).length} base(s) ·{' '}
              {activeUserDraft.items.length} global ·{' '}
              {activeUserDraft.clients.reduce((s, c) => s + (activeUserDraft.baseItems[c]?.length ?? 0), 0)} base items ·{' '}
              {activeUserDraft.scope} scope
            </span>
          </div>
          {activeUserDraft.clients.length === 0 && (
            <p className="font-body text-label-sm text-warning">
              No CLIs are currently selected in your setup. Choose at least one CLI before saving a reusable Profile.
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-2.5 items-center">
            <input
              type="text"
              value={newProfileName}
              onChange={(e) => {
                setNewProfileName(e.target.value);
                setProfileError(null);
              }}
              placeholder="Profile name (e.g., Superpowers TDD Setup)"
              className={`px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border font-body text-body-sm ${
                profileError
                  ? 'border-light-error dark:border-dark-error'
                  : 'border-light-outline dark:border-dark-outline'
              }`}
            />
            <input
              type="text"
              value={newProfileDesc}
              onChange={(e) => {
                setNewProfileDesc(e.target.value);
                setProfileError(null);
              }}
              placeholder="Short description of what this Profile configures"
              className="px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
            />
            <button
              type="button"
              onClick={() => {
                const trimmed = newProfileName.trim();
                if (!trimmed) {
                  setProfileError('Enter a Profile name before saving.');
                  return;
                }
                if (
                  store.profiles.some(
                    (p) => p.name.trim().toLowerCase() === trimmed.toLowerCase()
                  )
                ) {
                  setProfileError(`A Profile named "${trimmed}" already exists. Choose a different name.`);
                  return;
                }
                if (activeUserDraft.clients.length === 0) {
                  setProfileError('Select at least one CLI in your setup before saving a Profile.');
                  return;
                }
                setProfileError(null);
                onSaveCurrentAsProfile(
                  trimmed,
                  newProfileDesc.trim() || 'Saved from current Workbench setup.'
                );
                setNewProfileName('');
                setNewProfileDesc('');
              }}
              className="px-4 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
            >
              Save Profile
            </button>
          </div>
          {profileError && (
            <p className="font-body text-body-sm text-light-error dark:text-dark-error">
              {profileError}
            </p>
          )}
        </section>
      </div>
    );
  }

  // =========================================================================
  // UTILITY 2: DIAGNOSTICS (Real /api/input-identities & WS2 r8 pins)
  // =========================================================================
  if (utility === 'diagnostics') {
    const ids = PINNED_WS2_R8.identities;
    const scanSummary = PINNED_WS2_R8.scanEvidence.assessment.summary;

    const runDiag = (kind: string) => {
      const ts = new Date().toLocaleTimeString();
      if (kind === 'packages') {
        setDiagLog(
          `[${ts}] Installed package identities (${PINNED_WS2_R8.pins.candidate} · UI commit ${shortHash(PINNED_WS2_R8.pins.uiCommit, 12)}):\n` +
            `• @aihq/core    ${ids.packages.core.version}  commit ${ids.packages.core.commit}  sha256 ${ids.packages.core.sha256}\n` +
            `• @aihq/catalog ${ids.packages.catalog.version}  commit ${ids.packages.catalog.commit}  sha256 ${ids.packages.catalog.sha256}\n` +
            `• @aihq/scan    ${ids.packages.scan.version}        commit ${ids.packages.scan.commit}  sha256 ${ids.packages.scan.sha256}\n` +
            `• Scan release feed: ${ids.scanRelease.status} (${ids.scanRelease.releases.length} releases)`
        );
      } else if (kind === 'profiles') {
        setDiagLog(
          `[${ts}] Pinned Catalog tool profiles (${ids.profiles.length} supported in Catalog, plus Core-only registry targets):\n` +
            staticData.clients
              .map((c) =>
                c.catalogProfileSupported
                  ? `• ${c.id.padEnd(12)} v${c.profileVersion} · sha256 ${c.profileSha256}`
                  : `• ${c.id.padEnd(12)} Core registry only (no pinned Catalog profile — refused with HTTP 422 by policy preview)`
              )
              .join('\n')
        );
      } else if (kind === 'provenance') {
        setDiagLog(
          `[${ts}] Catalog data verification & ${ids.sources.length} pinned sources:\n` +
            `• Repository: ${ids.catalogPin.repository}\n` +
            `• Commit:     ${ids.catalogPin.commit}\n` +
            `• Verified:   ${ids.verification.status} via ${ids.verification.source} (${ids.verification.checked.documents} documents)\n` +
            `• Frameworks: ${staticData.frameworks.length} · Items: ${staticData.items.length}\n` +
            ids.sources
              .map((s) => {
                const pin = s.pins[0] as { repository?: string; commit?: string; kind?: string } | undefined;
                return `  - ${s.framework.padEnd(20)} ${shortHash(s.sha256, 12)} · ${pin?.repository ?? pin?.kind ?? 'local'}${pin?.commit ? ` @ ${shortHash(pin.commit, 10)}` : ''}`;
              })
              .join('\n')
        );
      } else {
        setDiagLog(
          `[${ts}] WS2 r8 evidence boundaries:\n` +
            `• Captured Scan summaries: 1 (superpowers.skill.brainstorming · score ${scanSummary.score} · ${scanSummary.label})\n` +
            `• Captured Catalog plans:  1 preview-only plan (claude-code + superpowers.skill.brainstorming · ${PINNED_WS2_R8.catalogPlan.plan.plan.length} writes) + 1 HTTP 400 empty-selection refusal\n` +
            `• Captured Policy reviews: 1 HTTP 200 preview (Lab Organization · 721 entries · 2 admission denials) + 1 HTTP 422 refusal (gemini)\n` +
            `• Core prepare/apply runs: 0 captured in this packet (nothing written to disk)\n` +
            `• Remote GitHub publishes: 0 captured in this packet`
        );
      }
    };

    return (
      <div className="flex flex-col gap-4 min-w-0">
        <PageHeader
          icon="wb:diagnostics"
          title="Workspace diagnostics"
          hint="Inspect real package hashes, verified Catalog checkout, 9 tool profiles, 19 upstream source pins, and WS2 r8 evidence scope boundaries."
          status={
            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {PINNED_WS2_R8.pins.candidate} · UI {shortHash(PINNED_WS2_R8.pins.uiCommit, 10)}
            </span>
          }
          actions={ReturnButton}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            {
              key: 'packages',
              icon: 'wb:versions',
              title: 'Installed package identities',
              desc: 'Core 0.0.0-dev.1, Catalog 0.0.0-dev.1, Scan 0.1.0 commits, SHA-256 archive hashes, and Scan release status.',
              btn: 'Inspect packages',
            },
            {
              key: 'profiles',
              icon: 'wb:clients',
              title: 'Catalog tool profiles',
              desc: 'Verify the 9 pinned Catalog CLI profiles (version & SHA-256) vs. Core-only targets like gemini.',
              btn: 'Inspect profiles',
            },
            {
              key: 'provenance',
              icon: 'wb:catalog',
              title: 'Catalog data & 19 source pins',
              desc: 'Inspect the verified samartomar/aih-catalog commit and all 19 upstream framework source revisions.',
              btn: 'Inspect provenance',
            },
            {
              key: 'scope',
              icon: 'wb:scan',
              title: 'Captured evidence boundaries',
              desc: 'Review which operations are captured in WS2 r8 vs. not captured (Core apply, remote GitHub publish).',
              btn: 'Inspect scope',
            },
          ].map((card) => (
            <div
              key={card.key}
              className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-1.5">
                  <Icon name={card.icon} size="xs" className="text-light-primary dark:text-dark-primary" />
                  <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    {card.title}
                  </h2>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  {card.desc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => runDiag(card.key)}
                className="self-start px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                {card.btn}
              </button>
            </div>
          ))}
        </div>

        {diagLog && (
          <section className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                Diagnostic readout
              </h2>
              <button
                type="button"
                onClick={() => copyText(diagLog, 'diagnostic readout')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary cursor-pointer"
              >
                <Icon name="copy" size="xs" />
                <span>Copy readout</span>
              </button>
            </div>
            <pre className="font-mono text-label-sm text-light-on-surface dark:text-dark-on-surface whitespace-pre-wrap overflow-x-auto">
              {diagLog}
            </pre>
          </section>
        )}
      </div>
    );
  }

  // =========================================================================
  // UTILITY 3: REPORTS (WS2 r8 Pinned Evidence & State)
  // =========================================================================
  const evalTrace = evaluateAdminRulesWithCore(store.adminDraft, staticData);

  const reportPayloads: Record<typeof reportTab, unknown> = {
    overview: {
      candidate: PINNED_WS2_R8.pins.candidate,
      uiCommit: PINNED_WS2_R8.pins.uiCommit,
      role: store.role,
      activePlace: returnPlace,
      host: store.host,
      catalogFrameworks: staticData.frameworks.length,
      catalogItems: staticData.items.length,
      published: store.published,
      policyHistoryCount: store.policyHistory.length,
      findingDispositionsCount: store.findingDispositions.length,
      installedChangesCount: store.installedChanges.length,
    },
    pinned: {
      pins: PINNED_WS2_R8.pins,
      identities: PINNED_WS2_R8.identities,
      recorded: PINNED_WS2_R8.recorded,
      policyRefusal: PINNED_WS2_R8.policyRefusal,
      missingPlanSelection: PINNED_WS2_R8.missingPlanSelection,
    },
    admin: store.adminDraft,
    enterprise: store.enterpriseDraft,
    individual: store.individualDraft,
    evaluation: evalTrace,
  };

  const activeJson = JSON.stringify(reportPayloads[reportTab], null, 2);

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <PageHeader
        icon="description"
        title="WS2 r8 Pinned Evidence & State"
        hint="Read-only console showing every role's browser draft, verbatim WS2 r8 pinned identities, and Core policy evaluation trace."
        status={
          <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Catalog {shortHash(store.host.catalogCommit)} · {PINNED_WS2_R8.pins.candidate}
          </span>
        }
        actions={
          <>
            {ReturnButton}
            <button
              type="button"
              onClick={() => {
                downloadJsonFile('aihq-workbench-ws2-r8-report.json', {
                  generatedAt: new Date().toISOString(),
                  pins: PINNED_WS2_R8.pins,
                  store,
                  evaluationTrace: evalTrace,
                });
                onNotify('Downloaded full WS2 r8 JSON report.');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md font-medium hover:opacity-90 cursor-pointer"
            >
              <Icon name="download" size="xs" />
              <span>Download report JSON</span>
            </button>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant dark:border-dark-outline-variant pb-2">
        <div className="flex flex-wrap gap-1">
          {(
            [
              ['overview', 'Workspace & Host'],
              ['pinned', 'Pinned WS2 r8 Captures'],
              ['admin', 'Admin Draft'],
              ['enterprise', 'Enterprise User Draft'],
              ['individual', 'Individual User Draft'],
              ['evaluation', 'Core Evaluation Trace'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setReportTab(key)}
              className={`px-3 py-1 rounded-md font-body text-label-sm cursor-pointer transition-colors ${
                reportTab === key
                  ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-medium'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => copyText(activeJson, `${reportTab} JSON`)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary cursor-pointer"
        >
          <Icon name="copy" size="xs" />
          <span>Copy JSON</span>
        </button>
      </div>

      <section className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-4">
        <pre className="font-mono text-label-sm text-light-on-surface dark:text-dark-on-surface overflow-x-auto max-h-[580px]">
          {activeJson}
        </pre>
      </section>
    </div>
  );
};
