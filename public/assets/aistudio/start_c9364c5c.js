// WS1 "One record, one review" shell. Parent: replays/W03-r3/site/approved/start.js (W03 shell). Replaces the original start.js (which exports nothing), reproducing its render-time contract
// exactly (start.js:39-49 workspaceFor, 154-193 draft and api, 203-226 Reset and Undo, 248-270 startup): the same
// draft key, legacy migration, saveDraft, change, inputHandling, itemsForClient, changeCatalogChoices, storeDraft,
// replaceDraft, currentData, restrictEnterprise, viewState per original step id, signal per mounted place.
// WS1 differences: places (design/places.mjs), its own place key, answer-sheet home with the hero, a band elsewhere,
// a computed Next, readouts redrawn after every write, focus on Prepare and after the fit check, one announcement line.
import { action, hint, link, node, readStored, store } from './dom.js';
import { loadConfiguration, currentPolicy, managedMode, managedWorkspace, refreshPolicy } from './managed-policy.js';
import { loadWorkbench } from './host.js';
import { make as icon } from './icons.js';
import { mount as mountScene } from './scene.js';
import { mountWorkbenchBook } from './book.js';
import { emptyDraft } from './journey.js';
import { publishedSelection, restrictEnterprise } from './organization.js';
import { renderProfiles } from './profiles.js';
import { renderDiagnostics, renderReports } from './reports.js';
import { initialInputState, inputHandling } from './setup-inputs.js';
import { places as model, routes as routeTable } from './ws1-model.js';
import { renderPlace, arrangeDiagnostics, applyCopyMap, placeNarrow, rememberFolds } from './ws1-compose.js';
import * as readouts from './ws1-ledger.js';
import { mountMap } from './ws1-map.js';
import { renderOrganizationStatus, renderVersionGlance } from './ws2-readouts.js';
import { mountRequiredFields } from './ws2-required.js';

const roles = {
  admin: { label: 'Enterprise Admin', title: 'Organization policy', description: 'Choose what your team can install. Review the evidence and prepare a policy for their CLIs.', rail: 'Organization policy' },
  enterprise: { label: 'Enterprise User', title: 'Team CLI setup', description: 'Build from your organization’s policy, add your own files, and save a setup you can use again.', rail: 'Your setup' },
  individual: { label: 'Individual User', title: 'Personal CLI setup', description: 'Bring your own tools and instructions, or start with a Profile. Preview what each CLI will receive.', rail: 'Your setup' },
};
const ancillary = {
  profiles: { title: 'Profile library', description: 'Browse and create reusable Profiles.', render: renderProfiles },
  diagnostics: { title: 'Workspace diagnostics', description: 'Open machine checks and review saved evidence. Read when you ask.', render: (host, api) => { renderDiagnostics(host, api); arrangeDiagnostics(host); } },
  reports: { title: 'V9 Developer Console', description: '', render: renderReports },
};
const PLACE_TEXT = {
  record: { admin: '', user: '' },
  organization: '',
  versions: '',
  catalog: { admin: 'What members may choose from the Catalog.', user: 'Catalog content added for every Tool.' },
  own: { admin: 'The organization’s own sources and files, recorded for review.', user: 'Sources and files you bring yourself.' },
  evidence: 'Scan, and read evidence when you ask.',
  review: 'Rules for members, checked with Core, then recorded as reviewed.',
  publish: 'Share or publish for members; keep the draft.',
  targets: 'Your Tools and a base for each.',
  'tool-setup': 'Guides, instructions and tool recipes.',
  project: 'Preview, prepare and install into this project folder; installed now: check, update or remove what is installed.',   // r3 R22
  team: 'The team selection or managed policy your choices come from.',                                                            // r3 R19
  reuse: 'Take this setup to a file, another surface or elsewhere.',
};
const HOME_TITLE = { admin: 'The policy as members will receive it', enterprise: 'Your setup, per Tool', individual: 'Your setup, per Tool' };
// WS2: the places grouped by what they accomplish (Flow board's compact grouping, Desks' question framing). Every place of
// the WS1 model is in exactly one group (anything not listed falls into the last group, see navGroups()); the utilities
// stay in the top bar and in the home's last card.
const NAV = {
  admin: [
    { label: 'Define', title: 'Define the policy', purpose: 'Who the policy is for, and what members may choose from.', places: ['organization', 'versions', 'catalog', 'own'] },
    { label: 'Check', title: 'Check it', purpose: 'What is known about the content, and Core’s answer on the rules.', places: ['evidence', 'review'] },
    { label: 'Hand over', title: 'Hand it to members', purpose: 'What members receive, and when.', places: ['publish'] },
  ],
  enterprise: [
    { label: 'Team', title: 'Your team’s policy', purpose: 'What your team lets you choose from.', places: ['team'] },
    { label: 'Choose', title: 'Choose your setup', purpose: 'Your Tools, a base for each, and what they receive.', places: ['targets', 'catalog', 'own', 'tool-setup'] },
    { label: 'Check', title: 'Check it', purpose: 'Scan evidence for what you chose, read when you ask.', places: ['evidence'] },
    { label: 'Install', title: 'Put it in this project', purpose: 'Preview, approve and install; check what is installed now.', places: ['project'] },
    { label: 'Reuse', title: 'Keep and reuse', purpose: 'Take this setup to a file or another surface.', places: ['reuse'] },
  ],
  individual: [
    { label: 'Choose', title: 'Choose your setup', purpose: 'Your Tools, a base for each, and what they receive.', places: ['targets', 'catalog', 'own', 'tool-setup'] },
    { label: 'Check', title: 'Check it', purpose: 'Scan evidence for what you chose, read when you ask.', places: ['evidence'] },
    { label: 'Install', title: 'Put it in this project', purpose: 'Preview, approve and install; check what is installed now.', places: ['project'] },
    { label: 'Reuse', title: 'Keep and reuse', purpose: 'Take this setup to a file or another surface.', places: ['reuse'] },
  ],
};
const UTILITY_TEXT = { profiles: 'Reusable setups you can start from or share.', diagnostics: 'Is this computer and workspace ready?', reports: 'The developer console and offline reports.' };
const UTILITY_TONE = { profiles: 'neutral', diagnostics: 'ask', reports: 'neutral' };
function navGroups(role, order) {
  const groups = NAV[role].map(group => ({ ...group, places: group.places.filter(id => order.includes(id)) }));
  const listed = new Set(groups.flatMap(group => group.places));
  const rest = order.filter(id => id !== 'record' && !listed.has(id));
  if (rest.length) groups.at(-1).places.push(...rest);                       // never drop a place
  return groups.filter(group => group.places.length);
}
const groupOf = (role, order, id) => navGroups(role, order).find(group => group.places.includes(id));
// The second fact on the rail: how this place keeps or reads its state, in WS1's own group words.
const keptHow = (role, id) => (model[role][id]?.group.match(/\(([^)]+)\)/)?.[1] ?? '').replace(/^./, c => c.toUpperCase());
const $ = id => document.getElementById(id);
const view = $('intake-view');
const host = $('ix-pane');
const updateRequiredFields = mountRequiredFields(host);
const LEAD_STATE = new Set(['versions', 'organization']);   // Admin places with their own draft status
const roleKey = 'aih-workbench-role';
const motionKey = 'aih-workbench-motion-paused';
const placeKey = key => 'aih-workbench-ws1-place:' + key;                      // review L8: W03's own key
const ORIGINAL_STEP = { start: 'record', org: 'organization', clients: 'targets', content: 'catalog', tools: 'tool-setup', 'self-scan': 'evidence', scan: 'evidence',
  preview: 'project', files: 'reuse', versions: 'versions', catalog: 'catalog', byo: 'own', review: 'review', publish: 'publish' };

const data = {
  items: [], clients: [], frameworks: [], tools: [],
  gaps: { catalog: 'Connecting to Catalog…', clients: 'Connecting to Core…', tools: 'Connecting to Core…' },
};
let scene, current, mounted, paused = readStored(motionKey, false), toastTimeout, composed, mapHandle;
let workspaceReady = false, project;
const viewStates = new Map();
const inputsByWorkspace = new Map();

function workspaceFor(role) {                                                     // start.js:39-49, unchanged
  const { status, destination, identity } = managedWorkspace();
  const published = managedMode() ? currentPolicy() : publishedSelection();
  const organization = role === 'individual' ? '' : published?.selection.organization ?? '';
  const team = role === 'individual' ? ['personal']
    : destination ? [destination.repository.toLowerCase(), destination.baseBranch, destination.policyPath]
    : managedMode() ? [status] : ['local', role === 'admin' ? '' : organization];
  const account = role === 'individual' ? '' : identity?.id ?? identity?.login ?? '';
  const teamKey = JSON.stringify(team);
  return { key: JSON.stringify([role, project ?? '', team, account]), teamKey, project, organization, local: !managedMode() };
}

function status(text) {
  $('ix-status').textContent = text;
  clearTimeout(toastTimeout);
  if (text) toastTimeout = setTimeout(() => { $('ix-status').textContent = ''; }, 5500);
}
// r5 (owner, 8 Dec): the address names role and place only; the theme is a preference, never part of the address.
// The first segment stays because the original's panels read the address as prefix/role/place (team-entry.js:42, scan.js:266).
const ROUTE_PREFIX = 'workbench';
const LEGACY_THEME = { light: true, intake: true };
function path(role, place) {
  return '#' + ROUTE_PREFIX + '/' + role + (place ? '/' + place : '');
}
// r5 review F2: WS1's own key, written only by the switch. The original writes `aih-workbench-edition` on every render
// (original start.js:95), so that key cannot tell a person's choice from a visit.
const themeKey = 'aih-workbench-ws1-theme';
const systemTheme = () => matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
// The theme a person chose, or the system's until they choose.
const chosenTheme = () => { const t = readStored(themeKey, null); return t === 'light' || t === 'dark' ? t : systemTheme(); };
// An earlier address (#light/... or #intake/..., including the original's member hand-off link, managed-policy.js:183)
// still opens the same place. Its theme word is ignored, never stored (r5 review F3; owner: the theme is not the address).
function adoptLegacyAddress() {
  const [prefix, ...rest] = location.hash.slice(1).split('/');
  if (!Object.hasOwn(LEGACY_THEME, prefix)) return;
  history.replaceState(history.state, '', '#' + [ROUTE_PREFIX, ...rest].join('/'));
}
// r5 review F7: the switch shows the theme it switches to (sun / moon), so the icon-only phone form still says what it does.
function themeIcon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 20 20'); svg.setAttribute('width', '16'); svg.setAttribute('height', '16'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('class', 'ix-icon');   // r6 recheck: flex:none (approved.css:54)
  svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '1.5'); svg.setAttribute('stroke-linecap', 'round');
  const d = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  d.setAttribute('d', name === 'light'
    ? 'M13.5 10a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z M10 2v2 M10 16v2 M2 10h2 M16 10h2 M4.3 4.3l1.4 1.4 M14.3 14.3l1.4 1.4 M4.3 15.7l1.4-1.4 M14.3 5.7l1.4-1.4'
    : 'M16 12.5A6.5 6.5 0 0 1 7.5 4a6.5 6.5 0 1 0 8.5 8.5z');
  svg.append(d);
  return svg;
}
function showMotion() {
  // WS2: the scene is shown on the home only; elsewhere its band is gone, so it is paused there too.
  scene?.setPaused(paused || current?.step.id !== 'record');
  const button = $('ix-motion');
  button.setAttribute('aria-label', paused ? 'Play background motion' : 'Pause background motion');
  button.setAttribute('aria-pressed', String(paused));
  button.replaceChildren(icon(paused ? 'play' : 'pause', { size: 13 }));
}
const recordOrder = role => Object.keys(model[role]).filter(id => model[role][id].group !== 'Utilities');

function routeState() {
  let [prefix, roleInput, stepInput] = location.hash.slice(1).split('/');
  const storedRole = readStored(roleKey, 'admin');
  const role = [roleInput, storedRole, 'admin'].find(value => Object.hasOwn(roles, value));
  const workspace = workspaceFor(role);
  const theme = chosenTheme();
  const order = recordOrder(role);
  const steps = order.map(id => ({ id, title: id === 'record' ? HOME_TITLE[role] : model[role][id].label, description: typeof PLACE_TEXT[id] === 'string' ? PLACE_TEXT[id] : PLACE_TEXT[id][role === 'admin' ? 'admin' : 'user'] }));
  // r3 R17: the exact last place, utilities included ("profiles@targets": a utility, and the setup place before it).
  const stored = readStored(placeKey(workspace.key), null);
  const [rememberedUtility, rememberedSetup] = typeof stored === 'string' && stored.includes('@') ? stored.split('@') : [null, stored];
  const remembered = rememberedSetup;
  const legacy = remembered ? null : ORIGINAL_STEP[readStored('aih-workbench-step:' + workspace.key, null)];   // read once, never written
  const priorId = [remembered, legacy].find(id => order.includes(id)) ?? 'record';
  const prior = steps.find(item => item.id === priorId);
  if (!stepInput && rememberedUtility && Object.hasOwn(ancillary, rememberedUtility)) stepInput = rememberedUtility;
  const special = Object.hasOwn(ancillary, stepInput);
  const resolved = special ? stepInput : stepInput && Object.hasOwn(routeTable[role], stepInput) ? routeTable[role][stepInput] : null;
  const step = special ? { id: stepInput, ...ancillary[stepInput] } : steps.find(item => item.id === resolved) ?? prior;
  return { role, theme, steps, prior, step, special, workspace, order };
}

function apiBuilder(role, theme, workspace, draftKey, draft, saveDraft, activePolicy, published, roleData, resume) {
  if (!inputsByWorkspace.has(draftKey)) inputsByWorkspace.set(draftKey, initialInputState());
  const notify = () => window.dispatchEvent(new Event('ws1-saved'));
  function change(key, value) { draft[key] = value; saveDraft(draft); notify(); }
  const resolve = id => {
    const target = Object.hasOwn(ancillary, id) ? id : routeTable[role][id];
    return target ?? current?.prior.id ?? 'record';
  };
  const base = {
    role, route: id => path(role, resolve(id)), status, data: roleData, fullData: data, published, draft, workspace,
    currentData: () => role === 'enterprise' ? restrictEnterprise(data, activePolicy()) : data,
    refresh() { render(false, true); },
    change,
    ...inputHandling(draft, change, inputsByWorkspace.get(draftKey)),
    itemsForClient(items, client) {
      const available = base.currentData();
      const requested = new Set([...items.map(item => item.id), ...(draft.baseItems[client] ?? [])]);
      return available.items.filter(item => requested.has(item.id) &&
        (!available.itemClients || available.itemClients[item.id]?.includes(client)));
    },
    changeCatalogChoices(items, catalogChoices) { Object.assign(draft, { items, catalogChoices }); saveDraft(draft); notify(); },
    storeDraft: value => { const saved = saveDraft(value); notify(); return saved; },
    replaceDraft(value) {
      inputsByWorkspace.delete(draftKey);
      saveDraft(value);
      render(false, true);
      notify();
    },
    returnFromProfiles(message) { location.hash = resume(); status(message); },
  };
  // viewState per original step id (start.js:168-169; review B12).
  return step => {
    const viewKey = draftKey + '/' + (step ?? current?.step.id ?? 'record');
    if (!viewStates.has(viewKey)) viewStates.set(viewKey, {});
    return { ...base, viewState: viewStates.get(viewKey), signal: mounted.signal };
  };
}

function render(focus = false, refresh = false) {
  const next = routeState();
  const { role, theme, steps, prior, step, special, workspace, order } = next;
  const sameStep = current?.workspace.key === workspace.key && current?.step.id === step.id && current?.role === role;
  const index = steps.findIndex(item => item.id === step.id);
  const route = id => path(role, id);
  if (current?.theme !== theme) {
    scene?.destroy();
    document.documentElement.dataset.workbenchTheme = theme;
    $('ix-book').hidden = theme !== 'light';
    scene = theme === 'light' ? mountWorkbenchBook($('ix-book')) : mountScene($('ix-canvas'), $('ix-ambient'));
  }
  if (!sameStep) clearAnnouncement();                                    // r3 R3: at once on a seat switch or another place
  current = next;
  store(roleKey, role);
  if (workspaceReady) store(placeKey(workspace.key), special ? step.id + '@' + prior.id : step.id);   // r3 R17
  const edition = $('ix-light');
  const other = theme === 'light' ? 'dark' : 'light';
  edition.setAttribute('aria-label', 'Theme: ' + theme + '. Switch to ' + other);
  edition.title = 'Switch to ' + other + ' theme';
  edition.replaceChildren(themeIcon(other), document.createTextNode('Switch to ' + other));
  $('ix-reports').href = route('reports');
  $('ix-profiles').href = route('profiles');
  $('ix-diagnostics').href = route('diagnostics');
  for (const id of ['reports', 'profiles', 'diagnostics']) {
    if (step.id === id) $('ix-' + id).setAttribute('aria-current', 'page');
    else $('ix-' + id).removeAttribute('aria-current');
  }
  view.toggleAttribute('data-report-view', step.id === 'reports');
  view.toggleAttribute('data-home', step.id === 'record');
  // The light edition's book prints "STEP nn" for an index >= 0 (book.js:174); WS1 places have no step numbers (parent W02 L6).
  scene?.setStep(theme === 'light' ? -1 : Math.max(0, index), role, step);
  showMotion();

  const definition = roles[role];
  $('ix-title').textContent = definition.title;
  $('ix-description').textContent = definition.description;
  const shortcut = $('ix-shortcut');
  shortcut.hidden = role !== 'admin' || step.id === 'evidence';
  shortcut.href = route('evidence');
  shortcut.replaceChildren(icon('scan'), document.createTextNode('Inspect Scan evidence'), icon('arrow-up-right', { size: 12 }));
  $('ws2-kicker').textContent = definition.label;
  // WS2: where this place sits, in the group words of the place bar ("Define", "Check" …); utilities say so.
  $('ws2-crumb').textContent = special ? 'Utilities · ' + definition.label : step.id === 'record' ? 'Overview · ' + definition.label : (groupOf(role, order, step.id)?.title ?? '') + ' · ' + definition.label;
  view.dataset.ws2Place = step.id;
  view.dataset.ws2Role = role;   // r2 (U4): Catalog data stays on screen for users, who have no Version pins place
  const nav = $('ix-role-nav');
  nav.replaceChildren(...Object.entries(roles).map(([key, value]) => {
    const entry = link(value.label, path(key, step.id === 'reports' ? 'reports' : null), 'ix-role');
    if (key === role) entry.setAttribute('aria-current', 'page');
    return entry;
  }));
  const resume = $('ix-return-setup');
  resume.hidden = !special;
  resume.href = route(prior.id);
  resume.textContent = '← Return to ' + (model[role][prior.id]?.label ?? prior.title);
  $('ix-step-title').textContent = step.title;
  // One h1 per view: the seat title in the hero on the home; elsewhere the place title (the hero copy is hidden in the band).
  if (step.id !== 'record') { $('ix-step-title').setAttribute('role', 'heading'); $('ix-step-title').setAttribute('aria-level', '1'); }
  else { $('ix-step-title').removeAttribute('role'); $('ix-step-title').removeAttribute('aria-level'); }
  document.title = step.title + ' · ' + definition.label + ' · AIHQ Workbench';

  const draftKey = 'aih-workbench-draft:' + workspace.key;
  const legacyKey = 'aih-workbench-draft-' + role;
  const saved = readStored(draftKey, null);
  const legacyDraft = workspaceReady && workspace.local && !saved ? readStored(legacyKey, null) : null;
  const draft = { ...emptyDraft(), ...(saved ?? legacyDraft) };
  if (legacyDraft && store(draftKey, draft)) store(legacyKey, null);
  function saveDraft(value) {
    const ok = store(draftKey, value);
    if (!ok) status('This browser does not allow saving. Export the setup to keep it.');
    return ok;
  }
  const activePolicy = () => managedMode() ? currentPolicy() : publishedSelection();
  const published = activePolicy();
  const roleData = role === 'enterprise' ? restrictEnterprise(data, published) : data;
  // r12: a write that re-renders Version pins or Organization (api.refresh) returns focus to the same control, found by
  // its name, instead of leaving it on the page body.
  const refocus = refresh && sameStep && role === 'admin' && LEAD_STATE.has(step.id) ? controlName(document.activeElement) : null;
  if (!sameStep || refresh) {
    if (refresh && sameStep) rememberFolds(host);                        // r12: keep the folds a write's re-render would close
    mounted?.abort();
    mounted = new AbortController();
    lastAsk = null;
    mapHandle?.dispose(); mapHandle = null;
    const apiFor = apiBuilder(role, theme, workspace, draftKey, draft, saveDraft, activePolicy, published, roleData, () => route(current.prior.id));
    host.replaceChildren();
    $('w3-index').replaceChildren();
    composed = null;
    if (!workspaceReady) host.append(hint('Opening this Workbench workspace…'));
    else if (special) {
      if (managedWorkspace().status === 'signed-out') composed = renderPlace(host, role, step.id, apiFor);
      else { const api = apiFor(step.id); step.render(host, api); }
    } else composed = renderPlace(host, role, step.id, apiFor);
    applyCopyMap(host, mounted.signal);
    placeNarrow();
    current.apiFor = apiFor;
    if (composed?.homeOrder) {                                           // Begin leads while the record is empty; decided at mount only
      const ctx0 = readouts.context({ role, draftKey, fullData: data, workspace });
      const d = ctx0.draft;
      const empty = !d.clients.length && !d.items.length && !d.ownSources.length && !d.files.length && !d.firstTask && !d.source && !d.organization;
      if (empty) composed.homeOrder.sheet.before(composed.homeOrder.unit);
      // WS2: Begin is open while the record is empty and folded once something is saved (one click away, never removed).
      const fold = composed.homeOrder.unit.querySelector(':scope > details.ws2-fold');
      if (fold) fold.open = empty;
    }
    buildIndex(composed);
    if (refocus) restoreFocus(host, refocus);
    if (composed?.mapHost) mapHandle = mountMap(composed.mapHost, apiFor('clients'));
  }
  const footer = $('ix-footer');
  footer.replaceChildren();
  if (!special && workspaceReady) {
    const undoKey = draftKey + '-before-reset';
    footer.append(action('Reset draft', () => {
      if (!store(undoKey, readStored(draftKey, emptyDraft())) || !store(draftKey, emptyDraft())) {
        status('This browser could not reset the draft.');
        return;
      }
      inputsByWorkspace.delete(draftKey);
      render(false, true);
      window.dispatchEvent(new Event('ws1-saved'));
      status('Draft reset. Use Undo reset to restore it.');
    }));
    if (readStored(undoKey, null)) footer.append(action('Undo reset', () => {
      const value = readStored(undoKey, null);
      if (!value || !store(draftKey, value)) {
        status('This browser could not restore the draft.');
        return;
      }
      store(undoKey, null);
      render(false, true);
      window.dispatchEvent(new Event('ws1-saved'));
      status('Draft restored.');
    }));
    // The one Next (computed in draw()). WS2: the rail holds the highlighted Next; this foot copy is a quiet secondary link.
    const advance = link('', route('record'), 'ix-secondary ix-advance ws1-next');
    advance.append(node('span', ''), icon('arrow-right', { size: 15 }));
    advance.addEventListener('click', () => { if (advance.dataset.region === 'team') pendingRegion = 'unit'; });
    footer.append(advance);
  }
  footer.hidden = !footer.childElementCount;
  draw();
  // WS2: on the home, focus goes to the hero's heading so the main action and the cards are in view, not scrolled past.
  if (focus && !sameStep) (step.id === 'record' ? $('ix-title') : $('ix-step-title')).focus();
  if (pendingRegion && !sameStep) focusPendingRegion();
}

// r12: a control's name for refocusing after a re-render: its tag and its own text or its field label.
function controlName(el) {
  if (!el || !host.contains(el) || !el.matches('button, select, input, textarea, summary')) return null;
  const label = el.closest('label')?.firstElementChild?.textContent ?? '';
  return el.tagName + '|' + (el.matches('button, summary') ? (el.getAttribute('aria-label') ?? el.textContent).trim() : label.trim());
}
function restoreFocus(root, name) {
  const match = [...root.querySelectorAll('button, select, input, textarea, summary')].find(el => controlName(el) === name);
  if (!match) return;
  for (let d = match.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
  if (!match.disabled) match.focus({ preventScroll: true });
}

// In-place region index: buttons that scroll and move focus, never changing the address (review M5).
// On narrow screens the same buttons sit inside the ledger disclosure, under the places (r3, F6); both copies are W03's own.
function buildIndex(out) {
  const box = $('w3-index');
  const narrowBox = $('w3-index-narrow');
  narrowBox.replaceChildren();
  const regions = Object.values(out?.regions ?? {}).filter(r => !r.hidden && r.isConnected);
  const minimum = current?.step.id === 'organization' ? 3 : 4;   // Keep the index when Team access is available.
  if (regions.length < minimum || current?.step.id === 'record') return;
  const make = narrow => {
    const list = node('div', null, 'w3-index-list');
    list.setAttribute('role', 'group');
    list.setAttribute('aria-label', 'On this page');
    for (const r of regions) {
      const button = action(r.getAttribute('aria-label'), () => {
        if (narrow) $('w3-ledger-narrow').open = false;
        openFolds(r);
        const label = r.querySelector('.w3-region-label');
        label.tabIndex = -1;
        r.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
        label.focus({ preventScroll: true });
      });
      button.classList.add('w3-index-button');
      list.append(button);
    }
    return list;
  };
  box.append(make(false));
  narrowBox.append(node('p', 'On this page', 'w3-ledger-group'), make(true));
}

// WS2: a jump into a folded region opens its fold (and any fold around a target), so nothing reached by a link stays hidden.
function openFolds(el) {
  for (const fold of el.querySelectorAll?.(':scope > details.ws2-fold') ?? []) fold.open = true;
  for (let d = el.closest?.('details'); d; d = d.parentElement?.closest('details')) d.open = true;
}
// A link to a place that, once the place is drawn, moves focus to one of its regions (address: the place's own).
let pendingRegion = null;
function regionLink(text, href, regionId) {
  const a = link(text, href, 'w3-cross');
  a.addEventListener('click', () => { pendingRegion = regionId; });
  return a;
}
function focusPendingRegion() {
  const r = pendingRegion && composed?.regions?.[pendingRegion];
  pendingRegion = null;
  if (!r || r.hidden) return;
  openFolds(r);
  const label = r.querySelector('.w3-region-label');
  label.tabIndex = -1;
  r.scrollIntoView({ block: 'start' });
  label.focus({ preventScroll: true });
}

// Every readout is redrawn from saved state now (rule 8). Parent: W03 start.js draw(), revised for WS1's readouts.
function draw() {
  if (!current) return;
  const { role, step, workspace, order, theme } = current;
  const draftKey = 'aih-workbench-draft:' + workspace.key;
  const ctx = readouts.context({ role, draftKey, fullData: data, workspace });
  ctx.projectState = projectState(workspace.key, step.id === 'project' ? composed : null);   // r3 R4
  updateRequiredFields(ctx);
  const route = id => path(role, id);
  const ln = renderNav([$('w3-ledger'), $('w3-ledger-list')], { role, places: model[role], order, current: step.id, ln: readouts.lines(ctx), route });
  const summaryText = 'Places › ' + (step.id === 'record' ? 'Overview' : model[role][step.id]?.label ?? step.title) + (ln[step.id] ? ' · ' + ln[step.id].text : '');
  if ($('w3-ledger-summary').textContent !== summaryText) $('w3-ledger-summary').textContent = summaryText;
  readouts.renderSeat($('w3-seat'), { role, roleLabel: roles[role].label, project, ctx });
  renderState($('ws2-state'), role, ln);
  $('w3-record-line').textContent = '';
  const description = $('ix-step-description');
  const text = step.description ?? '';
  if (description.textContent !== text) description.textContent = text;
  description.hidden = role === 'admin' && LEAD_STATE.has(step.id);
  announce(role, ln, workspace.key);
  const rows = readouts.attention(ctx);
  let next = readouts.nextAction(ctx, rows);
  // r4 C4: a prepared review waits for approval: Next says so and points to the region holding it (the pressed panel's).
  if (step.id === 'project' && ctx.projectState === readouts.PROJECT_WORDS.prepared) {
    const region = (lastAsk ?? composed?.statusLine)?.closest?.('[data-region]');
    next = region ? { text: 'Approve or cancel the prepared review — it waits in', place: 'project', region: region.dataset.region, label: region.getAttribute('aria-label') } : null;
  }
  // r3 R14: the top of every view carries the sentence with its reason (no link); the foot keeps a short link to the same
  // place without repeating the sentence. R15: a condition is stated as a condition: no link, no primary styling.
  const top = $('ws1-next-top');
  const topText = next && !current.special && !(composed?.gated) ? next.text : '';
  const topProbe = (next?.condition ? 'Condition: ' : 'Next: ') + topText;
  // r4 C6: the place (or region) the sentence names is its one link; none for a condition or for the place itself.
  const target = next && !next.condition ? (next.region ? next.label : next.place !== step.id ? model[role][next.place]?.label : null) : null;
  if (top.textContent !== (topText ? topProbe + (target ? ' ' + target : '') : '') || top.dataset.href !== (target ? route(next.place) + '|' + (next.region ?? '') : '')) {
    const parts = topText ? [node('b', next.condition ? 'Condition: ' : 'Next: '), document.createTextNode(next.text)] : [];
    if (topText && target) {
      const a = link(target, route(next.place), 'ws1-next-link');
      if (next.region) { const regionId = next.region; a.addEventListener('click', event => { event.preventDefault(); pendingRegion = regionId; focusPendingRegion(); }); }
      parts.push(document.createTextNode(' '), a);
    }
    top.replaceChildren(...parts);
    top.dataset.href = target ? route(next.place) + '|' + (next.region ?? '') : '';
  }
  top.hidden = !topText;
  top.dataset.kind = next?.condition ? 'condition' : 'next';
  const footNext = document.querySelector('.ws1-next');
  if (footNext) {
    footNext.hidden = !next || Boolean(next.condition) || current.special || next.place === step.id;          // never a link to the place itself
    if (next && !next.condition) { footNext.href = route(next.place); const t = 'Next: ' + (model[role][next.place]?.label ?? ''); const label = footNext.querySelector('span'); if (label.textContent !== t) label.textContent = t; }
  }
  renderHome({ role, step, order, ln, next, route, ctx });
  renderRail({ role, step, ln });
  const out = composed;
  if (!out || out.gated) return;
  if (out.memberCondition) { const t = role === 'enterprise' && ctx.data.hostMode === 'read-only' && !ctx.published?.source?.commitSha ? readouts.memberConditionText(ctx) + '.' : ''; if (out.memberCondition.textContent !== t) out.memberCondition.textContent = t; }
  if (out.sheetHost) {
    if (role === 'admin') readouts.renderAdminSheet(out.sheetHost, ctx, { route });
    else readouts.renderUserSheet(out.sheetHost, ctx, { route, compact: step.id !== 'record' });
  }
  if (out.receiptHost) readouts.renderFileReceipt(out.receiptHost, ctx, { route });   // r3 R8
  if (out.placeSummary) { const t = readouts.placeSummary(out.placeSummary.id, ctx); if (out.placeSummary.host.textContent !== t) out.placeSummary.host.textContent = t; }
  if (out.versionGlance) renderVersionGlance(out.versionGlance, ctx);
  if (out.orgStatus) renderOrganizationStatus(out.orgStatus, ctx);
  if (out.attentionHost) {
    const list = rows.filter(r => r.place === 'catalog');
    const probe = list.map(r => r.text).join('|');
    if (out.attentionHost.dataset.probe !== probe) { out.attentionHost.dataset.probe = probe; out.attentionHost.replaceChildren(...list.map(r => { const p = node('p', null, 'ws1-attention'); p.dataset.tone = r.tone; p.append(node('b', (r.tone === 'attention' ? 'Needs attention' : 'Unavailable here') + ' · '), document.createTextNode(r.text + ' ' + (r.fix ? 'Fix: ' + r.fix.label + '.' : r.fixText ?? ''))); return p; })); }
  }
  if (out.excludedLine) { const t = readouts.excludedLine(ctx); if (out.excludedLine.textContent !== t) out.excludedLine.textContent = t; }
  if (out.offeredLine) { const t = readouts.offeredToolsLine(ctx); if (out.offeredLine.textContent !== t) out.offeredLine.textContent = t; }
  if (out.sameBaseScope) for (const card of out.sameBaseScope.querySelectorAll('.w3-base-card')) {
    const p = card.querySelector('.ws1-same-base'); const t = readouts.sameBase(ctx, card.dataset.tool);
    if (p && p.textContent !== t) p.textContent = t;
  }
  if (out.subjectHost) {
    const s = readouts.evidenceSubjects(ctx);
    const probe = s.items.map(i => i.id).join() + '|' + s.missing + '|' + s.own.join();
    if (out.subjectHost.dataset.probe !== probe) {
      out.subjectHost.dataset.probe = probe;
      const box = node('div', null, 'ws1-subjects');
      if (!s.items.length) box.append(node('p', 'Nothing from the Catalog is in this setup yet.', 'w3-region-note'));
      for (const item of s.items) {
        const b = node('button', null, 'ws1-subject'); b.type = 'button';
        const roles_ = s.roleOf(item.id);
        b.append(node('b', item.title), node('span', ' · ' + item.frameworkName + ' · ' + (roles_.length ? 'base member for ' + roles_.join(', ') : 'added item')));
        b.addEventListener('click', () => out.subjectDrive(item.id));
        box.append(b);
      }
      if (s.missing) box.append(node('p', 'Unavailable in this workspace: ' + s.missing, 'w3-region-note'));
      if (s.own.length) box.append(node('p', 'Your files: ' + s.own.join(', ') + ' — recorded in the setup file; no Scan evidence is read for them here. Scan your folder below.', 'ws1-own-plate'));
      out.subjectHost.replaceChildren(box);
    }
  }
  if (out.rulesSummary) readouts.renderRulesSummary(out.rulesSummary, ctx);
  if (out.beforeHost) readouts.renderBeforePublishing(out.beforeHost, ctx, { route });
  if (out.membersHost) readouts.renderMembersPlate(out.membersHost, ctx);
  if (out.guideReason || out.recipeReason) readouts.toolReasons(out, { ctx });
  // F15: the original Preview already states the member's managed-policy condition; WS1 adds no second statement of it.
  if (out.conditionLine) { const t = role === 'enterprise' && ctx.data.hostMode === 'read-only' && !ctx.published?.source?.commitSha ? '' : readouts.projectLine(ctx); if (out.conditionLine.textContent !== t) out.conditionLine.textContent = t; }
  if (out.beginHost && !out.importOffered) {
    // The lifted import's own conditions (journey.js:378, 459-463), stated when one is missing (parent W03 begin line).
    const t = ctx.data.hostMode !== 'read-only' ? 'Importing a Core policy needs a prepared host; this host is ' + (ctx.data.hostMode ?? 'unavailable') + '.' : 'Importing a Core policy needs the installed versions · see Version pins.';
    let line = out.beginHost.querySelector('.ws1-begin-line');
    if (!line) { line = node('p', '', 'ws1-begin-line ix-hint'); out.beginHost.prepend(line); }
    if (line.textContent !== t) line.textContent = t;
  }
  if (out.beginHost && !out.beginHost.querySelector('.ws1-resume')) {
    const p = node('p', null, 'ix-hint ws1-resume');
    p.append(document.createTextNode('To resume a saved draft, open it under '), link('Publish to members › Keep the draft', route('publish'), 'w3-cross'), document.createTextNode(' (Open a saved setup or a review workspace).'));
    out.beginHost.append(p);
  }
  if (out.scopeLine) { const t = readouts.scopeLine(ctx); if (out.scopeLine.textContent !== t) out.scopeLine.textContent = t; }
  if (out.notAsked && out.installedHost) {
    // The "Not asked" line is removed the moment a check in this region shows an answer (comparison D-W03-installed-after).
    // The panels' own answer areas: the node after "Check installed files and ownership" and after "Check native client
    // loading" (project-review.js:22-23, 193-194).
    const answered = [...out.installedHost.querySelectorAll('button')].filter(button => /^Check (installed files and ownership|native client loading)$/.test(button.textContent.trim()))
      .some(button => { const t = button.nextElementSibling?.textContent.trim() ?? ''; return t && !/…$/.test(t); });
    out.notAsked.hidden = answered || ctx.projectState !== readouts.PROJECT_WORDS.notAsked;
  }
  titleRevisions(ctx);
  if (out.accessRegion) {
    const hide = !out.accessRegion.body.firstElementChild || out.accessRegion.body.firstElementChild.hidden;
    // r12: Team access answers after its own request; "On this page" follows the region as it is now.
    if (out.accessRegion.hidden !== hide) { out.accessRegion.hidden = hide; $('w3-index').replaceChildren(); buildIndex(out); }
  }
}

// r4 C8: every shortened revision WS1 writes carries the full value in its element's title.
function titleRevisions(ctx) {
  const full = [ctx.published?.revision, publishedSelection()?.revision, currentPolicy()?.revision].filter(value => typeof value === 'string');
  if (!full.length) return;
  for (const root of document.querySelectorAll('.ws1-readout, #ws1-next-top, .ws1-checklist')) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let text = walker.nextNode(); text; text = walker.nextNode()) {
      const hit = full.find(value => text.nodeValue.includes(readouts.shortRevision(value)));
      if (hit && text.parentElement.title !== 'Revision ' + hit) text.parentElement.title = 'Revision ' + hit;
    }
  }
}

// WS2 place bar (replaces WS1's long left list of places). The same places and links, grouped by what they accomplish
// (NAV). Each place keeps WS1's state line in its accessible name and title; on screen only a small dot shows the state's
// tone, so the bar stays compact. The full lines are on the home cards and in the rail of the place itself.
// The bar uses short names for the longest places; the page title, crumb, home cards and the link's title keep WS1's names.
const SHORT = { catalog: 'Catalog', own: { admin: 'Own sources', user: 'Own material' }, publish: 'Publish', reuse: 'Reuse' };
const placeLabel = (role, id) => {
  if (id === 'record') return 'Overview';
  const s = SHORT[id];
  return (typeof s === 'string' ? s : s?.[role === 'admin' ? 'admin' : 'user']) ?? model[role][id]?.label ?? id;
};
function renderNav(navs, { role, order, current: currentId, ln, route }) {
  const groups = navGroups(role, order);
  const lines = Object.fromEntries(order.map(id => [id, ln[id]?.text ?? '']));
  const probe = currentId + '|' + JSON.stringify(order.map(id => [id, lines[id], ln[id]?.tone ?? '']));
  const entry = id => {
    const text = lines[id];
    const a = link('', route(id), 'w3-ledger-link ws2-nav-link');
    a.dataset.place = id;
    a.dataset.tone = ln[id]?.tone ?? 'neutral';   // r2 (U1): no line, no claim: never "saved" by default
    const dot = node('span', null, 'ws2-dot'); dot.setAttribute('aria-hidden', 'true');
    a.append(dot, node('span', placeLabel(role, id), 'w3-ledger-label'));
    a.setAttribute('aria-label', placeLabel(role, id) + (text ? ': ' + text : ''));
    a.title = (id === 'record' ? 'Overview' : model[role][id]?.label ?? id) + (text ? ' · ' + text : '') + (ln[id]?.full ? ' (revision ' + ln[id].full + ')' : '');   // r4 C8: full value
    if (id === currentId) a.setAttribute('aria-current', 'page');
    const li = node('li', null, 'ws2-nav-item'); li.append(a);
    return li;
  };
  let barRebuilt = false;
  for (const nav of navs) {
    if (nav.dataset.probe === probe) continue;
    if (nav.id === 'w3-ledger') barRebuilt = true;
    const before = nav.dataset.lines ? JSON.parse(nav.dataset.lines) : null;
    const list = node('ul', null, 'ws2-nav-groups');
    const home = node('li', null, 'ws2-nav-group ws2-nav-home');
    const homeList = node('ul', null, 'ws2-nav-items'); homeList.append(entry('record'));
    home.append(homeList);
    list.append(home);
    groups.forEach((group, index) => {
      const li = node('li', null, 'ws2-nav-group');
      const label = node('span', group.label, 'ws2-nav-label');
      label.id = nav.id + '-group-' + index;
      const items = node('ul', null, 'ws2-nav-items');
      items.setAttribute('aria-labelledby', label.id);
      for (const id of group.places) items.append(entry(id));
      li.append(label, items);
      list.append(li);
    });
    nav.replaceChildren(list);
    nav.dataset.probe = probe;
    nav.dataset.lines = JSON.stringify(lines);
    if (before) for (const a of nav.querySelectorAll('.ws2-nav-link')) if (before[a.dataset.place] !== undefined && before[a.dataset.place] !== lines[a.dataset.place]) {
      a.classList.add('w3-changed'); a.addEventListener('animationend', () => a.classList.remove('w3-changed'), { once: true });
    }
  }
  if (barRebuilt) fitNav();
  return ln;
}

// r2 (smaller fix: the bar wrapped at 1280 px for Enterprise User). The bar stays on one row by measuring, not by a
// guessed breakpoint: group labels are shown when they fit; if the row wraps they become visually hidden (still read
// as each list's name); if it still wraps the links tighten. A row that wraps even then wraps; nothing is cut off.
function fitNav() {
  const nav = $('w3-ledger');
  const wraps = () => {
    const links = nav.querySelectorAll('.ws2-nav-link');
    if (links.length < 2) return false;
    const first = links[0].getBoundingClientRect(), last = links[links.length - 1].getBoundingClientRect();
    return first.height > 0 && last.top > first.top + first.height / 2;
  };
  nav.classList.remove('ws2-compact', 'ws2-tight');
  if (!wraps()) return;
  nav.classList.add('ws2-compact');
  if (wraps()) nav.classList.add('ws2-tight');
}
let navWidth = 0;
new ResizeObserver(entries => {
  const width = Math.round(entries[0].contentRect.width);
  if (width !== navWidth) { navWidth = width; fitNav(); }
}).observe(document.querySelector('.ws2-navbar-inner'));
document.fonts?.ready.then(fitNav);

// WS2 state line in the context bar: the one fact a role most needs to see at all times. Admin: publication by origin
// (never "published" for a browser-local share; unknown while the managed policy is unread) and the review.
// Users: the state of their setup (WS1's home line).
function renderState(host, role, ln) {
  const chips = [];
  if (role === 'admin') {
    const { status } = managedWorkspace();
    if (status === 'signed-out') chips.push(['Members', 'Signed out of the team', 'wait']);
    else if (managedMode()) {
      const policy = currentPolicy();
      chips.push(['Members', policy ? 'Published · revision ' + readouts.shortRevision(policy.revision) : readouts.UNKNOWN_POLICY, policy ? 'saved' : 'wait', policy?.revision]);
    } else {
      const held = publishedSelection();
      chips.push(['Members', held ? 'Not published · revision ' + readouts.shortRevision(held.revision) + (held.origin === 'shared locally' ? ' shared in this browser' : ' opened from a file') : 'Not published · nothing shared', 'empty', held?.revision]);
    }
    if (ln.review) chips.push(['Review', ln.review.text, ln.review.tone]);
  } else if (ln.record) chips.push(['Your setup', ln.record.text, ln.record.tone]);
  const probe = JSON.stringify(chips);
  if (host.dataset.probe === probe) return;
  host.dataset.probe = probe;
  host.replaceChildren(...chips.map(([label, text, tone, full]) => {
    const chip = node('span', null, 'ws2-chip');
    chip.dataset.tone = tone;
    const dot = node('span', null, 'ws2-dot'); dot.setAttribute('aria-hidden', 'true');
    chip.append(dot, node('span', label, 'ws2-chip-label'), node('span', text, 'ws2-chip-text'));
    if (full) chip.title = 'Revision ' + full;
    return chip;
  }));
  host.hidden = !chips.length;
}

// WS2 home (Desks' start): one main action from the computed Next, then the places as cards framed by what they
// accomplish, each with WS1's state line. Redrawn from saved state after every write; rebuilt only when it changes.
function renderHome({ role, step, order, ln, next, route, ctx }) {
  const home = $('ws2-home');
  const actionHost = $('ws2-home-action');
  const show = step.id === 'record' && workspaceReady && !composed?.gated;
  home.hidden = !show;
  if (!show) { if (actionHost.childElementCount) actionHost.replaceChildren(); actionHost.dataset.probe = ''; home.dataset.probe = ''; return; }
  const d = ctx.draft;
  const empty = !d.clients.length && !d.items.length && !d.ownSources.length && !d.files.length && !d.firstTask && !d.source && !d.organization;
  const actionProbe = JSON.stringify([empty, next?.text, next?.place, next?.condition]);
  if (actionHost.dataset.probe !== actionProbe) {
    actionHost.dataset.probe = actionProbe;
    const parts = [];
    if (next && !next.condition && next.place && model[role][next.place]) {
      const a = link((empty ? 'Start with ' : 'Continue with ') + model[role][next.place].label, route(next.place), 'ix-primary ws2-main-action');
      a.append(icon('arrow-right', { size: 15 }));
      parts.push(a, node('p', next.text + '.', 'ws2-main-reason'));
    } else if (next?.condition) {
      const p = node('p', null, 'ws2-main-reason ws2-main-condition');
      p.append(node('b', 'Condition: '), document.createTextNode(next.text + '.'));
      parts.push(p);
    }
    actionHost.replaceChildren(...parts);
  }
  const probe = JSON.stringify([order, order.map(id => [ln[id]?.text, ln[id]?.tone]), next?.place, next?.condition]);
  if (home.dataset.probe === probe) return;
  home.dataset.probe = probe;
  const card = (title, purpose, entries, kind) => {
    const box = node('article', null, 'ws2-card');
    if (kind) box.dataset.kind = kind;
    const list = node('ul', null, 'ws2-card-list');
    for (const [id, label, text, tone, isNext] of entries) {
      const li = node('li');
      const a = link('', route(id), 'ws2-card-link');
      a.dataset.place = id;
      a.dataset.tone = tone;
      const dot = node('span', null, 'ws2-dot'); dot.setAttribute('aria-hidden', 'true');
      const name = node('span', null, 'ws2-card-place'); name.append(dot, document.createTextNode(label));
      a.append(name, node('span', text, 'ws2-card-state'));
      if (isNext) { a.dataset.next = 'true'; a.append(node('span', 'Next', 'ws2-card-next')); }
      li.append(a);
      list.append(li);
    }
    box.append(node('h3', title, 'ws2-card-title'), node('p', purpose, 'ws2-card-purpose'), list);
    return box;
  };
  const cards = navGroups(role, order).map(group => card(group.title, group.purpose,
    group.places.map(id => [id, model[role][id].label, ln[id]?.text ?? '', ln[id]?.tone ?? 'neutral', next?.place === id && !next.condition])));
  // r2 (smaller fix): these lines describe the utility, not a state; only Diagnostics reads when you ask (its own words).
  cards.push(card('Library and machine', 'Profiles to start from or share, machine checks and reports.',
    ['profiles', 'diagnostics', 'reports'].map(id => [id, model[role][id]?.label ?? ancillary[id].title, UTILITY_TEXT[id], UTILITY_TONE[id], false]), 'utilities'));
  $('ws2-cards').replaceChildren(...cards);
}

// WS2 rail on work places: the highlighted Next (WS1's sentence, moved here), then at most two facts about this place
// (its state line and how it keeps state), then "On this page". Hidden on the home and wherever it would be empty.
function renderRail({ role, step, ln }) {
  const rail = $('ws2-rail');
  const facts = $('ws2-facts');
  const isHome = step.id === 'record';
  const parts = [];
  if (!current.special && !isHome && workspaceReady && !composed?.gated) {
    // r2: "This place" carries the state dot; "Kept" describes how the place keeps state, so it has no dot. On narrow
    // screens "This place" is dropped (ws2.css, r2 narrow screens) because the Places summary right above says the same words.
    // Version pins and Organization show their draft status beside the controls.
    if (ln[step.id]?.text && !(role === 'admin' && LEAD_STATE.has(step.id))) parts.push(['This place', ln[step.id].text, ln[step.id].tone ?? 'neutral', 'place']);
    const how = keptHow(role, step.id);
    if (how) parts.push(['Kept', how, null, 'kept']);
  }
  const probe = JSON.stringify(parts);
  if (facts.dataset.probe !== probe) {
    facts.dataset.probe = probe;
    const dl = node('dl', null, 'ws2-fact-list');
    for (const [label, text, tone, kind] of parts) {
      const div = node('div', null, 'ws2-fact'); div.dataset.fact = kind;
      const dd = node('dd');
      if (tone) { div.dataset.tone = tone; const dot = node('span', null, 'ws2-dot'); dot.setAttribute('aria-hidden', 'true'); dd.append(dot); }
      dd.append(document.createTextNode(text));
      div.append(node('dt', label), dd);
      dl.append(div);
    }
    facts.replaceChildren(...(parts.length ? [dl] : []));
  }
  const hasNext = !$('ws1-next-top').hidden;
  rail.hidden = isHome || (!hasNext && !parts.length && !$('w3-index').childElementCount);
  view.dataset.rail = rail.hidden ? 'off' : 'on';
}

// One state-change announcement (F17; r3 R3). When a place's list line changes, that place is queued; the text is
// computed when it is spoken, from the lines at that moment, 1 s after the last write and never while a text field has
// focus. The line is emptied 4 s after it is spoken, and at once on a seat switch or on moving to another place.
let lastLines = null, announceTimer = null, clearTimer = null, pendingPlaces = new Set();
function announce(role, ln, seatKey) {
  const lines = Object.fromEntries(Object.entries(ln).map(([id, line]) => [id, line.text]));
  const keyNow = seatKey + '|' + role;
  if (!lastLines || lastLines.key !== keyNow) { lastLines = { key: keyNow, lines }; return; }
  for (const id of Object.keys(lines)) if (lines[id] !== lastLines.lines[id]) pendingPlaces.add(id);
  lastLines = { key: keyNow, lines };
  if (!pendingPlaces.size) return;
  clearTimeout(announceTimer);
  announceTimer = setTimeout(flushAnnouncement, 1000);
}
function flushAnnouncement() {
  const active = document.activeElement;
  if (active && active.matches?.('input:not([type=checkbox]):not([type=radio]), textarea, [contenteditable]')) {
    active.addEventListener('blur', () => { clearTimeout(announceTimer); announceTimer = setTimeout(flushAnnouncement, 1000); }, { once: true });
    return;
  }
  if (!current || !pendingPlaces.size) return;
  const { role, workspace } = current;
  const ctx = readouts.context({ role, draftKey: 'aih-workbench-draft:' + workspace.key, fullData: data, workspace });
  ctx.projectState = projectState(workspace.key, current.step.id === 'project' ? composed : null);
  const ln = readouts.lines(ctx);
  const text = [...pendingPlaces].filter(id => ln[id]).map(id => (model[role][id]?.label ?? id) + ': ' + ln[id].text).join('. ');
  pendingPlaces = new Set();
  $('ws1-announce').textContent = text;
  clearTimeout(clearTimer);
  clearTimer = setTimeout(() => { $('ws1-announce').textContent = ''; }, 4000);
}
function clearAnnouncement() {
  clearTimeout(announceTimer); clearTimeout(clearTimer);
  pendingPlaces = new Set(); lastLines = null;
  $('ws1-announce').textContent = '';
}

// r3 R4: Preview and install's state, read from the panels on screen: the Prepare section's status line (reviewed-change.js
// labels), the Plan preview status line (plan-preview.js) and the installed checks' answers. Per seat and this visit only:
// after leaving, an earlier answer is not kept (the original discards it), and the line says so.
const askedThisVisit = new Set();
function projectState(seatKey, out) {
  const W = readouts.PROJECT_WORDS;
  if (!out?.preview?.isConnected) return askedThisVisit.has(seatKey) ? W.earlier : W.notAsked;
  const prep = (out.statusLine?.textContent ?? '').trim();
  const preparing = (out.preparing?.textContent ?? '').trim();
  const planSection = [...host.querySelectorAll('section')].find(el => el.querySelector(':scope > h3')?.textContent === 'Plan preview');
  const plan = (planSection?.querySelector(':scope > [role=status]')?.textContent ?? '').trim();
  const installed = [...(out.installedHost?.querySelectorAll('button') ?? [])].filter(b => /^Check (installed files and ownership|native client loading)$/.test(b.textContent.trim()))
    .some(b => { const t = b.nextElementSibling?.textContent.trim() ?? ''; return t && !/…$/.test(t); });
  // r4 C1/C2: the answer of the panel whose control was pressed last (any Prepare in this place), then the Plan preview
  // and the installed checks. An answer WS1 does not recognise names no refuser; it points to the panel's own words.
  const prepareWord = t => /…$/.test(t) ? W.asking : /^Core prepared/.test(t) ? W.prepared : /^Review (cancelled|closed)/.test(t) ? W.cancelled
    : /^Core (completed|applied)/.test(t) ? W.applied : /^A setting changed/.test(t) ? W.stale : /^Native client check finished/.test(t) ? W.installed : W.notPrepared;
  const asked = lastAsk?.isConnected && out.preview.contains(lastAsk) || lastAsk === out.statusLine ? (lastAsk.textContent ?? '').trim() : '';
  let word = null;
  if (preparing || /…$/.test(asked) || /…$/.test(plan)) word = W.asking;
  else if (asked) word = prepareWord(asked);
  else if (prep) word = prepareWord(prep);
  else if (plan && plan !== 'Enter a folder inside the configured project.') word = /Nothing was written/.test(plan) ? W.plan : W.notPlanned;
  else if (installed) word = W.installed;
  if (word && word !== W.asking) askedThisVisit.add(seatKey);
  return word ?? (askedThisVisit.has(seatKey) ? W.earlier : W.notAsked);
}

// Redraw readouts after every write by anyone: the wrapped api (ws1-saved), other tabs (storage), and a comparison
// poll for writes outside the api (team selection import, local sharing, notes, Profiles, managed refresh). Reads only.
let lastSnapshot = '';
function snapshot() {
  if (!current) return '';
  const keys = Object.keys(localStorage).filter(key => key.startsWith('aih-workbench') || key.startsWith('aih-member-policy-seen'));
  return keys.sort().map(key => key + '=' + localStorage.getItem(key)).join('\n') + '|' + (currentPolicy()?.revision ?? '') + '|' + managedWorkspace().status;
}
const redraw = () => { lastSnapshot = snapshot(); draw(); };
window.addEventListener('ws1-saved', () => requestAnimationFrame(redraw));
window.addEventListener('storage', () => requestAnimationFrame(redraw));
setInterval(() => { const now = snapshot(); if (now !== lastSnapshot) redraw(); }, 500);
// Mirrors of panel output read in this visit (Team policy notice; the fit checks on Tools and bases) redraw when it changes.
let drawQueued = false;
new MutationObserver(() => {
  if (!(composed?.teamPolicy || composed?.fitScope || composed?.installedHost || composed?.preview || composed?.accessRegion) || drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(() => { drawQueued = false; draw(); });
}).observe(host, { subtree: true, childList: true });

// Focus (03 §9). Prepare pressed: the WS1 "Preparing…" line (role=status) takes focus at once (F16); when the panel's own
// status line gets text, the line empties and focus moves there; also after Cancel and Apply. Parent: W03 start.js 405-428.
let pressedGate = null, pressedFit = null, lastAsk = null;   // lastAsk: r4 C1, the status line of the control pressed last in Preview and install
host.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const name = button.textContent.trim();
  if (/^Check framework fit for /.test(name) && button.nextElementSibling?.matches('[role=status]')) { pressedFit = button.nextElementSibling; return; }
  if (!/^(Prepare|Cancel (this )?review|Apply|Review )/.test(name)) return;
  // r4 C1: the status line of the panel whose control was pressed. The Prepare project files section's line was moved to
  // the slot (with its Cancel and Apply); every other panel's line is its own section's. Only the first gets "Preparing…".
  const projectFiles = Boolean(composed?.statusLine && (composed.prepareSection?.contains(button) || composed.statusLine.parentElement?.contains(button)));
  let status = projectFiles ? composed.statusLine : null;
  for (let scope = button.closest('section'); !status && scope; scope = scope.parentElement?.closest('section')) status = scope.querySelector(':scope > [role=status]');
  if (!status) return;
  if (current?.step.id === 'project') lastAsk = status;
  pressedGate = { status, preparing: projectFiles ? composed.preparing : null };
  if (projectFiles && /^Prepare/.test(name) && composed.preparing) { composed.preparing.textContent = 'Preparing with Core…'; composed.preparing.focus(); }
}, true);
new MutationObserver(records => {
  if (pressedFit) {
    const text = pressedFit.textContent.trim();
    if (text && !/…$/.test(text)) { const el = pressedFit; pressedFit = null; el.tabIndex = -1; el.focus(); }
  }
  if (!pressedGate) return;
  const text = pressedGate.status.textContent.trim();
  if (text && !/…$/.test(text)) { const { status: line, preparing } = pressedGate; pressedGate = null; if (preparing) preparing.textContent = ''; line.tabIndex = -1; line.focus(); }
}).observe(host, { subtree: true, childList: true, characterData: true });

$('ix-motion').addEventListener('click', () => {
  paused = !paused;
  store(motionKey, paused);
  showMotion();
});
$('w3-skip').addEventListener('click', () => { const t = current?.step.id === 'record' ? $('ix-title') : $('ix-step-title'); t.focus(); t.scrollIntoView({ block: 'start' }); });
$('w3-ledger-narrow').addEventListener('keydown', event => {
  if (event.key === 'Escape' && event.currentTarget.open) { event.currentTarget.open = false; $('w3-ledger-summary').focus(); }
});
document.addEventListener('click', event => { if (event.target.closest('#w3-ledger-list a')) $('w3-ledger-narrow').open = false; });
for (const [id, key] of [['reports', 'review'], ['diagnostics', 'diagnostics'], ['profiles', 'profiles']]) {
  $(`ix-${id}`).prepend(icon(key, { size: 16 }));
}
// In-place links on the home (#ws1-team, #ws1-first-task): move focus without changing the address (a hash change would
// be read as a route; parent W03 regionLink).
document.addEventListener('click', event => {
  const a = event.target.closest('a[href^="#ws1-"]');
  if (!a) return;
  event.preventDefault();
  const target = document.getElementById(a.getAttribute('href').slice(1));
  if (!target) return;
  openFolds(target);
  target.scrollIntoView({ block: 'start' });
  const focusable = target.matches('input, select, textarea, button') ? target : target.querySelector('input, select, textarea, button, a[href]');
  (focusable ?? target).focus({ preventScroll: true });
});
// r4 C5: the Next sentence stays under the place title at every width (the r3 narrow move is removed).
$('ix-light').addEventListener('click', () => {
  store(themeKey, current?.theme === 'light' ? 'dark' : 'light');
  render();
});
matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (readStored(themeKey, null) === null) render(); });
window.addEventListener('hashchange', () => { adoptLegacyAddress(); render(true); });
adoptLegacyAddress();
render();
loadWorkbench().then(result => {
  Object.assign(data, result);
  if (current?.step.id === 'reports') { window.dispatchEvent(new Event('aih-workbench-data')); draw(); }
  else render(false, true);
}).catch(() => {
  data.gaps = { catalog: 'The Workbench host could not be reached.', clients: 'Core is unavailable.', tools: 'Core is unavailable.' };
  if (current?.step.id === 'reports') window.dispatchEvent(new Event('aih-workbench-data'));
  else render(false, true);
});

const openProject = () => fetch(managedMode() ? '/api/approved-enterprise' : '/api/approved-personal', { cache: 'no-store' })
  .then(response => response.json()).then(value => {
    if (value.status === 'configured' && typeof value.project === 'string') project = value.project;
  }).catch(() => {});
loadConfiguration().then(openProject).finally(() => {
  workspaceReady = true;
  render(false, true);
  void refreshPolicy().finally(() => {
    if (current.role === 'enterprise' || current.step.id === 'publish') render(false, true);
  });
});
