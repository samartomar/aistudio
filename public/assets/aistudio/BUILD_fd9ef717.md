# WS2 build: one starting Workbench for every role

## The goal, in my words

The aim is to make the whole AIHQ Workbench one connected experience for Enterprise Admin, Enterprise User and Individual User, and to deliver all of its functionality through the best experience we can devise. The baseline is the tested prototype (`aih-ui@8bc3777`) and the workbooks: 198 capabilities, 21 build requirements and 396 role pairs.

Every expected capability, reachable action and saved outcome stays. Layout, navigation, grouping, disclosure and look are free to change. Bring-your-own content is part of every journey. Facts that are not known are shown as unknown, never as working. Where a design cannot fit a capability, the conflict goes to the owner, and only the owner changes functionality. A screen that opens is not proof of a saved outcome. Agent walkthroughs find risks; they do not prove that people succeed. Acceptance belongs to the owner.

This task (owner, 10 December) is one clean starting version for all three roles. It takes:
- Desks' understandable home, with choices grouped by what they accomplish, one main action, and a clear header showing role, state and project;
- a compact, highlighted next task on the right of work pages;
- Flow board's compact grouping;
- WS1's truthful states, outcomes and theme behaviour.

It replaces the long left ledger and the eager readouts, and adds meaningful progressive disclosure.

## Starting point and scope

- WS2 starts from a clean copy of the WS1 r7 site and map. Every panel is still the original's, mounted by WS1's composition.
- Every readout still comes from `ws1-ledger.js`, and every write still goes through the original controls.
- Changed: `site/index.html`, `site/approved/start.js` (shell), `site/approved/ws1-compose.js` (folds, Version pins arrangement, Catalog source grouping, some region labels) and `checks/wb-map.cjs` (navigation and disclosure only).
- Added: `site/styles/ws2.css` and `site/approved/ws2-readouts.js` (the Version pins summary).
- Unchanged: `ws1-ledger.js`, `ws1-model.js`, `ws1-map.js`, `ws1.css` and `ws1-map.css`.
- Product API, storage keys and the original panels are untouched. WS2 adds no request, no write and no storage key.

## The structure

### 1. Top bar (one row)

- Brand, then a segmented **role switch**, then the utilities: **Profiles**, **Diagnostics**, **Reports** and the theme switch.
- The Profiles link moved up from the old role row, which is gone.
- IDs are unchanged: `#ix-role-nav`, `#ix-profiles`, `#ix-diagnostics`, `#ix-reports`, `#ix-light`.
- At 700 px and below, the role switch takes its own full-width row and the utilities show as icons.

### 2. Context line

The left side shows WS1's workspace facts (`renderSeat`, unchanged): team, revision, account, project folder and Catalog data. Role, Tools and Scope are visually hidden but stay readable by assistive technology:
- the role already shows in the role switch;
- Tools and Scope are on the home sheet;
- Catalog data is hidden below 1100 px and remains on Version pins.

The right side has one **state chip** per role:

- **Admin, Members:**
  - With a local selection: "Not published · nothing shared", or "Not published · revision … shared in this browser / opened from a file".
  - Under a GitHub-managed policy: "Published · revision …" only once the policy has been read; otherwise "Unknown until the team policy is read".
  - "Signed out of the team" when signed out.
- **Admin, Review:** WS1's own line (Reviewed, Not reviewed or Review out of date).
- **Users, Your setup:** WS1's home line (Nothing chosen yet, Saved in this browser, Needs attention, or Waiting: …).

A shared or opened local selection is never called published. While the managed policy is unread, publication is shown as unknown. WS1's place line for that case reads "Nothing shared", which overstates what is known; the chip does not use it.

### 3. Place bar

This replaces the long left list. It is a horizontal bar, sticky on wide screens, with **Overview** first and then the places in groups named for what they accomplish:

| Role | Groups |
|---|---|
| Admin | **Define** (Organization, Version pins, Catalog, Own sources) · **Check** (Evidence, Rules and review) · **Hand over** (Publish) |
| Enterprise User | **Team** (Team policy) · **Choose** (Tools and bases, Catalog, Own material, Guides and Tool Setup) · **Check** (Evidence) · **Install** (Preview and install) · **Reuse** (Reuse) |
| Individual User | The same, without Team |

- Every place in the WS1 model is in exactly one group. A place that is not listed falls into the last group (`navGroups()`), so none can be dropped.
- Each link carries one small **state dot**: filled teal when saved, filled amber when it needs attention, an amber ring when waiting, a blue ring when it is read when you ask, and a grey ring when empty. WS1's full state line moved from the screen into the link's accessible name (as before) and its `title`.
- Long place names are shortened in the bar only ("Catalog", "Own sources", "Own material", "Publish", "Reuse"). Titles and cards keep WS1's names.
- Group labels are visually hidden below 1280 px so the bar stays on one line; the separators remain.
- At 700 px and below the bar becomes WS1's tested **Places** disclosure (same IDs: `#w3-ledger-narrow`, `#w3-ledger-list`), with the groups stacked and labelled and "On this page" beneath.

### 4. Home (Overview), Desks-style

- **Hero:** a role kicker, the role title and one sentence, then **one main action** taken from WS1's computed Next. It reads "Start with Organization" on an empty draft and "Continue with Rules and review" once something is saved, and links to that place. WS1's reason sentence sits below it.
- If Next is a condition rather than an action, for example a member without a managed policy, the condition is stated in an amber box and no button is shown.
- **"What you can do here":** one card per group, with the group's question ("Who the policy is for, and what members may choose from"), and each place as a link with WS1's full state line. The place Next points to is highlighted with a "Next" badge.
- A dashed "Library and machine" card links Profiles, Diagnostics and Reports.
- **Below the cards:** WS1's answer sheet, which the owner called "very clean", unchanged.
- The **Begin** area (Admin: import a starting policy and resume; Individual: first task, a Profile or a saved setup) is a fold. It is open and placed first while the draft is empty, and folded after the sheet once something is saved.
- Workspace context and the inputs a setup uses are folds.
- The animated scene shows only on the home. Elsewhere it is hidden and paused.

### 5. Work places: content on the left, slim rail on the right

- The header has a crumb ("Define · Enterprise Admin"), the place title and WS1's one-line description.
- **Rail** (sticky, at most 288 px wide):
  - the highlighted **Next** card. This is WS1's `#ws1-next-top` sentence moved into the rail; its link is the one accent button. Conditions show amber and have no link.
  - at most two facts: **This place**, WS1's state line for it, and **Kept**, how the place keeps its state in WS1's own words, such as "Saved in this browser", "Read when you ask" or "Read from Core when you ask".
  - **On this page**: WS1's region index as a vertical list.
- At 980 px and below the rail sits under the title, so Next comes before the content. At 700 px and below the index moves into the Places disclosure, as in WS1.
- The footer keeps Reset draft and Undo reset. Its "Next: …" link stays, styled as secondary, so the page has one primary action.

### 6. Progressive disclosure

Folds are `details.ws2-fold`. The region label becomes the summary, and every panel stays mounted and connected. Panels that check `isConnected` therefore keep working, and late appends land in the fold. A jump from "On this page", a cross-link or the in-place `#ws1-…` links opens the fold it targets (`openFolds()`).

| Place | Folded |
|---|---|
| Home (all) | Workspace context; Admin and Individual Begin, after the draft has content; Individual inputs this setup uses |
| Team policy | Inputs this policy uses |
| Version pins | Provenance: commits and SHA-256 digests (new, see below) |
| Catalog (Admin) | Check a Catalog document or recipe route |
| Own sources (Admin) | Check a content record; Installed changes |
| Own material (users) | Check a content record |
| Rules and review | Continue elsewhere and installed changes |
| Publish | Review workspace |
| Guides and Tool Setup | Reset and undo |
| Evidence | Coverage |
| Preview and install | Other project folders; More |
| Reuse | Plan inputs; Inputs this setup uses; Workspace declaration |

Not folded, because they are the main work of their places:
- the sheet;
- Tools and bases, with the setup map (Individual);
- Browse;
- the approval menu;
- the rules editor;
- Check with Core and record;
- Publish;
- Ask Core: preview and prepare;
- Review and approve;
- Installed now;
- the setup file.

### 7. Version pins (owner, 8 December)

The page now leads with **"What this draft pins"**:
- a verdict, using the original's own test (`versionUnavailable`): nothing pinned, pinned and installed here, or this host does not have the pinned set;
- a three-row table: Package, Pinned in this draft, Installed here;
- one line: "Catalog data on this host: <short commit>" and the Catalog source count.

The Catalog data commit links to `<repository>/commit/<sha>` only when the data names a full `https://github.com/owner/repo` address. Otherwise it shows as code, with the full value in its title. SHA-256 digests never link.

Next comes **"Pin or choose a version set"**, the original's controls with **Pin installed versions** as the main action, then "What reads them" (open). Last is **Provenance**, a fold holding the original's sections "Draft version pins", "Installed packages and data" and "Catalog sources", moved whole with every commit and digest.

### 8. Catalog (Admin)

- The regions are named for what they decide: "Whole sources members may choose from", "Single Catalog items" and "What members' CLIs would receive". The documents check is folded.
- The approval list is **regrouped by each source's Catalog category**, using the Catalog's own words from `catalog.js`: Workflow frameworks, Domain skills, Guidance and AI setups. A source whose category the data does not state goes under "Category not stated in the Catalog data". AIH's category is unknown and is not guessed.
- The original labels and checkboxes are moved whole, with their listeners. The rule each one saves is unchanged.
- No wording claims that approving a framework fills a member's base list; that is still an open fact.

### 9. Theme

- **Dark** has its own palette, scoped to `html:not([data-workbench-theme="light"]) #intake-view`:
  - three blue-black surface steps;
  - control outlines at #5f6a80, calculated by hand at about 3.2:1 against #161b26 fields and paper;
  - a violet accent for the primary action, the current place and Next (#a99bff; label text #120f22 is about 7.9:1);
  - teal for saved, amber for attention or waiting, and blue for read-when-asked.
  - The original panels pick these up through the same tokens, including checked options with a violet tint.
- **Light** keeps every original token. WS2's new parts read light values: accent #5d4d86, and the original paper and surface.
- The theme switch, the address that leaves the theme out, and the legacy `#light/` and `#intake/` addresses all behave as in WS1 r5–r7.

## How the home looks in each state (designed, not yet screenshotted)

| State | Home |
|---|---|
| **Empty** | Begin is open and placed first. The main action is "Start with <first place>". Card states read "Nothing chosen yet" or "Not named yet"; dots are grey rings. |
| **Partly done** | Begin is folded after the sheet. The main action is "Continue with <Next place>". The card for that place carries the Next badge. Dots mix teal and rings. The chip says "Saved in this browser", or for Admin, Review "Not reviewed". |
| **Returning** | Opening the bare address reopens the last place, including utilities (WS1 r3 R17, unchanged). The place bar's dots and the chip show where things stand without a visit to the home. |
| **Needs attention** (Enterprise User) | The chip, the dot and the card state turn amber. Next names the fix, or states that the organization must act. |

## Preserved, and how

- **The same panels, under the same conditions.** WS1's `renderPlace` cases are unchanged except for:
  - folds (wrappers only);
  - the Version pins regions (whole original sections moved between regions);
  - the Catalog source-menu regrouping (whole labels moved);
  - region labels in Admin Catalog and on the homes.
- **No new request, write or storage key.** `renderState`, `renderHome`, `renderRail`, `renderNav` and `renderVersionGlance` read saved state or exported readers only.
- **Address scheme, draft and place keys, legacy migration, Reset and Undo, viewState per original step, focus handling, the one announcement line, and the copy map** are all unchanged.
- **Focus:**
  - Changing place focuses the place title, or on the home the hero's heading. Focusing the home's step title would scroll past the hero and cards.
  - The skip link follows the same rule.
  - Focus after Prepare, the fit check, Cancel and Apply is unchanged.
- **Map and BYO.** The setup map stays on Tools and bases (Individual). Own material and Own sources keep their places in the bar and on the home cards.

## Locator map (`checks/wb-map.cjs`)

Every key and outcome locator is kept. Navigation and disclosure changed:
- `go()` clicks the place bar (`#w3-ledger a[data-place]`). When the bar is not visible (narrow widths), it opens `#w3-ledger-narrow` and clicks in `#w3-ledger-list`.
- On arrival, and when already on the place, it clicks every closed `details.ws2-fold` summary in the pane. Locators inside folded regions, such as provenance, format support and plan inputs on Reuse, Begin on a non-empty home, and Coverage, therefore stay reachable.
- The name is updated.

## Limits (stated plainly)

- **Nothing was run.** Under this brief I started no server or browser and viewed no screenshots of WS2. Syntax, layout, overflow at 1180, 375 and 320 px, contrast in practice, focus order, the 396 role pairs, the nine outcome scenarios and request-body parity are all **unverified**. They need the coordinator's evidence pass.
- **Risks to check first:**
  - The sticky place bar could intercept Playwright clicks near the top of the viewport. `scroll-margin-top: 64px` is set on titles and regions only.
  - The bar's single-line fit at 1180 px is estimated; if it wraps, it wraps to two lines rather than overflowing.
  - Two folds side by side in WS1's column pair on wide screens reflow when one opens.
  - The rail's "On this page" appears only where WS1's index did (four or more regions).
- **Desks' right-rail draft summary was not copied.** The home sheet and the place bar's dots carry that role, to avoid a second, competing readout.
- **Catalog Browse is unchanged:** it still opens on the first page of 990 items. Replacing the 990-option select or the paged list is open question Q10 and needs the owner.
- **Tool naming (CLI and IDE) is unchanged.** It is an open fact from 8 December.
- **"What is this?" disclosures under titles** (in the research) were not built. WS1's one-line description stays visible instead.
- The admin `#ix-shortcut` ("Inspect Scan evidence") now shows only on the home, because the work-place band is gone. Evidence is one click away in the bar.
- **Owner acceptance belongs to the owner.**
