import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CatalogCategory,
  CatalogItem,
  CatalogScanFinding,
  FrameworkInfo,
  PINNED_WS2_R8,
  PlaceId,
  RoleId,
  WorkbenchStaticData,
} from '../types/workbench';
import {
  CATEGORY_LABELS,
  CatalogPlanPreviewResult,
  downloadJsonFile,
  previewCatalogPlan,
  shortHash,
  shortRevision,
} from '../utils/workbenchLogic';
import { Icon, InfoHint, StateDot, Tooltip } from './UiPrimitives';

type CatalogKind = CatalogItem['kind'];
type SortOption = 'scan-first' | 'selected-first' | 'default' | 'title-asc' | 'framework';
type QuickSlice = 'all' | 'selected' | 'inputs';
type ScanBucket = 'all' | 'scanned' | 'stop' | 'caution' | 'safe' | 'not-supplied';
type DrawerTab = 'overview' | 'scan' | 'plan';
type SeverityFilter = 'all' | 'high' | 'medium' | 'low';

interface LoadedScanReport {
  acquisition: string;
  acquisitionStatus: string;
  liveAdvisoriesAvailable: boolean;
  score: number | null;
  label: string;
  coverage: string;
  reason?: string;
  scanner?: string;
  routing?: string;
  scannedAt?: string;
  scanKey?: string;
  authentication: string;
  verificationStatus?: string;
  signerIdentity?: string;
  signerSubject?: string;
  signedAt?: string;
  withdrawn?: boolean;
  bundleSha256?: string;
  applicabilityStatus: string;
  applicabilityReason: string;
  filesCount: number;
  tools: Array<{
    tool: string;
    version: string;
    mode: string;
    result: string;
    high: number;
    medium: number;
    low: number;
  }>;
  notAnalysed: Array<{ path: string; secretsChecked?: boolean }>;
  findings: CatalogScanFinding[];
  sourceLabel: string;
  isImported: boolean;
  rawPayload: unknown;
}

const KIND_OPTIONS: Array<{ id: 'all' | CatalogKind; label: string; hint: string }> = [
  { id: 'all', label: 'All', hint: 'Every Catalog item type in this scope' },
  { id: 'skill', label: 'Skills', hint: 'Reusable task workflows and prompts' },
  { id: 'rule', label: 'Rules', hint: 'Persistent coding or safety rules' },
  { id: 'agent', label: 'Agents', hint: 'Specialized sub-agent definitions' },
  { id: 'hook', label: 'Hooks', hint: 'Lifecycle scripts triggered by the CLI' },
  { id: 'mcp', label: 'MCP', hint: 'Model Context Protocol server configs' },
  { id: 'ai-setup', label: 'AI setups', hint: 'Tool installer recipes that pair with an MCP server' },
  { id: 'command', label: 'Commands', hint: 'Slash command templates' },
  { id: 'document', label: 'Docs', hint: 'Reference guides and documentation' },
];

const KIND_META: Record<
  CatalogKind,
  { icon: string; colorClass: string; shortLabel: string; hint: string }
> = {
  skill: {
    icon: 'kind_skill',
    colorClass: 'text-light-primary dark:text-dark-primary',
    shortLabel: 'skill',
    hint: 'Reusable workflow skill installed into the CLI skills directory.',
  },
  rule: {
    icon: 'kind_rule',
    colorClass: 'text-rose-600 dark:text-rose-400',
    shortLabel: 'rule',
    hint: 'Persistent rule file guiding model behavior in the workspace.',
  },
  agent: {
    icon: 'kind_agent',
    colorClass: 'text-sky-600 dark:text-sky-400',
    shortLabel: 'agent',
    hint: 'Specialized sub-agent definition.',
  },
  hook: {
    icon: 'kind_hook',
    colorClass: 'text-warning',
    shortLabel: 'hook',
    hint: 'Lifecycle hook script run by the CLI.',
  },
  mcp: {
    icon: 'kind_mcp',
    colorClass: 'text-success',
    shortLabel: 'mcp',
    hint: 'Model Context Protocol server configuration (requires MCP permission in Enterprise setups).',
  },
  command: {
    icon: 'kind_command',
    colorClass: 'text-orange-600 dark:text-orange-400',
    shortLabel: 'command',
    hint: 'Slash command template.',
  },
  'ai-setup': {
    icon: 'kind_ai_setup',
    colorClass: 'text-fuchsia-600 dark:text-fuchsia-400',
    shortLabel: 'ai-setup',
    hint: 'Upstream installer recipe that sets up a local tool and links to its paired MCP server item.',
  },
  document: {
    icon: 'kind_document',
    colorClass: 'text-cyan-600 dark:text-cyan-400',
    shortLabel: 'document',
    hint: 'Reference guide or documentation artifact.',
  },
};

const FRAMEWORK_COLOR_PALETTE: ReadonlyArray<{ text: string; dot: string }> = [
  { text: 'text-indigo-700 dark:text-indigo-300', dot: 'bg-indigo-500 dark:bg-indigo-400' },
  { text: 'text-emerald-700 dark:text-emerald-300', dot: 'bg-emerald-500 dark:bg-emerald-400' },
  { text: 'text-amber-700 dark:text-amber-300', dot: 'bg-amber-500 dark:bg-amber-400' },
  { text: 'text-rose-700 dark:text-rose-300', dot: 'bg-rose-500 dark:bg-rose-400' },
  { text: 'text-sky-700 dark:text-sky-300', dot: 'bg-sky-500 dark:bg-sky-400' },
  { text: 'text-violet-700 dark:text-violet-300', dot: 'bg-violet-500 dark:bg-violet-400' },
  { text: 'text-teal-700 dark:text-teal-300', dot: 'bg-teal-500 dark:bg-teal-400' },
  { text: 'text-orange-700 dark:text-orange-300', dot: 'bg-orange-500 dark:bg-orange-400' },
  { text: 'text-fuchsia-700 dark:text-fuchsia-300', dot: 'bg-fuchsia-500 dark:bg-fuchsia-400' },
  { text: 'text-cyan-700 dark:text-cyan-300', dot: 'bg-cyan-500 dark:bg-cyan-400' },
  { text: 'text-lime-700 dark:text-lime-300', dot: 'bg-lime-500 dark:bg-lime-400' },
  { text: 'text-pink-700 dark:text-pink-300', dot: 'bg-pink-500 dark:bg-pink-400' },
  { text: 'text-blue-700 dark:text-blue-300', dot: 'bg-blue-500 dark:bg-blue-400' },
  { text: 'text-purple-700 dark:text-purple-300', dot: 'bg-purple-500 dark:bg-purple-400' },
  { text: 'text-red-700 dark:text-red-300', dot: 'bg-red-500 dark:bg-red-400' },
  { text: 'text-yellow-700 dark:text-yellow-300', dot: 'bg-yellow-500 dark:bg-yellow-400' },
  { text: 'text-green-700 dark:text-green-300', dot: 'bg-green-500 dark:bg-green-400' },
  { text: 'text-slate-600 dark:text-slate-300', dot: 'bg-slate-500 dark:bg-slate-400' },
  { text: 'text-indigo-600 dark:text-indigo-400', dot: 'bg-indigo-600 dark:bg-indigo-300' },
  { text: 'text-teal-600 dark:text-teal-400', dot: 'bg-teal-600 dark:bg-teal-300' },
];

const DEFAULT_FRAMEWORK_COLOR = FRAMEWORK_COLOR_PALETTE[0];

function getPageNumbers(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: Array<number | 'ellipsis'> = [1];
  if (current > 3) pages.push('ellipsis');
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (current < total - 2) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

type VerdictTone = 'stop' | 'caution' | 'safe' | 'unknown';

function classifyVerdict(report: LoadedScanReport): VerdictTone {
  const upper = report.label.trim().toUpperCase();
  if (
    upper.includes('DO NOT INSTALL') ||
    upper.includes('UNSAFE') ||
    upper.includes('STOP') ||
    upper.includes('BLOCK') ||
    upper.includes('FAIL')
  ) {
    return 'stop';
  }
  if (
    upper.includes('CAUTION') ||
    upper.includes('WARN') ||
    upper.includes('REVIEW')
  ) {
    return 'caution';
  }
  if (upper.includes('SAFE') || upper.includes('PASS') || upper.includes('CLEAN')) {
    // SCAN-010: producer stores partial SAFE as CAUTION; never mark partial as clean green
    return report.coverage.toLowerCase() === 'complete' ? 'safe' : 'caution';
  }
  return 'unknown';
}

function getVerdictVisual(tone: VerdictTone): {
  icon: string;
  textClass: string;
  panelClass: string;
  shortLabel: string;
} {
  if (tone === 'stop') {
    return {
      icon: 'wb:stop',
      textClass: 'text-light-error dark:text-dark-error',
      panelClass:
        'bg-light-error-container/30 dark:bg-dark-error-container/30 border-light-error/50 dark:border-dark-error/50',
      shortLabel: 'stop',
    };
  }
  if (tone === 'caution') {
    return {
      icon: 'wb:caution',
      textClass: 'text-warning',
      panelClass: 'bg-warning/10 border-warning/45',
      shortLabel: 'caution',
    };
  }
  if (tone === 'safe') {
    return {
      icon: 'check_circle',
      textClass: 'text-success',
      panelClass: 'bg-success-container/35 border-success/45',
      shortLabel: 'safe',
    };
  }
  return {
    icon: 'wb:unknown',
    textClass: 'text-light-on-surface-variant dark:text-dark-on-surface-variant',
    panelClass:
      'bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant',
    shortLabel: 'assessed',
  };
}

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
    acquisition: ev.acquisition,
    acquisitionStatus: ev.status,
    liveAdvisoriesAvailable: Boolean(ev.liveAdvisoriesAvailable),
    score: summary.score,
    label: summary.label,
    coverage: summary.coverage,
    reason: summary.reason,
    scanner: summary.scanner,
    routing: summary.routing,
    scannedAt: summary.scannedAt,
    scanKey: summary.scanKey,
    authentication: ev.authentication,
    verificationStatus: ev.verification.status,
    signerIdentity: ev.verification.signer.identity,
    signerSubject: ev.verification.signer.subject,
    signedAt: ev.verification.signedAt?.[0]?.slice(0, 10),
    withdrawn: ev.verification.withdrawn,
    bundleSha256: ev.verification.bundleSha256,
    applicabilityStatus: ev.applicability.status,
    applicabilityReason: ev.applicability.reason,
    filesCount: summary.files.length,
    tools: summary.tools.map((t) => ({
      tool: t.tool,
      version: t.version.split('+')[0],
      mode: (t as { mode?: string }).mode ?? 'static',
      result: t.result,
      high: (t.counts as { high?: number }).high ?? 0,
      medium: (t.counts as { medium?: number }).medium ?? 0,
      low: (t.counts as { low?: number }).low ?? 0,
    })),
    notAnalysed: summary.notAnalysed ?? [],
    findings,
    sourceLabel: 'Pinned WS2 r8 capture',
    isImported: false,
    rawPayload: ev,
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
    acquisition: typeof raw.acquisition === 'string' ? raw.acquisition : 'imported-local',
    acquisitionStatus: typeof raw.status === 'string' ? raw.status : 'imported',
    liveAdvisoriesAvailable: Boolean(raw.liveAdvisoriesAvailable),
    score: typeof summary.score === 'number' ? summary.score : null,
    label: typeof summary.label === 'string' ? summary.label : 'IMPORTED',
    coverage: typeof summary.coverage === 'string' ? summary.coverage : 'unknown',
    reason: typeof summary.reason === 'string' ? summary.reason : undefined,
    scanner: typeof summary.scanner === 'string' ? summary.scanner : undefined,
    routing: typeof summary.routing === 'string' ? summary.routing : undefined,
    scannedAt: typeof summary.scannedAt === 'string' ? summary.scannedAt : undefined,
    scanKey: typeof summary.scanKey === 'string' ? summary.scanKey : undefined,
    authentication: typeof raw.authentication === 'string' ? raw.authentication : 'unverified-local-import',
    verificationStatus: typeof verification.status === 'string' ? verification.status : 'not-verified',
    signerIdentity: typeof signer.identity === 'string' ? signer.identity : undefined,
    signerSubject: typeof signer.subject === 'string' ? signer.subject : undefined,
    signedAt: Array.isArray(verification.signedAt) ? String(verification.signedAt[0]).slice(0, 10) : undefined,
    withdrawn: typeof verification.withdrawn === 'boolean' ? verification.withdrawn : undefined,
    bundleSha256: typeof verification.bundleSha256 === 'string' ? verification.bundleSha256 : undefined,
    applicabilityStatus: typeof applicability.status === 'string' ? applicability.status : 'not-checked',
    applicabilityReason:
      typeof applicability.reason === 'string'
        ? applicability.reason
        : 'Loaded locally in this browser session from an uploaded Scan JSON file (not verified against a live Scan store).',
    filesCount: Array.isArray(summary.files) ? summary.files.length : 0,
    tools: rawTools.map((t) => {
      const counts = (t.counts ?? {}) as Record<string, number>;
      return {
        tool: String(t.tool ?? 'scanner'),
        version: String(t.version ?? '').split('+')[0],
        mode: typeof t.mode === 'string' ? t.mode : 'static',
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
    sourceLabel: `Session-only local import (${fileName})`,
    isImported: true,
    rawPayload: raw,
  };
}

export interface CatalogExplorerProps {
  mode: 'admin' | 'user';
  persona?: RoleId;
  roleLabel: string;
  frameworks: FrameworkInfo[];
  items: CatalogItem[];
  allStaticData: WorkbenchStaticData;
  selectedItemIds: string[];
  selectedClientIds?: string[];
  baseItemIds?: string[];
  governingRevision?: {
    organization: string;
    revision: string;
    origin: string;
  } | null;
  onToggleItem: (itemId: string) => void;
  onBatchSelectItems: (itemIds: string[], action: 'add' | 'remove') => void;
  wholeSources?: string[];
  limitedSources?: string[];
  prohibitedSources?: string[];
  onToggleWholeSource?: (frameworkName: string) => void;
  excludedCount?: number;
  selectionCondition?: string | null;
  outOfPolicyItemIds?: string[];
  defaultCliId: string;
  onNavigate: (place: PlaceId) => void;
  onInspectEvidence?: (itemId: string) => void;
  onNotify: (msg: string) => void;
}

export const CatalogExplorer: React.FC<CatalogExplorerProps> = ({
  mode,
  persona,
  roleLabel,
  frameworks,
  items,
  allStaticData,
  selectedItemIds,
  selectedClientIds = [],
  baseItemIds = [],
  governingRevision = null,
  onToggleItem,
  onBatchSelectItems,
  wholeSources = [],
  limitedSources = [],
  prohibitedSources = [],
  onToggleWholeSource,
  excludedCount = 0,
  selectionCondition = null,
  outOfPolicyItemIds = [],
  defaultCliId,
  onNavigate,
  onInspectEvidence,
  onNotify,
}) => {
  const effectivePersona: RoleId = persona ?? (mode === 'admin' ? 'admin' : 'individual');

  const [search, setSearch] = useState('');
  const [sourceSearch, setSourceSearch] = useState('');
  const [activeFrameworkId, setActiveFrameworkId] = useState<string>('all');
  const [activeKind, setActiveKind] = useState<'all' | CatalogKind>('all');
  const [quickSlice, setQuickSlice] = useState<QuickSlice>('all');
  const [scanBucket, setScanBucket] = useState<ScanBucket>('all');
  const [clientFit, setClientFit] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('scan-first');
  const [pageSize, setPageSize] = useState<number>(50);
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

  // Pin & side-by-side compare state (BROWSE-003)
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  // Collapsible utility panels
  const [memberPlanOpen, setMemberPlanOpen] = useState(false);
  const [memberPlanOutput, setMemberPlanOutput] = useState<string | null>(null);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupQuery, setLookupQuery] = useState('superpowers.skill.brainstorming');
  const [lookupOutput, setLookupOutput] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const scanFileInputRef = useRef<HTMLInputElement>(null);

  const selectedSet = useMemo(() => new Set(selectedItemIds), [selectedItemIds]);
  const baseItemSet = useMemo(() => new Set(baseItemIds), [baseItemIds]);
  const wholeSet = useMemo(() => new Set(wholeSources), [wholeSources]);
  const limitedSet = useMemo(() => new Set(limitedSources), [limitedSources]);
  const prohibitedSet = useMemo(() => new Set(prohibitedSources), [prohibitedSources]);

  const getScanReport = (item: CatalogItem): LoadedScanReport | null => {
    if (importedReports[item.id]) return importedReports[item.id];
    if (item.scanEvidenceCaptured) return PINNED_BRAINSTORMING_REPORT;
    return null;
  };

  const frameworkById = useMemo(
    () => new Map(frameworks.map((fw) => [fw.id, fw])),
    [frameworks]
  );

  // Deterministic unique color per framework across all 20 pinned sources
  const frameworkColorById = useMemo(() => {
    const sorted = [...allStaticData.frameworks].sort((a, b) => a.name.localeCompare(b.name));
    const map = new Map<string, { text: string; dot: string }>();
    sorted.forEach((fw, idx) => {
      map.set(fw.id, FRAMEWORK_COLOR_PALETTE[idx % FRAMEWORK_COLOR_PALETTE.length]);
    });
    return map;
  }, [allStaticData.frameworks]);

  const getFrameworkColor = (frameworkId: string) =>
    frameworkColorById.get(frameworkId) ?? DEFAULT_FRAMEWORK_COLOR;

  // Accurate per-source counts & kind breakdowns computed directly from offered `items`
  const offeredCountByFramework = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      map.set(item.framework, (map.get(item.framework) ?? 0) + 1);
    }
    return map;
  }, [items]);

  // Detect items sharing (framework, kind, title) so scoped rules & MCP variants show their pinned itemId qualifier
  const duplicateGroupCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      const key = `${item.framework}|${item.kind}|${item.title}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [items]);

  const getItemQualifier = (item: CatalogItem): { label: string; hint: string } | null => {
    if (item.kind === 'ai-setup' && item.upstreamInstaller && item.upstreamInstaller.length > 0) {
      const cmd = item.upstreamInstaller.join(' ');
      return {
        label: 'installer',
        hint: item.mcpItem
          ? `Upstream installer recipe (${cmd}) paired with MCP item ${item.mcpItem}.`
          : `Upstream installer recipe (${cmd}).`,
      };
    }
    const key = `${item.framework}|${item.kind}|${item.title}`;
    if ((duplicateGroupCounts.get(key) ?? 0) <= 1) return null;
    const parts = item.itemId.split('.');
    const kindIdx = parts.indexOf(item.kind);
    if (kindIdx !== -1 && parts.length > kindIdx + 2) {
      const scope = parts.slice(kindIdx + 1, -1).join('.');
      return {
        label: scope,
        hint: `Scoped ${item.kind} (${item.itemId}) — distinct from other "${item.title}" items in ${item.frameworkName}.`,
      };
    }
    const last = parts[parts.length - 1] ?? '';
    if (last.startsWith(`${item.title}-`)) {
      const variant = last.slice(item.title.length + 1);
      return {
        label: variant,
        hint: `Variant ${item.kind} (${item.itemId}) — separate from the standard "${item.title}" entry in ${item.frameworkName}.`,
      };
    }
    return null;
  };

  const kindSummaryByFramework = useMemo(() => {
    const counts = new Map<string, Partial<Record<CatalogKind, number>>>();
    for (const item of items) {
      const entry = counts.get(item.framework) ?? {};
      entry[item.kind] = (entry[item.kind] ?? 0) + 1;
      counts.set(item.framework, entry);
    }
    const labels = new Map<string, string>();
    for (const [fwId, entry] of counts.entries()) {
      const summary = Object.entries(entry)
        .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
        .map(([k, n]) => `${n} ${k}${n === 1 ? '' : 's'}`)
        .join(' · ');
      labels.set(fwId, summary);
    }
    return labels;
  }, [items]);

  const selectedCountByFramework = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      if (selectedSet.has(item.id)) {
        map.set(item.framework, (map.get(item.framework) ?? 0) + 1);
      }
    }
    return map;
  }, [items, selectedSet]);

  const scanSummaryByFramework = useMemo(() => {
    const map = new Map<string, { stop: number; caution: number; safe: number; total: number }>();
    for (const item of items) {
      const report = getScanReport(item);
      if (!report) continue;
      const cur = map.get(item.framework) ?? { stop: 0, caution: 0, safe: 0, total: 0 };
      const tone = classifyVerdict(report);
      if (tone === 'stop') cur.stop += 1;
      else if (tone === 'caution') cur.caution += 1;
      else if (tone === 'safe') cur.safe += 1;
      cur.total += 1;
      map.set(item.framework, cur);
    }
    return map;
  }, [items, importedReports]);

  // Global in-policy totals
  const totalScannedCount = useMemo(
    () => items.filter((i) => Boolean(importedReports[i.id] || i.scanEvidenceCaptured)).length,
    [items, importedReports]
  );
  const totalInPolicySelectedCount = useMemo(
    () => items.filter((i) => selectedSet.has(i.id)).length,
    [items, selectedSet]
  );

  // Admin effective coverage calculation (union of whole sources + single items, minus prohibited)
  const adminCoverageStats = useMemo(() => {
    if (mode !== 'admin') return null;
    let wholeCovered = 0;
    let effectiveUnique = 0;
    for (const item of items) {
      if (prohibitedSet.has(item.frameworkName)) continue;
      const inWhole = wholeSet.has(item.frameworkName);
      if (inWhole) wholeCovered += 1;
      if (inWhole || selectedSet.has(item.id)) effectiveUnique += 1;
    }
    return {
      wholeSourcesCount: wholeSources.length,
      wholeCoveredItems: wholeCovered,
      singleItemsCount: totalInPolicySelectedCount,
      effectiveUniqueItems: effectiveUnique,
    };
  }, [mode, items, wholeSet, prohibitedSet, selectedSet, wholeSources.length, totalInPolicySelectedCount]);

  // Selected CLIs profile compatibility check
  const unsupportedSelectedClients = useMemo(
    () =>
      selectedClientIds
        .map((id) => allStaticData.clients.find((c) => c.id === id))
        .filter((c): c is NonNullable<typeof c> => Boolean(c && !c.catalogProfileSupported)),
    [selectedClientIds, allStaticData.clients]
  );

  // Helper: does an item match the active Client fit filter?
  const matchesClientFit = (item: CatalogItem): boolean => {
    if (clientFit === 'all') return true;
    if (clientFit === 'my-clients') {
      if (selectedClientIds.length === 0) return true;
      return selectedClientIds.every((cid) => item.clients.includes(cid));
    }
    return item.clients.includes(clientFit);
  };

  // Source + Client-fit + Search scoped items (used for accurate quick-slice & scan-bucket counts!)
  const sourceAndClientScopedItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (activeFrameworkId !== 'all' && item.framework !== activeFrameworkId) return false;
      if (!matchesClientFit(item)) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.itemId.toLowerCase().includes(q) ||
        item.frameworkName.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.contentSha256.toLowerCase().includes(q)
      );
    });
  }, [items, activeFrameworkId, clientFit, search, selectedClientIds]);

  // Accurate scoped quick-slice counts (always match the active source, client fit, and search!)
  const scopedSliceCounts = useMemo(() => {
    let selected = 0;
    let scanned = 0;
    let inputs = 0;
    const buckets = { stop: 0, caution: 0, safe: 0, notSupplied: 0 };

    for (const item of sourceAndClientScopedItems) {
      if (selectedSet.has(item.id)) selected += 1;
      if (item.inputDefinitions && item.inputDefinitions.length > 0) inputs += 1;
      const rep = getScanReport(item);
      if (rep) {
        scanned += 1;
        const tone = classifyVerdict(rep);
        if (tone === 'stop') buckets.stop += 1;
        else if (tone === 'caution') buckets.caution += 1;
        else if (tone === 'safe') buckets.safe += 1;
      } else {
        buckets.notSupplied += 1;
      }
    }

    return {
      all: sourceAndClientScopedItems.length,
      selected,
      scanned,
      inputs,
      buckets,
    };
  }, [sourceAndClientScopedItems, selectedSet, importedReports]);

  // Apply quickSlice + scanBucket before Kind counts
  const baseFilteredItems = useMemo(() => {
    return sourceAndClientScopedItems.filter((item) => {
      const rep = getScanReport(item);
      if (quickSlice === 'selected' && !selectedSet.has(item.id)) return false;
      if (quickSlice === 'inputs' && (!item.inputDefinitions || item.inputDefinitions.length === 0)) {
        return false;
      }
      if (scanBucket !== 'all') {
        if (scanBucket === 'scanned') {
          if (!rep) return false;
        } else if (scanBucket === 'not-supplied') {
          if (rep) return false;
        } else {
          if (!rep || classifyVerdict(rep) !== scanBucket) return false;
        }
      }
      return true;
    });
  }, [sourceAndClientScopedItems, quickSlice, scanBucket, selectedSet, importedReports]);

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
  }, [search, activeFrameworkId, activeKind, quickSlice, scanBucket, clientFit, sortBy, pageSize]);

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

  const drawerIndex = useMemo(
    () => (drawerItemId ? filteredItems.findIndex((i) => i.id === drawerItemId) : -1),
    [drawerItemId, filteredItems]
  );

  const drawerScanReport = drawerItem ? getScanReport(drawerItem) : null;

  const compareItems = useMemo(
    () =>
      compareIds
        .map((id) => items.find((i) => i.id === id))
        .filter((i): i is CatalogItem => Boolean(i)),
    [compareIds, items]
  );

  // Keyboard shortcuts: "/" focuses search, "Escape" closes overlays, ArrowUp/ArrowDown steps through inspected items (BROWSE-002)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (compareOpen) {
          setCompareOpen(false);
          return;
        }
        if (drawerItemId) {
          setDrawerItemId(null);
          return;
        }
      }
      const inEditable =
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA' ||
        document.activeElement?.tagName === 'SELECT';

      if (drawerItemId && !compareOpen && !inEditable && filteredItems.length > 1) {
        if (e.key === 'ArrowDown' || e.key === 'j') {
          e.preventDefault();
          const nextIdx = drawerIndex >= 0 ? (drawerIndex + 1) % filteredItems.length : 0;
          const nextItem = filteredItems[nextIdx];
          setDrawerItemId(nextItem.id);
          setSeverityFilter('all');
          if (drawerTab === 'plan') {
            setDrawerPlan({
              itemId: nextItem.id,
              result: previewCatalogPlan(defaultCliId, [nextItem.id], allStaticData),
            });
          }
          return;
        }
        if (e.key === 'ArrowUp' || e.key === 'k') {
          e.preventDefault();
          const prevIdx =
            drawerIndex > 0 ? drawerIndex - 1 : filteredItems.length - 1;
          const prevItem = filteredItems[prevIdx];
          setDrawerItemId(prevItem.id);
          setSeverityFilter('all');
          if (drawerTab === 'plan') {
            setDrawerPlan({
              itemId: prevItem.id,
              result: previewCatalogPlan(defaultCliId, [prevItem.id], allStaticData),
            });
          }
          return;
        }
      }

      if (e.key === '/' && !inEditable) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerItemId, drawerIndex, drawerTab, compareOpen, filteredItems, defaultCliId, allStaticData]);

  const frameworksByCategory = useMemo(() => {
    const groups: Array<{ key: CatalogCategory; title: string; rawNote?: string; list: FrameworkInfo[] }> = [];
    const sq = sourceSearch.trim().toLowerCase();
    for (const [catKey, catTitle] of CATEGORY_LABELS) {
      const list = frameworks
        .filter((f) => {
          if (f.category !== catKey) return false;
          if (!sq) return true;
          return (
            f.name.toLowerCase().includes(sq) ||
            f.id.toLowerCase().includes(sq) ||
            (kindSummaryByFramework.get(f.id) ?? '').toLowerCase().includes(sq)
          );
        })
        .sort((a, b) => a.name.localeCompare(b.name));
      if (list.length > 0) {
        groups.push({
          key: catKey,
          title: catKey === 'unknown' ? 'Uncategorized' : catTitle,
          rawNote:
            catKey === 'unknown'
              ? 'Category is not stated for this source in the pinned WS2 r8 Catalog data.'
              : undefined,
          list,
        });
      }
    }
    return groups;
  }, [frameworks, sourceSearch, kindSummaryByFramework]);

  const hasActiveFilters =
    search.trim().length > 0 ||
    activeFrameworkId !== 'all' ||
    activeKind !== 'all' ||
    quickSlice !== 'all' ||
    scanBucket !== 'all' ||
    clientFit !== 'all';

  const clearAllFilters = () => {
    setSearch('');
    setActiveFrameworkId('all');
    setActiveKind('all');
    setQuickSlice('all');
    setScanBucket('all');
    setClientFit('all');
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

  const stepDrawer = (direction: -1 | 1) => {
    if (filteredItems.length === 0) return;
    const baseIdx = drawerIndex >= 0 ? drawerIndex : 0;
    const nextIdx = (baseIdx + direction + filteredItems.length) % filteredItems.length;
    const target = filteredItems[nextIdx];
    setDrawerItemId(target.id);
    setSeverityFilter('all');
    if (drawerTab === 'plan') {
      setDrawerPlan({
        itemId: target.id,
        result: previewCatalogPlan(defaultCliId, [target.id], allStaticData),
      });
    }
  };

  const toggleComparePin = (item: CatalogItem) => {
    setCompareIds((prev) => {
      if (prev.includes(item.id)) {
        return prev.filter((id) => id !== item.id);
      }
      if (prev.length >= 3) {
        onNotify('Compare holds up to 3 items. Unpin one to add another.');
        return prev;
      }
      return [...prev, item.id];
    });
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
        onNotify(`Loaded session-only Scan report for ${drawerItem.title} from ${file.name}.`);
      } catch {
        onNotify(`Could not parse ${file.name} as JSON.`);
      }
    };
    reader.readAsText(file);
  };

  const handleDownloadScanJson = (item: CatalogItem, report: LoadedScanReport) => {
    const safeName = item.itemId.replace(/[^a-zA-Z0-9._-]+/g, '_');
    downloadJsonFile(`scan-evidence-${safeName}.json`, report.rawPayload);
    onNotify(`Downloaded retained Scan JSON for ${item.title} (does not re-verify or refresh age).`);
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
          `• Selected single Catalog items: ${totalInPolicySelectedCount}`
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
    const inOffered = items.some((i) => i.id === found.id);
    if (inOffered) {
      openDrawer(found, 'overview');
    }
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
        `${found.title} (${found.itemId}) · ${found.kind} · ${found.frameworkName}` +
          (inOffered ? '' : ' · Excluded by active team policy') +
          `\nSHA-256: ${found.contentSha256}\nScan: ${found.scanSummary}`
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

  const handleOpenEvidenceFor = (itemId: string) => {
    setDrawerItemId(null);
    if (onInspectEvidence) {
      onInspectEvidence(itemId);
    } else {
      onNavigate('evidence');
    }
  };

  const categoryTitleFor = (cat: CatalogCategory): string => {
    const found = CATEGORY_LABELS.find(([k]) => k === cat);
    return cat === 'unknown' ? 'Uncategorized (not stated in Catalog)' : found?.[1] ?? cat;
  };

  const remainingNotSupplied = Math.max(0, items.length - totalScannedCount);

  return (
    <div className="flex flex-col gap-2.5">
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

      {/* Compact single-row workspace header: title + unique policy context + selection summary + actions */}
      <header
        aria-label={`From the Catalog — ${roleLabel}`}
        className="pb-2 border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5"
      >
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
          <div className="inline-flex items-center gap-1.5">
            <Icon
              name="wb:catalog"
              size="sm"
              className="text-light-primary dark:text-dark-primary shrink-0"
            />
            <h1 className="font-headline text-title-lg font-medium tracking-tight text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
              From the Catalog
            </h1>
            <InfoHint
              label={`About From the Catalog (${roleLabel})`}
              message={
                mode === 'admin'
                  ? 'Choose whole sources (writes a Framework default: Permit rule) or individual Catalog items for members. Selections stay in this browser until shared locally or exported.'
                  : effectivePersona === 'enterprise'
                    ? 'Browse Catalog content permitted by your active team policy. Items ticked here are added as extras for every Tool alongside your chosen CLI bases.'
                    : 'Explore pinned Catalog sources and add optional extras for every Tool alongside your chosen CLI bases. Inspecting unscanned content is optional for personal setups.'
              }
            />
          </div>

          {(excludedCount > 0 || governingRevision) && (
            <>
              <span
                aria-hidden="true"
                className="hidden sm:inline-block h-3.5 w-px bg-light-outline-variant dark:bg-dark-outline-variant"
              />
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-label-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {excludedCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-warning">
                    <Icon name="wb:policy" size="xs" />
                    {excludedCount.toLocaleString()} excluded by policy
                  </span>
                )}
                {excludedCount > 0 && governingRevision && (
                  <span aria-hidden="true" className="opacity-50">·</span>
                )}
                {governingRevision && (
                  <span className="inline-flex items-center gap-1 font-body text-label-sm">
                    <span>
                      <strong className="text-light-on-surface dark:text-dark-on-surface">
                        {governingRevision.organization}
                      </strong>{' '}
                      <span className="font-mono">rev {shortRevision(governingRevision.revision)}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate('team')}
                      className="text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                    >
                      Why?
                    </button>
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 shrink-0">
          {!selectionCondition && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-label-sm">
              {mode === 'admin' && adminCoverageStats ? (
                <Tooltip
                  content={`${adminCoverageStats.wholeSourcesCount} whole ${adminCoverageStats.wholeSourcesCount === 1 ? 'source' : 'sources'} permitted · ${adminCoverageStats.singleItemsCount} single ${adminCoverageStats.singleItemsCount === 1 ? 'item' : 'items'} selected (${adminCoverageStats.effectiveUniqueItems} unique effective items)`}
                  align="right"
                >
                  <span className="font-mono tabular-nums text-light-on-surface dark:text-dark-on-surface">
                    {adminCoverageStats.wholeSourcesCount} whole · {adminCoverageStats.singleItemsCount} single
                    {adminCoverageStats.effectiveUniqueItems > 0 && (
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {' '}({adminCoverageStats.effectiveUniqueItems} eff.)
                      </span>
                    )}
                  </span>
                </Tooltip>
              ) : (
                <span className="font-mono tabular-nums text-light-on-surface dark:text-dark-on-surface">
                  {totalInPolicySelectedCount} {totalInPolicySelectedCount === 1 ? 'extra' : 'extras'}
                  {baseItemIds.length > 0 && (
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {' '}· {baseItemIds.length} in {baseItemIds.length === 1 ? 'base' : 'bases'}
                    </span>
                  )}
                </span>
              )}
            </div>
          )}

          <span
            aria-hidden="true"
            className="hidden sm:inline-block h-3.5 w-px bg-light-outline-variant dark:bg-dark-outline-variant"
          />

          <div className="flex items-center gap-1.5">
            {mode === 'admin' && (
              <Tooltip
                content="Preview CLI plan — inspect captured /api/catalog/plan writes (WS2 r8 preview-only; nothing written to disk)"
                align="right"
              >
                <button
                  type="button"
                  onClick={() =>
                    memberPlanOpen ? setMemberPlanOpen(false) : handleRunMemberPlanPreview()
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-sm font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Icon name="wb:preview" size="xs" />
                  <span>{memberPlanOpen ? 'Hide CLI plan' : 'CLI plan'}</span>
                </button>
              </Tooltip>
            )}
            <Tooltip
              content="Look up any Catalog item by exact itemId or content SHA-256"
              align="right"
            >
              <button
                type="button"
                onClick={() => setLookupOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Icon name="search" size="xs" />
                <span>{lookupOpen ? 'Close lookup' : 'Lookup ID / SHA'}</span>
              </button>
            </Tooltip>
          </div>
        </div>
      </header>

      {/* Unsupported selected CLI profile notice (e.g. Gemini CLI in WS2 r8) */}
      {!selectionCondition && unsupportedSelectedClients.length > 0 && (
        <section className="rounded-lg bg-warning/10 border border-warning/40 px-gutter-lg py-2.5 flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-2 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
            <Icon name="wb:caution" size="sm" className="text-warning shrink-0" />
            <span>
              <strong>{unsupportedSelectedClients.map((c) => c.name).join(', ')}</strong>{' '}
              {unsupportedSelectedClients.length === 1 ? 'has' : 'have'} no pinned Catalog profile in WS2 r8 (9 of 10 CLIs have profiles). Catalog planning and Core policy preview refuse unsupported CLI targets with HTTP 422.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(mode === 'admin' ? 'organization' : 'targets')}
            className="font-label text-label-sm text-warning hover:underline cursor-pointer whitespace-nowrap"
          >
            Review CLI targets
          </button>
        </section>
      )}

      {/* Out-of-policy banner for Enterprise User */}
      {mode === 'user' && outOfPolicyItemIds.length > 0 && (
        <section
          id="catalog-review-needed"
          className="rounded-lg bg-warning/10 border border-warning/40 px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md"
        >
          <div className="flex items-center gap-gutter-sm">
            <Icon name="wb:caution" size="sm" className="text-warning shrink-0" />
            <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
              <strong>{outOfPolicyItemIds.length}</strong> previously chosen{' '}
              {outOfPolicyItemIds.length === 1 ? 'item falls' : 'items fall'} outside the active team selection (excluded from offered list and Preview).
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
                  className="inline-flex items-center gap-1 font-body text-label-sm text-warning hover:underline cursor-pointer"
                >
                  <Icon name="close" size="xs" />
                  <span>Remove {item?.title ?? id}</span>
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
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-2">
              <Icon name="wb:preview" size="sm" className="text-light-primary dark:text-dark-primary" />
              <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                Member CLI plan preview · {wholeSources.length} whole sources, {totalInPolicySelectedCount} single items
              </span>
              <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                (pinned capture · preview-only)
              </span>
            </div>
            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                onClick={handleRunMemberPlanPreview}
                className="inline-flex items-center gap-1 font-body text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                <Icon name="sync" size="xs" />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={() => setMemberPlanOpen(false)}
                className="inline-flex items-center gap-1 font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline cursor-pointer"
              >
                <Icon name="close" size="xs" />
                <span>Close</span>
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
            <div className="relative flex-1 min-w-[260px]">
              <Icon
                name="search"
                size="xs"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none"
              />
              <input
                type="text"
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleRunLookup();
                }}
                placeholder="Enter Catalog itemId or SHA-256 (e.g. superpowers.skill.brainstorming)"
                className="w-full pl-8 pr-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface"
              />
            </div>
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
              className="inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
            >
              <Icon name="wb:policy" size="xs" />
              <span>Open Team policy</span>
            </button>
          </div>
        </section>
      ) : (
        /* CLEAN 2-PANE LAYOUT: Left Source Rail (252px) + Wide Main Table */
        <div className="grid grid-cols-1 lg:grid-cols-[252px_minmax(0,1fr)] gap-3 items-start">
          {/* LEFT PANE: Source Navigator with accurate offered counts & rule/scan state */}
          <aside
            id="catalog-whole-sources"
            className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col overflow-hidden lg:sticky lg:top-[96px]"
          >
            <div className="px-2.5 py-2 border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                    Sources ({frameworks.length})
                  </span>
                  {mode === 'admin' && (
                    <InfoHint
                      label="About permitting whole sources"
                      message="Checking a source box writes a Framework default: Permit rule so Enterprise Users can pick any item or base from that source. Leave unchecked to allow only the single items you tick on the right."
                    />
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
              {frameworks.length > 6 && (
                <div className="relative">
                  <Icon
                    name="search"
                    size="xs"
                    className="absolute left-2 top-1/2 -translate-y-1/2 text-light-on-surface-variant/75 dark:text-dark-on-surface-variant/75 pointer-events-none"
                  />
                  <input
                    type="text"
                    aria-label="Filter sources"
                    value={sourceSearch}
                    onChange={(e) => setSourceSearch(e.target.value)}
                    placeholder="Filter sources or kinds…"
                    className="w-full pl-6 pr-6 py-1 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
                  />
                  {sourceSearch && (
                    <button
                      type="button"
                      aria-label="Clear source filter"
                      onClick={() => setSourceSearch('')}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:text-dark-on-surface cursor-pointer"
                    >
                      <Icon name="close" size="xs" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <nav
              aria-label="Catalog sources"
              className={`${
                mobileSourcesOpen ? 'flex' : 'hidden lg:flex'
              } flex-col max-h-[calc(100vh-184px)] overflow-y-auto p-1.5 gap-1.5`}
            >
              {!sourceSearch.trim() && (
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
              )}

              {frameworksByCategory.length === 0 && (
                <div className="px-2.5 py-3 text-center font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No sources match &ldquo;{sourceSearch}&rdquo;
                </div>
              )}

              {frameworksByCategory.map((group) => (
                <div
                  key={group.key}
                  className="flex flex-col gap-0.5 pt-1.5 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50"
                >
                  <div className="px-2.5 py-0.5 flex items-center gap-1">
                    <span className="font-body text-[11px] font-medium text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80">
                      {group.title}
                    </span>
                    {group.rawNote && (
                      <InfoHint label={`About ${group.title}`} message={group.rawNote} />
                    )}
                  </div>
                  {group.list.map((fw) => {
                    const isActive = activeFrameworkId === fw.id;
                    const isWhole = wholeSet.has(fw.name);
                    const isLimited = limitedSet.has(fw.name);
                    const isProhibited = prohibitedSet.has(fw.name);
                    const offeredInFw = offeredCountByFramework.get(fw.id) ?? 0;
                    const isPolicyFiltered = offeredInFw < fw.itemCount;
                    const pickedInFw = selectedCountByFramework.get(fw.id) ?? 0;
                    const scanInfo = scanSummaryByFramework.get(fw.id);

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
                          <Tooltip
                            content={
                              isWhole
                                ? `Whole source "${fw.name}" is permitted — click to remove Framework default: Permit rule`
                                : `Permit whole source "${fw.name}" (${offeredInFw} items)`
                            }
                            align="left"
                          >
                            <input
                              type="checkbox"
                              aria-label={`Permit whole source ${fw.name}`}
                              checked={isWhole}
                              onChange={() => onToggleWholeSource(fw.name)}
                              className="accent-light-primary dark:accent-dark-primary cursor-pointer shrink-0"
                            />
                          </Tooltip>
                        )}
                        <button
                          type="button"
                          title={kindSummaryByFramework.get(fw.id) ?? `${offeredInFw} items`}
                          onClick={() => {
                            setActiveFrameworkId(fw.id);
                            setMobileSourcesOpen(false);
                          }}
                          className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left cursor-pointer"
                        >
                          <div className="flex flex-col min-w-0">
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              <span
                                aria-hidden="true"
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${getFrameworkColor(fw.id).dot}`}
                              />
                              <span
                                className={`font-body text-body-sm truncate ${
                                  isActive || isWhole
                                    ? 'font-medium text-light-on-surface dark:text-dark-on-surface'
                                    : ''
                                }`}
                              >
                                {fw.name}
                              </span>
                            </span>
                            {(pickedInFw > 0 || scanInfo || isLimited || isProhibited) && (
                              <span className="font-body text-[11px] leading-tight truncate text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center gap-1 flex-wrap">
                                {pickedInFw > 0 && (
                                  <span className="text-light-primary dark:text-dark-primary tabular-nums">
                                    {pickedInFw} picked
                                  </span>
                                )}
                                {scanInfo && scanInfo.stop > 0 && (
                                  <span className="inline-flex items-center gap-0.5 text-light-error dark:text-dark-error tabular-nums">
                                    <Icon name="wb:stop" size="xs" />
                                    {scanInfo.stop} stop
                                  </span>
                                )}
                                {scanInfo && scanInfo.caution > 0 && (
                                  <span className="inline-flex items-center gap-0.5 text-warning tabular-nums">
                                    <Icon name="wb:caution" size="xs" />
                                    {scanInfo.caution} caution
                                  </span>
                                )}
                                {scanInfo && scanInfo.safe > 0 && scanInfo.stop === 0 && scanInfo.caution === 0 && (
                                  <span className="inline-flex items-center gap-0.5 text-success tabular-nums">
                                    <Icon name="check_circle" size="xs" />
                                    {scanInfo.safe} safe
                                  </span>
                                )}
                                {isProhibited && (
                                  <span className="text-light-error dark:text-dark-error">
                                    prohibited
                                  </span>
                                )}
                                {isLimited && !isProhibited && <span>narrowed</span>}
                              </span>
                            )}
                          </div>
                          {isPolicyFiltered ? (
                            <Tooltip
                              content={`${offeredInFw} offered of ${fw.itemCount} in pinned Catalog`}
                              align="right"
                            >
                              <span className="font-mono text-label-sm tabular-nums shrink-0 opacity-85">
                                {offeredInFw}/{fw.itemCount}
                              </span>
                            </Tooltip>
                          ) : (
                            <span className="font-mono text-label-sm tabular-nums shrink-0 opacity-75">
                              {offeredInFw}
                            </span>
                          )}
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
              <div className="px-3 py-2 bg-light-surface-container/70 dark:bg-dark-surface-container/70 border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                  <Tooltip content="Return to all sources" align="left">
                    <button
                      type="button"
                      aria-label="Return to all sources"
                      onClick={() => setActiveFrameworkId('all')}
                      className="inline-flex items-center justify-center p-0.5 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                    >
                      <Icon name="close" size="xs" />
                    </button>
                  </Tooltip>
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full shrink-0 ${getFrameworkColor(activeFramework.id).dot}`}
                  />
                  <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    {activeFramework.name}
                  </h2>
                  <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    v{activeFramework.version} · {activeFramework.state}
                  </span>
                  {mode === 'admin' && prohibitedSet.has(activeFramework.name) && (
                    <span className="inline-flex items-center gap-1 font-body text-label-sm text-light-error dark:text-dark-error">
                      <Icon name="block" size="xs" />
                      Prohibited by rule
                    </span>
                  )}
                  {activeFramework.sourceRepository && (
                    <a
                      href={activeFramework.sourceRepository}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary hover:underline truncate max-w-[360px]"
                    >
                      <Icon name="commit" size="xs" />
                      <span className="truncate">
                        {activeFramework.sourceRepository.replace(/^https?:\/\//, '')}
                        {activeFramework.sourceCommit ? ` @ ${activeFramework.sourceCommit.slice(0, 10)}` : ''}
                      </span>
                      <Icon name="wb:arrow-up-right" size="xs" />
                    </a>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {filteredItems.length > pageSize && (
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
                      className="px-2.5 py-1 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high whitespace-nowrap cursor-pointer"
                    >
                      {filteredItems.every((i) => selectedSet.has(i.id))
                        ? `Clear all ${filteredItems.length}`
                        : `Select all ${filteredItems.length}`}
                    </button>
                  )}
                  {mode === 'admin' && onToggleWholeSource && (
                    <button
                      type="button"
                      onClick={() => onToggleWholeSource(activeFramework.name)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-body text-label-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        wholeSet.has(activeFramework.name)
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary dark:border-dark-primary'
                          : 'border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                      }`}
                    >
                      <Icon name={wholeSet.has(activeFramework.name) ? 'check_circle' : 'wb:policy'} size="xs" />
                      <span>
                        {wholeSet.has(activeFramework.name)
                          ? 'Whole source permitted'
                          : 'Permit whole source'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Primary Filter & Search Toolbar */}
            <div className="px-3 py-2 border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center gap-2">
              {/* Search with icon */}
              <div className="relative flex-1 min-w-[200px]">
                <Icon
                  name="search"
                  size="xs"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Search ${activeFramework ? activeFramework.name : `${items.length} items`}… ( / )`}
                  className="w-full pl-7 pr-2.5 py-1 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
                />
              </div>

              {/* Scoped Segmented Quick Slice (no duplicate Scanned slice or repeated total) */}
              <div className="inline-flex rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high p-0.5 border border-light-outline-variant dark:border-dark-outline-variant shrink-0">
                {(
                  [
                    ['all', 'All', 'Show all matching items in this scope'],
                    [
                      'selected',
                      `Selected (${scopedSliceCounts.selected})`,
                      scopedSliceCounts.selected !== totalInPolicySelectedCount
                        ? `${scopedSliceCounts.selected} selected in this scope (${totalInPolicySelectedCount} selected across all offered sources)`
                        : 'Items currently ticked in your draft',
                    ],
                    [
                      'inputs',
                      `Needs config (${scopedSliceCounts.inputs})`,
                      'Items (MCP servers) that require API keys, tokens, or config variables in Tool setup before use',
                    ],
                  ] as const
                ).map(([sliceId, label, tip]) => (
                  <Tooltip key={sliceId} content={tip} align="center">
                    <button
                      type="button"
                      onClick={() => setQuickSlice(sliceId)}
                      className={`px-2 py-0.5 rounded font-body text-label-sm whitespace-nowrap cursor-pointer transition-colors tabular-nums ${
                        quickSlice === sliceId
                          ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface font-medium'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                      }`}
                    >
                      {label}
                    </button>
                  </Tooltip>
                ))}
              </div>

              {/* Client-fit filter (BROWSE-001) */}
              <select
                aria-label="Filter by client fit"
                value={clientFit}
                onChange={(e) => setClientFit(e.target.value)}
                className="px-2 py-1 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="all">Client fit: All CLIs</option>
                {selectedClientIds.length > 0 && (
                  <option value="my-clients">
                    My selected CLIs ({selectedClientIds.length})
                  </option>
                )}
                {allStaticData.clients.map((cli) => (
                  <option key={cli.id} value={cli.id}>
                    {cli.name}
                    {cli.catalogProfileSupported ? '' : ' (no Catalog profile)'}
                  </option>
                ))}
              </select>

              {/* Sort select */}
              <select
                aria-label="Sort items"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="px-2 py-1 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm text-light-on-surface dark:text-dark-on-surface"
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

            {/* Unified Interactive Kind Icons Strip + Scan Coverage Breakdown (EVID-003) + Compare Trigger (BROWSE-003) */}
            <div className="px-3 py-1.5 border-b border-light-outline-variant/80 dark:border-dark-outline-variant/80 bg-light-surface-container/35 dark:bg-dark-surface-container/35 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
              {/* One-click Kind filter tabs with dedicated icons */}
              <div
                role="tablist"
                aria-label="Filter by Catalog item kind"
                className="flex flex-wrap items-center gap-1 text-label-sm"
              >
                {KIND_OPTIONS.map((opt) => {
                  const count = kindCounts[opt.id] ?? 0;
                  if (opt.id !== 'all' && count === 0 && activeKind !== opt.id) return null;
                  const active = activeKind === opt.id;
                  const meta = opt.id !== 'all' ? KIND_META[opt.id] : null;
                  return (
                    <Tooltip key={opt.id} content={opt.hint} align="left">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveKind(opt.id)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-body text-[12px] tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface font-medium'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                        }`}
                      >
                        {meta && (
                          <Icon
                            name={meta.icon}
                            size="xs"
                            className={active ? meta.colorClass : `${meta.colorClass} opacity-80`}
                          />
                        )}
                        <span>{opt.label}</span>
                        {opt.id !== 'all' && (
                          <span className="font-mono text-[11px] opacity-75">{count}</span>
                        )}
                      </button>
                    </Tooltip>
                  );
                })}
              </div>

              {/* Right cluster: Unified Scan verdict toggles (click active toggle to clear) + Compare trigger */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <div className="flex flex-wrap items-center gap-1 text-label-sm">
                  <span className="inline-flex items-center gap-1 font-label text-light-on-surface-variant dark:text-dark-on-surface-variant mr-0.5">
                    <Icon name="wb:scan" size="xs" />
                    <span>Scan</span>
                    <InfoHint
                      label="About Scan evidence coverage"
                      align="right"
                      message={`In the pinned WS2 r8 capture, scanRelease is "not-supplied" and only 1 item (superpowers.skill.brainstorming) includes a captured /api/approved-evidence response. The remaining ${remainingNotSupplied.toLocaleString()} ${remainingNotSupplied === 1 ? 'item has' : 'items have'} Not supplied status (distinct from SAFE or failure). Click a verdict to filter, or click again to clear.`}
                    />
                  </span>
                  {(() => {
                    const nonZeroVerdictBuckets = [
                      scopedSliceCounts.buckets.stop > 0,
                      scopedSliceCounts.buckets.caution > 0,
                      scopedSliceCounts.buckets.safe > 0,
                    ].filter(Boolean).length;
                    const scanOptions = (
                      [
                        [
                          'scanned',
                          `Scanned (${scopedSliceCounts.scanned})`,
                          null,
                          'text-light-on-surface dark:text-dark-on-surface',
                          nonZeroVerdictBuckets > 1 || scanBucket === 'scanned',
                        ],
                        [
                          'stop',
                          `DO NOT INSTALL (${scopedSliceCounts.buckets.stop})`,
                          'wb:stop',
                          'text-light-error dark:text-dark-error',
                          scopedSliceCounts.buckets.stop > 0 || scanBucket === 'stop',
                        ],
                        [
                          'caution',
                          `CAUTION (${scopedSliceCounts.buckets.caution})`,
                          'wb:caution',
                          'text-warning',
                          scopedSliceCounts.buckets.caution > 0 || scanBucket === 'caution',
                        ],
                        [
                          'safe',
                          `SAFE (${scopedSliceCounts.buckets.safe})`,
                          'check_circle',
                          'text-success',
                          scopedSliceCounts.buckets.safe > 0 || scanBucket === 'safe',
                        ],
                        [
                          'not-supplied',
                          `Not supplied (${scopedSliceCounts.buckets.notSupplied})`,
                          'wb:unknown',
                          'text-light-on-surface-variant dark:text-dark-on-surface-variant',
                          scopedSliceCounts.buckets.notSupplied > 0 || scanBucket === 'not-supplied',
                        ],
                      ] as const
                    ).filter(([, , , , visible]) => visible);

                    return scanOptions.map(([bucketId, label, iconName, colorCls]) => {
                      const active = scanBucket === bucketId;
                      return (
                        <button
                          key={bucketId}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setScanBucket(active ? 'all' : bucketId)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[12px] tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? `bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline dark:border-dark-outline font-medium ${colorCls}`
                              : `hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high ${colorCls}`
                          }`}
                        >
                          {iconName && <Icon name={iconName} size="xs" />}
                          <span>{label}</span>
                        </button>
                      );
                    });
                  })()}
                </div>

                {/* Compare tray trigger (BROWSE-003) */}
                {compareItems.length > 0 && (
                  <div className="flex items-center gap-2 pl-2 border-l border-light-outline-variant dark:border-dark-outline-variant">
                  <button
                    type="button"
                    onClick={() => setCompareOpen(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
                  >
                    <Icon name="compare" size="xs" />
                    <span>Compare ({compareItems.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCompareIds([]);
                      setCompareOpen(false);
                    }}
                    className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:underline cursor-pointer"
                  >
                    Clear pins
                  </button>
                </div>
                )}
              </div>
            </div>

            {/* Clean Data Table */}
            {filteredItems.length === 0 ? (
              <div className="p-gutter-xl flex flex-col items-center justify-center text-center gap-gutter-sm">
                <Icon
                  name={clientFit !== 'all' ? 'wb:clients' : 'wb:catalog'}
                  size="lg"
                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant opacity-60"
                />
                <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  No Catalog items match these filters
                </p>
                {clientFit !== 'all' &&
                  allStaticData.clients.some((c) => c.id === clientFit && !c.catalogProfileSupported) && (
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
                      This CLI has no pinned Catalog profile in WS2 r8 (only 9 of 10 CLIs support Catalog profiles).
                    </p>
                  )}
                {clientFit === 'my-clients' && unsupportedSelectedClients.length > 0 && (
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
                    Your selected CLIs include {unsupportedSelectedClients.map((c) => c.name).join(', ')}, which has no pinned Catalog profile in WS2 r8.
                  </p>
                )}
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
                          <Tooltip content="Select or clear all items on this page" align="left">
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
                          </Tooltip>
                        </th>
                        <th className="py-2.5 px-2 font-body text-label-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Item
                        </th>
                        <th className="py-2.5 px-3 font-body text-label-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant w-28">
                          Kind
                        </th>
                        <th className="py-2.5 pl-3 pr-4 font-body text-label-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant text-right w-56">
                          Scan result
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant/45 dark:divide-dark-outline-variant/45">
                      {pageItems.map((item) => {
                        const checked = selectedSet.has(item.id);
                        const isOpen = drawerItemId === item.id;
                        const isPinnedCompare = compareIds.includes(item.id);
                        const coveredByWhole = mode === 'admin' && wholeSet.has(item.frameworkName);
                        const prohibitedByRule = mode === 'admin' && prohibitedSet.has(item.frameworkName);
                        const inCliBase = mode === 'user' && baseItemSet.has(item.id);
                        const inputDefs = item.inputDefinitions ?? [];
                        const inputCount = inputDefs.length;
                        const qualifier = getItemQualifier(item);
                        const fwColor = getFrameworkColor(item.framework);
                        const report = getScanReport(item);
                        const verdictTone = report ? classifyVerdict(report) : null;
                        const verdictVisual = verdictTone ? getVerdictVisual(verdictTone) : null;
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
                                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                  <span className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                                    {item.title}
                                  </span>
                                  {qualifier && (
                                    <Tooltip content={qualifier.hint} align="left">
                                      <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                                        / {qualifier.label}
                                      </span>
                                    </Tooltip>
                                  )}
                                  <Tooltip
                                    content={
                                      activeFrameworkId === item.framework
                                        ? `Source: ${item.frameworkName} — click to show all sources`
                                        : `Source: ${item.frameworkName} — click to filter`
                                    }
                                    align="left"
                                  >
                                    <sup className="leading-none -top-1.5 relative shrink-0">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setActiveFrameworkId((cur) =>
                                            cur === item.framework ? 'all' : item.framework
                                          );
                                        }}
                                        className={`font-mono text-[10.5px] font-semibold tracking-tight hover:underline cursor-pointer ${fwColor.text}`}
                                      >
                                        {item.frameworkName}
                                      </button>
                                    </sup>
                                  </Tooltip>
                                  <Tooltip
                                    content={
                                      isPinnedCompare
                                        ? 'Unpin from side-by-side comparison'
                                        : 'Pin to compare side by side (up to 3 items)'
                                    }
                                    align="left"
                                  >
                                    <button
                                      type="button"
                                      aria-label={isPinnedCompare ? `Unpin ${item.title} from compare` : `Pin ${item.title} to compare`}
                                      aria-pressed={isPinnedCompare}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleComparePin(item);
                                      }}
                                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-body transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                        isPinnedCompare
                                          ? 'bg-light-primary-container/55 dark:bg-dark-secondary-container text-light-primary dark:text-dark-primary font-medium'
                                          : 'text-light-on-surface-variant/75 dark:text-dark-on-surface-variant/75 hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                                      }`}
                                    >
                                      <Icon name="compare" size="xs" />
                                      <span>{isPinnedCompare ? 'Pinned' : 'Compare'}</span>
                                    </button>
                                  </Tooltip>
                                  {activeFrameworkId === 'all' && coveredByWhole && (
                                    <span className="inline-flex items-center gap-1 font-body text-label-sm text-success shrink-0">
                                      <Icon name="wb:policy" size="xs" />
                                      Whole source
                                    </span>
                                  )}
                                  {activeFrameworkId === 'all' && prohibitedByRule && (
                                    <span className="inline-flex items-center gap-1 font-body text-label-sm text-light-error dark:text-dark-error shrink-0">
                                      <Icon name="block" size="xs" />
                                      Prohibited
                                    </span>
                                  )}
                                  {inCliBase && (
                                    <Tooltip
                                      content="Already included in one of your chosen CLI bases (Tools and bases). Tick only if you also want it added globally for every Tool."
                                      align="left"
                                    >
                                      <span className="inline-flex items-center gap-1 font-body text-label-sm text-success shrink-0">
                                        <Icon name="wb:clients" size="xs" />
                                        In CLI base
                                      </span>
                                    </Tooltip>
                                  )}
                                  {inputCount > 0 && (
                                    <Tooltip
                                      content={`Needs ${inputCount} config ${inputCount === 1 ? 'variable' : 'variables'} in Tool setup: ${inputDefs
                                        .map((d) => `${d.name}${d.secret ? ' (secret)' : ''}`)
                                        .join(', ')}`}
                                      align="left"
                                    >
                                      <span className="inline-flex items-center gap-0.5 font-mono text-label-sm text-light-primary dark:text-dark-primary shrink-0 tabular-nums">
                                        <Icon name="wb:tools" size="xs" />
                                        {inputCount} config
                                      </span>
                                    </Tooltip>
                                  )}
                                </div>
                                <span
                                  title={`${item.itemId} — ${item.description}`}
                                  className="font-body text-body-sm text-light-on-surface-variant/85 dark:text-dark-on-surface-variant/85 truncate max-w-[78ch]"
                                >
                                  {item.description}
                                </span>
                              </div>
                            </td>

                            <td
                              className="py-2.5 px-3 whitespace-nowrap align-middle"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Tooltip
                                content={`${KIND_META[item.kind].hint} Click to filter by ${item.kind}.`}
                                align="center"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveKind((cur) => (cur === item.kind ? 'all' : item.kind))
                                  }
                                  className="inline-flex items-center gap-1.5 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
                                >
                                  <Icon
                                    name={KIND_META[item.kind].icon}
                                    size="xs"
                                    className={KIND_META[item.kind].colorClass}
                                  />
                                  <span>{item.kind}</span>
                                </button>
                              </Tooltip>
                            </td>

                            <td
                              className="py-2.5 pl-3 pr-4 whitespace-nowrap text-right align-middle"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {report && verdictVisual ? (
                                <button
                                  type="button"
                                  onClick={() => openDrawer(item, 'scan')}
                                  className="inline-flex flex-col items-end cursor-pointer group"
                                  aria-label={`Open Scan report for ${item.title}: ${report.label}`}
                                >
                                  <span
                                    className={`inline-flex items-center gap-1 font-body text-label-sm font-semibold group-hover:underline tabular-nums ${verdictVisual.textClass}`}
                                  >
                                    <Icon name={verdictVisual.icon} size="xs" />
                                    <span>
                                      {report.label}
                                      {report.score !== null ? ` · ${report.score}/100` : ''}
                                    </span>
                                  </span>
                                  <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                    {highCount}H · {medCount}M · {lowCount}L · {report.coverage}
                                  </span>
                                </button>
                              ) : (
                                <Tooltip
                                  content="No Scan report supplied in WS2 r8 (only 1 of 990 items has a captured report; absence ≠ SAFE or failure). Click to inspect or load a local Scan JSON."
                                  align="right"
                                >
                                  <button
                                    type="button"
                                    onClick={() => openDrawer(item, 'scan')}
                                    className="inline-flex items-center gap-1 font-mono text-label-sm text-light-on-surface-variant/60 dark:text-dark-on-surface-variant/60 hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
                                  >
                                    <Icon name="wb:unknown" size="xs" />
                                    <span>Not supplied</span>
                                  </button>
                                </Tooltip>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Smart Pagination Bar for large sets */}
                <div className="px-3 py-2 border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container/30 dark:bg-dark-surface-container/30 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3 font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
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
                        <option value={200}>200</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-0.5 px-2 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Icon name="chevron_left" size="xs" />
                      <span>Prev</span>
                    </button>

                    {getPageNumbers(safePage, totalPages).map((entry, idx) =>
                      entry === 'ellipsis' ? (
                        <span
                          key={`ellipsis-${idx}`}
                          className="px-1.5 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                        >
                          …
                        </span>
                      ) : (
                        <button
                          key={entry}
                          type="button"
                          aria-current={entry === safePage ? 'page' : undefined}
                          onClick={() => setPage(entry)}
                          className={`min-w-[28px] px-2 py-1 rounded font-mono text-label-sm tabular-nums cursor-pointer transition-colors ${
                            entry === safePage
                              ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-medium'
                              : 'border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                          }`}
                        >
                          {entry}
                        </button>
                      )
                    )}

                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-0.5 px-2 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <span>Next</span>
                      <Icon name="chevron_right" size="xs" />
                    </button>

                    <button
                      type="button"
                      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                      className="ml-1 inline-flex items-center gap-0.5 px-2 py-1 rounded text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                      title="Scroll back to top"
                    >
                      <Icon name="arrow_up" size="xs" />
                      <span>Top</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* =================================================================== */}
      {/* SIDE-BY-SIDE COMPARE MODAL (BROWSE-003)                             */}
      {/* =================================================================== */}
      {compareOpen && compareItems.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-gutter-md"
          onClick={() => setCompareOpen(false)}
        >
          <section
            role="dialog"
            aria-label="Compare pinned Catalog items"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl max-h-[88vh] rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant shadow-2xl flex flex-col overflow-hidden"
          >
            <header className="px-gutter-xl py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-2">
                <Icon name="compare" size="sm" className="text-light-primary dark:text-dark-primary" />
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Compare pinned items ({compareItems.length})
                </h2>
                <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hidden sm:inline">
                  · Closing returns to your exact search, filter, and page position
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
              >
                <Icon name="close" size="xs" />
                <span>Close</span>
              </button>
            </header>

            <div className="flex-1 overflow-auto p-gutter-xl">
              <div
                className={`grid grid-cols-1 ${
                  compareItems.length === 2
                    ? 'md:grid-cols-2'
                    : compareItems.length >= 3
                      ? 'md:grid-cols-3'
                      : ''
                } gap-gutter-lg`}
              >
                {compareItems.map((item) => {
                  const rep = getScanReport(item);
                  const tone = rep ? classifyVerdict(rep) : null;
                  const vis = tone ? getVerdictVisual(tone) : null;
                  const fw = frameworkById.get(item.framework);
                  const isSel = selectedSet.has(item.id);
                  return (
                    <article
                      key={item.id}
                      className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            <span className={`font-medium ${getFrameworkColor(item.framework).text}`}>
                              {item.frameworkName}
                            </span>
                            <span aria-hidden="true">/</span>
                            <span className="inline-flex items-center gap-1">
                              <Icon
                                name={KIND_META[item.kind].icon}
                                size="xs"
                                className={KIND_META[item.kind].colorClass}
                              />
                              <span>{item.kind}</span>
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>v{item.version}</span>
                          </div>
                          <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface break-words mt-0.5">
                            {item.title}
                          </h3>
                          <p className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
                            {item.itemId}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleComparePin(item)}
                          aria-label={`Remove ${item.title} from comparison`}
                          className="p-1 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer shrink-0"
                        >
                          <Icon name="close" size="xs" />
                        </button>
                      </div>

                      <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface leading-relaxed">
                        {item.description}
                      </p>

                      <dl className="flex flex-col gap-2 pt-gutter-sm border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-body-sm">
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Scan verdict
                          </dt>
                          <dd
                            className={`inline-flex items-center gap-1 font-mono text-label-sm font-medium ${
                              vis ? vis.textClass : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                            }`}
                          >
                            <Icon name={vis ? vis.icon : 'wb:unknown'} size="xs" />
                            <span>
                              {rep
                                ? `${rep.label}${rep.score !== null ? ` (${rep.score}/100)` : ''}`
                                : 'Not supplied'}
                            </span>
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Category
                          </dt>
                          <dd className="text-label-sm text-light-on-surface dark:text-dark-on-surface">
                            {fw ? categoryTitleFor(fw.category) : '—'}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Catalog profiles
                          </dt>
                          <dd className="font-mono text-label-sm tabular-nums text-light-on-surface dark:text-dark-on-surface">
                            {item.clients.length} of {allStaticData.clients.length} CLIs
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Config variables
                          </dt>
                          <dd className="font-mono text-label-sm tabular-nums text-light-on-surface dark:text-dark-on-surface">
                            {item.inputDefinitions?.length ?? 0}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Content SHA-256
                          </dt>
                          <dd className="font-mono text-label-sm text-light-on-surface dark:text-dark-on-surface">
                            {shortHash(item.contentSha256, 12)}
                          </dd>
                        </div>
                      </dl>

                      <div className="mt-auto pt-gutter-sm border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleItem(item.id)}
                          className={`flex-1 px-3 py-1.5 rounded-md font-body text-label-sm font-medium cursor-pointer transition-colors ${
                            isSel
                              ? 'border border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                              : 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-90'
                          }`}
                        >
                          {isSel
                            ? 'Selected'
                            : mode === 'admin'
                              ? 'Include item'
                              : 'Add extra'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCompareOpen(false);
                            openDrawer(item, 'overview');
                          }}
                          className="px-2.5 py-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
                        >
                          Inspect
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* =================================================================== */}
      {/* SLIDE-OVER INSPECTOR & ACTIONABLE SCAN REPORT DRAWER (520px)        */}
      {/* Supports ↑ / ↓ keyboard stepping through filteredItems (BROWSE-002) */}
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
            className="w-full max-w-[520px] h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-l border-light-outline-variant dark:border-dark-outline-variant shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Drawer Header with keyboard stepping (BROWSE-002) and Compare pin */}
            <div className="px-gutter-xl py-gutter-lg border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {drawerIndex >= 0 && (
                    <>
                      <span>
                        {drawerIndex + 1} / {filteredItems.length}
                      </span>
                      <div className="inline-flex items-center gap-0.5 ml-1">
                        <Tooltip content="Previous item (↑)" align="left">
                          <button
                            type="button"
                            onClick={() => stepDrawer(-1)}
                            aria-label="Previous item"
                            className="p-1 rounded border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                          >
                            <Icon name="expand_less" size="xs" />
                          </button>
                        </Tooltip>
                        <Tooltip content="Next item (↓)" align="left">
                          <button
                            type="button"
                            onClick={() => stepDrawer(1)}
                            aria-label="Next item"
                            className="p-1 rounded border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                          >
                            <Icon name="expand_more" size="xs" />
                          </button>
                        </Tooltip>
                      </div>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Tooltip
                    content={
                      compareIds.includes(drawerItem.id)
                        ? 'Unpin from side-by-side comparison'
                        : 'Pin to compare side by side'
                    }
                    align="right"
                  >
                    <button
                      type="button"
                      onClick={() => toggleComparePin(drawerItem)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-body text-label-sm cursor-pointer ${
                        compareIds.includes(drawerItem.id)
                          ? 'bg-light-primary-container/50 dark:bg-dark-secondary-container border-light-primary dark:border-dark-primary text-light-on-surface dark:text-dark-on-surface'
                          : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                      }`}
                    >
                      <Icon name="compare" size="xs" />
                      <span>{compareIds.includes(drawerItem.id) ? 'Pinned' : 'Compare'}</span>
                    </button>
                  </Tooltip>
                  <button
                    type="button"
                    onClick={() => setDrawerItemId(null)}
                    aria-label="Close inspector"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
                  >
                    <Icon name="close" size="xs" />
                    <span>Close</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="flex items-center gap-2 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className={`font-medium ${getFrameworkColor(drawerItem.framework).text}`}>
                    {drawerItem.frameworkName}
                  </span>
                  <span aria-hidden="true">/</span>
                  <span className="inline-flex items-center gap-1">
                    <Icon
                      name={KIND_META[drawerItem.kind].icon}
                      size="xs"
                      className={KIND_META[drawerItem.kind].colorClass}
                    />
                    <span>{drawerItem.kind}</span>
                  </span>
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
                      : 'Add extra for every Tool'}
                </button>
                <Tooltip content="Copy full 64-character content SHA-256" align="right">
                  <button
                    type="button"
                    onClick={() => handleCopySha(drawerItem.contentSha256)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer whitespace-nowrap"
                  >
                    <Icon name="copy" size="xs" />
                    <span>Copy SHA</span>
                  </button>
                </Tooltip>
              </div>

              <div className="flex items-center gap-gutter-lg">
                {(
                  [
                    ['overview', 'Overview', 'wb:catalog'],
                    [
                      'scan',
                      drawerScanReport
                        ? `Scan report (${drawerScanReport.findings.length})`
                        : 'Scan report',
                      'wb:scan',
                    ],
                    ['plan', 'Plan route', 'wb:preview'],
                  ] as const
                ).map(([tabId, label, iconName]) => (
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
                    className={`inline-flex items-center gap-1.5 pb-2.5 font-body text-label-md border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                      drawerTab === tabId
                        ? 'border-light-primary dark:border-dark-primary text-light-on-surface dark:text-dark-on-surface font-medium'
                        : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    <Icon name={iconName} size="xs" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Drawer Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-gutter-xl flex flex-col gap-gutter-lg">
              {drawerTab === 'overview' && (() => {
                const fw = frameworkById.get(drawerItem.framework);
                const scanTone = drawerScanReport ? classifyVerdict(drawerScanReport) : null;
                const scanVisual = scanTone ? getVerdictVisual(scanTone) : null;
                const unsupportedCatalogClis = allStaticData.clients.filter(
                  (c) => !drawerItem.clients.includes(c.id)
                );

                return (
                  <>
                    {mode === 'admin' && wholeSet.has(drawerItem.frameworkName) && (
                      <p className="inline-flex items-center gap-1.5 font-body text-body-sm text-success">
                        <Icon name="wb:policy" size="sm" />
                        <span>Covered by whole-source Permit rule for {drawerItem.frameworkName}.</span>
                      </p>
                    )}
                    {mode === 'admin' && prohibitedSet.has(drawerItem.frameworkName) && (
                      <p className="inline-flex items-center gap-1.5 font-body text-body-sm text-light-error dark:text-dark-error">
                        <Icon name="block" size="sm" />
                        <span>Prohibited by framework rule for {drawerItem.frameworkName}.</span>
                      </p>
                    )}
                    {mode === 'user' && baseItemSet.has(drawerItem.id) && (
                      <p className="inline-flex items-center gap-1.5 font-body text-body-sm text-success">
                        <Icon name="wb:clients" size="sm" />
                        <span>Already included via your selected CLI base framework in Tools and bases.</span>
                      </p>
                    )}

                    <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface leading-relaxed">
                      {drawerItem.description}
                    </p>

                    {/* Quick Scan Summary Callout in Overview (dynamic tone & icon!) */}
                    <div className="p-gutter-md rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-md">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Scan verdict
                        </span>
                        {drawerScanReport && scanVisual ? (
                          <span
                            className={`inline-flex items-center gap-1.5 font-title text-title-sm tabular-nums ${scanVisual.textClass}`}
                          >
                            <Icon name={scanVisual.icon} size="sm" />
                            <span>
                              {drawerScanReport.label}
                              {drawerScanReport.score !== null ? ` · Score ${drawerScanReport.score}/100` : ''}{' '}
                              ({drawerScanReport.findings.length} findings · {drawerScanReport.coverage})
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                            <Icon name="wb:unknown" size="sm" className="opacity-70" />
                            <span>Not supplied in pinned WS2 r8 capture</span>
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setDrawerTab('scan')}
                        className="inline-flex items-center gap-1 font-body text-label-sm font-medium text-light-primary dark:text-dark-primary hover:underline cursor-pointer shrink-0"
                      >
                        <span>{drawerScanReport ? 'View findings' : 'Details'}</span>
                        <Icon name="wb:arrow-right" size="xs" />
                      </button>
                    </div>

                    {/* Grounded Metadata (replaces misleading description byte count) */}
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
                          Category
                        </dt>
                        <dd className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface mt-0.5">
                          {fw ? categoryTitleFor(fw.category) : '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Source state
                        </dt>
                        <dd className="font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface mt-0.5">
                          {fw ? fw.state : '—'}
                        </dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center gap-1">
                          <span>Supported Catalog CLI profiles</span>
                          <InfoHint
                            label="About supported CLI profiles"
                            message="WS2 r8 includes 9 pinned Catalog profiles. CLIs without a Catalog profile (such as Gemini CLI) cannot be planned or admitted by Core policy preview."
                          />
                        </dt>
                        <dd className="font-mono text-label-sm text-light-on-surface dark:text-dark-on-surface mt-1 flex flex-wrap gap-x-2 gap-y-1">
                          {drawerItem.clients.map((cid) => {
                            const cli = allStaticData.clients.find((c) => c.id === cid);
                            const isMine = selectedClientIds.includes(cid);
                            return (
                              <span
                                key={cid}
                                className={
                                  isMine
                                    ? 'text-light-primary dark:text-dark-primary font-medium'
                                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                                }
                              >
                                {cli?.name ?? cid}
                                {isMine ? ' (yours)' : ''}
                              </span>
                            );
                          })}
                          {unsupportedCatalogClis.length > 0 && (
                            <span className="text-warning">
                              · No profile: {unsupportedCatalogClis.map((c) => c.name).join(', ')}
                            </span>
                          )}
                        </dd>
                      </div>
                      {drawerScanReport && (
                        <div className="col-span-2">
                          <dt className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Scanned artifact files
                          </dt>
                          <dd className="font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface tabular-nums mt-0.5">
                            {drawerScanReport.filesCount} scanned · {drawerScanReport.notAnalysed.length} not analysed
                          </dd>
                        </div>
                      )}
                    </dl>

                    {/* Configurable Inputs */}
                    {drawerItem.inputDefinitions && drawerItem.inputDefinitions.length > 0 && (
                      <div className="flex flex-col gap-gutter-sm pt-gutter-md border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                        <h3 className="inline-flex items-center gap-1.5 font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                          <Icon name="wb:tools" size="xs" />
                          <span>Config variables for Tool setup ({drawerItem.inputDefinitions.length})</span>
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

                    {/* Admin direct links to Evidence & Rules */}
                    {mode === 'admin' && (
                      <div className="pt-gutter-md border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenEvidenceFor(drawerItem.id)}
                          className="inline-flex items-center gap-1 font-body text-label-sm font-medium text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                        >
                          <Icon name="wb:scan" size="xs" />
                          <span>Open in Evidence &amp; record disposition</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDrawerItemId(null);
                            onNavigate('review');
                          }}
                          className="inline-flex items-center gap-1 font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:underline cursor-pointer"
                        >
                          <Icon name="wb:review" size="xs" />
                          <span>Author rule in Rules &amp; review</span>
                        </button>
                      </div>
                    )}
                  </>
                );
              })()}

              {/* ============================================================= */}
              {/* TAB 2: ACTIONABLE SCAN REPORT (EVID-005 / EVID-006 / SCAN-010) */}
              {/* ============================================================= */}
              {drawerTab === 'scan' && (
                <>
                  {!drawerScanReport ? (
                    <div className="flex flex-col gap-gutter-md">
                      <div className="p-gutter-lg rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
                        <div className="flex items-center gap-2">
                          <Icon name="wb:unknown" size="md" className="text-light-on-surface-variant dark:text-dark-on-surface-variant" />
                          <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                            No Scan report supplied for this item
                          </h3>
                        </div>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                          This workspace runs against the pinned WS2 r8 capture without a live Scan API connection (<span className="font-mono">scanRelease: not-supplied</span>). Only{' '}
                          <span className="font-mono text-light-on-surface dark:text-dark-on-surface">
                            superpowers.skill.brainstorming
                          </span>{' '}
                          includes a captured Scan bundle; the remaining{' '}
                          <strong className="font-mono tabular-nums text-light-on-surface dark:text-dark-on-surface">
                            {remainingNotSupplied.toLocaleString()}
                          </strong>{' '}
                          offered {remainingNotSupplied === 1 ? 'item has' : 'items have'}{' '}
                          <span className="font-mono">not-supplied</span> status and are never fabricated.
                        </p>
                        {effectivePersona === 'individual' && (
                          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            For personal setups, inspecting unscanned content is optional and does not block selecting this item.
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-gutter-sm pt-2">
                          <Tooltip
                            content="Simulated local browser import — kept for this session only, not persisted to a Scan store"
                            align="left"
                          >
                            <button
                              type="button"
                              onClick={() => scanFileInputRef.current?.click()}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
                            >
                              <Icon name="wb:byo" size="xs" />
                              <span>Load Scan JSON (session only)</span>
                            </button>
                          </Tooltip>
                          {brainstormingItem && (
                            <button
                              type="button"
                              onClick={() => openDrawer(brainstormingItem, 'scan')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-light-outline dark:border-dark-outline font-body text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                            >
                              <Icon name="wb:scan" size="xs" />
                              <span>View captured Scan report</span>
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
                      const verdictTone = classifyVerdict(drawerScanReport);
                      const verdictVisual = getVerdictVisual(verdictTone);

                      return (
                        <div className="flex flex-col gap-gutter-lg">
                          {/* Verdict & Score Header (dynamic tone & icon!) */}
                          <div className={`p-gutter-lg rounded-md border flex flex-col gap-gutter-sm ${verdictVisual.panelClass}`}>
                            <div className="flex items-center justify-between gap-gutter-md">
                              <span
                                className={`inline-flex items-center gap-1.5 font-title text-title-lg ${verdictVisual.textClass}`}
                              >
                                <Icon name={verdictVisual.icon} size="md" />
                                <span>{drawerScanReport.label}</span>
                              </span>
                              {drawerScanReport.score !== null && (
                                <span className="font-mono text-title-lg font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                                  {drawerScanReport.score} / 100
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              <span>
                                Coverage:{' '}
                                <strong className="text-light-on-surface dark:text-dark-on-surface">
                                  {drawerScanReport.coverage}
                                  {drawerScanReport.reason ? ` (${drawerScanReport.reason})` : ''}
                                </strong>
                              </span>
                              {drawerScanReport.scanner && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono">{drawerScanReport.scanner}</span>
                                </>
                              )}
                              {drawerScanReport.scannedAt && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">
                                    {drawerScanReport.scannedAt.slice(0, 10)}
                                  </span>
                                </>
                              )}
                            </div>

                            <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              Source: <strong className="text-light-on-surface dark:text-dark-on-surface">{drawerScanReport.sourceLabel}</strong>
                              {drawerScanReport.isImported && ' (browser session only — not persisted)'}
                            </p>
                          </div>

                          {/* Distinct Acquisition, Authentication, Applicability, Provenance (EVID-005 / SCAN-010) */}
                          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm text-body-sm">
                            <div className="p-gutter-md rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                              <dt className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                Acquisition
                              </dt>
                              <dd className="font-mono text-label-sm text-light-on-surface dark:text-dark-on-surface mt-0.5">
                                {drawerScanReport.acquisition} ({drawerScanReport.acquisitionStatus})
                              </dd>
                              <dd className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                                Live advisories: {drawerScanReport.liveAdvisoriesAvailable ? 'available' : 'not available'}
                              </dd>
                            </div>

                            <div className="p-gutter-md rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                              <dt className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                Authentication
                              </dt>
                              <dd className="font-mono text-label-sm text-light-on-surface dark:text-dark-on-surface mt-0.5">
                                {drawerScanReport.authentication}
                                {drawerScanReport.verificationStatus ? ` · ${drawerScanReport.verificationStatus}` : ''}
                              </dd>
                              <dd className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 break-all">
                                {drawerScanReport.signerIdentity ?? 'No signer'}
                                {drawerScanReport.signedAt ? ` · ${drawerScanReport.signedAt}` : ''}
                                {typeof drawerScanReport.withdrawn === 'boolean'
                                  ? ` · withdrawn: ${String(drawerScanReport.withdrawn)}`
                                  : ''}
                              </dd>
                            </div>

                            <div className="sm:col-span-2 p-gutter-md rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                              <dt className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                Applicability ({drawerScanReport.applicabilityStatus})
                              </dt>
                              <dd className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface mt-0.5">
                                {drawerScanReport.applicabilityReason}
                              </dd>
                              {(drawerScanReport.routing || drawerScanReport.scanKey) && (
                                <dd className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1 break-all">
                                  {[drawerScanReport.routing, drawerScanReport.scanKey]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </dd>
                              )}
                            </div>
                          </dl>

                          {/* Scanner Tools Breakdown including mode (SCAN-007) */}
                          {drawerScanReport.tools.length > 0 && (
                            <div className="flex flex-col gap-1.5">
                              <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                                Analyzers ({drawerScanReport.filesCount} files scanned)
                              </h3>
                              <table className="w-full text-left border-collapse text-body-sm">
                                <thead>
                                  <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                    <th className="py-1.5 font-medium">Tool</th>
                                    <th className="py-1.5 font-medium">Mode</th>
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
                                      <td className="py-1.5 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                        {t.mode}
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

                          {/* Footer actions: Deep-link to Evidence + Export original evidence JSON (EVID-006) + Replace */}
                          <div className="pt-gutter-sm border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenEvidenceFor(drawerItem.id)}
                              className="inline-flex items-center gap-1 font-body text-label-md font-medium text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                            >
                              <span>Open full Evidence &amp; dispositions</span>
                              <Icon name="wb:arrow-right" size="xs" />
                            </button>
                            <div className="flex items-center gap-3">
                              <Tooltip content="Download the retained Scan JSON bytes without refreshing freshness" align="right">
                                <button
                                  type="button"
                                  onClick={() => handleDownloadScanJson(drawerItem, drawerScanReport)}
                                  className="inline-flex items-center gap-1 font-body text-label-sm text-light-on-surface dark:text-dark-on-surface hover:underline cursor-pointer"
                                >
                                  <Icon name="download" size="xs" />
                                  <span>Export JSON</span>
                                </button>
                              </Tooltip>
                              <button
                                type="button"
                                onClick={() => scanFileInputRef.current?.click()}
                                className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline cursor-pointer"
                              >
                                Replace JSON
                              </button>
                            </div>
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
                              Captured preview writes ({drawerPlan.result.operations.length} files · preview-only)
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
