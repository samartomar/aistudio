import { CatalogItem, FrameworkInfo } from '../types/workbench';

export type CatalogKind = CatalogItem['kind'];

export const KIND_OPTIONS: Array<{ id: 'all' | CatalogKind; label: string; hint: string }> = [
  { id: 'all', label: 'All', hint: 'Every Catalog item type in this scope' },
  { id: 'skill', label: 'Skills', hint: 'Reusable task workflows and prompts' },
  { id: 'rule', label: 'Rules', hint: 'Persistent coding or safety rules' },
  { id: 'agent', label: 'Agents', hint: 'Specialized sub-agent definitions' },
  { id: 'hook', label: 'Hooks', hint: 'Lifecycle scripts triggered by the CLI' },
  { id: 'mcp', label: 'MCP', hint: 'Model Context Protocol server configs' },
  { id: 'ai-setup', label: 'AI setups', hint: 'Tool installer recipes that pair with an MCP server' },
  { id: 'command', label: 'Commands', hint: 'Slash command templates' },
  { id: 'document', label: 'Docs', hint: 'Reference guides and documentation' },
];

export const KIND_META: Record<
  CatalogKind,
  { icon: string; colorClass: string; shortLabel: string; hint: string }
> = {
  skill: {
    icon: 'kind_skill',
    colorClass: 'text-light-primary dark:text-dark-primary',
    shortLabel: 'skill',
    hint: 'Reusable workflow skill installed into the CLI skills directory.',
  },
  rule: {
    icon: 'kind_rule',
    colorClass: 'text-rose-600 dark:text-rose-400',
    shortLabel: 'rule',
    hint: 'Persistent rule file guiding model behavior in the workspace.',
  },
  agent: {
    icon: 'kind_agent',
    colorClass: 'text-sky-600 dark:text-sky-400',
    shortLabel: 'agent',
    hint: 'Specialized sub-agent definition.',
  },
  hook: {
    icon: 'kind_hook',
    colorClass: 'text-warning',
    shortLabel: 'hook',
    hint: 'Lifecycle hook script run by the CLI.',
  },
  mcp: {
    icon: 'kind_mcp',
    colorClass: 'text-success',
    shortLabel: 'mcp',
    hint: 'Model Context Protocol server configuration (requires MCP permission in Enterprise setups).',
  },
  command: {
    icon: 'kind_command',
    colorClass: 'text-orange-600 dark:text-orange-400',
    shortLabel: 'command',
    hint: 'Slash command template.',
  },
  'ai-setup': {
    icon: 'kind_ai_setup',
    colorClass: 'text-fuchsia-600 dark:text-fuchsia-400',
    shortLabel: 'ai-setup',
    hint: 'Upstream installer recipe that sets up a local tool and links to its paired MCP server item.',
  },
  document: {
    icon: 'kind_document',
    colorClass: 'text-cyan-600 dark:text-cyan-400',
    shortLabel: 'document',
    hint: 'Reference guide or documentation artifact.',
  },
};

export interface FrameworkColorToken {
  text: string;
  dot: string;
}

export const FRAMEWORK_COLOR_PALETTE: ReadonlyArray<FrameworkColorToken> = [
  { text: 'text-indigo-700 dark:text-indigo-300', dot: 'bg-indigo-500 dark:bg-indigo-400' },
  { text: 'text-emerald-700 dark:text-emerald-300', dot: 'bg-emerald-500 dark:bg-emerald-400' },
  { text: 'text-amber-700 dark:text-amber-300', dot: 'bg-amber-500 dark:bg-amber-400' },
  { text: 'text-rose-700 dark:text-rose-300', dot: 'bg-rose-500 dark:bg-rose-400' },
  { text: 'text-sky-700 dark:text-sky-300', dot: 'bg-sky-500 dark:bg-sky-400' },
  { text: 'text-violet-700 dark:text-violet-300', dot: 'bg-violet-500 dark:bg-violet-400' },
  { text: 'text-teal-700 dark:text-teal-300', dot: 'bg-teal-500 dark:bg-teal-400' },
  { text: 'text-orange-700 dark:text-orange-300', dot: 'bg-orange-500 dark:bg-orange-400' },
  { text: 'text-fuchsia-700 dark:text-fuchsia-300', dot: 'bg-fuchsia-500 dark:bg-fuchsia-400' },
  { text: 'text-cyan-700 dark:text-cyan-300', dot: 'bg-cyan-500 dark:bg-cyan-400' },
  { text: 'text-lime-700 dark:text-lime-300', dot: 'bg-lime-500 dark:bg-lime-400' },
  { text: 'text-pink-700 dark:text-pink-300', dot: 'bg-pink-500 dark:bg-pink-400' },
  { text: 'text-blue-700 dark:text-blue-300', dot: 'bg-blue-500 dark:bg-blue-400' },
  { text: 'text-purple-700 dark:text-purple-300', dot: 'bg-purple-500 dark:bg-purple-400' },
  { text: 'text-red-700 dark:text-red-300', dot: 'bg-red-500 dark:bg-red-400' },
  { text: 'text-yellow-700 dark:text-yellow-300', dot: 'bg-yellow-500 dark:bg-yellow-400' },
  { text: 'text-green-700 dark:text-green-300', dot: 'bg-green-500 dark:bg-green-400' },
  { text: 'text-slate-600 dark:text-slate-300', dot: 'bg-slate-500 dark:bg-slate-400' },
  { text: 'text-indigo-600 dark:text-indigo-400', dot: 'bg-indigo-600 dark:bg-indigo-300' },
  { text: 'text-teal-600 dark:text-teal-400', dot: 'bg-teal-600 dark:bg-teal-300' },
];

export const DEFAULT_FRAMEWORK_COLOR: FrameworkColorToken = FRAMEWORK_COLOR_PALETTE[0];

export function buildFrameworkColorMap(
  frameworks: ReadonlyArray<Pick<FrameworkInfo, 'id' | 'name'>>
): Map<string, FrameworkColorToken> {
  const sorted = [...frameworks].sort((a, b) => a.name.localeCompare(b.name));
  const map = new Map<string, FrameworkColorToken>();
  sorted.forEach((fw, idx) => {
    const token = FRAMEWORK_COLOR_PALETTE[idx % FRAMEWORK_COLOR_PALETTE.length];
    map.set(fw.id, token);
    map.set(fw.name, token);
  });
  return map;
}

export function buildDuplicateTitleCounts(items: ReadonlyArray<CatalogItem>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = `${item.framework}|${item.kind}|${item.title}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export function getItemQualifier(
  item: CatalogItem,
  duplicateCounts: ReadonlyMap<string, number>
): { label: string; hint: string } | null {
  if (item.kind === 'ai-setup' && item.upstreamInstaller && item.upstreamInstaller.length > 0) {
    const cmd = item.upstreamInstaller.join(' ');
    return {
      label: 'installer',
      hint: item.mcpItem
        ? `Upstream installer recipe (${cmd}) paired with MCP item ${item.mcpItem}.`
        : `Upstream installer recipe (${cmd}).`,
    };
  }
  const key = `${item.framework}|${item.kind}|${item.title}`;
  if ((duplicateCounts.get(key) ?? 0) <= 1) return null;
  const parts = item.itemId.split('.');
  const kindIdx = parts.indexOf(item.kind);
  if (kindIdx !== -1 && parts.length > kindIdx + 2) {
    const scope = parts.slice(kindIdx + 1, -1).join('.');
    return {
      label: scope,
      hint: `Scoped ${item.kind} (${item.itemId}) — distinct from other "${item.title}" items in ${item.frameworkName}.`,
    };
  }
  const last = parts[parts.length - 1] ?? '';
  if (last.startsWith(`${item.title}-`)) {
    const variant = last.slice(item.title.length + 1);
    return {
      label: variant,
      hint: `Variant ${item.kind} (${item.itemId}) — separate from the standard "${item.title}" entry in ${item.frameworkName}.`,
    };
  }
  return null;
}

/** Format a human-readable framework name from a framework SHA id or key */
export function resolveFrameworkName(
  fwIdOrName: string,
  frameworks: ReadonlyArray<FrameworkInfo>
): string {
  const match = frameworks.find(
    (f) => f.id === fwIdOrName || f.frameworkId === fwIdOrName || f.name === fwIdOrName
  );
  return match ? `${match.name} v${match.version}` : fwIdOrName;
}
