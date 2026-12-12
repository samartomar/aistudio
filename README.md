# AI Studio Workbench prototype

AI Studio and Codex share this React prototype through Git. Start from the latest shared revision, make a focused branch, and open a pull request. Include the role and screen you changed, plus a light and dark screenshot for visual changes. Use the PR diff to review each other's edits.

Review the Admin Rules and review screen in [light mode](design/previews/rules-light.png) or [dark mode](design/previews/rules-dark.png).

Use the **AIHQ Workbench** brand button to open the current role’s Overview. Compare its [light book](design/previews/overview-light.png) and [dark Intake scene](design/previews/overview-dark.png).

The header, workflow navigation, content grid, and footer fill the viewport. Page gutters stay smaller on phones, and long identifiers wrap inside their panels.

## Functionality and role journeys

Read the [acceptance workbooks and role checks](design/acceptance/README.md) and the [three role journeys](design/acceptance/role-journeys.md) before changing a workflow.

## Design assets

| Change | Source |
| --- | --- |
| Theme colors, type and status tones | `src/index.css` maps the WS2 r8 palette to the React app’s existing Tailwind utilities. |
| Workbench icons | The shared `Icon` component in `src/components/UiPrimitives.tsx` renders Workbench SVG paths for matching actions. Use names such as `wb:org` or `wb:policy` from `src/components/workbenchIconPaths.ts` for new controls. Utility actions use local SVG strokes in the same 20 × 20 grid. |
| Overview motion | `src/components/WorkbenchMotion.tsx` mounts the original [dark scene](src/approved/scene.js) and [light book](src/approved/book.js) from the same pinned UI revision. The dark scene includes its ambient canvas. The motion control remembers pause in this browser, and the renderers honor reduced motion. |
| AIHQ logo | The persistent header uses the original three clipped layers. The header mark is defined by `.workbench-logo` in `src/index.css`. The [browser-tab icon](public/assets/workbench/aihq-mark.svg) uses the same three-layer geometry and adapts to the browser color scheme. |
| Fonts | Inter and IBM Plex Mono are served locally from `public/assets/workbench/`, alongside their licenses. |
| Original designs | The four `ws*.css` files under `public/assets/aistudio/` preserve the WS2 r8 reference styles. Their selectors target the original Workbench markup. |

The SVG paths, font files and base tokens come from `aih-ui@8bc3777ceda6f664baf8cfec252441ce0f8e894a`, under `src/approved/icons.js`, `src/assets/workbench/` and `src/styles/tokens.css`. The WS2 r8 theme overrides are preserved in [the frozen stylesheet](public/assets/aistudio/ws2_9d2a7f09.css). The theme-toggle paths come from its [startup module](public/assets/aistudio/start_c9364c5c.js).

## Pinned API data

The app reads two fixture files under `src/data/`. The text handoff under `public/assets/aistudio/` contains the version pins, Workbench host routes, package contracts, recorded browser exports and host responses. Use its evidence index to trace a field or action. Policy review is a captured preview. A successful installation or remote publication needs its own evidence.

Run `node scripts/check-pinned-data.mjs` to compare the active fixtures against the handoff, including the projection of the full policy preview into counts and a sample. For a pin update, replace the handoff and update its two projections in the same PR.

Use `npm run lint` for typechecking and `npm run build` for the production build. The current package manifest has a Vite/esbuild peer conflict on a clean npm install. For this revision use `npm install --legacy-peer-deps` when setting up a checkout.
