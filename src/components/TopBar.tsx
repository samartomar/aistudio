import React, { useEffect, useRef, useState } from 'react';
import {
  PlaceId,
  ProjectActivityWord,
  StateTone,
  WorkbenchStaticData,
  WorkbenchStore,
} from '../types/workbench';
import {
  NAV_GROUPS,
  PlaceLine,
  UNKNOWN_POLICY,
  getPlaceMeta,
  shortHash,
  shortRevision,
} from '../utils/workbenchLogic';
import { Icon, StatusIcon, Tooltip } from './UiPrimitives';

interface TopBarProps {
  store: WorkbenchStore;
  staticData: WorkbenchStaticData;
  placeLines: Partial<Record<PlaceId, PlaceLine>>;
  projectWord: ProjectActivityWord;
  isDark: boolean;
  policyLocked?: boolean;
  onToggleTheme: () => void;
  onSelectPlace: (place: PlaceId) => void;
  onSwitchInstance: () => void;
}

const PLACE_ICONS: Record<PlaceId, string> = {
  record: 'dashboard',
  organization: 'corporate_fare',
  versions: 'push_pin',
  catalog: 'inventory_2',
  own: 'folder_special',
  evidence: 'verified_user',
  review: 'gavel',
  publish: 'publish',
  team: 'groups',
  targets: 'terminal',
  'tool-setup': 'tune',
  project: 'rocket_launch',
  reuse: 'ios_share',
  profiles: 'badge',
  diagnostics: 'monitoring',
  reports: 'description',
};

export const TopBar: React.FC<TopBarProps> = ({
  store,
  placeLines,
  isDark,
  policyLocked = false,
  onToggleTheme,
  onSelectPlace,
  onSwitchInstance,
}) => {
  const [narrowNavOpen, setNarrowNavOpen] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);
  const contextRef = useRef<HTMLDivElement>(null);

  const { role, activePlace, host, published } = store;
  const groups = NAV_GROUPS[role];
  const currentMeta = getPlaceMeta(role, activePlace);
  const currentLine = placeLines[activePlace];

  const instanceLabel =
    role === 'admin'
      ? 'Enterprise Admin'
      : role === 'enterprise'
        ? 'Enterprise User'
        : 'Individual';

  useEffect(() => {
    if (!contextOpen) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (contextRef.current && !contextRef.current.contains(target)) {
        setContextOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [contextOpen]);

  const teamFact = (() => {
    if (role === 'individual') return null;
    if (host.signedOut) return { label: 'Team', value: 'Signed out' };
    if (host.managedMode) {
      return {
        label: 'Team',
        value: `GitHub: ${host.githubDestination.repository} · ${host.githubDestination.baseBranch}`,
      };
    }
    if (role === 'admin') {
      return { label: 'Team', value: 'Local organization draft' };
    }
    if (!published) {
      return { label: 'Team', value: 'No team policy shared in this browser' };
    }
    return {
      label: 'Team',
      value:
        published.origin === 'shared locally'
          ? 'Shared in this browser'
          : 'Opened from file',
      revision: published.revision,
    };
  })();

  const statusItems: Array<{ id?: string; label: string; text: string; tone: StateTone; title?: string }> = [];
  if (role === 'admin') {
    if (host.signedOut) {
      statusItems.push({ label: 'Members', text: 'Signed out', tone: 'wait' });
    } else if (host.managedMode) {
      if (host.managedPolicyRead && published?.origin === 'github') {
        statusItems.push({
          label: 'Members',
          text: `Published · rev ${shortRevision(published.revision)}`,
          tone: 'saved',
          title: `Revision ${published.revision}`,
        });
      } else {
        statusItems.push({ label: 'Members', text: UNKNOWN_POLICY, tone: 'wait' });
      }
    } else {
      statusItems.push({
        label: 'Members',
        text: published
          ? `Shared locally · rev ${shortRevision(published.revision)}`
          : 'Not shared yet',
        tone: published ? 'saved' : 'empty',
        title: published ? `Revision ${published.revision}` : undefined,
      });
    }
    if (placeLines.review) {
      statusItems.push({
        id: 'header-review-pill',
        label: 'Review',
        text: placeLines.review.text,
        tone: placeLines.review.tone,
      });
    }
  } else if (placeLines.record) {
    statusItems.push({
      label: 'Setup',
      text: placeLines.record.text,
      tone: placeLines.record.tone,
    });
  }

  const primaryStatus = statusItems[statusItems.length - 1];
  const hasAttention = statusItems.some((c) => c.tone === 'attention' || c.tone === 'wait');

  const renderPlaceLink = (placeId: PlaceId, closeNarrow = false) => {
    const meta = getPlaceMeta(role, placeId);
    const line = placeLines[placeId];
    const tone: StateTone = line?.tone ?? 'neutral';
    const isActive = activePlace === placeId;
    const needsAttention = tone === 'attention' || tone === 'wait';

    return (
      <button
        key={placeId}
        type="button"
        aria-current={isActive ? 'page' : undefined}
        title={`${meta.label}${line?.text ? ` — ${line.text}` : ''}`}
        aria-label={`${meta.shortLabel}${line?.text ? `: ${line.text}` : ''}`}
        onClick={() => {
          onSelectPlace(placeId);
          if (closeNarrow) setNarrowNavOpen(false);
        }}
        className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-label text-label-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
          isActive
            ? 'bg-light-primary-container/45 dark:bg-dark-secondary-container text-light-on-primary-container dark:text-dark-on-surface font-medium'
            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
        }`}
      >
        <Icon
          name={PLACE_ICONS[placeId]}
          size="xs"
          className={
            isActive
              ? 'text-light-primary dark:text-dark-primary'
              : 'opacity-75'
          }
        />
        <span>{meta.shortLabel}</span>
        {needsAttention && (
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full bg-warning shrink-0"
          />
        )}
      </button>
    );
  };

  const utilBtnClass = (id: PlaceId) => {
    const active = activePlace === id;
    return active
      ? 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-label text-label-md bg-light-primary-container/45 dark:bg-dark-secondary-container text-light-on-primary-container dark:text-dark-on-surface transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors whitespace-nowrap shrink-0 cursor-pointer';
  };

  return (
    <header className="sticky top-0 z-30 bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 backdrop-blur-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
      {/* Row 1: App bar, Role switcher, Workspace context, Utility actions */}
      <div className="w-full px-page-margin py-2 flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="min-w-0 max-w-full flex flex-wrap items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => {
              if (!policyLocked) onSelectPlace('record');
            }}
            aria-label={`AIHQ Workbench — ${instanceLabel}`}
            className={`flex items-center gap-2 text-left group ${policyLocked ? 'cursor-default' : 'cursor-pointer'}`}
          >
            <span className="workbench-logo" aria-hidden="true"><i /><i /><i /></span>
            <div className="flex items-baseline gap-1.5 whitespace-nowrap">
              <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-dark-primary transition-colors">
                AIHQ
              </span>
              <span className="text-light-outline dark:text-dark-outline" aria-hidden="true">/</span>
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {instanceLabel}
              </span>
            </div>
          </button>
        </div>

        {/* Right controls */}
        <div className="flex flex-wrap items-center gap-1">
          {/* Workspace Context Popover */}
          <div ref={contextRef} className="xl:relative">
            <Tooltip
              content="Inspect workspace folder, pinned Catalog commit, and sync status"
              align="right"
            >
              <button
                type="button"
                aria-expanded={contextOpen}
                aria-haspopup="dialog"
                onClick={() => setContextOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border font-label text-label-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  contextOpen
                    ? 'bg-light-primary-container/45 dark:bg-dark-secondary-container border-light-primary dark:border-dark-primary text-light-on-primary-container dark:text-dark-on-surface'
                    : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary'
                }`}
              >
                <Icon
                  name={hasAttention ? 'warning' : 'folder_open'}
                  size="xs"
                  className={
                    hasAttention
                      ? 'text-warning'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }
                />
                <span className="font-mono text-label-sm">{host.projectFolder}</span>
                {primaryStatus && (
                  <>
                    <span className="text-light-outline dark:text-dark-outline hidden sm:inline">·</span>
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-[130px] truncate hidden sm:inline">
                      {primaryStatus.text}
                    </span>
                  </>
                )}
                <Icon
                  name="expand_more"
                  size="xs"
                  className={`text-light-on-surface-variant dark:text-dark-on-surface-variant transition-transform ${
                    contextOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </Tooltip>

            {contextOpen && (
              <div
                role="dialog"
                aria-label="Workspace details"
                className="absolute inset-x-page-margin sm:right-auto xl:left-auto xl:right-0 top-full mt-2 z-50 max-h-[calc(100dvh_-_100%_-_1rem)] overflow-y-auto overscroll-contain [overflow-wrap:anywhere] w-auto sm:w-[390px] max-w-[calc(100vw-24px)] rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant shadow-xl p-gutter-lg flex flex-col gap-gutter-md"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
                  <span className="inline-flex items-center gap-1.5 font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    <Icon name="workspaces" size="sm" className="text-light-primary dark:text-dark-primary" />
                    Workspace details
                  </span>
                  <button
                    type="button"
                    onClick={() => setContextOpen(false)}
                    aria-label="Close workspace details"
                    className="p-1 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
                  >
                    <Icon name="close" size="sm" />
                  </button>
                </div>

                <dl className="flex flex-col gap-3 text-body-sm">
                  {teamFact && (
                    <div className="flex items-start gap-2.5">
                      <Icon
                        name="groups"
                        size="sm"
                        className="mt-0.5 text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      />
                      <div className="min-w-0">
                        <dt className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {teamFact.label}
                        </dt>
                        <dd className="font-body text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                          {teamFact.value}
                        </dd>
                        {teamFact.revision && (
                          <dd className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Revision {shortRevision(teamFact.revision)}
                          </dd>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-2.5">
                    <Icon
                      name="folder"
                      size="sm"
                      className="mt-0.5 text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    />
                    <div className="min-w-0">
                      <dt className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Project folder
                      </dt>
                      <dd className="font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface">
                        {host.projectFolder}
                      </dd>
                      <dd className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
                        {host.hostCorePath}
                      </dd>
                    </div>
                  </div>

                  {!host.signedOut && (
                    <div className="flex items-start gap-2.5">
                      <Icon
                        name="commit"
                        size="sm"
                        className="mt-0.5 text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      />
                      <div className="min-w-0">
                        <dt className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Catalog commit
                        </dt>
                        <dd className="font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface">
                          {shortHash(host.catalogCommit)} (WS2 r8 host default)
                          {role === 'individual' && store.individualDraft.pinnedCatalogCommit
                            ? ` · pinned ${shortHash(store.individualDraft.pinnedCatalogCommit)}`
                            : ''}
                        </dd>
                      </div>
                    </div>
                  )}
                </dl>

                {statusItems.length > 0 && (
                  <div className="pt-2.5 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1.5">
                    {statusItems.map((item) => (
                      <div
                        key={item.label}
                        id={item.id}
                        title={item.title}
                        className="flex items-center gap-2 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                      >
                        <StatusIcon tone={item.tone} size="sm" />
                        <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {item.label}:
                        </span>
                        <span className="font-medium truncate">{item.text}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2.5 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-2">
                  {role === 'admin' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setContextOpen(false);
                          onSelectPlace('versions');
                        }}
                        className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                      >
                        <Icon name="push_pin" size="xs" />
                        Version pins
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setContextOpen(false);
                          onSelectPlace('publish');
                        }}
                        className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                      >
                        <Icon name="publish" size="xs" />
                        Publish status
                      </button>
                    </>
                  ) : role === 'enterprise' ? (
                    !policyLocked ? (
                      <button
                        type="button"
                        onClick={() => {
                          setContextOpen(false);
                          onSelectPlace('team');
                        }}
                        className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                      >
                        <Icon name="groups" size="xs" />
                        Open Team policy
                      </button>
                    ) : (
                      <span className="font-label text-label-sm text-warning">
                        Connect policy to unlock workspace
                      </span>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setContextOpen(false);
                        onSelectPlace('diagnostics');
                      }}
                      className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                    >
                      <Icon name="monitoring" size="xs" />
                      Open Diagnostics
                    </button>
                  )}
                </div>

                {/* Instance mode footer (tucked away for demo/testing) */}
                <div className="pt-2.5 border-t border-light-outline-variant/80 dark:border-dark-outline-variant/80 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Instance · ?mode={role}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setContextOpen(false);
                      onSwitchInstance();
                    }}
                    className="inline-flex items-center gap-1 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary transition-colors cursor-pointer"
                  >
                    <Icon name="sync" size="xs" />
                    <span>Switch instance</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {!policyLocked && (
            <>
              <span className="h-4 w-px bg-light-outline-variant dark:bg-dark-outline-variant hidden sm:inline-block mx-1" />

              <Tooltip content="Starter profiles saved in this browser" align="right">
                <button
                  type="button"
                  onClick={() => onSelectPlace('profiles')}
                  className={utilBtnClass('profiles')}
                  aria-label="Profiles"
                >
                  <Icon name="badge" size="sm" />
                  <span className="hidden xl:inline">Profiles</span>
                </button>
              </Tooltip>

              <Tooltip content="Pinned versions, Catalog integrity, and CLI profiles" align="right">
                <button
                  type="button"
                  onClick={() => onSelectPlace('diagnostics')}
                  className={utilBtnClass('diagnostics')}
                  aria-label="Diagnostics"
                >
                  <Icon name="monitoring" size="sm" />
                  <span className="hidden xl:inline">Diagnostics</span>
                </button>
              </Tooltip>

              <Tooltip content="Exportable policy, setup, and evidence reports" align="right">
                <button
                  type="button"
                  onClick={() => onSelectPlace('reports')}
                  className={utilBtnClass('reports')}
                  aria-label="Reports"
                >
                  <Icon name="description" size="sm" />
                  <span className="hidden xl:inline">Reports</span>
                </button>
              </Tooltip>
            </>
          )}

          <Tooltip content={isDark ? 'Switch to light theme' : 'Switch to dark theme'} align="right">
            <button
              id="theme-toggle-btn"
              type="button"
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={onToggleTheme}
              className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary transition-colors shrink-0 cursor-pointer ml-0.5"
            >
              <Icon name={isDark ? 'light_mode' : 'dark_mode'} size="sm" />
            </button>
          </Tooltip>
        </div>
      </div>

      {/* Row 2: Workflow Navigation Tabs (hidden while Enterprise User is gated on policy selection) */}
      {!policyLocked && (
        <div className="border-t border-light-outline-variant/80 dark:border-dark-outline-variant/80 bg-light-surface-container-lowest/85 dark:bg-dark-surface-container-lowest/85">
          <nav
            aria-label="Workflow sections"
            className="hidden md:flex w-full px-page-margin py-1.5 items-center gap-1 overflow-x-auto"
          >
            {renderPlaceLink('record')}
            {groups.map((group) => (
              <div
                key={group.label}
                className="flex items-center gap-1 pl-2.5 ml-1.5 border-l border-light-outline-variant/80 dark:border-dark-outline-variant/80 shrink-0"
              >
                <span className="font-label text-label-sm text-light-on-surface-variant/70 dark:text-dark-on-surface-variant/70 px-1 select-none">
                  {group.label}
                </span>
                {group.places.map((p) => renderPlaceLink(p))}
              </div>
            ))}
          </nav>

          {/* Mobile / Narrow navigation */}
          <div className="md:hidden px-page-margin py-1.5">
            <details
              open={narrowNavOpen}
              onToggle={(e) => setNarrowNavOpen((e.currentTarget as HTMLDetailsElement).open)}
              className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant"
            >
              <summary className="list-none cursor-pointer px-gutter-md py-1.5 flex items-center justify-between gap-gutter-sm font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                <span className="inline-flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-left [overflow-wrap:anywhere]">
                  <Icon name={PLACE_ICONS[activePlace]} size="xs" className="text-light-primary dark:text-dark-primary" />
                  <span>
                    {activePlace === 'record' ? 'Overview' : currentMeta.label}
                  </span>
                  {currentLine && (
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant font-normal">
                      · {currentLine.text}
                    </span>
                  )}
                </span>
                <Icon
                  name="expand_more"
                  size="sm"
                  className={`transition-transform ${narrowNavOpen ? 'rotate-180' : ''}`}
                />
              </summary>
              <div className="max-h-[50dvh] overflow-y-auto overscroll-contain p-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-md">
                <div className="flex flex-wrap gap-1">{renderPlaceLink('record', true)}</div>
                {groups.map((group) => (
                  <div key={group.label} className="flex flex-col gap-1.5">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {group.label}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {group.places.map((p) => renderPlaceLink(p, true))}
                    </div>
                  </div>
                ))}
              </div>
            </details>
          </div>
        </div>
      )}
    </header>
  );
};
