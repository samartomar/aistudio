// WS1 "One record, one review", revision 2 (answer-sheet home) — places, what each mounts per seat, and under which condition.
// Read by gen-homes.mjs and check-homes.mjs (and, in the build, served as approved/ws1-model.js).
// Parent: candidates/W03/design/places.mjs (units, exportedPanels, lifts, mounted()), revised for WS1's places.
// Sources: aih-ui@8bc3777 src/approved/journey.js (renderJourney 371-468, plan 296-369, files 272-294, targets 173-215),
// start.js (ancillary pages 18-22, 199-201) and the exported panel functions named below.
//
// A place mounts parts of three kinds:
//  - unit:   an original step rendered by the original renderJourney(stage, step, api); its conditions travel with it;
//            `detach` lists top-level nodes taken out before the unit is connected (mounted in another place instead);
//  - panel:  an exported panel function called by WS1's composition, with the condition journey.js applies, cited;
//  - own:    a WS1 readout or navigation (sends nothing it would not send in the original, saves nothing).

export const seats = {
  admin: { label: 'Enterprise Admin', record: 'Organization policy' },
  enterprise: { label: 'Enterprise User', record: 'Your setup' },
  individual: { label: 'Individual User', record: 'Your setup' },
};

// Original units (steps) and the panels they mount for each role (same ids and lists as W03's model, checked
// against coverage/row-map.json by check-homes.mjs §2).
export const units = {
  'admin:org': { step: 'org', gate: 'signed-out', panels: ['shell', 'teamEntry', 'orgDetails', 'clients', 'organizationIdentity', 'guidedSetup', 'renderPolicyAuthoring'] },
  'admin:versions': { step: 'versions', gate: 'signed-out', panels: ['renderVersionSets', 'catalogSets', 'planInputs', 'inputIdentities', 'contractMatrix'] },
  'admin:catalog': { step: 'catalog', gate: 'signed-out+version', panels: ['renderCatalog', 'catalogFacts', 'evidenceDetails', 'verifyCatalogDocument', 'recipeDocuments', 'planPreview', 'sourceMenu'] },
  'admin:byo': { step: 'byo', gate: 'signed-out+version', panels: ['sourceFiles', 'ownSources', 'approvalsPanel', 'recordCheck', 'authoredChanges', 'removalReview', 'personalFilePermission'] },
  'admin:scan': { step: 'scan', gate: 'signed-out+version', panels: ['repositoryScan', 'scanOutput', 'orgSelfScan', 'scanCoverage', 'advisoryPanel', 'renderScan', 'evidenceDetails', 'findingDecisions'] },
  'admin:review': { step: 'review', gate: 'signed-out+version', panels: ['reviewTeamSelection', 'renderPolicyAuthoring', 'coreDraftPreview', 'findingDecisionExports', 'surfaceHandoff', 'files', 'removalReview', 'workspaceSetup'] },
  'admin:publish': { step: 'publish', gate: 'signed-out+version', panels: ['reviewTeamSelection', 'publishPolicy', 'coreDraftPreview', 'findingDecisionExports', 'renderPolicyImport', 'renderPolicyWorkspace', 'policyPackage', 'policyHistory', 'planPreview', 'files', 'workspaceSetup'] },
  'enterprise:start': { step: 'start', gate: 'signed-out', panels: ['shell', 'teamEntry', 'policyCatalogSet', 'showEnterprisePolicy', 'managedNotice', 'compareDecisions', 'inputIdentities', 'contractMatrix', 'guidedSetup'] },
  'individual:start': { step: 'start', gate: 'signed-out', panels: ['shell', 'pinnedInputs', 'startSection', 'files', 'guidedSetup', 'catalogSets', 'contractMatrix'] },
  'user:clients': { step: 'clients', gate: 'signed-out', panels: ['targets', 'clients', 'baseReview', 'baseRoutes'] },
  'user:content': { step: 'content', gate: 'signed-out', panels: ['renderCatalog', 'catalogFacts', 'evidenceDetails', 'verifyCatalogDocument', 'recordCheck', 'sourceFiles', 'ownSources'], individual: ['authoredChanges'] },
  'user:tools': { step: 'tools', gate: 'signed-out', panels: ['renderToolSetup', 'supportingInstructions', 'recipeDocuments', 'renderToolReview', 'setupInputsPanel'] },
  'user:self-scan': { step: 'self-scan', gate: 'signed-out', panels: ['repositoryScan', 'scanOutput', 'scanCoverage', 'advisoryPanel', 'renderScan', 'evidenceDetails', 'findingDecisions'] },
  'user:preview': { step: 'preview', gate: 'signed-out', panels: ['plan', 'setupInputsPanel', 'projectInstructions', 'projectBatch', 'surfaceHandoff', 'files', 'planInputs', 'workspaceSetup',
    'projectPreparation', 'planPreview', 'reviewedChange', 'recipePreparation', 'installedRecovery', 'maintenancePanel'], individual: ['authoredChanges'], enterprise: ['enterprisePreparation'] },
  'user:files': { step: 'files', gate: 'signed-out', panels: ['files', 'workspaceSetup', 'maintenancePanel'], individual: ['pinnedInputs', 'catalogSets', 'authoredChanges'] },
  'any:profiles': { step: 'profiles', gate: 'signed-out (ancillary, no version notice)', panels: ['renderProfiles', 'renderProfileEffects', 'renderProfileSharing'] },
  'any:diagnostics': { step: 'diagnostics', gate: 'signed-out (ancillary, no version notice)', panels: ['renderDiagnostics', 'coreDiagnosticsControls', 'profileComparison', 'bindingInspection', 'trustRepairControls', 'inputIdentities'],
    individual: ['certificateExportControls', 'macosSessionControls', 'nativeClientPanel', 'nativeVerification'], enterprise: ['certificateExportControls', 'macosSessionControls', 'nativeClientPanel', 'nativeVerification'] },
  'any:reports': { step: 'reports', gate: 'signed-out (ancillary, no version notice)', panels: ['renderReports', 'reportRender'] },
};

// Exported panels WS1 composes itself, with the condition journey.js applies (cited). `nested` = panels inside it.
export const exportedPanels = {
  renderCatalog: { module: 'catalog.js', nested: ['catalogFacts', 'evidenceDetails'], condition: 'always (journey.js:410-413)' },
  verifyCatalogDocument: { module: 'catalog.js', condition: 'hostMode read-only (journey.js:414-415)' },
  recipeDocuments: { module: 'tool-documents.js', condition: 'admin catalog, read-only (journey.js:416-417)' },
  planPreview: { module: 'plan-preview.js', condition: 'admin catalog: read-only (journey.js:417-418)' },
  sourceMenu: { module: 'policy-authoring.js', condition: 'admin catalog: read-only (journey.js:419)' },
  recordCheck: { module: 'record-check.js', condition: 'users content: read-only (journey.js:421)' },
  sourceFiles: { module: 'source-files.js', condition: 'users content: always (journey.js:424)' },
  ownSources: { module: 'own-sources.js', nested: ['approvalsPanel'], condition: 'users content: always (journey.js:425); approvalsPanel admin only (own-sources.js:280)' },
  authoredChanges: { module: 'installed-changes.js', condition: 'Individual, read-only: mounted only with the preview unit in Preview and install (personal.js:7 via plan(), journey.js:337-341), revision 2 N4; the content step copy (journey.js:426) is not mounted, Your own material links to it' },
  renderToolSetup: { module: 'tool-setup.js', nested: ['supportingInstructions', 'recipeDocuments', 'renderToolReview'], condition: 'users tools: always (journey.js:443)' },
  setupInputsPanel: { module: 'setup-inputs.js', condition: 'users tools: read-only (journey.js:444-445)' },
  repositoryScan: { module: 'repository-scan.js', nested: ['scanOutput', 'orgSelfScan', 'scanCoverage', 'advisoryPanel', 'evidenceDetails'], condition: 'data.repositoryScanAvailable (journey.js:447)' },
  renderScan: { module: 'scan.js', nested: ['evidenceDetails', 'advisoryPanel', 'findingDecisions'], condition: 'always (journey.js:448)' },
  maintenancePanel: { module: 'installed-maintenance.js', condition: 'Enterprise User: read-only (journey.js:466); mounted in Preview and install only when the preview unit did not mount it (no published.source.commitSha, enterprise.js:6)' },
  surfaceHandoff: { module: 'surface-handoff.js', condition: 'users preview: read-only (journey.js:455); wraps the files buttons of the files unit' },
  projectBatch: { module: 'project-batch.js', condition: 'users preview: read-only (journey.js:334, 340), mounted with the preview unit in Preview and install (revision 2, F4); returns empty unless Individual or managed Enterprise (project-batch.js:6)' },
  planInputs: { module: 'input-identities.js', condition: 'users preview: read-only (journey.js:456-457)' },
  pinnedInputs: { module: 'catalog-sets.js', condition: 'Individual: on start and files, and on every step while versionUnavailable (journey.js:384-385)' },
  guidedSetup: { module: 'guided-setup.js', condition: 'lift (Admin from org, Enterprise User from start), see lifts' },
  renderPolicyAuthoring: { module: 'policy-authoring.js', condition: 'lift, see lifts' },
  renderPolicyImport: { module: 'policy-authoring.js', condition: 'lift, see lifts' },
};

export const lifts = [
  { panel: 'renderPolicyAuthoring', from: 'admin:org', to: 'admin:review', module: 'approved/policy-authoring.js', export: 'renderPolicyAuthoring', parent: 'W03',
    original_condition: 'org step: always (signed-out gate only; the version notice does not apply to org, journey.js:378, 403)',
    candidate_condition: 'Rules and review: always (signed-out gate only). When the review unit mounts its own copy (read-only and version set installed, organization.js:249-250), that copy is shown and the lifted one is not mounted; otherwise the lifted copy is mounted above the version notice or the legacy review. Exactly one copy in every condition.' },
  { panel: 'renderPolicyImport', from: 'admin:publish', to: 'admin:record', module: 'approved/policy-authoring.js', export: 'renderPolicyImport', parent: 'W03',
    original_condition: 'publish step: hostMode read-only, draft version set installed, not signed out (journey.js:374-381, 459-463; organization.js:260-261)',
    candidate_condition: 'Organization policy (home), region "Begin": same three conditions; otherwise the region states which one is missing.' },
  { panel: 'guidedSetup', from: 'admin:org', to: 'admin:record', module: 'approved/guided-setup.js', export: 'guidedSetup', parent: 'W01 (Start), W02 (Board)',
    original_condition: 'org step: always (signed-out gate only, journey.js:374-377, 402)',
    candidate_condition: 'Organization policy (home): always (signed-out gate only). Its "Workspace context" facts are drawn when the place mounts (guided-setup.js:96-100); CLI targets are chosen on the Organization place, so returning home re-draws it (comparison: "Selected targets: None" stays stale where both sit on one view).' },
  { panel: 'guidedSetup', from: 'enterprise:start', to: 'enterprise:record', module: 'approved/guided-setup.js', export: 'guidedSetup', parent: 'WS1 r3 (R19)',
    original_condition: 'start step: always (signed-out gate only, journey.js:374-377, 396)',
    candidate_condition: 'Your setup (home): always (signed-out gate only). The start step itself is the Team policy place (r3 R19), where its own copy of these two sections is taken out (inert); exactly one copy is shown.' },
];

// r3 R19: the Enterprise User's start step is the place "Team policy", first after the home.
const userPlaces = role => ({
  record: role === 'enterprise'
    ? { label: 'Your setup', group: 'Home', mounts: [{ own: 'answerSheet' }, { own: 'memberCondition' }, { panel: 'guidedSetup' }] }
    : { label: 'Your setup', group: 'Home', mounts: [{ own: 'answerSheet' }, { unit: role + ':start' }] },
  ...(role === 'enterprise' ? { team: { label: 'Team policy', group: 'Your team’s policy (read from the team)', mounts: [{ unit: 'enterprise:start', detach: ['guidedSetup'] }] } } : {}),
  targets: { label: 'Tools and bases', group: 'Your choices (saved in this browser)', mounts: [{ unit: 'user:clients' }, ...(role === 'individual' ? [{ own: 'setupMap' }] : []), { own: 'sameBaseLine' }, ...(role === 'enterprise' ? [{ own: 'offeredToolsLine' }] : [])] },
  catalog: { label: 'From the Catalog', group: 'Your choices (saved in this browser)', mounts: [{ panel: 'renderCatalog' }, { panel: 'verifyCatalogDocument' }, { panel: 'pinnedInputs', when: 'individual & versionUnavailable' }, ...(role === 'enterprise' ? [{ own: 'excludedCount' }] : [])] },
  own: { label: 'Your own material', group: 'Your choices (saved in this browser)', mounts: [{ own: 'ownSummary' }, { panel: 'sourceFiles' }, { panel: 'ownSources' }, { panel: 'recordCheck' }, ...(role === 'individual' ? [{ own: 'authoredLink' }] : []), { panel: 'pinnedInputs', when: 'individual & versionUnavailable' }] },
  'tool-setup': { label: 'Guides and Tool Setup', group: 'Your choices (saved in this browser)', mounts: [{ panel: 'renderToolSetup' }, { panel: 'setupInputsPanel' }, { panel: 'pinnedInputs', when: 'individual & versionUnavailable' }] },
  evidence: { label: 'Evidence', group: 'Evidence (read when you ask)', mounts: [{ own: 'onThisSetup' }, { panel: 'renderScan' }, { panel: 'repositoryScan' }, { panel: 'pinnedInputs', when: 'individual & versionUnavailable' }] },
  project: { label: 'Preview and install', group: 'This project folder (read from Core when you ask)', mounts: [{ unit: 'user:preview', detach: ['surfaceHandoff', 'files', 'planInputs'] },
    { own: 'reviewSlot' },
    ...(role === 'enterprise' ? [{ panel: 'maintenancePanel', when: 'enterprise & read-only & !published.source.commitSha' }] : [])] },
  reuse: { label: 'Reuse this setup', group: 'Keep and reuse', mounts: [{ unit: 'user:files', detach: ['maintenancePanel', 'authoredChanges'] }, { panel: 'surfaceHandoff' }, { panel: 'planInputs' }, { own: 'setupReceipt' }] },
  profiles: { label: 'Profiles', group: 'Utilities', mounts: [{ unit: 'any:profiles' }] },
  diagnostics: { label: 'Diagnostics', group: 'Utilities', mounts: [{ unit: 'any:diagnostics' }] },
  reports: { label: 'Reports', group: 'Utilities', mounts: [{ unit: 'any:reports' }] },
});

export const places = {
  admin: {
    record: { label: 'Organization policy', group: 'Home', mounts: [{ own: 'answerSheet' }, { panel: 'renderPolicyImport' }, { panel: 'guidedSetup' }] },
    organization: { label: 'Organization', group: 'The policy draft (saved in this browser)', mounts: [{ unit: 'admin:org', detach: ['renderPolicyAuthoring', 'guidedSetup'] }] },
    versions: { label: 'Version pins', group: 'The policy draft (saved in this browser)', mounts: [{ unit: 'admin:versions' }] },
    catalog: { label: 'From the Catalog', group: 'The policy draft (saved in this browser)', mounts: [{ panel: 'sourceMenu' }, { panel: 'renderCatalog' }, { panel: 'verifyCatalogDocument' }, { panel: 'recipeDocuments' }, { panel: 'planPreview' }] },
    own: { label: 'The organization’s own sources', group: 'The policy draft (saved in this browser)', mounts: [{ unit: 'admin:byo' }] },
    evidence: { label: 'Evidence', group: 'Evidence (read when you ask)', mounts: [{ own: 'onThisSetup' }, { panel: 'renderScan' }, { panel: 'repositoryScan' }] },
    review: { label: 'Rules and review', group: 'Toward members', mounts: [{ unit: 'admin:review' }, { panel: 'renderPolicyAuthoring' }] },
    publish: { label: 'Publish to members', group: 'Toward members', mounts: [{ unit: 'admin:publish', detach: ['renderPolicyImport'] }, { own: 'beforePublishing' }, { own: 'draftAgainstHeld' }] },
    profiles: { label: 'Profiles', group: 'Utilities', mounts: [{ unit: 'any:profiles' }] },
    diagnostics: { label: 'Diagnostics', group: 'Utilities', mounts: [{ unit: 'any:diagnostics' }] },
    reports: { label: 'Reports', group: 'Utilities', mounts: [{ unit: 'any:reports' }] },
  },
  enterprise: userPlaces('enterprise'),
  individual: userPlaces('individual'),
};

// Every step id the original panels pass to api.route(...) (and every original step id) resolves to a place.
// null = not a step of this seat in the original either; the original then shows the seat's last step, WS1 its last place.
export const routes = {
  admin: { org: 'organization', versions: 'versions', catalog: 'catalog', byo: 'own', scan: 'evidence', review: 'review', publish: 'publish',
    start: null, clients: null, content: null, tools: null, 'self-scan': null, preview: null, files: null,
    profiles: 'profiles', diagnostics: 'diagnostics', reports: 'reports', record: 'record', organization: 'organization', own: 'own', evidence: 'evidence' },
  enterprise: { start: 'team', team: 'team', clients: 'targets', content: 'catalog', tools: 'tool-setup', 'self-scan': 'evidence', preview: 'project', files: 'reuse',
    org: null, versions: null, catalog: 'catalog', byo: null, scan: null, review: null, publish: null,
    profiles: 'profiles', diagnostics: 'diagnostics', reports: 'reports', record: 'record', targets: 'targets', own: 'own', 'tool-setup': 'tool-setup', evidence: 'evidence', project: 'project', reuse: 'reuse' },
  individual: { start: 'record', clients: 'targets', content: 'catalog', tools: 'tool-setup', 'self-scan': 'evidence', preview: 'project', files: 'reuse',
    org: null, versions: null, catalog: 'catalog', byo: null, scan: null, review: null, publish: null,
    profiles: 'profiles', diagnostics: 'diagnostics', reports: 'reports', record: 'record', targets: 'targets', own: 'own', 'tool-setup': 'tool-setup', evidence: 'evidence', project: 'project', reuse: 'reuse' },
};

// Regions inside each place (04-interiors.md): which region a panel lands in. Keyed `<seat>:<place>` first, then `<place>`.
export const regions = {
  'admin:record': { renderPolicyImport: 'Begin', guidedSetup: 'Workspace context (as read when this place opened)', answerSheet: 'The policy as members will receive it' },
  'enterprise:record': { guidedSetup: 'Workspace context (as read when this place opened)', answerSheet: 'Your setup, per Tool', memberCondition: 'Your setup, per Tool', shell: 'Your setup' },
  'enterprise:team': { shell: 'Team policy', teamEntry: 'Team policy', showEnterprisePolicy: 'Team policy', managedNotice: 'Team policy · Trusted policy source', compareDecisions: 'Team policy · Why a choice is allowed or refused',
    policyCatalogSet: 'Inputs this policy uses', inputIdentities: 'Inputs this policy uses', contractMatrix: 'Inputs this policy uses' },
  'admin:organization': { teamEntry: 'Team access', orgDetails: 'Who this policy is for', clients: 'CLI targets', organizationIdentity: 'Identity and accountable person', shell: 'Who this policy is for' },
  versions: { renderVersionSets: 'Version set', catalogSets: 'Catalog data', planInputs: 'Plan inputs and provenance', inputIdentities: 'Plan inputs and provenance', contractMatrix: 'Plan inputs and provenance' },
  'admin:catalog': { sourceMenu: 'Approve whole sources', renderCatalog: 'Browse', catalogFacts: 'Browse', evidenceDetails: 'Browse · Inspect', verifyCatalogDocument: 'Check documents and routes',
    recipeDocuments: 'Check documents and routes', planPreview: 'What members’ CLIs would receive (plan preview)' },
  'admin:own': { sourceFiles: 'Source and supporting files', ownSources: 'Recorded sources', approvalsPanel: 'Recorded sources · MCP approvals', recordCheck: 'Check a content record',
    personalFilePermission: 'Members’ personal instruction file', authoredChanges: 'Installed changes', removalReview: 'Installed changes' },
  evidence: { onThisSetup: 'On this setup', repositoryScan: 'Scan your material', scanOutput: 'Scan your material', orgSelfScan: 'Scan your material · the organization’s repository', scanCoverage: 'Coverage',
    advisoryPanel: 'Evidence for one item', renderScan: 'Evidence for one item', evidenceDetails: 'Evidence for one item', findingDecisions: 'Evidence for one item · Finding review notes', pinnedInputs: 'Saved versions' },
  review: { renderPolicyAuthoring: 'Rules for members', coreDraftPreview: 'Check with Core', reviewTeamSelection: 'Record the review', findingDecisionExports: 'Record the review',
    surfaceHandoff: 'Continue elsewhere', files: 'Continue elsewhere', removalReview: 'Installed changes', workspaceSetup: 'Continue elsewhere' },
  publish: { beforePublishing: 'Before publishing', draftAgainstHeld: 'Before publishing', publishPolicy: 'Publish', reviewTeamSelection: 'Publish', findingDecisionExports: 'Publish', coreDraftPreview: 'Check with Core',
    renderPolicyWorkspace: 'Review workspace', policyPackage: 'Publish', policyHistory: 'Revision history', planPreview: 'What members’ CLIs would receive', files: 'Keep the draft', workspaceSetup: 'Keep the draft' },
  record: { teamEntry: 'Team access', startSection: 'Begin', files: 'Begin', pinnedInputs: 'Inputs this setup uses', catalogSets: 'Inputs this setup uses', contractMatrix: 'Inputs this setup uses',
    inputIdentities: 'Inputs this setup uses', policyCatalogSet: 'Inputs this setup uses', showEnterprisePolicy: 'Team policy', managedNotice: 'Team policy · Trusted policy source',
    compareDecisions: 'Team policy · Why a choice is allowed or refused', guidedSetup: 'Workspace context (as read when this place opened)', shell: 'Your setup', answerSheet: 'Your setup, per Tool' },
  targets: { targets: 'Tools', clients: 'Tools', baseReview: 'A base for each Tool', baseRoutes: 'A base for each Tool', setupMap: 'Setup map', sameBaseLine: 'A base for each Tool', offeredToolsLine: 'Tools' },
  catalog: { renderCatalog: 'Browse', catalogFacts: 'Browse', evidenceDetails: 'Browse · Inspect', verifyCatalogDocument: 'Check a Catalog document', pinnedInputs: 'Saved versions', excludedCount: 'Browse' },
  own: { ownSummary: 'What you have recorded', sourceFiles: 'Source and supporting files', ownSources: 'Recorded sources', recordCheck: 'Check a content record', authoredLink: 'Changes authored in a project folder', pinnedInputs: 'Saved versions' },
  'tool-setup': { renderToolSetup: 'Tool Setup', supportingInstructions: 'Instructions for this combination', recipeDocuments: 'Recipe documents', renderToolReview: 'Preview per Tool', setupInputsPanel: 'Settings entered once', pinnedInputs: 'Saved versions' },
  project: { projectPreparation: 'This project folder', reviewSlot: 'Review and approve', reviewedChange: 'Review and approve', projectBatch: 'Other project folders', workspaceSetup: 'Other project folders', plan: 'Ask Core: preview and prepare · Draft selections',
    setupInputsPanel: 'Ask Core: preview and prepare · Draft selections', planPreview: 'Ask Core: preview and prepare · Plan preview', enterprisePreparation: 'Ask Core: preview and prepare · Prepare', recipePreparation: 'Ask Core: preview and prepare · Prepare',
    projectInstructions: 'Ask Core: preview and prepare · Instructions for this combination', installedRecovery: 'Installed now: check, update, remove · Files and ownership', maintenancePanel: 'Installed now: check, update, remove · Updates and kept choices',
    authoredChanges: 'Installed now: check, update, remove · Changes from your folder' },
  reuse: { setupReceipt: 'What the setup file holds (every field the export writes)', files: 'Setup file and another surface', pinnedInputs: 'Inputs this setup uses', catalogSets: 'Inputs this setup uses', workspaceSetup: 'Workspace declaration',
    surfaceHandoff: 'Setup file and another surface', planInputs: 'Plan inputs' },
  profiles: { renderProfiles: 'Library', renderProfileEffects: 'Selected Profile', renderProfileSharing: 'Selected Profile · Share' },
  diagnostics: { renderDiagnostics: 'This machine', coreDiagnosticsControls: 'Core and documents', profileComparison: 'This machine', bindingInspection: 'This project',
    trustRepairControls: 'Trust and repairs', certificateExportControls: 'Trust and repairs', macosSessionControls: 'Trust and repairs', inputIdentities: 'Core and documents · Inputs and provenance',
    nativeClientPanel: 'Each Tool · native loading', nativeVerification: 'Each Tool · native loading' },
  reports: { renderReports: 'Console', reportRender: 'Console' },
};
export const regionOf = (seat, place, panel) => regions[seat + ':' + place]?.[panel] ?? regions[place]?.[panel];

// Mounted panel set of a place for a seat (all conditions together). 'shell' and 'ledger' are WS1's own, on every place.
export function mounted(seat, placeId) {
  const place = places[seat][placeId];
  const set = new Set(['shell', 'ledger']);
  for (const part of place.mounts) {
    if (part.unit) {
      const unit = units[part.unit];
      for (const panel of [...unit.panels, ...(unit[seat] ?? [])]) if (!(part.detach ?? []).includes(panel)) set.add(panel);
    } else if (part.panel) {
      set.add(part.panel);
      for (const nested of exportedPanels[part.panel]?.nested ?? []) if (!(nested === 'approvalsPanel' && seat !== 'admin') && !(nested === 'orgSelfScan' && seat !== 'admin')) set.add(nested);
    } else if (part.own) set.add(part.own);
  }
  return set;
}
