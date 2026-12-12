import React, { useRef, useState } from 'react';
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
  const [diagLog, setDiagLog] = useState<string | null>(null);
  const [reportTab, setReportTab] = useState<
    'overview' | 'pinned' | 'admin' | 'enterprise' | 'individual' | 'evaluation'
  >('overview');
  const profileFileRef = useRef<HTMLInputElement>(null);

  const ReturnBar = (
    <div className="flex items-center justify-between gap-gutter-md">
      <button
        type="button"
        onClick={onReturn}
        className="inline-flex items-center gap-gutter-xs font-body text-label-md font-medium text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
      >
        <span aria-hidden="true" className="material-symbols-outlined text-title-sm">
          arrow_back
        </span>
        <span>Return to {returnMeta.label}</span>
      </button>
    </div>
  );

  // =========================================================================
  // UTILITY 1: PROFILES
  // =========================================================================
  if (utility === 'profiles') {
    const activeUserDraft = getActiveUserDraft(store);

    return (
      <div className="flex flex-col gap-gutter-xl">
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
        {ReturnBar}

        <header className="flex flex-wrap items-end justify-between gap-gutter-md">
          <div>
            <span className="font-body text-label-sm uppercase tracking-wider text-light-primary dark:text-dark-primary">
              Library · Local browser examples (no Profile source connected)
            </span>
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Profile library
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              No external Profile source is connected in WS2 r8. The local presets below reproduce recorded WS2 r8 selections using real Catalog hashes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => profileFileRef.current?.click()}
            className="px-gutter-md py-2 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            Import Profile JSON
          </button>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
          {store.profiles.map((prof) => (
            <article
              key={prof.id}
              className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col justify-between gap-gutter-md"
            >
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between gap-gutter-xs">
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {prof.name}
                  </h2>
                  <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {prof.builtIn ? 'Local example' : 'Custom'}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {prof.description}
                </p>
                <div className="mt-2 pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant flex flex-col gap-1">
                  <span>CLIs: {prof.clients.join(', ')}</span>
                  <span>Items: {prof.items.length} · Guides: {prof.guides}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => onApplyProfile(prof)}
                  className="px-gutter-md py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-sm font-medium hover:opacity-90 cursor-pointer"
                >
                  Apply to setup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadJsonFile(`profile-${prof.id}.json`, prof);
                    onNotify(`Exported Profile "${prof.name}".`);
                  }}
                  className="px-gutter-md py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                >
                  Export JSON
                </button>
              </div>
            </article>
          ))}
        </div>

        <section className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Save current user setup as a Profile
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Captures {activeUserDraft.clients.length} CLI(s), {Object.keys(activeUserDraft.bases).length} base(s), and{' '}
            {activeUserDraft.items.length} added Catalog item(s).
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <input
              type="text"
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              placeholder="Profile name (e.g., Superpowers TDD Setup)"
              className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
            />
            <input
              type="text"
              value={newProfileDesc}
              onChange={(e) => setNewProfileDesc(e.target.value)}
              placeholder="Short description of what this Profile configures"
              className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
            />
          </div>
          <div>
            <button
              type="button"
              onClick={() => {
                if (!newProfileName.trim()) {
                  onNotify('Enter a Profile name first.');
                  return;
                }
                onSaveCurrentAsProfile(
                  newProfileName.trim(),
                  newProfileDesc.trim() || 'Saved from current Workbench setup.'
                );
                setNewProfileName('');
                setNewProfileDesc('');
              }}
              className="px-gutter-lg py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium cursor-pointer"
            >
              Save Profile
            </button>
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // UTILITY 2: DIAGNOSTICS (Real /api/input-identities & WS2 r8 pins)
  // =========================================================================
  if (utility === 'diagnostics') {
    const ids = PINNED_WS2_R8.identities;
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
            `• Captured Scan summaries: 1 (superpowers.skill.brainstorming · score 58 · DO NOT INSTALL)\n` +
            `• Captured Catalog plans:  1 preview-only plan (claude-code + superpowers.skill.brainstorming · 9 writes) + 1 HTTP 400 empty-selection refusal\n` +
            `• Captured Policy reviews: 1 HTTP 200 preview (Lab Organization · 721 entries · 2 admission denials) + 1 HTTP 422 refusal (gemini)\n` +
            `• Core prepare/apply runs: 0 captured in this packet (nothing written to disk)\n` +
            `• Remote GitHub publishes: 0 captured in this packet`
        );
      }
    };

    return (
      <div className="flex flex-col gap-gutter-xl">
        {ReturnBar}

        <header>
          <span className="font-body text-label-sm uppercase tracking-wider text-light-primary dark:text-dark-primary">
            Pinned identities · {PINNED_WS2_R8.pins.candidate}
          </span>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Workspace diagnostics
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Inspect the real package hashes, verified Catalog checkout, 9 tool profiles, 19 source pins, and evidence scope boundaries from WS2 r8.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
          {[
            {
              key: 'packages',
              title: 'Installed package identities',
              desc: 'Core 0.0.0-dev.1, Catalog 0.0.0-dev.1, Scan 0.1.0 commits, SHA-256 archive hashes, and Scan release status.',
              btn: 'Inspect package identities',
            },
            {
              key: 'profiles',
              title: 'Catalog tool profiles',
              desc: 'Verify the 9 pinned Catalog CLI profiles (version & SHA-256) vs. Core-only targets like gemini.',
              btn: 'Inspect tool profiles',
            },
            {
              key: 'provenance',
              title: 'Catalog data & 19 source pins',
              desc: 'Inspect the verified samartomar/aih-catalog commit and all 19 upstream framework source revisions.',
              btn: 'Inspect provenance',
            },
            {
              key: 'scope',
              title: 'Captured evidence boundaries',
              desc: 'Review which operations are captured in WS2 r8 vs. not captured (Core apply, remote GitHub publish).',
              btn: 'Inspect capture scope',
            },
          ].map((card) => (
            <div
              key={card.key}
              className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col justify-between gap-gutter-md"
            >
              <div>
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  {card.title}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  {card.desc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => runDiag(card.key)}
                className="self-start px-gutter-md py-2 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                {card.btn}
              </button>
            </div>
          ))}
        </div>

        {diagLog && (
          <section className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl">
            <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface mb-2">
              Diagnostic readout
            </h2>
            <pre className="font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface whitespace-pre-wrap overflow-x-auto">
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

  return (
    <div className="flex flex-col gap-gutter-xl">
      {ReturnBar}

      <header className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div>
          <span className="font-body text-label-sm uppercase tracking-wider text-light-primary dark:text-dark-primary">
            Read-only console · Catalog {shortHash(store.host.catalogCommit)} · {PINNED_WS2_R8.pins.candidate}
          </span>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            WS2 r8 Pinned Evidence &amp; State
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Inspect every role’s browser draft, verbatim WS2 r8 pinned identities, and Core policy evaluation trace.
          </p>
        </div>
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
          className="px-gutter-lg py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
        >
          Download offline report JSON
        </button>
      </header>

      <div className="flex flex-wrap gap-gutter-xs border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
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
            className={`px-gutter-md py-1.5 rounded-md font-body text-label-md cursor-pointer transition-colors ${
              reportTab === key
                ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-medium'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <section className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl">
        <pre className="font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface overflow-x-auto max-h-[600px]">
          {JSON.stringify(reportPayloads[reportTab], null, 2)}
        </pre>
      </section>
    </div>
  );
};
