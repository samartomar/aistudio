import React from 'react';
import { PublishedSelection, RoleId } from '../types/workbench';
import { shortRevision } from '../utils/workbenchLogic';
import { Icon, Tooltip } from './UiPrimitives';

interface InstanceLauncherProps {
  published: PublishedSelection | null;
  managedPolicyRead: boolean;
  managedMode: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onLaunchInstance: (role: RoleId) => void;
}

export const InstanceLauncher: React.FC<InstanceLauncherProps> = ({
  published,
  managedPolicyRead,
  managedMode,
  isDark,
  onToggleTheme,
  onLaunchInstance,
}) => {
  const hasReadyPolicy = Boolean(published && !(managedMode && !managedPolicyRead));

  return (
    <div className="min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased flex flex-col">
      {/* Minimal single-row top bar */}
      <header className="w-full px-page-margin py-4 flex items-center justify-between border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/80 dark:bg-dark-surface-container-low/80">
        <div className="flex items-center gap-2.5">
          <span className="workbench-logo" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
            AIHQ Workbench
          </span>
        </div>

        <Tooltip content={isDark ? 'Switch to light theme' : 'Switch to dark theme'} align="right">
          <button
            type="button"
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={onToggleTheme}
            className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary transition-colors cursor-pointer"
          >
            <Icon name={isDark ? 'light_mode' : 'dark_mode'} size="sm" />
          </button>
        </Tooltip>
      </header>

      {/* Main centered workspace canvas */}
      <main className="flex-1 w-full max-w-[1160px] mx-auto px-page-margin py-10 md:py-16 flex flex-col justify-center gap-10">
        <div className="max-w-2xl flex flex-col gap-3">
          <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Launch an instance
          </p>
          <h1
            className="font-headline text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.15] text-light-on-surface dark:text-dark-on-surface"
            style={{ textWrap: 'balance' }}
          >
            Each persona starts in its own dedicated workbench
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
            In production, each mode boots directly from your launch command, URL, or organization sign-in—without switching personas inside the header. Pick the instance you want to open.
          </p>
        </div>

        {/* Three dedicated instance cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {/* 1. Enterprise Admin */}
          <section className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-6 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <Icon
                  name="wb:policy"
                  size="lg"
                  className="text-light-primary dark:text-dark-primary"
                />
                <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  ?mode=admin
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Enterprise Admin
                </h2>
                <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Policy author
                </p>
              </div>

              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                Author your organization’s AI policy from scratch, pin Core and Catalog versions, review rules against scan evidence, and publish a GitHub policy location or JSON file for teams.
              </p>

              <div className="pt-3 border-t border-light-outline-variant/70 dark:border-dark-outline-variant/70 flex flex-col gap-1.5 text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span className="font-medium text-light-on-surface dark:text-dark-on-surface">
                  Starts with
                </span>
                <span>Organization policy editor, Core review, and publish handoff.</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onLaunchInstance('admin')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-label-md font-medium hover:border-light-primary dark:hover:border-dark-primary hover:text-light-primary dark:hover:text-dark-primary transition-colors cursor-pointer"
            >
              <span>Open Enterprise Admin</span>
              <Icon name="wb:arrow-right" size="xs" />
            </button>
          </section>

          {/* 2. Enterprise User */}
          <section className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-6 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <Icon
                  name="wb:org"
                  size="lg"
                  className="text-light-primary dark:text-dark-primary"
                />
                <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  ?mode=enterprise
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Enterprise User
                </h2>
                <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Policy-governed developer
                </p>
              </div>

              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                Starts by connecting your organization’s policy first—via a GitHub policy location or a policy JSON file. Nothing can be configured until a valid team policy is active.
              </p>

              <div className="pt-3 border-t border-light-outline-variant/70 dark:border-dark-outline-variant/70 flex flex-col gap-1.5 text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span className="font-medium text-light-on-surface dark:text-dark-on-surface">
                  Policy status
                </span>
                <span className="font-mono text-[12px]">
                  {hasReadyPolicy && published
                    ? `${published.selection.organization} · rev ${shortRevision(published.revision)} (${published.origin})`
                    : 'Required on entry · GitHub location or JSON file'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onLaunchInstance('enterprise')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md font-medium hover:opacity-90 transition-opacity cursor-pointer"
            >
              <span>Open Enterprise User</span>
              <Icon name="wb:arrow-right" size="xs" />
            </button>
          </section>

          {/* 3. Individual User */}
          <section className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-6 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <Icon
                  name="wb:clients"
                  size="lg"
                  className="text-light-primary dark:text-dark-primary"
                />
                <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  ?mode=individual
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Individual User
                </h2>
                <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Vibe coder · solo builder
                </p>
              </div>

              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                Zero policy gates. Wire up Claude Code, Codex, Cursor, or any CLI however you want—mix frameworks, pick individual skills and hooks, add custom instructions, and preview right away.
              </p>

              <div className="pt-3 border-t border-light-outline-variant/70 dark:border-dark-outline-variant/70 flex flex-col gap-1.5 text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span className="font-medium text-light-on-surface dark:text-dark-on-surface">
                  Starts with
                </span>
                <span>Full Catalog access, interactive Setup Map, and saved Profiles.</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onLaunchInstance('individual')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-label-md font-medium hover:border-light-primary dark:hover:border-dark-primary hover:text-light-primary dark:hover:text-dark-primary transition-colors cursor-pointer"
            >
              <span>Open Individual User</span>
              <Icon name="wb:arrow-right" size="xs" />
            </button>
          </section>
        </div>
      </main>
    </div>
  );
};
