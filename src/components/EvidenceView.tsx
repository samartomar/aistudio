import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CatalogItem,
  FindingDisposition,
  PINNED_WS2_R8,
  WorkbenchStaticData,
  WorkbenchStore,
} from '../types/workbench';
import {
  downloadJsonFile,
  getActiveUserDraft,
  getWholeSources,
  shortHash,
} from '../utils/workbenchLogic';
import {
  buildFrameworkColorMap,
  DEFAULT_FRAMEWORK_COLOR,
  KIND_META,
} from '../utils/catalogVisuals';
import {
  FoldRegion,
  Icon,
  InfoHint,
  PageHeader,
  RequiredLabel,
  StatusIcon,
  Tooltip,
} from './UiPrimitives';
import {
  getTodayIsoDate,
  validateGithubRepo,
  validateImportedScanJson,
  validateScanTarget,
} from '../utils/inputValidation';

interface EvidenceViewProps {
  store: WorkbenchStore;
  staticData: WorkbenchStaticData;
  focusedItemId?: string | null;
  onAddDisposition: (disp: FindingDisposition) => void;
  onNotify: (msg: string) => void;
}

interface LocalScanImport {
  fileName: string;
  target: string;
  label: string;
  score: number | null;
  findingsCount: number;
  rawPreview: string;
}

const CAPTURED_SCAN = PINNED_WS2_R8.scanEvidence;

export const EvidenceView: React.FC<EvidenceViewProps> = ({
  store,
  staticData,
  focusedItemId,
  onAddDisposition,
  onNotify,
}) => {
  const role = store.role;
  const isAdmin = role === 'admin';

  const frameworkColors = useMemo(
    () => buildFrameworkColorMap(staticData.frameworks),
    [staticData.frameworks]
  );

  const notedItemIds = useMemo(
    () => new Set(store.findingDispositions.map((d) => d.itemId)),
    [store.findingDispositions]
  );

  // Full list of items relevant to the current setup
  const { setupItems, capturedItem, focusedItem } = useMemo(() => {
    const setupItemIds = new Set<string>();
    if (isAdmin) {
      store.adminDraft.items.forEach((id) => setupItemIds.add(id));
      const { whole } = getWholeSources(store.adminDraft);
      staticData.items.forEach((item) => {
        if (whole.includes(item.frameworkName)) setupItemIds.add(item.id);
      });
    } else {
      const ud = getActiveUserDraft(store);
      ud.items.forEach((id) => setupItemIds.add(id));
      Object.values(ud.baseItems).forEach((arr) => arr.forEach((id) => setupItemIds.add(id)));
    }

    const cap = staticData.items.find((i) => i.scanEvidenceCaptured) ?? null;
    const foc = focusedItemId
      ? staticData.items.find((i) => i.id === focusedItemId) ?? null
      : null;

    if (cap) setupItemIds.add(cap.id);
    if (foc) setupItemIds.add(foc.id);
    notedItemIds.forEach((id) => setupItemIds.add(id));

    const matched = staticData.items.filter((i) => setupItemIds.has(i.id));
    const list =
      matched.length > 0
        ? matched
        : cap
          ? [cap, ...staticData.items.filter((i) => i.id !== cap.id).slice(0, 5)]
          : staticData.items.slice(0, 6);

    // Pin scanned items first, then noted items, then alphabetical
    list.sort((a, b) => {
      if (Boolean(a.scanEvidenceCaptured) !== Boolean(b.scanEvidenceCaptured)) {
        return a.scanEvidenceCaptured ? -1 : 1;
      }
      const aNoted = notedItemIds.has(a.id);
      const bNoted = notedItemIds.has(b.id);
      if (aNoted !== bNoted) return aNoted ? -1 : 1;
      return a.title.localeCompare(b.title);
    });

    return { setupItems: list, capturedItem: cap, focusedItem: foc };
  }, [isAdmin, store, staticData.items, focusedItemId, notedItemIds]);

  const defaultId =
    focusedItem?.id ??
    capturedItem?.id ??
    setupItems[0]?.id ??
    staticData.items[0].id;

  const [selectedItemId, setSelectedItemId] = useState<string>(defaultId);
  const [setupSearch, setSetupSearch] = useState('');
  const [setupFilter, setSetupFilter] = useState<'all' | 'scanned' | 'noted'>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [localScanImport, setLocalScanImport] = useState<LocalScanImport | null>(null);

  const activeItem = staticData.items.find((i) => i.id === selectedItemId) ?? setupItems[0];
  const isCapturedItem = Boolean(activeItem?.scanEvidenceCaptured);

  const dispositionFileRef = useRef<HTMLInputElement>(null);
  const dispositionSectionRef = useRef<HTMLDivElement>(null);

  // Finding disposition form
  const [findingMode, setFindingMode] = useState<string>(
    activeItem?.findings[0]?.title ?? '__general__'
  );
  const [customFindingTitle, setCustomFindingTitle] = useState('');
  const [disposition, setDisposition] = useState<FindingDisposition['disposition']>('acknowledged');
  const [organization, setOrganization] = useState(
    store.adminDraft.organization || PINNED_WS2_R8.recorded.adminTeamSelection.organization
  );
  const [reviewer, setReviewer] = useState(store.adminDraft.accountable || '');
  const [reason, setReason] = useState('');
  const [conditions, setConditions] = useState('');
  const [gapsAccepted, setGapsAccepted] = useState('');
  const [reviewByDate, setReviewByDate] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Local / repo scan contract notice
  const knownScanTargets = useMemo(() => {
    const list: Array<{ label: string; value: string }> = [
      { label: `Current project folder (./${store.host.projectFolder})`, value: `./${store.host.projectFolder}` },
    ];
    const ghCheck = validateGithubRepo(store.host.githubDestination.repository, true);
    if (ghCheck.ok && ghCheck.value) {
      list.push({
        label: `Connected policy repo (https://github.com/${ghCheck.value})`,
        value: `https://github.com/${ghCheck.value}`,
      });
    }
    const polCheck = validateGithubRepo(store.adminDraft.policyRepository, true);
    if (polCheck.ok && polCheck.value && !list.some((x) => x.value.endsWith(polCheck.value!))) {
      list.push({
        label: `Policy repository (https://github.com/${polCheck.value})`,
        value: `https://github.com/${polCheck.value}`,
      });
    }
    const sources = isAdmin ? store.adminDraft.ownSources : getActiveUserDraft(store).ownSources;
    for (const s of sources) {
      if (!list.some((x) => x.value === s.location)) {
        list.push({ label: `Recorded ${s.sourceType} (${s.location})`, value: s.location });
      }
    }
    return list;
  }, [store, isAdmin]);

  const [scanTargetMode, setScanTargetMode] = useState<string>(
    knownScanTargets[0]?.value ?? '__custom__'
  );
  const [customScanTarget, setCustomScanTarget] = useState('');
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanOutput, setScanOutput] = useState<string | null>(null);

  const effectiveScanTarget =
    scanTargetMode === '__custom__' ? customScanTarget : scanTargetMode;
  const todayIso = getTodayIsoDate();

  useEffect(() => {
    if (focusedItem) {
      setSelectedItemId(focusedItem.id);
      setFindingMode(focusedItem.findings[0]?.title ?? '__general__');
      setCustomFindingTitle('');
      setFormError(null);
    }
  }, [focusedItem]);

  const filteredSetupItems = useMemo(() => {
    const q = setupSearch.trim().toLowerCase();
    return setupItems.filter((item) => {
      if (setupFilter === 'scanned' && !item.scanEvidenceCaptured) return false;
      if (setupFilter === 'noted' && !notedItemIds.has(item.id)) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.frameworkName.toLowerCase().includes(q) ||
        item.itemId.toLowerCase().includes(q) ||
        item.kind.toLowerCase().includes(q)
      );
    });
  }, [setupItems, setupSearch, setupFilter, notedItemIds]);

  const handleSelectItem = (item: CatalogItem) => {
    setSelectedItemId(item.id);
    setFindingMode(item.findings[0]?.title ?? '__general__');
    setCustomFindingTitle('');
    setSeverityFilter('all');
    setFormError(null);
  };

  const handleLoadLocalScanJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== 'object') {
          onNotify('Scan JSON must contain a JSON object.');
          return;
        }
        const checked = validateImportedScanJson(parsed as Record<string, unknown>);
        if (!checked.ok) {
          onNotify(checked.error ?? 'Invalid @aihq/scan JSON file.');
          return;
        }
        const s = parsed?.assessment?.summary ?? parsed?.summary ?? parsed;
        const label =
          typeof s?.label === 'string'
            ? s.label
            : typeof parsed?.verdict === 'string'
              ? parsed.verdict
              : 'PARSED LOCAL JSON';
        const score = typeof s?.score === 'number' ? s.score : null;
        const findingsArr = Array.isArray(parsed?.findings)
          ? parsed.findings
          : Array.isArray(s?.findings)
            ? s.findings
            : [];
        const target =
          s?.scanKey || parsed?.target || parsed?.itemId || file.name;
        setLocalScanImport({
          fileName: file.name,
          target: String(target),
          label,
          score,
          findingsCount: findingsArr.length,
          rawPreview: JSON.stringify(parsed, null, 2).slice(0, 1200),
        });
        onNotify(`Loaded local Scan JSON (${file.name}) for this session only.`);
      } catch {
        onNotify('Could not parse Scan JSON file. Select a valid @aihq/scan JSON output.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveDisposition = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedFinding =
      findingMode === '__custom__'
        ? customFindingTitle.trim()
        : findingMode === '__general__'
          ? `General note · ${activeItem.title}`
          : findingMode;

    if (findingMode === '__custom__' && !resolvedFinding) {
      setFormError('Enter a custom finding title or select one from the list.');
      return;
    }
    if (!organization.trim()) {
      setFormError('Organization is required to record a finding disposition.');
      return;
    }
    if (!reviewer.trim() || !reason.trim()) {
      setFormError('Reviewer name and rationale are required to record a finding disposition.');
      return;
    }
    if (disposition === 'accepted-risk') {
      if (!conditions.trim() || !reviewByDate.trim()) {
        setFormError('Accepted-risk dispositions require conditions and a review-by date.');
        return;
      }
      if (reviewByDate < todayIso) {
        setFormError(`Review-by date must be today (${todayIso}) or a future date.`);
        return;
      }
    }
    setFormError(null);
    onAddDisposition({
      id: `disp-${Date.now()}`,
      itemId: activeItem.id,
      findingTitle: resolvedFinding || activeItem.title,
      disposition,
      organization: organization.trim(),
      reviewer: reviewer.trim(),
      reason: reason.trim(),
      conditions: disposition === 'accepted-risk' ? conditions.trim() : undefined,
      gapsAccepted: disposition === 'accepted-risk' ? gapsAccepted.trim() : undefined,
      reviewByDate: disposition === 'accepted-risk' ? reviewByDate.trim() : undefined,
      recordedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    setReason('');
    setConditions('');
    setGapsAccepted('');
    onNotify(`Recorded ${disposition} note for ${activeItem.title}.`);
  };

  const summary = CAPTURED_SCAN.assessment.summary;
  const itemDispositions = store.findingDispositions.filter((d) => d.itemId === activeItem.id);

  const highCount = activeItem.findings.filter((f) => f.severity === 'high').length;
  const mediumCount = activeItem.findings.filter((f) => f.severity === 'medium').length;
  const lowCount = activeItem.findings.filter((f) => f.severity === 'low').length;
  const visibleFindings = activeItem.findings.filter(
    (f) => severityFilter === 'all' || f.severity === severityFilter
  );

  const activeKindMeta = KIND_META[activeItem.kind];
  const activeFwColor = frameworkColors.get(activeItem.framework) ?? DEFAULT_FRAMEWORK_COLOR;
  const cliCommand = `npx @aihq/scan ${effectiveScanTarget.trim() || './path/to/skill'} --format json > scan-summary.json`;

  const handleCopyCli = async () => {
    try {
      await navigator.clipboard.writeText(cliCommand);
      onNotify('Copied @aihq/scan CLI command to clipboard.');
    } catch {
      onNotify('Copy unavailable in this browser context — copy the command manually.');
    }
  };

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <PageHeader
        icon="wb:scan"
        title="Evidence"
        hint="Read supplied Scan evidence on demand, distinguish acquisition, authentication, applicability, and assessment, and keep local finding dispositions in a separate JSON file."
        status={
          <>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              <StatusIcon tone="ask" size="xs" />
              <span>1/{staticData.items.length} WS2 r8 captured</span>
            </span>
            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {store.findingDispositions.length} local {store.findingDispositions.length === 1 ? 'note' : 'notes'}
            </span>
          </>
        }
        actions={
          <>
            <input
              ref={dispositionFileRef}
              type="file"
              accept=".json,application/json"
              onChange={handleLoadLocalScanJson}
              className="hidden"
            />
            <Tooltip content="Load an @aihq/scan JSON output locally for this browser session (never alters pinned WS2 r8 evidence)">
              <button
                type="button"
                onClick={() => dispositionFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary transition-colors cursor-pointer"
              >
                <Icon name="upload" size="xs" />
                <span>Load Scan JSON</span>
              </button>
            </Tooltip>
            <Tooltip content="Export all recorded finding review notes as a separate JSON file">
              <button
                type="button"
                onClick={() => {
                  downloadJsonFile('aihq-finding-dispositions.json', store.findingDispositions);
                  onNotify(
                    `Exported ${store.findingDispositions.length} finding review note(s) to JSON.`
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary transition-colors cursor-pointer"
              >
                <Icon name="download" size="xs" />
                <span>Export notes JSON ({store.findingDispositions.length})</span>
              </button>
            </Tooltip>
          </>
        }
      />

      {/* Optional session-only local Scan JSON preview */}
      {localScanImport && (
        <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-primary/50 dark:border-dark-primary/50 p-3.5 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Icon name="wb:scan" size="xs" className="text-light-primary dark:text-dark-primary" />
              <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                Local Scan JSON: {localScanImport.fileName}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-light-primary-container/60 dark:bg-dark-secondary-container text-light-on-primary-container dark:text-dark-on-surface font-mono text-label-sm">
                Session-only · {localScanImport.label}
                {localScanImport.score !== null ? ` (${localScanImport.score})` : ''} · {localScanImport.findingsCount} findings
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLocalScanImport(null)}
              className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
            >
              Dismiss
            </button>
          </div>
          <pre className="p-2.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant overflow-x-auto max-h-40">
            {localScanImport.rawPreview}
          </pre>
        </div>
      )}

      {/* Section 1: On this setup (scalable searchable selector) */}
      <section
        id="evidence-setup"
        className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              On this setup
            </h2>
            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {filteredSetupItems.length} of {setupItems.length} shown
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
                value={setupSearch}
                onChange={(e) => setSetupSearch(e.target.value)}
                placeholder="Filter setup items…"
                className="w-48 sm:w-56 pl-8 pr-2.5 py-1 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              />
            </div>

            <div className="inline-flex rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-0.5">
              {(
                [
                  ['all', `All (${setupItems.length})`],
                  ['scanned', 'Scanned (1)'],
                  ['noted', `Noted (${notedItemIds.size})`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSetupFilter(id)}
                  className={`px-2 py-0.5 rounded font-label text-label-sm transition-colors cursor-pointer ${
                    setupFilter === id
                      ? 'bg-light-primary-container dark:bg-dark-secondary-container text-light-on-primary-container dark:text-dark-on-surface font-medium'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
          {filteredSetupItems.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-1">
              No setup items match that filter.
            </p>
          ) : (
            filteredSetupItems.slice(0, 60).map((item) => {
              const active = item.id === activeItem.id;
              const km = KIND_META[item.kind];
              const fwc = frameworkColors.get(item.framework) ?? DEFAULT_FRAMEWORK_COLOR;
              const hasNote = notedItemIds.has(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectItem(item)}
                  className={`px-2.5 py-1.5 rounded-md border text-left transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-light-primary-container dark:bg-dark-primary-container border-light-primary dark:border-dark-primary text-light-on-primary-container dark:text-dark-on-primary-container font-medium'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:border-light-outline dark:hover:border-dark-outline'
                  }`}
                >
                  <Icon name={km.icon} size="xs" className={km.colorClass} />
                  <span className="font-body text-body-sm">{item.title}</span>
                  <sup className={`font-mono text-[10px] leading-none ${fwc.text}`}>
                    {item.frameworkName}
                  </sup>
                  <span
                    className={`font-mono text-label-sm ${
                      item.scanEvidenceCaptured
                        ? 'text-light-error dark:text-dark-error font-semibold'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    · {item.scanEvidenceCaptured ? `${summary.label} (${summary.score})` : 'not-supplied'}
                  </span>
                  {hasNote && (
                    <Tooltip content="Has local disposition note(s)">
                      <Icon name="task_alt" size="xs" className="text-success" />
                    </Tooltip>
                  )}
                </button>
              );
            })
          )}
          {filteredSetupItems.length > 60 && (
            <span className="self-center font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-2">
              +{filteredSetupItems.length - 60} more — narrow with search
            </span>
          )}
        </div>
      </section>

      {/* Section 2: Evidence for one item */}
      <section
        id="evidence-detail"
        className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-light-outline-variant dark:border-dark-outline-variant pb-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Icon name={activeKindMeta.icon} size="sm" className={activeKindMeta.colorClass} />
              <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                {activeItem.title}
              </h2>
              <sup className={`font-mono text-label-sm font-medium ${activeFwColor.text}`}>
                {activeItem.frameworkName}
              </sup>
            </div>
            <p className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 break-all">
              {activeItem.itemId} · contentSha256 {shortHash(activeItem.contentSha256, 12)}
            </p>
          </div>
          {isCapturedItem ? (
            <span className="px-2.5 py-1 rounded-md border bg-light-error-container/60 dark:bg-dark-error-container/60 border-light-error dark:border-dark-error text-light-on-error-container dark:text-dark-on-error-container font-mono text-label-md font-semibold">
              {summary.label} · Score {summary.score}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-label-sm">
              <span>Scan summary: not-supplied</span>
              <InfoHint
                label="Why scan summary is not supplied"
                align="right"
                message={`The pinned WS2 r8 Catalog packet carries 1 verified Scan summary (superpowers.skill.brainstorming) out of ${staticData.items.length} items. Absence of a summary means Scan evidence was not bundled yet, not that an item passed or failed.`}
              />
            </span>
          )}
        </div>

        {isCapturedItem ? (
          <>
            {/* 4 distinct provenance & trust states per WS2 r8 contract */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-3">
                <span className="block font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Acquisition
                </span>
                <span className="font-mono text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                  {CAPTURED_SCAN.acquisition}
                </span>
                <span className="block font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  status: {CAPTURED_SCAN.status} · live advisories: {String(CAPTURED_SCAN.liveAdvisoriesAvailable)}
                </span>
              </div>

              <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-success/40 p-3">
                <span className="block font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Authentication
                </span>
                <span className="font-mono text-body-sm font-medium text-success">
                  {CAPTURED_SCAN.authentication} ({CAPTURED_SCAN.verification.status})
                </span>
                <span className="block font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 break-all">
                  signer: {CAPTURED_SCAN.verification.signer.identity} · withdrawn: {String(CAPTURED_SCAN.verification.withdrawn)}
                </span>
              </div>

              <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-warning/40 p-3">
                <span className="block font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Applicability
                </span>
                <span className="font-mono text-body-sm font-medium text-warning">
                  {CAPTURED_SCAN.applicability.status}
                </span>
                <span className="block font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  {CAPTURED_SCAN.applicability.reason}
                </span>
              </div>

              <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-error/40 dark:border-dark-error/40 p-3">
                <span className="block font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Assessment
                </span>
                <span className="font-mono text-body-sm font-medium text-light-error dark:text-dark-error">
                  {summary.label} ({summary.score})
                </span>
                <span className="block font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  coverage: {summary.coverage} · reason: {summary.reason}
                </span>
              </div>
            </div>

            {/* Scanner metadata, tools (including static mode), and notAnalysed files */}
            <div className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-3 flex flex-col gap-2 font-mono text-label-sm">
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-light-on-surface dark:text-dark-on-surface">
                <span>Scanner: {summary.scanner}</span>
                <span>Files: {summary.files.length}</span>
                <span>Scan key: {summary.scanKey}</span>
                <span>Signed: {CAPTURED_SCAN.verification.signedAt[0]}</span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span>Issuer: {CAPTURED_SCAN.verification.signer.issuer}</span>
                <span>Bundle SHA-256: {shortHash(CAPTURED_SCAN.verification.bundleSha256, 16)}…</span>
                <span>Originals: {CAPTURED_SCAN.originals.length}</span>
              </div>
              <div className="pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-col gap-1">
                <span className="text-light-on-surface dark:text-dark-on-surface font-medium">
                  Analyzers executed ({summary.tools.length}):
                </span>
                {summary.tools.map((t) => (
                  <span
                    key={t.tool}
                    className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    • <strong>{t.tool}</strong> {t.version} ({t.mode}) → result:{' '}
                    <strong
                      className={
                        t.result === 'fail'
                          ? 'text-light-error dark:text-dark-error'
                          : t.result === 'warn'
                            ? 'text-warning'
                            : 'text-success'
                      }
                    >
                      {t.result}
                    </strong>{' '}
                    (high: {t.counts.high ?? 0}, medium: {t.counts.medium ?? 0}, low: {t.counts.low ?? 0})
                  </span>
                ))}
              </div>
              {summary.notAnalysed.length > 0 && (
                <div className="pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-warning">
                  Not analysed ({summary.notAnalysed.length}):{' '}
                  {summary.notAnalysed
                    .map((na) => `${na.path} (secretsChecked: ${String(na.secretsChecked)})`)
                    .join(', ')}
                </div>
              )}
            </div>

            {/* All 11 real findings with severity filter */}
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Captured Scan findings ({visibleFindings.length} of {activeItem.findings.length})
                </h3>
                <div className="inline-flex rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest p-0.5">
                  {(
                    [
                      ['all', `All (${activeItem.findings.length})`],
                      ['high', `High (${highCount})`],
                      ['medium', `Medium (${mediumCount})`],
                      ['low', `Low (${lowCount})`],
                    ] as const
                  ).map(([sev, label]) => (
                    <button
                      key={sev}
                      type="button"
                      onClick={() => setSeverityFilter(sev)}
                      className={`px-2 py-0.5 rounded font-mono text-label-sm transition-colors cursor-pointer ${
                        severityFilter === sev
                          ? 'bg-light-primary-container dark:bg-dark-secondary-container text-light-on-primary-container dark:text-dark-on-surface font-medium'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                {visibleFindings.map((f) => (
                  <div
                    key={f.id}
                    className="p-3 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded font-mono text-[11px] uppercase font-semibold ${
                            f.severity === 'high'
                              ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
                              : f.severity === 'medium'
                                ? 'bg-warning-container text-on-warning-container'
                                : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant'
                          }`}
                        >
                          {f.severity}
                        </span>
                        <span className="font-body text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                          {f.title}
                        </span>
                        {f.ruleId && (
                          <span className="font-mono text-label-sm px-1.5 py-0.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {f.ruleId}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setFindingMode(f.title);
                          setCustomFindingTitle('');
                          setFormError(null);
                          dispositionSectionRef.current?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'nearest',
                          });
                        }}
                        className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                      >
                        Record note
                      </button>
                    </div>
                    <p className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {f.detail}
                    </p>
                    {f.fingerprint && (
                      <p className="font-mono text-[11px] text-light-on-surface-variant/75 dark:text-dark-on-surface-variant/75">
                        fingerprint: {f.fingerprint}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-1.5">
            <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
              No captured Scan summary is supplied for <code className="font-mono">{activeItem.itemId}</code> in the pinned WS2 r8 packet.
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Scan release status: <code className="font-mono">{store.host.scanReleaseStatus}</code>. In WS2 r8, verified Scan evidence was captured for{' '}
              <button
                type="button"
                onClick={() => capturedItem && handleSelectItem(capturedItem)}
                className="font-mono text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                superpowers.skill.brainstorming
              </button>
              , or load a local Scan JSON via the button above.
            </p>
          </div>
        )}

        {/* Recorded dispositions for this item */}
        {itemDispositions.length > 0 && (
          <div className="flex flex-col gap-2 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant">
            <h3 className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Recorded dispositions for this item ({itemDispositions.length})
            </h3>
            {itemDispositions.map((d) => (
              <div
                key={d.id}
                className="p-3 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-body-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-light-on-surface dark:text-dark-on-surface">
                    {d.findingTitle} · <code className="font-mono">{d.disposition}</code>
                  </span>
                  <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {d.reviewer} ({d.organization}) · {d.recordedAt}
                  </span>
                </div>
                <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  {d.reason}
                </p>
                {d.conditions && (
                  <p className="font-mono text-label-sm text-warning mt-1">
                    Conditions: {d.conditions} · Review by: {d.reviewByDate}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Record a finding disposition fold */}
        <div ref={dispositionSectionRef}>
          <FoldRegion
            id="evidence-disposition-form"
            title="Record a finding disposition"
            subtitle="Local review notes travel in a separate JSON file (exported via top bar)."
            icon="wb:review"
            defaultOpen={false}
          >
            <form onSubmit={handleSaveDisposition} className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-sm font-medium">Finding</span>
                  <select
                    value={findingMode}
                    onChange={(e) => {
                      setFindingMode(e.target.value);
                      setFormError(null);
                    }}
                    className="px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
                  >
                    {activeItem.findings.length > 0 && (
                      <optgroup label={`Captured findings (${activeItem.findings.length})`}>
                        {activeItem.findings.map((f) => (
                          <option key={f.id} value={f.title}>
                            [{f.severity.toUpperCase()}] {f.title}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label="Other">
                      <option value="__general__">General note for {activeItem.title}</option>
                      <option value="__custom__">Custom finding title…</option>
                    </optgroup>
                  </select>
                </label>
                {findingMode === '__custom__' && (
                  <input
                    type="text"
                    value={customFindingTitle}
                    onChange={(e) => {
                      setCustomFindingTitle(e.target.value);
                      setFormError(null);
                    }}
                    placeholder="e.g., Tool Parameter Abuse (TM1)"
                    aria-label="Custom finding title"
                    className="mt-1 px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
                  />
                )}
              </div>
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm font-medium">Disposition</span>
                <select
                  value={disposition}
                  onChange={(e) => setDisposition(e.target.value as FindingDisposition['disposition'])}
                  className="px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
                >
                  <option value="acknowledged">Acknowledged</option>
                  <option value="mitigated">Mitigated</option>
                  <option value="accepted-risk">Accepted risk</option>
                  <option value="false-positive">False positive</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm font-medium">
                  <RequiredLabel complete={Boolean(organization.trim())}>Organization</RequiredLabel>
                </span>
                <input
                  type="text"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  className="px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm font-medium">
                  <RequiredLabel complete={Boolean(reviewer.trim())}>Reviewer</RequiredLabel>
                </span>
                <input
                  type="text"
                  value={reviewer}
                  onChange={(e) => setReviewer(e.target.value)}
                  placeholder="Reviewer name"
                  className="px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1 md:col-span-2">
                <span className="font-body text-label-sm font-medium">
                  <RequiredLabel complete={Boolean(reason.trim())}>Reason / evidence note</RequiredLabel>
                </span>
                <textarea
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Explain why this finding is acknowledged, mitigated, or accepted…"
                  className="px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
                />
              </label>

              {disposition === 'accepted-risk' && (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="font-body text-label-sm font-medium">
                      <RequiredLabel complete={Boolean(conditions.trim())}>Conditions</RequiredLabel>
                    </span>
                    <input
                      type="text"
                      value={conditions}
                      onChange={(e) => setConditions(e.target.value)}
                      placeholder="e.g., Internal repos only"
                      className="px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-body text-label-sm font-medium">
                      <RequiredLabel complete={Boolean(reviewByDate.trim() && reviewByDate >= todayIso)}>
                        Review-by date
                      </RequiredLabel>
                    </span>
                    <input
                      type="date"
                      min={todayIso}
                      value={reviewByDate}
                      onChange={(e) => {
                        setReviewByDate(e.target.value);
                        setFormError(null);
                      }}
                      className="px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
                    />
                  </label>
                  <label className="flex flex-col gap-1 md:col-span-2">
                    <span className="font-body text-label-sm font-medium">Gaps accepted (optional)</span>
                    <input
                      type="text"
                      value={gapsAccepted}
                      onChange={(e) => setGapsAccepted(e.target.value)}
                      className="px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm"
                    />
                  </label>
                </>
              )}

              {formError && (
                <p className="md:col-span-2 font-body text-body-sm text-light-error dark:text-dark-error">
                  {formError}
                </p>
              )}

              <div className="md:col-span-2 flex items-center gap-2">
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
                >
                  Save disposition note
                </button>
              </div>
            </form>
          </FoldRegion>
        </div>

        {/* Concise WS2 r8 coverage footer */}
        <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pt-1">
          Pinned <code className="font-mono">@aihq/scan {store.host.installedVersions.scan}</code> ({store.host.scanReleaseStatus}) · 1/{staticData.items.length} Catalog items carries a signed summary (<code className="font-mono">scripts/frame-template.html</code> not analysed; applicability unchecked).
        </p>
      </section>

      {/* Section 3: Scan your material — truthful WS2 r8 host contract + copyable local CLI */}
      <section
        id="evidence-scan-material"
        className="scroll-mt-32 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Scan your material
            </h2>
            <span className="px-2 py-0.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Host read-only in WS2 r8
            </span>
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Run locally with <code className="font-mono">@aihq/scan</code>, then import via <strong>Load Scan JSON</strong> above.
          </span>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Choose scan target"
              value={scanTargetMode}
              onChange={(e) => {
                setScanTargetMode(e.target.value);
                setScanError(null);
              }}
              className="flex-1 min-w-[240px] px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm"
            >
              {knownScanTargets.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
              <option value="__custom__">Custom local folder or GitHub URL…</option>
            </select>
            <button
              type="button"
              onClick={() => {
                const check = validateScanTarget(effectiveScanTarget);
                if (!check.ok || !check.value) {
                  setScanError(check.error ?? 'Enter a valid folder path or GitHub URL.');
                  return;
                }
                setScanError(null);
                setScanOutput(
                  `Host capability check (${new Date().toLocaleTimeString()}):\n` +
                    `• Target: ${check.value}\n` +
                    `• Installed @aihq/scan: ${store.host.installedVersions.scan} (commit ${shortHash(PINNED_WS2_R8.identities.packages.scan.commit, 10)})\n` +
                    `• Result: unavailable — This host can inspect supplied evidence. It does not start a repository scan.`
                );
              }}
              className="px-3.5 py-1.5 rounded-md border border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface font-body text-label-md font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer whitespace-nowrap"
            >
              Check host capability
            </button>
          </div>
          {scanTargetMode === '__custom__' && (
            <input
              type="text"
              value={customScanTarget}
              onChange={(e) => {
                setCustomScanTarget(e.target.value);
                setScanError(null);
              }}
              placeholder="Local folder path or https://github.com/org/repo"
              aria-label="Custom scan target path or URL"
              aria-invalid={Boolean(scanError)}
              className={`w-full px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border font-mono text-body-sm ${
                scanError
                  ? 'border-light-error dark:border-dark-error'
                  : 'border-light-outline dark:border-dark-outline'
              }`}
            />
          )}
          {scanError && (
            <span className="font-body text-label-sm text-light-error dark:text-dark-error">
              {scanError}
            </span>
          )}
        </div>

        {/* Copyable local CLI command */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
          <code className="font-mono text-label-sm text-light-on-surface dark:text-dark-on-surface break-all">
            {cliCommand}
          </code>
          <button
            type="button"
            onClick={handleCopyCli}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary cursor-pointer shrink-0"
          >
            <Icon name="content_copy" size="xs" />
            <span>Copy CLI</span>
          </button>
        </div>

        {scanOutput && (
          <pre className="p-3 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm whitespace-pre-wrap">
            {scanOutput}
          </pre>
        )}
      </section>
    </div>
  );
};
