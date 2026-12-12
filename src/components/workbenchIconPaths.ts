// Canonical Workbench icons are available as wb:<name> in a 20 × 20 viewBox.
const paths = {
  org: 'M7 2.5h6v4H7z M10 6.5v4 M4.5 13v-2.5h11V13 M2.5 13h4v4.5h-4z M13.5 13h4v4.5h-4z',
  policy: 'M10 2.5c2.3 1.4 4.4 2 6.5 2v5.1c0 3.2-2.2 6-6.5 8.1-4.3-2.1-6.5-4.9-6.5-8.1V4.5c2.1 0 4.2-.6 6.5-2z M7.5 8h5 M7.5 11h3',
  versions: 'M2.5 7 10 3l7.5 4-7.5 4z M2.5 10.5l7.5 4 7.5-4 M2.5 14l7.5 4 7.5-4',
  catalog: 'M2.5 4h4v12.5h-4z M6.5 4h4v12.5h-4z M11.3 5l3.5-1 3.1 11.5-3.5 1z M3 7h3 M7 13.5h3',
  byo: 'M3 10v5.5c0 .8.7 1.5 1.5 1.5h11c.8 0 1.5-.7 1.5-1.5V10 M3 12h4l1.2 2h3.6l1.2-2h4 M10 2.5v7 M6.8 6.4 10 9.7l3.2-3.3',
  scan: 'M2.5 7V4A1.5 1.5 0 0 1 4 2.5h3 M13 2.5h3A1.5 1.5 0 0 1 17.5 4v3 M17.5 13v3a1.5 1.5 0 0 1-1.5 1.5h-3 M7 17.5H4A1.5 1.5 0 0 1 2.5 16v-3 M2.5 10h15 M7 7h4 M9 13h4',
  review: 'M7 4.5H4.5v13h11v-13H13 M7 3h6v3H7z M7 11l2 2.2 4-4.5',
  publish: 'M3.5 13.5v2A1.5 1.5 0 0 0 5 17h10a1.5 1.5 0 0 0 1.5-1.5v-2 M10 13V2.8 M5.8 7 10 2.8 14.2 7',
  clients: 'M3 5.5h11.5v9H3z M6 2.5h10a1.5 1.5 0 0 1 1.5 1.5v7.5 M5.5 8l2 2-2 2 M9 12h2.5',
  setup: 'M2.5 6h3 M10.5 6h7 M2.5 14h7 M14.5 14h3 M10.5 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z M14.5 14a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z',
  start: 'M9 3.5H4a1.5 1.5 0 0 0-1.5 1.5v10A1.5 1.5 0 0 0 4 16.5h5 M7 10h10 M13 6l4 4-4 4',
  tools: 'M16.8 3.4l-3.6 3.5-1.8-1.8L15 1.8a5 5 0 0 0-6 6.3l-5.9 6a2.1 2.1 0 0 0 3 3L12 11a5 5 0 0 0 4.8-7.6z',
  files: 'M2.5 5A1.5 1.5 0 0 1 4 3.5h4l2 2h5a1.5 1.5 0 0 1 1.5 1.5v1 M2.5 5v10A1.5 1.5 0 0 0 4 16.5h11a1.5 1.5 0 0 0 1.5-1.3L18 8H6l-1.5 2',
  profiles: 'M3.5 4h13A1.5 1.5 0 0 1 18 5.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 2 14.5v-9A1.5 1.5 0 0 1 3.5 4z M9.4 8a1.7 1.7 0 1 1-3.4 0 1.7 1.7 0 1 1 3.4 0z M4.8 13.1c.7-2.6 5.1-2.6 5.8 0 M12.5 8h2.7 M12.5 11h2',
  preview: 'M2 10c2.3-3.7 5-5.5 8-5.5s5.7 1.8 8 5.5c-2.3 3.7-5 5.5-8 5.5S4.3 13.7 2 10z M12.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z',
  diagnostics: 'M2.5 3v13.5h15 M4.5 11h2l2-5.5 3.2 8L14 9h3.5',
  light: 'M10 5.2c-2-1.5-4.6-1.8-7.5-1.3v11.5c2.9-.5 5.5-.2 7.5 1.3 2-1.5 4.6-1.8 7.5-1.3V3.9c-2.9-.5-5.5-.2-7.5 1.3z M10 5.2v11.5',
  sun: 'M13.5 10a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0z M10 2v2 M10 16v2 M2 10h2 M16 10h2 M4.3 4.3l1.4 1.4 M14.3 14.3l1.4 1.4 M4.3 15.7l1.4-1.4 M14.3 5.7l1.4-1.4',
  play: 'M6.5 3.8 16 10l-9.5 6.2z',
  pause: 'M7 4.5v11 M13 4.5v11',
  caution: 'M10 2.8 18 16.8H2z M10 7.5v4.2 M10 14.1v.1',
  stop: 'M6.5 2.5h7l4 4v7l-4 4h-7l-4-4v-7z M6.7 10h6.6',
  unknown: 'M10 2.6a7.4 7.4 0 1 0 0 14.8 7.4 7.4 0 1 0 0-14.8z M7 10h6',
  'arrow-right': 'M3 10h13.5 M11.5 5l5 5-5 5',
  'arrow-up-right': 'M5 15 15.5 4.5 M7 4.5h8.5V13',
};

// WS2 r8's toggle shows the destination theme.
const themePaths = {
  sun: 'M13.5 10a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z M10 2v2 M10 16v2 M2 10h2 M16 10h2 M4.3 4.3l1.4 1.4 M14.3 14.3l1.4 1.4 M4.3 15.7l1.4-1.4 M14.3 5.7l1.4-1.4',
  moon: 'M16 12.5A6.5 6.5 0 0 1 7.5 4a6.5 6.5 0 1 0 8.5 8.5z',
};

const canonicalEntries = Object.entries(paths).map(([name, path]) => [`wb:${name}`, path] as const);

// Utility shapes that are absent from the Workbench set use the same 20 × 20 grid.
const circle = 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0z';
const utilityPaths = {
  arrow_back: 'M17 10H3.5 M8.5 5l-5 5 5 5',
  assistant_direction: 'M10 2.5 17.5 10 10 17.5 2.5 10z M7 12v-3h6 M11 7l2 2-2 2',
  block: `${circle} M5 5l10 10`,
  check_circle: `${circle} M6.8 10l2.1 2.2 4.3-4.4`,
  chevron_right: 'M8 5.5l4.5 4.5L8 14.5',
  close: 'M5 5l10 10 M15 5 5 15',
  commit: 'M2.5 10H7 M13 10h4.5 M13 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0z',
  description: 'M5 2.5h6l4 4v11H5z M11 2.5v4h4 M7.5 10h5 M7.5 13h5',
  error: `${circle} M10 6.5v4 M10 13.3v.1`,
  expand_more: 'M5.5 8l4.5 4.5L14.5 8',
  help: `${circle} M8 7.6a2 2 0 1 1 3 1.7c-.7.4-1 1-1 1.7 M10 13.4v.1`,
  radio_button_unchecked: circle,
  remove: 'M4.5 10h11',
  save: 'M3 3h10.5L17 6.5V17H3z M6 3v4h7V3 M6 17v-6h8v6',
  schedule: `${circle} M10 6.2v4l2.7 1.7`,
  search: 'M13.1 8.4a4.7 4.7 0 1 1-9.4 0 4.7 4.7 0 1 1 9.4 0z M11.7 11.7 16 16',
  sync: 'M16 9a6 6 0 0 0-10.4-3L3.5 8 M3.5 4v4h4 M4 11a6 6 0 0 0 10.4 3l2.1-2 M16.5 16v-4h-4',
  task_alt: 'M16.9 9.2A7 7 0 1 1 13.5 4 M6.8 9.7l2.5 2.5 6.9-6.9',
  workspaces: 'M12.5 5.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z M7.5 13.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z M17.5 13.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z',
};

export const workbenchIconPaths: ReadonlyMap<string, string> = new Map([
  ...canonicalEntries,
  ['wb:theme-sun', themePaths.sun],
  ['wb:theme-moon', themePaths.moon],

  // Existing caller names that correspond to Workbench paths.
  ['dashboard', paths.start],
  ['corporate_fare', paths.org],
  ['push_pin', paths.versions],
  ['inventory_2', paths.catalog],
  ['folder_special', paths.byo],
  ['verified_user', paths.scan],
  ['gavel', paths.review],
  ['publish', paths.publish],
  ['groups', paths.org],
  ['terminal', paths.clients],
  ['tune', paths.tools],
  ['rocket_launch', paths.preview],
  ['ios_share', paths.files],
  ['folder', paths.files],
  ['folder_open', paths.files],
  ['badge', paths.profiles],
  ['monitoring', paths.diagnostics],
  ['light_mode', themePaths.sun],
  ['dark_mode', themePaths.moon],
  ['arrow_forward', paths['arrow-right']],
  ['visibility', paths.preview],
  ['warning', paths.caution],

  ...Object.entries(utilityPaths),
]);
