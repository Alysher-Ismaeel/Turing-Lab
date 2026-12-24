import { useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  LayoutGrid,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import {
  ExecutionSnapshot,
  MachineDefinition,
  NodePosition,
} from '../types/turing';
import {
  computeAutoLayout,
  displaySymbol,
  getCellSymbol,
  parseTransitionKey,
} from '../lib/engine';

interface StateGraphProps {
  machine: MachineDefinition;
  snapshot: ExecutionSnapshot;
  selectedCell: { state: string; symbol: string } | null;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onSelectRule: (cell: { state: string; symbol: string }) => void;
  onMoveNode: (state: string, pos: NodePosition) => void;
  onAutoLayout: (positions: Record<string, NodePosition>) => void;
}

interface GroupedEdge {
  id: string;
  from: string;
  to: string;
  rules: {
    read: string;
    write: string;
    move: string;
    nextState: string;
  }[];
  hasReverse: boolean;
}

const NODE_RADIUS = 27;
const VIEW_WIDTH = 760;
const VIEW_HEIGHT = 380;

export function StateGraph({
  machine,
  snapshot,
  selectedCell,
  isExpanded,
  onToggleExpand,
  onSelectRule,
  onMoveNode,
  onAutoLayout,
}: StateGraphProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragMovedRef = useRef(false);
  const [dragState, setDragState] = useState<{
    mode: 'node' | 'pan';
    nodeId?: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const positions = useMemo(() => {
    const fallback = computeAutoLayout(
      machine.states,
      machine.startState,
      machine.acceptStates,
      machine.rejectStates,
      VIEW_WIDTH,
      VIEW_HEIGHT,
    );
    const out: Record<string, NodePosition> = {};
    for (const s of machine.states) {
      out[s] =
        machine.nodePositions?.[s] ??
        fallback[s] ?? { x: VIEW_WIDTH / 2, y: VIEW_HEIGHT / 2 };
    }
    return out;
  }, [
    machine.states,
    machine.nodePositions,
    machine.startState,
    machine.acceptStates,
    machine.rejectStates,
  ]);

  const edges = useMemo(() => {
    const map = new Map<string, GroupedEdge>();
    for (const [key, rule] of Object.entries(machine.transitions)) {
      const { state: from, symbol: read } = parseTransitionKey(key);
      if (!machine.states.includes(from) || !machine.states.includes(rule.nextState)) {
        continue;
      }
      const id = `${from}->${rule.nextState}`;
      if (!map.has(id)) {
        map.set(id, {
          id,
          from,
          to: rule.nextState,
          rules: [],
          hasReverse: false,
        });
      }
      map.get(id)!.rules.push({
        read,
        write: rule.write,
        move: rule.move,
        nextState: rule.nextState,
      });
    }
    for (const edge of map.values()) {
      if (edge.from !== edge.to && map.has(`${edge.to}->${edge.from}`)) {
        edge.hasReverse = true;
      }
    }
    return Array.from(map.values());
  }, [machine.transitions, machine.states]);

  const centroid = useMemo(() => {
    const pts = Object.values(positions);
    if (pts.length === 0) return { x: VIEW_WIDTH / 2, y: VIEW_HEIGHT / 2 };
    return {
      x: pts.reduce((acc, p) => acc + p.x, 0) / pts.length,
      y: pts.reduce((acc, p) => acc + p.y, 0) / pts.length,
    };
  }, [positions]);

  const handlePointerDownCanvas = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as Element).closest('[data-node="true"]')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragMovedRef.current = false;
    setDragState({
      mode: 'pan',
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    });
  };

  const handlePointerDownNode = (e: React.PointerEvent<SVGGElement>, state: string) => {
    e.stopPropagation();
    svgRef.current?.setPointerCapture(e.pointerId);
    dragMovedRef.current = false;
    const p = positions[state];
    setDragState({
      mode: 'node',
      nodeId: state,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: p.x,
      origY: p.y,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState) return;
    const rawDx = e.clientX - dragState.startClientX;
    const rawDy = e.clientY - dragState.startClientY;
    if (!dragMovedRef.current && Math.hypot(rawDx, rawDy) < 3) {
      return;
    }
    dragMovedRef.current = true;

    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const scale = Math.max(VIEW_WIDTH / zoom / rect.width, VIEW_HEIGHT / zoom / rect.height) || 1;

    if (dragState.mode === 'pan') {
      setPan({ x: dragState.origX - rawDx * scale, y: dragState.origY - rawDy * scale });
    } else if (dragState.mode === 'node' && dragState.nodeId) {
      onMoveNode(dragState.nodeId, {
        x: Math.round(dragState.origX + rawDx * scale),
        y: Math.round(dragState.origY + rawDy * scale),
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragState) {
      try {
        svgRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }
      setDragState(null);
    }
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    setZoom((z) => Math.max(0.55, Math.min(2.2, Number((z * factor).toFixed(2)))));
  };

  const handleFitView = () => {
    const pts = Object.values(positions);
    if (pts.length === 0) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const minX = Math.min(...pts.map((p) => p.x)) - 75;
    const maxX = Math.max(...pts.map((p) => p.x)) + 75;
    const minY = Math.min(...pts.map((p) => p.y)) - 75;
    const maxY = Math.max(...pts.map((p) => p.y)) + 75;
    const spanW = Math.max(220, maxX - minX);
    const spanH = Math.max(160, maxY - minY);
    const fitZoom = Math.min(1.6, Math.max(0.6, Math.min(VIEW_WIDTH / spanW, VIEW_HEIGHT / spanH)));
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    setZoom(Number(fitZoom.toFixed(2)));
    setPan({ x: centerX - VIEW_WIDTH / 2, y: centerY - VIEW_HEIGHT / 2 });
  };

  const handleAutoArrange = () => {
    const layout = computeAutoLayout(
      machine.states,
      machine.startState,
      machine.acceptStates,
      machine.rejectStates,
      VIEW_WIDTH,
      VIEW_HEIGHT,
    );
    onAutoLayout(layout);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const currentRead = getCellSymbol(snapshot.tape, snapshot.head, machine.blankSymbol);
  const viewBoxW = VIEW_WIDTH / zoom;
  const viewBoxH = VIEW_HEIGHT / zoom;
  const viewBoxX = (VIEW_WIDTH - viewBoxW) / 2 + pan.x;
  const viewBoxY = (VIEW_HEIGHT - viewBoxH) / 2 + pan.y;

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 whitespace-nowrap">
            State Graph
          </h2>
          <span className="text-xs text-slate-400 tabular-nums whitespace-nowrap">
            {edges.length} edges · drag to arrange
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleAutoArrange}
            title="Auto-arrange state nodes"
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50/80 px-2 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
          >
            <LayoutGrid className="h-3 w-3" />
            Layout
          </button>

          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out"
            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="w-10 text-center font-mono text-[11px] tabular-nums text-slate-500">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in"
            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleFitView}
            aria-label="Fit graph to view"
            title="Fit to view"
            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={isExpanded ? 'Restore split view' : 'Expand state graph'}
            title={isExpanded ? 'Split view' : 'Expand'}
            className="hidden lg:inline-flex items-center justify-center rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            {isExpanded ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* SVG Canvas */}
      <div className="graph-grid relative flex-1 min-h-[340px] overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`${viewBoxX} ${viewBoxY} ${viewBoxW} ${viewBoxH}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerDown={handlePointerDownCanvas}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          className={`h-full w-full touch-none select-none ${
            dragState?.mode === 'pan' ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <defs>
            <marker
              id="arrow-default"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#94a3b8" />
            </marker>
            <marker
              id="arrow-active"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 9.5 5 L 0 9 z" fill="#2563eb" />
            </marker>
            <marker
              id="arrow-next"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#3b82f6" />
            </marker>
            <marker
              id="arrow-start"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto"
            >
              <path d="M 0 1 L 9.5 5 L 0 9 z" fill="#334155" />
            </marker>
          </defs>

          {/* Start arrow pointing to startState */}
          {positions[machine.startState] && (
            <line
              x1={positions[machine.startState].x - NODE_RADIUS - 34}
              y1={positions[machine.startState].y}
              x2={positions[machine.startState].x - NODE_RADIUS - 5}
              y2={positions[machine.startState].y}
              stroke="#334155"
              strokeWidth={1.75}
              markerEnd="url(#arrow-start)"
            />
          )}

          {/* Edges */}
          {edges.map((edge) => {
            const p1 = positions[edge.from];
            const p2 = positions[edge.to];
            if (!p1 || !p2) return null;

            const isFiredEdge =
              snapshot.step > 0 &&
              snapshot.lastTransition?.fromState === edge.from &&
              snapshot.lastTransition?.nextState === edge.to;

            const isUpcomingEdge =
              snapshot.state === edge.from &&
              edge.rules.some((r) => r.read === currentRead);

            const isSelectedEdge =
              selectedCell !== null &&
              edge.from === selectedCell.state &&
              edge.rules.some((r) => r.read === selectedCell.symbol);

            const strokeColor = isFiredEdge
              ? '#2563eb'
              : isSelectedEdge
                ? '#1d4ed8'
                : isUpcomingEdge
                  ? '#3b82f6'
                  : '#94a3b8';
            const strokeWidth = isFiredEdge || isSelectedEdge ? 2.4 : isUpcomingEdge ? 1.8 : 1.35;
            const marker =
              isFiredEdge || isSelectedEdge
                ? 'url(#arrow-active)'
                : isUpcomingEdge
                  ? 'url(#arrow-next)'
                  : 'url(#arrow-default)';

            const labelTextForRule = (r: GroupedEdge['rules'][number]) =>
              `${displaySymbol(r.read, machine.blankSymbol)}→${displaySymbol(
                r.write,
                machine.blankSymbol,
              )},${r.move}`;

            const lines = edge.rules.map((r) => {
              const isRuleFired =
                isFiredEdge && snapshot.lastTransition?.readSymbol === r.read;
              const isRuleNext = isUpcomingEdge && r.read === currentRead;
              const isRuleSelected =
                selectedCell !== null &&
                edge.from === selectedCell.state &&
                selectedCell.symbol === r.read;
              return {
                text: labelTextForRule(r),
                read: r.read,
                highlighted: isRuleFired || isRuleSelected || isRuleNext,
              };
            });

            const renderLabelBox = (lx: number, ly: number) => {
              const boxW = Math.max(50, ...lines.map((l) => l.text.length * 6.5 + 12));
              const boxH = lines.length * 13 + 7;
              return (
                <>
                  <rect
                    x={lx - boxW / 2}
                    y={ly - boxH / 2}
                    width={boxW}
                    height={boxH}
                    rx={5}
                    fill={isFiredEdge || isSelectedEdge ? '#eff6ff' : '#ffffff'}
                    fillOpacity={0.96}
                    stroke={
                      isFiredEdge || isSelectedEdge
                        ? '#60a5fa'
                        : isUpcomingEdge
                          ? '#93c5fd'
                          : '#e2e8f0'
                    }
                    strokeWidth={1}
                  />
                  {lines.map((line, i) => (
                    <text
                      key={`${edge.id}-lbl-${line.read}-${i}`}
                      x={lx}
                      y={ly - boxH / 2 + 13 + i * 13}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                      fontWeight={line.highlighted ? '700' : '500'}
                      fill={
                        line.highlighted
                          ? '#1d4ed8'
                          : isFiredEdge || isUpcomingEdge
                            ? '#64748b'
                            : '#334155'
                      }
                    >
                      {line.text}
                    </text>
                  ))}
                </>
              );
            };

            // Self-loop
            if (edge.from === edge.to) {
              let vx = p1.x - centroid.x;
              let vy = p1.y - centroid.y;
              if (Math.hypot(vx, vy) < 12) {
                vx = 0;
                vy = -1;
              }
              const angle = Math.atan2(vy, vx);
              const spread = 0.45;
              const sx = p1.x + NODE_RADIUS * Math.cos(angle - spread);
              const sy = p1.y + NODE_RADIUS * Math.sin(angle - spread);
              const ex = p1.x + (NODE_RADIUS + 2) * Math.cos(angle + spread);
              const ey = p1.y + (NODE_RADIUS + 2) * Math.sin(angle + spread);
              const loopDist = NODE_RADIUS + 46;
              const c1x = p1.x + loopDist * Math.cos(angle - 0.55);
              const c1y = p1.y + loopDist * Math.sin(angle - 0.55);
              const c2x = p1.x + loopDist * Math.cos(angle + 0.55);
              const c2y = p1.y + loopDist * Math.sin(angle + 0.55);
              const lx = p1.x + (NODE_RADIUS + 49) * Math.cos(angle);
              const ly = p1.y + (NODE_RADIUS + 49) * Math.sin(angle);

              return (
                <g
                  key={edge.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    const pick =
                      lines.find((l) => l.highlighted)?.read ?? edge.rules[0].read;
                    onSelectRule({ state: edge.from, symbol: pick });
                  }}
                  className="cursor-pointer"
                >
                  <path
                    d={`M ${sx} ${sy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${ex} ${ey}`}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    strokeDasharray={!isFiredEdge && isUpcomingEdge ? '5 3' : undefined}
                    className={!isFiredEdge && isUpcomingEdge ? 'edge-dash-animate' : undefined}
                    markerEnd={marker}
                  />
                  {renderLabelBox(lx, ly)}
                </g>
              );
            }

            // Curved directed edge
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const dist = Math.hypot(dx, dy) || 1;
            const nx = -dy / dist;
            const ny = dx / dist;
            const curveAmount = edge.hasReverse ? 28 : 11;

            const mx = (p1.x + p2.x) / 2 + nx * curveAmount;
            const my = (p1.y + p2.y) / 2 + ny * curveAmount;

            const sLen = Math.hypot(mx - p1.x, my - p1.y) || 1;
            const startX = p1.x + ((mx - p1.x) / sLen) * NODE_RADIUS;
            const startY = p1.y + ((my - p1.y) / sLen) * NODE_RADIUS;

            const eLen = Math.hypot(p2.x - mx, p2.y - my) || 1;
            const targetOffset = machine.acceptStates.includes(edge.to)
              ? NODE_RADIUS + 4
              : NODE_RADIUS + 2;
            const endX = p2.x - ((p2.x - mx) / eLen) * targetOffset;
            const endY = p2.y - ((p2.y - my) / eLen) * targetOffset;

            const lx = 0.25 * startX + 0.5 * mx + 0.25 * endX;
            const ly = 0.25 * startY + 0.5 * my + 0.25 * endY;

            return (
              <g
                key={edge.id}
                onClick={(e) => {
                  e.stopPropagation();
                  const pick =
                    lines.find((l) => l.highlighted)?.read ?? edge.rules[0].read;
                  onSelectRule({ state: edge.from, symbol: pick });
                }}
                className="cursor-pointer"
              >
                <path
                  d={`M ${startX} ${startY} Q ${mx} ${my}, ${endX} ${endY}`}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  strokeDasharray={!isFiredEdge && isUpcomingEdge ? '5 3' : undefined}
                  className={!isFiredEdge && isUpcomingEdge ? 'edge-dash-animate' : undefined}
                  markerEnd={marker}
                />
                {renderLabelBox(lx, ly)}
              </g>
            );
          })}

          {/* Nodes */}
          {machine.states.map((state) => {
            const p = positions[state];
            if (!p) return null;

            const isActive = snapshot.state === state;
            const isAccept = machine.acceptStates.includes(state);
            const isReject = machine.rejectStates.includes(state);
            const isSelectedNode = selectedCell?.state === state;

            let fill = '#ffffff';
            let stroke = '#64748b';
            let strokeWidth = 1.5;
            let textFill = '#0f172a';

            if (isActive) {
              if (isAccept) {
                fill = '#ecfdf5';
                stroke = '#059669';
                strokeWidth = 2.6;
                textFill = '#065f46';
              } else if (isReject || snapshot.status === 'no_rule') {
                fill = '#fef2f2';
                stroke = '#dc2626';
                strokeWidth = 2.6;
                textFill = '#991b1b';
              } else {
                fill = '#eff6ff';
                stroke = '#2563eb';
                strokeWidth = 2.6;
                textFill = '#1e3a8a';
              }
            } else if (isAccept) {
              stroke = '#059669';
              fill = '#f8fafc';
              textFill = '#065f46';
            } else if (isReject) {
              stroke = '#e11d48';
              fill = '#fff1f2';
              textFill = '#9f1239';
            } else if (isSelectedNode) {
              stroke = '#2563eb';
              fill = '#f8fafc';
            }

            const labelSize = state.length > 7 ? 9.5 : state.length > 5 ? 10.5 : 12;

            return (
              <g
                key={state}
                data-node="true"
                transform={`translate(${p.x}, ${p.y})`}
                onPointerDown={(e) => handlePointerDownNode(e, state)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!dragMovedRef.current) {
                    onSelectRule({ state, symbol: currentRead });
                  }
                }}
                className="cursor-move"
              >
                {isActive && (
                  <circle
                    r={NODE_RADIUS + 6}
                    fill="none"
                    stroke={stroke}
                    strokeOpacity={0.18}
                    strokeWidth={6}
                  />
                )}

                <circle
                  r={NODE_RADIUS}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                />

                {isAccept && (
                  <circle
                    r={NODE_RADIUS - 4.5}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={1.3}
                  />
                )}

                {isReject && (
                  <circle
                    r={NODE_RADIUS - 4.5}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={1.1}
                    strokeDasharray="3 2.5"
                  />
                )}

                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={labelSize}
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight={isActive ? '600' : '500'}
                  fill={textFill}
                >
                  {state.length > 9 ? `${state.slice(0, 8)}…` : state}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Legend strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-500">
        <span>Double ring = Accept · Dashed = Reject · Arrow = Start</span>
        <span>Solid = fired rule · Animated dashed = next lookup</span>
      </div>
    </div>
  );
}
