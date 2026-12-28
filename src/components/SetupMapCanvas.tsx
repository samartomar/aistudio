import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  CatalogItem,
  ClientInfo,
  PINNED_WS2_R8,
  UserDraft,
  WorkbenchStaticData,
} from '../types/workbench';
import {
  buildDuplicateTitleCounts,
  buildFrameworkColorMap,
  DEFAULT_FRAMEWORK_COLOR,
  getItemQualifier,
  KIND_META,
} from '../utils/catalogVisuals';
import { Icon, Tooltip } from './UiPrimitives';

interface SetupMapCanvasProps {
  draft: UserDraft;
  staticData: WorkbenchStaticData;
  onToggleBaseItem: (clientId: string, itemId: string) => void;
  onToggleGlobalItem: (itemId: string) => void;
  onInspectEvidence?: (itemId: string) => void;
  onOpenCatalog?: () => void;
}

interface NodeHit {
  type: 'cli' | 'fw' | 'hub' | 'item';
  id: string;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  r: number;
  fwId?: string;
  kind?: CatalogItem['kind'];
  totalCount?: number;
  hiddenCount?: number;
  client?: ClientInfo;
  item?: CatalogItem;
}

const HUB_SLICE_LIMIT = 12;

const CANVAS_FW_HEX_DARK = [
  '#818cf8',
  '#34d399',
  '#fbbf24',
  '#fb7185',
  '#38bdf8',
  '#a78bfa',
  '#2dd4bf',
  '#fb923c',
  '#e879f9',
  '#22d3ee',
];

const CANVAS_FW_HEX_LIGHT = [
  '#4338ca',
  '#047857',
  '#b45309',
  '#be123c',
  '#0369a1',
  '#6d28d9',
  '#0f766e',
  '#c2410c',
  '#a21caf',
  '#0e7490',
];

function subscribeToTheme(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}

function readMapColors(isDark: boolean) {
  const style = getComputedStyle(document.documentElement);
  const role = (name: string) =>
    style.getPropertyValue(`--color-${isDark ? 'dark' : 'light'}-${name}`).trim();
  return {
    bg: role('surface-container-lowest'),
    ink: role('on-surface'),
    muted: role('on-surface-variant'),
    accent: role('primary'),
    edge: role('on-primary-container'),
    framework: role('primary-container'),
    hub: role('surface-container'),
    stop: role('error'),
    success: style.getPropertyValue('--semantic-success').trim(),
    warn: style.getPropertyValue('--semantic-warning').trim(),
  };
}

function getFloatOffset(x: number, phase: number, paused: boolean): number {
  return paused ? 0 : Math.sin(phase + x * 0.02) * 1.6;
}

export const SetupMapCanvas: React.FC<SetupMapCanvasProps> = ({
  draft,
  staticData,
  onToggleBaseItem,
  onToggleGlobalItem,
  onInspectEvidence,
  onOpenCatalog,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDark = useSyncExternalStore(subscribeToTheme, () =>
    document.documentElement.classList.contains('dark')
  );
  const colors = useMemo(() => readMapColors(isDark), [isDark]);
  const [canvasSize, setCanvasSize] = useState({ width: 820, height: 360 });
  const [zoom, setZoom] = useState(1);
  const [paused, setPaused] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ? true
      : false
  );
  const [expandedHubs, setExpandedHubs] = useState<Record<string, boolean>>({});
  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);
  const [selectedCli, setSelectedCli] = useState<ClientInfo | null>(null);
  const [hoveredNode, setHoveredNode] = useState<NodeHit | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [phase, setPhase] = useState(0);

  const scanSummary = PINNED_WS2_R8.scanEvidence.assessment.summary;

  const frameworkColors = useMemo(
    () => buildFrameworkColorMap(staticData.frameworks),
    [staticData.frameworks]
  );

  const duplicateTitleCounts = useMemo(
    () => buildDuplicateTitleCounts(staticData.items),
    [staticData.items]
  );

  const fwCanvasHex = useMemo(() => {
    const palette = isDark ? CANVAS_FW_HEX_DARK : CANVAS_FW_HEX_LIGHT;
    const map = new Map<string, string>();
    staticData.frameworks.forEach((fw, idx) => {
      map.set(fw.id, palette[idx % palette.length]);
    });
    return map;
  }, [staticData.frameworks, isDark]);

  // Observe container size so canvas keeps 1:1 pixel aspect ratio (no oval stretching)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setCanvasSize({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const chosenClients = useMemo(
    () =>
      draft.clients
        .map((id) => staticData.clients.find((c) => c.id === id))
        .filter((c): c is NonNullable<typeof c> => Boolean(c)),
    [draft.clients, staticData.clients]
  );

  const activeFrameworks = useMemo(() => {
    const usedIds = new Set(
      chosenClients.map((c) => draft.bases[c.id]).filter((id): id is string => Boolean(id))
    );
    return staticData.frameworks.filter((f) => usedIds.has(f.id));
  }, [chosenClients, draft.bases, staticData.frameworks]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return staticData.items
      .filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.itemId.toLowerCase().includes(q) ||
          i.kind.toLowerCase().includes(q) ||
          i.frameworkName.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [searchQuery, staticData.items]);

  // Subtle idle breathing animation unless paused
  useEffect(() => {
    if (paused || chosenClients.length === 0) return;
    let raf = 0;
    const tick = () => {
      setPhase((p) => (p + 0.015) % (Math.PI * 2));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, chosenClients.length]);

  const isItemIncludedAnywhere = (itemId: string) => {
    if (draft.items.includes(itemId)) return true;
    return draft.clients.some((cid) => (draft.baseItems[cid] ?? []).includes(itemId));
  };

  // Compute deterministic layout nodes scaled to the actual container dimensions
  const nodesAndEdges = useMemo(() => {
    const W = Math.max(480, canvasSize.width);
    const H = Math.max(300, canvasSize.height);
    const cx = W / 2;
    const cy = H / 2;
    const nodes: NodeHit[] = [];
    const edges: Array<{
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      active: boolean;
      color?: string;
    }> = [];

    if (chosenClients.length === 0) {
      return { nodes, edges, W, H };
    }

    const cliSpacing = Math.min(84, (H - 96) / Math.max(1, chosenClients.length - 1 || 1));
    chosenClients.forEach((cli, idx) => {
      const spread =
        chosenClients.length === 1 ? 0 : (idx - (chosenClients.length - 1) / 2) * cliSpacing;
      nodes.push({
        type: 'cli',
        id: cli.id,
        label: cli.name,
        sublabel: cli.catalogProfileSupported
          ? `${cli.configDir} · profile v${cli.profileVersion ?? 1}`
          : `${cli.configDir} · no Catalog profile (HTTP 422)`,
        x: cx,
        y: cy + spread,
        r: 24,
        client: cli,
      });
    });

    const fwDistX = Math.min(240, Math.max(150, W * 0.27));
    const hubDistX = Math.min(104, Math.max(76, W * 0.11));
    const itemDist = Math.min(68, Math.max(52, W * 0.075));

    activeFrameworks.forEach((fw, fIdx) => {
      const side = fIdx % 2 === 0 ? -1 : 1;
      const tier = Math.floor(fIdx / 2);
      const tierCount = Math.ceil(activeFrameworks.length / 2);
      const fx = cx + side * fwDistX;
      const fy = cy + (tier - (tierCount - 1) / 2) * Math.min(148, (H - 100) / Math.max(1, tierCount));
      const fwHex = fwCanvasHex.get(fw.id) ?? colors.accent;

      nodes.push({
        type: 'fw',
        id: fw.id,
        fwId: fw.id,
        label: fw.name,
        sublabel: `v${fw.version} · ${fw.itemCount} items`,
        x: fx,
        y: fy,
        r: 28,
      });

      // Edges from CLIs that use this framework
      chosenClients.forEach((cli) => {
        const cliNode = nodes.find((n) => n.type === 'cli' && n.id === cli.id);
        if (!cliNode) return;
        if (draft.bases[cli.id] === fw.id) {
          edges.push({
            x1: cliNode.x,
            y1: cliNode.y,
            x2: fx,
            y2: fy,
            active: true,
            color: fwHex,
          });
        }
      });

      // Category hubs around framework
      const fwItems = staticData.items.filter((i) => i.framework === fw.id);
      const kinds = [...new Set(fwItems.map((i) => i.kind))];
      kinds.forEach((kind, kIdx) => {
        const baseAngle = side < 0 ? Math.PI : 0;
        const offset = (kIdx - (kinds.length - 1) / 2) * 0.56;
        const angle = baseAngle + offset;
        const hx = fx + Math.cos(angle) * hubDistX;
        const hy = fy + Math.sin(angle) * Math.min(82, H * 0.22);
        const hubKey = `${fw.id}:${kind}`;
        const kindItems = fwItems.filter((i) => i.kind === kind);
        const hiddenCount = Math.max(0, kindItems.length - HUB_SLICE_LIMIT);

        nodes.push({
          type: 'hub',
          id: hubKey,
          fwId: fw.id,
          kind,
          totalCount: kindItems.length,
          hiddenCount,
          label: `${kind} (${kindItems.length})`,
          sublabel:
            hiddenCount > 0
              ? `Draws ${HUB_SLICE_LIMIT} of ${kindItems.length} (+${hiddenCount} in Catalog)`
              : `${kindItems.length} item${kindItems.length === 1 ? '' : 's'}`,
          x: hx,
          y: hy,
          r: 16,
        });
        edges.push({
          x1: fx,
          y1: fy,
          x2: hx,
          y2: hy,
          active: Boolean(expandedHubs[hubKey]),
          color: fwHex,
        });

        // Prioritize selected item, flagged Scan items, and active items in the 12-item hub slice
        if (expandedHubs[hubKey]) {
          const prioritized = [...kindItems].sort((a, b) => {
            if (selectedItem?.id === a.id) return -1;
            if (selectedItem?.id === b.id) return 1;
            if (a.scanStatus === 'stop' && b.scanStatus !== 'stop') return -1;
            if (b.scanStatus === 'stop' && a.scanStatus !== 'stop') return 1;
            const aInc = isItemIncludedAnywhere(a.id) ? 1 : 0;
            const bInc = isItemIncludedAnywhere(b.id) ? 1 : 0;
            return bInc - aInc;
          });
          const visibleKindItems = prioritized.slice(0, HUB_SLICE_LIMIT);
          visibleKindItems.forEach((item, iIdx) => {
            const itemAngle = angle + (iIdx - (visibleKindItems.length - 1) / 2) * 0.28;
            const ix = hx + Math.cos(itemAngle) * itemDist;
            const iy = hy + Math.sin(itemAngle) * (itemDist * 0.88);
            const qual = getItemQualifier(item, duplicateTitleCounts);
            nodes.push({
              type: 'item',
              id: item.id,
              fwId: fw.id,
              kind,
              label: qual ? `${item.title} / ${qual.label}` : item.title,
              sublabel: item.scanEvidenceCaptured
                ? `${scanSummary.label} (${scanSummary.score})`
                : 'No Scan summary',
              x: ix,
              y: iy,
              r: 9,
              item,
            });
            edges.push({ x1: hx, y1: hy, x2: ix, y2: iy, active: true, color: fwHex });
          });
        }
      });
    });

    return { nodes, edges, W, H };
  }, [
    canvasSize,
    chosenClients,
    activeFrameworks,
    draft.bases,
    draft.baseItems,
    draft.items,
    draft.clients,
    staticData,
    expandedHubs,
    selectedItem,
    fwCanvasHex,
    colors.accent,
    duplicateTitleCounts,
    scanSummary.label,
    scanSummary.score,
  ]);

  // Draw canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const { W, H, nodes, edges } = nodesAndEdges;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const { bg, ink, muted, accent, success, warn, stop } = colors;

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle dot grid
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.045)' : 'rgba(17,19,23,0.055)';
    for (let gx = 20; gx < W; gx += 28) {
      for (let gy = 20; gy < H; gy += 28) {
        ctx.fillRect(gx, gy, 1.5, 1.5);
      }
    }

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-W / 2, -H / 2);

    // Draw edges
    for (const e of edges) {
      ctx.beginPath();
      ctx.moveTo(e.x1, e.y1);
      ctx.lineTo(e.x2, e.y2);
      ctx.strokeStyle = e.active ? e.color ?? accent : ink;
      ctx.globalAlpha = e.active ? 0.52 : 0.14;
      ctx.lineWidth = e.active ? 1.8 : 1;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Draw nodes
    for (const node of nodes) {
      const floatY = getFloatOffset(node.x, phase, paused);
      const nx = node.x;
      const ny = node.y + floatY;
      const isHovered = hoveredNode?.id === node.id;
      const isSelected = selectedItem?.id === node.id || selectedCli?.id === node.id;

      ctx.beginPath();
      ctx.arc(nx, ny, node.r + (isHovered || isSelected ? 2.5 : 0), 0, Math.PI * 2);

      if (node.type === 'cli') {
        const unsupported = node.client && !node.client.catalogProfileSupported;
        ctx.fillStyle = unsupported ? warn : accent;
        ctx.fill();
        ctx.strokeStyle = isSelected ? ink : colors.edge;
        ctx.lineWidth = isSelected ? 2.6 : 1.8;
        ctx.stroke();
      } else if (node.type === 'fw') {
        const fwHex = (node.fwId && fwCanvasHex.get(node.fwId)) || accent;
        ctx.fillStyle = colors.framework;
        ctx.fill();
        ctx.strokeStyle = fwHex;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      } else if (node.type === 'hub') {
        const fwHex = (node.fwId && fwCanvasHex.get(node.fwId)) || muted;
        ctx.fillStyle = colors.hub;
        ctx.fill();
        ctx.strokeStyle = expandedHubs[node.id] ? fwHex : muted;
        ctx.lineWidth = expandedHubs[node.id] ? 2.2 : 1.4;
        ctx.stroke();
      } else if (node.type === 'item' && node.item) {
        const included = isItemIncludedAnywhere(node.item.id);
        const fwHex = (node.fwId && fwCanvasHex.get(node.fwId)) || accent;
        const dotColor =
          node.item.scanStatus === 'stop'
            ? stop
            : node.item.scanStatus === 'caution'
              ? warn
              : node.item.scanStatus === 'pass'
                ? success
                : fwHex;
        ctx.fillStyle = included ? dotColor : bg;
        ctx.fill();
        ctx.strokeStyle = dotColor;
        ctx.lineWidth = isSelected ? 2.8 : 2;
        ctx.stroke();
      }

      // Labels
      ctx.font =
        node.type === 'cli' || node.type === 'fw'
          ? '600 11px system-ui, -apple-system, sans-serif'
          : '500 10px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = ink;
      const truncatedLabel =
        node.label.length > 26 ? `${node.label.slice(0, 24)}…` : node.label;
      ctx.fillText(truncatedLabel, nx, ny + node.r + 14);
    }

    ctx.restore();
  }, [
    colors,
    isDark,
    nodesAndEdges,
    zoom,
    phase,
    paused,
    hoveredNode,
    selectedItem,
    selectedCli,
    expandedHubs,
    draft,
    fwCanvasHex,
  ]);

  const toCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * nodesAndEdges.W;
    const sy = ((e.clientY - rect.top) / rect.height) * nodesAndEdges.H;
    const cx = nodesAndEdges.W / 2;
    const cy = nodesAndEdges.H / 2;
    return {
      x: (sx - cx) / zoom + cx,
      y: (sy - cy) / zoom + cy,
    };
  };

  const hitTest = (x: number, y: number): NodeHit | null => {
    for (let i = nodesAndEdges.nodes.length - 1; i >= 0; i--) {
      const n = nodesAndEdges.nodes[i];
      const ny = n.y + getFloatOffset(n.x, phase, paused);
      const dx = x - n.x;
      const dy = y - ny;
      if (dx * dx + dy * dy <= (n.r + 6) * (n.r + 6)) return n;
    }
    return null;
  };

  const handleCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = toCanvasCoords(e);
    setHoveredNode(hitTest(pt.x, pt.y));
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = toCanvasCoords(e);
    const hit = hitTest(pt.x, pt.y);
    if (!hit) return;
    if (hit.type === 'hub') {
      setExpandedHubs((prev) => ({ ...prev, [hit.id]: !prev[hit.id] }));
    } else if (hit.type === 'item' && hit.item) {
      setSelectedCli(null);
      setSelectedItem(hit.item);
    } else if (hit.type === 'cli' && hit.client) {
      setSelectedItem(null);
      setSelectedCli((prev) => (prev?.id === hit.client!.id ? null : hit.client!));
    } else if (hit.type === 'fw') {
      const fwHubs = nodesAndEdges.nodes.filter((n) => n.type === 'hub' && n.fwId === hit.id);
      const anyClosed = fwHubs.some((h) => !expandedHubs[h.id]);
      setExpandedHubs((prev) => {
        const next = { ...prev };
        fwHubs.forEach((h) => {
          next[h.id] = anyClosed;
        });
        return next;
      });
    }
  };

  const expandedTruncatedHubs = nodesAndEdges.nodes.filter(
    (n) => n.type === 'hub' && expandedHubs[n.id] && (n.hiddenCount ?? 0) > 0
  );

  return (
    <section
      id="setup-map"
      aria-labelledby="heading-setup-map"
      className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2
            id="heading-setup-map"
            className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface"
          >
            Interactive Setup Map
          </h2>
          <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Click a CLI to inspect its base, a framework or hub to fan out items, or an item dot to toggle it.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="relative">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Find item on map…"
              className="px-2.5 py-1 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface dark:text-dark-on-surface w-44"
            />
            {searchMatches.length > 0 && (
              <ul className="absolute right-0 top-full mt-1 z-30 w-72 max-h-72 overflow-y-auto rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant shadow-lg divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50">
                {searchMatches.map((m) => {
                  const km = KIND_META[m.kind];
                  const fwc = frameworkColors.get(m.framework) ?? DEFAULT_FRAMEWORK_COLOR;
                  const qual = getItemQualifier(m, duplicateTitleCounts);
                  return (
                    <li key={m.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setExpandedHubs((prev) => ({ ...prev, [`${m.framework}:${m.kind}`]: true }));
                          setSelectedCli(null);
                          setSelectedItem(m);
                          setSearchQuery('');
                        }}
                        className="w-full px-2.5 py-1.5 text-left hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer flex items-start gap-2"
                      >
                        <Icon name={km.icon} size="xs" className={`${km.colorClass} mt-0.5 shrink-0`} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline gap-1 flex-wrap">
                            <span className="font-body text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                              {m.title}
                            </span>
                            {qual && (
                              <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                / {qual.label}
                              </span>
                            )}
                            <sup className={`font-mono text-[10px] leading-none ${fwc.text}`}>
                              {m.frameworkName}
                            </sup>
                          </span>
                          <span className="block font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                            {m.itemId}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.15).toFixed(2)))}
            className="px-2 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-mono text-body-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            −
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.15).toFixed(2)))}
            className="px-2 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-mono text-body-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            Fit
          </button>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            {paused ? 'Resume' : 'Pause'}
          </button>
        </div>
      </div>

      {/* Quick branch toggle buttons */}
      {chosenClients.length > 0 && activeFrameworks.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mr-0.5">
            Branches:
          </span>
          {nodesAndEdges.nodes
            .filter((n) => n.type === 'hub' && n.kind)
            .map((hub) => {
              const open = Boolean(expandedHubs[hub.id]);
              const fw = staticData.frameworks.find((f) => f.id === hub.fwId);
              const fwc = fw
                ? frameworkColors.get(fw.id) ?? DEFAULT_FRAMEWORK_COLOR
                : DEFAULT_FRAMEWORK_COLOR;
              const km = KIND_META[hub.kind!];
              return (
                <button
                  key={hub.id}
                  type="button"
                  onClick={() => setExpandedHubs((prev) => ({ ...prev, [hub.id]: !prev[hub.id] }))}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-label-sm font-mono border cursor-pointer transition-colors ${
                    open
                      ? 'bg-light-primary-container/60 dark:bg-dark-secondary-container border-light-primary dark:border-dark-primary text-light-on-primary-container dark:text-dark-on-surface'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-light-outline'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${fwc.dot}`} />
                  <span className={fwc.text}>{fw?.frameworkId ?? hub.fwId?.slice(0, 8)}</span>
                  <Icon name={km.icon} size="xs" className={km.colorClass} />
                  <span>{hub.label}</span>
                  {(hub.hiddenCount ?? 0) > 0 && (
                    <span className="text-[10px] opacity-75">· top {HUB_SLICE_LIMIT}</span>
                  )}
                </button>
              );
            })}
        </div>
      )}

      {/* Canvas wrapper or honest empty state */}
      {chosenClients.length === 0 ? (
        <div className="rounded-md border border-dashed border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-4 py-8 text-center flex flex-col items-center gap-1.5">
          <Icon name="wb:clients" size="md" className="text-light-on-surface-variant dark:text-dark-on-surface-variant" />
          <p className="font-body text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface">
            No CLI targets chosen yet
          </p>
          <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Select one or more CLIs below and assign a base framework to map them here.
          </p>
        </div>
      ) : (
        <div
          ref={containerRef}
          className="relative h-[300px] sm:h-[340px] rounded-md overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant"
        >
          <canvas
            ref={canvasRef}
            onMouseMove={handleCanvasMove}
            onMouseLeave={() => setHoveredNode(null)}
            onClick={handleCanvasClick}
            className="w-full h-full block cursor-pointer"
            aria-label="Interactive canvas mapping selected CLIs to base frameworks and Catalog items"
          />
          {hoveredNode && (
            <div className="pointer-events-none absolute left-3 bottom-3 px-2.5 py-1.5 rounded bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-high/95 border border-light-outline-variant dark:border-dark-outline-variant shadow font-body text-label-sm text-light-on-surface dark:text-dark-on-surface">
              <strong>{hoveredNode.label}</strong>
              {hoveredNode.sublabel ? ` · ${hoveredNode.sublabel}` : ''}
              {hoveredNode.type === 'cli' ? ' — click to inspect CLI' : ''}
              {hoveredNode.type === 'hub' ? ' — click to expand/fold' : ''}
              {hoveredNode.type === 'item' ? ' — click to inspect & toggle' : ''}
            </div>
          )}
          {activeFrameworks.length === 0 && (
            <div className="pointer-events-none absolute right-3 top-3 px-2.5 py-1 rounded bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-high/90 border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Assign a base framework below to expand branches
            </div>
          )}
        </div>
      )}

      {/* Truncated hub notice */}
      {expandedTruncatedHubs.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <span>
            Showing top {HUB_SLICE_LIMIT} items (prioritizing active &amp; flagged items) on large branches:{' '}
            {expandedTruncatedHubs
              .map((h) => `${h.label} (+${h.hiddenCount} hidden)`)
              .join(', ')}
            . Use Find above or browse all in Catalog.
          </span>
          {onOpenCatalog && (
            <button
              type="button"
              onClick={onOpenCatalog}
              className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer shrink-0"
            >
              Open Catalog
            </button>
          )}
        </div>
      )}

      {/* Selected CLI Plate */}
      {selectedCli && (() => {
        const baseId = draft.bases[selectedCli.id];
        const baseFw = staticData.frameworks.find((f) => f.id === baseId);
        const fwc = baseFw ? frameworkColors.get(baseFw.id) ?? DEFAULT_FRAMEWORK_COLOR : null;
        const memberCount = (draft.baseItems[selectedCli.id] ?? []).length;
        return (
          <div className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-primary/40 dark:border-dark-primary/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-body-sm">
              <Icon name="wb:clients" size="xs" className="text-light-primary dark:text-dark-primary" />
              <strong className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                {selectedCli.name}
              </strong>
              <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {selectedCli.configDir}
              </span>
              <span>·</span>
              {baseFw && fwc ? (
                <span className={`inline-flex items-center gap-1 font-medium ${fwc.text}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${fwc.dot}`} />
                  <span>{baseFw.name}</span>
                  <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    ({memberCount} included)
                  </span>
                </span>
              ) : (
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No base framework yet
                </span>
              )}
              {!selectedCli.catalogProfileSupported && (
                <span className="inline-flex items-center gap-1 font-mono text-label-sm text-warning">
                  <Icon name="warning" size="xs" />
                  <span>No Catalog profile (HTTP 422)</span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <a
                href="#targets-bases"
                className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
              >
                Edit base below
              </a>
              <button
                type="button"
                onClick={() => setSelectedCli(null)}
                className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        );
      })()}

      {/* Selected Item Bloom Details Plate */}
      {selectedItem && (() => {
        const km = KIND_META[selectedItem.kind];
        const fwc = frameworkColors.get(selectedItem.framework) ?? DEFAULT_FRAMEWORK_COLOR;
        const qual = getItemQualifier(selectedItem, duplicateTitleCounts);
        return (
          <div className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-primary/40 dark:border-dark-primary/40 p-3.5 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Icon name={km.icon} size="xs" className={km.colorClass} />
                  <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    {selectedItem.title}
                  </span>
                  {qual && (
                    <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      / {qual.label}
                    </span>
                  )}
                  <sup className={`font-mono text-[10px] leading-none ${fwc.text}`}>
                    {selectedItem.frameworkName}
                  </sup>
                  <span className="text-light-outline dark:text-dark-outline">·</span>
                  <span
                    className={`font-mono text-label-sm ${
                      selectedItem.scanStatus === 'stop'
                        ? 'text-light-error dark:text-dark-error font-semibold'
                        : selectedItem.scanStatus === 'pass'
                          ? 'text-success'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    Scan:{' '}
                    {selectedItem.scanEvidenceCaptured
                      ? `${scanSummary.label} (${scanSummary.score})`
                      : 'Not supplied'}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  {selectedItem.description}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {selectedItem.scanEvidenceCaptured && onInspectEvidence && (
                  <button
                    type="button"
                    onClick={() => onInspectEvidence(selectedItem.id)}
                    className="font-label text-label-sm text-light-error dark:text-dark-error hover:underline cursor-pointer"
                  >
                    Inspect Scan findings
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
              <label className="inline-flex items-center gap-1.5 font-body text-body-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.items.includes(selectedItem.id)}
                  onChange={() => onToggleGlobalItem(selectedItem.id)}
                  className="accent-light-primary dark:accent-dark-primary cursor-pointer"
                />
                <span>Add for every Tool</span>
              </label>
              {chosenClients.map((cli) => {
                const inc = (draft.baseItems[cli.id] ?? []).includes(selectedItem.id);
                return (
                  <label
                    key={cli.id}
                    className="inline-flex items-center gap-1.5 font-body text-body-sm cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={inc}
                      onChange={() => onToggleBaseItem(cli.id, selectedItem.id)}
                      className="accent-light-primary dark:accent-dark-primary cursor-pointer"
                    />
                    <span>Include for {cli.name}</span>
                    {!cli.catalogProfileSupported && (
                      <Tooltip content="No Catalog profile in WS2 r8 — Catalog plan refuses this CLI with HTTP 422.">
                        <Icon name="warning" size="xs" className="text-warning" />
                      </Tooltip>
                    )}
                  </label>
                );
              })}
            </div>
          </div>
        );
      })()}
    </section>
  );
};
