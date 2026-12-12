// WS1 "One record, one review" — readouts: list-of-places lines, the answer sheets (home), "Needs attention", Next,
// seat bar, place summaries, rules summary, Before publishing, What members receive, and the state-change announcement.
// Parent: replays/W03-r3/site/approved/w03-ledger.js (savedDraft, context, selectionCondition, narrowed test, publish
// fact, seat bar, projectLine, scopeLine, toolReasons); W02 r3 shell.js nextAction (603-628) and interiors.js plate
// facts; W01 r3 w01-cards.js draftCard difference (59-64) and w01-tray.js reasons.
// Every value is read from saved state (localStorage, at draw time) or an exported reader, and redrawn after every
// write (start.js). Nothing here saves anything or sends a request.
import { emptyDraft } from '/approved/journey.js';
import { hint, link, node, readStored } from '/approved/dom.js';
import { checkSelection, publishedSelection, publisherFacts, restrictEnterprise, selectionFor, personalFilePermission } from '/approved/organization.js';
import { currentPolicy, managedMode, managedWorkspace } from '/approved/managed-policy.js';
import { versionUnavailable } from '/approved/versions.js';
import { readPolicyAuthoring } from '/approved/policy-authoring.js';
import { offeredToolRecipes, recipePermitted, selectedToolRecipes } from '/approved/tool-setup.js';
import { exportFindingNotes } from '/approved/scan-decisions.js';
import { checkedOwnSources } from '/approved/own-sources.js';
import { checkedFiles } from '/approved/source-files.js';
import { browseSelections } from '/approved/catalog-choices.js';

const short = value => typeof value === 'string' ? value.slice(0, 7) : '';
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const names = (list, max = 3) => list.length <= max ? list.join(', ') : list.slice(0, max).join(', ') + ' and ' + (list.length - max) + ' more';
// The original's test for a narrowed rule (policy-authoring.js:14, not exported); pinned by checks/static-checks.mjs.
export const NARROWED_SOURCE = 'const narrowed = rule => Boolean(rule.clients || rule.scopes || rule.repositories);';
const narrowed = rule => Boolean(rule.clients || rule.scopes || rule.repositories);
// The original's conditions WS1 states as reasons; each copied expression is pinned by checks/static-checks.mjs.
export const PINNED = {
  policyAuthoringExists: "policyAuthoring.base || policyAuthoring.rules.length || policyAuthoring.mcp !== 'inherit'",   // organization.js:62
  shareButton: 'if (!publish || !managed && !current.policyAuthoring) buttons.append(save);',                            // organization.js:253
  githubMissing: "if (configuration.status!=='ready' || !dest) {",                                                     // managed-policy.js:191
  previousHidden: "previous.hidden = !data.hostMode || data.hostMode === 'unavailable' || !missing.length;",              // catalog.js:280
  savedTargets: "if (unavailable.length) panel.append(hint('Saved targets unavailable in this workspace: ' + unavailable.join(', ')));", // journey.js:168
};

export function savedDraft(draftKey) { return { ...emptyDraft(), ...(readStored(draftKey, null) ?? {}) }; }
function ownNames(draft) { try { return checkedOwnSources(draft.ownSources).map(entry => Object.values(entry.identity).slice(1).join(' · ') || entry.id); } catch { return []; } }
function fileNames(draft) { try { return checkedFiles(draft.files).map(file => file.name); } catch { return []; } }
const signedOut = () => managedWorkspace().status === 'signed-out';
const itemName = (ctx, id) => ctx.fullData.items.find(item => item.id === id)?.title ?? id.split('/').at(-1);    // organization.js:312 fallback
const clientName = (ctx, id) => ctx.fullData.clients.find(client => client.id === id)?.name ?? id;
const isEmpty = draft => !draft.clients.length && !draft.items.length && !draft.ownSources.length && !draft.files.length && !draft.firstTask && !draft.source;
const revisionWords = published => 'revision ' + shortRevision(published.revision);   // r4 C8: one short form (shortRevision)
// r3 R11: a local revision in the original's own label ("Local revision", organization.js:300), shortened visibly.
export function shortRevision(value) { return typeof value === 'string' ? value.slice(0, 8) + '…' : ''; }
// r3 R21: one WS1 wording for a saved choice that can no longer be used.
const KEPT = 'Kept for comparison, left out of Preview.';
// r3 R5: the original's test for a base the Tools and bases select still offers (journey.js:183-193).
const baseOffered = (data, id) => data.frameworks.some(f => f.id === id && (f.state === 'ready' || data.items.some(item => item.framework === f.id)));
// r3 R4: one wording set for Preview and install's list line and place line, following the panels (start.js projectState).
export const PROJECT_WORDS = { notAsked: 'Not asked in this visit', asking: 'Asking Core…', plan: 'Plan shown; nothing written',
  notPlanned: 'Not planned; see the panel’s answer', notPrepared: 'Not prepared; see the panel’s answer',   // r4 C2: no refuser named
  prepared: 'Review prepared, not approved', cancelled: 'Review cancelled; nothing applied', stale: 'Review out of date; prepare again', applied: 'Applied after review',
  installed: 'Installed files read', earlier: 'Asked earlier; answer not kept' };
const memberCondition = ctx => ctx.role === 'enterprise' && ctx.data.hostMode === 'read-only' && !ctx.published?.source?.commitSha;

export function context({ role, draftKey, fullData, workspace }) {
  const draft = savedDraft(draftKey);
  const published = managedMode() ? currentPolicy() : publishedSelection();
  const data = role === 'enterprise' ? restrictEnterprise(fullData, published) : fullData;
  return { role, draft, data, fullData, published, workspace };
}

// Enterprise User: the condition that bounds Tools and Catalog choices (organization.js:104-117). Parent: w03-ledger.js.
export function selectionCondition(ctx) {
  if (ctx.role !== 'enterprise') return null;
  if (signedOut()) return 'signed out of the team · sign in under Team access';
  if (managedMode() && !currentPolicy()) return 'until the team policy is read';
  if (!ctx.published) return 'until a team selection is open';
  if (checkSelection(ctx.published.selection, ctx.fullData, Boolean(ctx.published.source)).length) return 'the team selection does not match this host';
  return null;
}

// itemsForClient as start.js:179-184 (B1): requested = added items + that Tool's saved members; offered = role data
// filtered by the managed per-Tool permits when present.
export function itemsFor(ctx, items, clientId) {
  const requested = new Set([...items.map(item => item.id), ...(ctx.draft.baseItems[clientId] ?? [])]);
  return ctx.data.items.filter(item => requested.has(item.id) && (!ctx.data.itemClients || ctx.data.itemClients[item.id]?.includes(clientId)));
}
const selectedItems = ctx => ctx.draft.items.map(id => ctx.data.items.find(item => item.id === id)).filter(Boolean);   // journey.js:298
const chosenClients = ctx => ctx.data.clients.filter(client => ctx.draft.clients.includes(client.id));                // journey.js:299

// ---------- "Needs attention" (organization changes) and "Unavailable here" ----------
// Settled refinement (aih-workbench-experience.md 161-170): the change, the affected saved choices, the choices that
// remain valid and the permitted fixes; saved choices preserved; when no fix is permitted, say the organization must act.
const ORG_ACTS = 'No fix is offered here: your organization’s selection decides; ask its administrator.';
export function attention(ctx) {
  const { role, draft, data } = ctx;
  if (role === 'admin' || selectionCondition(ctx)) return [];
  const rows = [];
  const org = role === 'enterprise';
  const rev = org && ctx.published ? ' (' + revisionWords(ctx.published) + ')' : '';
  const tone = org ? 'attention' : 'unavailable';
  // N2: saved CLI targets the current data does not offer (journey.js:166-168 words).
  for (const id of draft.clients.filter(id => !data.clients.some(client => client.id === id))) {
    rows.push({ tone, place: 'targets', tool: null, subject: clientName(ctx, id),
      text: (org ? clientName(ctx, id) + ' · not offered by the current team selection' + rev : clientName(ctx, id) + ' · not a setup target on this host')
        + '. Saved targets unavailable in this workspace: ' + id + '. ' + KEPT,
      fix: null, fixText: org ? ORG_ACTS : 'No control here removes it; it stays in your saved setup.' });
  }
  // Catalog items the current data does not offer; the fix only when the Catalog panel's own "Previously chosen items
  // need review" lists the item (catalog.js:277-281, PINNED.previousHidden).
  const selected = new Set(draft.items);
  const available = new Set(data.items.map(item => item.id));
  let carried = new Set();
  try { carried = new Set(browseSelections(data, selected, draft.catalogChoices).replacements.values()); } catch { /* malformed choices: no fix claimed */ }
  const listed = Boolean(data.hostMode) && data.hostMode !== 'unavailable';
  for (const id of draft.items.filter(id => !available.has(id))) {
    const still = selectedItems(ctx).map(item => item.title);
    const fixable = listed && !carried.has(id);
    rows.push({ tone, place: 'catalog', tool: null, subject: itemName(ctx, id),
      text: itemName(ctx, id) + ' · ' + (org ? 'not in the current team selection' + rev : 'not in the Catalog data this host reads')
        + '. ' + KEPT + (still.length ? ' Still valid: ' + names(still) + '.' : ''),
      fix: fixable ? { label: 'Remove choice in From the Catalog › Previously chosen items need review', place: 'catalog' } : null,
      fixText: fixable ? null : (org ? ORG_ACTS : 'No fix is offered here in this state.') });
  }
  // N1: saved base members a Tool's data no longer offers (itemsForClient semantics, B1). No control removes only that
  // member (journey.js:239-247); changing that Tool's base clears all its members (journey.js:196-199): not offered as a fix.
  for (const client of chosenClients(ctx)) {
    const saved = draft.baseItems[client.id] ?? [];
    const offered = new Set(itemsFor(ctx, [], client.id).map(item => item.id));
    const lost = saved.filter(id => !offered.has(id));
    if (!lost.length) continue;
    const still = saved.filter(id => offered.has(id)).map(id => itemName(ctx, id));
    for (const id of lost) rows.push({ tone, place: 'targets', tool: client.id, subject: itemName(ctx, id),
      text: itemName(ctx, id) + ' (base member for ' + client.name + ') · ' + (org ? 'not permitted by the current team selection' + rev : 'not in the Catalog data this host reads')
        + '. ' + KEPT + (still.length ? ' Still valid for ' + client.name + ': ' + names(still) + '.' : '')
        + ' No control here removes only this member; changing ' + client.name + '’s base clears all of its members.',
      fix: null, fixText: org ? ORG_ACTS : null });
  }
  // r3 R5: a saved base the select no longer offers, with the original's own words (journey.js:189-191). The select
  // itself is the original's control for choosing another base; it clears that Tool's members (journey.js:196-199).
  for (const client of chosenClients(ctx)) {
    const saved = draft.bases[client.id];
    if (!saved || baseOffered(data, saved)) continue;
    const label = data.frameworks.find(f => f.id === saved)?.name ?? ctx.fullData.frameworks.find(f => f.id === saved)?.name;
    rows.push({ tone, place: 'targets', tool: client.id, subject: client.name + '’s base',
      text: client.name + ' base' + (label ? ' ' + label : '') + ' · Saved framework is unavailable' + (org ? ' under the current team selection' + rev : ' on this host') + '. ' + KEPT,
      fix: { label: 'Choose another base for ' + client.name + ' in Tools and bases (its saved members are cleared)', place: 'targets' }, fixText: null });
  }
  // r3 R20: rows that offer a fix first; rows without one follow (stable order otherwise).
  // Among rows with a fix, a Tool's base comes first (it decides the Tool's members); then items.
  const fixed = rows.filter(r => r.fix);
  return [...fixed.filter(r => r.place === 'targets'), ...fixed.filter(r => r.place !== 'targets'), ...rows.filter(r => !r.fix)];
}

// ---------- Next (one action naming its precondition; order rule: attention first) ----------
// Parent: W02 r3 shell.js nextAction (603-628), W01 w01-tray.js guidance; W03 condition line for the member.
export function nextAction(ctx, rows) {
  const { role, draft, data } = ctx;
  if (signedOut()) return null;
  if (role === 'admin') {
    const selection = selectionFor(draft);
    if (draft.reviewed !== JSON.stringify(selection)) {
      const problems = checkSelection(selection, data);
      if (problems.length) {
        const first = problems[0];
        const place = /organization name|CLI target/.test(first) ? 'organization' : /Catalog item/.test(first) ? 'catalog' : 'versions';
        return { text: 'Before recording a review — ' + first.replace(/\.$/, ''), place };
      }
      // r3 R2: the draft checks are not Core's answer; Next never reads as ready before Core is asked on Rules and review.
      if (selection.policyAuthoring) return { text: 'Ask Core’s preview of the exact policy on Rules and review, then record a review — the draft has rules. If Core refuses a CLI target, untick it under Organization', place: 'review' };
      return { text: 'Ask Core’s preview on Rules and review, then record a review of this exact draft — the draft checks here are not Core’s answer', place: 'review' };
    }
    return { text: 'Publish to members — the review is recorded for this draft', place: 'publish' };
  }
  const first = rows[0];
  if (first) return { text: first.fix ? first.fix.label + ' — ' + first.subject + ' needs attention' : first.subject + ' needs attention — ' + (first.fixText ?? 'see it in place'), place: first.fix?.place ?? first.place };
  if (role === 'enterprise') {
    if (managedMode() && !currentPolicy()) return { text: 'Read the team policy — it has not been read in this visit', place: 'team' };
    if (!ctx.published) return { text: 'Open the team selection — no team selection is open in this browser', place: 'team' };
  }
  const eligible = chosenClients(ctx);
  if (!eligible.length) return { text: 'Choose Tools — no Tool is chosen', place: 'targets' };
  const missing = eligible.find(client => !draft.bases[client.id]);
  if (missing) return { text: 'Give ' + missing.name + ' a base — it has none (“Choose later” is allowed)', place: 'targets' };
  // r3 R15: a condition, not an action: nothing can be prepared under a selection opened from a file or shared here.
  if (memberCondition(ctx)) return { text: memberConditionText(ctx), place: null, condition: true };
  return { text: 'Preview and install — see what each Tool will receive before anything is written', place: 'project' };
}

export function memberConditionText(ctx) {
  if (managedMode()) return 'Prepare waits for the team policy to be read';
  if (!ctx.published) return 'Prepare needs the managed team policy; no team selection is open';
  return 'Prepare needs the managed team policy; this selection was ' + (ctx.published.origin === 'shared locally' ? 'shared in this browser' : 'opened from a file');
}
// r3 R10/F3: name the kinds of own material; a source reference is not a record.
function ownKinds(draft) {
  const n = ownNames(draft).length, f = fileNames(draft).length;
  return [draft.source ? 'source reference' : null, n ? plural(n, 'recorded source', 'recorded sources') : null, f ? plural(f, 'file', 'files') : null].filter(Boolean).join(' · ');
}
// r3 R10/F4: Guides by the test Draft selections uses (journey.js:313); the Tool Setup checkbox ticks for any value
// but 'excluded' (tool-setup.js:87) — that disagreement is the original's, recorded for the owner.
export const guidesWord = draft => draft.guides === 'included' ? 'included' : draft.guides === 'excluded' ? 'left out' : 'omitted from draft';

// ---------- list-of-places lines (terse; B2, B4) ----------
export function lines(ctx) {
  const { role, draft, data } = ctx;
  const out = {};
  if (role === 'admin') {
    const blocked = versionUnavailable(draft.versions, data, draft.versionInputs);
    const gate = blocked ? { text: 'Version set unavailable', tone: 'wait' } : null;
    const current = selectionFor(draft);
    const reviewed = draft.reviewed === JSON.stringify(current);
    const authoring = safeAuthoring(draft);
    const items = draft.items.filter(id => data.items.some(item => item.id === id)).length;
    out.record = { text: draft.organization || 'Organization not named yet', tone: draft.organization ? 'saved' : 'empty' };
    out.organization = { text: draft.clients.length ? plural(draft.clients.length, 'CLI target', 'CLI targets') : 'No CLI targets yet', tone: draft.clients.length ? 'saved' : 'empty' };
    out.versions = blocked ? { text: 'Version set unavailable', tone: 'unavailable' } : Object.keys(draft.versions).length ? { text: 'Pinned', tone: 'saved' } : { text: 'Not pinned yet', tone: 'empty' };
    const whole = wholeSources(ctx).whole.length;
    out.catalog = gate ?? { text: items || whole ? [items ? plural(items, 'item', 'items') : null, whole ? plural(whole, 'whole source', 'whole sources') : null].filter(Boolean).join(' · ') : 'Nothing chosen yet', tone: items || whole ? 'saved' : 'empty' };
    const own = ownKinds(draft);
    out.own = gate ?? { text: own || 'Nothing recorded yet', tone: own ? 'saved' : 'empty' };
    out.evidence = gate ?? { text: 'Read when you ask', tone: 'ask' };
    // WS2 r2: an out-of-date review needs recording again (attention), not "nothing there".
    out.review = gate ?? { text: reviewed ? 'Reviewed' : draft.reviewed ? 'Review out of date' : 'Not reviewed', tone: reviewed ? 'saved' : draft.reviewed ? 'attention' : 'empty' };
    // r4 C7 (R12 wording by origin): "members" only for a published policy; a local selection is what this browser holds.
    // WS2 r2 (review U1, U2): the tone follows the state, and an unread managed policy is unknown, not "Nothing shared"
    // (the same words as the Members chip, start.js renderState).
    out.publish = gate ?? (signedOut() ? { text: 'Signed out', tone: 'wait' }
      : managedMode() ? (currentPolicy() ? { text: 'Members have a revision', tone: 'saved' } : { text: UNKNOWN_POLICY, tone: 'wait' })
      : publishedSelection() ? { text: 'This browser holds a revision', tone: 'saved' } : { text: 'Nothing shared', tone: 'empty' });
    return out;
  }
  const cond = selectionCondition(ctx);
  const rows = attention(ctx);
  const at = place => rows.some(row => row.place === place);
  const tone = role === 'enterprise' ? 'attention' : 'unavailable';
  const word = role === 'enterprise' ? 'Needs attention' : 'Unavailable here';
  out.record = { text: cond ? 'Waiting: ' + cond : rows.length ? word : isEmpty(draft) ? 'Nothing chosen yet' : 'Saved in this browser', tone: rows.length ? tone : isEmpty(draft) ? 'empty' : 'saved' };
  const clients = chosenClients(ctx);
  out.targets = at('targets') ? { text: word, tone } : cond && !draft.clients.length ? { text: 'Waiting on the team selection', tone: 'wait' }
    : clients.length ? { text: plural(clients.length, 'Tool', 'Tools'), tone: 'saved' } : { text: 'Nothing chosen yet', tone: 'empty' };
  const items = selectedItems(ctx).length;
  out.catalog = at('catalog') ? { text: word, tone } : cond ? { text: 'Waiting on the team selection', tone: 'wait' } : items ? { text: plural(items, 'item', 'items'), tone: 'saved' } : { text: 'Nothing added yet', tone: 'empty' };
  const own = ownKinds(draft);
  out.own = { text: own || 'Nothing recorded yet', tone: own ? 'saved' : 'empty' };
  // WS2 r2: "omitted from draft" means no Guides value is saved; only a saved choice (included or left out) is "saved".
  out['tool-setup'] = { text: 'Guides ' + guidesWord(draft), tone: draft.guides === 'included' || draft.guides === 'excluded' ? 'saved' : 'empty' };
  out.evidence = { text: data.repositoryScanAvailable ? 'Read when you ask' : 'Supplied evidence only', tone: 'ask' };
  // r3 R4/R15: the line follows the panels (ctx.projectState from the shell); the member's condition where it holds.
  out.project = data.hostMode !== 'read-only' ? { text: 'Catalog selection only on this host', tone: 'ask' }
    : memberCondition(ctx) ? { text: managedMode() ? 'Prepare waits for the team policy' : 'Prepare needs the managed team policy', tone: 'wait' }
    : { text: ctx.projectState ?? PROJECT_WORDS.notAsked, tone: projectTone(ctx.projectState) };
  if (role === 'enterprise') out.team = cond ? { text: 'Waiting: ' + cond, tone: 'wait' }
    : { text: ctx.published ? 'Revision ' + shortRevision(ctx.published.revision) + (ctx.published.source ? ' · from GitHub' : ctx.published.origin === 'shared locally' ? ' · shared here' : ' · opened from a file') : 'No selection open', tone: ctx.published ? 'saved' : 'empty', full: ctx.published?.revision };
  out.reuse = { text: 'Export or open a setup file', tone: 'neutral' };   // WS2 r2 (U1): an offer, not a state
  return out;
}
// WS2 r2: one wording for a managed policy that has not been read (chip, Publish line, bar, cards, rail, announcement).
export const UNKNOWN_POLICY = 'Unknown until the team policy is read';
// WS2 r2: Preview and install's dot follows its words: a prepared or stale review waits on you; an applied one is done;
// everything else is read when you ask.
function projectTone(state) {
  const W = PROJECT_WORDS;
  return state === W.prepared || state === W.stale ? 'wait' : state === W.applied ? 'saved' : 'ask';
}
function safeAuthoring(draft) { try { return readPolicyAuthoring(draft.policyAuthoring); } catch { return { rules: [], mcp: 'inherit' }; } }
export function wholeSources(ctx) {
  const authoring = safeAuthoring(ctx.draft);
  const frameworkName = rule => ctx.data.frameworks.find(entry => entry.id === rule.subject)?.name ?? 'a Framework';
  // r3 R1: "approved" is exactly what the original's menu ticks (policy-authoring.js:233-234). A source with narrowed
  // rules is named as having rules with limits, with no claim about what they permit: Core decides their effect.
  const framework = authoring.rules.filter(rule => rule.kind === 'framework');
  const whole = [...new Set(framework.filter(rule => rule.obligation === 'permitted' && !narrowed(rule)).map(frameworkName))];
  const limited = [...new Set(framework.filter(narrowed).map(frameworkName))].filter(name => !whole.includes(name));
  return { whole, limited };
}
export const LIMITS_NOTE = 'Core decides their effect; ask Core’s preview on Rules and review.';
function wholeText({ whole, limited }) {
  return (whole.length ? 'approved: ' + whole.join(', ') : 'none approved') + (limited.length ? ' · has rules with limits: ' + limited.join(', ') + '. ' + LIMITS_NOTE : '');
}

// ---------- the answer sheet: users ("Your setup, per Tool") ----------
function row(label, fact, reason, href, tone = 'saved', changeLabel = 'Change', keys = null) {
  const el = node('div', null, 'ws1-row');
  if (keys) el.dataset.keys = keys;                                                // r4 C3: the export keys this receipt line shows
  el.dataset.tone = tone;
  const body = node('div', null, 'ws1-row-body');
  body.append(node('span', label, 'ws1-row-label'), node('span', fact, 'ws1-row-fact'));
  if (reason) body.append(node('span', reason, 'ws1-row-reason'));
  el.append(body);
  if (href) { const a = link(changeLabel, href, 'ws1-change'); a.setAttribute('aria-label', changeLabel + ' ' + label); el.append(a); }
  return el;
}
function attentionRow(r, route) {
  const el = node('div', null, 'ws1-attention');
  el.dataset.tone = r.tone;
  el.append(node('span', r.tone === 'attention' ? 'Needs attention' : 'Unavailable here', 'ws1-attention-label'), node('span', r.text, 'ws1-row-fact'));
  if (r.fix) el.append(link('Fix: ' + r.fix.label, route(r.fix.place), 'ws1-change'));
  else if (r.fixText) el.append(node('span', r.fixText, 'ws1-row-reason'));
  return el;
}
const CAPTION_USER = 'Your saved choices, through the same filters Preview uses. Nothing is planned until Core is asked in Preview and install; Core’s review there names exactly what each Tool receives, including needed items.';
export function renderUserSheet(host, ctx, { route, compact = false }) {
  const { role, draft, data } = ctx;
  const parts = [];
  if (!compact) parts.push(node('p', CAPTION_USER, 'ws1-caption'));
  const cond = selectionCondition(ctx);
  const rows = attention(ctx);
  if (cond) parts.push(hint('Tools and Catalog choices wait: ' + cond + '. Your own material can be recorded now.'));
  const clients = chosenClients(ctx);
  const selected = selectedItems(ctx);
  const offered = offeredToolRecipes(data, draft.clients);
  const groups = new Map();
  for (const client of clients) { const key = draft.bases[client.id] || ''; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(client); }
  if (!clients.length && !cond) parts.push(row('Tools and bases', 'Nothing chosen yet', null, route('targets'), 'empty'));
  for (const [baseId, group] of groups) {
    const block = node('div', null, 'ws1-block');
    const base = baseId && baseOffered(data, baseId) ? data.frameworks.find(entry => entry.id === baseId) : null;   // the select's own test (R5)
    const toolsText = group.map(client => client.name).join(' and ');
    const baseRows = rows.filter(r => r.tool && group.some(client => client.id === r.tool) && r.place === 'targets' && /’s base$/.test(r.subject));
    if (baseId && !base) for (const r of baseRows) block.append(attentionRow(r, route));   // r4 C9: stated once, by its attention row
    else block.append(row(toolsText, base ? 'base ' + base.name : 'no base yet', base ? 'your choice' : '“Choose later”', route('targets'), base ? 'saved' : 'empty'));
    const members = group.map(client => {
      const saved = draft.baseItems[client.id] ?? [];
      const valid = saved.filter(id => itemsFor(ctx, [], client.id).some(item => item.id === id)).map(id => itemName(ctx, id));
      const kept = saved.filter(id => !itemsFor(ctx, [], client.id).some(item => item.id === id)).map(id => itemName(ctx, id));   // r3 R21
      return client.name + ': ' + (valid.join(', ') || (kept.length ? 'none in use' : 'none chosen')) + (kept.length ? '; kept for comparison: ' + kept.join(', ') : '');
    }).join(' · ');
    if (base) block.append(row('Base members', members, 'your choice', route('targets')));
    const perTool = group.map(client => {
      const baseOnly = new Set((draft.baseItems[client.id] ?? []).filter(id => !draft.items.includes(id)));
      return [client, itemsFor(ctx, selected, client.id).filter(item => !baseOnly.has(item.id))];
    });
    const same = perTool.every(([, list]) => list.map(i => i.id).join() === perTool[0][1].map(i => i.id).join());
    const itemText = same ? (perTool[0][1].map(item => item.title + ' (' + item.frameworkName + ')').join(', ') || 'none added')
      : perTool.map(([client, list]) => client.name + ': ' + (list.map(item => item.title).join(', ') || 'none')).join(' · ');
    const managedPermit = role === 'enterprise' && ctx.published?.source && data.itemClients;
    const itemReason = role === 'individual' ? 'added by you for every Tool'
      : managedPermit ? 'added by you; permitted for this Tool by the team policy (' + revisionWords(ctx.published) + ')'                         // N6
      : ctx.published ? 'added by you; in the team selection (' + revisionWords(ctx.published) + ')' : 'added by you';
    const anyItems = perTool.some(([, list]) => list.length);
    block.append(row('Catalog items', itemText, anyItems ? itemReason : null, route('catalog'), anyItems ? 'saved' : 'empty'));   // r3 F5
    // r3 R8/F5: a recipe row per Tool only where the original Tool Setup panel offers a recipe for it (tool-setup.js:95,
    // 18-26, 136-146); otherwise the panel's own words. No "preselected" claim; no reason beside an empty or left-out fact.
    const recipeParts = group.map(client => {
      if (!offered.length) return null;
      if (draft.toolClientExclusions.includes(client.id)) return { text: client.name + ': left out in Tool Setup', kept: false };
      const forTool = offered.filter(item => recipePermitted(data, item, client.id));
      if (!forTool.length) return { text: client.name + ': the organization policy permits no Tool Setup recipe for this CLI', kept: false };
      const kept = selectedToolRecipes(forTool, draft.toolExclusions).map(item => item.frameworkName ?? item.title);
      return { text: (group.length > 1 ? client.name + ': ' : '') + (kept.join(', ') || 'none kept'), kept: kept.length > 0 };
    }).filter(Boolean);
    if (recipeParts.length) block.append(row('Tool Setup recipes', recipeParts.map(part => part.text).join(' · '),
      recipeParts.some(part => part.kept) ? 'kept in Tool Setup; its “Preview setup” shows whether Catalog can plan them' : null, route('tool-setup'), recipeParts.some(part => part.kept) ? 'saved' : 'empty'));
    else if (!offered.length && group === [...groups.values()][0]) block.append(row('Tool Setup recipes', recipesUnavailable(ctx), null, route('tool-setup'), 'empty'));
    for (const r of rows.filter(r => r.tool && group.some(client => client.id === r.tool) && !(baseId && !base && baseRows.includes(r)))) block.append(attentionRow(r, route));
    parts.push(block);
  }
  for (const r of rows.filter(r => !r.tool)) parts.push(attentionRow(r, route));
  if (!compact) {
    parts.push(row('Guides', 'AIH Guides ' + guidesWord(draft), draft.guides === 'excluded' ? 'left out by you'
      : draft.guides === 'included' ? null : 'this setup has no Guides value; Tool Setup’s checkbox shows it ticked until you change it', route('tool-setup'), draft.guides === 'included' ? 'saved' : 'empty'));
    parts.push(row('Instructions', (draft.instructions ? 'edited' : 'none') + ' · updates: ' + draft.instructionUpdates, draft.instructions ? 'your edit' : null, route('tool-setup'), draft.instructions ? 'saved' : 'empty'));
  }
  const own = [draft.source ? 'source reference ' + draft.source : null, ...ownNames(draft), ...fileNames(draft)].filter(Boolean);
  parts.push(row('Your own material', own.length ? own.join(' · ') : 'Nothing recorded yet',
    own.length ? 'recorded for review and kept in the setup file; Prepare covers selected Catalog files, not these; no Scan evidence is read for them' : null, route('own'), own.length ? 'saved' : 'empty'));
  if (!compact) {
    parts.push(row('Scope', draft.scope === 'user' ? 'User · across projects' : 'Project folder', 'your choice', route('targets')));
    parts.push(row('First task', draft.firstTask || 'None yet', draft.firstTask ? 'your choice' : null, role === 'individual' ? '#ws1-first-task' : route('profiles'), draft.firstTask ? 'saved' : 'empty', role === 'individual' ? 'Change' : 'Profiles'));   // r3 R8
    if (role === 'enterprise' && ctx.published) {
      const excluded = ctx.published.source ? (ctx.published.selection.excludedItems?.length ?? 0) : null;
      parts.push(row('Team selection', (ctx.published.selection.organization || 'Team selection') + ' · ' + revisionWords(ctx.published) + ' · ' + (ctx.published.source ? 'from GitHub' : ctx.published.origin === 'shared locally' ? 'shared in this browser' : 'opened from a file')
        + (excluded !== null ? ' · excluded by policy: ' + excluded : ''), 'read from the team selection', route('team')));   // r3 R19
    }
  }
  replace(host, parts);
}

function recipesUnavailable(ctx) {                                                   // tool-setup.js:97-100 words
  const forTargets = ctx.role === 'enterprise' && selectedToolRecipes(ctx.data.items).length;
  return forTargets ? 'The organization policy permits no Tool Setup recipes for the selected CLI targets.'
    : ctx.role === 'enterprise' ? 'The current organization selection offers no Tool Setup recipes.' : 'No Tool Setup recipes are available from the connected Catalog.';
}

// ---------- r3 R8: "What the setup file holds" — every field the export writes (journey.js:274-277: the whole draft) ----------
// Each emptyDraft() key has a line here (checked by static-checks.mjs S9), so nothing the file holds is left out.
export const RECEIPT_KEYS = { clients: 'Tools', bases: 'Tools', baseItems: 'Tools', items: 'Catalog items', catalogChoices: 'Catalog items',
  guides: 'Guides', tools: 'Tool Setup', toolExclusions: 'Tool Setup', toolClientExclusions: 'Tool Setup', toolUpstream: 'Tool Setup', toolPlatform: 'Tool Setup', registrySurface: 'Tool Setup',
  instructions: 'Instructions', instructionUpdates: 'Instructions', firstTask: 'First task', goal: 'First task', assistance: 'First task', scope: 'Scope',
  source: 'Your own material', ownSources: 'Your own material', files: 'Your own material', inputValues: 'Settings entered once',
  versions: 'Versions', versionSet: 'Versions', versionInputs: 'Versions', organization: 'Organization fields', organizationId: 'Organization fields', accountable: 'Organization fields',
  accountableContact: 'Organization fields', policyRepository: 'Organization fields', policyLabel: 'Organization fields', personalFilePermission: 'Organization fields', reviewed: 'Organization fields', format: 'Format' };
export function renderFileReceipt(host, ctx, { route }) {
  const { draft, role } = ctx;
  const nameOf = id => clientName(ctx, id);
  const fwName = id => (ctx.fullData.frameworks.find(f => f.id === id)?.name ?? 'unavailable framework');
  const keysOf = label => Object.entries(RECEIPT_KEYS).filter(([, l]) => l === label).map(([k]) => k).join(' ');
  const R = (label, fact, href) => row(label, fact, null, href, 'saved', 'Change', keysOf(label));
  const tools = draft.clients.map(id => nameOf(id) + (draft.bases[id] ? ' (base ' + fwName(draft.bases[id]) + (draft.baseItems[id]?.length ? '; members ' + draft.baseItems[id].map(m => itemName(ctx, m)).join(', ') : '') + ')' : ''));
  const ordinary = Object.keys(draft.inputValues ?? {}).length;
  const choices = Object.keys(draft.catalogChoices ?? {}).length;
  const inputs = draft.versionInputs ?? {};
  const versions = (Object.keys(draft.versions).length ? Object.entries(draft.versions).map(([n, v]) => n + ' ' + v).join(' · ') + (draft.versionSet ? ' (' + draft.versionSet + ')' : '')
    : role === 'individual' ? 'none pinned; the export writes this host’s installed versions' : 'none pinned')
    + ' · version inputs: ' + (Object.keys(inputs).length ? Object.keys(inputs).join(', ') + (inputs.catalog?.commit ? ' (Catalog data ' + short(inputs.catalog.commit) + ')' : '') : role === 'individual' && !Object.keys(draft.versions).length ? 'this host’s, written at export' : 'none');
  const org = [draft.organization, draft.organizationId, draft.accountable, draft.accountableContact, draft.policyRepository, draft.policyLabel].filter(Boolean);
  const rows = [
    R('Tools', tools.join(' · ') || 'None', route('targets')),
    R('Catalog items', (draft.items.map(id => itemName(ctx, id)).join(', ') || 'None') + ' · Catalog choices kept: ' + (choices || 'none'), route('catalog')),
    R('Guides', 'AIH Guides ' + guidesWord(draft), route('tool-setup')),
    R('Tool Setup', ['recipes left out: ' + (draft.toolExclusions.map(id => itemName(ctx, id)).join(', ') || 'none'), 'CLIs left out: ' + (draft.toolClientExclusions.map(nameOf).join(', ') || 'none'),
      'upstream installers: ' + (draft.toolUpstream.join(', ') || 'none'), 'platform ' + draft.toolPlatform, 'registry ' + (draft.registrySurface || 'all'), 'tools ' + (draft.tools.join(', ') || 'none')].join(' · '), route('tool-setup')),
    R('Instructions', (draft.instructions ? 'edited' : 'none') + ' · suggested updates: ' + (draft.instructionUpdates === 'allowed' ? 'allowed' : 'reviewed first'), route('tool-setup')),
    R('First task', [draft.firstTask || 'none', draft.goal ? 'goal: ' + draft.goal : null, 'assistance: ' + draft.assistance].filter(Boolean).join(' · '), role === 'individual' ? route('record') : route('profiles')),
    R('Scope', draft.scope === 'user' ? 'User · across projects' : 'Project folder', route('targets')),
    R('Your own material', ownKinds(draft) ? [draft.source ? 'source reference ' + draft.source : null, ...ownNames(draft), ...fileNames(draft)].filter(Boolean).join(' · ') : 'None', route('own')),
    R('Settings entered once', ordinary ? plural(ordinary, 'ordinary setting', 'ordinary settings') + '; private values never travel in the file' : 'None; private values never travel in the file', route('tool-setup')),
    R('Versions', versions, null),
    R('Organization fields', (org.join(' · ') || 'none') + ' · personal instruction file: ' + (typeof draft.personalFilePermission === 'boolean' ? (draft.personalFilePermission ? 'permitted' : 'not permitted') : 'not set') + ' · recorded review: ' + (draft.reviewed ? 'kept' : 'none'), null),
    R('Format', draft.format, null),
  ];
  replace(host, [node('p', 'Each field the file “Export setup” writes, line by line; opening the file restores them.', 'ws1-caption'), ...rows]);
}

// ---------- the answer sheet: Admin ("The policy as members will receive it") ----------
export function heldDifference(ctx) {
  if (managedMode()) return null;
  const held = publishedSelection();
  if (!held) return null;
  const before = new Set(held.selection.items), after = new Set(selectionFor(ctx.draft).items);
  const added = [...after].filter(id => !before.has(id)).length, removed = [...before].filter(id => !after.has(id)).length;
  return '+' + added + ', −' + removed + ' Catalog items compared with the team selection this browser holds (' + revisionWords(held) + ', ' + (held.origin === 'shared locally' ? 'shared here' : 'opened from a file') + ')';   // F7
}
export function membersReceive(ctx) {
  if (managedMode()) {
    const policy = currentPolicy();
    if (!policy) return 'Managed team policy: not read in this visit';
    return publisherFacts(policy.publisher, policy.revision).rows.map(([label, value]) => label + ': ' + value).join(' · ');
  }
  // r3 R12: by origin. A local selection is what this browser holds (shared here or opened from a file), not what members receive.
  const held = publishedSelection();
  if (!held) return 'No team selection is shared or opened in this browser';
  const same = JSON.stringify(held.selection) === JSON.stringify(selectionFor(ctx.draft));
  return 'Local revision ' + shortRevision(held.revision) + ' (' + (held.origin === 'shared locally' ? 'shared in this browser' : 'opened from a file') + '), ' + (same ? 'the same as this draft' : 'from another version of this draft');
}
export function renderAdminSheet(host, ctx, { route }) {
  const { draft, data } = ctx;
  const current = selectionFor(draft);
  const reviewed = draft.reviewed === JSON.stringify(current);
  const problems = checkSelection(current, data);
  const authoring = safeAuthoring(draft);
  const { whole, limited } = wholeSources(ctx);
  // N5: the caption agrees with "Members receive now" in every state; "Core decides from these rules" only when the
  // policy is GitHub-published (managed mode with a read policy).
  const managedRead = managedMode() && currentPolicy();
  const caption = managedMode() ? 'Your draft as members would receive it. Members receive this draft only once it is published; until then they receive what “Members receive now” shows.' + (managedRead ? ' Core decides each member’s choices from the published rules.' : '')
    : 'Your draft as members would receive it. Nothing reaches members until you share it in this browser or publish it; “This browser holds” shows the selection this browser has now.';   // r3 R12
  const items = draft.items.map(id => data.items.find(item => item.id === id)).filter(Boolean);
  const effects = [['required', 'Require'], ['recommended', 'Recommend'], ['permitted', 'Permit'], ['prohibited', 'Prohibit']];
  const ruleText = effects.map(([id, label]) => [label, authoring.rules.filter(rule => rule.obligation === id).length]).filter(([, n]) => n).map(([l, n]) => l + ' ' + n).join(' · ');
  const own = [draft.source ? 'source reference ' + draft.source : null, ...ownNames(draft), ...fileNames(draft)].filter(Boolean);
  const permission = personalFilePermission(draft);
  const diff = heldDifference(ctx);
  const parts = [node('p', caption, 'ws1-caption'),
    row('Organization', [draft.organization || 'Not named yet', draft.organizationId, draft.accountable].filter(Boolean).join(' · '), draft.organization ? 'declared by you; GitHub supplies the verified publisher' : null, route('organization'), draft.organization ? 'saved' : 'empty'),
    row('CLI targets', draft.clients.map(id => clientName(ctx, id)).join(', ') || 'None', draft.clients.length ? 'your choice' : null, route('organization'), draft.clients.length ? 'saved' : 'empty'),
    row('Versions', versionUnavailable(draft.versions, data, draft.versionInputs) ? 'Version set unavailable' : Object.keys(draft.versions).length ? Object.entries(draft.versions).map(([n, v]) => n + ' ' + v).join(' · ') : 'No versions pinned yet', null, route('versions'), Object.keys(draft.versions).length ? 'saved' : 'empty'),
    row('Whole sources', wholeText({ whole, limited }), whole.length ? 'ticked in the approved source menu' : null, route('catalog'), whole.length || limited.length ? 'saved' : 'empty'),   // r3 R1
    row('Catalog items', items.map(item => item.title + ' (' + item.frameworkName + ')').join(', ') || 'None', items.length ? 'chosen for review' : null, route('catalog'), items.length ? 'saved' : 'empty'),
    row('Rules', (ruleText || 'None') + ' · MCP: ' + authoring.mcp + (authoring.base ? ' · imported starting policy' : ''), authoring.rules.length || authoring.base ? 'authored or imported' : null, route('review'), authoring.rules.length ? 'saved' : 'empty'),
    row('Own sources and files', (own.join(' · ') || 'None') + ' · personal instruction file: ' + (permission ? 'permitted' : 'not permitted'), own.length ? 'shared with members for review' : null, route('own'), own.length ? 'saved' : 'empty'),
    // r3 R2: named for what it tests (the Workbench's draft checks, organization.js checkSelection); Core is asked on Rules and review.
    row('Draft checks', (problems.join(' ') || 'No problem found by the draft checks') + ' · Core’s preview is asked on Rules and review', null, problems.length ? route(/organization name|CLI target/.test(problems[0]) ? 'organization' : /Catalog item/.test(problems[0]) ? 'catalog' : 'versions') : route('review'), problems.length ? 'wait' : 'ask', problems.length ? 'Change' : 'Open'),
    row('Review', reviewed ? 'Recorded for this draft' : draft.reviewed ? 'Recorded for an earlier version of this draft' : 'Not recorded', null, route('review'), reviewed ? 'saved' : 'empty'),
    row(managedMode() ? 'Members receive now' : 'This browser holds', membersReceive(ctx) + (diff ? ' · ' + diff : ''), null, route('publish'))];   // r3 R12
  replace(host, parts);
}

// ---------- Publish: Before publishing (F5, B7) ----------
export function renderBeforePublishing(host, ctx, { route }) {
  const { draft, data } = ctx;
  const current = selectionFor(draft);
  const reviewed = draft.reviewed === JSON.stringify(current);
  const problems = checkSelection(current, data);
  const managed = managedMode();
  const authoring = current.policyAuthoring;
  const causes = authoring ? [authoring.base ? 'an imported starting policy' : null, authoring.rules?.length ? plural(authoring.rules.length, 'authored rule', 'authored rules') : null,
    authoring.mcp && authoring.mcp !== 'inherit' ? 'an MCP configuration setting' : null].filter(Boolean) : [];
  const { status, destination } = managedWorkspace();
  const sharing = managed ? (status === 'ready' ? 'Not offered under a GitHub-managed policy.' : 'Not offered: this host is set up for a GitHub-managed policy whose configuration could not be read.')
    : authoring ? 'Not offered because the draft has ' + causes.join(', ') + '.' : 'Offered below (Share revision in this browser).';
  const github = status === 'ready' && destination ? 'Publish to GitHub is below (' + destination.repository + ').' : 'No GitHub destination is configured on this host.';
  const diff = heldDifference(ctx);
  const list = node('ul', null, 'ws1-checklist');
  const li = (label, text, tone) => { const el = node('li', null, 'ws1-check'); el.dataset.tone = tone; el.append(node('b', label + ': '), document.createTextNode(text)); return el; };
  list.append(li('Review', reviewed ? 'Recorded for this exact draft' : 'Not recorded for this draft — record it in Rules and review', reviewed ? 'saved' : 'empty'),
    li('Draft checks', (problems.join(' ') || 'No problem found') + ' (not Core’s answer; Core’s preview is on Rules and review and below)', problems.length ? 'wait' : 'ask'),
    li('Local sharing', sharing, managed || authoring ? 'wait' : 'saved'),
    li('GitHub', github, status === 'ready' && destination ? 'saved' : 'wait'),
    ...(diff ? [li('Compared', diff, 'saved')] : []));
  replace(host, [list]);
}
export function renderMembersPlate(host, ctx) { replace(host, [node('p', membersReceive(ctx), 'ws1-plate')]); }

// ---------- Rules and review: a read-only summary by effect (W02 grouping, no buttons) ----------
export function renderRulesSummary(host, ctx) {
  const authoring = safeAuthoring(ctx.draft);
  const subject = rule => rule.kind === 'framework' ? ctx.data.frameworks.find(f => f.id === rule.subject)?.name ?? rule.subject
    : rule.kind === 'item' ? itemName(ctx, rule.subject) : rule.subject;
  const scope = rule => [rule.clients ? rule.clients.map(id => clientName(ctx, id)).join(', ') : null, rule.scopes ? rule.scopes.join(' and ') : null, rule.repositories ? rule.repositories.join(', ') : null].filter(Boolean).join(' · ');
  const effects = [['required', 'Require'], ['recommended', 'Recommend'], ['permitted', 'Permit'], ['prohibited', 'Prohibit']];
  const dl = node('dl', null, 'ws1-rules');
  for (const [id, label] of effects) {
    const rules = authoring.rules.filter(rule => rule.obligation === id);
    const div = node('div');
    div.append(node('dt', label), node('dd', rules.length ? rules.map(rule => subject(rule) + ' (' + rule.kind + (scope(rule) ? '; ' + scope(rule) : '') + ')').join(' · ') : '—'));
    dl.append(div);
  }
  const mcp = node('div'); mcp.append(node('dt', 'MCP'), node('dd', authoring.mcp)); dl.append(mcp);
  const base = node('div'); base.append(node('dt', 'Imported starting policy'), node('dd', authoring.base ? 'yes' : 'none')); dl.append(base);
  replace(host, [dl, hint('A readout of the draft; edit rules in the panel below.')]);
}

// ---------- place summaries (complementary to the terse list line, B4) ----------
export function placeSummary(id, ctx) {
  const { draft, data } = ctx;
  if (id === 'organization') return [draft.organization || 'Organization not named yet', draft.organizationId ? 'short ID ' + draft.organizationId : 'no short ID', draft.accountable ? 'accountable: ' + draft.accountable : 'accountable person not named', draft.clients.map(id => clientName(ctx, id)).join(', ') || 'no CLI targets'].join(' · ');
  if (id === 'versions') return versionUnavailable(draft.versions, data, draft.versionInputs) ? 'The pinned version set is not installed on this host.' : Object.keys(draft.versions).length ? 'Pinned in this draft: ' + Object.entries(draft.versions).map(([n, v]) => n + ' ' + v).join(' · ') + (draft.versionSet ? ' (' + draft.versionSet + ')' : '') : 'No versions pinned yet.';
  if (id === 'admin-catalog') { const { whole, limited } = wholeSources(ctx); const items = draft.items.map(i => data.items.find(x => x.id === i)).filter(Boolean); return 'For members to choose from: ' + (whole.length ? 'whole sources ' + whole.join(', ') : 'no whole source approved') + (limited.length ? '; has rules with limits: ' + limited.join(', ') + ' — ' + LIMITS_NOTE.replace(/\.$/, '') : '') + '; ' + (items.length ? items.map(x => x.title).join(', ') : 'no Catalog items') + '.'; }   // r3 R1
  if (id === 'own') { const own = [draft.source ? 'source reference ' + draft.source : null, ...ownNames(draft).map(n => n + ' (recorded)'), ...fileNames(draft)].filter(Boolean); return own.length ? own.join(' · ') : 'Nothing recorded yet.'; }
  if (id === 'catalog') { const items = selectedItems(ctx); return items.length ? 'Added for every Tool: ' + items.map(i => i.title + ' (' + i.frameworkName + ')').join(', ') + '. Each Tool receives those its permission allows; base members are chosen in Tools and bases.' : 'Nothing added yet. Base members are chosen in Tools and bases.'; }
  return '';
}

// ---------- seat bar (W03 renderSeat, revision 2: Tools by name; two narrow lines) ----------
export function renderSeat(host, { role, roleLabel, project, ctx }) {
  const line1 = [['Role', roleLabel]], line2 = [['Project folder', project ?? 'No project folder configured']];
  const { status, destination, identity } = managedWorkspace();
  if (role !== 'individual') {
    if (status === 'signed-out') line1.push(['Team', 'Signed out of the team']);
    else if (managedMode()) {
      line1.push(['Team', destination ? 'Team policy from GitHub: ' + destination.repository + ' · ' + destination.baseBranch : 'Team policy source: waiting for a trusted source']);
      if (role === 'enterprise' && ctx.published) line1.push(['Policy', publisherFacts(ctx.published.publisher, ctx.published.revision).rows.map(([l, v]) => l + ' ' + v).join(' · ')]);
      if (identity?.login) line1.push(['Account', identity.login]);
    } else {
      // r3 R11: before a selection, say none is open; a local revision in the original's label, shortened visibly.
      if (role === 'admin') line1.push(['Team', 'Local organization selection']);
      else if (!ctx.published) line1.push(['Team', 'No team selection is open in this browser']);
      else {
        line1.push(['Team', 'Local organization selection · ' + (ctx.published.origin === 'shared locally' ? 'shared in this browser' : 'opened from a file')]);
        line1.push(['Local revision', shortRevision(ctx.published.revision), ctx.published.revision]);
      }
    }
  }
  if (status !== 'signed-out') {
    if (role !== 'admin') line2.push(['Scope', ctx.draft.scope === 'user' ? 'User · across projects' : 'Project folder']);
    const tools = chosenClients(ctx).map(client => client.name);
    if (role !== 'admin') line2.push(['Tools', tools.join(', ') || 'none']);
    const pin = ctx.fullData.catalogPin?.commit;
    if (pin) line2.push(['Catalog data', short(pin) + ' (host default)' + (role === 'individual' && ctx.draft.versionInputs?.catalog?.commit ? ' · pinned in this setup: ' + short(ctx.draft.versionInputs.catalog.commit) : '')]);
  }
  const make = (parts, cls) => {
    const list = node('dl', null, 'w3-seat-list ' + cls);
    for (const [label, value, full] of parts) {
      const div = node('div'); div.dataset.field = label;
      const dd = node('dd', label === 'Project folder' ? value.split(/[\\/]/).filter(Boolean).at(-1) ?? value : value);
      if (label === 'Project folder') { dd.title = value; dd.setAttribute('aria-label', value); dd.dataset.full = value; }
      if (full) { dd.title = full; dd.setAttribute('aria-label', label + ' ' + full); }
      if (!dd.title) dd.title = dd.textContent;                                       // r4 C10: a cut value keeps its full text in the title
      div.append(node('dt', label), dd); list.append(div);
    }
    return list;
  };
  const wrap = node('div'); wrap.append(make(line1, 'ws1-seat-1'), make(line2, 'ws1-seat-2'));
  if (host.textContent !== wrap.textContent || [...host.querySelectorAll('dd')].map(d => d.title).join() !== [...wrap.querySelectorAll('dd')].map(d => d.title).join()) host.replaceChildren(...wrap.children);
}

// ---------- Preview and install lines (W03 projectLine and scopeLine, renamed) ----------
export function projectLine(ctx) {
  const { role, draft, data, published } = ctx;
  if (data.hostMode !== 'read-only') return 'This host checks the Catalog selection only; it prepares no project changes.';
  if (role === 'enterprise' && signedOut()) return 'Prepare waits: signed out of the team · sign in under Team access.';
  if (role === 'enterprise' && !published?.source?.commitSha) {
    if (managedMode()) return 'Prepare waits for the team policy to be read · see Your setup.';
    if (!published) return 'Prepare needs the managed team policy; no team selection is open.';
    return 'Prepare needs the managed team policy; this selection was ' + (published.origin === 'shared locally' ? 'shared in this browser.' : 'opened from a file.');
  }
  const state = (ctx.projectState ?? PROJECT_WORDS.notAsked) + '.';   // r3 R4: the same words as the list line
  if (!draft.clients.length) return 'Preview, Prepare and native loading need a CLI target; installed files need only the folder confirmed. ' + state;
  return 'Preview and Prepare when you ask. ' + state;
}
export function scopeLine(ctx) {
  if (ctx.data.hostMode !== 'read-only' || (ctx.role === 'enterprise' && !ctx.published?.source?.commitSha)) return '';
  const n = ctx.draft.items.filter(id => ctx.data.items.some(item => item.id === id)).length;
  return '“Preview plan for each CLI” sends the added Catalog items (' + n + ') for all CLI targets in one request. Each Tool’s base members join when you prepare that Tool.';
}
export function toolReasons(out, { ctx }) {
  if (out.guideReason) out.guideReason.textContent = ctx.draft.guides === 'excluded' ? 'Left out by you. Tick to include.' : ctx.draft.guides === 'included' ? 'Included; untick to leave out.'
    : 'This setup has no Guides value: Draft selections show Guides omitted although this box is ticked. Untick and tick again to include them.';   // r3 F4
  if (out.recipeReason) out.recipeReason.textContent = offeredToolRecipes(ctx.data, ctx.draft.clients).length ? 'Every recipe offered for your CLI targets starts selected; untick one to leave it out.' : '';
}
export function offeredToolsLine(ctx) {
  if (ctx.role !== 'enterprise' || selectionCondition(ctx) || !ctx.published) return '';
  return 'Your team selection (' + revisionWords(ctx.published) + ') offers these CLI targets: ' + (ctx.data.clients.map(client => client.name).join(', ') || 'none') + '.';
}
export function excludedLine(ctx) {
  if (ctx.role !== 'enterprise' || !ctx.published?.source || selectionCondition(ctx)) return '';
  const n = ctx.published.selection.excludedItems?.length ?? 0;
  return n ? 'Excluded by your team policy: ' + plural(n, 'Catalog choice', 'Catalog choices') + ' · see Team policy on Your setup.' : '';
}
export function sameBase(ctx, clientNameText) {
  const client = ctx.data.clients.find(c => c.name === clientNameText);
  if (!client || !ctx.draft.bases[client.id]) return '';
  const others = chosenClients(ctx).filter(c => c.id !== client.id && ctx.draft.bases[c.id] === ctx.draft.bases[client.id]).map(c => c.name);
  return others.length ? 'Same base as ' + others.join(', ') : '';
}
export function evidenceSubjects(ctx) {
  const ids = [...new Set([...ctx.draft.items, ...Object.values(ctx.draft.baseItems).flat()])];
  return { items: ids.map(id => ctx.data.items.find(item => item.id === id)).filter(Boolean), missing: ids.filter(id => !ctx.data.items.some(item => item.id === id)).length,
    roleOf: id => Object.entries(ctx.draft.baseItems).filter(([, list]) => list.includes(id)).map(([c]) => clientName(ctx, c)),
    own: [...fileNames(ctx.draft), ctx.draft.source ? 'source reference' : null].filter(Boolean) };
}
export function findingNotes(ctx) { return exportFindingNotes(ctx.draft.items, ctx.workspace).length; }
function replace(host, children) {
  const probe = node('div'); probe.append(...children.map(child => child.cloneNode(true)));
  if (host.textContent !== probe.textContent || host.childElementCount !== probe.childElementCount) host.replaceChildren(...children);
}
