import { OwnSourceRecord, RoleId } from '../types/workbench';

export interface ValidationResult<T = string> {
  ok: boolean;
  value?: T;
  error?: string;
}

const GITHUB_OWNER_REPO_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})\/[a-zA-Z0-9._-]{1,100}$/;
const HEX64_RE = /^[a-fA-F0-9]{64}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SLUG_RE = /^[a-z0-9][a-z0-9._-]{1,62}$/;
const PYPI_RE = /^[A-Za-z0-9]([A-Za-z0-9._-]*[A-Za-z0-9])?(\[[A-Za-z0-9,._-]+\])?((\s*(===|==|!=|<=|>=|<|>|~=)\s*[A-Za-z0-9.*+_!-]+)(,\s*(===|==|!=|<=|>=|<|>|~=)\s*[A-Za-z0-9.*+_!-]+)*)?$/;
const OCI_RE = /^(?:oci:\/\/)?[a-z0-9][a-z0-9.-]*(?::\d+)?\/[a-z0-9]+(?:[._-][a-z0-9]+)*(?:\/[a-z0-9]+(?:[._-][a-z0-9]+)*)*(?::[A-Za-z0-9_][A-Za-z0-9._-]{0,127}|@sha256:[a-fA-F0-9]{64})?$/i;

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeGithubRepo(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/^github\.com\//i, '')
    .replace(/^git@github\.com:/i, '')
    .replace(/\.git$/i, '')
    .replace(/\/+$/, '');
}

export function validateGithubRepo(raw: string, required = true): ValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return required
      ? { ok: false, error: 'Enter a GitHub repository in owner/repo format (e.g., acme-corp/aihq-policy).' }
      : { ok: true, value: '' };
  }
  if (/^http:\/\//i.test(trimmed)) {
    return { ok: false, error: 'Plain HTTP is disallowed. Use https://github.com/owner/repo or owner/repo.' };
  }
  const normalized = normalizeGithubRepo(trimmed);
  if (!GITHUB_OWNER_REPO_RE.test(normalized)) {
    return {
      ok: false,
      error: 'Enter a valid GitHub repository (owner/repo or https://github.com/owner/repo).',
    };
  }
  return { ok: true, value: normalized };
}

export function validateGithubRepoList(raw: string, required = false): ValidationResult<string[]> {
  const trimmed = raw.trim();
  if (!trimmed) {
    return required
      ? { ok: false, error: 'Specify at least one GitHub repository (owner/repo) for a repository override.' }
      : { ok: true, value: [] };
  }
  if (trimmed === '*') {
    return { ok: true, value: ['*'] };
  }
  const parts = trimmed
    .split(/[\n,]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const normalized: string[] = [];
  for (const part of parts) {
    if (part === '*') {
      normalized.push('*');
      continue;
    }
    const res = validateGithubRepo(part, true);
    if (!res.ok || !res.value) {
      return { ok: false, error: `Invalid repository "${part}". Use owner/repo or github.com/owner/repo.` };
    }
    if (!normalized.includes(res.value)) normalized.push(res.value);
  }
  return { ok: true, value: normalized };
}

export function validateGitBranch(raw: string, required = true): ValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return required ? { ok: false, error: 'Enter a Git branch name (for example, main).' } : { ok: true, value: '' };
  }
  if (
    /\s/.test(trimmed) ||
    trimmed.includes('..') ||
    trimmed.includes('@{') ||
    /[~^:?*[\]\\]/.test(trimmed) ||
    trimmed.startsWith('/') ||
    trimmed.endsWith('/') ||
    trimmed.startsWith('.') ||
    trimmed.endsWith('.') ||
    trimmed.endsWith('.lock') ||
    trimmed.includes('//')
  ) {
    return {
      ok: false,
      error: 'Invalid Git branch name. Avoid spaces, "..", leading/trailing slashes, or special ref characters.',
    };
  }
  return { ok: true, value: trimmed };
}

export function validateRelativePath(raw: string, required = true): ValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return required ? { ok: false, error: 'Enter a relative file path (e.g., .aihq/files/charter.md).' } : { ok: true, value: '' };
  }
  if (trimmed.startsWith('/') || trimmed.startsWith('\\') || /^[a-zA-Z]:/.test(trimmed)) {
    return { ok: false, error: 'Use a relative workspace path — absolute paths are not allowed.' };
  }
  const segments = trimmed.split(/[\\/]+/);
  if (segments.some((s) => s === '..')) {
    return { ok: false, error: 'Path traversal ("..") is not allowed in workspace file paths.' };
  }
  if (/[<>:"|?*\x00-\x1f]/.test(trimmed)) {
    return { ok: false, error: 'Path contains invalid filename characters.' };
  }
  return { ok: true, value: trimmed.replace(/\\/g, '/') };
}

export function validatePolicyPath(raw: string, required = true): ValidationResult {
  const rel = validateRelativePath(raw, required);
  if (!rel.ok) return rel;
  if (rel.value && !rel.value.toLowerCase().endsWith('.json')) {
    return { ok: false, error: 'Policy path must point to a .json file (e.g., .aihq/organization-policy.json).' };
  }
  return rel;
}

export function validateSourceReference(raw: string): ValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: '' };
  if (/^http:\/\//i.test(trimmed)) {
    return { ok: false, error: 'Plain HTTP is disallowed. Use https://, git@…, or a local relative path.' };
  }
  if (/^https:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      if (!u.hostname || !u.hostname.includes('.')) {
        return { ok: false, error: 'Enter a valid HTTPS URL with a hostname.' };
      }
      return { ok: true, value: trimmed };
    } catch {
      return { ok: false, error: 'Enter a valid HTTPS URL.' };
    }
  }
  if (/^git@[a-zA-Z0-9.-]+:[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+(?:\.git)?$/.test(trimmed)) {
    return { ok: true, value: trimmed };
  }
  if (GITHUB_OWNER_REPO_RE.test(normalizeGithubRepo(trimmed))) {
    return { ok: true, value: trimmed };
  }
  if (/^(\.\.?\/|[a-zA-Z0-9._-]+\/)[a-zA-Z0-9._/-]+$/.test(trimmed) && !/\s/.test(trimmed)) {
    return { ok: true, value: trimmed };
  }
  return {
    ok: false,
    error: 'Use an https:// URL, git@host:org/repo.git, owner/repo, or relative path (e.g., ../my-local-skills).',
  };
}

export function validateOwnSourceLocation(
  sourceType: OwnSourceRecord['sourceType'],
  raw: string
): ValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter a source location.' };
  }
  if (sourceType === 'https') {
    if (/^http:\/\//i.test(trimmed)) {
      return { ok: false, error: 'Plain HTTP is disallowed. Use https://.' };
    }
    try {
      const u = new URL(trimmed);
      if (u.protocol !== 'https:' || !u.hostname.includes('.')) {
        return { ok: false, error: 'HTTPS sources must be a valid https:// URL with a hostname.' };
      }
      return { ok: true, value: trimmed };
    } catch {
      return { ok: false, error: 'Enter a valid https:// URL (e.g., https://artifacts.example.org/skill.tar.gz).' };
    }
  }
  if (sourceType === 'oci') {
    if (!OCI_RE.test(trimmed)) {
      return { ok: false, error: 'OCI references must match registry/repo:tag or oci://registry/repo@sha256:…' };
    }
    return { ok: true, value: trimmed };
  }
  if (sourceType === 'pypi') {
    if (!PYPI_RE.test(trimmed)) {
      return { ok: false, error: 'Enter a valid PyPI package specifier (e.g., my-mcp-server==1.2.0).' };
    }
    return { ok: true, value: trimmed };
  }
  if (/\s/.test(trimmed)) {
    return { ok: false, error: 'Custom source reference cannot contain spaces.' };
  }
  return { ok: true, value: trimmed };
}

export function validateSha256(raw: string, required = false): ValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return required ? { ok: false, error: 'Enter a 64-character SHA-256 hex digest.' } : { ok: true, value: '' };
  }
  const clean = trimmed.replace(/^sha256:/i, '');
  if (!HEX64_RE.test(clean)) {
    return {
      ok: false,
      error: `SHA-256 digest must be exactly 64 hexadecimal characters (${clean.length}/64).`,
    };
  }
  return { ok: true, value: clean.toLowerCase() };
}

export function validateEmailOrContact(raw: string): ValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: '' };
  if (EMAIL_RE.test(trimmed)) return { ok: true, value: trimmed };
  if (/^https:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      if (u.hostname.includes('.')) return { ok: true, value: trimmed };
    } catch {
      // fall through
    }
  }
  return { ok: false, error: 'Enter a valid email address (security@example.org) or https:// contact URL.' };
}

export function validateOrgSlug(raw: string): ValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: '' };
  if (!SLUG_RE.test(trimmed)) {
    return {
      ok: false,
      error: 'Short ID must be lowercase letters, numbers, dots, or hyphens (e.g., acme-eng).',
    };
  }
  return { ok: true, value: trimmed };
}

export function validateScanTarget(raw: string): ValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Select a workspace target or enter a local folder path or GitHub URL.' };
  }
  if (/^http:\/\//i.test(trimmed)) {
    return { ok: false, error: 'Plain HTTP URLs are disallowed. Use https://github.com/owner/repo.' };
  }
  if (/^https:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      if (!u.hostname.includes('.')) {
        return { ok: false, error: 'Enter a valid https:// repository URL.' };
      }
      return { ok: true, value: trimmed };
    } catch {
      return { ok: false, error: 'Enter a valid https:// repository URL.' };
    }
  }
  if (/[;&|`$<>]/.test(trimmed)) {
    return { ok: false, error: 'Target path contains unsafe shell characters.' };
  }
  return { ok: true, value: trimmed };
}

export function validateBatchFolders(raw: string): {
  validPaths: string[];
  errors: string[];
} {
  const lines = raw
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    return { validPaths: [], errors: ['Enter at least one project folder path (one per line).'] };
  }
  const seen = new Set<string>();
  const validPaths: string[] = [];
  const errors: string[] = [];

  for (const line of lines) {
    if (/[;&|`$<>?*]/.test(line)) {
      errors.push(`Invalid folder path: "${line}"`);
      continue;
    }
    if (!/^(\/|\.\.?\/|~\/|[a-zA-Z]:[\\/]|[a-zA-Z0-9._-]+\/)/.test(line)) {
      errors.push(`"${line}" does not look like a folder path (use /path/to/repo or ./repo).`);
      continue;
    }
    if (seen.has(line)) {
      errors.push(`Duplicate folder path ignored: "${line}"`);
      continue;
    }
    seen.add(line);
    validPaths.push(line);
  }
  return { validPaths, errors };
}

export function validateImportedTeamPolicyJson(
  data: Record<string, unknown>
): ValidationResult<Record<string, unknown>> {
  // Reject clearly unrelated Workbench exports
  if ('assessment' in data && !('selection' in data) && !('rules' in data)) {
    return { ok: false, error: 'This looks like a Scan evidence report, not an organization policy JSON.' };
  }
  if (typeof data.name === 'string' && 'builtIn' in data && !('selection' in data) && !('rules' in data)) {
    return { ok: false, error: 'This looks like a Profile JSON, not an organization policy file.' };
  }
  const sel = (data.selection && typeof data.selection === 'object'
    ? data.selection
    : data) as Record<string, unknown>;

  const hasFormat =
    typeof data.format === 'string' && data.format.startsWith('aih-workbench-team-selection');
  const hasRules = Array.isArray(sel.rules);
  const hasClients = Array.isArray(sel.clients);
  const hasOrg = typeof sel.organization === 'string' && sel.organization.trim().length > 0;

  if (!hasFormat && !hasRules && !(hasOrg && hasClients)) {
    return {
      ok: false,
      error:
        'Unrecognized policy JSON. Expected an aih-workbench-team-selection/1 file containing organization, clients, or rules.',
    };
  }
  return { ok: true, value: sel };
}

export function validateImportedSetupJson(
  data: Record<string, unknown>,
  role: RoleId
): ValidationResult<Record<string, unknown>> {
  if ('assessment' in data && !('clients' in data) && !('rules' in data)) {
    return { ok: false, error: 'This looks like a Scan evidence file, not a Workbench setup JSON.' };
  }
  if (role === 'admin') {
    const hasAdminKeys =
      typeof data.organization === 'string' ||
      Array.isArray(data.rules) ||
      Array.isArray(data.clients) ||
      (data.selection && typeof data.selection === 'object');
    if (!hasAdminKeys) {
      return {
        ok: false,
        error: 'Invalid Admin selection JSON: expected organization, clients, or rules fields.',
      };
    }
    return {
      ok: true,
      value: (data.selection && typeof data.selection === 'object'
        ? data.selection
        : data) as Record<string, unknown>,
    };
  }

  const hasUserKeys =
    Array.isArray(data.clients) ||
    (data.bases && typeof data.bases === 'object') ||
    Array.isArray(data.items) ||
    (typeof data.format === 'string' && data.format.startsWith('aih-workbench-setup'));
  if (!hasUserKeys) {
    return {
      ok: false,
      error: 'Invalid setup JSON: expected aih-workbench-setup/1 format with clients, bases, or items.',
    };
  }
  return { ok: true, value: data };
}

export function validateImportedProfileJson(
  data: Record<string, unknown>
): ValidationResult<Record<string, unknown>> {
  if (typeof data.name !== 'string' || !data.name.trim()) {
    return { ok: false, error: 'Invalid Profile JSON: missing a non-empty "name" field.' };
  }
  if (!Array.isArray(data.clients)) {
    return { ok: false, error: 'Invalid Profile JSON: missing "clients" array.' };
  }
  if (data.bases !== undefined && (typeof data.bases !== 'object' || data.bases === null || Array.isArray(data.bases))) {
    return { ok: false, error: 'Invalid Profile JSON: "bases" must be a client-to-framework object.' };
  }
  return { ok: true, value: data };
}

export function validateImportedScanJson(
  data: Record<string, unknown>
): ValidationResult<Record<string, unknown>> {
  const hasAssessment = Boolean(data.assessment && typeof data.assessment === 'object');
  const hasSummary = Boolean(data.summary && typeof data.summary === 'object');
  const hasVerdict = typeof data.verdict === 'string';
  const hasFindings = Array.isArray(data.findings);
  if (!hasAssessment && !hasSummary && !hasVerdict && !hasFindings) {
    return {
      ok: false,
      error: 'Invalid Scan JSON: expected @aihq/scan output with assessment, summary, verdict, or findings.',
    };
  }
  return { ok: true, value: data };
}

export function validateDeclarationContent(
  fileName: string,
  content: string
): ValidationResult<string> {
  const trimmed = content.trim();
  if (!trimmed) {
    return { ok: false, error: `${fileName} is empty.` };
  }
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.json')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: `${fileName} must contain a JSON object or array.` };
      }
      return { ok: true, value: JSON.stringify(parsed, null, 2).slice(0, 900) };
    } catch (err) {
      return {
        ok: false,
        error: `Invalid JSON syntax in ${fileName}: ${err instanceof Error ? err.message : 'parse error'}.`,
      };
    }
  }
  if (lower.endsWith('.yaml') || lower.endsWith('.yml')) {
    const hasKeyVal = trimmed.split('\n').some((line) => /^\s*[a-zA-Z0-9_.-]+\s*:/.test(line));
    if (!hasKeyVal) {
      return { ok: false, error: `${fileName} does not contain recognizable YAML key: value entries.` };
    }
    return { ok: true, value: trimmed.slice(0, 900) };
  }
  if (lower.endsWith('.toml')) {
    const hasToml = trimmed
      .split('\n')
      .some((line) => /^\s*(\[[^\]]+\]|[a-zA-Z0-9_.-]+\s*=)/.test(line));
    if (!hasToml) {
      return { ok: false, error: `${fileName} does not contain recognizable TOML keys or sections.` };
    }
    return { ok: true, value: trimmed.slice(0, 900) };
  }
  return { ok: true, value: trimmed.slice(0, 900) };
}

export async function computeFileSha256(file: File): Promise<string | null> {
  try {
    if (!window.crypto?.subtle) return null;
    const buffer = await file.arrayBuffer();
    const digest = await window.crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return null;
  }
}

export const POLICY_LABEL_PRESETS = [
  'production-baseline',
  'staging-review',
  'restricted-pilot',
  'sandbox-evaluation',
] as const;

export const BRANCH_PRESETS = ['main', 'master', 'production', 'policy/main'] as const;

export const POLICY_PATH_PRESETS = [
  '.aihq/organization-policy.json',
  'policy/organization-policy.json',
  'aihq-policy.json',
] as const;

export const FIRST_TASK_PRESETS = [
  'Review pull requests with deterministic file guardrails',
  'Build full-stack features with TDD and verification',
  'Refactor legacy modules with strict scope boundaries',
  'Audit repository security and dependency supply chain',
] as const;
