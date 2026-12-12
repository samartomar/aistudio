# Workbench roles and user journeys

The approved *Connected AIHQ journey* specification (revision 0.2, October 15) describes three operating roles. The prototype calls the organization author **Enterprise Admin**, the enterprise developer **Enterprise User**, and the personal author **Individual User**. The following excerpt preserves the original role names and walkthroughs.

The product has three distinct roles in these flows. A person may occupy more
than one role; this is not a new account, permission-role system or capability
tier. An organization author creates the governing baseline. An Enterprise
developer selects within it. A Vibe coder owns their personal choices without
that organization boundary. Saying only “personal and Enterprise variants” does
not specify the organization author's experience.

The following information inventory is a proposed presentation of already retained
choices and contracts. Ask for information when it enables the selected action;
do not turn every row into mandatory onboarding. Reuse known/detected values with
their provenance and permit correction. Standalone machine repair still needs
neither a project description nor a policy-authoring questionnaire.

| Role | Information supplied or confirmed | Information AIHQ must explain | Usable output |
| --- | --- | --- | --- |
| Vibe coder / personal author | What they want to accomplish or fix; selected clients; project/workspace when relevant; existing setup or imported choices; chosen content, ordinary configuration and any requested trial limits | What is already usable; which proposed capability helps the goal; prerequisites/access and dependencies; native-client gaps; relevant findings and unknown costs; what will change and how to verify it | Understandable personal choices and a saved Vibe execution policy when composition is requested, or a policy-free repair route; reviewed local actions, scoped verification and next steps |
| Organization author | Intended governed scope and existing baseline if any; selected content/revisions; required, recommended, permitted and prohibited choices; settings/customization boundaries; supported clients and required controls; organization review decisions/expectations; the intended authority source | Developer-visible requirements versus suggestions; the full dependency set; contradictions and unsupported controls; evidence coverage and attributed judgments; which changes affect existing derived choices; what the authored policy can actually enforce | A consistent organization-policy candidate, readable explanation of developer choices/constraints, exact identity/provenance and an explicit distribution/authority handoff; saving a draft does not activate authority or prove rollout |
| Enterprise developer | Organization source selected through the caller's trusted host configuration; project/workspace and clients; choices and permitted customization; ordinary local inputs and checkout bindings | Which source/revision currently governs; required baseline versus optional choices; inherited versus personal decisions; unsupported or withdrawn requirements; proposed local effects, missing inputs and resolution paths | A derived execution policy within current authority, reviewed local setup and scoped proof; useful editing and independent standalone repair remain available |

An imported derived policy cannot choose or redirect its own organization authority.
Display the independently selected source and resolved revision. Organization
authority, optional Scan producer trust, human evidence review and authorization
to apply local changes remain separate decisions. No organization identity field
or uploaded file confers authority by itself.

**Personal authoring walkthrough.** A person says “help me work on this web app
with my existing AI client.” AIHQ exposes the selected project/client, explains
the existing usable setup and relevant gaps, then offers understandable content
choices with dependencies and unknowns. The person can keep existing content,
change selections, save/reopen their choices and inspect proposed effects without
hand-editing hashes or knowing package internals. After a user-triggered action,
the result says what was applied, what was actually checked and what remains.
Optional findings review is available, but selecting unscanned content does not
invent a mandatory personal review. The precise goal-to-choice interaction remains
to design; this example does not promise an implemented recommendation algorithm.

**Organization authoring walkthrough.** An author starts from an existing baseline
or supported content choices, states the governed scope, sets obligations and
allowed variation, and reviews items with their required dependencies. AIHQ shows
the resulting developer choices and any contradiction—for example, a required
item depending on prohibited content—before calling the baseline consistent.
Show an illustrative derived selection for each declared supported scope, including
an unsupported required-control case. The author can review findings and record
organization decisions without turning Scan output into Core's decision maker.
Saving/exporting the candidate yields a versioned artifact and a clear handoff;
publication, source selection and current-authority resolution are distinct steps.
The preview is a proposed acceptance aid, not evidence that developer machines have
received the policy or that rollout is complete.

**Enterprise consumption walkthrough.** A developer opens the configured authority
source, sees its resolved revision and their required/optional choices, selects
within the allowed variation and prepares local work. Requirements unsupported by
the selected client remain unsatisfied; guidance cannot replace enforcement.
Later source withdrawal or changes identify the affected choices without silently
rewriting personal intent, uninstalling content or blocking policy-free repair.
Organization authoring and developer selection must be tested as two connected
roles, rather than testing only a prebuilt policy in an Enterprise execution run.

## Workbook setup flows

The steps below come from the **Player setup flows** sheet in [Dark Workbench acceptance](workbooks/Dark%20Workbench%20acceptance.xlsx). They describe the proposed experience. Use the linked capability IDs to find the expected outcome in [the acceptance checks](role-checks.csv), then record what the current prototype actually does.

### Enterprise Admin

**1. Set up the organization**

Enter the Enterprise Admin workspace. Enter the organization name and short ID, accountable approver, and location where members will read the policy.

- Expected outcome — An identifiable organization and policy destination.
- Alternative or recovery — For an existing organization, import its policy and resume the saved draft.
- Capability IDs — ENTRY-003, POL-001, POL-012

**2. Choose versions and a starting policy**

Select supported Core, Catalog and Scan versions. Start from a template or the imported policy. Show the active Catalog data revision and Scan evidence release alongside the software versions.

- Expected outcome — A versioned draft. Browsing and preview use those same inputs.
- Alternative or recovery — If a combination is unavailable, show the reason and keep the saved pins. Changing a pin exposes the affected decisions.
- Capability IDs — VER-001, VER-002, VER-003, VER-004, VER-005, POL-002

**3. Add the sources to review**

Select frameworks, individual items and tools from the pinned Catalog, inspect published Profiles, or use Bring Your Own for the organization’s repo. Combine sources as needed. Identify each revision, relevant paths or items, and target clients.

- Expected outcome — A review queue that identifies which items came from Catalog and which came from the organization.
- Alternative or recovery — Queue additional items from the same source once. A private repo can be supplied as a local checkout the admin can access.
- Capability IDs — BROWSE-001, BYO-001, BYO-003, BYO-009

**4. Scan the organization's own repo**

Open the queued repo and start Scan on its local checkout. Record the actual input and run result. If Workbench is hosted, carry the exact local scan command into the workspace and import the report back into the same review.

- Expected outcome — A completed report bound to the content actually scanned, with coverage and readable findings.
- Alternative or recovery — A failed or incomplete run stays visible and can be retried. A matching existing report may be imported. Local modifications must remain identifiable when comparing with a commit.
- Capability IDs — SELF-001, SELF-002, SELF-003, SELF-004, SCAN-001, SCAN-012

**5. Review evidence and record the decision**

Open findings and source locations. Check coverage, evidence identity and applicability. Record the accountable reviewer, reason, applicable scope and any accepted conditions or follow-up.

- Expected outcome — An attributable human decision linked to exact evidence. The original Scan finding stays available.
- Alternative or recovery — Flag a report for the wrong revision or missing coverage. Save an unfinished review and resume it later.
- Capability IDs — EVID-001, EVID-002, EVID-005, POL-006, POL-007, POL-008, POL-015

**6. Define what the organization permits**

Approve the menu of complete frameworks and tools that Enterprise Users may choose. Set source, item and category exceptions; specify allowed host targets and MCP configuration permissions.

- Expected outcome — A policy describing permitted choices and conditions. Each Enterprise User can choose their own base per CLI within it.
- Alternative or recovery — Preview a permitted case and a refused case. Open the deciding rule and correct unintended outcomes.
- Capability IDs — POL-003, POL-004, POL-005, POL-016

**7. Check, save and export**

Review the changes against the prior revision, validate the complete policy, and save the reviewed draft. Export the policy and its evidence references or companion evidence for handoff.

- Expected outcome — A complete, identifiable revision ready to publish or distribute.
- Alternative or recovery — Undo an edit, reset the draft or reimport an export to verify the round trip. A stale confirmation returns to the latest review.
- Capability IDs — POL-005, POL-009, POL-010, POL-011, POL-012, POL-014, POL-017

**8. Publish and verify the handoff**

Publish the reviewed revision at the organization-controlled repository/ref/path, or distribute the approved policy file through the organization's file route. Give the Enterprise User the read location or exact file.

- Expected outcome — The Enterprise User opens the intended revision and sees the same allowed frameworks, tools and reasons. That completes the handoff.
- Alternative or recovery — Where only export or a repository handoff is implemented, show it as pending until the reviewed revision is available to a member. A saved local draft is an earlier milestone.
- Capability IDs — POL-013, POL-011, POL-010

**9. Return when the source or versions change**

Reopen the published policy, update the relevant pin, rescan changed repo content and compare with the last decision. Review affected approvals and publish a new revision.

- Expected outcome — A new active revision with traceable changes. Earlier decisions remain tied to their original evidence.
- Alternative or recovery — Keep the current published revision identifiable while the replacement is under review.
- Capability IDs — VER-002, VER-003, SELF-005, EVID-004, POL-017, POL-013


### Enterprise User

**1. Open the team policy**

Enter the intended team workspace. Open the admin's policy through its read-only GitHub location or the supplied local policy file. Inspect organization, revision, approved choices and reasons.

- Expected outcome — A setup governed by the intended policy revision.
- Alternative or recovery — If the location cannot be read or the revision differs, show the discrepancy before applying anything.
- Capability IDs — ENTRY-003, READ-001, READ-002, READ-003, VER-004

**2. Choose workspace, scope and CLIs**

Choose the project or supported user-wide scope, then multi-select the CLIs to configure. Keep selections when switching between client details.

- Expected outcome — The target workspace and a persistent list of clients.
- Alternative or recovery — Show unsupported scope or host combinations for each client and keep the choices that can proceed.
- Capability IDs — ENTRY-006, SET-001, SET-003, SET-005

**3. Choose a complete base per CLI**

Choose one approved base per CLI or reuse one across compatible CLIs. A personal, team, imported or published Profile can prefill choices and a first task. AIH Guide starts selected wherever permitted and can be deselected.

- Expected outcome — An explicit base and supported installation route for each CLI.
- Alternative or recovery — Example from the kit: AIH Extensions on Claude Code and EGM on Kiro. If a base is unavailable for a client, show the missing route and keep the other client's choice.
- Capability IDs — SET-002, SET-003, READ-003, PROF-003, PROF-005, PROF-006

**4. Add extras and configure tools**

Compare permitted extras, including skills from another framework, and edit any guidance for using them with the base. In Tool Setup, review the preselected recipes, opt out as needed, choose target CLIs and enter shared inputs once. Review per-client prerequisites.

- Expected outcome — A configured draft showing the base, extras and tool status per client.
- Alternative or recovery — A missing qualification stays incomplete. Undo one choice or reset the draft while preserving unrelated clients.
- Capability IDs — BROWSE-001, BROWSE-003, SET-004, SET-006, TOOL-001, TOOL-002, TOOL-003, TOOL-004

**5. Preview and approve locally**

Review Core's proposed file, hook and settings changes, policy decisions and conflicts per target. Decide whether to include the instruction edits. Confirm the preview honors opt-outs before approving the local operation.

- Expected outcome — A local receipt identifying the approved changes, clients and result.
- Alternative or recovery — Cancel without writing. If inputs, ownership or policy change, refresh the preview and review it again.
- Capability IDs — APPLY-001, APPLY-002, APPLY-003, APPLY-004, CORE-030

**6. Verify and use the setup**

Check placed files, current policy admission and native loading separately. Run the intended first task where supported.

- Expected outcome — A per-CLI result that names the deepest check actually completed.
- Alternative or recovery — A project-file placement can pass while native load is unverified. Open Diagnostics for a failure or a skipped check.
- Capability IDs — CHECK-001, CHECK-002, MAINT-001, RPT-001

**7. Return and reconfigure**

Reopen Installed or the saved setup with the prior opt-outs. Review policy changes, accept or decline updates to the combination’s instructions, and recheck the affected CLI after an update or removal.

- Expected outcome — An updated setup that preserves other clients and user-owned files.
- Alternative or recovery — Export your own setup file and reopen it in a different repo. Rebind the target, review the current policy and preview again. Save reusable content as a separate Profile. Undo a draft choice or review an installed change through Core.
- Capability IDs — MAINT-001, MAINT-002, MAINT-003, MAINT-004, MAINT-006, PROF-004, TOOL-004


### Individual User

**1. Start in a personal workspace**

Choose Individual setup. Pick the project or supported user-wide scope and multi-select the CLIs. The starting point can be a fresh Catalog setup, a saved/imported Profile or an existing personal setup.

- Expected outcome — A personal draft with client and scope choices, independent of organization enrollment.
- Alternative or recovery — Reopen a saved setup with its recorded versions, or select supported versions for this personal draft.
- Capability IDs — ENTRY-002, ENTRY-006, SET-001, SET-005, VER-001, VER-002, PROF-004, PROF-006, BYO-007

**2. Bring existing work or explore Catalog**

For Bring Your Own, select local material outside Catalog and inspect its identity, existing files and settings. For Catalog, browse or compare choices. Both paths can contribute to the same setup.

- Expected outcome — The draft shows what the user already owns, what Catalog supplies and what should be retained.
- Alternative or recovery — An individual can inspect available evidence or run the existing scanner on accessible local material. Report missing evidence or unsupported ingestion explicitly.
- Capability IDs — BYO-007, BYO-008, BROWSE-001, BROWSE-003, EVID-001, SCAN-001, CORE-008

**3. Choose a base for each CLI**

Choose a complete compatible base per CLI, reuse one across CLIs, or preview a saved, imported or published Profile. Review how the base fits alongside personal material. AIH Guide starts selected and can be deselected.

- Expected outcome — A per-CLI setup with a concrete base and clear file ownership and conflicts.
- Alternative or recovery — For example, choose Superpowers for Codex and Kiro where supported. Change one assignment without clearing the other.
- Capability IDs — SET-002, SET-003, SET-005, PROF-003, CORE-015

**4. Add extras and configure tools**

Add optional skills, including ones from another framework, and edit instructions for using them with the base. In Tool Setup, review the preselected recipes, opt out as needed, choose the target CLIs and configure the group once. Review prerequisites and optional inputs.

- Expected outcome — A personal configuration ready for preview, including any setup the platform cannot yet perform.
- Alternative or recovery — Undo one choice, reset a draft, or save an incomplete selection for later.
- Capability IDs — SET-004, SET-006, SET-008, TOOL-001, TOOL-002, TOOL-003, TOOL-004, MAINT-006

**5. Preview and approve locally**

Review Core's proposed writes, merges and conflicts against personal files and settings. Decide whether to include the instruction edits. Confirm the preview honors opt-outs, then approve the intended local changes.

- Expected outcome — A receipt for changes the Individual User approved on their own machine.
- Alternative or recovery — Cancel without writing. If a previously inspected file changes, request a fresh preview before applying.
- Capability IDs — APPLY-001, APPLY-002, APPLY-003, APPLY-004, CORE-015

**6. Verify and save a reusable Profile**

Check each CLI's files and native loading where available, then try the intended first task. Save or export a personal Profile with selected content, that task and optional instructions.

- Expected outcome — A verified or explicitly partial result per CLI, plus a reusable Profile if wanted.
- Alternative or recovery — Distinguish companion instructions in the exported Profile from files actually placed in a project.
- Capability IDs — CHECK-001, CHECK-002, PROF-001, PROF-002, PROF-004, PROF-006

**7. Return and revise**

Resume the saved setup with the prior opt-outs, compare changes and edit the affected client, tool or Profile. Accept or decline proposed instruction updates. Preview and verify any update or removal.

- Expected outcome — A reconfigured personal setup with other clients and user-owned material preserved.
- Alternative or recovery — Use draft reset for unapplied choices. Review and approve changes to installed material separately.
- Capability IDs — MAINT-001, MAINT-003, MAINT-004, MAINT-006, TOOL-004, RPT-001
