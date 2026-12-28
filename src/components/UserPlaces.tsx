import React, { useMemo, useRef, useState } from 'react';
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
  getEffectiveUserItems,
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
import {
  buildDuplicateTitleCounts,
  buildFrameworkColorMap,
  CatalogKind,
  DEFAULT_FRAMEWORK_COLOR,
  getItemQualifier,
  KIND_META,
  KIND_OPTIONS,
  resolveFrameworkName,
} from '../utils/catalogVisuals';
import { CatalogExplorer } from './CatalogExplorer';
import { SetupMapCanvas } from './SetupMapCanvas';
import {
  computeFileSha256,
  validateBatchFolders,
  validateDeclarationContent,
  validateOwnSourceLocation,
  validateRelativePath,
  validateSha256,
  validateSourceReference,
} from '../utils/inputValidation';
import {
  FoldRegion,
  Icon,
  InfoHint,
  PageHeader,
  RequiredLabel,
  StatusIcon,
  Tooltip,
} from './UiPrimitives';

interface UserPlacesProps {
  place: 'team' | 'targets' | 'catalog' | 'own' | 'tool-setup' | 'project' | 'reuse';
  store: WorkbenchStore;
  staticData: WorkbenchStaticData;
  projectWord: ProjectActivityWord;
  preparedReview: PreparedReview | null;
  onUpdateUserDraft: (updater: (d: UserDraft) => UserDraft) => void;
  onUpdateHost: (updater: (h: WorkbenchStore['host']) => WorkbenchStore['host']) => void;
  onImportTeamSelection: (file: File) => void;
  onDisconnectTeamPolicy?: () => void;
  onImportUserSetup: (file: File) => void;
  onSetProjectWord: (w: ProjectActivityWord) => void;
  onPrepareReview: (clientId: string, recipeOrigin?: string) => void;
  onApproveAndApply: () => void;
  onCancelPreparedReview: () => void;
  onTogglePreparedApproval: (approved: boolean) => void;
  onRemoveInstalledChange: (id: string) => void;
  onResetCurrentDraft: () => void;
  onNavigate: (place: PlaceId) => void;
  onInspectEvidence: (itemId: string) => void;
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
  onDisconnectTeamPolicy,
  onImportUserSetup,
  onSetProjectWord,
  onPrepareReview,
  onApproveAndApply,
  onCancelPreparedReview,
  onTogglePreparedApproval,
  onRemoveInstalledChange,
  onNavigate,
  onInspectEvidence,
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

  const frameworkColors = useMemo(
    () => buildFrameworkColorMap(staticData.frameworks),
    [staticData.frameworks]
  );

  const duplicateTitleCounts = useMemo(
    () => buildDuplicateTitleCounts(staticData.items),
    [staticData.items]
  );

  // Interactive local UI state
  const [mapHidden, setMapHidden] = useState(false);
  const [fitResults, setFitResults] = useState<Record<string, string>>({});
  const [expandedBaseLists, setExpandedBaseLists] = useState<Record<string, boolean>>({});
  const [baseMemberSearch, setBaseMemberSearch] = useState<Record<string, string>>({});
  const [baseMemberKind, setBaseMemberKind] = useState<Record<string, 'all' | CatalogKind>>({});
  const [compareSearch, setCompareSearch] = useState('');
  const [compareItemId, setCompareItemId] = useState(
    staticData.items.find((i) => i.itemId === 'superpowers.skill.brainstorming')?.id ??
      staticData.items[0]?.id ??
      ''
  );

  // Own material inputs
  const [newFileName, setNewFileName] = useState('');
  const [newFileDir, setNewFileDir] = useState<string>('.aihq/local/');
  const [newFilePath, setNewFilePath] = useState('');
  const [newFileSha, setNewFileSha] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);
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
  const [batchErrors, setBatchErrors] = useState<string[]>([]);
  const [batchPreview, setBatchPreview] = useState<string | null>(null);
  const [nativeCheckOut, setNativeCheckOut] = useState<string | null>(null);
  const [declarationPreview, setDeclarationPreview] = useState<string | null>(null);
  const [declarationError, setDeclarationError] = useState<string | null>(null);

  const teamFileRef = useRef<HTMLInputElement>(null);
  const setupFileRef = useRef<HTMLInputElement>(null);
  const userSupportingFileRef = useRef<HTMLInputElement>(null);
  const declarationFileRef = useRef<HTMLInputElement>(null);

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

  const batchBaseItems = (clientId: string, itemIds: string[], action: 'add' | 'remove') => {
    const idSet = new Set(itemIds);
    onUpdateUserDraft((d) => {
      const curr = d.baseItems[clientId] ?? [];
      if (action === 'remove') {
        return {
          ...d,
          baseItems: {
            ...d.baseItems,
            [clientId]: curr.filter((x) => !idSet.has(x)),
          },
        };
      }
      const existing = new Set(curr);
      const next = [...curr];
      for (const id of itemIds) {
        if (!existing.has(id)) next.push(id);
      }
      return {
        ...d,
        baseItems: {
          ...d.baseItems,
          [clientId]: next,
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

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`Copied ${label} to clipboard.`);
    } catch {
      onNotify(`Copy unavailable in this browser context.`);
    }
  };

  const renderInputCard = (item: CatalogItem) => {
    const km = KIND_META[item.kind];
    const fwc = frameworkColors.get(item.framework) ?? DEFAULT_FRAMEWORK_COLOR;
    return (
      <div
        key={item.id}
        className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-3.5 flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Icon name={km.icon} size="xs" className={km.colorClass} />
            <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              {item.title}
            </span>
            <sup className={`font-mono text-[10px] leading-none ${fwc.text}`}>
              {item.frameworkName}
            </sup>
          </div>
          <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {item.itemId}
          </span>
        </div>
        {item.inputDefinitions?.map((def) => {
          const value = def.secret
            ? privateInputs[`${item.id}:${def.name}`] ?? ''
            : draft.inputValues[item.id]?.[def.name] ?? def.defaultValue ?? '';
          const destText = def.destinations
            .map((d) => `${d.path}${d.at ? ` (${d.at})` : ''}`)
            .join(', ');
          const trimmedValue = value.trim();
          const expectsUrl = /(url|endpoint|host|uri)/i.test(`${def.name} ${def.description}`);
          let urlHint: string | null = null;
          if (expectsUrl && trimmedValue) {
            if (/^http:\/\//i.test(trimmedValue)) {
              urlHint = 'Plain HTTP is discouraged — use https:// when available.';
            } else if (/^https:\/\//i.test(trimmedValue)) {
              try {
                const parsed = new URL(trimmedValue);
                if (!parsed.hostname.includes('.')) {
                  urlHint = 'Enter a complete https:// URL with a valid hostname.';
                }
              } catch {
                urlHint = 'Enter a valid https:// URL.';
              }
            }
          }
          const missingRequired = def.required && !trimmedValue;
          return (
            <label key={def.name} className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                  {def.required ? (
                    <RequiredLabel complete={Boolean(trimmedValue)}>{def.name}</RequiredLabel>
                  ) : (
                    def.name
                  )}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Tooltip
                    align="right"
                    content={
                      def.secret
                        ? `Private value: kept in browser memory for this visit only. Never saved to localStorage or exported JSON. Destination: ${destText}`
                        : `Ordinary value: saved in this browser draft and included in exported setups. Destination: ${destText}`
                    }
                  >
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono text-[11px] ${
                        def.secret
                          ? 'bg-warning-container/70 text-on-warning-container'
                          : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      <Icon name={def.secret ? 'wb:policy' : 'save'} size="xs" />
                      <span>{def.secret ? 'Private · session only' : 'Ordinary · saved in draft'}</span>
                    </span>
                  </Tooltip>
                  <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    → {destText}
                  </span>
                </div>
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
                className={`px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border font-body text-body-sm ${
                  urlHint
                    ? 'border-warning'
                    : missingRequired
                      ? 'border-light-outline dark:border-dark-outline'
                      : 'border-light-outline dark:border-dark-outline'
                }`}
              />
              {missingRequired && (
                <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Required before installing {item.title}.
                </span>
              )}
              {urlHint && (
                <span className="font-body text-label-sm text-warning">{urlHint}</span>
              )}
            </label>
          );
        })}
      </div>
    );
  };

  // =========================================================================
  // PLACE: TEAM POLICY (Enterprise User)
  // =========================================================================
  if (place === 'team') {
    const pub = store.published;
    const compareQuery = compareSearch.trim().toLowerCase();
    const filteredCompareItems = staticData.items.filter((item) => {
      if (!compareQuery) return true;
      return (
        item.title.toLowerCase().includes(compareQuery) ||
        item.itemId.toLowerCase().includes(compareQuery) ||
        item.frameworkName.toLowerCase().includes(compareQuery) ||
        item.kind.toLowerCase().includes(compareQuery)
      );
    });
    const compareItem =
      filteredCompareItems.find((i) => i.id === compareItemId) ??
      filteredCompareItems[0] ??
      staticData.items.find((i) => i.id === compareItemId) ??
      null;
    const isCompareAllowed = compareItem
      ? roleData.items.some((i) => i.id === compareItem.id)
      : false;

    const getGoverningReason = (item: CatalogItem): string => {
      if (!pub) return 'No team selection is open yet.';
      const sel = pub.selection;
      const prohibitedFw = sel.rules.find(
        (r) => r.effect === 'Prohibit' && r.subject === item.frameworkName
      );
      if (prohibitedFw) {
        return `Framework "${item.frameworkName}" is explicitly prohibited by policy rule (${prohibitedFw.scope.toLowerCase()}).`;
      }
      if (item.kind === 'mcp' && sel.mcpPermission === 'Prohibit') {
        return `MCP servers are prohibited by organization MCP permission.`;
      }
      if (sel.permittedFrameworks.includes(item.frameworkName)) {
        return `Whole source "${item.frameworkName}" is permitted in revision ${shortRevision(pub.revision)}.`;
      }
      if (sel.items.includes(item.id)) {
        return `Individually approved in revision ${shortRevision(pub.revision)}.`;
      }
      return `Framework "${item.frameworkName}" is not in the permitted sources (${sel.permittedFrameworks.join(', ') || 'none'}) and this item is not individually approved.`;
    };

    return (
      <div className="flex flex-col gap-4 min-w-0">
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

        <PageHeader
          icon="wb:org"
          title="Team policy"
          hint="The organization selection or managed policy that defines which CLI Tools, frameworks, and Catalog items are offered to your setup."
          status={
            pub && !(store.host.managedMode && !store.host.managedPolicyRead) ? (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-success-container/70 border border-success/50 font-mono text-label-sm text-on-success-container">
                <StatusIcon tone="saved" size="xs" />
                <span>
                  {pub.selection.organization} · rev {shortRevision(pub.revision)}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-warning-container/70 border border-warning/50 font-mono text-label-sm text-on-warning-container">
                <StatusIcon tone="wait" size="xs" />
                <span>{selectionCond ?? 'No selection open'}</span>
              </span>
            )
          }
          actions={
            <>
              {pub && onDisconnectTeamPolicy && (
                <button
                  type="button"
                  onClick={onDisconnectTeamPolicy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary cursor-pointer"
                >
                  <Icon name="sync" size="xs" />
                  <span>Change policy source</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => teamFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-high dark:bg-dark-surface-container-high font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary cursor-pointer"
              >
                <Icon name="upload" size="xs" />
                <span>Open selection JSON</span>
              </button>
              {pub && (
                <button
                  type="button"
                  onClick={() => onNavigate('targets')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md font-medium hover:opacity-90 cursor-pointer"
                >
                  <span>Choose Tools &amp; bases</span>
                  <Icon name="wb:arrow-right" size="xs" />
                </button>
              )}
            </>
          }
        />

        {/* Active team selection card */}
        <section
          id="team-selection"
          className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3"
        >
          {store.host.managedMode && !store.host.managedPolicyRead ? (
            <div className="rounded-md bg-warning/10 border border-warning/40 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <StatusIcon tone="wait" size="sm" className="mt-0.5" />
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
                className="px-4 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
              >
                Read team policy now
              </button>
            </div>
          ) : !pub ? (
            <div className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <StatusIcon tone="empty" size="sm" />
                <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  No team selection is open in this browser
                </h2>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Connect your organization’s GitHub policy location or open an exported policy JSON file to unlock your setup.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Source:{' '}
                  <strong className="text-light-on-surface dark:text-dark-on-surface">
                    {pub.origin === 'github'
                      ? 'Published on GitHub'
                      : pub.origin === 'shared locally'
                        ? 'Shared in this browser'
                        : 'Opened from file'}
                  </strong>{' '}
                  · {pub.publishedAt}
                </span>
                <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {roleData.items.length} offered · {roleData.excludedCount} excluded by policy
                </span>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <dt className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Offered CLI targets
                  </dt>
                  <dd className="font-title text-title-sm tabular-nums text-light-on-surface dark:text-dark-on-surface mt-0.5">
                    {roleData.clients.length} ({roleData.clients.map((c) => c.shortName).join(', ') || 'none'})
                  </dd>
                </div>
                <div className="p-3 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <dt className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Permitted whole sources
                  </dt>
                  <dd className="flex flex-wrap items-center gap-1.5 mt-0.5">
                    {pub.selection.permittedFrameworks.length > 0 ? (
                      pub.selection.permittedFrameworks.map((name) => {
                        const fwc = frameworkColors.get(name) ?? DEFAULT_FRAMEWORK_COLOR;
                        return (
                          <span
                            key={name}
                            className={`inline-flex items-center gap-1 font-body text-body-sm font-medium ${fwc.text}`}
                          >
                            <span className={`w-2 h-2 rounded-full ${fwc.dot}`} />
                            <span>{name}</span>
                          </span>
                        );
                      })
                    ) : (
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        None
                      </span>
                    )}
                  </dd>
                </div>
                <div className="p-3 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <dt className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Catalog items
                  </dt>
                  <dd className="font-body text-body-sm font-medium tabular-nums text-light-on-surface dark:text-dark-on-surface mt-0.5">
                    {roleData.items.length} of {staticData.items.length} available
                  </dd>
                </div>
                <div className="p-3 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <dt className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    MCP &amp; personal files
                  </dt>
                  <dd className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface mt-0.5">
                    MCP: <strong>{pub.selection.mcpPermission}</strong> · Personal:{' '}
                    <strong>{pub.selection.personalFilePermission ? 'Allowed' : 'Restricted'}</strong>
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </section>

        {/* Why a choice is allowed or refused */}
        <section
          id="team-compare"
          className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Why a choice is allowed or refused
            </h2>
            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Showing {Math.min(60, filteredCompareItems.length)} of {filteredCompareItems.length} matches
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex items-center">
              <Icon
                name="search"
                size="xs"
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-2.5 pointer-events-none"
              />
              <input
                type="search"
                value={compareSearch}
                onChange={(e) => setCompareSearch(e.target.value)}
                placeholder={`Filter ${staticData.items.length} Catalog items…`}
                className="w-56 pl-8 pr-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              />
            </div>
            <select
              aria-label="Inspect Catalog item policy decision"
              value={compareItem?.id ?? ''}
              onChange={(e) => setCompareItemId(e.target.value)}
              className="flex-1 min-w-[240px] max-w-md px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
            >
              {filteredCompareItems.slice(0, 60).map((item) => {
                const q = getItemQualifier(item, duplicateTitleCounts);
                return (
                  <option key={item.id} value={item.id}>
                    [{item.kind}] {item.title}
                    {q ? ` / ${q.label}` : ''} ({item.frameworkName})
                  </option>
                );
              })}
            </select>
          </div>

          {compareItem && (() => {
            const km = KIND_META[compareItem.kind];
            const fwc = frameworkColors.get(compareItem.framework) ?? DEFAULT_FRAMEWORK_COLOR;
            const qual = getItemQualifier(compareItem, duplicateTitleCounts);
            return (
              <div
                className={`p-3 rounded-md border flex flex-wrap items-center justify-between gap-3 ${
                  !pub
                    ? 'bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant'
                    : isCompareAllowed
                      ? 'bg-success-container/35 border-success/50'
                      : 'bg-warning/10 border-warning/40'
                }`}
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusIcon
                      tone={!pub ? 'empty' : isCompareAllowed ? 'saved' : 'attention'}
                      size="xs"
                    />
                    <span className="font-label text-label-sm font-semibold uppercase tracking-wide">
                      {!pub ? 'Waiting' : isCompareAllowed ? 'Allowed' : 'Refused'}
                    </span>
                    <span>·</span>
                    <Icon name={km.icon} size="xs" className={km.colorClass} />
                    <span className="font-body text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                      {compareItem.title}
                    </span>
                    {qual && (
                      <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        / {qual.label}
                      </span>
                    )}
                    <sup className={`font-mono text-[10px] leading-none ${fwc.text}`}>
                      {compareItem.frameworkName}
                    </sup>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {getGoverningReason(compareItem)}
                  </p>
                </div>
                {isCompareAllowed && (
                  <button
                    type="button"
                    onClick={() => onNavigate('catalog')}
                    className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high font-label text-label-sm text-light-primary dark:text-dark-primary hover:border-light-primary cursor-pointer shrink-0"
                  >
                    Open in Catalog
                  </button>
                )}
              </div>
            );
          })()}
        </section>

        <FoldRegion
          id="team-inputs"
          title="Inputs this policy uses"
          subtitle="Published rules and pinned version set read from the team selection."
          icon="wb:policy"
        >
          <pre className="p-3 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant overflow-x-auto max-h-72">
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
      <div className="flex flex-col gap-4 min-w-0">
        <PageHeader
          icon="wb:clients"
          title="Tools and bases"
          hint={
            isEnterprise
              ? 'Select from the CLI targets offered by your team policy, choose a base framework for each, and fine-tune included base members.'
              : 'Pick your CLI Tools, choose a base framework for each, or explore items visually on the Setup Map.'
          }
          status={
            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {validClients.length} CLI{validClients.length === 1 ? '' : 's'} chosen ·{' '}
              {draft.scope === 'project' ? `project (${store.host.projectFolder})` : 'user scope'}
            </span>
          }
          actions={
            !isEnterprise ? (
              <button
                type="button"
                onClick={() => setMapHidden((h) => !h)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-high dark:bg-dark-surface-container-high font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary cursor-pointer"
              >
                <Icon name="workspaces" size="xs" />
                <span>{mapHidden ? 'Show Setup Map' : 'Hide Setup Map'}</span>
              </button>
            ) : undefined
          }
        />

        {/* Individual User Interactive Setup Map */}
        {!isEnterprise && !mapHidden && (
          <SetupMapCanvas
            draft={draft}
            staticData={staticData}
            onToggleBaseItem={toggleBaseItem}
            onToggleGlobalItem={toggleGlobalItem}
            onInspectEvidence={onInspectEvidence}
            onOpenCatalog={() => onNavigate('catalog')}
          />
        )}

        {/* Attention rows for Targets */}
        {attentionRows.filter((r) => r.place === 'targets').length > 0 && (
          <div className="rounded-lg bg-warning/10 border border-warning/40 px-4 py-3 flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5">
              <StatusIcon tone="attention" size="xs" />
              <h2 className="font-title text-title-sm text-warning">Choices needing attention</h2>
            </div>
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
          className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              <RequiredLabel complete={validClients.length > 0}>Choose CLI targets</RequiredLabel>
            </h2>
            <div className="flex items-center gap-2">
              <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Scope:
              </span>
              <div className="inline-flex rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high p-0.5 border border-light-outline-variant dark:border-dark-outline-variant">
                {(
                  [
                    ['project', `Project (${store.host.projectFolder})`],
                    ['user', 'User · across projects'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onUpdateUserDraft((d) => ({ ...d, scope: val }))}
                    className={`px-2.5 py-1 rounded font-body text-label-sm cursor-pointer transition-colors ${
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
            <p className="font-body text-body-sm text-warning">
              Waiting: {selectionCond}. Open Team policy to load offered CLI targets.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {roleData.clients.map((cli) => {
                const checked = draft.clients.includes(cli.id);
                return (
                  <label
                    key={cli.id}
                    className={`flex items-start gap-2.5 p-3 rounded-md border cursor-pointer transition-colors ${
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
                    <div className="flex flex-col min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-body text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                          {cli.name}
                        </span>
                        {cli.catalogProfileSupported ? (
                          <span className="inline-flex items-center gap-0.5 font-mono text-[11px] text-success shrink-0">
                            <Icon name="check_circle" size="xs" />
                            <span>v{cli.profileVersion ?? 1}</span>
                          </span>
                        ) : (
                          <Tooltip
                            align="right"
                            content="Core registry target only — no pinned Catalog profile in WS2 r8. Policy preview and Catalog plan refuse this target with HTTP 422."
                          >
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-warning-container/70 text-on-warning-container font-mono text-[11px] shrink-0">
                              <Icon name="warning" size="xs" />
                              <span>HTTP 422</span>
                            </span>
                          </Tooltip>
                        )}
                      </div>
                      <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {cli.id} · {cli.configDir}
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
          <section id="targets-bases" className="scroll-mt-32 flex flex-col gap-3">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Base framework per Tool
            </h2>
            <div className="grid grid-cols-1 gap-3">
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
                const kindFilter = baseMemberKind[clientId] ?? 'all';

                const presentKinds = KIND_OPTIONS.filter(
                  (opt) => opt.id === 'all' || fwItems.some((i) => i.kind === opt.id)
                );

                const filteredFwItems = fwItems.filter((i) => {
                  if (kindFilter !== 'all' && i.kind !== kindFilter) return false;
                  if (!baseQuery) return true;
                  return (
                    i.title.toLowerCase().includes(baseQuery) ||
                    i.itemId.toLowerCase().includes(baseQuery) ||
                    i.kind.toLowerCase().includes(baseQuery)
                  );
                });
                const displayedFwItems = showAllBaseMembers
                  ? filteredFwItems
                  : filteredFwItems.slice(0, 24);

                const allFilteredChecked =
                  filteredFwItems.length > 0 &&
                  filteredFwItems.every((i) => activeBaseItems.includes(i.id));

                return (
                  <div
                    key={clientId}
                    className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Icon name="wb:clients" size="xs" className="text-light-primary dark:text-dark-primary" />
                        <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                          {cli.name}
                        </h3>
                        {sameBasePeers.length > 0 && (
                          <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            · same base as {sameBasePeers.join(', ')}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 max-w-full flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`${cli.name} framework`}
                          value={currentBase}
                          onChange={(e) => setClientBase(clientId, e.target.value)}
                          className="px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                        >
                          <option value="">Choose later (no base yet)</option>
                          {roleData.frameworks.map((fw) => {
                            const offeredCount = roleData.items.filter(
                              (i) => i.framework === fw.id
                            ).length;
                            return (
                              <option key={fw.id} value={fw.id}>
                                {fw.name} (v{fw.version} · {offeredCount} items)
                              </option>
                            );
                          })}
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
                          className="px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                        >
                          Check fit
                        </button>
                      </div>
                    </div>

                    {fitResults[clientId] && (
                      <p className="font-mono text-label-sm text-light-primary dark:text-dark-primary">
                        {fitResults[clientId]}
                      </p>
                    )}

                    {fwItems.length > 0 && (
                      <div className="flex flex-col gap-2.5 pt-2.5 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                              Base members ({activeBaseItems.length}/{fwItems.length} included
                              {baseQuery || kindFilter !== 'all'
                                ? ` · ${filteredFwItems.length} shown`
                                : ''}
                              )
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                batchBaseItems(
                                  clientId,
                                  filteredFwItems.map((i) => i.id),
                                  allFilteredChecked ? 'remove' : 'add'
                                )
                              }
                              className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                            >
                              {allFilteredChecked
                                ? `Clear shown (${filteredFwItems.length})`
                                : `Select shown (${filteredFwItems.length})`}
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {fwItems.length > 10 && (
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
                                className="w-48 px-2.5 py-1 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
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

                        {/* Kind filter bar when framework has multiple kinds */}
                        {presentKinds.length > 2 && (
                          <div className="flex flex-wrap items-center gap-1">
                            {presentKinds.map((opt) => {
                              const active = kindFilter === opt.id;
                              const km = opt.id === 'all' ? null : KIND_META[opt.id];
                              const count =
                                opt.id === 'all'
                                  ? fwItems.length
                                  : fwItems.filter((i) => i.kind === opt.id).length;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() =>
                                    setBaseMemberKind((prev) => ({
                                      ...prev,
                                      [clientId]: opt.id,
                                    }))
                                  }
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-label text-[11px] transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-light-primary-container dark:bg-dark-secondary-container border-light-primary dark:border-dark-primary text-light-on-primary-container dark:text-dark-on-surface font-medium'
                                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                                  }`}
                                >
                                  {km && <Icon name={km.icon} size="xs" className={km.colorClass} />}
                                  <span>{opt.label}</span>
                                  <span className="font-mono opacity-75">{count}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-3 gap-y-1 max-h-64 overflow-y-auto pr-1">
                          {displayedFwItems.map((item) => {
                            const checked = activeBaseItems.includes(item.id);
                            const isGlobal = draft.items.includes(item.id);
                            const isStopScan = item.scanEvidenceCaptured && item.scanStatus === 'stop';
                            const km = KIND_META[item.kind];
                            const qual = getItemQualifier(item, duplicateTitleCounts);
                            return (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-1.5 py-1 min-w-0"
                              >
                                <label className="flex items-center gap-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface cursor-pointer min-w-0 flex-1">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleBaseItem(clientId, item.id)}
                                    className="shrink-0 accent-light-primary dark:accent-dark-primary cursor-pointer"
                                  />
                                  <Icon name={km.icon} size="xs" className={`${km.colorClass} shrink-0`} />
                                  <span className="truncate">{item.title}</span>
                                  {qual && (
                                    <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                                      / {qual.label}
                                    </span>
                                  )}
                                </label>
                                <div className="flex items-center gap-1 shrink-0">
                                  {isGlobal && (
                                    <Tooltip content="Also added globally for every Tool in Catalog.">
                                      <span className="font-mono text-[10px] text-light-primary dark:text-dark-primary">
                                        global
                                      </span>
                                    </Tooltip>
                                  )}
                                  {isStopScan && (
                                    <Tooltip
                                      align="right"
                                      content={`Captured Scan verdict: ${PINNED_WS2_R8.scanEvidence.assessment.summary.label} (score ${PINNED_WS2_R8.scanEvidence.assessment.summary.score}). Click to inspect findings.`}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => onInspectEvidence(item.id)}
                                        aria-label={`Inspect Scan findings for ${item.title}`}
                                        className="inline-flex items-center text-light-error dark:text-dark-error hover:opacity-80 cursor-pointer"
                                      >
                                        <Icon name="wb:stop" size="xs" />
                                      </button>
                                    </Tooltip>
                                  )}
                                </div>
                              </div>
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
    const baseItemIds = [
      ...new Set(draft.clients.flatMap((cid) => draft.baseItems[cid] ?? [])),
    ];

    return (
      <CatalogExplorer
        mode="user"
        persona={isEnterprise ? 'enterprise' : 'individual'}
        roleLabel={roleMeta.label}
        frameworks={roleData.frameworks}
        items={roleData.items}
        allStaticData={staticData}
        selectedItemIds={draft.items}
        selectedClientIds={draft.clients}
        baseItemIds={baseItemIds}
        governingRevision={
          isEnterprise && store.published
            ? {
                organization: store.published.selection.organization,
                revision: store.published.revision,
                origin: store.published.origin,
              }
            : null
        }
        onToggleItem={toggleGlobalItem}
        onBatchSelectItems={batchGlobalItems}
        excludedCount={isEnterprise && store.published ? roleData.excludedCount : 0}
        selectionCondition={selectionCond}
        outOfPolicyItemIds={outOfPolicyItems}
        defaultCliId={draft.clients[0] ?? roleData.clients[0]?.id ?? 'claude-code'}
        onNavigate={onNavigate}
        onInspectEvidence={onInspectEvidence}
        onNotify={onNotify}
      />
    );
  }

  // =========================================================================
  // PLACE: YOUR OWN MATERIAL
  // =========================================================================
  if (place === 'own') {
    const sourceRefCheck = validateSourceReference(draft.source);
    const locationTrimmed = srcLocation.trim();
    const locationCheck = locationTrimmed
      ? validateOwnSourceLocation(srcType, locationTrimmed)
      : { ok: true };
    const liveLocationWarn = !locationCheck.ok ? locationCheck.error ?? null : null;

    const shaTrimmed = srcSha.trim();
    const shaCheck = shaTrimmed ? validateSha256(shaTrimmed, false) : { ok: true, value: '' };
    const liveShaWarn = !shaCheck.ok ? shaCheck.error ?? null : null;

    const handlePickLocalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      setNewFileName(f.name);
      if (newFileDir === '__custom__') {
        setNewFilePath(`.aihq/local/${f.name}`);
      }
      setFileError(null);
      const digest = await computeFileSha256(f);
      if (digest) {
        setNewFileSha(digest);
        onNotify(`Selected ${f.name} · computed SHA-256 ${shortHash(digest, 12)}.`);
      } else {
        setNewFileSha('');
        onNotify(`Selected ${f.name}.`);
      }
    };

    const handleAddFile = () => {
      const trimmedName = newFileName.trim();
      if (!trimmedName) {
        setFileError('Choose a local file or enter a file name.');
        return;
      }
      const rawPath =
        newFileDir === '__custom__'
          ? newFilePath.trim() || `.aihq/local/${trimmedName}`
          : `${newFileDir}${trimmedName}`;
      const pathCheck = validateRelativePath(rawPath, true);
      if (!pathCheck.ok || !pathCheck.value) {
        setFileError(pathCheck.error ?? 'Enter a valid relative workspace path.');
        return;
      }
      if (draft.files.some((f) => f.path.toLowerCase() === pathCheck.value!.toLowerCase())) {
        setFileError(`A file at "${pathCheck.value}" is already recorded.`);
        return;
      }
      setFileError(null);
      onUpdateUserDraft((d) => ({
        ...d,
        files: [
          ...d.files,
          {
            id: `ufile-${Date.now()}`,
            name: trimmedName,
            path: pathCheck.value!,
            sharedWithMembers: false,
          },
        ],
      }));
      setNewFileName('');
      setNewFilePath('');
      setNewFileSha('');
      onNotify(`Recorded personal file "${trimmedName}" in setup draft.`);
    };

    const handleAddSource = () => {
      const check = validateOwnSourceLocation(srcType, srcLocation);
      if (!check.ok || !check.value) {
        setSrcError(check.error ?? 'Enter a valid source location.');
        return;
      }
      const digestCheck = validateSha256(srcSha, false);
      if (!digestCheck.ok) {
        setSrcError(digestCheck.error ?? 'Invalid SHA-256 digest.');
        return;
      }
      if (
        draft.ownSources.some(
          (s) =>
            s.sourceType === srcType &&
            s.location.toLowerCase() === check.value!.toLowerCase()
        )
      ) {
        setSrcError(`This ${srcType.toUpperCase()} source is already recorded.`);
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
            location: check.value!,
            sha256: digestCheck.value || 'unpinned-digest',
            status: digestCheck.value ? 'Digest recorded' : 'Location recorded',
          },
          ...d.ownSources,
        ],
      }));
      setSrcLocation('');
      setSrcSha('');
      onNotify('Recorded source in setup draft.');
    };

    return (
      <div className="flex flex-col gap-4 min-w-0">
        <PageHeader
          icon="wb:byo"
          title="Your own material"
          hint="Record external HTTPS, OCI, or PyPI artifacts and local workspace files you bring alongside the Catalog."
          status={
            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {plural(draft.ownSources.length, 'source', 'sources')} ·{' '}
              {plural(draft.files.length, 'file', 'files')}
            </span>
          }
          actions={
            !isEnterprise ? (
              <button
                type="button"
                onClick={() => onNavigate('project')}
                className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                <span>Inspect Installed now</span>
                <Icon name="wb:arrow-right" size="xs" />
              </button>
            ) : undefined
          }
        />

        <section
          id="user-own-files"
          className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Source reference &amp; files
            </h2>
            <input
              ref={userSupportingFileRef}
              type="file"
              onChange={handlePickLocalFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => userSupportingFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-high font-body text-label-sm font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              <Icon name="upload" size="xs" />
              <span>Browse local file</span>
            </button>
          </div>
          <label className="flex flex-col gap-1 max-w-xl">
            <span className="font-body text-label-sm font-medium">Personal source reference</span>
            <input
              type="text"
              value={draft.source}
              onChange={(e) => onUpdateUserDraft((d) => ({ ...d, source: e.target.value }))}
              placeholder="e.g., ../my-local-skills or https://github.com/me/my-skills"
              className={`px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface ${
                !sourceRefCheck.ok
                  ? 'border-light-error dark:border-dark-error'
                  : 'border-light-outline dark:border-dark-outline'
              }`}
            />
            {!sourceRefCheck.ok && (
              <span className="font-body text-label-sm text-light-error dark:text-dark-error">
                {sourceRefCheck.error}
              </span>
            )}
          </label>

          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 flex-1 min-w-[180px]">
              <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                File name
              </span>
              <input
                type="text"
                value={newFileName}
                onChange={(e) => {
                  setNewFileName(e.target.value);
                  setFileError(null);
                }}
                placeholder="project-notes.md"
                className="px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
              />
            </label>
            <label className="flex flex-col gap-1 min-w-[180px]">
              <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Target folder
              </span>
              <select
                value={newFileDir}
                onChange={(e) => {
                  setNewFileDir(e.target.value);
                  setFileError(null);
                }}
                className="px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm"
              >
                <option value=".aihq/local/">.aihq/local/</option>
                <option value=".aihq/files/">.aihq/files/</option>
                <option value=".claude/">.claude/</option>
                <option value=".codex/">.codex/</option>
                <option value="docs/">docs/</option>
                <option value="__custom__">Custom relative path…</option>
              </select>
            </label>
            {newFileDir === '__custom__' && (
              <label className="flex flex-col gap-1 flex-1 min-w-[200px]">
                <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Custom relative path
                </span>
                <input
                  type="text"
                  value={newFilePath}
                  onChange={(e) => {
                    setNewFilePath(e.target.value);
                    setFileError(null);
                  }}
                  placeholder=".aihq/local/project-notes.md"
                  className="px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm"
                />
              </label>
            )}
            <button
              type="button"
              onClick={handleAddFile}
              className="px-3.5 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
            >
              Add file
            </button>
          </div>
          {newFileSha && (
            <div className="flex flex-wrap items-center gap-2 font-mono text-label-sm text-success">
              <span>Computed SHA-256: {shortHash(newFileSha, 16)}</span>
              <button
                type="button"
                onClick={() => {
                  setSrcSha(newFileSha);
                  onNotify('Copied file SHA-256 digest into Recorded sources.');
                }}
                className="font-body text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                Use digest below
              </button>
            </div>
          )}
          {fileError && (
            <p className="font-body text-body-sm text-light-error dark:text-dark-error">
              {fileError}
            </p>
          )}

          {draft.files.length > 0 && (
            <ul className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
              {draft.files.map((f) => (
                <li key={f.id} className="py-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-body-sm min-w-0">
                    <Icon name="kind_document" size="xs" className="text-cyan-600 dark:text-cyan-400 shrink-0" />
                    <span className="truncate">
                      {f.name} ({f.path})
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateUserDraft((d) => ({ ...d, files: d.files.filter((x) => x.id !== f.id) }))
                    }
                    className="font-body text-label-sm text-light-error dark:text-dark-error hover:underline cursor-pointer shrink-0"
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
          className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3"
        >
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Recorded sources
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <select
              value={srcType}
              onChange={(e) => {
                setSrcType(e.target.value as OwnSourceRecord['sourceType']);
                setSrcError(null);
              }}
              className="px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
            >
              <option value="https">HTTPS artifact</option>
              <option value="oci">OCI reference</option>
              <option value="pypi">PyPI package</option>
              <option value="classify">Classify custom</option>
            </select>
            <select
              value={artType}
              onChange={(e) => setArtType(e.target.value as OwnSourceRecord['artifactType'])}
              className="px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
            >
              <option value="skill">Skill</option>
              <option value="agent">Agent</option>
              <option value="rule">Rule</option>
              <option value="mcp">MCP</option>
              <option value="document">Document</option>
            </select>
            <div className="md:col-span-2 flex flex-col gap-0.5">
              <input
                type="text"
                value={srcLocation}
                onChange={(e) => {
                  setSrcLocation(e.target.value);
                  setSrcError(null);
                }}
                placeholder={
                  srcType === 'oci'
                    ? 'ghcr.io/org/my-skill:v1.0.0'
                    : srcType === 'pypi'
                      ? 'my-mcp-server==1.2.0'
                      : srcType === 'classify'
                        ? 'custom-registry/internal-pack:v1'
                        : 'https://example.com/my-skill.tar.gz'
                }
                className={`w-full px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border font-mono text-body-sm ${
                  liveLocationWarn
                    ? 'border-light-error dark:border-dark-error'
                    : 'border-light-outline dark:border-dark-outline'
                }`}
              />
              {liveLocationWarn && (
                <span className="font-body text-label-sm text-light-error dark:text-dark-error">
                  {liveLocationWarn}
                </span>
              )}
            </div>
            <div className="md:col-span-2 flex flex-col gap-0.5">
              <input
                type="text"
                value={srcSha}
                onChange={(e) => {
                  setSrcSha(e.target.value);
                  setSrcError(null);
                }}
                placeholder="Optional 64-character SHA-256 hex digest (recommended for integrity pinning)"
                className={`w-full px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border font-mono text-body-sm ${
                  liveShaWarn
                    ? 'border-light-error dark:border-dark-error'
                    : 'border-light-outline dark:border-dark-outline'
                }`}
              />
              {liveShaWarn && (
                <span className="font-body text-label-sm text-light-error dark:text-dark-error">
                  {liveShaWarn}
                </span>
              )}
            </div>
          </div>
          {srcError && <p className="font-body text-body-sm text-light-error dark:text-dark-error">{srcError}</p>}
          <div>
            <button
              type="button"
              onClick={handleAddSource}
              className="px-4 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
            >
              Record source
            </button>
          </div>
          {draft.ownSources.length > 0 && (
            <ul className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 border-t border-light-outline-variant dark:border-dark-outline-variant">
              {draft.ownSources.map((s) => {
                const km = KIND_META[s.artifactType as CatalogKind] ?? KIND_META.document;
                const unpinned = s.sha256 === 'unpinned-digest';
                return (
                  <li
                    key={s.id}
                    className="py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-body-sm"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <Icon name={km.icon} size="xs" className={km.colorClass} />
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        [{s.sourceType}]
                      </span>
                      <span className="truncate text-light-on-surface dark:text-dark-on-surface">
                        {s.location}
                      </span>
                      {unpinned ? (
                        <Tooltip content="No SHA-256 digest recorded — upstream content could change without detection.">
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-warning-container/70 text-on-warning-container text-[11px]">
                            <Icon name="warning" size="xs" />
                            <span>Unpinned digest</span>
                          </span>
                        </Tooltip>
                      ) : (
                        <span className="text-label-sm text-success">
                          sha256 {shortHash(s.sha256, 10)}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateUserDraft((d) => ({
                          ...d,
                          ownSources: d.ownSources.filter((x) => x.id !== s.id),
                        }))
                      }
                      className="font-body text-label-sm text-light-error dark:text-dark-error hover:underline cursor-pointer shrink-0"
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
          id="user-record-check"
          title="Ad-hoc content record validator"
          subtitle="Validate URL or SHA-256 digest format before recording."
          icon="wb:scan"
        >
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={recordCheckInput}
              onChange={(e) => setRecordCheckInput(e.target.value)}
              placeholder="https://… or SHA-256"
              className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm"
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
              className="px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md cursor-pointer"
            >
              Check
            </button>
          </div>
          {recordCheckOut && <p className="font-mono text-label-sm">{recordCheckOut}</p>}
        </FoldRegion>
      </div>
    );
  }

  // =========================================================================
  // PLACE: GUIDES AND TOOL SETUP
  // =========================================================================
  if (place === 'tool-setup') {
    const recipes = roleData.items.filter((i) => i.kind === 'ai-setup');
    const activeRecipesCount = recipes.filter((r) => !draft.toolExclusions.includes(r.id)).length;

    const allConfigurableItems = staticData.items.filter(
      (i) => i.inputDefinitions && i.inputDefinitions.length > 0
    );
    const selectedConfigurableItems = allConfigurableItems.filter(
      (i) =>
        draft.items.includes(i.id) ||
        Object.values(draft.baseItems).some((arr) => arr.includes(i.id))
    );
    const otherConfigurableItems = allConfigurableItems.filter(
      (i) => !selectedConfigurableItems.some((s) => s.id === i.id)
    );

    return (
      <div className="flex flex-col gap-4 min-w-0">
        <PageHeader
          icon="wb:tools"
          title="Guides and Tool Setup"
          hint="Configure AIH Guides, optional upstream tool installer recipes, custom project instructions, and one-time MCP/tool input settings."
          status={
            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Guides: {draft.guides} · {activeRecipesCount}/{recipes.length} recipes ·{' '}
              {selectedConfigurableItems.length} item config{selectedConfigurableItems.length === 1 ? '' : 's'}
            </span>
          }
        />

        {/* Preselected for you */}
        <section
          id="tool-setup-preselected"
          className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-4"
        >
          <div className="p-3 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <Icon name="kind_document" size="xs" className="text-cyan-600 dark:text-cyan-400" />
                <span className="font-body text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                  Include AIH Guides
                </span>
                <InfoHint
                  label="About AIH Guides"
                  message="Include installs AIH reference guides into your workspace. Leave out records an explicit opt-out. Omit leaves the choice unset in your draft."
                />
              </div>
              <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                Current:{' '}
                <strong>
                  {draft.guides === 'included'
                    ? 'Included in setup'
                    : draft.guides === 'excluded'
                      ? 'Explicitly left out'
                      : 'Omitted from draft'}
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
                  className={`px-3 py-1 font-body text-label-sm cursor-pointer transition-colors ${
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

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5">
              <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                Optional tool installer recipes ({activeRecipesCount}/{recipes.length} enabled)
              </h2>
              <InfoHint
                label="About tool recipes"
                message="Upstream installer recipes (ai-setup) install local CLI tooling and pair with an MCP server item. Leaving all unchecked is valid."
              />
            </div>
            {recipes.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No tool installer recipes offered in this policy scope.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {recipes.map((rec) => {
                  const included = !draft.toolExclusions.includes(rec.id);
                  const fwc = frameworkColors.get(rec.framework) ?? DEFAULT_FRAMEWORK_COLOR;
                  const installerCmd = rec.upstreamInstaller?.join(' ');
                  return (
                    <label
                      key={rec.id}
                      className={`p-3 rounded-md border flex items-start gap-2.5 cursor-pointer transition-colors ${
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
                        className="mt-0.5 accent-light-primary dark:accent-dark-primary cursor-pointer"
                      />
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Icon name="kind_ai_setup" size="xs" className="text-fuchsia-600 dark:text-fuchsia-400 shrink-0" />
                          <span className="font-body text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                            {rec.title}
                          </span>
                          <sup className={`font-mono text-[10px] leading-none ${fwc.text}`}>
                            {rec.frameworkName}
                          </sup>
                        </div>
                        <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {rec.description}
                        </p>
                        {installerCmd && (
                          <code className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface truncate">
                            {installerCmd}
                          </code>
                        )}
                        {rec.mcpItem && (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-success">
                            <Icon name="kind_mcp" size="xs" />
                            <span className="truncate">Pairs with {rec.mcpItem}</span>
                          </span>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            )}

            {/* Target platform & per-CLI recipe exclusions */}
            <div className="pt-3 mt-1 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 font-body text-body-sm">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Target platform:
                </span>
                <select
                  aria-label="Target platform for tool installer recipes"
                  value={draft.toolPlatform ?? 'linux-x64'}
                  onChange={(e) =>
                    onUpdateUserDraft((d) => ({ ...d, toolPlatform: e.target.value }))
                  }
                  className="px-2.5 py-1 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-label-sm"
                >
                  <option value="linux-x64">linux-x64</option>
                  <option value="linux-arm64">linux-arm64</option>
                  <option value="darwin-arm64">darwin-arm64 (Apple Silicon)</option>
                  <option value="darwin-x64">darwin-x64 (Intel Mac)</option>
                  <option value="win32-x64">win32-x64</option>
                </select>
              </label>

              {draft.clients.length > 0 && (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Skip recipes for CLI:
                  </span>
                  {draft.clients.map((cid) => {
                    const cli = staticData.clients.find((c) => c.id === cid);
                    const excluded = draft.toolClientExclusions.includes(cid);
                    return (
                      <label
                        key={cid}
                        className="inline-flex items-center gap-1.5 font-body text-label-sm text-light-on-surface dark:text-dark-on-surface cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={excluded}
                          onChange={() =>
                            onUpdateUserDraft((d) => ({
                              ...d,
                              toolClientExclusions: excluded
                                ? d.toolClientExclusions.filter((x) => x !== cid)
                                : [...d.toolClientExclusions, cid],
                            }))
                          }
                          className="accent-light-primary dark:accent-dark-primary cursor-pointer"
                        />
                        <span>{cli?.name ?? cid}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Instructions and Tool Setup */}
        <section
          id="tool-setup-instructions"
          className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3"
        >
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Custom project instructions
          </h2>

          <textarea
            rows={3}
            value={draft.instructions}
            onChange={(e) => onUpdateUserDraft((d) => ({ ...d, instructions: e.target.value }))}
            placeholder="Write instructions placed into each CLI’s managed instruction block…"
            className="w-full px-3 py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 font-body text-body-sm">
              <span>Instruction updates:</span>
              <select
                value={draft.instructionUpdates}
                onChange={(e) =>
                  onUpdateUserDraft((d) => ({
                    ...d,
                    instructionUpdates: e.target.value as 'reviewed' | 'allowed',
                  }))
                }
                className="px-2.5 py-1 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
              >
                <option value="reviewed">Require explicit review</option>
                <option value="allowed">Allow automatic updates</option>
              </select>
            </label>

            <button
              type="button"
              onClick={() =>
                setToolPreviewOut(
                  `Tool Setup preview for ${draft.clients.length ? draft.clients.join(', ') : 'no CLIs'} (${draft.toolPlatform ?? 'linux-x64'}):\n` +
                    `• Guides: ${draft.guides}\n` +
                    `• Active recipes: ${recipes.filter((r) => !draft.toolExclusions.includes(r.id)).map((r) => r.title).join(', ') || 'none'}\n` +
                    `• Excluded CLIs: ${draft.toolClientExclusions.length ? draft.toolClientExclusions.join(', ') : 'none'}\n` +
                    `• Instruction bytes: ${draft.instructions.length} (${draft.instructionUpdates})`
                )
              }
              className="px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              Preview setup
            </button>
          </div>

          {toolPreviewOut && (
            <pre className="p-3 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm whitespace-pre-wrap">
              {toolPreviewOut}
            </pre>
          )}
        </section>

        {/* Settings entered once (split: required by selected items vs collapsed all 14 Catalog MCP servers) */}
        <section
          id="tool-setup-inputs"
          className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Settings entered once
              </h2>
              <InfoHint
                label="About settings entered once"
                message="Ordinary values stay in your browser draft and travel in exported setups. Private values (API keys/tokens) stay in memory for this visit only and are never saved or exported."
              />
            </div>
            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {selectedConfigurableItems.length} needed by your current selection
            </span>
          </div>

          {selectedConfigurableItems.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              {selectedConfigurableItems.map((item) => renderInputCard(item))}
            </div>
          ) : (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-3 py-2.5 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant/60">
              None of your currently selected Catalog items require configuration variables or API keys. Expand below if you want to pre-configure any of the {otherConfigurableItems.length} configurable Catalog MCP servers.
            </p>
          )}

          {otherConfigurableItems.length > 0 && (
            <FoldRegion
              id="tool-setup-all-mcp-inputs"
              title={`Browse other configurable Catalog MCP servers (${otherConfigurableItems.length})`}
              subtitle="Optional pre-configuration for MCP servers not yet in your selection."
              icon="kind_mcp"
              defaultOpen={false}
            >
              <div className="flex flex-col gap-2.5">
                {otherConfigurableItems.map((item) => renderInputCard(item))}
              </div>
            </FoldRegion>
          )}
        </section>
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
    const activeBaseItems = draft.baseItems[activeCliId] ?? [];
    const combinedSelectedIds = [...new Set([...activeBaseItems, ...draft.items])];
    const activeCliBaseFw = draft.bases[activeCliId]
      ? staticData.frameworks.find((f) => f.id === draft.bases[activeCliId])
      : null;
    const activeCliFlaggedItems = combinedSelectedIds
      .map((id) => staticData.items.find((i) => i.id === id))
      .filter(
        (i): i is CatalogItem => Boolean(i && i.scanEvidenceCaptured && i.scanStatus === 'stop')
      );
    const offeredRecipes = roleData.items.filter((i) => i.kind === 'ai-setup');
    const activeRecipesCount = offeredRecipes.filter(
      (r) => !draft.toolExclusions.includes(r.id)
    ).length;
    const activeCliExcludedFromRecipes = draft.toolClientExclusions.includes(activeCliId);
    const capturedBrainstormingId =
      staticData.items.find((i) => i.itemId === 'superpowers.skill.brainstorming')?.id ?? '';
    const folderConfirmed = draft.scope === 'user' || useProjectFolder;

    return (
      <div className="flex flex-col gap-4 min-w-0">
        <PageHeader
          icon="wb:preview"
          title="Preview and install"
          hint="Preview file operations using the pinned WS2 r8 /api/catalog/plan contract (writes nothing to disk) and inspect what is installed."
          status={
            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {projectWord} · {draft.scope === 'user' ? 'user scope' : `project (${store.host.projectFolder})`}
            </span>
          }
        />

        {/* Condition banner when member prepare is blocked */}
        {prepareBlocked && (
          <section className="rounded-lg bg-warning/10 border border-warning/40 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-body text-label-sm font-semibold uppercase tracking-wider text-warning">
                Condition
              </span>
              <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                {getMemberConditionText(store)}
              </p>
              <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                You can still preview the plan below. Publish the team policy under Enterprise Admin › Publish to clear this condition.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('team')}
              className="px-3 py-1.5 rounded-md border border-warning/60 font-body text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-warning/15 cursor-pointer"
            >
              Inspect Team policy
            </button>
          </section>
        )}

        {/* Target workspace & pre-flight setup summary */}
        <section
          id="project-folder"
          className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                Target workspace
              </h2>
              <code className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
                {draft.scope === 'user'
                  ? `User scope (across projects · ${activeCli?.configDir ?? '.aihq'})`
                  : store.host.hostCorePath}
              </code>
            </div>
            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {activeBaseItems.length} base · {draft.items.length} global ({combinedSelectedIds.length} total)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 font-body text-body-sm">
              <span>Target CLI:</span>
              <select
                value={activeCliId}
                onChange={(e) => setSelectedProjectCli(e.target.value)}
                className="px-2.5 py-1 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
              >
                {cliOptions.map((cid) => {
                  const c = staticData.clients.find((x) => x.id === cid);
                  return (
                    <option key={cid} value={cid}>
                      {c?.name ?? cid}
                      {c && !c.catalogProfileSupported ? ' (no Catalog profile · HTTP 422)' : ''}
                    </option>
                  );
                })}
              </select>
            </label>

            {draft.scope === 'project' ? (
              <label className="inline-flex items-center gap-2 font-body text-body-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={useProjectFolder}
                  onChange={(e) => setUseProjectFolder(e.target.checked)}
                  className="accent-light-primary dark:accent-dark-primary cursor-pointer"
                />
                <RequiredLabel complete={useProjectFolder}>
                  Use this project folder ({store.host.projectFolder})
                </RequiredLabel>
              </label>
            ) : (
              <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Scope: <strong className="text-light-on-surface dark:text-dark-on-surface">User · across projects</strong>{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('targets')}
                  className="text-light-primary dark:text-dark-primary hover:underline cursor-pointer ml-1"
                >
                  Switch to project
                </button>
              </span>
            )}
          </div>

          {/* Pre-flight summary of everything included for this CLI */}
          <div className="pt-2.5 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span>
              Base:{' '}
              <strong className="font-medium text-light-on-surface dark:text-dark-on-surface">
                {activeCliBaseFw ? activeCliBaseFw.name : 'None'}
              </strong>
            </span>
            <span>
              Guides:{' '}
              <strong className="font-medium text-light-on-surface dark:text-dark-on-surface">
                {draft.guides}
              </strong>
            </span>
            <span>
              Recipes:{' '}
              <strong className="font-medium text-light-on-surface dark:text-dark-on-surface">
                {activeCliExcludedFromRecipes
                  ? `skipped for ${activeCli?.shortName ?? activeCliId}`
                  : `${activeRecipesCount}/${offeredRecipes.length} (${draft.toolPlatform ?? 'linux-x64'})`}
              </strong>
            </span>
            <span>
              Instructions:{' '}
              <strong className="font-medium text-light-on-surface dark:text-dark-on-surface">
                {draft.instructions.trim() ? `${draft.instructions.length} chars` : 'none'}
              </strong>
            </span>
            <span>
              Own material:{' '}
              <strong className="font-medium text-light-on-surface dark:text-dark-on-surface">
                {draft.ownSources.length} src · {draft.files.length} files
              </strong>
            </span>
          </div>

          {/* Inline Scan safety banner if active CLI includes a DO NOT INSTALL item */}
          {activeCliFlaggedItems.length > 0 && (
            <div className="rounded-md bg-light-error-container/25 dark:bg-dark-error-container/25 border border-light-error/50 dark:border-dark-error/50 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-body-sm text-light-on-surface dark:text-dark-on-surface">
                <Icon name="wb:stop" size="xs" className="text-light-error dark:text-dark-error shrink-0" />
                <span>
                  <strong>{activeCliFlaggedItems.map((i) => i.title).join(', ')}</strong> for{' '}
                  {activeCli?.name ?? activeCliId} has a captured Scan verdict of{' '}
                  <strong className="text-light-error dark:text-dark-error">
                    {PINNED_WS2_R8.scanEvidence.assessment.summary.label}
                  </strong>{' '}
                  (score {PINNED_WS2_R8.scanEvidence.assessment.summary.score}).
                </span>
              </div>
              <button
                type="button"
                onClick={() => onInspectEvidence(activeCliFlaggedItems[0].id)}
                className="font-label text-label-sm text-light-error dark:text-dark-error hover:underline cursor-pointer shrink-0"
              >
                Inspect Scan findings
              </button>
            </div>
          )}
        </section>

        {/* Review and approve slot */}
        {preparedReview && (
          <section
            id="project-review-approve"
            className="rounded-lg bg-light-primary-container/30 dark:bg-dark-primary-container/25 border border-light-primary dark:border-dark-primary p-4 flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Review and approve ({preparedReview.clientName})
              </h2>
              <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Prepared at {preparedReview.preparedAt}
                {preparedReview.recipeOrigin ? ` · Recipe: ${preparedReview.recipeOrigin}` : ''}
              </span>
            </div>

            <ul className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-3">
              {preparedReview.items.map((op) => (
                <li key={op.id} className="py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-label-sm">
                  <span>{op.path}</span>
                  <span className="text-light-primary dark:text-dark-primary">
                    {op.operation} · {op.title}
                  </span>
                </li>
              ))}
            </ul>

            <label className="inline-flex items-center gap-2 font-body text-body-sm cursor-pointer">
              <input
                type="checkbox"
                checked={preparedReview.approved}
                onChange={(e) => onTogglePreparedApproval(e.target.checked)}
              />
              <span>I reviewed and approve these project changes</span>
            </label>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={!preparedReview.approved}
                onClick={onApproveAndApply}
                className="px-4 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                Apply approved changes
              </button>
              <button
                type="button"
                onClick={onCancelPreparedReview}
                className="px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                Cancel review
              </button>
            </div>
          </section>
        )}

        {/* Ask Core: preview (available) vs prepare (unavailable in WS2 r8) */}
        <section
          id="project-ask-core"
          className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Ask Core: preview and prepare
            </h2>
            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              /api/catalog/plan (read-only) · disk writes unavailable in WS2 r8
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Available read-only preview controls */}
            <div className="flex flex-wrap items-center gap-2">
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
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
              >
                <Icon name="wb:preview" size="xs" />
                <span>Preview plan for {activeCli?.name ?? activeCliId}</span>
              </button>
              <Tooltip content="Exercises the real WS2 r8 HTTP 400 validation refusal returned by /api/catalog/plan when zero items are selected.">
                <button
                  type="button"
                  onClick={() => {
                    const res = previewCatalogPlan(activeCliId, [], staticData);
                    setPlanResult(res);
                    onSetProjectWord('Not planned; see the panel’s answer');
                  }}
                  className="px-3 py-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high font-body text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-light-primary cursor-pointer"
                >
                  Test empty-selection refusal (HTTP 400)
                </button>
              </Tooltip>
            </div>

            {/* Clearly separated unavailable write operation */}
            <Tooltip
              align="right"
              content="WS2 r8 captured preview-only planning. No Core prepare/apply disk write execution is included in this packet."
            >
              <button
                type="button"
                disabled={prepareBlocked || !folderConfirmed}
                onClick={() => onPrepareReview(activeCliId)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-dashed border-light-outline dark:border-dark-outline bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-body text-label-sm hover:border-warning disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                <Icon name="block" size="xs" />
                <span>Prepare files (not captured in WS2 r8)</span>
              </button>
            </Tooltip>
          </div>

          {planResult && (
            <div
              className={`rounded-md border p-3.5 flex flex-col gap-2.5 ${
                planResult.status === 'unavailable'
                  ? 'bg-warning/10 border-warning/40'
                  : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    /api/catalog/plan · HTTP {planResult.httpStatus}
                  </span>
                  <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    client: {planResult.client} · {planResult.execution ?? 'refused'} · {planResult.selectedCount} item(s)
                  </span>
                </div>
                {planResult.status === 'captured-ok' && planResult.operations && (
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        planResult.operations!.map((o) => o.path).join('\n'),
                        `${planResult.operations!.length} planned file paths`
                      )
                    }
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-light-primary cursor-pointer"
                  >
                    <Icon name="copy" size="xs" />
                    <span>Copy paths</span>
                  </button>
                )}
              </div>
              <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                {planResult.notice}
              </p>

              {planResult.status === 'not-captured' && capturedBrainstormingId && (
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      const refRes = previewCatalogPlan(
                        'claude-code',
                        [capturedBrainstormingId],
                        staticData
                      );
                      setPlanResult(refRes);
                      onSetProjectWord('Plan shown; nothing written');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-primary/50 dark:border-dark-primary/50 bg-light-primary-container/30 dark:bg-dark-secondary-container/50 font-label text-label-sm text-light-primary dark:text-dark-primary hover:opacity-90 cursor-pointer"
                  >
                    <Icon name="wb:preview" size="xs" />
                    <span>Preview captured WS2 r8 reference (claude-code + brainstorming)</span>
                  </button>
                </div>
              )}

              {planResult.status === 'captured-ok' && planResult.operations && (
                <>
                  <div className="overflow-x-auto border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 pt-2">
                    <table className="w-full text-left border-collapse font-mono text-label-sm">
                      <thead>
                        <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          <th className="py-1 pr-3">Op</th>
                          <th className="py-1 pr-3">Destination path</th>
                          <th className="py-1 pr-3">Flags</th>
                          <th className="py-1">Content SHA-256</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50">
                        {planResult.operations.map((op) => (
                          <tr key={op.path}>
                            <td className="py-1 pr-3 text-success">{op.op}</td>
                            <td className="py-1 pr-3 text-light-on-surface dark:text-dark-on-surface break-all">
                              {op.path}
                            </td>
                            <td className="py-1 pr-3 text-warning">
                              {op.executable ? 'executable' : '—'}
                            </td>
                            <td className="py-1 text-light-on-surface-variant dark:text-dark-on-surface-variant">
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
            icon="kind_ai_setup"
          >
            <div className="flex flex-wrap gap-2">
              {roleData.items
                .filter((i) => i.kind === 'ai-setup')
                .map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    disabled={prepareBlocked || !folderConfirmed}
                    onClick={() => onPrepareReview(activeCliId, rec.title)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-45 cursor-pointer"
                  >
                    <Icon name="kind_ai_setup" size="xs" className="text-fuchsia-600 dark:text-fuchsia-400" />
                    <span>Prepare from {rec.title}</span>
                  </button>
                ))}
            </div>
          </FoldRegion>
        </section>

        {/* Other project folders (batch) */}
        <FoldRegion
          id="project-batch"
          title="Other project folders (batch preview)"
          subtitle="Preview applying this same setup across multiple repository folders."
          icon="wb:files"
        >
          <textarea
            rows={2}
            value={batchFolders}
            onChange={(e) => {
              setBatchFolders(e.target.value);
              setBatchErrors([]);
            }}
            placeholder="/workspace/service-a&#10;./service-b"
            className={`w-full px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border font-mono text-body-sm ${
              batchErrors.length > 0
                ? 'border-light-error dark:border-dark-error'
                : 'border-light-outline dark:border-dark-outline'
            }`}
          />
          <button
            type="button"
            onClick={() => {
              const { validPaths, errors } = validateBatchFolders(batchFolders);
              setBatchErrors(errors);
              if (validPaths.length === 0) {
                setBatchPreview(null);
                return;
              }
              setBatchPreview(
                validPaths
                  .map(
                    (dir) =>
                      `• ${dir} → preview-only (${activeCli?.configDir ?? '.aihq'} · Core prepare/apply not captured in WS2 r8)`
                  )
                  .join('\n')
              );
            }}
            className="self-start px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm cursor-pointer"
          >
            Preview batch folders
          </button>
          {batchErrors.length > 0 && (
            <ul className="flex flex-col gap-0.5 font-body text-label-sm text-light-error dark:text-dark-error">
              {batchErrors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          )}
          {batchPreview && (
            <pre className="p-3 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm whitespace-pre-wrap">
              {batchPreview}
            </pre>
          )}
        </FoldRegion>

        {/* Installed now: check, update, remove */}
        <section
          id="project-installed"
          className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Installed now: check, update, remove
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Authored files recorded in this project folder and Catalog profile support for {activeCli?.name ?? activeCliId}.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onSetProjectWord('Installed files read');
                  onNotify(`Read ${store.installedChanges.length} installed file records from host.`);
                }}
                className="px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm cursor-pointer"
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
                className="px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm cursor-pointer"
              >
                Check profile support
              </button>
            </div>
          </div>

          {nativeCheckOut && (
            <p className="font-mono text-label-sm text-light-primary dark:text-dark-primary">
              {nativeCheckOut}
            </p>
          )}

          {store.installedChanges.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant border-t border-light-outline-variant dark:border-dark-outline-variant pt-2.5">
              No installed changes recorded — WS2 r8 contains no captured Core prepare/apply execution.
            </p>
          ) : (
            <ul className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 border-t border-light-outline-variant dark:border-dark-outline-variant">
              {store.installedChanges.map((ch) => (
                <li key={ch.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface">
                      {ch.targetPath}
                    </span>
                    <span className="ml-2 font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {ch.cli} · {ch.ownerRule} · <strong>{ch.status}</strong>
                    </span>
                    <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {ch.effectOnRemoval}
                    </p>
                  </div>
                  {ch.status === 'Active' && (
                    <button
                      type="button"
                      onClick={() => onRemoveInstalledChange(ch.id)}
                      className="px-2.5 py-1 rounded border border-light-outline dark:border-dark-outline font-body text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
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
          icon="wb:diagnostics"
        >
          <pre className="p-3 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant overflow-x-auto">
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
  const effectiveReuse = getEffectiveUserItems(draft, roleData.items);
  const readableClients =
    draft.clients.length > 0
      ? draft.clients
          .map((id) => staticData.clients.find((c) => c.id === id)?.name ?? id)
          .join(', ')
      : 'None';

  const readableBases =
    Object.keys(draft.bases).length > 0
      ? Object.entries(draft.bases)
          .map(([cid, fwId]) => {
            const cliName = staticData.clients.find((c) => c.id === cid)?.name ?? cid;
            const count = (draft.baseItems[cid] ?? []).length;
            return `${cliName} → ${resolveFrameworkName(fwId, staticData.frameworks)} (${count})`;
          })
          .join(' · ')
      : 'None';

  return (
    <div className="flex flex-col gap-4 min-w-0">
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

      <PageHeader
        icon="wb:files"
        title="Reuse this setup"
        hint="Export this setup to a portable JSON file or reopen a saved setup on another machine. Private values (API keys/tokens) are never exported."
        status={
          <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {draft.format} · pin {shortHash(store.host.catalogCommit, 10)}
          </span>
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => setupFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-high dark:bg-dark-surface-container-high font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:border-light-primary cursor-pointer"
            >
              <Icon name="upload" size="xs" />
              <span>Open saved setup</span>
            </button>
            <button
              type="button"
              onClick={() => {
                downloadJsonFile(`aihq-${role}-setup.json`, setupPayload);
                onNotify('Exported portable setup JSON (private inputs omitted).');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md font-medium hover:opacity-90 cursor-pointer"
            >
              <Icon name="download" size="xs" />
              <span>Export setup</span>
            </button>
          </>
        }
      />

      {/* What the setup file holds */}
      <section
        id="reuse-holds"
        className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-2"
      >
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          What the setup file holds
        </h2>
        <dl className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
          {[
            { label: 'Format & scope', val: `${draft.format} · ${draft.scope} scope`, place: 'targets' as PlaceId },
            { label: 'CLI targets', val: readableClients, place: 'targets' as PlaceId },
            { label: 'Bases & members', val: readableBases, place: 'targets' as PlaceId },
            {
              label: 'Catalog items',
              val: `${effectiveReuse.globalIds.length} global · ${effectiveReuse.baseOnlyIds.length} base (${effectiveReuse.allActiveIds.length} total)`,
              place: 'catalog' as PlaceId,
            },
            {
              label: 'Guides & recipes',
              val: `Guides: ${draft.guides} · platform ${draft.toolPlatform ?? 'linux-x64'} · ${draft.toolExclusions.length} excluded recipe(s)${draft.toolClientExclusions.length ? ` · skipped CLIs: ${draft.toolClientExclusions.join(', ')}` : ''}`,
              place: 'tool-setup' as PlaceId,
            },
            {
              label: 'Own material',
              val:
                draft.ownSources.length > 0 || draft.files.length > 0 || draft.source.trim()
                  ? [
                      draft.source.trim() ? `Ref: ${draft.source}` : null,
                      draft.ownSources.length ? plural(draft.ownSources.length, 'source', 'sources') : null,
                      draft.files.length ? plural(draft.files.length, 'file', 'files') : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : 'None recorded',
              place: 'own' as PlaceId,
            },
            {
              label: 'Ordinary inputs',
              val: `${Object.keys(draft.inputValues).length} item group(s) (private values excluded)`,
              place: 'tool-setup' as PlaceId,
            },
            { label: 'Catalog data pin', val: shortHash(store.host.catalogCommit, 12), place: null },
          ].map((row) => (
            <div
              key={row.label}
              className="py-2 grid grid-cols-1 sm:grid-cols-[165px_1fr_auto] gap-2 items-baseline"
            >
              <dt className="font-body text-label-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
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

      {/* Surface handoff note */}
      <section
        id="reuse-surface"
        className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-wrap items-center justify-between gap-3"
      >
        <div>
          <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
            Continue on another surface
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Save this setup to the Profile library to reuse across projects, or copy the JSON payload below.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('profiles')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-light-primary cursor-pointer"
        >
          <Icon name="wb:profiles" size="xs" />
          <span>Open Profiles library</span>
        </button>
      </section>

      <FoldRegion
        id="reuse-plan-inputs"
        title="Plan inputs JSON"
        subtitle="Exact portable payload passed to Core plan (private inputs omitted)."
        icon="wb:diagnostics"
      >
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => copyText(JSON.stringify(setupPayload, null, 2), 'setup JSON')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary cursor-pointer"
          >
            <Icon name="copy" size="xs" />
            <span>Copy JSON</span>
          </button>
        </div>
        <pre className="p-3 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm overflow-x-auto max-h-80">
          {JSON.stringify(setupPayload, null, 2)}
        </pre>
      </FoldRegion>

      <FoldRegion
        id="reuse-declaration"
        title="Workspace declaration"
        subtitle="Inspect and validate a local JSON, YAML, or TOML declaration file."
        icon="description"
      >
        <input
          ref={declarationFileRef}
          type="file"
          accept=".json,.yaml,.yml,.toml,.txt"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            const r = new FileReader();
            r.onload = () => {
              const check = validateDeclarationContent(f.name, String(r.result ?? ''));
              if (!check.ok || !check.value) {
                setDeclarationError(check.error ?? 'Could not validate declaration file.');
                setDeclarationPreview(null);
                return;
              }
              setDeclarationError(null);
              setDeclarationPreview(`${f.name}:\n${check.value}`);
              onNotify(`Validated declaration file "${f.name}".`);
            };
            r.readAsText(f);
          }}
          className="hidden"
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => declarationFileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-high font-body text-label-sm font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <Icon name="upload" size="xs" />
            <span>Choose declaration file (.json, .yaml, .toml)</span>
          </button>
        </div>
        {declarationError && (
          <p className="font-body text-body-sm text-light-error dark:text-dark-error">
            {declarationError}
          </p>
        )}
        {declarationPreview && (
          <pre className="p-3 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm whitespace-pre-wrap">
            {declarationPreview}
          </pre>
        )}
      </FoldRegion>
    </div>
  );
};
