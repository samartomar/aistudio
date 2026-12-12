import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  CatalogItem,
  UserDraft,
  WorkbenchStaticData,
} from '../types/workbench';

interface SetupMapCanvasProps {
  draft: UserDraft;
  staticData: WorkbenchStaticData;
  onToggleBaseItem: (clientId: string, itemId: string) => void;
  onToggleGlobalItem: (itemId: string) => void;
  onSkipMap: () => void;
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
  kind?: string;
  item?: CatalogItem;
}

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

export const SetupMapCanvas: React.FC<SetupMapCanvasProps> = ({
  draft,
  staticData,
  onToggleBaseItem,
  onToggleGlobalItem,
  onSkipMap,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDark = useSyncExternalStore(subscribeToTheme, () => document.documentElement.classList.contains('dark'));
  const colors = useMemo(() => readMapColors(isDark), [isDark]);
  const [zoom, setZoom] = useState(1);
  const [paused, setPaused] = useState(false);
  const [expandedHubs, setExpandedHubs] = useState<Record<string, boolean>>({});
  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);
  const [hoveredNode, setHoveredNode] = useState<NodeHit | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [phase, setPhase] = useState(0);

  const chosenClients = useMemo(
    () =>
      draft.clients
        .map((id) => staticData.clients.find((c) => c.id === id))
        .filter((c): c is NonNullable<typeof c> => Boolean(c)),
    [draft.clients, staticData.clients]
  );

  const activeFrameworks = useMemo(() => {
    const usedIds = new Set(Object.values(draft.bases).filter(Boolean));
    const list = staticData.frameworks.filter((f) => usedIds.has(f.id));
    return list.length > 0 ? list : staticData.frameworks.slice(0, 2);
  }, [draft.bases, staticData.frameworks]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return staticData.items
      .filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.kind.toLowerCase().includes(q) ||
          i.frameworkName.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [searchQuery, staticData.items]);

  // Subtle idle breathing animation unless paused
  useEffect(() => {
    if (paused) return;
    let raf = 0;
    const tick = () => {
      setPhase((p) => (p + 0.015) % (Math.PI * 2));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused]);

  // Compute deterministic layout nodes
  const nodesAndEdges = useMemo(() => {
    const W = 820;
    const H = 400;
    const cx = W / 2;
    const cy = H / 2;
    const nodes: NodeHit[] = [];
    const edges: Array<{ x1: number; y1: number; x2: number; y2: number; active: boolean }> = [];

    // Center CLI nodes
    const cliList = chosenClients.length > 0 ? chosenClients : staticData.clients.slice(0, 2);
    cliList.forEach((cli, idx) => {
      const spread = cliList.length === 1 ? 0 : (idx - (cliList.length - 1) / 2) * 86;
      const x = cx;
      const y = cy + spread;
      nodes.push({
        type: 'cli',
        id: cli.id,
        label: cli.name,
        sublabel: cli.configDir,
        x,
        y,
        r: 26,
      });
    });

    // Framework nodes on left and right rings
    activeFrameworks.forEach((fw, fIdx) => {
      const side = fIdx % 2 === 0 ? -1 : 1;
      const tier = Math.floor(fIdx / 2);
      const fx = cx + side * 230;
      const fy = cy + (tier - (Math.ceil(activeFrameworks.length / 2) - 1) / 2) * 150;

      nodes.push({
        type: 'fw',
        id: fw.id,
        fwId: fw.id,
        label: fw.name,
        sublabel: `v${fw.version}`,
        x: fx,
        y: fy,
        r: 30,
      });

      // Edges from CLIs that use this framework
      cliList.forEach((cli) => {
        const cliNode = nodes.find((n) => n.type === 'cli' && n.id === cli.id);
        if (!cliNode) return;
        const connected = draft.bases[cli.id] === fw.id;
        if (connected) {
          edges.push({ x1: cliNode.x, y1: cliNode.y, x2: fx, y2: fy, active: true });
        }
      });

      // Category hubs around framework
      const fwItems = staticData.items.filter((i) => i.framework === fw.id);
      const kinds = [...new Set(fwItems.map((i) => i.kind))];
      kinds.forEach((kind, kIdx) => {
        const baseAngle = side < 0 ? Math.PI : 0;
        const offset = (kIdx - (kinds.length - 1) / 2) * 0.58;
        const angle = baseAngle + offset;
        const hx = fx + Math.cos(angle) * 92;
        const hy = fy + Math.sin(angle) * 84;
        const hubKey = `${fw.id}:${kind}`;
        const kindItems = fwItems.filter((i) => i.kind === kind);

        nodes.push({
          type: 'hub',
          id: hubKey,
          fwId: fw.id,
          kind,
          label: `${kind} (${kindItems.length})`,
          x: hx,
          y: hy,
          r: 17,
        });
        edges.push({ x1: fx, y1: fy, x2: hx, y2: hy, active: Boolean(expandedHubs[hubKey]) });

        // Expand up to 12 items if hub clicked (prevents 698-item frameworks from crowding canvas)
        if (expandedHubs[hubKey]) {
          const visibleKindItems = kindItems.slice(0, 12);
          visibleKindItems.forEach((item, iIdx) => {
            const itemAngle = angle + (iIdx - (visibleKindItems.length - 1) / 2) * 0.28;
            const ix = hx + Math.cos(itemAngle) * 66;
            const iy = hy + Math.sin(itemAngle) * 60;
            nodes.push({
              type: 'item',
              id: item.id,
              fwId: fw.id,
              kind,
              label: item.title,
              sublabel: item.scanEvidenceCaptured ? 'DO NOT INSTALL (58)' : 'not-supplied',
              x: ix,
              y: iy,
              r: 10,
              item,
            });
            edges.push({ x1: hx, y1: hy, x2: ix, y2: iy, active: true });
          });
        }
      });
    });

    return { nodes, edges, W, H };
  }, [chosenClients, activeFrameworks, draft.bases, staticData, expandedHubs]);

  const isItemIncludedAnywhere = (item: CatalogItem) => {
    if (draft.items.includes(item.id)) return true;
    return Object.values(draft.baseItems).some((arr) => arr.includes(item.id));
  };

  // Draw canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const { W, H, nodes, edges } = nodesAndEdges;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const { bg, ink, muted, accent, success, warn } = colors;

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle dot grid
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(17,19,23,0.06)';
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
      ctx.strokeStyle = e.active ? accent : ink;
      ctx.globalAlpha = e.active ? 0.55 : 0.12;
      ctx.lineWidth = e.active ? 1.8 : 1;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Draw nodes
    for (const node of nodes) {
      const floatY = paused ? 0 : Math.sin(phase + node.x * 0.02) * 1.6;
      const nx = node.x;
      const ny = node.y + floatY;
      const isHovered = hoveredNode?.id === node.id;
      const isSelected = selectedItem?.id === node.id;

      ctx.beginPath();
      ctx.arc(nx, ny, node.r + (isHovered || isSelected ? 2.5 : 0), 0, Math.PI * 2);

      if (node.type === 'cli') {
        ctx.fillStyle = accent;
        ctx.fill();
        ctx.strokeStyle = colors.edge;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (node.type === 'fw') {
        ctx.fillStyle = colors.framework;
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (node.type === 'hub') {
        ctx.fillStyle = colors.hub;
        ctx.fill();
        ctx.strokeStyle = expandedHubs[node.id] ? success : muted;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else if (node.type === 'item' && node.item) {
        const included = isItemIncludedAnywhere(node.item);
        const stopColor = colors.stop;
        const dotColor =
          node.item.scanStatus === 'stop'
            ? stopColor
            : node.item.scanStatus === 'caution'
              ? warn
              : node.item.scanStatus === 'pass'
                ? success
                : accent;
        ctx.fillStyle = included ? dotColor : bg;
        ctx.fill();
        ctx.strokeStyle = dotColor;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Labels
      ctx.font =
        node.type === 'cli' || node.type === 'fw'
          ? '600 11px "Inter", sans-serif'
          : '500 10px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = ink;
      ctx.fillText(node.label, nx, ny + node.r + 14);
    }

    ctx.restore();
  }, [colors, isDark, nodesAndEdges, zoom, phase, paused, hoveredNode, selectedItem, expandedHubs, draft]);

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
      const dx = x - n.x;
      const dy = y - n.y;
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
      setSelectedItem(hit.item);
    } else if (hit.type === 'fw') {
      // Expand all hubs for this framework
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

  return (
    <section
      id="setup-map"
      aria-labelledby="heading-setup-map"
      className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h2
            id="heading-setup-map"
            className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
          >
            Interactive Setup Map
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Click a framework or category hub to fan out items; click an item dot to toggle it per CLI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs">
          <div className="relative">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Find item on map…"
              className="px-gutter-sm py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline dark:border-dark-outline font-body text-body-sm text-light-on-surface dark:text-dark-on-surface w-44"
            />
            {searchMatches.length > 0 && (
              <ul className="absolute right-0 top-full mt-1 z-30 w-64 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant shadow-lg divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50">
                {searchMatches.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setExpandedHubs((prev) => ({ ...prev, [`${m.framework}:${m.kind}`]: true }));
                        setSelectedItem(m);
                        setSearchQuery('');
                      }}
                      className="w-full px-gutter-sm py-1.5 text-left hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
                    >
                      <span className="block font-body text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface">
                        {m.title}
                      </span>
                      <span className="block font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {m.frameworkName} · {m.kind}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.15).toFixed(2)))}
            className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-mono text-body-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            −
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.15).toFixed(2)))}
            className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-mono text-body-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            Fit map
          </button>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-body text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            {paused ? 'Resume motion' : 'Pause motion'}
          </button>
          <button
            type="button"
            onClick={onSkipMap}
            className="px-2.5 py-1 rounded font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:underline cursor-pointer"
          >
            Skip the setup map
          </button>
        </div>
      </div>

      {/* Quick branch toggle chips */}
      <div className="flex flex-wrap items-center gap-gutter-xs">
        <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mr-1">
          Branches:
        </span>
        {nodesAndEdges.nodes
          .filter((n) => n.type === 'hub')
          .map((hub) => {
            const open = Boolean(expandedHubs[hub.id]);
            const fwKey =
              staticData.frameworks.find((f) => f.id === hub.fwId)?.frameworkId ??
              (hub.fwId ? hub.fwId.slice(0, 8) : '');
            return (
              <button
                key={hub.id}
                type="button"
                onClick={() => setExpandedHubs((prev) => ({ ...prev, [hub.id]: !prev[hub.id] }))}
                className={`px-2 py-0.5 rounded text-label-sm font-mono border cursor-pointer transition-colors ${
                  open
                    ? 'bg-light-primary-container dark:bg-dark-primary-container border-light-primary dark:border-dark-primary text-light-on-primary-container dark:text-dark-on-primary-container'
                    : 'bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {fwKey}:{hub.label}
              </button>
            );
          })}
      </div>

      {/* Canvas wrapper */}
      <div className="relative rounded-md overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant">
        <canvas
          ref={canvasRef}
          onMouseMove={handleCanvasMove}
          onMouseLeave={() => setHoveredNode(null)}
          onClick={handleCanvasClick}
          className="w-full h-[320px] sm:h-[380px] block cursor-pointer"
          aria-label="Interactive canvas mapping selected CLIs to base frameworks and Catalog items"
        />
        {hoveredNode && (
          <div className="pointer-events-none absolute left-3 bottom-3 px-3 py-1.5 rounded bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-high/95 border border-light-outline-variant dark:border-dark-outline-variant shadow font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
            <strong>{hoveredNode.label}</strong>
            {hoveredNode.sublabel ? ` · ${hoveredNode.sublabel}` : ''}
            {hoveredNode.type === 'hub' ? ' — click to expand/fold' : ''}
            {hoveredNode.type === 'item' ? ' — click to inspect & toggle' : ''}
          </div>
        )}
      </div>

      {/* Selected Item Bloom Details Plate */}
      {selectedItem && (
        <div className="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-primary/40 dark:border-dark-primary/40 p-gutter-lg flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
            <div>
              <div className="flex items-center gap-gutter-xs">
                <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  {selectedItem.title}
                </span>
                <span className="font-mono text-label-sm px-1.5 py-0.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high">
                  {selectedItem.kind}
                </span>
                <span
                  className={`font-body text-label-sm ${
                    selectedItem.scanStatus === 'stop'
                      ? 'text-light-error dark:text-dark-error font-medium'
                      : selectedItem.scanStatus === 'pass'
                        ? 'text-success'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Scan: {selectedItem.scanEvidenceCaptured ? 'DO NOT INSTALL (58)' : 'not-supplied'}
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                {selectedItem.description} — {selectedItem.scanSummary}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
            <label className="inline-flex items-center gap-1.5 font-body text-body-sm cursor-pointer">
              <input
                type="checkbox"
                checked={draft.items.includes(selectedItem.id)}
                onChange={() => onToggleGlobalItem(selectedItem.id)}
              />
              Add for every Tool
            </label>
            {chosenClients.map((cli) => {
              const inc = (draft.baseItems[cli.id] ?? []).includes(selectedItem.id);
              return (
                <label key={cli.id} className="inline-flex items-center gap-1.5 font-body text-body-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={inc}
                    onChange={() => onToggleBaseItem(cli.id, selectedItem.id)}
                  />
                  Include for {cli.name}
                </label>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
