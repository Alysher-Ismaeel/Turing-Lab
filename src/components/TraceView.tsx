import { ArrowRight, RotateCcw, Play } from 'lucide-react';
import { ExecutionSnapshot, MachineDefinition } from '../types/turing';
import {
  displaySymbol,
  formatTapeContent,
  formatTapeWindow,
  getStatusMeta,
} from '../lib/engine';

interface TraceViewProps {
  machine: MachineDefinition;
  history: ExecutionSnapshot[];
  activeStepIndex: number;
  onJumpToStep: (index: number) => void;
  onReturnToSimulator: () => void;
  onReset: () => void;
}

export function TraceView({
  machine,
  history,
  activeStepIndex,
  onJumpToStep,
  onReturnToSimulator,
  onReset,
}: TraceViewProps) {
  const latest = history[history.length - 1];
  const latestMeta = getStatusMeta(latest.status);
  const finalTape = formatTapeContent(latest.tape, machine.blankSymbol);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Execution Trace
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            <span className="font-medium text-slate-900">{machine.name}</span>
            <span className="mx-2 text-slate-300">·</span>
            <span className="tabular-nums">{history.length - 1}</span> transitions recorded
            <span className="mx-2 text-slate-300">·</span>
            Status: <span className="font-medium text-slate-800">{latestMeta.label}</span>
            {finalTape && (
              <>
                <span className="mx-2 text-slate-300">·</span>
                Current tape:{' '}
                <span className="font-mono text-slate-900">{finalTape}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Run
          </button>
          <button
            type="button"
            onClick={onReturnToSimulator}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Play className="h-3 w-3 fill-white" />
            Open Simulator
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {history.length <= 1 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-800">
              No steps executed yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Press Play or Step in the Simulator to record each transition and jump back to any moment.
            </p>
          </div>
        ) : (
          <div className="max-h-[62vh] overflow-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-medium w-16">Step</th>
                  <th className="px-4 py-2.5 font-medium">State</th>
                  <th className="px-4 py-2.5 font-medium w-20">Head</th>
                  <th className="px-4 py-2.5 font-medium">Transition Applied</th>
                  <th className="px-4 py-2.5 font-medium">Tape Window</th>
                  <th className="px-4 py-2.5 font-medium text-right">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((snap, idx) => {
                  const isCurrent = idx === activeStepIndex;
                  const status = getStatusMeta(snap.status);
                  const win = formatTapeWindow(snap.tape, snap.head, machine.blankSymbol, 5);
                  const tr = snap.lastTransition;

                  return (
                    <tr
                      key={`${snap.step}-${idx}`}
                      onClick={() => onJumpToStep(idx)}
                      className={`cursor-pointer transition-colors ${
                        isCurrent
                          ? 'bg-blue-50/80 text-slate-900'
                          : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <td className="px-4 py-2 font-mono tabular-nums font-medium text-slate-500">
                        {snap.step}
                      </td>
                      <td className="px-4 py-2 font-mono font-semibold text-slate-900">
                        {snap.state}
                      </td>
                      <td className="px-4 py-2 font-mono tabular-nums">
                        {snap.head}
                      </td>
                      <td className="px-4 py-2 font-mono">
                        {tr ? (
                          <span className="inline-flex items-center gap-1 whitespace-nowrap text-slate-700">
                            <span className="text-slate-500">({tr.fromState},</span>
                            <span className="font-semibold text-slate-900">
                              {displaySymbol(tr.readSymbol, machine.blankSymbol)}
                            </span>
                            <span className="text-slate-500">)</span>
                            <ArrowRight className="h-3 w-3 text-slate-400" />
                            <span>
                              {displaySymbol(tr.writeSymbol, machine.blankSymbol)} · {tr.move} ·{' '}
                              <span className="font-semibold text-blue-700">{tr.nextState}</span>
                            </span>
                          </span>
                        ) : (
                          <span className="font-sans text-slate-400">Initial configuration</span>
                        )}
                      </td>
                      <td className="px-4 py-2 font-mono tracking-wider whitespace-nowrap">
                        <span className="text-slate-400">{win.left}</span>
                        <span className="mx-0.5 rounded border border-blue-300 bg-blue-100/80 px-1 py-0.5 font-semibold text-blue-900">
                          {win.active}
                        </span>
                        <span className="text-slate-400">{win.right}</span>
                      </td>
                      <td className="px-4 py-2 text-right whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            status.tone === 'success'
                              ? 'text-emerald-700'
                              : status.tone === 'error'
                                ? 'text-rose-700'
                                : status.tone === 'warning'
                                  ? 'text-amber-700'
                                  : isCurrent
                                    ? 'text-blue-700'
                                    : 'text-slate-500'
                          }`}
                        >
                          {isCurrent ? `${status.label} · Viewing` : status.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-xs text-slate-500">
        Click any row above to jump the simulator directly to that exact tape, head position, and state.
      </p>
    </div>
  );
}
