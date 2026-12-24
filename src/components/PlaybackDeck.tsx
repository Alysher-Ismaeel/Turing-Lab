import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  FastForward,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRight,
  Circle,
} from 'lucide-react';
import { ExecutionSnapshot, MachineDefinition } from '../types/turing';
import {
  displaySymbol,
  formatDirectionLabel,
  getCellSymbol,
  getStatusMeta,
  makeTransitionKey,
} from '../lib/engine';

interface PlaybackDeckProps {
  machine: MachineDefinition;
  snapshot: ExecutionSnapshot;
  canStepBack: boolean;
  isPlaying: boolean;
  speedMs: number;
  stepLimit: number;
  onPlayToggle: () => void;
  onStepForward: () => void;
  onStepBack: () => void;
  onReset: () => void;
  onRunToHalt: () => void;
  onSpeedChange: (ms: number) => void;
  onStepLimitChange: (limit: number) => void;
  onFocusMissingRule?: (state: string, symbol: string) => void;
}

export function PlaybackDeck({
  machine,
  snapshot,
  canStepBack,
  isPlaying,
  speedMs,
  stepLimit,
  onPlayToggle,
  onStepForward,
  onStepBack,
  onReset,
  onRunToHalt,
  onSpeedChange,
  onStepLimitChange,
  onFocusMissingRule,
}: PlaybackDeckProps) {
  const statusMeta = getStatusMeta(snapshot.status);
  const currentSymbol = getCellSymbol(snapshot.tape, snapshot.head, machine.blankSymbol);
  const nextRule = machine.transitions[makeTransitionKey(snapshot.state, currentSymbol)];
  const isTerminal =
    snapshot.status === 'accepted' ||
    snapshot.status === 'rejected' ||
    snapshot.status === 'halted';

  // Invert slider so moving right = faster (smaller delay)
  const sliderValue = 1220 - speedMs;

  const renderStatusIcon = () => {
    switch (statusMeta.tone) {
      case 'success':
        return <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />;
      case 'error':
        return <XCircle className="h-4 w-4 text-rose-600 shrink-0" />;
      case 'warning':
        return <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />;
      case 'active':
        return <Play className="h-3.5 w-3.5 text-blue-600 shrink-0 fill-blue-600" />;
      default:
        return <Circle className="h-3.5 w-3.5 text-slate-400 shrink-0" />;
    }
  };

  const statusTextColor =
    statusMeta.tone === 'success'
      ? 'text-emerald-700'
      : statusMeta.tone === 'error'
        ? 'text-rose-700'
        : statusMeta.tone === 'warning'
          ? 'text-amber-700'
          : statusMeta.tone === 'active'
            ? 'text-blue-700'
            : 'text-slate-700';

  return (
    <section
      aria-label="Execution controls and status"
      className="bg-white border border-slate-200 rounded-xl"
    >
      {/* Top row: Transport buttons + Speed + Step limit */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onReset}
            aria-label="Reset tape and state"
            title="Reset (R)"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            type="button"
            onClick={onStepBack}
            disabled={!canStepBack}
            aria-label="Step backward"
            title="Step Back (←)"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <SkipBack className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Back</span>
          </button>

          <button
            type="button"
            onClick={onPlayToggle}
            disabled={isTerminal && !isPlaying}
            aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
            title="Play / Pause (Space)"
            className="inline-flex h-9 min-w-[92px] items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-700 active:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5 fill-white" />
                Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-white" />
                Play
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onStepForward}
            disabled={isTerminal || snapshot.status === 'step_limit'}
            aria-label="Step forward"
            title="Step Forward (→)"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <span className="hidden md:inline">Step</span>
            <SkipForward className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onRunToHalt}
            disabled={isTerminal || snapshot.status === 'step_limit'}
            aria-label="Run to halt"
            title="Run until halt or step limit"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <FastForward className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Run</span>
          </button>
        </div>

        {/* Speed slider & step limit */}
        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-3">
            <label
              htmlFor="speed-slider"
              className="text-xs font-medium text-slate-600 whitespace-nowrap"
            >
              Speed
            </label>
            <input
              id="speed-slider"
              type="range"
              min={20}
              max={1200}
              step={10}
              value={sliderValue}
              onChange={(e) => onSpeedChange(1220 - Number(e.target.value))}
              className="lab-slider w-28 sm:w-36"
            />
            <span className="w-20 text-right font-mono text-xs tabular-nums text-slate-600">
              {speedMs} ms/step
            </span>
          </div>

          <div className="flex items-center gap-2 border-l border-slate-200 pl-4">
            <label
              htmlFor="step-limit-select"
              className="text-xs font-medium text-slate-600 whitespace-nowrap"
            >
              Limit
            </label>
            <select
              id="step-limit-select"
              value={stepLimit}
              onChange={(e) => onStepLimitChange(Number(e.target.value))}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs tabular-nums text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value={100}>100</option>
              <option value={500}>500</option>
              <option value={1000}>1,000</option>
              <option value={2500}>2,500</option>
              <option value={5000}>5,000</option>
            </select>
          </div>
        </div>
      </div>

      {/* Bottom row: Unboxed live execution readout ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-slate-200 bg-slate-50/60 px-4 py-2.5 sm:px-5 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <div className={`inline-flex items-center gap-1.5 font-semibold ${statusTextColor}`}>
            {renderStatusIcon()}
            <span>{statusMeta.label}</span>
          </div>

          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>

          <div className="flex items-center gap-1.5 text-slate-600">
            <span>State</span>
            <span className="font-mono font-semibold text-slate-900">{snapshot.state}</span>
          </div>

          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>

          <div className="flex items-center gap-1.5 text-slate-600">
            <span>Head</span>
            <span className="font-mono font-semibold tabular-nums text-slate-900">
              {snapshot.head}
            </span>
          </div>

          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>

          <div className="flex items-center gap-1.5 text-slate-600">
            <span>Steps</span>
            <span className="font-mono font-semibold tabular-nums text-slate-900">
              {snapshot.step}
            </span>
          </div>

          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>

          <div className="flex items-center gap-1.5 text-slate-600">
            <span>Read</span>
            <span className="font-mono font-semibold text-slate-900">
              {displaySymbol(currentSymbol, machine.blankSymbol)}
            </span>
          </div>

          {!isTerminal && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              {nextRule ? (
                <div className="inline-flex items-center gap-1.5 text-slate-600">
                  <span>Next</span>
                  <span className="font-mono font-medium text-blue-700 inline-flex items-center gap-1">
                    {displaySymbol(nextRule.write, machine.blankSymbol)}
                    <span className="text-slate-400">/</span>
                    {formatDirectionLabel(nextRule.move)}
                    <ArrowRight className="h-3 w-3 text-slate-400" />
                    {nextRule.nextState}
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onFocusMissingRule?.(snapshot.state, currentSymbol)}
                  className="font-medium text-rose-600 underline decoration-rose-300 underline-offset-2 hover:text-rose-700"
                >
                  Add missing rule for ({snapshot.state},{' '}
                  {displaySymbol(currentSymbol, machine.blankSymbol)})
                </button>
              )}
            </>
          )}
        </div>

        <span className="hidden lg:inline text-[11px] text-slate-400 whitespace-nowrap">
          Space Play/Pause · ← → Step · R Reset
        </span>
      </div>
    </section>
  );
}
