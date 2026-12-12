import React, { useRef, useState } from 'react';
import {
  CatalogItem,
  OwnSourceRecord,
  PINNED_WS2_R8,
  PlaceId,
  PreparedReview,
  ProjectActivityWord,
  UserDraft,
  WorkbenchStaticData,
  WorkbenchStore,
} from '../types/workbench';
import {
  buildRecordedIndividualSetupExport,
  CatalogPlanPreviewResult,
  downloadJsonFile,
  getActiveUserDraft,
  getAttentionRows,
  getMemberConditionText,
  getSelectionCondition,
  isMemberPrepareBlocked,
  plural,
  previewCatalogPlan,
  restrictEnterpriseData,
  ROLE_META,
  shortHash,
  shortRevision,
} from '../utils/workbenchLogic';
import { CatalogExplorer } from './CatalogExplorer';
import { SetupMapCanvas } from './SetupMapCanvas';
import { FoldRegion, RequiredLabel, StateDot } from './UiPrimitives';

interface UserPlacesProps {
  place: 'team' | 'targets' | 'catalog' | 'own' | 'tool-setup' | 'project' | 'reuse';
  store: WorkbenchStore;
  staticData: WorkbenchStaticData;
  projectWord: ProjectActivityWord;
  preparedReview: PreparedReview | null;
  onUpdateUserDraft: (updater: (d: UserDraft) => UserDraft) => void;
  onUpdateHost: (updater: (h: WorkbenchStore['host']) => WorkbenchStore['host']) => void;
  onImportTeamSelection: (file: File) => void;
  onImportUserSetup: (file: File) => void;
  onSetProjectWord: (w: ProjectActivityWord) => void;
  onPrepareReview: (clientId: string, recipeOrigin?: string) => void;
  onApproveAndApply: () => void;
  onCancelPreparedReview: () => void;
  onTogglePreparedApproval: (approved: boolean) => void;
  onRemoveInstalledChange: (id: string) => void;
  onResetCurrentDraft: () => void;
  onNavigate: (place: PlaceId) => void;
  onNotify: (msg: string) => void;
}

export const UserPlaces: React.FC<UserPlacesProps> = ({
  place,
  store,
  staticData,
  projectWord,
  preparedReview,
  onUpdateUserDraft,
  onUpdateHost,
  onImportTeamSelection,
  onImportUserSetup,
  onSetProjectWord,
  onPrepareReview,
  onApproveAndApply,
  onCancelPreparedReview,
  onTogglePreparedApproval,
  onRemoveInstalledChange,
  onResetCurrentDraft,
  onNavigate,
  onNotify,
}) => {
  const role = store.role;
  const draft = getActiveUserDraft(store);
  const roleMeta = ROLE_META[role];
  const isEnterprise = role === 'enterprise';
  const selectionCond = getSelectionCondition(store);
  const attentionRows = getAttentionRows(store, staticData);
  const prepareBlocked = isMemberPrepareBlocked(store);

  const roleData = isEnterprise
    ? restrictEnterpriseData(staticData, store.published)
    : {
        clients: staticData.clients,
        frameworks: staticData.frameworks,
        items: staticData.items,
        excludedCount: 0,
      };

  // Interactive local UI state
  const [mapHidden, setMapHidden] = useState(false);
  const [fitResults, setFitResults] = useState<Record<string, string>>({});
  const [expandedBaseLists, setExpandedBaseLists] = useState<Record<string, boolean>>({});
  const [baseMemberSearch, setBaseMemberSearch] = useState<Record<string, string>>({});
  const [compareSearch, setCompareSearch] = useState('');
  const [compareItemId, setCompareItemId] = useState(
    staticData.items.find((i) => i.itemId === 'superpowers.skill.brainstorming')?.id ??
      staticData.items[0]?.id ??
      ''
  );

  // Own material inputs
  const [newFileName, setNewFileName] = useState('');
  const [newFilePath, setNewFilePath] = useState('');
  const [srcType, setSrcType] = useState<OwnSourceRecord['sourceType']>('https');
  const [artType, setArtType] = useState<OwnSourceRecord['artifactType']>('skill');
  const [srcLocation, setSrcLocation] = useState('');
  const [srcSha, setSrcSha] = useState('');
  const [srcError, setSrcError] = useState<string | null>(null);
  const [recordCheckInput, setRecordCheckInput] = useState('');
  const [recordCheckOut, setRecordCheckOut] = useState<string | null>(null);

  // Tool setup & private inputs (never persisted)
  const [privateInputs, setPrivateInputs] = useState<Record<string, string>>({});
  const [toolPreviewOut, setToolPreviewOut] = useState<string | null>(null);

  // Project place states
  const [selectedProjectCli, setSelectedProjectCli] = useState<string>(
    draft.clients[0] ?? roleData.clients[0]?.id ?? 'claude-code'
  );
  const [useProjectFolder, setUseProjectFolder] = useState(true);
  const [planResult, setPlanResult] = useState<CatalogPlanPreviewResult | null>(null);
  const [batchFolders, setBatchFolders] = useState('/workspace/service-a\n/workspace/service-b');
  const [batchPreview, setBatchPreview] = useState<string | null>(null);
  const [nativeCheckOut, setNativeCheckOut] = useState<string | null>(null);
  const [declarationPreview, setDeclarationPreview] = useState<string | null>(null);

  const teamFileRef = useRef<HTMLInputElement>(null);
  const setupFileRef = useRef<HTMLInputElement>(null);

  const toggleClient = (clientId: string) => {
    onUpdateUserDraft((d) => {
      const has = d.clients.includes(clientId);
      return {
        ...d,
        clients: has ? d.clients.filter((c) => c !== clientId) : [...d.clients, clientId],
      };
    });
  };

  const setClientBase = (clientId: string, fwId: string) => {
    onUpdateUserDraft((d) => {
      const nextBases = { ...d.bases };
      const nextBaseItems = { ...d.baseItems };
      if (!fwId) {
        delete nextBases[clientId];
        delete nextBaseItems[clientId];
      } else {
        nextBases[clientId] = fwId;
        nextBaseItems[clientId] = roleData.items
          .filter((i) => i.framework === fwId && i.clients.includes(clientId))
          .map((i) => i.id);
      }
      return { ...d, bases: nextBases, baseItems: nextBaseItems };
    });
  };

  const toggleBaseItem = (clientId: string, itemId: string) => {
    onUpdateUserDraft((d) => {
      const curr = d.baseItems[clientId] ?? [];
      const has = curr.includes(itemId);
      return {
        ...d,
        baseItems: {
          ...d.baseItems,
          [clientId]: has ? curr.filter((x) => x !== itemId) : [...curr, itemId],
        },
      };
    });
  };

  const toggleGlobalItem = (itemId: string) => {
    onUpdateUserDraft((d) => {
      const has = d.items.includes(itemId);
      return {
        ...d,
        items: has ? d.items.filter((x) => x !== itemId) : [...d.items, itemId],
      };
    });
  };

  const batchGlobalItems = (itemIds: string[], action: 'add' | 'remove') => {
    const idSet = new Set(itemIds);
    onUpdateUserDraft((d) => {
      if (action === 'remove') {
        return { ...d, items: d.items.filter((x) => !idSet.has(x)) };
      }
      const existing = new Set(d.items);
      const next = [...d.items];
      for (const id of itemIds) {
        if (!existing.has(id)) next.push(id);
      }
      return { ...d, items: next };
    });
  };

  // =========================================================================
  // PLACE: TEAM POLICY (Enterprise User)
  // =========================================================================
  if (place === 'team') {
    const pub = store.published;
    const compareItem = staticData.items.find((i) => i.id === compareItemId);
    const isCompareAllowed = compareItem ? roleData.items.some((i) => i.id === compareItem.id) : false;

    return (
      <div className="flex flex-col gap-gutter-xl">
        <input
          ref={teamFileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              onImportTeamSelection(f);
              e.target.value = '';
            }
          }}
        />

        <header className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-sm uppercase tracking-wider text-light-primary dark:text-dark-primary">
            Your team’s policy · {roleMeta.label}
          </span>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Team policy
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            The organization selection or managed policy your Tools and Catalog choices come from.
          </p>
        </header>

        {/* Active team selection card */}
        <section
          id="team-selection"
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
        >
          {store.host.managedMode && !store.host.managedPolicyRead ? (
            <div className="rounded-md bg-warning/10 border border-warning/40 p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="flex items-start gap-gutter-sm">
                <StateDot tone="wait" className="mt-1.5" />
                <div>
                  <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    Team policy not read in this visit
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Read the managed policy from {store.host.githubDestination.repository} before choosing Tools or preparing changes.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onUpdateHost((h) => ({ ...h, managedPolicyRead: true }));
                  onNotify('Read managed team policy from GitHub.');
                }}
                className="px-gutter-lg py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
              >
                Read team policy now
              </button>
            </div>
          ) : !pub ? (
            <div className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <StateDot tone="empty" />
                <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  No team selection is open in this browser
                </h2>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Switch to <strong>Enterprise Admin › Publish</strong> to share or publish a revision, or open an exported selection JSON file here.
              </p>
              <div className="flex flex-wrap gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => teamFileRef.current?.click()}
                  className="px-gutter-md py-2 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                >
                  Open selection JSON file
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-sm">
                  <StateDot tone="saved" />
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {pub.selection.organization} · Revision {shortRevision(pub.revision)}
                  </h2>
                </div>
                <span className="px-2 py-0.5 rounded bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-body text-label-sm font-medium">
                  {pub.origin === 'github'
                    ? 'Published on GitHub'
                    : pub.origin === 'shared locally'
                      ? 'Shared in this browser'
                      : 'Opened from file'}
                </span>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
                <div className="p-gutter-md rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <dt className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Offered CLI targets
                  </dt>
                  <dd className="font-title text-title-md tabular-nums text-light-on-surface dark:text-dark-on-surface mt-0.5">
                    {roleData.clients.length}
                  </dd>
                </div>
                <div className="p-gutter-md rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <dt className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Permitted whole sources
                  </dt>
                  <dd className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface mt-0.5">
                    {pub.selection.permittedFrameworks.length > 0
                      ? pub.selection.permittedFrameworks.join(', ')
                      : 'None'}
                  </dd>
                </div>
                <div className="p-gutter-md rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <dt className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Available / excluded items
                  </dt>
                  <dd className="font-body text-body-md tabular-nums text-light-on-surface dark:text-dark-on-surface mt-0.5">
                    {roleData.items.length} offered · {roleData.excludedCount} excluded
                  </dd>
                </div>
                <div className="p-gutter-md rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <dt className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    MCP &amp; personal files
                  </dt>
                  <dd className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface mt-0.5">
                    MCP: {pub.selection.mcpPermission} · Personal:{' '}
                    {pub.selection.personalFilePermission ? 'Allowed' : 'Restricted'}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-sm">
                <button
                  type="button"
                  onClick={() => teamFileRef.current?.click()}
                  className="px-gutter-md py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                >
                  Open another selection JSON
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('targets')}
                  className="px-gutter-md py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
                >
                  Choose Tools and bases
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Why a choice is allowed or refused */}
        <section
          id="team-compare"
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md"
        >
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Why a choice is allowed or refused
          </h2>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <input
              type="search"
              value={compareSearch}
              onChange={(e) => setCompareSearch(e.target.value)}
              placeholder="Filter 990 Catalog items…"
              className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
            />
            <select
              value={compareItemId}
              onChange={(e) => setCompareItemId(e.target.value)}
              className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface dark:text-dark-on-surface max-w-full"
            >
              {staticData.items
                .filter((item) => {
                  const q = compareSearch.trim().toLowerCase();
                  return (
                    !q ||
                    item.title.toLowerCase().includes(q) ||
                    item.itemId.toLowerCase().includes(q) ||
                    item.frameworkName.toLowerCase().includes(q)
                  );
                })
                .slice(0, 60)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} ({item.frameworkName})
                  </option>
                ))}
            </select>
            {compareItem && (
              <span
                className={`px-gutter-md py-1.5 rounded-md font-body text-body-sm border ${
                  !pub
                    ? 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    : isCompareAllowed
                      ? 'bg-success-container/40 border-success/40 text-light-on-surface dark:text-dark-on-surface'
                      : 'bg-warning/10 border-warning/40 text-warning'
                }`}
              >
                {!pub
                  ? 'No team selection open yet.'
                  : isCompareAllowed
                    ? `Allowed: "${compareItem.title}" is permitted under ${compareItem.frameworkName} in revision ${shortRevision(pub.revision)}.`
                    : `Refused: "${compareItem.title}" (${compareItem.frameworkName}) is not permitted by revision ${shortRevision(pub.revision)}.`}
              </span>
            )}
          </div>
        </section>

        <FoldRegion
          id="team-inputs"
          title="Inputs this policy uses"
          subtitle="Published rules and pinned version set read from the team selection."
        >
          <pre className="p-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant overflow-x-auto">
            {JSON.stringify(pub ?? { status: 'no_team_selection_open' }, null, 2)}
          </pre>
        </FoldRegion>
      </div>
    );
  }

  // =========================================================================
  // PLACE: TOOLS AND BASES
  // =========================================================================
  if (place === 'targets') {
    const validClients = draft.clients.filter((id) => roleData.clients.some((c) => c.id === id));

    return (
      <div className="flex flex-col gap-gutter-xl">
        <header className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-sm uppercase tracking-wider text-light-primary dark:text-dark-primary">
            Choose your setup · {roleMeta.label}
          </span>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Tools and bases
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {isEnterprise
              ? `Offered Tools from your team selection: ${roleData.clients.length > 0 ? roleData.clients.map((c) => c.name).join(', ') : 'Waiting on team selection'}.`
              : 'Pick your CLI Tools, choose a base framework for each, or explore items on the Setup Map.'}
          </p>
        </header>

        {/* Individual User Interactive Setup Map */}
        {!isEnterprise && !mapHidden && (
          <SetupMapCanvas
            draft={draft}
            staticData={staticData}
            onToggleBaseItem={toggleBaseItem}
            onToggleGlobalItem={toggleGlobalItem}
            onSkipMap={() => setMapHidden(true)}
          />
        )}
        {!isEnterprise && mapHidden && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setMapHidden(false)}
              className="px-gutter-md py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              Show interactive Setup Map
            </button>
          </div>
        )}

        {/* Attention rows for Targets */}
        {attentionRows.filter((r) => r.place === 'targets').length > 0 && (
          <div className="rounded-lg bg-warning/10 border border-warning/40 p-gutter-lg flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-sm text-warning">Choices needing attention</h2>
            {attentionRows
              .filter((r) => r.place === 'targets')
              .map((row) => (
                <p key={row.id} className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                  <strong>{row.subject}:</strong> {row.text}
                </p>
              ))}
          </div>
        )}

        {/* Choose CLI targets & Scope */}
        <section
          id="targets-choose"
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              <RequiredLabel complete={validClients.length > 0}>Choose CLI targets</RequiredLabel>
            </h2>
            <div className="flex items-center gap-gutter-sm">
              <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Scope:
              </span>
              <div className="inline-flex rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high p-0.5 border border-light-outline-variant dark:border-dark-outline-variant">
                {(
                  [
                    ['project', `Project folder (${store.host.projectFolder})`],
                    ['user', 'User · across projects'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onUpdateUserDraft((d) => ({ ...d, scope: val }))}
                    className={`px-gutter-md py-1 rounded font-body text-label-sm cursor-pointer transition-colors ${
                      draft.scope === val
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-medium'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {selectionCond ? (
            <p className="font-body text-body-md text-warning">
              Waiting: {selectionCond}. Open Team policy to load offered CLI targets.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-sm">
              {roleData.clients.map((cli) => {
                const checked = draft.clients.includes(cli.id);
                return (
                  <label
                    key={cli.id}
                    className={`flex items-start gap-gutter-sm p-gutter-md rounded-md border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-light-primary-container/50 dark:bg-dark-secondary-container/60 border-light-primary dark:border-dark-primary'
                        : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-light-outline-variant dark:border-dark-outline-variant hover:border-light-outline dark:hover:border-dark-outline'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleClient(cli.id)}
                      className="mt-1 accent-light-primary dark:accent-dark-primary cursor-pointer"
                    />
                    <div className="flex flex-col">
                      <span className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                        {cli.name}
                      </span>
                      <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {cli.id} · {cli.configDir}
                      </span>
                      <span
                        className={`font-body text-label-sm mt-0.5 ${
                          cli.catalogProfileSupported
                            ? 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                            : 'text-warning font-medium'
                        }`}
                      >
                        {cli.catalogProfileSupported
                          ? `Catalog profile v${cli.profileVersion ?? 1}`
                          : 'Core registry only · no Catalog profile'}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </section>

        {/* Per-Tool Framework Cards */}
        {validClients.length > 0 && (
          <section id="targets-bases" className="flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Base framework per Tool
            </h2>
            <div className="grid grid-cols-1 gap-gutter-md">
              {validClients.map((clientId) => {
                const cli = staticData.clients.find((c) => c.id === clientId);
                if (!cli) return null;
                const currentBase = draft.bases[clientId] ?? '';
                const sameBasePeers = validClients
                  .filter((other) => other !== clientId && currentBase && draft.bases[other] === currentBase)
                  .map((other) => staticData.clients.find((c) => c.id === other)?.name ?? other);
                const fwItems = currentBase
                  ? roleData.items.filter((i) => i.framework === currentBase)
                  : [];
                const activeBaseItems = draft.baseItems[clientId] ?? [];
                const showAllBaseMembers = Boolean(expandedBaseLists[clientId]);
                const baseQuery = (baseMemberSearch[clientId] ?? '').trim().toLowerCase();
                const filteredFwItems = baseQuery
                  ? fwItems.filter(
                      (i) =>
                        i.title.toLowerCase().includes(baseQuery) ||
                        i.itemId.toLowerCase().includes(baseQuery) ||
                        i.kind.toLowerCase().includes(baseQuery)
                    )
                  : fwItems;
                const displayedFwItems = showAllBaseMembers
                  ? filteredFwItems
                  : filteredFwItems.slice(0, 24);

                return (
                  <div
                    key={clientId}
                    className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                      <div>
                        <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                          {cli.name} framework
                        </h3>
                        {sameBasePeers.length > 0 && (
                          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Same base as {sameBasePeers.join(', ')}
                          </p>
                        )}
                      </div>
                      <div className="min-w-0 max-w-full flex flex-wrap items-center gap-gutter-sm">
                        <select
                          aria-label={`${cli.name} framework`}
                          value={currentBase}
                          onChange={(e) => setClientBase(clientId, e.target.value)}
                          className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                        >
                          <option value="">Choose later (no base yet)</option>
                          {roleData.frameworks.map((fw) => (
                            <option key={fw.id} value={fw.id}>
                              {fw.name} (v{fw.version} · {fw.itemCount} items)
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            if (!cli.catalogProfileSupported) {
                              setFitResults((prev) => ({
                                ...prev,
                                [clientId]: `${cli.name} (${cli.id}) has no Catalog profile in WS2 r8 — Catalog planning refuses unsupported targets (HTTP 422).`,
                              }));
                              return;
                            }
                            const fwName =
                              staticData.frameworks.find((f) => f.id === currentBase)?.name ?? 'no base';
                            const supportedCount = fwItems.filter((i) => i.clients.includes(clientId)).length;
                            setFitResults((prev) => ({
                              ...prev,
                              [clientId]: currentBase
                                ? `${cli.name} (profile v${cli.profileVersion ?? 1}) fit for ${fwName}: ${supportedCount}/${fwItems.length} base items supported (${cli.configDir}).`
                                : `Choose a base framework for ${cli.name} to check compatibility.`,
                            }));
                          }}
                          className="px-gutter-md py-2 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                        >
                          Check framework fit for {cli.name}
                        </button>
                      </div>
                    </div>

                    {fitResults[clientId] && (
                      <p className="font-mono text-body-sm text-light-primary dark:text-dark-primary">
                        {fitResults[clientId]}
                      </p>
                    )}

                    {fwItems.length > 0 && (
                      <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                          <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            Base members ({activeBaseItems.length}/{fwItems.length} included
                            {baseQuery ? ` · ${filteredFwItems.length} matching` : ''})
                          </span>
                          <div className="flex flex-wrap items-center gap-gutter-sm">
                            {fwItems.length > 12 && (
                              <input
                                type="search"
                                value={baseMemberSearch[clientId] ?? ''}
                                onChange={(e) =>
                                  setBaseMemberSearch((prev) => ({
                                    ...prev,
                                    [clientId]: e.target.value,
                                  }))
                                }
                                placeholder={`Filter ${fwItems.length} base members…`}
                                className="px-2.5 py-1 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                              />
                            )}
                            {filteredFwItems.length > 24 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedBaseLists((prev) => ({
                                    ...prev,
                                    [clientId]: !prev[clientId],
                                  }))
                                }
                                className="font-body text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                              >
                                {showAllBaseMembers
                                  ? 'Show first 24'
                                  : `Show all ${filteredFwItems.length}`}
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-xs max-h-72 overflow-y-auto pr-1">
                          {displayedFwItems.map((item) => {
                            const checked = activeBaseItems.includes(item.id);
                            return (
                              <label
                                key={item.id}
                                className="flex items-center gap-gutter-sm py-1 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleBaseItem(clientId, item.id)}
                                />
                                <span className="truncate">{item.title}</span>
                                <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                                  ({item.kind})
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    );
  }

  // =========================================================================
  // PLACE: FROM THE CATALOG (User)
  // =========================================================================
  if (place === 'catalog') {
    const outOfPolicyItems = draft.items.filter(
      (id) => !roleData.items.some((allowed) => allowed.id === id)
    );

    return (
      <CatalogExplorer
        mode="user"
        roleLabel={roleMeta.label}
        frameworks={roleData.frameworks}
        items={roleData.items}
        allStaticData={staticData}
        selectedItemIds={draft.items}
        onToggleItem={toggleGlobalItem}
        onBatchSelectItems={batchGlobalItems}
        excludedCount={isEnterprise && store.published ? roleData.excludedCount : 0}
        selectionCondition={selectionCond}
        outOfPolicyItemIds={outOfPolicyItems}
        defaultCliId={draft.clients[0] ?? roleData.clients[0]?.id ?? 'claude-code'}
        onNavigate={onNavigate}
        onNotify={onNotify}
      />
    );
  }

  // =========================================================================
  // PLACE: YOUR OWN MATERIAL
  // =========================================================================
  if (place === 'own') {
    const handleAddFile = () => {
      if (!newFileName.trim()) return;
      onUpdateUserDraft((d) => ({
        ...d,
        files: [
          ...d.files,
          {
            id: `ufile-${Date.now()}`,
            name: newFileName.trim(),
            path: newFilePath.trim() || `.aihq/local/${newFileName.trim()}`,
            sharedWithMembers: false,
          },
        ],
      }));
      setNewFileName('');
      setNewFilePath('');
      onNotify('Recorded personal file in setup draft.');
    };

    const handleAddSource = () => {
      if (!srcLocation.trim()) {
        setSrcError('Enter a source location.');
        return;
      }
      if (srcType === 'https' && !/^https:\/\/.+/.test(srcLocation.trim())) {
        setSrcError('HTTPS sources must begin with https://');
        return;
      }
      if (srcSha.trim() && !/^[a-fA-F0-9]{16,64}$/.test(srcSha.trim())) {
        setSrcError('SHA-256 digest must be hexadecimal.');
        return;
      }
      setSrcError(null);
      onUpdateUserDraft((d) => ({
        ...d,
        ownSources: [
          {
            id: `usrc-${Date.now()}`,
            sourceType: srcType,
            artifactType: artType,
            location: srcLocation.trim(),
            sha256: srcSha.trim() || 'unpinned-digest',
            status: srcSha.trim() ? 'Digest recorded' : 'Location recorded',
          },
          ...d.ownSources,
        ],
      }));
      setSrcLocation('');
      setSrcSha('');
      onNotify('Recorded source in setup draft.');
    };

    return (
      <div className="flex flex-col gap-gutter-xl">
        <header className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-sm uppercase tracking-wider text-light-primary dark:text-dark-primary">
            Choose your setup · {roleMeta.label}
          </span>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Your own material
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Sources and local files you bring alongside the Catalog.
          </p>
        </header>

        <section
          id="user-own-summary"
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md"
        >
          <div>
            <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              What you have recorded
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {plural(draft.ownSources.length, 'recorded source', 'recorded sources')} ·{' '}
              {plural(draft.files.length, 'file', 'files')}
            </p>
          </div>
          {!isEnterprise && (
            <button
              type="button"
              onClick={() => onNavigate('project')}
              className="font-body text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
            >
              Inspect Preview and install › Installed now
            </button>
          )}
        </section>

        <section
          id="user-own-files"
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Source reference &amp; files
          </h2>
          <label className="flex flex-col gap-gutter-xs max-w-xl">
            <span className="font-body text-label-md font-medium">Personal source reference</span>
            <input
              type="text"
              value={draft.source}
              onChange={(e) => onUpdateUserDraft((d) => ({ ...d, source: e.target.value }))}
              placeholder="e.g., ../my-local-skills"
              className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface"
            />
          </label>

          <div className="flex flex-wrap items-end gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs flex-1 min-w-[180px]">
              <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                File name
              </span>
              <input
                type="text"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                placeholder="project-notes.md"
                className="px-gutter-md py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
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
                placeholder=".aihq/local/project-notes.md"
                className="px-gutter-md py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm"
              />
            </label>
            <button
              type="button"
              onClick={handleAddFile}
              className="px-gutter-md py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium cursor-pointer"
            >
              Add file
            </button>
          </div>

          {draft.files.length > 0 && (
            <ul className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
              {draft.files.map((f) => (
                <li key={f.id} className="py-2 flex items-center justify-between gap-gutter-sm">
                  <span className="font-mono text-body-sm">
                    {f.name} ({f.path})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateUserDraft((d) => ({ ...d, files: d.files.filter((x) => x.id !== f.id) }))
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

        <section
          id="user-own-sources"
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md"
        >
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Recorded sources
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <select
              value={srcType}
              onChange={(e) => setSrcType(e.target.value as OwnSourceRecord['sourceType'])}
              className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
            >
              <option value="https">HTTPS artifact</option>
              <option value="oci">OCI reference</option>
              <option value="pypi">PyPI package</option>
              <option value="classify">Classify custom</option>
            </select>
            <select
              value={artType}
              onChange={(e) => setArtType(e.target.value as OwnSourceRecord['artifactType'])}
              className="px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
            >
              <option value="skill">Skill</option>
              <option value="agent">Agent</option>
              <option value="rule">Rule</option>
              <option value="mcp">MCP</option>
              <option value="document">Document</option>
            </select>
            <input
              type="text"
              value={srcLocation}
              onChange={(e) => {
                setSrcLocation(e.target.value);
                setSrcError(null);
              }}
              placeholder="https://example.com/my-skill.tar.gz"
              className="md:col-span-2 px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm"
            />
            <input
              type="text"
              value={srcSha}
              onChange={(e) => setSrcSha(e.target.value)}
              placeholder="Optional SHA-256 hex digest"
              className="md:col-span-2 px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm"
            />
          </div>
          {srcError && <p className="font-body text-body-sm text-light-error dark:text-dark-error">{srcError}</p>}
          <div>
            <button
              type="button"
              onClick={handleAddSource}
              className="px-gutter-lg py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium cursor-pointer"
            >
              Record source
            </button>
          </div>
          {draft.ownSources.length > 0 && (
            <ul className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 border-t border-light-outline-variant dark:border-dark-outline-variant">
              {draft.ownSources.map((s) => (
                <li key={s.id} className="py-2 flex items-center justify-between gap-gutter-sm font-mono text-body-sm">
                  <span>
                    [{s.sourceType} · {s.artifactType}] {s.location}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateUserDraft((d) => ({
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

        <FoldRegion id="user-record-check" title="Check a content record" subtitle="Validate URL or digest format.">
          <div className="flex flex-wrap gap-gutter-sm">
            <input
              type="text"
              value={recordCheckInput}
              onChange={(e) => setRecordCheckInput(e.target.value)}
              placeholder="https://… or SHA-256"
              className="flex-1 min-w-[200px] px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm"
            />
            <button
              type="button"
              onClick={() => {
                const v = recordCheckInput.trim();
                setRecordCheckOut(
                  !v
                    ? 'Enter a location or digest to check.'
                    : /^https:\/\//.test(v)
                      ? 'Valid HTTPS content record.'
                      : /^[a-fA-F0-9]{64}$/.test(v)
                        ? 'Valid 64-char SHA-256 digest.'
                        : 'Non-HTTPS or local reference — confirm policy allows local sources.'
                );
              }}
              className="px-gutter-md py-2 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md cursor-pointer"
            >
              Check
            </button>
          </div>
          {recordCheckOut && <p className="font-mono text-body-sm">{recordCheckOut}</p>}
        </FoldRegion>
      </div>
    );
  }

  // =========================================================================
  // PLACE: GUIDES AND TOOL SETUP
  // =========================================================================
  if (place === 'tool-setup') {
    const recipes = roleData.items.filter((i) => i.kind === 'ai-setup');
    const itemsWithInputs = staticData.items.filter(
      (i) =>
        i.inputDefinitions &&
        i.inputDefinitions.length > 0 &&
        (draft.items.includes(i.id) || Object.values(draft.baseItems).some((arr) => arr.includes(i.id)))
    );
    const activeInputItems: CatalogItem[] =
      itemsWithInputs.length > 0
        ? itemsWithInputs
        : staticData.items.filter((i) => i.inputDefinitions && i.inputDefinitions.length > 0);

    return (
      <div className="flex flex-col gap-gutter-xl">
        <header className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-sm uppercase tracking-wider text-light-primary dark:text-dark-primary">
            Choose your setup · {roleMeta.label}
          </span>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Guides and Tool Setup
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Guides, custom instructions, declarative tool recipes, and settings entered once.
          </p>
        </header>

        {/* Preselected for you */}
        <section
          id="tool-setup-preselected"
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Preselected for you
          </h2>

          <div className="p-gutter-md rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <span className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                Include AIH Guides
              </span>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Current state:{' '}
                <strong>
                  {draft.guides === 'included'
                    ? 'Included in setup'
                    : draft.guides === 'excluded'
                      ? 'Explicitly left out'
                      : 'Omitted from draft (no choice saved yet)'}
                </strong>
              </p>
            </div>
            <div className="inline-flex rounded-md border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden">
              {(
                [
                  ['included', 'Include'],
                  ['excluded', 'Leave out'],
                  ['omitted', 'Omit'],
                ] as const
              ).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => onUpdateUserDraft((d) => ({ ...d, guides: val }))}
                  className={`px-gutter-md py-1.5 font-body text-label-sm cursor-pointer transition-colors ${
                    draft.guides === val
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-medium'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            <h3 className="font-body text-label-md font-medium text-light-on-surface dark:text-dark-on-surface">
              <RequiredLabel complete={recipes.some((r) => !draft.toolExclusions.includes(r.id))}>
                Pick tool recipes
              </RequiredLabel>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
              {recipes.map((rec) => {
                const included = !draft.toolExclusions.includes(rec.id);
                return (
                  <label
                    key={rec.id}
                    className={`p-gutter-md rounded-md border flex items-start gap-gutter-sm cursor-pointer ${
                      included
                        ? 'bg-light-primary-container/40 dark:bg-dark-secondary-container/50 border-light-primary dark:border-dark-primary'
                        : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-light-outline-variant dark:border-dark-outline-variant'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={included}
                      onChange={() =>
                        onUpdateUserDraft((d) => ({
                          ...d,
                          toolExclusions: included
                            ? [...d.toolExclusions, rec.id]
                            : d.toolExclusions.filter((x) => x !== rec.id),
                        }))
                      }
                      className="mt-1 cursor-pointer"
                    />
                    <div>
                      <span className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                        {rec.title}
                      </span>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {rec.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </section>

        {/* Instructions and Tool Setup */}
        <section
          id="tool-setup-instructions"
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Instructions and Tool Setup
          </h2>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-body text-label-md font-medium">Custom project instructions</span>
            <textarea
              rows={4}
              value={draft.instructions}
              onChange={(e) => onUpdateUserDraft((d) => ({ ...d, instructions: e.target.value }))}
              placeholder="Write instructions placed into each CLI’s managed instruction block…"
              className="w-full px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <label className="flex items-center gap-gutter-sm font-body text-body-sm">
              <span>Instruction updates:</span>
              <select
                value={draft.instructionUpdates}
                onChange={(e) =>
                  onUpdateUserDraft((d) => ({
                    ...d,
                    instructionUpdates: e.target.value as 'reviewed' | 'allowed',
                  }))
                }
                className="px-gutter-sm py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
              >
                <option value="reviewed">Require explicit review</option>
                <option value="allowed">Allow automatic updates</option>
              </select>
            </label>

            <button
              type="button"
              onClick={() =>
                setToolPreviewOut(
                  `Tool Setup preview for ${draft.clients.length ? draft.clients.join(', ') : 'no CLIs'}:\n` +
                    `• Guides: ${draft.guides}\n` +
                    `• Active recipes: ${recipes.filter((r) => !draft.toolExclusions.includes(r.id)).map((r) => r.title).join(', ') || 'none'}\n` +
                    `• Instruction bytes: ${draft.instructions.length}`
                )
              }
              className="px-gutter-md py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              Preview setup
            </button>
          </div>

          {toolPreviewOut && (
            <pre className="p-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-body-sm whitespace-pre-wrap">
              {toolPreviewOut}
            </pre>
          )}
        </section>

        {/* Settings entered once (ordinary vs session-only private) */}
        <section
          id="tool-setup-inputs"
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <div>
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Settings entered once
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Ordinary values stay in your browser draft and travel in exported setups. Private values stay in memory for this visit only and are never exported.
            </p>
          </div>

          {activeInputItems.map((item) => (
            <div
              key={item.id}
              className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
            >
              <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                {item.title}
              </span>
              {item.inputDefinitions?.map((def) => {
                const value = def.secret
                  ? privateInputs[`${item.id}:${def.name}`] ?? ''
                  : draft.inputValues[item.id]?.[def.name] ?? def.defaultValue ?? '';
                return (
                  <label key={def.name} className="flex flex-col gap-gutter-xs">
                    <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                      <span className="font-mono text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                        {def.required ? (
                          <RequiredLabel complete={Boolean(value.trim())}>{def.name}</RequiredLabel>
                        ) : (
                          def.name
                        )}
                      </span>
                      <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {def.secret ? 'Private · session only' : 'Ordinary · saved in draft'} →{' '}
                        {def.destinations.map((d) => `${d.path}${d.at ? ` (${d.at})` : ''}`).join(', ')}
                      </span>
                    </div>
                    <input
                      type={def.secret ? 'password' : 'text'}
                      value={value}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (def.secret) {
                          setPrivateInputs((p) => ({ ...p, [`${item.id}:${def.name}`]: v }));
                        } else {
                          onUpdateUserDraft((d) => ({
                            ...d,
                            inputValues: {
                              ...d.inputValues,
                              [item.id]: { ...(d.inputValues[item.id] ?? {}), [def.name]: v },
                            },
                          }));
                        }
                      }}
                      placeholder={def.description}
                      className="px-gutter-md py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
                    />
                  </label>
                );
              })}
            </div>
          ))}
        </section>

        <FoldRegion id="tool-setup-reset" title="Reset and undo" subtitle="Clear this role’s setup draft back to empty.">
          <button
            type="button"
            onClick={onResetCurrentDraft}
            className="self-start px-gutter-md py-1.5 rounded-md border border-light-error dark:border-dark-error text-light-error dark:text-dark-error font-body text-label-md hover:bg-light-error-container dark:hover:bg-dark-error-container cursor-pointer"
          >
            Reset current setup draft
          </button>
        </FoldRegion>
      </div>
    );
  }

  // =========================================================================
  // PLACE: PREVIEW AND INSTALL (project)
  // =========================================================================
  if (place === 'project') {
    const cliOptions = draft.clients.length > 0 ? draft.clients : roleData.clients.map((c) => c.id);
    const activeCliId = cliOptions.includes(selectedProjectCli)
      ? selectedProjectCli
      : cliOptions[0] ?? 'claude-code';
    const activeCli = staticData.clients.find((c) => c.id === activeCliId);
    const combinedSelectedIds = [
      ...new Set([...(draft.baseItems[activeCliId] ?? []), ...draft.items]),
    ];

    return (
      <div className="flex flex-col gap-gutter-xl">
        <header className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-sm uppercase tracking-wider text-light-primary dark:text-dark-primary">
            Put it in this project · {roleMeta.label}
          </span>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Preview and install
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Preview, prepare and install into this project folder; inspect or remove what is installed now.
          </p>
        </header>

        {/* Condition banner when member prepare is blocked */}
        {prepareBlocked && (
          <section className="rounded-lg bg-warning/10 border border-warning/40 p-gutter-xl flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-1">
              <span className="font-body text-label-sm font-semibold uppercase tracking-wider text-warning">
                Condition
              </span>
              <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                {getMemberConditionText(store)}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                You can still preview the plan below. To enable Prepare &amp; Install, publish the team policy to GitHub under Enterprise Admin › Publish.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('team')}
              className="px-gutter-md py-1.5 rounded-md border border-warning/60 font-body text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-warning/15 cursor-pointer"
            >
              Inspect Team policy
            </button>
          </section>
        )}

        {/* This project folder */}
        <section
          id="project-folder"
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                This project folder
              </h2>
              <p className="font-mono text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
                {store.host.hostCorePath}
              </p>
            </div>
            <span className="font-body text-label-sm px-2.5 py-1 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface">
              Status: {projectWord}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-lg">
            <label className="flex items-center gap-gutter-sm font-body text-body-sm">
              <span>Target CLI:</span>
              <select
                value={activeCliId}
                onChange={(e) => setSelectedProjectCli(e.target.value)}
                className="px-gutter-md py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
              >
                {cliOptions.map((cid) => {
                  const c = staticData.clients.find((x) => x.id === cid);
                  return (
                    <option key={cid} value={cid}>
                      {c?.name ?? cid}
                    </option>
                  );
                })}
              </select>
            </label>

            <label className="inline-flex items-center gap-gutter-sm font-body text-body-sm cursor-pointer">
              <input
                type="checkbox"
                checked={useProjectFolder}
                onChange={(e) => setUseProjectFolder(e.target.checked)}
              />
              <RequiredLabel complete={useProjectFolder}>
                Use this project folder ({store.host.projectFolder})
              </RequiredLabel>
            </label>
          </div>
        </section>

        {/* Review and approve slot */}
        {preparedReview && (
          <section
            id="project-review-approve"
            className="rounded-lg bg-light-primary-container/30 dark:bg-dark-primary-container/25 border border-light-primary dark:border-dark-primary p-gutter-xl flex flex-col gap-gutter-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Review and approve ({preparedReview.clientName})
              </h2>
              <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Prepared at {preparedReview.preparedAt}
                {preparedReview.recipeOrigin ? ` · Recipe: ${preparedReview.recipeOrigin}` : ''}
              </span>
            </div>

            <ul className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md">
              {preparedReview.items.map((op) => (
                <li key={op.id} className="py-2 flex flex-wrap items-center justify-between gap-gutter-sm font-mono text-body-sm">
                  <span>{op.path}</span>
                  <span className="text-light-primary dark:text-dark-primary">
                    {op.operation} · {op.title}
                  </span>
                </li>
              ))}
            </ul>

            <label className="inline-flex items-center gap-gutter-sm font-body text-body-md cursor-pointer">
              <input
                type="checkbox"
                checked={preparedReview.approved}
                onChange={(e) => onTogglePreparedApproval(e.target.checked)}
              />
              <span>I reviewed and approve these project changes</span>
            </label>

            <div className="flex flex-wrap items-center gap-gutter-md">
              <button
                type="button"
                disabled={!preparedReview.approved}
                onClick={onApproveAndApply}
                className="px-gutter-lg py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                Apply approved changes
              </button>
              <button
                type="button"
                onClick={onCancelPreparedReview}
                className="px-gutter-md py-2 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                Cancel review
              </button>
            </div>
          </section>
        )}

        {/* Ask Core: preview and prepare */}
        <section
          id="project-ask-core"
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <div>
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Ask Core: preview and prepare
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Preview uses the pinned WS2 r8 <code className="font-mono">/api/catalog/plan</code> contract (writes nothing to disk). No Core prepare/apply disk write is captured in WS2 r8.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-md">
            <button
              type="button"
              onClick={() => {
                const res = previewCatalogPlan(activeCliId, combinedSelectedIds, staticData);
                setPlanResult(res);
                onSetProjectWord(
                  res.status === 'unavailable'
                    ? 'Not planned; see the panel’s answer'
                    : 'Plan shown; nothing written'
                );
              }}
              className="px-gutter-lg py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
            >
              Preview plan for {activeCli?.name ?? activeCliId}
            </button>
            <button
              type="button"
              onClick={() => {
                const res = previewCatalogPlan(activeCliId, [], staticData);
                setPlanResult(res);
                onSetProjectWord('Not planned; see the panel’s answer');
              }}
              className="px-gutter-md py-2 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              Test empty-selection plan (HTTP 400)
            </button>
            <button
              type="button"
              disabled={prepareBlocked || !useProjectFolder}
              onClick={() => onPrepareReview(activeCliId)}
              className="px-gutter-lg py-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-body text-label-md font-medium hover:border-warning disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              Prepare project files (unavailable in WS2 r8)
            </button>
          </div>

          {planResult && (
            <div
              className={`rounded-md border p-gutter-md flex flex-col gap-gutter-sm ${
                planResult.status === 'unavailable'
                  ? 'bg-warning/10 border-warning/40'
                  : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  /api/catalog/plan · HTTP {planResult.httpStatus} ({planResult.status})
                </span>
                <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  client: {planResult.client} · {planResult.execution ?? 'refused'} · {planResult.selectedCount} item(s)
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                {planResult.notice}
              </p>

              {planResult.status === 'captured-ok' && planResult.operations && (
                <>
                  <div className="overflow-x-auto border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 pt-gutter-sm">
                    <table className="w-full text-left border-collapse font-mono text-body-sm">
                      <thead>
                        <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          <th className="py-1.5 pr-gutter-md">Op</th>
                          <th className="py-1.5 pr-gutter-md">Destination path</th>
                          <th className="py-1.5 pr-gutter-md">Flags</th>
                          <th className="py-1.5">Content SHA-256</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50">
                        {planResult.operations.map((op) => (
                          <tr key={op.path}>
                            <td className="py-1.5 pr-gutter-md text-success">{op.op}</td>
                            <td className="py-1.5 pr-gutter-md text-light-on-surface dark:text-dark-on-surface break-all">
                              {op.path}
                            </td>
                            <td className="py-1.5 pr-gutter-md text-warning">
                              {op.executable ? 'executable' : '—'}
                            </td>
                            <td className="py-1.5 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {op.from.sha256.slice(0, 16)}…
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {planResult.references && planResult.references.length > 0 && (
                    <p className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      References:{' '}
                      {planResult.references
                        .map((r) => `${r.name} (${r.kind} · ${r.file})`)
                        .join(', ')}
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          <FoldRegion
            id="project-recipe-setup"
            title="Set up from a recipe"
            subtitle="Inspect the 3 Catalog ai-setup items (Core prepare/apply is not captured in WS2 r8)."
          >
            <div className="flex flex-wrap gap-gutter-sm">
              {roleData.items
                .filter((i) => i.kind === 'ai-setup')
                .map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    disabled={prepareBlocked || !useProjectFolder}
                    onClick={() => onPrepareReview(activeCliId, rec.title)}
                    className="px-gutter-md py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-45 cursor-pointer"
                  >
                    Prepare from {rec.title}
                  </button>
                ))}
            </div>
          </FoldRegion>
        </section>

        {/* Other project folders (batch) */}
        <FoldRegion
          id="project-batch"
          title="Other project folders"
          subtitle="Preview applying this same setup across multiple repository folders."
        >
          <textarea
            rows={3}
            value={batchFolders}
            onChange={(e) => setBatchFolders(e.target.value)}
            className="w-full px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm"
          />
          <button
            type="button"
            onClick={() => {
              const lines = batchFolders
                .split('\n')
                .map((s) => s.trim())
                .filter(Boolean);
              setBatchPreview(
                lines
                  .map(
                    (dir) =>
                      `• ${dir} → preview-only (${activeCli?.configDir ?? '.aihq'} · Core prepare/apply not captured in WS2 r8)`
                  )
                  .join('\n')
              );
            }}
            className="self-start px-gutter-md py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md cursor-pointer"
          >
            Preview batch folders
          </button>
          {batchPreview && (
            <pre className="p-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-body-sm whitespace-pre-wrap">
              {batchPreview}
            </pre>
          )}
        </FoldRegion>

        {/* Installed now: check, update, remove */}
        <section
          id="project-installed"
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Installed now: check, update, remove
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Authored files recorded in this project folder and Catalog profile availability for the selected CLI.
              </p>
            </div>
            <div className="flex flex-wrap gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  onSetProjectWord('Installed files read');
                  onNotify(`Read ${store.installedChanges.length} installed file records from host.`);
                }}
                className="px-gutter-md py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm cursor-pointer"
              >
                Check installed files
              </button>
              <button
                type="button"
                onClick={() =>
                  setNativeCheckOut(
                    `${activeCli?.name ?? activeCliId} (${activeCliId}): ${
                      activeCli?.catalogProfileSupported
                        ? `Pinned Catalog profile v${activeCli.profileVersion ?? 1} (sha256 ${shortHash(activeCli.profileSha256, 12)}, config dir ${activeCli.configDir})`
                        : 'Core registry only — no pinned Catalog profile in WS2 r8 (refused by policy preview and catalog plan)'
                    }`
                  )
                }
                className="px-gutter-md py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm cursor-pointer"
              >
                Check Catalog profile support
              </button>
            </div>
          </div>

          {nativeCheckOut && (
            <p className="font-mono text-body-sm text-light-primary dark:text-dark-primary">
              {nativeCheckOut}
            </p>
          )}

          {store.installedChanges.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant border-t border-light-outline-variant dark:border-dark-outline-variant pt-gutter-md">
              No installed changes recorded — WS2 r8 contains no captured Core prepare/apply execution.
            </p>
          ) : (
            <ul className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 border-t border-light-outline-variant dark:border-dark-outline-variant">
              {store.installedChanges.map((ch) => (
                <li key={ch.id} className="py-3 flex flex-wrap items-center justify-between gap-gutter-md">
                  <div>
                    <span className="font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface">
                      {ch.targetPath}
                    </span>
                    <span className="ml-2 font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {ch.cli} · {ch.ownerRule} · <strong>{ch.status}</strong>
                    </span>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {ch.effectOnRemoval}
                    </p>
                  </div>
                  {ch.status === 'Active' && (
                    <button
                      type="button"
                      onClick={() => onRemoveInstalledChange(ch.id)}
                      className="px-gutter-sm py-1 rounded border border-light-outline dark:border-dark-outline font-body text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                    >
                      Remove change
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <FoldRegion
          id="project-captured-plan"
          title="Captured WS2 r8 catalog plan reference"
          subtitle="Verbatim preview-only output captured in captures/catalog-plan.json for superpowers.skill.brainstorming on claude-code."
        >
          <pre className="p-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant overflow-x-auto">
            {JSON.stringify(
              {
                execution: PINNED_WS2_R8.catalogPlan.execution,
                profiles: PINNED_WS2_R8.catalogPlan.plan.profiles,
                notice: PINNED_WS2_R8.catalogPlan.notice,
                writeCount: PINNED_WS2_R8.catalogPlan.plan.plan.length,
                paths: PINNED_WS2_R8.catalogPlan.plan.plan.map((p) => p.path),
                references: PINNED_WS2_R8.catalogPlan.plan.references,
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
  // PLACE: REUSE THIS SETUP
  // =========================================================================
  const setupPayload = buildRecordedIndividualSetupExport(draft);

  return (
    <div className="flex flex-col gap-gutter-xl">
      <input
        ref={setupFileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            onImportUserSetup(f);
            e.target.value = '';
          }
        }}
      />

      <header className="flex flex-col gap-gutter-xs">
        <span className="font-body text-label-sm uppercase tracking-wider text-light-primary dark:text-dark-primary">
          Keep and reuse · {roleMeta.label}
        </span>
        <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
          Reuse this setup
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Take this setup to a portable JSON file or another surface. Private values never travel in exported files.
        </p>
      </header>

      {/* What the setup file holds */}
      <section
        id="reuse-holds"
        className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md"
      >
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          What the setup file holds
        </h2>
        <dl className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
          {[
            { label: 'Format', val: draft.format, place: null },
            {
              label: 'CLI targets',
              val: draft.clients.length ? draft.clients.join(', ') : 'None',
              place: 'targets' as PlaceId,
            },
            {
              label: 'Bases',
              val:
                Object.keys(draft.bases).length > 0
                  ? Object.entries(draft.bases)
                      .map(([k, v]) => `${k} → ${v}`)
                      .join(' · ')
                  : 'None',
              place: 'targets' as PlaceId,
            },
            {
              label: 'Catalog items',
              val: plural(draft.items.length, 'item', 'items'),
              place: 'catalog' as PlaceId,
            },
            { label: 'Guides', val: draft.guides, place: 'tool-setup' as PlaceId },
            {
              label: 'Ordinary inputs',
              val: `${Object.keys(draft.inputValues).length} item group(s) (private values excluded)`,
              place: 'tool-setup' as PlaceId,
            },
            { label: 'Catalog data pin', val: shortHash(store.host.catalogCommit, 12), place: null },
          ].map((row) => (
            <div key={row.label} className="py-2.5 grid grid-cols-1 sm:grid-cols-[180px_1fr_auto] gap-gutter-sm items-baseline">
              <dt className="font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {row.label}
              </dt>
              <dd className="font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface">
                {row.val}
              </dd>
              {row.place && (
                <button
                  type="button"
                  onClick={() => onNavigate(row.place!)}
                  className="font-body text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                >
                  Change
                </button>
              )}
            </div>
          ))}
        </dl>
      </section>

      {/* Export & Open */}
      <section
        id="reuse-surface"
        className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-md"
      >
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          Setup file and another surface
        </h2>
        <div className="flex flex-wrap items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => {
              downloadJsonFile(`aihq-${role}-setup.json`, setupPayload);
              onNotify('Exported portable setup JSON (private inputs omitted).');
            }}
            className="px-gutter-lg py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
          >
            Export setup
          </button>
          <button
            type="button"
            onClick={() => setupFileRef.current?.click()}
            className="px-gutter-lg py-2 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            Open a saved setup
          </button>
        </div>
      </section>

      <FoldRegion id="reuse-plan-inputs" title="Plan inputs" subtitle="Exact JSON payload passed to Core plan.">
        <pre className="p-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-body-sm overflow-x-auto">
          {JSON.stringify(setupPayload, null, 2)}
        </pre>
      </FoldRegion>

      <FoldRegion id="reuse-declaration" title="Workspace declaration" subtitle="Inspect a local declaration file.">
        <input
          type="file"
          accept=".json,.yaml,.yml,.toml,.txt"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const r = new FileReader();
            r.onload = () => setDeclarationPreview(`${f.name}:\n${String(r.result).slice(0, 800)}`);
            r.readAsText(f);
            e.target.value = '';
          }}
          className="font-body text-body-sm"
        />
        {declarationPreview && (
          <pre className="p-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-body-sm whitespace-pre-wrap">
            {declarationPreview}
          </pre>
        )}
      </FoldRegion>
    </div>
  );
};
