# Workbench functionality baseline

Use [the role journeys](role-journeys.md) to understand the task, then filter [the role checks](role-checks.csv) by role and capability ID. The Excel originals carry the full scope.

For each affected role, exercise the action in this React prototype and record the observed result with the revision tested. For example, an Admin exporting a policy draft and an Enterprise User opening the specified policy source are separate checks. A rendered button or captured response alone does not demonstrate the handoff. Record fixture-backed previews as such, and keep blocked or untested outcomes visible.

## Coverage

The inventory contains 198 capability IDs. Of these, 185 apply to one or more Workbench roles, giving 396 role checks (113 Enterprise Admin, 140 Enterprise User and 143 Individual User). The other 13 cover package support. The 21 build requirements have their own checks. Historical workbook statuses describe the revisions named in each workbook.

## Excel originals

- [Dark Workbench acceptance](workbooks/Dark%20Workbench%20acceptance.xlsx) — Start here. Inventory lists the role assignments, Capability details gives each acceptance check, and Build requirements covers the 21 cross-cutting requirements.
- [Workbench inventory reconciliation 2026-11-26](workbooks/Workbench%20inventory%20reconciliation%202026-11-26.xlsx) — Compare expected behavior with observations from the November 26 build. Role rows includes recorded click paths where available.
- [Workbench inventory and setup flows](workbooks/Workbench%20inventory%20and%20setup%20flows.xlsx) — Earlier inventory with role journeys, handoffs, setup order and the source audit.
- [Workbench capability inventory](workbooks/Workbench%20capability%20inventory.xlsx) — Initial inventory and setup sequence, including package interfaces.
- [Workbench functionality audit](workbooks/Workbench%20functionality%20audit.xlsx) — Historical November 23 assessment of 71 capabilities on the earlier lab prototype.
