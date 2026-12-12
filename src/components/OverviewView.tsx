import React, { useRef } from 'react';
import {
  PINNED_WS2_R8,
  PlaceId,
  ProfileRecord,
  ProjectActivityWord,
  WorkbenchStaticData,
  WorkbenchStore,
} from '../types/workbench';
import {
  checkAdminSelection,
  getActiveUserDraft,
  getAttentionRows,
  getNextAction,
  getPlaceLines,
  getPlaceMeta,
  getSelectionCondition,
  getWholeSources,
  isAdminReviewed,
  isVersionMismatch,
  NAV_GROUPS,
  plural,
  restrictEnterpriseData,
  ROLE_META,
  shortHash,
  shortRevision,
  UNKNOWN_POLICY,
} from '../utils/workbenchLogic';
import { FoldRegion, StateDot } from './UiPrimitives';

interface OverviewViewProps {
  store: WorkbenchStore;
  staticData: WorkbenchStaticData;
  projectWord: ProjectActivityWord;
  onNavigate: (place: PlaceId) => void;
  onUpdateUserDraft: (updater: (draft: WorkbenchStore['individualDraft']) => WorkbenchStore['individualDraft']) => void;
  onApplyProfile: (profile: ProfileRecord) => void;
  onImportJson: (file: File) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  store,
  staticData,
  projectWord,
  onNavigate,
  onUpdateUserDraft,
  onApplyProfile,
  onImportJson,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const role = store.role;
  const roleMeta = ROLE_META[role];
  const groups = NAV_GROUPS[role];
  const lines = getPlaceLines(store, staticData, projectWord);
  const nextAction = getNextAction(store, staticData, projectWord);
  const attentionRows = getAttentionRows(store, staticData);
  const selectionCond = getSelectionCondition(store);

  const isAdmin = role === 'admin';
  const adminDraft = store.adminDraft;
  const userDraft = getActiveUserDraft(store);

  const isDraftEmpty = isAdmin
    ? !adminDraft.organization.trim() && adminDraft.clients.length === 0 && adminDraft.rules.length === 0
    : userDraft.clients.length === 0 &&
      userDraft.items.length === 0 &&
      userDraft.ownSources.length === 0 &&
      userDraft.files.length === 0 &&
      !userDraft.firstTask.trim();

  const nextVerb = isDraftEmpty ? 'Start with' : 'Continue with';
  const nextTargetMeta = nextAction?.place ? getPlaceMeta(role, nextAction.place) : null;

  // Answer Sheet data for Admin
  const adminProblems = isAdmin ? checkAdminSelection(adminDraft, store, staticData) : [];
  const adminReviewed = isAdmin ? isAdminReviewed(adminDraft) : false;
  const adminMismatch = isAdmin ? isVersionMismatch(adminDraft, store) : false;
  const { whole, limited } = getWholeSources(adminDraft);

  // Answer Sheet data for Users
  const roleData =
    role === 'enterprise'
      ? restrictEnterpriseData(staticData, store.published)
      : { clients: staticData.clients, frameworks: staticData.frameworks, items: staticData.items, excludedCount: 0 };

  const activeClients = userDraft.clients
    .map((id) => staticData.clients.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const validItems = userDraft.items
    .map((id) => staticData.items.find((i) => i.id === id))
    .filter((i): i is NonNullable<typeof i> => Boolean(i));

  const toolRecipes = roleData.items.filter((i) => i.kind === 'ai-setup');
  const activeToolRecipes = toolRecipes.filter((r) => !userDraft.toolExclusions.includes(r.id));

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      onImportJson(f);
      e.target.value = '';
    }
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Hero Band */}
      <section className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-sm font-medium uppercase tracking-wider text-light-primary dark:text-dark-primary">
            {roleMeta.label}
          </span>
          <h1 className="font-display text-display-md text-light-on-surface dark:text-dark-on-surface">
            {roleMeta.title}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-2xl">
            {roleMeta.description}
          </p>
        </div>

        {/* One main action or Condition box */}
        {nextAction && !nextAction.condition && nextAction.place && nextTargetMeta && (
          <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
            <button
              type="button"
              onClick={() => onNavigate(nextAction.place!)}
              className="px-gutter-xl py-2.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-lg font-medium hover:opacity-90 transition-opacity cursor-pointer inline-flex items-center gap-gutter-sm"
            >
              <span>
                {nextVerb} {nextTargetMeta.label}
              </span>
              <span aria-hidden="true" className="material-symbols-outlined text-title-sm">
                arrow_forward
              </span>
            </button>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant flex-1 min-w-[220px]">
              {nextAction.text}
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('evidence')}
                className="px-gutter-md py-2 rounded-md border border-light-outline dark:border-dark-outline bg-transparent text-light-on-surface dark:text-dark-on-surface font-body text-label-md font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
              >
                Inspect Scan evidence
              </button>
            )}
          </div>
        )}

        {nextAction && nextAction.condition && (
          <div className="rounded-md bg-warning/10 border border-warning/40 p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-1">
              <span className="font-body text-label-sm font-semibold uppercase tracking-wider text-warning">
                Condition
              </span>
              <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                {nextAction.text}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('team')}
              className="px-gutter-md py-2 rounded-md border border-warning/50 text-light-on-surface dark:text-dark-on-surface font-body text-label-md font-medium hover:bg-warning/15 transition-colors cursor-pointer"
            >
              Open Team policy
            </button>
          </div>
        )}
      </section>

      {/* What you can do here — Desks Grid */}
      <section aria-labelledby="heading-desks" className="flex flex-col gap-gutter-md">
        <div className="flex items-baseline justify-between gap-gutter-md">
          <h2
            id="heading-desks"
            className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface"
          >
            What you can do here
          </h2>
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Every place opens on the full workbench
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
          {groups.map((group) => (
            <div
              key={group.label}
              className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="flex flex-col gap-0.5">
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  {group.title}
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {group.purpose}
                </p>
              </div>
              <ul className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 border-t border-light-outline-variant dark:border-dark-outline-variant">
                {group.places.map((pid) => {
                  const meta = getPlaceMeta(role, pid);
                  const line = lines[pid] ?? { text: '', tone: 'empty' as const };
                  const isNext = nextAction?.place === pid;
                  return (
                    <li key={pid}>
                      <button
                        type="button"
                        onClick={() => onNavigate(pid)}
                        className="w-full py-2.5 px-1.5 -mx-1.5 rounded-md flex items-center justify-between gap-gutter-md text-left hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer group"
                      >
                        <div className="flex items-center gap-gutter-sm min-w-0">
                          <StateDot tone={line.tone} />
                          <span className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-dark-primary transition-colors">
                            {meta.label}
                          </span>
                          {isNext && (
                            <span className="px-1.5 py-0.5 rounded bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-body text-label-sm font-medium">
                              Next
                            </span>
                          )}
                        </div>
                        <span
                          className={`font-body text-body-sm truncate max-w-[55%] text-right ${
                            line.tone === 'attention' || line.tone === 'wait'
                              ? 'text-warning font-medium'
                              : line.tone === 'saved'
                                ? 'text-light-on-surface dark:text-dark-on-surface'
                                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                          }`}
                          title={line.full ?? line.text}
                        >
                          {line.text}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          {/* Library and machine dashed utility card */}
          <div className="rounded-lg bg-light-surface-container-low/60 dark:bg-dark-surface-container-low/60 border border-dashed border-light-outline dark:border-dark-outline p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-0.5">
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Library and machine
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Shared across every role; inspect or reuse without changing your current workflow.
              </p>
            </div>
            <ul className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 border-t border-light-outline-variant dark:border-dark-outline-variant">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('profiles')}
                  className="w-full py-2.5 px-1.5 -mx-1.5 rounded-md flex items-center justify-between gap-gutter-md text-left hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer group"
                >
                  <span className="flex items-center gap-gutter-sm">
                    <StateDot tone="neutral" />
                    <span className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-dark-primary">
                      Profiles
                    </span>
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {plural(store.profiles.length, 'saved Profile', 'saved Profiles')}
                  </span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('diagnostics')}
                  className="w-full py-2.5 px-1.5 -mx-1.5 rounded-md flex items-center justify-between gap-gutter-md text-left hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer group"
                >
                  <span className="flex items-center gap-gutter-sm">
                    <StateDot tone="ask" />
                    <span className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-dark-primary">
                      Diagnostics
                    </span>
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Machine checks · read when you ask
                  </span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('reports')}
                  className="w-full py-2.5 px-1.5 -mx-1.5 rounded-md flex items-center justify-between gap-gutter-md text-left hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer group"
                >
                  <span className="flex items-center gap-gutter-sm">
                    <StateDot tone="neutral" />
                    <span className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-dark-primary">
                      Reports
                    </span>
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    WS2 r8 Pinned Evidence &amp; offline JSON
                  </span>
                </button>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Begin fold */}
      <FoldRegion
        id="overview-begin"
        title="Begin"
        subtitle={
          isAdmin
            ? 'Start from an existing policy file or jump into defining the organization.'
            : 'Describe your first task, apply a starter Profile, or open a saved setup file.'
        }
        defaultOpen={isDraftEmpty}
      >
        {isAdmin ? (
          <div className="flex flex-wrap items-center gap-gutter-md">
            <button
              type="button"
              onClick={() => onNavigate('organization')}
              className="px-gutter-lg py-2 rounded-md border border-light-outline dark:border-dark-outline bg-transparent text-light-on-surface dark:text-dark-on-surface font-body text-label-md font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
            >
              Define organization & targets
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-gutter-lg py-2 rounded-md border border-light-outline dark:border-dark-outline bg-transparent text-light-on-surface dark:text-dark-on-surface font-body text-label-md font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
            >
              Open saved draft JSON
            </button>
            <button
              type="button"
              onClick={() => onNavigate('review')}
              className="px-gutter-lg py-2 rounded-md border border-light-outline dark:border-dark-outline bg-transparent text-light-on-surface dark:text-dark-on-surface font-body text-label-md font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
            >
              Open Rules and review
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="home-first-task"
                className="font-body text-label-md font-medium text-light-on-surface dark:text-dark-on-surface"
              >
                What are you setting these CLIs up to do first?
              </label>
              <input
                id="home-first-task"
                type="text"
                value={userDraft.firstTask}
                onChange={(e) =>
                  onUpdateUserDraft((d) => ({ ...d, firstTask: e.target.value }))
                }
                placeholder="e.g., Review pull requests with deterministic file guardrails"
                className="w-full px-gutter-md py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />
            </div>

            {role === 'individual' && (
              <div className="flex flex-col gap-gutter-sm">
                <span className="font-body text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Start from a Profile
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                  {store.profiles.slice(0, 3).map((prof) => (
                    <div
                      key={prof.id}
                      className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-sm"
                    >
                      <div>
                        <p className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                          {prof.name}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                          {prof.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onApplyProfile(prof)}
                        className="self-start px-gutter-md py-1.5 rounded-md border border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface font-body text-label-sm font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
                      >
                        Apply Profile
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-gutter-md">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-gutter-lg py-2 rounded-md border border-light-outline dark:border-dark-outline bg-transparent text-light-on-surface dark:text-dark-on-surface font-body text-label-md font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
              >
                Open a saved setup file
              </button>
              <button
                type="button"
                onClick={() => onNavigate('profiles')}
                className="font-body text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                Browse all Profiles
              </button>
            </div>
          </div>
        )}
      </FoldRegion>

      {/* Answer Sheet */}
      <section
        aria-labelledby="heading-answer-sheet"
        className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
          <div>
            <h2
              id="heading-answer-sheet"
              className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface"
            >
              {roleMeta.homeTitle}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              {isAdmin
                ? 'Live summary of every field in this browser draft and what members currently hold.'
                : 'Live summary of each chosen Tool, its base framework, added Catalog items, and any choices that need attention.'}
            </p>
          </div>
        </div>

        {isAdmin ? (
          <dl className="grid grid-cols-1 divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
            {[
              {
                label: 'Organization',
                value: adminDraft.organization.trim()
                  ? `${adminDraft.organization}${adminDraft.organizationId ? ` (${adminDraft.organizationId})` : ''}${adminDraft.accountable ? ` · ${adminDraft.accountable}` : ''}`
                  : 'Not named yet',
                place: 'organization' as PlaceId,
                action: 'Change',
              },
              {
                label: 'CLI targets',
                value:
                  adminDraft.clients.length > 0
                    ? adminDraft.clients
                        .map((id) => staticData.clients.find((c) => c.id === id)?.name ?? id)
                        .join(', ')
                    : 'None chosen',
                place: 'organization' as PlaceId,
                action: 'Change',
              },
              {
                label: 'Versions',
                value: adminMismatch
                  ? `Mismatch: pinned Core ${adminDraft.versions.core ?? '—'} differs from installed ${store.host.installedVersions.core}`
                  : adminDraft.versions.core
                    ? `Pinned · Core ${adminDraft.versions.core} · Catalog ${adminDraft.versions.catalog} · Scan ${adminDraft.versions.scan} · data ${shortHash(adminDraft.versions.catalogCommit)}`
                    : 'Nothing pinned yet',
                place: 'versions' as PlaceId,
                action: 'Change',
                warn: adminMismatch,
              },
              {
                label: 'Whole sources',
                value:
                  whole.length > 0 || limited.length > 0
                    ? [
                        whole.length > 0 ? whole.join(', ') : null,
                        limited.length > 0 ? `Narrowed: ${limited.join(', ')}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : 'None chosen',
                place: 'catalog' as PlaceId,
                action: 'Change',
              },
              {
                label: 'Catalog items',
                value:
                  adminDraft.items.length > 0
                    ? `${adminDraft.items
                        .slice(0, 6)
                        .map((id) => staticData.items.find((i) => i.id === id)?.title ?? id)
                        .join(', ')}${adminDraft.items.length > 6 ? ` (+${adminDraft.items.length - 6} more)` : ''}`
                    : 'None added individually',
                place: 'catalog' as PlaceId,
                action: 'Change',
              },
              {
                label: 'Rules',
                value: `${plural(adminDraft.rules.length, 'rule', 'rules')} · MCP: ${adminDraft.mcpPermission}`,
                place: 'review' as PlaceId,
                action: 'Change',
              },
              {
                label: 'Own sources & files',
                value:
                  adminDraft.ownSources.length > 0 || adminDraft.files.length > 0 || adminDraft.source.trim()
                    ? [
                        adminDraft.source.trim() ? `Ref: ${adminDraft.source}` : null,
                        adminDraft.ownSources.length > 0
                          ? plural(adminDraft.ownSources.length, 'recorded source', 'recorded sources')
                          : null,
                        adminDraft.files.length > 0
                          ? plural(adminDraft.files.length, 'file', 'files')
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : 'Nothing recorded yet',
                place: 'own' as PlaceId,
                action: 'Change',
              },
              {
                label: 'Draft checks',
                value:
                  adminProblems.length === 0
                    ? 'Ready for Core preview and review'
                    : adminProblems.join(' '),
                place: 'review' as PlaceId,
                action: 'Open',
                warn: adminProblems.length > 0,
              },
              {
                label: 'Review',
                value: adminReviewed
                  ? `Reviewed at ${adminDraft.reviewTimestamp ?? 'this session'} for this exact draft`
                  : adminDraft.reviewedSignature
                    ? 'Review out of date — draft changed after last recorded review'
                    : 'Not reviewed yet',
                place: 'review' as PlaceId,
                action: 'Open',
                warn: Boolean(adminDraft.reviewedSignature && !adminReviewed),
              },
              {
                label: store.host.managedMode ? 'Members receive now' : 'This browser holds',
                value: store.host.managedMode
                  ? store.host.managedPolicyRead && store.published?.origin === 'github'
                    ? `Published · revision ${shortRevision(store.published.revision)} (${store.published.repository})`
                    : UNKNOWN_POLICY
                  : store.published
                    ? `Revision ${shortRevision(store.published.revision)} · ${store.published.origin} (${store.published.publishedAt})`
                    : 'Nothing shared yet',
                place: 'publish' as PlaceId,
                action: 'Open',
              },
            ].map((row) => (
              <div
                key={row.label}
                className="py-3 grid grid-cols-1 sm:grid-cols-[190px_1fr_auto] gap-gutter-sm items-baseline"
              >
                <dt className="font-body text-label-md font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {row.label}
                </dt>
                <dd
                  className={`font-body text-body-md ${
                    row.warn
                      ? 'text-warning font-medium'
                      : 'text-light-on-surface dark:text-dark-on-surface'
                  }`}
                >
                  {row.value}
                </dd>
                <button
                  type="button"
                  onClick={() => onNavigate(row.place)}
                  className="font-body text-label-md text-light-primary dark:text-dark-primary hover:underline justify-self-start sm:justify-self-end cursor-pointer"
                >
                  {row.action}
                </button>
              </div>
            ))}
          </dl>
        ) : (
          <div className="flex flex-col gap-gutter-lg">
            {/* Attention rows if any */}
            {attentionRows.length > 0 && (
              <div className="rounded-md bg-warning/10 border border-warning/40 p-gutter-lg flex flex-col gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <StateDot tone={role === 'enterprise' ? 'attention' : 'unavailable'} />
                  <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    Needs attention ({attentionRows.length})
                  </h3>
                </div>
                <ul className="flex flex-col gap-gutter-sm">
                  {attentionRows.map((row) => (
                    <li
                      key={row.id}
                      className="flex flex-wrap items-center justify-between gap-gutter-md bg-light-surface-container-low dark:bg-dark-surface-container-low rounded-md p-gutter-md border border-warning/30"
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                          {row.subject}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {row.text}
                        </span>
                      </div>
                      {row.fixPlace ? (
                        <button
                          type="button"
                          onClick={() => onNavigate(row.fixPlace!)}
                          className="px-gutter-md py-1.5 rounded-md border border-warning/50 text-light-on-surface dark:text-dark-on-surface font-body text-label-sm font-medium hover:bg-warning/15 transition-colors cursor-pointer"
                        >
                          Fix
                        </button>
                      ) : (
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {row.fixText}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Per-Tool setup cards */}
            {activeClients.length === 0 ? (
              <div className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {selectionCond
                    ? `Waiting: ${selectionCond}.`
                    : 'No CLI Tools chosen yet. Pick your Tools and a base framework for each.'}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate(selectionCond ? 'team' : 'targets')}
                  className="px-gutter-md py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                >
                  {selectionCond ? 'Open Team policy' : 'Choose Tools'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                {activeClients.map((client) => {
                  const baseId = userDraft.bases[client.id];
                  const baseFw = staticData.frameworks.find((f) => f.id === baseId);
                  const baseItemIds = userDraft.baseItems[client.id] ?? [];
                  const clientOffered = roleData.clients.some((c) => c.id === client.id);
                  return (
                    <div
                      key={client.id}
                      className={`rounded-md border p-gutter-lg flex flex-col gap-gutter-sm ${
                        clientOffered
                          ? 'bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant'
                          : 'bg-warning/5 border-warning/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <div className="flex items-center gap-gutter-xs">
                          <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                            {client.name}
                          </span>
                          <span className="font-mono text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {client.configDir}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate('targets')}
                          className="font-body text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                        >
                          Change
                        </button>
                      </div>
                      <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Base:{' '}
                        <strong className="font-medium text-light-on-surface dark:text-dark-on-surface">
                          {baseFw ? `${baseFw.name} v${baseFw.version}` : 'Choose later (none selected)'}
                        </strong>
                      </div>
                      <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Base members included:{' '}
                        <span className="tabular-nums text-light-on-surface dark:text-dark-on-surface">
                          {baseItemIds.length}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* User Answer Sheet summary fields */}
            <dl className="grid grid-cols-1 divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 border-t border-light-outline-variant dark:border-dark-outline-variant">
              {[
                ...(role === 'enterprise'
                  ? [
                      {
                        label: 'Team selection',
                        value: selectionCond
                          ? `Waiting: ${selectionCond}`
                          : store.published
                            ? `${store.published.selection.organization} · revision ${shortRevision(store.published.revision)} (${store.published.origin})`
                            : 'No team selection open',
                        place: 'team' as PlaceId,
                      },
                    ]
                  : []),
                {
                  label: 'Added Catalog items',
                  value:
                    validItems.length > 0
                      ? validItems.map((i) => i.title).join(', ')
                      : 'Nothing added yet',
                  place: 'catalog' as PlaceId,
                },
                {
                  label: 'Guides',
                  value:
                    userDraft.guides === 'included'
                      ? 'AIH Guides included'
                      : userDraft.guides === 'excluded'
                        ? 'AIH Guides left out'
                        : 'Omitted from draft',
                  place: 'tool-setup' as PlaceId,
                },
                {
                  label: 'Tool Setup recipes',
                  value:
                    activeToolRecipes.length > 0
                      ? activeToolRecipes.map((r) => r.title).join(', ')
                      : 'None active',
                  place: 'tool-setup' as PlaceId,
                },
                {
                  label: 'Instructions',
                  value: userDraft.instructions.trim()
                    ? `${userDraft.instructions.trim().slice(0, 80)}${userDraft.instructions.length > 80 ? '…' : ''}`
                    : 'None recorded',
                  place: 'tool-setup' as PlaceId,
                },
                {
                  label: 'Own material',
                  value:
                    userDraft.ownSources.length > 0 || userDraft.files.length > 0 || userDraft.source.trim()
                      ? [
                          userDraft.source.trim() ? `Ref: ${userDraft.source}` : null,
                          userDraft.ownSources.length > 0
                            ? plural(userDraft.ownSources.length, 'source', 'sources')
                            : null,
                          userDraft.files.length > 0 ? plural(userDraft.files.length, 'file', 'files') : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      : 'Nothing recorded yet',
                  place: 'own' as PlaceId,
                },
                {
                  label: 'Scope',
                  value: userDraft.scope === 'project' ? `Project folder (${store.host.projectFolder})` : 'User · across projects',
                  place: 'targets' as PlaceId,
                },
                {
                  label: 'First task',
                  value: userDraft.firstTask.trim() || 'Not noted yet',
                  place: 'record' as PlaceId,
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="py-2.5 grid grid-cols-1 sm:grid-cols-[180px_1fr_auto] gap-gutter-sm items-baseline"
                >
                  <dt className="font-body text-label-md font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {row.label}
                  </dt>
                  <dd className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                    {row.value}
                  </dd>
                  {row.place !== 'record' && (
                    <button
                      type="button"
                      onClick={() => onNavigate(row.place)}
                      className="font-body text-label-md text-light-primary dark:text-dark-primary hover:underline justify-self-start sm:justify-self-end cursor-pointer"
                    >
                      Change
                    </button>
                  )}
                </div>
              ))}
            </dl>
          </div>
        )}
      </section>

      {/* Workspace context fold */}
      <FoldRegion
        id="workspace-context"
        title="Workspace context"
        subtitle="Host paths, installed package versions, and current team access mode."
      >
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <div>
            <dt className="font-body text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Project folder path
            </dt>
            <dd className="font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface break-all mt-0.5">
              {store.host.hostCorePath}
            </dd>
          </div>
          <div>
            <dt className="font-body text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Installed packages
            </dt>
            <dd className="font-mono text-body-sm tabular-nums text-light-on-surface dark:text-dark-on-surface mt-0.5">
              Core {store.host.installedVersions.core} · Catalog {store.host.installedVersions.catalog} · Scan{' '}
              {store.host.installedVersions.scan}
            </dd>
          </div>
          <div>
            <dt className="font-body text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Catalog data commit
            </dt>
            <dd className="font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface mt-0.5">
              {shortHash(store.host.catalogCommit, 12)} ({store.host.catalogRepo}) ·{' '}
              {PINNED_WS2_R8.identities.catalogVerification.state} ·{' '}
              {PINNED_WS2_R8.identities.catalogVerification.method} ·{' '}
              {PINNED_WS2_R8.identities.catalogVerification.documents} docs
            </dd>
          </div>
          <div>
            <dt className="font-body text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Policy transport
            </dt>
            <dd className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface mt-0.5">
              {store.host.managedMode
                ? `GitHub-managed (${store.host.githubDestination.repository} · ${store.host.githubDestination.baseBranch})`
                : 'Local browser sharing (no external GitHub writes)'}
            </dd>
          </div>
        </dl>
      </FoldRegion>
    </div>
  );
};
