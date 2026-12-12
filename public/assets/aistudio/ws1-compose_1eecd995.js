// WS1 — composition of every place from the original panels (design/04-interiors.md, design/places.mjs).
// Parent: replays/W03-r3/site/approved/w03-compose.js (helpers, units, detaches, moves, copy map); W01 r3 w01-arrange.js
// (the Review-and-approve slot move); W02 r3 interiors.js (evidence subject buttons, pick()).
// Every control a person uses is an original panel's. W03 writes no saved state here and sends no request of its own.
// Parts: whole original steps rendered by the original renderJourney into a region that is connected to the page,
// exported panels called directly under the condition journey.js applies (cited), the two lifts, and W03 readouts.
// Panels are always rendered into connected regions (rule from review B1: tool-setup.js:178 drops results whose host
// is not connected; catalog.js:162/211, journey.js:234 and reports.js:109/119 check isConnected too).
import { renderJourney } from '/approved/journey.js';
import { hint, link, node, section } from '/approved/dom.js';
import { managedMode, managedWorkspace } from '/approved/managed-policy.js';
import { versionUnavailable } from '/approved/versions.js';
import { pinnedInputs } from '/approved/catalog-sets.js';
import { renderCatalog, verifyCatalogDocument } from '/approved/catalog.js';
import { recipeDocuments } from '/approved/tool-documents.js';
import { planPreview } from '/approved/plan-preview.js';
import { renderPolicyAuthoring, renderPolicyImport, sourceMenu } from '/approved/policy-authoring.js';
import { recordCheck } from '/approved/record-check.js';
import { sourceFiles } from '/approved/source-files.js';
import { ownSources } from '/approved/own-sources.js';
import { authoredChanges } from '/approved/installed-changes.js';
import { renderToolSetup } from '/approved/tool-setup.js';
import { setupInputsPanel } from '/approved/setup-inputs.js';
import { repositoryScan } from '/approved/repository-scan.js';
import { renderScan } from '/approved/scan.js';
import { maintenancePanel } from '/approved/installed-maintenance.js';
import { surfaceHandoff } from '/approved/surface-handoff.js';
import { projectBatch } from '/approved/project-batch.js';
import { planInputs } from '/approved/input-identities.js';
import { teamEntry } from '/approved/team-entry.js';
import { guidedSetup } from '/approved/guided-setup.js';
import { readStored } from '/approved/dom.js';

// ---------- helpers ----------
const headingOf = el => (el.matches?.('details') ? el.querySelector(':scope > summary')?.textContent
  : el.querySelector?.(':scope > h3')?.textContent) ?? '';
// WS2 r12 (owner, 12 Dec): a fold marked `remember` keeps its open or closed state for this page visit, so a write that
// re-renders the place (api.refresh(): Pin, Choose version set, Open a saved reference) does not close what the person
// opened. Keyed by role, place and region; memory only, nothing stored.
const foldMemory = new Map();
let placeKey = '';
// Called by the shell just before it replaces the pane, so a fold toggled a moment before a write is remembered too
// (the toggle event is queued and can arrive after the re-render).
export function rememberFolds(root) {
  for (const details of root.querySelectorAll('details[data-ws2-remember]')) foldMemory.set(details.dataset.ws2Remember, details.open);
}

function infoHint(id, label, message, signal) {
  const wrap = node('span', null, 'ws2-info');
  const button = node('button', null, 'ws2-info-button');
  const popup = node('span', message, 'ws2-info-popover');
  popup.id = 'ws2-info-' + id;
  popup.setAttribute('popover', 'auto');
  button.type = 'button';
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-describedby', popup.id);
  button.setAttribute('popovertarget', popup.id);
  wrap.append(button, popup);

  const viewport = window.visualViewport;
  const isOpen = () => popup.matches(':popover-open');
  const position = () => {
    if (!isOpen()) return;
    const edge = 8;
    const left = viewport?.offsetLeft ?? 0;
    const top = viewport?.offsetTop ?? 0;
    const width = viewport?.width ?? document.documentElement.clientWidth;
    const height = viewport?.height ?? window.innerHeight;
    popup.style.setProperty('--ws2-info-width', width + 'px');
    popup.style.maxHeight = Math.max(0, height - 2 * edge) + 'px';
    const anchor = button.getBoundingClientRect();
    const { width: popupWidth, height: popupHeight } = popup.getBoundingClientRect();
    const below = anchor.bottom;
    const above = anchor.top - popupHeight;
    const y = below + popupHeight > top + height - edge && above >= top + edge ? above : below;
    popup.style.left = Math.max(left + edge, Math.min(anchor.left, left + width - popupWidth - edge)) + 'px';
    popup.style.top = Math.max(top + edge, Math.min(y, top + height - popupHeight - edge)) + 'px';
  };

  let hovering = false, held = false;
  let closeTimer;
  const cancelClose = () => clearTimeout(closeTimer);
  const canDismiss = () => !hovering && !held && !button.matches(':focus-visible');
  const show = () => {
    if (!isOpen()) popup.showPopover({ source: button });
    position();
  };
  const hide = () => { if (isOpen()) popup.hidePopover(); };
  const enter = event => {
    if (event.pointerType === 'touch') return;
    cancelClose();
    hovering = true;
    if (event.currentTarget === button) show();
  };
  const leave = event => {
    if (event.pointerType === 'touch') return;
    hovering = false;
    if (!canDismiss() || !isOpen()) return;
    cancelClose();
    // Give the pointer time to cross the gap on a diagonal.
    closeTimer = setTimeout(() => { if (canDismiss()) hide(); }, 400);
  };
  for (const target of [button, popup]) {
    target.addEventListener('pointerenter', enter, { signal });
    target.addEventListener('pointerleave', leave, { signal });
  }
  signal.addEventListener('abort', cancelClose, { once: true });
  button.addEventListener('focus', () => { if (button.matches(':focus-visible')) show(); });
  button.addEventListener('blur', () => { if (!held && !hovering) hide(); });
  button.addEventListener('click', event => {
    event.preventDefault();
    held = !isOpen();
    if (held) show();
    else hide();
  });
  popup.addEventListener('beforetoggle', event => {
    const opening = event.newState === 'open';
    button.setAttribute('aria-expanded', String(opening));
    if (!opening) {
      held = false;
      cancelClose();
    }
  });
  window.addEventListener('scroll', position, { capture: true, passive: true, signal });
  window.addEventListener('resize', position, { signal });
  viewport?.addEventListener('resize', position, { signal });
  viewport?.addEventListener('scroll', position, { signal });
  return wrap;
}

// Keep the original implicit label and input together, with the hint as a sibling.
function fieldHint(field, info) {
  const row = node('div', null, 'ws2-info-field');
  field.before(row);
  row.append(field, info);
}

export function region(host, id, label, { note, narrow, fold, open = false, remember = false } = {}) {
  // A div with role=region, not a <section>: panels and checks look for their own <section> by heading, and a wrapping
  // section would be matched as well (original map locators use section filters).
  // `narrow: 'after'` (r3, F6): on narrow screens this readout region is shown after the place's controls.
  // WS2 `fold`: the region's label is the summary of a <details> holding its note and body (progressive disclosure: one
  // click away, every control still mounted and connected, so late appends and the panels' isConnected checks hold).
  const box = node('div', null, 'w3-region');
  box.setAttribute('role', 'region');
  box.dataset.region = id;
  if (narrow) box.dataset.narrow = narrow;
  if (narrow === 'after') narrowAfter.add(box);
  box.setAttribute('aria-label', label);
  const head = node(fold ? 'span' : 'p', label, 'w3-region-label');   // a summary holds phrasing content only
  head.id = 'w3-region-' + id;
  const body = node('div', null, 'w3-region-body');
  if (fold) {
    const details = node('details', null, 'ws2-fold');
    details.dataset.ws2Fold = id;
    const memoryKey = placeKey + ':' + id;
    details.open = remember && foldMemory.has(memoryKey) ? foldMemory.get(memoryKey) : open;
    if (remember) {
      details.dataset.ws2Remember = memoryKey;
      details.addEventListener('toggle', () => foldMemory.set(memoryKey, details.open));
    }
    const summary = node('summary', null, 'ws2-fold-summary');
    summary.append(head);
    details.append(summary);
    if (note) details.append(node('p', note, 'w3-region-note'));
    details.append(body);
    box.append(details);
  } else {
    box.append(head);
    if (note) box.append(node('p', note, 'w3-region-note'));
    box.append(body);
  }
  host.append(box);
  box.body = body;
  return box;
}
// Build (r2): a `narrow: 'after'` region is moved, as a whole WS1 node, to the end of the pane on narrow screens and back
// to its own place on wide ones, so reading order, focus order and visual order agree (a CSS `order` left the "On this
// setup" buttons and Change links first in focus order but last on screen). Only WS1's own region nodes move.
const narrowMQ = matchMedia('(max-width:700px)');
const narrowAfter = new Set();
export function placeNarrow() {
  for (const box of narrowAfter) {
    if (!box.isConnected) { narrowAfter.delete(box); continue; }
    const pane = box.parentElement;
    if (!pane || pane.id !== 'ix-pane' && !box.ws1Anchor) continue;
    if (!box.ws1Anchor) { box.ws1Anchor = document.createComment('ws1 region place'); box.before(box.ws1Anchor); }
    if (narrowMQ.matches) { if (box.ws1Anchor.parentElement?.id === 'ix-pane') box.ws1Anchor.parentElement.append(box); }
    else if (box.ws1Anchor.isConnected) box.ws1Anchor.after(box);
  }
}
narrowMQ.addEventListener('change', placeNarrow);
// r3 (F10): shorter regions sit side by side on wide screens. The regions move as whole nodes into one wrapper, in
// reading order; nothing inside them moves, and on narrow screens the wrapper is a single column.
function pair(...regions) {
  const present = regions.filter(Boolean);
  if (present.length < 2) return null;
  const box = node('div', null, 'w3-pair');
  present[0].before(box);
  box.append(...present);
  return box;
}
// r3 (F10): two or more whole sections of one region side by side on wide screens (a W03 div around them, in order).
function side(body, matcher) {
  const els = [...body.children].filter(el => matcher(headingOf(el), el));
  if (els.length < 2) return null;
  const box = node('div', null, 'w3-side');
  els[0].before(box);
  box.append(...els);
  return box;
}
// Moves the top-level children of `from` whose heading matches into `to` (same turn, nodes keep their listeners).
function take(from, matcher) {
  return [...from.children].filter(el => matcher(headingOf(el), el));
}
// Late appends: every unit is rendered into a region body that stays connected and visible, so any node a panel
// appends to its host later lands in that visible region (never in a detached or hidden node).
const readOnly = api => api.data.hostMode === 'read-only';
const selectedItems = api => api.draft.items.map(id => api.data.items.find(item => item.id === id)).filter(Boolean); // journey.js:298
const chosenClients = api => api.data.clients.filter(client => api.draft.clients.includes(client.id));            // journey.js:299
const notice = api => section('Version set unavailable', hint('This draft refers to a version set that is not installed.'),
  link('Choose installed versions', api.route('versions')));                                                       // journey.js:379-380 wording
const adminVersionBlocked = api => api.role === 'admin' && versionUnavailable(api.draft.versions, api.data, api.draft.versionInputs);
const individualPins = (host, api) => {                                                                             // journey.js:384-385
  if (api.role !== 'individual' || !versionUnavailable(api.draft.versions, api.data, api.draft.versionInputs)) return;
  const pins = pinnedInputs(api);
  if (pins) host.append(pins);
};

// WS2: the approved source menu (policy-authoring.js:229-249) regrouped by each source's Catalog category, in the
// Catalog's own category words (catalog.js:9-15). Node moves only: every original checkbox label keeps its listener, its
// text and its saved rule; the two original legends are replaced by one fieldset per category present. A source whose
// category the data does not state is listed as such, never guessed.
const CATEGORY_WORDS = [['workflow-framework', 'Workflow frameworks'], ['domain-skills', 'Domain skills'], ['guidance', 'Guidance'], ['ai-setup', 'AI setups']];
function groupSourceMenu(menuSection, data) {
  const fieldsets = [...menuSection.children].filter(el => el.matches('fieldset'));
  if (!fieldsets.length) return;
  const byName = new Map();
  for (const framework of data.frameworks) if (!byName.has(framework.name)) byName.set(framework.name, framework);
  const groups = new Map([...CATEGORY_WORDS.map(([key]) => [key, []]), ['unknown', []]]);
  for (const label of fieldsets.flatMap(set => [...set.querySelectorAll(':scope > label')])) {
    const name = label.textContent.trim().replace(/ · all members$/, '');
    const category = byName.get(name)?.category;
    groups.get(groups.has(category) && category !== 'unknown' ? category : 'unknown').push(label);
  }
  const made = [];
  for (const [key, labels] of groups) {
    if (!labels.length) continue;
    const set = node('fieldset', null, 'ix-stack ws2-source-group');
    set.dataset.category = key;
    const word = CATEGORY_WORDS.find(([k]) => k === key)?.[1] ?? 'Category not stated in the Catalog data';
    set.append(node('legend', word + ' (' + labels.length + ')'), ...labels);
    made.push(set);
  }
  fieldsets[0].before(...made);
  for (const set of fieldsets) set.remove();                          // emptied; their labels moved above
}

// ---------- places ----------
// W02 r3 interiors.js pick(): a proxy sets the original select and dispatches input then change, as a person's choice does.
function pick(select, value) {
  if (select.value === value) return;
  select.value = value;
  select.dispatchEvent(new Event('input', { bubbles: true }));
  select.dispatchEvent(new Event('change', { bubbles: true }));
}
const fieldSelect = (scope, label) => [...scope.querySelectorAll('label.ix-field')].find(item => item.firstElementChild?.textContent === label)?.querySelector('select');
// Readout hosts the shell draws into (start.js draw()).
const readout = (host, cls) => { const el = node('div', null, 'ws1-readout ' + (cls ?? '')); host.append(el); return el; };

// apiFor(step) returns the api with viewState keyed to the original step id (start.js:168).
export function renderPlace(host, role, place, apiFor, extras = {}) {
  const api = apiFor(null);
  const observers = [];
  api.signal.addEventListener('abort', () => observers.forEach(o => o.disconnect()), { once: true });
  // Gate 1 — signed out: Team access only, every place and utility (journey.js:374-377; start.js:200).
  if (managedWorkspace().status === 'signed-out') { host.append(teamEntry(apiFor('start'))); return { gated: 'signed-out' }; }
  const out = { regions: {} };
  placeKey = role + ':' + place;
  const R = (id, label, opts) => (out.regions[id] = region(host, id, label, opts));
  switch (role + ':' + place) {
    // ===== Enterprise User and Individual User =====
    case 'enterprise:record': {
      // r3 R19: the start step (Team policy) is its own place; the home keeps the sheet, the member's condition (R15) and
      // the lifted Workspace context and Guided setup (guidedSetup, journey.js:396; no request at mount).
      out.memberCondition = readout(host, 'ws1-line ws1-member-condition');
      narrowAfter.add(out.memberCondition);                                // after the controls on narrow screens (P7)
      const sheet = R('sheet', 'Your setup, per Tool');
      out.sheetHost = sheet.body;
      const context = R('context', 'Workspace context (as read when this place opened)', { fold: true });   // WS2: folded
      context.body.append(...guidedSetup(apiFor('start')));
      return out;
    }
    case 'enterprise:team': {
      const unit = R('unit', 'Team policy');
      unit.id = 'ws1-team';
      renderJourney(unit.body, 'start', apiFor('start'));                  // journey.js:386-391 (conditions travel with it)
      for (const el of take(unit.body, h => h === 'Workspace context' || h === 'Guided setup')) el.remove();   // lifted to the home; inert
      const inputs = R('inputs', 'Inputs this policy uses', { fold: true });   // WS2: folded
      for (const el of take(unit.body, h => ['Catalog data for the published policy', 'Code and data provenance', 'Format support'].includes(h))) inputs.body.append(el);
      if (!inputs.body.childElementCount) inputs.hidden = true;
      out.teamPolicy = unit.body;
      return out;
    }
    case 'individual:record': {
      const sheet = R('sheet', 'Your setup, per Tool');
      out.sheetHost = sheet.body;
      // WS2: Begin is a fold, open while the setup is empty (start.js decides at mount); inputs and context are folded.
      const unit = R('unit', 'Begin: first task, a Profile or a saved setup', { fold: true, open: true });
      unit.id = 'ws1-begin';
      renderJourney(unit.body, 'start', apiFor('start'));                  // journey.js:392-395
      const inputs = R('inputs', 'Inputs this setup uses', { fold: true });
      const context = R('context', 'Workspace context (as read when this place opened)', { fold: true });
      {
        for (const el of take(unit.body, h => ['Catalog data on this host', 'Format support', 'Saved versions', 'Saved versions · unavailable here'].includes(h))) inputs.body.append(el);
        for (const el of take(unit.body, h => h === 'Workspace context' || h === 'Guided setup')) context.body.append(el);
        const first = unit.body.querySelector('label.ix-field input');
        if (first) first.id = 'ws1-first-task';
      }
      if (!inputs.body.childElementCount) inputs.hidden = true;
      pair(inputs, context);
      out.homeOrder = { sheet, unit };
      return out;
    }
    case 'enterprise:targets': case 'individual:targets': {
      out.offeredLine = readout(host, 'ws1-line ws1-after-narrow');
      narrowAfter.add(out.offeredLine);
      const list = R('tools', 'Tools and a base for each Tool', { note: 'Changes your draft in this browser only. “Check framework fit” asks Catalog; nothing is written.' });
      renderJourney(list.body, 'clients', apiFor('clients'));              // journey.js:408-409
      list.body.classList.add('w3-targets');
      // Node move (F13; parent w03-compose.js:128-143): each "<Tool> framework" field and its fit box into a card.
      const cards = () => {
        const setup = [...list.body.children].find(el => headingOf(el) === 'Choose a starting framework');
        if (!setup) return;
        for (const fieldNode of [...setup.children].filter(el => el.matches('label.ix-field') && / framework$/.test(el.firstElementChild?.textContent ?? ''))) {
          const box = fieldNode.nextElementSibling;
          if (!box?.matches('div.ix-stack')) continue;
          const card = node('div', null, 'w3-base-card');
          card.dataset.w3 = 'card';
          card.dataset.tool = fieldNode.firstElementChild.textContent.replace(/ framework$/, '');
          const same = node('p', '', 'ws1-same-base'); same.dataset.w3 = 'same';
          fieldNode.before(card);
          card.append(fieldNode, same, box);
        }
      };
      cards();
      const cardObserver = new MutationObserver(records => { if (records.some(r => [...r.addedNodes].some(n => n.nodeType === 1 && !n.dataset?.w3))) cards(); });
      cardObserver.observe(list.body, { childList: true, subtree: true });
      observers.push(cardObserver);
      out.sameBaseScope = list.body;
      out.fitScope = list.body;
      if (role === 'individual') {
        // r3 R16: a frame control before the map (not in the map) that moves focus past it.
        const skip = node('button', 'Skip the setup map', 'ws1-skip-map'); skip.type = 'button';
        host.append(skip);
        const map = R('map', 'Setup map'); out.mapHost = map.body;
        const after = node('span', '', 'ws1-after-map'); after.tabIndex = -1; after.setAttribute('aria-label', 'After the setup map');
        host.append(after);
        skip.addEventListener('click', () => after.focus());
      }
      return out;
    }
    case 'enterprise:catalog': case 'individual:catalog': {
      const apiC = apiFor('content');
      const head = R('summary', 'Added for every Tool');
      out.placeSummary = { id: 'catalog', host: readout(head.body) };
      out.attentionHost = readout(head.body, 'ws1-attn');
      out.excludedLine = readout(head.body, 'ws1-line');
      const browse = R('browse', 'Browse the Catalog', { note: 'Changes your draft in this browser only.' });
      individualPins(browse.body, apiC);
      const panel = section('Select from Catalog');                     // journey.js:411-413
      browse.body.append(panel);
      renderCatalog(panel, apiC);
      if (readOnly(apiC)) panel.append(verifyCatalogDocument(apiC));      // journey.js:414-415 (in the same section, as the original)
      return out;
    }
    case 'enterprise:own': case 'individual:own': {
      const apiC = apiFor('content');
      const head = R('summary', 'What you have recorded', { narrow: 'after', note: 'Recorded for review and kept in the setup file. Prepare project files covers selected Catalog files, not these; no Scan evidence is read for them here — scan your folder under Evidence.' });
      out.placeSummary = { id: 'own', host: readout(head.body) };
      individualPins(head.body, apiC);
      const files = R('files', 'Source and supporting files', { note: 'Changes your draft in this browser only.' });
      sourceFiles(files.body, apiC);                                    // journey.js:424 (always)
      const sources = R('sources', 'Recorded sources', { note: 'Reads the folder you name; nothing is written.' });
      sources.body.append(ownSources(apiC));                            // journey.js:425 (always)
      if (readOnly(apiC)) { const check = R('check', 'Check a content record', { fold: true, note: 'Asks Catalog; nothing is written.' }); check.body.append(recordCheck(apiC)); } // journey.js:421
      if (role === 'individual' && readOnly(apiC)) {                     // N4: authoredChanges is homed in Preview and install
        const authored = R('authored', 'Changes authored in a project folder');
        authored.body.append(hint('Changes you author in a folder of this project are installed, updated or removed only after a Core review, in Preview and install.'),
          link('Open Preview and install › Installed now', apiC.route('preview'), 'w3-cross'));
      }
      return out;
    }
    case 'enterprise:tool-setup': case 'individual:tool-setup': {
      const apiT = apiFor('tools');
      const pre = R('preselected', 'Preselected for you', { note: 'Changes your draft in this browser only.' });
      out.preselected = pre.body;
      const main = R('setup', 'Instructions and Tool Setup', { note: 'Instructions change your draft; Preview setup asks Catalog and writes nothing.' });
      individualPins(main.body, apiT);
      renderToolSetup(main.body, apiT);                                  // journey.js:443 (host stays connected; tool-setup.js:178)
      let settings = null;
      if (readOnly(apiT)) {                                             // journey.js:444-445
        settings = R('inputs', 'Settings entered once', { note: 'Changes your draft in this browser only.' });
        settings.body.append(setupInputsPanel(apiT, selectedItems(apiT), chosenClients(apiT)));
      }
      // Moves (parent W03 B5): "Include AIH Guides" and the "Pick tools" fieldset to "Preselected for you".
      const guides = [...main.body.children].find(el => headingOf(el) === 'Guides and supporting instructions');
      const guide = guides && [...guides.children].find(el => el.matches('label.ix-check') && el.textContent.trim() === 'Include AIH Guides');
      if (guide) { pre.body.append(guide); out.guideReason = node('p', '', 'w3-reason'); pre.body.append(out.guideReason); }
      const setup = [...main.body.children].find(el => headingOf(el) === 'Tool Setup');
      const choices = setup && [...setup.children].find(el => el.matches('fieldset') && el.querySelector(':scope > legend')?.textContent === 'Pick tools');
      if (choices) { pre.body.append(choices); out.recipeReason = node('p', '', 'w3-reason'); pre.body.append(out.recipeReason); }
      const folder = R('folder', 'Reset and undo · read when you ask', { fold: true, note: '“Check installed files” reads Core’s inventory for this project; resetting the draft never changes it.' });
      for (const el of take(main.body, h => h === 'Reset and undo')) folder.body.append(el);
      if (!folder.body.childElementCount) folder.hidden = true;
      pair(settings, folder);
      return out;
    }
    case 'enterprise:evidence': case 'individual:evidence': case 'admin:evidence': {
      const apiS = apiFor(role === 'admin' ? 'scan' : 'self-scan');
      if (adminVersionBlocked(apiS)) { host.append(notice(apiS)); return { gated: 'version' }; }
      individualPins(host, apiS);
      const setupR = R('setup', 'On this setup', { narrow: 'after', note: 'Each button reads that item’s Scan evidence below, as choosing it and pressing “Read Scan evidence” does.' });
      const readR = R('read', 'Evidence for one item', { note: 'Reads Scan evidence; nothing is written.' });
      const scanR = R('scan', 'Scan your material', { note: 'Runs the scanner on this computer and stores evidence files; installs nothing.' });
      renderScan(readR.body, apiS);                                      // journey.js:448
      if (apiS.data.repositoryScanAvailable) repositoryScan(scanR.body, apiS); // journey.js:447
      else scanR.body.append(hint(apiS.data.gaps.selfScan ?? 'This host reads supplied evidence only.'));
      const coverage = take(scanR.body, h => h === 'Find missing Scan coverage');
      if (coverage.length) { const cov = R('coverage', 'Coverage', { fold: true }); for (const el of coverage) cov.body.append(el); }
      // The one re-rendered control kind (parent W02 r3 subjectPlates): buttons that drive the original select and Read.
      out.subjectHost = setupR.body;
      out.subjectDrive = id => {
        const select = fieldSelect(readR.body, 'Evidence subject');
        const read = [...readR.body.querySelectorAll('button')].find(button => button.textContent === 'Read Scan evidence');
        if (!select) return;
        pick(select, id);
        if (read && !read.disabled) read.click();
        read?.focus();
      };
      return out;
    }
    case 'enterprise:project': case 'individual:project': {
      const apiP = apiFor('preview');
      out.conditionLine = readout(host, 'ws1-line ws1-condition');                // one condition line per view (F15)
      const head = R('folder', 'This project folder');
      const slot = R('slot', 'Review and approve', { note: 'Writes to the project folder only after your approval.' });
      // r3 R9: one summary here (the original's Draft selections) and a link to the home sheet; named for what it does.
      const change = R('install', 'Ask Core: preview and prepare', { note: 'Asks Core; nothing is written until you approve.' });
      const toSheet = node('p', null, 'w3-region-note');
      toSheet.append(document.createTextNode('Your choices per Tool, with their reasons: '), link('Your setup, per Tool', apiP.route('record'), 'w3-cross'));
      out.scopeLine = node('p', '', 'w3-region-note w3-scope');
      const unit = node('div', null, 'ws1-unit');
      change.body.append(toSheet, out.scopeLine, unit);
      const batch = R('batch', 'Other project folders', { fold: true, note: 'Writes to several project folders only after your approval.' });
      const installed = R('installed', 'Installed now: check, update, remove');   // r3 R22
      out.notAsked = node('p', 'Not asked in this visit until you press a check below.', 'w3-region-note ws1-not-asked');
      installed.body.append(out.notAsked);
      const more = R('more', 'Simulated example', { fold: true });   // WS2 r2: named for what it holds (was "More")
      renderJourney(unit, 'preview', apiP);                               // journey.js:453-458
      // Detach (inert, parent W03 §2.7): portability panels mounted in Reuse this setup.
      for (const el of take(unit, h => ['Continue on another surface', 'Plan inputs'].includes(h))) el.remove();
      for (const el of take(unit, (h, el) => h === 'Apply to several projects' || h === 'Workspace declaration' || (el.matches('details') && !el.childElementCount))) batch.body.append(el);
      for (const el of take(unit, h => ['Installed files and ownership', 'Native client loading', 'Updates, suggestions and kept choices', 'Authored changes from your folder'].includes(h))) installed.body.append(el);
      for (const el of take(unit, h => h === 'Open a simulated example')) more.body.append(el);
      const draftSel = [...unit.children].find(el => headingOf(el) === 'Draft selections');
      if (draftSel) draftSel.querySelector(':scope > h3')?.after(node('p', 'As drawn when this place opened.', 'w3-region-note'));
      const prepare = [...unit.children].find(el => ['Prepare project files', 'Apply organization setup'].includes(headingOf(el)));
      if (prepare) {
        const info = prepare.querySelector(':scope > h3 + div');
        const target = [...prepare.children].find(el => el.matches('label.ix-field') && el.firstElementChild?.textContent === 'CLI target');
        const confirm = [...prepare.children].find(el => el.matches('label.ix-check') && el.textContent.trim() === 'Use this project folder');
        if (info && target && confirm) {
          head.body.append(info, target, confirm);
          head.body.append(node('p', 'Leaving this place cancels a prepared review. Results here are not kept between visits.', 'w3-region-note'));
        }
        // Review-and-approve slot (parent W01 r3 w01-arrange.js): the Prepare section's status line and review output.
        // project-review.js:190-194 appends them last; reviewedChange writes into them by reference.
        const output = prepare.lastElementChild, status = output?.previousElementSibling;
        if (status?.matches('[role=status]')) {
          out.preparing = node('p', '', 'ws1-preparing');
          out.preparing.setAttribute('role', 'status');
          out.preparing.tabIndex = -1;
          slot.body.append(node('p', 'Nothing is prepared. Prepare under “Ask Core: preview and prepare”, or review a removal or update under “Installed now”; the review opens here.', 'w3-region-note ws1-slot-empty'), out.preparing, status, output);
          out.statusLine = status;
        }
      }
      if (role === 'enterprise' && readOnly(apiP) && !apiP.published?.source?.commitSha) installed.body.append(maintenancePanel(apiP)); // journey.js:466
      if (installed.body.childElementCount < 2) installed.hidden = true;
      if (!slot.body.childElementCount) slot.hidden = true;
      if (!head.body.childElementCount) head.hidden = true;
      if (!batch.body.childElementCount) batch.hidden = true;
      if (!more.body.childElementCount) more.hidden = true;
      out.preview = unit;
      out.prepareSection = prepare ?? null;                                // r4 C1: the Prepare project files section (its status moved to the slot)
      out.installedHost = installed.body;
      return out;
    }
    case 'enterprise:reuse': case 'individual:reuse': {
      const apiF = apiFor('files');
      const receipt = R('receipt', 'What the setup file holds');
      out.receiptHost = readout(receipt.body, 'ws1-receipt');                 // r3 R8: every field the export writes
      const file = R('file', readOnly(apiF) ? 'Setup file and another surface' : 'Setup file');
      renderJourney(file.body, 'files', apiF);                           // journey.js:459-466
      for (const el of take(file.body, h => ['Updates, suggestions and kept choices', 'Authored changes from your folder'].includes(h))) el.remove(); // inert; mounted in Preview and install
      const inputs = take(file.body, h => ['Saved versions', 'Saved versions · unavailable here', 'Catalog data on this host'].includes(h));
      const declaration = take(file.body, h => h === 'Workspace declaration');
      if (readOnly(apiF)) {                                              // journey.js:455-457; N3: the move only when surfaceHandoff mounts
        // F12/N3: nothing moves; the original "Saved setup files" section (Export setup, Open a saved setup) stays where the
        // files step puts it on every host, and the handoff section follows it in the same region, so its "Export the setup
        // here" refers to the buttons directly above it.
        const saved = [...file.body.children].find(el => headingOf(el) === 'Saved setup files');
        const handoff = surfaceHandoff(apiF, document.createDocumentFragment());
        if (saved) saved.after(handoff); else file.body.append(handoff);
        const plans = R('plans', 'Plan inputs', { fold: true });
        plans.body.append(planInputs(apiF, selectedItems(apiF), chosenClients(apiF)));
      }
      if (inputs.length) { const r = R('inputs', 'Inputs this setup uses', { fold: true }); r.body.append(...inputs); }
      if (declaration.length) { const r = R('declaration', 'Workspace declaration', { fold: true }); r.body.append(...declaration); }
      return out;
    }
    // ===== Enterprise Admin =====
    case 'admin:record': {
      // WS2: Begin is a fold, open while the draft is empty (start.js decides at mount); the context is folded.
      const begin = R('begin', 'Begin: import a starting policy or resume a draft', { fold: true, open: true });
      out.beginHost = begin.body;
      const sheet = R('sheet', 'The policy as members will receive it');
      out.sheetHost = sheet.body;
      if (readOnly(api) && !adminVersionBlocked(api)) { begin.body.append(renderPolicyImport(apiFor('publish'))); out.importOffered = true; } // lift (journey.js:378, 459-463)
      else out.importOffered = false;
      const context = R('context', 'Workspace context (as read when this place opened)', { fold: true });
      context.body.append(...guidedSetup(apiFor('org')));               // lift (journey.js:402); no request at mount
      out.homeOrder = { sheet, unit: begin };
      return out;
    }
    case 'admin:organization': {
      const apiO = apiFor('org');
      const info = (id, label, message) => infoHint(id, label, message, apiO.signal);
      const unit = R('identity', 'Organization name and CLI targets');
      renderJourney(unit.body, 'org', apiO);                             // journey.js:399-403
      for (const el of take(unit.body, h => h === 'Draft policy rules' || h === 'Workspace context' || h === 'Guided setup')) el.remove(); // lifted; inert
      const te = unit.body.firstElementChild;                             // teamEntry is appended first (journey.js:400)
      const [details] = take(unit.body, h => h === 'Organization details');
      fieldHint(details.querySelector(':scope > label'), info('name', 'About the organization name',
        'Required for review. Edits are saved in this browser’s draft.'));
      const targets = details.querySelector(':scope > section > h3');
      const targetLabel = node('div', null, 'ws2-info-heading');
      targets.before(targetLabel);
      targetLabel.append(targets, info('targets', 'About CLI targets',
        'Choose at least one CLI target for review. These are the CLIs the draft policy covers.'));
      out.orgStatus = readout(unit.body, 'ws2-org-status');
      unit.body.prepend(out.orgStatus);
      const identity = take(unit.body, h => h === 'Organization identity');
      if (identity.length) {
        const r = R('publication', 'Publication identity', { fold: true, remember: true });
        r.body.append(...identity);
        const accountable = [...r.body.querySelectorAll('label')].find(label => label.firstElementChild?.textContent === 'Accountable person');
        if (accountable) fieldHint(accountable, info('accountable', 'About the accountable person',
          'Optional for review. Add a name to export the complete policy package or publish a record beside the policy.'));
      }
      const access = R('access', 'Team access', { fold: true, remember: true });
      if (te && !['Organization details', 'Organization identity'].includes(headingOf(te))) access.body.append(te);
      access.hidden = true;                                               // shown by the shell once the panel shows (team-entry.js show)
      out.accessRegion = access;
      return out;
    }
    case 'admin:versions': {
      // WS2 (owner, 8 Dec: "looking at all of these hashes adds zero value"; 12 Dec: lead with the truthful table, what a
      // review needs and the existing Pin button). The original's mismatch section and its Pin installed versions button
      // move, whole and with their listeners, under the table; saved references, Catalog data switching, the plan,
      // provenance and format checks and every commit and digest move, whole, into plainly labelled folds.
      // No section is re-rendered and no value is dropped.
      const apiV = apiFor('versions');
      const mismatch = versionUnavailable(apiV.draft.versions, apiV.data, apiV.draft.versionInputs);
      const head = R('summary', 'What this draft pins');
      out.versionGlance = readout(head.body, 'ws2-glance');
      const unit = R('references', 'Saved version references', { fold: true, remember: true, open: mismatch });
      renderJourney(unit.body, 'versions', apiV);                        // journey.js:404-407 (versions.js renderVersionSets)
      const versionSet = unit.body.querySelector('label:has(> select)');
      if (versionSet) fieldHint(versionSet, infoHint('reference', 'About version references',
        'References are saved in this browser. Choosing or opening one changes the draft’s pins.', apiV.signal));
      const notice = take(unit.body, h => h === 'Saved reference · unavailable');   // versions.js: shown when the set is not installed
      for (const el of notice) { el.classList.add('ws2-notice'); head.body.append(el); }
      const pin = [...unit.body.querySelectorAll('button')].find(b => b.textContent.trim() === 'Pin installed versions');
      if (pin) {
        const row = node('div', null, 'ws2-pin-row');
        row.append(pin, infoHint('pin', 'About pinning versions',
          'Saves the installed set to this draft for review.', apiV.signal));
        head.body.append(row);
      }
      const hashes = take(unit.body, h => ['Draft version pins', 'Installed packages and data', 'Catalog sources'].includes(h));
      const catalogData = take(unit.body, h => h === 'Catalog data on this host');
      const checks = take(unit.body, h => ['Plan inputs', 'Code and data provenance', 'Format support'].includes(h));
      if (catalogData.length) { const r = R('catalog-data', 'Catalog revisions', { fold: true, remember: true }); r.body.append(...catalogData); }
      if (checks.length) { const r = R('plans', 'Technical checks', { fold: true, remember: true }); r.body.append(...checks); }
      if (hashes.length) {
        const r = R('provenance', 'Commits and digests', { fold: true, remember: true });
        for (const el of hashes) r.body.append(el);
      }
      return out;
    }
    case 'admin:catalog': {
      const apiC = apiFor('catalog');
      if (adminVersionBlocked(apiC)) { host.append(notice(apiC)); return { gated: 'version' }; }
      const head = R('summary', 'For members to choose from');
      out.placeSummary = { id: 'admin-catalog', host: readout(head.body) };
      // WS2 (owner, 8 Dec): named for what each part decides, from a first-time admin's view; the approval list grouped by
      // the Catalog's own category per source. Same checkboxes, same rules saved.
      const menu = R('menu', 'Whole sources members may choose from', { note: 'Ticking a source adds a rule to your draft that permits it for all members; each member still chooses what to install from it. Defaults and exceptions per Tool are in Rules and review.' });
      const browse = R('browse', 'Single Catalog items', { note: 'Ticking an item adds it to your draft for review.' });
      const panel = section('Select from Catalog');                     // journey.js:411-420
      browse.body.append(panel);
      renderCatalog(panel, apiC);
      if (readOnly(apiC)) {
        const preview = R('plan', 'What members’ CLIs would receive', { note: 'Asks Core; nothing is written.' });
        preview.body.append(planPreview(apiC, selectedItems(apiC), chosenClients(apiC)).node);
        const checks = R('checks', 'Check a Catalog document or recipe route', { fold: true, note: 'Asks Catalog; nothing is written.' });
        checks.body.append(verifyCatalogDocument(apiC), recipeDocuments(apiC));
        const menuSection = sourceMenu(apiC);
        menu.body.append(menuSection);
        groupSourceMenu(menuSection, apiC.data);
      } else menu.hidden = true;
      return out;
    }
    case 'admin:own': {
      const apiB = apiFor('byo');
      if (adminVersionBlocked(apiB)) { host.append(notice(apiB)); return { gated: 'version' }; }
      const head = R('summary', 'What is recorded for members', { narrow: 'after' });
      out.placeSummary = { id: 'own', host: readout(head.body) };
      const unit = R('files', 'Source and supporting files', { note: 'Changes your draft in this browser only.' });
      renderJourney(unit.body, 'byo', apiB);                             // journey.js:428-441
      const sources = take(unit.body, h => h === 'Your source declarations' || h === 'Inspect and record your sources');
      const check = take(unit.body, h => h === 'Check a content record and its files');
      const installed = take(unit.body, h => ['Authored changes from your folder', 'Installed changes and their removal'].includes(h));
      if (sources.length) { const r = R('sources', 'Recorded sources', { note: 'Reads the folder you name; nothing is written.' }); r.body.append(...sources); }
      if (check.length) { const r = R('check', 'Check a content record', { fold: true, note: 'Asks Catalog; nothing is written.' }); r.body.append(...check); }
      if (installed.length) { const r = R('installed', 'Installed changes', { fold: true, note: 'Core reviews before anything changes.' }); r.body.append(...installed); }
      return out;
    }
    case 'admin:review': {
      const apiR = apiFor('review');
      const summary = R('summary', 'The rules in this draft', { narrow: 'after' });
      out.rulesSummary = readout(summary.body);
      const rules = R('rules', 'Rules for members', { note: 'Changes your draft in this browser only.' });
      const rest = R('review', 'Check with Core and record the review', { note: 'Core’s preview writes nothing; recording the review saves it in this draft.' });
      renderJourney(rest.body, 'review', apiR);                          // journey.js:449-452 (or the version notice)
      const unitEditor = take(rest.body, h => h === 'Draft policy rules');
      if (unitEditor.length) rules.body.append(...unitEditor);
      else rules.body.append(renderPolicyAuthoring(apiFor('org')));      // lifted copy: exactly one editor in every condition
      const elsewhere = take(rest.body, h => ['Continue on another surface', 'Workspace declaration', 'Installed changes and their removal'].includes(h));
      if (elsewhere.length) { const r = R('elsewhere', 'Continue elsewhere and installed changes', { fold: true }); r.body.append(...elsewhere); }
      return out;
    }
    case 'admin:publish': {
      const apiP = apiFor('publish');
      const before = R('before', 'Before publishing', { narrow: 'after' });
      out.beforeHost = readout(before.body);
      const where = R('publish', 'Publish', { note: 'Publishing or sharing makes this revision what members read.' });
      renderJourney(where.body, 'publish', apiP);                        // journey.js:459-466 (or the version notice)
      for (const el of take(where.body, h => h === 'Import a starting policy')) el.remove(); // lifted to the home; no request at mount
      const receive = R('receive', managedMode() ? 'What members receive' : 'What this browser holds');   // r4 C7 (R12 by origin)
      out.membersHost = readout(receive.body);
      const checks = take(where.body, h => ['Plan preview', 'Core policy preview'].includes(h));
      const workspace = take(where.body, h => h === 'Review workspace');
      const keep = take(where.body, h => ['Keep the draft', 'Workspace declaration'].includes(h));
      if (checks.length) { const r = R('plan', 'Check with Core and what members’ CLIs would receive', { note: 'Asks Core; nothing is written.' }); r.body.append(...checks); }
      if (workspace.length) { const r = R('workspace', 'Review workspace', { fold: true }); r.body.append(...workspace); }
      if (keep.length) { const r = R('keep', 'Keep the draft'); r.body.append(...keep); }
      if (adminVersionBlocked(apiP)) { before.hidden = true; receive.hidden = true; }
      return out;
    }
    default: {
      if (extras.ancillary) { extras.ancillary(host, apiFor(null)); return out; }
      host.append(hint('No such place.'));
      return out;
    }
  }
}

// Diagnostics: top-level sections in W03's order (reports.js:256-260, appended synchronously).
export function arrangeDiagnostics(host) {
  const order = ['Machine checks', 'Native client loading and verification', 'Code and data provenance', 'Core diagnostics', 'Reports'];
  const children = [...host.children];
  for (const title of order) for (const el of children.filter(el => headingOf(el) === title)) host.append(el);
}

// Copy map (design 03 §2; review B4): exact whole strings at the cited lines, text nodes only, never inside
// pre, textarea, input, code or editable content. Applied to text that appears later too.
const COPY = new Map([
  ['Open Preview and verify', 'Open Preview and install'],                                                            // managed-policy.js:98, installed-recovery.js:51
  ['Open Catalog and your files', 'Open From the Catalog'],                                                         // installed-recovery.js:51
  ['Review this update on Preview and verify', 'Review this update on Preview and install'],                          // installed-maintenance.js:70
  ['Nothing has changed. Close this preview, or review and apply the removal under Preview and verify.',
    'Nothing has changed. Close this preview, or review and apply the removal under Preview and install.'],           // managed-policy.js:97
  ['To change files that are already installed, review a removal or update in Preview and verify. That is the only route that changes installed files.',
    'To change files that are already installed, review a removal or update in Preview and install. That is the only route that changes installed files.'], // tool-setup.js:75
  ['Preview only. Nothing was written. Applying these changes needs a reviewed project change in Preview and verify.',
    'Preview only. Nothing was written. Applying these changes needs a reviewed project change in Preview and install.'], // profile-preview.js:68
]);
const protectedAncestor = el => el?.closest?.('pre, textarea, input, code, [contenteditable], select, option');
function rewrite(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    const next = COPY.get(text.nodeValue);
    if (next && !protectedAncestor(text.parentElement)) text.nodeValue = next;
  }
}
export function applyCopyMap(root, signal) {
  rewrite(root);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'characterData') { if (record.target.parentElement) rewrite(record.target.parentElement); }
      else for (const added of record.addedNodes) if (added.nodeType === 1) rewrite(added); else if (added.nodeType === 3 && added.parentElement) rewrite(added.parentElement);
    }
  });
  observer.observe(root, { subtree: true, childList: true, characterData: true });
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
}
export const copyMapEntries = [...COPY.entries()];
