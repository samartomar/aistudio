import React from 'react';
import { PlaceId, WorkbenchStore } from '../types/workbench';
import { NextActionResult, PlaceLine, getPlaceMeta } from '../utils/workbenchLogic';
import { Icon, InfoHint, StatusIcon } from './UiPrimitives';

export interface PageAnchor {
  id: string;
  label: string;
}

interface GuidanceRailProps {
  store: WorkbenchStore;
  nextAction: NextActionResult | null;
  placeLines: Partial<Record<PlaceId, PlaceLine>>;
  anchors: PageAnchor[];
  activeAnchor: string;
  onSelectPlace: (place: PlaceId) => void;
  onAnchorClick: (anchorId: string) => void;
}

export const GuidanceRail: React.FC<GuidanceRailProps> = ({
  store,
  nextAction,
  placeLines,
  anchors,
  activeAnchor,
  onSelectPlace,
  onAnchorClick,
}) => {
  const { role, activePlace } = store;
  const isUtility = activePlace === 'profiles' || activePlace === 'diagnostics' || activePlace === 'reports';
  if (activePlace === 'record' || isUtility) return null;

  const meta = getPlaceMeta(role, activePlace);
  const currentLine = placeLines[activePlace];
  // Screens with inline status in their compact header avoid repeating the same status sentence in the rail
  const hideStatus =
    activePlace === 'organization' ||
    activePlace === 'versions' ||
    activePlace === 'own' ||
    activePlace === 'publish' ||
    activePlace === 'review' ||
    activePlace === 'evidence' ||
    activePlace === 'team' ||
    activePlace === 'targets' ||
    activePlace === 'tool-setup' ||
    activePlace === 'project' ||
    activePlace === 'reuse';

  const nextTargetMeta =
    nextAction && !nextAction.condition && nextAction.place && nextAction.place !== activePlace
      ? getPlaceMeta(role, nextAction.place)
      : null;

  return (
    <aside className="lg:sticky lg:top-[104px] flex flex-col gap-gutter-md">
      {/* Contextual Next Step or Blocker Callout */}
      {nextAction && (
        <div
          className={
            nextAction.condition
              ? 'rounded-lg bg-warning/10 border border-warning/50 p-gutter-lg flex flex-col gap-2'
              : 'rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-primary/40 dark:border-dark-primary/40 p-gutter-lg flex flex-col gap-2'
          }
        >
          <div className="flex items-center gap-1.5">
            <Icon
              name={nextAction.condition ? 'warning' : 'assistant_direction'}
              size="sm"
              className={
                nextAction.condition
                  ? 'text-warning'
                  : 'text-light-primary dark:text-dark-primary'
              }
            />
            <span
              className={
                nextAction.condition
                  ? 'font-title text-title-sm text-warning'
                  : 'font-title text-title-sm text-light-primary dark:text-dark-primary'
              }
            >
              {nextAction.condition ? 'Action needed' : 'Next step'}
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface text-pretty leading-relaxed">
            {nextAction.text}.
          </p>
          {nextTargetMeta && nextAction.place && (
            <button
              type="button"
              onClick={() => onSelectPlace(nextAction.place!)}
              className="mt-1 self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
            >
              <span>{nextTargetMeta.shortLabel}</span>
              <Icon name="arrow_forward" size="xs" />
            </button>
          )}
        </div>
      )}

      {/* Unified Status, Storage, and Section Navigation Rail */}
      <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant/70 dark:divide-dark-outline-variant/70">
        {((!hideStatus && currentLine) || meta.kept) && (
          <div className="p-gutter-lg flex flex-col gap-3">
            {!hideStatus && currentLine && (
              <div className="hidden md:flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Current status
                </span>
                <div className="flex items-start gap-2">
                  <StatusIcon tone={currentLine.tone} size="sm" className="mt-0.5" />
                  <span className="font-body text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                    {currentLine.text}
                  </span>
                </div>
              </div>
            )}

            {meta.kept && (
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <Icon
                    name={meta.kept.includes('browser') ? 'save' : 'sync'}
                    size="xs"
                  />
                  <span>{meta.kept}</span>
                </span>
                <InfoHint
                  label="How changes are stored"
                  align="right"
                  message="Draft edits stay in your local browser storage until you export JSON or share them locally. Nothing is written to your filesystem or remote git repo."
                />
              </div>
            )}
          </div>
        )}

        {anchors.length >= 2 && (
          <nav aria-label="On this page" className="p-gutter-lg flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mb-0.5">
              On this page
            </span>
            <ul className="flex flex-col gap-0.5">
              {anchors.map((item) => {
                const isCurrent = activeAnchor === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onAnchorClick(item.id)}
                      className={
                        isCurrent
                          ? 'w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded-md font-body text-body-sm font-medium text-light-primary dark:text-dark-primary bg-light-primary-container/30 dark:bg-dark-secondary-container/50 transition-colors cursor-pointer'
                          : 'w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded-md font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer'
                      }
                    >
                      <span
                        aria-hidden="true"
                        className={`w-1 h-3.5 rounded-full shrink-0 ${
                          isCurrent ? 'bg-light-primary dark:bg-dark-primary' : 'bg-transparent'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </div>
    </aside>
  );
};
