import { checkSelection, selectionFor } from '/approved/organization.js';
import { versionUnavailable } from '/approved/versions.js';

const labelText = node => node?.textContent.trim();
const entered = control => Boolean(control.value.trim());
const selected = control => Boolean(control.value) &&
  Boolean(control.selectedOptions[0] && !control.selectedOptions[0].disabled);

function fields(root) {
  return new Map(Array.from(root.querySelectorAll('label.ix-field'), label =>
    [labelText(label.firstElementChild), label]));
}

function markLabel(label, mark, complete = entered) {
  const control = label?.control;
  if (!control || control.disabled || control.readOnly || control.required ||
      control.getAttribute('aria-required') === 'true' || control.closest('[hidden]')) return;
  mark(label.firstElementChild, complete(control), control);
}

function markField(labels, name, mark, complete) {
  markLabel(labels.get(name), mark, complete);
}

function panels(root, selector, heading, name) {
  return Array.from(root.querySelectorAll(selector)).filter(panel =>
    labelText(panel.querySelector(`:scope > ${heading}`)) === name && !panel.closest('[hidden]'));
}

function actionNamed(panel, name) {
  return Array.from(panel.querySelectorAll(':scope > button')).find(button => labelText(button) === name);
}

function catalogRequirements(root, ctx, mark) {
  const disclosure = name => panels(root, 'details.ix-evidence-fold', 'summary', name);
  for (const panel of disclosure('Exact item availability')) {
    // catalog-facts.js prefers an exact qualified ID and falls back to an exact bare ID in the full Catalog.
    const items = (ctx.fullData ?? ctx.data).items;
    markField(fields(panel), 'Exact Catalog ID', mark, control => {
      const id = control.value.trim();
      return Boolean(id) && items.some(item => item.id === id || item.itemId === id);
    });
  }
  for (const panel of disclosure('Check a Catalog document')) {
    // The host resolves traversal, absolute paths and symlinks before it reads the document.
    // A path stays incomplete until the existing Read content file action succeeds for this input.
    markField(fields(panel), 'Content document in the project folder', mark, control =>
      control.hasAttribute('data-ws2-catalog-path-verified'));
  }
  for (const panel of disclosure('Inspect recipe and qualification documents')) {
    const labels = fields(panel);
    const target = labels.get('Recipe target')?.control;
    const read = actionNamed(panel, 'Read recipe documents');
    // Both documents must be supplied before a target can open the Preview recipe route action.
    if (target?.options.length > 1 && read && !read.disabled) markField(labels, 'Recipe target', mark, selected);
  }
  for (const panel of disclosure('Check a content record and its files')) {
    const labels = fields(panel);
    const check = actionNamed(panel, 'Check this record alone');
    if (check) markField(labels, 'Content record', mark, () => !check.disabled);
    // Only Check this record with its files requires the folder. Its picker is reset after the browser reads it.
    markField(labels, 'Item files folder', mark, () => panel.hasAttribute('data-ws2-record-files-ready'));
  }
}

function exactHttps(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash;
  } catch {
    return false;
  }
}

function sourceRequirements(root, mark) {
  for (const panel of panels(root, 'details.ix-evidence-fold', 'summary', 'Inspect and record your sources')) {
    const labels = fields(panel);
    const method = labels.get('Source type')?.control?.value;
    markField(labels, 'Artifact type', mark, selected);

    // own-sources.js: classifying requires an input, but material is read only after Catalog answers.
    if (method === 'classify') markField(labels, 'Source link or folder', mark);
    if (!['pypi', 'oci', 'https'].includes(method)) continue;

    // Match the declaration checks before the source is previewed. Platform is ordinary metadata for other methods.
    markField(labels, 'Exact source location', mark,
      method === 'https' ? control => exactHttps(control.value.trim()) : entered);
    markField(labels, 'SHA-256 digest', mark, control => /^(?:sha256:)?[a-f0-9]{64}$/.test(control.value.trim()));
    if (method === 'oci') markField(labels, 'Platform', mark);
  }
}

function teamRequirements(root, mark) {
  for (const panel of panels(root, 'section.ix-section', 'h3', 'Team access')) {
    // team-entry.js renders this control only for sign-in or after inspecting an admin invitation.
    for (const label of panel.querySelectorAll('label.ix-field')) {
      if (labelText(label.firstElementChild) === 'Launch code') markLabel(label, mark);
    }

    for (const invite of panels(panel, 'details[open]', 'summary', 'Use a team invitation')) {
      const code = fields(invite).get('One-time invitation code')?.control;
      // A file can supply the code instead. Only a successful inspection renders the Enter action.
      const inspected = Array.from(invite.querySelectorAll('button')).some(button => labelText(button).startsWith('Enter '));
      mark(invite.querySelector(':scope > summary'), inspected || Boolean(code && entered(code)));
    }

    for (const invite of panels(panel, 'details[open]', 'summary', 'Invite a team member')) {
      markField(fields(invite), 'Invited role', mark, selected);
    }
  }
}

function adminDraftRequirements(root, ctx, mark) {
  const identity = root.querySelector('[data-region="identity"]');
  const pinRow = root.querySelector('.ws2-pin-row');
  const pin = pinRow?.querySelector(':scope > button');
  if (!identity && !pin) return;

  const selection = selectionFor(ctx.draft);
  const issues = checkSelection(selection, ctx.data);
  if (identity) {
    markField(fields(identity), 'Organization name', mark, () => Boolean(selection.organization));
    const targets = identity.querySelector('.ws2-info-heading > h3');
    if (targets) mark(targets, !issues.some(issue => /CLI target/.test(issue)));
  }
  if (pin && !pin.disabled) {
    const hasPinIssue = issues.some(issue => !/organization name|CLI target|Catalog item/.test(issue));
    const unavailable = versionUnavailable(selection.versions, ctx.data, selection.versionInputs);
    // Prefix the Pin action on the panel surface so the marker contrasts in both themes.
    mark(pinRow, !hasPinIssue && !unavailable, pin);
  }
}

function policyRequirements(root, mark) {
  for (const panel of panels(root, 'section.ix-section', 'h3', 'Draft policy rules')) {
    const labels = fields(panel);
    if (labels.get('Starting policy template')?.control?.value === 'framework') {
      markField(labels, 'Starting framework', mark, selected);
    }
    const rule = panel.querySelector('form[aria-label="Edit a policy rule"]');
    if (rule) {
      const ruleFields = fields(rule);
      markField(ruleFields, 'Rule scope', mark, selected);
      markField(ruleFields, 'Rule effect', mark, selected);
    }
  }
}

function evidenceRequirements(root, mark) {
  const textWithinLimit = control => entered(control) && control.value.trim().length <= 1000;
  for (const note of panels(root, 'details', 'summary', 'Record a finding disposition')) {
    const labels = fields(note);
    markField(labels, 'Finding', mark, control => {
      const finding = labelText(control.selectedOptions[0]);
      return selected(control) && Boolean(finding) && finding.length <= 2048;
    });
    markField(labels, 'Disposition', mark, selected);
    for (const field of ['Organization', 'Reviewer', 'Reason']) {
      markField(labels, field, mark, textWithinLimit);
    }
    if (labels.get('Disposition')?.control?.value === 'accepted-risk') {
      markField(labels, 'Conditions for acceptance', mark, textWithinLimit);
      markField(labels, 'Gaps accepted', mark, textWithinLimit);
      markField(labels, 'Review by date', mark, control => /^\d{4}-\d{2}-\d{2}$/.test(control.value));
    }
  }

  for (const scan of root.querySelectorAll('[data-org-self-scan]')) {
    // The returned task adds the folder field. Folder existence and contents belong to the host.
    markField(fields(scan), 'Scan output folder (absolute path on this machine)', mark, control => {
      const folder = control.value.trim();
      return /^(?:\/|[a-z]:[\\/])/i.test(folder) && !/[\x00-\x1f]/.test(folder);
    });
  }
}

export function markAdmin(root, ctx, mark) {
  catalogRequirements(root, ctx, mark);
  sourceRequirements(root, mark);
  teamRequirements(root, mark);
  if (ctx.role !== 'admin') return;

  adminDraftRequirements(root, ctx, mark);
  policyRequirements(root, mark);
  evidenceRequirements(root, mark);
}
