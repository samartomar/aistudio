import React, { useEffect, useMemo, useState } from 'react';
import {
  AdminDraft,
  CoreEvaluationResult,
  EMPTY_ADMIN_DRAFT,
  EMPTY_USER_DRAFT,
  FindingDisposition,
  INITIAL_WORKBENCH_STORE,
  PlaceId,
  PreparedReview,
  ProfileRecord,
  ProjectActivityWord,
  RoleId,
  STATIC_WORKBENCH_DATA,
  UserDraft,
  WorkbenchStore,
} from './types/workbench';
import {
  computeAdminSelectionSignature,
  createPublishedRevision,
  evaluateAdminRulesWithCore,
  getActiveUserDraft,
  getNextAction,
  getPlaceLines,
  getPlaceMeta,
  shortRevision,
} from './utils/workbenchLogic';
import {
  validateImportedProfileJson,
  validateImportedSetupJson,
  validateImportedTeamPolicyJson,
} from './utils/inputValidation';
import { TopBar } from './components/TopBar';
import { GuidanceRail, PageAnchor } from './components/GuidanceRail';
import { OverviewView } from './components/OverviewView';
import { AdminPlaces } from './components/AdminPlaces';
import { RulesAndReviewView } from './components/RulesAndReviewView';
import { UserPlaces } from './components/UserPlaces';
import { EvidenceView } from './components/EvidenceView';
import { UtilityViews } from './components/UtilityViews';
import { InstanceLauncher } from './components/InstanceLauncher';
import { EnterprisePolicyGate } from './components/EnterprisePolicyGate';
import { Icon } from './components/UiPrimitives';

const STORAGE_KEY = 'aihq_workbench_ws2_r8_v2';

function parseModeFromUrl(): RoleId | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    if (mode === 'admin' || mode === 'enterprise' || mode === 'individual') {
      return mode;
    }
  } catch {
    // Ignore malformed search strings
  }
  return null;
}

function syncModeToUrl(mode: RoleId | null): void {
  try {
    const url = new URL(window.location.href);
    if (mode) {
      url.searchParams.set('mode', mode);
    } else {
      url.searchParams.delete('mode');
    }
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // Ignore history restrictions in sandboxed frames
  }
}

function loadInitialStore(urlMode: RoleId | null): WorkbenchStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      if (!urlMode) return INITIAL_WORKBENCH_STORE;
      return {
        ...INITIAL_WORKBENCH_STORE,
        role: urlMode,
        activePlace: INITIAL_WORKBENCH_STORE.priorPlaces[urlMode] ?? 'record',
      };
    }
    const parsed = JSON.parse(raw) as Partial<WorkbenchStore>;
    if (!parsed || !parsed.adminDraft || !parsed.host) return INITIAL_WORKBENCH_STORE;
    const mergedPrior = { ...INITIAL_WORKBENCH_STORE.priorPlaces, ...(parsed.priorPlaces ?? {}) };
    const effectiveRole = urlMode ?? parsed.role ?? INITIAL_WORKBENCH_STORE.role;
    const effectivePlace = urlMode
      ? mergedPrior[urlMode] ?? 'record'
      : parsed.activePlace ?? INITIAL_WORKBENCH_STORE.activePlace;
    return {
      ...INITIAL_WORKBENCH_STORE,
      ...parsed,
      role: effectiveRole,
      activePlace: effectivePlace,
      host: { ...INITIAL_WORKBENCH_STORE.host, ...parsed.host },
      adminDraft: { ...INITIAL_WORKBENCH_STORE.adminDraft, ...parsed.adminDraft },
      enterpriseDraft: { ...INITIAL_WORKBENCH_STORE.enterpriseDraft, ...(parsed.enterpriseDraft ?? {}) },
      individualDraft: { ...INITIAL_WORKBENCH_STORE.individualDraft, ...(parsed.individualDraft ?? {}) },
      priorPlaces: mergedPrior,
    };
  } catch {
    return INITIAL_WORKBENCH_STORE;
  }
}

function getAnchorsForPlace(role: RoleId, place: PlaceId): PageAnchor[] {
  if (place === 'review') {
    return [
      { id: 'draft-rules', label: 'Draft policy rules' },
      { id: 'core-review', label: 'Core policy preview & review' },
      { id: 'continue-elsewhere', label: 'Continue elsewhere' },
    ];
  }
  if (place === 'organization') {
    return [
      { id: 'org-identity', label: 'Organization & CLI targets' },
      { id: 'org-publication-identity', label: 'Publication identity' },
      { id: 'org-team-access', label: 'Team access' },
    ];
  }
  if (place === 'versions') {
    return [
      { id: 'versions-table', label: 'Pinned vs installed' },
      { id: 'versions-saved', label: 'Version gate tests' },
      { id: 'versions-tech-checks', label: 'Technical checks' },
      { id: 'versions-digests', label: 'Commits and digests' },
    ];
  }
  if (place === 'catalog') {
    return [];
  }
  if (place === 'own') {
    return role === 'admin'
      ? [
          { id: 'own-files', label: 'Source & supporting files' },
          { id: 'own-recorded', label: 'Recorded sources' },
          { id: 'own-installed', label: 'Installed changes' },
        ]
      : [
          { id: 'user-own-files', label: 'Source & files' },
          { id: 'user-own-sources', label: 'Recorded sources' },
        ];
  }
  if (place === 'publish') {
    return [
      { id: 'publish-handoff', label: 'Readiness & share' },
      { id: 'publish-current', label: 'Current revision' },
      { id: 'publish-keep', label: 'Draft JSON file' },
    ];
  }
  if (place === 'team') {
    return [
      { id: 'team-selection', label: 'Active team selection' },
      { id: 'team-compare', label: 'Why a choice is allowed' },
      { id: 'team-inputs', label: 'Policy JSON & pins' },
    ];
  }
  if (place === 'targets') {
    return [
      ...(role === 'individual' ? [{ id: 'setup-map', label: 'Interactive Setup Map' }] : []),
      { id: 'targets-choose', label: 'Choose CLI targets' },
      { id: 'targets-bases', label: 'Base framework per Tool' },
    ];
  }
  if (place === 'tool-setup') {
    return [
      { id: 'tool-setup-preselected', label: 'Guides & tool recipes' },
      { id: 'tool-setup-instructions', label: 'Custom instructions' },
      { id: 'tool-setup-inputs', label: 'Config variables' },
    ];
  }
  if (place === 'project') {
    return [
      { id: 'project-folder', label: 'Project folder & CLI' },
      { id: 'project-ask-core', label: 'Preview & prepare' },
      { id: 'project-installed', label: 'Installed now' },
    ];
  }
  if (place === 'reuse') {
    return [
      { id: 'reuse-holds', label: 'Setup summary' },
      { id: 'reuse-surface', label: 'Export & open' },
      { id: 'reuse-plan-inputs', label: 'Plan inputs' },
    ];
  }
  if (place === 'evidence') {
    return [
      { id: 'evidence-setup', label: 'Items to inspect' },
      { id: 'evidence-detail', label: 'Evidence & findings' },
      { id: 'evidence-scan-material', label: 'Scan your material' },
    ];
  }
  return [];
}

export default function App() {
  const [instanceMode, setInstanceMode] = useState<RoleId | null>(() => parseModeFromUrl());
  const [store, setStore] = useState<WorkbenchStore>(() => loadInitialStore(parseModeFromUrl()));
  const [isDark, setIsDark] = useState<boolean>(true);
  const [corePreview, setCorePreview] = useState<CoreEvaluationResult | null>(null);
  const [projectWord, setProjectWord] = useState<ProjectActivityWord>('Not asked in this visit');
  const [preparedReview, setPreparedReview] = useState<PreparedReview | null>(null);
  const [activeAnchor, setActiveAnchor] = useState<string>('');
  const [focusedEvidenceItemId, setFocusedEvidenceItemId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<{
    role: RoleId;
    adminDraft?: AdminDraft;
    userDraft?: UserDraft;
  } | null>(null);

  // Sync theme to document root
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDark]);

  // Persist to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore quota errors in restricted sandboxes
    }
  }, [store]);

  // Toast auto-dismiss
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(id);
  }, [toast]);

  const notify = (msg: string) => setToast(msg);

  const isUtility =
    store.activePlace === 'profiles' ||
    store.activePlace === 'diagnostics' ||
    store.activePlace === 'reports';

  const placeLines = useMemo(
    () => getPlaceLines(store, STATIC_WORKBENCH_DATA, projectWord),
    [store, projectWord]
  );

  const nextAction = useMemo(
    () => getNextAction(store, STATIC_WORKBENCH_DATA, projectWord),
    [store, projectWord]
  );

  const anchors = useMemo(
    () => getAnchorsForPlace(store.role, store.activePlace),
    [store.role, store.activePlace]
  );

  useEffect(() => {
    setActiveAnchor(anchors[0]?.id ?? '');
  }, [store.activePlace, store.role, anchors]);

  const handleLaunchInstance = (nextRole: RoleId) => {
    setInstanceMode(nextRole);
    syncModeToUrl(nextRole);
    setStore((prev) => {
      const targetPlace = prev.priorPlaces[nextRole] ?? 'record';
      return {
        ...prev,
        role: nextRole,
        activePlace: targetPlace,
      };
    });
    setPreparedReview(null);
    setProjectWord('Not asked in this visit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSwitchInstance = () => {
    setInstanceMode(null);
    syncModeToUrl(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectPlace = (place: PlaceId) => {
    setStore((prev) => {
      const enteringUtility = place === 'profiles' || place === 'diagnostics' || place === 'reports';
      const nextPrior = enteringUtility
        ? prev.priorPlaces
        : { ...prev.priorPlaces, [prev.role]: place };
      return {
        ...prev,
        activePlace: place,
        priorPlaces: nextPrior,
      };
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleInspectEvidence = (itemId: string) => {
    setFocusedEvidenceItemId(itemId);
    handleSelectPlace('evidence');
  };

  const handleAnchorClick = (anchorId: string) => {
    setActiveAnchor(anchorId);
    const el = document.getElementById(anchorId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleUpdateAdminDraft = (updater: (d: AdminDraft) => AdminDraft) => {
    setStore((prev) => ({
      ...prev,
      adminDraft: updater(prev.adminDraft),
    }));
    setCorePreview(null);
  };

  const handleUpdateUserDraft = (updater: (d: UserDraft) => UserDraft) => {
    setStore((prev) => {
      if (prev.role === 'enterprise') {
        return { ...prev, enterpriseDraft: updater(prev.enterpriseDraft) };
      }
      return { ...prev, individualDraft: updater(prev.individualDraft) };
    });
    if (preparedReview) {
      setProjectWord('Review out of date; prepare again');
    }
  };

  const handleUpdateHost = (updater: (h: WorkbenchStore['host']) => WorkbenchStore['host']) => {
    setStore((prev) => ({ ...prev, host: updater(prev.host) }));
  };

  const handleRunCorePreview = () => {
    const result = evaluateAdminRulesWithCore(store.adminDraft, STATIC_WORKBENCH_DATA);
    setCorePreview(result);
    if (result.status === 'unavailable') {
      notify(`HTTP ${result.httpStatus} · ${result.error ?? 'Policy preview unavailable.'}`);
    } else {
      const deniedCount = (result.admission ?? []).filter((a) => !a.value.admitted).length;
      notify(
        `Core preview (${result.policySchema}): ${result.obligationCounts?.permitted ?? 0} permitted, ${result.obligationCounts?.prohibited ?? 0} prohibited · ${deniedCount} client admission denial(s).`
      );
    }
  };

  const handleRecordReview = () => {
    const sig = computeAdminSelectionSignature(store.adminDraft);
    const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setStore((prev) => ({
      ...prev,
      adminDraft: {
        ...prev.adminDraft,
        reviewedSignature: sig,
        reviewTimestamp: ts,
      },
    }));
    notify(`Recorded review for this exact draft at ${ts}.`);
  };

  const handlePublish = (origin: 'shared locally' | 'github') => {
    if (origin === 'github') {
      notify(
        'Remote GitHub publication is unavailable in this WS2 r8 capture — no remotely published team policy is recorded. Share locally in this browser or export aih-workbench-team-selection/1 JSON.'
      );
      return;
    }
    const rev = createPublishedRevision(store.adminDraft, store, STATIC_WORKBENCH_DATA, 'shared locally');
    setStore((prev) => ({
      ...prev,
      published: rev,
      policyHistory: [rev, ...prev.policyHistory].slice(0, 12),
    }));
    notify(
      `Shared revision ${shortRevision(rev.revision)} locally in this browser. Open an Enterprise User instance to inspect restrictions.`
    );
  };

  const handlePrepareReview = (clientId: string, _recipeOrigin?: string) => {
    const cli = STATIC_WORKBENCH_DATA.clients.find((c) => c.id === clientId);
    setPreparedReview(null);
    setProjectWord('Not planned; see the panel’s answer');
    notify(
      `No Core prepare/apply capture exists in WS2 r8 for ${cli?.name ?? clientId}. Use Preview plan to inspect captured preview-only Catalog writes.`
    );
  };

  const handleApproveAndApply = () => {
    setPreparedReview(null);
    setProjectWord('Not planned; see the panel’s answer');
    notify('No Core apply execution is captured in this WS2 r8 packet; nothing was written.');
  };

  const handleCancelPreparedReview = () => {
    setPreparedReview(null);
    setProjectWord('Review cancelled; nothing applied');
    notify('Cancelled prepared review. Nothing was written.');
  };

  const handleRemoveInstalledChange = (id: string) => {
    setStore((prev) => ({
      ...prev,
      installedChanges: prev.installedChanges.map((c) =>
        c.id === id ? { ...c, status: 'Removed' } : c
      ),
    }));
    notify('Marked installed change as removed.');
  };

  const handleAddDisposition = (disp: FindingDisposition) => {
    setStore((prev) => ({
      ...prev,
      findingDispositions: [disp, ...prev.findingDispositions],
    }));
  };

  const handleApplyProfile = (profile: ProfileRecord) => {
    setStore((prev) => {
      const targetRole = prev.role === 'admin' ? 'individual' : prev.role;
      const prevDraft = targetRole === 'enterprise' ? prev.enterpriseDraft : prev.individualDraft;
      const baseItems: Record<string, string[]> = {};
      for (const cliId of profile.clients) {
        if (profile.baseItems && Array.isArray(profile.baseItems[cliId])) {
          baseItems[cliId] = [...profile.baseItems[cliId]];
        } else {
          const fwId = profile.bases[cliId];
          if (fwId) {
            baseItems[cliId] = STATIC_WORKBENCH_DATA.items
              .filter((i) => i.framework === fwId && i.clients.includes(cliId))
              .map((i) => i.id);
          }
        }
      }
      const nextDraft: UserDraft = {
        ...EMPTY_USER_DRAFT,
        pinnedCatalogCommit: prevDraft.pinnedCatalogCommit,
        clients: [...profile.clients],
        bases: { ...profile.bases },
        baseItems,
        items: [...profile.items],
        guides: profile.guides,
        firstTask: profile.firstTask,
        toolExclusions: profile.toolExclusions ? [...profile.toolExclusions] : [],
        toolClientExclusions: profile.toolClientExclusions ? [...profile.toolClientExclusions] : [],
        toolPlatform: profile.toolPlatform ?? EMPTY_USER_DRAFT.toolPlatform,
        instructions: profile.instructions ?? '',
        instructionUpdates: profile.instructionUpdates ?? EMPTY_USER_DRAFT.instructionUpdates,
        scope: profile.scope ?? (targetRole === 'enterprise' ? 'project' : EMPTY_USER_DRAFT.scope),
      };
      return {
        ...prev,
        role: targetRole,
        activePlace: 'record',
        ...(targetRole === 'enterprise'
          ? { enterpriseDraft: nextDraft }
          : { individualDraft: nextDraft }),
      };
    });
    notify(`Applied Profile "${profile.name}" (replaced current draft settings).`);
  };

  const handleSaveCurrentAsProfile = (name: string, description: string) => {
    const ud = getActiveUserDraft(store);
    const savedBaseItems: Record<string, string[]> = {};
    for (const cid of ud.clients) {
      if (Array.isArray(ud.baseItems[cid])) {
        savedBaseItems[cid] = [...ud.baseItems[cid]];
      }
    }
    const created: ProfileRecord = {
      id: `prof-${Date.now()}`,
      name,
      author: store.adminDraft.accountable || store.host.accountLogin,
      description,
      clients: [...ud.clients],
      bases: { ...ud.bases },
      baseItems: savedBaseItems,
      items: [...ud.items],
      guides: ud.guides,
      firstTask: ud.firstTask,
      toolExclusions: [...ud.toolExclusions],
      toolClientExclusions: [...ud.toolClientExclusions],
      toolPlatform: ud.toolPlatform,
      instructions: ud.instructions,
      instructionUpdates: ud.instructionUpdates,
      scope: ud.scope,
      builtIn: false,
    };
    setStore((prev) => ({ ...prev, profiles: [created, ...prev.profiles] }));
    notify(`Saved Profile "${name}" to library.`);
  };

  const readJsonFile = (file: File, onParsed: (data: Record<string, unknown>) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && typeof parsed === 'object') {
          onParsed(parsed as Record<string, unknown>);
        }
      } catch {
        notify(`Could not parse ${file.name} as JSON.`);
      }
    };
    reader.readAsText(file);
  };

  const handleImportJson = (file: File) => {
    readJsonFile(file, (raw) => {
      const checked = validateImportedSetupJson(raw, store.role);
      if (!checked.ok || !checked.value) {
        notify(checked.error ?? `Invalid setup JSON in ${file.name}.`);
        return;
      }
      const data = checked.value;
      if (store.role === 'admin') {
        handleUpdateAdminDraft((d) => ({
          ...d,
          organization: typeof data.organization === 'string' ? data.organization : d.organization,
          organizationId: typeof data.organizationId === 'string' ? data.organizationId : d.organizationId,
          clients: Array.isArray(data.clients) ? (data.clients as string[]) : d.clients,
          rules: Array.isArray(data.rules) ? (data.rules as AdminDraft['rules']) : d.rules,
          items: Array.isArray(data.items) ? (data.items as string[]) : d.items,
          versions:
            data.versions && typeof data.versions === 'object'
              ? { ...d.versions, ...(data.versions as AdminDraft['versions']) }
              : d.versions,
        }));
        notify(`Loaded Admin selection from ${file.name}.`);
      } else {
        handleUpdateUserDraft((d) => ({
          ...d,
          clients: Array.isArray(data.clients) ? (data.clients as string[]) : d.clients,
          bases:
            data.bases && typeof data.bases === 'object'
              ? (data.bases as Record<string, string>)
              : d.bases,
          baseItems:
            data.baseItems && typeof data.baseItems === 'object'
              ? (data.baseItems as Record<string, string[]>)
              : d.baseItems,
          items: Array.isArray(data.items) ? (data.items as string[]) : d.items,
          guides:
            data.guides === 'included' || data.guides === 'excluded' || data.guides === 'omitted'
              ? data.guides
              : d.guides,
          scope: data.scope === 'project' || data.scope === 'user' ? data.scope : d.scope,
          toolExclusions: Array.isArray(data.toolExclusions)
            ? (data.toolExclusions as string[])
            : d.toolExclusions,
          toolClientExclusions: Array.isArray(data.toolClientExclusions)
            ? (data.toolClientExclusions as string[])
            : d.toolClientExclusions,
          toolPlatform:
            typeof data.toolPlatform === 'string' && data.toolPlatform.trim()
              ? data.toolPlatform
              : d.toolPlatform,
          instructions:
            typeof data.instructions === 'string' ? data.instructions : d.instructions,
          instructionUpdates:
            data.instructionUpdates === 'reviewed' || data.instructionUpdates === 'allowed'
              ? data.instructionUpdates
              : d.instructionUpdates,
          firstTask: typeof data.firstTask === 'string' ? data.firstTask : d.firstTask,
          source: typeof data.source === 'string' ? data.source : d.source,
          ownSources: Array.isArray(data.ownSources)
            ? (data.ownSources as UserDraft['ownSources'])
            : d.ownSources,
          files: Array.isArray(data.files) ? (data.files as UserDraft['files']) : d.files,
          inputValues:
            data.inputValues && typeof data.inputValues === 'object'
              ? (data.inputValues as Record<string, Record<string, string>>)
              : d.inputValues,
        }));
        notify(`Loaded full setup from ${file.name}.`);
      }
    });
  };

  const handleImportTeamSelection = (file: File) => {
    readJsonFile(file, (raw) => {
      const checked = validateImportedTeamPolicyJson(raw);
      if (!checked.ok || !checked.value) {
        notify(checked.error ?? `Invalid policy JSON in ${file.name}.`);
        return;
      }
      const sel = checked.value;
      const imported = createPublishedRevision(
        {
          ...store.adminDraft,
          organization:
            typeof sel.organization === 'string' && sel.organization.trim()
              ? sel.organization
              : 'Imported Organization',
          clients: Array.isArray(sel.clients)
            ? (sel.clients as string[])
            : store.adminDraft.clients,
          items: Array.isArray(sel.items)
            ? (sel.items as string[])
            : store.adminDraft.items,
          rules: Array.isArray(sel.rules)
            ? (sel.rules as AdminDraft['rules'])
            : store.adminDraft.rules,
        },
        store,
        STATIC_WORKBENCH_DATA,
        'shared locally'
      );
      setStore((prev) => ({
        ...prev,
        host: {
          ...prev.host,
          managedMode: false,
          managedPolicyRead: false,
          signedOut: false,
        },
        activePlace: prev.role === 'enterprise' && !prev.published ? 'team' : prev.activePlace,
        published: { ...imported, origin: 'opened from a file' },
      }));
      notify(`Opened team policy from ${file.name}.`);
    });
  };

  const handleConnectGithubPolicy = (params: {
    repository: string;
    branch: string;
    policyPath: string;
  }) => {
    const owner = params.repository.split('/')[0] || 'Organization';
    const orgName =
      store.adminDraft.organization &&
      store.adminDraft.organization !== 'Your organization'
        ? store.adminDraft.organization
        : owner
            .split(/[-_]+/)
            .filter(Boolean)
            .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
            .join(' ');

    const effectiveRules: AdminDraft['rules'] =
      store.adminDraft.rules.length > 0
        ? store.adminDraft.rules
        : [
            {
              id: 'gh-rule-superpowers',
              subject: 'Superpowers',
              subjectKind: 'framework',
              scope: 'Framework default',
              effect: 'Permit',
              placement: 'Organization',
              clis: ['Claude Code', 'Codex'],
              repositories: '*',
            },
          ];

    const effectiveClients =
      store.adminDraft.clients.length > 0 ? store.adminDraft.clients : ['claude-code', 'codex'];

    const draftForPolicy: AdminDraft = {
      ...store.adminDraft,
      organization: orgName,
      clients: effectiveClients,
      rules: effectiveRules,
    };

    const nextHost: WorkbenchStore['host'] = {
      ...store.host,
      managedMode: true,
      managedPolicyRead: true,
      signedOut: false,
      githubDestination: {
        repository: params.repository,
        baseBranch: params.branch,
        policyPath: params.policyPath,
      },
    };

    const rev = createPublishedRevision(
      draftForPolicy,
      { ...store, host: nextHost },
      STATIC_WORKBENCH_DATA,
      'github'
    );
    const githubRev = {
      ...rev,
      origin: 'github' as const,
      repository: params.repository,
      branch: params.branch,
    };

    setStore((prev) => ({
      ...prev,
      host: nextHost,
      published: githubRev,
      policyHistory: [githubRev, ...prev.policyHistory].slice(0, 12),
      activePlace: 'team',
    }));
    notify(`Connected team policy from ${params.repository} (${params.branch}:${params.policyPath}).`);
  };

  const handleUseLocalAdminPolicy = () => {
    const rev = createPublishedRevision(store.adminDraft, store, STATIC_WORKBENCH_DATA, 'shared locally');
    setStore((prev) => ({
      ...prev,
      host: {
        ...prev.host,
        managedMode: false,
        managedPolicyRead: false,
        signedOut: false,
      },
      published: rev,
      policyHistory: [rev, ...prev.policyHistory].slice(0, 12),
      activePlace: 'team',
    }));
    notify(`Loaded local Admin policy (${rev.selection.organization} · rev ${shortRevision(rev.revision)}).`);
  };

  const handleDisconnectTeamPolicy = () => {
    setStore((prev) => ({
      ...prev,
      published: null,
      host: {
        ...prev.host,
        managedMode: false,
        managedPolicyRead: false,
      },
      activePlace: 'team',
    }));
    setPreparedReview(null);
    notify('Disconnected team policy. Connect a GitHub location or open a policy JSON file to continue.');
  };

  const handleImportProfile = (file: File) => {
    readJsonFile(file, (raw) => {
      const checked = validateImportedProfileJson(raw);
      if (!checked.ok || !checked.value) {
        notify(checked.error ?? `Invalid Profile file: ${file.name}`);
        return;
      }
      const data = checked.value;
      const imported: ProfileRecord = {
        id: `prof-imp-${Date.now()}`,
        name: String(data.name).trim(),
        author: typeof data.author === 'string' ? data.author : 'Imported',
        description:
          typeof data.description === 'string' ? data.description : 'Imported Profile JSON.',
        clients: Array.isArray(data.clients) ? (data.clients as string[]) : [],
        bases:
          data.bases && typeof data.bases === 'object'
            ? (data.bases as Record<string, string>)
            : {},
        baseItems:
          data.baseItems && typeof data.baseItems === 'object'
            ? (data.baseItems as Record<string, string[]>)
            : undefined,
        items: Array.isArray(data.items) ? (data.items as string[]) : [],
        guides:
          data.guides === 'excluded' || data.guides === 'omitted' ? data.guides : 'included',
        firstTask: typeof data.firstTask === 'string' ? data.firstTask : '',
        toolExclusions: Array.isArray(data.toolExclusions)
          ? (data.toolExclusions as string[])
          : undefined,
        toolClientExclusions: Array.isArray(data.toolClientExclusions)
          ? (data.toolClientExclusions as string[])
          : undefined,
        toolPlatform: typeof data.toolPlatform === 'string' ? data.toolPlatform : undefined,
        instructions: typeof data.instructions === 'string' ? data.instructions : undefined,
        instructionUpdates:
          data.instructionUpdates === 'reviewed' || data.instructionUpdates === 'allowed'
            ? data.instructionUpdates
            : undefined,
        scope: data.scope === 'project' || data.scope === 'user' ? data.scope : undefined,
        builtIn: false,
      };
      setStore((prev) => ({ ...prev, profiles: [imported, ...prev.profiles] }));
      notify(`Imported Profile "${imported.name}".`);
    });
  };

  const handleResetCurrentDraft = () => {
    if (store.role === 'admin') {
      setUndoSnapshot({ role: 'admin', adminDraft: store.adminDraft });
      setStore((prev) => ({ ...prev, adminDraft: EMPTY_ADMIN_DRAFT }));
      setCorePreview(null);
      notify('Reset Enterprise Admin draft in this browser.');
    } else if (store.role === 'enterprise') {
      setUndoSnapshot({ role: 'enterprise', userDraft: store.enterpriseDraft });
      setStore((prev) => ({ ...prev, enterpriseDraft: EMPTY_USER_DRAFT }));
      setPreparedReview(null);
      notify('Reset Enterprise User setup draft.');
    } else {
      setUndoSnapshot({ role: 'individual', userDraft: store.individualDraft });
      setStore((prev) => ({ ...prev, individualDraft: EMPTY_USER_DRAFT }));
      setPreparedReview(null);
      notify('Reset Individual User setup draft.');
    }
  };

  const handleUndoReset = () => {
    if (!undoSnapshot) return;
    setStore((prev) => {
      if (undoSnapshot.role === 'admin' && undoSnapshot.adminDraft) {
        return { ...prev, adminDraft: undoSnapshot.adminDraft };
      }
      if (undoSnapshot.role === 'enterprise' && undoSnapshot.userDraft) {
        return { ...prev, enterpriseDraft: undoSnapshot.userDraft };
      }
      if (undoSnapshot.role === 'individual' && undoSnapshot.userDraft) {
        return { ...prev, individualDraft: undoSnapshot.userDraft };
      }
      return prev;
    });
    setUndoSnapshot(null);
    notify('Restored previous draft.');
  };

  const enterprisePolicyLocked =
    store.role === 'enterprise' &&
    (!store.published || (store.host.managedMode && !store.host.managedPolicyRead));

  const showTwoColumn =
    store.activePlace !== 'record' &&
    store.activePlace !== 'catalog' &&
    !isUtility &&
    !store.host.signedOut &&
    !enterprisePolicyLocked;
  const returnPlace = store.priorPlaces[store.role] ?? 'record';
  const nextFooterMeta =
    nextAction && !nextAction.condition && nextAction.place && nextAction.place !== store.activePlace
      ? getPlaceMeta(store.role, nextAction.place)
      : null;

  if (!instanceMode) {
    return (
      <InstanceLauncher
        published={store.published}
        managedPolicyRead={store.host.managedPolicyRead}
        managedMode={store.host.managedMode}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        onLaunchInstance={handleLaunchInstance}
      />
    );
  }

  return (
    <div className="min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased selection:bg-light-primary-container dark:selection:bg-dark-primary-container flex flex-col">
      <TopBar
        store={store}
        staticData={STATIC_WORKBENCH_DATA}
        placeLines={placeLines}
        projectWord={projectWord}
        isDark={isDark}
        policyLocked={enterprisePolicyLocked}
        onToggleTheme={() => setIsDark((d) => !d)}
        onSelectPlace={handleSelectPlace}
        onSwitchInstance={handleSwitchInstance}
      />

      <div
        className={`flex-1 w-full px-page-margin ${
          store.activePlace === 'catalog' ? 'py-2.5' : 'py-3'
        }`}
      >
        {/* Signed out of team access gate */}
        {store.host.signedOut && store.role !== 'individual' && !isUtility ? (
          <main className="w-full rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-warning/50 p-gutter-xl flex flex-col gap-gutter-lg">
            <span className="font-body text-label-sm uppercase tracking-wider text-warning">
              Team access · Signed out
            </span>
            <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Sign in to access {store.host.githubDestination.repository}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              This workspace is configured for GitHub-managed team access, and the current session is signed out. Sign back in to read or publish team policies, or launch a different instance.
            </p>
            <div className="flex flex-wrap gap-gutter-md">
              <button
                type="button"
                onClick={() => {
                  handleUpdateHost((h) => ({ ...h, signedOut: false }));
                  notify(`Signed back in as ${store.host.accountLogin}.`);
                }}
                className="px-gutter-lg py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
              >
                Sign in as {store.host.accountLogin}
              </button>
              <button
                type="button"
                onClick={handleSwitchInstance}
                className="px-gutter-lg py-2 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                Choose a different instance
              </button>
            </div>
          </main>
        ) : enterprisePolicyLocked ? (
          <EnterprisePolicyGate
            store={store}
            staticData={STATIC_WORKBENCH_DATA}
            onConnectGithubPolicy={handleConnectGithubPolicy}
            onImportTeamSelection={handleImportTeamSelection}
            onUseLocalAdminPolicy={handleUseLocalAdminPolicy}
            onReturnToLauncher={handleSwitchInstance}
            onNotify={notify}
          />
        ) : (
          <div
            className={
              showTwoColumn
                ? 'grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_312px] gap-gutter-xl items-start'
                : 'flex flex-col gap-gutter-xl'
            }
          >
            <main className="min-w-0">
              {isUtility ? (
                <UtilityViews
                  utility={store.activePlace as 'profiles' | 'diagnostics' | 'reports'}
                  store={store}
                  staticData={STATIC_WORKBENCH_DATA}
                  returnPlace={returnPlace}
                  onReturn={() => handleSelectPlace(returnPlace)}
                  onApplyProfile={handleApplyProfile}
                  onSaveCurrentAsProfile={handleSaveCurrentAsProfile}
                  onImportProfile={handleImportProfile}
                  onNotify={notify}
                />
              ) : store.activePlace === 'record' ? (
                <OverviewView
                  store={store}
                  theme={isDark ? 'dark' : 'light'}
                  staticData={STATIC_WORKBENCH_DATA}
                  projectWord={projectWord}
                  onNavigate={handleSelectPlace}
                  onUpdateUserDraft={handleUpdateUserDraft}
                  onApplyProfile={handleApplyProfile}
                  onImportJson={handleImportJson}
                />
              ) : store.activePlace === 'evidence' ? (
                <EvidenceView
                  store={store}
                  staticData={STATIC_WORKBENCH_DATA}
                  focusedItemId={focusedEvidenceItemId}
                  onAddDisposition={handleAddDisposition}
                  onNotify={notify}
                />
              ) : store.role === 'admin' && store.activePlace === 'review' ? (
                <RulesAndReviewView
                  store={store}
                  staticData={STATIC_WORKBENCH_DATA}
                  corePreview={corePreview}
                  onUpdateAdminDraft={handleUpdateAdminDraft}
                  onRunCorePreview={handleRunCorePreview}
                  onRecordReview={handleRecordReview}
                  onNavigate={handleSelectPlace}
                  onAnchorClick={handleAnchorClick}
                  onNotify={notify}
                />
              ) : store.role === 'admin' &&
                (store.activePlace === 'organization' ||
                  store.activePlace === 'versions' ||
                  store.activePlace === 'catalog' ||
                  store.activePlace === 'own' ||
                  store.activePlace === 'publish') ? (
                <AdminPlaces
                  place={store.activePlace}
                  store={store}
                  staticData={STATIC_WORKBENCH_DATA}
                  onUpdateAdminDraft={handleUpdateAdminDraft}
                  onUpdateHost={handleUpdateHost}
                  onPublish={handlePublish}
                  onImportAdminDraft={handleImportJson}
                  onRemoveInstalledChange={handleRemoveInstalledChange}
                  onNavigate={handleSelectPlace}
                  onInspectEvidence={handleInspectEvidence}
                  onNotify={notify}
                />
              ) : (
                <UserPlaces
                  place={
                    store.activePlace as
                      | 'team'
                      | 'targets'
                      | 'catalog'
                      | 'own'
                      | 'tool-setup'
                      | 'project'
                      | 'reuse'
                  }
                  store={store}
                  staticData={STATIC_WORKBENCH_DATA}
                  projectWord={projectWord}
                  preparedReview={preparedReview}
                  onUpdateUserDraft={handleUpdateUserDraft}
                  onUpdateHost={handleUpdateHost}
                  onImportTeamSelection={handleImportTeamSelection}
                  onDisconnectTeamPolicy={handleDisconnectTeamPolicy}
                  onImportUserSetup={handleImportJson}
                  onSetProjectWord={setProjectWord}
                  onPrepareReview={handlePrepareReview}
                  onApproveAndApply={handleApproveAndApply}
                  onCancelPreparedReview={handleCancelPreparedReview}
                  onTogglePreparedApproval={(approved) =>
                    setPreparedReview((p) => (p ? { ...p, approved } : null))
                  }
                  onRemoveInstalledChange={handleRemoveInstalledChange}
                  onResetCurrentDraft={handleResetCurrentDraft}
                  onNavigate={handleSelectPlace}
                  onInspectEvidence={handleInspectEvidence}
                  onNotify={notify}
                />
              )}
            </main>

            {showTwoColumn && (
              <GuidanceRail
                store={store}
                nextAction={nextAction}
                placeLines={placeLines}
                anchors={anchors}
                activeAnchor={activeAnchor}
                onSelectPlace={handleSelectPlace}
                onAnchorClick={handleAnchorClick}
              />
            )}
          </div>
        )}
      </div>

      {/* Footer with Reset draft, Undo reset, and quiet secondary Next link */}
      {!isUtility && !enterprisePolicyLocked && (
        <footer className="border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/60 dark:bg-dark-surface-container-low/60">
          <div className="w-full px-page-margin py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-wrap items-center gap-gutter-md">
              <button
                type="button"
                onClick={handleResetCurrentDraft}
                className="font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error transition-colors cursor-pointer"
              >
                Reset draft
              </button>
              {undoSnapshot && (
                <button
                  type="button"
                  onClick={handleUndoReset}
                  className="font-body text-label-md font-medium text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                >
                  Undo reset
                </button>
              )}
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Changes stay in this browser until shared, exported, or applied after review.
              </span>
            </div>

            {nextFooterMeta && nextAction?.place && (
              <button
                type="button"
                onClick={() => handleSelectPlace(nextAction.place!)}
                className="inline-flex items-center gap-1 font-body text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                <span>Next: {nextFooterMeta.label}</span>
                <Icon name="wb:arrow-right" size="xs" />
              </button>
            )}
          </div>
        </footer>
      )}

      {/* Live status toast */}
      <div aria-live="polite" className="fixed bottom-5 right-5 z-50 pointer-events-none">
        {toast && (
          <div className="pointer-events-auto rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-primary dark:border-dark-primary px-gutter-lg py-gutter-md shadow-lg font-body text-body-sm text-light-on-surface dark:text-dark-on-surface max-w-md">
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}
