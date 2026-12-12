import { publicProfileSource } from './profile-sharing.js';

const text = node => node?.textContent.trim();
const present = control => Boolean(control.value.trim());
const checked = control => control.checked;
const selected = control => Boolean(control.selectedOptions[0]?.value && !control.selectedOptions[0].disabled);
const commit = control => /^[a-f0-9]{40}$/.test(control.value.trim());
const lines = control => control.value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);

function webAddress(value, protocols) {
  try {
    const url = new URL(value);
    if (protocols.includes(url.protocol) && url.hostname && !url.username && !url.password && !url.search && !url.hash) {
      return url;
    }
  } catch {
    return null;
  }
  return null;
}

// project-request.mjs checks the repository carried into the Core review.
function recipeRepository(control) {
  const value = control.value.trim();
  return new TextEncoder().encode(value).length <= 2048 && Boolean(webAddress(value, ['https:']));
}

// repository-scan.mjs, public-git.mjs, and the pinned Scan source reader.
const publicGitOrigins = new Set(['https://github.com', 'https://gitlab.com', 'https://bitbucket.org', 'https://codeberg.org']);
function scanRepository(value) {
  return new TextEncoder().encode(value).length <= 2048 &&
    /^https:\/\/[^/@?#\s\x00-\x1f\x7f]+(?:\/[^?#\s\x00-\x1f\x7f]*)?$/.test(value) &&
    publicGitOrigins.has(webAddress(value, ['https:'])?.origin);
}
const mcpAddress = value => value.length <= 2048 && !/[\x00-\x1f]/.test(value) && Boolean(webAddress(value, ['http:', 'https:']));
const npmName = value => value.length <= 214 && /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/.test(value);
const npmVersion = value => value.length <= 128 && /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(value);
const windowsDrive = /^[a-z]:[\\/]/i;
function absoluteLocalPath(value, ctx) {
  if (value.length > 4096 || /[\x00-\x1f]/.test(value)) return false;
  const project = ctx.workspace?.project ?? '';
  if (windowsDrive.test(project)) return windowsDrive.test(value);
  if (project.startsWith('/')) return value.startsWith('/');
  return value.startsWith('/') || windowsDrive.test(value);
}

function scanTargets(control, ctx) {
  const values = lines(control);
  const gitRefs = new Set();
  const complete = values.length >= 1 && values.length <= 16 && values.every(value => {
    if (value.startsWith('npm-file:')) return absoluteLocalPath(value.slice(9), ctx);
    if (value.startsWith('mcp-url:')) return mcpAddress(value.slice(8));
    if (value.startsWith('npm:')) {
      const at = value.lastIndexOf('@');
      return at > 4 && npmName(value.slice(4, at)) && npmVersion(value.slice(at + 1));
    }
    if (value.startsWith('https://')) {
      const [repo, ref = ''] = value.split(/\s+/);
      gitRefs.add(ref);
      return scanRepository(repo) && (!ref || /^(?!-)(?!.*\.\.)(?!.*\/\/)[A-Za-z0-9._/@+-]{1,255}$/.test(ref));
    }
    return absoluteLocalPath(value, ctx);
  });
  return complete && gitRefs.size <= 1 && (![...gitRefs][0] || values.every(value => value.startsWith('https://')));
}

function projectPath(value) {
  return value.length > 0 && value.length <= 1024 && !value.includes('\0');
}

const ownFolder = control => {
  const value = control.value.trim();
  return projectPath(value) && !/^(?:\.[\\/])*\.[\\/]?$/.test(value);
};

function authoredPath(control) {
  const value = control.value.trim();
  return value.length > 0 && value.length <= 512 && !/[\\:\0]/.test(value) &&
    value !== '.' && value.split('/').every(segment => segment && segment !== '..');
}

function projectFolders(control) {
  const paths = lines(control);
  return paths.length >= 2 && paths.length <= 16 && new Set(paths).size === paths.length && paths.every(projectPath);
}

function projectInstructions(control) {
  const value = control.value;
  return present(control) && value.length <= 24576 && !value.includes('\0') && !/<!--\s*workbench:(?:begin|end)/i.test(value);
}

function publicProfileAddress(control) {
  try {
    return Boolean(publicProfileSource(control.value.trim()));
  } catch {
    return false;
  }
}

const fields = new Map([
  // guided-setup.js and profiles.js
  ['Setup goal', present],
  ['Profile name', present],
  ['GitHub file link pinned to a commit', publicProfileAddress],
  // recipe-setup.js: the whole-recipe workflows use recipeInputs.value().
  ['Recipe repository', recipeRepository],
  ['Recipe commit', commit],
  // setup-inputs.js and project-batch.js
  ['Settings for target', selected],
  ['Project folders', projectFolders],
  ['Batch CLI target', selected],
  // project-review.js, plan-preview.js, installed-changes.js, and operation-panel.js
  ['CLI target', selected],
  ['CLI target for this change', selected],
  ['Folder in this project with your own content', ownFolder],
  ['Source folder in the project', authoredPath],
  // scan.js and repository-scan.js: the path or named source is required for its respective action.
  ['Evidence subject', selected],
  ['Local repository folder', (control, ctx) => absoluteLocalPath(control.value.trim(), ctx)],
  ['Absolute item folders, one per line', (control, ctx) => {
    const paths = lines(control);
    return paths.length >= 1 && paths.length <= 64 && paths.every(path => absoluteLocalPath(path, ctx));
  }],
  ['Targets that share one output folder', scanTargets],
  ['HTTPS repository URL', control => scanRepository(control.value.trim())],
  ['Package name', control => npmName(control.value.trim())],
  ['Local tarball path', (control, ctx) => absoluteLocalPath(control.value.trim(), ctx)],
  ['MCP URL', control => mcpAddress(control.value.trim())],
  ['Exact package version', control => npmVersion(control.value.trim())],
  // machine.js and native-verification.js
  ['Session management ID', control => /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(control.value.trim())],
  ['Application path', control => /^\/[^\0\r\n]{0,4095}$/.test(control.value.trim())],
  ['Verification definition', selected],
  ['Authorized max turns', control => Number.isSafeInteger(Number(control.value)) && Number(control.value) >= 2],
  ['Authorized max estimated cost (USD)', control => Number(control.value) / 2 > 0 && Number(control.value) <= Number.MAX_SAFE_INTEGER],
]);

const confirmations = new Set([
  // project-review.js, operation-panel.js, reviewed-change.js, installed-changes.js, and machine.js
  'Use this project folder',
  'Confirm the project folder for this change',
  'I reviewed and approve these project changes',
  'I reviewed this change and approve writing these project files',
  'I reviewed and approve this change to my Codex settings',
  'I approve the changes shown in this partial review',
  'I reviewed and approve these authored changes',
  'I reviewed and approve these authored changes, leaving out the skipped effects',
  'I reviewed these changes for this disposable guest',
]);

function fieldControl(panel, name) {
  if (!panel) return undefined;
  return [...panel.querySelectorAll(':scope > label.ix-field')].find(row => text(row.firstElementChild) === name)
    ?.querySelector(':scope > input, :scope > select, :scope > textarea');
}

function completion(row, label, control, ctx) {
  const name = text(label);
  const disclosure = row.closest('details');
  const disclosureName = text(disclosure?.querySelector(':scope > summary'));
  if (control.classList.contains('ws2-recipe-file')) return control.classList.contains('ws2-recipe-file-ready');
  if (control.hasAttribute('data-ws2-required-setup-input') ||
      text(row.parentElement.querySelector(':scope > h3')) === 'A setting is missing') {
    // The plan and reviewed-change.js both treat a nonempty value as supplied, including private values.
    return control.value !== '';
  }
  if (confirmations.has(name)) return checked(control);
  if (name === 'Supporting instructions' &&
      text(row.parentElement.querySelector(':scope > h3')) === 'Project instructions' &&
      [...row.parentElement.querySelectorAll('button')].some(button => text(button) === 'Prepare project instructions')) {
    return projectInstructions(control);
  }
  if (disclosureName === 'Inspect recipe and qualification documents' &&
      (name === 'Recipe source repository' || name === 'Recipe source commit')) {
    const target = fieldControl(disclosure, 'Recipe target');
    const canCompare = [...disclosure.querySelectorAll(':scope > button:not(:disabled)')]
      .some(button => text(button) === 'Compare recipe routes');
    if (canCompare || (target && selected(target))) {
      // Compare and Preview both use Catalog's recipe origin. Core's separate Prepare action checks HTTPS.
      return name === 'Recipe source repository' ? present(control) : commit(control);
    }
  }
  if (name === 'Public CA certificate (PEM)' && disclosureName === 'Export a certificate set') {
    // The wrapper is hidden when OS trust is used. Trust repair and macOS sessions accept optional PEM files.
    return Boolean(control.files.length && control.files[0].size <= 64 * 1024);
  }
  if (disclosureName === 'Trust repair preview' && (name === 'Repair' || name === 'Target')) {
    return selected(control);
  }
  if (name === 'Catalog items' && disclosureName === 'Inspect a tool against selected items') {
    return Boolean(disclosure.querySelector('ul.ix-chips > li'));
  }
  if (name === 'Tool' && (disclosureName === 'Inspect a tool against selected items' ||
      text(row.parentElement.querySelector(':scope > h3')) === 'Native client loading and verification')) {
    return selected(control);
  }
  if (name === 'Requested model' && [...row.parentElement.querySelectorAll(':scope > .ix-hint')]
    .some(hint => text(hint).includes('Set CLAUDE_CONFIG_DIR to the verification profile'))) {
    return selected(control);
  }
  if (name === 'Send the scanned content to the provider and targets listed here' &&
      fieldControl(disclosure, 'Analysis mode')?.value === 'ai') {
    return checked(control) && Boolean(disclosure.querySelector('.ix-evidence-files > li'));
  }
  return fields.get(name)?.(control, ctx);
}

function markReviewedChoices(root, mark) {
  for (const action of root.querySelectorAll('button')) {
    const name = text(action);
    if (name === 'Prepare with these resolutions') {
      // Both reviewed-change.js and installed-changes.js require any one offered resolution.
      const choices = [...action.parentElement.querySelectorAll(':scope > section')]
        .map(section => fieldControl(section, 'Conflict resolution'))
        .filter(control => control && [...control.options].some(option => option.value && !option.disabled));
      if (choices.length) mark(action, choices.some(selected), action);
    } else if (name === 'Apply the approved projects') {
      const output = action.parentElement;
      const approvals = [...output.querySelectorAll(':scope > section > label.ix-check')]
        .filter(label => text(label.querySelector(':scope > span'))?.startsWith('Apply to '));
      if (!approvals.length) continue;
      // The Apply action is disabled until a project is approved. Label the choices where people can reach them.
      let heading = output.querySelector(':scope > [data-ws2-batch-approval-label]');
      if (!heading) {
        heading = output.ownerDocument.createElement('h4');
        heading.dataset.ws2BatchApprovalLabel = '';
        heading.textContent = 'Projects to apply (choose at least one)';
        approvals[0].parentElement.before(heading);
      }
      mark(heading, approvals.some(label => label.control.checked));
    }
  }
}

export function markMember(root, ctx, mark) {
  for (const row of root.querySelectorAll('label.ix-field, label.ix-check')) {
    const label = row.querySelector(':scope > span');
    const control = row.querySelector(':scope > input, :scope > select, :scope > textarea');
    if (!label || !control || row.closest('[hidden]') || control.matches('[required], [aria-required="true"]')) continue;
    const complete = completion(row, label, control, ctx);
    if (complete !== undefined) mark(label, complete, control);
  }
  markReviewedChoices(root, mark);

  if (ctx.role === 'enterprise' || ctx.role === 'individual') {
    // journey.js offers one or more setup targets, including choices hidden by the registry filter.
    for (const heading of root.querySelectorAll('.w3-targets .ix-section > h3')) {
      if (text(heading) === 'Choose CLI targets') {
        mark(heading, ctx.data.clients.some(client => ctx.draft.clients.includes(client.id)));
      }
    }
  }

  for (const legend of root.querySelectorAll('fieldset > legend')) {
    const group = legend.parentElement;
    const name = text(legend);
    if (group.closest('[hidden]')) continue;
    if (group.matches('.ix-tool-list') && name === 'Pick tools') {
      // The second checkbox in a recipe card optionally chooses its acquisition route.
      mark(legend, Boolean(group.querySelector(':scope > .ix-tool-card > label:first-child > input:checked')));
    } else if ((group.matches('.ix-tool-list') && name === 'CLI targets') ||
        name === 'Starter choices' || name === 'Tools to compare') {
      mark(legend, Boolean(group.querySelector(':scope > label.ix-check > input:checked')));
    }
  }
}
