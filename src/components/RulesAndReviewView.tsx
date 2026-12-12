import React, { useRef, useState } from 'react';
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
  isAdminReviewed,
  isVersionMismatch,
  ROLE_META,
} from '../utils/workbenchLogic';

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

  const ruleFormRef = useRef<HTMLDivElement>(null);

  if (mismatch) {
    return (
      <div className="rounded-lg bg-warning/10 border border-warning/40 p-gutter-xl flex flex-col gap-gutter-md">
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          Version set unavailable on this host
        </h2>
        <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
          This draft pins Core <code className="font-mono">{draft.versions.core ?? '—'}</code>, while this host runs{' '}
          <code className="font-mono">{store.host.installedVersions.core}</code>. Pin the installed versions before previewing or recording a review.
        </p>
        <div>
          <button
            type="button"
            onClick={() => onNavigate('versions')}
            className="px-gutter-lg py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-label-md font-medium hover:opacity-90 cursor-pointer"
          >
            Open Version pins
          </button>
        </div>
      </div>
    );
  }

  const grouped = getRulesGroupedByEffect(draft.rules);
  const selectedCatalogCount = draft.items.length;
  const sharedFilesCount = draft.files.filter((f) => f.sharedWithMembers).length;
  const allCliNames = staticData.clients.map((c) => c.name);
  const selectedItemTitles = draft.items
    .map((id) => staticData.items.find((i) => i.id === id)?.title)
    .filter((t): t is string => Boolean(t));
  const ruleSubjectOptions = [
    ...new Set([
      ...staticData.frameworks.map((f) => f.name),
      ...selectedItemTitles,
      'MCP Servers',
    ]),
  ];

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
                repositories: ruleRepo.trim(),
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
      repositories: ruleRepo.trim(),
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
      const content = String(reader.result).slice(0, 600);
      setDeclarationPreview(`${file.name}:\n${content}`);
      onNotify(`Loaded workspace declaration ${file.name}.`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const effectBadgeStyle = (effect: RuleEffect) => {
    switch (effect) {
      case 'Permit':
        return 'bg-success-container border border-success text-on-success-container';
      case 'Require':
        return 'bg-light-primary-container dark:bg-dark-secondary-container border border-light-primary dark:border-dark-primary text-light-on-primary-container dark:text-dark-on-surface';
      case 'Recommend':
        return 'bg-warning-container border border-warning text-on-warning-container';
      case 'Prohibit':
        return 'bg-light-error-container dark:bg-dark-error-container border border-light-error dark:border-dark-error text-light-on-error-container dark:text-dark-on-error-container';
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
    <div className="flex flex-col gap-section min-w-0">
      {/* Page Title Header */}
      <div className="flex flex-wrap items-end justify-between gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm uppercase tracking-wider text-light-primary dark:text-dark-primary">
            Check it · {ROLE_META[store.role].label}
          </span>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            Rules and review
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
            Rules for members, checked with Core, then recorded as reviewed.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => onAnchorClick('core-review')}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary transition-colors duration-state-change ease-state-change whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
              verified_user
            </span>
            <span>Jump to Core review</span>
          </button>
        </div>
      </div>

      {/* Section 1: The rules in this draft */}
      <section id="rules-summary" aria-labelledby="heading-draft-summary" className="scroll-mt-36">
        <article className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg">
          <header className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2
                id="heading-draft-summary"
                className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface"
              >
                The rules in this draft
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Live readout of your browser draft. Edit or add rules in the authoring panel below.
              </p>
            </div>
            <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-success-container border border-success font-label text-label-md text-on-success-container tabular-nums">
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                rule
              </span>
              <span>
                {draft.rules.length} active {draft.rules.length === 1 ? 'rule' : 'rules'}
              </span>
            </span>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
            {(
              [
                ['Require', grouped.Require, 'border-light-primary dark:border-dark-primary', 'text-light-primary dark:text-dark-primary'],
                ['Recommend', grouped.Recommend, 'border-warning', 'text-warning'],
                ['Permit', grouped.Permit, 'border-success', 'text-success'],
                ['Prohibit', grouped.Prohibit, 'border-light-error dark:border-dark-error', 'text-light-error dark:text-dark-error'],
              ] as const
            ).map(([label, val, activeBorder, activeLabel]) => (
              <div
                key={label}
                className={`rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border p-gutter-md flex flex-col gap-gutter-xs ${
                  val !== '—' ? activeBorder : 'border-light-outline-variant dark:border-dark-outline-variant'
                }`}
              >
                <span
                  className={`font-label text-label-md ${
                    val !== '—' ? activeLabel : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {label}
                </span>
                <span
                  className={
                    val !== '—'
                      ? 'font-title text-title-sm text-light-on-surface dark:text-dark-on-surface'
                      : 'font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }
                >
                  {val}
                </span>
              </div>
            ))}

            <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                MCP
              </span>
              <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface">
                {draft.mcpPermission.toLowerCase()}
              </span>
            </div>

            <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Imported starting policy
              </span>
              <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {draft.importedStartingPolicy}
              </span>
            </div>
          </div>
        </article>
      </section>

      {/* Section 2: Draft policy rules */}
      <section id="draft-rules" aria-labelledby="heading-draft-rules" className="scroll-mt-36">
        <article className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-xl">
          <header className="flex flex-wrap items-start justify-between gap-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-lg">
            <div>
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Rules for members
              </span>
              <h2
                id="heading-draft-rules"
                className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface mt-gutter-xs"
              >
                Draft policy rules
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Changes your draft in this browser only.
              </p>
            </div>
          </header>

          {/* Active Authored Rules List */}
          <div className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Configured rules in draft
              </h3>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {draft.rules.length} {draft.rules.length === 1 ? 'rule' : 'rules'}
              </span>
            </div>

            {draft.rules.length === 0 ? (
              <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-dashed border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No rules configured in this browser draft yet.
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Apply a starting policy or configure a framework rule below.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-gutter-sm">
                {draft.rules.map((rule) => (
                  <div
                    key={rule.id}
                    className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-md flex flex-col gap-gutter-md"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                      <div className="flex items-center gap-gutter-md">
                        <span
                          className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${effectBadgeStyle(
                            rule.effect
                          )}`}
                        >
                          {getEffectBadgeLabel(rule.effect)}
                        </span>
                        <div className="flex flex-col">
                          <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                            {rule.subject}
                          </span>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            scope: {formatScopeTag(rule.scope)}
                            {rule.placement !== 'Project' ? ` · placement: ${rule.placement.toLowerCase()}` : ''}
                            {rule.clis.length > 0 ? ` · clis: ${rule.clis.join(', ')}` : ''}
                            {rule.repositories ? ` · repo: ${rule.repositories}` : ''}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <button
                          type="button"
                          onClick={() => handleStartEditRule(rule)}
                          className="px-gutter-md py-gutter-xs rounded bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Edit rule for {rule.subject}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setRevertingRuleId((curr) => (curr === rule.id ? null : rule.id))
                          }
                          className="px-gutter-md py-gutter-xs rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Review reversion for {rule.subject}
                        </button>
                      </div>
                    </div>

                    {revertingRuleId === rule.id && (
                      <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Reverting removes the <strong>{getEffectBadgeLabel(rule.effect)}</strong> directive for{' '}
                          <span className="font-mono">{rule.subject}</span> from this browser draft.
                        </p>
                        <div className="flex items-center gap-gutter-sm">
                          <button
                            type="button"
                            onClick={() => setRevertingRuleId(null)}
                            className="px-gutter-md py-gutter-xs rounded bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface cursor-pointer"
                          >
                            Keep rule
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConfirmRevertRule(rule.id, rule.subject)}
                            className="px-gutter-md py-gutter-xs rounded bg-light-error-container dark:bg-dark-error-container border border-light-error dark:border-dark-error font-label text-label-md text-light-on-error-container dark:text-dark-on-error-container cursor-pointer"
                          >
                            Confirm revert &amp; remove
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Starting Policy */}
          <details
            open
            className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg"
          >
            <summary className="cursor-pointer font-title text-title-md text-light-on-surface dark:text-dark-on-surface flex items-center justify-between">
              <span>Starting policy</span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Base template &amp; framework
              </span>
            </summary>

            <div className="mt-gutter-lg grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Starting policy template
                </span>
                <select
                  value={draft.startingPolicyTemplate}
                  onChange={(e) =>
                    onUpdateAdminDraft((prev) => ({
                      ...prev,
                      startingPolicyTemplate: e.target.value,
                    }))
                  }
                  className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  <option value="Permit one framework for review">Permit one framework for review</option>
                  <option value="Strict enterprise allowlist">Strict enterprise allowlist</option>
                  <option value="Open developer baseline">Open developer baseline</option>
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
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
                  className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  {staticData.frameworks.map((fw) => (
                    <option key={fw.id} value={fw.name}>
                      {fw.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-gutter-md flex items-center justify-end">
              <button
                type="button"
                onClick={() => setShowStartingPreview((v) => !v)}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg hover:border-light-primary dark:hover:border-dark-primary transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                  visibility
                </span>
                <span>{showStartingPreview ? 'Hide starting policy preview' : 'Preview starting policy'}</span>
              </button>
            </div>

            {showStartingPreview && (
              <div className="mt-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-md">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    Template preview: {draft.startingPolicyTemplate}
                  </span>
                  <button
                    type="button"
                    onClick={handleApplyStartingPolicy}
                    className="px-gutter-md py-gutter-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 cursor-pointer"
                  >
                    Apply starting policy to draft
                  </button>
                </div>
                <pre className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant overflow-x-auto">
                  {JSON.stringify(previewTemplateRules, null, 2)}
                </pre>
              </div>
            )}
          </details>

          {/* Framework defaults and exceptions */}
          <details
            open
            className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg"
          >
            <summary className="cursor-pointer font-title text-title-md text-light-on-surface dark:text-dark-on-surface flex items-center justify-between">
              <span>Framework defaults and exceptions</span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {editingRuleId ? 'Editing selected rule' : 'Add or override a rule'}
              </span>
            </summary>

            <div ref={ruleFormRef} className="mt-gutter-lg flex flex-col gap-gutter-xl">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Rule scope
                  </span>
                  <select
                    value={ruleScope}
                    onChange={(e) => setRuleScope(e.target.value as RuleScope)}
                    className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    <option value="Framework default">Framework default</option>
                    <option value="Catalog item exception">Catalog item exception</option>
                    <option value="Repository override">Repository override</option>
                  </select>
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Rule subject
                  </span>
                  <select
                    value={ruleSubject}
                    onChange={(e) => {
                      setRuleSubject(e.target.value);
                      setFormError(null);
                    }}
                    className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    <option value="Choose policy scope">Choose policy scope</option>
                    {ruleSubjectOptions.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Rule effect
                  </span>
                  <select
                    value={ruleEffect}
                    onChange={(e) => setRuleEffect(e.target.value as RuleEffect)}
                    className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    <option value="Permit">Permit</option>
                    <option value="Require">Require</option>
                    <option value="Recommend">Recommend</option>
                    <option value="Prohibit">Prohibit</option>
                  </select>
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Rule placement
                  </span>
                  <select
                    value={rulePlacement}
                    onChange={(e) => setRulePlacement(e.target.value as RulePlacement)}
                    className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    <option value="Project">Project</option>
                    <option value="Organization">Organization</option>
                    <option value="User">User</option>
                  </select>
                </label>
              </div>

              {/* CLI Target Chips */}
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div className="flex items-baseline gap-gutter-sm">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Only for these CLIs
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Applies to every chosen CLI when empty
                    </span>
                  </div>
                  <div className="flex items-center gap-gutter-sm">
                    <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
                      {draft.ruleEditorClis.length === 0
                        ? 'All CLIs (0 selected)'
                        : `${draft.ruleEditorClis.length} selected`}
                    </span>
                    <button
                      type="button"
                      onClick={handleClearEditorClis}
                      className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface underline cursor-pointer"
                    >
                      Clear all
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-gutter-sm">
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
                            ? 'inline-flex items-center justify-between gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary-container dark:bg-dark-secondary-container border border-light-primary dark:border-dark-primary text-light-on-primary-container dark:text-dark-on-surface transition-colors cursor-pointer'
                            : 'inline-flex items-center justify-between gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-light-outline dark:hover:border-dark-outline transition-colors cursor-pointer'
                        }
                      >
                        <span className="font-label text-label-md truncate">{cli}</span>
                        {selected && (
                          <span
                            className="material-symbols-outlined text-body-md text-light-primary dark:text-dark-primary shrink-0"
                            aria-hidden="true"
                          >
                            check_circle
                          </span>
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

              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-gutter-md items-end pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Only in these repositories
                  </span>
                  <input
                    type="text"
                    value={ruleRepo}
                    onChange={(e) => setRuleRepo(e.target.value)}
                    placeholder="github.com/owner/name"
                    className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline"
                  />
                </label>
                <div className="flex items-center gap-gutter-sm">
                  {editingRuleId && (
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg text-light-on-surface dark:text-dark-on-surface cursor-pointer whitespace-nowrap"
                    >
                      Cancel edit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveRule}
                    className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90 cursor-pointer whitespace-nowrap"
                  >
                    <span>{editingRuleId ? 'Update draft rule' : 'Save draft rule'}</span>
                  </button>
                </div>
              </div>
            </div>
          </details>

          {/* MCP configuration permission */}
          <details className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg">
            <summary className="cursor-pointer font-title text-title-md text-light-on-surface dark:text-dark-on-surface flex items-center justify-between">
              <span>MCP configuration permission</span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {draft.mcpPermission.toLowerCase()}
              </span>
            </summary>
            <div className="mt-gutter-md pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Inherits organization-level Model Context Protocol server permissions unless overridden here.
              </p>
              <select
                value={draft.mcpPermission}
                onChange={(e) => {
                  const val = e.target.value as McpPermission;
                  onUpdateAdminDraft((prev) => ({ ...prev, mcpPermission: val }));
                  onNotify(`MCP configuration permission set to ${val.toLowerCase()}.`);
                }}
                className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="Inherit">Inherit</option>
                <option value="Permit">Permit</option>
                <option value="Prohibit">Prohibit</option>
              </select>
            </div>
          </details>
        </article>
      </section>

      {/* Section 3: Core policy preview & review */}
      <section id="core-review" aria-labelledby="heading-core-review" className="scroll-mt-36">
        <article className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-xl">
          <header className="border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-lg">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Check with Core and record the review
            </span>
            <h2
              id="heading-core-review"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface mt-gutter-xs"
            >
              Core policy preview &amp; review
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Core&apos;s preview writes nothing; recording the review saves it in this draft.
            </p>
          </header>

          <div className="flex flex-col gap-gutter-md">
            <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Core policy preview
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Also check this item
                </span>
                <select
                  value={draft.coreCheckScope}
                  onChange={(e) =>
                    onUpdateAdminDraft((prev) => ({ ...prev, coreCheckScope: e.target.value }))
                  }
                  className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  <option value="Selected items only">Selected items only</option>
                  <option value="All catalog frameworks">All catalog frameworks</option>
                  <option value="Unpinned extensions">Unpinned extensions</option>
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Repositories to compare
                </span>
                <div className="relative flex items-center">
                  <span
                    className="material-symbols-outlined text-title-md text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-gutter-md pointer-events-none"
                    aria-hidden="true"
                  >
                    search
                  </span>
                  <input
                    type="text"
                    value={draft.repositoriesToCompare}
                    onChange={(e) =>
                      onUpdateAdminDraft((prev) => ({
                        ...prev,
                        repositoriesToCompare: e.target.value,
                      }))
                    }
                    placeholder="github.com/owner/repo"
                    className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant pl-section pr-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline"
                  />
                </div>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-gutter-md">
              <button
                type="button"
                onClick={onRunCorePreview}
                className="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg hover:border-light-primary dark:hover:border-dark-primary transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  play_arrow
                </span>
                <span>Preview exact policy with Core</span>
              </button>

              {corePreview && (
                <span
                  className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full border font-label text-label-md tabular-nums ${
                    corePreview.status === 'unavailable'
                      ? 'bg-light-error-container dark:bg-dark-error-container border-light-error dark:border-dark-error text-light-on-error-container dark:text-dark-on-error-container'
                      : corePreview.conflicts.length > 0
                        ? 'bg-warning-container border-warning text-on-warning-container'
                        : 'bg-success-container border-success text-on-success-container'
                  }`}
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    {corePreview.status === 'unavailable'
                      ? 'block'
                      : corePreview.conflicts.length > 0
                        ? 'warning'
                        : 'check_circle'}
                  </span>
                  <span>
                    {corePreview.status === 'unavailable'
                      ? `HTTP ${corePreview.httpStatus} · Refused (${corePreview.refusedClients?.join(', ') ?? 'unsupported CLI'})`
                      : `HTTP ${corePreview.httpStatus} · ${corePreview.obligationCounts?.permitted ?? 0} permitted · ${corePreview.obligationCounts?.prohibited ?? 0} prohibited`}
                  </span>
                </span>
              )}
            </div>

            {corePreview && corePreview.status === 'unavailable' && (
              <div className="rounded-md bg-light-error-container/40 dark:bg-dark-error-container/40 border border-light-error dark:border-dark-error p-gutter-md flex flex-col gap-gutter-xs">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    Core policy preview refused (HTTP {corePreview.httpStatus})
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    Checked at {corePreview.checkedAt}
                  </span>
                </div>
                <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  {corePreview.error}
                </p>
                {corePreview.refusedClients && corePreview.refusedClients.length > 0 && (
                  <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Refused client target(s): {corePreview.refusedClients.join(', ')} (not in the 9 pinned Catalog profiles).
                  </p>
                )}
              </div>
            )}

            {corePreview && corePreview.status === 'preview' && (
              <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-md">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div className="flex flex-col">
                    <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                      Core policy preview ({corePreview.policySchema ?? 'urn:aihq:core:organization:0.1.0'})
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      policyId: {corePreview.policyId ?? 'lab-org'} · frameworks: {corePreview.allowedFrameworks?.join(', ') || 'none'}
                      {corePreview.matchesCapturedBaseline ? ' · matches WS2 r8 baseline capture' : ''}
                    </span>
                  </div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    Checked at {corePreview.checkedAt} · {corePreview.comparedRepo}
                  </span>
                </div>

                {corePreview.obligationCounts && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
                    <div className="rounded bg-light-surface-container dark:bg-dark-surface-container p-gutter-sm border border-light-outline-variant dark:border-dark-outline-variant">
                      <span className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Permitted entries
                      </span>
                      <span className="font-mono text-title-sm tabular-nums text-success">
                        {corePreview.obligationCounts.permitted}
                      </span>
                    </div>
                    <div className="rounded bg-light-surface-container dark:bg-dark-surface-container p-gutter-sm border border-light-outline-variant dark:border-dark-outline-variant">
                      <span className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Prohibited entries
                      </span>
                      <span className="font-mono text-title-sm tabular-nums text-light-on-surface dark:text-dark-on-surface">
                        {corePreview.obligationCounts.prohibited}
                      </span>
                    </div>
                    <div className="rounded bg-light-surface-container dark:bg-dark-surface-container p-gutter-sm border border-light-outline-variant dark:border-dark-outline-variant">
                      <span className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Authored rules
                      </span>
                      <span className="font-mono text-title-sm tabular-nums text-light-on-surface dark:text-dark-on-surface">
                        {corePreview.ruleCount}
                      </span>
                    </div>
                    <div className="rounded bg-light-surface-container dark:bg-dark-surface-container p-gutter-sm border border-light-outline-variant dark:border-dark-outline-variant">
                      <span className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Conflicts
                      </span>
                      <span className="font-mono text-title-sm tabular-nums text-light-on-surface dark:text-dark-on-surface">
                        {corePreview.conflicts.length}
                      </span>
                    </div>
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
                          <th className="py-gutter-xs pr-gutter-md">Subject</th>
                          <th className="py-gutter-xs pr-gutter-md">Outcome</th>
                          <th className="py-gutter-xs pr-gutter-md">Placement</th>
                          <th className="py-gutter-xs">Targets</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                        {corePreview.effectiveSummary.map((row) => (
                          <tr key={row.subject}>
                            <td className="py-gutter-xs pr-gutter-md font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                              {row.subject}
                            </td>
                            <td className="py-gutter-xs pr-gutter-md text-light-on-surface dark:text-dark-on-surface">
                              {row.effectiveOutcome}
                            </td>
                            <td className="py-gutter-xs pr-gutter-md font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {row.placement}
                            </td>
                            <td className="py-gutter-xs font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {row.targets}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {corePreview.admission && corePreview.admission.length > 0 && (
                  <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
                    <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Core admission results ({corePreview.admission.length} checked targets)
                    </span>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
                      {corePreview.admission.map((entry) => (
                        <div
                          key={entry.client}
                          className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-1"
                        >
                          <div className="flex items-center justify-between gap-gutter-sm">
                            <span className="font-mono text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                              {entry.client}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded font-mono text-label-sm ${
                                entry.value.admitted
                                  ? 'bg-success-container text-on-success-container'
                                  : 'bg-warning-container text-on-warning-container'
                              }`}
                            >
                              {entry.value.admitted ? 'admitted: true' : 'admitted: false'}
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
          </div>

          {/* Review the organization selection */}
          <div className="flex flex-col gap-gutter-md pt-gutter-lg border-t border-light-outline-variant dark:border-dark-outline-variant">
            <div>
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Review the organization selection
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                This selection controls what the Enterprise User can choose once shared or published.
              </p>
            </div>

            <div className="w-full overflow-x-auto rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest">
              <table className="w-full text-left border-collapse">
                <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  <tr>
                    <td className="px-gutter-lg py-gutter-md text-light-on-surface-variant dark:text-dark-on-surface-variant font-body text-body-sm w-1/2">
                      Organization
                    </td>
                    <td className="px-gutter-lg py-gutter-md text-light-on-surface dark:text-dark-on-surface font-title text-title-sm">
                      {draft.organization || 'Not named'}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-gutter-lg py-gutter-md text-light-on-surface-variant dark:text-dark-on-surface-variant font-body text-body-sm">
                      CLI targets
                    </td>
                    <td className="px-gutter-lg py-gutter-md text-light-on-surface dark:text-dark-on-surface font-title text-title-sm tabular-nums">
                      {draft.clients.length}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-gutter-lg py-gutter-md text-light-on-surface-variant dark:text-dark-on-surface-variant font-body text-body-sm">
                      Exact Catalog items
                    </td>
                    <td className="px-gutter-lg py-gutter-md text-light-on-surface dark:text-dark-on-surface font-title text-title-sm tabular-nums">
                      {selectedCatalogCount}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-gutter-lg py-gutter-md text-light-on-surface-variant dark:text-dark-on-surface-variant font-body text-body-sm">
                      Supporting files shared with members
                    </td>
                    <td className="px-gutter-lg py-gutter-md text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-mono-sm">
                      {sharedFilesCount === 0 ? 'None' : `${sharedFilesCount} file(s)`}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-md">
              <button
                type="button"
                onClick={onRecordReview}
                className="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90 transition-opacity cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                  task_alt
                </span>
                <span>
                  {reviewed
                    ? `Review recorded (${draft.reviewTimestamp ?? 'current'})`
                    : draft.reviewedSignature
                      ? 'Record fresh review (draft changed)'
                      : 'Record review of this draft'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleExportSelection}
                className="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg hover:border-light-primary dark:hover:border-dark-primary transition-colors cursor-pointer"
              >
                <span>Export selection</span>
              </button>
              {reviewed && (
                <button
                  type="button"
                  onClick={() => onNavigate('publish')}
                  className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded border border-success text-success font-label text-label-md hover:bg-success/10 transition-colors cursor-pointer"
                >
                  <span>Go to Publish</span>
                  <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Finding review notes */}
          <div className="pt-gutter-lg border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Finding review notes
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Local notes travel in a separate file ({store.findingDispositions.length} recorded).
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('evidence')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg hover:border-light-primary dark:hover:border-dark-primary transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                folder_open
              </span>
              <span>Open Scan evidence</span>
            </button>
          </div>
        </article>
      </section>

      {/* Section 4: Continue elsewhere and installed changes */}
      <section id="continue-elsewhere" aria-labelledby="heading-continue-elsewhere" className="scroll-mt-36">
        <details
          open
          className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl"
        >
          <summary className="cursor-pointer flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2
                id="heading-continue-elsewhere"
                className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
              >
                Continue elsewhere and installed changes
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Export setup to another surface, inspect installed changes, or load a workspace declaration.
              </p>
            </div>
          </summary>

          <div className="mt-gutter-xl flex flex-col gap-gutter-xl">
            <div className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Continue on another surface
                </h3>
                <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
                  Connected local Core: {store.host.hostCorePath}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-md">
                <div className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md">
                  <span className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    CLI targets
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface">
                    {cliSummaryText}
                  </span>
                </div>
                <div className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md">
                  <span className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Scope
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface">
                    {store.host.projectFolder}
                  </span>
                </div>
                <div className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md">
                  <span className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Exact Catalog Items
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {selectedCatalogCount === 0 ? 'None' : String(selectedCatalogCount)}
                  </span>
                </div>
                <div className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md">
                  <span className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Ordinary inputs
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    None
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-gutter-md">
                <button
                  type="button"
                  onClick={handleExportSetup}
                  className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:opacity-90 cursor-pointer"
                >
                  <span>Export setup</span>
                </button>
                <label className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant cursor-pointer">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Open a saved setup
                  </span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleOpenSavedSetup}
                    className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  />
                </label>
              </div>
            </div>

            <details className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg">
              <summary className="cursor-pointer font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Installed changes and their removal
              </summary>
              <div className="mt-gutter-md flex flex-col gap-gutter-md">
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                  Reviews the project folder configured on this host. Core says what each authored change owns and what removing that change alone would restore or remove. Only its recorded file effects are listed.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => setShowInstalledChanges((v) => !v)}
                    className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg hover:border-light-primary dark:hover:border-dark-primary transition-colors cursor-pointer"
                  >
                    <span>
                      {showInstalledChanges
                        ? 'Hide installed changes inspection'
                        : 'Review installed changes and their removal'}
                    </span>
                  </button>
                </div>

                {showInstalledChanges && (
                  store.installedChanges.length === 0 ? (
                    <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md">
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        No installed changes recorded — WS2 r8 contains no captured Core prepare/apply execution.
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            <th className="px-gutter-md py-gutter-sm">Recorded file path</th>
                            <th className="px-gutter-md py-gutter-sm">CLI</th>
                            <th className="px-gutter-md py-gutter-sm">Owning rule</th>
                            <th className="px-gutter-md py-gutter-sm">Removal effect</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                          {store.installedChanges.map((change) => (
                            <tr key={change.id}>
                              <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                                {change.targetPath}
                              </td>
                              <td className="px-gutter-md py-gutter-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {change.cli}
                              </td>
                              <td className="px-gutter-md py-gutter-sm text-light-on-surface dark:text-dark-on-surface">
                                {change.ownerRule}
                              </td>
                              <td className="px-gutter-md py-gutter-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {change.effectOnRemoval}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )
                )}
              </div>
            </details>

            <details className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg">
              <summary className="cursor-pointer font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Workspace declaration
              </summary>
              <div className="mt-gutter-md flex flex-col gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Open workspace declaration
                  </span>
                  <input
                    type="file"
                    accept=".json,.yaml,.yml,.toml,.txt"
                    onChange={handleOpenDeclaration}
                    className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  />
                </label>
                {declarationPreview && (
                  <pre className="rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant overflow-x-auto">
                    {declarationPreview}
                  </pre>
                )}
              </div>
            </details>
          </div>
        </details>
      </section>
    </div>
  );
};
