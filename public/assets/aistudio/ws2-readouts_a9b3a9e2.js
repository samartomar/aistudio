// WS2 readouts. Like ws1-ledger.js: every value is read from saved state or an exported reader of the original, redrawn
// after every write by start.js draw(); nothing here saves anything or sends a request.
import { link, node } from '/approved/dom.js';
import { installedVersions, installedVersionInputs, versionUnavailable } from '/approved/versions.js';
import { pinnedInputsUnavailable } from '/approved/version-inputs.js';
import { checkSelection, selectionFor } from '/approved/organization.js';

const PACKAGES = [['core', 'Core'], ['catalog', 'Catalog'], ['scan', 'Scan']];
const short = value => typeof value === 'string' ? value.slice(0, 7) : '';
// A Git commit links only when the data names a GitHub repository by its full address; SHA-256 digests never link.
function commitRef(repository, commit) {
  if (typeof commit !== 'string' || !/^[0-9a-f]{7,40}$/i.test(commit)) return null;
  const repo = typeof repository === 'string' ? repository.replace(/\.git$/, '').replace(/\/$/, '') : '';
  if (/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(repo)) {
    const a = link(short(commit), repo + '/commit/' + commit, 'ws2-commit');
    a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.title = 'Commit ' + commit + ' in ' + repo + ' (opens GitHub)';
    return a;
  }
  const code = node('code', short(commit), 'ws2-commit'); code.title = commit;
  return code;
}

// The original draft checks a review needs (organization.js checkSelection, the test Next and the sheet's "Draft checks" row
// use), split by the place that fixes each one (the same split as ws1-ledger.js nextAction).
const reviewProblems = ctx => checkSelection(selectionFor(ctx.draft), ctx.data);
const orgProblem = text => /organization name|CLI target/.test(text);
const versionProblem = text => !orgProblem(text) && !/Catalog item/.test(text);
function toneLine(cls, tone, text) {
  const p = node('p', null, cls);
  p.dataset.tone = tone;
  const dot = node('span', null, 'ws2-dot'); dot.setAttribute('aria-hidden', 'true');
  p.append(dot, node('span', text));
  return p;
}
// A "Recorded review" sentence for the places whose fields are part of the reviewed selection (journey.js reviewed key).
function reviewState(draft) {
  if (!draft.reviewed) return null;
  return draft.reviewed === JSON.stringify(selectionFor(draft)) ? null
    : 'Draft changed since review. Record it again on Rules and review.';
}

// Version pins (owner, 8 and 12 Dec): the truthful pinned-versus-installed table leads, with the state named in words
// (nothing pinned, pinned and installed, mismatch, or nothing installed to pin) and what a review still needs from this
// place. Every value is read from the draft or the original's exported readers (versions.js, version-inputs.js,
// organization.js checkSelection); the original's mismatch section and Pin button sit right below, moved whole.
export function renderVersionGlance(host, ctx) {
  const { draft, data } = ctx;
  const installed = installedVersions(data);
  const pins = draft.versions ?? {};
  const exact = installedVersionInputs(data) ?? {};
  const pinnedInputs = draft.versionInputs ?? {};
  const pinnedCatalog = pinnedInputs.catalog?.commit;
  const unavailable = versionUnavailable(pins, data, pinnedInputs);
  // versions.js unavailableInputs: a version differs only once something is pinned; builds and Catalog data by their own test.
  const builds = pinnedInputsUnavailable(pinnedInputs, data);
  const problems = reviewProblems(ctx).filter(versionProblem);
  const stale = reviewState(draft);
  const probe = JSON.stringify([installed, pins, exact.catalog ?? null, pinnedInputs, unavailable, builds, problems, stale]);
  if (host.dataset.probe === probe) return;
  host.dataset.probe = probe;

  let tone, text;
  if (unavailable) { tone = 'attention'; text = 'Mismatch: this host cannot open the pinned version set.'; }
  else if (!Object.keys(installed).length) { tone = 'unavailable'; text = 'Unavailable: this host reports no package versions to pin.'; }
  else if (!Object.keys(pins).length) { tone = 'empty'; text = 'Nothing is pinned yet.'; }
  else { tone = 'saved'; text = 'Pinned versions match this host.'; }
  const verdict = toneLine('ws2-verdict', tone, text);

  const table = node('table', null, 'ws2-version-table');
  const caption = node('caption', 'Pinned in this draft, next to what is installed on this host', 'ws2-vh');
  const head = node('thead'); const hr = node('tr');
  for (const t of ['Package', 'Pinned in this draft', 'Installed here']) { const th = node('th', t); th.scope = 'col'; hr.append(th); }
  head.append(hr);
  const body = node('tbody');
  const pinnedAny = Object.keys(pins).length > 0;
  const differs = td => { td.dataset.tone = 'attention'; td.append(node('span', ' · differs', 'ws2-differs')); };
  for (const [id, name] of PACKAGES) {
    const tr = node('tr');
    const th = node('th', name); th.scope = 'row';
    const pinned = node('td', pins[id] ?? 'Not pinned'); if (!pins[id]) pinned.dataset.tone = 'empty';
    const here = node('td', installed[id] ?? 'Not reported by this host'); if (!installed[id]) here.dataset.tone = 'empty';
    if (pinnedAny && (pins[id] ?? null) !== (installed[id] ?? null)) differs(pinned);
    else if (builds.includes(id + ' package build')) { pinned.dataset.tone = 'attention'; pinned.append(node('span', ' · different build', 'ws2-differs')); }
    tr.append(th, pinned, here);
    body.append(tr);
  }
  // Catalog data: the commit this draft pins and the one this host opens (version-inputs.js), linked only to a Git commit.
  const tr = node('tr');
  const th = node('th', 'Catalog data'); th.scope = 'row';
  const pinned = node('td');
  if (pinnedCatalog) pinned.append(commitRef(pinnedInputs.catalog?.repository ?? exact.catalog?.repository, pinnedCatalog) ?? document.createTextNode(short(pinnedCatalog)));
  else { pinned.textContent = 'Not pinned'; pinned.dataset.tone = 'empty'; }
  if (builds.includes('Catalog data commit')) differs(pinned);
  const here = node('td');
  const hostRef = commitRef(exact.catalog?.repository, exact.catalog?.commit);
  if (hostRef) here.append(hostRef); else { here.textContent = 'Not reported by this host'; here.dataset.tone = 'empty'; }
  tr.append(th, pinned, here);
  body.append(tr);
  table.append(caption, head, body);

  const parts = [verdict];
  if (problems.length) parts.push(toneLine('ws2-review-need', 'attention', problems.join(' ')));
  if (stale) parts.push(toneLine('ws2-review-need', 'attention', stale));
  host.replaceChildren(...parts, table);
}

export function renderOrganizationStatus(host, ctx) {
  const problems = reviewProblems(ctx).filter(orgProblem);
  const stale = reviewState(ctx.draft);
  const probe = JSON.stringify([problems, stale]);
  if (host.dataset.probe === probe) return;
  host.dataset.probe = probe;

  const parts = [problems.length
    ? toneLine('ws2-review-need', 'attention', problems.join(' '))
    : toneLine('ws2-review-need', 'saved', 'Organization draft checks passed.')];
  if (stale) parts.push(toneLine('ws2-review-need', 'attention', stale));
  host.replaceChildren(...parts);
}
