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
import { TopBar } from './components/TopBar';
import { GuidanceRail, PageAnchor } from './components/GuidanceRail';
import { OverviewView } from './components/OverviewView';
import { AdminPlaces } from './components/AdminPlaces';
import { RulesAndReviewView } from './components/RulesAndReviewView';
import { UserPlaces } from './components/UserPlaces';
import { EvidenceView } from './components/EvidenceView';
import { UtilityViews } from './components/UtilityViews';

const STORAGE_KEY = 'aihq_workbench_ws2_r8_v2';

function loadInitialStore(): WorkbenchStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_WORKBENCH_STORE;
    const parsed = JSON.parse(raw) as Partial<WorkbenchStore>;
    if (!parsed || !parsed.adminDraft || !parsed.host) return INITIAL_WORKBENCH_STORE;
    return {
      ...INITIAL_WORKBENCH_STORE,
      ...parsed,
      host: { ...INITIAL_WORKBENCH_STORE.host, ...parsed.host },
      adminDraft: { ...INITIAL_WORKBENCH_STORE.adminDraft, ...parsed.adminDraft },
      enterpriseDraft: { ...INITIAL_WORKBENCH_STORE.enterpriseDraft, ...(parsed.enterpriseDraft ?? {}) },
      individualDraft: { ...INITIAL_WORKBENCH_STORE.individualDraft, ...(parsed.individualDraft ?? {}) },
      priorPlaces: { ...INITIAL_WORKBENCH_STORE.priorPlaces, ...(parsed.priorPlaces ?? {}) },
    };
  } catch {
    return INITIAL_WORKBENCH_STORE;
  }
}

function getAnchorsForPlace(role: RoleId, place: PlaceId): PageAnchor[] {
  if (place === 'review') {
    return [
      { id: 'rules-summary', label: 'The rules in this draft' },
      { id: 'draft-rules', label: 'Draft policy rules' },
      { id: 'core-review', label: 'Core policy preview & review' },
      { id: 'continue-elsewhere', label: 'Continue elsewhere' },
    ];
  }
  if (place === 'organization') {
    return [
      { id: 'org-checks', label: 'Organization draft checks' },
      { id: 'org-identity', label: 'Organization & CLI targets' },
      { id: 'org-publication-identity', label: 'Publication identity' },
      { id: 'org-team-access', label: 'Team access' },
    ];
  }
  if (place === 'versions') {
    return [
      { id: 'versions-table', label: 'Pinned vs installed' },
      { id: 'versions-saved', label: 'Saved version references' },
      { id: 'versions-tech-checks', label: 'Technical checks' },
      { id: 'versions-digests', label: 'Commits and digests' },
    ];
  }
  if (place === 'catalog') {
    return role === 'admin'
      ? [
          { id: 'catalog-summary', label: 'For members to choose from' },
          { id: 'catalog-whole-sources', label: 'Whole sources' },
          { id: 'catalog-single-items', label: 'Single Catalog items' },
          { id: 'catalog-route-check', label: 'Check a route' },
        ]
      : [
          { id: 'catalog-browse', label: 'Added for every Tool' },
          { id: 'catalog-doc-check', label: 'Check a Catalog document' },
        ];
  }
  if (place === 'own') {
    return role === 'admin'
      ? [
          { id: 'own-summary', label: 'What is recorded' },
          { id: 'own-files', label: 'Source & supporting files' },
          { id: 'own-recorded', label: 'Recorded sources' },
          { id: 'own-record-check', label: 'Check a content record' },
        ]
      : [
          { id: 'user-own-summary', label: 'What you have recorded' },
          { id: 'user-own-files', label: 'Source & files' },
          { id: 'user-own-sources', label: 'Recorded sources' },
        ];
  }
  if (place === 'publish') {
    return [
      { id: 'publish-checklist', label: 'Before publishing' },
      { id: 'publish-actions', label: 'Publish or share' },
      { id: 'publish-current', label: 'Current revision' },
      { id: 'publish-keep', label: 'Keep the draft' },
    ];
  }
  if (place === 'team') {
    return [
      { id: 'team-selection', label: 'Active team selection' },
      { id: 'team-compare', label: 'Why a choice is allowed' },
      { id: 'team-inputs', label: 'Inputs this policy uses' },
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
      { id: 'tool-setup-preselected', label: 'Preselected for you' },
      { id: 'tool-setup-instructions', label: 'Instructions and Tool Setup' },
      { id: 'tool-setup-inputs', label: 'Settings entered once' },
    ];
  }
  if (place === 'project') {
    return [
      { id: 'project-folder', label: 'This project folder' },
      { id: 'project-ask-core', label: 'Ask Core: preview & prepare' },
      { id: 'project-installed', label: 'Installed now' },
    ];
  }
  if (place === 'reuse') {
    return [
      { id: 'reuse-holds', label: 'What the setup file holds' },
      { id: 'reuse-surface', label: 'Export & open' },
      { id: 'reuse-plan-inputs', label: 'Plan inputs' },
    ];
  }
  if (place === 'evidence') {
    return [
      { id: 'evidence-setup', label: 'On this setup' },
      { id: 'evidence-detail', label: 'Evidence for one item' },
      { id: 'evidence-scan-material', label: 'Scan your material' },
      { id: 'evidence-coverage', label: 'Coverage' },
    ];
  }
  return [];
}

export default function App() {
  const [store, setStore] = useState<WorkbenchStore>(loadInitialStore);
  const [isDark, setIsDark] = useState<boolean>(true);
  const [corePreview, setCorePreview] = useState<CoreEvaluationResult | null>(null);
  const [projectWord, setProjectWord] = useState<ProjectActivityWord>('Not asked in this visit');
  const [preparedReview, setPreparedReview] = useState<PreparedReview | null>(null);
  const [activeAnchor, setActiveAnchor] = useState<string>('');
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

  const handleSelectRole = (nextRole: RoleId) => {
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
      `Shared revision ${shortRevision(rev.revision)} locally in this browser. Switch to Enterprise User to inspect restrictions.`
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
      const baseItems: Record<string, string[]> = {};
      for (const cliId of profile.clients) {
        const fwId = profile.bases[cliId];
        if (fwId) {
          baseItems[cliId] = STATIC_WORKBENCH_DATA.items
            .filter((i) => i.framework === fwId && i.clients.includes(cliId))
            .map((i) => i.id);
        }
      }
      const nextDraft: UserDraft = {
        ...(targetRole === 'enterprise' ? prev.enterpriseDraft : prev.individualDraft),
        clients: [...profile.clients],
        bases: { ...profile.bases },
        baseItems,
        items: [...profile.items],
        guides: profile.guides,
        firstTask: profile.firstTask,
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
    notify(`Applied Profile "${profile.name}".`);
  };

  const handleSaveCurrentAsProfile = (name: string, description: string) => {
    const ud = getActiveUserDraft(store);
    const created: ProfileRecord = {
      id: `prof-${Date.now()}`,
      name,
      author: store.adminDraft.accountable || store.host.accountLogin,
      description,
      clients: [...ud.clients],
      bases: { ...ud.bases },
      items: [...ud.items],
      guides: ud.guides === 'excluded' ? 'excluded' : 'included',
      firstTask: ud.firstTask,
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
    readJsonFile(file, (data) => {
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
          toolExclusions: Array.isArray(data.toolExclusions)
            ? (data.toolExclusions as string[])
            : d.toolExclusions,
          toolClientExclusions: Array.isArray(data.toolClientExclusions)
            ? (data.toolClientExclusions as string[])
            : d.toolClientExclusions,
          instructions:
            typeof data.instructions === 'string' ? data.instructions : d.instructions,
          firstTask: typeof data.firstTask === 'string' ? data.firstTask : d.firstTask,
        }));
        notify(`Loaded setup from ${file.name}.`);
      }
    });
  };

  const handleImportTeamSelection = (file: File) => {
    readJsonFile(file, (data) => {
      const sel = (data.selection ?? data) as Record<string, unknown>;
      const imported = createPublishedRevision(
        {
          ...store.adminDraft,
          organization:
            typeof sel.organization === 'string' ? sel.organization : 'Imported Organization',
          clients: Array.isArray(sel.clients)
            ? (sel.clients as string[])
            : store.adminDraft.clients,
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
        published: { ...imported, origin: 'opened from a file' },
      }));
      notify(`Opened team selection from ${file.name}.`);
    });
  };

  const handleImportProfile = (file: File) => {
    readJsonFile(file, (data) => {
      if (typeof data.name !== 'string') {
        notify('Invalid Profile file: missing name.');
        return;
      }
      const imported: ProfileRecord = {
        id: `prof-imp-${Date.now()}`,
        name: data.name,
        author: typeof data.author === 'string' ? data.author : 'Imported',
        description:
          typeof data.description === 'string' ? data.description : 'Imported Profile JSON.',
        clients: Array.isArray(data.clients) ? (data.clients as string[]) : [],
        bases:
          data.bases && typeof data.bases === 'object'
            ? (data.bases as Record<string, string>)
            : {},
        items: Array.isArray(data.items) ? (data.items as string[]) : [],
        guides: data.guides === 'excluded' ? 'excluded' : 'included',
        firstTask: typeof data.firstTask === 'string' ? data.firstTask : '',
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

  const showTwoColumn =
    store.activePlace !== 'record' &&
    store.activePlace !== 'catalog' &&
    !isUtility &&
    !store.host.signedOut;
  const returnPlace = store.priorPlaces[store.role] ?? 'record';
  const nextFooterMeta =
    nextAction && !nextAction.condition && nextAction.place && nextAction.place !== store.activePlace
      ? getPlaceMeta(store.role, nextAction.place)
      : null;

  return (
    <div className="min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased selection:bg-light-primary-container dark:selection:bg-dark-primary-container flex flex-col">
      <TopBar
        store={store}
        staticData={STATIC_WORKBENCH_DATA}
        placeLines={placeLines}
        projectWord={projectWord}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        onSelectRole={handleSelectRole}
        onSelectPlace={handleSelectPlace}
      />

      <div className="flex-1 w-full max-w-[1360px] mx-auto px-page-margin py-gutter-lg">
        {/* Signed out of team access gate */}
        {store.host.signedOut && store.role !== 'individual' && !isUtility ? (
          <main className="max-w-2xl mx-auto rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-warning/50 p-gutter-xl flex flex-col gap-gutter-lg">
            <span className="font-body text-label-sm uppercase tracking-wider text-warning">
              Team access · Signed out
            </span>
            <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Sign in to access {store.host.githubDestination.repository}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              This workspace is configured for GitHub-managed team access, and the current session is signed out. Sign back in to read or publish team policies, or switch to Individual User for local personal setup.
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
                onClick={() => handleSelectRole('individual')}
                className="px-gutter-lg py-2 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                Switch to Individual User
              </button>
            </div>
          </main>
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
      {!isUtility && (
        <footer className="border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/60 dark:bg-dark-surface-container-low/60">
          <div className="max-w-[1360px] mx-auto px-page-margin py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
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
                <span aria-hidden="true" className="material-symbols-outlined text-title-sm">
                  arrow_forward
                </span>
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
