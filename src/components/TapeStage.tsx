import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  AlertCircle,
  Pencil,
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
  snapshot: ExecutionSnapshot;
  inputString: string;
  initialHead: number;
  isPlaying: boolean;
  speedMs: number;
  onInputStringChange: (val: string) => void;
  onInitialHeadChange: (head: number) => void;
  onLoadSample: (value: string, headStart?: number) => void;
  onEditCell: (index: number, symbol: string) => void;
}

const CELL_WIDTH = 56;
const CELL_GAP = 6;
const PITCH = CELL_WIDTH + CELL_GAP;
const RENDER_RADIUS = 18;

function getHeadAccent(status: SimulationStatus): {
  housing: string;
  arrow: string;
  reticle: string;
} {
  const meta = getStatusMeta(status);
  switch (meta.tone) {
    case 'success':
      return {
        housing: 'bg-emerald-600 text-white border-emerald-700',
        arrow: 'border-t-emerald-600',
        reticle: 'border-emerald-600 ring-emerald-500/20',
      };
    case 'error':
      return {
        housing: 'bg-rose-600 text-white border-rose-700',
        arrow: 'border-t-rose-600',
        reticle: 'border-rose-600 ring-rose-500/20',
      };
    case 'warning':
      return {
        housing: 'bg-amber-600 text-white border-amber-700',
        arrow: 'border-t-amber-600',
        reticle: 'border-amber-500 ring-amber-500/20',
      };
    case 'active':
    case 'neutral':
    default:
      return {
        housing: 'bg-blue-600 text-white border-blue-700',
        arrow: 'border-t-blue-600',
        reticle: 'border-blue-600 ring-blue-500/20',
      };
  }
}

export function TapeStage({
  machine,
  snapshot,
  inputString,
  initialHead,
  isPlaying,
  speedMs,
  onInputStringChange,
  onInitialHeadChange,
  onLoadSample,
  onEditCell,
}: TapeStageProps) {
  const [panOffset, setPanOffset] = useState(0);
  const [editingCell, setEditingCell] = useState<number | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  // Recenter smoothly on head whenever step changes or playback runs
  useEffect(() => {
    setPanOffset(0);
  }, [snapshot.head, snapshot.step, machine.id]);

  // Close inline cell editor on outside click
  useEffect(() => {
    if (editingCell === null) return;
    const handleOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setEditingCell(null);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [editingCell]);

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
  const transitionMs = isPlaying ? Math.min(180, Math.max(40, speedMs * 0.72)) : 180;
  const symbols = useMemo(
    () => Array.from(new Set([...machine.alphabet, machine.blankSymbol])),
    [machine.alphabet, machine.blankSymbol],
  );

  return (
    <section
      aria-label="Interactive Turing machine tape"
      className="bg-white border border-slate-200 rounded-xl"
    >
      {/* Top strip: Input string, sample buttons, and head offset */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-3 min-w-0 flex-1">
          <label
            htmlFor="tape-input"
            className="text-xs font-medium text-slate-600 whitespace-nowrap shrink-0"
          >
            Tape input
          </label>
          <div className="relative flex items-center">
            <input
              id="tape-input"
              type="text"
              value={inputString}
              onChange={(e) => onInputStringChange(e.target.value)}
              placeholder={`Empty (${displaySymbol(machine.blankSymbol, machine.blankSymbol)})`}
              spellCheck={false}
              className={`w-48 sm:w-64 rounded-lg border px-3 py-1.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
                invalidSymbols.length > 0
                  ? 'border-rose-400 bg-rose-50/40 focus:ring-rose-500/30'
                  : 'border-slate-300 bg-slate-50/70 focus:border-blue-500 focus:bg-white focus:ring-blue-500/20'
              }`}
            />
          </div>

          <div className="flex items-center gap-1.5">
            <label
              htmlFor="initial-head-input"
              className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0"
            >
              Start index
            </label>
            <input
              id="initial-head-input"
              type="number"
              value={initialHead}
              onChange={(e) => {
                const parsed = Number.parseInt(e.target.value, 10);
                onInitialHeadChange(Number.isNaN(parsed) ? 0 : Math.max(-50, Math.min(50, parsed)));
              }}
              className="w-16 rounded-lg border border-slate-300 bg-slate-50/70 px-2 py-1.5 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          {invalidSymbols.length > 0 && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-600">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              Unrecognized: {invalidSymbols.join(', ')}
            </span>
          )}
        </div>

        {/* Sample inputs for quick testing */}
        {machine.sampleInputs.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 mr-1 whitespace-nowrap">Samples:</span>
            {machine.sampleInputs.map((sample) => {
              const isSelected = inputString === sample.value;
              return (
                <button
                  key={`${sample.label}-${sample.value}`}
                  type="button"
                  onClick={() => onLoadSample(sample.value, sample.headStart ?? 0)}
                  title={sample.expectedNote || sample.value}
                  className={`rounded-md border px-2.5 py-1 font-mono text-xs transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    isSelected
                      ? 'border-blue-200 bg-blue-50 text-blue-700 font-medium'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {sample.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main infinite tape viewport */}
      <div className="relative px-4 pt-6 pb-5 sm:px-5 select-none">
        {/* Pan controls on left/right edges */}
        <div className="absolute left-3 top-1/2 z-20 -translate-y-1/2 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => setPanOffset((p) => p - 3)}
            aria-label="Scroll tape left"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white/95 text-slate-600 shadow-xs transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>

        <div className="absolute right-3 top-1/2 z-20 -translate-y-1/2 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => setPanOffset((p) => p + 3)}
            aria-label="Scroll tape right"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white/95 text-slate-600 shadow-xs transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {panOffset !== 0 && (
          <div className="absolute right-14 top-2 z-20">
            <button
              type="button"
              onClick={() => setPanOffset(0)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 shadow-xs transition-colors hover:border-blue-300 hover:text-blue-700"
            >
              <Crosshair className="h-3.5 w-3.5" />
              Center head
            </button>
          </div>
        )}

        {/* Fixed Read/Write Head assembly centered over viewCenter when panOffset=0 */}
        <div
          className="relative overflow-hidden py-1"
          style={{ minHeight: '140px' }}
        >
          {/* Soft edge fade masks */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-white via-white/85 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-white via-white/85 to-transparent"
          />

          {/* Centered tape track */}
          <div className="relative h-[132px] w-full">
            {/* Horizontal hairline rail */}
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-[46px] h-[68px] border-y border-slate-200/80 bg-slate-50/70"
            />

            {/* Sliding cells layer */}
            <div
              className="tape-track-transition absolute top-0 left-0 h-full will-change-transform"
              style={{
                transform: `translate3d(calc(50% - ${viewCenter * PITCH + CELL_WIDTH / 2}px), 0, 0)`,
                transitionProperty: 'transform',
                transitionDuration: `${transitionMs}ms`,
                transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              {/* Head housing tracks snapshot.head so it moves smoothly with panOffset */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 z-20 flex flex-col items-center"
                style={{
                  left: `${snapshot.head * PITCH - 6}px`,
                  width: `${CELL_WIDTH + 12}px`,
                }}
              >
                <div
                  className={`flex h-7 max-w-[116px] items-center justify-center rounded-md border px-2.5 font-mono text-xs font-semibold shadow-xs transition-colors ${headAccent.housing}`}
                >
                  <span className="truncate">{snapshot.state}</span>
                </div>
                <div
                  className={`h-0 w-0 border-x-[6px] border-t-[7px] border-x-transparent transition-colors ${headAccent.arrow}`}
                />
                <div
                  className={`mt-[5px] h-[68px] w-[62px] rounded-lg border-2 ring-4 transition-colors ${headAccent.reticle}`}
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
                    className="absolute top-[52px] flex flex-col items-center"
                    style={{
                      left: `${idx * PITCH}px`,
                      width: `${CELL_WIDTH}px`,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setEditingCell(isEditing ? null : idx)}
                      aria-label={`Tape cell ${idx}, symbol ${rawSym}. Click to edit.`}
                      className={`group relative flex h-14 w-14 items-center justify-center rounded-lg border font-mono text-xl font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        isHead
                          ? 'border-transparent bg-white text-slate-900 font-semibold'
                          : isWrittenLast
                            ? 'border-blue-300 bg-blue-50/70 text-blue-900 hover:border-blue-400'
                            : isBlank
                              ? 'border-slate-200 bg-white/75 text-slate-300 hover:border-slate-300 hover:text-slate-500'
                              : 'border-slate-300 bg-white text-slate-900 hover:border-blue-400 hover:bg-blue-50/30'
                      }`}
                    >
                      <span>{displaySymbol(rawSym, machine.blankSymbol)}</span>
                      <Pencil className="absolute right-1 top-1 h-2.5 w-2.5 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100" />
                    </button>

                    <span
                      className={`mt-2 font-mono text-[11px] tabular-nums ${
                        isHead ? 'font-semibold text-blue-700' : 'text-slate-400'
                      }`}
                    >
                      {idx}
                    </span>

                    {isEditing && (
                      <div
                        ref={popoverRef}
                        className="absolute -top-12 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-lg border border-slate-300 bg-white p-1 shadow-md"
                      >
                        {symbols.map((sym) => {
                          const active = sym === rawSym;
                          return (
                            <button
                              key={sym}
                              type="button"
                              onClick={() => {
                                onEditCell(idx, sym);
                                setEditingCell(null);
                              }}
                              className={`flex h-7 min-w-7 items-center justify-center rounded px-1.5 font-mono text-sm transition-colors ${
                                active
                                  ? 'bg-blue-600 text-white font-semibold'
                                  : 'text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {displaySymbol(sym, machine.blankSymbol)}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Quiet inline caption below the tape */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 px-1">
          <span>
            Click any cell to edit its symbol · Blank shown as{' '}
            <span className="font-mono text-slate-700">
              {displaySymbol(machine.blankSymbol, machine.blankSymbol)}
            </span>
          </span>
          <span className="font-mono tabular-nums text-slate-500">
            Alphabet: {symbols.map((s) => displaySymbol(s, machine.blankSymbol)).join(', ')}
          </span>
        </div>
      </div>
    </section>
  );
}
