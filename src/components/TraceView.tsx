import { useMemo, useState } from 'react';
import { ArrowRight, RotateCcw, Play, Copy, Check } from 'lucide-react';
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
  const [copied, setCopied] = useState(false);

  const latest = history[history.length - 1];
  const latestMeta = getStatusMeta(latest.status);
  const finalTape = formatTapeContent(latest.tape, machine.blankSymbol);

  const stats = useMemo(() => {
    const visited = new Set<string>();
    let minHead = 0;
    let maxHead = 0;
    let writes = 0;
    for (let i = 0; i < history.length; i++) {
      const s = history[i];
      visited.add(s.state);
      if (i === 0) {
        minHead = s.head;
        maxHead = s.head;
      } else {
        if (s.head < minHead) minHead = s.head;
        if (s.head > maxHead) maxHead = s.head;
        if (s.lastTransition && s.lastTransition.readSymbol !== s.lastTransition.writeSymbol) {
          writes++;
        }
      }
    }
    return {
      totalSteps: Math.max(0, history.length - 1),
      statesVisited: visited.size,
      span: `${minHead}…${maxHead}`,
      writes,
    };
  }, [history]);

  const handleCopyCsv = async () => {
    const header = 'step,state,head,read,write,move,next_state,status';
    const rows = history.map((s) => {
      const tr = s.lastTransition;
      return [
        s.step,
        s.state,
        s.head,
        tr ? tr.readSymbol : '',
        tr ? tr.writeSymbol : '',
        tr ? tr.move : '',
        tr ? tr.nextState : '',
        s.status,
      ].join(',');
    });
    try {
      await navigator.clipboard.writeText([header, ...rows].join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Execution Trace
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            <span className="font-medium text-slate-900">{machine.name}</span>
            {finalTape && (
              <>
                <span className="mx-2 text-slate-300">·</span>
                Tape output:{' '}
                <span className="font-mono font-medium text-slate-900">{finalTape}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {history.length > 1 && (
            <button
              type="button"
              onClick={handleCopyCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copied CSV
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy CSV
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Run
          </button>
          <button
            type="button"
            onClick={onReturnToSimulator}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
          >
            <Play className="h-3 w-3 fill-white" />
            Open Simulator
          </button>
        </div>
      </div>

      {/* Summary metrics strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 border-b border-slate-200 pb-5">
        <div>
          <div className="text-xs text-slate-500">Transitions</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {stats.totalSteps}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">States visited</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {stats.statesVisited}
            <span className="ml-1 text-xs font-normal text-slate-400">
              / {machine.states.length}
            </span>
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Head range</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {stats.span}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Outcome · writes</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-lg font-semibold ${
                latestMeta.tone === 'success'
                  ? 'text-emerald-700'
                  : latestMeta.tone === 'error'
                    ? 'text-rose-700'
                    : latestMeta.tone === 'warning'
                      ? 'text-amber-700'
                      : 'text-slate-900'
              }`}
            >
              {latestMeta.label}
            </span>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              {stats.writes} changed
            </span>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        {history.length <= 1 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-800">No steps executed yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Press Play or Step in the Simulator to record each transition and jump back to any moment.
            </p>
          </div>
        ) : (
          <div className="lab-scroll max-h-[58vh] overflow-auto">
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
                          ? 'bg-blue-50/85 text-slate-900'
                          : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <td className="px-4 py-2 font-mono tabular-nums font-medium text-slate-500">
                        {snap.step}
                      </td>
                      <td className="px-4 py-2 font-mono font-semibold text-slate-900">
                        {snap.state}
                      </td>
                      <td className="px-4 py-2 font-mono tabular-nums">{snap.head}</td>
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
        Click any row to restore the simulator to that exact tape, head position, and state.
      </p>
    </div>
  );
}
