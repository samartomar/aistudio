import React, { useRef, useState } from 'react';
import { WorkbenchStaticData, WorkbenchStore } from '../types/workbench';
import { downloadJsonFile } from '../utils/workbenchLogic';
import {
  BRANCH_PRESETS,
  POLICY_PATH_PRESETS,
  validateGitBranch,
  validateGithubRepo,
  validatePolicyPath,
} from '../utils/inputValidation';
import { Icon, StatusIcon } from './UiPrimitives';

interface EnterprisePolicyGateProps {
  store: WorkbenchStore;
  staticData: WorkbenchStaticData;
  onConnectGithubPolicy: (params: {
    repository: string;
    branch: string;
    policyPath: string;
  }) => void;
  onImportTeamSelection: (file: File) => void;
  onUseLocalAdminPolicy: () => void;
  onReturnToLauncher: () => void;
  onNotify: (msg: string) => void;
}

export const EnterprisePolicyGate: React.FC<EnterprisePolicyGateProps> = ({
  store,
  onConnectGithubPolicy,
  onImportTeamSelection,
  onUseLocalAdminPolicy,
  onReturnToLauncher,
  onNotify,
}) => {
  const defaultRepo =
    store.host.githubDestination.repository &&
    !store.host.githubDestination.repository.toLowerCase().includes('not connected')
      ? store.host.githubDestination.repository
      : '';

  const initBranch = store.host.githubDestination.baseBranch || 'main';
  const initBranchIsPreset = (BRANCH_PRESETS as readonly string[]).includes(initBranch);
  const initPath = store.host.githubDestination.policyPath || '.aihq/organization-policy.json';
  const initPathIsPreset = (POLICY_PATH_PRESETS as readonly string[]).includes(initPath);

  const [repository, setRepository] = useState(defaultRepo);
  const [branchMode, setBranchMode] = useState<string>(initBranchIsPreset ? initBranch : '__custom__');
  const [customBranch, setCustomBranch] = useState(initBranchIsPreset ? '' : initBranch);
  const [pathMode, setPathMode] = useState<string>(initPathIsPreset ? initPath : '__custom__');
  const [customPath, setCustomPath] = useState(initPathIsPreset ? '' : initPath);

  const [repoError, setRepoError] = useState<string | null>(null);
  const [branchError, setBranchError] = useState<string | null>(null);
  const [pathError, setPathError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const effectiveBranch = branchMode === '__custom__' ? customBranch : branchMode;
  const effectivePath = pathMode === '__custom__' ? customPath : pathMode;

  const hasLocalAdminDraft =
    store.adminDraft.rules.length > 0 || store.adminDraft.items.length > 0;

  const handleGithubSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const repoCheck = validateGithubRepo(repository, true);
    const branchCheck = validateGitBranch(effectiveBranch, true);
    const pathCheck = validatePolicyPath(effectivePath, true);

    setRepoError(repoCheck.ok ? null : repoCheck.error ?? 'Invalid repository.');
    setBranchError(branchCheck.ok ? null : branchCheck.error ?? 'Invalid branch.');
    setPathError(pathCheck.ok ? null : pathCheck.error ?? 'Invalid policy path.');

    if (!repoCheck.ok || !branchCheck.ok || !pathCheck.ok) return;

    onConnectGithubPolicy({
      repository: repoCheck.value!,
      branch: branchCheck.value!,
      policyPath: pathCheck.value!,
    });
  };

  const handleFileChosen = (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.json') && file.type !== 'application/json') {
      setFileError(`"${file.name}" is not a .json policy file. Choose an exported policy JSON file.`);
      return;
    }
    setFileError(null);
    onImportTeamSelection(file);
  };

  const handleDownloadSamplePolicy = () => {
    const sample = {
      format: 'aih-workbench-team-selection/1',
      revision: 'sample-2026-01',
      selection: {
        organization: store.adminDraft.organization || 'Acme Engineering',
        organizationId: store.adminDraft.organizationId || 'org.acme.engineering',
        clients: ['claude-code', 'codex'],
        rules: [
          {
            id: 'rule-sample-1',
            subject: 'Superpowers',
            subjectKind: 'framework',
            scope: 'Framework default',
            effect: 'Permit',
            placement: 'Organization',
            clis: ['Claude Code', 'Codex'],
            repositories: '*',
          },
        ],
      },
    };
    downloadJsonFile('organization-policy-sample.json', sample);
    onNotify('Downloaded sample policy JSON — open it above to unlock Enterprise User.');
  };

  return (
    <main className="w-full max-w-[1040px] mx-auto py-6 md:py-10 flex flex-col gap-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          handleFileChosen(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {/* Gate header */}
      <div className="flex flex-col gap-2.5 max-w-2xl">
        <div className="flex items-center gap-2 text-label-md text-warning">
          <StatusIcon tone="wait" size="sm" />
          <span className="font-label">Step 1 required · Organization policy</span>
        </div>
        <h1
          className="font-headline text-[clamp(1.6rem,2.6vw,2.15rem)] leading-[1.2] text-light-on-surface dark:text-dark-on-surface"
          style={{ textWrap: 'balance' }}
        >
          Connect your organization policy before configuring CLIs
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
          Enterprise User workspaces are governed by an Admin-authored policy. Until a policy is connected, CLI targets, Catalog items, and install actions remain locked.
        </p>
      </div>

      {/* Two equal paths: GitHub location or Policy JSON file */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Path A: GitHub policy location */}
        <section className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2.5">
              <Icon name="commit" size="md" className="text-light-primary dark:text-dark-primary" />
              <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                Connect a GitHub policy location
              </h2>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Point to the repository, branch, and policy file published by your Enterprise Admin.
            </p>

            <form id="github-policy-form" onSubmit={handleGithubSubmit} className="flex flex-col gap-3.5" noValidate>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  GitHub repository
                </span>
                <input
                  type="text"
                  value={repository}
                  onChange={(e) => {
                    setRepository(e.target.value);
                    if (repoError) setRepoError(null);
                  }}
                  placeholder="acme-corp/aihq-policy or https://github.com/acme-corp/aihq-policy"
                  aria-invalid={Boolean(repoError)}
                  className={`px-3 py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none ${
                    repoError
                      ? 'border-light-error dark:border-dark-error'
                      : 'border-light-outline dark:border-dark-outline focus:border-light-primary dark:focus:border-dark-primary'
                  }`}
                />
                {repoError && (
                  <span className="font-body text-label-sm text-light-error dark:text-dark-error">
                    {repoError}
                  </span>
                )}
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Branch
                    </span>
                    <select
                      value={branchMode}
                      onChange={(e) => {
                        setBranchMode(e.target.value);
                        setBranchError(null);
                      }}
                      className="px-3 py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
                    >
                      {BRANCH_PRESETS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                      <option value="__custom__">Custom branch…</option>
                    </select>
                  </label>
                  {branchMode === '__custom__' && (
                    <input
                      type="text"
                      value={customBranch}
                      onChange={(e) => {
                        setCustomBranch(e.target.value);
                        if (branchError) setBranchError(null);
                      }}
                      placeholder="release/2026-q1"
                      aria-label="Custom branch name"
                      aria-invalid={Boolean(branchError)}
                      className={`mt-1 px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none ${
                        branchError
                          ? 'border-light-error dark:border-dark-error'
                          : 'border-light-outline dark:border-dark-outline focus:border-light-primary dark:focus:border-dark-primary'
                      }`}
                    />
                  )}
                  {branchError && (
                    <span className="font-body text-label-sm text-light-error dark:text-dark-error">
                      {branchError}
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Policy path
                    </span>
                    <select
                      value={pathMode}
                      onChange={(e) => {
                        setPathMode(e.target.value);
                        setPathError(null);
                      }}
                      className="px-3 py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
                    >
                      {POLICY_PATH_PRESETS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                      <option value="__custom__">Custom JSON path…</option>
                    </select>
                  </label>
                  {pathMode === '__custom__' && (
                    <input
                      type="text"
                      value={customPath}
                      onChange={(e) => {
                        setCustomPath(e.target.value);
                        if (pathError) setPathError(null);
                      }}
                      placeholder=".aihq/team-policy.json"
                      aria-label="Custom policy JSON path"
                      aria-invalid={Boolean(pathError)}
                      className={`mt-1 px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none ${
                        pathError
                          ? 'border-light-error dark:border-dark-error'
                          : 'border-light-outline dark:border-dark-outline focus:border-light-primary dark:focus:border-dark-primary'
                      }`}
                    />
                  )}
                  {pathError && (
                    <span className="font-body text-label-sm text-light-error dark:text-dark-error">
                      {pathError}
                    </span>
                  )}
                </div>
              </div>
            </form>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setRepository('acme-corp/aihq-policy');
                setBranchMode('main');
                setPathMode('.aihq/organization-policy.json');
                setRepoError(null);
                setBranchError(null);
                setPathError(null);
              }}
              className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary transition-colors cursor-pointer"
            >
              Fill example repo
            </button>
            <button
              type="submit"
              form="github-policy-form"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md font-medium hover:opacity-90 transition-opacity cursor-pointer"
            >
              <span>Connect &amp; load policy</span>
              <Icon name="wb:arrow-right" size="xs" />
            </button>
          </div>
        </section>

        {/* Path B: Policy JSON file */}
        <section className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2.5">
              <Icon name="upload" size="md" className="text-light-primary dark:text-dark-primary" />
              <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                Open a policy JSON file
              </h2>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Load an exported <span className="font-mono text-[12px]">aih-workbench-team-selection/1</span> or organization policy file shared by your Admin.
            </p>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFile(true);
              }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingFile(false);
                handleFileChosen(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`rounded-md border border-dashed p-6 text-center flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer ${
                isDraggingFile
                  ? 'border-light-primary dark:border-dark-primary bg-light-primary-container/25 dark:bg-dark-secondary-container/40'
                  : 'border-light-outline dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container hover:border-light-primary dark:hover:border-dark-primary'
              }`}
            >
              <Icon
                name="wb:files"
                size="lg"
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
              />
              <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                Drop policy JSON here or click to browse
              </span>
              <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Accepts .json files exported from Enterprise Admin
              </span>
            </div>

            {fileError && (
              <p className="font-body text-label-sm text-light-error dark:text-dark-error">
                {fileError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handleDownloadSamplePolicy}
              className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary transition-colors cursor-pointer"
            >
              <Icon name="download" size="xs" />
              <span>Download sample policy JSON</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-label-md font-medium hover:border-light-primary dark:hover:border-dark-primary cursor-pointer"
            >
              <Icon name="upload" size="xs" />
              <span>Choose policy file</span>
            </button>
          </div>
        </section>
      </div>

      {/* Quiet secondary options (local Admin handoff for testing + launcher return) */}
      <div className="pt-4 border-t border-light-outline-variant/80 dark:border-dark-outline-variant/80 flex flex-wrap items-center justify-between gap-4 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        <div className="flex flex-wrap items-center gap-3">
          {hasLocalAdminDraft && (
            <>
              <span>Testing locally in this browser?</span>
              <button
                type="button"
                onClick={onUseLocalAdminPolicy}
                className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                Load policy authored by Admin ({store.adminDraft.organization || 'Draft org'})
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onReturnToLauncher}
          className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors cursor-pointer"
        >
          <Icon name="arrow_back" size="xs" />
          <span>Choose a different instance</span>
        </button>
      </div>
    </main>
  );
};
