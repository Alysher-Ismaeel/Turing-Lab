import { useMemo, useRef, useState } from 'react';
import {
  Copy,
  Trash2,
  Download,
  Upload,
  Play,
  Pencil,
  AlertCircle,
  Plus,
} from 'lucide-react';
import { MachineDefinition } from '../types/turing';
import {
  computeAutoLayout,
  displaySymbol,
  parseTransitionKey,
  validateMachineJson,
} from '../lib/engine';

interface PresetsViewProps {
  presets: MachineDefinition[];
  customMachines: MachineDefinition[];
  activeMachineId: string;
  onSelectMachine: (id: string) => void;
  onDuplicateMachine: (machine: MachineDefinition) => void;
  onEditCustomMachine: (machine: MachineDefinition) => void;
  onDeleteCustomMachine: (id: string) => void;
  onImportMachine: (machine: MachineDefinition) => void;
  onNewMachine: () => void;
}

function MiniGraphPreview({ machine }: { machine: MachineDefinition }) {
  const { nodes, edges } = useMemo(() => {
    const posMap =
      machine.nodePositions ??
      computeAutoLayout(
        machine.states,
        machine.startState,
        machine.acceptStates,
        machine.rejectStates,
        760,
        380,
      );

    const pts = machine.states.map((s) => posMap[s] ?? { x: 380, y: 190 });
    const minX = Math.min(...pts.map((p) => p.x)) - 60;
    const maxX = Math.max(...pts.map((p) => p.x)) + 60;
    const minY = Math.min(...pts.map((p) => p.y)) - 55;
    const maxY = Math.max(...pts.map((p) => p.y)) + 55;
    const w = Math.max(200, maxX - minX);
    const h = Math.max(120, maxY - minY);

    const norm = (p: { x: number; y: number }) => ({
      x: ((p.x - minX) / w) * 260 + 20,
      y: ((p.y - minY) / h) * 66 + 12,
    });

    const nodeList = machine.states.map((s) => ({
      id: s,
      ...norm(posMap[s] ?? { x: 380, y: 190 }),
      isStart: s === machine.startState,
      isAccept: machine.acceptStates.includes(s),
      isReject: machine.rejectStates.includes(s),
    }));

    const seen = new Set<string>();
    const edgeList: { x1: number; y1: number; x2: number; y2: number; loop: boolean }[] = [];
    for (const [key, rule] of Object.entries(machine.transitions)) {
      const { state: from } = parseTransitionKey(key);
      const id = `${from}->${rule.nextState}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const a = nodeList.find((n) => n.id === from);
      const b = nodeList.find((n) => n.id === rule.nextState);
      if (!a || !b) continue;
      edgeList.push({
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        loop: from === rule.nextState,
      });
    }

    return { nodes: nodeList, edges: edgeList };
  }, [machine]);

  return (
    <div className="graph-grid h-[90px] w-full overflow-hidden rounded-lg border border-slate-100">
      <svg viewBox="0 0 300 90" className="h-full w-full" aria-hidden="true">
        {edges.map((e, idx) =>
          e.loop ? (
            <circle
              key={`l-${idx}`}
              cx={e.x1}
              cy={e.y1 - 8}
              r={6}
              fill="none"
              stroke="#cbd5e1"
              strokeWidth={1.1}
            />
          ) : (
            <line
              key={`e-${idx}`}
              x1={e.x1}
              y1={e.y1}
              x2={e.x2}
              y2={e.y2}
              stroke="#94a3b8"
              strokeWidth={1.15}
              strokeOpacity={0.75}
            />
          ),
        )}
        {nodes.map((n) => (
          <g key={n.id} transform={`translate(${n.x}, ${n.y})`}>
            <circle
              r={6.5}
              fill={
                n.isAccept
                  ? '#ecfdf5'
                  : n.isReject
                    ? '#fef2f2'
                    : n.isStart
                      ? '#eff6ff'
                      : '#ffffff'
              }
              stroke={
                n.isAccept
                  ? '#059669'
                  : n.isReject
                    ? '#e11d48'
                    : n.isStart
                      ? '#2563eb'
                      : '#64748b'
              }
              strokeWidth={n.isStart ? 1.8 : 1.3}
            />
            {n.isAccept && (
              <circle r={4} fill="none" stroke="#059669" strokeWidth={0.9} />
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

export function PresetsView({
  presets,
  customMachines,
  activeMachineId,
  onSelectMachine,
  onDuplicateMachine,
  onEditCustomMachine,
  onDeleteCustomMachine,
  onImportMachine,
  onNewMachine,
}: PresetsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'preset' | 'custom'>('all');

  const handleExport = (machine: MachineDefinition) => {
    const payload = JSON.stringify(machine, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${machine.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.turing.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const { machine, error } = validateMachineJson(parsed);
        if (error || !machine) {
          setImportError(error || 'Invalid machine definition.');
          return;
        }
        setImportError(null);
        onImportMachine(machine);
      } catch {
        setImportError('Could not parse JSON file. Ensure it is valid UTF-8 JSON.');
      }
    };
    reader.readAsText(file);
  };

  const showPresets = filter === 'all' || filter === 'preset';
  const showCustom = filter === 'all' || filter === 'custom';

  const renderCard = (machine: MachineDefinition) => {
    const isActive = machine.id === activeMachineId;
    const isCustom = machine.category === 'custom';
    const symbols = Array.from(new Set([...machine.alphabet, machine.blankSymbol]));

    return (
      <article
        key={machine.id}
        className={`flex flex-col justify-between rounded-2xl border bg-white p-5 transition-colors shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
          isActive
            ? 'border-blue-400 ring-1 ring-blue-100'
            : 'border-slate-200/90 hover:border-slate-300'
        }`}
      >
        <div className="space-y-3.5">
          <MiniGraphPreview machine={machine} />

          <div>
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-base font-semibold text-slate-900 truncate">
                {machine.name}
              </h3>
              {isActive && (
                <span className="text-xs font-medium text-blue-700 whitespace-nowrap shrink-0">
                  Loaded
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              <span className="font-mono text-slate-700">{machine.shortLabel}</span>
              {machine.complexityNote && (
                <>
                  <span className="mx-1.5 text-slate-300">·</span>
                  <span>{machine.complexityNote}</span>
                </>
              )}
            </p>
          </div>

          <p className="text-sm leading-relaxed text-slate-600">
            {machine.description}
          </p>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span>
              <span className="font-mono tabular-nums text-slate-800">
                {machine.states.length}
              </span>{' '}
              states
            </span>
            <span className="text-slate-300">·</span>
            <span>
              <span className="font-mono tabular-nums text-slate-800">
                {Object.keys(machine.transitions).length}
              </span>{' '}
              rules
            </span>
            <span className="text-slate-300">·</span>
            <span className="font-mono text-slate-700">
              {`{${symbols.map((s) => displaySymbol(s, machine.blankSymbol)).join(', ')}}`}
            </span>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectMachine(machine.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              isActive
                ? 'bg-slate-900 text-white hover:bg-slate-800'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            <Play className="h-3 w-3 fill-current" />
            {isActive ? 'Open Simulator' : 'Load Machine'}
          </button>

          <div className="flex items-center gap-0.5">
            {isCustom && (
              <button
                type="button"
                onClick={() => onEditCustomMachine(machine)}
                title="Edit machine details"
                aria-label={`Edit ${machine.name}`}
                className="rounded-md p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onDuplicateMachine(machine)}
              title="Duplicate as custom machine"
              aria-label={`Duplicate ${machine.name}`}
              className="rounded-md p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleExport(machine)}
              title="Export JSON"
              aria-label={`Export ${machine.name} as JSON`}
              className="rounded-md p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
            {isCustom && (
              <button
                type="button"
                onClick={() => onDeleteCustomMachine(machine.id)}
                title="Delete custom machine"
                aria-label={`Delete ${machine.name}`}
                className="rounded-md p-2 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Machine Library
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Load classic computer science machines, duplicate them to experiment, or import custom JSON definitions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            {([
              { id: 'all', label: 'All' },
              { id: 'preset', label: 'Presets' },
              { id: 'custom', label: `Custom (${customMachines.length})` },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            Import JSON
          </button>
        </div>
      </div>

      {importError && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {importError}
          </span>
          <button
            type="button"
            onClick={() => setImportError(null)}
            className="text-xs font-medium underline underline-offset-2"
          >
            Dismiss
          </button>
        </div>
      )}

      {showPresets && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Classic Presets</h2>
            <span className="text-xs text-slate-500">{presets.length} built-in machines</span>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {presets.map(renderCard)}
          </div>
        </section>
      )}

      {showCustom && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Custom Machines</h2>
            <span className="text-xs text-slate-500">Saved locally in this browser</span>
          </div>

          {customMachines.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-800">
                No custom machines saved yet
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Create one from scratch, import a JSON definition, or duplicate any preset above to modify its rules.
              </p>
              <button
                type="button"
                onClick={onNewMachine}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Custom Machine
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {customMachines.map(renderCard)}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
