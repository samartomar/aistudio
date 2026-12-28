import React, { useMemo, useRef, useState } from 'react';
import { FoldRegion, Icon, InfoHint, PageHeader, RequiredLabel, StatusIcon, Tooltip } from './UiPrimitives';
import {
  AdminDraft,
  CoreEvaluationResult,
  McpPermission,
  PlaceId,
  PolicyRule,
  RuleEffect,
  RulePlacement,
  RuleScope,
  WorkbenchStaticData,
  WorkbenchStore,
} from '../types/workbench';
import {
  buildRecordedTeamSelectionExport,
  buildStartingPolicyRules,
  downloadJsonFile,
  formatScopeTag,
  getEffectBadgeLabel,
  getRulesGroupedByEffect,
  getWholeSources,
  isAdminReviewed,
  isVersionMismatch,
} from '../utils/workbenchLogic';
import {
  buildFrameworkColorMap,
  DEFAULT_FRAMEWORK_COLOR,
  KIND_META,
} from '../utils/catalogVisuals';
import {
  validateDeclarationContent,
  validateGithubRepo,
  validateGithubRepoList,
} from '../utils/inputValidation';

interface RulesAndReviewViewProps {
  store: WorkbenchStore;
  staticData: WorkbenchStaticData;
  corePreview: CoreEvaluationResult | null;
  onUpdateAdminDraft: (updater: (prev: AdminDraft) => AdminDraft) => void;
  onRunCorePreview: () => void;
  onRecordReview: () => void;
  onNavigate: (place: PlaceId) => void;
  onAnchorClick: (anchorId: string) => void;
  onNotify: (message: string) => void;
}

export const RulesAndReviewView: React.FC<RulesAndReviewViewProps> = ({
  store,
  staticData,
  corePreview,
  onUpdateAdminDraft,
  onRunCorePreview,
  onRecordReview,
  onNavigate,
  onAnchorClick,
  onNotify,
}) => {
  const draft = store.adminDraft;
  const reviewed = isAdminReviewed(draft);
  const mismatch = isVersionMismatch(draft, store);

  // Rule Editor State
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleScope, setRuleScope] = useState<RuleScope>('Framework default');
  const [ruleSubject, setRuleSubject] = useState<string>('Choose policy scope');
  const [ruleEffect, setRuleEffect] = useState<RuleEffect>('Permit');
  const [rulePlacement, setRulePlacement] = useState<RulePlacement>('Project');
  const [ruleRepo, setRuleRepo] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  // Sub-panels & Inspection Toggles
  const [showStartingPreview, setShowStartingPreview] = useState<boolean>(false);
  const [revertingRuleId, setRevertingRuleId] = useState<string | null>(null);
  const [showInstalledChanges, setShowInstalledChanges] = useState<boolean>(false);
  const [declarationPreview, setDeclarationPreview] = useState<string | null>(null);
  const [declarationError, setDeclarationError] = useState<string | null>(null);

  const ruleFormRef = useRef<HTMLDivElement>(null);
  const savedSetupRef = useRef<HTMLInputElement>(null);
  const declarationFileRef = useRef<HTMLInputElement>(null);

  const frameworkColors = useMemo(
    () => buildFrameworkColorMap(staticData.frameworks),
    [staticData.frameworks]
  );

  const itemByTitle = useMemo(() => {
    const map = new Map<string, (typeof staticData.items)[number]>();
    for (const item of staticData.items) {
      if (!map.has(item.title)) map.set(item.title, item);
    }
    return map;
  }, [staticData.items]);

  if (mismatch) {
    return (
      <div className="rounded-lg bg-warning/10 border border-warning/40 p-5 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <StatusIcon tone="attention" size="md" />
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Version set unavailable on this host
          </h2>
        </div>
        <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
          This draft pins Core <code className="font-mono">{draft.versions.core ?? '—'}</code>, while this host runs{' '}
          <code className="font-mono">{store.host.installedVersions.core}</code>. Pin the installed versions before previewing or recording a review.
        </p>
        <div>
          <button
            type="button"
            onClick={() => onNavigate('versions')}
            className="px-4 py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
          >
            Open Version pins
          </button>
        </div>
      </div>
    );
  }

  const grouped = getRulesGroupedByEffect(draft.rules);
  const { whole: wholeSources } = getWholeSources(draft);
  const selectedCatalogCount = draft.items.length;
  const sharedFilesCount = draft.files.filter((f) => f.sharedWithMembers).length;
  const allCliNames = staticData.clients.map((c) => c.name);
  const selectedItemTitles = Array.from(
    new Set(
      draft.items
        .map((id) => staticData.items.find((i) => i.id === id)?.title)
        .filter((t): t is string => Boolean(t))
    )
  );
  const frameworkNames = staticData.frameworks.map((f) => f.name);

  const knownRepos = useMemo(() => {
    const candidates = [
      draft.policyRepository,
      store.host.githubDestination.repository,
      draft.source,
      ...draft.rules.flatMap((r) => r.repositories.split(/[\n,]+/)),
    ];
    const set = new Set<string>();
    for (const c of candidates) {
      const check = validateGithubRepo(c, true);
      if (check.ok && check.value) set.add(check.value);
    }
    return Array.from(set);
  }, [draft.policyRepository, store.host.githubDestination.repository, draft.source, draft.rules]);

  // Real count of selected / whole-source items requiring configuration inputs
  const configurableInputCount = staticData.items.filter(
    (item) =>
      (draft.items.includes(item.id) || wholeSources.includes(item.frameworkName)) &&
      (item.inputDefinitions?.length ?? 0) > 0
  ).length;

  const handleToggleEditorCli = (cliName: string) => {
    onUpdateAdminDraft((prev) => {
      const exists = prev.ruleEditorClis.includes(cliName);
      return {
        ...prev,
        ruleEditorClis: exists
          ? prev.ruleEditorClis.filter((c) => c !== cliName)
          : [...prev.ruleEditorClis, cliName],
      };
    });
  };

  const handleClearEditorClis = () => {
    onUpdateAdminDraft((prev) => ({
      ...prev,
      ruleEditorClis: [],
    }));
  };

  const handleStartEditRule = (rule: PolicyRule) => {
    setEditingRuleId(rule.id);
    setRuleScope(rule.scope);
    setRuleSubject(rule.subject);
    setRuleEffect(rule.effect);
    setRulePlacement(rule.placement);
    setRuleRepo(rule.repositories);
    onUpdateAdminDraft((prev) => ({ ...prev, ruleEditorClis: [...rule.clis] }));
    setFormError(null);
    ruleFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleCancelEdit = () => {
    setEditingRuleId(null);
    setRuleScope('Framework default');
    setRuleSubject('Choose policy scope');
    setRuleEffect('Permit');
    setRulePlacement('Project');
    setRuleRepo('');
    setFormError(null);
  };

  const handleSaveRule = () => {
    if (ruleSubject === 'Choose policy scope') {
      setFormError('Select a rule subject before saving to the draft.');
      return;
    }
    const repoRequired = ruleScope === 'Repository override';
    const repoCheck = validateGithubRepoList(ruleRepo, repoRequired);
    if (!repoCheck.ok) {
      setFormError(repoCheck.error ?? 'Enter a valid GitHub repository (owner/repo).');
      return;
    }
    const normalizedRepos = (repoCheck.value ?? []).join(', ');
    setFormError(null);

    const isFramework = staticData.frameworks.some((f) => f.name === ruleSubject);
    const isItem = staticData.items.some((i) => i.title === ruleSubject);
    const subjectKind: PolicyRule['subjectKind'] = isFramework
      ? 'framework'
      : isItem
        ? 'item'
        : 'source';

    if (editingRuleId) {
      onUpdateAdminDraft((prev) => ({
        ...prev,
        rules: prev.rules.map((r) =>
          r.id === editingRuleId
            ? {
                ...r,
                scope: ruleScope,
                subject: ruleSubject,
                subjectKind,
                effect: ruleEffect,
                placement: rulePlacement,
                clis: [...prev.ruleEditorClis],
                repositories: normalizedRepos,
              }
            : r
        ),
      }));
      onNotify(`Updated rule for ${ruleSubject} in browser draft.`);
      handleCancelEdit();
      return;
    }

    const newRule: PolicyRule = {
      id: `rule-${Date.now()}`,
      scope: ruleScope,
      subject: ruleSubject,
      subjectKind,
      effect: ruleEffect,
      placement: rulePlacement,
      clis: [...draft.ruleEditorClis],
      repositories: normalizedRepos,
    };

    onUpdateAdminDraft((prev) => ({
      ...prev,
      rules: [newRule, ...prev.rules],
    }));
    onNotify(`Saved ${ruleEffect.toLowerCase()} rule for ${ruleSubject} to draft.`);
    handleCancelEdit();
  };

  const handleConfirmRevertRule = (ruleId: string, subject: string) => {
    onUpdateAdminDraft((prev) => ({
      ...prev,
      rules: prev.rules.filter((r) => r.id !== ruleId),
    }));
    setRevertingRuleId(null);
    if (editingRuleId === ruleId) {
      handleCancelEdit();
    }
    onNotify(`Reverted rule for ${subject} from browser draft.`);
  };

  const handleApplyStartingPolicy = () => {
    const generated = buildStartingPolicyRules(
      draft.startingPolicyTemplate,
      draft.startingFramework
    );
    onUpdateAdminDraft((prev) => ({
      ...prev,
      rules: generated,
      importedStartingPolicy: `${prev.startingPolicyTemplate} (${prev.startingFramework})`,
    }));
    setShowStartingPreview(false);
    onNotify(`Applied starting policy "${draft.startingPolicyTemplate}" to draft.`);
  };

  const handleExportSelection = () => {
    downloadJsonFile(
      `aihq-team-selection-${(draft.organizationId || draft.organization || 'org').toLowerCase().replace(/\s+/g, '-')}.json`,
      buildRecordedTeamSelectionExport(draft)
    );
    onNotify('Exported team selection JSON (aih-workbench-team-selection/1).');
  };

  const handleExportSetup = () => {
    downloadJsonFile(`aihq-setup-${store.host.projectFolder}.json`, {
      version: 1,
      organization: draft.organization,
      projectFolder: store.host.projectFolder,
      clients: draft.clients,
      mcpPermission: draft.mcpPermission,
      startingPolicyTemplate: draft.startingPolicyTemplate,
      startingFramework: draft.startingFramework,
      rules: draft.rules,
    });
    onNotify('Exported portable setup file (private values omitted).');
  };

  const handleOpenSavedSetup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed.rules)) {
          onNotify('Invalid setup file: missing rules array.');
          return;
        }
        onUpdateAdminDraft((prev) => ({
          ...prev,
          organization: parsed.organization || parsed.organizationName || prev.organization,
          clients: Array.isArray(parsed.clients) ? parsed.clients : prev.clients,
          mcpPermission: parsed.mcpPermission || prev.mcpPermission,
          rules: parsed.rules,
          importedStartingPolicy: file.name,
        }));
        onNotify(`Loaded saved setup from ${file.name}.`);
      } catch {
        onNotify('Could not parse setup file. Select a valid JSON setup export.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleOpenDeclaration = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const checked = validateDeclarationContent(file.name, String(reader.result));
      if (!checked.ok || !checked.value) {
        setDeclarationError(checked.error ?? `Invalid declaration file: ${file.name}`);
        setDeclarationPreview(null);
        onNotify(checked.error ?? `Could not validate ${file.name}.`);
        return;
      }
      setDeclarationError(null);
      setDeclarationPreview(`${file.name}:\n${checked.value}`);
      onNotify(`Validated and loaded workspace declaration ${file.name}.`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const effectStyle = (effect: RuleEffect): { badge: string; icon: string } => {
    switch (effect) {
      case 'Permit':
        return {
          badge: 'bg-success-container border-success/70 text-on-success-container',
          icon: 'check_circle',
        };
      case 'Require':
        return {
          badge:
            'bg-light-primary-container dark:bg-dark-secondary-container border-light-primary/70 dark:border-dark-primary/70 text-light-on-primary-container dark:text-dark-on-surface',
          icon: 'task_alt',
        };
      case 'Recommend':
        return {
          badge: 'bg-warning-container border-warning/70 text-on-warning-container',
          icon: 'info',
        };
      case 'Prohibit':
        return {
          badge:
            'bg-light-error-container dark:bg-dark-error-container border-light-error/70 dark:border-dark-error/70 text-light-on-error-container dark:text-dark-on-error-container',
          icon: 'block',
        };
    }
  };

  const previewTemplateRules = buildStartingPolicyRules(
    draft.startingPolicyTemplate,
    draft.startingFramework
  );

  const cliSummaryText =
    draft.clients.length > 0
      ? draft.clients
          .map((id) => staticData.clients.find((c) => c.id === id)?.shortName ?? id)
          .join(', ')
      : 'none';

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <PageHeader
        icon="wb:review"
        title="Rules and review"
        hint="Author policy rules for members, preview effective policy with Core (read-only), and record a review before publishing. Changes remain in this browser draft until shared or published."
        status={
          <>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-mono text-label-sm tabular-nums ${
                reviewed
                  ? 'bg-success-container/70 border-success/50 text-on-success-container'
                  : 'bg-warning-container/70 border-warning/50 text-on-warning-container'
              }`}
            >
              <StatusIcon tone={reviewed ? 'saved' : 'attention'} size="xs" />
              <span>
                {reviewed
                  ? `Reviewed · ${draft.reviewTimestamp ?? 'current'}`
                  : draft.reviewedSignature
                    ? 'Draft changed — re-review'
                    : 'Not reviewed'}
              </span>
            </span>
            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {draft.rules.length} {draft.rules.length === 1 ? 'rule' : 'rules'} · MCP {draft.mcpPermission.toLowerCase()}
            </span>
          </>
        }
        actions={
          <button
            type="button"
            onClick={() => onAnchorClick('core-review')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary transition-colors whitespace-nowrap cursor-pointer"
          >
            <Icon name="wb:play" size="xs" />
            <span>Jump to Core review</span>
          </button>
        }
      />

      {/* Section 1: Draft policy rules + compact live summary strip */}
      <section id="draft-rules" aria-labelledby="heading-draft-rules" className="scroll-mt-32">
        <article className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-4">
          {/* Compact 1-row policy summary strip (replaces tall 6-card grid) */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex items-center gap-2">
              <h2
                id="heading-draft-rules"
                className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
              >
                Draft policy rules
              </h2>
              <InfoHint
                label="About draft policy rules"
                message="Rules control what Enterprise Users see and can select. Require forces inclusion; Recommend highlights defaults; Permit allows selection; Prohibit blocks selection."
              />
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-label-sm">
              {(
                [
                  ['Require', grouped.Require, 'text-light-primary dark:text-dark-primary'],
                  ['Recommend', grouped.Recommend, 'text-warning'],
                  ['Permit', grouped.Permit, 'text-success'],
                  ['Prohibit', grouped.Prohibit, 'text-light-error dark:text-dark-error'],
                ] as const
              ).map(([label, val, activeColor]) => (
                <span key={label} className="inline-flex items-center gap-1">
                  <span
                    className={
                      val !== '—'
                        ? `font-semibold ${activeColor}`
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }
                  >
                    {label}:
                  </span>
                  <span className="text-light-on-surface dark:text-dark-on-surface truncate max-w-[18ch]">
                    {val}
                  </span>
                </span>
              ))}
            </div>
          </div>

          {/* Active Authored Rules List */}
          {draft.rules.length === 0 ? (
            <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-dashed border-light-outline-variant dark:border-dark-outline-variant px-4 py-6 text-center flex flex-col items-center gap-1">
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No rules configured in this browser draft yet.
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Apply a starting policy or add a framework rule below.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {draft.rules.map((rule) => {
                const eff = effectStyle(rule.effect);
                const fwColor =
                  rule.subjectKind === 'framework'
                    ? frameworkColors.get(rule.subject) ?? DEFAULT_FRAMEWORK_COLOR
                    : null;
                const matchedItem =
                  rule.subjectKind === 'item' ? itemByTitle.get(rule.subject) : undefined;
                const kindMeta = matchedItem ? KIND_META[matchedItem.kind] : null;

                return (
                  <div
                    key={rule.id}
                    className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5 flex flex-col gap-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-label text-label-sm shrink-0 ${eff.badge}`}
                        >
                          <Icon name={eff.icon} size="xs" />
                          <span>{getEffectBadgeLabel(rule.effect)}</span>
                        </span>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                          <span className="inline-flex items-center gap-1.5 font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                            {fwColor && (
                              <span
                                aria-hidden="true"
                                className={`inline-block w-2 h-2 rounded-full shrink-0 ${fwColor.dot}`}
                              />
                            )}
                            {kindMeta && (
                              <Icon
                                name={kindMeta.icon}
                                size="xs"
                                className={kindMeta.colorClass}
                              />
                            )}
                            {!fwColor && !kindMeta && (
                              <Icon
                                name={rule.subject === 'MCP Servers' ? 'kind_mcp' : 'wb:policy'}
                                size="xs"
                                className={rule.subject === 'MCP Servers' ? 'text-success' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}
                              />
                            )}
                            <span className={fwColor ? fwColor.text : ''}>{rule.subject}</span>
                          </span>
                          <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {formatScopeTag(rule.scope)}
                            {rule.placement !== 'Project'
                              ? ` · ${rule.placement.toLowerCase()}`
                              : ''}
                            {rule.clis.length > 0 ? ` · clis: ${rule.clis.join(', ')}` : ''}
                            {rule.repositories ? ` · repo: ${rule.repositories}` : ''}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label={`Edit rule for ${rule.subject}`}
                          onClick={() => handleStartEditRule(rule)}
                          className="px-2.5 py-1 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary transition-colors cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          aria-label={`Review reversion for ${rule.subject}`}
                          onClick={() =>
                            setRevertingRuleId((curr) => (curr === rule.id ? null : rule.id))
                          }
                          className="px-2.5 py-1 rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error transition-colors cursor-pointer"
                        >
                          Revert
                        </button>
                      </div>
                    </div>

                    {revertingRuleId === rule.id && (
                      <div className="pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-2">
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Remove the <strong>{getEffectBadgeLabel(rule.effect)}</strong> directive for{' '}
                          <span className="font-mono">{rule.subject}</span> from this browser draft?
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setRevertingRuleId(null)}
                            className="px-2.5 py-1 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface cursor-pointer"
                          >
                            Keep rule
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConfirmRevertRule(rule.id, rule.subject)}
                            className="px-2.5 py-1 rounded bg-light-error-container dark:bg-dark-error-container border border-light-error dark:border-dark-error font-label text-label-sm text-light-on-error-container dark:text-dark-on-error-container cursor-pointer"
                          >
                            Confirm revert
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Add or override a rule */}
          <details
            open={Boolean(editingRuleId) || draft.rules.length === 0}
            className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5"
          >
            <summary className="cursor-pointer font-title text-title-sm text-light-on-surface dark:text-dark-on-surface flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <Icon name="wb:policy" size="xs" className="text-light-primary dark:text-dark-primary" />
                <span>
                  {editingRuleId ? `Editing rule: ${ruleSubject}` : 'Add or override a rule'}
                </span>
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Framework defaults &amp; exceptions
              </span>
            </summary>

            <div ref={ruleFormRef} className="mt-3 pt-3 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-col gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                    Rule scope
                  </span>
                  <select
                    value={ruleScope}
                    onChange={(e) => setRuleScope(e.target.value as RuleScope)}
                    className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                  >
                    <option value="Framework default">Framework default</option>
                    <option value="Catalog item exception">Catalog item exception</option>
                    <option value="Repository override">Repository override</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                    Rule subject
                  </span>
                  <select
                    value={ruleSubject}
                    onChange={(e) => {
                      setRuleSubject(e.target.value);
                      setFormError(null);
                    }}
                    className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                  >
                    <option value="Choose policy scope">Choose policy scope…</option>
                    <optgroup label={`Frameworks (${frameworkNames.length})`}>
                      {frameworkNames.map((name) => (
                        <option key={`fw-${name}`} value={name}>
                          {name}
                        </option>
                      ))}
                    </optgroup>
                    {selectedItemTitles.length > 0 && (
                      <optgroup label={`Selected Catalog items (${selectedItemTitles.length})`}>
                        {selectedItemTitles.map((title) => (
                          <option key={`item-${title}`} value={title}>
                            {title}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label="Special">
                      <option value="MCP Servers">MCP Servers</option>
                    </optgroup>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                    Rule effect
                  </span>
                  <select
                    value={ruleEffect}
                    onChange={(e) => setRuleEffect(e.target.value as RuleEffect)}
                    className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                  >
                    <option value="Permit">Permit</option>
                    <option value="Require">Require</option>
                    <option value="Recommend">Recommend</option>
                    <option value="Prohibit">Prohibit</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                    <span>Placement</span>
                    <InfoHint
                      label="About rule placement"
                      align="right"
                      message="Project writes config inside the repository workspace; Organization applies org-wide policy defaults; User writes to the developer's home CLI directory."
                    />
                  </span>
                  <select
                    value={rulePlacement}
                    onChange={(e) => setRulePlacement(e.target.value as RulePlacement)}
                    className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                  >
                    <option value="Project">Project</option>
                    <option value="Organization">Organization</option>
                    <option value="User">User</option>
                  </select>
                </label>
              </div>

              {/* CLI Target Chips */}
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                    Only for these CLIs{' '}
                    <span className="font-body font-normal text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      (applies to every chosen CLI when none selected)
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-label-sm text-light-primary dark:text-dark-primary tabular-nums">
                      {draft.ruleEditorClis.length === 0
                        ? 'All CLIs'
                        : `${draft.ruleEditorClis.length} selected`}
                    </span>
                    {draft.ruleEditorClis.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearEditorClis}
                        className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface underline cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {allCliNames.map((cli) => {
                    const selected = draft.ruleEditorClis.includes(cli);
                    return (
                      <button
                        key={cli}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => handleToggleEditorCli(cli)}
                        className={
                          selected
                            ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded bg-light-primary-container dark:bg-dark-secondary-container border border-light-primary dark:border-dark-primary text-light-on-primary-container dark:text-dark-on-surface font-label text-label-sm transition-colors cursor-pointer'
                            : 'inline-flex items-center gap-1 px-2.5 py-1 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-light-outline dark:hover:border-dark-outline font-label text-label-sm transition-colors cursor-pointer'
                        }
                      >
                        <span>{cli}</span>
                        {selected && (
                          <Icon
                            name="check_circle"
                            size="xs"
                            className="text-light-primary dark:text-dark-primary"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {formError && (
                <p className="font-body text-body-sm text-light-error dark:text-dark-error">
                  {formError}
                </p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-end pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                    {ruleScope === 'Repository override' ? (
                      <RequiredLabel complete={Boolean(ruleRepo.trim())}>
                        Only in these repositories
                      </RequiredLabel>
                    ) : (
                      'Only in these repositories (optional)'
                    )}
                  </span>
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    {knownRepos.length > 0 && (
                      <select
                        aria-label="Pick known repository"
                        value=""
                        onChange={(e) => {
                          const picked = e.target.value;
                          if (!picked) return;
                          const existing = ruleRepo
                            .split(/[\n,]+/)
                            .map((s) => s.trim())
                            .filter(Boolean);
                          if (!existing.includes(picked)) {
                            setRuleRepo([...existing, picked].join(', '));
                          }
                          setFormError(null);
                        }}
                        className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface shrink-0"
                      >
                        <option value="">Insert known repo…</option>
                        {knownRepos.map((repo) => (
                          <option key={repo} value={repo}>
                            {repo}
                          </option>
                        ))}
                      </select>
                    )}
                    <input
                      type="text"
                      value={ruleRepo}
                      onChange={(e) => {
                        setRuleRepo(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="owner/repo or github.com/owner/name"
                      className="flex-1 min-w-[200px] rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {editingRuleId && (
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="px-3 py-1.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface cursor-pointer whitespace-nowrap"
                    >
                      Cancel edit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveRule}
                    className="px-4 py-1.5 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
                  >
                    {editingRuleId ? 'Update draft rule' : 'Save draft rule'}
                  </button>
                </div>
              </div>
            </div>
          </details>

          {/* Compact row of secondary rule controls: Starting policy + MCP permission */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Starting Policy (collapsed by default when rules exist) */}
            <details
              open={draft.rules.length === 0}
              className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5"
            >
              <summary className="cursor-pointer font-title text-title-sm text-light-on-surface dark:text-dark-on-surface flex items-center justify-between gap-2">
                <span>Starting policy template</span>
                <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate max-w-[26ch]">
                  {draft.importedStartingPolicy}
                </span>
              </summary>

              <div className="mt-3 pt-3 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-col gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                      Template
                    </span>
                    <select
                      value={draft.startingPolicyTemplate}
                      onChange={(e) =>
                        onUpdateAdminDraft((prev) => ({
                          ...prev,
                          startingPolicyTemplate: e.target.value,
                        }))
                      }
                      className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                    >
                      <option value="Permit one framework for review">Permit one framework for review</option>
                      <option value="Strict enterprise allowlist">Strict enterprise allowlist</option>
                      <option value="Open developer baseline">Open developer baseline</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                      Starting framework
                    </span>
                    <select
                      value={draft.startingFramework}
                      onChange={(e) =>
                        onUpdateAdminDraft((prev) => ({
                          ...prev,
                          startingFramework: e.target.value,
                        }))
                      }
                      className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                    >
                      {staticData.frameworks.map((fw) => (
                        <option key={fw.id} value={fw.name}>
                          {fw.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowStartingPreview((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary cursor-pointer"
                  >
                    <Icon name="wb:preview" size="xs" />
                    <span>{showStartingPreview ? 'Hide preview' : 'Preview template'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyStartingPolicy}
                    className="px-3 py-1 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-90 cursor-pointer"
                  >
                    Apply to draft
                  </button>
                </div>

                {showStartingPreview && (
                  <pre className="p-2.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant overflow-x-auto max-h-48">
                    {JSON.stringify(previewTemplateRules, null, 2)}
                  </pre>
                )}
              </div>
            </details>

            {/* MCP configuration permission */}
            <div className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 min-w-0">
                <Icon name="kind_mcp" size="xs" className="text-success shrink-0" />
                <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  MCP permission
                </span>
                <InfoHint
                  label="About MCP permission"
                  message="Controls whether Enterprise Users can enable Model Context Protocol server configurations. Inherit defers to the organization baseline."
                />
              </div>
              <select
                aria-label="MCP configuration permission"
                value={draft.mcpPermission}
                onChange={(e) => {
                  const val = e.target.value as McpPermission;
                  onUpdateAdminDraft((prev) => ({ ...prev, mcpPermission: val }));
                  onNotify(`MCP configuration permission set to ${val.toLowerCase()}.`);
                }}
                className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="Inherit">Inherit</option>
                <option value="Permit">Permit</option>
                <option value="Prohibit">Prohibit</option>
              </select>
            </div>
          </div>
        </article>
      </section>

      {/* Section 2: Core policy preview & review */}
      <section id="core-review" aria-labelledby="heading-core-review" className="scroll-mt-32">
        <article className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex items-center gap-2">
              <h2
                id="heading-core-review"
                className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
              >
                Core policy preview &amp; review
              </h2>
              <InfoHint
                label="About Core policy preview"
                message="Core's preview writes nothing to disk. The superpowers + Claude Code / Codex baseline matches a captured WS2 r8 Core evaluation; custom edits and Core-only CLI refusals (HTTP 422) are evaluated locally against the pinned Core rules."
              />
            </div>
            {corePreview && (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded border font-mono text-label-sm tabular-nums ${
                  corePreview.status === 'unavailable'
                    ? 'bg-light-error-container dark:bg-dark-error-container border-light-error dark:border-dark-error text-light-on-error-container dark:text-dark-on-error-container'
                    : corePreview.conflicts.length > 0
                      ? 'bg-warning-container border-warning text-on-warning-container'
                      : 'bg-success-container border-success text-on-success-container'
                }`}
              >
                <Icon
                  name={
                    corePreview.status === 'unavailable'
                      ? 'block'
                      : corePreview.conflicts.length > 0
                        ? 'warning'
                        : 'check_circle'
                  }
                  size="xs"
                />
                <span>
                  {corePreview.status === 'unavailable'
                    ? `HTTP ${corePreview.httpStatus} · Refused (${corePreview.refusedClients?.join(', ') ?? 'unsupported CLI'})`
                    : `HTTP ${corePreview.httpStatus} · ${corePreview.obligationCounts?.permitted ?? 0} permitted · ${corePreview.obligationCounts?.prohibited ?? 0} prohibited`}
                </span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 items-end">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                Also check this item
              </span>
              <select
                value={draft.coreCheckScope}
                onChange={(e) =>
                  onUpdateAdminDraft((prev) => ({ ...prev, coreCheckScope: e.target.value }))
                }
                className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="Selected items only">Selected items only</option>
                <option value="All catalog frameworks">All catalog frameworks</option>
                <option value="Unpinned extensions">Unpinned extensions</option>
              </select>
            </label>

            {(() => {
              const compareCheck = validateGithubRepoList(draft.repositoriesToCompare, false);
              return (
                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                    Repositories to compare
                  </span>
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    {knownRepos.length > 0 && (
                      <select
                        aria-label="Choose known repository to compare"
                        value=""
                        onChange={(e) => {
                          if (!e.target.value) return;
                          onUpdateAdminDraft((prev) => ({
                            ...prev,
                            repositoriesToCompare: e.target.value,
                          }));
                        }}
                        className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-2 py-1.5 font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface shrink-0"
                      >
                        <option value="">Known repo…</option>
                        {knownRepos.map((repo) => (
                          <option key={repo} value={repo}>
                            {repo}
                          </option>
                        ))}
                      </select>
                    )}
                    <div className="relative flex items-center flex-1 min-w-[160px]">
                      <Icon
                        name="search"
                        size="xs"
                        className="text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-2.5 pointer-events-none"
                      />
                      <input
                        type="text"
                        value={draft.repositoriesToCompare}
                        onChange={(e) =>
                          onUpdateAdminDraft((prev) => ({
                            ...prev,
                            repositoriesToCompare: e.target.value,
                          }))
                        }
                        placeholder="owner/repo"
                        aria-invalid={!compareCheck.ok}
                        className={`w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border pl-8 pr-2.5 py-1.5 font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline ${
                          compareCheck.ok
                            ? 'border-light-outline-variant dark:border-dark-outline-variant'
                            : 'border-light-error dark:border-dark-error'
                        }`}
                      />
                    </div>
                  </div>
                  {!compareCheck.ok && (
                    <span className="font-body text-label-sm text-light-error dark:text-dark-error">
                      {compareCheck.error}
                    </span>
                  )}
                </div>
              );
            })()}

            <button
              type="button"
              onClick={onRunCorePreview}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline dark:border-dark-outline font-label text-label-md font-medium hover:border-light-primary dark:hover:border-dark-primary transition-colors cursor-pointer whitespace-nowrap"
            >
              <Icon name="wb:play" size="xs" />
              <span>Preview with Core</span>
            </button>
          </div>

          {corePreview && corePreview.status === 'unavailable' && (
            <div className="rounded-md bg-light-error-container/40 dark:bg-dark-error-container/40 border border-light-error dark:border-dark-error p-3.5 flex flex-col gap-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  Core policy preview refused (HTTP {corePreview.httpStatus})
                </span>
                <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {corePreview.checkedAt}
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                {corePreview.error}
              </p>
              {corePreview.refusedClients && corePreview.refusedClients.length > 0 && (
                <p className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Refused target(s): {corePreview.refusedClients.join(', ')} (not in the 9 pinned Catalog profiles).
                </p>
              )}
            </div>
          )}

          {corePreview && corePreview.status === 'preview' && (
            <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-3.5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    {corePreview.policySchema ?? 'urn:aihq:core:organization:0.1.0'}
                  </span>
                  <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    policyId: {corePreview.policyId ?? 'lab-org'} · frameworks:{' '}
                    {corePreview.allowedFrameworks?.join(', ') || 'none'}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono text-label-sm ${
                      corePreview.matchesCapturedBaseline
                        ? 'bg-success-container/70 text-on-success-container'
                        : 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {corePreview.matchesCapturedBaseline
                      ? 'WS2 r8 captured baseline'
                      : 'Simulated local diff'}
                  </span>
                </div>
                <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {corePreview.checkedAt} · {corePreview.comparedRepo}
                </span>
              </div>

              {corePreview.obligationCounts && (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-3 py-2 rounded bg-light-surface-container dark:bg-dark-surface-container font-mono text-body-sm tabular-nums">
                  <span>
                    Permitted: <strong className="text-success">{corePreview.obligationCounts.permitted}</strong>
                  </span>
                  <span>
                    Prohibited: <strong>{corePreview.obligationCounts.prohibited}</strong>
                  </span>
                  <span>
                    Authored rules: <strong>{corePreview.ruleCount}</strong>
                  </span>
                  <span>
                    Conflicts:{' '}
                    <strong className={corePreview.conflicts.length > 0 ? 'text-warning' : ''}>
                      {corePreview.conflicts.length}
                    </strong>
                  </span>
                </div>
              )}

              {corePreview.conflicts.map((conflict, idx) => (
                <p key={idx} className="font-body text-body-sm text-warning">
                  {conflict.message}
                </p>
              ))}

              {corePreview.effectiveSummary.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <th className="py-1.5 pr-3">Subject</th>
                        <th className="py-1.5 pr-3">Outcome</th>
                        <th className="py-1.5 pr-3">Placement</th>
                        <th className="py-1.5">Targets</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 font-body text-body-sm">
                      {corePreview.effectiveSummary.map((row) => (
                        <tr key={row.subject}>
                          <td className="py-1.5 pr-3 font-medium text-light-on-surface dark:text-dark-on-surface">
                            {row.subject}
                          </td>
                          <td className="py-1.5 pr-3 text-light-on-surface dark:text-dark-on-surface">
                            {row.effectiveOutcome}
                          </td>
                          <td className="py-1.5 pr-3 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {row.placement}
                          </td>
                          <td className="py-1.5 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {row.targets}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {corePreview.admission && corePreview.admission.length > 0 && (
                <div className="pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
                  <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Core admission ({corePreview.admission.length} targets)
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {corePreview.admission.map((entry) => (
                      <div
                        key={entry.client}
                        className="rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 flex flex-col gap-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                            {entry.client}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded font-mono text-label-sm ${
                              entry.value.admitted
                                ? 'bg-success-container text-on-success-container'
                                : 'bg-warning-container text-on-warning-container'
                            }`}
                          >
                            {entry.value.admitted ? 'admitted' : 'denied'}
                          </span>
                        </div>
                        {entry.value.denials.map((d, i) => (
                          <p
                            key={`${entry.client}-${i}`}
                            className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-words"
                          >
                            {d.code} ({d.reason}) · {d.managementId}: {d.message}
                          </p>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Crisp 1-line selection readiness strip + Review action bar (eliminates duplicate 4-row table & separate notes card) */}
          <div className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-3 py-2 rounded-md bg-light-surface-container dark:bg-dark-surface-container font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  Org:{' '}
                  <strong className="text-light-on-surface dark:text-dark-on-surface">
                    {draft.organization || 'Not named'}
                  </strong>
                </span>
                <span>·</span>
                <span className="tabular-nums">
                  <strong className="text-light-on-surface dark:text-dark-on-surface">
                    {draft.clients.length}
                  </strong>{' '}
                  CLIs
                </span>
                <span>·</span>
                <span className="tabular-nums">
                  <strong className="text-light-on-surface dark:text-dark-on-surface">
                    {wholeSources.length}
                  </strong>{' '}
                  whole {wholeSources.length === 1 ? 'source' : 'sources'},{' '}
                  <strong className="text-light-on-surface dark:text-dark-on-surface">
                    {selectedCatalogCount}
                  </strong>{' '}
                  exact items
                </span>
                <span>·</span>
                <span className="tabular-nums">
                  <strong className="text-light-on-surface dark:text-dark-on-surface">
                    {sharedFilesCount}
                  </strong>{' '}
                  shared files
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('evidence')}
                className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                <Icon name="wb:scan" size="xs" />
                <span>
                  Evidence &amp; notes ({store.findingDispositions.length})
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onRecordReview}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md font-medium hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Icon name="task_alt" size="xs" />
                <span>
                  {reviewed
                    ? `Review recorded (${draft.reviewTimestamp ?? 'current'})`
                    : draft.reviewedSignature
                      ? 'Record fresh review (draft changed)'
                      : 'Record review of this draft'}
                </span>
              </button>
              <Tooltip content="Download aih-workbench-team-selection/1 JSON for sharing or archiving">
                <button
                  type="button"
                  onClick={handleExportSelection}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md hover:border-light-primary dark:hover:border-dark-primary transition-colors cursor-pointer"
                >
                  <Icon name="download" size="xs" />
                  <span>Export selection</span>
                </button>
              </Tooltip>
              {reviewed && (
                <button
                  type="button"
                  onClick={() => onNavigate('publish')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-success text-success font-label text-label-md font-medium hover:bg-success/10 transition-colors cursor-pointer"
                >
                  <span>Go to Publish</span>
                  <Icon name="wb:arrow-right" size="xs" />
                </button>
              )}
            </div>
          </div>
        </article>
      </section>

      {/* Section 3: Continue elsewhere and installed changes (collapsed by default) */}
      <FoldRegion
        id="continue-elsewhere"
        title="Continue elsewhere, installed changes & workspace declaration"
        subtitle="Export portable setup JSON, inspect recorded file effects, or inspect a workspace declaration file."
        icon="wb:files"
        defaultOpen={false}
      >
        <div className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-3.5 flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              Continue on another surface
            </h3>
            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
              Core: {store.host.hostCorePath}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span>
              CLIs: <strong className="text-light-on-surface dark:text-dark-on-surface">{cliSummaryText}</strong>
            </span>
            <span>
              Scope: <strong className="text-light-on-surface dark:text-dark-on-surface">{store.host.projectFolder}</strong>
            </span>
            <span>
              Exact items:{' '}
              <strong className="text-light-on-surface dark:text-dark-on-surface">
                {selectedCatalogCount === 0 ? 'None' : String(selectedCatalogCount)}
              </strong>
            </span>
            <span>
              Configurable inputs:{' '}
              <strong className="text-light-on-surface dark:text-dark-on-surface">
                {configurableInputCount > 0
                  ? `${configurableInputCount} item${configurableInputCount === 1 ? '' : 's'}`
                  : 'None'}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={savedSetupRef}
              type="file"
              accept=".json,application/json"
              onChange={handleOpenSavedSetup}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleExportSetup}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 cursor-pointer"
            >
              <Icon name="download" size="xs" />
              <span>Export setup</span>
            </button>
            <button
              type="button"
              onClick={() => savedSetupRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary cursor-pointer"
            >
              <Icon name="upload" size="xs" />
              <span>Open saved setup JSON</span>
            </button>
          </div>
        </div>

        <details className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5">
          <summary className="cursor-pointer font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
            Installed changes and their removal ({store.installedChanges.length})
          </summary>
          <div className="mt-2.5 flex flex-col gap-2.5">
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Reviews the project folder configured on this host. Core reports what each authored change owns and what removing that change alone would restore or remove.
            </p>
            <div>
              <button
                type="button"
                onClick={() => setShowInstalledChanges((v) => !v)}
                className="px-3 py-1.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary dark:hover:border-dark-primary cursor-pointer"
              >
                {showInstalledChanges
                  ? 'Hide installed changes inspection'
                  : 'Review installed changes and their removal'}
              </button>
            </div>

            {showInstalledChanges &&
              (store.installedChanges.length === 0 ? (
                <div className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-3">
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    No installed changes recorded — WS2 r8 contains no captured Core prepare/apply execution.
                  </p>
                </div>
              ) : (
                <div className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <th className="px-3 py-2">Recorded file path</th>
                        <th className="px-3 py-2">CLI</th>
                        <th className="px-3 py-2">Owning rule</th>
                        <th className="px-3 py-2">Removal effect</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                      {store.installedChanges.map((change) => (
                        <tr key={change.id}>
                          <td className="px-3 py-2 font-mono text-label-sm text-light-on-surface dark:text-dark-on-surface">
                            {change.targetPath}
                          </td>
                          <td className="px-3 py-2 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {change.cli}
                          </td>
                          <td className="px-3 py-2 text-light-on-surface dark:text-dark-on-surface">
                            {change.ownerRule}
                          </td>
                          <td className="px-3 py-2 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {change.effectOnRemoval}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
          </div>
        </details>

        <details className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5">
          <summary className="cursor-pointer font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
            Workspace declaration
          </summary>
          <div className="mt-2.5 flex flex-col gap-2">
            <input
              ref={declarationFileRef}
              type="file"
              accept=".json,.yaml,.yml,.toml,.txt"
              onChange={handleOpenDeclaration}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => declarationFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary cursor-pointer"
              >
                <Icon name="upload" size="xs" />
                <span>Choose declaration file (.json, .yaml, .toml)</span>
              </button>
            </div>
            {declarationError && (
              <p className="font-body text-label-sm text-light-error dark:text-dark-error">
                {declarationError}
              </p>
            )}
            {declarationPreview && (
              <pre className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-3 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant overflow-x-auto">
                {declarationPreview}
              </pre>
            )}
          </div>
        </details>
      </FoldRegion>
    </div>
  );
};
