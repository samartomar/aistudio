import pinnedCatalogRaw from '../data/pinnedCatalog.json';
import pinnedCapturesRaw from '../data/pinnedCaptures.json';

export type RoleId = 'admin' | 'enterprise' | 'individual';

export type PlaceId =
  | 'record'
  | 'organization'
  | 'versions'
  | 'catalog'
  | 'own'
  | 'evidence'
  | 'review'
  | 'publish'
  | 'team'
  | 'targets'
  | 'tool-setup'
  | 'project'
  | 'reuse'
  | 'profiles'
  | 'diagnostics'
  | 'reports';

export type StateTone = 'saved' | 'empty' | 'attention' | 'wait' | 'ask' | 'unavailable' | 'neutral';

export type RuleEffect = 'Permit' | 'Require' | 'Recommend' | 'Prohibit';
export type RuleScope = 'Framework default' | 'Catalog item exception' | 'Repository override';
export type RulePlacement = 'Project' | 'Organization' | 'User';
export type McpPermission = 'Inherit' | 'Permit' | 'Prohibit';
export type CatalogCategory =
  | 'workflow-framework'
  | 'domain-skills'
  | 'guidance'
  | 'ai-setup'
  | 'unknown';

export type ProjectActivityWord =
  | 'Not asked in this visit'
  | 'Asking Core…'
  | 'Plan shown; nothing written'
  | 'Not planned; see the panel’s answer'
  | 'Review prepared, not approved'
  | 'Review cancelled; nothing applied'
  | 'Review out of date; prepare again'
  | 'Applied after review'
  | 'Installed files read';

export interface ClientInfo {
  id: string;
  name: string;
  shortName: string;
  configDir: string;
  nativeSupported: boolean;
  catalogProfileSupported: boolean;
  profileVersion?: number;
  profileSha256?: string;
  surface: 'cli' | 'ide';
}

export interface FrameworkInfo {
  id: string;
  frameworkId: string;
  name: string;
  category: CatalogCategory;
  state: 'ready' | 'preview';
  version: string;
  browseFingerprint: string;
  description: string;
  itemCount: number;
  sourceRepository?: string;
  sourceCommit?: string;
}

export interface InputDefinition {
  name: string;
  description: string;
  required: boolean;
  secret: boolean;
  hasDefault: boolean;
  defaultValue?: string;
  destinations: Array<{ root: string; path: string; at?: string }>;
}

export interface CatalogScanFinding {
  id: string;
  ruleId?: string;
  tool?: string;
  severity: 'pass' | 'info' | 'warning' | 'high' | 'medium' | 'low';
  title: string;
  detail: string;
  path?: string;
  line?: number;
  confidence?: string;
  fingerprint?: string;
}

export interface CatalogItem {
  id: string;
  itemId: string;
  title: string;
  framework: string;
  frameworkKey: string;
  frameworkName: string;
  kind: 'skill' | 'agent' | 'hook' | 'rule' | 'mcp' | 'command' | 'document' | 'ai-setup';
  version: string;
  contentSha256: string;
  description: string;
  bytes: number;
  clients: string[];
  scanStatus: 'pass' | 'caution' | 'stop' | 'not-supplied';
  scanEvidenceCaptured: boolean;
  scanSummary: string;
  findings: CatalogScanFinding[];
  inputDefinitions?: InputDefinition[];
  mcpItem?: string;
  upstreamInstaller?: string[];
}

export interface PolicyRule {
  id: string;
  subject: string;
  subjectKind: 'framework' | 'item' | 'source';
  scope: RuleScope;
  effect: RuleEffect;
  placement: RulePlacement;
  clis: string[];
  repositories: string;
}

export interface OwnSourceRecord {
  id: string;
  sourceType: 'pypi' | 'oci' | 'https' | 'classify';
  artifactType: 'skill' | 'agent' | 'rule' | 'mcp' | 'document';
  location: string;
  sha256: string;
  platform?: string;
  status: string;
}

export interface SourceFileEntry {
  id: string;
  name: string;
  path: string;
  sharedWithMembers: boolean;
}

export interface FindingDisposition {
  id: string;
  itemId: string;
  findingTitle: string;
  disposition: 'acknowledged' | 'mitigated' | 'accepted-risk' | 'false-positive';
  organization: string;
  reviewer: string;
  reason: string;
  conditions?: string;
  gapsAccepted?: string;
  reviewByDate?: string;
  recordedAt: string;
}

export interface VersionPins {
  core?: string;
  catalog?: string;
  scan?: string;
  catalogCommit?: string;
  versionSetName?: string;
}

export interface InstalledChange {
  id: string;
  targetPath: string;
  cli: string;
  ownerRule: string;
  effectOnRemoval: string;
  status: 'Active' | 'Removed';
}

export interface CoreAdmissionDenial {
  code: string;
  reason: string;
  rule: string;
  managementId: string;
  step: number;
  message: string;
}

export interface CoreAdmissionEntry {
  client: string;
  status: string;
  value: {
    admitted: boolean;
    denials: CoreAdmissionDenial[];
    advisory: unknown[];
    fulfilment: unknown[];
    scanSigners: unknown;
  };
}

export interface CoreEvaluationResult {
  status: 'preview' | 'unavailable';
  httpStatus: 200 | 422;
  error?: string;
  refusedClients?: string[];
  checkedAt: string;
  scopeChecked: string;
  comparedRepo: string;
  ruleCount: number;
  policySchema?: string;
  policyId?: string;
  allowedFrameworks?: string[];
  obligationCounts?: { permitted: number; prohibited: number };
  admission?: CoreAdmissionEntry[];
  matchesCapturedBaseline?: boolean;
  conflicts: Array<{ subject: string; message: string }>;
  effectiveSummary: Array<{
    subject: string;
    effectiveOutcome: string;
    targets: string;
    placement: RulePlacement;
  }>;
}

export interface PreparedReview {
  id: string;
  clientId: string;
  clientName: string;
  scope: 'project' | 'user';
  preparedAt: string;
  items: Array<{ id: string; title: string; path: string; operation: 'create' | 'update' }>;
  recipeOrigin?: string;
  approved: boolean;
}

export interface AdminDraft {
  organization: string;
  organizationId: string;
  accountable: string;
  accountableContact: string;
  policyRepository: string;
  policyLabel: string;
  clients: string[];
  versions: VersionPins;
  items: string[];
  source: string;
  ownSources: OwnSourceRecord[];
  files: SourceFileEntry[];
  personalFilePermission: boolean;
  startingPolicyTemplate: string;
  startingFramework: string;
  importedStartingPolicy: string;
  mcpPermission: McpPermission;
  rules: PolicyRule[];
  ruleEditorClis: string[];
  coreCheckScope: string;
  repositoriesToCompare: string;
  reviewedSignature: string | null;
  reviewTimestamp: string | null;
}

export interface UserDraft {
  clients: string[];
  bases: Record<string, string>;
  baseItems: Record<string, string[]>;
  items: string[];
  guides: 'omitted' | 'included' | 'excluded';
  toolExclusions: string[];
  toolClientExclusions: string[];
  toolPlatform?: string;
  instructions: string;
  instructionUpdates: 'reviewed' | 'allowed';
  firstTask: string;
  scope: 'project' | 'user';
  source: string;
  ownSources: OwnSourceRecord[];
  files: SourceFileEntry[];
  inputValues: Record<string, Record<string, string>>;
  pinnedCatalogCommit?: string;
  format: string;
}

export interface PublishedSelection {
  revision: string;
  origin: 'shared locally' | 'opened from a file' | 'github';
  publishedAt: string;
  publisher: string;
  repository?: string;
  branch?: string;
  commitSha?: string;
  selection: {
    organization: string;
    organizationId: string;
    accountable: string;
    clients: string[];
    items: string[];
    permittedFrameworks: string[];
    prohibitedFrameworks: string[];
    rules: PolicyRule[];
    mcpPermission: McpPermission;
    personalFilePermission: boolean;
    excludedItems: string[];
    versions: VersionPins;
    sharedFiles: SourceFileEntry[];
  };
}

export interface ProfileRecord {
  id: string;
  name: string;
  author: string;
  description: string;
  clients: string[];
  bases: Record<string, string>;
  baseItems?: Record<string, string[]>;
  items: string[];
  guides: 'omitted' | 'included' | 'excluded';
  firstTask: string;
  toolExclusions?: string[];
  toolClientExclusions?: string[];
  toolPlatform?: string;
  instructions?: string;
  instructionUpdates?: 'reviewed' | 'allowed';
  scope?: 'project' | 'user';
  builtIn?: boolean;
}

export interface HostEnvironment {
  projectFolder: string;
  hostCorePath: string;
  catalogRepo: string;
  catalogCommit: string;
  uiCommit: string;
  candidate: string;
  installedVersions: {
    core: string;
    catalog: string;
    scan: string;
  };
  catalogVerification: {
    status: string;
    source: string;
    documents: number;
  };
  scanReleaseStatus: string;
  managedMode: boolean;
  signedOut: boolean;
  managedPolicyRead: boolean;
  githubDestination: {
    repository: string;
    baseBranch: string;
    policyPath: string;
  };
  accountLogin: string;
}

export interface WorkbenchStore {
  role: RoleId;
  activePlace: PlaceId;
  priorPlaces: Record<RoleId, PlaceId>;
  host: HostEnvironment;
  adminDraft: AdminDraft;
  enterpriseDraft: UserDraft;
  individualDraft: UserDraft;
  published: PublishedSelection | null;
  policyHistory: PublishedSelection[];
  findingDispositions: FindingDisposition[];
  installedChanges: InstalledChange[];
  profiles: ProfileRecord[];
}

export interface WorkbenchStaticData {
  clients: ClientInfo[];
  frameworks: FrameworkInfo[];
  items: CatalogItem[];
}

const PKG_BY_NAME = Object.fromEntries(
  pinnedCapturesRaw.identities.packages.map((p) => [p.name, p])
) as Record<'core' | 'catalog' | 'scan', { name: string; version: string; sha256: string; commit: string }>;

export const PINNED_WS2_R8 = {
  ...pinnedCapturesRaw,
  identities: {
    ...pinnedCapturesRaw.identities,
    packages: {
      core: PKG_BY_NAME.core,
      catalog: PKG_BY_NAME.catalog,
      scan: PKG_BY_NAME.scan,
    },
    packageList: pinnedCapturesRaw.identities.packages,
    catalogVerification: {
      state: pinnedCapturesRaw.identities.verification.status,
      method: pinnedCapturesRaw.identities.verification.source,
      documents: pinnedCapturesRaw.identities.verification.checked.documents,
      sources: pinnedCapturesRaw.identities.sources.length,
      profiles: pinnedCapturesRaw.identities.profiles.length,
    },
  },
};

// Map real Catalog profiles from captures/installed-and-catalog-identities.json
const PROFILE_MAP = new Map(
  pinnedCapturesRaw.identities.profiles.map((p) => [p.id, p])
);

const CLIENT_METADATA: Array<{
  id: string;
  name: string;
  shortName: string;
  configDir: string;
  nativeSupported: boolean;
  surface: 'cli' | 'ide';
}> = [
  { id: 'claude-code', name: 'Claude Code', shortName: 'claude', configDir: '.claude', nativeSupported: true, surface: 'cli' },
  { id: 'codex', name: 'Codex', shortName: 'codex', configDir: '.codex', nativeSupported: true, surface: 'cli' },
  { id: 'antigravity', name: 'Antigravity', shortName: 'antigravity', configDir: '.antigravity', nativeSupported: true, surface: 'ide' },
  { id: 'copilot', name: 'GitHub Copilot', shortName: 'copilot', configDir: '.github/copilot', nativeSupported: true, surface: 'ide' },
  { id: 'cursor', name: 'Cursor', shortName: 'cursor', configDir: '.cursor', nativeSupported: true, surface: 'ide' },
  { id: 'kiro', name: 'Kiro', shortName: 'kiro', configDir: '.kiro', nativeSupported: true, surface: 'ide' },
  { id: 'kimi', name: 'Kimi', shortName: 'kimi', configDir: '.kimi', nativeSupported: true, surface: 'cli' },
  { id: 'opencode', name: 'OpenCode', shortName: 'opencode', configDir: '.opencode', nativeSupported: true, surface: 'cli' },
  { id: 'dsh', name: 'DeepSeek Harness (dsh)', shortName: 'dsh', configDir: '.dsh', nativeSupported: false, surface: 'cli' },
  { id: 'gemini', name: 'Gemini CLI', shortName: 'gemini', configDir: '.gemini', nativeSupported: false, surface: 'cli' },
];

export const CLI_CLIENTS: ClientInfo[] = CLIENT_METADATA.map((meta) => {
  const profile = PROFILE_MAP.get(meta.id);
  return {
    ...meta,
    catalogProfileSupported: Boolean(profile),
    profileVersion: profile?.version,
    profileSha256: profile?.sha256,
  };
});

const SUPPORTED_PROFILE_CLIENT_IDS = CLI_CLIENTS.filter((c) => c.catalogProfileSupported).map((c) => c.id);

// Index real upstream source pins per framework sha256 from identities.sources
const SOURCE_PIN_BY_SHA = new Map(
  pinnedCapturesRaw.identities.sources.map((src) => [
    src.sha256,
    src.pins && src.pins.length > 0 ? src.pins[0] : null,
  ])
);

const VALID_CATEGORIES = new Set<CatalogCategory>([
  'workflow-framework',
  'domain-skills',
  'guidance',
  'ai-setup',
  'unknown',
]);

const ITEM_COUNTS_BY_FW = new Map<string, number>();
for (const rawItem of pinnedCatalogRaw.items) {
  ITEM_COUNTS_BY_FW.set(rawItem.framework, (ITEM_COUNTS_BY_FW.get(rawItem.framework) ?? 0) + 1);
}

const FW_ID_BY_SHA = new Map<string, string>();
for (const rawFw of pinnedCatalogRaw.frameworks) {
  FW_ID_BY_SHA.set(rawFw.id, rawFw.frameworkId);
}

export const FRAMEWORKS: FrameworkInfo[] = pinnedCatalogRaw.frameworks.map((rawFw) => {
  const pin = SOURCE_PIN_BY_SHA.get(rawFw.id);
  const rawCat = (rawFw as { category?: string }).category;
  const category: CatalogCategory =
    rawCat && VALID_CATEGORIES.has(rawCat as CatalogCategory)
      ? (rawCat as CatalogCategory)
      : 'unknown';
  const count = ITEM_COUNTS_BY_FW.get(rawFw.id) ?? 0;
  const repoLabel =
    pin && 'repository' in pin && typeof pin.repository === 'string'
      ? pin.repository
      : undefined;
  const commitLabel =
    pin && 'commit' in pin && typeof pin.commit === 'string'
      ? pin.commit
      : undefined;
  const browseFp = rawFw.browseFingerprint ?? rawFw.id;
  const versionLabel = commitLabel ? commitLabel.slice(0, 7) : browseFp.slice(0, 7);

  return {
    id: rawFw.id,
    frameworkId: rawFw.frameworkId,
    name: rawFw.name,
    category,
    state: rawFw.state === 'ready' ? 'ready' : 'preview',
    version: versionLabel,
    browseFingerprint: browseFp,
    itemCount: count,
    sourceRepository: repoLabel,
    sourceCommit: commitLabel,
    description: repoLabel
      ? `Pinned Catalog source (${rawFw.frameworkId}) · ${count} items · ${repoLabel.replace(/^https?:\/\//, '')}${commitLabel ? ` @ ${commitLabel.slice(0, 7)}` : ''}`
      : `Pinned Catalog framework (${rawFw.frameworkId}) · ${count} items · fingerprint ${browseFp.slice(0, 12)}`,
  };
});

// Build the exact captured scan findings for superpowers.skill.brainstorming
const CAPTURED_SCAN_ITEM_ID =
  pinnedCatalogRaw.items.find((i) => i.itemId === 'superpowers.skill.brainstorming')?.id ?? '';
const CAPTURED_SCAN_SUMMARY = pinnedCapturesRaw.scanEvidence.assessment.summary;

const CAPTURED_FINDINGS: CatalogScanFinding[] = pinnedCapturesRaw.scanEvidence.assessment.findings.map(
  (f, idx) => ({
    id: `scan-${idx + 1}-${f.ruleId}`,
    ruleId: f.ruleId,
    tool: f.tool,
    severity:
      f.severity === 'HIGH'
        ? 'high'
        : f.severity === 'MEDIUM'
          ? 'medium'
          : 'low',
    title: `${f.code} (${f.path}${f.line ? `:${f.line}` : ''})`,
    detail: f.text,
    path: f.path,
    line: f.line,
    confidence: String(f.confidence),
    fingerprint: f.fingerprint ?? undefined,
  })
);

const CAPTURED_HIGH_COUNT = CAPTURED_FINDINGS.filter((f) => f.severity === 'high').length;
const CAPTURED_MEDIUM_COUNT = CAPTURED_FINDINGS.filter((f) => f.severity === 'medium').length;
const CAPTURED_LOW_COUNT = CAPTURED_FINDINGS.filter((f) => f.severity === 'low').length;

const VALID_KINDS = new Set<CatalogItem['kind']>([
  'skill',
  'agent',
  'hook',
  'rule',
  'mcp',
  'command',
  'document',
  'ai-setup',
]);

interface RawCatalogItem {
  id: string;
  itemId: string;
  title: string;
  kind: string;
  description?: string;
  framework: string;
  frameworkName: string;
  contentSha256: string;
  mcpItem?: string;
  upstreamInstaller?: string[];
  inputDefinitions?: Array<{
    name: string;
    description?: string;
    required?: boolean;
    secret?: boolean;
    hasDefault?: boolean;
    defaultValue?: string;
    destinations?: Array<{ root: string; path: string; at?: string }>;
  }>;
}

export const CATALOG_ITEMS: CatalogItem[] = (pinnedCatalogRaw.items as RawCatalogItem[]).map((raw) => {
  const isCapturedScan = raw.id === CAPTURED_SCAN_ITEM_ID;
  const kind: CatalogItem['kind'] = VALID_KINDS.has(raw.kind as CatalogItem['kind'])
    ? (raw.kind as CatalogItem['kind'])
    : 'document';
  const fwKey = FW_ID_BY_SHA.get(raw.framework) ?? raw.frameworkName.toLowerCase();

  return {
    id: raw.id,
    itemId: raw.itemId,
    title: raw.title,
    framework: raw.framework,
    frameworkKey: fwKey,
    frameworkName: raw.frameworkName,
    kind,
    version: raw.contentSha256.slice(0, 8),
    contentSha256: raw.contentSha256,
    description: raw.description ?? 'No description supplied in the pinned Catalog capture.',
    bytes: (raw.description ?? '').length,
    clients: SUPPORTED_PROFILE_CLIENT_IDS,
    scanStatus: isCapturedScan ? 'stop' : 'not-supplied',
    scanEvidenceCaptured: isCapturedScan,
    scanSummary: isCapturedScan
      ? `${CAPTURED_SCAN_SUMMARY.label} · Score ${CAPTURED_SCAN_SUMMARY.score} · ${CAPTURED_SCAN_SUMMARY.coverage} coverage (${CAPTURED_SCAN_SUMMARY.reason}) · ${CAPTURED_HIGH_COUNT} high, ${CAPTURED_MEDIUM_COUNT} medium, ${CAPTURED_LOW_COUNT} low across ${CAPTURED_SCAN_SUMMARY.files.length} files (${CAPTURED_SCAN_SUMMARY.notAnalysed.length} not analysed)`
      : 'No captured Scan summary is supplied for this item in the WS2 r8 packet.',
    findings: isCapturedScan ? CAPTURED_FINDINGS : [],
    mcpItem: raw.mcpItem,
    upstreamInstaller: raw.upstreamInstaller,
    inputDefinitions: raw.inputDefinitions?.map((d) => ({
      name: d.name,
      description: d.description ?? '',
      required: Boolean(d.required),
      secret: Boolean(d.secret),
      hasDefault: Boolean(d.hasDefault),
      defaultValue: d.defaultValue,
      destinations: d.destinations ?? [],
    })),
  };
});

export const STATIC_WORKBENCH_DATA: WorkbenchStaticData = {
  clients: CLI_CLIENTS,
  frameworks: FRAMEWORKS,
  items: CATALOG_ITEMS,
};

// Exact IDs from the recorded WS2 r8 examples
const RECORDED_ADMIN = pinnedCapturesRaw.recorded.adminTeamSelection;
const RECORDED_PINS = pinnedCapturesRaw.recorded.draftVersionPins;
const RECORDED_INDIVIDUAL = pinnedCapturesRaw.recorded.individualSetup;
const SUPERPOWERS_FW_ID =
  FRAMEWORKS.find((f) => f.frameworkId === 'superpowers')?.id ?? FRAMEWORKS[0].id;
const OPENSPEC_FW_ID =
  FRAMEWORKS.find((f) => f.frameworkId === 'openspec')?.id ?? FRAMEWORKS[0].id;
const EXTENSIONS_FW_ID =
  FRAMEWORKS.find((f) => f.frameworkId === 'extensions')?.id ?? FRAMEWORKS[0].id;

export const INITIAL_PROFILES: ProfileRecord[] = [
  {
    id: 'prof-recorded-individual',
    name: 'Recorded Individual Setup (WS2 r8)',
    author: 'Recorded local example',
    description:
      'Matches recorded/individual-setup.json: Claude Code & Codex on Superpowers, Gemini CLI on OpenSpec, plus ecc.skill.tdd-workflow.',
    clients: [...RECORDED_INDIVIDUAL.clients],
    bases: { ...RECORDED_INDIVIDUAL.bases },
    baseItems: {
      'claude-code': [...RECORDED_INDIVIDUAL.baseItems['claude-code']],
      codex: [...RECORDED_INDIVIDUAL.baseItems.codex],
      gemini: [...RECORDED_INDIVIDUAL.baseItems.gemini],
    },
    items: [...RECORDED_INDIVIDUAL.items],
    guides: 'included',
    firstTask: RECORDED_INDIVIDUAL.firstTask,
    toolExclusions: [...RECORDED_INDIVIDUAL.toolExclusions],
    toolClientExclusions: [...RECORDED_INDIVIDUAL.toolClientExclusions],
    toolPlatform: RECORDED_INDIVIDUAL.toolPlatform,
    instructions: RECORDED_INDIVIDUAL.instructions,
    instructionUpdates: RECORDED_INDIVIDUAL.instructionUpdates as 'allowed',
    scope: RECORDED_INDIVIDUAL.scope as 'user',
    builtIn: true,
  },
  {
    id: 'prof-recorded-team',
    name: 'Recorded Lab Organization Selection',
    author: 'Recorded local example',
    description:
      'Matches recorded/admin-team-selection.json: Claude Code & Codex with superpowers.skill.brainstorming, writing-plans, and ecc.skill.tdd-workflow.',
    clients: [...RECORDED_ADMIN.clients],
    bases: {
      'claude-code': SUPERPOWERS_FW_ID,
      codex: SUPERPOWERS_FW_ID,
    },
    items: [...RECORDED_ADMIN.items],
    guides: 'included',
    firstTask: 'Verify Superpowers planning workflow with TDD checks',
    builtIn: true,
  },
  {
    id: 'prof-openspec-extensions',
    name: 'OpenSpec + AIH Extensions Baseline',
    author: 'Local browser example',
    description:
      'Starts Cursor and Claude Code on OpenSpec and AIH Extensions using real pinned WS2 r8 framework hashes.',
    clients: ['claude-code', 'cursor'],
    bases: {
      'claude-code': EXTENSIONS_FW_ID,
      cursor: OPENSPEC_FW_ID,
    },
    items: [RECORDED_ADMIN.items[2]],
    guides: 'included',
    firstTask: 'Adopt spec-driven changes across project repositories',
    builtIn: true,
  },
];

export const EMPTY_ADMIN_DRAFT: AdminDraft = {
  organization: '',
  organizationId: '',
  accountable: '',
  accountableContact: '',
  policyRepository: '',
  policyLabel: '',
  clients: [],
  versions: {},
  items: [],
  source: '',
  ownSources: [],
  files: [],
  personalFilePermission: false,
  startingPolicyTemplate: 'Permit one framework for review',
  startingFramework: 'Superpowers',
  importedStartingPolicy: 'none',
  mcpPermission: 'Inherit',
  rules: [],
  ruleEditorClis: [],
  coreCheckScope: 'Selected items only',
  repositoriesToCompare: '',
  reviewedSignature: null,
  reviewTimestamp: null,
};

export const EMPTY_USER_DRAFT: UserDraft = {
  clients: [],
  bases: {},
  baseItems: {},
  items: [],
  guides: 'omitted',
  toolExclusions: [],
  toolClientExclusions: [],
  toolPlatform: 'linux-x64',
  instructions: '',
  instructionUpdates: 'reviewed',
  firstTask: '',
  scope: 'project',
  source: '',
  ownSources: [],
  files: [],
  inputValues: {},
  format: 'aih-workbench-setup/1',
};

const CATALOG_PIN = PINNED_WS2_R8.identities.catalogPin;
const PKG_CORE = PINNED_WS2_R8.identities.packages.core;
const PKG_CATALOG = PINNED_WS2_R8.identities.packages.catalog;
const PKG_SCAN = PINNED_WS2_R8.identities.packages.scan;

export const INITIAL_WORKBENCH_STORE: WorkbenchStore = {
  role: 'admin',
  activePlace: 'review',
  priorPlaces: {
    admin: 'review',
    enterprise: 'record',
    individual: 'record',
  },
  host: {
    projectFolder: 'project',
    hostCorePath: 'Pinned WS2 r8 capture (no live Core prepare/apply run recorded in this packet)',
    catalogRepo: CATALOG_PIN.repository,
    catalogCommit: CATALOG_PIN.commit,
    uiCommit: pinnedCapturesRaw.pins.uiCommit,
    candidate: pinnedCapturesRaw.pins.candidate,
    installedVersions: {
      core: PKG_CORE.version,
      catalog: PKG_CATALOG.version,
      scan: PKG_SCAN.version,
    },
    catalogVerification: {
      status: pinnedCapturesRaw.identities.verification.status,
      source: pinnedCapturesRaw.identities.verification.source,
      documents: pinnedCapturesRaw.identities.verification.checked.documents,
    },
    scanReleaseStatus: pinnedCapturesRaw.identities.scanRelease.status,
    managedMode: false,
    signedOut: false,
    managedPolicyRead: false,
    githubDestination: {
      repository: 'Not connected in WS2 r8 packet',
      baseBranch: 'main',
      policyPath: '.aihq/organization-policy.json',
    },
    accountLogin: 'Local session (no remote GitHub token)',
  },
  adminDraft: {
    organization: RECORDED_ADMIN.organization,
    organizationId: RECORDED_ADMIN.organizationId,
    accountable: '',
    accountableContact: '',
    policyRepository: '',
    policyLabel: '',
    clients: [...RECORDED_ADMIN.clients],
    versions: {
      core: RECORDED_PINS.versions.core,
      catalog: RECORDED_PINS.versions.catalog,
      scan: RECORDED_PINS.versions.scan,
      catalogCommit: CATALOG_PIN.commit,
      versionSetName: RECORDED_PINS.versionSet,
    },
    items: [...RECORDED_ADMIN.items],
    source: '',
    ownSources: [],
    files: [],
    personalFilePermission: false,
    startingPolicyTemplate: 'Permit one framework for review',
    startingFramework: 'Superpowers',
    importedStartingPolicy: 'none',
    mcpPermission: 'Inherit',
    rules: [],
    ruleEditorClis: ['Claude Code', 'Codex'],
    coreCheckScope: 'Selected items only',
    repositoriesToCompare: '',
    reviewedSignature: null,
    reviewTimestamp: null,
  },
  enterpriseDraft: {
    ...EMPTY_USER_DRAFT,
    clients: [...RECORDED_ADMIN.clients],
    bases: {
      'claude-code': SUPERPOWERS_FW_ID,
      codex: SUPERPOWERS_FW_ID,
    },
    baseItems: {
      'claude-code': [...RECORDED_INDIVIDUAL.baseItems['claude-code']],
      codex: [...RECORDED_INDIVIDUAL.baseItems.codex],
    },
    items: [...RECORDED_INDIVIDUAL.items],
    guides: 'included',
    scope: 'project',
    pinnedCatalogCommit: CATALOG_PIN.commit,
  },
  individualDraft: {
    ...EMPTY_USER_DRAFT,
    clients: [...RECORDED_INDIVIDUAL.clients],
    bases: { ...RECORDED_INDIVIDUAL.bases },
    baseItems: {
      'claude-code': [...RECORDED_INDIVIDUAL.baseItems['claude-code']],
      codex: [...RECORDED_INDIVIDUAL.baseItems.codex],
      gemini: [...RECORDED_INDIVIDUAL.baseItems.gemini],
    },
    items: [...RECORDED_INDIVIDUAL.items],
    guides: RECORDED_INDIVIDUAL.guides as 'included',
    toolExclusions: [...RECORDED_INDIVIDUAL.toolExclusions],
    toolClientExclusions: [...RECORDED_INDIVIDUAL.toolClientExclusions],
    toolPlatform: RECORDED_INDIVIDUAL.toolPlatform,
    instructions: RECORDED_INDIVIDUAL.instructions,
    instructionUpdates: RECORDED_INDIVIDUAL.instructionUpdates as 'allowed',
    firstTask: RECORDED_INDIVIDUAL.firstTask,
    scope: RECORDED_INDIVIDUAL.scope as 'user',
    pinnedCatalogCommit: CATALOG_PIN.commit,
    format: RECORDED_INDIVIDUAL.format,
  },
  published: null,
  policyHistory: [],
  findingDispositions: [],
  installedChanges: [],
  profiles: INITIAL_PROFILES,
};
