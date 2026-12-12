import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const assets = new URL('../public/assets/aistudio/', import.meta.url);
const bundles = readdirSync(assets).filter(name => /^workbench-pinned-api-.*\.txt$/.test(name));
assert.equal(bundles.length, 1, 'Expected one current Workbench text handoff');
const sections = readFileSync(new URL(bundles[0], assets), 'utf8').split(/^===== (.+?) =====\r?$/m);
const files = new Map();
for (let i = 1; i < sections.length; i += 2) files.set(sections[i], sections[i + 1]);
const evidence = name => JSON.parse(files.get(name));
const data = name => JSON.parse(readFileSync(new URL(`../src/data/${name}.json`, import.meta.url), 'utf8'));

const catalog = evidence('captures/authoring-catalog.json');
const { state, catalogPin, verification, frameworks, items } = catalog;
assert.deepEqual(data('pinnedCatalog'), { state, catalogPin, verification, frameworks, items });

const { content, ...review } = evidence('captures/policy-review-preview.json');
const { entries } = content;
const obligationCounts = {};
for (const entry of entries) {
  obligationCounts[entry.obligation] = (obligationCounts[entry.obligation] ?? 0) + 1;
}
assert.deepEqual(data('pinnedCaptures'), {
  pins: evidence('pins.json'),
  identities: evidence('captures/installed-and-catalog-identities.json'),
  scanEvidence: evidence('captures/scan-evidence.json'),
  catalogPlan: evidence('captures/catalog-plan.json'),
  missingPlanSelection: evidence('captures/missing-plan-selection.json'),
  policyPreview: {
    ...review, schema: content.schema, policyId: content.id, sources: content.sources,
    entriesCount: entries.length, entriesSample: entries.slice(0, 6), obligationCounts,
    nonProhibitedEntries: entries.filter(entry => entry.obligation !== 'prohibited'),
  },
  policyRefusal: evidence('captures/policy-review-refusal.json'),
  recorded: {
    adminTeamSelection: evidence('recorded/admin-team-selection.json'),
    draftVersionPins: evidence('recorded/draft-version-pins.json'),
    individualSetup: evidence('recorded/individual-setup.json'),
  },
});
console.log(`Pinned fixtures match the handoff (${frameworks.length} frameworks, ${items.length} items, ${entries.length} preview entries).`);
