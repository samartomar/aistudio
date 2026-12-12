**Goal, in my words:** give Enterprise Admin, Enterprise User and Individual User one connected Workbench, as good as we can make it. Every capability, reachable action and saved outcome stays, your own content fits every journey, and unknown facts show as unknown. Acceptance is yours.

**Recommendation:** build on WS1 r7's checked state logic, with a new shell on top.

## Hierarchy
1. **Header:** role, project folder and scope, theme, Profiles, Diagnostics, Reports.
2. **Status line:**

| Role | Shows |
|---|---|
| Admin | Draft review state, and what this browser or members hold |
| Enterprise User | Team revision, its origin, "Needs attention" |
| Individual | Saved state and project action; no publication status |

3. **Compact grouped navigation** (Flow board's tidiness), replacing the ledger and its per-place state lines:
   - **Admin:** Home | Define: Organization, Versions, Catalog, Own sources | Check: Evidence, Rules and review | Publish
   - **Users:** Home (Enterprise adds Team policy) | Choose: Tools and bases, Catalog, Own material, Guides and Tool Setup | Evidence | Preview and install | Reuse
4. **Main column and slim right rail:** the rail holds one highlighted **Next**, its reason and at most three relevant facts. On narrow screens, Next sits under the title.
5. **"What is this?"** under each title, open on first visit and folded afterwards.

Keep WS1's answer-sheet home, which you called "very clean" for Admin.

## Heavy screens
- **Preview and install:** a sticky index (Preview, Approve, Installed) and one approval area. Keep panels mounted.
- **Catalog:** search and source or category counts first, then items. Group approvals by the Catalog's own categories; AIH's is unknown.
- **Versions:** plain pinned-versus-installed summary, one main action, hashes under Provenance. Link Git commits, not SHA-256 digests.
- **990-option select:** leave it for now. Replacing it is still open question Q10.
- **Dark theme:** give it distinct surfaces and borders; leave light unchanged. You raised this, but the index records it as undecided.

## Saved-outcome safeguards
- Every write and request goes through the original control.
- Readouts use the original screen's own test and update on saves and answers.
- Do not carry over W01's "Published" label for a browser-local share (`w01-tray.js:47`).
- Next never points to an impossible action. A member without a managed policy sees the condition.
- No control or utility gets deeper than in the original, including at narrow widths.
- Never detach panels: Tool Setup can lose preview results.
- Compare with the original: nine outcome scenarios, request bodies, write trace, control states and all 396 role pairs.
- Show each new check failing on a deliberate fault. Freeze a new ID and keep every earlier revision.

## Visual checks
- Every role and place at 1180, 375 and 320 px, in both themes.
- First visit, returning, attention, signed out, long names and failed save.
- One clear primary action; no overlap or sideways scroll.
- Contrast of at least 4.5:1 for text and 3:1 for control borders.
- Keyboard route, focus after fit check, Prepare and Cancel, reduced motion, 200% zoom.
- First control position and page height against the original and r7.
- Independent screenshot review, then your walk-through.

**Limits:** apply, update, removal, recovery and managed-policy states could not all be exercised in the lab. I ran nothing and viewed no screenshots. I read reports and selected source, only part of the long comparison file, and little of r5 to r7.

**Sources** (under `.scratch/workbench-ux-ui-lab/`): `evidence/mac/owner-reactions.md`, `comparison/comparison-evaluation.md`, `candidates/WS1/review/evaluation-r4.md`. Your 10 December direction is in `docs/plans/decisions-index.md`.