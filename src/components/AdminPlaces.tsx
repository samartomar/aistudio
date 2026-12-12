import React, { useRef, useState } from 'react';
import {
  AdminDraft,
  OwnSourceRecord,
  PINNED_WS2_R8,
  PlaceId,
  PolicyRule,
  WorkbenchStaticData,
  WorkbenchStore,
} from '../types/workbench';
import {
  buildRecordedTeamSelectionExport,
  checkAdminSelection,
  getWholeSources,
  isAdminReviewed,
  isNarrowedRule,
  isVersionMismatch,
  plural,
  shortHash,
  shortRevision,
  UNKNOWN_POLICY,
  downloadJsonFile,
} from '../utils/workbenchLogic';
import { CatalogExplorer } from './CatalogExplorer';
import { FoldRegion, InfoHint, RequiredLabel, StateDot } from './UiPrimitives';

interface AdminPlacesProps {
  place: 'organization' | 'versions' | 'catalog' | 'own' | 'publish';
  store: WorkbenchStore;
  staticData: WorkbenchStaticData;
  onUpdateAdminDraft: (updater: (d: AdminDraft) => AdminDraft) => void;
  onUpdateHost: (updater: (h: WorkbenchStore['host']) => WorkbenchStore['host']) => void;
  onPublish: (origin: 'shared locally' | 'github') => void;
  onImportAdminDraft: (file: File) => void;
  onRemoveInstalledChange: (id: string) => void;
  onNavigate: (place: PlaceId) => void;
  onNotify: (msg: string) => void;
}

const VersionBlockedGate: React.FC<{
  draft: AdminDraft;
  store: WorkbenchStore;
  onNavigate: (place: PlaceId) => void;
}> = ({ draft, store, onNavigate }) => (
  <div className="rounded-lg bg-warning/10 border border-warning/40 p-gutter-xl flex flex-col gap-gutter-md">
    <div className="flex items-center gap-gutter-sm">
      <StateDot tone="unavailable" />
      <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
        Version set unavailable on this host
      </h2>
    </div>
    <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
      This draft pins Core <code className="font-mono">{draft.versions.core ?? '—'}</code> / Catalog{' '}
      <code className="font-mono">{draft.versions.catalog ?? '—'}</code>, while this host runs Core{' '}
      <code className="font-mono">{store.host.installedVersions.core}</code> / Catalog{' '}
      <code className="font-mono">{store.host.installedVersions.catalog}</code>. Pin the installed
      versions before editing Catalog choices, own sources, or publishing.
    </p>
    <div>
      <button
        type="button"
        onClick={() => onNavigate('versions')}
        className="px-gutter-lg py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
      >
        Open Version pins
      </button>
    </div>
  </div>
);

export const AdminPlaces: React.FC<AdminPlacesProps> = ({
  place,
  store,
  staticData,
  onUpdateAdminDraft,
  onUpdateHost,
  onPublish,
  onImportAdminDraft,
  onRemoveInstalledChange,
  onNavigate,
  onNotify,
}) => {
  const draft = store.adminDraft;
  const mismatch = isVersionMismatch(draft, store);
  const problems = checkAdminSelection(draft, store, staticData);
  const reviewed = isAdminReviewed(draft);

  // Own sources state
  const [newFileName, setNewFileName] = useState('');
  const [newFilePath, setNewFilePath] = useState('');
  const [srcType, setSrcType] = useState<OwnSourceRecord['sourceType']>('https');
  const [artType, setArtType] = useState<OwnSourceRecord['artifactType']>('skill');
  const [srcLocation, setSrcLocation] = useState('');
  const [srcSha, setSrcSha] = useState('');
  const [srcError, setSrcError] = useState<string | null>(null);
  const [recordCheckInput, setRecordCheckInput] = useState('');
  const [recordCheckOut, setRecordCheckOut] = useState<string | null>(null);

  // Technical checks state for Versions
  const [techCheckOut, setTechCheckOut] = useState<string | null>(null);

  const importRef = useRef<HTMLInputElement>(null);

  const handleToggleClient = (clientId: string) => {
    onUpdateAdminDraft((d) => {
      const has = d.clients.includes(clientId);
      return {
        ...d,
        clients: has ? d.clients.filter((c) => c !== clientId) : [...d.clients, clientId],
      };
    });
  };

  const handleToggleWholeSource = (fwName: string) => {
    onUpdateAdminDraft((d) => {
      const existingUnnarrowed = d.rules.find(
        (r) => r.subjectKind === 'framework' && r.subject === fwName && r.effect === 'Permit' && !isNarrowedRule(r)
      );
      if (existingUnnarrowed) {
        return {
          ...d,
          rules: d.rules.filter((r) => r.id !== existingUnnarrowed.id),
        };
      }
      const added: PolicyRule = {
        id: `rule-${fwName.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`,
        subject: fwName,
        subjectKind: 'framework',
        scope: 'Framework default',
        effect: 'Permit',
        placement: 'Project',
        clis: [],
        repositories: '',
      };
      return {
        ...d,
        rules: [added, ...d.rules],
      };
    });
  };

  const handleToggleCatalogItem = (itemId: string) => {
    onUpdateAdminDraft((d) => {
      const has = d.items.includes(itemId);
      return {
        ...d,
        items: has ? d.items.filter((i) => i !== itemId) : [...d.items, itemId],
      };
    });
  };

  const handleBatchCatalogItems = (itemIds: string[], action: 'add' | 'remove') => {
    const idSet = new Set(itemIds);
    onUpdateAdminDraft((d) => {
      if (action === 'remove') {
        return { ...d, items: d.items.filter((i) => !idSet.has(i)) };
      }
      const existing = new Set(d.items);
      const next = [...d.items];
      for (const id of itemIds) {
        if (!existing.has(id)) next.push(id);
      }
      return { ...d, items: next };
    });
  };

  const handlePinInstalledVersions = () => {
    onUpdateAdminDraft((d) => ({
      ...d,
      versions: {
        core: store.host.installedVersions.core,
        catalog: store.host.installedVersions.catalog,
        scan: store.host.installedVersions.scan,
        catalogCommit: store.host.catalogCommit,
        versionSetName: 'Host installed set',
      },
    }));
    onNotify('Pinned installed package versions and Catalog data commit.');
  };

  const handleLoadVersionReference = (preset: 'installed' | 'incompatible' | 'clear') => {
    if (preset === 'clear') {
      onUpdateAdminDraft((d) => ({ ...d, versions: {} }));
      onNotify('Cleared version pins in this browser draft.');
      return;
    }
    if (preset === 'incompatible') {
      onUpdateAdminDraft((d) => ({
        ...d,
        versions: {
          core: '0.0.0-mismatch',
          catalog: '0.0.0-mismatch',
          scan: '0.0.0-mismatch',
          catalogCommit: '0000000000000000000000000000000000000000',
          versionSetName: 'Synthetic mismatch test (not installed on host)',
        },
      }));
      onNotify('Loaded synthetic mismatch test — version gate active because host pins differ.');
      return;
    }
    handlePinInstalledVersions();
  };

  const handleAddSourceFile = () => {
    if (!newFileName.trim()) return;
    const cleanName = newFileName.trim();
    const cleanPath = newFilePath.trim() || `.aihq/files/${cleanName}`;
    onUpdateAdminDraft((d) => ({
      ...d,
      files: [
        ...d.files,
        {
          id: `file-${Date.now()}`,
          name: cleanName,
          path: cleanPath,
          sharedWithMembers: true,
        },
      ],
    }));
    setNewFileName('');
    setNewFilePath('');
    onNotify(`Recorded supporting file ${cleanName}.`);
  };

  const handleAddOwnSource = () => {
    if (!srcLocation.trim()) {
      setSrcError('Enter a source location (URL, package reference, or OCI digest).');
      return;
    }
    if (srcType === 'https' && !/^https:\/\/.+/.test(srcLocation.trim())) {
      setSrcError('HTTPS sources must begin with https://');
      return;
    }
    if (srcSha.trim() && !/^[a-fA-F0-9]{16,64}$/.test(srcSha.trim())) {
      setSrcError('SHA-256 digest must be hexadecimal (16–64 hex characters).');
      return;
    }
    setSrcError(null);
    const rec: OwnSourceRecord = {
      id: `src-${Date.now()}`,
      sourceType: srcType,
      artifactType: artType,
      location: srcLocation.trim(),
      sha256: srcSha.trim() || 'unpinned-digest',
      status: srcSha.trim() ? 'Digest recorded' : 'Location recorded (digest optional)',
    };
    onUpdateAdminDraft((d) => ({ ...d, ownSources: [rec, ...d.ownSources] }));
    setSrcLocation('');
    setSrcSha('');
    onNotify(`Recorded ${srcType} ${artType} source in draft.`);
  };

  const handleRunRecordCheck = () => {
    const val = recordCheckInput.trim();
    if (!val) {
      setRecordCheckOut('Enter a URL, package name, or SHA-256 digest to check.');
      return;
    }
    if (/^http:\/\//i.test(val)) {
      setRecordCheckOut('Refused: plain HTTP is disallowed. Use https:// with a pinned SHA-256 digest.');
      return;
    }
    if (/^https:\/\//i.test(val)) {
      setRecordCheckOut(`Valid HTTPS location (${val}). Add a 64-character SHA-256 digest to pin reproducible content.`);
      return;
    }
    if (/^[a-fA-F0-9]{64}$/.test(val)) {
      setRecordCheckOut('Valid 64-character SHA-256 content digest format.');
      return;
    }
    setRecordCheckOut(`Classified "${val}" as a ${val.includes('oci://') ? 'OCI artifact reference' : 'package/local identifier'}.`);
  };

  // =========================================================================
  // PLACE 1: ORGANIZATION
  // =========================================================================
  if (place === 'organization') {
    const orgComplete = Boolean(draft.organization.trim());
    const cliComplete = draft.clients.length > 0;
    const orgIssues = problems.filter((p) => /organization name|CLI target/.test(p));

    return (
      <div className="flex flex-col gap-gutter-xl">
        <header className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-sm uppercase tracking-wider text-light-primary dark:text-dark-primary">
            Define the policy · Enterprise Admin
          </span>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Organization
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Who this policy is for and which CLI targets it covers.
          </p>
        </header>

        {/* Organization draft checks banner */}
        <section
          id="org-checks"
          className={`rounded-lg border p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md ${
            orgIssues.length === 0
              ? 'bg-success-container/40 border-success/40'
              : 'bg-warning/10 border-warning/40'
          }`}
        >
          <div className="flex items-start gap-gutter-sm">
            <StateDot tone={orgIssues.length === 0 ? 'saved' : 'attention'} className="mt-1.5" />
            <div>
              <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                Organization draft checks
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {orgIssues.length === 0
                  ? `Ready: ${draft.organization} with ${plural(draft.clients.length, 'CLI target', 'CLI targets')}.`
                  : orgIssues.join(' ')}
              </p>
            </div>
          </div>
        </section>

        {/* Organization name & CLI targets */}
        <section
          id="org-identity"
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-xl"
        >
          <div className="flex flex-col gap-gutter-xs max-w-xl">
            <label
              htmlFor="org-name-input"
              className="font-body text-label-md font-medium text-light-on-surface dark:text-dark-on-surface flex items-center gap-1"
            >
              <RequiredLabel complete={orgComplete}>Organization name</RequiredLabel>
              <InfoHint
                label="About organization name"
                message="Shown to members in Team policy and stamped into every exported or published revision."
              />
            </label>
            <input
              id="org-name-input"
              type="text"
              value={draft.organization}
              onChange={(e) => onUpdateAdminDraft((d) => ({ ...d, organization: e.target.value }))}
              placeholder="e.g., Lab Organization"
              className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
            />
          </div>

          <div id="org-targets" className="flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-1 font-body text-label-md font-medium text-light-on-surface dark:text-dark-on-surface">
                <RequiredLabel complete={cliComplete}>CLI targets members may use</RequiredLabel>
                <InfoHint
                  label="About CLI targets"
                  message="Enterprise Users will only be able to choose from the CLI targets ticked here. Selecting a target without a Catalog profile (such as Gemini CLI) triggers the real WS2 r8 HTTP 422 refusal during Core policy preview."
                />
              </div>
              <div className="flex items-center gap-gutter-sm">
                <span className="font-mono text-body-sm tabular-nums text-light-primary dark:text-dark-primary">
                  {plural(draft.clients.length, 'CLI selected', 'CLIs selected')}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateAdminDraft((d) => ({
                      ...d,
                      clients: staticData.clients
                        .filter((c) => c.catalogProfileSupported)
                        .map((c) => c.id),
                    }))
                  }
                  className="font-body text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                >
                  Select 9 supported
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateAdminDraft((d) => ({ ...d, clients: [] }))}
                  className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-sm">
              {staticData.clients.map((client) => {
                const checked = draft.clients.includes(client.id);
                return (
                  <label
                    key={client.id}
                    className={`flex items-start gap-gutter-sm p-gutter-md rounded-md border cursor-pointer transition-colors ${
                      checked
                        ? client.catalogProfileSupported
                          ? 'bg-light-primary-container/60 dark:bg-dark-secondary-container/70 border-light-primary dark:border-dark-primary'
                          : 'bg-warning/10 border-warning'
                        : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-light-outline-variant dark:border-dark-outline-variant hover:border-light-outline dark:hover:border-dark-outline'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleClient(client.id)}
                      className="mt-1 accent-light-primary dark:accent-dark-primary cursor-pointer"
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                        {client.name}
                      </span>
                      <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {client.id} · {client.configDir}
                      </span>
                      <span
                        className={`font-body text-label-sm mt-0.5 ${
                          client.catalogProfileSupported
                            ? 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                            : 'text-warning font-medium'
                        }`}
                      >
                        {client.catalogProfileSupported
                          ? `Catalog profile v${client.profileVersion ?? 1}`
                          : 'Core only · no Catalog profile (HTTP 422 in preview)'}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </section>

        {/* Publication identity fold */}
        <FoldRegion
          id="org-publication-identity"
          title="Publication identity"
          subtitle="Optional metadata stamped when sharing or exporting a policy revision."
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-body text-label-md font-medium text-light-on-surface dark:text-dark-on-surface">
                Short ID
              </span>
              <input
                type="text"
                value={draft.organizationId}
                onChange={(e) => onUpdateAdminDraft((d) => ({ ...d, organizationId: e.target.value }))}
                placeholder="lab-org"
                className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-body text-label-md font-medium text-light-on-surface dark:text-dark-on-surface flex items-center gap-1">
                <span>Accountable person</span>
                <InfoHint
                  label="About accountable person"
                  message="Recorded as the reviewer and policy steward on shared revisions and audit exports."
                />
              </span>
              <input
                type="text"
                value={draft.accountable}
                onChange={(e) => onUpdateAdminDraft((d) => ({ ...d, accountable: e.target.value }))}
                placeholder="Policy steward name"
                className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-body text-label-md font-medium text-light-on-surface dark:text-dark-on-surface">
                Contact
              </span>
              <input
                type="text"
                value={draft.accountableContact}
                onChange={(e) => onUpdateAdminDraft((d) => ({ ...d, accountableContact: e.target.value }))}
                placeholder="security@example.org"
                className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-body text-label-md font-medium text-light-on-surface dark:text-dark-on-surface">
                Policy repository
              </span>
              <input
                type="text"
                value={draft.policyRepository}
                onChange={(e) => onUpdateAdminDraft((d) => ({ ...d, policyRepository: e.target.value }))}
                placeholder="https://github.com/org/aihq-policy"
                className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs md:col-span-2">
              <span className="font-body text-label-md font-medium text-light-on-surface dark:text-dark-on-surface">
                Policy label
              </span>
              <input
                type="text"
                value={draft.policyLabel}
                onChange={(e) => onUpdateAdminDraft((d) => ({ ...d, policyLabel: e.target.value }))}
                placeholder="production-baseline"
                className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface"
              />
            </label>
          </div>
        </FoldRegion>

        {/* Team access fold (lets user test Local vs GitHub managed & Signed-out states) */}
        <FoldRegion
          id="org-team-access"
          title="Team access"
          subtitle="Control how this prototype simulates local browser sharing vs GitHub-managed team access."
        >
          <div className="flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-md p-gutter-md rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
              <div>
                <p className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                  Policy mode: {store.host.managedMode ? 'GitHub-managed team policy' : 'Local browser sharing'}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {store.host.managedMode
                    ? `Destination: ${store.host.githubDestination.repository} (${store.host.githubDestination.baseBranch})`
                    : 'Local shares are visible to Enterprise User in this browser, without calling them "Published".'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateHost((h) => ({ ...h, managedMode: !h.managedMode }))
                }
                className="px-gutter-md py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                Switch to {store.host.managedMode ? 'Local mode' : 'GitHub-managed mode'}
              </button>
            </div>

            {store.host.managedMode && (
              <div className="flex flex-wrap items-center gap-gutter-md">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateHost((h) => ({ ...h, managedPolicyRead: !h.managedPolicyRead }))
                  }
                  className="px-gutter-md py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                >
                  {store.host.managedPolicyRead
                    ? 'Simulate unread team policy ("Unknown until read")'
                    : 'Mark managed team policy as read'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateHost((h) => ({ ...h, signedOut: true }))}
                  className="px-gutter-md py-1.5 rounded-md border border-warning/60 font-body text-label-sm font-medium text-warning hover:bg-warning/10 cursor-pointer"
                >
                  Simulate signed out of team
                </button>
              </div>
            )}
          </div>
        </FoldRegion>
      </div>
    );
  }

  // =========================================================================
  // PLACE 2: VERSION PINS
  // =========================================================================
  if (place === 'versions') {
    const hasAnyPin = Boolean(
      draft.versions.core || draft.versions.catalog || draft.versions.scan || draft.versions.catalogCommit
    );
    const verdict = !hasAnyPin
      ? 'Nothing is pinned yet.'
      : mismatch
        ? 'Mismatch: this host cannot open the pinned version set.'
        : 'Pinned versions match this host.';

    const rows = [
      {
        label: 'Core',
        pinned: draft.versions.core,
        installed: store.host.installedVersions.core,
        differs: Boolean(draft.versions.core && draft.versions.core !== store.host.installedVersions.core),
      },
      {
        label: 'Catalog',
        pinned: draft.versions.catalog,
        installed: store.host.installedVersions.catalog,
        differs: Boolean(draft.versions.catalog && draft.versions.catalog !== store.host.installedVersions.catalog),
      },
      {
        label: 'Scan',
        pinned: draft.versions.scan,
        installed: store.host.installedVersions.scan,
        differs: Boolean(draft.versions.scan && draft.versions.scan !== store.host.installedVersions.scan),
      },
      {
        label: 'Catalog data',
        pinned: draft.versions.catalogCommit ? shortHash(draft.versions.catalogCommit, 10) : undefined,
        installed: shortHash(store.host.catalogCommit, 10),
        differs: Boolean(
          draft.versions.catalogCommit && draft.versions.catalogCommit !== store.host.catalogCommit
        ),
        commitUrl: `${store.host.catalogRepo}/commit/${store.host.catalogCommit}`,
      },
    ];

    return (
      <div className="flex flex-col gap-gutter-xl">
        <header className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-sm uppercase tracking-wider text-light-primary dark:text-dark-primary">
            Define the policy · Enterprise Admin
          </span>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Version pins
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Pin installed package versions and Catalog data for reproducible reviews.
          </p>
        </header>

        {/* Verdict & 4-row version table */}
        <section
          id="versions-table"
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <div
            className={`rounded-md p-gutter-md border flex flex-wrap items-center justify-between gap-gutter-md ${
              mismatch
                ? 'bg-warning/10 border-warning/40'
                : hasAnyPin
                  ? 'bg-success-container/40 border-success/40'
                  : 'bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant'
            }`}
          >
            <div className="flex items-center gap-gutter-sm">
              <StateDot tone={mismatch ? 'unavailable' : hasAnyPin ? 'saved' : 'empty'} />
              <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                {verdict}
              </span>
            </div>
            <div className="flex items-center gap-gutter-xs">
              <button
                type="button"
                onClick={handlePinInstalledVersions}
                className="px-gutter-lg py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
              >
                Pin installed versions
              </button>
              <InfoHint
                label="About pinning installed versions"
                message="Records the exact Core, Catalog, Scan, and Catalog data commit running on this host so reviews remain deterministic."
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant">
                  <th className="py-2 pr-gutter-md font-body text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Component
                  </th>
                  <th className="py-2 px-gutter-md font-body text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Pinned in this draft
                  </th>
                  <th className="py-2 pl-gutter-md font-body text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Installed here
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
                {rows.map((row) => (
                  <tr key={row.label}>
                    <td className="py-3 pr-gutter-md font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                      {row.label}
                    </td>
                    <td className="py-3 px-gutter-md font-mono text-body-sm tabular-nums">
                      <span
                        className={
                          row.differs
                            ? 'text-warning font-semibold'
                            : 'text-light-on-surface dark:text-dark-on-surface'
                        }
                      >
                        {row.pinned ?? 'Not pinned'}
                        {row.differs ? ' · differs' : ''}
                      </span>
                    </td>
                    <td className="py-3 pl-gutter-md font-mono text-body-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {row.commitUrl ? (
                        <a
                          href={row.commitUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-light-primary dark:text-dark-primary hover:underline"
                        >
                          {row.installed} (GitHub)
                        </a>
                      ) : (
                        row.installed
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Saved version references fold */}
        <FoldRegion
          id="versions-saved"
          title="Saved version references"
          subtitle="Load an archived version set to test version-mismatch gating, or re-pin the host."
          defaultOpen={mismatch}
        >
          <div className="flex flex-wrap gap-gutter-md">
            <button
              type="button"
              onClick={() => handleLoadVersionReference('installed')}
              className="px-gutter-md py-2 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              Load installed reference (v{store.host.installedVersions.core})
            </button>
            <button
              type="button"
              onClick={() => handleLoadVersionReference('incompatible')}
              className="px-gutter-md py-2 rounded-md border border-warning/60 font-body text-label-md text-warning hover:bg-warning/10 cursor-pointer"
            >
              Test mismatch gate (synthetic v0.0.0-mismatch)
            </button>
            <button
              type="button"
              onClick={() => handleLoadVersionReference('clear')}
              className="px-gutter-md py-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
            >
              Clear all pins
            </button>
          </div>
        </FoldRegion>

        <FoldRegion
          id="versions-catalog-revisions"
          title="Catalog revisions"
          subtitle="Verified Catalog data checkout pinned in WS2 r8."
        >
          <ul className="flex flex-col gap-gutter-xs font-mono text-body-sm">
            <li className="flex flex-wrap items-center justify-between gap-gutter-sm py-1">
              <span className="text-light-on-surface dark:text-dark-on-surface">
                {shortHash(store.host.catalogCommit, 12)} · {store.host.catalogRepo}
              </span>
              <span className="text-success">
                {PINNED_WS2_R8.identities.catalogVerification.state} · {PINNED_WS2_R8.identities.catalogVerification.method} ·{' '}
                {PINNED_WS2_R8.identities.catalogVerification.documents} docs
              </span>
            </li>
            <li className="flex flex-wrap items-center justify-between gap-gutter-sm py-1 text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span>
                {PINNED_WS2_R8.identities.catalogVerification.sources} pinned sources ·{' '}
                {PINNED_WS2_R8.identities.catalogVerification.profiles} tool profiles
              </span>
              <span>Scan release: {PINNED_WS2_R8.identities.scanRelease.status}</span>
            </li>
          </ul>
        </FoldRegion>

        <FoldRegion
          id="versions-tech-checks"
          title="Technical checks"
          subtitle="Ask this host to compare installed binaries against the pinned manifest."
        >
          <div className="flex flex-col gap-gutter-sm">
            <button
              type="button"
              onClick={() =>
                setTechCheckOut(
                  mismatch
                    ? `Checked at ${new Date().toLocaleTimeString()}: FAIL — pinned Core ${draft.versions.core} does not match host Core ${store.host.installedVersions.core}.`
                    : `Checked at ${new Date().toLocaleTimeString()}: OK — installed Core ${store.host.installedVersions.core}, Catalog ${store.host.installedVersions.catalog}, Scan ${store.host.installedVersions.scan} verified against WS2 r8 pins (${shortHash(store.host.catalogCommit, 12)}).`
                )
              }
              className="self-start px-gutter-md py-2 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              Run host version check
            </button>
            {techCheckOut && (
              <pre className="p-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface whitespace-pre-wrap">
                {techCheckOut}
              </pre>
            )}
          </div>
        </FoldRegion>

        <FoldRegion
          id="versions-digests"
          title="Commits and digests"
          subtitle="Exact WS2 r8 package SHA-256 digests, commits, and Catalog checkout pin."
        >
          <pre className="p-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant overflow-x-auto">
            {JSON.stringify(
              {
                packages: PINNED_WS2_R8.identities.packages,
                catalogPin: PINNED_WS2_R8.identities.catalogPin,
                catalogVerification: PINNED_WS2_R8.identities.catalogVerification,
                draftPins: draft.versions,
              },
              null,
              2
            )}
          </pre>
        </FoldRegion>
      </div>
    );
  }

  // =========================================================================
  // PLACE 3: FROM THE CATALOG (Admin)
  // =========================================================================
  if (place === 'catalog') {
    if (mismatch) {
      return <VersionBlockedGate draft={draft} store={store} onNavigate={onNavigate} />;
    }

    const { whole, limited } = getWholeSources(draft);

    return (
      <CatalogExplorer
        mode="admin"
        roleLabel="Enterprise Admin"
        frameworks={staticData.frameworks}
        items={staticData.items}
        allStaticData={staticData}
        selectedItemIds={draft.items}
        onToggleItem={handleToggleCatalogItem}
        onBatchSelectItems={handleBatchCatalogItems}
        wholeSources={whole}
        limitedSources={limited}
        onToggleWholeSource={handleToggleWholeSource}
        defaultCliId={draft.clients[0] ?? 'claude-code'}
        onNavigate={onNavigate}
        onNotify={onNotify}
      />
    );
  }

  // =========================================================================
  // PLACE 4: OWN SOURCES (Admin)
  // =========================================================================
  if (place === 'own') {
    if (mismatch) {
      return <VersionBlockedGate draft={draft} store={store} onNavigate={onNavigate} />;
    }

    return (
      <div className="flex flex-col gap-gutter-xl">
        <header className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-sm uppercase tracking-wider text-light-primary dark:text-dark-primary">
            Define the policy · Enterprise Admin
          </span>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            The organization’s own sources
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Record internal repositories, signed artifacts, and supporting files for member review.
          </p>
        </header>

        {/* Summary */}
        <section
          id="own-summary"
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg"
        >
          <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
            What is recorded for members
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
            {plural(draft.ownSources.length, 'recorded source', 'recorded sources')} ·{' '}
            {plural(draft.files.length, 'supporting file', 'supporting files')} · Personal
            instruction files:{' '}
            <strong className="text-light-on-surface dark:text-dark-on-surface">
              {draft.personalFilePermission ? 'Permitted' : 'Not permitted'}
            </strong>
          </p>
        </section>

        {/* Source & supporting files */}
        <section
          id="own-files"
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Source reference &amp; supporting files
          </h2>

          <label className="flex flex-col gap-gutter-xs max-w-xl">
            <span className="font-body text-label-md font-medium text-light-on-surface dark:text-dark-on-surface">
              Internal source reference (optional)
            </span>
            <input
              type="text"
              value={draft.source}
              onChange={(e) => onUpdateAdminDraft((d) => ({ ...d, source: e.target.value }))}
              placeholder="e.g., git@github.com:org/internal-skills.git"
              className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface"
            />
          </label>

          <label className="flex items-start gap-gutter-sm cursor-pointer">
            <input
              type="checkbox"
              checked={draft.personalFilePermission}
              onChange={(e) =>
                onUpdateAdminDraft((d) => ({ ...d, personalFilePermission: e.target.checked }))
              }
              className="mt-1 accent-light-primary dark:accent-dark-primary cursor-pointer"
            />
            <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
              Allow members to bring personal instruction files alongside organization policy
            </span>
          </label>

          <div className="flex flex-wrap items-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
            <label className="flex flex-col gap-gutter-xs flex-1 min-w-[180px]">
              <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                File name
              </span>
              <input
                type="text"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                placeholder="security-charter.md"
                className="px-gutter-md py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs flex-1 min-w-[200px]">
              <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Relative path
              </span>
              <input
                type="text"
                value={newFilePath}
                onChange={(e) => setNewFilePath(e.target.value)}
                placeholder=".aihq/files/security-charter.md"
                className="px-gutter-md py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface"
              />
            </label>
            <button
              type="button"
              onClick={handleAddSourceFile}
              className="px-gutter-md py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
            >
              Add file
            </button>
          </div>

          {draft.files.length > 0 && (
            <ul className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
              {draft.files.map((f) => (
                <li key={f.id} className="py-2 flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div>
                    <span className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                      {f.name}
                    </span>
                    <span className="ml-2 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {f.path}
                    </span>
                  </div>
                  <div className="flex items-center gap-gutter-md">
                    <label className="inline-flex items-center gap-1.5 font-body text-label-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={f.sharedWithMembers}
                        onChange={() =>
                          onUpdateAdminDraft((d) => ({
                            ...d,
                            files: d.files.map((x) =>
                              x.id === f.id ? { ...x, sharedWithMembers: !x.sharedWithMembers } : x
                            ),
                          }))
                        }
                      />
                      Share with members
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateAdminDraft((d) => ({
                          ...d,
                          files: d.files.filter((x) => x.id !== f.id),
                        }))
                      }
                      className="font-body text-label-sm text-light-error dark:text-dark-error hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recorded sources */}
        <section
          id="own-recorded"
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Recorded sources
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-body text-label-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                Source type
              </span>
              <select
                value={srcType}
                onChange={(e) => setSrcType(e.target.value as OwnSourceRecord['sourceType'])}
                className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="https">HTTPS artifact</option>
                <option value="oci">OCI registry reference</option>
                <option value="pypi">PyPI package</option>
                <option value="classify">Classify local / custom</option>
              </select>
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-body text-label-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                Artifact kind
              </span>
              <select
                value={artType}
                onChange={(e) => setArtType(e.target.value as OwnSourceRecord['artifactType'])}
                className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="skill">Skill</option>
                <option value="agent">Agent</option>
                <option value="rule">Rule</option>
                <option value="mcp">MCP</option>
                <option value="document">Document</option>
              </select>
            </label>
            <label className="flex flex-col gap-gutter-xs md:col-span-2">
              <span className="font-body text-label-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                <RequiredLabel complete={Boolean(srcLocation.trim())}>Source location</RequiredLabel>
              </span>
              <input
                type="text"
                value={srcLocation}
                onChange={(e) => {
                  setSrcLocation(e.target.value);
                  setSrcError(null);
                }}
                placeholder="https://artifacts.example.org/skills/audit-v1.tar.gz"
                className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs md:col-span-2">
              <span className="font-body text-label-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                SHA-256 digest (optional)
              </span>
              <input
                type="text"
                value={srcSha}
                onChange={(e) => {
                  setSrcSha(e.target.value);
                  setSrcError(null);
                }}
                placeholder="64-character hex digest"
                className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface"
              />
            </label>
          </div>

          {srcError && (
            <p className="font-body text-body-sm text-light-error dark:text-dark-error">{srcError}</p>
          )}

          <div>
            <button
              type="button"
              onClick={handleAddOwnSource}
              className="px-gutter-lg py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
            >
              Record source in draft
            </button>
          </div>

          {draft.ownSources.length > 0 && (
            <ul className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 border-t border-light-outline-variant dark:border-dark-outline-variant">
              {draft.ownSources.map((s) => (
                <li key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div className="flex flex-col">
                    <span className="font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface">
                      [{s.sourceType} · {s.artifactType}] {s.location}
                    </span>
                    <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {s.status} · {s.sha256}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAdminDraft((d) => ({
                        ...d,
                        ownSources: d.ownSources.filter((x) => x.id !== s.id),
                      }))
                    }
                    className="font-body text-label-sm text-light-error dark:text-dark-error hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <FoldRegion
          id="own-record-check"
          title="Check a content record"
          subtitle="Validate an HTTPS URL, OCI tag, or SHA-256 digest before recording it."
        >
          <div className="flex flex-wrap gap-gutter-sm">
            <input
              type="text"
              value={recordCheckInput}
              onChange={(e) => setRecordCheckInput(e.target.value)}
              placeholder="Paste URL or SHA-256 digest…"
              className="flex-1 min-w-[220px] px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface"
            />
            <button
              type="button"
              onClick={handleRunRecordCheck}
              className="px-gutter-md py-2 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              Check record
            </button>
          </div>
          {recordCheckOut && (
            <p className="font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface">
              {recordCheckOut}
            </p>
          )}
        </FoldRegion>

        <FoldRegion
          id="own-installed"
          title="Installed changes"
          subtitle="Files placed on this host and what removing them would change."
        >
          {store.installedChanges.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              No installed changes recorded on this host.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
              {store.installedChanges.map((ch) => (
                <li key={ch.id} className="py-2.5 flex flex-wrap items-center justify-between gap-gutter-md">
                  <div>
                    <p className="font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface">
                      {ch.targetPath}{' '}
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        ({ch.cli} · {ch.status})
                      </span>
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {ch.effectOnRemoval}
                    </p>
                  </div>
                  {ch.status === 'Active' && (
                    <button
                      type="button"
                      onClick={() => onRemoveInstalledChange(ch.id)}
                      className="px-gutter-sm py-1 rounded border border-light-outline dark:border-dark-outline font-body text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                    >
                      Mark removed
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </FoldRegion>
      </div>
    );
  }

  // =========================================================================
  // PLACE 5: PUBLISH TO MEMBERS
  // =========================================================================
  if (mismatch) {
    return <VersionBlockedGate draft={draft} store={store} onNavigate={onNavigate} />;
  }

  const canShareLocally = reviewed && problems.length === 0;

  return (
    <div className="flex flex-col gap-gutter-xl">
      <input
        ref={importRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            onImportAdminDraft(f);
            e.target.value = '';
          }
        }}
      />

      <header className="flex flex-col gap-gutter-xs">
        <span className="font-body text-label-sm uppercase tracking-wider text-light-primary dark:text-dark-primary">
          Hand it to members · Enterprise Admin
        </span>
        <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
          Publish to members
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Share a revision in this browser or publish to GitHub so Enterprise Users receive this exact policy.
        </p>
      </header>

      {/* Before publishing checklist */}
      <section
        id="publish-checklist"
        className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md"
      >
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          Before publishing
        </h2>
        <ul className="flex flex-col gap-gutter-sm">
          <li className="flex items-center justify-between gap-gutter-md">
            <span className="flex items-center gap-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
              <StateDot tone={reviewed ? 'saved' : draft.reviewedSignature ? 'attention' : 'empty'} />
              <span>
                Review:{' '}
                {reviewed
                  ? `Recorded at ${draft.reviewTimestamp ?? 'this visit'} for this exact draft`
                  : draft.reviewedSignature
                    ? 'Review out of date — record a fresh review on Rules and review'
                    : 'Not reviewed yet'}
              </span>
            </span>
            {!reviewed && (
              <button
                type="button"
                onClick={() => onNavigate('review')}
                className="font-body text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                Open Rules and review
              </button>
            )}
          </li>
          <li className="flex items-center justify-between gap-gutter-md">
            <span className="flex items-center gap-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
              <StateDot tone={problems.length === 0 ? 'saved' : 'attention'} />
              <span>
                Draft checks:{' '}
                {problems.length === 0 ? 'All required fields and version pins present' : problems.join(' ')}
              </span>
            </span>
          </li>
          <li className="flex items-center justify-between gap-gutter-md">
            <span className="flex items-center gap-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
              <StateDot tone={store.host.managedMode ? 'saved' : 'neutral'} />
              <span>
                GitHub destination: {store.host.githubDestination.repository} ({store.host.githubDestination.baseBranch} ·{' '}
                <code className="font-mono text-body-sm">{store.host.githubDestination.policyPath}</code>)
              </span>
            </span>
          </li>
        </ul>
      </section>

      {/* Publish actions */}
      <section
        id="publish-actions"
        className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
      >
        <div>
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Share or export this revision
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
            Sharing in this browser immediately updates Enterprise User restrictions here without fabricating a remote commit SHA. No remotely published team policy is captured in this WS2 r8 packet, so remote GitHub publishing is unavailable.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-md">
          <button
            type="button"
            disabled={!canShareLocally}
            onClick={() => onPublish('shared locally')}
            className="px-gutter-lg py-2.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg font-medium hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            Share revision in this browser
          </button>
          <button
            type="button"
            onClick={() => onPublish('github')}
            className="px-gutter-lg py-2.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-body text-label-lg font-medium hover:border-warning cursor-pointer"
          >
            Publish to GitHub (unavailable in WS2 r8)
          </button>
        </div>

        {!canShareLocally && (
          <p className="font-body text-body-sm text-warning">
            Record a review for this exact draft on Rules and review and clear all draft checks before sharing a browser revision.
          </p>
        )}
      </section>

      {/* Current live revision & history */}
      <section
        id="publish-current"
        className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md"
      >
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          {store.host.managedMode ? 'What members receive' : 'What this browser holds'}
        </h2>

        {!store.published ? (
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {store.host.managedMode && !store.host.managedPolicyRead
              ? UNKNOWN_POLICY
              : 'Nothing has been shared or published yet.'}
          </p>
        ) : (
          <div className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <span className="font-mono text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                Revision {shortRevision(store.published.revision)}
              </span>
              <span className="px-2 py-0.5 rounded bg-success/15 text-success font-body text-label-sm font-medium">
                {store.published.origin === 'github' ? 'Published on GitHub' : 'Shared in this browser'}
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Organization: <strong className="text-light-on-surface dark:text-dark-on-surface">{store.published.selection.organization}</strong> · Publisher:{' '}
              {store.published.publisher} · {store.published.publishedAt}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Permitted whole sources:{' '}
              {store.published.selection.permittedFrameworks.length > 0
                ? store.published.selection.permittedFrameworks.join(', ')
                : 'None'}{' '}
              · CLIs: {store.published.selection.clients.length}
              {store.published.commitSha ? ` · Commit ${shortHash(store.published.commitSha, 10)}` : ''}
            </p>
          </div>
        )}

        {store.policyHistory.length > 0 && (
          <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
            <h3 className="font-body text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant mb-2">
              Revision history ({store.policyHistory.length})
            </h3>
            <ul className="flex flex-col gap-1.5 font-mono text-body-sm">
              {store.policyHistory.map((rev) => (
                <li
                  key={`${rev.revision}-${rev.publishedAt}`}
                  className="flex flex-wrap items-center justify-between gap-gutter-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  <span>
                    {shortRevision(rev.revision)} · {rev.origin} · {rev.selection.organization}
                  </span>
                  <span>{rev.publishedAt}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Keep the draft */}
      <section
        id="publish-keep"
        className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md"
      >
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          Keep the draft
        </h2>
        <div className="flex flex-wrap items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => {
              downloadJsonFile(
                `aihq-team-selection-${(draft.organizationId || 'org').toLowerCase()}.json`,
                buildRecordedTeamSelectionExport(draft)
              );
              onNotify('Exported team selection JSON (aih-workbench-team-selection/1).');
            }}
            className="px-gutter-lg py-2 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            Export team selection JSON
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="px-gutter-lg py-2 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            Open draft JSON
          </button>
        </div>
      </section>
    </div>
  );
};
