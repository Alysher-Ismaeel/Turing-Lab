import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  AlertCircle,
  Copy,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  ExecutionSnapshot,
  MachineDefinition,
  SimulationStatus,
} from '../types/turing';
import {
  displaySymbol,
  getCellSymbol,
  getStatusMeta,
  validateInputString,
} from '../lib/engine';

interface TapeStageProps {
  machine: MachineDefinition;
  allPresets: MachineDefinition[];
  customMachines: MachineDefinition[];
  snapshot: ExecutionSnapshot;
  inputString: string;
  initialHead: number;
  isPlaying: boolean;
  speedMs: number;
  isPresetModified: boolean;
  notice: string | null;
  onSelectMachine: (id: string) => void;
  onSaveCopy: () => void;
  onRevertPreset: () => void;
  onInputStringChange: (val: string) => void;
  onInitialHeadChange: (head: number) => void;
  onLoadSample: (value: string, headStart?: number) => void;
  onEditCell: (index: number, symbol: string) => void;
}

const CELL_WIDTH = 56;
const CELL_GAP = 8;
const PITCH = CELL_WIDTH + CELL_GAP;
const RENDER_RADIUS = 18;

function getHeadAccent(status: SimulationStatus): {
  housing: string;
  arrow: string;
  reticle: string;
  indexText: string;
} {
  const meta = getStatusMeta(status);
  switch (meta.tone) {
    case 'success':
      return {
        housing: 'bg-emerald-600 text-white border-emerald-700',
        arrow: 'border-t-emerald-600',
        reticle: 'border-emerald-600 ring-emerald-500/18 bg-emerald-50/15',
        indexText: 'text-emerald-700',
      };
    case 'error':
      return {
        housing: 'bg-rose-600 text-white border-rose-700',
        arrow: 'border-t-rose-600',
        reticle: 'border-rose-600 ring-rose-500/18 bg-rose-50/15',
        indexText: 'text-rose-700',
      };
    case 'warning':
      return {
        housing: 'bg-amber-600 text-white border-amber-700',
        arrow: 'border-t-amber-600',
        reticle: 'border-amber-500 ring-amber-500/18 bg-amber-50/15',
        indexText: 'text-amber-700',
      };
    case 'active':
    case 'neutral':
    default:
      return {
        housing: 'bg-blue-600 text-white border-blue-700',
        arrow: 'border-t-blue-600',
        reticle: 'border-blue-600 ring-blue-500/16 bg-blue-50/10',
        indexText: 'text-blue-700',
      };
  }
}

export function TapeStage({
  machine,
  allPresets,
  customMachines,
  snapshot,
  inputString,
  initialHead,
  isPlaying,
  speedMs,
  isPresetModified,
  notice,
  onSelectMachine,
  onSaveCopy,
  onRevertPreset,
  onInputStringChange,
  onInitialHeadChange,
  onLoadSample,
  onEditCell,
}: TapeStageProps) {
  const [panOffset, setPanOffset] = useState(0);
  const [editingCell, setEditingCell] = useState<number | null>(null);

  // Recenter smoothly on head whenever execution moves or machine switches
  useEffect(() => {
    setPanOffset(0);
  }, [snapshot.head, snapshot.step, machine.id]);

  // Clear editing cell when switching machines
  useEffect(() => {
    setEditingCell(null);
  }, [machine.id]);

  const invalidSymbols = useMemo(
    () => validateInputString(inputString, machine),
    [inputString, machine],
  );

  const viewCenter = snapshot.head + panOffset;
  const visibleIndices = useMemo(() => {
    const start = viewCenter - RENDER_RADIUS;
    const end = viewCenter + RENDER_RADIUS;
    const list: number[] = [];
    for (let i = start; i <= end; i++) {
      list.push(i);
    }
    return list;
  }, [viewCenter]);

  const headAccent = getHeadAccent(snapshot.status);
  const transitionMs = isPlaying ? Math.min(180, Math.max(40, speedMs * 0.72)) : 190;
  const symbols = useMemo(
    () => Array.from(new Set([...machine.alphabet, machine.blankSymbol])),
    [machine.alphabet, machine.blankSymbol],
  );

  return (
    <div className="bg-white">
      {/* Unified console header: Machine selector + Tape input + Samples */}
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-b border-slate-200 px-4 py-3 sm:px-5">
        {/* Left: Active machine selector */}
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <label htmlFor="machine-selector" className="sr-only">
              Select Turing machine
            </label>
            <select
              id="machine-selector"
              value={machine.id}
              onChange={(e) => onSelectMachine(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-100 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              <optgroup label="Classic Presets">
                {allPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.shortLabel})
                  </option>
                ))}
              </optgroup>
              {customMachines.length > 0 && (
                <optgroup label="Custom Machines">
                  {customMachines.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>

            {isPresetModified ? (
              <span className="inline-flex items-center gap-2 text-xs text-amber-700 font-medium whitespace-nowrap">
                <span>Modified</span>
                <button
                  type="button"
                  onClick={onSaveCopy}
                  className="inline-flex items-center gap-1 underline decoration-amber-400 underline-offset-2 hover:text-amber-900"
                >
                  <Copy className="h-3 w-3" />
                  Save copy
                </button>
                <button
                  type="button"
                  onClick={onRevertPreset}
                  className="inline-flex items-center gap-1 text-slate-600 underline decoration-slate-300 underline-offset-2 hover:text-slate-900"
                >
                  <RotateCcw className="h-3 w-3" />
                  Revert
                </button>
              </span>
            ) : (
              <span className="hidden xl:inline text-xs text-slate-500 whitespace-nowrap">
                {machine.complexityNote ?? 'Custom machine'}
              </span>
            )}
          </div>

          {notice && (
            <span role="status" className="text-xs font-medium text-blue-700 whitespace-nowrap">
              {notice}
            </span>
          )}
        </div>

        {/* Right: Tape input + Start offset + Samples */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="tape-input"
              className="text-xs font-medium text-slate-500 whitespace-nowrap"
            >
              Input
            </label>
            <input
              id="tape-input"
              type="text"
              value={inputString}
              onChange={(e) => onInputStringChange(e.target.value)}
              placeholder={`Empty (${displaySymbol(machine.blankSymbol, machine.blankSymbol)})`}
              spellCheck={false}
              className={`w-36 sm:w-44 rounded-lg border px-2.5 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
                invalidSymbols.length > 0
                  ? 'border-rose-400 bg-rose-50/40 focus:ring-rose-500/25'
                  : 'border-slate-200 bg-slate-50 focus:border-blue-500 focus:bg-white focus:ring-blue-500/20'
              }`}
            />
          </div>

          <div className="flex items-center gap-1.5">
            <label
              htmlFor="initial-head-input"
              className="text-xs font-medium text-slate-500 whitespace-nowrap"
            >
              Head
            </label>
            <input
              id="initial-head-input"
              type="number"
              value={initialHead}
              onChange={(e) => {
                const parsed = Number.parseInt(e.target.value, 10);
                onInitialHeadChange(Number.isNaN(parsed) ? 0 : Math.max(-50, Math.min(50, parsed)));
              }}
              className="w-14 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          {machine.sampleInputs.length > 0 && (
            <div className="hidden sm:flex items-center gap-1 border-l border-slate-200 pl-3">
              {machine.sampleInputs.map((sample) => {
                const isSelected = inputString === sample.value;
                return (
                  <button
                    key={`${sample.label}-${sample.value}`}
                    type="button"
                    onClick={() => onLoadSample(sample.value, sample.headStart ?? 0)}
                    title={sample.expectedNote || sample.value}
                    className={`rounded-md border px-2 py-1 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      isSelected
                        ? 'border-blue-300 bg-blue-50 text-blue-700 font-semibold'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {sample.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Validation warning strip (only when unrecognized symbols entered) */}
      {invalidSymbols.length > 0 && (
        <div className="flex items-center gap-2 border-b border-rose-200 bg-rose-50 px-5 py-1.5 text-xs font-medium text-rose-700">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          Unrecognized tape symbol{invalidSymbols.length > 1 ? 's' : ''}:{' '}
          <span className="font-mono">{invalidSymbols.join(', ')}</span> — add to the alphabet in the table below.
        </div>
      )}

      {/* Main infinite tape viewport */}
      <div className="tape-stage-bg relative select-none overflow-hidden">
        {/* Pan buttons */}
        <button
          type="button"
          onClick={() => setPanOffset((p) => p - 3)}
          aria-label="Scroll tape left"
          className="absolute left-3 top-[78px] z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-600 shadow-xs transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setPanOffset((p) => p + 3)}
          aria-label="Scroll tape right"
          className="absolute right-3 top-[78px] z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-600 shadow-xs transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        {panOffset !== 0 && (
          <button
            type="button"
            onClick={() => setPanOffset(0)}
            className="absolute right-14 top-2.5 z-20 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 shadow-xs transition-colors hover:border-blue-300 hover:text-blue-700"
          >
            <Crosshair className="h-3 w-3" />
            Center head
          </button>
        )}

        {/* Edge fade masks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-20 bg-gradient-to-r from-[#f1f5f9] via-[#f1f5f9]/70 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-20 bg-gradient-to-l from-[#f1f5f9] via-[#f1f5f9]/70 to-transparent"
        />

        {/* Precisely aligned 144px tape track */}
        <div className="relative h-[144px] w-full">
          {/* Continuous horizontal track rails framing the cells */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-[44px] h-[68px] border-y border-slate-200/90 bg-white/55"
          />

          {/* Sliding cell track */}
          <div
            className="tape-track-transition absolute top-0 left-0 h-full will-change-transform"
            style={{
              transform: `translate3d(calc(50% - ${viewCenter * PITCH + CELL_WIDTH / 2}px), 0, 0)`,
              transitionProperty: 'transform',
              transitionDuration: `${transitionMs}ms`,
              transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            {/* Exactly centered Read/Write Head assembly over snapshot.head */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-[6px] z-20 flex flex-col items-center"
              style={{
                left: `${snapshot.head * PITCH - 4}px`,
                width: `${CELL_WIDTH + 8}px`,
              }}
            >
              {/* State housing */}
              <div
                className={`flex h-[26px] max-w-[128px] items-center justify-center rounded-md border px-2.5 font-mono text-[11px] font-semibold tracking-tight shadow-xs transition-colors ${headAccent.housing}`}
              >
                <span className="truncate">{snapshot.state}</span>
              </div>
              {/* Downward pointer tip (y: 32..39) */}
              <div
                className={`h-0 w-0 border-x-[6px] border-t-[7px] border-x-transparent transition-colors ${headAccent.arrow}`}
              />
              {/* 7px spacer to top-[46px], then exact 64x64 reticle around 56x56 cell at top-[50px] */}
              <div
                className={`mt-[7px] h-[64px] w-[64px] rounded-[11px] border-2 ring-4 transition-colors ${headAccent.reticle}`}
              />
            </div>

            {visibleIndices.map((idx) => {
              const rawSym = getCellSymbol(snapshot.tape, idx, machine.blankSymbol);
              const isBlank = rawSym === machine.blankSymbol;
              const isHead = idx === snapshot.head;
              const isWrittenLast =
                snapshot.lastTransition !== null &&
                snapshot.lastTransition.headBefore === idx &&
                snapshot.step > 0;
              const isEditing = editingCell === idx;

              return (
                <div
                  key={idx}
                  className="absolute top-[50px] flex flex-col items-center"
                  style={{
                    left: `${idx * PITCH}px`,
                    width: `${CELL_WIDTH}px`,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setEditingCell(isEditing ? null : idx)}
                    aria-label={`Tape cell ${idx}, symbol ${rawSym}. Click to edit.`}
                    className={`flex h-14 w-14 items-center justify-center rounded-lg border font-mono text-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      isWrittenLast ? 'cell-write-pulse' : ''
                    } ${
                      isEditing
                        ? 'border-blue-500 bg-blue-50 text-blue-900 font-semibold ring-2 ring-blue-500/20'
                        : isHead
                          ? 'border-transparent bg-white text-slate-900 font-semibold shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                          : isWrittenLast
                            ? 'border-blue-300 bg-blue-50/80 text-blue-900 font-semibold hover:border-blue-400'
                            : isBlank
                              ? 'border-slate-200/90 bg-white/80 text-slate-300 hover:border-slate-300 hover:text-slate-500'
                              : 'border-slate-300 bg-white text-slate-900 font-medium shadow-[0_1px_1px_rgba(15,23,42,0.03)] hover:border-blue-400 hover:bg-blue-50/30'
                    }`}
                  >
                    {displaySymbol(rawSym, machine.blankSymbol)}
                  </button>

                  {/* Ruler tick mark + signed index */}
                  <span
                    aria-hidden="true"
                    className={`mt-[6px] h-1.5 w-px ${
                      isHead ? 'bg-blue-500' : idx % 5 === 0 ? 'bg-slate-400' : 'bg-slate-200'
                    }`}
                  />
                  <span
                    className={`mt-0.5 font-mono text-[10px] tabular-nums leading-none ${
                      isHead
                        ? `font-semibold ${headAccent.indexText}`
                        : idx === 0
                          ? 'font-medium text-slate-600'
                          : 'text-slate-400'
                    }`}
                  >
                    {idx}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mobile sample selector row (shown cleanly below tape on xs) */}
      {machine.sampleInputs.length > 0 && (
        <div className="flex sm:hidden flex-wrap items-center gap-1.5 border-t border-slate-200 bg-slate-50 px-4 py-2">
          <span className="text-[11px] text-slate-500 mr-1">Samples:</span>
          {machine.sampleInputs.map((sample) => {
            const isSelected = inputString === sample.value;
            return (
              <button
                key={`${sample.label}-${sample.value}-m`}
                type="button"
                onClick={() => onLoadSample(sample.value, sample.headStart ?? 0)}
                className={`rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                  isSelected
                    ? 'border-blue-300 bg-blue-50 text-blue-700 font-semibold'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {sample.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Non-clipping docked inline cell editor bar (replaces fragile floating popover) */}
      {editingCell !== null && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-blue-200 bg-blue-50/70 px-4 py-2 sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-800">
              Edit cell{' '}
              <span className="font-mono font-semibold text-blue-700">{editingCell}</span>
            </span>
            <div className="flex items-center gap-1">
              {symbols.map((sym) => {
                const curr = getCellSymbol(snapshot.tape, editingCell, machine.blankSymbol);
                const active = sym === curr;
                return (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => {
                      onEditCell(editingCell, sym);
                      setEditingCell(null);
                    }}
                    className={`flex h-7 min-w-8 items-center justify-center rounded-md border px-2 font-mono text-xs transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-600 text-white font-semibold'
                        : 'border-slate-300 bg-white text-slate-800 hover:border-blue-400 hover:text-blue-700'
                    }`}
                  >
                    {displaySymbol(sym, machine.blankSymbol)}
                  </button>
                );
              })}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setEditingCell(null)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <X className="h-3.5 w-3.5" />
            Done
          </button>
        </div>
      )}
    </div>
  );
}
