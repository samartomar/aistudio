import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CatalogCategory,
  CatalogItem,
  CatalogScanFinding,
  FrameworkInfo,
  PINNED_WS2_R8,
  PlaceId,
  WorkbenchStaticData,
} from '../types/workbench';
import {
  CATEGORY_LABELS,
  CatalogPlanPreviewResult,
  previewCatalogPlan,
  shortHash,
} from '../utils/workbenchLogic';
import { StateDot } from './UiPrimitives';

type CatalogKind = CatalogItem['kind'];
type SortOption = 'scan-first' | 'selected-first' | 'default' | 'title-asc' | 'framework';
type QuickSlice = 'all' | 'selected' | 'scanned' | 'inputs';
type DrawerTab = 'overview' | 'scan' | 'plan';
type SeverityFilter = 'all' | 'high' | 'medium' | 'low';

interface LoadedScanReport {
  score: number | null;
  label: string;
  coverage: string;
  reason?: string;
  authentication: string;
  signerIdentity?: string;
  signedAt?: string;
  withdrawn?: boolean;
  bundleSha256?: string;
  applicabilityStatus: string;
  applicabilityReason: string;
  filesCount: number;
  tools: Array<{
    tool: string;
    version: string;
    result: string;
    high: number;
    medium: number;
    low: number;
  }>;
  notAnalysed: Array<{ path: string; secretsChecked?: boolean }>;
  findings: CatalogScanFinding[];
  sourceLabel: string;
}

const KIND_OPTIONS: Array<{ id: 'all' | CatalogKind; label: string }> = [
  { id: 'all', label: 'All kinds' },
  { id: 'skill', label: 'Skills' },
  { id: 'rule', label: 'Rules' },
  { id: 'agent', label: 'Agents' },
  { id: 'hook', label: 'Hooks' },
  { id: 'mcp', label: 'MCP' },
  { id: 'ai-setup', label: 'AI setups' },
  { id: 'document', label: 'Documents' },
];

// Build the pinned WS2 r8 structured Scan report for superpowers.skill.brainstorming
function buildPinnedBrainstormingReport(): LoadedScanReport {
  const ev = PINNED_WS2_R8.scanEvidence;
  const summary = ev.assessment.summary;
  const findings: CatalogScanFinding[] = ev.assessment.findings.map((f, idx) => ({
    id: `pinned-${idx + 1}-${f.ruleId}`,
    ruleId: f.ruleId,
    tool: f.tool,
    severity:
      f.severity === 'HIGH' ? 'high' : f.severity === 'MEDIUM' ? 'medium' : 'low',
    title: f.code,
    detail: f.text,
    path: f.path,
    line: f.line,
    confidence: `${Math.round(Number(f.confidence) * 100)}%`,
    fingerprint: f.fingerprint ?? undefined,
  }));

  return {
    score: summary.score,
    label: summary.label,
    coverage: summary.coverage,
    reason: summary.reason,
    authentication: ev.authentication,
    signerIdentity: ev.verification.signer.identity,
    signedAt: ev.verification.signedAt?.[0]?.slice(0, 10),
    withdrawn: ev.verification.withdrawn,
    bundleSha256: ev.verification.bundleSha256,
    applicabilityStatus: ev.applicability.status,
    applicabilityReason: ev.applicability.reason,
    filesCount: summary.files.length,
    tools: summary.tools.map((t) => ({
      tool: t.tool,
      version: t.version.split('+')[0],
      result: t.result,
      high: (t.counts as { high?: number }).high ?? 0,
      medium: (t.counts as { medium?: number }).medium ?? 0,
      low: (t.counts as { low?: number }).low ?? 0,
    })),
    notAnalysed: summary.notAnalysed ?? [],
    findings,
    sourceLabel: 'Pinned WS2 r8 capture',
  };
}

const PINNED_BRAINSTORMING_REPORT = buildPinnedBrainstormingReport();

function parseImportedScanJson(raw: Record<string, unknown>, fileName: string): LoadedScanReport | null {
  const assessment = (raw.assessment ?? raw) as Record<string, unknown>;
  const summary = (assessment.summary ?? raw.summary ?? raw) as Record<string, unknown>;
  const rawFindings = Array.isArray(assessment.findings)
    ? (assessment.findings as Array<Record<string, unknown>>)
    : Array.isArray(raw.findings)
      ? (raw.findings as Array<Record<string, unknown>>)
      : [];

  if (typeof summary.label !== 'string' && typeof summary.score !== 'number' && rawFindings.length === 0) {
    return null;
  }

  const findings: CatalogScanFinding[] = rawFindings.map((f, idx) => {
    const sev = String(f.severity ?? 'LOW').toUpperCase();
    return {
      id: `imp-${idx + 1}-${String(f.ruleId ?? f.code ?? idx)}`,
      ruleId: typeof f.ruleId === 'string' ? f.ruleId : undefined,
      tool: typeof f.tool === 'string' ? f.tool : undefined,
      severity: sev === 'HIGH' ? 'high' : sev === 'MEDIUM' ? 'medium' : 'low',
      title: String(f.code ?? f.ruleId ?? 'Finding'),
      detail: String(f.text ?? f.message ?? 'No detail provided.'),
      path: typeof f.path === 'string' ? f.path : undefined,
      line: typeof f.line === 'number' ? f.line : undefined,
      confidence:
        typeof f.confidence === 'number'
          ? `${Math.round(f.confidence * 100)}%`
          : typeof f.confidence === 'string'
            ? f.confidence
            : undefined,
    };
  });

  const rawTools = Array.isArray(summary.tools)
    ? (summary.tools as Array<Record<string, unknown>>)
    : [];
  const verification = (raw.verification ?? {}) as Record<string, unknown>;
  const signer = (verification.signer ?? {}) as Record<string, unknown>;
  const applicability = (raw.applicability ?? {}) as Record<string, unknown>;

  return {
    score: typeof summary.score === 'number' ? summary.score : null,
    label: typeof summary.label === 'string' ? summary.label : 'IMPORTED',
    coverage: typeof summary.coverage === 'string' ? summary.coverage : 'unknown',
    reason: typeof summary.reason === 'string' ? summary.reason : undefined,
    authentication: typeof raw.authentication === 'string' ? raw.authentication : 'imported-local',
    signerIdentity: typeof signer.identity === 'string' ? signer.identity : undefined,
    signedAt: Array.isArray(verification.signedAt) ? String(verification.signedAt[0]).slice(0, 10) : undefined,
    withdrawn: Boolean(verification.withdrawn),
    bundleSha256: typeof verification.bundleSha256 === 'string' ? verification.bundleSha256 : undefined,
    applicabilityStatus: typeof applicability.status === 'string' ? applicability.status : 'not-checked',
    applicabilityReason:
      typeof applicability.reason === 'string'
        ? applicability.reason
        : 'Loaded locally from uploaded Scan JSON file.',
    filesCount: Array.isArray(summary.files) ? summary.files.length : 0,
    tools: rawTools.map((t) => {
      const counts = (t.counts ?? {}) as Record<string, number>;
      return {
        tool: String(t.tool ?? 'scanner'),
        version: String(t.version ?? '').split('+')[0],
        result: String(t.result ?? 'unknown'),
        high: counts.high ?? 0,
        medium: counts.medium ?? 0,
        low: counts.low ?? 0,
      };
    }),
    notAnalysed: Array.isArray(summary.notAnalysed)
      ? (summary.notAnalysed as Array<{ path: string; secretsChecked?: boolean }>)
      : [],
    findings,
    sourceLabel: `Imported file (${fileName})`,
  };
}

export interface CatalogExplorerProps {
  mode: 'admin' | 'user';
  roleLabel: string;
  frameworks: FrameworkInfo[];
  items: CatalogItem[];
  allStaticData: WorkbenchStaticData;
  selectedItemIds: string[];
  onToggleItem: (itemId: string) => void;
  onBatchSelectItems: (itemIds: string[], action: 'add' | 'remove') => void;
  wholeSources?: string[];
  limitedSources?: string[];
  onToggleWholeSource?: (frameworkName: string) => void;
  excludedCount?: number;
  selectionCondition?: string | null;
  outOfPolicyItemIds?: string[];
  defaultCliId: string;
  onNavigate: (place: PlaceId) => void;
  onNotify: (msg: string) => void;
}

export const CatalogExplorer: React.FC<CatalogExplorerProps> = ({
  mode,
  roleLabel,
  frameworks,
  items,
  allStaticData,
  selectedItemIds,
  onToggleItem,
  onBatchSelectItems,
  wholeSources = [],
  limitedSources = [],
  onToggleWholeSource,
  excludedCount = 0,
  selectionCondition = null,
  outOfPolicyItemIds = [],
  defaultCliId,
  onNavigate,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [activeFrameworkId, setActiveFrameworkId] = useState<string>('all');
  const [activeKind, setActiveKind] = useState<'all' | CatalogKind>('all');
  const [quickSlice, setQuickSlice] = useState<QuickSlice>('all');
  const [sortBy, setSortBy] = useState<SortOption>('scan-first');
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState<number>(1);
  const [mobileSourcesOpen, setMobileSourcesOpen] = useState(false);

  // Local imported scan reports (session-only, never fabricated)
  const [importedReports, setImportedReports] = useState<Record<string, LoadedScanReport>>({});

  // Slide-over Inspector Drawer state
  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('overview');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');
  const [drawerPlan, setDrawerPlan] = useState<{
    itemId: string;
    result: CatalogPlanPreviewResult;
  } | null>(null);

  // Collapsible utility panels
  const [memberPlanOpen, setMemberPlanOpen] = useState(false);
  const [memberPlanOutput, setMemberPlanOutput] = useState<string | null>(null);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupQuery, setLookupQuery] = useState('superpowers.skill.brainstorming');
  const [lookupOutput, setLookupOutput] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const scanFileInputRef = useRef<HTMLInputElement>(null);

  // "/" focuses search; "Escape" closes the drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && drawerItemId) {
        setDrawerItemId(null);
        return;
      }
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerItemId]);

  const selectedSet = useMemo(() => new Set(selectedItemIds), [selectedItemIds]);
  const wholeSet = useMemo(() => new Set(wholeSources), [wholeSources]);
  const limitedSet = useMemo(() => new Set(limitedSources), [limitedSources]);

  const getScanReport = (item: CatalogItem): LoadedScanReport | null => {
    if (importedReports[item.id]) return importedReports[item.id];
    if (item.scanEvidenceCaptured) return PINNED_BRAINSTORMING_REPORT;
    return null;
  };

  const scannedCount = useMemo(
    () => items.filter((i) => Boolean(importedReports[i.id] || i.scanEvidenceCaptured)).length,
    [items, importedReports]
  );

  const inputsCount = useMemo(
    () => items.filter((i) => i.inputDefinitions && i.inputDefinitions.length > 0).length,
    [items]
  );

  const frameworkById = useMemo(
    () => new Map(frameworks.map((fw) => [fw.id, fw])),
    [frameworks]
  );

  const selectedCountByFramework = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      if (selectedSet.has(item.id)) {
        map.set(item.framework, (map.get(item.framework) ?? 0) + 1);
      }
    }
    return map;
  }, [items, selectedSet]);

  const scannedCountByFramework = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      if (importedReports[item.id] || item.scanEvidenceCaptured) {
        map.set(item.framework, (map.get(item.framework) ?? 0) + 1);
      }
    }
    return map;
  }, [items, importedReports]);

  // Pre-kind filter so Kind dropdown counts reflect active source / search / slice
  const baseFilteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (activeFrameworkId !== 'all' && item.framework !== activeFrameworkId) return false;
      if (quickSlice === 'selected' && !selectedSet.has(item.id)) return false;
      if (quickSlice === 'scanned' && !importedReports[item.id] && !item.scanEvidenceCaptured) {
        return false;
      }
      if (quickSlice === 'inputs' && (!item.inputDefinitions || item.inputDefinitions.length === 0)) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.itemId.toLowerCase().includes(q) ||
        item.frameworkName.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.contentSha256.toLowerCase().includes(q)
      );
    });
  }, [items, activeFrameworkId, quickSlice, search, selectedSet, importedReports]);

  const kindCounts = useMemo(() => {
    const counts: Record<string, number> = { all: baseFilteredItems.length };
    for (const item of baseFilteredItems) {
      counts[item.kind] = (counts[item.kind] ?? 0) + 1;
    }
    return counts;
  }, [baseFilteredItems]);

  const filteredItems = useMemo(() => {
    const list =
      activeKind === 'all'
        ? baseFilteredItems
        : baseFilteredItems.filter((i) => i.kind === activeKind);

    if (sortBy === 'default') return list;

    const copy = [...list];
    if (sortBy === 'scan-first') {
      copy.sort((a, b) => {
        const aScan = importedReports[a.id] || a.scanEvidenceCaptured ? 0 : 1;
        const bScan = importedReports[b.id] || b.scanEvidenceCaptured ? 0 : 1;
        if (aScan !== bScan) return aScan - bScan;
        const aSel = selectedSet.has(a.id) ? 0 : 1;
        const bSel = selectedSet.has(b.id) ? 0 : 1;
        return aSel - bSel || a.frameworkName.localeCompare(b.frameworkName) || a.title.localeCompare(b.title);
      });
    } else if (sortBy === 'selected-first') {
      copy.sort((a, b) => {
        const aSel = selectedSet.has(a.id) ? 0 : 1;
        const bSel = selectedSet.has(b.id) ? 0 : 1;
        return aSel - bSel || a.title.localeCompare(b.title);
      });
    } else if (sortBy === 'title-asc') {
      copy.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === 'framework') {
      copy.sort((a, b) => a.frameworkName.localeCompare(b.frameworkName) || a.title.localeCompare(b.title));
    }
    return copy;
  }, [baseFilteredItems, activeKind, sortBy, selectedSet, importedReports]);

  useEffect(() => {
    setPage(1);
  }, [search, activeFrameworkId, activeKind, quickSlice, sortBy, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * pageSize;
  const pageItems = useMemo(
    () => filteredItems.slice(pageStart, pageStart + pageSize),
    [filteredItems, pageStart, pageSize]
  );

  const activeFramework =
    activeFrameworkId !== 'all' ? frameworkById.get(activeFrameworkId) ?? null : null;

  const drawerItem = useMemo(
    () => (drawerItemId ? items.find((i) => i.id === drawerItemId) ?? null : null),
    [drawerItemId, items]
  );

  const drawerScanReport = drawerItem ? getScanReport(drawerItem) : null;

  const frameworksByCategory = useMemo(() => {
    const groups: Array<{ key: CatalogCategory; title: string; list: FrameworkInfo[] }> = [];
    for (const [catKey, catTitle] of CATEGORY_LABELS) {
      const list = frameworks
        .filter((f) => f.category === catKey)
        .sort((a, b) => a.name.localeCompare(b.name));
      if (list.length > 0) groups.push({ key: catKey, title: catTitle, list });
    }
    return groups;
  }, [frameworks]);

  const hasActiveFilters =
    search.trim().length > 0 ||
    activeFrameworkId !== 'all' ||
    activeKind !== 'all' ||
    quickSlice !== 'all';

  const clearAllFilters = () => {
    setSearch('');
    setActiveFrameworkId('all');
    setActiveKind('all');
    setQuickSlice('all');
  };

  const openDrawer = (item: CatalogItem, tab: DrawerTab = 'overview') => {
    setDrawerItemId(item.id);
    setDrawerTab(tab);
    setSeverityFilter('all');
    if (tab === 'plan') {
      const res = previewCatalogPlan(defaultCliId, [item.id], allStaticData);
      setDrawerPlan({ itemId: item.id, result: res });
    }
  };

  const handleUploadScanJson = (file: File) => {
    if (!drawerItem) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Record<string, unknown>;
        const report = parseImportedScanJson(parsed, file.name);
        if (!report) {
          onNotify(`Could not read Scan summary or findings from ${file.name}.`);
          return;
        }
        setImportedReports((prev) => ({ ...prev, [drawerItem.id]: report }));
        setDrawerTab('scan');
        onNotify(`Loaded Scan report for ${drawerItem.title} from ${file.name}.`);
      } catch {
        onNotify(`Could not parse ${file.name} as JSON.`);
      }
    };
    reader.readAsText(file);
  };

  const handleRunMemberPlanPreview = () => {
    setMemberPlanOpen(true);
    const res = previewCatalogPlan(defaultCliId, selectedItemIds, allStaticData);
    if (res.status === 'captured-ok' && res.operations) {
      setMemberPlanOutput(
        `Pinned /api/catalog/plan capture (HTTP ${res.httpStatus} · ${res.execution}) for ${res.client}:\n` +
          `${res.notice}\n\n` +
          res.operations
            .map(
              (op) =>
                `• ${op.op} ${op.path}${op.executable ? ' [executable]' : ''} (sha256 ${op.from.sha256.slice(0, 12)})`
            )
            .join('\n') +
          (res.references?.length
            ? `\n\nReferences: ${res.references.map((r) => `${r.name} (${r.kind})`).join(', ')}`
            : '')
      );
    } else {
      setMemberPlanOutput(
        `/api/catalog/plan (HTTP ${res.httpStatus} · ${res.status}) for ${res.client}:\n` +
          `• ${res.notice}\n` +
          (mode === 'admin'
            ? `• Whole sources permitted: ${wholeSources.length ? wholeSources.join(', ') : 'none'}\n`
            : '') +
          `• Selected single Catalog items: ${selectedItemIds.length}`
      );
    }
  };

  const handleRunLookup = () => {
    const q = lookupQuery.trim();
    const found = allStaticData.items.find(
      (i) => i.itemId === q || i.id === q || i.contentSha256 === q
    );
    if (!found) {
      setLookupOutput(`No Catalog item matched "${q}". Try superpowers.skill.brainstorming.`);
      return;
    }
    openDrawer(found, 'overview');
    if (mode === 'admin') {
      const plan = previewCatalogPlan('claude-code', [found.id], allStaticData);
      if (plan.status === 'captured-ok' && plan.operations) {
        setLookupOutput(
          `Captured /api/catalog/plan for ${found.itemId} on claude-code (HTTP 200 · preview-only):\n` +
            plan.operations
              .map(
                (op) =>
                  `• ${op.op} ${op.path}${op.executable ? ' [executable]' : ''} · sha256 ${op.from.sha256.slice(0, 12)}`
              )
              .join('\n')
        );
      } else {
        setLookupOutput(
          `${found.title} (${found.itemId}) · ${found.kind} · ${found.frameworkName}\n` +
            `SHA-256: ${found.contentSha256}\n${plan.notice}`
        );
      }
    } else {
      setLookupOutput(
        `${found.title} (${found.itemId}) · ${found.kind} · ${found.frameworkName}\n` +
          `SHA-256: ${found.contentSha256}\nScan: ${found.scanSummary}`
      );
    }
  };

  const allPageSelected =
    pageItems.length > 0 && pageItems.every((i) => selectedSet.has(i.id));

  const handleCopySha = (sha: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(sha).then(
        () => onNotify(`Copied SHA-256 ${shortHash(sha, 12)}.`),
        () => onNotify(`SHA-256: ${shortHash(sha, 16)}`)
      );
    } else {
      onNotify(`SHA-256: ${shortHash(sha, 16)}`);
    }
  };

  const brainstormingItem = useMemo(
    () => items.find((i) => i.scanEvidenceCaptured) ?? null,
    [items]
  );

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Hidden input for uploading Scan JSON reports */}
      <input
        ref={scanFileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            handleUploadScanJson(f);
            e.target.value = '';
          }
        }}
      />

      {/* Quiet, Clean Header */}
      <header className="flex flex-wrap items-end justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span className="text-light-primary dark:text-dark-primary font-medium">
              {mode === 'admin' ? 'Define the policy' : 'Choose your setup'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{roleLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {frameworks.length} sources / {items.length.toLocaleString()} items
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Scan coverage: {scannedCount}/{items.length}
            </span>
            {excludedCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-warning tabular-nums">
                  {excludedCount} excluded by team policy
                </span>
              </>
            )}
          </div>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            From the Catalog
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
          {mode === 'admin' && (
            <button
              type="button"
              onClick={() =>
                memberPlanOpen ? setMemberPlanOpen(false) : handleRunMemberPlanPreview()
              }
              className="px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high whitespace-nowrap shrink-0 cursor-pointer"
            >
              {memberPlanOpen ? 'Hide CLI plan' : 'Preview CLI plan'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setLookupOpen((v) => !v)}
            className="px-3 py-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high whitespace-nowrap shrink-0 cursor-pointer"
          >
            {lookupOpen ? 'Close lookup' : 'Lookup by ID / SHA'}
          </button>
        </div>
      </header>

      {/* Out-of-policy banner for Enterprise User */}
      {mode === 'user' && outOfPolicyItemIds.length > 0 && (
        <section
          id="catalog-review-needed"
          className="rounded-lg bg-warning/10 border border-warning/40 px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md"
        >
          <div className="flex items-center gap-gutter-sm">
            <StateDot tone="attention" />
            <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
              <strong>{outOfPolicyItemIds.length}</strong> previously chosen{' '}
              {outOfPolicyItemIds.length === 1 ? 'item falls' : 'items fall'} outside the active team selection.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            {outOfPolicyItemIds.map((id) => {
              const item = allStaticData.items.find((i) => i.id === id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onToggleItem(id);
                    onNotify(`Removed ${item?.title ?? id} from draft.`);
                  }}
                  className="font-body text-label-sm text-warning hover:underline cursor-pointer"
                >
                  Remove {item?.title ?? id}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Collapsible Admin Member CLI Plan Preview */}
      {mode === 'admin' && memberPlanOpen && memberPlanOutput && (
        <section
          id="catalog-summary"
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm"
        >
          <div className="flex items-center justify-between gap-gutter-md">
            <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              Member CLI plan preview · {wholeSources.length} whole sources, {selectedItemIds.length} single items
            </span>
            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                onClick={handleRunMemberPlanPreview}
                className="font-body text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                Refresh
              </button>
              <button
                type="button"
                onClick={() => setMemberPlanOpen(false)}
                className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
          <pre className="p-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface whitespace-pre-wrap overflow-x-auto">
            {memberPlanOutput}
          </pre>
        </section>
      )}

      {/* Collapsible Route / Document Lookup */}
      {lookupOpen && (
        <section
          id={mode === 'admin' ? 'catalog-route-check' : 'catalog-doc-check'}
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm"
        >
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <input
              type="text"
              value={lookupQuery}
              onChange={(e) => setLookupQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleRunLookup();
              }}
              placeholder="Enter Catalog itemId or SHA-256 (e.g. superpowers.skill.brainstorming)"
              className="flex-1 min-w-[260px] px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface"
            />
            <button
              type="button"
              onClick={handleRunLookup}
              className="px-3 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
            >
              Inspect item
            </button>
          </div>
          {lookupOutput && (
            <pre className="p-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface whitespace-pre-wrap overflow-x-auto">
              {lookupOutput}
            </pre>
          )}
        </section>
      )}

      {/* Waiting on Team Selection (Enterprise User) */}
      {selectionCondition ? (
        <section className="rounded-lg bg-warning/10 border border-warning/40 p-gutter-xl flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <StateDot tone="wait" />
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Waiting on team selection
            </h2>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {selectionCondition}. Open Team policy to read or load offered Catalog sources.
          </p>
          <div>
            <button
              type="button"
              onClick={() => onNavigate('team')}
              className="px-gutter-md py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
            >
              Open Team policy
            </button>
          </div>
        </section>
      ) : (
        /* CLEAN 2-PANE LAYOUT: Left Source Rail (240px) + Wide Main Table */
        <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-gutter-lg items-start">
          {/* LEFT PANE: Quiet Source Navigator */}
          <aside
            id="catalog-whole-sources"
            className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col overflow-hidden lg:sticky lg:top-20"
          >
            <div className="px-3 py-2.5 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
              <div className="flex flex-col">
                <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  Sources ({frameworks.length})
                </span>
                {mode === 'admin' && (
                  <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Check box to permit whole source
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMobileSourcesOpen((o) => !o)}
                className="lg:hidden font-body text-label-sm text-light-primary dark:text-dark-primary cursor-pointer"
              >
                {mobileSourcesOpen ? 'Hide' : 'Show'}
              </button>
            </div>

            <nav
              aria-label="Catalog sources"
              className={`${
                mobileSourcesOpen ? 'flex' : 'hidden lg:flex'
              } flex-col max-h-[calc(100vh-200px)] overflow-y-auto p-1.5 gap-2`}
            >
              <button
                type="button"
                onClick={() => setActiveFrameworkId('all')}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-left transition-colors cursor-pointer ${
                  activeFrameworkId === 'all'
                    ? 'bg-light-primary-container/45 dark:bg-dark-secondary-container/70 text-light-on-surface dark:text-dark-on-surface font-medium'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <span className="font-body text-body-sm truncate">All sources</span>
                <span className="font-mono text-label-sm tabular-nums opacity-80">
                  {items.length}
                </span>
              </button>

              {frameworksByCategory.map((group) => (
                <div
                  key={group.key}
                  className="flex flex-col gap-0.5 pt-1.5 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50"
                >
                  <span className="px-2.5 py-0.5 font-body text-[11px] font-medium text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80">
                    {group.title}
                  </span>
                  {group.list.map((fw) => {
                    const isActive = activeFrameworkId === fw.id;
                    const isWhole = wholeSet.has(fw.name);
                    const isLimited = limitedSet.has(fw.name);
                    const pickedInFw = selectedCountByFramework.get(fw.id) ?? 0;
                    const scannedInFw = scannedCountByFramework.get(fw.id) ?? 0;

                    return (
                      <div
                        key={fw.id}
                        className={`flex items-center gap-1.5 px-2 py-1.5 rounded-md transition-colors ${
                          isActive
                            ? 'bg-light-primary-container/45 dark:bg-dark-secondary-container/70 text-light-on-surface dark:text-dark-on-surface'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                        }`}
                      >
                        {mode === 'admin' && onToggleWholeSource && (
                          <input
                            type="checkbox"
                            aria-label={`Permit whole source ${fw.name}`}
                            title={`Permit whole source: ${fw.name}`}
                            checked={isWhole}
                            onChange={() => onToggleWholeSource(fw.name)}
                            className="accent-light-primary dark:accent-dark-primary cursor-pointer shrink-0"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setActiveFrameworkId(fw.id);
                            setMobileSourcesOpen(false);
                          }}
                          className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left cursor-pointer"
                        >
                          <div className="flex flex-col min-w-0">
                            <span
                              className={`font-body text-body-sm truncate ${
                                isActive || isWhole
                                  ? 'font-medium text-light-on-surface dark:text-dark-on-surface'
                                  : ''
                              }`}
                            >
                              {fw.name}
                            </span>
                            {(pickedInFw > 0 || scannedInFw > 0 || isLimited) && (
                              <span className="font-body text-[11px] leading-tight truncate text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {pickedInFw > 0 && (
                                  <span className="text-light-primary dark:text-dark-primary">
                                    {pickedInFw} picked
                                  </span>
                                )}
                                {pickedInFw > 0 && scannedInFw > 0 ? ' · ' : ''}
                                {scannedInFw > 0 && (
                                  <span className="text-light-error dark:text-dark-error">
                                    {scannedInFw} scan alert
                                  </span>
                                )}
                                {(pickedInFw > 0 || scannedInFw > 0) && isLimited ? ' · ' : ''}
                                {isLimited ? 'narrowed' : ''}
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-label-sm tabular-nums shrink-0 opacity-75">
                            {fw.itemCount}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))}
            </nav>
          </aside>

          {/* RIGHT PANE: Wide, Airy Main Table Workspace */}
          <section
            id={mode === 'admin' ? 'catalog-single-items' : 'catalog-browse'}
            className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col min-w-0 overflow-hidden"
          >
            {/* Active Source Context Bar (only when filtered to 1 source) */}
            {activeFramework && (
              <div className="px-gutter-lg py-gutter-md bg-light-surface-container/70 dark:bg-dark-surface-container/70 border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveFrameworkId('all')}
                      className="font-body text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                    >
                      All sources
                    </button>
                    <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      /
                    </span>
                    <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {activeFramework.name}
                    </h2>
                    <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      v{activeFramework.version} · {activeFramework.itemCount} items
                    </span>
                  </div>
                  {activeFramework.sourceRepository && (
                    <a
                      href={activeFramework.sourceRepository}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary hover:underline truncate"
                    >
                      {activeFramework.sourceRepository}
                      {activeFramework.sourceCommit ? ` @ ${activeFramework.sourceCommit.slice(0, 10)}` : ''}
                    </a>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
                  {filteredItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const allSelectedInView = filteredItems.every((i) => selectedSet.has(i.id));
                        onBatchSelectItems(
                          filteredItems.map((i) => i.id),
                          allSelectedInView ? 'remove' : 'add'
                        );
                        onNotify(
                          allSelectedInView
                            ? `Cleared ${filteredItems.length} items in ${activeFramework.name}.`
                            : `Selected ${filteredItems.length} items in ${activeFramework.name}.`
                        );
                      }}
                      className="px-2.5 py-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high whitespace-nowrap cursor-pointer"
                    >
                      {filteredItems.every((i) => selectedSet.has(i.id))
                        ? `Clear ${filteredItems.length} shown`
                        : `Select all ${filteredItems.length}`}
                    </button>
                  )}
                  {mode === 'admin' && onToggleWholeSource && (
                    <button
                      type="button"
                      onClick={() => onToggleWholeSource(activeFramework.name)}
                      className={`px-3 py-1.5 rounded-md border font-body text-label-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        wholeSet.has(activeFramework.name)
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary dark:border-dark-primary'
                          : 'border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                      }`}
                    >
                      {wholeSet.has(activeFramework.name)
                        ? 'Whole source permitted'
                        : 'Permit whole source'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Single Clean Toolbar Row */}
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center gap-gutter-sm">
              {/* Search */}
              <input
                ref={searchInputRef}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${activeFramework ? activeFramework.name : `${items.length} items`}… ( / )`}
                className="flex-1 min-w-[200px] px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />

              {/* Clean Segmented Quick Slice */}
              <div className="inline-flex rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high p-0.5 border border-light-outline-variant dark:border-dark-outline-variant shrink-0">
                {(
                  [
                    ['all', 'All'],
                    ['selected', `Selected (${selectedItemIds.length})`],
                    ['scanned', `Scanned (${scannedCount})`],
                    ['inputs', `Inputs (${inputsCount})`],
                  ] as const
                ).map(([sliceId, label]) => (
                  <button
                    key={sliceId}
                    type="button"
                    onClick={() => setQuickSlice(sliceId)}
                    className={`px-2.5 py-1 rounded font-body text-label-sm whitespace-nowrap cursor-pointer transition-colors tabular-nums ${
                      quickSlice === sliceId
                        ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface font-medium'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Kind select */}
              <select
                aria-label="Filter by kind"
                value={activeKind}
                onChange={(e) => setActiveKind(e.target.value as 'all' | CatalogKind)}
                className="px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
              >
                {KIND_OPTIONS.map((opt) => {
                  const count = kindCounts[opt.id] ?? 0;
                  if (opt.id !== 'all' && count === 0 && activeKind !== opt.id) return null;
                  return (
                    <option key={opt.id} value={opt.id}>
                      {opt.label} ({count})
                    </option>
                  );
                })}
              </select>

              {/* Sort select */}
              <select
                aria-label="Sort items"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="px-2.5 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-md text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="scan-first">Sort: Scanned &amp; selected first</option>
                <option value="selected-first">Sort: Selected first</option>
                <option value="title-asc">Sort: Title A–Z</option>
                <option value="framework">Sort: Source</option>
                <option value="default">Sort: Catalog order</option>
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="font-body text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer whitespace-nowrap px-1"
                >
                  Reset
                </button>
              )}
            </div>

            {/* Clean Data Table */}
            {filteredItems.length === 0 ? (
              <div className="p-gutter-xl flex flex-col items-center justify-center text-center gap-gutter-sm">
                <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  No Catalog items match these filters
                </p>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="px-3 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container/40 dark:bg-dark-surface-container/40">
                        <th className="py-2.5 pl-4 pr-2 w-10">
                          <input
                            type="checkbox"
                            aria-label="Select all items on this page"
                            checked={allPageSelected}
                            onChange={() =>
                              onBatchSelectItems(
                                pageItems.map((i) => i.id),
                                allPageSelected ? 'remove' : 'add'
                              )
                            }
                            className="accent-light-primary dark:accent-dark-primary cursor-pointer"
                          />
                        </th>
                        <th className="py-2.5 px-2 font-body text-label-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Item
                        </th>
                        {activeFrameworkId === 'all' && (
                          <th className="py-2.5 px-3 font-body text-label-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hidden md:table-cell w-44">
                            Source
                          </th>
                        )}
                        <th className="py-2.5 px-3 font-body text-label-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant w-24">
                          Kind
                        </th>
                        <th className="py-2.5 pl-3 pr-4 font-body text-label-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant text-right w-52">
                          Scan result
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant/45 dark:divide-dark-outline-variant/45">
                      {pageItems.map((item) => {
                        const checked = selectedSet.has(item.id);
                        const isOpen = drawerItemId === item.id;
                        const coveredByWhole = mode === 'admin' && wholeSet.has(item.frameworkName);
                        const inputCount = item.inputDefinitions?.length ?? 0;
                        const report = getScanReport(item);
                        const highCount = report
                          ? report.findings.filter((f) => f.severity === 'high').length
                          : 0;
                        const medCount = report
                          ? report.findings.filter((f) => f.severity === 'medium').length
                          : 0;
                        const lowCount = report
                          ? report.findings.filter((f) => f.severity === 'low').length
                          : 0;

                        return (
                          <tr
                            key={item.id}
                            onClick={() => openDrawer(item, 'overview')}
                            className={`cursor-pointer transition-colors ${
                              isOpen
                                ? 'bg-light-primary-container/25 dark:bg-dark-secondary-container/45'
                                : checked
                                  ? 'bg-light-primary-container/10 dark:bg-dark-secondary-container/15 hover:bg-light-primary-container/18 dark:hover:bg-dark-secondary-container/30'
                                  : 'hover:bg-light-surface-container/70 dark:hover:bg-dark-surface-container/70'
                            }`}
                          >
                            <td
                              className="py-2.5 pl-4 pr-2 align-middle"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                aria-label={`Select ${item.title}`}
                                checked={checked}
                                onChange={() => onToggleItem(item.id)}
                                className="accent-light-primary dark:accent-dark-primary cursor-pointer"
                              />
                            </td>

                            <td className="py-2.5 px-2 min-w-0 align-middle">
                              <div className="flex flex-col min-w-0">
                                <div className="flex items-baseline gap-2 min-w-0">
                                  <span className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                                    {item.title}
                                  </span>
                                  {coveredByWhole && (
                                    <span className="font-body text-label-sm text-success shrink-0">
                                      · Whole source
                                    </span>
                                  )}
                                  {inputCount > 0 && (
                                    <span className="font-mono text-label-sm text-light-primary dark:text-dark-primary shrink-0">
                                      · {inputCount} {inputCount === 1 ? 'input' : 'inputs'}
                                    </span>
                                  )}
                                </div>
                                <span className="font-mono text-label-sm text-light-on-surface-variant/85 dark:text-dark-on-surface-variant/85 truncate">
                                  {item.itemId}
                                </span>
                              </div>
                            </td>

                            {activeFrameworkId === 'all' && (
                              <td className="py-2.5 px-3 whitespace-nowrap hidden md:table-cell align-middle">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveFrameworkId(item.framework);
                                  }}
                                  className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary hover:underline cursor-pointer"
                                >
                                  {item.frameworkName}
                                </button>
                              </td>
                            )}

                            <td className="py-2.5 px-3 whitespace-nowrap align-middle">
                              <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {item.kind}
                              </span>
                            </td>

                            <td
                              className="py-2.5 pl-3 pr-4 whitespace-nowrap text-right align-middle"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {report ? (
                                <button
                                  type="button"
                                  onClick={() => openDrawer(item, 'scan')}
                                  className="inline-flex flex-col items-end cursor-pointer group"
                                  title="Open full Scan report"
                                >
                                  <span className="font-body text-label-sm font-semibold text-light-error dark:text-dark-error group-hover:underline tabular-nums">
                                    {report.label}
                                    {report.score !== null ? ` · ${report.score}/100` : ''}
                                  </span>
                                  <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                    {highCount}H · {medCount}M · {lowCount}L · View report
                                  </span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openDrawer(item, 'scan')}
                                  className="font-mono text-label-sm text-light-on-surface-variant/50 dark:text-dark-on-surface-variant/50 hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
                                  title="No Scan report supplied in WS2 r8 — click for details or to load JSON"
                                >
                                  —
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Clean Pagination Bar */}
                <div className="px-gutter-lg py-2.5 border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container/30 dark:bg-dark-surface-container/30 flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-md font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    <span>
                      {pageStart + 1}–{Math.min(pageStart + pageSize, filteredItems.length)} of{' '}
                      {filteredItems.length.toLocaleString()}
                    </span>
                    <label className="flex items-center gap-1.5">
                      <span>Rows:</span>
                      <select
                        value={pageSize}
                        onChange={(e) => setPageSize(Number(e.target.value))}
                        className="px-1.5 py-0.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm text-light-on-surface dark:text-dark-on-surface"
                      >
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                        <option value={100}>100</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm text-light-on-surface dark:text-dark-on-surface disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      Prev
                    </button>
                    <span className="px-2 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm text-light-on-surface dark:text-dark-on-surface disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* =================================================================== */}
      {/* SLIDE-OVER INSPECTOR & ACTIONABLE SCAN REPORT DRAWER (480px)        */}
      {/* =================================================================== */}
      {drawerItem && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/40"
          onClick={() => setDrawerItemId(null)}
        >
          <aside
            role="dialog"
            aria-label={`Inspect ${drawerItem.title}`}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[500px] h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-l border-light-outline-variant dark:border-dark-outline-variant shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Drawer Header */}
            <div className="px-gutter-xl py-gutter-lg border-b border-light-outline-variant dark:border-dark-outline-variant flex items-start justify-between gap-gutter-md">
              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="flex items-center gap-2 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span>{drawerItem.frameworkName}</span>
                  <span aria-hidden="true">/</span>
                  <span>{drawerItem.kind}</span>
                  <span aria-hidden="true">·</span>
                  <span>v{drawerItem.version}</span>
                </div>
                <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface break-words">
                  {drawerItem.title}
                </h2>
                <p className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
                  {drawerItem.itemId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerItemId(null)}
                aria-label="Close inspector"
                className="px-2 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer shrink-0"
              >
                Close
              </button>
            </div>

            {/* Action Bar & Tabs */}
            <div className="px-gutter-xl pt-gutter-md pb-0 border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => onToggleItem(drawerItem.id)}
                  className={`flex-1 px-3 py-2 rounded-md font-body text-label-md font-medium cursor-pointer transition-colors whitespace-nowrap ${
                    selectedSet.has(drawerItem.id)
                      ? 'border border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                      : 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-90'
                  }`}
                >
                  {selectedSet.has(drawerItem.id)
                    ? 'Remove from selection'
                    : mode === 'admin'
                      ? 'Include single item'
                      : 'Add for every Tool'}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopySha(drawerItem.contentSha256)}
                  className="px-3 py-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer whitespace-nowrap"
                >
                  Copy SHA
                </button>
              </div>

              <div className="flex items-center gap-gutter-lg">
                {(
                  [
                    ['overview', 'Overview'],
                    [
                      'scan',
                      drawerScanReport
                        ? `Scan report (${drawerScanReport.findings.length})`
                        : 'Scan report',
                    ],
                    ['plan', 'Plan route'],
                  ] as const
                ).map(([tabId, label]) => (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => {
                      setDrawerTab(tabId);
                      if (tabId === 'plan') {
                        const res = previewCatalogPlan(defaultCliId, [drawerItem.id], allStaticData);
                        setDrawerPlan({ itemId: drawerItem.id, result: res });
                      }
                    }}
                    className={`pb-2.5 font-body text-label-md border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                      drawerTab === tabId
                        ? 'border-light-primary dark:border-dark-primary text-light-on-surface dark:text-dark-on-surface font-medium'
                        : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Drawer Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-gutter-xl flex flex-col gap-gutter-lg">
              {drawerTab === 'overview' && (
                <>
                  {mode === 'admin' && wholeSet.has(drawerItem.frameworkName) && (
                    <p className="font-body text-body-sm text-success">
                      Covered by whole-source Permit rule for {drawerItem.frameworkName}.
                    </p>
                  )}

                  <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface leading-relaxed">
                    {drawerItem.description}
                  </p>

                  {/* Quick Scan Summary Callout in Overview */}
                  <div className="p-gutter-md rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-md">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Scan verdict
                      </span>
                      {drawerScanReport ? (
                        <span className="font-title text-title-sm text-light-error dark:text-dark-error tabular-nums">
                          {drawerScanReport.label} · Score {drawerScanReport.score}/100 ({drawerScanReport.findings.length} findings)
                        </span>
                      ) : (
                        <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                          No Scan report supplied in WS2 r8
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setDrawerTab('scan')}
                      className="font-body text-label-sm font-medium text-light-primary dark:text-dark-primary hover:underline cursor-pointer shrink-0"
                    >
                      {drawerScanReport ? 'View findings →' : 'Details →'}
                    </button>
                  </div>

                  {/* Metadata */}
                  <dl className="grid grid-cols-2 gap-gutter-md pt-gutter-md border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-body-sm">
                    <div className="col-span-2">
                      <dt className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Content SHA-256
                      </dt>
                      <dd className="font-mono text-label-sm text-light-on-surface dark:text-dark-on-surface break-all mt-0.5">
                        {drawerItem.contentSha256}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Supported CLI profiles
                      </dt>
                      <dd className="font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface tabular-nums mt-0.5">
                        {drawerItem.clients.length} profiles
                      </dd>
                    </div>
                    <div>
                      <dt className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Description length
                      </dt>
                      <dd className="font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface tabular-nums mt-0.5">
                        {drawerItem.bytes.toLocaleString()} bytes
                      </dd>
                    </div>
                  </dl>

                  {/* Configurable Inputs */}
                  {drawerItem.inputDefinitions && drawerItem.inputDefinitions.length > 0 && (
                    <div className="flex flex-col gap-gutter-sm pt-gutter-md border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                      <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                        Configurable inputs ({drawerItem.inputDefinitions.length})
                      </h3>
                      <div className="flex flex-col divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50">
                        {drawerItem.inputDefinitions.map((inp) => (
                          <div key={inp.name} className="py-2 flex flex-col gap-0.5">
                            <div className="flex items-center justify-between gap-2 font-mono text-label-sm">
                              <span className="text-light-on-surface dark:text-dark-on-surface font-medium">
                                {inp.name}
                              </span>
                              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {[inp.required ? 'required' : 'optional', inp.secret ? 'secret' : null]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            </div>
                            {inp.description && (
                              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {inp.description}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* MCP / Upstream Installer */}
                  {(drawerItem.mcpItem ||
                    (drawerItem.upstreamInstaller && drawerItem.upstreamInstaller.length > 0)) && (
                    <div className="flex flex-col gap-1 pt-gutter-md border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                      <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                        Setup &amp; MCP metadata
                      </h3>
                      {drawerItem.mcpItem && (
                        <p className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          mcpItem: {drawerItem.mcpItem}
                        </p>
                      )}
                      {drawerItem.upstreamInstaller && drawerItem.upstreamInstaller.length > 0 && (
                        <p className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
                          installer: {drawerItem.upstreamInstaller.join(' ')}
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* ============================================================= */}
              {/* TAB 2: ACTIONABLE SCAN REPORT                                 */}
              {/* ============================================================= */}
              {drawerTab === 'scan' && (
                <>
                  {!drawerScanReport ? (
                    <div className="flex flex-col gap-gutter-md">
                      <div className="p-gutter-lg rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
                        <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                          No Scan report supplied for this item
                        </h3>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                          This workspace runs against the pinned WS2 r8 capture without a live Scan API connection. Only{' '}
                          <span className="font-mono text-light-on-surface dark:text-dark-on-surface">
                            superpowers.skill.brainstorming
                          </span>{' '}
                          includes a captured Scan bundle in WS2 r8; the remaining 989 items have{' '}
                          <span className="font-mono">not-supplied</span> status and are never fabricated.
                        </p>
                        <div className="flex flex-wrap items-center gap-gutter-sm pt-2">
                          <button
                            type="button"
                            onClick={() => scanFileInputRef.current?.click()}
                            className="px-3 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
                          >
                            Load Scan JSON file
                          </button>
                          {brainstormingItem && (
                            <button
                              type="button"
                              onClick={() => openDrawer(brainstormingItem, 'scan')}
                              className="px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                            >
                              View captured Scan report
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    (() => {
                      const highCount = drawerScanReport.findings.filter((f) => f.severity === 'high').length;
                      const medCount = drawerScanReport.findings.filter((f) => f.severity === 'medium').length;
                      const lowCount = drawerScanReport.findings.filter((f) => f.severity === 'low').length;
                      const visibleFindings =
                        severityFilter === 'all'
                          ? drawerScanReport.findings
                          : drawerScanReport.findings.filter((f) => f.severity === severityFilter);

                      return (
                        <div className="flex flex-col gap-gutter-lg">
                          {/* Verdict & Score Header */}
                          <div className="p-gutter-lg rounded-md bg-light-error-container/35 dark:bg-dark-error-container/35 border border-light-error/50 dark:border-dark-error/50 flex flex-col gap-gutter-sm">
                            <div className="flex items-baseline justify-between gap-gutter-md">
                              <span className="font-title text-title-lg text-light-error dark:text-dark-error">
                                {drawerScanReport.label}
                              </span>
                              {drawerScanReport.score !== null && (
                                <span className="font-mono text-title-lg font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                                  {drawerScanReport.score} / 100
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              <span>Coverage: <strong className="text-light-on-surface dark:text-dark-on-surface">{drawerScanReport.coverage}</strong></span>
                              <span aria-hidden="true">·</span>
                              <span>Signature: <strong className="text-light-on-surface dark:text-dark-on-surface">{drawerScanReport.authentication}</strong></span>
                              {drawerScanReport.signerIdentity && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono">{drawerScanReport.signerIdentity}</span>
                                </>
                              )}
                              {drawerScanReport.signedAt && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">{drawerScanReport.signedAt}</span>
                                </>
                              )}
                            </div>

                            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              Applicability ({drawerScanReport.applicabilityStatus}): {drawerScanReport.applicabilityReason}
                            </p>
                          </div>

                          {/* Scanner Tools Breakdown */}
                          {drawerScanReport.tools.length > 0 && (
                            <div className="flex flex-col gap-1.5">
                              <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                                Scanners ({drawerScanReport.filesCount} files scanned)
                              </h3>
                              <table className="w-full text-left border-collapse text-body-sm">
                                <thead>
                                  <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                    <th className="py-1.5 font-medium">Tool</th>
                                    <th className="py-1.5 font-medium">Result</th>
                                    <th className="py-1.5 font-medium text-right">H / M / L</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50">
                                  {drawerScanReport.tools.map((t) => (
                                    <tr key={t.tool}>
                                      <td className="py-1.5 font-mono text-label-sm text-light-on-surface dark:text-dark-on-surface">
                                        {t.tool}{' '}
                                        <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                          {t.version}
                                        </span>
                                      </td>
                                      <td
                                        className={`py-1.5 font-mono text-label-sm font-medium ${
                                          t.result === 'fail'
                                            ? 'text-light-error dark:text-dark-error'
                                            : t.result === 'warn'
                                              ? 'text-warning'
                                              : 'text-success'
                                        }`}
                                      >
                                        {t.result}
                                      </td>
                                      <td className="py-1.5 font-mono text-label-sm text-right tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                        {t.high} / {t.medium} / {t.low}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}

                          {/* Filterable Findings List */}
                          <div className="flex flex-col gap-gutter-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                                Findings ({drawerScanReport.findings.length})
                              </h3>
                              <div className="inline-flex rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high p-0.5 border border-light-outline-variant dark:border-dark-outline-variant">
                                {(
                                  [
                                    ['all', `All ${drawerScanReport.findings.length}`],
                                    ['high', `High ${highCount}`],
                                    ['medium', `Med ${medCount}`],
                                    ['low', `Low ${lowCount}`],
                                  ] as const
                                ).map(([sev, label]) => (
                                  <button
                                    key={sev}
                                    type="button"
                                    onClick={() => setSeverityFilter(sev)}
                                    className={`px-2 py-0.5 rounded font-body text-label-sm whitespace-nowrap cursor-pointer tabular-nums ${
                                      severityFilter === sev
                                        ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface font-medium'
                                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                                    }`}
                                  >
                                    {label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 border-t border-light-outline-variant dark:border-dark-outline-variant">
                              {visibleFindings.map((f) => (
                                <div key={f.id} className="py-3 flex flex-col gap-1">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 font-mono text-label-sm">
                                      <span
                                        className={`font-semibold uppercase ${
                                          f.severity === 'high'
                                            ? 'text-light-error dark:text-dark-error'
                                            : f.severity === 'medium'
                                              ? 'text-warning'
                                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                                        }`}
                                      >
                                        {f.severity}
                                      </span>
                                      <span className="text-light-on-surface dark:text-dark-on-surface font-medium">
                                        {f.ruleId ?? f.title}
                                      </span>
                                      {f.tool && (
                                        <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                          · {f.tool}
                                        </span>
                                      )}
                                    </div>
                                    {f.confidence && (
                                      <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                        {f.confidence} conf
                                      </span>
                                    )}
                                  </div>
                                  {f.path && (
                                    <span className="font-mono text-label-sm text-light-primary dark:text-dark-primary">
                                      {f.path}
                                      {f.line ? `:${f.line}` : ''}
                                    </span>
                                  )}
                                  <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface leading-snug">
                                    {f.detail}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Coverage Gaps */}
                          {drawerScanReport.notAnalysed.length > 0 && (
                            <div className="pt-gutter-sm border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-col gap-1">
                              <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                                Not analysed ({drawerScanReport.notAnalysed.length})
                              </span>
                              {drawerScanReport.notAnalysed.map((na) => (
                                <span
                                  key={na.path}
                                  className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                                >
                                  {na.path} {na.secretsChecked ? '· secrets checked' : ''}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Footer actions */}
                          <div className="pt-gutter-sm border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setDrawerItemId(null);
                                onNavigate('evidence');
                              }}
                              className="font-body text-label-md font-medium text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                            >
                              Open full Scan evidence &amp; dispositions →
                            </button>
                            <button
                              type="button"
                              onClick={() => scanFileInputRef.current?.click()}
                              className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline cursor-pointer"
                            >
                              Replace with JSON
                            </button>
                          </div>
                        </div>
                      );
                    })()
                  )}
                </>
              )}

              {/* ============================================================= */}
              {/* TAB 3: PLAN ROUTE                                             */}
              {/* ============================================================= */}
              {drawerTab === 'plan' && (
                <div className="flex flex-col gap-gutter-md">
                  {drawerPlan && drawerPlan.itemId === drawerItem.id ? (
                    <>
                      <div className="flex items-center justify-between gap-2 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <span>Target CLI: {drawerPlan.result.client}</span>
                        <span>HTTP {drawerPlan.result.httpStatus} · {drawerPlan.result.status}</span>
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                        {drawerPlan.result.notice}
                      </p>
                      {drawerPlan.result.status === 'captured-ok' &&
                        drawerPlan.result.operations && (
                          <div className="flex flex-col gap-1.5">
                            <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                              Captured preview writes ({drawerPlan.result.operations.length} files)
                            </span>
                            <ul className="flex flex-col divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50 border border-light-outline-variant dark:border-dark-outline-variant rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest">
                              {drawerPlan.result.operations.map((op) => (
                                <li
                                  key={op.path}
                                  className="px-3 py-2 flex items-center justify-between gap-2 font-mono text-label-sm"
                                >
                                  <span className="text-light-on-surface dark:text-dark-on-surface truncate">
                                    {op.op} {op.path}
                                  </span>
                                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                                    {op.from.sha256.slice(0, 10)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                    </>
                  ) : (
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Loading plan preview…
                    </p>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
