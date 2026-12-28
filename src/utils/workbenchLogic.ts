import {
  AdminDraft,
  CatalogCategory,
  CatalogItem,
  ClientInfo,
  CoreEvaluationResult,
  FrameworkInfo,
  PINNED_WS2_R8,
  PlaceId,
  PolicyRule,
  ProjectActivityWord,
  PublishedSelection,
  RoleId,
  RuleEffect,
  RuleScope,
  StateTone,
  UserDraft,
  WorkbenchStaticData,
  WorkbenchStore,
} from '../types/workbench';

export const UNKNOWN_POLICY = 'Unknown until the team policy is read';

export interface PlaceMeta {
  id: PlaceId;
  label: string;
  shortLabel: string;
  description: string;
  kept: string;
}

export interface NavGroupMeta {
  label: string;
  title: string;
  purpose: string;
  places: PlaceId[];
}

export const ROLE_META: Record<
  RoleId,
  { label: string; title: string; description: string; homeTitle: string }
> = {
  admin: {
    label: 'Enterprise Admin',
    title: 'Organization policy',
    description:
      'Choose what your team can install. Review the evidence and prepare a policy for their CLIs.',
    homeTitle: 'The policy as members will receive it',
  },
  enterprise: {
    label: 'Enterprise User',
    title: 'Team CLI setup',
    description:
      'Build from your organization’s policy, add your own files, and save a setup you can use again.',
    homeTitle: 'Your setup, per Tool',
  },
  individual: {
    label: 'Individual User',
    title: 'Personal CLI setup',
    description:
      'Bring your own tools and instructions, or start with a Profile. Preview what each CLI will receive.',
    homeTitle: 'Your setup, per Tool',
  },
};

export const NAV_GROUPS: Record<RoleId, NavGroupMeta[]> = {
  admin: [
    {
      label: 'Define',
      title: 'Define the policy',
      purpose: 'Who the policy is for, and what members may choose from.',
      places: ['organization', 'versions', 'catalog', 'own'],
    },
    {
      label: 'Check',
      title: 'Check it',
      purpose: 'What is known about the content, and Core’s answer on the rules.',
      places: ['evidence', 'review'],
    },
    {
      label: 'Hand over',
      title: 'Hand it to members',
      purpose: 'What members receive, and when.',
      places: ['publish'],
    },
  ],
  enterprise: [
    {
      label: 'Team',
      title: 'Your team’s policy',
      purpose: 'What your team lets you choose from.',
      places: ['team'],
    },
    {
      label: 'Choose',
      title: 'Choose your setup',
      purpose: 'Your Tools, a base for each, and what they receive.',
      places: ['targets', 'catalog', 'own', 'tool-setup'],
    },
    {
      label: 'Check',
      title: 'Check it',
      purpose: 'Scan evidence for what you chose, read when you ask.',
      places: ['evidence'],
    },
    {
      label: 'Install',
      title: 'Put it in this project',
      purpose: 'Preview, approve and install; check what is installed now.',
      places: ['project'],
    },
    {
      label: 'Reuse',
      title: 'Keep and reuse',
      purpose: 'Take this setup to a file or another surface.',
      places: ['reuse'],
    },
  ],
  individual: [
    {
      label: 'Choose',
      title: 'Choose your setup',
      purpose: 'Your Tools, a base for each, and what they receive.',
      places: ['targets', 'catalog', 'own', 'tool-setup'],
    },
    {
      label: 'Check',
      title: 'Check it',
      purpose: 'Scan evidence for what you chose, read when you ask.',
      places: ['evidence'],
    },
    {
      label: 'Install',
      title: 'Put it in this project',
      purpose: 'Preview, approve and install; check what is installed now.',
      places: ['project'],
    },
    {
      label: 'Reuse',
      title: 'Keep and reuse',
      purpose: 'Take this setup to a file or another surface.',
      places: ['reuse'],
    },
  ],
};

export function getPlaceMeta(role: RoleId, place: PlaceId): PlaceMeta {
  const isAdmin = role === 'admin';
  const map: Record<PlaceId, PlaceMeta> = {
    record: {
      id: 'record',
      label: isAdmin ? 'Organization policy' : 'Your setup',
      shortLabel: 'Overview',
      description: '',
      kept: '',
    },
    organization: {
      id: 'organization',
      label: 'Organization',
      shortLabel: 'Organization',
      description: 'Who this policy is for and which CLI targets it covers.',
      kept: 'Saved in this browser',
    },
    versions: {
      id: 'versions',
      label: 'Version pins',
      shortLabel: 'Version pins',
      description: 'Pin installed package versions and Catalog data for reproducible reviews.',
      kept: 'Saved in this browser',
    },
    catalog: {
      id: 'catalog',
      label: 'From the Catalog',
      shortLabel: 'Catalog',
      description: isAdmin
        ? 'What members may choose from the Catalog.'
        : 'Catalog content added for every Tool.',
      kept: 'Saved in this browser',
    },
    own: {
      id: 'own',
      label: isAdmin ? 'The organization’s own sources' : 'Your own material',
      shortLabel: isAdmin ? 'Own sources' : 'Own material',
      description: isAdmin
        ? 'The organization’s own sources and files, recorded for review.'
        : 'Sources and files you bring yourself.',
      kept: 'Saved in this browser',
    },
    evidence: {
      id: 'evidence',
      label: 'Evidence',
      shortLabel: 'Evidence',
      description: 'Scan, and read evidence when you ask.',
      kept: 'Read when you ask',
    },
    review: {
      id: 'review',
      label: 'Rules and review',
      shortLabel: 'Rules and review',
      description: 'Rules for members, checked with Core, then recorded as reviewed.',
      kept: 'Saved in this browser',
    },
    publish: {
      id: 'publish',
      label: 'Publish to members',
      shortLabel: 'Publish',
      description: 'Share locally or export the selection; no remote publication capture exists in WS2 r8.',
      kept: 'Saved in this browser',
    },
    team: {
      id: 'team',
      label: 'Team policy',
      shortLabel: 'Team policy',
      description: 'The team selection or managed policy your choices come from.',
      kept: 'Read from the team',
    },
    targets: {
      id: 'targets',
      label: 'Tools and bases',
      shortLabel: 'Tools and bases',
      description: 'Your Tools and a base for each.',
      kept: 'Saved in this browser',
    },
    'tool-setup': {
      id: 'tool-setup',
      label: 'Guides and Tool Setup',
      shortLabel: 'Guides and Tool Setup',
      description: 'Guides, instructions and tool recipes.',
      kept: 'Saved in this browser',
    },
    project: {
      id: 'project',
      label: 'Preview and install',
      shortLabel: 'Preview and install',
      description:
        'Preview planned Catalog writes; live Core prepare/apply is not captured in this WS2 r8 packet.',
      kept: 'Read from Catalog/Core when you ask',
    },
    reuse: {
      id: 'reuse',
      label: 'Reuse this setup',
      shortLabel: 'Reuse',
      description: 'Take this setup to a file, another surface or elsewhere.',
      kept: 'Export or open',
    },
    profiles: {
      id: 'profiles',
      label: 'Profile library',
      shortLabel: 'Profiles',
      description: 'Local browser example Profiles (no remote Profile source is connected).',
      kept: 'Saved in this browser',
    },
    diagnostics: {
      id: 'diagnostics',
      label: 'Workspace diagnostics',
      shortLabel: 'Diagnostics',
      description: 'Pinned package identities, Catalog verification, and tool profiles from WS2 r8.',
      kept: 'Read when you ask',
    },
    reports: {
      id: 'reports',
      label: 'WS2 r8 Pinned Evidence & State',
      shortLabel: 'Reports',
      description: 'Live browser state, pinned identities, and captured WS2 r8 contracts.',
      kept: 'Read-only console',
    },
  };
  return map[place];
}

export const CATEGORY_LABELS: Array<[CatalogCategory, string]> = [
  ['workflow-framework', 'Workflow frameworks'],
  ['domain-skills', 'Domain skills'],
  ['guidance', 'Guidance'],
  ['ai-setup', 'AI setups'],
  ['unknown', 'Category not stated in the Catalog data'],
];

export function shortHash(value?: string | null, len = 7): string {
  return typeof value === 'string' && value.length > 0 ? value.slice(0, len) : '';
}

export function shortRevision(value?: string | null): string {
  return typeof value === 'string' && value.length > 0 ? `${value.slice(0, 8)}…` : '';
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function isNarrowedRule(rule: PolicyRule): boolean {
  return rule.clis.length > 0 || rule.placement !== 'Project' || rule.repositories.trim().length > 0;
}

export function formatScopeTag(scope: RuleScope): string {
  switch (scope) {
    case 'Framework default':
      return 'framework';
    case 'Catalog item exception':
      return 'catalog';
    case 'Repository override':
      return 'repository';
  }
}

export function getEffectBadgeLabel(effect: RuleEffect): string {
  switch (effect) {
    case 'Permit':
      return 'Permitted';
    case 'Require':
      return 'Required';
    case 'Recommend':
      return 'Recommended';
    case 'Prohibit':
      return 'Prohibited';
  }
}

export function getRulesGroupedByEffect(rules: PolicyRule[]): Record<RuleEffect, string> {
  const buckets: Record<RuleEffect, string[]> = {
    Require: [],
    Recommend: [],
    Permit: [],
    Prohibit: [],
  };
  for (const rule of rules) {
    const scopeBits = [
      formatScopeTag(rule.scope),
      rule.clis.length > 0 ? rule.clis.join(', ') : null,
      rule.repositories.trim() || null,
    ].filter(Boolean);
    buckets[rule.effect].push(`${rule.subject} (${scopeBits.join('; ')})`);
  }
  return {
    Require: buckets.Require.length > 0 ? buckets.Require.join(' · ') : '—',
    Recommend: buckets.Recommend.length > 0 ? buckets.Recommend.join(' · ') : '—',
    Permit: buckets.Permit.length > 0 ? buckets.Permit.join(' · ') : '—',
    Prohibit: buckets.Prohibit.length > 0 ? buckets.Prohibit.join(' · ') : '—',
  };
}

export function getWholeSources(draft: AdminDraft): { whole: string[]; limited: string[] } {
  const fwRules = draft.rules.filter((r) => r.subjectKind === 'framework');
  const whole = [
    ...new Set(
      fwRules
        .filter((r) => r.effect === 'Permit' && !isNarrowedRule(r))
        .map((r) => r.subject)
    ),
  ];
  const limited = [
    ...new Set(fwRules.filter((r) => isNarrowedRule(r)).map((r) => r.subject)),
  ].filter((name) => !whole.includes(name));
  return { whole, limited };
}

export function computeAdminSelectionSignature(draft: AdminDraft): string {
  return JSON.stringify({
    organization: draft.organization.trim(),
    organizationId: draft.organizationId.trim(),
    clients: [...draft.clients].sort(),
    versions: draft.versions,
    items: [...draft.items].sort(),
    rules: draft.rules.map((r) => ({
      subject: r.subject,
      scope: r.scope,
      effect: r.effect,
      placement: r.placement,
      clis: [...r.clis].sort(),
      repositories: r.repositories.trim(),
    })),
    mcpPermission: draft.mcpPermission,
    personalFilePermission: draft.personalFilePermission,
    files: draft.files.filter((f) => f.sharedWithMembers).map((f) => f.name),
  });
}

export function isVersionMismatch(draft: AdminDraft, store: WorkbenchStore): boolean {
  const v = draft.versions;
  const hasAny = Boolean(v.core || v.catalog || v.scan || v.catalogCommit);
  if (!hasAny) return false;
  const inst = store.host.installedVersions;
  if (v.core && v.core !== inst.core) return true;
  if (v.catalog && v.catalog !== inst.catalog) return true;
  if (v.scan && v.scan !== inst.scan) return true;
  if (v.catalogCommit && v.catalogCommit !== store.host.catalogCommit) return true;
  return false;
}

export function checkAdminSelection(
  draft: AdminDraft,
  store: WorkbenchStore,
  staticData: WorkbenchStaticData
): string[] {
  const problems: string[] = [];
  if (!draft.organization.trim()) {
    problems.push('Enter an organization name under Organization.');
  }
  if (draft.clients.length === 0) {
    problems.push('Choose at least one CLI target under Organization.');
  }
  const hasPins = Boolean(draft.versions.core && draft.versions.catalog && draft.versions.scan);
  if (!hasPins) {
    problems.push('Pin the installed package versions under Version pins.');
  } else if (isVersionMismatch(draft, store)) {
    problems.push('The pinned version set is unavailable on this host; pin installed versions.');
  }
  const unknownItem = draft.items.find((id) => !staticData.items.some((item) => item.id === id));
  if (unknownItem) {
    problems.push(`Catalog item ${unknownItem} is unavailable in the connected Catalog.`);
  }
  return problems;
}

export function isAdminReviewed(draft: AdminDraft): boolean {
  return Boolean(draft.reviewedSignature && draft.reviewedSignature === computeAdminSelectionSignature(draft));
}

export function getActiveUserDraft(store: WorkbenchStore): UserDraft {
  return store.role === 'enterprise' ? store.enterpriseDraft : store.individualDraft;
}

export function getSelectionCondition(store: WorkbenchStore): string | null {
  if (store.role !== 'enterprise') return null;
  if (store.host.signedOut) return 'signed out of the team · sign in under Team access';
  if (store.host.managedMode && !store.host.managedPolicyRead) {
    return 'until the team policy is read';
  }
  if (!store.published) return 'until a team selection is open';
  return null;
}

export function restrictEnterpriseData(
  staticData: WorkbenchStaticData,
  published: PublishedSelection | null
): {
  clients: ClientInfo[];
  frameworks: FrameworkInfo[];
  items: CatalogItem[];
  excludedCount: number;
} {
  if (!published) {
    return { clients: [], frameworks: [], items: [], excludedCount: staticData.items.length };
  }
  const sel = published.selection;
  const clients = staticData.clients.filter((c) => sel.clients.includes(c.id));
  const permittedFwNames = new Set(sel.permittedFrameworks);
  const prohibitedFwNames = new Set(sel.prohibitedFrameworks);
  const selectedItemSet = new Set(sel.items);

  const selectedItemFrameworks = new Set(
    staticData.items.filter((i) => selectedItemSet.has(i.id)).map((i) => i.framework)
  );

  const frameworks = staticData.frameworks.filter(
    (f) =>
      !prohibitedFwNames.has(f.name) &&
      (permittedFwNames.has(f.name) || selectedItemFrameworks.has(f.id))
  );

  const items = staticData.items.filter((item) => {
    if (prohibitedFwNames.has(item.frameworkName)) return false;
    if (selectedItemSet.has(item.id)) return true;
    if (permittedFwNames.has(item.frameworkName)) return true;
    return false;
  });

  return {
    clients,
    frameworks,
    items,
    excludedCount: Math.max(0, staticData.items.length - items.length),
  };
}

export interface AttentionRow {
  id: string;
  tone: 'attention' | 'unavailable';
  place: PlaceId;
  toolId?: string;
  subject: string;
  text: string;
  fixLabel?: string;
  fixPlace?: PlaceId;
  fixText?: string;
}

export function getAttentionRows(
  store: WorkbenchStore,
  staticData: WorkbenchStaticData
): AttentionRow[] {
  if (store.role === 'admin') return [];
  if (getSelectionCondition(store)) return [];

  const draft = getActiveUserDraft(store);
  const roleData =
    store.role === 'enterprise'
      ? restrictEnterpriseData(staticData, store.published)
      : { clients: staticData.clients, frameworks: staticData.frameworks, items: staticData.items };

  const rows: AttentionRow[] = [];
  const isOrg = store.role === 'enterprise';
  const rev = isOrg && store.published ? ` (revision ${shortRevision(store.published.revision)})` : '';
  const tone: 'attention' | 'unavailable' = isOrg ? 'attention' : 'unavailable';

  // Saved CLI targets no longer offered (or lacking a Catalog profile in individual setup)
  for (const clientId of draft.clients) {
    const cliDef = staticData.clients.find((c) => c.id === clientId);
    if (!roleData.clients.some((c) => c.id === clientId)) {
      const name = cliDef?.name ?? clientId;
      rows.push({
        id: `attn-cli-${clientId}`,
        tone,
        place: 'targets',
        subject: name,
        text: `${name} · ${
          isOrg
            ? `not offered by the current team selection${rev}`
            : 'not a setup target on this host'
        }. Kept for comparison, left out of Preview.`,
        fixText: isOrg
          ? 'No fix is offered here: your organization’s selection decides; ask its administrator.'
          : 'No control here removes it; it stays in your saved setup.',
      });
    } else if (!isOrg && cliDef && !cliDef.catalogProfileSupported) {
      rows.push({
        id: `attn-cli-profile-${clientId}`,
        tone: 'unavailable',
        place: 'targets',
        subject: cliDef.name,
        text: `${cliDef.name} (${cliDef.id}) is in Core’s tool registry but has no pinned Catalog profile in WS2 r8 (9 Catalog profiles are installed). Catalog planning and policy preview refuse unsupported CLI targets.`,
        fixLabel: 'Review CLI targets in Tools and bases',
        fixPlace: 'targets',
      });
    }
  }

  // Saved bases no longer offered
  for (const clientId of draft.clients) {
    if (!roleData.clients.some((c) => c.id === clientId)) continue;
    const baseId = draft.bases[clientId];
    if (baseId && !roleData.frameworks.some((f) => f.id === baseId)) {
      const clientName = staticData.clients.find((c) => c.id === clientId)?.name ?? clientId;
      const fwName = staticData.frameworks.find((f) => f.id === baseId)?.name ?? baseId;
      rows.push({
        id: `attn-base-${clientId}`,
        tone,
        place: 'targets',
        toolId: clientId,
        subject: `${clientName}’s base`,
        text: `${clientName} base ${fwName} · Saved framework is unavailable${
          isOrg ? ` under the current team selection${rev}` : ' on this host'
        }. Kept for comparison, left out of Preview.`,
        fixLabel: `Choose another base for ${clientName} in Tools and bases`,
        fixPlace: 'targets',
      });
    }
  }

  // Saved catalog items no longer offered
  for (const itemId of draft.items) {
    if (!roleData.items.some((i) => i.id === itemId)) {
      const title = staticData.items.find((i) => i.id === itemId)?.title ?? itemId;
      rows.push({
        id: `attn-item-${itemId}`,
        tone,
        place: 'catalog',
        subject: title,
        text: `${title} · ${
          isOrg
            ? `not in the current team selection${rev}`
            : 'not in the Catalog data this host reads'
        }. Kept for comparison, left out of Preview.`,
        fixLabel: 'Remove choice in From the Catalog › Previously chosen items need review',
        fixPlace: 'catalog',
      });
    }
  }

  // Active items (global or per-CLI base members) with a captured DO NOT INSTALL Scan verdict
  const activeClientsByItem = new Map<string, string[]>();
  for (const itemId of draft.items) {
    activeClientsByItem.set(itemId, ['every Tool']);
  }
  for (const clientId of draft.clients) {
    const cliName = staticData.clients.find((c) => c.id === clientId)?.name ?? clientId;
    for (const itemId of draft.baseItems[clientId] ?? []) {
      const existing = activeClientsByItem.get(itemId) ?? [];
      if (!existing.includes(cliName)) {
        activeClientsByItem.set(itemId, [...existing, cliName]);
      }
    }
  }

  for (const [itemId, where] of activeClientsByItem.entries()) {
    const item = staticData.items.find((i) => i.id === itemId);
    if (!item || !item.scanEvidenceCaptured || item.scanStatus !== 'stop') continue;
    const scanSummary = PINNED_WS2_R8.scanEvidence.assessment.summary;
    const highCount = item.findings.filter((f) => f.severity === 'high').length;
    rows.push({
      id: `attn-scan-${item.id}`,
      tone: 'attention',
      place: 'evidence',
      subject: `${item.title} (${item.frameworkName})`,
      text: `Included for ${where.join(', ')} — captured Scan verdict is ${scanSummary.label} (score ${scanSummary.score}, ${highCount} high findings). Review findings before installing or uncheck it in Tools and bases.`,
      fixLabel: 'Inspect Scan findings in Evidence',
      fixPlace: 'evidence',
    });
  }

  return rows;
}

export interface EffectiveUserItemSummary {
  globalIds: string[];
  baseOnlyIds: string[];
  allActiveIds: string[];
  flaggedScanItems: CatalogItem[];
}

export function getEffectiveUserItems(
  draft: UserDraft,
  allowedItems: CatalogItem[]
): EffectiveUserItemSummary {
  const allowedById = new Map(allowedItems.map((i) => [i.id, i]));
  const globalIds = draft.items.filter((id) => allowedById.has(id));
  const globalSet = new Set(globalIds);
  const baseUnique = new Set<string>();
  for (const cid of draft.clients) {
    for (const id of draft.baseItems[cid] ?? []) {
      if (allowedById.has(id)) baseUnique.add(id);
    }
  }
  const baseOnlyIds = [...baseUnique].filter((id) => !globalSet.has(id));
  const allActiveIds = [...new Set([...globalIds, ...baseUnique])];
  const flaggedScanItems = allActiveIds
    .map((id) => allowedById.get(id))
    .filter(
      (item): item is CatalogItem =>
        Boolean(item && item.scanEvidenceCaptured && (item.scanStatus === 'stop' || item.scanStatus === 'caution'))
    );
  return { globalIds, baseOnlyIds, allActiveIds, flaggedScanItems };
}

export function isMemberPrepareBlocked(store: WorkbenchStore): boolean {
  if (store.role !== 'enterprise') return false;
  return !store.published?.commitSha;
}

export function getMemberConditionText(store: WorkbenchStore): string {
  if (store.host.managedMode && !store.host.managedPolicyRead) {
    return 'Prepare waits for the team policy to be read';
  }
  if (!store.published) {
    return 'Prepare needs a managed team policy; no team selection is open and no remote publication capture exists in WS2 r8';
  }
  return `Prepare needs a remotely published team policy; this selection was ${
    store.published.origin === 'shared locally' ? 'shared in this browser' : 'opened from a file'
  }`;
}

export interface PlaceLine {
  text: string;
  tone: StateTone;
  full?: string;
}

export function getProjectTone(word: ProjectActivityWord): StateTone {
  if (word === 'Review prepared, not approved' || word === 'Review out of date; prepare again') {
    return 'wait';
  }
  if (word === 'Applied after review') return 'saved';
  return 'ask';
}

export function getPlaceLines(
  store: WorkbenchStore,
  staticData: WorkbenchStaticData,
  projectWord: ProjectActivityWord
): Partial<Record<PlaceId, PlaceLine>> {
  const out: Partial<Record<PlaceId, PlaceLine>> = {};

  if (store.role === 'admin') {
    const d = store.adminDraft;
    const blocked = isVersionMismatch(d, store);
    const gate: PlaceLine | null = blocked
      ? { text: 'Version set unavailable', tone: 'wait' }
      : null;
    const reviewed = isAdminReviewed(d);
    const wholeCount = getWholeSources(d).whole.length;
    const itemCount = d.items.length;

    out.record = {
      text: d.organization.trim() || 'Organization not named yet',
      tone: d.organization.trim() ? 'saved' : 'empty',
    };
    out.organization = {
      text: d.clients.length ? plural(d.clients.length, 'CLI target', 'CLI targets') : 'No CLI targets yet',
      tone: d.clients.length ? 'saved' : 'empty',
    };
    const hasPins = Boolean(d.versions.core || d.versions.catalog || d.versions.scan);
    out.versions = blocked
      ? { text: 'Version set unavailable', tone: 'unavailable' }
      : hasPins
        ? { text: 'Pinned', tone: 'saved' }
        : { text: 'Not pinned yet', tone: 'empty' };

    const catText = [
      itemCount ? plural(itemCount, 'item', 'items') : null,
      wholeCount ? plural(wholeCount, 'whole source', 'whole sources') : null,
    ]
      .filter(Boolean)
      .join(' · ');
    out.catalog = gate ?? {
      text: catText || 'Nothing chosen yet',
      tone: catText ? 'saved' : 'empty',
    };

    const ownParts = [
      d.source.trim() ? 'source reference' : null,
      d.ownSources.length ? plural(d.ownSources.length, 'recorded source', 'recorded sources') : null,
      d.files.length ? plural(d.files.length, 'file', 'files') : null,
    ]
      .filter(Boolean)
      .join(' · ');
    out.own = gate ?? {
      text: ownParts || 'Nothing recorded yet',
      tone: ownParts ? 'saved' : 'empty',
    };

    out.evidence = gate ?? { text: '1 captured summary · read when asked', tone: 'ask' };
    out.review = gate ?? {
      text: reviewed ? 'Reviewed' : d.reviewedSignature ? 'Review out of date' : 'Not reviewed',
      tone: reviewed ? 'saved' : d.reviewedSignature ? 'attention' : 'empty',
    };

    out.publish =
      gate ??
      (store.host.signedOut
        ? { text: 'Signed out', tone: 'wait' }
        : store.published
          ? { text: 'Shared locally in browser', tone: 'saved', full: store.published.revision }
          : { text: 'Nothing shared (no remote capture)', tone: 'empty' });
    return out;
  }

  // Enterprise User & Individual User
  const d = getActiveUserDraft(store);
  const cond = getSelectionCondition(store);
  const rows = getAttentionRows(store, staticData);
  const hasAttnAt = (place: PlaceId) => rows.some((r) => r.place === place);
  const attnTone: StateTone = store.role === 'enterprise' ? 'attention' : 'unavailable';
  const attnWord = store.role === 'enterprise' ? 'Needs attention' : 'Needs profile check';
  const isEmpty =
    d.clients.length === 0 &&
    d.items.length === 0 &&
    d.ownSources.length === 0 &&
    d.files.length === 0 &&
    !d.firstTask.trim() &&
    !d.source.trim();

  out.record = {
    text: cond
      ? `Waiting: ${cond}`
      : rows.length > 0
        ? attnWord
        : isEmpty
          ? 'Nothing chosen yet'
          : 'Saved in this browser',
    tone: cond ? 'wait' : rows.length > 0 ? attnTone : isEmpty ? 'empty' : 'saved',
  };

  if (store.role === 'enterprise') {
    out.team = cond
      ? { text: `Waiting: ${cond}`, tone: 'wait' }
      : store.published
        ? {
            text: `Revision ${shortRevision(store.published.revision)} · ${
              store.published.origin === 'github'
                ? 'from GitHub'
                : store.published.origin === 'shared locally'
                  ? 'shared here'
                  : 'opened from a file'
            }`,
            tone: 'saved',
            full: store.published.revision,
          }
        : { text: 'No selection open', tone: 'empty' };
  }

  const roleData =
    store.role === 'enterprise'
      ? restrictEnterpriseData(staticData, store.published)
      : { clients: staticData.clients, items: staticData.items };
  const validClients = d.clients.filter((id) => roleData.clients.some((c) => c.id === id));
  const effective = getEffectiveUserItems(d, roleData.items);

  out.targets = hasAttnAt('targets')
    ? { text: attnWord, tone: attnTone }
    : cond && d.clients.length === 0
      ? { text: 'Waiting on the team selection', tone: 'wait' }
      : validClients.length
        ? { text: plural(validClients.length, 'Tool', 'Tools'), tone: 'saved' }
        : { text: 'Nothing chosen yet', tone: 'empty' };

  const catalogLabel = (() => {
    const g = effective.globalIds.length;
    const b = effective.baseOnlyIds.length;
    const total = effective.allActiveIds.length;
    if (total === 0) return 'Nothing added yet';
    if (g > 0 && b > 0) return `${g} global · ${b} base (${total} total)`;
    if (b > 0) return `${plural(b, 'base item', 'base items')}`;
    return plural(g, 'item', 'items');
  })();

  out.catalog = hasAttnAt('catalog')
    ? { text: attnWord, tone: attnTone }
    : cond
      ? { text: 'Waiting on the team selection', tone: 'wait' }
      : {
          text: catalogLabel,
          tone: effective.allActiveIds.length > 0 ? 'saved' : 'empty',
        };

  const ownParts = [
    d.source.trim() ? 'source reference' : null,
    d.ownSources.length ? plural(d.ownSources.length, 'recorded source', 'recorded sources') : null,
    d.files.length ? plural(d.files.length, 'file', 'files') : null,
  ]
    .filter(Boolean)
    .join(' · ');
  out.own = {
    text: ownParts || 'Nothing recorded yet',
    tone: ownParts ? 'saved' : 'empty',
  };

  const guidesWord =
    d.guides === 'included' ? 'included' : d.guides === 'excluded' ? 'left out' : 'omitted';
  const offeredRecipes = roleData.items.filter((i) => i.kind === 'ai-setup');
  const activeRecipes = offeredRecipes.filter((r) => !d.toolExclusions.includes(r.id)).length;
  out['tool-setup'] = {
    text:
      offeredRecipes.length > 0
        ? `Guides ${guidesWord} · ${activeRecipes}/${offeredRecipes.length} recipes`
        : `Guides ${guidesWord}`,
    tone: d.guides === 'included' || d.guides === 'excluded' ? 'saved' : 'empty',
  };

  out.evidence =
    effective.flaggedScanItems.length > 0
      ? {
          text: `${plural(effective.flaggedScanItems.length, 'active item', 'active items')} flagged · ${PINNED_WS2_R8.scanEvidence.assessment.summary.label}`,
          tone: 'attention',
        }
      : { text: '1 captured summary · read when asked', tone: 'ask' };

  out.project = isMemberPrepareBlocked(store)
    ? {
        text: 'Preview only · no remote policy',
        tone: 'wait',
      }
    : { text: projectWord, tone: getProjectTone(projectWord) };

  out.reuse = { text: 'Export or open a setup file', tone: 'neutral' };
  return out;
}

export interface NextActionResult {
  text: string;
  place: PlaceId | null;
  condition?: boolean;
}

export function getNextAction(
  store: WorkbenchStore,
  staticData: WorkbenchStaticData,
  projectWord: ProjectActivityWord
): NextActionResult | null {
  if (store.host.signedOut) return null;

  if (store.role === 'admin') {
    const d = store.adminDraft;
    if (!isAdminReviewed(d)) {
      const problems = checkAdminSelection(d, store, staticData);
      if (problems.length > 0) {
        const first = problems[0];
        const place: PlaceId = /organization name|CLI target/.test(first)
          ? 'organization'
          : /Catalog item/.test(first)
            ? 'catalog'
            : 'versions';
        return { text: `Before recording a review — ${first.replace(/\.$/, '')}`, place };
      }
      const unsupportedClients = d.clients.filter(
        (cid) => !staticData.clients.find((c) => c.id === cid)?.catalogProfileSupported
      );
      if (unsupportedClients.length > 0) {
        return {
          text: `Core policy preview will refuse unsupported CLI target (${unsupportedClients.join(', ')}) — test on Rules and review or untick under Organization`,
          place: 'review',
        };
      }
      return {
        text: 'Ask Core’s preview on Rules and review, inspect Scan evidence, then record a review of this exact draft',
        place: 'review',
      };
    }
    return {
      text: 'Share locally or export aih-workbench-team-selection/1 on Publish — review is recorded for this draft',
      place: 'publish',
    };
  }

  // Enterprise User & Individual User
  if (store.activePlace === 'project' && projectWord === 'Review prepared, not approved') {
    return {
      text: 'Approve or cancel the prepared review — it waits in Review and approve',
      place: 'project',
    };
  }

  const rows = getAttentionRows(store, staticData);
  if (rows.length > 0) {
    const first = rows[0];
    return {
      text: first.fixLabel
        ? `${first.fixLabel} — ${first.subject} needs attention`
        : `${first.subject} needs attention — ${first.fixText ?? 'see it in place'}`,
      place: first.fixPlace ?? first.place,
    };
  }

  if (store.role === 'enterprise') {
    if (store.host.managedMode && !store.host.managedPolicyRead) {
      return { text: 'Read the team policy — it has not been read in this visit', place: 'team' };
    }
    if (!store.published) {
      return { text: 'Open the team selection — no team selection is open in this browser', place: 'team' };
    }
  }

  const d = getActiveUserDraft(store);
  const roleData =
    store.role === 'enterprise'
      ? restrictEnterpriseData(staticData, store.published)
      : { clients: staticData.clients };
  const validClients = roleData.clients.filter((c) => d.clients.includes(c.id));

  if (validClients.length === 0) {
    return { text: 'Choose Tools — no Tool is chosen', place: 'targets' };
  }
  const missingBase = validClients.find((c) => !d.bases[c.id]);
  if (missingBase) {
    return {
      text: `Give ${missingBase.name} a base — it has none (“Choose later” is allowed)`,
      place: 'targets',
    };
  }

  if (isMemberPrepareBlocked(store)) {
    return { text: getMemberConditionText(store), place: null, condition: true };
  }

  return {
    text: 'Preview Catalog plan — inspect planned project writes (live Core apply is not captured in WS2 r8)',
    place: 'project',
  };
}

/**
 * Evaluates the Admin draft against the pinned WS2 r8 /api/enterprise/github/draft contract:
 * - Refuses (HTTP 422) when any chosen CLI target lacks a Catalog profile (e.g. `gemini`)
 *   reproducing captures/policy-review-refusal.json verbatim.
 * - Produces urn:aihq:core:organization:0.1.0 preview + Core admission results reproducing
 *   captures/policy-review-preview.json (including AUTHORITY_DENIED on aih.agent.duplicate-resolver).
 */
export function evaluateAdminRulesWithCore(
  draft: AdminDraft,
  staticData: WorkbenchStaticData
): CoreEvaluationResult {
  const checkedAt = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  // 1. Check real CLI target refusal contract (captures/policy-review-refusal.json -> HTTP 422)
  const unsupportedClients = draft.clients.filter(
    (cid) => !staticData.clients.find((c) => c.id === cid)?.catalogProfileSupported
  );
  if (unsupportedClients.length > 0) {
    return {
      status: 'unavailable',
      httpStatus: 422,
      error: PINNED_WS2_R8.policyRefusal.error,
      refusedClients: unsupportedClients,
      checkedAt,
      scopeChecked: draft.coreCheckScope,
      comparedRepo: draft.repositoriesToCompare.trim() || 'All workspace repositories',
      ruleCount: draft.rules.length,
      conflicts: [
        {
          subject: unsupportedClients.join(', '),
          message: `HTTP 422 · ${PINNED_WS2_R8.policyRefusal.error} (Unsupported target: ${unsupportedClients.join(', ')})`,
        },
      ],
      effectiveSummary: [],
    };
  }

  // 2. Compute allowed frameworks & entries (matching urn:aihq:core:organization:0.1.0)
  const selectedItemObjs = staticData.items.filter((i) => draft.items.includes(i.id));
  const frameworkKeysFromItems = [...new Set(selectedItemObjs.map((i) => i.frameworkKey))];
  const frameworkKeysFromRules = draft.rules
    .filter((r) => r.subjectKind === 'framework' && r.effect !== 'Prohibit')
    .map((r) => staticData.frameworks.find((f) => f.name === r.subject)?.frameworkId ?? r.subject.toLowerCase());
  const allowedFrameworks = [...new Set([...frameworkKeysFromItems, ...frameworkKeysFromRules])];

  // Count permitted vs prohibited entries inside the allowed frameworks (matching real Core policy generation)
  const allowedFwSet = new Set(allowedFrameworks);
  const wholePermittedFwKeys = new Set(
    draft.rules
      .filter((r) => r.subjectKind === 'framework' && r.effect !== 'Prohibit' && !isNarrowedRule(r))
      .map((r) => staticData.frameworks.find((f) => f.name === r.subject)?.frameworkId ?? '')
  );

  let permittedEntries = 0;
  let prohibitedEntries = 0;
  for (const item of staticData.items) {
    if (!allowedFwSet.has(item.frameworkKey)) continue;
    if (draft.items.includes(item.id) || wholePermittedFwKeys.has(item.frameworkKey)) {
      permittedEntries += 1;
    } else {
      prohibitedEntries += 1;
    }
  }

  // Check if draft matches the recorded Lab Organization baseline capture
  const recordedItemsSorted = [...PINNED_WS2_R8.recorded.adminTeamSelection.items].sort().join('|');
  const draftItemsSorted = [...draft.items].sort().join('|');
  const recordedClientsSorted = [...PINNED_WS2_R8.recorded.adminTeamSelection.clients].sort().join('|');
  const draftClientsSorted = [...draft.clients].sort().join('|');
  const matchesCapturedBaseline =
    draft.organization.trim() === PINNED_WS2_R8.recorded.adminTeamSelection.organization &&
    draftItemsSorted === recordedItemsSorted &&
    draftClientsSorted === recordedClientsSorted &&
    draft.rules.length === 0;

  // Real Core admission output: in captures/policy-review-preview.json, when `aih` is not in sources.frameworks,
  // Core's admission check denies `aih.agent.duplicate-resolver` with AUTHORITY_DENIED / framework-unlisted.
  const admission = matchesCapturedBaseline
    ? PINNED_WS2_R8.policyPreview.admission
    : draft.clients.map((clientId) => {
        if (!allowedFwSet.has('aih')) {
          return {
            client: clientId,
            status: 'ok',
            value: {
              admitted: false,
              denials: [
                {
                  code: 'AUTHORITY_DENIED',
                  reason: 'framework-unlisted',
                  rule: 'sources.frameworks',
                  managementId: 'aih.agent.duplicate-resolver',
                  step: clientId === 'claude-code' ? 0 : 10,
                  message:
                    'The framework aih of `aih.agent.duplicate-resolver` is outside the organization’s allowed frameworks.',
                },
              ],
              advisory: [],
              fulfilment: [],
              scanSigners: null,
            },
          };
        }
        return {
          client: clientId,
          status: 'ok',
          value: {
            admitted: true,
            denials: [],
            advisory: [],
            fulfilment: [],
            scanSigners: null,
          },
        };
      });

  // Rule conflict & effective summary
  const bySubject = new Map<string, PolicyRule[]>();
  for (const rule of draft.rules) {
    const list = bySubject.get(rule.subject) ?? [];
    list.push(rule);
    bySubject.set(rule.subject, list);
  }

  const conflicts: Array<{ subject: string; message: string }> = [];
  const effectiveSummary: CoreEvaluationResult['effectiveSummary'] = [];

  for (const [subject, subjectRules] of bySubject.entries()) {
    const effects = new Set(subjectRules.map((r) => r.effect));
    if (effects.has('Prohibit') && (effects.has('Permit') || effects.has('Require'))) {
      conflicts.push({
        subject,
        message: `Conflicting directives for ${subject}: both Prohibit and Permit/Require exist in this draft.`,
      });
    }
    const primary = subjectRules[0];
    const targetClis =
      primary.clis.length > 0
        ? primary.clis.join(', ')
        : draft.clients.length > 0
          ? draft.clients
              .map((id) => staticData.clients.find((c) => c.id === id)?.name ?? id)
              .join(', ')
          : 'All chosen CLIs';

    effectiveSummary.push({
      subject,
      effectiveOutcome: effects.has('Prohibit')
        ? 'Prohibited'
        : effects.has('Require')
          ? 'Required'
          : effects.has('Recommend')
            ? 'Recommended'
            : 'Permitted',
      targets: primary.repositories.trim()
        ? `${targetClis} · ${primary.repositories.trim()}`
        : targetClis,
      placement: primary.placement,
    });
  }

  // Also summarize exact selected Catalog items when no explicit rule covers them
  if (effectiveSummary.length === 0 && selectedItemObjs.length > 0) {
    const cliNames = draft.clients
      .map((id) => staticData.clients.find((c) => c.id === id)?.name ?? id)
      .join(', ');
    for (const item of selectedItemObjs) {
      effectiveSummary.push({
        subject: `${item.itemId} (${item.frameworkName})`,
        effectiveOutcome: 'Permitted (selected exact item)',
        targets: cliNames || 'All chosen CLIs',
        placement: 'Project',
      });
    }
  }

  return {
    status: 'preview',
    httpStatus: 200,
    checkedAt,
    scopeChecked: draft.coreCheckScope,
    comparedRepo: draft.repositoriesToCompare.trim() || 'All workspace repositories',
    ruleCount: draft.rules.length,
    policySchema: PINNED_WS2_R8.policyPreview.schema,
    policyId: draft.organizationId.trim() || PINNED_WS2_R8.policyPreview.policyId,
    allowedFrameworks,
    obligationCounts: matchesCapturedBaseline
      ? PINNED_WS2_R8.policyPreview.obligationCounts
      : { permitted: permittedEntries, prohibited: prohibitedEntries },
    admission,
    matchesCapturedBaseline,
    conflicts,
    effectiveSummary,
  };
}

export interface CatalogPlanPreviewResult {
  status: 'captured-ok' | 'unavailable' | 'not-captured';
  httpStatus: 200 | 400 | 422;
  client: string;
  notice: string;
  reason?: string;
  execution?: 'preview-only';
  operations?: typeof PINNED_WS2_R8.catalogPlan.plan.plan;
  references?: typeof PINNED_WS2_R8.catalogPlan.plan.references;
  selectedCount: number;
  capturedItemMatched?: boolean;
  extraItemsCount?: number;
}

/**
 * Implements the pinned /api/catalog/plan contract honestly:
 * - Empty selection -> exact HTTP 400 capture (captures/missing-plan-selection.json).
 * - Unsupported CLI target (e.g., gemini) -> HTTP 422 refusal.
 * - claude-code + superpowers.skill.brainstorming -> exact verbatim captures/catalog-plan.json (9 writes, preview-only).
 * - Other selections -> honest 'not-captured' result explaining that exact file ops were only captured for brainstorming on claude-code in WS2 r8.
 */
export function previewCatalogPlan(
  clientId: string,
  selectedItemIds: string[],
  staticData: WorkbenchStaticData
): CatalogPlanPreviewResult {
  const validItems = selectedItemIds
    .map((id) => staticData.items.find((i) => i.id === id || i.itemId === id))
    .filter((x): x is CatalogItem => Boolean(x));

  if (validItems.length === 0) {
    return {
      status: 'unavailable',
      httpStatus: 400,
      client: clientId,
      selectedCount: 0,
      notice: PINNED_WS2_R8.missingPlanSelection.reason,
      reason: PINNED_WS2_R8.missingPlanSelection.reason,
    };
  }

  const clientInfo = staticData.clients.find((c) => c.id === clientId);
  if (!clientInfo?.catalogProfileSupported) {
    return {
      status: 'unavailable',
      httpStatus: 422,
      client: clientId,
      selectedCount: validItems.length,
      notice: PINNED_WS2_R8.policyRefusal.error,
      reason: PINNED_WS2_R8.policyRefusal.error,
    };
  }

  const hasBrainstorming = validItems.some(
    (i) => i.itemId === 'superpowers.skill.brainstorming'
  );
  if (clientId === 'claude-code' && hasBrainstorming) {
    return {
      status: 'captured-ok',
      httpStatus: 200,
      client: clientId,
      selectedCount: validItems.length,
      execution: 'preview-only',
      notice: PINNED_WS2_R8.catalogPlan.notice,
      operations: PINNED_WS2_R8.catalogPlan.plan.plan,
      references: PINNED_WS2_R8.catalogPlan.plan.references,
      capturedItemMatched: true,
      extraItemsCount: Math.max(0, validItems.length - 1),
    };
  }

  return {
    status: 'not-captured',
    httpStatus: 200,
    client: clientId,
    selectedCount: validItems.length,
    execution: 'preview-only',
    notice:
      'Catalog file-level write operations are captured in WS2 r8 only for `superpowers.skill.brainstorming` on `claude-code`. Select Claude Code with `superpowers.skill.brainstorming` to inspect the captured 9-file write plan.',
  };
}

export function buildRecordedTeamSelectionExport(draft: AdminDraft) {
  const pkg = PINNED_WS2_R8.identities.packages;
  const catPin = PINNED_WS2_R8.identities.catalogPin;
  return {
    format: 'aih-workbench-team-selection/1',
    organization: draft.organization.trim(),
    organizationId: draft.organizationId.trim(),
    clients: [...draft.clients],
    items: [...draft.items],
    versionInputs: {
      packages: {
        core: { sha256: pkg.core.sha256, commit: pkg.core.commit },
        catalog: { sha256: pkg.catalog.sha256, commit: pkg.catalog.commit },
        scan: { sha256: pkg.scan.sha256, commit: pkg.scan.commit },
      },
      catalog: {
        repository: catPin.repository,
        commit: draft.versions.catalogCommit ?? catPin.commit,
      },
    },
    versions: {
      catalog: draft.versions.catalog ?? pkg.catalog.version,
      core: draft.versions.core ?? pkg.core.version,
      scan: draft.versions.scan ?? pkg.scan.version,
    },
    ...(draft.rules.length > 0 ? { rules: draft.rules } : {}),
    ...(draft.mcpPermission !== 'Inherit' ? { mcpPermission: draft.mcpPermission } : {}),
    ...(draft.files.length > 0 ? { files: draft.files } : {}),
  };
}

export function buildRecordedIndividualSetupExport(draft: UserDraft) {
  const pkg = PINNED_WS2_R8.identities.packages;
  const catPin = PINNED_WS2_R8.identities.catalogPin;
  return {
    format: 'aih-workbench-setup/1',
    clients: [...draft.clients],
    bases: { ...draft.bases },
    baseItems: { ...draft.baseItems },
    items: [...draft.items],
    toolExclusions: [...draft.toolExclusions],
    toolClientExclusions: [...draft.toolClientExclusions],
    toolPlatform: draft.toolPlatform ?? 'linux-x64',
    firstTask: draft.firstTask,
    instructions: draft.instructions,
    scope: draft.scope,
    guides: draft.guides,
    instructionUpdates: draft.instructionUpdates,
    source: draft.source,
    ownSources: [...draft.ownSources],
    files: [...draft.files],
    ...(Object.keys(draft.inputValues).length > 0 ? { inputValues: draft.inputValues } : {}),
    versionInputs: {
      packages: {
        core: { sha256: pkg.core.sha256, commit: pkg.core.commit },
        catalog: { sha256: pkg.catalog.sha256, commit: pkg.catalog.commit },
        scan: { sha256: pkg.scan.sha256, commit: pkg.scan.commit },
      },
      catalog: {
        repository: catPin.repository,
        commit: draft.pinnedCatalogCommit ?? catPin.commit,
      },
    },
    versions: {
      catalog: pkg.catalog.version,
      core: pkg.core.version,
      scan: pkg.scan.version,
    },
  };
}

export function buildStartingPolicyRules(template: string, framework: string): PolicyRule[] {
  if (template === 'Strict enterprise allowlist') {
    return [
      {
        id: `rule-${framework.toLowerCase().replace(/\s+/g, '-')}-require`,
        subject: framework,
        subjectKind: 'framework',
        scope: 'Framework default',
        effect: 'Require',
        placement: 'Organization',
        clis: [],
        repositories: '',
      },
      {
        id: 'rule-mcp-prohibit',
        subject: 'MCP Servers',
        subjectKind: 'source',
        scope: 'Framework default',
        effect: 'Prohibit',
        placement: 'Organization',
        clis: [],
        repositories: '',
      },
    ];
  }
  if (template === 'Open developer baseline') {
    return [
      {
        id: 'rule-superpowers-recommend',
        subject: 'Superpowers',
        subjectKind: 'framework',
        scope: 'Framework default',
        effect: 'Recommend',
        placement: 'Project',
        clis: [],
        repositories: '',
      },
      {
        id: 'rule-aih-ext-permit',
        subject: 'AIH Extensions',
        subjectKind: 'framework',
        scope: 'Framework default',
        effect: 'Permit',
        placement: 'Project',
        clis: [],
        repositories: '',
      },
    ];
  }
  return [
    {
      id: `rule-${framework.toLowerCase().replace(/\s+/g, '-')}-permit`,
      subject: framework,
      subjectKind: 'framework',
      scope: 'Framework default',
      effect: 'Permit',
      placement: 'Project',
      clis: [],
      repositories: '',
    },
  ];
}

export function createPublishedRevision(
  draft: AdminDraft,
  _store: WorkbenchStore,
  staticData: WorkbenchStaticData,
  origin: 'shared locally' | 'github'
): PublishedSelection {
  const sig = computeAdminSelectionSignature(draft);
  let hash = 2166136261;
  for (let i = 0; i < sig.length; i++) {
    hash ^= sig.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const revHex = (hash >>> 0).toString(16).padStart(8, '0') + Date.now().toString(16).slice(-8);

  const permittedFrameworks = [
    ...new Set(
      draft.rules
        .filter((r) => r.subjectKind === 'framework' && r.effect !== 'Prohibit')
        .map((r) => r.subject)
    ),
  ];
  const prohibitedFrameworks = [
    ...new Set(
      draft.rules
        .filter((r) => r.subjectKind === 'framework' && r.effect === 'Prohibit')
        .map((r) => r.subject)
    ),
  ];

  const selectedSet = new Set(draft.items);
  const excludedItems = staticData.items
    .filter((item) => {
      if (prohibitedFrameworks.includes(item.frameworkName)) return true;
      if (selectedSet.has(item.id)) return false;
      if (permittedFrameworks.includes(item.frameworkName)) return false;
      return true;
    })
    .map((item) => item.id);

  // Never fabricate a remote GitHub commit SHA; WS2 r8 has no captured remote team publication.
  const effectiveOrigin = origin === 'github' ? 'shared locally' : origin;

  return {
    revision: revHex,
    origin: effectiveOrigin,
    publishedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    publisher: `${draft.accountable || draft.organization || 'Local Admin'} (browser local)`,
    selection: {
      organization: draft.organization.trim(),
      organizationId: draft.organizationId.trim(),
      accountable: draft.accountable.trim(),
      clients: [...draft.clients],
      items: [...draft.items],
      permittedFrameworks,
      prohibitedFrameworks,
      rules: [...draft.rules],
      mcpPermission: draft.mcpPermission,
      personalFilePermission: draft.personalFilePermission,
      excludedItems,
      versions: { ...draft.versions },
      sharedFiles: draft.files.filter((f) => f.sharedWithMembers),
    },
  };
}

export function downloadJsonFile(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
