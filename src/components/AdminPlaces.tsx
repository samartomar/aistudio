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
import { FoldRegion, Icon, InfoHint, PageHeader, RequiredLabel, StateDot, StatusIcon, Tooltip } from './UiPrimitives';
import { KIND_META } from '../utils/catalogVisuals';
import {
  computeFileSha256,
  POLICY_LABEL_PRESETS,
  validateEmailOrContact,
  validateGithubRepo,
  validateOrgSlug,
  validateOwnSourceLocation,
  validateRelativePath,
  validateSha256,
  validateSourceReference,
} from '../utils/inputValidation';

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
  onInspectEvidence: (itemId: string) => void;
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
  onInspectEvidence,
  onNotify,
}) => {
  const draft = store.adminDraft;
  const mismatch = isVersionMismatch(draft, store);
  const problems = checkAdminSelection(draft, store, staticData);
  const reviewed = isAdminReviewed(draft);

  // Own sources state
  const [newFileName, setNewFileName] = useState('');
  const [newFileDir, setNewFileDir] = useState('.aihq/files/');
  const [newFilePath, setNewFilePath] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);
  const [pickedFileDigest, setPickedFileDigest] = useState<string | null>(null);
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
  const supportingFileRef = useRef<HTMLInputElement>(null);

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

  const handlePickSupportingFile = async (file: File | undefined) => {
    if (!file) return;
    setNewFileName(file.name);
    const dir = newFileDir === '__custom__' ? '' : newFileDir;
    setNewFilePath(`${dir}${file.name}`);
    setFileError(null);
    const sha = await computeFileSha256(file);
    setPickedFileDigest(sha);
    onNotify(`Selected ${file.name}${sha ? ` (SHA-256 ${sha.slice(0, 12)}…)` : ''}.`);
  };

  const handleAddSourceFile = () => {
    const cleanName = newFileName.trim();
    if (!cleanName) {
      setFileError('Choose a local file or enter a supporting file name.');
      return;
    }
    const candidatePath =
      newFilePath.trim() || `${newFileDir === '__custom__' ? '.aihq/files/' : newFileDir}${cleanName}`;
    const pathCheck = validateRelativePath(candidatePath, true);
    if (!pathCheck.ok || !pathCheck.value) {
      setFileError(pathCheck.error ?? 'Invalid relative file path.');
      return;
    }
    if (draft.files.some((f) => f.path.toLowerCase() === pathCheck.value!.toLowerCase())) {
      setFileError(`A supporting file at "${pathCheck.value}" is already recorded.`);
      return;
    }
    setFileError(null);
    onUpdateAdminDraft((d) => ({
      ...d,
      files: [
        ...d.files,
        {
          id: `file-${Date.now()}`,
          name: cleanName,
          path: pathCheck.value!,
          sharedWithMembers: true,
        },
      ],
    }));
    setNewFileName('');
    setNewFilePath('');
    setPickedFileDigest(null);
    onNotify(`Recorded supporting file ${cleanName}.`);
  };

  const handleAddOwnSource = () => {
    const locCheck = validateOwnSourceLocation(srcType, srcLocation);
    if (!locCheck.ok || !locCheck.value) {
      setSrcError(locCheck.error ?? 'Enter a valid source location.');
      return;
    }
    const shaCheck = validateSha256(srcSha, false);
    if (!shaCheck.ok) {
      setSrcError(shaCheck.error ?? 'SHA-256 digest must be 64 hex characters.');
      return;
    }
    if (
      draft.ownSources.some(
        (s) => s.sourceType === srcType && s.location.toLowerCase() === locCheck.value!.toLowerCase()
      )
    ) {
      setSrcError('This source location is already recorded in your draft.');
      return;
    }
    setSrcError(null);
    const rec: OwnSourceRecord = {
      id: `src-${Date.now()}`,
      sourceType: srcType,
      artifactType: artType,
      location: locCheck.value,
      sha256: shaCheck.value || 'unpinned-digest',
      status: shaCheck.value ? 'Digest recorded' : 'Location recorded (digest optional)',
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
    const supportedClients = staticData.clients.filter((c) => c.catalogProfileSupported);
    const coreOnlyClients = staticData.clients.filter((c) => !c.catalogProfileSupported);
    const unsupportedSelectedCount = draft.clients.filter((id) =>
      coreOnlyClients.some((c) => c.id === id)
    ).length;

    return (
      <div className="flex flex-col gap-gutter-lg">
        <PageHeader
          icon="wb:org"
          title="Organization"
          hint="Sets the organization identity and permitted CLI targets for members. Selecting a CLI without a pinned Catalog profile (like Gemini CLI) triggers the real WS2 r8 HTTP 422 refusal in Core policy preview."
          status={
            <span
              className={`inline-flex items-center gap-1.5 font-body text-label-sm ${
                orgIssues.length === 0 ? 'text-success' : 'text-warning font-medium'
              }`}
            >
              <StatusIcon tone={orgIssues.length === 0 ? 'saved' : 'attention'} size="xs" />
              <span>
                {orgIssues.length === 0
                  ? `${draft.organization} · ${plural(draft.clients.length, 'CLI target', 'CLI targets')}`
                  : orgIssues.join(' ')}
              </span>
            </span>
          }
        />

        {/* Organization name & CLI targets */}
        <section
          id="org-identity"
          className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-gutter-lg"
        >
          <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto] gap-gutter-md items-end">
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
                className="px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />
            </div>
            {unsupportedSelectedCount > 0 && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-warning/10 border border-warning/40 font-body text-label-sm text-warning">
                <Icon name="wb:caution" size="xs" />
                <span>
                  {plural(unsupportedSelectedCount, 'Core-only CLI', 'Core-only CLIs')} ticked — Core preview will return HTTP 422
                </span>
              </div>
            )}
          </div>

          <div id="org-targets" className="flex flex-col gap-gutter-md pt-gutter-md border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-1 font-body text-label-md font-medium text-light-on-surface dark:text-dark-on-surface">
                <RequiredLabel complete={cliComplete}>CLI targets members may use</RequiredLabel>
                <InfoHint
                  label="About CLI targets"
                  message="Enterprise Users can only choose from the CLI targets ticked here. The 9 Catalog-profile targets work across Catalog planning and Core policy preview; Core-only targets have no pinned Catalog profile in WS2 r8."
                />
              </div>
              <div className="flex items-center gap-gutter-sm">
                <span className="font-mono text-label-sm tabular-nums text-light-primary dark:text-dark-primary">
                  {draft.clients.length}/{staticData.clients.length} selected
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateAdminDraft((d) => ({
                      ...d,
                      clients: supportedClients.map((c) => c.id),
                    }))
                  }
                  className="font-body text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                >
                  Select all {supportedClients.length} supported
                </button>
                {draft.clients.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onUpdateAdminDraft((d) => ({ ...d, clients: [] }))}
                    className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {supportedClients.map((client) => {
                const checked = draft.clients.includes(client.id);
                return (
                  <label
                    key={client.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-md border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-light-primary-container/50 dark:bg-dark-secondary-container/70 border-light-primary dark:border-dark-primary'
                        : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-light-outline-variant dark:border-dark-outline-variant hover:border-light-outline dark:hover:border-dark-outline'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleClient(client.id)}
                      className="mt-1 accent-light-primary dark:accent-dark-primary cursor-pointer"
                    />
                    <div className="flex flex-col min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                          {client.name}
                        </span>
                        <Tooltip content={`Pinned Catalog profile v${client.profileVersion ?? 1} supported`} align="right">
                          <span className="inline-flex items-center gap-0.5 font-mono text-[11px] text-success shrink-0">
                            <Icon name="check_circle" size="xs" />
                            <span>v{client.profileVersion ?? 1}</span>
                          </span>
                        </Tooltip>
                      </div>
                      <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {client.id} · {client.configDir}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>

            {coreOnlyClients.length > 0 && (
              <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed border-light-outline-variant/70 dark:border-dark-outline-variant/70">
                <div className="flex items-center gap-1.5 font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <Icon name="wb:caution" size="xs" className="text-warning" />
                  <span>Core registry only (no pinned Catalog profile in WS2 r8)</span>
                  <InfoHint
                    label="About Core-only CLI targets"
                    message="These CLIs are known to Core's registry but lack a Catalog tool profile in WS2 r8. Ticking them reproduces the verbatim HTTP 422 unsupported-target refusal during Core policy preview."
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {coreOnlyClients.map((client) => {
                    const checked = draft.clients.includes(client.id);
                    return (
                      <label
                        key={client.id}
                        className={`flex items-start gap-2.5 p-2.5 rounded-md border cursor-pointer transition-colors ${
                          checked
                            ? 'bg-warning/10 border-warning'
                            : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-light-outline-variant dark:border-dark-outline-variant hover:border-warning/60'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleClient(client.id)}
                          className="mt-1 accent-light-primary dark:accent-dark-primary cursor-pointer"
                        />
                        <div className="flex flex-col min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                              {client.name}
                            </span>
                            <span className="font-mono text-[11px] text-warning shrink-0">
                              HTTP 422
                            </span>
                          </div>
                          <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                            {client.id} · {client.configDir}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Publication identity fold */}
        <FoldRegion
          id="org-publication-identity"
          icon="wb:policy"
          title="Publication identity"
          subtitle="Optional steward, contact, and policy repository metadata stamped on shared/exported revisions."
          badge={
            draft.accountable || draft.organizationId ? (
              <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {[draft.organizationId, draft.accountable].filter(Boolean).join(' · ')}
              </span>
            ) : undefined
          }
        >
          {(() => {
            const slugCheck = validateOrgSlug(draft.organizationId);
            const contactCheck = validateEmailOrContact(draft.accountableContact);
            const repoCheck = validateGithubRepo(draft.policyRepository, false);
            const isPresetLabel = (POLICY_LABEL_PRESETS as readonly string[]).includes(draft.policyLabel);
            const labelSelectVal = !draft.policyLabel
              ? ''
              : isPresetLabel
                ? draft.policyLabel
                : '__custom__';
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-body text-label-md font-medium text-light-on-surface dark:text-dark-on-surface">
                    Short ID
                  </span>
                  <input
                    type="text"
                    value={draft.organizationId}
                    onChange={(e) => onUpdateAdminDraft((d) => ({ ...d, organizationId: e.target.value }))}
                    placeholder="lab-org"
                    aria-invalid={!slugCheck.ok}
                    className={`px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface ${
                      slugCheck.ok
                        ? 'border-light-outline dark:border-dark-outline'
                        : 'border-light-error dark:border-dark-error'
                    }`}
                  />
                  {!slugCheck.ok && (
                    <span className="font-body text-label-sm text-light-error dark:text-dark-error">
                      {slugCheck.error}
                    </span>
                  )}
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
                    className="px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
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
                    aria-invalid={!contactCheck.ok}
                    className={`px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border font-body text-body-md text-light-on-surface dark:text-dark-on-surface ${
                      contactCheck.ok
                        ? 'border-light-outline dark:border-dark-outline'
                        : 'border-light-error dark:border-dark-error'
                    }`}
                  />
                  {!contactCheck.ok && (
                    <span className="font-body text-label-sm text-light-error dark:text-dark-error">
                      {contactCheck.error}
                    </span>
                  )}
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
                    aria-invalid={!repoCheck.ok}
                    className={`px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface ${
                      repoCheck.ok
                        ? 'border-light-outline dark:border-dark-outline'
                        : 'border-light-error dark:border-dark-error'
                    }`}
                  />
                  {!repoCheck.ok && (
                    <span className="font-body text-label-sm text-light-error dark:text-dark-error">
                      {repoCheck.error}
                    </span>
                  )}
                </label>
                <div className="flex flex-col gap-gutter-xs md:col-span-2">
                  <span className="font-body text-label-md font-medium text-light-on-surface dark:text-dark-on-surface">
                    Policy label
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      aria-label="Policy label preset"
                      value={labelSelectVal}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === '__custom__') {
                          onUpdateAdminDraft((d) => ({
                            ...d,
                            policyLabel: isPresetLabel || !d.policyLabel ? 'custom-baseline' : d.policyLabel,
                          }));
                        } else {
                          onUpdateAdminDraft((d) => ({ ...d, policyLabel: v }));
                        }
                      }}
                      className="px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface"
                    >
                      <option value="">None (unlabeled)</option>
                      {POLICY_LABEL_PRESETS.map((preset) => (
                        <option key={preset} value={preset}>
                          {preset}
                        </option>
                      ))}
                      <option value="__custom__">Custom label…</option>
                    </select>
                    {labelSelectVal === '__custom__' && (
                      <input
                        type="text"
                        value={draft.policyLabel}
                        onChange={(e) => onUpdateAdminDraft((d) => ({ ...d, policyLabel: e.target.value }))}
                        placeholder="custom-policy-label"
                        className="px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface"
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </FoldRegion>

        {/* Team access fold (explicitly labeled as prototype simulation controls) */}
        <FoldRegion
          id="org-team-access"
          icon="sync"
          title="Team access"
          subtitle="Prototype simulation controls to test Local browser sharing vs. GitHub-managed team access."
          badge={
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Simulated · {store.host.managedMode ? 'GitHub-managed' : 'Local browser'}
            </span>
          }
        >
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-md p-3 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
              <div>
                <p className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                  Policy mode: {store.host.managedMode ? 'GitHub-managed team policy' : 'Local browser sharing'}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {store.host.managedMode
                    ? `Destination: ${store.host.githubDestination.repository} (${store.host.githubDestination.baseBranch})`
                    : 'Local shares update Enterprise User in this browser without fabricating a remote commit SHA.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateHost((h) => ({ ...h, managedMode: !h.managedMode }))
                }
                className="px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                Switch to {store.host.managedMode ? 'Local mode' : 'GitHub-managed mode'}
              </button>
            </div>

            {store.host.managedMode && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateHost((h) => ({ ...h, managedPolicyRead: !h.managedPolicyRead }))
                  }
                  className="px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                >
                  {store.host.managedPolicyRead
                    ? 'Simulate unread team policy ("Unknown until read")'
                    : 'Mark managed team policy as read'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateHost((h) => ({ ...h, signedOut: true }))}
                  className="px-3 py-1.5 rounded-md border border-warning/60 font-body text-label-sm font-medium text-warning hover:bg-warning/10 cursor-pointer"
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
      ? 'Nothing pinned yet'
      : mismatch
        ? 'Version mismatch — host cannot open pinned set'
        : 'Pinned versions match this host';

    const rows = [
      {
        label: 'Core',
        icon: 'wb:policy',
        pinned: draft.versions.core,
        installed: store.host.installedVersions.core,
        differs: Boolean(draft.versions.core && draft.versions.core !== store.host.installedVersions.core),
        note: `commit ${shortHash(PINNED_WS2_R8.identities.packages.core.commit, 10)}`,
      },
      {
        label: 'Catalog',
        icon: 'wb:catalog',
        pinned: draft.versions.catalog,
        installed: store.host.installedVersions.catalog,
        differs: Boolean(draft.versions.catalog && draft.versions.catalog !== store.host.installedVersions.catalog),
        note: `commit ${shortHash(PINNED_WS2_R8.identities.packages.catalog.commit, 10)}`,
      },
      {
        label: 'Scan',
        icon: 'wb:scan',
        pinned: draft.versions.scan,
        installed: store.host.installedVersions.scan,
        differs: Boolean(draft.versions.scan && draft.versions.scan !== store.host.installedVersions.scan),
        note: `release feed: ${PINNED_WS2_R8.identities.scanRelease.status}`,
      },
      {
        label: 'Catalog data',
        icon: 'commit',
        pinned: draft.versions.catalogCommit ? shortHash(draft.versions.catalogCommit, 10) : undefined,
        installed: shortHash(store.host.catalogCommit, 10),
        differs: Boolean(
          draft.versions.catalogCommit && draft.versions.catalogCommit !== store.host.catalogCommit
        ),
        commitUrl: `${store.host.catalogRepo}/commit/${store.host.catalogCommit}`,
        note: `${PINNED_WS2_R8.identities.catalogVerification.state} · ${PINNED_WS2_R8.identities.catalogVerification.sources} sources · ${PINNED_WS2_R8.identities.catalogVerification.profiles} profiles · ${PINNED_WS2_R8.identities.catalogVerification.documents} docs`,
      },
    ];

    return (
      <div className="flex flex-col gap-gutter-lg">
        <PageHeader
          icon="wb:versions"
          title="Version pins"
          hint="Records the exact Core, Catalog, Scan, and Catalog data commit running on this host so policy reviews remain reproducible. If a draft pins a version not installed on this host, Catalog, Own sources, Rules, and Publish are gated."
          status={
            <span
              className={`inline-flex items-center gap-1.5 font-body text-label-sm ${
                mismatch
                  ? 'text-warning font-medium'
                  : hasAnyPin
                    ? 'text-success'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              <StatusIcon tone={mismatch ? 'attention' : hasAnyPin ? 'saved' : 'empty'} size="xs" />
              <span>{verdict}</span>
            </span>
          }
          actions={
            <button
              type="button"
              onClick={handlePinInstalledVersions}
              className="px-3 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
            >
              Pin installed versions
            </button>
          }
        />

        {/* 4-row version table (includes Catalog verification inline so the commit isn't repeated in 3 folds) */}
        <section
          id="versions-table"
          className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container/40 dark:bg-dark-surface-container/40">
                  <th className="py-2.5 pl-4 pr-3 font-body text-label-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Component
                  </th>
                  <th className="py-2.5 px-3 font-body text-label-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Pinned in draft
                  </th>
                  <th className="py-2.5 px-3 font-body text-label-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Installed on host
                  </th>
                  <th className="py-2.5 pl-3 pr-4 font-body text-label-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    WS2 r8 verification
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
                {rows.map((row) => (
                  <tr key={row.label}>
                    <td className="py-2.5 pl-4 pr-3 font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                      <span className="inline-flex items-center gap-2">
                        <Icon name={row.icon} size="xs" className="text-light-primary dark:text-dark-primary" />
                        <span>{row.label}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-body-sm tabular-nums whitespace-nowrap">
                      <span
                        className={
                          row.differs
                            ? 'inline-flex items-center gap-1 text-warning font-semibold'
                            : row.pinned
                              ? 'text-light-on-surface dark:text-dark-on-surface'
                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }
                      >
                        {row.differs && <Icon name="wb:caution" size="xs" />}
                        <span>{row.pinned ?? 'Not pinned'}</span>
                        {row.differs && <span>· differs</span>}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-body-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                      {row.commitUrl ? (
                        <a
                          href={row.commitUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-light-primary dark:text-dark-primary hover:underline"
                        >
                          <span>{row.installed}</span>
                          <Icon name="wb:arrow-up-right" size="xs" />
                        </a>
                      ) : (
                        row.installed
                      )}
                    </td>
                    <td className="py-2.5 pl-3 pr-4 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {row.note}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Version gate test controls (no duplicate "Pin installed" button) */}
        <FoldRegion
          id="versions-saved"
          icon="wb:caution"
          title="Version gate tests"
          subtitle="Simulate a version mismatch to inspect the host version gate, or clear all draft pins."
          badge={
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Simulated test
            </span>
          }
          defaultOpen={mismatch}
        >
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleLoadVersionReference('incompatible')}
              className="px-3 py-1.5 rounded-md border border-warning/60 font-body text-label-sm font-medium text-warning hover:bg-warning/10 cursor-pointer"
            >
              Test mismatch gate (synthetic v0.0.0-mismatch)
            </button>
            <button
              type="button"
              onClick={() => handleLoadVersionReference('clear')}
              className="px-3 py-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
            >
              Clear all pins
            </button>
          </div>
        </FoldRegion>

        <FoldRegion
          id="versions-tech-checks"
          icon="wb:diagnostics"
          title="Technical checks"
          subtitle="Compare installed binaries against the pinned WS2 r8 manifest on demand."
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
              className="self-start px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              Run host version check
            </button>
            {techCheckOut && (
              <pre className="p-3 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface whitespace-pre-wrap">
                {techCheckOut}
              </pre>
            )}
          </div>
        </FoldRegion>

        <FoldRegion
          id="versions-digests"
          icon="commit"
          title="Commits and digests"
          subtitle="Exact WS2 r8 package SHA-256 digests, commits, and Catalog checkout pin."
        >
          <pre className="p-3 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant overflow-x-auto">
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
    const prohibitedSources = [
      ...new Set(
        draft.rules
          .filter((r) => r.subjectKind === 'framework' && r.effect === 'Prohibit' && !isNarrowedRule(r))
          .map((r) => r.subject)
      ),
    ];

    return (
      <CatalogExplorer
        mode="admin"
        persona="admin"
        roleLabel="Enterprise Admin"
        frameworks={staticData.frameworks}
        items={staticData.items}
        allStaticData={staticData}
        selectedItemIds={draft.items}
        selectedClientIds={draft.clients}
        onToggleItem={handleToggleCatalogItem}
        onBatchSelectItems={handleBatchCatalogItems}
        wholeSources={whole}
        limitedSources={limited}
        prohibitedSources={prohibitedSources}
        onToggleWholeSource={handleToggleWholeSource}
        defaultCliId={draft.clients[0] ?? 'claude-code'}
        onNavigate={onNavigate}
        onInspectEvidence={onInspectEvidence}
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

    const trimmedLoc = srcLocation.trim();
    const locValidation = trimmedLoc ? validateOwnSourceLocation(srcType, trimmedLoc) : null;
    const shaValidation = srcSha.trim() ? validateSha256(srcSha, false) : null;
    const sourceRefValidation = validateSourceReference(draft.source);
    const inlineLocCheck = !locValidation
      ? null
      : locValidation.ok
        ? { ok: true, text: `Valid ${srcType.toUpperCase()} reference` }
        : { ok: false, text: locValidation.error ?? 'Invalid source location' };

    return (
      <div className="flex flex-col gap-gutter-lg">
        <input
          ref={supportingFileRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            void handlePickSupportingFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <PageHeader
          icon="wb:byo"
          title="Organization’s own sources"
          hint="Record internal repositories, signed artifacts, and supporting files for member review alongside the pinned Catalog."
          status={
            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {plural(draft.ownSources.length, 'source', 'sources')} ·{' '}
              {plural(draft.files.length, 'file', 'files')} · Personal files:{' '}
              <strong className="text-light-on-surface dark:text-dark-on-surface">
                {draft.personalFilePermission ? 'Permitted' : 'Not permitted'}
              </strong>
            </span>
          }
        />

        {/* Source & supporting files */}
        <section
          id="own-files"
          className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              Source reference &amp; supporting files
            </h2>
            <label className="inline-flex items-center gap-2 cursor-pointer font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
              <input
                type="checkbox"
                checked={draft.personalFilePermission}
                onChange={(e) =>
                  onUpdateAdminDraft((d) => ({ ...d, personalFilePermission: e.target.checked }))
                }
                className="accent-light-primary dark:accent-dark-primary cursor-pointer"
              />
              <span>Allow members to add personal instruction files</span>
            </label>
          </div>

          <label className="flex flex-col gap-gutter-xs max-w-xl">
            <span className="font-body text-label-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Internal source reference (optional)
            </span>
            <input
              type="text"
              value={draft.source}
              onChange={(e) => onUpdateAdminDraft((d) => ({ ...d, source: e.target.value }))}
              placeholder="e.g., git@github.com:org/internal-skills.git or https://github.com/org/skills"
              aria-invalid={!sourceRefValidation.ok}
              className={`px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface ${
                sourceRefValidation.ok
                  ? 'border-light-outline dark:border-dark-outline'
                  : 'border-light-error dark:border-dark-error'
              }`}
            />
            {!sourceRefValidation.ok && (
              <span className="font-body text-label-sm text-light-error dark:text-dark-error">
                {sourceRefValidation.error}
              </span>
            )}
          </label>

          <div className="flex flex-col gap-2.5 pt-3 border-t border-light-outline-variant/70 dark:border-dark-outline-variant/70">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-body text-label-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                Supporting files
              </span>
              <button
                type="button"
                onClick={() => supportingFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-high font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary cursor-pointer"
              >
                <Icon name="upload" size="xs" />
                <span>Browse local file</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[170px_minmax(0,1fr)_minmax(0,1.2fr)_auto] gap-2 items-end">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Target folder
                </span>
                <select
                  value={newFileDir}
                  onChange={(e) => {
                    const nextDir = e.target.value;
                    setNewFileDir(nextDir);
                    if (newFileName.trim() && nextDir !== '__custom__') {
                      setNewFilePath(`${nextDir}${newFileName.trim()}`);
                    }
                    setFileError(null);
                  }}
                  className="px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface"
                >
                  <option value=".aihq/files/">.aihq/files/</option>
                  <option value=".aihq/rules/">.aihq/rules/</option>
                  <option value=".claude/">.claude/</option>
                  <option value=".codex/">.codex/</option>
                  <option value="docs/">docs/</option>
                  <option value="__custom__">Custom path…</option>
                </select>
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Supporting file name
                </span>
                <input
                  type="text"
                  value={newFileName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewFileName(val);
                    if (newFileDir !== '__custom__') {
                      setNewFilePath(val.trim() ? `${newFileDir}${val.trim()}` : '');
                    }
                    setFileError(null);
                  }}
                  placeholder="security-charter.md"
                  className="px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Relative path
                </span>
                <input
                  type="text"
                  value={newFilePath}
                  onChange={(e) => {
                    setNewFilePath(e.target.value);
                    setFileError(null);
                  }}
                  placeholder=".aihq/files/security-charter.md"
                  className="px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface"
                />
              </label>
              <button
                type="button"
                onClick={handleAddSourceFile}
                className="px-3 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                Add file
              </button>
            </div>
            {pickedFileDigest && (
              <span className="font-mono text-label-sm text-success">
                Computed SHA-256: {pickedFileDigest.slice(0, 24)}…
              </span>
            )}
            {fileError && (
              <span className="font-body text-label-sm text-light-error dark:text-dark-error">
                {fileError}
              </span>
            )}
          </div>

          {draft.files.length > 0 && (
            <ul className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
              {draft.files.map((f) => (
                <li key={f.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 min-w-0">
                    <Icon name="kind_document" size="xs" className="text-cyan-600 dark:text-cyan-400" />
                    <span className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                      {f.name}
                    </span>
                    <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {f.path}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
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
          className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-gutter-md"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              Recorded sources ({draft.ownSources.length})
            </h2>
            {inlineLocCheck && (
              <span
                className={`inline-flex items-center gap-1 font-mono text-label-sm ${
                  inlineLocCheck.ok ? 'text-success' : 'text-light-error dark:text-dark-error'
                }`}
              >
                <Icon name={inlineLocCheck.ok ? 'check_circle' : 'wb:caution'} size="xs" />
                <span>{inlineLocCheck.text}</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-body text-label-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                Source type
              </span>
              <select
                value={srcType}
                onChange={(e) => setSrcType(e.target.value as OwnSourceRecord['sourceType'])}
                className="px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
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
                className="px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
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
                placeholder={
                  srcType === 'oci'
                    ? 'ghcr.io/org/audit-skill:v1.0.0'
                    : srcType === 'pypi'
                      ? 'internal-mcp-server==1.2.0'
                      : srcType === 'classify'
                        ? 'internal/custom-skill-pack'
                        : 'https://artifacts.example.org/skills/audit-v1.tar.gz'
                }
                aria-invalid={Boolean(locValidation && !locValidation.ok)}
                className={`px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface ${
                  locValidation && !locValidation.ok
                    ? 'border-light-error dark:border-dark-error'
                    : 'border-light-outline dark:border-dark-outline'
                }`}
              />
            </label>
            <label className="flex flex-col gap-gutter-xs md:col-span-2">
              <span className="font-body text-label-sm font-medium text-light-on-surface dark:text-dark-on-surface inline-flex items-center gap-1">
                <span>SHA-256 digest (optional)</span>
                <InfoHint
                  label="About SHA-256 digest"
                  message="Pinning a 64-character SHA-256 digest verifies the downloaded artifact hasn't changed between review and member install."
                />
              </span>
              <input
                type="text"
                value={srcSha}
                onChange={(e) => {
                  setSrcSha(e.target.value);
                  setSrcError(null);
                }}
                placeholder="64-character hex digest"
                aria-invalid={Boolean(shaValidation && !shaValidation.ok)}
                className={`px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface ${
                  shaValidation && !shaValidation.ok
                    ? 'border-light-error dark:border-dark-error'
                    : 'border-light-outline dark:border-dark-outline'
                }`}
              />
              {shaValidation && !shaValidation.ok && (
                <span className="font-body text-label-sm text-light-error dark:text-dark-error">
                  {shaValidation.error}
                </span>
              )}
            </label>
          </div>

          {srcError && (
            <p className="font-body text-body-sm text-light-error dark:text-dark-error">{srcError}</p>
          )}

          <div>
            <button
              type="button"
              onClick={handleAddOwnSource}
              className="px-4 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
            >
              Record source in draft
            </button>
          </div>

          {draft.ownSources.length > 0 && (
            <ul className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 border-t border-light-outline-variant dark:border-dark-outline-variant">
              {draft.ownSources.map((s) => {
                const kMeta = KIND_META[s.artifactType];
                const isUnpinned = !s.sha256 || s.sha256 === 'unpinned-digest';
                return (
                  <li key={s.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-col min-w-0">
                      <span className="inline-flex items-center gap-1.5 font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface">
                        <Icon name={kMeta.icon} size="xs" className={kMeta.colorClass} />
                        <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {s.sourceType} · {s.artifactType}
                        </span>
                        <span className="truncate">{s.location}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                        {isUnpinned ? (
                          <Tooltip content="No SHA-256 digest recorded — add a 64-character hex digest for reproducible verification" align="left">
                            <span className="inline-flex items-center gap-1 text-warning">
                              <Icon name="wb:caution" size="xs" />
                              <span>Unpinned digest</span>
                            </span>
                          </Tooltip>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-success">
                            <Icon name="check_circle" size="xs" />
                            <span>sha256 {shortHash(s.sha256, 12)}</span>
                          </span>
                        )}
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
                );
              })}
            </ul>
          )}
        </section>

        <FoldRegion
          id="own-record-check"
          icon="search"
          title="Ad-hoc content record validator"
          subtitle="Validate any HTTPS URL, OCI tag, or SHA-256 digest without adding it to the draft."
        >
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={recordCheckInput}
              onChange={(e) => setRecordCheckInput(e.target.value)}
              placeholder="Paste URL or SHA-256 digest…"
              className="flex-1 min-w-[220px] px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface"
            />
            <button
              type="button"
              onClick={handleRunRecordCheck}
              className="px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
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
          icon="wb:files"
          title="Installed changes"
          subtitle="Files placed on this host and what removing them would change."
          badge={
            <span className="font-mono text-label-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {store.installedChanges.length} recorded
            </span>
          }
        >
          {store.installedChanges.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              No installed changes recorded on this host.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
              {store.installedChanges.map((ch) => (
                <li key={ch.id} className="py-2 flex flex-wrap items-center justify-between gap-gutter-md">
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
                      className="px-2.5 py-1 rounded border border-light-outline dark:border-dark-outline font-body text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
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
  const { whole: draftWhole } = getWholeSources(draft);

  // Compute concrete diff vs. currently shared/published revision (POL-017)
  const revisionDiffs: string[] = [];
  if (store.published) {
    const prev = store.published.selection;
    if (prev.organization !== draft.organization) {
      revisionDiffs.push(`Organization: "${prev.organization}" → "${draft.organization}"`);
    }
    const addedFw = draftWhole.filter((f) => !prev.permittedFrameworks.includes(f));
    const removedFw = prev.permittedFrameworks.filter((f) => !draftWhole.includes(f));
    if (addedFw.length > 0) revisionDiffs.push(`+ whole sources: ${addedFw.join(', ')}`);
    if (removedFw.length > 0) revisionDiffs.push(`− whole sources: ${removedFw.join(', ')}`);
    const cliDelta = draft.clients.length - prev.clients.length;
    if (cliDelta !== 0 || draft.clients.some((c) => !prev.clients.includes(c))) {
      revisionDiffs.push(`CLI targets: ${prev.clients.length} → ${draft.clients.length}`);
    }
    if (prev.mcpPermission !== draft.mcpPermission) {
      revisionDiffs.push(`MCP permission: ${prev.mcpPermission} → ${draft.mcpPermission}`);
    }
    if (prev.items.length !== draft.items.length) {
      revisionDiffs.push(`Single Catalog items: ${prev.items.length} → ${draft.items.length}`);
    }
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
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

      <PageHeader
        icon="wb:publish"
        title="Publish to members"
        hint="Sharing in this browser immediately updates Enterprise User restrictions here without fabricating a remote GitHub commit SHA. Remote GitHub publishing is unavailable in the pinned WS2 r8 capture."
        status={
          <span
            className={`inline-flex items-center gap-1.5 font-body text-label-sm ${
              canShareLocally ? 'text-success' : 'text-warning font-medium'
            }`}
          >
            <StatusIcon tone={canShareLocally ? 'saved' : 'attention'} size="xs" />
            <span>
              {canShareLocally
                ? 'Ready to share in this browser'
                : !reviewed
                  ? 'Review required before sharing'
                  : `${problems.length} draft check(s) remaining`}
            </span>
          </span>
        }
      />

      {/* Unified 2-column Readiness & Share Handoff */}
      <section
        id="publish-handoff"
        className="scroll-mt-32 grid grid-cols-1 xl:grid-cols-2 gap-gutter-md"
      >
        <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-gutter-sm">
          <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
            Before publishing
          </h2>
          <ul className="flex flex-col divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50">
            <li className="py-2 flex items-center justify-between gap-2">
              <span className="flex items-start gap-2 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                <StatusIcon
                  tone={reviewed ? 'saved' : draft.reviewedSignature ? 'attention' : 'empty'}
                  size="xs"
                  className="mt-0.5"
                />
                <span>
                  <strong>Review:</strong>{' '}
                  {reviewed
                    ? `Recorded at ${draft.reviewTimestamp ?? 'this visit'} for this exact draft`
                    : draft.reviewedSignature
                      ? 'Out of date — draft changed since last review'
                      : 'Not reviewed yet'}
                </span>
              </span>
              {!reviewed && (
                <button
                  type="button"
                  onClick={() => onNavigate('review')}
                  className="font-body text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer shrink-0"
                >
                  Open Review
                </button>
              )}
            </li>
            <li className="py-2 flex items-center justify-between gap-2">
              <span className="flex items-start gap-2 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                <StatusIcon tone={problems.length === 0 ? 'saved' : 'attention'} size="xs" className="mt-0.5" />
                <span>
                  <strong>Draft checks:</strong>{' '}
                  {problems.length === 0 ? 'All required fields and version pins present' : problems.join(' ')}
                </span>
              </span>
              {problems.length > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('organization')}
                  className="font-body text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer shrink-0"
                >
                  Fix
                </button>
              )}
            </li>
            <li className="py-2 flex items-start gap-2 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
              <Icon name="commit" size="xs" className="mt-0.5 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
              <span className="min-w-0 break-words">
                <strong>GitHub destination:</strong> {store.host.githubDestination.repository} (
                {store.host.githubDestination.baseBranch} ·{' '}
                <code className="font-mono text-label-sm">{store.host.githubDestination.policyPath}</code>)
              </span>
            </li>
          </ul>
        </div>

        <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-1.5">
            <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              Share or publish this revision
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Sharing locally applies this exact draft to Enterprise User in this browser. No remote GitHub publish capture exists in WS2 r8.
            </p>
            {store.published && (
              <div className="mt-1 p-2.5 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant/80 dark:border-dark-outline-variant/80">
                <span className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Diff vs. active revision {shortRevision(store.published.revision)}:
                </span>
                {revisionDiffs.length === 0 ? (
                  <span className="font-mono text-label-sm text-success">
                    Matches active revision (no policy changes)
                  </span>
                ) : (
                  <ul className="mt-1 flex flex-col gap-0.5 font-mono text-label-sm text-light-on-surface dark:text-dark-on-surface">
                    {revisionDiffs.map((d) => (
                      <li key={d}>• {d}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!canShareLocally}
              onClick={() => onPublish('shared locally')}
              className="px-4 py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              Share revision in this browser
            </button>
            <Tooltip content="Not captured in WS2 r8 — clicking explains the exact contract boundary without fabricating a remote commit SHA." align="left">
              <button
                type="button"
                onClick={() => onPublish('github')}
                className="px-3 py-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-body text-label-md font-medium hover:border-warning cursor-pointer"
              >
                Publish to GitHub (unavailable)
              </button>
            </Tooltip>
          </div>
        </div>
      </section>

      {/* Current live revision & history */}
      <section
        id="publish-current"
        className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-gutter-md"
      >
        <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
          {store.host.managedMode ? 'What members receive' : 'What this browser holds'}
        </h2>

        {!store.published ? (
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {store.host.managedMode && !store.host.managedPolicyRead
              ? UNKNOWN_POLICY
              : 'Nothing has been shared or published yet.'}
          </p>
        ) : (
          <div className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-3 flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                Revision {shortRevision(store.published.revision)}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-success/15 text-success font-body text-label-sm font-medium">
                <Icon name="check_circle" size="xs" />
                <span>{store.published.origin === 'github' ? 'Published on GitHub' : 'Shared in this browser'}</span>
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
          <div className="pt-2 border-t border-light-outline-variant/70 dark:border-dark-outline-variant/70">
            <h3 className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1.5">
              Revision history ({store.policyHistory.length})
            </h3>
            <ul className="flex flex-col gap-1 font-mono text-label-sm">
              {store.policyHistory.map((rev) => (
                <li
                  key={`${rev.revision}-${rev.publishedAt}`}
                  className="flex flex-wrap items-center justify-between gap-2 text-light-on-surface-variant dark:text-dark-on-surface-variant"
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

      {/* Compact draft file bar */}
      <section
        id="publish-keep"
        className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-1.5">
          <Icon name="download" size="xs" className="text-light-on-surface-variant dark:text-dark-on-surface-variant" />
          <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
            Draft JSON file
          </h2>
          <InfoHint
            label="About draft JSON export"
            message="Exports or imports the recorded aih-workbench-team-selection/1 schema so you can archive a draft or hand off the exact file to an Enterprise User."
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              downloadJsonFile(
                `aihq-team-selection-${(draft.organizationId || 'org').toLowerCase()}.json`,
                buildRecordedTeamSelectionExport(draft)
              );
              onNotify('Exported team selection JSON (aih-workbench-team-selection/1).');
            }}
            className="px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            Export team selection JSON
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            Open draft JSON
          </button>
        </div>
      </section>
    </div>
  );
};
